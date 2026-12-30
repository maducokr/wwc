(function () {
  const TOKEN_KEY = "robo-ad-maze-pi-access-token";
  const SESSION_KEY = "robo-ad-maze-pi-session-token";
  const USER_KEY = "robo-ad-maze-pi-user";
  const AUTH_SCOPES = ["username", "payments", "wallet_address"];
  let initPromise = null;
  let authPromise = null;
  let accessToken = "";
  let sessionToken = "";
  let piUser = null;
  let pendingIncompletePayment = null;

  function readStored(key) {
    try {
      return localStorage.getItem(key) || "";
    } catch (error) {
      return "";
    }
  }

  function writeStored(key, value) {
    try {
      if (value) localStorage.setItem(key, value);
      else localStorage.removeItem(key);
    } catch (error) {
      /* ignore storage failures */
    }
  }

  function readStoredToken() {
    return readStored(TOKEN_KEY);
  }

  function storeAccessToken(token) {
    accessToken = String(token || "");
    writeStored(TOKEN_KEY, accessToken);
    return accessToken;
  }

  function readStoredUser() {
    try {
      const raw = readStored(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  function storeSession(payload) {
    sessionToken = String((payload && payload.sessionToken) || "");
    const user = payload && payload.user ? payload.user : null;
    piUser = user
      ? {
          uid: String(user.uid || ""),
          username: String(user.username || ""),
        }
      : null;
    writeStored(SESSION_KEY, sessionToken);
    writeStored(USER_KEY, piUser ? JSON.stringify(piUser) : "");
    return {
      sessionToken: sessionToken,
      user: piUser,
    };
  }

  function onIncompletePaymentFound(payment) {
    pendingIncompletePayment = payment || null;
    completeIncompletePayment(payment).catch((error) => {
      console.warn("Incomplete Pi payment found:", payment && payment.identifier, error);
    });
  }

  async function completeIncompletePayment(payment) {
    const current = payment || pendingIncompletePayment;
    if (!current || !current.identifier) return null;
    if (!window.RoboApi || !window.RoboApi.incompletePayment) return null;
    if (!window.RoboApi.token || !window.RoboApi.token()) return null;
    const payload = await window.RoboApi.incompletePayment({
      paymentId: current.identifier,
      txid: current.transaction && current.transaction.txid ? current.transaction.txid : "",
    });
    if (payload && (payload.paymentCompleted || payload.paymentCancelled)) {
      pendingIncompletePayment = null;
    }
    return payload;
  }

  function waitForSdk(timeoutMs) {
    return new Promise((resolve, reject) => {
      if (window.Pi) {
        resolve(window.Pi);
        return;
      }
      const started = Date.now();
      const timer = window.setInterval(() => {
        if (window.Pi) {
          window.clearInterval(timer);
          resolve(window.Pi);
          return;
        }
        if (Date.now() - started >= timeoutMs) {
          window.clearInterval(timer);
          reject(new Error("pi_sdk_missing"));
        }
      }, 50);
    });
  }

  function usePiSandbox() {
    const host = String(window.location.hostname || "").toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host.endsWith(".local");
  }

  function init() {
    if (initPromise) return initPromise;
    initPromise = waitForSdk(8000)
      .then((Pi) => Pi.init({ version: "2.0", sandbox: usePiSandbox() }))
      .then(() => true)
      .catch((error) => {
        initPromise = null;
        throw error;
      });
    return initPromise;
  }

  async function createAppSession(token) {
    const access = String(token || accessToken || readStoredToken());
    if (!access) {
      throw new Error("pi_access_token_missing");
    }
    if (!window.RoboApi || !window.RoboApi.piLogin) {
      throw new Error("pi_app_login_unavailable");
    }
    const appSession = await window.RoboApi.piLogin(access);
    if (!appSession || !appSession.token) {
      throw new Error("pi_session_token_missing");
    }
    const studio = storeSession({
      sessionToken: appSession.piSessionToken || appSession.token,
      user: appSession.piUser,
    });
    if (window.RoboApi.setToken) {
      window.RoboApi.setToken(appSession.token);
    }
    const recovered = await completeIncompletePayment(pendingIncompletePayment);
    return {
      sessionToken: studio.sessionToken,
      user: studio.user,
      appSession: recovered && recovered.user ? recovered : appSession,
    };
  }

  function authenticate() {
    if (authPromise) return authPromise;
    authPromise = init()
      .then(() => window.Pi.authenticate(AUTH_SCOPES, onIncompletePaymentFound))
      .then((auth) => storeAccessToken(auth && auth.accessToken))
      .then((token) => createAppSession(token))
      .catch((error) => {
        authPromise = null;
        throw error;
      });
    return authPromise;
  }

  function authenticateWithTimeout(timeoutMs) {
    const waitMs = Number(timeoutMs) > 0 ? Number(timeoutMs) : 12000;
    return Promise.race([
      authenticate(),
      new Promise((resolve) => {
        window.setTimeout(() => resolve(null), waitMs);
      }),
    ]).then((result) => {
      if (result && result.appSession) return result;
      const token = accessToken || readStoredToken();
      if (!token) {
        return {
          sessionToken: sessionToken || readStored(SESSION_KEY),
          user: piUser || readStoredUser(),
          appSession: null,
        };
      }
      return createAppSession(token);
    });
  }

  function createPayment(paymentData) {
    return Promise.race([
      authenticate(),
      new Promise((_, reject) => {
        window.setTimeout(() => {
          const error = new Error("pi_payment_unavailable");
          error.code = "payment_failed";
          reject(error);
        }, 12000);
      }),
    ]).then(
      () =>
        new Promise((resolve, reject) => {
          if (!window.Pi || typeof window.Pi.createPayment !== "function") {
            reject(new Error("pi_payment_unavailable"));
            return;
          }
          window.Pi.createPayment(paymentData, {
            onReadyForServerApproval: async (paymentId) => {
              try {
                await window.RoboApi.approvePayment({
                  paymentId: paymentId,
                  company: paymentData && paymentData.metadata ? paymentData.metadata.company : "",
                  feature: paymentData && paymentData.metadata ? paymentData.metadata.feature : "subscription",
                });
              } catch (error) {
                reject(error);
              }
            },
            onReadyForServerCompletion: async (paymentId, txid) => {
              try {
                const payload = await window.RoboApi.completePayment({
                  paymentId: paymentId,
                  txid: txid,
                });
                resolve(payload);
              } catch (error) {
                reject(error);
              }
            },
            onCancel: () => {
              const error = new Error("payment_cancelled");
              error.code = "payment_cancelled";
              reject(error);
            },
            onError: (error) => {
              const wrapped = error instanceof Error ? error : new Error("payment_failed");
              wrapped.code = wrapped.code || "payment_failed";
              reject(wrapped);
            },
          });
        })
    );
  }

  accessToken = readStoredToken();
  sessionToken = readStored(SESSION_KEY);
  piUser = readStoredUser();

  window.PiAuth = {
    init: init,
    authenticate: authenticate,
    authenticateWithTimeout: authenticateWithTimeout,
    createPayment: createPayment,
    completeIncompletePayment: completeIncompletePayment,
    accessToken: function () {
      return accessToken || readStoredToken();
    },
    sessionToken: function () {
      return sessionToken || readStored(SESSION_KEY);
    },
    user: function () {
      return piUser || readStoredUser();
    },
  };
})();

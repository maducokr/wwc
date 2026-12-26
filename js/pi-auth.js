(function () {
  const TOKEN_KEY = "robo-ad-maze-pi-access-token";
  let initPromise = null;
  let authPromise = null;
  let accessToken = "";

  function readStoredToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || "";
    } catch (error) {
      return "";
    }
  }

  function storeAccessToken(token) {
    accessToken = String(token || "");
    try {
      if (accessToken) localStorage.setItem(TOKEN_KEY, accessToken);
      else localStorage.removeItem(TOKEN_KEY);
    } catch (error) {
      /* ignore storage failures */
    }
    return accessToken;
  }

  function onIncompletePaymentFound(payment) {
    console.warn("Incomplete Pi payment found:", payment && payment.identifier);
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

  function init() {
    if (initPromise) return initPromise;
    initPromise = waitForSdk(8000)
      .then((Pi) => Pi.init({ version: "2.0" }))
      .then(() => true)
      .catch((error) => {
        initPromise = null;
        throw error;
      });
    return initPromise;
  }

  function authenticate() {
    if (authPromise) return authPromise;
    authPromise = init()
      .then(() => window.Pi.authenticate(["username"], onIncompletePaymentFound))
      .then((auth) => storeAccessToken(auth && auth.accessToken))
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
        window.setTimeout(() => resolve(accessToken || readStoredToken()), waitMs);
      }),
    ]);
  }

  accessToken = readStoredToken();

  window.PiAuth = {
    init: init,
    authenticate: authenticate,
    authenticateWithTimeout: authenticateWithTimeout,
    accessToken: function () {
      return accessToken || readStoredToken();
    },
  };
})();

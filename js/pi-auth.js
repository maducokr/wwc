(function () {
  const TOKEN_KEY = "robo-ad-maze-pi-access-token";
  const SESSION_KEY = "robo-ad-maze-pi-session-token";
  const USER_KEY = "robo-ad-maze-pi-user";
  const APP_STUDIO_LOGIN_URL =
    "https://backend.appstudio-u7cm9zhmha0ruwv8.piappengine.com/pi/auth/v1/login";
  let initPromise = null;
  let authPromise = null;
  let accessToken = "";
  let sessionToken = "";
  let piUser = null;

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

  async function exchangeAccessToken(token) {
    const access = String(token || accessToken || readStoredToken());
    if (!access) {
      throw new Error("pi_access_token_missing");
    }
    const response = await fetch(APP_STUDIO_LOGIN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accessToken: access }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error((data && data.error) || "pi_appstudio_login_failed");
      error.status = response.status;
      throw error;
    }
    if (!data || !data.sessionToken) {
      throw new Error("pi_session_token_missing");
    }
    return storeSession(data);
  }

  async function createAppSession(token) {
    if (!window.RoboApi || !window.RoboApi.piLogin) {
      throw new Error("pi_app_login_unavailable");
    }
    return window.RoboApi.piLogin(token || accessToken || readStoredToken());
  }

  function authenticate() {
    if (authPromise) return authPromise;
    authPromise = init()
      .then(() => window.Pi.authenticate(["username"], onIncompletePaymentFound))
      .then((auth) => storeAccessToken(auth && auth.accessToken))
      .then((token) => exchangeAccessToken(token))
      .then((studio) =>
        createAppSession(accessToken).then((appSession) => ({
          sessionToken: studio.sessionToken,
          user: studio.user,
          appSession: appSession,
        }))
      )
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
      const studioReady = sessionToken || readStored(SESSION_KEY)
        ? Promise.resolve({
            sessionToken: sessionToken || readStored(SESSION_KEY),
            user: piUser || readStoredUser(),
          })
        : exchangeAccessToken(token);
      return studioReady.then((studio) =>
        createAppSession(token).then((appSession) => ({
          sessionToken: studio.sessionToken,
          user: studio.user,
          appSession: appSession,
        }))
      );
    });
  }

  accessToken = readStoredToken();
  sessionToken = readStored(SESSION_KEY);
  piUser = readStoredUser();

  window.PiAuth = {
    init: init,
    authenticate: authenticate,
    authenticateWithTimeout: authenticateWithTimeout,
    exchangeAccessToken: exchangeAccessToken,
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

(function () {
  const TOKEN_KEY = "robo-ad-maze-session";

  function token() {
    return localStorage.getItem(TOKEN_KEY) || "";
  }

  function setToken(value) {
    if (value) localStorage.setItem(TOKEN_KEY, value);
    else localStorage.removeItem(TOKEN_KEY);
  }

  async function request(path, options) {
    const headers = Object.assign({ "Content-Type": "application/json" }, (options && options.headers) || {});
    if (token()) headers.Authorization = "Bearer " + token();
    const response = await fetch(path, Object.assign({}, options, { headers: headers }));
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.error || "request_failed");
      error.status = response.status;
      error.code = data.error;
      throw error;
    }
    return data;
  }

  window.RoboApi = {
    token: token,
    setToken: setToken,
    health: function () {
      return request("/api/health");
    },
    bootstrap: function () {
      return request("/api/bootstrap");
    },
    rankings: function () {
      return request("/api/rankings");
    },
    signup: function (body) {
      return request("/api/signup", { method: "POST", body: JSON.stringify(body) });
    },
    login: function (body) {
      return request("/api/login", { method: "POST", body: JSON.stringify(body) });
    },
    piLogin: function (accessToken) {
      return request("/api/pi-login", { method: "POST", body: JSON.stringify({ accessToken: accessToken }) });
    },
    registerRobot: function (body) {
      return request("/api/robots", { method: "POST", body: JSON.stringify(body) });
    },
    subscribe: function (body) {
      return request("/api/subscribe", { method: "POST", body: JSON.stringify(body) });
    },
    prize: function (body) {
      return request("/api/prize", { method: "POST", body: JSON.stringify(body) });
    },
    startGame: function (body) {
      return request("/api/game/start", { method: "POST", body: JSON.stringify(body) });
    },
    depositWwc: function (body) {
      return request("/api/wwc/deposit", { method: "POST", body: JSON.stringify(body || {}) });
    },
    betWwc: function (body) {
      return request("/api/wwc/bet", { method: "POST", body: JSON.stringify(body || {}) });
    },
    approvePayment: function (body) {
      return request("/api/payments/approve", { method: "POST", body: JSON.stringify(body) });
    },
    completePayment: function (body) {
      return request("/api/payments/complete", { method: "POST", body: JSON.stringify(body) });
    },
    incompletePayment: function (body) {
      return request("/api/payments/incomplete", { method: "POST", body: JSON.stringify(body) });
    },
  };
})();

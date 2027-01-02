(function () {
  const STORAGE_KEY = "robo-ad-maze-app";
  const PRIZE_USD = 1.17;
  const BET_USD = 1;
  const GAME_FEE_USD = 0.013;
  const DEFAULT_PLAN_ID = "monthly";
  const MONTHLY_FEE_KRW = 300000;
  const LEDGER_FEE_KRW = 270000;
  const FALLBACK_USD_KRW = 1335.4;
  const FALLBACK_PI_USD = 0.0544;
  const SUBSCRIBE_COIN = "Pi";
  const PRIZE_COIN = "WWC";
  const WWC_TOTAL_SUPPLY = 314159000;
  const WWC_START_PRICE_USD = 1;
  const WWC_PRICE_ISSUE_UNIT = 100;
  const PLATFORM_WALLETS = {
    piReceive: "GDEMOROBOADPIRECIEVEWALLETADDRESS01",
    wwcPay: "WDEMOROBOADWWCPRIZEPAYWALLETADDR01",
  };
  const TYPE_KEYS = {
    human: "typeHuman",
    dog: "typeDog",
    weapon: "typeWeapon",
    drone: "typeDrone",
    industrial: "typeIndustrial",
    service: "typeService",
    other: "typeOther",
  };
  const PLAN_KEYS = {
    monthly: { name: "planMonthlyName", desc: "planMonthlyDesc" },
  };
  const COMPANIES = [
    { id: "hanbit", name: "한빛로보틱스", short: "HANBIT", color: "#1f6feb", homepage: "company.html?id=hanbit" },
    { id: "nebal", name: "네발로보", short: "NEBAL", color: "#d97706", homepage: "company.html?id=nebal" },
    { id: "ares", name: "아레스모빌", short: "ARES", color: "#6b7280", homepage: "company.html?id=ares" },
    { id: "skyon", name: "스카이온드론", short: "SKYON", color: "#0ea5e9", homepage: "company.html?id=skyon" },
    { id: "mecha", name: "메카워크스", short: "MECHA", color: "#16a34a", homepage: "company.html?id=mecha" },
    { id: "careo", name: "케어오", short: "CAREO", color: "#db2777", homepage: "company.html?id=careo" },
  ];
  const DEFAULT_ROBOTS = [
    { id: "h1", name: "한빛 H1", type: "human", companyId: "hanbit", color: "#1f6feb" },
    { id: "d1", name: "네발 D1", type: "dog", companyId: "nebal", color: "#d97706" },
    { id: "w1", name: "아레스 W1", type: "weapon", companyId: "ares", color: "#6b7280" },
    { id: "s1", name: "스카이 S1", type: "drone", companyId: "skyon", color: "#0ea5e9" },
    { id: "m1", name: "메카 M1", type: "industrial", companyId: "mecha", color: "#16a34a" },
    { id: "c1", name: "케어 C1", type: "service", companyId: "careo", color: "#db2777" },
  ];
  const MOCK_ROBOT_IDS = DEFAULT_ROBOTS.map((robot) => robot.id);
  const PLANS = [{ id: "monthly", price: MONTHLY_FEE_KRW }];

  const state = {
    mazes: [],
    selectedMazeId: null,
    selectedRobotId: null,
    robotPos: null,
    user: null,
    robots: DEFAULT_ROBOTS.slice(),
    companies: COMPANIES.slice(),
    planId: "monthly",
    subscribed: false,
    wallet: 0,
    wwcIssued: 0,
    usdKrw: FALLBACK_USD_KRW,
    piUsd: FALLBACK_PI_USD,
    prizeMonth: "",
    dailyDate: "",
    dailyPaid: 0,
    dailyPaidUsd: 0,
    subscriptions: [],
    wonMazeIds: [],
    successRecords: [],
    typeFilter: "all",
    awardedThisRun: false,
    energySuccess: false,
    marqueeSpeed: 50,
    searching: false,
    lang: "ko",
    country: "KR",
    dbMode: false,
    gameFee: { enabled: false, minWwc: 1, feeWwc: 0.013, betUsd: 1, feeUsd: 0.013, prizeUsd: 1.17, unlocked: false, dexReady: false },
  };

  function t(key, vars) {
    return window.I18n.t(key, vars);
  }

  function typeLabel(type) {
    return t(TYPE_KEYS[type] || "typeHuman");
  }

  function planName(plan) {
    return t(PLAN_KEYS[plan.id].name);
  }

  function planDesc(plan) {
    return t(PLAN_KEYS[plan.id].desc);
  }

  const els = {
    menuButton: document.getElementById("menuButton"),
    sideMenu: document.getElementById("sideMenu"),
    menuBackdrop: document.getElementById("menuBackdrop"),
    planGrid: document.getElementById("planGrid"),
    headerStatus: document.getElementById("headerStatus"),
    statRobot: document.getElementById("statRobot"),
    statDailyPrize: document.getElementById("statDailyPrize"),
    statWallet: document.getElementById("statWallet"),
    gameMazeImage: document.getElementById("gameMazeImage"),
    gameRobotImage: document.getElementById("gameRobotImage"),
    robotToken: document.getElementById("robotToken"),
    gameStatus: document.getElementById("gameStatus"),
    gameFeeNotice: document.getElementById("gameFeeNotice"),
    gameIntro: document.getElementById("gameIntro"),
    prizeResult: document.getElementById("prizeResult"),
    prizeClaimButton: document.getElementById("prizeClaimButton"),
    gameStage: document.getElementById("gameStage"),
    mazeTrail: document.getElementById("mazeTrail"),
    searchStats: document.getElementById("searchStats"),
    energyHint: document.getElementById("energyHint"),
    energyRowAvatar: document.getElementById("energyRowAvatar"),
    energyRowModelName: document.getElementById("energyRowModelName"),
    energyRowAvatarLabel: document.getElementById("energyRowAvatarLabel"),
    energyTrack: document.getElementById("energyTrack"),
    energyFill: document.getElementById("energyFill"),
    energyChargeTrack: document.getElementById("energyChargeTrack"),
    energyChargeFill: document.getElementById("energyChargeFill"),
    startSearchButton: document.getElementById("startSearchButton"),
    gameRobotSelectButton: document.getElementById("gameRobotSelectButton"),
    searchControls: document.getElementById("searchControls"),
    coinRow: document.getElementById("coinRow"),
    payWalletPanel: document.getElementById("payWalletPanel"),
    walletPanel: document.getElementById("walletPanel"),
    gameAdBanner: document.getElementById("gameAdBanner"),
    typeFilter: document.getElementById("typeFilter"),
    homeRobotMarquee: document.getElementById("homeRobotMarquee"),
    robotsRobotMarquee: document.getElementById("robotsRobotMarquee"),
    homeRobotNotice: document.getElementById("homeRobotNotice"),
    robotSelectNotice: document.getElementById("robotSelectNotice"),
    rankBoard: document.getElementById("rankBoard"),
    rankNotice: document.getElementById("rankNotice"),
    companyHomeTitle: document.getElementById("companyHomeTitle"),
    companyHomeAddress: document.getElementById("companyHomeAddress"),
    companyHomeFrame: document.getElementById("companyHomeFrame"),
    companyHomeOpen: document.getElementById("companyHomeOpen"),
    companyGameButton: document.getElementById("companyGameButton"),
  };

  function localeNumber(value) {
    return Number(value).toLocaleString(window.I18n.locale(), {
      minimumFractionDigits: 0,
      maximumFractionDigits: 4,
    });
  }

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  function currentMonthKey() {
    const now = new Date();
    return now.getFullYear() + "-" + pad2(now.getMonth() + 1);
  }

  function currentDayKey() {
    return currentMonthKey() + "-" + pad2(new Date().getDate());
  }

  function roundMoney(value) {
    return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
  }

  function defaultPlan() {
    return PLANS.find((plan) => plan.id === DEFAULT_PLAN_ID) || PLANS[0];
  }

  function krwAmount(value) {
    return t("krwAmount", { amount: localeNumber(value) });
  }

  function monthlyFeePi() {
    const usd = MONTHLY_FEE_KRW / state.usdKrw;
    return roundMoney(usd / state.piUsd);
  }

  function roundPrice(value) {
    return Math.round((Number(value) + Number.EPSILON) * 10000) / 10000;
  }

  function wwcPriceUsd() {
    return roundPrice(WWC_START_PRICE_USD + (Number(state.wwcIssued) || 0) / WWC_PRICE_ISSUE_UNIT);
  }

  function roundWwc(value) {
    return Math.round((Number(value) + Number.EPSILON) * 10000) / 10000;
  }

  function usdToWwc(usd) {
    return roundWwc(Number(usd) / wwcPriceUsd());
  }

  function krwToUsd(krw) {
    return Number(krw) / state.usdKrw;
  }

  function krwToWwc(krw) {
    return usdToWwc(krwToUsd(krw));
  }

  function priceNumber(value) {
    return Number(value).toLocaleString(window.I18n.locale(), {
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
    });
  }

  function wwcPriceText() {
    return t("wwcPriceNow", {
      start: priceNumber(WWC_START_PRICE_USD),
      price: priceNumber(wwcPriceUsd()),
    });
  }

  function subscribeAmount(plan) {
    return krwAmount(plan.price) + " · " + piAmount(monthlyFeePi());
  }

  function defaultSubscriptions(month) {
    const plan = defaultPlan();
    return COMPANIES.map((company) => ({
      companyId: company.id,
      company: company.name,
      planId: plan.id,
      price: LEDGER_FEE_KRW,
      month: month,
      demo: true,
    }));
  }

  function ensurePeriod() {
    const month = currentMonthKey();
    const day = currentDayKey();
    if (state.prizeMonth !== month) {
      state.prizeMonth = month;
      state.subscriptions = defaultSubscriptions(month);
    }
    if (!Array.isArray(state.subscriptions) || !state.subscriptions.length) {
      state.subscriptions = defaultSubscriptions(month);
    }
    state.subscriptions = state.subscriptions.filter((item) => item.month === month);
    state.subscriptions.forEach((item) => {
      item.price = LEDGER_FEE_KRW;
      item.planId = DEFAULT_PLAN_ID;
    });
    COMPANIES.forEach((company) => {
      const exists = state.subscriptions.some(
        (item) => item.companyId === company.id || item.company === company.name
      );
      if (!exists) {
        const plan = defaultPlan();
        state.subscriptions.push({
          companyId: company.id,
          company: company.name,
          planId: plan.id,
          price: LEDGER_FEE_KRW,
          month: month,
          demo: true,
        });
      }
    });
    if (state.dailyDate !== day) {
      state.dailyDate = day;
      state.dailyPaid = 0;
      state.dailyPaidUsd = 0;
    }
    state.dailyPaid = roundMoney(state.dailyPaid || 0);
    state.dailyPaidUsd = roundMoney(state.dailyPaidUsd || 0);
  }

  function monthlySubscriptionTotal() {
    ensurePeriod();
    return roundMoney(state.subscriptions.reduce((sum, item) => sum + (Number(item.price) || 0), 0));
  }

  function dailyPrizeBudgetUsd() {
    return PRIZE_USD;
  }

  function dailyPrizeBudget() {
    return usdToWwc(PRIZE_USD);
  }

  function dailyPrizePaid() {
    ensurePeriod();
    return roundMoney(state.dailyPaid || 0);
  }

  function dailyPrizeRemainingUsd() {
    ensurePeriod();
    return Math.max(0, dailyPrizeBudgetUsd() - (Number(state.dailyPaidUsd) || 0));
  }

  function dailyPrizeRemaining() {
    return usdToWwc(dailyPrizeRemainingUsd());
  }

  function prizePerWin() {
    return usdToWwc(PRIZE_USD);
  }

  function recordSubscription(companyName, plan) {
    ensurePeriod();
    const month = currentMonthKey();
    const name = String(companyName || "").trim();
    const company = state.companies.find((item) => item.name === name);
    const existing = state.subscriptions.find(
      (item) => item.company === name || (company && item.companyId === company.id)
    );
    const entry = {
      companyId: company ? company.id : existing ? existing.companyId : "",
      company: name,
      planId: plan.id,
      price: LEDGER_FEE_KRW,
      month: month,
      demo: false,
    };
    if (existing) Object.assign(existing, entry);
    else state.subscriptions.push(entry);
  }

  function piAmount(value) {
    return localeNumber(value) + " " + SUBSCRIBE_COIN;
  }

  function wwcAmount(value) {
    const usd = roundWwc(Number(value) * wwcPriceUsd());
    return localeNumber(value) + " " + PRIZE_COIN + " ($" + localeNumber(usd) + ")";
  }

  function wwcRankAmount(value) {
    return localeNumber(value) + " " + PRIZE_COIN;
  }

  function wwcRemainingSupply() {
    return roundMoney(Math.max(0, WWC_TOTAL_SUPPLY - (Number(state.wwcIssued) || 0)));
  }

  function signupCoin() {
    const role = document.getElementById("signupRole");
    return role && role.value === "company" ? SUBSCRIBE_COIN : PRIZE_COIN;
  }

  function currentUserWallet() {
    return (state.user && state.user.walletAddress) || t("needWallet");
  }

  function maskWalletAddress(address) {
    const value = String(address || "").trim();
    if (!value) return "";
    if (value.length <= 8) return value;
    return value.slice(0, 4) + "..." + value.slice(-4);
  }

  function rankWalletLabel(address) {
    const value = String(address || "").trim();
    if (!value) return "";
    if (value.length <= 10) return value;
    return value.slice(0, 5) + "...." + value.slice(-5);
  }

  function rankCountryName(code) {
    const value = String(code || "").trim();
    if (!value || !window.I18n || !Array.isArray(window.I18n.countries)) return "";
    const country = window.I18n.countries.find((item) => item.code === value);
    return country ? country.name : value;
  }

  function userDisplayName() {
    if (!state.user) return t("guest");
    const maskedWallet = maskWalletAddress(state.user.walletAddress);
    if (maskedWallet) return maskedWallet;
    if (state.user.role === "company") return state.user.name;
    return maskWalletAddress(state.user.piId || state.user.name) || state.user.piId || state.user.name;
  }

  function updateSignupIdentityField() {
    const role = document.getElementById("signupRole");
    const text = document.getElementById("signupIdentityText");
    const input = document.getElementById("signupIdentityInput");
    if (!role || !text || !input) return;
    const isCompany = role.value === "company";
    text.textContent = isCompany ? t("companyName") : t("piIdOrMail");
    input.placeholder = isCompany ? t("companyPlaceholder") : t("piIdOrMail");
    input.maxLength = isCompany ? 24 : 80;
    const walletInput = document.querySelector('#signupForm input[name="walletAddress"]');
    const homepageLabel = document.getElementById("signupHomepageLabel");
    const homepageInput = document.getElementById("signupHomepageInput");
    const kybLabel = document.getElementById("signupKybLabel");
    const kybInput = document.getElementById("signupKybInput");
    if (walletInput) {
      walletInput.placeholder = isCompany ? t("walletPlaceholderPi") : t("walletPlaceholderWwc");
    }
    if (kybLabel) kybLabel.hidden = !isCompany;
    const kybText = document.getElementById("signupKybText");
    if (kybText) kybText.textContent = t("kybIdOrMail");
    if (kybInput) {
      kybInput.required = isCompany;
      kybInput.placeholder = t("kybIdOrMail");
      if (!isCompany) kybInput.value = "";
    }
    if (homepageLabel) homepageLabel.hidden = !isCompany;
    if (homepageInput) {
      homepageInput.required = isCompany;
      if (!isCompany) homepageInput.value = "";
    }
  }

  function fillCountrySelect() {
    const current = state.country || "KR";
    ["signupCountryCode", "menuLanguage"].forEach((id) => {
      const select = document.getElementById(id);
      if (!select) return;
      select.innerHTML = "";
      window.I18n.countries.forEach((country) => {
        const option = document.createElement("option");
        option.value = country.code;
        option.textContent = id === "menuLanguage" ? country.name : country.dial + " " + country.name;
        select.appendChild(option);
      });
      select.value = current;
    });
  }

  function setLoginRole(role) {
    const nextRole = role === "company" ? "company" : "member";
    const input = document.getElementById("loginRole");
    if (input) input.value = nextRole;
    document.querySelectorAll("#loginRolePick button").forEach((button) => {
      button.classList.toggle("active", button.dataset.role === nextRole);
    });
  }

  function identityMatches(user, identity) {
    if (!user || !identity) return false;
    const value = identity.trim();
    const lower = value.toLowerCase();
    return [user.piId, user.name, user.email].some((item) => {
      const text = String(item || "").trim();
      return text === value || text.toLowerCase() === lower;
    });
  }

  function applyLanguage() {
    window.I18n.setLanguage(state.lang || "ko");
    window.I18n.applyStatic();
    fillCountrySelect();
    updateSignupIdentityField();
    renderCoinRow();
    renderTypeFilter();
    renderRobots();
    renderPlans();
    renderPayWallets();
    renderWallets();
    renderHomeAds();
    renderRankings();
    updateHeader();
    refreshGameLanguage();
    fitMenuButtons();
  }

  function fitMenuButtons() {
    const buttons = Array.from(document.querySelectorAll(".menu-list button"));
    if (!buttons.length) return;
    buttons.forEach((button) => {
      button.style.width = "max-content";
      button.style.minWidth = "0";
    });
    const widest = Math.ceil(Math.max.apply(null, buttons.map((button) => button.getBoundingClientRect().width)));
    document.documentElement.style.setProperty("--menu-button-width", widest + "px");
    const language = document.querySelector(".menu-language");
    const select = document.getElementById("menuLanguage");
    if (language && select && select.options.length) {
      const probe = document.createElement("span");
      const selectStyle = getComputedStyle(select);
      probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;";
      probe.style.fontFamily = selectStyle.fontFamily;
      probe.style.fontSize = Math.max(parseFloat(selectStyle.fontSize) || 16, 16) + "px";
      probe.style.fontWeight = selectStyle.fontWeight;
      probe.style.letterSpacing = selectStyle.letterSpacing;
      document.body.appendChild(probe);
      const selected = select.options[select.selectedIndex] || select.options[0];
      probe.textContent = selected.textContent;
      const textWidth = probe.getBoundingClientRect().width;
      probe.remove();
      const languageWidth = Math.ceil(textWidth + 86);
      language.style.width = languageWidth + "px";
    }
    buttons.forEach((button) => {
      button.style.width = "";
      button.style.minWidth = "";
    });
  }

  function setCountryLanguage(countryCode) {
    const country = window.I18n.countryByCode(countryCode);
    state.country = country.code;
    state.lang = country.lang;
    window.I18n.country = country.code;
    if (state.user) {
      state.user.lang = country.lang;
      state.user.country = country.code;
    }
    saveState();
    applyLanguage();
  }

  function walletBox(title, address, note) {
    return (
      '<div class="wallet-box"><strong>' +
      title +
      "</strong><code>" +
      address +
      "</code><span>" +
      note +
      "</span></div>"
    );
  }

  function svgUrl(svg) {
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  function companyOf(robot) {
    return (
      state.companies.find((company) => company.id === robot.companyId) || {
        id: robot.companyId || "custom",
        name: robot.companyName || t("customMaker"),
        short: (robot.companyName || "AD").slice(0, 8).toUpperCase(),
        color: robot.color || "#1f6feb",
        homepage: robot.homepage || "",
      }
    );
  }

  function logoSvg(company) {
    const color = company.color || "#1f6feb";
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 120">' +
      '<rect width="360" height="120" rx="18" fill="#f4f4f5"/>' +
      '<rect x="16" y="18" width="84" height="84" rx="20" fill="' +
      color +
      '"/>' +
      '<circle cx="58" cy="60" r="22" fill="#ffffff"/>' +
      '<text x="58" y="67" text-anchor="middle" font-size="22" font-family="Arial" font-weight="700" fill="' +
      color +
      '">' +
      company.short.slice(0, 1) +
      "</text>" +
      '<text x="118" y="54" font-size="28" font-family="Arial" font-weight="700" fill="#111111">' +
      company.short +
      "</text>" +
      '<text x="118" y="84" font-size="18" font-family="Arial" fill="#8e8e93">' +
      company.name +
      "</text>" +
      "</svg>"
    );
  }

  function logoUrl(company) {
    return svgUrl(logoSvg(company));
  }

  function robotSvg(robot) {
    const color = robot.color || "#3498db";
    const type = robot.type;
    if (type === "dog") {
      return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' +
        '<ellipse cx="62" cy="62" rx="34" ry="18" fill="' + color + '"/>' +
        '<circle cx="92" cy="50" r="14" fill="' + color + '"/>' +
        '<rect x="28" y="74" width="8" height="24" rx="3" fill="#d0d7de"/>' +
        '<rect x="48" y="74" width="8" height="24" rx="3" fill="#d0d7de"/>' +
        '<rect x="70" y="74" width="8" height="24" rx="3" fill="#d0d7de"/>' +
        '<rect x="88" y="74" width="8" height="24" rx="3" fill="#d0d7de"/>' +
        '<circle cx="96" cy="48" r="3" fill="#102018"/>' +
        "</svg>"
      );
    }
    if (type === "weapon") {
      return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' +
        '<rect x="18" y="58" width="84" height="28" rx="8" fill="' + color + '"/>' +
        '<rect x="34" y="40" width="40" height="22" rx="6" fill="#9aa5b1"/>' +
        '<rect x="70" y="46" width="32" height="8" rx="3" fill="#d0d7de"/>' +
        '<circle cx="34" cy="90" r="10" fill="#1f2933"/>' +
        '<circle cx="86" cy="90" r="10" fill="#1f2933"/>' +
        "</svg>"
      );
    }
    if (type === "drone") {
      return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' +
        '<rect x="46" y="50" width="28" height="20" rx="6" fill="' + color + '"/>' +
        '<rect x="18" y="56" width="84" height="6" rx="3" fill="#d0d7de"/>' +
        '<rect x="57" y="28" width="6" height="64" rx="3" fill="#d0d7de"/>' +
        '<circle cx="24" cy="40" r="12" fill="none" stroke="' + color + '" stroke-width="4"/>' +
        '<circle cx="96" cy="40" r="12" fill="none" stroke="' + color + '" stroke-width="4"/>' +
        '<circle cx="24" cy="80" r="12" fill="none" stroke="' + color + '" stroke-width="4"/>' +
        '<circle cx="96" cy="80" r="12" fill="none" stroke="' + color + '" stroke-width="4"/>' +
        "</svg>"
      );
    }
    if (type === "industrial") {
      return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' +
        '<rect x="22" y="78" width="40" height="18" rx="4" fill="' + color + '"/>' +
        '<rect x="38" y="40" width="12" height="40" rx="4" fill="#d0d7de"/>' +
        '<rect x="38" y="34" width="46" height="12" rx="4" fill="' + color + '"/>' +
        '<rect x="78" y="34" width="12" height="28" rx="4" fill="#d0d7de"/>' +
        "</svg>"
      );
    }
    if (type === "service") {
      return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' +
        '<rect x="34" y="28" width="52" height="58" rx="16" fill="' + color + '"/>' +
        '<circle cx="50" cy="52" r="6" fill="#102018"/>' +
        '<circle cx="70" cy="52" r="6" fill="#102018"/>' +
        '<rect x="48" y="68" width="24" height="6" rx="3" fill="#f4f7fa"/>' +
        '<rect x="42" y="88" width="12" height="12" rx="3" fill="#d0d7de"/>' +
        '<rect x="66" y="88" width="12" height="12" rx="3" fill="#d0d7de"/>' +
        "</svg>"
      );
    }
    if (type === "other") {
      return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' +
        '<rect x="28" y="28" width="64" height="64" rx="18" fill="' + color + '"/>' +
        '<circle cx="60" cy="52" r="10" fill="#ffffff"/>' +
        '<rect x="42" y="68" width="36" height="8" rx="4" fill="#ffffff"/>' +
        "</svg>"
      );
    }
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' +
      '<circle cx="60" cy="28" r="14" fill="' + color + '"/>' +
      '<rect x="42" y="44" width="36" height="38" rx="10" fill="' + color + '"/>' +
      '<rect x="24" y="48" width="14" height="28" rx="6" fill="' + color + '"/>' +
      '<rect x="82" y="48" width="14" height="28" rx="6" fill="' + color + '"/>' +
      '<rect x="46" y="84" width="10" height="22" rx="4" fill="#d0d7de"/>' +
      '<rect x="64" y="84" width="10" height="22" rx="4" fill="#d0d7de"/>' +
      "</svg>"
    );
  }

  function robotImageUrl(robot) {
    return robot.imageUrl || svgUrl(robotSvg(robot));
  }

  const robotAvatarCache = {};
  let energyHintRenderId = 0;

  function loadImageSrc(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("avatar"));
      image.src = src;
    });
  }

  function robotAvatarUrl(robot) {
    const source = robotImageUrl(robot);
    const key = String((robot && robot.id) || "") + "|" + source;
    if (robotAvatarCache[key]) return Promise.resolve(robotAvatarCache[key]);
    return loadImageSrc(source).then((image) => {
      const size = 64;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = "#f4f4f5";
      ctx.fillRect(0, 0, size, size);
      const width = image.naturalWidth || image.width || size;
      const height = image.naturalHeight || image.height || size;
      const side = Math.min(width, height) || size;
      const sx = (width - side) / 2;
      const sy = (height - side) / 2;
      ctx.drawImage(image, sx, sy, side, side, 0, 0, size, size);
      const url = canvas.toDataURL("image/png");
      robotAvatarCache[key] = url;
      return url;
    });
  }

  function applyRobotAvatar(img, robot) {
    if (!img) return;
    if (!robot) {
      img.hidden = true;
      img.removeAttribute("src");
      img.alt = "";
      return;
    }
    img.hidden = false;
    img.alt = robot.name;
    img.src = robotImageUrl(robot);
    robotAvatarUrl(robot)
      .then((url) => {
        if (!img.isConnected) return;
        img.src = url;
      })
      .catch(() => {});
  }

  function renderGameIntro() {
    if (!els.gameIntro) return;
    const robot = selectedRobot();
    if (!robot) {
      els.gameIntro.hidden = true;
      els.gameIntro.textContent = "";
      return;
    }
    els.gameIntro.hidden = false;
    els.gameIntro.textContent = "";
    const label = document.createElement("span");
    label.textContent = typeLabel(robot.type) + " " + robot.name;
    const avatar = document.createElement("img");
    avatar.className = "game-intro-avatar";
    const avatarLabel = document.createElement("span");
    avatarLabel.className = "game-intro-avatar-label";
    avatarLabel.textContent = t("avatarLabel");
    els.gameIntro.appendChild(label);
    els.gameIntro.appendChild(avatar);
    els.gameIntro.appendChild(avatarLabel);
    applyRobotAvatar(avatar, robot);
  }

  function updateEnergyRowAvatar() {
    const robot = selectedRobot();
    applyRobotAvatar(els.energyRowAvatar, robot);
    if (els.energyRowModelName) {
      if (!robot) {
        els.energyRowModelName.hidden = true;
        els.energyRowModelName.textContent = "";
      } else {
        els.energyRowModelName.hidden = false;
        els.energyRowModelName.textContent = robot.name;
      }
    }
    if (!els.energyRowAvatarLabel) return;
    if (!robot) {
      els.energyRowAvatarLabel.hidden = true;
      els.energyRowAvatarLabel.textContent = "";
      return;
    }
    els.energyRowAvatarLabel.hidden = false;
    els.energyRowAvatarLabel.textContent = t("avatarLabel");
  }

  function promoImagesFor(robot) {
    const uploaded = Array.isArray(robot && robot.promoImages)
      ? robot.promoImages.filter((item) => String(item || "").indexOf("data:image/") === 0)
      : [];
    if (uploaded.length) return uploaded.slice(0, MAX_PROMO_IMAGES);
    if (robot && robot.imageUrl) return [robot.imageUrl];
    return [logoUrl(companyOf(robot || {}))];
  }

  function stopPromoRotation() {
    if (promoTimer) {
      window.clearInterval(promoTimer);
      promoTimer = 0;
    }
  }

  function startPromoRotation(robot) {
    stopPromoRotation();
    const images = promoImagesFor(robot);
    if (images.length < 2) return;
    promoTimer = window.setInterval(() => {
      promoIndex = (promoIndex + 1) % images.length;
      const img = els.gameAdBanner && els.gameAdBanner.querySelector("img");
      if (img) img.src = images[promoIndex];
    }, PROMO_ROTATE_MS);
  }

  function isUnreplacedMockRobot(robot) {
    return MOCK_ROBOT_IDS.indexOf(robot.id) !== -1 && !robot.imageUrl;
  }

  function placeRegisteredRobot(robot) {
    const index = state.robots.findIndex(isUnreplacedMockRobot);
    if (index >= 0) {
      robot.id = state.robots[index].id;
      state.robots[index] = robot;
      return robot;
    }
    state.robots.push(robot);
    return robot;
  }

  function applyRegisteredRobots(registered) {
    state.robots = DEFAULT_ROBOTS.map((robot) => Object.assign({}, robot));
    registered.forEach((robot) => {
      const copy = Object.assign({}, robot);
      if (MOCK_ROBOT_IDS.indexOf(copy.id) !== -1 && copy.imageUrl) {
        const index = state.robots.findIndex((item) => item.id === copy.id);
        if (index >= 0) {
          state.robots[index] = copy;
          return;
        }
      }
      placeRegisteredRobot(copy);
    });
  }

  function loadImageFile(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error(t("imageReadError")));
      };
      image.src = url;
    });
  }

  function toRobotImageDataUrl(image) {
    const size = 512;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    const side = Math.min(image.width, image.height);
    const sx = (image.width - side) / 2;
    const sy = (image.height - side) / 2;
    ctx.fillStyle = "#f4f4f5";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(image, sx, sy, side, side, 0, 0, size, size);
    return canvas.toDataURL("image/jpeg", 0.88);
  }

  async function robotImageFromFile(file) {
    if (!file) throw new Error(t("pickGalleryImage"));
    if (!file.type || file.type.indexOf("image/") !== 0) {
      throw new Error(t("imageOnly"));
    }
    const image = await loadImageFile(file);
    return toRobotImageDataUrl(image);
  }

  async function promoImagesFromFiles(fileList) {
    const files = Array.prototype.slice.call(fileList || []);
    if (!files.length) throw new Error(t("pickGalleryImage"));
    if (files.length > MAX_PROMO_IMAGES) throw new Error(t("tooManyImages"));
    const images = [];
    for (let i = 0; i < files.length; i += 1) {
      images.push(await robotImageFromFile(files[i]));
    }
    return images;
  }

  async function previewRobotImage(fileList) {
    const preview = document.getElementById("robotImagePreview");
    const previewList = document.getElementById("robotImagePreviewList");
    if (!fileList || !fileList.length) {
      preview.hidden = true;
      previewList.innerHTML = "";
      return;
    }
    const images = await promoImagesFromFiles(fileList);
    previewList.innerHTML = images
      .map((src) => '<img alt="' + t("previewAlt") + '" src="' + src + '" />')
      .join("");
    preview.hidden = false;
  }

  function withSubject(name) {
    if (state.lang !== "ko") return name;
    const last = name.charCodeAt(name.length - 1);
    if (last >= 0xac00 && last <= 0xd7a3) {
      return name + ((last - 0xac00) % 28 !== 0 ? "이" : "가");
    }
    return name + "이(가)";
  }

  function avatarStatusName(robot, withParticle) {
    if (!robot || !robot.name) return "";
    const name = robot.name + " " + t("avatarLabel");
    return withParticle ? withSubject(name) : name;
  }

  function gameStatusVars(key, vars) {
    const robot = selectedRobot();
    if (!robot) return vars || null;
    if (key === "searchDeadEnd") return { name: avatarStatusName(robot, false) };
    if (key === "searching" || key === "searchNearExit" || key === "searchFound") {
      return { name: avatarStatusName(robot, true) };
    }
    return vars || null;
  }

  function selectedRobot() {
    return state.robots.find((robot) => robot.id === state.selectedRobotId) || null;
  }

  function selectedMaze() {
    return state.mazes.find((maze) => maze.id === state.selectedMazeId) || null;
  }

  function savedLanguagePreference() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      return Boolean(saved && saved.lang && saved.country);
    } catch (error) {
      return false;
    }
  }

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!saved) return;
      state.user = saved.user || null;
      if (state.user && state.user.role !== "company") {
        state.user.piId = state.user.piId || state.user.name || "";
        state.user.name = state.user.piId;
      }
      state.selectedRobotId = saved.selectedRobotId || null;
      state.planId = DEFAULT_PLAN_ID;
      state.subscribed = Boolean(saved.subscribed);
      state.wallet = Number(saved.wallet) || 0;
      if (state.wallet > WWC_TOTAL_SUPPLY) state.wallet = 0;
      state.wwcIssued = Number(saved.wwcIssued) || 0;
      if (state.wwcIssued > WWC_TOTAL_SUPPLY) state.wwcIssued = WWC_TOTAL_SUPPLY;
      state.prizeMonth = saved.prizeMonth || "";
      state.dailyDate = saved.dailyDate || "";
      state.dailyPaid = Number(saved.dailyPaid) || 0;
      state.dailyPaidUsd = Number(saved.dailyPaidUsd);
      if (!Number.isFinite(state.dailyPaidUsd)) state.dailyPaidUsd = state.dailyPaid;
      state.subscriptions = Array.isArray(saved.subscriptions) ? saved.subscriptions : [];
      state.wonMazeIds = Array.isArray(saved.wonMazeIds) ? saved.wonMazeIds : [];
      state.successRecords = Array.isArray(saved.successRecords) ? saved.successRecords : [];
      state.lang = saved.lang || (state.user && state.user.lang) || "ko";
      state.country = saved.country || (state.user && state.user.country) || "KR";
      if (!window.I18n.countries.some((country) => country.code === state.country)) {
        state.country = "KR";
        state.lang = "ko";
      }
      if (Array.isArray(saved.customCompanies)) {
        state.companies = COMPANIES.concat(saved.customCompanies);
      }
      if (Array.isArray(saved.customRobots) && saved.customRobots.length) {
        applyRegisteredRobots(saved.customRobots);
      }
      if (state.selectedRobotId && !state.robots.some((robot) => robot.id === state.selectedRobotId)) {
        state.selectedRobotId = null;
      }
      ensurePeriod();
    } catch (error) {
      console.warn(error);
    }
  }

  function applyRemoteState(payload) {
    if (!payload || !payload.db) return;
    state.dbMode = true;
    state.user = payload.user || null;
    if (state.user && state.user.role !== "company") {
      state.user.piId = state.user.piId || state.user.name || "";
      state.user.name = state.user.piId;
    }
    state.wallet = Number(payload.wallet) || 0;
    state.gameFee = payload.gameFee || { enabled: false, minWwc: 1, feeWwc: 0.013, betUsd: 1, feeUsd: 0.013, prizeUsd: 1.17, unlocked: false, dexReady: false };
    state.subscribed = Boolean(payload.subscribed);
    state.wwcIssued = Number(payload.wwcIssued) || 0;
    state.dailyDate = payload.dailyDate || "";
    state.dailyPaid = Number(payload.dailyPaid) || 0;
    state.dailyPaidUsd = Number(payload.dailyPaidUsd) || 0;
    state.prizeMonth = payload.prizeMonth || "";
    state.subscriptions = Array.isArray(payload.subscriptions) ? payload.subscriptions : [];
    state.successRecords = Array.isArray(payload.successRecords) ? payload.successRecords : [];
    state.wonMazeIds = Array.isArray(payload.wonMazeIds) ? payload.wonMazeIds : state.wonMazeIds;
    if (Array.isArray(payload.companies) && payload.companies.length) state.companies = payload.companies;
    if (Array.isArray(payload.robots) && payload.robots.length) state.robots = payload.robots;
    if (payload.selectedRobotId) state.selectedRobotId = payload.selectedRobotId;
    if (state.selectedRobotId && !state.robots.some((robot) => robot.id === state.selectedRobotId)) {
      state.selectedRobotId = null;
    }
    if (state.user && !savedLanguagePreference()) {
      state.lang = state.user.lang || state.lang;
      state.country = state.user.country || state.country;
    }
    if (payload.token) window.RoboApi.setToken(payload.token);
    ensurePeriod();
  }

  async function syncFromServer() {
    if (!window.RoboApi) return false;
    try {
      await window.RoboApi.health();
      applyRemoteState(await window.RoboApi.bootstrap());
      return true;
    } catch (error) {
      state.dbMode = false;
      return false;
    }
  }

  function dbErrorText(error) {
    if (error && error.code === "login_failed") return t("loginFailed");
    if (error && error.code === "invalid_login") return t("loginFailed");
    if (error && error.code === "bad_password") return t("dbBadPassword");
    if (error && error.code === "privacy_required") return t("privacyRequired");
    if (error && error.code === "already_paid") return t("prizeAlreadyPaid");
    if (error && error.code === "daily_exhausted") return t("dailyPrizeExhausted");
    if (error && error.code === "supply_exhausted") return t("wwcSupplyExhausted");
    if (error && error.code === "company_no_prize") return t("companyNoPrize");
    if (error && error.code === "wwc_deposit_required") return t("wwcBetRequired", { bet: "$" + localeNumber(state.gameFee.betUsd || BET_USD) });
    if (error && error.code === "wwc_fee_insufficient") return t("wwcFeeInsufficient", { fee: wwcAmount(state.gameFee.feeWwc || usdToWwc(GAME_FEE_USD)) });
    if (error && error.code === "wwc_bet_required") return t("wwcBetRequired", { bet: "$" + localeNumber(state.gameFee.betUsd || BET_USD) });
    if (error && error.code === "dex_wwc_not_ready") return t("dexWwcNotReady");
    if (error && error.code === "login_required") return t("loginFailed");
    if (error && error.code === "payment_cancelled") return t("payCancelled");
    if (error && error.code === "payment_required") return t("paymentRequired");
    if (error && error.code === "subscription_required") return t("registerNeedPay");
    if (error && error.code === "invalid_pi_app") return t("piAppAddressInvalid");
    if (error && error.code === "pi_api_key_missing") return t("piApiKeyMissing");
    if (error && error.message === "pi_payment_unavailable") return t("payNeedPiBrowser");
    if (error && (error.code === "payment_failed" || error.code === "payment_approve_failed" || error.code === "payment_complete_failed")) {
      return t("payFailed");
    }
    return t("dbSaveFailed");
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          user: state.user,
          selectedRobotId: state.selectedRobotId,
          planId: state.planId,
          subscribed: state.subscribed,
          wallet: state.wallet,
          wwcIssued: state.wwcIssued,
          wwcTotalSupply: WWC_TOTAL_SUPPLY,
          prizeMonth: state.prizeMonth,
          dailyDate: state.dailyDate,
          dailyPaid: state.dailyPaid,
          dailyPaidUsd: state.dailyPaidUsd,
          subscriptions: state.subscriptions,
          subscribeCoin: SUBSCRIBE_COIN,
          prizeCoin: PRIZE_COIN,
          wonMazeIds: state.wonMazeIds,
          successRecords: state.successRecords,
          lang: state.lang,
          country: state.country,
          customCompanies: state.companies.filter((company) => company.id.indexOf("custom-") === 0),
          customRobots: state.robots.filter((robot) => robot.imageUrl || robot.id.indexOf("custom-") === 0),
        })
      );
      return true;
    } catch (error) {
      console.warn(error);
      return false;
    }
  }

  function setMenu(open) {
    els.sideMenu.classList.toggle("open", open);
    els.sideMenu.setAttribute("aria-hidden", open ? "false" : "true");
    els.menuButton.setAttribute("aria-expanded", open ? "true" : "false");
    els.menuBackdrop.hidden = !open;
    if (open) fitMenuButtons();
  }

  function showScreen(name) {
    if (!state.user && name !== "login" && name !== "signup") name = "login";
    if (name !== "game" && name !== "company") stopSearch(false);
    document.querySelectorAll(".screen").forEach((screen) => {
      screen.classList.toggle("active", screen.id === "screen-" + name);
    });
    document.body.classList.toggle("home-view", name === "home");
    setMenu(false);
    if (name === "game") {
      if (!(arguments[1] && arguments[1].keepMaze && selectedMaze())) pickRandomMaze();
      prepareGame();
    }
    if (name === "home") renderHomeAds();
    if (name === "robots") renderRobots();
    if (name === "subscribe") renderPayWallets();
    if (name === "wallet") renderWallets();
    if (name === "home") renderRankings();
    if (name === "rank") refreshRankingsLive();
    window.scrollTo(0, 0);
  }

  function updateHeader() {
    const robot = selectedRobot();
    const userName = userDisplayName();
    const role = state.user && state.user.role === "company" ? t("company") : t("member");
    els.headerStatus.textContent = userName + " · " + role + (robot ? " · " + robot.name : "");
    els.statRobot.textContent = robot ? robot.name : t("none");
    if (els.statDailyPrize) els.statDailyPrize.textContent = wwcAmount(dailyPrizeBudget());
    els.statWallet.textContent = wwcAmount(state.wallet);
    renderCoinRow();
    renderGameFeeNotice();
  }

  function renderCoinRow() {
    if (!els.coinRow) return;
    els.coinRow.innerHTML =
      '<div class="coin-fixed"><strong>' +
      t("subscribePiOnly") +
      "</strong></div>";
  }

  function renderGameFeeNotice() {
    if (!els.gameFeeNotice) return;
    if (!state.gameFee || !state.gameFee.enabled) {
      els.gameFeeNotice.hidden = true;
      els.gameFeeNotice.textContent = "";
      return;
    }
    els.gameFeeNotice.hidden = false;
    els.gameFeeNotice.textContent = t("gameFeeNotice", {
      min: wwcAmount(state.gameFee.minWwc || usdToWwc(BET_USD)),
      fee: wwcAmount(state.gameFee.feeWwc || usdToWwc(GAME_FEE_USD)),
      wallet: wwcAmount(state.wallet),
    });
  }

  function renderWallets() {
    if (!els.walletPanel) return;
    const feeNote =
      state.gameFee && state.gameFee.enabled
        ? t("walletGameFeeNote", {
            min: wwcAmount(state.gameFee.minWwc || usdToWwc(BET_USD)),
            fee: wwcAmount(state.gameFee.feeWwc || usdToWwc(GAME_FEE_USD)),
            wallet: wwcAmount(state.wallet),
          })
        : t("walletMineNote");
    els.walletPanel.innerHTML =
      walletBox(t("walletMine"), currentUserWallet(), feeNote) +
      walletBox(t("walletPlatformReceive") + " · Pi", PLATFORM_WALLETS.piReceive, t("walletPlatformReceiveNote")) +
      walletBox(t("walletPlatformPay") + " · WWC", PLATFORM_WALLETS.wwcPay, t("walletPlatformPayNote")) +
      (state.gameFee && state.gameFee.enabled
        ? '<p class="notice" id="wwcDepositNotice">' +
          escapeHtml(state.gameFee.dexReady ? t("wwcDepositReady") : t("dexWwcNotReady")) +
          "</p>"
        : "");
  }

  function renderPayWallets() {
    if (!els.payWalletPanel) return;
    els.payWalletPanel.innerHTML = walletBox(
      t("walletReceive") + " · Pi",
      PLATFORM_WALLETS.piReceive,
      t("walletReceiveNote")
    );
  }

  function renderBanner(target, robot) {
    stopPromoRotation();
    promoIndex = 0;
    const company = robot ? companyOf(robot) : state.companies[0];
    const images = robot ? promoImagesFor(robot) : [logoUrl(company)];
    target.innerHTML =
      '<img class="company-logo" alt="' +
      t("logoAlt", { name: company.name }) +
      '" src="' +
      images[0] +
      '" />';
  }

  function renderHomeAds() {
    renderRobotMarquee(els.homeRobotMarquee, state.robots);
    renderWallets();
    updateHeader();
  }

  function filteredRobots() {
    return state.robots.filter((robot) => state.typeFilter === "all" || robot.type === state.typeFilter);
  }

  function clampSpeed(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return 50;
    return Math.min(100, Math.max(1, Math.round(number)));
  }

  function speedLerp(slow, fast, speed) {
    return slow + ((clampSpeed(speed) - 1) / 99) * (fast - slow);
  }

  const MARQUEE_FAST_SECONDS = 1.6;
  const PROMO_ROTATE_MS = 5000;
  const MAX_PROMO_IMAGES = 5;
  let promoTimer = 0;
  let promoIndex = 0;

  function bindMarqueeMotion(container) {
    if (container.dataset.motionBound) return;
    container.dataset.motionBound = "true";
    container.dataset.dragged = "0";
    let offset = 0;
    let tracking = false;
    let axis = "";
    let moved = 0;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastFrame = 0;

    function loopWidth() {
      const track = container.querySelector(".robot-marquee-track");
      return track ? track.scrollWidth / 2 : 0;
    }

    function cardCount() {
      const group = container.querySelector(".robot-marquee-group");
      return group ? group.children.length : 0;
    }

    function apply() {
      const width = loopWidth();
      const track = container.querySelector(".robot-marquee-track");
      if (!track || width <= 0) return;
      offset = ((offset % width) + width) % width;
      track.style.transform = "translateX(" + -offset + "px)";
    }

    function frame(now) {
      if (!lastFrame) lastFrame = now;
      const dt = Math.min(0.05, (now - lastFrame) / 1000);
      lastFrame = now;
      const width = loopWidth();
      if (!tracking && width > 0) {
        const seconds = Math.max(8, cardCount() * MARQUEE_FAST_SECONDS);
        offset += (width / seconds) * dt;
        apply();
      }
      window.requestAnimationFrame(frame);
    }

    container.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button) return;
      tracking = true;
      axis = "";
      moved = 0;
      container.dataset.dragged = "0";
      container.classList.remove("dragging");
      startX = lastX = event.clientX;
      startY = event.clientY;
    });

    window.addEventListener("pointermove", (event) => {
      if (!tracking) return;
      const totalX = event.clientX - startX;
      const totalY = event.clientY - startY;
      if (!axis && Math.hypot(totalX, totalY) >= 8) {
        axis = Math.abs(totalX) > Math.abs(totalY) ? "x" : "y";
      }
      if (axis !== "x") {
        lastX = event.clientX;
        return;
      }
      const dx = event.clientX - lastX;
      lastX = event.clientX;
      moved += Math.abs(dx);
      offset -= dx;
      container.dataset.dragged = "1";
      container.classList.add("dragging");
      apply();
      if (event.cancelable) event.preventDefault();
    });

    function stopTracking() {
      tracking = false;
      container.classList.remove("dragging");
    }

    window.addEventListener("pointerup", stopTracking);
    window.addEventListener("pointercancel", stopTracking);
    window.requestAnimationFrame(frame);
  }

  function createMarqueeCard(robot, decorative, allowHomepage) {
    const company = companyOf(robot);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "marquee-card" + (robot.id === state.selectedRobotId ? " selected" : "");
    button.setAttribute("aria-label", t("selectRobot", { name: robot.name }));
    if (decorative) button.tabIndex = -1;
    button.innerHTML =
      '<img class="company-logo" alt="' +
      t("logoAlt", { name: company.name }) +
      '" src="' +
      logoUrl(company) +
      '" />' +
      '<img class="robot-image" alt="' +
      robot.name +
      '" src="' +
      robotImageUrl(robot) +
      '" />' +
      "<div><strong>" +
      robot.name +
      '</strong><p class="muted">' +
      company.name +
      " · " +
      typeLabel(robot.type) +
      "</p></div>";
    bindRobotCardPress(button, robot, !!allowHomepage);
    return button;
  }

  function normalizePiAppAddress(value) {
    let raw = String(value || "").trim();
    if (!raw) return "";
    if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;
    try {
      const url = new URL(raw);
      if (!/\.pinet\.com$/i.test(url.hostname)) return null;
      return "https://" + url.hostname.toLowerCase();
    } catch (error) {
      return null;
    }
  }

  function piAppName(company) {
    const address = normalizePiAppAddress(company && company.homepage);
    if (!address) return "";
    try {
      return new URL(address).hostname.replace(/\.pinet\.com$/i, "");
    } catch (error) {
      return "";
    }
  }

  function showHomeNotice(message) {
    if (els.homeRobotNotice) els.homeRobotNotice.textContent = message;
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (error) {}
    }
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "0";
    area.style.left = "0";
    area.style.width = "1px";
    area.style.height = "1px";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.focus();
    area.select();
    area.setSelectionRange(0, area.value.length);
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch (error) {
      copied = false;
    }
    document.body.removeChild(area);
    return copied;
  }

  async function copyPiAppName(robot) {
    const name = piAppName(companyOf(robot));
    if (!name) {
      showHomeNotice(t("piAppNameMissing"));
      return false;
    }
    const copied = await copyTextToClipboard(name);
    showHomeNotice(t(copied ? "piAppNameCopied" : "piAppNameCopyFailed"));
    return copied;
  }

  function bindRobotCardPress(button, robot, allowHomepage) {
    let timer = 0;
    let opened = false;
    let startedAt = 0;
    const clearTimer = () => {
      if (timer) window.clearTimeout(timer);
      timer = 0;
    };
    const finishLongPress = () => {
      const marquee = button.closest(".robot-marquee");
      if (marquee && marquee.dataset.dragged === "1") return;
      opened = true;
      copyPiAppName(robot);
    };
    button.addEventListener("pointerdown", (event) => {
      if (!allowHomepage || event.button) return;
      opened = false;
      startedAt = Date.now();
      clearTimer();
      if (button.setPointerCapture) button.setPointerCapture(event.pointerId);
      timer = window.setTimeout(() => {
        timer = 0;
        finishLongPress();
      }, 3000);
    });
    button.addEventListener("pointerup", () => {
      const held = startedAt && Date.now() - startedAt >= 3000;
      clearTimer();
      startedAt = 0;
      if (held) finishLongPress();
    });
    button.addEventListener("pointercancel", () => {
      clearTimer();
      startedAt = 0;
    });
    button.addEventListener("click", (event) => {
      const marquee = button.closest(".robot-marquee");
      if (marquee && marquee.dataset.dragged === "1") {
        marquee.dataset.dragged = "0";
        event.preventDefault();
        return;
      }
      if (opened) {
        event.preventDefault();
        opened = false;
        return;
      }
      selectRobot(robot);
    });
  }

  function renderRobotMarquee(container, robots) {
    if (!container) return;
    container.innerHTML = "";
    if (!robots.length) {
      container.innerHTML = '<p class="muted" style="padding:12px">' + t("noRobots") + "</p>";
      return;
    }
    const track = document.createElement("div");
    track.className = "robot-marquee-track";
    [false, true].forEach((decorative) => {
      const group = document.createElement("div");
      group.className = "robot-marquee-group";
      if (decorative) group.setAttribute("aria-hidden", "true");
      robots.forEach((robot) => {
        group.appendChild(createMarqueeCard(robot, decorative, container.id === "homeRobotMarquee"));
      });
      track.appendChild(group);
    });
    container.appendChild(track);
    bindMarqueeMotion(container);
  }

  function selectRobot(robot) {
    state.selectedRobotId = robot.id;
    saveState();
    const message = t("selectedForGame", { name: withSubject(robot.name) });
    if (els.homeRobotNotice) els.homeRobotNotice.textContent = message;
    if (els.robotSelectNotice) els.robotSelectNotice.textContent = message;
    renderRobots();
    renderHomeAds();
    updateHeader();
    showScreen("game");
  }

  function renderTypeFilter() {
    const types = ["all"].concat(Object.keys(TYPE_KEYS));
    els.typeFilter.innerHTML = "";
    types.forEach((type) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = state.typeFilter === type ? "active" : "";
      button.textContent = type === "all" ? t("typeAll") : typeLabel(type);
      button.addEventListener("click", () => {
        state.typeFilter = type;
        renderTypeFilter();
        renderRobots();
      });
      els.typeFilter.appendChild(button);
    });
  }

  function renderRobots() {
    renderRobotMarquee(els.robotsRobotMarquee, filteredRobots());
  }

  function renderPlans() {
    els.planGrid.innerHTML = "";
    PLANS.forEach((plan) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "plan-card" + (plan.id === state.planId ? " selected" : "");
      button.innerHTML =
        "<div><strong>" +
        planName(plan) +
        '</strong><p class="muted">' +
        planDesc(plan) +
        "</p></div>";
      button.addEventListener("click", () => {
        state.planId = plan.id;
        saveState();
        renderPlans();
      });
      els.planGrid.appendChild(button);
    });
  }

  function pickRandomMaze() {
    if (!state.mazes.length) {
      state.selectedMazeId = null;
      return null;
    }
    const maze = state.mazes[Math.floor(Math.random() * state.mazes.length)];
    state.selectedMazeId = maze.id;
    return maze;
  }

  function cellToPercent(index, gridSize) {
    return ((index + 0.5) / gridSize) * 100;
  }

  const searchRuntime = {
    timer: 0,
    frame: 0,
    runId: 0,
    view: null,
  };
  const ENERGY_MAX = 100;
  const ENERGY_WIN_CHANCE = 0.01;
  const ENERGY_CHARGE_GAP_MS = 120;
  const ENERGY_AUTO_CHARGE_MS = 250;
  const ENERGY_LOSE_CHARGE = 0.03;
  const ENERGY_CHARGE_DISPLAY_MAX = 50;
  let energyRun = null;
  let energyAutoTimer = 0;

  function renderEnergy() {
    const value = energyRun ? Math.max(0, Math.min(ENERGY_MAX, energyRun.value)) : ENERGY_MAX;
    const charged = energyRun ? Math.max(0, energyRun.charged || 0) : 0;
    const chargeWidth = Math.max(0, Math.min(100, (charged / ENERGY_CHARGE_DISPLAY_MAX) * 100));
    if (els.energyFill) els.energyFill.style.width = value + "%";
    if (els.energyTrack) els.energyTrack.setAttribute("aria-valuenow", String(Math.round(value)));
    if (els.energyChargeFill) els.energyChargeFill.style.width = chargeWidth + "%";
    if (els.energyChargeTrack) els.energyChargeTrack.setAttribute("aria-valuenow", String(Math.round(charged)));
  }

  function stopAutoCharge() {
    if (energyAutoTimer) {
      window.clearInterval(energyAutoTimer);
      energyAutoTimer = 0;
    }
  }

  function startAutoCharge() {
    stopAutoCharge();
    chargeEnergy();
    energyAutoTimer = window.setInterval(function () {
      if (!state.searching || !energyRun || !energyRun.alarm || energyRun.failed) {
        stopAutoCharge();
        return;
      }
      chargeEnergy();
    }, ENERGY_AUTO_CHARGE_MS);
  }

  function setEnergyHint(alarm) {
    if (els.energyHint) {
      els.energyHint.hidden = false;
      els.energyHint.removeAttribute("data-i18n");
      els.energyHint.classList.toggle("alarm", alarm);
      const robot = selectedRobot();
      const renderId = ++energyHintRenderId;
      if (!robot) {
        els.energyHint.textContent = t("energyChargeHint");
      } else {
        const before = t("energyChargeHintBefore");
        const after = t("energyChargeHintAfter");
        els.energyHint.textContent = "";
        if (before) els.energyHint.appendChild(document.createTextNode(before));
        const avatar = document.createElement("img");
        avatar.className = "energy-hint-avatar";
        avatar.alt = robot.name;
        avatar.src = robotImageUrl(robot);
        els.energyHint.appendChild(avatar);
        if (after) els.energyHint.appendChild(document.createTextNode(after));
        robotAvatarUrl(robot)
          .then((url) => {
            if (renderId !== energyHintRenderId || !avatar.isConnected) return;
            avatar.src = url;
          })
          .catch(() => {});
      }
    }
    updateEnergyRowAvatar();
    if (els.energyTrack) els.energyTrack.classList.toggle("alarm", alarm);
    if (els.energyChargeTrack) els.energyChargeTrack.classList.toggle("alarm", alarm);
  }

  function resetEnergy() {
    stopAutoCharge();
    energyRun = null;
    state.energySuccess = false;
    setEnergyHint(false);
    renderEnergy();
  }

  function energyDrainAt(run, index) {
    if (!run.alarm && index < run.alarmStep) return run.drainBefore;
    if (index >= run.halfStep) return run.drainLate;
    return run.drainMid;
  }

  function simulateEnergyFinish(totalSteps, run, charge, clickEveryMs) {
    const stepMs = searchDelay() || 168;
    let value = ENERGY_MAX;
    let alarm = false;
    let lastChargeAt = -1e9;
    let elapsed = 0;
    for (let index = 1; index < totalSteps; index += 1) {
      elapsed += stepMs;
      if (!alarm && index >= run.alarmStep) {
        alarm = true;
      }
      if (clickEveryMs && alarm) {
        while (true) {
          const nextAt = lastChargeAt < 0 ? elapsed : lastChargeAt + Math.max(clickEveryMs, ENERGY_CHARGE_GAP_MS);
          if (nextAt > elapsed) break;
          lastChargeAt = nextAt;
          value = Math.min(ENERGY_MAX, value + charge);
        }
      }
      value -= energyDrainAt({ alarm: alarm, alarmStep: run.alarmStep, halfStep: run.halfStep, drainBefore: run.drainBefore, drainMid: run.drainMid, drainLate: run.drainLate }, index);
      if (value <= 0) return 0;
    }
    return value;
  }

  function winChargeForRun(totalSteps, run) {
    let low = 0;
    let high = 3;
    for (let i = 0; i < 24; i += 1) {
      const mid = (low + high) / 2;
      if (simulateEnergyFinish(totalSteps, run, mid, 250) >= 2) high = mid;
      else low = mid;
    }
    return high;
  }

  function beginEnergyRun(totalSteps) {
    const alarmStep = Math.max(1, Math.floor(totalSteps * 0.2));
    const halfStep = Math.max(alarmStep + 1, Math.floor(totalSteps * 0.5));
    const loseFailStep = Math.max(halfStep + 2, Math.floor(totalSteps * 0.96));
    const stepMs = searchDelay() || 168;
    const maxClicks = Math.max(1, Math.floor(((loseFailStep - alarmStep) * stepMs) / ENERGY_CHARGE_GAP_MS));
    const slowDrain = (ENERGY_MAX + maxClicks * ENERGY_LOSE_CHARGE + 1.5) / loseFailStep;
    const winRun = Math.random() < ENERGY_WIN_CHANCE;
    const run = {
      value: ENERGY_MAX,
      alarm: false,
      failed: false,
      winRun: winRun,
      alarmStep: alarmStep,
      halfStep: halfStep,
      drainBefore: slowDrain,
      drainMid: slowDrain,
      drainLate: slowDrain,
      charge: ENERGY_LOSE_CHARGE,
      charged: 0,
      lastChargeAt: 0,
    };
    if (winRun) run.charge = winChargeForRun(totalSteps, run);
    energyRun = run;
    state.energySuccess = false;
    setEnergyHint(false);
    stopAutoCharge();
    renderEnergy();
  }

  function chargeEnergy() {
    if (!state.searching || !energyRun || !energyRun.alarm || energyRun.failed) return;
    const now = Date.now();
    if (now - energyRun.lastChargeAt < ENERGY_CHARGE_GAP_MS) return;
    energyRun.lastChargeAt = now;
    const next = Math.min(ENERGY_MAX, energyRun.value + energyRun.charge);
    energyRun.charged = (energyRun.charged || 0) + Math.max(0, next - energyRun.value);
    energyRun.value = next;
    renderEnergy();
  }

  function spendEnergy(index) {
    if (!energyRun || energyRun.failed) return false;
    if (!energyRun.alarm && index >= energyRun.alarmStep) {
      energyRun.alarm = true;
      setEnergyHint(true);
      startAutoCharge();
    }
    if (index > 0) {
      energyRun.value -= energyDrainAt(energyRun, index);
    }
    if (energyRun.value < 0) energyRun.value = 0;
    renderEnergy();
    if (energyRun.value <= 0) {
      energyRun.failed = true;
      stopAutoCharge();
      return false;
    }
    return true;
  }

  function searchDelay() {
    return Math.round(speedLerp(70, 14, 50)) * 4;
  }

  let lastGameStatus = { key: "", vars: null, tone: "" };
  let lastPrizeParts = [];
  let lastSearchStats = null;

  function setGameStatus(key, vars, tone) {
    lastGameStatus = { key: key || "", vars: vars || null, tone: tone || "" };
    const message = key ? t(key, vars) : "";
    els.gameStatus.textContent = message;
    els.gameStatus.hidden = !message;
    els.gameStatus.classList.toggle("near-exit", tone === "near");
    els.gameStatus.classList.toggle("search-fail", tone === "fail");
    els.gameStatus.classList.toggle("search-ok", tone === "ok");
    fitGameMaze();
  }

  function prizePartsText(parts) {
    return (parts || [])
      .map((part) => {
        if (part.error) return dbErrorText(part.error);
        if (part.raw != null) return part.raw;
        if (part.reasonKey) return t(part.key, { reason: t(part.reasonKey) });
        return t(part.key, part.vars);
      })
      .join(" ");
  }

  function setPrizeResult(parts) {
    lastPrizeParts = Array.isArray(parts) ? parts : [];
    const message = prizePartsText(lastPrizeParts);
    if (!message) {
      els.prizeResult.hidden = true;
      els.prizeResult.textContent = "";
    } else {
      els.prizeResult.hidden = false;
      els.prizeResult.textContent = message;
    }
    fitGameMaze();
  }

  function refreshGameLanguage() {
    if (!document.getElementById("screen-game").classList.contains("active")) return;
    const robot = selectedRobot();
    renderGameIntro();
    if (!state.searching && els.gameAdBanner) renderBanner(els.gameAdBanner, robot);
    if (lastSearchStats) {
      updateSearchStats(lastSearchStats.steps, lastSearchStats.visited, lastSearchStats.dead);
    } else if (els.searchStats) {
      els.searchStats.textContent = t("searchIdle");
    }
    setGameStatus(lastGameStatus.key, gameStatusVars(lastGameStatus.key, lastGameStatus.vars), lastGameStatus.tone);
    setPrizeResult(lastPrizeParts);
    if (state.searching) setSearchButton("running");
    else if (els.searchControls && els.searchControls.classList.contains("split")) setSearchButton("again");
    else setSearchButton("start");
    if (els.prizeClaimButton && !els.prizeClaimButton.hidden) {
      els.prizeClaimButton.textContent = t("prizeClaim");
    }
    setEnergyHint(Boolean(energyRun && energyRun.alarm && state.searching));
  }

  function viewportHeight() {
    return window.visualViewport ? window.visualViewport.height : window.innerHeight;
  }

  function viewportWidth() {
    return window.visualViewport ? window.visualViewport.width : window.innerWidth;
  }

  function fitGameMaze() {
    const screen = document.getElementById("screen-game");
    const stage = els.gameStage;
    if (!screen || !stage || !screen.classList.contains("active")) return;
    const layout = screen.querySelector(".game-layout");
    if (!layout) return;

    const layoutStyle = window.getComputedStyle(layout);
    const gap = parseFloat(layoutStyle.rowGap || layoutStyle.gap) || 0;
    const children = Array.prototype.filter.call(layout.children, (el) => {
      const style = window.getComputedStyle(el);
      return style.display !== "none" && style.visibility !== "hidden";
    });
    let others = 0;
    children.forEach((el) => {
      if (el !== stage) others += el.getBoundingClientRect().height;
    });
    const gaps = Math.max(0, children.length - 1) * gap;
    const screenStyle = window.getComputedStyle(screen);
    const padBottom = parseFloat(screenStyle.paddingBottom) || 0;
    const shell = document.querySelector(".app-shell");
    const shellPadBottom = shell ? parseFloat(window.getComputedStyle(shell).paddingBottom) || 0 : 0;
    const layoutTop = layout.getBoundingClientRect().top;
    const availableH =
      viewportHeight() - layoutTop - others - gaps - padBottom - shellPadBottom - 2;
    const maxWidth = Math.min(layout.clientWidth, viewportWidth() * 0.92);
    const size = Math.max(120, Math.floor(Math.min(maxWidth, availableH)));
    if (Math.abs((stage.clientWidth || 0) - size) < 1 && Math.abs((stage.clientHeight || 0) - size) < 1) {
      return;
    }
    stage.style.width = size + "px";
    stage.style.height = size + "px";
    drawSearchTrail();
    placeRobot();
  }

  function placeRobotAt(row, col) {
    const maze = selectedMaze();
    const robot = selectedRobot();
    if (!maze || !robot) {
      els.robotToken.hidden = true;
      els.robotToken.classList.remove("siren-on");
      return;
    }
    const gridSize = maze.grid.length;
    els.gameRobotImage.src = robotImageUrl(robot);
    els.gameRobotImage.alt = robot.name;
    const started = els.robotToken.hidden;
    els.robotToken.hidden = false;
    els.robotToken.classList.toggle("searching", state.searching);
    els.robotToken.style.left = cellToPercent(col, gridSize) + "%";
    els.robotToken.style.top = cellToPercent(row, gridSize) + "%";
    if (started) startSirenFlash();
  }

  function startSirenFlash() {
    if (!els.robotToken) return;
    els.robotToken.classList.remove("siren-on");
    void els.robotToken.offsetWidth;
    els.robotToken.classList.add("siren-on");
  }

  function placeRobot() {
    if (!state.robotPos) {
      els.robotToken.hidden = true;
      els.robotToken.classList.remove("siren-on");
      return;
    }
    placeRobotAt(state.robotPos[0], state.robotPos[1]);
  }

  function cellKey(r, c) {
    return r + "," + c;
  }

  function drawSearchTrail() {
    const canvas = els.mazeTrail;
    const stage = els.gameStage;
    const maze = selectedMaze();
    if (!canvas || !stage) return;
    const size = stage.clientWidth || 320;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    if (!maze || !searchRuntime.view) return;
    const gridSize = maze.grid.length;
    const cell = size / gridSize;
    const view = searchRuntime.view;

    function paint(map, color) {
      Object.keys(map).forEach((key) => {
        const parts = key.split(",");
        const r = Number(parts[0]);
        const c = Number(parts[1]);
        ctx.fillStyle = color;
        ctx.fillRect(c * cell + cell * 0.18, r * cell + cell * 0.18, cell * 0.64, cell * 0.64);
      });
    }

    paint(view.visited, "rgba(52, 152, 219, 0.55)");
    paint(view.dead, "rgba(231, 76, 60, 0.7)");
    (view.path || []).forEach((pos) => {
      ctx.fillStyle = "rgba(241, 196, 15, 0.85)";
      ctx.fillRect(pos[1] * cell + cell * 0.22, pos[0] * cell + cell * 0.22, cell * 0.56, cell * 0.56);
    });
    if (view.successPath) {
      view.successPath.forEach((pos) => {
        ctx.fillStyle = "rgba(46, 204, 113, 0.9)";
        ctx.fillRect(pos[1] * cell + cell * 0.16, pos[0] * cell + cell * 0.16, cell * 0.68, cell * 0.68);
      });
    }
  }

  function updateSearchStats(stepCount, visited, deadEnds) {
    lastSearchStats = { steps: stepCount, visited: visited, dead: deadEnds };
    els.searchStats.textContent = t("searchStats", {
      steps: stepCount,
      visited: visited,
      dead: deadEnds,
    });
  }

  function setSearchButton(mode) {
    if (!els.startSearchButton) return;
    const again = mode === "again";
    if (els.searchControls) els.searchControls.classList.toggle("split", again);
    if (els.gameRobotSelectButton) {
      els.gameRobotSelectButton.hidden = !again;
      els.gameRobotSelectButton.textContent = t("robots");
    }
    if (mode === "running") {
      els.startSearchButton.disabled = true;
      els.startSearchButton.textContent = t("searchingButton");
      showPrizeClaimButton(false);
      return;
    }
    els.startSearchButton.disabled = false;
    els.startSearchButton.textContent = again ? t("searchAgain") : t("startSearch");
  }

  function stopSearch(keepTrail) {
    searchRuntime.runId += 1;
    if (searchRuntime.timer) {
      window.clearTimeout(searchRuntime.timer);
      searchRuntime.timer = 0;
    }
    if (searchRuntime.frame) {
      window.cancelAnimationFrame(searchRuntime.frame);
      searchRuntime.frame = 0;
    }
    state.searching = false;
    stopPromoRotation();
    els.robotToken.classList.remove("searching");
    stopAutoCharge();
    if (!keepTrail) {
      searchRuntime.view = null;
      drawSearchTrail();
      resetEnergy();
    }
    setSearchButton(keepTrail ? "again" : "start");
  }

  function nearExit(maze, pos) {
    return Math.abs(pos[0] - maze.end[0]) + Math.abs(pos[1] - maze.end[1]) <= 6;
  }

  function animateRobotMove(from, to, duration, runId, done) {
    const started = performance.now();
    let finished = false;
    function finishMove() {
      if (finished || runId !== searchRuntime.runId) return;
      finished = true;
      if (searchRuntime.frame) {
        window.cancelAnimationFrame(searchRuntime.frame);
        searchRuntime.frame = 0;
      }
      if (searchRuntime.timer) {
        window.clearTimeout(searchRuntime.timer);
        searchRuntime.timer = 0;
      }
      placeRobotAt(to[0], to[1]);
      done();
    }
    function frame(now) {
      if (finished || runId !== searchRuntime.runId) return;
      const t = Math.min(1, (now - started) / duration);
      const row = from[0] + (to[0] - from[0]) * t;
      const col = from[1] + (to[1] - from[1]) * t;
      placeRobotAt(row, col);
      if (t < 1) {
        searchRuntime.frame = window.requestAnimationFrame(frame);
      } else {
        finishMove();
      }
    }
    searchRuntime.frame = window.requestAnimationFrame(frame);
    searchRuntime.timer = window.setTimeout(finishMove, duration);
  }

  function finishSearch(maze, step) {
    state.searching = false;
    stopPromoRotation();
    els.robotToken.classList.remove("searching");
    stopAutoCharge();
    setEnergyHint(false);
    state.robotPos = [step.r, step.c];
    placeRobot();
    if (step.kind === "found") {
      searchRuntime.view.successPath = step.path.slice();
      drawSearchTrail();
      setGameStatus("searchFound", { name: avatarStatusName(selectedRobot(), true) }, "ok");
      setSearchButton("again");
      state.energySuccess = Boolean(energyRun && energyRun.value > 0 && !energyRun.failed);
      if (state.user && state.user.role === "company") {
        setPrizeResult([{ key: "companyNoPrize" }]);
        showPrizeClaimButton(false);
      } else if (!state.energySuccess) {
        setPrizeResult([]);
        showPrizeClaimButton(false);
      } else {
        setPrizeResult([{ key: "prizeClaimReady" }]);
        showPrizeClaimButton(true);
      }
      return;
    }
    searchRuntime.view.failed = true;
    state.energySuccess = false;
    drawSearchTrail();
    setGameStatus("searchFail", null, "fail");
    setSearchButton("again");
    setPrizeResult([]);
    showPrizeClaimButton(false);
  }

  function showPrizeClaimButton(visible) {
    if (!els.prizeClaimButton) return;
    els.prizeClaimButton.hidden = !visible;
    els.prizeClaimButton.disabled = false;
    els.prizeClaimButton.textContent = t("prizeClaim");
  }

  function playSearchStep(maze, steps, index, runId) {
    if (runId !== searchRuntime.runId) return;
    if (index >= steps.length) return;
    const step = steps[index];
    const view = searchRuntime.view;
    const from = state.robotPos ? state.robotPos.slice() : [step.r, step.c];
    view.path = step.path.slice();
    view.visited[cellKey(step.r, step.c)] = true;
    if (step.kind === "back") {
      view.dead[cellKey(step.deadR, step.deadC)] = true;
    }
    drawSearchTrail();
    updateSearchStats(index + 1, step.visited, step.deadEnds);
    if (!spendEnergy(index)) {
      finishSearch(maze, {
        kind: "fail",
        r: state.robotPos ? state.robotPos[0] : step.r,
        c: state.robotPos ? state.robotPos[1] : step.c,
      });
      return;
    }

    const robot = selectedRobot();
    if (step.kind === "found" || step.kind === "fail") {
      finishSearch(maze, step);
      return;
    }
    if (step.kind === "back") {
      setGameStatus("searchDeadEnd", { name: avatarStatusName(robot, false) }, "");
    } else if (nearExit(maze, [step.r, step.c])) {
      setGameStatus("searchNearExit", { name: avatarStatusName(robot, true) }, "near");
    } else {
      setGameStatus("searching", { name: avatarStatusName(robot, true) }, "");
    }

    const to = [step.r, step.c];
    const moved = from[0] !== to[0] || from[1] !== to[1];
    const afterMove = function () {
      state.robotPos = to;
      searchRuntime.timer = window.setTimeout(function () {
        playSearchStep(maze, steps, index + 1, runId);
      }, step.kind === "back" ? Math.round(searchDelay() * 0.7) : 0);
    };
    if (!moved) {
      afterMove();
      return;
    }
    animateRobotMove(from, to, searchDelay(), runId, afterMove);
  }

  function showSelectedMaze() {
    const maze = selectedMaze();
    if (!maze) return;
    if (!maze.imageUrl) maze.imageUrl = window.MazeEngine.mazeToDataUrl(maze);
    els.gameMazeImage.src = maze.imageUrl;
    state.awardedThisRun = false;
    window.requestAnimationFrame(fitGameMaze);
  }

  async function startSearch() {
    const retrying = Boolean(els.searchControls && els.searchControls.classList.contains("split"));
    const previousMazeId = state.selectedMazeId;
    if (retrying) pickRandomMaze();
    const maze = selectedMaze();
    const robot = selectedRobot();
    if (!maze || !robot) {
      if (retrying) state.selectedMazeId = previousMazeId;
      setGameStatus("pickMazeAndRobot", null, "");
      return;
    }
    if (state.dbMode) {
      els.startSearchButton.disabled = true;
      try {
        try {
          applyRemoteState(await window.RoboApi.startGame({ mazeId: maze.id, robotId: robot.id }));
        } catch (error) {
          if (!error || error.code !== "wwc_bet_required" || !window.RoboApi.betWwc) throw error;
          applyRemoteState(await window.RoboApi.betWwc());
          applyRemoteState(await window.RoboApi.startGame({ mazeId: maze.id, robotId: robot.id }));
        }
        updateHeader();
        renderWallets();
      } catch (error) {
        if (retrying) {
          state.selectedMazeId = previousMazeId;
          showSelectedMaze();
        }
        setGameStatus("", null, "");
        els.gameStatus.hidden = false;
        els.gameStatus.textContent = dbErrorText(error);
        els.gameStatus.classList.add("search-fail");
        setSearchButton(retrying ? "again" : "start");
        return;
      }
    }
    if (retrying) showSelectedMaze();
    stopSearch(false);
    const runId = searchRuntime.runId;
    state.searching = true;
    state.energySuccess = false;
    state.robotPos = maze.start.slice();
    lastSearchStats = null;
    setPrizeResult([]);
    showPrizeClaimButton(false);
    startSirenFlash();
    searchRuntime.view = {
      visited: {},
      dead: {},
      path: [maze.start.slice()],
      successPath: null,
      failed: false,
    };
    searchRuntime.view.visited[cellKey(maze.start[0], maze.start[1])] = true;
    placeRobot();
    drawSearchTrail();
    setSearchButton("running");
    startPromoRotation(robot);
    setGameStatus("searching", { name: avatarStatusName(robot, true) }, "");
    const steps = window.MazeEngine.buildSearchSteps(maze);
    beginEnergyRun(steps.length);
    updateSearchStats(1, 1, 0);
    searchRuntime.timer = window.setTimeout(function () {
      playSearchStep(maze, steps, 1, runId);
    }, searchDelay());
  }

  function prepareGame() {
    stopSearch(false);
    const maze = selectedMaze();
    const robot = selectedRobot();
    state.awardedThisRun = false;
    state.energySuccess = false;
    lastSearchStats = null;
    resetEnergy();
    setPrizeResult([]);
    showPrizeClaimButton(false);
    renderBanner(els.gameAdBanner, robot);
    const logo = els.gameAdBanner.querySelector("img");
    if (logo && !logo.complete) {
      logo.addEventListener("load", fitGameMaze, { once: true });
    }
    if (!maze) {
      els.gameMazeImage.removeAttribute("src");
      if (els.gameIntro) {
        els.gameIntro.hidden = true;
        els.gameIntro.textContent = "";
      }
      setGameStatus("generatingMazes", null, "");
      els.searchStats.textContent = t("searchIdle");
      els.robotToken.hidden = true;
      els.robotToken.classList.remove("siren-on");
      setSearchButton("start");
      els.startSearchButton.disabled = true;
      return;
    }
    if (!maze.imageUrl) maze.imageUrl = window.MazeEngine.mazeToDataUrl(maze);
    els.gameMazeImage.src = maze.imageUrl;
    renderGameIntro();
    if (!robot) {
      setGameStatus("pickRobotOnSelect", null, "");
      els.searchStats.textContent = t("searchIdle");
      els.robotToken.hidden = true;
      els.robotToken.classList.remove("siren-on");
      setSearchButton("start");
      els.startSearchButton.disabled = true;
      return;
    }
    state.robotPos = maze.start.slice();
    placeRobot();
    startSirenFlash();
    drawSearchTrail();
    els.searchStats.textContent = t("searchIdle");
    setGameStatus("", null, "");
    setSearchButton("start");
    window.requestAnimationFrame(fitGameMaze);
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  function hourKeyFromDate(date) {
    return (
      date.getFullYear() +
      "-" +
      pad2(date.getMonth() + 1) +
      "-" +
      pad2(date.getDate()) +
      "T" +
      pad2(date.getHours())
    );
  }

  function currentHourKey() {
    return hourKeyFromDate(new Date());
  }

  function hourRangeLabel(hourKey) {
    const parts = String(hourKey).split("T");
    const start = Number(parts[1] || 0);
    const end = (start + 1) % 24;
    return t("rankHourRange", {
      date: parts[0],
      start: pad2(start) + ":00",
      end: pad2(end) + ":00",
    });
  }

  function memberIdOf(user) {
    if (!user || user.role === "company") return "guest";
    return user.piId || user.name || "guest";
  }

  function memberLabel(memberId) {
    return memberId === "guest" ? t("guest") : memberId;
  }

  function recordSuccess(maze, amount) {
    const robot = selectedRobot();
    if (!robot) return;
    const record = {
      id: Date.now() + "-" + maze.id,
      memberId: memberIdOf(state.user),
      walletAddress: (state.user && state.user.walletAddress) || "",
      country: (state.user && state.user.country) || "",
      prize: roundMoney(amount),
      robotModel: robot.name,
      mazeId: maze.id,
      at: new Date().toISOString(),
    };
    state.successRecords.push(record);
    if (state.successRecords.length > 1000) {
      state.successRecords = state.successRecords.slice(-1000);
    }
  }

  function topRankings() {
    const members = {};
    state.successRecords.forEach((record) => {
      const key = record.memberId || "guest";
      if (!members[key]) {
        members[key] = {
          memberId: key,
          walletAddress: record.walletAddress || "",
          country: record.country || "",
          robotModel: record.robotModel || "",
          prize: 0,
          wins: 0,
          firstAt: record.at,
        };
      }
      const row = members[key];
      if (!row.walletAddress && record.walletAddress) row.walletAddress = record.walletAddress;
      if (!row.country && record.country) row.country = record.country;
      if (record.robotModel) row.robotModel = record.robotModel;
      row.prize = roundMoney(row.prize + (Number(record.prize) || 0));
      row.wins += 1;
      if (record.at && record.at < row.firstAt) row.firstAt = record.at;
    });
    return Object.keys(members)
      .map((key) => members[key])
      .sort((a, b) => {
        if (b.prize !== a.prize) return b.prize - a.prize;
        if (b.wins !== a.wins) return b.wins - a.wins;
        return a.firstAt < b.firstAt ? -1 : 1;
      })
      .slice(0, 10)
      .map((row, index) => Object.assign({ rank: index + 1 }, row));
  }

  function rankingRowHtml(row) {
    const walletAddress = String(row.walletAddress || "").trim();
    const memberId = String(row.memberId || "").trim();
    const identity = walletAddress || (memberId && memberId !== "guest" ? memberId : "");
    const walletLabel = rankWalletLabel(identity) || memberLabel(row.memberId);
    const countryName = rankCountryName(row.country);
    const robotModel = String(row.robotModel || "").trim();
    const walletHtml = walletAddress
      ? '<button type="button" class="rank-wallet" data-wallet="' +
        escapeHtml(walletAddress) +
        '">' +
        escapeHtml(walletLabel) +
        "</button>"
      : "<strong>" + escapeHtml(walletLabel) + "</strong>";
    return (
      '<div class="rank-row"><b class="rank-place">' +
      row.rank +
      '</b><span class="rank-country">' +
      escapeHtml(countryName) +
      "</span>" +
      walletHtml +
      '<span class="rank-model">' +
      escapeHtml(robotModel) +
      '</span><span class="rank-prize">' +
      t("rankPrize", { amount: wwcRankAmount(row.prize) }) +
      "</span></div>"
    );
  }

  function showRankNotice(message) {
    if (els.rankNotice) els.rankNotice.textContent = message || "";
  }

  async function copyRankWallet(address) {
    const walletAddress = String(address || "").trim();
    if (!walletAddress) return false;
    const copied = await copyTextToClipboard(walletAddress);
    if (copied) showRankNotice(t("rankWalletCopied"));
    return copied;
  }

  function rankingListHtml(rows) {
    return rows.length
      ? rows.map(rankingRowHtml).join("")
      : '<p class="muted">' + t("rankEmpty") + "</p>";
  }

  function renderRankings() {
    const html = rankingListHtml(topRankings());
    if (els.rankBoard) els.rankBoard.innerHTML = html;
  }

  let rankingRequestId = 0;
  let prizeWrite = Promise.resolve();

  async function refreshRankingsLive() {
    const requestId = ++rankingRequestId;
    if (state.dbMode && window.RoboApi && window.RoboApi.rankings) {
      try {
        await prizeWrite.catch(() => {});
        const payload = await window.RoboApi.rankings();
        if (requestId !== rankingRequestId) return;
        if (payload && Array.isArray(payload.successRecords)) {
          state.successRecords = payload.successRecords;
        }
      } catch (error) {
        console.warn(error);
      }
    }
    if (requestId === rankingRequestId) renderRankings();
  }

  async function awardPrize(maze) {
    if (!state.energySuccess || state.awardedThisRun) return;
    if (state.user && state.user.role === "company") {
      setPrizeResult([{ key: "companyNoPrize" }]);
      return;
    }
    if (state.dbMode) {
      const robot = selectedRobot();
      if (!robot) return;
      const write = (async () => {
        try {
          const payload = await window.RoboApi.prize({
            mazeId: maze.id,
            robotId: robot.id,
            solvable: true,
          });
          state.awardedThisRun = true;
          applyRemoteState(payload);
          saveState();
          updateHeader();
          renderRankings();
          const amount = payload.prize ? payload.prize.amount : 0;
          const payout = payload.piPayout || {};
          if (payout.ok) {
            setPrizeResult([{ key: "prizePiPaid", vars: { amount: localeNumber(amount), pi: localeNumber(payout.amount || 0) } }]);
          } else if (payout.error === "pi_payout_unconfigured") {
            setPrizeResult([
              { key: "prizeSuccess", vars: { amount: localeNumber(amount) } },
              { key: "prizePiPending", reasonKey: "prizePiUnconfigured" },
            ]);
          } else if (!payout.error) {
            setPrizeResult([
              { key: "prizeSuccess", vars: { amount: localeNumber(amount) } },
              { key: "prizePiPending", reasonKey: "payFailed" },
            ]);
          } else {
            setPrizeResult([
              { key: "prizeSuccess", vars: { amount: localeNumber(amount) } },
              { key: "prizePiPending", vars: { reason: payout.error } },
            ]);
          }
          showPrizeClaimButton(false);
        } catch (error) {
          setPrizeResult([{ error: error }]);
          if (els.prizeClaimButton) els.prizeClaimButton.disabled = false;
        }
      })();
      prizeWrite = write;
      await write;
      return;
    }
    ensurePeriod();
    if (state.wonMazeIds.indexOf(maze.id) !== -1) {
      setPrizeResult([{ key: "prizeAlreadyPaid" }]);
      return;
    }
    const supplyRemain = wwcRemainingSupply();
    if (supplyRemain <= 0) {
      state.awardedThisRun = true;
      setPrizeResult([{ key: "wwcSupplyExhausted" }]);
      return;
    }
    const amount = roundWwc(Math.min(prizePerWin(), supplyRemain));
    const paidUsd = roundWwc(amount * wwcPriceUsd());
    state.awardedThisRun = true;
    state.wallet = roundWwc(state.wallet + amount);
    state.dailyPaid = roundWwc(state.dailyPaid + amount);
    state.dailyPaidUsd = roundWwc(state.dailyPaidUsd + paidUsd);
    state.wwcIssued = roundWwc(state.wwcIssued + amount);
    state.wonMazeIds.push(maze.id);
    recordSuccess(maze, amount);
    saveState();
    updateHeader();
    renderRankings();
    setPrizeResult([{ key: "prizeSuccess", vars: { amount: localeNumber(amount) } }]);
    showPrizeClaimButton(false);
  }

  function generateMazes() {
    stopSearch(false);
    window.setTimeout(() => {
      state.mazes = window.MazeEngine.generateMazeSet();
      state.selectedMazeId = null;
      state.robotPos = null;
      updateHeader();
      if (
        state.user &&
        (document.getElementById("screen-game").classList.contains("active") ||
          new URLSearchParams(window.location.search).get("game") === "1")
      ) {
        showScreen("game");
      }
    }, 20);
  }

  function bindEvents() {
    els.menuButton.addEventListener("click", () => {
      setMenu(!els.sideMenu.classList.contains("open"));
    });
    els.menuBackdrop.addEventListener("click", () => setMenu(false));
    document.querySelectorAll(".menu-list button").forEach((button) => {
      button.addEventListener("click", () => showScreen(button.dataset.screen));
    });
    if (els.rankBoard) {
      els.rankBoard.addEventListener("click", (event) => {
        const button = event.target.closest(".rank-wallet");
        if (!button || !els.rankBoard.contains(button)) return;
        copyRankWallet(button.getAttribute("data-wallet"));
      });
    }
    document.getElementById("homeButton").addEventListener("click", () => showScreen(state.user ? "home" : "login"));
    document.querySelectorAll("#loginRolePick button").forEach((button) => {
      button.addEventListener("click", () => setLoginRole(button.dataset.role));
    });
    document.getElementById("menuLanguage").addEventListener("change", (event) => {
      setCountryLanguage(event.currentTarget.value);
    });
    document.getElementById("loginRegistButton").addEventListener("click", () => showScreen("signup"));
    document.getElementById("loginForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const identity = form.identity.value.trim();
      const role = form.role.value === "company" ? "company" : "member";
      const phone = form.phone.value.replace(/\D/g, "");
      const country = window.I18n.countryByCode(state.country || "KR");
      const notice = document.getElementById("loginNotice");
      if (!identity) {
        notice.textContent = t("idOrMail");
        return;
      }
      if (!/^\d{6,15}$/.test(phone)) {
        notice.textContent = t("phoneInvalid");
        return;
      }
      state.country = country.code;
      state.lang = country.lang;
      try {
        if (window.PiAuth) {
          try {
            const piResult = await window.PiAuth.authenticateWithTimeout(12000);
            if (piResult && piResult.appSession) {
              applyRemoteState(piResult.appSession);
              saveState();
              applyLanguage();
              notice.textContent = "";
              updateHeader();
              showScreen("home");
              return;
            }
          } catch (piError) {
            console.warn("Pi authenticate skipped:", piError && piError.message);
          }
        }
        if (state.dbMode) {
          applyRemoteState(
            await window.RoboApi.login({
              role: role,
              identity: identity,
              phone: phone,
            })
          );
          if (window.PiAuth && window.PiAuth.completeIncompletePayment) {
            const recovered = await window.PiAuth.completeIncompletePayment();
            if (recovered && recovered.user) applyRemoteState(recovered);
          }
        } else if (
          state.user &&
          state.user.role === role &&
          String(state.user.phone || "").replace(/\D/g, "") === phone &&
          identityMatches(state.user, identity)
        ) {
          state.user.country = country.code;
          state.user.lang = country.lang;
        } else {
          notice.textContent = t("loginFailed");
          return;
        }
        saveState();
        applyLanguage();
        notice.textContent = "";
        updateHeader();
        showScreen("home");
      } catch (error) {
        notice.textContent = dbErrorText(error);
      }
    });
    if (els.companyGameButton) {
      els.companyGameButton.addEventListener("click", () => showScreen("game", { keepMaze: true }));
    }
    document.getElementById("startSearchButton").addEventListener("click", startSearch);
    document.getElementById("gameRobotSelectButton").addEventListener("click", () => showScreen("robots"));
    document.getElementById("prizeClaimButton").addEventListener("click", async () => {
      const maze = selectedMaze();
      if (!maze) return;
      els.prizeClaimButton.disabled = true;
      await awardPrize(maze);
    });

    document.getElementById("signupRole").addEventListener("change", updateSignupIdentityField);
    document.getElementById("signupCountryCode").addEventListener("change", (event) => {
      setCountryLanguage(event.currentTarget.value);
    });
    document.getElementById("signupForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const identity = form.name.value.trim();
      const isCompany = form.role.value === "company";
      const phone = form.phone.value.replace(/\D/g, "");
      const country = window.I18n.countryByCode(form.countryCode.value);
      if (!/^\d{6,15}$/.test(phone)) {
        document.getElementById("signupNotice").textContent = t("phoneInvalid");
        return;
      }
      const privacyConsent = document.getElementById("signupPrivacyConsent");
      if (!privacyConsent || !privacyConsent.checked) {
        document.getElementById("signupNotice").textContent = t("privacyRequired");
        return;
      }
      state.country = country.code;
      state.lang = country.lang;
      const homepage = isCompany && form.homepage ? form.homepage.value.trim() : "";
      const kybId = isCompany && form.kybId ? form.kybId.value.trim() : "";
      if (isCompany && !kybId) {
        document.getElementById("signupNotice").textContent = t("kybIdOrMail");
        return;
      }
      if (isCompany && !homepage) {
        document.getElementById("signupNotice").textContent = t("companyHomepageRequired");
        return;
      }
      const user = {
        name: identity,
        piId: isCompany ? kybId : identity,
        email: "",
        role: form.role.value,
        coin: signupCoin(),
        walletAddress: form.walletAddress.value.trim(),
        homepage: homepage,
        country: country.code,
        dial: country.dial,
        phone: phone,
        lang: country.lang,
      };
      try {
        if (state.dbMode) {
          applyRemoteState(
            await window.RoboApi.signup({
              name: identity,
              kybId: kybId,
              phone: phone,
              role: user.role,
              walletAddress: user.walletAddress,
              homepage: homepage,
              country: country.code,
              dial: country.dial,
              lang: country.lang,
              privacyConsent: true,
            })
          );
        } else {
          state.user = user;
          if (isCompany) {
            let company = state.companies.find((item) => item.name === identity);
            if (!company) {
              company = {
                id: "custom-" + Date.now(),
                name: identity,
                short: identity.slice(0, 8).toUpperCase(),
                color: "#1f6feb",
                homepage: homepage,
              };
              state.companies.push(company);
            } else {
              company.homepage = homepage;
            }
          }
        }
        saveState();
        applyLanguage();
        document.getElementById("signupNotice").textContent = isCompany
          ? t("companySignupDone", { name: state.user.name, wallet: state.user.walletAddress })
          : t("memberSignupDone", { piId: state.user.piId, wallet: state.user.walletAddress });
        renderWallets();
        renderPayWallets();
        updateHeader();
        showScreen("home");
      } catch (error) {
        document.getElementById("signupNotice").textContent = dbErrorText(error);
      }
    });

    document.getElementById("robotImagePickButton").addEventListener("click", () => {
      document.getElementById("robotImageInput").click();
    });

    document.getElementById("robotImageInput").addEventListener("change", async (event) => {
      const files = event.currentTarget.files;
      try {
        await previewRobotImage(files);
        document.getElementById("registerNotice").textContent = "";
      } catch (error) {
        document.getElementById("robotImagePreview").hidden = true;
        document.getElementById("registerNotice").textContent = error.message;
      }
    });

    document.getElementById("registerPayButton").addEventListener("click", async () => {
      const form = document.getElementById("registerForm");
      const notice = document.getElementById("registerNotice");
      const companyName = form.company.value.trim();
      if (!companyName) {
        notice.textContent = t("makerCompany");
        return;
      }
      try {
        await payMakerSubscription(companyName, (state.user && state.user.walletAddress) || "pi-wallet", "robot-image-upload");
        notice.textContent = t("payDone", {
          plan: planName(defaultPlan()),
          price: subscribeAmount(defaultPlan()),
          from: (state.user && state.user.walletAddress) || "Pi",
          to: PLATFORM_WALLETS.piReceive,
          total: krwAmount(monthlySubscriptionTotal()),
          daily: wwcAmount(dailyPrizeBudget()),
        });
      } catch (error) {
        notice.textContent = dbErrorText(error);
      }
    });

    document.getElementById("registerForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const notice = document.getElementById("registerNotice");
      try {
        const companyName = form.company.value.trim();
        const robotName = form.name.value.trim();
        const piAppAddress = normalizePiAppAddress(form.homepage ? form.homepage.value : "");
        if (piAppAddress === null) {
          notice.textContent = t("piAppAddressInvalid");
          return;
        }
        if (state.dbMode && !state.subscribed) {
          notice.textContent = t("registerNeedPay");
          return;
        }
        const promoImages = await promoImagesFromFiles(form.image.files);
        const imageUrl = promoImages[0];
        if (state.dbMode) {
          applyRemoteState(
            await window.RoboApi.registerRobot({
              company: companyName,
              name: robotName,
              type: form.type.value,
              color: form.color.value,
              imageUrl: imageUrl,
              promoImages: promoImages,
              homepage: piAppAddress,
            })
          );
          saveState();
          renderRobots();
          renderHomeAds();
          updateHeader();
          notice.textContent = t("registeredRobot", { company: companyName, robot: robotName });
          form.reset();
          document.getElementById("robotImagePreview").hidden = true;
          return;
        }
        let company = state.companies.find((item) => item.name === companyName);
        let createdCompany = false;
        if (!company) {
          company = {
            id: "custom-" + Date.now(),
            name: companyName,
            short: companyName.slice(0, 8).toUpperCase(),
            color: form.color.value,
            homepage: piAppAddress,
          };
          state.companies.push(company);
          createdCompany = true;
        } else if (piAppAddress) {
          company.homepage = piAppAddress;
        }
        const previousRobots = state.robots.map((item) => Object.assign({}, item));
        const robot = placeRegisteredRobot({
          id: "custom-" + Date.now(),
          name: robotName,
          color: form.color.value,
          type: form.type.value,
          companyId: company.id,
          companyName: company.name,
          imageUrl: imageUrl,
          promoImages: promoImages,
        });
        state.selectedRobotId = robot.id;
        if (!saveState()) {
          state.robots = previousRobots;
          if (createdCompany) {
            state.companies = state.companies.filter((item) => item.id !== company.id);
          }
          notice.textContent = t("storageFull");
          return;
        }
        renderRobots();
        renderHomeAds();
        updateHeader();
        notice.textContent = t("registeredRobot", { company: company.name, robot: robot.name });
        form.reset();
        document.getElementById("robotImagePreview").hidden = true;
      } catch (error) {
        notice.textContent = error.message;
      }
    });

    document.getElementById("payForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const plan = PLANS.find((item) => item.id === state.planId);
      const fromWallet = form.fromWallet.value.trim();
      const companyName = form.company.value.trim();
      try {
        if (state.dbMode) {
          await payMakerSubscription(companyName, fromWallet, form.memo.value.trim());
        } else {
          state.subscribed = true;
          recordSubscription(companyName, plan);
          if (!state.user) {
            state.user = {
              name: companyName,
              email: "",
              role: "company",
              coin: SUBSCRIBE_COIN,
              walletAddress: fromWallet,
            };
          } else {
            state.user.role = "company";
            state.user.name = companyName || state.user.name;
            state.user.walletAddress = fromWallet;
            state.user.coin = SUBSCRIBE_COIN;
          }
        }
        saveState();
        renderPayWallets();
        renderWallets();
        updateHeader();
        document.getElementById("payNotice").textContent = t("payDone", {
          plan: planName(plan),
          price: subscribeAmount(plan),
          from: fromWallet,
          to: PLATFORM_WALLETS.piReceive,
          total: krwAmount(monthlySubscriptionTotal()),
          daily: wwcAmount(dailyPrizeBudget()),
        });
      } catch (error) {
        document.getElementById("payNotice").textContent = dbErrorText(error);
      }
    });

    document.getElementById("payForm").fromWallet.addEventListener("input", renderPayWallets);

    async function payMakerSubscription(companyName, fromWallet, memo) {
      if (!window.PiAuth || !window.PiAuth.createPayment) {
        const error = new Error("pi_payment_unavailable");
        error.code = "payment_failed";
        throw error;
      }
      const payload = await window.PiAuth.createPayment({
        amount: monthlyFeePi(),
        memo: memo || "RoboAd Maze monthly subscription",
        metadata: { feature: "subscription", company: companyName, fromWallet: fromWallet },
      });
      applyRemoteState(payload);
      saveState();
      renderPayWallets();
      renderWallets();
      updateHeader();
      return payload;
    }

    function onGameViewportChange() {
      if (document.getElementById("screen-game").classList.contains("active")) {
        fitGameMaze();
        placeRobot();
        drawSearchTrail();
      }
    }

    window.addEventListener("resize", onGameViewportChange);
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", onGameViewportChange);
    }
  }

  function loadRates() {
    Promise.all([
      fetch("https://open.er-api.com/v6/latest/USD").then((response) => response.json()),
      fetch("https://api.coingecko.com/api/v3/simple/price?ids=pi-network&vs_currencies=usd").then((response) =>
        response.json()
      ),
    ])
      .then((results) => {
        const fx = results[0];
        const pi = results[1];
        if (fx && fx.rates && Number(fx.rates.KRW) > 0) state.usdKrw = Number(fx.rates.KRW);
        if (pi && pi["pi-network"] && Number(pi["pi-network"].usd) > 0) {
          state.piUsd = Number(pi["pi-network"].usd);
        }
        renderCoinRow();
        renderPlans();
        updateHeader();
      })
      .catch(() => {});
  }

  window.setInterval(() => {
    if (state.dbMode) {
      syncFromServer().then(() => {
        renderRankings();
        updateHeader();
      });
      return;
    }
    renderRankings();
  }, 30000);

  function isPiBrowser() {
    return /PiBrowser/i.test(navigator.userAgent || "");
  }

  function revealApp() {
    document.body.classList.remove("app-booting");
  }

  async function boot() {
    loadState();
    ensurePeriod();
    const piBoot = window.PiAuth
      ? window.PiAuth.authenticateWithTimeout(isPiBrowser() ? 12000 : 1500).catch((error) => {
          console.warn("Pi SDK init skipped:", error && error.message);
          return null;
        })
      : Promise.resolve(null);
    await syncFromServer();
    const piResult = await piBoot;
    if (piResult && piResult.appSession) {
      applyRemoteState(piResult.appSession);
      saveState();
    }
    window.I18n.country = state.country || "KR";
    window.I18n.setLanguage(state.lang || "ko");
    bindEvents();
    renderCoinRow();
    applyLanguage();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => fitMenuButtons());
    }
    generateMazes();
    loadRates();
    updateHeader();
    if (new URLSearchParams(window.location.search).get("signup") === "1") showScreen("signup");
    else if (!state.user) showScreen("login");
    else if (new URLSearchParams(window.location.search).get("game") === "1") showScreen("game");
    else showScreen("home");
    revealApp();
    if (window.PiAuth && isPiBrowser() && !(piResult && piResult.appSession)) {
      window.PiAuth.authenticate()
        .then((result) => {
          if (result && result.appSession) {
            applyRemoteState(result.appSession);
            saveState();
            updateHeader();
            if (!state.user) return;
            const params = new URLSearchParams(window.location.search);
            if (params.get("signup") === "1") return;
            showScreen(params.get("game") === "1" ? "game" : "home");
          }
        })
        .catch((error) => {
          console.warn("Pi SDK init skipped:", error && error.message);
        });
    }
  }

  boot().catch((error) => {
    console.warn(error);
    if (!document.querySelector(".screen.active")) showScreen("login");
    revealApp();
  });
})();

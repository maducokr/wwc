(function () {
  const STORAGE_KEY = "robo-ad-maze-app";
  const DAILY_PRIZE_RATE = 0.01;
  const PRIZE_MAZE_COUNT = 30;
  const DEFAULT_PLAN_ID = "monthly";
  const MONTHLY_FEE_KRW = 300000;
  const FALLBACK_USD_KRW = 1335.4;
  const FALLBACK_PI_USD = 0.0544;
  const SUBSCRIBE_COIN = "Pi";
  const PRIZE_COIN = "WWC";
  const WWC_TOTAL_SUPPLY = 200005000;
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
  };
  const PLAN_KEYS = {
    monthly: { name: "planMonthlyName", desc: "planMonthlyDesc" },
  };
  const COMPANIES = [
    { id: "hanbit", name: "한빛로보틱스", short: "HANBIT", color: "#1f6feb" },
    { id: "nebal", name: "네발로보", short: "NEBAL", color: "#d97706" },
    { id: "ares", name: "아레스모빌", short: "ARES", color: "#6b7280" },
    { id: "skyon", name: "스카이온드론", short: "SKYON", color: "#0ea5e9" },
    { id: "mecha", name: "메카워크스", short: "MECHA", color: "#16a34a" },
    { id: "careo", name: "케어오", short: "CAREO", color: "#db2777" },
  ];
  const DEFAULT_ROBOTS = [
    { id: "h1", name: "한빛 H1", type: "human", companyId: "hanbit", color: "#1f6feb" },
    { id: "d1", name: "네발 D1", type: "dog", companyId: "nebal", color: "#d97706" },
    { id: "w1", name: "아레스 W1", type: "weapon", companyId: "ares", color: "#6b7280" },
    { id: "s1", name: "스카이 S1", type: "drone", companyId: "skyon", color: "#0ea5e9" },
    { id: "m1", name: "메카 M1", type: "industrial", companyId: "mecha", color: "#16a34a" },
    { id: "c1", name: "케어 C1", type: "service", companyId: "careo", color: "#db2777" },
  ];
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
    marqueeSpeed: "normal",
    lang: "ko",
    country: "KR",
    dbMode: false,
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
    mazeGrid: document.getElementById("mazeGrid"),
    robotGrid: document.getElementById("robotGrid"),
    planGrid: document.getElementById("planGrid"),
    headerStatus: document.getElementById("headerStatus"),
    statRobot: document.getElementById("statRobot"),
    statMonthlySubs: document.getElementById("statMonthlySubs"),
    statDailyPrize: document.getElementById("statDailyPrize"),
    statWallet: document.getElementById("statWallet"),
    wwcSupplyNote: document.getElementById("wwcSupplyNote"),
    wwcPriceNote: document.getElementById("wwcPriceNote"),
    gameMazeImage: document.getElementById("gameMazeImage"),
    gameRobotImage: document.getElementById("gameRobotImage"),
    robotToken: document.getElementById("robotToken"),
    gameStatus: document.getElementById("gameStatus"),
    gameIntro: document.getElementById("gameIntro"),
    prizeResult: document.getElementById("prizeResult"),
    coinRow: document.getElementById("coinRow"),
    payWalletPanel: document.getElementById("payWalletPanel"),
    homeWalletPanel: document.getElementById("homeWalletPanel"),
    homeAdBanner: document.getElementById("homeAdBanner"),
    gameAdBanner: document.getElementById("gameAdBanner"),
    logoStrip: document.getElementById("logoStrip"),
    typeFilter: document.getElementById("typeFilter"),
    homeRobotMarquee: document.getElementById("homeRobotMarquee"),
    robotsRobotMarquee: document.getElementById("robotsRobotMarquee"),
    marqueeSpeedRow: document.getElementById("marqueeSpeedRow"),
    homeRobotNotice: document.getElementById("homeRobotNotice"),
    robotSelectNotice: document.getElementById("robotSelectNotice"),
    homeRankBoard: document.getElementById("homeRankBoard"),
    rankBoard: document.getElementById("rankBoard"),
    rankHourNote: document.getElementById("rankHourNote"),
  };

  function localeNumber(value) {
    return Number(value).toLocaleString(window.I18n.locale(), {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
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

  function usdToWwc(usd) {
    return roundMoney(Number(usd) / wwcPriceUsd());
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
      price: plan.price,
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
      item.price = MONTHLY_FEE_KRW;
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
          price: plan.price,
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
    return krwToUsd(monthlySubscriptionTotal() * DAILY_PRIZE_RATE);
  }

  function dailyPrizeBudget() {
    return usdToWwc(dailyPrizeBudgetUsd());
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
    return usdToWwc(dailyPrizeBudgetUsd() / PRIZE_MAZE_COUNT);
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
      price: plan.price,
      month: month,
      demo: false,
    };
    if (existing) Object.assign(existing, entry);
    else state.subscriptions.push(entry);
  }

  function prizeRuleText() {
    return t("dailyPrizeDetail", {
      total: krwAmount(monthlySubscriptionTotal()),
      daily: wwcAmount(dailyPrizeBudget()),
      paid: wwcAmount(dailyPrizePaid()),
      remain: wwcAmount(dailyPrizeRemaining()),
      perWin: wwcAmount(prizePerWin()),
    });
  }

  function renderPrizeRules() {
    const text = prizeRuleText();
    ["homePrizeRule", "subscribePrizeRule", "gamePrizeRule"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    });
  }

  function piAmount(value) {
    return localeNumber(value) + " " + SUBSCRIBE_COIN;
  }

  function wwcAmount(value) {
    const usd = roundMoney(Number(value) * wwcPriceUsd());
    return localeNumber(value) + " " + PRIZE_COIN + " ($" + localeNumber(usd) + ")";
  }

  function wwcSupplyText() {
    return t("wwcSupply", { amount: localeNumber(WWC_TOTAL_SUPPLY) });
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

  function userDisplayName() {
    if (!state.user) return t("guest");
    if (state.user.role === "company") return state.user.name;
    return state.user.piId || state.user.name;
  }

  function updateSignupIdentityField() {
    const role = document.getElementById("signupRole");
    const text = document.getElementById("signupIdentityText");
    const input = document.getElementById("signupIdentityInput");
    if (!role || !text || !input) return;
    const isCompany = role.value === "company";
    text.textContent = isCompany ? t("companyName") : t("piId");
    input.placeholder = isCompany ? t("companyPlaceholder") : t("piId");
    input.maxLength = isCompany ? 24 : 40;
    const coinNote = document.getElementById("signupCoinNote");
    const walletInput = document.querySelector('#signupForm input[name="walletAddress"]');
    if (coinNote) {
      coinNote.textContent = isCompany
        ? t("signupCoinCompany")
        : t("signupCoinMember", { price: priceNumber(wwcPriceUsd()) });
    }
    if (walletInput) {
      walletInput.placeholder = isCompany ? t("walletPlaceholderPi") : t("walletPlaceholderWwc");
    }
  }

  function fillCountrySelect() {
    const select = document.getElementById("signupCountryCode");
    if (!select) return;
    const current = state.country || "KR";
    select.innerHTML = "";
    window.I18n.countries.forEach((country) => {
      const option = document.createElement("option");
      option.value = country.code;
      option.textContent = country.dial + " " + country.name;
      select.appendChild(option);
    });
    select.value = current;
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
    renderHomeAds();
    if (state.mazes.length) renderMazes();
    renderRankings();
    updateHeader();
    if (document.getElementById("screen-game").classList.contains("active")) {
      prepareGame();
    }
  }

  function setCountryLanguage(countryCode) {
    const country = window.I18n.countryByCode(countryCode);
    state.country = country.code;
    state.lang = country.lang;
    window.I18n.country = country.code;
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
      }
    );
  }

  function logoSvg(company) {
    const color = company.color || "#1f6feb";
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 120">' +
      '<rect width="360" height="120" rx="18" fill="#0f151b"/>' +
      '<rect x="16" y="18" width="84" height="84" rx="20" fill="' +
      color +
      '"/>' +
      '<circle cx="58" cy="60" r="22" fill="#f4f7fa"/>' +
      '<text x="58" y="67" text-anchor="middle" font-size="22" font-family="Arial" font-weight="700" fill="' +
      color +
      '">' +
      company.short.slice(0, 1) +
      "</text>" +
      '<text x="118" y="54" font-size="28" font-family="Arial" font-weight="700" fill="#f4f7fa">' +
      company.short +
      "</text>" +
      '<text x="118" y="84" font-size="18" font-family="Arial" fill="#c5d0da">' +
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
    ctx.fillStyle = "#10161c";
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

  async function previewRobotImage(file) {
    const preview = document.getElementById("robotImagePreview");
    const previewImg = document.getElementById("robotImagePreviewImg");
    if (!file) {
      preview.hidden = true;
      previewImg.removeAttribute("src");
      return;
    }
    const dataUrl = await robotImageFromFile(file);
    previewImg.src = dataUrl;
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

  function selectedRobot() {
    return state.robots.find((robot) => robot.id === state.selectedRobotId) || null;
  }

  function selectedMaze() {
    return state.mazes.find((maze) => maze.id === state.selectedMazeId) || null;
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
        state.robots = DEFAULT_ROBOTS.concat(saved.customRobots);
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
    if (state.user) {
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
    if (error && error.code === "bad_password") return t("dbBadPassword");
    if (error && error.code === "already_paid") return t("prizeAlreadyPaid");
    if (error && error.code === "daily_exhausted") return t("dailyPrizeExhausted");
    if (error && error.code === "supply_exhausted") return t("wwcSupplyExhausted");
    if (error && error.code === "company_no_prize") return t("companyNoPrize");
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
          customRobots: state.robots.filter((robot) => robot.id.indexOf("custom-") === 0),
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
  }

  function showScreen(name) {
    document.querySelectorAll(".screen").forEach((screen) => {
      screen.classList.toggle("active", screen.id === "screen-" + name);
    });
    setMenu(false);
    if (name === "game") prepareGame();
    if (name === "home") renderHomeAds();
    if (name === "robots") renderRobots();
    if (name === "subscribe") renderPayWallets();
    if (name === "rank" || name === "home") renderRankings();
    window.scrollTo(0, 0);
  }

  function updateHeader() {
    const robot = selectedRobot();
    const userName = userDisplayName();
    const role = state.user && state.user.role === "company" ? t("company") : t("member");
    els.headerStatus.textContent = userName + " · " + role + (robot ? " · " + robot.name : "");
    els.statRobot.textContent = robot ? robot.name : t("none");
    if (els.statMonthlySubs) els.statMonthlySubs.textContent = krwAmount(monthlySubscriptionTotal());
    if (els.statDailyPrize) els.statDailyPrize.textContent = wwcAmount(dailyPrizeBudget());
    els.statWallet.textContent = wwcAmount(state.wallet);
    if (els.wwcSupplyNote) els.wwcSupplyNote.textContent = wwcSupplyText();
    if (els.wwcPriceNote) els.wwcPriceNote.textContent = wwcPriceText();
    renderCoinRow();
    renderPrizeRules();
  }

  function renderCoinRow() {
    if (!els.coinRow) return;
    els.coinRow.innerHTML =
      '<div class="coin-fixed"><strong>' +
      t("subscribePiOnly") +
      "</strong><span>" +
      t("monthlyFeeNote", { fee: krwAmount(MONTHLY_FEE_KRW), pi: piAmount(monthlyFeePi()) }) +
      "<br />" +
      t("rateNote", {
        usdKrw: Number(state.usdKrw).toLocaleString(window.I18n.locale(), {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }),
        piUsd: Number(state.piUsd).toLocaleString(window.I18n.locale(), {
          minimumFractionDigits: 4,
          maximumFractionDigits: 4,
        }),
      }) +
      "<br />" +
      t("wwcRate", { price: priceNumber(wwcPriceUsd()) }) +
      "<br />" +
      t("dailyPrizeRule") +
      "</span></div>";
  }

  function renderHomeWallets() {
    els.homeWalletPanel.innerHTML =
      walletBox(t("walletMine"), currentUserWallet(), t("walletMineNote")) +
      walletBox(t("walletPlatformReceive") + " · Pi", PLATFORM_WALLETS.piReceive, t("walletPlatformReceiveNote")) +
      walletBox(t("walletPlatformPay") + " · WWC", PLATFORM_WALLETS.wwcPay, t("walletPlatformPayNote"));
  }

  function renderPayWallets() {
    const fromWallet =
      (document.getElementById("payForm") && document.getElementById("payForm").fromWallet.value.trim()) ||
      currentUserWallet();
    els.payWalletPanel.innerHTML =
      walletBox(t("walletPay") + " · Pi", fromWallet, t("walletPayNote")) +
      walletBox(t("walletReceive") + " · Pi", PLATFORM_WALLETS.piReceive, t("walletReceiveNote"));
  }

  function renderBanner(target, robot) {
    const company = robot ? companyOf(robot) : state.companies[0];
    target.innerHTML =
      '<img class="company-logo" alt="' +
      t("logoAlt", { name: company.name }) +
      '" src="' +
      logoUrl(company) +
      '" />' +
      '<p class="muted">' +
      t("adSuffix", { name: company.name }) +
      (robot ? " · " + typeLabel(robot.type) : "") +
      "</p>";
  }

  function renderHomeAds() {
    const robot = selectedRobot() || state.robots[0];
    renderBanner(els.homeAdBanner, robot);
    els.logoStrip.innerHTML = "";
    state.companies.forEach((company) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "logo-chip";
      button.innerHTML = '<img alt="' + t("logoAlt", { name: company.name }) + '" src="' + logoUrl(company) + '" />';
      button.addEventListener("click", () => {
        const match = state.robots.find((item) => item.companyId === company.id);
        if (match) {
          state.selectedRobotId = match.id;
          saveState();
        }
        showScreen("robots");
        renderRobots();
        updateHeader();
      });
      els.logoStrip.appendChild(button);
    });

    renderRobotMarquee(els.homeRobotMarquee, state.robots);
    renderHomeWallets();
    updateHeader();
  }

  function filteredRobots() {
    return state.robots.filter((robot) => state.typeFilter === "all" || robot.type === state.typeFilter);
  }

  function marqueeSecondsPerRobot() {
    if (state.marqueeSpeed === "slow") return 3.6;
    if (state.marqueeSpeed === "fast") return 1.6;
    return 2.4;
  }

  function bindMarqueePause(container) {
    const pause = () => container.classList.add("paused");
    const resume = () => container.classList.remove("paused");
    container.addEventListener("pointerdown", pause);
    container.addEventListener("pointerup", () => window.setTimeout(resume, 700));
    container.addEventListener("pointercancel", resume);
    container.addEventListener("pointerleave", resume);
  }

  function createMarqueeCard(robot, decorative) {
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
    button.addEventListener("click", () => selectRobot(robot));
    return button;
  }

  function renderRobotMarquee(container, robots) {
    if (!container) return;
    container.innerHTML = "";
    if (!robots.length) {
      container.innerHTML = '<p class="muted" style="padding:12px">' + t("noRobots") + "</p>";
      return;
    }
    const duration = Math.max(8, robots.length * marqueeSecondsPerRobot());
    container.style.setProperty("--marquee-duration", duration + "s");
    const track = document.createElement("div");
    track.className = "robot-marquee-track";
    [false, true].forEach((decorative) => {
      const group = document.createElement("div");
      group.className = "robot-marquee-group";
      if (decorative) group.setAttribute("aria-hidden", "true");
      robots.forEach((robot) => {
        group.appendChild(createMarqueeCard(robot, decorative));
      });
      track.appendChild(group);
    });
    container.appendChild(track);
    if (!container.dataset.pauseBound) {
      bindMarqueePause(container);
      container.dataset.pauseBound = "true";
    }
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
    if (state.selectedMazeId) showScreen("game");
  }

  function createRobotCard(robot) {
    const company = companyOf(robot);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "robot-card" + (robot.id === state.selectedRobotId ? " selected" : "");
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
    button.addEventListener("click", () => selectRobot(robot));
    return button;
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

  function renderMarqueeSpeed() {
    if (!els.marqueeSpeedRow) return;
    const speeds = [
      { id: "slow", label: t("speedSlow") },
      { id: "normal", label: t("speedNormal") },
      { id: "fast", label: t("speedFast") },
    ];
    els.marqueeSpeedRow.innerHTML = "";
    speeds.forEach((speed) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = state.marqueeSpeed === speed.id ? "active" : "";
      button.textContent = speed.label;
      button.addEventListener("click", () => {
        state.marqueeSpeed = speed.id;
        renderMarqueeSpeed();
        renderRobotMarquee(els.homeRobotMarquee, state.robots);
        renderRobotMarquee(els.robotsRobotMarquee, filteredRobots());
      });
      els.marqueeSpeedRow.appendChild(button);
    });
  }

  function renderRobots() {
    renderMarqueeSpeed();
    renderRobotMarquee(els.robotsRobotMarquee, filteredRobots());
    els.robotGrid.innerHTML = "";
    filteredRobots().forEach((robot) => {
      els.robotGrid.appendChild(createRobotCard(robot));
    });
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
        t("planMonthly", { amount: subscribeAmount(plan) }) +
        "<br />" +
        planDesc(plan) +
        "<br />" +
        t("planDailyShare", { amount: wwcAmount(krwToWwc(plan.price * DAILY_PRIZE_RATE)) }) +
        "</p></div>";
      button.addEventListener("click", () => {
        state.planId = plan.id;
        saveState();
        renderPlans();
      });
      els.planGrid.appendChild(button);
    });
  }

  function renderMazes() {
    els.mazeGrid.innerHTML = "";
    state.mazes.forEach((maze) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "maze-card" + (maze.id === state.selectedMazeId ? " selected" : "");
      button.innerHTML =
        '<img class="maze-image" alt="' +
        t("mazeItemAlt", { id: maze.id }) +
        '" src="' +
        maze.imageUrl +
        '" />' +
        '<div class="maze-meta"><span>#' +
        String(maze.id).padStart(3, "0") +
        '</span><span class="' +
        (maze.solvable ? "tag-ok" : "tag-no") +
        '">' +
        (maze.solvable ? t("prizeChallenge") : t("cannotEscape")) +
        "</span></div>";
      button.addEventListener("click", () => {
        state.selectedMazeId = maze.id;
        renderMazes();
        showScreen("game");
      });
      els.mazeGrid.appendChild(button);
    });
  }

  function cellToPercent(index, gridSize) {
    return ((index + 0.5) / gridSize) * 100;
  }

  function placeRobot() {
    const maze = selectedMaze();
    const robot = selectedRobot();
    if (!maze || !robot || !state.robotPos) {
      els.robotToken.hidden = true;
      return;
    }
    const gridSize = maze.grid.length;
    els.gameRobotImage.src = robotImageUrl(robot);
    els.gameRobotImage.alt = robot.name;
    els.robotToken.hidden = false;
    els.robotToken.style.left = cellToPercent(state.robotPos[1], gridSize) + "%";
    els.robotToken.style.top = cellToPercent(state.robotPos[0], gridSize) + "%";
  }

  function prepareGame() {
    const maze = selectedMaze();
    const robot = selectedRobot();
    state.awardedThisRun = false;
    els.prizeResult.hidden = true;
    renderBanner(els.gameAdBanner, robot);
    if (!maze) {
      els.gameMazeImage.removeAttribute("src");
      els.gameIntro.textContent = t("pickMazeHome");
      els.gameStatus.textContent = t("mazeNotSelected");
      els.robotToken.hidden = true;
      return;
    }
    els.gameMazeImage.src = maze.imageUrl;
    els.gameIntro.textContent =
      t("mazeItemAlt", { id: maze.id }) +
      " · " +
      (maze.solvable ? t("prizeAvailable") : t("cannotEscape")) +
      (robot ? " · " + companyOf(robot).name + " " + robot.name : "");
    if (!robot) {
      els.gameStatus.textContent = t("pickRobotOnSelect");
      els.robotToken.hidden = true;
      return;
    }
    state.robotPos = maze.start.slice();
    placeRobot();
    els.gameStatus.textContent = t("startFromEntrance", { name: withSubject(robot.name) });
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

  function hourlyRankings() {
    const groups = {};
    state.successRecords.forEach((record) => {
      const at = new Date(record.at);
      if (Number.isNaN(at.getTime())) return;
      const hour = hourKeyFromDate(at);
      if (!groups[hour]) groups[hour] = {};
      const key = record.memberId || "guest";
      if (!groups[hour][key]) {
        groups[hour][key] = {
          memberId: key,
          prize: 0,
          wins: 0,
          robots: [],
          firstAt: record.at,
        };
      }
      const row = groups[hour][key];
      row.prize = roundMoney(row.prize + (Number(record.prize) || 0));
      row.wins += 1;
      if (record.robotModel && row.robots.indexOf(record.robotModel) === -1) {
        row.robots.push(record.robotModel);
      }
      if (record.at < row.firstAt) row.firstAt = record.at;
    });
    return Object.keys(groups)
      .sort()
      .reverse()
      .map((hour) => {
        const rows = Object.keys(groups[hour])
          .map((key) => groups[hour][key])
          .sort((a, b) => {
            if (b.prize !== a.prize) return b.prize - a.prize;
            if (b.wins !== a.wins) return b.wins - a.wins;
            return a.firstAt < b.firstAt ? -1 : 1;
          })
          .map((row, index) => Object.assign({ rank: index + 1 }, row));
        return { hour: hour, current: hour === currentHourKey(), rows: rows };
      });
  }

  function rankingRowHtml(row) {
    return (
      '<div class="rank-row"><b class="rank-place">' +
      row.rank +
      "</b><div><strong>" +
      escapeHtml(memberLabel(row.memberId)) +
      "</strong><span>" +
      t("rankPrize", { amount: wwcAmount(row.prize), wins: row.wins }) +
      "<br />" +
      t("rankRobot", { model: row.robots.join(", ") }) +
      "</span></div></div>"
    );
  }

  function rankingHourHtml(group) {
    const rows = group.rows.length
      ? group.rows.map(rankingRowHtml).join("")
      : '<p class="muted">' + t("rankEmpty") + "</p>";
    return (
      '<section class="rank-hour' +
      (group.current ? " current" : "") +
      '"><h3>' +
      (group.current ? t("rankCurrent") + " · " : "") +
      escapeHtml(hourRangeLabel(group.hour)) +
      "</h3>" +
      rows +
      "</section>"
    );
  }

  function renderRankings() {
    const groups = hourlyRankings();
    if (!groups.some((group) => group.current)) {
      groups.unshift({ hour: currentHourKey(), current: true, rows: [] });
    }
    const current = groups.find((group) => group.current);
    if (els.rankHourNote) {
      els.rankHourNote.textContent = t("rankHourNote", { hour: hourRangeLabel(currentHourKey()) });
    }
    const homeGroups = current ? [current] : [{ hour: currentHourKey(), current: true, rows: [] }];
    if (els.homeRankBoard) els.homeRankBoard.innerHTML = homeGroups.map(rankingHourHtml).join("");
    if (els.rankBoard) {
      els.rankBoard.innerHTML = groups.length
        ? groups.map(rankingHourHtml).join("")
        : rankingHourHtml({ hour: currentHourKey(), current: true, rows: [] });
    }
  }

  async function awardPrize(maze) {
    if (!maze.solvable || state.awardedThisRun) return;
    if (state.user && state.user.role === "company") {
      els.prizeResult.hidden = false;
      els.prizeResult.textContent = t("companyNoPrize");
      return;
    }
    if (state.dbMode) {
      const robot = selectedRobot();
      if (!robot) return;
      try {
        const payload = await window.RoboApi.prize({
          mazeId: maze.id,
          robotId: robot.id,
          solvable: maze.solvable,
        });
        state.awardedThisRun = true;
        applyRemoteState(payload);
        saveState();
        updateHeader();
        renderRankings();
        const amount = payload.prize ? payload.prize.amount : 0;
        els.prizeResult.hidden = false;
        els.prizeResult.innerHTML =
          t("prizeSuccess", { amount: wwcAmount(amount) }) +
          "<br />" +
          wwcPriceText() +
          "<br />" +
          t("dailyPrizePaidNote", {
            daily: wwcAmount(dailyPrizeBudget()),
            paid: wwcAmount(dailyPrizePaid()),
            remain: wwcAmount(dailyPrizeRemaining()),
          }) +
          "<br />" +
          t("receiveWallet", { address: currentUserWallet() }) +
          "<br />" +
          t("platformPayWallet", { address: PLATFORM_WALLETS.wwcPay });
      } catch (error) {
        state.awardedThisRun = true;
        els.prizeResult.hidden = false;
        els.prizeResult.textContent = dbErrorText(error);
      }
      return;
    }
    ensurePeriod();
    if (state.wonMazeIds.indexOf(maze.id) !== -1) {
      els.prizeResult.hidden = false;
      els.prizeResult.textContent = t("prizeAlreadyPaid");
      return;
    }
    const remainUsd = dailyPrizeRemainingUsd();
    const remain = dailyPrizeRemaining();
    if (remainUsd <= 0 || remain <= 0) {
      state.awardedThisRun = true;
      els.prizeResult.hidden = false;
      els.prizeResult.textContent = t("dailyPrizeExhausted");
      return;
    }
    const supplyRemain = wwcRemainingSupply();
    if (supplyRemain <= 0) {
      state.awardedThisRun = true;
      els.prizeResult.hidden = false;
      els.prizeResult.textContent = t("wwcSupplyExhausted");
      return;
    }
    const amount = roundMoney(Math.min(prizePerWin() || remain, remain, supplyRemain));
    const paidUsd = roundMoney(amount * wwcPriceUsd());
    state.awardedThisRun = true;
    state.wallet = roundMoney(state.wallet + amount);
    state.dailyPaid = roundMoney(state.dailyPaid + amount);
    state.dailyPaidUsd = roundMoney(state.dailyPaidUsd + paidUsd);
    state.wwcIssued = roundMoney(state.wwcIssued + amount);
    state.wonMazeIds.push(maze.id);
    recordSuccess(maze, amount);
    saveState();
    updateHeader();
    renderRankings();
    els.prizeResult.hidden = false;
    els.prizeResult.innerHTML =
      t("prizeSuccess", { amount: wwcAmount(amount) }) +
      "<br />" +
      wwcPriceText() +
      "<br />" +
      t("dailyPrizePaidNote", {
        daily: wwcAmount(dailyPrizeBudget()),
        paid: wwcAmount(dailyPrizePaid()),
        remain: wwcAmount(dailyPrizeRemaining()),
      }) +
      "<br />" +
      t("receiveWallet", { address: currentUserWallet() }) +
      "<br />" +
      t("platformPayWallet", { address: PLATFORM_WALLETS.wwcPay });
  }

  function moveRobot(direction) {
    const maze = selectedMaze();
    const robot = selectedRobot();
    if (!maze || !robot || !state.robotPos) {
      els.gameStatus.textContent = t("pickMazeAndRobot");
      return;
    }
    const delta = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] }[direction];
    const nr = state.robotPos[0] + delta[0];
    const nc = state.robotPos[1] + delta[1];
    const size = maze.grid.length;
    if (nr < 0 || nc < 0 || nr >= size || nc >= size || maze.grid[nr][nc] === 1) {
      els.gameStatus.textContent = t("blockedByWall");
      return;
    }
    state.robotPos = [nr, nc];
    placeRobot();
    if (nr === maze.end[0] && nc === maze.end[1]) {
      els.gameStatus.textContent = t("reachedExit");
      awardPrize(maze);
    } else {
      els.gameStatus.textContent = t("moving", { name: robot.name });
    }
  }

  function generateMazes() {
    els.mazeGrid.innerHTML = '<p class="muted">' + t("generatingMazes") + "</p>";
    window.setTimeout(() => {
      state.mazes = window.MazeEngine.generateMazeSet();
      state.selectedMazeId = null;
      state.robotPos = null;
      renderMazes();
      updateHeader();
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
    document.getElementById("homeButton").addEventListener("click", () => showScreen("home"));
    document.getElementById("regenButton").addEventListener("click", generateMazes);
    document.getElementById("goRobotButton").addEventListener("click", () => showScreen("robots"));
    document.querySelectorAll("[data-move]").forEach((button) => {
      button.addEventListener("click", () => moveRobot(button.dataset.move));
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
      state.country = country.code;
      state.lang = country.lang;
      const user = {
        name: identity,
        piId: isCompany ? "" : identity,
        email: form.email.value.trim(),
        role: form.role.value,
        coin: signupCoin(),
        walletAddress: form.walletAddress.value.trim(),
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
              email: user.email,
              password: form.password.value,
              phone: phone,
              role: user.role,
              walletAddress: user.walletAddress,
              country: country.code,
              dial: country.dial,
              lang: country.lang,
            })
          );
        } else {
          state.user = user;
        }
        saveState();
        applyLanguage();
        document.getElementById("signupNotice").textContent = isCompany
          ? t("companySignupDone", { name: state.user.name, wallet: state.user.walletAddress })
          : t("memberSignupDone", { piId: state.user.piId, wallet: state.user.walletAddress });
        renderHomeWallets();
        renderPayWallets();
        updateHeader();
      } catch (error) {
        document.getElementById("signupNotice").textContent = dbErrorText(error);
      }
    });

    document.getElementById("robotImageInput").addEventListener("change", async (event) => {
      const file = event.currentTarget.files && event.currentTarget.files[0];
      try {
        await previewRobotImage(file);
        document.getElementById("registerNotice").textContent = "";
      } catch (error) {
        document.getElementById("robotImagePreview").hidden = true;
        document.getElementById("registerNotice").textContent = error.message;
      }
    });

    document.getElementById("registerForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const notice = document.getElementById("registerNotice");
      try {
        const imageUrl = await robotImageFromFile(form.image.files && form.image.files[0]);
        const companyName = form.company.value.trim();
        const robotName = form.name.value.trim();
        if (state.dbMode) {
          applyRemoteState(
            await window.RoboApi.registerRobot({
              company: companyName,
              name: robotName,
              type: form.type.value,
              color: form.color.value,
              imageUrl: imageUrl,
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
          };
          state.companies.push(company);
          createdCompany = true;
        }
        const robot = {
          id: "custom-" + Date.now(),
          name: robotName,
          color: form.color.value,
          type: form.type.value,
          companyId: company.id,
          companyName: company.name,
          imageUrl: imageUrl,
        };
        state.robots.push(robot);
        state.selectedRobotId = robot.id;
        if (!saveState()) {
          state.robots = state.robots.filter((item) => item.id !== robot.id);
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
          applyRemoteState(
            await window.RoboApi.subscribe({
              company: companyName,
              fromWallet: fromWallet,
              memo: form.memo.value.trim(),
            })
          );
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
        renderHomeWallets();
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

    window.addEventListener("resize", () => {
      if (document.getElementById("screen-game").classList.contains("active")) {
        placeRobot();
      }
    });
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

  async function boot() {
    loadState();
    ensurePeriod();
    await syncFromServer();
    window.I18n.country = state.country || "KR";
    window.I18n.setLanguage(state.lang || "ko");
    bindEvents();
    renderCoinRow();
    applyLanguage();
    generateMazes();
    loadRates();
  }

  boot();
})();

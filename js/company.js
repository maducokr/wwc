(function () {
  const COMPANIES = {
    hanbit: { name: "한빛로보틱스", short: "HANBIT", color: "#1f6feb", homepage: "" },
    nebal: { name: "네발로보", short: "NEBAL", color: "#d97706", homepage: "" },
    ares: { name: "아레스모빌", short: "ARES", color: "#6b7280", homepage: "" },
    skyon: { name: "스카이온드론", short: "SKYON", color: "#0ea5e9", homepage: "" },
    mecha: { name: "메카워크스", short: "MECHA", color: "#16a34a", homepage: "" },
    careo: { name: "케어오", short: "CAREO", color: "#db2777", homepage: "" },
  };

  function logoUrl(company) {
    const color = company.color || "#1f6feb";
    const short = company.short || "AD";
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">' +
      '<rect width="128" height="128" rx="28" fill="' +
      color +
      '"/>' +
      '<text x="64" y="74" text-anchor="middle" font-size="28" font-family="Arial, sans-serif" fill="#fff">' +
      short.slice(0, 6) +
      "</text></svg>";
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  function externalHomepage(value) {
    const raw = String(value || "").trim();
    if (!raw || raw.indexOf("company.html") === 0) return "";
    if (/^https?:\/\//i.test(raw)) return raw;
    return "https://" + raw;
  }

  function isPiAppAddress(value) {
    try {
      return /\.pinet\.com$/i.test(new URL(value).hostname);
    } catch (error) {
      return false;
    }
  }

  function render(company) {
    const homepage = externalHomepage(company.homepage);
    const piApp = homepage && isPiAppAddress(homepage);
    document.title = company.name + (piApp ? " Pi 앱" : " 홈페이지");
    document.getElementById("companyHomeName").textContent = company.name;
    document.getElementById("companyHomeAddress").textContent = homepage || (piApp ? "Pi 앱주소" : "제조회사 홈페이지");
    document.getElementById("companyHomeTitle").textContent = company.name;
    document.getElementById("companyHomeLead").textContent = company.name + (piApp ? " Pi 앱입니다." : " 공식 홈페이지입니다.");
    document.getElementById("companyHomeUrl").textContent = homepage || window.location.href;
    document.getElementById("companyHomeLogo").src = logoUrl(company);
    document.getElementById("companyHomeLogo").alt = company.name + " 로고";
    const open = document.getElementById("companyHomeOpen");
    const site = document.getElementById("companyHomeSite");
    const frame = document.getElementById("companyHomeFrame");
    if (homepage) {
      open.hidden = false;
      open.href = homepage;
      open.textContent = piApp ? "Pi 앱 열기" : "홈페이지 열기";
      if (piApp) {
        site.hidden = true;
        frame.removeAttribute("src");
      } else {
        site.hidden = false;
        frame.src = homepage;
      }
    }
  }

  async function loadCompany() {
    const id = new URLSearchParams(window.location.search).get("id") || "";
    let company = COMPANIES[id] ? Object.assign({ id: id }, COMPANIES[id]) : null;
    try {
      const response = await fetch("/api/bootstrap");
      if (response.ok) {
        const payload = await response.json();
        const found = (payload.companies || []).find((item) => item.id === id);
        if (found) company = found;
      }
    } catch (error) {
      company = company;
    }
    if (!company) {
      company = { id: id || "custom", name: "제조회사", short: "AD", color: "#1f6feb", homepage: "" };
    }
    render(company);
  }

  document.getElementById("companyGameButton").addEventListener("click", () => {
    window.location.href = "./?game=1";
  });

  loadCompany();
})();

/* ============================================================
 * app.js —— 产品合规展示页渲染逻辑
 * 数据优先级: URL ?d=<编码数据> > ?id=<shortCode>从产品库读取 > 默认示例
 * ============================================================ */

(function () {
  "use strict";

  const S = rootShared();
  function rootShared() { return window.Shared; }

  const TRANSLATIONS = window.I18N_TRANSLATIONS || {};
  const LANGS = window.I18N_LANGS || {};
  const STORE_KEY = "battery_compliance_products_v1";
  const SETTINGS_KEY = "battery_compliance_settings_v1";

  const state = {
    lang: "zh",
    record: null,
    settings: null,
    isHome: false,
    isDetail: false,
    isCatalog: false
  };

  /* ---------- 翻译辅助 ---------- */
  function t(key) {
    const pack = TRANSLATIONS[state.lang] || TRANSLATIONS.en || {};
    return pack[key] || (TRANSLATIONS.en || {})[key] || key;
  }
  function tv(value) { return S.translateValue(value, state.lang); }

  /* ---------- 读取本地产品库 ---------- */
  function getProducts() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || "[]"); }
    catch (e) { return []; }
  }
  function getSettings() {
    try {
      const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null");
      return s || JSON.parse(JSON.stringify(S.DEFAULT_SETTINGS));
    } catch (e) { return JSON.parse(JSON.stringify(S.DEFAULT_SETTINGS)); }
  }

  /* ---------- 解析数据入口 ---------- */
  function resolveRecord() {
    // 内联数据入口(供离线预览/嵌入场景使用;生产 URL 分享不受影响)
    if (window.__INLINE_RECORD__) return window.__INLINE_RECORD__;
    const params = new URLSearchParams(location.search);
    const encoded = params.get("d");
    if (encoded) {
      try { return S.decodeRecord(encoded); }
      catch (e) { console.warn("数据解码失败", e); }
    }
    const id = params.get("id") || params.get("shortCode");
    if (id) {
      const found = getProducts().find(p => p.shortCode === id || p.id === id);
      if (found) return found;
    }
    // 路径短码: /26110003B
    const pathCode = location.pathname.replace(/^\/+|\/+$/g, "").split("/").pop();
    if (pathCode && /^[A-Za-z0-9]{6,14}$/.test(pathCode)) {
      const found = getProducts().find(p => p.shortCode === pathCode);
      if (found) return found;
    }
    return JSON.parse(JSON.stringify(S.DEFAULT_RECORD));
  }

  /* ---------- 判断模式:目录列表 / 产品详情 ---------- */
  function decideMode() {
    const params = new URLSearchParams(location.search);
    // 有明确产品数据参数 → 详情页;否则 → 目录列表页
    // 支持四种入口: ?d=编码数据 / ?id=短码 / ?shortCode=短码 / 路径短码
    let hasProduct = !!(params.get("d") || params.get("id") || params.get("shortCode"));
    if (!hasProduct) {
      const pathCode = location.pathname.replace(/^\/+|\/+$/g, "").split("/").pop();
      if (/^[A-Za-z0-9]{6,14}$/.test(pathCode) && getProducts().some(p => p.shortCode === pathCode)) {
        hasProduct = true;
      }
    }
    state.isDetail = hasProduct;
    state.isCatalog = !hasProduct;
    state.isHome = state.isCatalog;
  }

  /* ---------- 语言选择下拉 ---------- */
  function renderLangSelect() {
    const btn = document.getElementById("languageToggle");
    const menu = document.getElementById("languageSelect");
    if (!btn || !menu) return;
    const cur = LANGS[state.lang] || LANGS.en;
    btn.querySelector(".language-flag").textContent = cur.flag;
    btn.querySelector(".language-name").textContent = cur.name;

    menu.innerHTML = Object.keys(LANGS).map(code => {
      const l = LANGS[code];
      return `<button class="language-option${code === state.lang ? " active" : ""}" role="option" data-lang="${code}" aria-selected="${code === state.lang}">
        <span class="language-flag-fallback">${l.flag}</span><span>${S.escapeHtml(l.name)}</span>
      </button>`;
    }).join("");

    btn.onclick = (e) => {
      e.stopPropagation();
      const open = menu.classList.toggle("open");
      btn.setAttribute("aria-expanded", String(open));
    };
    menu.querySelectorAll(".language-option").forEach(opt => {
      opt.onclick = (e) => {
        e.stopPropagation();
        state.lang = opt.dataset.lang;
        try { localStorage.setItem("battery_compliance_lang", state.lang); } catch (x) {}
        menu.classList.remove("open");
        btn.setAttribute("aria-expanded", "false");
        renderAll();
      };
    });
  }

  /* ---------- 渲染:首页(公司门户) ---------- */
  function renderHome() {
    const s = state.settings;
    document.title = s.brand || "Battery Compliance";
    document.getElementById("companyHome").hidden = false;
    document.getElementById("productPage").hidden = true;
    document.querySelector(".brand-badge").textContent = s.brand || "BATTERY";
    const copy = {
      heroDescription: state.lang === "zh" || state.lang === "zh-Hant"
        ? "产品与咨询,请访问我们的官方网站。" : "For products and enquiries, please visit our official websites.",
      chinaWebsite: t("website") || "Website"
    };
    document.querySelector("[data-home-i18n='heroDescription']").textContent = copy.heroDescription;
    const links = document.querySelectorAll(".home-site-link");
    [s.website1, s.website2].forEach((site, i) => {
      if (!links[i]) return;
      if (!site || !site.url) { links[i].style.display = "none"; return; }
      links[i].style.display = "";
      links[i].querySelector("strong").textContent = site.label || "";
      links[i].querySelector(".home-site-domain").textContent = site.domain || "";
      links[i].href = site.url || "#";
    });
    document.querySelector(".home-company-name").textContent =
      state.lang === "zh" || state.lang === "zh-Hant" ? s.companyName : s.companyNameEn;
    const logo = document.querySelector(".home-logo");
    if (logo) logo.src = s.logo || "assets/brand/bpr-logo.png";
  }

  /* ---------- 渲染:产品目录列表(查询页) ---------- */
  function renderCatalog() {
    const s = state.settings;
    document.title = (s.brand || "BATTERY") + " · 产品合规查询";
    document.getElementById("companyHome").hidden = true;
    document.getElementById("productPage").hidden = true;
    document.querySelector(".brand-badge").textContent = s.brand || "BATTERY";

    const catalogEl = document.getElementById("catalogPage");
    catalogEl.hidden = false;

    // 数据优先级:?catalog= 编码的产品数组 > 本地产品库
    let products = [];
    const params = new URLSearchParams(location.search);
    const encoded = params.get("catalog");
    if (encoded) {
      try { products = S.decodeCatalog(encoded) || []; }
      catch (e) { console.warn("目录数据解码失败", e); products = []; }
    } else {
      products = getProducts();
    }

    // 标题与搜索占位
    const isZh = state.lang === "zh" || state.lang === "zh-Hant";
    document.getElementById("catalogTitle").textContent =
      (t("catalogTitle") !== "catalogTitle" ? t("catalogTitle") : (isZh ? "产品合规查询" : "Product Compliance"));
    document.getElementById("catalogSubtitle").textContent =
      (t("catalogSubtitle") !== "catalogSubtitle" ? t("catalogSubtitle") : (isZh ? "选择产品查看合规信息" : "Select a product to view compliance information"));
    document.getElementById("catalogSearch").placeholder =
      (t("catalogSearch") !== "catalogSearch" ? t("catalogSearch") : (isZh ? "搜索型号 / 短码 / 容量…" : "Search model / code / capacity…"));

    const grid = document.getElementById("catalogGrid");
    const empty = document.getElementById("catalogEmpty");
    const searchInput = document.getElementById("catalogSearch");

    function paint(keyword) {
      const kw = (keyword || "").trim().toLowerCase();
      const list = products.filter(p => {
        if (!kw) return true;
        return [p.shortCode, p.model, p.batchNo, p.capacity, p.productType, p.chemistry]
          .some(v => String(v || "").toLowerCase().includes(kw));
      });
      if (!list.length) {
        grid.innerHTML = "";
        empty.hidden = false;
        empty.textContent = products.length
          ? (isZh ? "没有匹配的产品" : "No matching products")
          : (isZh ? "暂无产品数据,请在管理后台添加产品后生成目录链接。" : "No products yet. Add products in the admin panel and generate a catalog link.");
        return;
      }
      empty.hidden = true;
      grid.innerHTML = list.map((p, i) => {
        const code = S.escapeHtml(p.shortCode || p.model || "-");
        const model = S.escapeHtml(p.model || "");
        const cap = S.escapeHtml(p.capacity || "");
        const volt = S.escapeHtml(p.nominalVoltage || "");
        const energy = S.escapeHtml(p.wattHours || "");
        const certs = (p.certifications || []).slice(0, 4).join(" · ");
        const shareData = S.encodeRecord(p);
        const href = "index.html?d=" + encodeURIComponent(shareData);
        return `<a class="catalog-card" href="${href}">
          <div class="catalog-card-top">
            <span class="catalog-code">${code}</span>
            ${model ? `<span class="catalog-model">${model}</span>` : ""}
          </div>
          <div class="catalog-card-specs">
            ${cap ? `<span class="catalog-chip">${S.escapeHtml(t("capacity") !== "capacity" ? t("capacity") : "容量")} ${cap}</span>` : ""}
            ${volt ? `<span class="catalog-chip">${volt}</span>` : ""}
            ${energy ? `<span class="catalog-chip">${energy}</span>` : ""}
          </div>
          ${certs ? `<div class="catalog-card-certs">${S.escapeHtml(certs)}</div>` : ""}
          <span class="catalog-card-cta">${isZh ? "查看详情" : "View details"} →</span>
        </a>`;
      }).join("");
    }

    paint("");
    searchInput.oninput = () => paint(searchInput.value);
  }

  /* ---------- 渲染:产品详情页 ---------- */
  function renderProduct() {
    const r = state.record;
    document.getElementById("companyHome").hidden = true;
    document.getElementById("catalogPage").hidden = true;
    document.getElementById("productPage").hidden = false;
    document.querySelector(".brand-badge").textContent = state.settings.brand || "BATTERY";

    // 顶部 Hero
    document.getElementById("productCode").textContent = r.shortCode || r.model || "-";
    document.getElementById("pageTitle").textContent = t("pageTitle");

    // 制造商
    document.getElementById("manufacturerLabel").textContent = t("manufacturer");
    const mName = (state.lang === "zh" || state.lang === "zh-Hant") ? (r.manufacturer || state.settings.companyName) : (r.manufacturerEn || state.settings.companyNameEn);
    document.getElementById("manufacturerName").textContent = mName || "";
    const addr = (state.lang === "zh" || state.lang === "zh-Hant") ? (r.address || "") : (r.addressEn || "");
    document.getElementById("manufacturerAddress").textContent = addr;

    // 联系方式行
    const contactLine = document.getElementById("contactLine");
    const contacts = [];
    if (r.phone) contacts.push(`<span><strong>${t("phone")}:</strong> ${S.escapeHtml(r.phone)}</span>`);
    if (r.mobile) contacts.push(`<span><strong>${t("mobile")}:</strong> ${S.escapeHtml(r.mobile)}</span>`);
    contactLine.innerHTML = contacts.join("");
    contactLine.hidden = !contacts.length;

    // 联系人
    const cp = document.getElementById("contactPersonLine");
    cp.innerHTML = r.contactPerson ? `<strong>${t("contactPerson")}:</strong> ${S.escapeHtml(r.contactPerson)}` : "";
    cp.hidden = !r.contactPerson;

    document.getElementById("emailLabel").textContent = "Email";
    const emailA = document.getElementById("manufacturerEmail");
    emailA.textContent = r.email || "";
    emailA.href = r.email ? "mailto:" + r.email : "#";
    emailA.hidden = !r.email;
    document.getElementById("websiteLabel").textContent = t("website");
    const webA = document.getElementById("manufacturerWebsite");
    webA.textContent = r.website || "";
    webA.href = r.website || "#";
    webA.hidden = !r.website;

    // 进口商
    renderImporter(r);

    // 基本信息
    document.getElementById("basicInfoLabel").textContent = t("basicInfo");
    renderInfoGrid(r);

    // 制造信息
    renderManufacturing(r);

    // 运行参数
    document.getElementById("operatingLabel").textContent = t("operating");
    renderParameters(r);

    // 合规区块(有害物质/含有/成分/灭火)
    renderCompliance(r);

    // 法规文件
    renderDocs(r);

    // 认证
    document.getElementById("certificationsLabel").textContent = t("certifications");
    renderCertifications(r);

    // 页脚
    document.getElementById("footerText").textContent = r.footer || state.settings.footer || "";
  }

  function renderImporter(r) {
    const card = document.getElementById("importerCard");
    const imp = r.importer || {};
    if (!imp.visible || !(imp.name || imp.address || imp.email)) { card.hidden = true; return; }
    card.hidden = false;
    document.getElementById("importerLabel").textContent = "Importer";
    document.getElementById("importerName").textContent = imp.name || "";
    document.getElementById("importerAddressLabel").textContent = "Address";
    document.getElementById("importerAddress").textContent = imp.address || "";
    document.getElementById("importerEmailLabel").textContent = "Email";
    const a = document.getElementById("importerEmail");
    a.textContent = imp.email || "";
    a.href = imp.email ? "mailto:" + imp.email : "#";
  }

  function renderInfoGrid(r) {
    const values = {
      productType: tv(r.productType),
      model: r.model,
      nominalVoltage: r.nominalVoltage,
      weight: r.weight,
      capacity: r.capacity,
      wattHours: r.wattHours,
      batteryCategory: tv(r.batteryCategory),
      chemistry: tv(r.chemistry),
      availableExtinguishers: (r.availableExtinguishers || []).map(tv).join("、")
    };
    const meta = S.INFO_META;
    document.getElementById("basicInfoGrid").innerHTML = meta.map(([labelKey, valueKey], i) => {
      const val = values[valueKey] || "";
      if (!String(val).trim()) return "";
      const span = meta.length % 2 !== 0 && i === meta.length - 1 ? " span-full" : "";
      return `<article class="info-item${span}">
        <span class="info-label">${S.escapeHtml(t(labelKey))}</span>
        <span class="info-value">${S.escapeHtml(val)}</span>
      </article>`;
    }).join("");
  }

  function renderManufacturing(r) {
    const card = document.getElementById("manufacturingInfoCard");
    const items = [];
    if (r.productionLocation) items.push([t("productionLocation"), tv(r.productionLocation)]);
    if (r.productionDate) {
      let date = r.productionDate;
      if (r.productionDateType === "text") date = r.productionDate; // 文本原样
      items.push([t("productionDate"), date]);
    }
    if (!items.length) { card.hidden = true; return; }
    card.hidden = false;
    document.getElementById("manufacturingInfoLabel").textContent = t("manufacturingInfo");
    document.getElementById("manufacturingInfoGrid").innerHTML = items.map(([label, val], i) => {
      const span = items.length % 2 !== 0 && i === items.length - 1 ? " span-full" : "";
      return `<article class="info-item${span}">
        <span class="info-label">${S.escapeHtml(label)}</span>
        <span class="info-value">${S.escapeHtml(val)}</span>
      </article>`;
    }).join("");
  }

  function renderParameters(r) {
    const visible = S.PARAMETER_META
      .filter(([key]) => String(r[key] || "").trim())
      .map(([key, theme]) => ({ key, theme, value: r[key] }));
    document.getElementById("parameterGrid").innerHTML = visible.map((p, i) => {
      const span = visible.length % 2 !== 0 && i === visible.length - 1 ? " span-full" : "";
      return `<article class="parameter-card ${p.theme}${span}">
        <h3>${S.escapeHtml(t(p.key))}</h3>
        <p>${S.escapeHtml(p.value)}</p>
      </article>`;
    }).join("");
  }

  function renderCompliance(r) {
    const hazardous = r.hazardous || [];
    const contains = r.contains || [];
    const composition = (r.composition || []).filter(x => x.name || x.ratio);
    const exting = r.availableExtinguishers || [];

    // 组装合规卡片内容
    let html = "";
    if (hazardous.length) {
      html += `<div id="hazardousSection">
        <div class="section-head"><h2>${S.escapeHtml(t("hazardous"))}</h2></div>
        <div id="hazardousGrid" class="triple-grid">${hazardous.map(h => `
          <article class="hazard-card">
            <strong>${S.escapeHtml(h.code || "")}</strong>
            <small>${S.escapeHtml(tv(h.cn))}</small>
            <span>${S.escapeHtml(tv(h.result))}</span>
          </article>`).join("")}</div>
      </div>`;
    }
    if (contains.length) {
      html += `<div id="containsSection">
        <div class="section-head inner-head"><h2>${S.escapeHtml(t("contains"))}</h2></div>
        <div id="containsGrid" class="double-grid">${contains.map(c => `
          <article class="contains-card">
            <strong>${S.escapeHtml(c.code || "")}</strong>
            <small>${S.escapeHtml(tv(c.cn))}</small>
          </article>`).join("")}</div>
      </div>`;
    }
    if (composition.length || exting.length) {
      html += `<div id="compositionSection">
        ${exting.length ? `<div class="section-head inner-head"><h2>${S.escapeHtml(t("extinguisher"))}</h2></div>
        <div class="double-grid">${exting.map(e => `<article class="ext-card"><span>${S.escapeHtml(tv(e))}</span></article>`).join("")}</div>` : ""}
        ${composition.length ? `<div class="section-head inner-head"><h2>${S.escapeHtml(t("composition"))}</h2></div>
        <div class="composition-table-wrap">
          <table class="composition-table">
            <thead><tr><th>${S.escapeHtml(t("compositionName"))}</th><th>${S.escapeHtml(t("compositionRatio"))}</th></tr></thead>
            <tbody>${composition.map(c => `<tr><td>${S.escapeHtml(tv(c.name))}</td><td>${S.escapeHtml(c.ratio || "")}</td></tr>`).join("")}</tbody>
          </table>
        </div>` : ""}
      </div>`;
    }
    const card = document.getElementById("hazardContentCard");
    card.innerHTML = html;
    card.hidden = !html;
  }

  function renderDocs(r) {
    const card = document.getElementById("customerDocCard");
    const files = r.specFiles || [];
    if (!files.length) { card.hidden = true; return; }
    card.hidden = false;
    document.getElementById("customerDocLabel").textContent = t("customerDoc");
    document.getElementById("customerDocList").innerHTML = files.map(f => {
      const url = f.url || "";
      const isPdf = /\.pdf$/i.test(f.name || f.displayName || "");
      const icon = isPdf ? "PDF" : "DOC";
      return `<div class="customer-doc-entry">
        <div class="customer-doc-file-row">
          <span class="customer-doc-icon">${icon}</span>
          <div class="customer-doc-file-info">
            <div class="customer-doc-name">${S.escapeHtml(f.displayName || f.name || "Document")}</div>
            <div class="customer-doc-meta">${f.size ? S.escapeHtml(f.size) : ""}</div>
          </div>
          ${url ? `<a class="customer-doc-action" href="${S.escapeHtml(url)}" target="_blank" rel="noopener">${S.escapeHtml(t("customerDocOpen"))}</a>` : ""}
        </div>
        ${url ? `<a class="customer-doc-download" href="${S.escapeHtml(url)}" target="_blank" rel="noopener">⬇ ${S.escapeHtml(t("customerDocDownload") || "Download")}</a>` : ""}
      </div>`;
    }).join("");
  }

  function renderCertifications(r) {
    const items = r.certifications || [];
    const seen = new Set();
    const nodes = [];
    items.forEach(item => {
      const key = String(item).trim();
      if (!key || seen.has(key)) return;
      seen.add(key);
      // 电池指令特殊处理
      if (/电池指令|battery directive/i.test(key)) {
        nodes.push(`<span class="cert-pill">${S.escapeHtml(t("batteryDirective"))}</span>`);
        return;
      }
      const asset = S.CERT_ASSETS[key] || S.CERT_ASSETS[key.toUpperCase()];
      if (asset && asset.logo) {
        nodes.push(`<span class="cert-logo-wrap"><img class="cert-logo" src="${asset.logo}" alt="${S.escapeHtml(asset.label)}" /></span>`);
      } else {
        nodes.push(`<span class="cert-pill">${S.escapeHtml(asset ? asset.label : key)}</span>`);
      }
    });
    document.getElementById("certificationRow").innerHTML = nodes.join("");
  }

  function renderAll() {
    document.documentElement.lang = state.lang === "zh" ? "zh-CN" : state.lang;
    renderLangSelect();
    if (state.isDetail) renderProduct();
    else renderCatalog();
  }

  /* ---------- 启动 ---------- */
  function init() {
    state.settings = getSettings();
    decideMode();
    state.record = resolveRecord();
    const savedLang = (() => { try { return localStorage.getItem("battery_compliance_lang"); } catch (e) { return null; } })();
    state.lang = savedLang && TRANSLATIONS[savedLang] ? savedLang : S.detectLang();
    if (!TRANSLATIONS[state.lang]) state.lang = "en";

    document.addEventListener("click", () => {
      document.getElementById("languageSelect")?.classList.remove("open");
      document.getElementById("languageToggle")?.setAttribute("aria-expanded", "false");
    });

    renderAll();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

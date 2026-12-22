/* ============================================================
 * admin.js —— 管理后台逻辑
 * 登录鉴权 + 产品 CRUD + 分享链接/二维码 + 站点设置 + 导入导出
 * ============================================================ */

(function () {
  "use strict";
  const S = window.Shared;
  const STORE_KEY = "battery_compliance_products_v1";
  const SETTINGS_KEY = "battery_compliance_settings_v1";
  const PWD_KEY = "battery_compliance_admin_pwd";
  const AUTH_KEY = "battery_compliance_auth";

  const CERT_OPTIONS = ["CE", "WEEE", "ROHS", "IEC62133", "CB", "KC", "UL", "FCC", "BIS", "CCC", "PSE", "电池指令"];
  const EXT_OPTIONS = ["二氧化碳灭火器", "干粉灭火器", "水", "干砂"];
  const HAZ_DEFAULT = [
    { code: "Hg", cn: "汞", result: "N.D." },
    { code: "Cd", cn: "镉", result: "N.D." },
    { code: "Pb", cn: "铅", result: "N.D." }
  ];

  const $ = id => document.getElementById(id);
  let editingIndex = -1;
  let currentShareUrl = "";

  /* ---------- 存储 ---------- */
  function getProducts() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || "[]"); } catch (e) { return []; }
  }
  function setProducts(list) { localStorage.setItem(STORE_KEY, JSON.stringify(list)); }
  function getSettings() {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null") || JSON.parse(JSON.stringify(S.DEFAULT_SETTINGS)); }
    catch (e) { return JSON.parse(JSON.stringify(S.DEFAULT_SETTINGS)); }
  }
  function setSettings(s) { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); }
  function getPwd() { return localStorage.getItem(PWD_KEY); }
  function setPwd(p) { localStorage.setItem(PWD_KEY, p); }

  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove("show"), 2200);
  }

  /* ---------- 登录 ---------- */
  function initLogin() {
    if (!getPwd()) setPwd("admin123"); // 默认密码
    if (sessionStorage.getItem(AUTH_KEY) === "1") showMain();
    $("loginBtn").onclick = doLogin;
    $("loginPwd").onkeydown = e => { if (e.key === "Enter") doLogin(); };
    $("logoutBtn").onclick = () => { sessionStorage.removeItem(AUTH_KEY); $("mainView").style.display = "none"; $("loginView").style.display = "flex"; };
  }
  function doLogin() {
    const pwd = $("loginPwd").value;
    if (pwd === getPwd()) {
      sessionStorage.setItem(AUTH_KEY, "1");
      showMain();
    } else {
      toast("密码错误");
    }
  }
  function showMain() {
    $("loginView").style.display = "none";
    $("mainView").style.display = "block";
    renderList();
  }

  /* ---------- 产品列表 ---------- */
  function renderList() {
    const list = getProducts();
    const kw = ($("searchInput").value || "").toLowerCase();
    const filtered = list.filter(p =>
      !kw || [p.shortCode, p.model, p.batchNo, p.orderNo].some(v => String(v || "").toLowerCase().includes(kw))
    );
    $("countBadge").textContent = `(${list.length})`;
    const tbody = $("productRows");
    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty">${list.length ? "没有匹配的产品" : "还没有产品,点击「新建产品」开始"}</td></tr>`;
      return;
    }
    tbody.innerHTML = filtered.map(p => {
      const idx = list.indexOf(p);
      const certs = (p.certifications || []).slice(0, 4).join(" · ");
      return `<tr>
        <td><span class="code-pill">${S.escapeHtml(p.shortCode || "-")}</span></td>
        <td>${S.escapeHtml(p.model || "-")}</td>
        <td>${S.escapeHtml(p.batchNo || "-")}</td>
        <td>${S.escapeHtml(p.capacity || "-")}</td>
        <td>${S.escapeHtml(certs || "-")}</td>
        <td>
          <div class="row-actions">
            <button class="btn sm" data-act="view" data-i="${idx}">👁 查看</button>
            <button class="btn sm" data-act="share" data-i="${idx}">🔗 分享</button>
            <button class="btn sm" data-act="edit" data-i="${idx}">✎ 编辑</button>
            <button class="btn sm" data-act="dup" data-i="${idx}">⧉ 复制</button>
            <button class="btn sm danger" data-act="del" data-i="${idx}">🗑</button>
          </div>
        </td>
      </tr>`;
    }).join("");

    tbody.querySelectorAll("button[data-act]").forEach(btn => {
      btn.onclick = () => {
        const i = +btn.dataset.i, act = btn.dataset.act, list = getProducts();
        if (act === "view") openView(buildShareUrl(list[i]));
        else if (act === "share") openShare(list[i]);
        else if (act === "edit") openEdit(i);
        else if (act === "dup") {
          const copy = JSON.parse(JSON.stringify(list[i]));
          copy.shortCode = S.generateShortCode();
          copy.model = (copy.model || "") + "-copy";
          list.push(copy); setProducts(list); renderList(); toast("已复制产品");
        } else if (act === "del") {
          if (confirm(`确定删除产品 ${list[i].shortCode}?此操作不可撤销。`)) {
            list.splice(i, 1); setProducts(list); renderList(); toast("已删除");
          }
        }
      };
    });
  }

  /* ---------- 编辑表单 ---------- */
  const TEXT_FIELDS = ["shortCode","model","batchNo","orderNo","productType","batteryCategory","chemistry",
    "nominalVoltage","capacity","wattHours","weight","manufacturer","manufacturerEn","address","addressEn",
    "email","website","phone","mobile","contactPerson","productionLocation","productionDate",
    "standardChargeCurrent","standardDischargeCurrent","maxChargeCurrent","maxDischargeCurrent",
    "chargeTempRange","dischargeTempRange","storageTempRange","limitedChargeVoltage","cycleLife",
    "swellingThickness","footer","importerName","importerEmail","importerAddress"];

  function openEdit(index) {
    editingIndex = index;
    const list = getProducts();
    let p;
    if (index >= 0) {
      p = list[index];
      $("editTitle").textContent = "编辑产品 · " + (p.shortCode || "");
    } else {
      p = JSON.parse(JSON.stringify(S.DEFAULT_RECORD));
      p.shortCode = S.generateShortCode();
      $("editTitle").textContent = "新建产品";
    }
    const form = $("editForm");
    TEXT_FIELDS.forEach(f => {
      const el = form.elements[f];
      if (!el) return;
      if (f === "importerName") el.value = (p.importer || {}).name || "";
      else if (f === "importerEmail") el.value = (p.importer || {}).email || "";
      else if (f === "importerAddress") el.value = (p.importer || {}).address || "";
      else el.value = p[f] || "";
    });
    if (form.elements["importerVisible"]) form.elements["importerVisible"].checked = !!(p.importer || {}).visible;

    renderHazardous(p.hazardous || HAZ_DEFAULT);
    renderContains(p.contains || []);
    renderComposition(p.composition || []);
    renderChips("certChips", CERT_OPTIONS, p.certifications || []);
    renderChips("extChips", EXT_OPTIONS, p.availableExtinguishers || []);
    renderSpecFiles(p.specFiles || []);

    $("editMask").classList.add("show");
  }
  function closeEdit() { $("editMask").classList.remove("show"); }

  function renderHazardous(items) {
    const box = $("hazardousList");
    box.innerHTML = items.map((h, i) => `<div class="dyn-row three">
      <input placeholder="代码" data-h="code" value="${S.escapeHtml(h.code||"")}" />
      <input placeholder="中文名" data-h="cn" value="${S.escapeHtml(h.cn||"")}" />
      <input placeholder="结果" data-h="result" value="${S.escapeHtml(h.result||"")}" />
      <button type="button" class="btn sm danger" data-rm="${i}">✕</button>
    </div>`).join("");
    bindDynRemove(box, () => {
      const rows = [...box.querySelectorAll(".dyn-row")];
      return rows.map(r => ({ code: r.querySelector('[data-h="code"]').value, cn: r.querySelector('[data-h="cn"]').value, result: r.querySelector('[data-h="result"]').value }));
    }, items => renderHazardous(items));
  }
  function renderContains(items) {
    const box = $("containsList");
    box.innerHTML = items.map((c, i) => `<div class="dyn-row three">
      <input placeholder="代码" data-c="code" value="${S.escapeHtml(c.code||"")}" />
      <input placeholder="中文名" data-c="cn" value="${S.escapeHtml(c.cn||"")}" />
      <span></span>
      <button type="button" class="btn sm danger" data-rm="${i}">✕</button>
    </div>`).join("");
    bindDynRemove(box, () => [...box.querySelectorAll(".dyn-row")].map(r => ({
      code: r.querySelector('[data-c="code"]').value, cn: r.querySelector('[data-c="cn"]').value
    })), items => renderContains(items));
  }
  function renderComposition(items) {
    const box = $("compositionList");
    box.innerHTML = items.map((c, i) => `<div class="dyn-row">
      <input placeholder="化学名称,如 镍钴锰酸锂" data-c="name" value="${S.escapeHtml(c.name||"")}" />
      <input placeholder="质量占比,如 39.07%" data-c="ratio" value="${S.escapeHtml(c.ratio||"")}" />
      <button type="button" class="btn sm danger" data-rm="${i}">✕</button>
    </div>`).join("");
    bindDynRemove(box, () => [...box.querySelectorAll(".dyn-row")].map(r => ({
      name: r.querySelector('[data-c="name"]').value, ratio: r.querySelector('[data-c="ratio"]').value
    })), items => renderComposition(items));
  }
  function renderSpecFiles(items) {
    const box = $("specFilesList");
    box.innerHTML = items.map((f, i) => `<div class="dyn-row three">
      <input placeholder="文件名,如 802030-spec.pdf" data-f="displayName" value="${S.escapeHtml(f.displayName||f.name||"")}" />
      <input placeholder="文件URL(https://...)" data-f="url" value="${S.escapeHtml(f.url||"")}" />
      <input placeholder="大小(可选)" data-f="size" value="${S.escapeHtml(f.size||"")}" />
      <button type="button" class="btn sm danger" data-rm="${i}">✕</button>
    </div>`).join("");
    bindDynRemove(box, () => [...box.querySelectorAll(".dyn-row")].map(r => ({
      displayName: r.querySelector('[data-f="displayName"]').value,
      url: r.querySelector('[data-f="url"]').value,
      size: r.querySelector('[data-f="size"]').value
    })), items => renderSpecFiles(items));
  }
  function bindDynRemove(box, collect, rerender) {
    box.querySelectorAll("[data-rm]").forEach(b => {
      b.onclick = () => { const arr = collect(); arr.splice(+b.dataset.rm, 1); rerender(arr); };
    });
  }
  function renderChips(id, options, selected) {
    const box = $(id);
    box.innerHTML = options.map(o => `<label class="chip${selected.includes(o) ? " selected" : ""}">
      <input type="checkbox" value="${S.escapeHtml(o)}" ${selected.includes(o) ? "checked" : ""} />${S.escapeHtml(o)}
    </label>`).join("");
    box.querySelectorAll(".chip").forEach(chip => {
      chip.querySelector("input").onchange = e => chip.classList.toggle("selected", e.target.checked);
    });
  }

  function collectDyn(box, prefix, keys) {
    return [...box.querySelectorAll(".dyn-row")].map(r => {
      const o = {};
      keys.forEach(k => { o[k] = r.querySelector(`[data-${prefix}="${k}"]`).value; });
      return o;
    }).filter(o => Object.values(o).some(v => String(v).trim()));
  }

  function saveEdit(e) {
    e.preventDefault();
    const form = $("editForm");
    const list = getProducts();
    const p = editingIndex >= 0 ? list[editingIndex] : {};
    TEXT_FIELDS.forEach(f => {
      const el = form.elements[f];
      if (!el) return;
      if (f === "importerName") { p.importer = p.importer || {}; p.importer.name = el.value; }
      else if (f === "importerEmail") { p.importer = p.importer || {}; p.importer.email = el.value; }
      else if (f === "importerAddress") { p.importer = p.importer || {}; p.importer.address = el.value; }
      else p[f] = el.value;
    });
    p.importer = p.importer || {};
    p.importer.visible = !!(form.elements["importerVisible"] && form.elements["importerVisible"].checked);

    p.hazardous = collectDyn($("hazardousList"), "h", ["code", "cn", "result"]);
    p.contains = collectDyn($("containsList"), "c", ["code", "cn"]);
    p.composition = collectDyn($("compositionList"), "c", ["name", "ratio"]);
    p.specFiles = collectDyn($("specFilesList"), "f", ["displayName", "url", "size"]);
    p.certifications = [...$("certChips").querySelectorAll("input:checked")].map(x => x.value);
    p.availableExtinguishers = [...$("extChips").querySelectorAll("input:checked")].map(x => x.value);
    p.id = p.id || "p-" + Date.now();
    p.updatedAt = new Date().toISOString();

    if (editingIndex >= 0) list[editingIndex] = p;
    else list.push(p);
    setProducts(list);
    closeEdit();
    renderList();
    toast("已保存");
  }

  /* ---------- 分享 ---------- */
  function buildShareUrl(record) {
    const base = location.origin + location.pathname.replace(/admin\.html$/, "index.html");
    return base + "?d=" + S.encodeRecord(record);
  }
  function openView(url) { window.open(url, "_blank", "noopener"); }
  function openShare(record) {
    currentShareUrl = buildShareUrl(record);
    $("shareUrl").value = currentShareUrl;
    const qr = $("qrcode");
    qr.innerHTML = "";
    try {
      new QRCode(qr, { text: currentShareUrl, width: 200, height: 200, colorDark: "#1e2b53", colorLight: "#ffffff", correctLevel: QRCode.CorrectLevel.M });
    } catch (e) { qr.innerHTML = '<span style="color:var(--a-muted)">二维码生成失败</span>'; }
    $("shareMask").classList.add("show");
  }

  /* ---------- 产品目录链接 ---------- */
  let currentCatalogUrl = "";
  function buildCatalogUrl() {
    const base = location.origin + location.pathname.replace(/admin\.html$/, "index.html");
    return base + "?catalog=" + S.encodeCatalog(getProducts());
  }
  function openCatalog() {
    const list = getProducts();
    $("catalogTip").textContent = list.length
      ? "当前目录含 " + list.length + " 个产品。每次新增/修改产品后请重新生成并发送新链接。"
      : "当前还没有产品,请先在后台添加产品。";
    currentCatalogUrl = buildCatalogUrl();
    $("catalogUrl").value = currentCatalogUrl;
    const qr = $("catalogQr");
    qr.innerHTML = "";
    try {
      new QRCode(qr, { text: currentCatalogUrl, width: 200, height: 200, colorDark: "#1e2b53", colorLight: "#ffffff", correctLevel: QRCode.CorrectLevel.M });
    } catch (e) { qr.innerHTML = '<span style="color:var(--a-muted)">二维码生成失败</span>'; }
    $("catalogMask").classList.add("show");
  }

  /* ---------- 设置 ---------- */
  function openSettings() {
    const s = getSettings();
    const form = $("settingsForm");
    form.elements["brand"].value = s.brand || "";
    form.elements["companyName"].value = s.companyName || "";
    form.elements["companyNameEn"].value = s.companyNameEn || "";
    form.elements["logo"].value = s.logo || "";
    form.elements["web1Label"].value = (s.website1 || {}).label || "";
    form.elements["web1Domain"].value = (s.website1 || {}).domain || "";
    form.elements["web1Url"].value = (s.website1 || {}).url || "";
    form.elements["web2Label"].value = (s.website2 || {}).label || "";
    form.elements["web2Domain"].value = (s.website2 || {}).domain || "";
    form.elements["web2Url"].value = (s.website2 || {}).url || "";
    form.elements["footer"].value = s.footer || "";
    form.elements["pwd"].value = "";
    $("settingsMask").classList.add("show");
  }
  function saveSettings(e) {
    e.preventDefault();
    const form = $("settingsForm");
    const s = getSettings();
    s.brand = form.elements["brand"].value;
    s.companyName = form.elements["companyName"].value;
    s.companyNameEn = form.elements["companyNameEn"].value;
    s.logo = form.elements["logo"].value || "assets/brand/bpr-logo.png";
    s.website1 = { label: form.elements["web1Label"].value, domain: form.elements["web1Domain"].value, url: form.elements["web1Url"].value };
    s.website2 = { label: form.elements["web2Label"].value, domain: form.elements["web2Domain"].value, url: form.elements["web2Url"].value };
    s.footer = form.elements["footer"].value;
    setSettings(s);
    const np = form.elements["pwd"].value;
    if (np) { setPwd(np); toast("设置已保存,密码已更新"); }
    else toast("设置已保存");
    $("settingsMask").classList.remove("show");
  }

  /* ---------- 导入导出 ---------- */
  function exportAll() {
    const data = { version: 1, exportedAt: new Date().toISOString(), settings: getSettings(), products: getProducts() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "battery-compliance-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    a.click();
    URL.revokeObjectURL(a.href);
    toast("已导出备份");
  }
  function importAll(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (data.settings) setSettings(data.settings);
        if (Array.isArray(data.products)) setProducts(data.products);
        renderList();
        toast("导入成功");
      } catch (e) { toast("文件格式错误"); }
    };
    reader.readAsText(file);
  }

  /* ---------- 事件绑定 ---------- */
  function bindEvents() {
    $("addBtn").onclick = () => openEdit(-1);
    $("searchInput").oninput = renderList;
    $("editClose").onclick = closeEdit;
    $("editCancel").onclick = closeEdit;
    $("editForm").onsubmit = saveEdit;

    $("addHazardous").onclick = () => { const arr = collectDyn($("hazardousList"), "h", ["code","cn","result"]); arr.push({code:"",cn:"",result:""}); renderHazardous(arr); };
    $("addContains").onclick = () => { const arr = collectDyn($("containsList"), "c", ["code","cn"]); arr.push({code:"",cn:""}); renderContains(arr); };
    $("addComposition").onclick = () => { const arr = collectDyn($("compositionList"), "c", ["name","ratio"]); arr.push({name:"",ratio:""}); renderComposition(arr); };
    $("addSpecFile").onclick = () => { const arr = collectDyn($("specFilesList"), "f", ["displayName","url","size"]); arr.push({displayName:"",url:"",size:""}); renderSpecFiles(arr); };

    $("shareClose").onclick = () => $("shareMask").classList.remove("show");
    $("copyUrl").onclick = async () => {
      try { await navigator.clipboard.writeText(currentShareUrl); toast("链接已复制"); }
      catch (e) { $("shareUrl").select(); document.execCommand("copy"); toast("链接已复制"); }
    };
    $("openView").onclick = () => openView(currentShareUrl);

    $("genCatalogBtn").onclick = openCatalog;
    $("catalogClose").onclick = () => $("catalogMask").classList.remove("show");
    $("copyCatalogUrl").onclick = async () => {
      try { await navigator.clipboard.writeText(currentCatalogUrl); toast("目录链接已复制"); }
      catch (e) { $("catalogUrl").select(); document.execCommand("copy"); toast("目录链接已复制"); }
    };
    $("openCatalogView").onclick = () => openView(currentCatalogUrl);

    $("navSettings").onclick = openSettings;
    $("settingsClose").onclick = () => $("settingsMask").classList.remove("show");
    $("settingsCancel").onclick = () => $("settingsMask").classList.remove("show");
    $("settingsForm").onsubmit = saveSettings;

    $("exportAll").onclick = exportAll;
    $("importBtn").onclick = () => $("importFile").click();
    $("importFile").onchange = e => { if (e.target.files[0]) importAll(e.target.files[0]); e.target.value = ""; };

    // 点击遮罩关闭
    ["editMask","shareMask","settingsMask","catalogMask"].forEach(id => {
      $(id).onclick = e => { if (e.target.id === id) $(id).classList.remove("show"); };
    });
  }

  /* ---------- 启动 ---------- */
  initLogin();
  bindEvents();
})();

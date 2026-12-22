/* ============================================================
 * shared.js —— 产品合规展示系统 · 共享模块
 * 负责:数据模型、字段定义、URL 数据编解码、认证图标映射、工具函数
 * ============================================================ */

(function (root) {
  "use strict";

  /* ---------- 基本信息字段顺序 (label key -> data key) ---------- */
  const INFO_META = [
    ["productType", "productType"],
    ["model", "model"],
    ["nominalVoltage", "nominalVoltage"],
    ["weight", "weight"],
    ["capacity", "capacity"],
    ["wattHours", "wattHours"],
    ["batteryCategory", "batteryCategory"],
    ["chemistry", "chemistry"],
    ["availableExtinguishers", "availableExtinguishers"]
  ];

  /* ---------- 运行参数字段顺序 (data key -> 主题色) ---------- */
  const PARAMETER_META = [
    ["standardChargeCurrent", "green"],
    ["standardDischargeCurrent", "green"],
    ["maxChargeCurrent", "orange"],
    ["maxDischargeCurrent", "orange"],
    ["chargeTempRange", "blue"],
    ["dischargeTempRange", "blue"],
    ["storageTempRange", "blue"],
    ["limitedChargeVoltage", "blue"],
    ["cycleLife", "purple"],
    ["swellingThickness", "purple"]
  ];

  /* ---------- 认证图标映射 (key -> 本地图片路径, 空表示用文字标签) ---------- */
  const CERT_ASSETS = {
    CE: { label: "CE", logo: "assets/cert/ce-primary.jpg" },
    WEEE: { label: "WEEE", logo: "assets/cert/weee.png" },
    ROHS: { label: "RoHS", logo: "assets/cert/rohs.png" },
    IEC62133: { label: "IEC62133", logo: "assets/cert/cb.png" },
    CB: { label: "CB", logo: "assets/cert/cb.png" },
    KC: { label: "KC", logo: "assets/cert/kc.png" },
    UL: { label: "UL", logo: "assets/cert/ul.png" },
    FCC: { label: "FCC", logo: "assets/cert/fcc.png" },
    BIS: { label: "BIS", logo: "assets/cert/bis.png" },
    CCC: { label: "CCC", logo: "assets/cert/ccc.png" },
    PSE: { label: "PSE", logo: "assets/cert/pse.png" },
    "电池指令": { label: "电池指令", logo: "" },
    "BATTERY DIRECTIVE": { label: "Battery Directive", logo: "" }
  };

  /* ---------- 数据值多语言映射 (中文值 -> 英文值) ----------
   * 界面标签已有 27 种语言;数据值以中文入库,英文在此映射,
   * 其余语言回退英文。管理后台可按需扩展更多语言键。 */
  const VALUE_MAP_EN = {
    // 产品类型
    "聚合物锂离子电池": "Polymer Lithium-ion Battery",
    "锂离子电池": "Lithium-ion Battery",
    "锂聚合物电池": "Li-ion Polymer Battery",
    "Li-ion Polymer Battery": "Li-ion Polymer Battery",
    // 电池类别
    "聚合物锂": "Li-Polymer",
    "锂离子": "Li-ion",
    // 化学体系
    "三元锂体系 (NCM523)": "Ternary Lithium (NCM523)",
    "三元锂体系": "Ternary Lithium",
    "钴酸锂体系": "Lithium Cobalt Oxide",
    "钴酸锂": "Lithium Cobalt Oxide",
    "磷酸铁锂": "Lithium Iron Phosphate",
    "NCM523": "NCM523",
    // 生产地
    "中国": "China", "深圳": "Shenzhen, China", "深圳市": "Shenzhen, China",
    "广东省深圳市": "Shenzhen, Guangdong, China",
    // 有害物质 / 结果
    "汞": "Mercury", "镉": "Cadmium", "铅": "Lead",
    "未检出": "Not detected", "N.D.": "N.D.",
    // 灭火介质
    "二氧化碳灭火器": "CO₂ extinguisher", "干粉灭火器": "Dry powder extinguisher",
    "水": "Water", "干砂": "Dry sand",
    // 成分名称
    "镍钴锰酸锂": "Lithium Nickel Cobalt Manganese Oxide",
    "铝箔": "Aluminum foil", "石墨": "Graphite", "铜箔": "Copper foil",
    "正极耳": "Positive tab", "负极耳": "Negative tab", "隔离膜": "Separator",
    "六氟磷酸锂": "Lithium hexafluorophosphate", "聚丙烯": "Polypropylene",
    "碳酸乙烯酯": "Ethylene carbonate", "碳酸甲乙酯": "Ethyl methyl carbonate",
    "铝": "Aluminum", "铜": "Copper", "锂": "Lithium", "锰": "Manganese", "镍": "Nickel"
  };

  /* ---------- 默认示例数据 (源自原站 802030 电池记录) ---------- */
  const DEFAULT_RECORD = {
    shortCode: "26110003B",
    model: "802030",
    batchNo: "26110003B",
    orderNo: "XDDPS2026091185",
    productType: "Li-ion Polymer Battery",
    batteryCategory: "Li-ion Polymer Battery",
    chemistry: "三元锂体系 (NCM523)",
    chemistryType: "NCM523",
    nominalVoltage: "3.7V",
    weight: "8.5g",
    capacity: "420mAh",
    wattHours: "1.56Wh",
    ratedEnergy: "1.56Wh",
    manufacturer: "广东能量帮电子科技有限公司",
    manufacturerEn: "GuangDong Boost Power Electronic Technology Co.,Ltd",
    address: "",
    addressEn: "",
    email: "",
    website: "https://5ka1ta0.github.io/BPR-Battery/",
    phone: "",
    mobile: "",
    contactPerson: "",
    productionLocation: "广东能量帮电子科技有限公司",
    productionDate: "20261102",
    productionDateType: "text",
    standardChargeCurrent: "0.5C",
    standardDischargeCurrent: "0.2C",
    maxChargeCurrent: "1.0C",
    maxDischargeCurrent: "1.0C",
    chargeTempRange: "0℃ ~ 45℃（1.0C）",
    dischargeTempRange: "-10℃ ~60℃ （0.5C）",
    storageTempRange: "25±5",
    limitedChargeVoltage: "4.2V",
    cycleLife: "≥300次 (80%保持率)",
    swellingThickness: "≥300 cycles，Thickness expansion ≤10%",
    hazardous: [
      { code: "Hg", cn: "汞", result: "N.D." },
      { code: "Cd", cn: "镉", result: "N.D." },
      { code: "Pb", cn: "铅", result: "N.D." }
    ],
    contains: [],
    composition: [
      { name: "镍钴锰酸锂", ratio: "39.07%" },
      { name: "铝箔", ratio: "7.66%" },
      { name: "石墨", ratio: "19.53%" },
      { name: "铜箔", ratio: "9.47%" },
      { name: "正极耳", ratio: "1.57%" },
      { name: "负极耳", ratio: "1.68%" },
      { name: "隔离膜", ratio: "0.97%" },
      { name: "六氟磷酸锂", ratio: "18.07%" },
      { name: "聚丙烯", ratio: "1.98%" }
    ],
    availableExtinguishers: ["二氧化碳灭火器", "干粉灭火器"],
    certifications: ["CE", "电池指令"],
    specFiles: [],
    importer: { name: "", address: "", email: "", visible: false },
    footer: "广东能量帮电子科技有限公司"
  };

  /* ---------- 静态公司内容 (所有产品共用,可在管理后台配置) ---------- */
  const DEFAULT_SETTINGS = {
    brand: "BPR BATTERY",
    companyName: "广东能量帮电子科技有限公司",
    companyNameEn: "GuangDong Boost Power Electronic Technology Co.,Ltd",
    logo: "assets/brand/bpr-logo.png",
    website1: { label: "BPR BATTERY", domain: "5ka1ta0.github.io/BPR-Battery/", url: "https://5ka1ta0.github.io/BPR-Battery/" },
    website2: null,
    footer: "广东能量帮电子科技有限公司"
  };

  /* ---------- URL 数据编解码 (UTF-8 安全的 base64url) ---------- */
  function utf8ToBase64url(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    bytes.forEach(b => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function base64urlToUtf8(b64url) {
    let b64 = b64url.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  // 将产品数据编码为可分享的 URL 片段
  function encodeRecord(record) {
    return utf8ToBase64url(JSON.stringify(record));
  }

  function decodeRecord(encoded) {
    return JSON.parse(base64urlToUtf8(encoded));
  }

  // 目录:多个产品打包编码 / 解码
  function encodeCatalog(list) {
    return utf8ToBase64url(JSON.stringify(list));
  }
  function decodeCatalog(encoded) {
    const arr = JSON.parse(base64urlToUtf8(encoded));
    return Array.isArray(arr) ? arr : [];
  }

  /* ---------- 工具函数 ---------- */
  function escapeHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[c]);
  }

  // 生成短码: YYMM + 6位大写字母数字
  function generateShortCode() {
    const d = new Date();
    const yy = String(d.getFullYear()).slice(-2);
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let s = "";
    for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return yy + mm + s;
  }

  // 翻译数据值: 中文 -> 当前语言(先英文映射,其他语言回退英文)
  function translateValue(v, lang) {
    const text = String(v == null ? "" : v);
    if (!text.trim()) return "";
    if (lang === "zh" || lang === "zh-Hant") return text;
    return VALUE_MAP_EN[text] || text;
  }

  // 获取浏览器语言偏好
  function detectLang() {
    const nav = (navigator.language || "en").toLowerCase();
    if (nav.startsWith("zh")) {
      // 区分简体/繁体
      const full = navigator.language || "";
      return /hant|tw|hk|mo/i.test(full) ? "zh-Hant" : "zh";
    }
    const map = { "en": "en", "fr": "fr", "de": "de", "es": "es", "ru": "ru",
      "it": "it", "nl": "nl", "pt": "pt", "pl": "pl", "sv": "sv", "fi": "fi",
      "da": "da", "cs": "cs", "ro": "ro", "sk": "sk", "sl": "sl", "hr": "hr",
      "hu": "hu", "bg": "bg", "el": "el", "et": "et", "lv": "lv", "lt": "lt",
      "mt": "mt", "ga": "ga" };
    const base = nav.split("-")[0];
    return map[base] || "en";
  }

  root.Shared = {
    INFO_META, PARAMETER_META, CERT_ASSETS, VALUE_MAP_EN,
    DEFAULT_RECORD, DEFAULT_SETTINGS,
    encodeRecord, decodeRecord, encodeCatalog, decodeCatalog, escapeHtml, generateShortCode, translateValue, detectLang
  };
})(typeof globalThis !== "undefined" ? globalThis : this);

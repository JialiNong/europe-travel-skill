/* europe-travel · hostel 模块：青旅多人间比价页渲染器 v2 · hostel dorm-bed price comparison renderer
 * 读取 <script type="application/json" id="hostel-data"> 的 JSON，渲染成比价页：
 * 统计卡、结论、可排序的青旅卡片（点开是各渠道比价弹框）、渠道总览表、示意地图、排除列表、页脚。
 * 自动计算：每晚价 / 总价互推、每家最低价渠道、和最低价的差价、全城最低、评分最高、离参考点直线距离。
 * 房型由 JSON 的 dormType 决定：female 女生间 / mixed 混合间 / any 任何多人间床位（默认）。
 * 双语：任何文本字段都可以写成 {"zh": "…", "en": "…"}，页面右上角可切换中文 / English。
 * 标了「html」的字段只保留 <b> <i> <a> <br> 等行内标签，其余按纯文本处理。
 */
(function () {
  "use strict";
  var app = document.getElementById("app") || document.body.appendChild(document.createElement("div"));

  var DICT = {
    zh: {
      dorm_female: "女生间", dorm_mixed: "混合间", dorm_any: "多人间床位",
      eyebrow: function (dorm, city) { return "青旅" + dorm + "比价 · " + city; },
      heading: function (city, dorm) { return city + " 青旅" + dorm; },
      nightsBeds: function (n, b) { return n + " 晚 · " + b + " 张床"; },
      queriedAt: function (s) { return "查询于 " + s; },
      statChecked: "查过的青旅", statPriced: function (dorm) { return "有" + dorm + "可订"; }, statMin: "最低每晚",
      verdict: "结论",
      sort: "排序", sortRec: "推荐顺序", sortPrice: "每晚价格 低→高", sortRating: "评分 高→低",
      sortDist: function (r) { return "离" + r + " 近→远"; },
      sortHint: "点卡片、表格行或地图上的圆点看各渠道比价",
      listTitle: "青旅（点开看各渠道比价）",
      matrix: "渠道总览",
      matrixNote: function (dorm) { return "每格是该渠道" + dorm + "的每晚价格，绿色是这家青旅的最低价；点一行打开详情。"; },
      mapTitle: "位置示意", refPoint: "参考点",
      mapCheapest: "全城最低", mapOthers: "其他青旅（编号 = 推荐顺序，点圆点打开详情）", mapFail: "地图渲染失败：",
      excluded: "没列进比价的青旅",
      footer: "价格是查询时的快照，以各平台和官网为准。Booking 显示的是未登录的公开价，会员登录后可能更低。",
      modal: "青旅详情", close: "关闭",
      pillCheapest: "全城最低", pillTop: "评分最高", pillLow: "评分偏低", pillBest: "最低",
      dist: function (r) { return "距" + r; }, rating: "评分",
      official: "官网", maps: "Google 地图",
      fDorm: function (dorm) { return dorm; }, fAddress: "地址", fFacilities: "设施", fBreakfast: "早餐", fCityTax: "城市税", fCheckin: "入住",
      offersTitle: function (dorm) { return "各渠道" + dorm + "价格（从低到高）"; },
      perNight: "/晚", total: "总价", via: "来源：",
      dearer: function (m) { return "比最低贵 " + m + "/晚"; },
      notes: "注意",
      lowest: function (ch) { return "最低：" + ch; }, sum: function (m) { return " · 共 " + m; },
      noPrice: function (dorm) { return "没有可订的" + dorm + "价格"; },
      openAria: function (n) { return "查看 " + n + " 各渠道比价"; }, openBtn: "各渠道比价 →",
      thHostel: "青旅", thOthers: "其他渠道",
      ch_booking: "Booking", ch_hostelworld: "Hostelworld", ch_official: "官网", ch_airbnb: "Airbnb",
      s_nomatch: function (dorm) { return "无" + dorm; }, s_soldout: function (dorm) { return dorm + "满房"; },
      s_notlisted: "未上架", s_notfound: "未能查到", s_blocked: "被拦截，未查到",
      s_unverified: function (dorm) { return "未确认是" + dorm; },
      print: "导出 / 打印 PDF",
      noData: function (id) { return "页面里没有找到 id=\"" + id + "\" 的 JSON。"; },
      renderFail: "青旅比价页渲染失败："
    },
    en: {
      dorm_female: "women's dorm", dorm_mixed: "mixed dorm", dorm_any: "dorm bed",
      eyebrow: function (dorm, city) { return "Hostel " + dorm + " prices · " + city; },
      heading: function (city, dorm) { return city + ": hostel " + dorm + "s compared"; },
      nightsBeds: function (n, b) { return n + (n === 1 ? " night" : " nights") + " · " + b + (b === 1 ? " bed" : " beds"); },
      queriedAt: function (s) { return "Checked " + s; },
      statChecked: "hostels checked", statPriced: function (dorm) { return "with a " + dorm + " available"; }, statMin: "lowest per night",
      verdict: "Verdict",
      sort: "Sort", sortRec: "Recommended", sortPrice: "Price per night, low → high", sortRating: "Rating, high → low",
      sortDist: function (r) { return "Distance to " + r + ", near → far"; },
      sortHint: "Tap a card, a table row or a map dot to compare channels",
      listTitle: "Hostels (open one to compare channels)",
      matrix: "Channels at a glance",
      matrixNote: function (dorm) { return "Each cell is that channel's price per night for a " + dorm + "; green is the hostel's cheapest. Tap a row for details."; },
      mapTitle: "Where they are", refPoint: "reference point",
      mapCheapest: "Cheapest in town", mapOthers: "Other hostels (number = recommended order; tap a dot for details)", mapFail: "Could not draw the map: ",
      excluded: "Hostels left out of the comparison",
      footer: "Prices are a snapshot from the time of checking; the platforms and official sites have the final word. Booking shows the public logged-out price; members may see less after logging in.",
      modal: "Hostel details", close: "Close",
      pillCheapest: "Cheapest in town", pillTop: "Top rated", pillLow: "Low rating", pillBest: "Cheapest",
      dist: function (r) { return "to " + r; }, rating: "Rating",
      official: "Official site", maps: "Google Maps",
      fDorm: function (dorm) { return dorm.charAt(0).toUpperCase() + dorm.slice(1); }, fAddress: "Address", fFacilities: "Facilities", fBreakfast: "Breakfast", fCityTax: "City tax", fCheckin: "Check-in",
      offersTitle: function (dorm) { return "Price per channel, " + dorm + " (cheapest first)"; },
      perNight: "/night", total: "total", via: "via ",
      dearer: function (m) { return m + "/night more than the cheapest"; },
      notes: "Notes",
      lowest: function (ch) { return "cheapest: " + ch; }, sum: function (m) { return " · " + m + " total"; },
      noPrice: function (dorm) { return "No bookable " + dorm + " price"; },
      openAria: function (n) { return "Compare channels for " + n; }, openBtn: "Compare channels →",
      thHostel: "Hostel", thOthers: "Other channels",
      ch_booking: "Booking", ch_hostelworld: "Hostelworld", ch_official: "Official site", ch_airbnb: "Airbnb",
      s_nomatch: function (dorm) { return "no " + dorm; }, s_soldout: function (dorm) { return dorm + " sold out"; },
      s_notlisted: "not listed", s_notfound: "couldn't check", s_blocked: "blocked, not checked",
      s_unverified: function (dorm) { return "not confirmed as a " + dorm; },
      print: "Print / save as PDF",
      noData: function (id) { return "No JSON with id=\"" + id + "\" found on the page."; },
      renderFail: "Could not render the hostel page: "
    }
  };

  /* ---- 共用：双语、HTML 白名单、链接校验 · shared: i18n, HTML allowlist, URL check ---- */
  var LANG_KEY = "travel-skill-lang";
  var CUR = /^zh/i.test((navigator.language || "")) ? "zh" : "en";
  function t(k) {
    var s = DICT[CUR][k];
    if (s == null) s = DICT.zh[k];
    return typeof s === "function" ? s.apply(null, Array.prototype.slice.call(arguments, 1)) : s;
  }
  // 本地化字段：任何字符串（或数组）都可以写成 {"zh": "…", "en": "…"}；缺一种语言时退回另一种
  function isLoc(v) {
    if (!v || typeof v !== "object" || Array.isArray(v)) return false;
    var k = Object.keys(v);
    return k.length > 0 && k.every(function (x) { return x === "zh" || x === "en"; });
  }
  function localize(v, lang) {
    if (isLoc(v)) {
      var pick = v[lang];
      if (pick == null || pick === "") pick = v[lang === "zh" ? "en" : "zh"];
      return localize(pick, lang);
    }
    if (Array.isArray(v)) return v.map(function (x) { return localize(x, lang); });
    if (v && typeof v === "object") {
      var o = {};
      Object.keys(v).forEach(function (k) { o[k] = localize(v[k], lang); });
      return o;
    }
    return v;
  }
  function scanLangs(v, acc) {
    if (isLoc(v)) Object.keys(v).forEach(function (k) { if (v[k] != null && v[k] !== "") acc[k] = 1; });
    if (v && typeof v === "object") Object.keys(v).forEach(function (k) { scanLangs(v[k], acc); });
    return acc;
  }
  function availableLangs(raw) {
    var langs = (Array.isArray(raw.languages) ? raw.languages : []).filter(function (l) { return l === "zh" || l === "en"; });
    if (!langs.length) langs = Object.keys(scanLangs(raw, {})).sort().reverse(); // zh 在前
    if (!langs.length) langs = [raw.lang === "en" ? "en" : "zh"];
    return langs;
  }
  function initialLang(raw, langs) {
    var q = (location.search.match(/[?&]lang=(zh|en)\b/) || [])[1];
    var saved = null;
    try { saved = localStorage.getItem(LANG_KEY); } catch (e) { /* 隐私模式等 */ }
    var order = [q, saved, raw.lang, CUR, langs[0]];
    for (var i = 0; i < order.length; i++) if (order[i] && langs.indexOf(order[i]) >= 0) return order[i];
    return langs[0];
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function safeUrl(u) {
    u = String(u == null ? "" : u).trim();
    return /^(https?:|mailto:|#)/i.test(u) ? u : "";
  }
  function a(url, text) {
    var u = safeUrl(url);
    return u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(text) + "</a>" : esc(text);
  }
  // 标「html」的字段只保留少量行内标签，链接只允许 http(s) / mailto，其余标签去壳、属性全部去掉
  var KEEP = { B: 1, STRONG: 1, I: 1, EM: 1, A: 1, BR: 1, SMALL: 1, CODE: 1, SPAN: 1 };
  var DROP = { SCRIPT: 1, STYLE: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, TEMPLATE: 1, NOSCRIPT: 1, SVG: 1, MATH: 1, LINK: 1, META: 1 };
  function clean(node) {
    Array.prototype.slice.call(node.childNodes).forEach(function (n) {
      if (n.nodeType === 3) return;
      if (n.nodeType !== 1 || DROP[n.tagName.toUpperCase()]) { node.removeChild(n); return; }
      clean(n);
      var tag = n.tagName.toUpperCase();
      if (!KEEP[tag]) {
        while (n.firstChild) node.insertBefore(n.firstChild, n);
        node.removeChild(n);
        return;
      }
      var href = tag === "A" ? safeUrl(n.getAttribute("href")) : "";
      Array.prototype.slice.call(n.attributes).forEach(function (at) { n.removeAttribute(at.name); });
      if (href) { n.setAttribute("href", href); n.setAttribute("target", "_blank"); n.setAttribute("rel", "noopener"); }
    });
  }
  function html(s) {
    if (s == null || s === "") return "";
    s = String(s);
    if (!/[<&]/.test(s)) return s;
    var tpl = document.createElement("template");
    tpl.innerHTML = s;
    clean(tpl.content);
    var box = document.createElement("div");
    box.appendChild(tpl.content);
    return box.innerHTML;
  }
  function toolbar(langs) {
    var s = '<div class="toolbar no-print">';
    if (langs.length > 1) {
      s += '<div class="lang-switch" role="group" aria-label="Language / 语言">' + langs.map(function (l) {
        return '<button type="button" data-lang="' + l + '" aria-pressed="' + (l === CUR) + '">' + (l === "zh" ? "中文" : "EN") + "</button>";
      }).join("") + "</div>";
    }
    return s + '<button type="button" class="print-btn" data-print>' + esc(t("print")) + "</button></div>";
  }
  // 启动：读 JSON → 选语言 → 渲染；切换语言时保持滚动位置
  function boot(dataId) {
    var raw, langs;
    function draw() {
      document.documentElement.lang = CUR === "zh" ? "zh-CN" : "en";
      var d = localize(raw, CUR);
      render(d, toolbar(langs));
      if (d.title) document.title = d.title;
    }
    try {
      var el = document.getElementById(dataId);
      if (!el) throw new Error(t("noData", dataId));
      raw = JSON.parse(el.textContent);
      langs = availableLangs(raw);
      CUR = initialLang(raw, langs);
      draw();
    } catch (e) {
      app.className = "wrap";
      app.innerHTML = '<div class="render-error">' + esc(t("renderFail")) + esc(e.message) + "</div>";
      return;
    }
    app.addEventListener("click", function (e) {
      var b = e.target && e.target.closest ? e.target.closest("[data-lang],[data-print]") : null;
      if (!b) return;
      if (b.hasAttribute("data-print")) { window.print(); return; }
      var l = b.getAttribute("data-lang");
      if (!l || l === CUR) return;
      CUR = l;
      try { localStorage.setItem(LANG_KEY, l); } catch (x) { /* ignore */ }
      var y = window.scrollY;
      draw();
      window.scrollTo(0, y);
    });
  }
  /* ---- 共用部分结束 · end of shared part ---- */

  function num(s) {
    if (typeof s === "number") return s;
    var m = String(s == null ? "" : s).replace(/,/g, ".").match(/\d+(\.\d+)?/);
    return m ? parseFloat(m[0]) : NaN;
  }
  function isNum(v) { return typeof v === "number" && !isNaN(v); }
  function list(items) {
    return items && items.length ? '<ul class="notes">' + items.map(function (x) { return "<li>" + html(x) + "</li>"; }).join("") + "</ul>" : "";
  }

  var MONEY = "€";
  function money(v) {
    if (!isNum(v)) return "—";
    var r = Math.round(v * 10) / 10;
    return (r % 1 === 0 ? r.toFixed(0) : r.toFixed(1)) + MONEY;
  }

  var DORM = "any";
  function dorm() { return t("dorm_" + DORM); }

  // 渠道：这四个固定成总览表的四列，其余（Google 地图里看到的 Agoda、Trip.com、Expedia 等）归到「其他渠道」
  // channel 可以写「官网」「Official site」「official」等，都归到 official 这一列
  var MAIN = ["booking", "hostelworld", "official", "airbnb"];
  var OFFICIAL_RE = /^(官网|官方|official|direct|website|hostel website)/i;
  function chKey(name) {
    var n = String(name || "").trim();
    if (OFFICIAL_RE.test(n)) return "official";
    var low = n.toLowerCase();
    for (var i = 0; i < MAIN.length; i++) if (MAIN[i] !== "official" && low.indexOf(MAIN[i]) === 0) return MAIN[i];
    return n;
  }
  function colName(k) { return MAIN.indexOf(k) >= 0 ? t("ch_" + k) : k; }
  // "no-female" 是 v1 的写法，等同于 "no-match"
  function statusText(s) {
    var key = { "no-match": "s_nomatch", "no-female": "s_nomatch", "sold-out": "s_soldout", "not-listed": "s_notlisted",
      "not-found": "s_notfound", "blocked": "s_blocked", "unverified": "s_unverified" }[s];
    return key ? t(key, dorm()) : s;
  }

  function ratingScore(r) { var v = num(r); return isNaN(v) ? NaN : (v <= 5 ? v * 2 : v); }
  function reviewCount(r) {
    var m = String(r == null ? "" : r).match(/\(([\d.,\s]+)\)/);
    return m ? parseInt(m[1].replace(/[^\d]/g, ""), 10) : NaN;
  }
  function km(lat1, lng1, lat2, lng2) {
    var R = 6371, toR = Math.PI / 180;
    var dLat = (lat2 - lat1) * toR, dLng = (lng2 - lng1) * toR;
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * toR) * Math.cos(lat2 * toR) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.sqrt(s));
  }

  var D, H, REF, sortMode = "rec";

  function refName() { return (REF && REF.name) || t("refPoint"); }

  function prep(d) {
    var nights = num(d.nights) || 1;
    REF = d.reference && isNum(d.reference.lat) && isNum(d.reference.lng) ? d.reference : null;
    H = (d.hostels || []).map(function (h, i) {
      h._i = i;
      h._dorm = h.dorm || h.femaleDorm || "";
      (h.offers || []).forEach(function (o) {
        o.status = o.status || "ok";
        var pn = num(o.perNight), tt = num(o.total);
        if (isNaN(pn) && !isNaN(tt)) pn = tt / nights;
        if (isNaN(tt) && !isNaN(pn)) tt = pn * nights;
        o._pn = pn; o._t = tt;
        o._live = o.status === "ok" && !isNaN(pn);
        o._key = chKey(o.channel);
      });
      var best = null;
      (h.offers || []).forEach(function (o) { if (o._live && (!best || o._pn < best._pn)) best = o; });
      h._best = best;
      // 评分：取评价数最多的那个渠道的评分（统一换算成 10 分制用来排序）
      var rb = null;
      (h.offers || []).forEach(function (o) {
        if (!o.rating) return;
        var c = reviewCount(o.rating);
        if (!rb || (isNaN(rb.c) ? 0 : rb.c) < (isNaN(c) ? 0 : c)) rb = { o: o, c: c };
      });
      if (h.rating) { h._ratingLabel = h.rating; h._score = ratingScore(h.rating); }
      else if (rb) { h._ratingLabel = rb.o.channel + " " + rb.o.rating; h._score = ratingScore(rb.o.rating); }
      else { h._score = NaN; }
      h._dist = REF && isNum(h.lat) && isNum(h.lng) ? km(REF.lat, REF.lng, h.lat, h.lng) : NaN;
      return h;
    });
    var priced = H.filter(function (h) { return h._best; });
    var minP = Math.min.apply(null, priced.map(function (h) { return h._best._pn; }));
    var maxS = Math.max.apply(null, priced.map(function (h) { return isNaN(h._score) ? -1 : h._score; }));
    H.forEach(function (h) {
      h._cheapest = !!h._best && h._best._pn === minP;
      h._topRated = !!h._best && !isNaN(h._score) && h._score === maxS && priced.length > 1;
    });
    return { priced: priced, minP: priced.length ? minP : NaN };
  }

  function sorted() {
    var arr = H.slice();
    function byNum(f, desc) {
      return function (x, y) {
        var vx = f(x), vy = f(y);
        if (isNaN(vx) && isNaN(vy)) return x._i - y._i;
        if (isNaN(vx)) return 1;
        if (isNaN(vy)) return -1;
        return desc ? vy - vx : vx - vy;
      };
    }
    if (sortMode === "price") arr.sort(byNum(function (h) { return h._best ? h._best._pn : NaN; }));
    else if (sortMode === "rating") arr.sort(byNum(function (h) { return h._score; }, true));
    else if (sortMode === "dist") arr.sort(byNum(function (h) { return h._dist; }));
    return arr;
  }

  function pills(h) {
    var p = [];
    if (h._cheapest) p.push('<span class="pill good">' + esc(t("pillCheapest")) + "</span>");
    if (h._topRated) p.push('<span class="pill accent">' + esc(t("pillTop")) + "</span>");
    if (!isNaN(h._score) && h._score < 7.5) p.push('<span class="pill warn">' + esc(t("pillLow")) + "</span>");
    if (h.tag) p.push('<span class="pill">' + esc(h.tag) + "</span>");
    return p.join("");
  }
  function metaLine(h) {
    var m = [];
    if (h.area) m.push("<span>" + esc(h.area) + "</span>");
    if (!isNaN(h._dist)) m.push("<span>" + esc(t("dist", refName())) + " <b>" + (Math.round(h._dist * 10) / 10) + " km</b></span>");
    if (h.toStation) m.push("<span>" + esc(h.toStation) + "</span>");
    if (h._ratingLabel) m.push("<span>" + esc(t("rating")) + " <b>" + esc(h._ratingLabel) + "</b></span>");
    return m.join("");
  }

  function chipHtml(h, o) {
    if (o._live) {
      var best = h._best === o;
      return '<span class="chip' + (best ? " best" : "") + '">' + esc(o.channel) + ' <span class="num">' + money(o._pn) + "</span></span>";
    }
    if (o.status === "unverified" && !isNaN(o._pn)) {
      return '<span class="chip unv">' + esc(o.channel) + ' <span class="num">≈' + money(o._pn) + "?</span></span>";
    }
    return '<span class="chip off">' + esc(o.channel) + " · " + esc(statusText(o.status)) + "</span>";
  }

  function detailHtml(h, n) {
    var out = [];
    out.push('<div class="d-head"><span class="rank">#' + n + "</span><h3>" + esc(h.name) + "</h3>");
    out.push('<div class="h-meta">' + metaLine(h) + "</div>");
    var links = [];
    if (h.officialUrl) links.push(a(h.officialUrl, t("official") + " ↗"));
    if (h.mapsUrl) links.push(a(h.mapsUrl, t("maps") + " ↗"));
    if (links.length) out.push('<div class="d-links">' + links.join("") + "</div>");
    out.push("</div>");

    var facts = [
      [t("fDorm", dorm()), h._dorm],
      [t("fAddress"), h.address],
      [t("fFacilities"), (h.facilities || []).join(" · ")],
      [t("fBreakfast"), h.breakfast],
      [t("fCityTax"), h.cityTax],
      [t("fCheckin"), h.checkinTime]
    ].filter(function (f) { return f[1]; });
    if (facts.length) {
      out.push('<dl class="facts">' + facts.map(function (f) { return "<dt>" + esc(f[0]) + "</dt><dd>" + esc(f[1]) + "</dd>"; }).join("") + "</dl>");
    }
    if (h.summary) out.push("<p>" + html(h.summary) + "</p>");

    out.push('<div class="block-title">' + esc(t("offersTitle", dorm())) + '</div><div class="offers">');
    var offers = (h.offers || []).slice().sort(function (x, y) {
      var vx = x._live ? x._pn : (x.status === "unverified" && !isNaN(x._pn) ? x._pn + 1e5 : 1e9);
      var vy = y._live ? y._pn : (y.status === "unverified" && !isNaN(y._pn) ? y._pn + 1e5 : 1e9);
      return vx - vy;
    });
    offers.forEach(function (o) {
      var best = h._best === o;
      var cls = "offer" + (best ? " best" : "") + (o._live ? "" : (o.status === "unverified" ? " unv" : " off"));
      var price;
      if (o._live) price = money(o._pn) + "<small>" + esc(t("perNight")) + "</small>";
      else if (o.status === "unverified" && !isNaN(o._pn)) price = "≈" + money(o._pn) + "<small>" + esc(t("perNight")) + " · " + esc(statusText("unverified")) + "</small>";
      else price = esc(statusText(o.status));
      var sub = [];
      if (o.room) sub.push("<span>" + esc(o.room) + "</span>");
      if (o._live && isNum(o._t) && (num(D.nights) || 1) > 1) sub.push("<span>" + esc(t("total")) + " " + money(o._t) + "</span>");
      if (o.rating) sub.push("<span>" + esc(t("rating")) + " " + esc(o.rating) + "</span>");
      if (o.cancel) sub.push("<span>" + esc(o.cancel) + "</span>");
      if (o.payment) sub.push("<span>" + esc(o.payment) + "</span>");
      if (o.via) sub.push("<span>" + esc(t("via")) + esc(o.via) + "</span>");
      if (o._live && h._best && !best) {
        var diff = o._pn - h._best._pn;
        if (diff > 0.04) sub.push('<span class="diff">' + esc(t("dearer", money(diff))) + "</span>");
      }
      out.push('<div class="' + cls + '"><div class="o-head"><span class="ch">' + a(o.url, o.channel + (safeUrl(o.url) ? " ↗" : "")) +
        "</span>" + (best ? '<span class="pill good">' + esc(t("pillBest")) + "</span>" : "") + '<span class="o-price">' + price + "</span></div>" +
        (sub.length ? '<div class="o-sub">' + sub.join("") + "</div>" : "") +
        (o.note ? '<div class="o-note">' + html(o.note) + "</div>" : "") + "</div>");
    });
    out.push("</div>");
    if (h.notes && h.notes.length) out.push('<div class="block-title">' + esc(t("notes")) + "</div>" + list(h.notes));
    return out.join("");
  }

  function cardHtml(h, n) {
    var b = h._best;
    var price = b
      ? '<div class="h-price"><span class="big">' + money(b._pn) + "<small>" + esc(t("perNight")) + '</small></span><span class="via">' + esc(t("lowest", b.channel)) +
        ((num(D.nights) || 1) > 1 ? esc(t("sum", money(b._t))) : "") + "</span></div>"
      : '<div class="h-price none"><span class="big">' + esc(t("noPrice", dorm())) + "</span></div>";
    return '<article class="hostel" tabindex="0" role="button" data-i="' + h._i + '" aria-label="' + esc(t("openAria", h.name)) + '">' +
      '<div class="h-top"><span class="rank">#' + n + "</span><h3>" + esc(h.name) + "</h3>" + pills(h) + "</div>" +
      '<div class="h-meta">' + metaLine(h) + "</div>" +
      '<div class="h-row"><div class="h-dorm">' + esc(h._dorm) + "</div>" + price + "</div>" +
      '<div class="chips">' + (h.offers || []).map(function (o) { return chipHtml(h, o); }).join("") + "</div>" +
      '<div class="h-foot"><span class="muted">' + esc(h.oneLiner || "") + '</span><button type="button" class="open-btn" tabindex="-1">' + esc(t("openBtn")) + "</button></div>" +
      '<div class="detail">' + detailHtml(h, n) + "</div></article>";
  }

  function matrixHtml(arr) {
    var extra = [];
    H.forEach(function (h) { (h.offers || []).forEach(function (o) { if (MAIN.indexOf(o._key) < 0 && extra.indexOf(o._key) < 0) extra.push(o._key); }); });
    var tb = ['<div class="scroll"><table><thead><tr><th>' + esc(t("thHostel")) + "</th>"];
    MAIN.forEach(function (c) { tb.push("<th>" + esc(colName(c)) + "</th>"); });
    if (extra.length) tb.push("<th>" + esc(t("thOthers")) + "</th>");
    tb.push("</tr></thead><tbody>");
    arr.forEach(function (h) {
      tb.push('<tr class="click" data-i="' + h._i + '"><td class="name">' + esc(h.name) + "</td>");
      function cell(offs, showCh) {
        if (!offs.length) return '<td class="p off">—</td>';
        var live = offs.filter(function (o) { return o._live; }).sort(function (x, y) { return x._pn - y._pn; });
        if (live.length) {
          var o = live[0];
          return '<td class="p' + (h._best === o ? " best" : "") + '">' + money(o._pn) + (showCh ? "<small>" + esc(o.channel) + "</small>" : "") + "</td>";
        }
        var u = offs.filter(function (o) { return o.status === "unverified" && !isNaN(o._pn); })[0];
        if (u) return '<td class="p off">≈' + money(u._pn) + "?</td>";
        return '<td class="p off">' + esc(statusText(offs[0].status)) + "</td>";
      }
      MAIN.forEach(function (c) { tb.push(cell((h.offers || []).filter(function (o) { return o._key === c; }), false)); });
      if (extra.length) tb.push(cell((h.offers || []).filter(function (o) { return extra.indexOf(o._key) >= 0; }), true));
      tb.push("</tr>");
    });
    tb.push("</tbody></table></div>");
    return tb.join("");
  }

  function render(d, bar) {
    D = d;
    MONEY = d.currency || "€";
    DORM = ["female", "mixed", "any"].indexOf(d.dormType) >= 0 ? d.dormType : "any";
    var st = prep(d);
    var out = [bar];
    var nights = num(d.nights) || 1;

    // 页头
    out.push("<header>");
    out.push('<div class="eyebrow">' + esc(d.eyebrow || t("eyebrow", dorm(), d.city || "")) + "</div>");
    out.push("<h1>" + esc(d.heading || t("heading", d.city || "", dorm())) + "</h1>");
    var sl = [];
    if (d.dateLabel) sl.push("<span><b>" + esc(d.dateLabel) + "</b></span>");
    sl.push("<span>" + esc(t("nightsBeds", nights, num(d.beds) || 1)) + "</span>");
    if (d.queriedAt) sl.push("<span>" + esc(t("queriedAt", d.queriedAt)) + "</span>");
    out.push('<div class="sub-line">' + sl.join("") + "</div>");
    if (d.intro) out.push('<p class="small muted">' + html(d.intro) + "</p>");
    out.push("</header>");

    var stats = [
      [H.length + (d.excluded ? d.excluded.length : 0), t("statChecked")],
      [st.priced.length, t("statPriced", dorm())],
      [money(st.minP), t("statMin")]
    ];
    out.push('<div class="stats">' + stats.map(function (s) { return '<div class="stat"><b>' + esc(s[0]) + "</b><span>" + esc(s[1]) + "</span></div>"; }).join("") + "</div>");

    if (d.verdict) {
      out.push('<div class="verdict"><h2>' + esc(t("verdict")) + "</h2>" + (d.verdict.items ? "<ul>" + d.verdict.items.map(function (x) { return "<li>" + html(x) + "</li>"; }).join("") + "</ul>" : ""));
      (d.verdict.alerts || []).forEach(function (x) { out.push('<p class="alert">' + html(x) + "</p>"); });
      out.push("</div>");
    }

    out.push('<div class="toolbar"><label>' + esc(t("sort")) + ' <select id="sort">' +
      '<option value="rec">' + esc(t("sortRec")) + '</option><option value="price">' + esc(t("sortPrice")) + "</option>" +
      '<option value="rating">' + esc(t("sortRating")) + "</option>" + (REF ? '<option value="dist">' + esc(t("sortDist", refName())) + "</option>" : "") +
      '</select></label><span class="small muted">' + esc(t("sortHint")) + "</span></div>");

    out.push('<section><h2 style="margin-bottom:12px">' + esc(t("listTitle")) + '</h2><div class="hostels" id="cards"></div></section>');

    out.push('<section class="panel"><h2>' + esc(t("matrix")) + '</h2><p class="small muted">' + esc(t("matrixNote", dorm())) + '</p><div id="matrix"></div>' +
      (d.matrixNote ? '<p class="small muted">' + html(d.matrixNote) + "</p>" : "") + "</section>");

    var hasMap = H.some(function (h) { return isNum(h.lat) && isNum(h.lng); });
    if (hasMap) {
      out.push('<section class="panel"><h2>' + esc(t("mapTitle")) + '</h2><div class="mapbox" id="map"></div>' +
        '<div class="map-legend">' + (REF ? '<span><i style="background:var(--bad)"></i>' + esc(refName()) + "</span>" : "") +
        '<span><i style="background:var(--good)"></i>' + esc(t("mapCheapest")) + '</span><span><i style="background:var(--accent)"></i>' + esc(t("mapOthers")) + "</span></div></section>");
    }

    if (d.excluded && d.excluded.length) {
      out.push('<section class="excluded"><h2>' + esc(d.excludedTitle || t("excluded")) + "</h2>" + d.excluded.map(function (e) {
        return '<div class="ex"><b>' + a(e.url, e.name) + '</b><span class="small">' + html(e.why) + "</span></div>";
      }).join("") + "</section>");
    }

    var f = d.footer || {};
    out.push("<footer>");
    (f.paragraphs || []).forEach(function (p) { out.push("<p>" + html(p) + "</p>"); });
    if (f.links && f.links.length) {
      out.push("<ul>" + f.links.map(function (row) {
        return "<li>" + (Array.isArray(row) ? row : [row]).map(function (l) { return a(l.url, l.text); }).join(" · ") + "</li>";
      }).join("") + "</ul>");
    }
    out.push("<p>" + esc(t("footer")) + (d.version ? " · v" + esc(d.version) : "") + "</p>");
    out.push("</footer>");

    out.push('<dialog class="modal" id="modal" aria-label="' + esc(t("modal")) + '"><div class="modal-card"><button type="button" class="modal-x" aria-label="' + esc(t("close")) + '">×</button><div id="modal-body"></div></div></dialog>');

    app.className = "wrap";
    app.innerHTML = out.join("");

    drawList();
    if (hasMap) buildMap();
    wire();
  }

  function rankOf(h) { return h._i + 1; } // 编号固定 = JSON 里的推荐顺序，排序后也不变

  function drawList() {
    var arr = sorted();
    document.getElementById("cards").innerHTML = arr.map(function (h) { return cardHtml(h, rankOf(h)); }).join("");
    document.getElementById("matrix").innerHTML = matrixHtml(arr);
  }

  function openModal(i) {
    var h = H[i];
    if (!h) return;
    var dlg = document.getElementById("modal");
    document.getElementById("modal-body").innerHTML = detailHtml(h, rankOf(h));
    if (typeof dlg.showModal === "function") { if (!dlg.open) dlg.showModal(); }
    else dlg.setAttribute("open", "");
    var card = dlg.querySelector(".modal-card");
    if (card) card.scrollTop = 0;
  }
  function closeModal() {
    var dlg = document.getElementById("modal");
    if (typeof dlg.close === "function" && dlg.open) dlg.close(); else dlg.removeAttribute("open");
  }

  // 页面元素每次切换语言都会重建，所以排序框和弹框每次重新绑定；app 上的点击只绑一次
  function wire() {
    var sel = document.getElementById("sort");
    sel.value = sortMode;
    sel.addEventListener("change", function () { sortMode = sel.value; drawList(); });
    var dlg = document.getElementById("modal");
    dlg.querySelector(".modal-x").addEventListener("click", closeModal);
    dlg.addEventListener("click", function (e) { if (e.target === dlg) closeModal(); }); // 点遮罩关闭
  }
  var wiredApp = false;
  function wireApp() {
    if (wiredApp) return;
    wiredApp = true;
    app.addEventListener("click", function (e) {
      var tg = e.target;
      if (!tg.closest || tg.closest("a") || tg.closest("[data-lang],[data-print]")) return; // 链接照常打开
      var hit = tg.closest(".hostel") || tg.closest("tr.click") || tg.closest("[data-map-i]");
      if (hit && !tg.closest("dialog")) openModal(+(hit.getAttribute("data-i") || hit.getAttribute("data-map-i")));
    });
    app.addEventListener("keydown", function (e) {
      var c = e.target.closest && e.target.closest(".hostel");
      if (c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openModal(+c.getAttribute("data-i")); }
    });
  }

  // 自绘示意地图（无外部依赖）：等距投影，按纬度修正比例，带比例尺和指北针
  function buildMap() {
    var el = document.getElementById("map");
    var pts = [];
    if (REF) pts.push({ lat: REF.lat, lng: REF.lng, ref: true, label: refName() });
    H.forEach(function (h) {
      if (isNum(h.lat) && isNum(h.lng)) pts.push({ lat: h.lat, lng: h.lng, i: h._i, cheap: h._cheapest, label: "#" + rankOf(h) + " " + h.name });
    });
    try {
      var W = 640, Ht = 360, PAD = 40;
      var lats = pts.map(function (p) { return p.lat; }), lngs = pts.map(function (p) { return p.lng; });
      var minLat = Math.min.apply(null, lats), maxLat = Math.max.apply(null, lats);
      var minLng = Math.min.apply(null, lngs), maxLng = Math.max.apply(null, lngs);
      if (maxLat - minLat < 0.002) { var cLat = (minLat + maxLat) / 2; minLat = cLat - 0.004; maxLat = cLat + 0.004; }
      if (maxLng - minLng < 0.002) { var cLng = (minLng + maxLng) / 2; minLng = cLng - 0.004; maxLng = cLng + 0.004; }
      var cosLat = Math.max(0.15, Math.cos((minLat + maxLat) / 2 * Math.PI / 180));
      var spanX = (maxLng - minLng) * cosLat, spanY = maxLat - minLat;
      var scale = Math.min((W - PAD * 2) / spanX, (Ht - PAD * 2) / spanY);
      var offX = PAD + ((W - PAD * 2) - spanX * scale) / 2, offY = PAD + ((Ht - PAD * 2) - spanY * scale) / 2;
      function project(lat, lng) { return [offX + (lng - minLng) * cosLat * scale, offY + (maxLat - lat) * scale]; }
      var pxPerKm = scale / 111.32;
      var niceKm = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].reduce(function (best, k) { var px = k * pxPerKm; return (px >= 40 && px <= 110) ? k : best; }, null) || 1;
      var barPx = niceKm * pxPerKm;
      var s = ['<svg viewBox="0 0 ' + W + " " + Ht + '" xmlns="http://www.w3.org/2000/svg"><rect width="' + W + '" height="' + Ht + '" class="map-bg"></rect>'];
      for (var gx = 1; gx < 4; gx++) s.push('<line x1="' + W / 4 * gx + '" y1="0" x2="' + W / 4 * gx + '" y2="' + Ht + '" class="map-grid"></line>');
      for (var gy = 1; gy < 3; gy++) s.push('<line x1="0" y1="' + Ht / 3 * gy + '" x2="' + W + '" y2="' + Ht / 3 * gy + '" class="map-grid"></line>');
      s.push('<g class="map-compass" transform="translate(' + (W - 28) + ',26)"><line x1="0" y1="11" x2="0" y2="-9"></line><polygon points="0,-13 -5,-3 5,-3"></polygon><text y="23" text-anchor="middle">N</text></g>');
      var sx = PAD, sy = Ht - 16;
      s.push('<g class="map-scale"><line x1="' + sx + '" y1="' + sy + '" x2="' + (sx + barPx) + '" y2="' + sy + '"></line><line x1="' + sx + '" y1="' + (sy - 4) + '" x2="' + sx + '" y2="' + (sy + 4) + '"></line><line x1="' + (sx + barPx) + '" y1="' + (sy - 4) + '" x2="' + (sx + barPx) + '" y2="' + (sy + 4) + '"></line><text x="' + (sx + barPx / 2) + '" y="' + (sy - 7) + '" text-anchor="middle">' + niceKm + " km</text></g>");
      pts.forEach(function (p, k) {
        var xy = project(p.lat, p.lng), x = xy[0], y = xy[1];
        var cls = p.ref ? "ref" : (p.cheap ? "cheap" : "");
        s.push("<g" + (p.ref ? "" : ' data-map-i="' + p.i + '"') + '><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (p.ref ? 7 : 6) + '" class="map-dot ' + cls + '"><title>' + esc(p.label) + "</title></circle>");
        var dy = k % 2 === 0 ? -11 : 18, anchor = x > W - 100 ? "end" : (x < 100 ? "start" : "middle");
        s.push('<text x="' + x.toFixed(1) + '" y="' + (y + dy).toFixed(1) + '" text-anchor="' + anchor + '" class="map-label">' + esc(p.label) + "</text></g>");
      });
      s.push("</svg>");
      el.innerHTML = s.join("");
    } catch (e) {
      el.outerHTML = '<p class="small muted">' + esc(t("mapFail")) + esc(e.message) + "</p>";
    }
  }


  wireApp();
  boot("hostel-data");
})();

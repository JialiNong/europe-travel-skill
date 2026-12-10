/* europe-travel · hostel 模块：青旅女生间比价页渲染器 v1.1（加了 HTML 白名单和链接校验）
 * 读取页面里 <script type="application/json" id="hostel-data"> 的 JSON，渲染成比价页：
 * 统计卡、结论、可排序的青旅卡片（点开是各渠道比价弹框）、渠道总览表、示意地图、排除列表、页脚。
 * 自动计算：每晚价 / 总价互推、每家最低价渠道、和最低价的差价、全城最低、评分最高、离参考点直线距离。
 * 标了「html」的字段允许 <b> <a> <br> 等行内标签，其余字段按纯文本处理。
 */
(function () {
  "use strict";
  var app = document.getElementById("app") || document.body.appendChild(document.createElement("div"));

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function safeUrl(u) {
    u = String(u == null ? "" : u).trim();
    return /^(https?:|mailto:|#)/i.test(u) ? u : "";
  }
  // 标「html」的字段只保留少量行内标签，链接只允许 http(s) / mailto，其余标签去壳、属性全部去掉
  // (same allowlist as the other modules, so scraped text can't inject script into a shared page)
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
  function num(s) {
    if (typeof s === "number") return s;
    var m = String(s == null ? "" : s).replace(/,/g, ".").match(/\d+(\.\d+)?/);
    return m ? parseFloat(m[0]) : NaN;
  }
  function isNum(v) { return typeof v === "number" && !isNaN(v); }
  function a(url, text) {
    var u = safeUrl(url);
    return u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(text) + "</a>" : esc(text);
  }
  function list(items) {
    return items && items.length ? '<ul class="notes">' + items.map(function (x) { return "<li>" + html(x) + "</li>"; }).join("") + "</ul>" : "";
  }

  var CUR = "€";
  function money(v) {
    if (!isNum(v)) return "—";
    var r = Math.round(v * 10) / 10;
    return (r % 1 === 0 ? r.toFixed(0) : r.toFixed(1)) + CUR;
  }

  // 渠道顺序：这四个固定在前，其余（Google 地图里看到的 Agoda、Trip.com、Expedia 等）排在后面
  var MAIN = ["Booking", "Hostelworld", "官网", "Airbnb"];
  var STATUS = {
    "no-female": "无女生间",
    "sold-out": "女生间满房",
    "not-listed": "未上架",
    "not-found": "未能查到",
    "blocked": "被拦截，未查到",
    "unverified": "未确认是女生间"
  };
  function chKey(name) {
    var n = String(name || "");
    for (var i = 0; i < MAIN.length; i++) if (n.toLowerCase().indexOf(MAIN[i].toLowerCase()) === 0) return MAIN[i];
    return n;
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

  function prep(d) {
    var nights = num(d.nights) || 1;
    REF = d.reference && isNum(d.reference.lat) && isNum(d.reference.lng) ? d.reference : null;
    H = (d.hostels || []).map(function (h, i) {
      h._i = i;
      (h.offers || []).forEach(function (o) {
        o.status = o.status || "ok";
        var pn = num(o.perNight), t = num(o.total);
        if (isNaN(pn) && !isNaN(t)) pn = t / nights;
        if (isNaN(t) && !isNaN(pn)) t = pn * nights;
        o._pn = pn; o._t = t;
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
    if (h._cheapest) p.push('<span class="pill good">全城最低</span>');
    if (h._topRated) p.push('<span class="pill accent">评分最高</span>');
    if (!isNaN(h._score) && h._score < 7.5) p.push('<span class="pill warn">评分偏低</span>');
    if (h.tag) p.push('<span class="pill">' + esc(h.tag) + "</span>");
    return p.join("");
  }
  function metaLine(h) {
    var m = [];
    if (h.area) m.push("<span>" + esc(h.area) + "</span>");
    if (!isNaN(h._dist)) m.push("<span>距" + esc(REF.name || "参考点") + " <b>" + (Math.round(h._dist * 10) / 10) + " km</b></span>");
    if (h.toStation) m.push("<span>" + esc(h.toStation) + "</span>");
    if (h._ratingLabel) m.push("<span>评分 <b>" + esc(h._ratingLabel) + "</b></span>");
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
    return '<span class="chip off">' + esc(o.channel) + " · " + esc(STATUS[o.status] || o.status) + "</span>";
  }

  function detailHtml(h, n) {
    var out = [];
    out.push('<div class="d-head"><span class="rank">#' + n + "</span><h3>" + esc(h.name) + "</h3>");
    out.push('<div class="h-meta">' + metaLine(h) + "</div>");
    var links = [];
    if (h.officialUrl) links.push(a(h.officialUrl, "官网 ↗"));
    if (h.mapsUrl) links.push(a(h.mapsUrl, "Google 地图 ↗"));
    if (links.length) out.push('<div class="d-links">' + links.join("") + "</div>");
    out.push("</div>");

    var facts = [
      ["女生间", h.femaleDorm],
      ["地址", h.address],
      ["设施", (h.facilities || []).join(" · ")],
      ["早餐", h.breakfast],
      ["城市税", h.cityTax],
      ["入住", h.checkinTime]
    ].filter(function (f) { return f[1]; });
    if (facts.length) {
      out.push('<dl class="facts">' + facts.map(function (f) { return "<dt>" + f[0] + "</dt><dd>" + esc(f[1]) + "</dd>"; }).join("") + "</dl>");
    }
    if (h.summary) out.push("<p>" + html(h.summary) + "</p>");

    out.push('<div class="block-title">各渠道女生间价格（从低到高）</div><div class="offers">');
    var offers = (h.offers || []).slice().sort(function (x, y) {
      var vx = x._live ? x._pn : (x.status === "unverified" && !isNaN(x._pn) ? x._pn + 1e5 : 1e9);
      var vy = y._live ? y._pn : (y.status === "unverified" && !isNaN(y._pn) ? y._pn + 1e5 : 1e9);
      return vx - vy;
    });
    offers.forEach(function (o) {
      var best = h._best === o;
      var cls = "offer" + (best ? " best" : "") + (o._live ? "" : (o.status === "unverified" ? " unv" : " off"));
      var price;
      if (o._live) price = money(o._pn) + "<small>/晚</small>";
      else if (o.status === "unverified" && !isNaN(o._pn)) price = "≈" + money(o._pn) + "<small>/晚 · " + esc(STATUS.unverified) + "</small>";
      else price = esc(STATUS[o.status] || o.status);
      var sub = [];
      if (o.room) sub.push("<span>" + esc(o.room) + "</span>");
      if (o._live && isNum(o._t) && (num(D.nights) || 1) > 1) sub.push("<span>总价 " + money(o._t) + "</span>");
      if (o.rating) sub.push("<span>评分 " + esc(o.rating) + "</span>");
      if (o.cancel) sub.push("<span>" + esc(o.cancel) + "</span>");
      if (o.payment) sub.push("<span>" + esc(o.payment) + "</span>");
      if (o.via) sub.push("<span>来源：" + esc(o.via) + "</span>");
      if (o._live && h._best && !best) {
        var diff = o._pn - h._best._pn;
        if (diff > 0.04) sub.push('<span class="diff">比最低贵 ' + money(diff) + "/晚</span>");
      }
      out.push('<div class="' + cls + '"><div class="o-head"><span class="ch">' + a(o.url, o.channel + (o.url ? " ↗" : "")) +
        "</span>" + (best ? '<span class="pill good">最低</span>' : "") + '<span class="o-price">' + price + "</span></div>" +
        (sub.length ? '<div class="o-sub">' + sub.join("") + "</div>" : "") +
        (o.note ? '<div class="o-note">' + html(o.note) + "</div>" : "") + "</div>");
    });
    out.push("</div>");
    if (h.notes && h.notes.length) out.push('<div class="block-title">注意</div>' + list(h.notes));
    return out.join("");
  }

  function cardHtml(h, n) {
    var b = h._best;
    var price = b
      ? '<div class="h-price"><span class="big">' + money(b._pn) + "<small>/晚</small></span><span class=\"via\">最低：" + esc(b.channel) +
        ((num(D.nights) || 1) > 1 ? " · 共 " + money(b._t) : "") + "</span></div>"
      : '<div class="h-price none"><span class="big">没有可订的女生间价格</span></div>';
    return '<article class="hostel" tabindex="0" role="button" data-i="' + h._i + '" aria-label="查看 ' + esc(h.name) + ' 各渠道比价">' +
      '<div class="h-top"><span class="rank">#' + n + "</span><h3>" + esc(h.name) + "</h3>" + pills(h) + "</div>" +
      '<div class="h-meta">' + metaLine(h) + "</div>" +
      '<div class="h-row"><div class="h-dorm">' + esc(h.femaleDorm || "") + "</div>" + price + "</div>" +
      '<div class="chips">' + (h.offers || []).map(function (o) { return chipHtml(h, o); }).join("") + "</div>" +
      '<div class="h-foot"><span class="muted">' + esc(h.oneLiner || "") + '</span><button type="button" class="open-btn" tabindex="-1">各渠道比价 →</button></div>' +
      '<div class="detail">' + detailHtml(h, n) + "</div></article>";
  }

  function matrixHtml(arr) {
    var extra = [];
    H.forEach(function (h) { (h.offers || []).forEach(function (o) { if (MAIN.indexOf(o._key) < 0 && extra.indexOf(o._key) < 0) extra.push(o._key); }); });
    var cols = MAIN.slice();
    var t = ['<div class="scroll"><table><thead><tr><th>青旅</th>'];
    cols.forEach(function (c) { t.push("<th>" + esc(c) + "</th>"); });
    if (extra.length) t.push("<th>其他渠道</th>");
    t.push("</tr></thead><tbody>");
    arr.forEach(function (h) {
      t.push('<tr class="click" data-i="' + h._i + '"><td class="name">' + esc(h.name) + "</td>");
      function cell(offs) {
        if (!offs.length) return '<td class="p off">—</td>';
        var live = offs.filter(function (o) { return o._live; }).sort(function (x, y) { return x._pn - y._pn; });
        if (live.length) {
          var o = live[0];
          return '<td class="p' + (h._best === o ? " best" : "") + '">' + money(o._pn) + (o._key !== o.channel || offs.length > 1 && extra.indexOf(o._key) >= 0 ? "<small>" + esc(o.channel) + "</small>" : "") + "</td>";
        }
        var u = offs.filter(function (o) { return o.status === "unverified" && !isNaN(o._pn); })[0];
        if (u) return '<td class="p off">≈' + money(u._pn) + "?</td>";
        return '<td class="p off">' + esc(STATUS[offs[0].status] || offs[0].status) + "</td>";
      }
      cols.forEach(function (c) { t.push(cell((h.offers || []).filter(function (o) { return o._key === c; }))); });
      if (extra.length) {
        var ex = (h.offers || []).filter(function (o) { return extra.indexOf(o._key) >= 0; });
        if (!ex.length) t.push('<td class="p off">—</td>');
        else {
          var live = ex.filter(function (o) { return o._live; }).sort(function (x, y) { return x._pn - y._pn; });
          if (live.length) t.push('<td class="p' + (h._best === live[0] ? " best" : "") + '">' + money(live[0]._pn) + "<small>" + esc(live[0].channel) + "</small></td>");
          else t.push(cell(ex));
        }
      }
      t.push("</tr>");
    });
    t.push("</tbody></table></div>");
    return t.join("");
  }

  function render(d) {
    D = d;
    CUR = d.currency || "€";
    var st = prep(d);
    var out = [];
    var nights = num(d.nights) || 1;

    // 页头
    out.push("<header>");
    out.push('<div class="eyebrow">' + esc(d.eyebrow || "青旅女生间比价 · " + (d.city || "")) + "</div>");
    out.push("<h1>" + esc(d.heading || (d.city || "") + " 青旅女生间") + "</h1>");
    var sl = [];
    if (d.dateLabel) sl.push("<span><b>" + esc(d.dateLabel) + "</b></span>");
    sl.push("<span>" + nights + " 晚 · " + (num(d.beds) || 1) + " 张床</span>");
    if (d.queriedAt) sl.push("<span>查询于 " + esc(d.queriedAt) + "</span>");
    out.push('<div class="sub-line">' + sl.join("") + "</div>");
    if (d.intro) out.push('<p class="small muted">' + html(d.intro) + "</p>");
    out.push("</header>");

    var stats = [
      [H.length + (d.excluded ? d.excluded.length : 0), "查过的青旅"],
      [st.priced.length, "有女生间可订"],
      [money(st.minP), "最低每晚"]
    ];
    out.push('<div class="stats">' + stats.map(function (s) { return '<div class="stat"><b>' + s[0] + "</b><span>" + s[1] + "</span></div>"; }).join("") + "</div>");

    if (d.verdict) {
      out.push('<div class="verdict"><h2>结论</h2>' + (d.verdict.items ? "<ul>" + d.verdict.items.map(function (x) { return "<li>" + html(x) + "</li>"; }).join("") + "</ul>" : ""));
      (d.verdict.alerts || []).forEach(function (x) { out.push('<p class="alert">' + html(x) + "</p>"); });
      out.push("</div>");
    }

    out.push('<div class="toolbar"><label>排序 <select id="sort">' +
      '<option value="rec">推荐顺序</option><option value="price">每晚价格 低→高</option>' +
      '<option value="rating">评分 高→低</option>' + (REF ? '<option value="dist">离' + esc(REF.name || "参考点") + " 近→远</option>" : "") +
      '</select></label><span class="small muted">点卡片、表格行或地图上的圆点看各渠道比价</span></div>');

    out.push('<section><h2 style="margin-bottom:12px">青旅（点开看各渠道比价）</h2><div class="hostels" id="cards"></div></section>');

    out.push('<section class="panel"><h2>渠道总览</h2><p class="small muted">每格是该渠道女生间的每晚价格，绿色是这家青旅的最低价；点一行打开详情。</p><div id="matrix"></div>' +
      (d.matrixNote ? '<p class="small muted">' + html(d.matrixNote) + "</p>" : "") + "</section>");

    var hasMap = H.some(function (h) { return isNum(h.lat) && isNum(h.lng); });
    if (hasMap) {
      out.push('<section class="panel"><h2>位置示意</h2><div class="mapbox" id="map"></div>' +
        '<div class="map-legend">' + (REF ? '<span><i style="background:var(--bad)"></i>' + esc(REF.name || "参考点") + "</span>" : "") +
        '<span><i style="background:var(--good)"></i>全城最低</span><span><i style="background:var(--accent)"></i>其他青旅（编号 = 推荐顺序，点圆点打开详情）</span></div></section>');
    }

    if (d.excluded && d.excluded.length) {
      out.push('<section class="excluded"><h2>' + esc(d.excludedTitle || "没列进比价的青旅") + "</h2>" + d.excluded.map(function (e) {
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
    out.push("<p>价格是查询时的快照，以各平台和官网为准。Booking 是未登录的公开价，登录 Genius 后可能更低。" + (d.version ? " · v" + esc(d.version) : "") + "</p>");
    out.push("</footer>");

    out.push('<dialog class="modal" id="modal" aria-label="青旅详情"><div class="modal-card"><button type="button" class="modal-x" aria-label="关闭">×</button><div id="modal-body"></div></div></dialog>');

    app.className = "wrap";
    app.innerHTML = out.join("");
    if (d.title) document.title = d.title;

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

  function wire() {
    var sel = document.getElementById("sort");
    sel.addEventListener("change", function () { sortMode = sel.value; drawList(); });
    app.addEventListener("click", function (e) {
      var t = e.target;
      if (t.closest && t.closest("a")) return; // 链接照常打开
      var hit = t.closest && (t.closest(".hostel") || t.closest("tr.click") || t.closest("[data-map-i]"));
      if (hit && !t.closest("dialog")) {
        openModal(+(hit.getAttribute("data-i") || hit.getAttribute("data-map-i")));
      }
    });
    app.addEventListener("keydown", function (e) {
      var c = e.target.closest && e.target.closest(".hostel");
      if (c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openModal(+c.getAttribute("data-i")); }
    });
    var dlg = document.getElementById("modal");
    dlg.querySelector(".modal-x").addEventListener("click", closeModal);
    dlg.addEventListener("click", function (e) { if (e.target === dlg) closeModal(); }); // 点遮罩关闭
  }

  // 自绘示意地图（无外部依赖）：等距投影，按纬度修正比例，带比例尺和指北针
  function buildMap() {
    var el = document.getElementById("map");
    var pts = [];
    if (REF) pts.push({ lat: REF.lat, lng: REF.lng, ref: true, label: REF.name || "参考点" });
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
      el.outerHTML = '<p class="small muted">地图渲染失败：' + esc(e.message) + "</p>";
    }
  }

  try {
    var el = document.getElementById("hostel-data");
    if (!el) throw new Error("页面里没有找到 id=\"hostel-data\" 的 JSON。");
    render(JSON.parse(el.textContent));
  } catch (e) {
    app.className = "wrap";
    app.innerHTML = '<div class="render-error">青旅比价页渲染失败：' + esc(e.message) + "</div>";
  }
})();

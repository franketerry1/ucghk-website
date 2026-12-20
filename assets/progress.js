/* UCG Hong Kong — My progress, the personal link, and the copy for the reader's own records.
   There is no account and no server: everything here is read from, and written to, this browser.
   A link or a saved copy that restores progress is somebody's text, so it is checked piece by piece before it is used. */
(function () {
  "use strict";
  var root = document.documentElement;
  function both(en, zh) { return '<span class="l-en">' + en + '</span><span class="l-zh" lang="zh-Hant-HK">' + zh + "</span>"; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function json(k, d) { try { var v = JSON.parse(get(k) || "null"); return v === null ? d : v; } catch (e) { return d; } }
  function isZh() { return root.getAttribute("data-lang") === "zh"; }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  var DATA = { lessons: [], bk: {}, en: {} };
  try { DATA = JSON.parse(document.getElementById("pg-data").textContent); } catch (e) {}
  var TITLE = {}; DATA.lessons.forEach(function (l) { TITLE[l[0]] = { en: l[1], zh: l[2] }; });
  var TOTAL = DATA.lessons.length || 24;          /* the number of lessons in the course */
  var SKIP = { "ucghk-a2hs": 1, "ucghk-kept": 1 };

  /* ---------------------------------------------------------------- what is saved, and carrying it */
  function all() {
    var d = {};
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i) || ""; if (k.indexOf("ucghk-") === 0 && !SKIP[k]) d[k] = localStorage.getItem(k); } } catch (e) {}
    return d;
  }
  function without(d, key) { var o = {}; Object.keys(d).forEach(function (k) { if (k !== key) o[k] = d[k]; }); return o; }
  function pack(d) { return btoa(unescape(encodeURIComponent(JSON.stringify(d)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function unpack(s) { var b = s.replace(/-/g, "+").replace(/_/g, "/"); while (b.length % 4) b += "="; return JSON.parse(decodeURIComponent(escape(atob(b)))); }
  function progressPage() { return new URL("progress.html", location.href).href.split("#")[0]; }
  function linkOf(d) { return progressPage() + "#p=" + pack(d); }
  /* The code to scan holds less, so that a phone camera can read it: lessons completed, the place in lessons still open,
     the place in each booklet, and the last place. Labels are rebuilt when it is read. */
  function small(d) {
    var o = {}, done = {}, m;
    try { done = (JSON.parse(d["ucghk-course-v1"] || "{}").lessons) || {}; } catch (e) {}
    Object.keys(d).forEach(function (k) {
      try {
        var v = JSON.parse(d[k]);
        if (k === "ucghk-course-v1") o.c = v;
        else if (k === "ucghk-last") o.l = { u: v.u, at: v.at };
        else if ((m = /^ucghk-study-(\d{1,2})$/.exec(k))) { if (!done[m[1]]) (o.s = o.s || {})[m[1]] = { unit: v.unit, step: v.step, done: v.done }; }
        else if (k !== "ucghk-bk-open" && (m = /^ucghk-bk-([a-z0-9-]{1,80})$/.exec(k))) (o.b = o.b || {})[m[1]] = { c: v.c, y: Math.round((+v.y || 0) * 100) / 100, n: v.n, s: v.s, done: v.done, at: v.at };
      } catch (e) {}
    });
    return o;
  }
  function labelFor(u) {
    var m;
    if ((m = /^course\/lesson-(\d\d)\.html#(.*)$/.exec(u))) {
      var n = +m[1], part = /^part-(\d+)$/.exec(m[2]);
      return { k: "lesson", en: "Bible Course: Lesson " + n + (part ? ", Part " + part[1] : ""), zh: "聖經課程：第 " + n + " 課" + (part ? "，第 " + part[1] + " 部分" : "") };
    }
    if ((m = /^booklets\/(?:tc|sc)\/([a-z0-9-]+)\/(\d+)\.html/.exec(u))) {
      var info = DATA.bk[m[1]] || {};
      return { k: "booklet", en: "Booklet: " + (info.en || "") + ", chapter " + m[2], zh: "小冊子：" + (info.t ? "《" + info.t + "》" : "") + "第 " + m[2] + " 章" };
    }
    return { k: "lesson", en: "", zh: "" };
  }
  function unsmall(o) {
    var d = {};
    if (!o || typeof o !== "object") return d;
    if (o.c) d["ucghk-course-v1"] = JSON.stringify(o.c);
    if (o.l && typeof o.l.u === "string") { var lab = labelFor(o.l.u); d["ucghk-last"] = JSON.stringify({ k: lab.k, u: o.l.u, en: lab.en, zh: lab.zh, at: o.l.at }); }
    Object.keys(o.s || {}).forEach(function (n) { d["ucghk-study-" + n] = JSON.stringify(o.s[n] || {}); d["ucghk-part-" + n] = "1"; });
    Object.keys(o.b || {}).forEach(function (slug) { d["ucghk-bk-" + slug] = JSON.stringify(o.b[slug] || {}); });
    return d;
  }
  function codeLink(d) { return progressPage() + "#q=" + pack(small(d)); }
  function hasAny(d) { return !!(d["ucghk-last"] || d["ucghk-course-v1"] || d["ucghk-notes"] || Object.keys(d).some(function (k) { return /^ucghk-(study|bk)-/.test(k); })); }

  var ID = /^[\w-]{1,40}$/, PLACE = /^(course\/lesson-\d\d\.html#[\w-]{1,40}|booklets\/(tc|sc)\/[a-z0-9-]{1,80}\/\d{1,3}\.html(#resume)?)$/;
  function int(v, max) { v = Math.floor(+v); return isFinite(v) && v >= 0 && v <= (max || 1e15) ? v : 0; }
  function str(v, n) { return typeof v === "string" ? v.slice(0, n) : ""; }
  /* Only values of the expected shape come through; anything else is dropped. */
  function clean(raw) {
    var out = {};
    if (!raw || typeof raw !== "object") return out;
    Object.keys(raw).slice(0, 400).forEach(function (k) {
      var v = raw[k], o, m;
      if (typeof v !== "string" || v.length > 400000) return;
      try {
        if (k === "ucghk-lang") { if (v === "en" || v === "zh") out[k] = v; }
        else if (k === "ucghk-text-size") out[k] = String(int(v, 2));
        else if (/^ucghk-part-\d{1,2}$/.test(k)) out[k] = "1";
        else if (k === "ucghk-course-v1") {
          o = JSON.parse(v); var c = { lessons: {}, tests: {} };
          ["lessons", "tests"].forEach(function (g) {
            Object.keys(o[g] || {}).forEach(function (n) { if (/^\d{1,2}$/.test(n)) { var x = o[g][n] || {}; c[g][n] = { score: int(x.score, 99), of: int(x.of, 99), at: int(x.at) }; } });
          });
          out[k] = JSON.stringify(c);
        } else if (k === "ucghk-notes") {
          o = JSON.parse(v); var nn = {};
          Object.keys(o).slice(0, 3000).forEach(function (key) {
            var x = o[key]; if (!/^\d{1,2}\|[\w-]{1,40}$/.test(key) || !x) return;
            nn[key] = { l: int(x.l, 99), lt: str(x.lt, 200), p: int(x.p, 99), pt: str(x.pt, 200), i: int(x.i, 999), q: str(x.q, 2000), t: str(x.t, 20000), at: int(x.at) };
          });
          out[k] = JSON.stringify(nn);
        } else if (/^ucghk-study-\d{1,2}$/.test(k)) {
          o = JSON.parse(v);
          var s = { v: 1, unit: typeof o.unit === "string" && ID.test(o.unit) ? o.unit : null, step: {}, done: {}, shown: {}, quiz: {}, all: !!o.all };
          ["step", "done", "shown", "quiz"].forEach(function (g) {
            Object.keys(o[g] || {}).slice(0, 400).forEach(function (id) { var x = o[g][id]; if (ID.test(id) && typeof x === "number" && isFinite(x)) s[g][id] = int(x, 999); });
          });
          out[k] = JSON.stringify(s);
        } else if (k === "ucghk-bk-open") {
          o = JSON.parse(v); var bo = {};
          Object.keys(o).slice(0, 200).forEach(function (slug) { if (/^[a-z0-9-]{1,80}$/.test(slug)) bo[slug] = int(o[slug]); });
          out[k] = JSON.stringify(bo);
        } else if ((m = /^ucghk-bk-([a-z0-9-]{1,80})$/.exec(k))) {
          o = JSON.parse(v);
          var b = { c: int(o.c, 999), y: Math.min(1, Math.max(0, +o.y || 0)), n: int(o.n, 999), s: o.s === "sc" ? "sc" : "tc", at: int(o.at), done: {} };
          Object.keys(o.done || {}).forEach(function (ch) { if (/^\d{1,3}$/.test(ch)) b.done[ch] = 1; });
          out[k] = JSON.stringify(b);
        } else if (k === "ucghk-last") {
          o = JSON.parse(v);
          if (PLACE.test(String(o.u))) out[k] = JSON.stringify({ k: o.k === "booklet" ? "booklet" : "lesson", u: o.u, en: str(o.en, 200), zh: str(o.zh, 200), at: int(o.at) });
        }
      } catch (e) {}
    });
    return out;
  }
  /* Bring checked progress in without ever losing what this device already has. */
  function mergeIn(inc) {
    var n = 0;
    Object.keys(inc).forEach(function (k) {
      var cur = get(k), a, b;
      if (cur === null) { if (set(k, inc[k])) n++; return; }
      try {
        a = JSON.parse(cur); b = JSON.parse(inc[k]);
        if (k === "ucghk-course-v1") {
          a.lessons = a.lessons || {}; a.tests = a.tests || {};
          ["lessons", "tests"].forEach(function (g) { Object.keys(b[g] || {}).forEach(function (x) { if (!a[g][x]) { a[g][x] = b[g][x]; n++; } }); });
          set(k, JSON.stringify(a));
        } else if (k === "ucghk-notes") {
          Object.keys(b).forEach(function (x) { if (!a[x] || (b[x].at || 0) > (a[x].at || 0)) { a[x] = b[x]; n++; } });
          set(k, JSON.stringify(a));
        } else if (/^ucghk-study-/.test(k)) {
          var size = function (s) { return Object.keys(s.done || {}).length * 1000 + Object.keys(s.step || {}).reduce(function (t, u) { return t + (s.step[u] | 0); }, 0); };
          if (size(b) > size(a)) { set(k, inc[k]); n++; }
        } else if (k === "ucghk-bk-open") {
          Object.keys(b).forEach(function (x) { if (!a[x]) { a[x] = b[x]; n++; } }); set(k, JSON.stringify(a));
        } else if (/^ucghk-bk-/.test(k)) {
          var far = function (s) { return Object.keys(s.done || {}).length * 1000 + (s.c | 0) + (+s.y || 0); };
          if (far(b) > far(a)) { set(k, inc[k]); n++; }
        } else if (k === "ucghk-last") {
          if ((b.at || 0) > (a.at || 0)) { set(k, inc[k]); n++; }
        }
      } catch (e) {}
    });
    return n;
  }
  function fromHash() {
    var m = /[#&]([pq])=([A-Za-z0-9_-]{8,})/.exec(location.hash || "");
    if (!m) return null;
    try { var raw = unpack(m[2]), d = clean(m[1] === "q" ? unsmall(raw) : raw); return hasAny(d) ? d : null; } catch (e) { return null; }
  }
  function describe(d) {
    var c = {}, notes = {}, last = null, bk = 0;
    try { c = JSON.parse(d["ucghk-course-v1"] || "{}"); } catch (e) {}
    try { notes = JSON.parse(d["ucghk-notes"] || "{}"); } catch (e) {}
    try { last = JSON.parse(d["ucghk-last"] || "null"); } catch (e) {}
    Object.keys(d).forEach(function (k) { if (/^ucghk-bk-/.test(k) && k !== "ucghk-bk-open") bk++; });
    return { done: Object.keys(c.lessons || {}).length, notes: Object.keys(notes).length, last: last, bk: bk };
  }
  function when(ms) {
    if (!ms) return "";
    try { return new Date(ms).toLocaleDateString(isZh() ? "zh-HK" : "en-GB", { year: "numeric", month: "long", day: "numeric" }); } catch (e) { return ""; }
  }
  function qrSvg(text) {
    try {
      if (typeof qrcode !== "function" || text.length > 2300) return "";
      var q = qrcode(0, "L"); q.addData(text, "Byte"); q.make();
      return q.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
    } catch (e) { return ""; }
  }

  /* ---------------------------------------------------------------- the Home Screen icon (iPhone, iPad): first opening */
  var keepPage = document.querySelector("[data-keep-page]");
  if (keepPage) {
    var app = navigator.standalone === true || !!(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
    if (app) {
      if (!get("ucghk-kept")) { var carried = fromHash(); if (carried) mergeIn(carried); }
      set("ucghk-kept", String(Date.now()));
      location.replace("index.html");
    }
    return;
  }

  /* ---------------------------------------------------------------- My progress */
  var page = document.querySelector("[data-progress-page]");
  if (page) (function () {
    var sum = page.querySelector("[data-pg-summary]"), restore = page.querySelector("[data-pg-restore]");
    function lessonName(n) { var t = TITLE[n] || { en: "", zh: "" }; return both("Lesson " + n + ": " + esc(t.en), "第" + n + "課：" + esc(t.zh || t.en)); }
    function draw() {
      var d = all(), course = json("ucghk-course-v1", {}), lessons = course.lessons || {}, notes = json("ucghk-notes", {}), last = json("ucghk-last", null);
      var noteBy = {}; Object.keys(notes).forEach(function (k) { var l = notes[k].l; noteBy[l] = (noteBy[l] || 0) + 1; });
      var h = "", rows = "", done = Object.keys(lessons).filter(function (n) { return TITLE[n]; }).length, any = hasAny(d);
      if (!any) {
        sum.innerHTML = '<p class="pg-empty">' + both('Nothing is saved on this device yet. <a href="course/index.html">Begin the Bible course</a> or <a href="booklets.html">open a booklet</a>, and your place will be kept here.',
          '這部裝置上還沒有儲存任何進度。<a href="course/index.html">開始聖經課程</a>或<a href="booklets.html">開啟一本小冊子</a>，你的進度就會保存在這裡。') + "</p>";
      } else {
        if (last && PLACE.test(String(last.u))) h += '<p class="pg-last"><a class="btn primary" href="' + esc(last.u) + '">' + both("Continue where I left off", "從上次停下的地方繼續") + '</a><span>' + both(esc(last.en || ""), esc(last.zh || "")) + "</span></p>";
        h += '<section class="pg-block"><h2>' + both("Bible Correspondence Course", "聖經函授課程") + '</h2><p class="pg-count">' +
          both("<b>" + done + "</b> of " + TOTAL + " lessons completed", "已完成 <b>" + done + "</b> / " + TOTAL + " 課") + '</p><div class="pg-bar"><span style="width:' + Math.round(done / TOTAL * 100) + '%"></span></div>';
        for (var n = 1; n <= TOTAL; n++) {
          var fin = lessons[n], going = !fin && (get("ucghk-part-" + n) !== null || get("ucghk-study-" + n) !== null);
          if (!fin && !going && !noteBy[n]) continue;
          var state = fin ? both("Completed " + esc(when(fin.at)) + (fin.of ? " · " + fin.score + " of " + fin.of : ""), "已完成 " + esc(when(fin.at)) + (fin.of ? " · " + fin.score + " / " + fin.of : ""))
                          : both("In progress", "進行中");
          rows += '<li class="' + (fin ? "is-done" : "is-going") + '"><a class="pg-name" href="course/lesson-' + pad(n) + '.html">' + lessonName(n) + '</a><span class="pg-state">' + state +
            (noteBy[n] ? " · " + both(noteBy[n] + (noteBy[n] === 1 ? " written answer" : " written answers"), noteBy[n] + " 則筆記") : "") + '</span>' +
            '<a class="pg-copy" href="record.html#lesson-' + n + '">' + both("Save a copy", "儲存副本") + "</a></li>";
        }
        h += rows ? '<ul class="pg-list">' + rows + "</ul>" : "";
        if (Object.keys(notes).length) h += '<p><a href="course/notes.html">' + both("Read or edit all my notes", "閱讀或修改我的全部筆記") + "</a></p>";
        h += "</section>";
        var bks = "", opened = json("ucghk-bk-open", {});
        Object.keys(DATA.bk).forEach(function (slug) {
          var st = json("ucghk-bk-" + slug, null), info = DATA.bk[slug]; if (!st || !st.c) return;
          var read = Object.keys(st.done || {}).length, fin = read >= info.n, s = st.s === "sc" ? "sc" : "tc";
          bks += '<li class="' + (fin ? "is-done" : "is-going") + '"><a class="pg-name" lang="zh-Hant-HK" href="booklets/' + s + "/" + slug + '/index.html">' + esc(info.t) + '</a><span class="pg-state">' +
            (fin ? both("Read", "已讀完") : both("Chapter " + int(st.c, 999) + " of " + info.n, "讀到第 " + int(st.c, 999) + " 章，共 " + info.n + " 章")) + '</span>' +
            '<a class="pg-copy" href="record.html#booklet-' + slug + "-" + s + '">' + both("Save a copy", "儲存副本") + "</a></li>";
        });
        Object.keys(opened).forEach(function (slug) {
          if (!DATA.en[slug] || json("ucghk-bk-" + slug, null)) return;
          bks += '<li><span class="pg-name">' + esc(DATA.en[slug]) + '</span><span class="pg-state">' + both("Opened on ucg.org", "曾在 ucg.org 開啟") + "</span></li>";
        });
        if (bks) h += '<section class="pg-block"><h2>' + both("Booklets", "小冊子") + '</h2><ul class="pg-list">' + bks + "</ul></section>";
        sum.innerHTML = h;
      }
      ["[data-pg-send]", "[data-pg-copyblock]", "[data-pg-clear]"].forEach(function (s) { page.querySelector(s).hidden = !any; });
      if (any) send(d);
    }
    function send(d) {
      var full = linkOf(d), link = full, noNotes = false;
      if (full.length > 4000 && d["ucghk-notes"]) { link = linkOf(without(d, "ucghk-notes")); noNotes = true; }
      page.querySelector("[data-pg-nonotes]").hidden = !noNotes;
      var subject = isZh() ? "我在 UCG 香港網站的進度" : "My progress on the UCG Hong Kong site";
      var text = isZh() ? "開啟這條連結，就可以恢復我的聖經課程進度：" : "Open this link to restore my Bible course progress:";
      page.querySelector("[data-pg-mail]").setAttribute("href", "mailto:?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(text + "\n\n" + link));
      page.querySelector("[data-pg-wa]").setAttribute("href", "https://wa.me/?text=" + encodeURIComponent(text + " " + link));
      var status = page.querySelector("[data-pg-status]"), say = function (en, zh) { status.innerHTML = both(en, zh); status.hidden = false; };
      var share = page.querySelector("[data-pg-share]"), copy = page.querySelector("[data-pg-copy]");
      if (navigator.share) { share.hidden = false; share.onclick = function () { navigator.share({ title: subject, text: text, url: link }).catch(function () {}); }; }
      copy.onclick = function () {
        var ok = function () { say("Link copied. Paste it into a message or a note to yourself.", "已複製連結。請貼到傳給自己的訊息或備忘錄裡。"); };
        var manual = function () { window.prompt(isZh() ? "請複製這條連結：" : "Copy this link:", link); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(ok, manual); else manual();
      };
      var svg = qrSvg(codeLink(d)), box = page.querySelector("[data-pg-qr]");
      box.hidden = !svg; if (svg) page.querySelector("[data-pg-qr-code]").innerHTML = svg;
    }
    /* arriving by a personal link, or from a saved copy */
    var inc = fromHash();
    if (inc) {
      var w = describe(inc);
      restore.innerHTML = '<h2>' + both("Restore saved progress?", "要恢復已儲存的進度嗎？") + '</h2><p>' +
        both("This link carries: " + w.done + " lessons completed" + (w.notes ? ", " + w.notes + " written answers" : "") + (w.bk ? ", " + w.bk + " booklets" : "") + (w.last ? ". Last place: " + esc(w.last.en) : "") + ".",
             "這條連結載有：已完成 " + w.done + " 課" + (w.notes ? "、" + w.notes + " 則筆記" : "") + (w.bk ? "、" + w.bk + " 本小冊子的閱讀位置" : "") + (w.last ? "。上次的位置：" + esc(w.last.zh || w.last.en) : "") + "。") +
        '</p><p>' + both("Nothing already on this device will be lost: the two are joined.", "這部裝置上原有的進度不會失去：兩者會合併。") + '</p>' +
        '<p class="pg-actions"><button type="button" class="btn primary" data-yes>' + both("Restore on this device", "在這部裝置上恢復") + '</button><button type="button" class="btn" data-no>' + both("No, thank you", "不用了") + "</button></p>";
      restore.hidden = false;
      var clearHash = function () { try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {} };
      restore.querySelector("[data-yes]").addEventListener("click", function () {
        mergeIn(inc); clearHash();
        restore.innerHTML = '<p class="pg-ok">' + both("Restored. Your progress is now on this device.", "已恢復。你的進度現在已儲存在這部裝置上。") + "</p>";
        draw();
      });
      restore.querySelector("[data-no]").addEventListener("click", function () { clearHash(); restore.hidden = true; });
    } else if (/[#&][pq]=/.test(location.hash || "")) {
      restore.innerHTML = '<p class="pg-bad">' + both("This link could not be read. It may have been cut short when it was sent. Try the saved copy instead, or copy the whole link again.", "這條連結無法讀取，可能在傳送時被截短了。請改用已儲存的副本，或重新複製整條連結。") + "</p>";
      restore.hidden = false;
    }
    var wipe = page.querySelector("[data-pg-wipe]"), armed = false, label = wipe.innerHTML;
    wipe.addEventListener("click", function () {
      if (!armed) { armed = true; wipe.innerHTML = both("Tap again to clear everything, including my notes", "再按一次，清除一切（包括我的筆記）"); setTimeout(function () { armed = false; wipe.innerHTML = label; }, 6000); return; }
      Object.keys(all()).forEach(function (k) { if (k !== "ucghk-lang") del(k); });
      armed = false; wipe.innerHTML = label; draw();
    });
    draw();
    document.querySelectorAll(".lang button").forEach(function (b) { b.addEventListener("click", function () { setTimeout(draw, 0); }); });
  })();

  /* ---------------------------------------------------------------- a copy for the reader's records */
  var rec = document.querySelector("[data-record-page]");
  if (rec) (function () {
    var doc = rec.querySelector("[data-rec-doc]"), name = "UCGHK-record";
    function head(titleEn, titleZh, subEn, subZh) {
      return '<header class="rec-head"><p class="rec-org">United Church of God, Hong Kong</p><h1>' + both(titleEn, titleZh) + "</h1>" +
        (subEn ? '<p class="rec-sub">' + both(subEn, subZh) + "</p>" : "") + '<p class="rec-date">' + both("Copy made on " + esc(when(Date.now())), "副本製作日期：" + esc(when(Date.now()))) + "</p></header>";
    }
    function notesFor(lesson) {
      var d = json("ucghk-notes", {}), rows = Object.keys(d).map(function (k) { return d[k]; }).filter(function (x) { return lesson === 0 || x.l === lesson; });
      rows.sort(function (a, b) { return (a.l - b.l) || (a.p - b.p) || (a.i - b.i); });
      return rows;
    }
    function notesHtml(rows, withLesson) {
      var h = "", lastL = null, lastP = null;
      rows.forEach(function (x) {
        if (withLesson && x.l !== lastL) { h += "<h2>" + both("Lesson " + int(x.l, 99), "第" + int(x.l, 99) + "課") + ": " + esc(x.lt || "") + "</h2>"; lastL = x.l; lastP = null; }
        if (x.p !== lastP) { h += "<h3>" + both("Part " + int(x.p, 99), "第" + int(x.p, 99) + "部分") + ": " + esc(x.pt || "") + "</h3>"; lastP = x.p; }
        h += '<div class="rec-qa"><p class="rec-q">' + int(x.i, 999) + ". " + esc(x.q || "") + '</p><p class="rec-a"><span class="rec-k">' + both("My answer", "我的答案") + "</span>" + esc(x.t || "").replace(/\n/g, "<br>") + "</p></div>";
      });
      return h;
    }
    function lessonLine(n, c) {
      return c ? both("Completed on " + esc(when(c.at)) + (c.of ? ". Check yourself: " + c.score + " of " + c.of + "." : "."), "完成日期：" + esc(when(c.at)) + (c.of ? "。自我測驗：" + c.score + " / " + c.of + "。" : "。"))
               : both("Not yet completed.", "尚未完成。");
    }
    function way() {
      var d = all(); if (!hasAny(d)) return "";
      var full = linkOf(d), svg = qrSvg(codeLink(d));
      return '<section class="rec-way"><h2>' + both("To continue on another device", "在另一部裝置上繼續") + "</h2>" +
        (svg ? '<div class="rec-qr">' + svg + "</div>" : "") +
        '<p><a href="' + esc(full) + '">' + both("Open this link to restore my progress", "開啟這條連結，恢復我的進度") + "</a></p><p class=\"rec-small\">" +
        both("The link restores everything in this copy, on any phone or computer." + (svg ? " The code does the same for your lessons and your place, without your notes." : "") + " Keep this copy to yourself: the link shows what it holds.",
             "這條連結可以在任何手機或電腦上恢復這份副本裡的一切。" + (svg ? "二維碼可恢復課程進度和閱讀位置，但不包括筆記。" : "") + "請自行保存這份副本：任何人開啟連結都可以看到裡面的內容。") + "</p></section>";
    }
    function lesson(n) {
      var t = TITLE[n]; if (!t) return null;
      var c = (json("ucghk-course-v1", {}).lessons || {})[n], rows = notesFor(n);
      name = "UCGHK-lesson-" + pad(n);
      return head("Bible Correspondence Course", "聖經函授課程", "Lesson " + n + ": " + esc(t.en), "第" + n + "課：" + esc(t.zh || t.en)) +
        '<p class="rec-line">' + lessonLine(n, c) + "</p>" +
        (rows.length ? notesHtml(rows, false) : '<p class="rec-none">' + both("No written answers were saved for this lesson.", "這一課沒有儲存任何寫下的答案。") + "</p>") + way();
    }
    function everything() {
      var c = json("ucghk-course-v1", {}).lessons || {}, rows = notesFor(0), list = "", bks = "";
      name = "UCGHK-my-record";
      Object.keys(c).map(Number).sort(function (a, b) { return a - b; }).forEach(function (n) {
        if (TITLE[n]) list += "<li>" + both("Lesson " + n + ": " + esc(TITLE[n].en), "第" + n + "課：" + esc(TITLE[n].zh || TITLE[n].en)) + ' <span class="rec-small">' + lessonLine(n, c[n]) + "</span></li>";
      });
      Object.keys(DATA.bk).forEach(function (slug) {
        var st = json("ucghk-bk-" + slug, null); if (!st || !st.c) return;
        var fin = Object.keys(st.done || {}).length >= DATA.bk[slug].n;
        bks += '<li><span lang="zh-Hant-HK">' + esc(DATA.bk[slug].t) + "</span> (" + esc(DATA.bk[slug].en) + ') <span class="rec-small">' + (fin ? both("Read", "已讀完") : both("Chapter " + int(st.c, 999) + " of " + DATA.bk[slug].n, "讀到第 " + int(st.c, 999) + " 章")) + "</span></li>";
      });
      return head("My study record", "我的研讀記錄", "", "") +
        "<h2>" + both("Bible Correspondence Course", "聖經函授課程") + '</h2><p class="rec-line">' + both(list ? Object.keys(c).filter(function (n) { return TITLE[n]; }).length + " of " + TOTAL + " lessons completed." : "0 of " + TOTAL + " lessons completed.", "已完成 " + Object.keys(c).filter(function (n) { return TITLE[n]; }).length + " / " + TOTAL + " 課。") + "</p>" +
        (list ? '<ul class="rec-list">' + list + "</ul>" : "") + (bks ? "<h2>" + both("Booklets", "小冊子") + '</h2><ul class="rec-list">' + bks + "</ul>" : "") +
        (rows.length ? '<h2 class="rec-break">' + both("My written answers", "我寫下的答案") + "</h2>" + notesHtml(rows, true) : "") + way();
    }
    function booklet(slug, script) {
      var info = DATA.bk[slug]; if (!info) return null;
      name = "UCGHK-" + slug + (script === "sc" ? "-sc" : "");
      var st = json("ucghk-bk-" + slug, null), read = st ? Object.keys(st.done || {}).length : 0;
      var top = head(esc(info.t), esc(info.t), esc(info.en), esc(info.en)) +
        (st && st.c ? '<p class="rec-line">' + (read >= info.n ? both("I have read all " + info.n + " chapters.", "我已讀完全部 " + info.n + " 章。") : both("I have read " + read + " of " + info.n + " chapters.", "我已讀了 " + read + " / " + info.n + " 章。")) + "</p>" : "");
      doc.innerHTML = top + '<p class="rec-wait">' + both("Gathering the chapters…", "正在收集各章……") + "</p>";
      var jobs = [];
      for (var i = 1; i <= info.n; i++) jobs.push(fetch("booklets/" + script + "/" + slug + "/" + i + ".html").then(function (r) { if (!r.ok) throw new Error("load"); return r.text(); }));
      Promise.all(jobs).then(function (pages) {
        var body = "", credit = "";
        pages.forEach(function (html) {
          var d = new DOMParser().parseFromString(html, "text/html"), art = d.querySelector("article.bk-text"); if (!art) return;
          var k = art.querySelector(".bk-kicker"); if (k) k.remove();
          art.querySelectorAll("[role=button]").forEach(function (e) { e.removeAttribute("role"); e.removeAttribute("tabindex"); });
          body += '<section class="rec-chapter" lang="' + (script === "sc" ? "zh-Hans" : "zh-Hant-HK") + '">' + art.innerHTML.replace(/<h1/g, "<h2").replace(/<\/h1>/g, "</h2>") + "</section>";
          var c = d.querySelector(".bk-credit"); if (c) credit = c.textContent;
        });
        doc.innerHTML = top + body + (credit ? '<p class="rec-small">' + esc(credit) + "</p>" : "") + way();
      }).catch(function () {
        doc.innerHTML = top + '<p class="rec-none">' + both("The chapters could not be gathered here. Open the booklet and read it online instead.", "未能在這裡收集各章。請開啟小冊子在網上閱讀。") + "</p>" + way();
      });
      return "";
    }
    function show() {
      var h = (location.hash || "").slice(1), m, out = null;
      if ((m = /^lesson-(\d{1,2})$/.exec(h))) out = lesson(+m[1]);
      else if ((m = /^booklet-([a-z0-9-]+?)(?:-(tc|sc))?$/.exec(h))) out = booklet(m[1], m[2] || "tc");
      else out = everything();
      if (out === null) out = everything();
      if (out) doc.innerHTML = out;
    }
    rec.querySelector("[data-rec-print]").addEventListener("click", function () { window.print(); });
    rec.querySelector("[data-rec-download]").addEventListener("click", function () {
      var zh = isZh(), css = "body{font:16px/1.7 -apple-system,'Segoe UI','PingFang HK','PingFang SC','Microsoft JhengHei','Microsoft YaHei',sans-serif;color:#0E1726;max-width:44rem;margin:2rem auto;padding:0 1.25rem}" +
        "h1{font-size:1.7rem;line-height:1.25;margin:.2em 0}h2{font-size:1.25rem;margin:1.8em 0 .4em}h3{font-size:1.05rem;margin:1.4em 0 .3em}" +
        ".rec-org,.rec-date,.rec-small,.rec-sub{color:#4a5568}.rec-org{font-weight:600}.rec-qa{margin:1em 0;padding-left:1em;border-left:3px solid #d7dbe3}.rec-q{font-weight:600;margin:0 0 .3em}.rec-a{margin:0}" +
        ".rec-k{display:block;font-size:.8rem;color:#667085}.rec-way{margin-top:2.5em;padding:1em 1.2em;border:1px solid #c9ced8;border-radius:10px}.rec-qr svg{width:11rem;height:11rem}" +
        "blockquote{margin:1.4em 0;padding-left:1em;border-left:4px solid #F0C367}aside{background:#F3F4F6;padding:1em 1.2em;border-radius:10px;margin:1.6em 0}a{color:#1746B0}" +
        (zh ? ".l-en{display:none}" : ".l-zh{display:none}");
      var html = "<!DOCTYPE html><html lang=\"" + (zh ? (document.documentElement.getAttribute("lang") || "zh-Hant-HK") : "en") + "\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><title>" +
        esc(doc.querySelector("h1") ? doc.querySelector("h1").textContent : "My record") + "</title><style>" + css + "</style></head><body>" + doc.innerHTML + "</body></html>";
      try {
        var url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" })), a = document.createElement("a");
        a.href = url; a.download = name + ".html"; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      } catch (e) { window.print(); }
    });
    window.addEventListener("hashchange", show);
    document.querySelectorAll(".lang button").forEach(function (b) { b.addEventListener("click", function () { setTimeout(show, 0); }); });
    show();
  })();
})();

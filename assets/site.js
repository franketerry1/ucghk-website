/* UCG Hong Kong — site behaviour: language switch, menu, step-throughs, course progress. */
(function () {
  "use strict";
  var KEY_LANG = "ucghk-lang", KEY_COURSE = "ucghk-course-v1";
  var root = document.documentElement;
  var ASSETS = (document.currentScript && document.currentScript.src || "").replace(/site(\.hans)?\.js(\?.*)?$/, "");
  function isZh() { return root.getAttribute("data-lang") === "zh"; }
  function both(en, zh) { return '<span class="l-en">' + en + '</span><span class="l-zh" lang="zh-Hant-HK">' + zh + '</span>'; }

  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  /* ---- Language: English, Chinese in Traditional characters (繁), Chinese in Simplified characters (简) ----
     The Chinese is written once, in Traditional. For 简 the same words are shown in Simplified, converted here with the
     table in hans.js, which the build checks against a full conversion of every piece of Chinese on the site.
     A page written in one language only (a Chinese booklet) fixes it with data-pin-lang. */
  var PIN = root.getAttribute("data-pin-lang");
  var HANS = null, HANS_ON = false, hansRe = null, hansWait = null, hansObs = null, hansDone = typeof WeakMap === "function" ? new WeakMap() : null, hansLog = [];
  function hansChars(t) {
    var o = "", T = HANS.table;
    for (var i = 0; i < t.length; i++) { var c = t.charAt(i); o += T[c] || c; }
    return o.replace(/甚么/g, "什么");
  }
  function hansText(t) {
    if (!HANS || !t || !/[\u2e80-\uffef]/.test(t)) return t;
    if (!hansRe) return hansChars(t);
    var out = "", last = 0, m; hansRe.lastIndex = 0;
    while ((m = hansRe.exec(t))) { out += hansChars(t.slice(last, m.index)) + HANS.phrases[m[0]]; last = m.index + m[0].length; if (!m[0].length) hansRe.lastIndex++; }
    return out + hansChars(t.slice(last));
  }
  /* a verse of the 和合本 shown in the reading panel: the whole verse where the build carries it whole */
  function zhTag() { return HANS_ON ? "zh-Hans" : "zh-Hant-HK"; }
  function inScript(t, key) { return HANS_ON && HANS ? (HANS.whole[key] || hansText(t)) : t; }
  var HANS_ATTRS = ["placeholder", "aria-label", "title", "alt"];
  function hansSkip(el) { return !el || !el.closest || !!el.closest("script,style,textarea,[data-keep],.rec-a"); }
  function hansNode(n) {
    if (n.nodeType === 3) {
      if (hansSkip(n.parentNode)) return;
      var v = n.nodeValue; if (hansDone && hansDone.get(n) === v) return;
      var w = hansText(v);
      if (w !== v) { hansLog.push([n, v]); n.nodeValue = w; }
      if (hansDone) hansDone.set(n, w);
    } else if (n.nodeType === 1) {
      if (hansSkip(n)) return;
      var lg = n.getAttribute && n.getAttribute("lang"); if (lg && lg.indexOf("zh-Hant") === 0) { hansLog.push([n, lg, "lang"]); n.setAttribute("lang", "zh-Hans"); }
      HANS_ATTRS.forEach(function (a) { var v = n.getAttribute && n.getAttribute(a); if (v) { var w = hansText(v); if (w !== v) { hansLog.push([n, v, a]); n.setAttribute(a, w); } } });
      if (n.tagName === "A") { var h = n.getAttribute("href") || ""; if (h.indexOf("booklets/tc/") >= 0) { hansLog.push([n, h, "href"]); n.setAttribute("href", h.replace("booklets/tc/", "booklets/sc/")); } }
      for (var c = n.firstChild; c; c = c.nextSibling) hansNode(c);
    }
  }
  function hansApply() {
    if (!HANS_ON || !HANS) return;
    hansNode(document.body);
    var t = document.querySelector('meta[name="title-zh"]'); if (t) document.title = hansText(t.getAttribute("content"));
    root.setAttribute("data-hans-ready", "");
    if (!hansObs && typeof MutationObserver === "function") {
      hansObs = new MutationObserver(function (list) {
        if (!HANS_ON) return;
        list.forEach(function (m) {
          if (m.type === "characterData") hansNode(m.target);
          else if (m.type === "attributes") { if (!hansSkip(m.target)) { var v = m.target.getAttribute(m.attributeName); if (v) { var w = hansText(v); if (w !== v) m.target.setAttribute(m.attributeName, w); } } }
          else [].forEach.call(m.addedNodes, hansNode);
        });
      });
      hansObs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "aria-label"] });
    }
  }
  function hansMode(on) {
    if (on === HANS_ON) { if (on) hansApply(); return; }
    HANS_ON = on;
    if (!on) {          /* back to Traditional: put every changed piece back as it was written */
      if (hansObs) hansObs.takeRecords();
      for (var i = 0; i < hansLog.length; i++) { var e = hansLog[i]; try { if (e[2]) e[0].setAttribute(e[2], e[1]); else e[0].nodeValue = e[1]; } catch (x) {} }          /* in order, so a piece changed twice ends as it was last written */
      hansLog = []; hansDone = typeof WeakMap === "function" ? new WeakMap() : null;
      root.removeAttribute("data-hans-ready");
      return;
    }
    if (HANS) { hansApply(); return; }
    setTimeout(function () { root.setAttribute("data-hans-ready", ""); }, 2500);          /* never leave the page blank if the table cannot load */
    if (hansWait) return;
    hansWait = document.createElement("script"); hansWait.src = ASSETS + "hans.js";
    hansWait.onload = function () {
      HANS = window.UCGHK_HANS || null;
      if (HANS) { var k = Object.keys(HANS.phrases).sort(function (a, b) { return b.length - a.length; }).map(function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }); hansRe = k.length ? new RegExp(k.join("|"), "g") : null; }
      hansApply(); if (reader && reader.redraw) reader.redraw();
    };
    hansWait.onerror = function () { root.setAttribute("data-hans-ready", ""); };
    document.head.appendChild(hansWait);
  }
  /* A whiteboard page holds one deck in each script (data-deck, data-deck-tc, data-deck-sc): show the one for the language. */
  function swapDecks(lang) {
    var k = lang === "en" ? "" : lang === "sc" ? "-sc" : "-tc";
    document.querySelectorAll("[data-deck]").forEach(function (e) {
      var v = e.getAttribute("data-deck" + k) || e.getAttribute("data-deck"), a = e.tagName === "IFRAME" ? "src" : "href";
      if ((e.getAttribute(a) || "").split("#")[0] === v) return;
      if (a === "src") { try { var h = e.contentWindow && e.contentWindow.location.hash; if (h) v += h; } catch (x) {} }          /* same slide, other script */
      e.setAttribute(a, v);
    });
  }
  function setLang(lang) {
    if (lang !== "en" && lang !== "sc") lang = "zh";
    var sc = lang === "sc";
    root.setAttribute("data-lang", lang === "en" ? "en" : "zh");
    if (sc) root.setAttribute("data-script", "hans"); else root.removeAttribute("data-script");
    root.setAttribute("lang", lang === "en" ? "en" : sc ? "zh-Hans" : "zh-Hant-HK");
    document.querySelectorAll(".lang button").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-set-lang") === lang ? "true" : "false");
    });
    var t = document.querySelector('meta[name="title-' + (lang === "en" ? "en" : "zh") + '"]');
    if (t) document.title = t.getAttribute("content");
    if (!PIN) store(KEY_LANG, lang);
    else { var had = store(KEY_LANG); if (had === "zh" || had === "sc") store(KEY_LANG, PIN === "sc" ? "sc" : "zh"); }          /* a Chinese reader's choice of script follows the booklet they opened */
    swapDecks(lang);
    hansMode(sc);
    if (reader && reader.redraw) reader.redraw();
  }
  var reader = null;
  document.querySelectorAll(".lang button").forEach(function (b) {
    b.addEventListener("click", function () { setLang(b.getAttribute("data-set-lang")); });
  });

  /* ---- Mobile menu ---- */
  var menuBtn = document.querySelector(".menu-btn"), nav = document.getElementById("site-nav");
  if (menuBtn && nav) {
    menuBtn.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  /* ---- Step-through (rebuilt from the whiteboards' Back/Next panels) ---- */
  document.querySelectorAll(".stepper").forEach(function (box) {
    var items = box.querySelectorAll(".tests > li");
    if (items.length < 2) return;
    var i = 0, ctrl = box.querySelector(".ctrl");
    var back = ctrl.querySelector(".back"), next = ctrl.querySelector(".next"), count = ctrl.querySelector(".count"), all = ctrl.querySelector(".all");
    function show() {
      items.forEach(function (li, j) { li.classList.toggle("on", j === i); });
      back.disabled = i === 0; next.disabled = i === items.length - 1;
      count.textContent = (i + 1) + " / " + items.length;
    }
    box.classList.add("js");
    back.addEventListener("click", function () { if (i > 0) { i--; show(); } });
    next.addEventListener("click", function () { if (i < items.length - 1) { i++; show(); } });
    all.addEventListener("click", function () {
      var on = box.classList.toggle("show-all");
      all.setAttribute("aria-pressed", on ? "true" : "false");
    });
    show();
  });

  /* ---- On a narrow screen the row of steps scrolls sideways: bring the current step into view ---- */
  document.querySelectorAll(".path-bar").forEach(function (nav) {
    var here = nav.querySelector(".here");
    if (here && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = Math.max(0, here.getBoundingClientRect().left - nav.getBoundingClientRect().left - 12);
  });

  /* ---- Course progress ---- */
  var LESSONS_N = 24;          /* the number of lessons in the course */
  function load() { try { return JSON.parse(store(KEY_COURSE) || "{}") || {}; } catch (e) { return {}; } }
  function save(d) { store(KEY_COURSE, JSON.stringify(d)); }
  var data = load(); data.lessons = data.lessons || {}; data.tests = data.tests || {};

  function paintProgress() {
    var done = Object.keys(data.lessons).filter(function (k) { return +k >= 1 && +k <= LESSONS_N; }).length;
    document.querySelectorAll("[data-progress]").forEach(function (p) {
      var bar = p.querySelector(".bar span"); if (bar) bar.style.width = Math.round(done / LESSONS_N * 100) + "%";
      p.querySelectorAll(".done-n").forEach(function (s) { s.textContent = done; });
    });
    document.querySelectorAll("[data-lesson-row]").forEach(function (li) {
      var n = li.getAttribute("data-lesson-row"), st = li.querySelector(".st");
      if (data.lessons[n]) { li.classList.add("done"); st.innerHTML = '<span class="l-en">Completed</span><span class="l-zh" lang="zh-Hant-HK">已完成</span>'; }
      else if (store("ucghk-part-" + n) !== null) { li.classList.add("going"); st.innerHTML = '<span class="l-en">In progress</span><span class="l-zh" lang="zh-Hant-HK">進行中</span>'; }
    });
    /* The main button takes a returning reader to the first lesson not yet completed. */
    var next = 0, started = done > 0;
    for (var k = 1; k <= LESSONS_N; k++) { if (!data.lessons[k]) { next = k; break; } }
    if (next && store("ucghk-part-" + next) !== null) started = true;
    document.querySelectorAll("[data-continue]").forEach(function (a) {
      if (!started) return;
      if (!next) { a.setAttribute("href", "#unit-1"); a.innerHTML = '<span class="l-en">Review the lessons</span><span class="l-zh" lang="zh-Hant-HK">重溫課程</span>'; return; }
      a.setAttribute("href", "lesson-" + (next < 10 ? "0" : "") + next + ".html");
      a.innerHTML = '<span class="l-en">Continue lesson ' + next + '</span><span class="l-zh" lang="zh-Hant-HK">繼續第' + next + '課</span>';
    });
    var anyPart = false;
    try { for (var q = 0; q < localStorage.length; q++) { if ((localStorage.key(q) || "").indexOf("ucghk-part-") === 0) anyPart = true; } } catch (e) {}
    document.querySelectorAll("[data-reset-progress]").forEach(function (btn) { btn.hidden = !(done > 0 || anyPart || Object.keys(data.tests).length > 0); });
    document.querySelectorAll("[data-test-row]").forEach(function (li) {
      var n = li.getAttribute("data-test-row"), st = li.querySelector(".st"), r = data.tests[n];
      if (r) { li.classList.add("done"); st.textContent = r.score + " / " + r.of; }
    });
  }
  var reset = document.querySelector("[data-reset-progress]");
  if (reset) {
    var armed = false, original = reset.innerHTML;
    reset.addEventListener("click", function () {
      if (!armed) {
        armed = true;
        reset.innerHTML = '<span class="l-en">Click again to clear</span><span class="l-zh" lang="zh-Hant-HK">再按一次以清除</span>';
        setTimeout(function () { armed = false; reset.innerHTML = original; }, 5000);
        return;
      }
      data = { lessons: {}, tests: {} }; save(data);
      try { for (var q = localStorage.length - 1; q >= 0; q--) { var key = localStorage.key(q) || ""; if (key.indexOf("ucghk-part-") === 0 || key.indexOf("ucghk-study-") === 0) localStorage.removeItem(key); } } catch (e) {}
      try { var lp = JSON.parse(localStorage.getItem("ucghk-last") || "null"); if (lp && lp.k === "lesson") localStorage.removeItem("ucghk-last"); } catch (e) {}
      location.reload();
    });
  }

  /* ---- Self-check quizzes and unit tests ---- */
  document.querySelectorAll("form.check").forEach(function (form) {
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var sets = form.querySelectorAll("fieldset"), right = 0, answered = 0;
      sets.forEach(function (fs) {
        var pick = fs.querySelector("input:checked");
        fs.classList.remove("right", "wrong");
        if (!pick) return;
        answered++;
        if (pick.value === fs.getAttribute("data-answer")) { right++; fs.classList.add("right"); } else { fs.classList.add("wrong"); }
      });
      var zh = root.getAttribute("data-lang") === "zh", out = form.querySelector(".result");
      if (answered < sets.length) {
        out.textContent = zh ? "請回答所有問題後再核對。" : "Answer every question, then check again.";
        return;
      }
      out.textContent = (zh ? "答對 " : "") + right + " / " + sets.length + (zh ? " 題" : " correct");
      var kind = form.getAttribute("data-kind"), n = form.getAttribute("data-n");
      if (kind === "lesson") {
        data.lessons[n] = { score: right, of: sets.length, at: Date.now() };
        out.textContent += zh ? "。本課已標記為完成。" : ". This lesson is marked complete.";
      } else if (kind === "test") {
        data.tests[n] = { score: right, of: sets.length, at: Date.now() };
        var pass = right / sets.length >= 0.75;
        out.textContent += zh ? (pass ? "。做得好！" : "。請重溫相關課程，再試一次。") : (pass ? ". Well done." : ". Review the lessons, then try again.");
      }
      save(data); paintProgress();
    });
  });


  /* ---- Reading panel: tap a reference to read the verse, tap a word to see what it means ---- */
  var EN_BOOKS = ["Genesis","Exodus","Leviticus","Numbers","Deuteronomy","Joshua","Judges","Ruth","1 Samuel","2 Samuel","1 Kings","2 Kings","1 Chronicles","2 Chronicles","Ezra","Nehemiah","Esther","Job","Psalm","Proverbs","Ecclesiastes","Song of Solomon","Isaiah","Jeremiah","Lamentations","Ezekiel","Daniel","Hosea","Joel","Amos","Obadiah","Jonah","Micah","Nahum","Habakkuk","Zephaniah","Haggai","Zechariah","Malachi","Matthew","Mark","Luke","John","Acts","Romans","1 Corinthians","2 Corinthians","Galatians","Ephesians","Philippians","Colossians","1 Thessalonians","2 Thessalonians","1 Timothy","2 Timothy","Titus","Philemon","Hebrews","James","1 Peter","2 Peter","1 John","2 John","3 John","Jude","Revelation"];
  var ZH_BOOKS = ["創世記","出埃及記","利未記","民數記","申命記","約書亞記","士師記","路得記","撒母耳記上","撒母耳記下","列王紀上","列王紀下","歷代志上","歷代志下","以斯拉記","尼希米記","以斯帖記","約伯記","詩篇","箴言","傳道書","雅歌","以賽亞書","耶利米書","耶利米哀歌","以西結書","但以理書","何西阿書","約珥書","阿摩司書","俄巴底亞書","約拿書","彌迦書","那鴻書","哈巴谷書","西番雅書","哈該書","撒迦利亞書","瑪拉基書","馬太福音","馬可福音","路加福音","約翰福音","使徒行傳","羅馬書","哥林多前書","哥林多後書","加拉太書","以弗所書","腓立比書","歌羅西書","帖撒羅尼迦前書","帖撒羅尼迦後書","提摩太前書","提摩太後書","提多書","腓利門書","希伯來書","雅各書","彼得前書","彼得後書","約翰一書","約翰二書","約翰三書","猶大書","啟示錄"];
  var ONE_CHAPTER = { "Obadiah": 1, "Philemon": 1, "2 John": 1, "3 John": 1, "Jude": 1 };
  var cache = {};
  /* Opened from a folder on a computer (file:), a page is not allowed to fetch its data files. The copy
     made for that use carries a .js twin of each one, which hands its data over when it is loaded. */
  var FROM_FILE = location.protocol === "file:", waiting = {};
  window.__ucghkData = function (path, data) { if (waiting[path]) { waiting[path](data); delete waiting[path]; } };
  function getJSON(path) {
    if (!cache[path]) cache[path] = FROM_FILE
      ? new Promise(function (ok, fail) {
          waiting[path] = ok;
          var s = document.createElement("script");
          s.src = ASSETS + path.replace(/\.json$/, ".js");
          s.onerror = function () { delete waiting[path]; delete cache[path]; fail(new Error("load")); };
          document.head.appendChild(s);
        })
      : fetch(ASSETS + path).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
    return cache[path];
  }
  function parseRef(ref) {
    var m = /^(.+?)\s(\d+)(?::(.+))?$/.exec(ref.replace(/\u2013/g, "-")); if (!m) return null;
    var book = EN_BOOKS.indexOf(m[1]); if (book < 0) return null;
    var chap = +m[2], list = m[3];
    if (!list) { if (!ONE_CHAPTER[m[1]]) return null; list = m[2]; chap = 1; }
    var verses = [];
    list.split(",").forEach(function (part) {
      var r = part.trim().split("-"), a = +r[0], b = r.length > 1 ? +r[1] : a;
      for (var v = a; v <= b && v - a < 200; v++) verses.push(v);
    });
    return { book: book, chap: chap, verses: verses, rest: m[3] ? chap + ":" + m[3] : m[2] };
  }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  var panel = document.createElement("div");
  panel.className = "reader"; panel.hidden = true;
  panel.setAttribute("role", "dialog"); panel.setAttribute("aria-labelledby", "reader-title");
  panel.innerHTML = '<div class="reader-head"><h2 id="reader-title"></h2><span class="ver"></span>' +
    '<button type="button" class="reader-x" aria-label="Close">×</button></div>' +
    '<div class="reader-body" tabindex="0"></div><div class="reader-foot"></div>';
  document.body.appendChild(panel);
  var rTitle = panel.querySelector("h2"), rVer = panel.querySelector(".ver"), rBody = panel.querySelector(".reader-body"), rFoot = panel.querySelector(".reader-foot");
  var opener = null;
  reader = { redraw: null, other: false };
  function openPanel(from) { opener = from; panel.hidden = false; panel.querySelector(".reader-x").focus({ preventScroll: true }); }
  function closePanel() {
    if (panel.hidden) return;
    panel.hidden = true; reader.redraw = null;
    if (opener && opener.focus) opener.focus({ preventScroll: true });
  }
  panel.querySelector(".reader-x").addEventListener("click", closePanel);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePanel(); });

  function showVerse(ref, from) {
    var p = parseRef(ref); if (!p) return;
    reader.other = false;
    reader.redraw = function () {
      var zh = isZh() !== reader.other, lang = zh ? "cuv" : "kjv";
      rTitle.textContent = (zh ? ZH_BOOKS : EN_BOOKS)[p.book] + " " + (zh ? p.rest.replace(/,\s*/g, "、") : p.rest);
      rVer.textContent = zh ? "和合本" : "King James Version";
      rBody.setAttribute("lang", zh ? zhTag() : "en");
      rBody.innerHTML = '<p class="reader-wait">…</p>';
      rFoot.innerHTML = '<button type="button" class="reader-swap">' + (zh ? "Read it in English (King James Version)" : "用中文讀（和合本）") + "</button>";
      rFoot.querySelector("button").addEventListener("click", function () { reader.other = !reader.other; reader.redraw(); });
      var num = ("0" + (p.book + 1)).slice(-2);
      getJSON("bible/" + lang + "/" + num + ".json").then(function (bookData) {
        var ch = bookData[p.chap - 1] || [], html = "";
        p.verses.forEach(function (v) { if (ch[v - 1]) html += "<p" + (zh && HANS_ON ? " data-keep" : "") + ">" + (p.verses.length > 1 ? "<sup>" + v + "</sup> " : "") + esc(zh ? inScript(ch[v - 1], (p.book + 1) + "." + p.chap + "." + v) : ch[v - 1]) + "</p>"; });
        rBody.innerHTML = html || '<p class="reader-wait">' + (zh ? "找不到這段經文，請用你的聖經查閱。" : "This passage could not be found. Please look it up in your Bible.") + "</p>";
        rBody.scrollTop = 0;
      }).catch(function () {
        rBody.innerHTML = '<p class="reader-wait">' + (zh ? "暫時未能載入經文，請用你的聖經查閱。" : "The verse could not be loaded just now. Please look it up in your Bible.") + "</p>";
      });
    };
    reader.redraw(); openPanel(from);
  }
  function showTerm(key, from) {
    getJSON("glossary.json").then(function (g) {
      var t = g[key]; if (!t) return;
      reader.redraw = function () {
        var zh = isZh(), d = t[zh ? "zh" : "en"];
        rTitle.textContent = d[0]; rVer.textContent = zh ? "詞彙" : "What it means";
        rBody.setAttribute("lang", zh ? zhTag() : "en");
        rBody.innerHTML = '<p class="reader-def">' + esc(d[1]) + "</p>";
        rFoot.innerHTML = '<a href="' + ASSETS + "../glossary.html#" + key + '">' + (zh ? "查看全部詞彙" : "All the words explained") + "</a>";
      };
      reader.redraw(); openPanel(from);
    }).catch(function () {});
  }
  function tapTarget(el) {
    return el && el.closest ? el.closest(".ref[data-ref], .term[data-term]") : null;
  }
  function activate(el) {
    if (el.hasAttribute("data-ref")) showVerse(el.getAttribute("data-ref"), el); else showTerm(el.getAttribute("data-term"), el);
  }
  document.addEventListener("click", function (e) {
    var el = tapTarget(e.target);
    if (el) { e.preventDefault(); activate(el); return; }
    if (!panel.hidden && !panel.contains(e.target)) closePanel();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    var el = tapTarget(e.target);
    if (el && el === e.target) { e.preventDefault(); activate(el); }
  });

  /* ---- A link that points at a question (or anything inside a closed section) opens it ---- */
  function openTarget() {
    var id = decodeURIComponent((location.hash || "").slice(1)); if (!id) return;
    var el = document.getElementById(id); if (!el) return;
    var d = el.closest("details"); if (d) d.open = true;
    var part = el.closest(".part"); if (part && part._show) part._show();
    setTimeout(function () { el.scrollIntoView(); }, 0);
  }
  window.addEventListener("hashchange", openTarget);

  /* ---- Copy the link to a page (used on each question) ---- */
  document.querySelectorAll("[data-copy-link]").forEach(function (b) {
    b.addEventListener("click", function () {
      var url = new URL(b.getAttribute("data-copy-link"), location.href).href, done = function () {
        var old = b.innerHTML; b.innerHTML = both("Link copied", "已複製連結");
        setTimeout(function () { b.innerHTML = old; }, 2500);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, function () { prompt("", url); });
      else prompt("", url);
    });
  });

  /* ---- Long lessons, one part at a time, with the reader's place remembered ---- */
  document.querySelectorAll(".lesson-text[data-lesson]").forEach(function (art) {
    var parts = [].slice.call(art.querySelectorAll(".part")); if (parts.length < 2) return;
    var KEY = "ucghk-part-" + art.getAttribute("data-lesson"), after = document.querySelector(".after-parts");
    var saved = store(KEY), all = saved === "all", i = all ? 0 : Math.min(parts.length - 1, Math.max(0, parseInt(saved, 10) || 0));
    var bar = document.createElement("div"); bar.className = "part-bar";
    bar.innerHTML = '<button type="button" class="btn back">' + both("Back", "上一部分") + '</button><span class="count"></span>' +
      '<button type="button" class="btn primary next">' + both("Continue", "繼續") + "</button>";
    var toggle = document.createElement("p"); toggle.className = "part-all";
    toggle.innerHTML = '<button type="button" class="linklike"></button>';
    art.parentNode.insertBefore(bar, art.nextSibling); bar.parentNode.insertBefore(toggle, bar.nextSibling);
    var back = bar.querySelector(".back"), next = bar.querySelector(".next"), count = bar.querySelector(".count"), tBtn = toggle.querySelector("button");
    function paint(scroll) {
      art.classList.toggle("in-parts", !all);
      parts.forEach(function (p, j) { p.hidden = !all && j !== i; });
      bar.hidden = all;
      back.disabled = i === 0; next.hidden = i === parts.length - 1;
      count.innerHTML = both("Part " + (i + 1) + " of " + parts.length, "第 " + (i + 1) + " 部分，共 " + parts.length + " 部分");
      tBtn.innerHTML = all ? both("Read the lesson one part at a time", "分段閱讀本課") : both("Show the whole lesson on one page", "在同一頁顯示整課");
      if (after) after.hidden = !all && i !== parts.length - 1;
      store(KEY, all ? "all" : String(i));
      if (scroll) art.scrollIntoView();
    }
    parts.forEach(function (p, j) { p._show = function () { if (!all) { i = j; paint(false); } }; });
    back.addEventListener("click", function () { if (i > 0) { i--; paint(true); } });
    next.addEventListener("click", function () { if (i < parts.length - 1) { i++; paint(true); } });
    tBtn.addEventListener("click", function () { all = !all; paint(false); });
    paint(false);
  });

  /* ---- Search: the whole site, in English and Chinese ---- */
  (function () {
    var buttons = document.querySelectorAll("[data-search]");
    if (!buttons.length || !window.HTMLDialogElement) { buttons.forEach(function (b) { b.hidden = true; }); return; }
    var ROOT = ASSETS.replace(/assets\/$/, ""), index = null, loading = null, dlg = null, input, list, note, opener = null;
    var KIND = { answer: ["Answer", "問答"], start: ["New to the Bible", "聖經入門"], word: ["Word explained", "詞彙解釋"], study: ["In Black and White", "白紙黑字"],
                 lesson: ["Course lesson", "課程"], booklet: ["Booklet on ucg.org", "小冊子（ucg.org）"], page: ["Page", "頁面"] };
    var BOOST = { answer: 1.6, start: 1.4, word: 1.3, study: 1.1, lesson: 1, booklet: .9, page: .7 };
    var STOP = " a am an and are as at be but by can did do does for from has have how i if in is it me my of on or so that the there this to was we were what when where which who why will with would you your about ";
    var OFTEN = ["questions/what-is-the-gospel.html", "questions/is-there-a-god.html", "questions/what-happens-when-you-die.html", "questions/why-was-i-born.html", "questions/who-is-jesus.html", "questions/why-suffering.html"];
    // other words people use for the same thing
    var SAME = { dying: ["die", "death"], died: ["die", "death"], dies: ["die"], dead: ["dead", "die", "death"], death: ["death", "die", "dead"], afterlife: ["afterlife", "death", "heaven"],
      devil: ["devil", "satan"], satan: ["satan", "devil"], demons: ["demon", "satan"], saturday: ["saturday", "sabbath"], sunday: ["sunday", "sabbath"],
      baptised: ["bapti"], baptized: ["bapti"], baptise: ["bapti"], baptize: ["bapti"], baptism: ["bapti"], saved: ["saved", "salvation"], salvation: ["salvation", "saved"],
      praying: ["pray"], prayer: ["pray"], prayers: ["pray"], christmas: ["christmas", "festival"], easter: ["easter"], ghosts: ["ghost"], ancestors: ["ancestor"],
      honouring: ["honour", "honor"], honoring: ["honour", "honor"], honor: ["honor", "honour"], honour: ["honour", "honor"], saviour: ["saviour", "savior"], savior: ["savior", "saviour"],
      tithing: ["tithe"], tithes: ["tithe"], churches: ["church"], commandments: ["commandment"], sins: ["sin"], angels: ["angel"], prophecies: ["prophec"], prophecy: ["prophec"] };
    function stem(w) {
      if (SAME[w]) return SAME[w];
      if (w.length > 5 && /ies$/.test(w)) return [w.slice(0, -3)];
      if (w.length > 5 && /ing$/.test(w)) return [w.slice(0, -3)];
      if (w.length > 4 && /es$/.test(w)) return [w.slice(0, -2)];
      if (w.length > 3 && /s$/.test(w) && !/ss$/.test(w)) return [w.slice(0, -1)];
      return [w];
    }
    function has(text, s) { return new RegExp("(^|[^a-z])" + s.replace(/[^a-z']/g, "")).test(text); }
    function search(q) {
      q = q.trim().toLowerCase();
      var cjk = (q.match(/[\u3400-\u9fff]+/g) || []), words = (q.match(/[a-z][a-z'’]*/g) || []);
      var keep = words.filter(function (w) { return STOP.indexOf(" " + w + " ") < 0; });
      if (!keep.length) keep = words;
      var groups = keep.map(stem), out = [];
      index.forEach(function (e) {
        var score = 0, hit = 0, t = e.t.toLowerCase();
        groups.forEach(function (alts) {
          var best = 0;
          alts.forEach(function (s) {
            if (!s) return;
            var inT = has(t, s), inG = has(e.g, s);
            var v = inT ? 10 : inG ? 8 : has(e.h.toLowerCase(), s) ? 4 : has(e.d.toLowerCase(), s) ? 3 : has(e.w, s) ? 1 : 0;
            if (inT && inG) v += 3;
            if (v > best) best = v;
          });
          if (best) { hit++; score += best; }
        });
        cjk.forEach(function (c) {
          var ez = e.z, ec = e.c;
          if (HANS_ON && HANS) { ez = e._z || (e._z = hansText(e.z)); ec = e._c || (e._c = hansText(e.c)); c = hansText(c); }
          var v = ez.indexOf(c) >= 0 ? 12 : ec.indexOf(c) >= 0 ? 5 : 0;
          if (!v && c.length > 2) {              // part of a longer phrase: count the pairs of characters found
            var n = 0; for (var i = 0; i < c.length - 1; i++) if (ec.indexOf(c.substr(i, 2)) >= 0) n++;
            if (n >= Math.ceil((c.length - 1) * .6)) v = 2 + n;
          }
          if (v) { hit++; score += v; }
        });
        if (!hit) return;
        if (keep.length > 1 && t.indexOf(keep.join(" ")) >= 0) score += 12;
        out.push({ e: e, hit: hit, score: score * (BOOST[e.k] || 1) });
      });
      // a page that has every word ranks well above one that has only some of them
      var need = Math.max(1, groups.length + cjk.length);
      out.forEach(function (r) { r.score *= .35 + .65 * Math.min(1, r.hit / need); });
      out.sort(function (a, b) { return b.score - a.score; });
      var floor = out.length ? Math.max(1.5, out[0].score * .12) : 0;
      return out.filter(function (r, i) { return i < 3 || r.score >= floor; }).slice(0, 12).map(function (r) { return r.e; });
    }
    var SHORT = { jn: "John", mt: "Matthew", matt: "Matthew", mk: "Mark", lk: "Luke", ps: "Psalm", psalms: "Psalm", pss: "Psalm", jas: "James", phm: "Philemon", phil: "Philippians",
      songofsongs: "Song of Solomon", song: "Song of Solomon", canticles: "Song of Solomon", revelations: "Revelation", ecc: "Ecclesiastes", eccl: "Ecclesiastes", gen: "Genesis", ex: "Exodus", exod: "Exodus", deut: "Deuteronomy", dt: "Deuteronomy" };
    function findRef(q) {   // "John 3:16", "1 cor 13:4-7", "II Tim. 3:16", "約翰福音 3:16", "約翰福音3章16節" -> "John 3:16"
      q = q.trim().replace(/[\u2013\u2014]/g, "-").replace(/\uff1a/g, ":");
      var m = /^(.+?)\s*(\d+)\s*(?:[:章]\s*(\d+)(?:\s*[-至]\s*(\d+))?\s*節?)\s*$/.exec(q); if (!m) return null;
      var name = m[1].trim().replace(/\.$/, ""), i = ZH_BOOKS.indexOf(name);
      if (i < 0) {
        var n = name.toLowerCase().replace(/^(iii|3rd|third)\s*/, "3").replace(/^(ii|2nd|second)\s*/, "2").replace(/^(i|1st|first)\s+/, "1").replace(/[^a-z0-9]/g, "");
        if (n.length < 2) return null;
        var full = SHORT[n], d = /^[1-3]/.test(n) ? n.charAt(0) : "";
        if (!full && d && SHORT[n.slice(1)]) full = d + " " + SHORT[n.slice(1)];
        if (full) i = EN_BOOKS.indexOf(full);
        else for (var k = 0; k < EN_BOOKS.length; k++) if (EN_BOOKS[k].toLowerCase().replace(/[^a-z0-9]/g, "").indexOf(n) === 0) { i = k; break; }
      }
      if (i < 0) return null;
      return EN_BOOKS[i] + " " + m[2] + ":" + m[3] + (m[4] ? "-" + m[4] : "");
    }
    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
    function row(e) {
      var zh = isZh(), ext = /^https?:/.test(e.u), k = KIND[e.k] || KIND.page;
      return '<li><a class="sr" href="' + esc(ext ? e.u : ROOT + e.u) + '"' + (ext ? ' rel="noopener"' : "") + '><span class="sr-k sr-' + e.k + '">' + k[zh ? 1 : 0] + "</span>" +
        '<span class="sr-t">' + esc(zh && e.z ? e.z : e.t) + "</span>" + ((zh && e.y) || e.d ? '<span class="sr-d">' + esc(zh && e.y ? e.y : e.d) + "</span>" : "") + "</a></li>";
    }
    function draw() {
      if (!index) { note.textContent = isZh() ? "載入中……" : "Loading…"; list.innerHTML = ""; return; }
      var q = input.value, zh = isZh();
      if (!q.trim()) {
        note.textContent = zh ? "人們常問：" : "People often ask:";
        list.innerHTML = OFTEN.map(function (u) { return index.filter(function (e) { return e.u === u; })[0]; }).filter(Boolean).map(row).join("");
        return;
      }
      var ref = findRef(q);
      if (ref) {
        var p = parseRef(ref), shown = zh ? ZH_BOOKS[p.book] + " " + p.rest : ref;
        note.textContent = zh ? "聖經經文" : "Bible verse";
        list.innerHTML = '<li><button type="button" class="sr sr-read" data-read="' + esc(ref) + '"><span class="sr-k">' + (zh ? "經文" : "Verse") + '</span><span class="sr-t">' +
          (zh ? "閱讀 " : "Read ") + esc(shown) + '</span><span class="sr-d">' + (zh ? "在本頁打開這節經文。" : "Opens the verse here, without leaving this page.") + "</span></button></li>";
        return;
      }
      var res = search(q);
      if (res.length) { note.textContent = zh ? "找到 " + res.length + " 項結果" : res.length + (res.length === 1 ? " result" : " results"); list.innerHTML = res.map(row).join(""); }
      else {
        note.textContent = zh ? "找不到相關內容。" : "Nothing found for that.";
        list.innerHTML = '<li class="sr-none">' + (zh ? '試試用其他字眼，或<a href="' + ROOT + 'visit.html#ask">向我們發問</a>。也可以瀏覽<a href="' + ROOT + 'questions.html">全部問題</a>。'
          : 'Try other words, or <a href="' + ROOT + 'visit.html#ask">ask us your question</a>. You can also look through <a href="' + ROOT + 'questions.html">all the questions</a>.') + "</li>";
      }
    }
    function build() {
      dlg = document.createElement("dialog");
      dlg.className = "search-dlg";
      dlg.setAttribute("aria-label", "Search");
      dlg.innerHTML = '<form class="search-form" role="search" method="dialog"><label class="sr-only" for="site-search">' + both("Search this site", "搜尋本網站") + "</label>" +
        '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5 21 21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
        '<input id="site-search" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">' +
        '<button type="button" class="search-x">' + both("Close", "關閉") + "</button></form>" +
        '<p class="search-note" aria-live="polite"></p><ul class="search-list"></ul>';
      document.body.appendChild(dlg);
      input = dlg.querySelector("input"); list = dlg.querySelector(".search-list"); note = dlg.querySelector(".search-note");
      input.addEventListener("input", draw);
      dlg.querySelector("form").addEventListener("submit", function (ev) {
        ev.preventDefault();
        var first = list.querySelector(".sr"); if (!first || !input.value.trim()) return;
        if (first.href) location.href = first.href; else first.click();
      });
      list.addEventListener("click", function (ev) {
        var b = ev.target.closest && ev.target.closest("[data-read]"); if (!b) return;
        var ref = b.getAttribute("data-read"), from = opener;
        dlg.close();
        setTimeout(function () { showVerse(ref, from); }, 0);
      });
      dlg.querySelector(".search-x").addEventListener("click", function () { dlg.close(); });
      dlg.addEventListener("click", function (ev) { if (ev.target === dlg) dlg.close(); });
      dlg.addEventListener("close", function () { root.classList.remove("search-open"); if (opener) opener.focus(); });
    }
    function open(from) {
      if (!dlg) build();
      opener = from || null;
      input.placeholder = isZh() ? "輸入問題、詞語或經文" : "Type a question, a word or a verse";
      if (!dlg.open) dlg.showModal();
      root.classList.add("search-open");
      input.focus(); input.select();
      draw();
      if (!index && !loading) {
        loading = getJSON("search.json")
          .then(function (d) { index = d; draw(); })
          .catch(function () { loading = null; note.textContent = isZh() ? "搜尋暫時無法使用，請稍後再試。" : "Search could not load. Please try again."; });
      }
    }
    buttons.forEach(function (b) { b.addEventListener("click", function () { open(b); }); });
    document.addEventListener("keydown", function (ev) {
      if (ev.key !== "/" || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      var a = document.activeElement, tag = a && a.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (a && a.isContentEditable)) return;
      ev.preventDefault(); open(null);
    });
  })();

  /* ---- Where the reader left off: kept on this device only, never sent anywhere ---- */
  var KEY_LAST = "ucghk-last";
  function jget(k, d) { try { return JSON.parse(store(k) || "null") || d; } catch (e) { return d; } }
  function drop(k) { try { localStorage.removeItem(k); } catch (e) {} }

  /* A Chinese booklet: remember the chapter and how far down it the reader was. */
  (function () {
    var bk = document.querySelector("[data-bk]"); if (!bk) return;
    var slug = bk.getAttribute("data-bk"), KEY = "ucghk-bk-" + slug, total = +bk.getAttribute("data-bk-n") || 0;
    var script = bk.getAttribute("data-bk-script"), chap = +bk.getAttribute("data-bk-c") || 0;
    var st = jget(KEY, { c: 0, y: 0, done: {} }); st.done = st.done || {}; st.c = Math.floor(+st.c) || 0; st.y = +st.y || 0;
    if (chap) {
      var text = bk.querySelector(".bk-text");
      var span = function () { return Math.max(1, text.offsetHeight - window.innerHeight * 0.5); };
      var top = function () { return text.getBoundingClientRect().top + window.pageYOffset; };
      if (location.hash === "#resume") {
        if (st.c === chap && st.y > 0.03 && st.y < 0.97) window.scrollTo(0, Math.round(top() + st.y * span()));
        try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
      }
      var keep = function () {
        var y = Math.min(1, Math.max(0, (window.pageYOffset - top()) / span()));
        st.c = chap; st.y = y; st.n = total; st.s = script; st.at = Date.now();
        if (text.getBoundingClientRect().bottom <= window.innerHeight + 60) st.done[chap] = 1;
        store(KEY, JSON.stringify(st));
        store(KEY_LAST, JSON.stringify({ k: "booklet", u: "booklets/" + script + "/" + slug + "/" + chap + ".html#resume",
          en: "Booklet: " + bk.getAttribute("data-bk-en") + ", chapter " + chap, zh: "小冊子：《" + bk.getAttribute("data-bk-title") + "》第 " + chap + " 章", at: Date.now() }));
      };
      var wait = null;
      setTimeout(keep, 300);
      window.addEventListener("scroll", function () { if (wait) return; wait = setTimeout(function () { wait = null; keep(); }, 500); }, { passive: true });
      window.addEventListener("pagehide", keep);
      return;
    }
    /* the contents page: offer the place, and show which chapters are read */
    if (!st.c) return;
    var at = st.c, mid = true;          // a chapter read to its end hands on to the next one
    if (st.done[at] && at < total) { at += 1; mid = false; }
    var go = bk.querySelector("[data-bk-go]");
    if (go) {
      var allRead = total && Object.keys(st.done).length >= total;
      if (allRead) { go.textContent = "重讀第 1 章"; }
      else {
        go.setAttribute("href", at + ".html" + (mid ? "#resume" : ""));
        go.textContent = "繼續閱讀：第 " + at + " 章";
        var again = document.createElement("a"); again.className = "bk-again"; again.href = "1.html"; again.textContent = "從頭開始";
        go.parentNode.insertBefore(again, go.nextSibling);
      }
    }
    document.querySelectorAll("[data-bk-row]").forEach(function (li) {
      var i = +li.getAttribute("data-bk-row"), m = li.querySelector(".bk-m");
      if (st.done[i]) { li.classList.add("is-read"); if (m) m.textContent = "已讀"; }
      else if (i === at) { li.classList.add("is-here"); if (m) m.textContent = mid ? "讀到這裡" : "接著讀這一章"; if (mid) li.querySelector("a").setAttribute("href", i + ".html#resume"); }
    });
    var mem = document.querySelector("[data-bk-memory]");
    if (mem) {
      mem.hidden = false;
      mem.querySelector("[data-bk-forget]").addEventListener("click", function () {
        drop(KEY); var last = jget(KEY_LAST, null); if (last && last.k === "booklet" && last.u.indexOf("/" + slug + "/") > 0) drop(KEY_LAST);
        location.reload();
      });
    }
  })();

  /* The Booklets page: a booklet being read in Chinese shows the chapter reached; an English booklet (read on ucg.org,
     where this site cannot follow) shows only that it was opened before. */
  (function () {
    var tiles = document.querySelectorAll(".booklets li[data-slug], .b-start-list li[data-slug]"); if (!tiles.length) return;
    var opened = jget("ucghk-bk-open", {});
    tiles.forEach(function (li) {
      var slug = li.getAttribute("data-slug"), st = jget("ucghk-bk-" + slug, null), zh = li.querySelector("a.l-zh .bs");
      if (st && st.c && zh) {
        var all = st.n && Object.keys(st.done || {}).length >= st.n;
        zh.textContent = all ? "已讀完 · 中文版" : "讀到第 " + (Math.floor(+st.c) || 1) + " 章，共 " + (Math.floor(+st.n) || 1) + " 章";
        li.classList.add(all ? "is-read" : "is-going");
        if (!all && st.s) li.querySelector("a.l-zh").setAttribute("href", "booklets/" + (st.s === "sc" ? "sc" : "tc") + "/" + slug + "/index.html");
      }
      li.querySelectorAll('a[href^="https://www.ucg.org"]').forEach(function (a) {
        if (opened[slug]) {
          var s = document.createElement("span"); s.className = "bs bo"; s.innerHTML = both("Opened before on this device", "之前在這部裝置開啟過"); a.appendChild(s);
        }
        a.addEventListener("click", function () { var o = jget("ucghk-bk-open", {}); o[slug] = Date.now(); store("ucghk-bk-open", JSON.stringify(o)); });
      });
    });
  })();

  /* Home, the course page and the Booklets page: one line that takes a returning reader back to the place. */
  (function () {
    var bar = document.querySelector("[data-resume]"); if (!bar) return;
    var last = jget(KEY_LAST, null), hid = null;
    try { hid = sessionStorage.getItem("ucghk-resume-hide"); } catch (e) {}
    if (!last || !last.u || hid) return;
    if (!/^(course\/lesson-\d\d\.html#[\w-]{1,40}|booklets\/(tc|sc)\/[a-z0-9-]{1,80}\/\d{1,3}\.html(#resume)?)$/.test(String(last.u))) return;
    bar.innerHTML = '<div class="wrap"><a class="rs-go" href="' + esc(ASSETS + "../" + last.u) + '"><span class="rs-k">' + both("Continue where you left off", "從上次停下的地方繼續") +
      '</span><span class="rs-t">' + both(esc(last.en || ""), esc(last.zh || "")) + '</span></a>' +
      '<button type="button" class="rs-x" aria-label="Hide / 隱藏">×</button></div>';
    bar.hidden = false;
    bar.querySelector(".rs-x").addEventListener("click", function () { bar.hidden = true; try { sessionStorage.setItem("ucghk-resume-hide", "1"); } catch (e) {} });
  })();

  /* ---- iPhone and iPad: Safari deletes a site's saved data after seven days of Safari use without a tap on the site.
          The site opened from its own Home Screen icon is outside that rule, so those readers are shown how to add it. ---- */
  var UA = navigator.userAgent || "";
  var IOS = /iPad|iPhone|iPod/.test(UA) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var APP = navigator.standalone === true || !!(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
  var KEEP_PAGE = document.querySelector("[data-keep-page]");
  function progressKeys() {
    var d = {};
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i) || ""; if (k.indexOf("ucghk-") === 0 && k !== "ucghk-a2hs" && k !== "ucghk-kept") d[k] = localStorage.getItem(k); } } catch (e) {}
    return d;
  }
  function pack(d) { return btoa(unescape(encodeURIComponent(JSON.stringify(d)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  if (KEEP_PAGE && !APP) {
    var framed = false; try { framed = window.top !== window.self; } catch (e) { framed = true; }
    var st = KEEP_PAGE.querySelector("[data-keep-status]"), d = progressKeys(), has = !!(d["ucghk-last"] || d["ucghk-course-v1"] || d["ucghk-notes"]);
    if (!IOS) KEEP_PAGE.querySelector("[data-keep-other]").hidden = false;
    if (framed) KEEP_PAGE.querySelector("[data-keep-framed]").hidden = false;
    if (has) {
      var p = pack(d), short = false;
      if (p.length > 12000) { delete d["ucghk-notes"]; p = pack(d); short = true; }      /* a very long set of notes will not fit in an address */
      try { history.replaceState(null, "", "#p=" + p); } catch (e) {}
      st.innerHTML = short
        ? both("Your lessons and your place in the booklets are ready to go with you. Your notes are too long to carry this way: copy them from the My notes page first.", "你的課程進度和小冊子的閱讀位置已準備好一併帶走。你的筆記太長，無法用這個方法帶走：請先到「我的筆記」頁複製。")
        : both("Your progress so far is ready to go with you.", "你到目前為止的進度已準備好一併帶走。");
      st.hidden = false;
    }
  }
  (function () {
    if (!IOS || APP || KEEP_PAGE) return;
    var path = location.pathname, here = /\/course\/|\/booklets/.test(path) || !!store(KEY_LAST);
    var off = +store("ucghk-a2hs") || 0;
    if (!here || (off && Date.now() - off < 14 * 864e5)) return;
    var card = document.createElement("aside"); card.className = "keep-card"; card.setAttribute("aria-label", "Keep your place / 保留進度");
    card.innerHTML = '<p class="kc-t">' + both("Reading on an iPhone or iPad?", "用 iPhone 或 iPad 閱讀？") + '</p>' +
      '<p class="kc-b">' + both("Safari forgets your place if you do not use this site for a week. Put the site on your Home Screen to keep it.", "如果你一星期沒有使用本網站，Safari 會忘記你的進度。把本網站加到主畫面，就可以保留。") + '</p>' +
      '<p class="kc-a"><a class="btn primary" href="' + esc(ASSETS + "../keep.html") + '">' + both("Show me how", "教我怎樣做") + '</a>' +
      '<button type="button" class="linklike kc-x">' + both("Not now", "暫時不用") + '</button></p>';
    document.body.appendChild(card);
    card.querySelector(".kc-x").addEventListener("click", function () { store("ucghk-a2hs", String(Date.now())); card.remove(); });
  })();
  /* Other browsers keep the data until the reader clears it. Where the browser decides by itself, without asking the reader
     anything (not Firefox, which shows a question), ask it to hold on to this site's data even when the device runs short of space. */
  try { if (store(KEY_LAST) && navigator.storage && navigator.storage.persist && !/Firefox|FxiOS/.test(UA)) navigator.storage.persist(); } catch (e) {}


















  /* ---- Reading settings, for readers who see less well ----
     Text size (up to twice normal), contrast (black on white, or white and yellow on black), wider spacing,
     and the page read aloud. The choices are kept on the device (ucghk-text, ucghk-contrast, ucghk-spacing,
     ucghk-rate) and put on <html> by a line in every page's <head>, so a page opens as chosen, without a jump.
     Read aloud uses the device's own voices: English, Cantonese for 繁 and Mandarin for 简, where it has them. */
  (function () {
    var header = document.querySelector(".site-header .inner"), hdr = document.querySelector(".site-header");
    if (!header) return;
    var TTS = "speechSynthesis" in window && typeof SpeechSynthesisUtterance === "function";
    var navEl = document.getElementById("site-nav");
    var ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M2.5 19 7.5 5h1.6l5 14M4.4 14h7.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M15.5 19l3-8.5h.9l3 8.5M16.6 16h4.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    var SPEAKER = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    // [setting, attribute on <html>, kept as, heading, choices: value, English, Chinese, picture]
    var GROUPS = [
      ["text", "data-text", "ucghk-text", ["Text size", "字體大小"], [
        ["", "Standard", "標準", '<span class="rd-a rd-a0" aria-hidden="true">A</span>'], ["l", "Large", "大", '<span class="rd-a rd-a1" aria-hidden="true">A</span>'],
        ["xl", "Larger", "更大", '<span class="rd-a rd-a2" aria-hidden="true">A</span>'], ["xxl", "Largest", "特大", '<span class="rd-a rd-a3" aria-hidden="true">A</span>']]],
      ["contrast", "data-contrast", "ucghk-contrast", ["Contrast", "對比"], [
        ["", "Standard", "標準", '<span class="rd-hc rd-st" aria-hidden="true"></span>'], ["high", "Black on white", "白底黑字", '<span class="rd-hc rd-bw" aria-hidden="true"></span>'],
        ["dark", "White on black", "黑底白字", '<span class="rd-hc rd-wb" aria-hidden="true"></span>']]],
      ["spacing", "data-spacing", "ucghk-spacing", ["Line and letter spacing", "行距及字距"], [
        ["", "Standard", "標準", '<span class="rd-sp" aria-hidden="true">≡</span>'], ["wide", "Wider", "加寬", '<span class="rd-sp rd-sp-w" aria-hidden="true">≡</span>']]]
    ];
    var RATE = { slow: .75, "": .95, fast: 1.2 };
    function stored(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }
    function keep(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} }

    // the button, always labelled, beside Search
    var btn = document.createElement("button");
    btn.type = "button"; btn.className = "rd-btn"; btn.setAttribute("aria-haspopup", "dialog"); btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-controls", "rd-panel");
    btn.innerHTML = ICON + '<span class="rd-label">' + both("Reading", "閱讀") + '</span>';
    btn.addEventListener("click", function (e) { e.stopPropagation(); panel.hidden ? open() : close(); });
    header.insertBefore(btn, header.querySelector(".lang") || null);

    function group(g) {
      return '<p class="rd-k" id="rd-k-' + g[0] + '">' + both(g[3][0], g[3][1]) + '</p>' +
        '<div class="rd-opts rd-' + g[0] + '" role="group" aria-labelledby="rd-k-' + g[0] + '">' + g[4].map(function (o) {
          return '<button type="button" data-set="' + g[0] + '" data-v="' + o[0] + '">' + o[3] + '<span class="rd-o">' + both(o[1], o[2]) + '</span></button>';
        }).join("") + '</div>';
    }
    var panel = document.createElement("div");
    panel.id = "rd-panel"; panel.className = "rd-panel"; panel.hidden = true;
    panel.setAttribute("role", "dialog"); panel.setAttribute("aria-labelledby", "rd-title");
    panel.innerHTML =
      '<div class="rd-head"><h2 id="rd-title">' + both("Reading settings", "閱讀設定") + '</h2>' +
      '<button type="button" class="rd-x" aria-label="Close / 關閉">&times;</button></div>' +
      GROUPS.map(group).join("") +
      (TTS ? '<p class="rd-k">' + both("Listen", "聆聽") + '</p>' +
        '<button type="button" class="btn primary rd-listen">' + SPEAKER + both("Read this page aloud", "朗讀本頁") + '</button>' +
        '<p class="rd-k rd-k-sm" id="rd-k-rate">' + both("Reading speed", "朗讀速度") + '</p>' +
        '<div class="rd-opts rd-rate" role="group" aria-labelledby="rd-k-rate">' +
          [["slow", "Slower", "較慢"], ["", "Normal", "正常"], ["fast", "Faster", "較快"]].map(function (o) {
            return '<button type="button" data-set="rate" data-v="' + o[0] + '"><span class="rd-o">' + both(o[1], o[2]) + '</span></button>';
          }).join("") + '</div>' +
        '<p class="rd-note">' + both("Uses your device's own voices.", "使用裝置內置的語音：繁體以廣東話朗讀，簡體以普通話朗讀。") + '</p>' : '') +
      '<p class="rd-foot"><button type="button" class="linklike rd-reset">' + both("Back to standard settings", "還原標準設定") + '</button></p>';
    document.body.appendChild(panel);

    function current(set) {
      if (set === "rate") return stored("ucghk-rate");
      for (var i = 0; i < GROUPS.length; i++) if (GROUPS[i][0] === set) return root.getAttribute(GROUPS[i][1]) || "";
      return "";
    }
    function paint() {
      panel.querySelectorAll("[data-set]").forEach(function (b) {
        b.setAttribute("aria-pressed", current(b.getAttribute("data-set")) === b.getAttribute("data-v") ? "true" : "false");
      });
    }
    function choose(set, v) {
      if (set === "rate") keep("ucghk-rate", v);
      GROUPS.forEach(function (g) { if (g[0] === set) { if (v) root.setAttribute(g[1], v); else root.removeAttribute(g[1]); keep(g[2], v); } });
      paint();
    }
    panel.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.hasAttribute("data-set")) choose(b.getAttribute("data-set"), b.getAttribute("data-v"));
      else if (b.classList.contains("rd-reset")) { ["text", "contrast", "spacing", "rate"].forEach(function (s) { choose(s, ""); }); }
      else if (b.classList.contains("rd-x")) close(true);
      else if (b.classList.contains("rd-listen")) { close(); speak.start(false); }
    });
    function open() {
      paint();
      if (navEl && navEl.classList.contains("open")) { navEl.classList.remove("open"); var mb = document.querySelector(".menu-btn"); if (mb) mb.setAttribute("aria-expanded", "false"); }
      hdr.classList.remove("hdr-away");
      panel.style.top = Math.max(8, Math.round(hdr.getBoundingClientRect().bottom) + 8) + "px";
      panel.hidden = false; btn.setAttribute("aria-expanded", "true");
      (panel.querySelector('[aria-pressed="true"]') || panel.querySelector("button")).focus();
    }
    function close(refocus) {
      if (panel.hidden) return;
      panel.hidden = true; btn.setAttribute("aria-expanded", "false");
      if (refocus) btn.focus();
    }
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) close(true); });
    document.addEventListener("click", function (e) { if (!panel.hidden && !panel.contains(e.target)) close(); });

    /* -- The header slides away while the reader scrolls down and comes back when they scroll up: on phones, at the
       larger text sizes, and when the browser is zoomed in, where a fixed header would cover much of the screen -- */
    (function () {
      var last = window.scrollY || 0, away = false;
      function wanted() { return innerWidth <= 700 || innerHeight < 520 || root.hasAttribute("data-text"); }
      function show() { if (away) { hdr.classList.remove("hdr-away"); away = false; } }
      addEventListener("scroll", function () {
        var y = window.scrollY || 0, d = y - last; last = y;
        if (!wanted() || y < hdr.offsetHeight || !panel.hidden || (navEl && navEl.classList.contains("open"))) { show(); return; }
        if (d > 6 && !away) { hdr.classList.add("hdr-away"); away = true; } else if (d < -6) show();
      }, { passive: true });
      hdr.addEventListener("focusin", show);
    })();

    /* -- Read aloud: one paragraph at a time, the paragraph being read marked on the page -- */
    var speak = (function () {
      if (!TTS) return { start: function () {} };
      var synth = window.speechSynthesis, list = [], at = 0, run = 0, playing = false, bar = null;
      var SEL = "h1,h2,h3,h4,h5,p,li,dt,dd,figcaption,td,th,summary";
      try { synth.cancel(); } catch (e) {}
      function lang() { return !isZh() ? "en" : (root.getAttribute("data-script") === "hans" ? "zh-CN" : "zh-HK"); }
      function voice(l) {
        var vs = synth.getVoices() || [], want = l === "en" ? [/^en[-_](GB|HK|AU|US)/i, /^en/i] : l === "zh-HK" ? [/^(zh[-_]HK|yue)/i, /^zh[-_]TW/i, /^zh/i] : [/^(zh[-_]CN|cmn)/i, /^zh[-_]TW/i, /^zh/i];
        for (var i = 0; i < want.length; i++) for (var j = 0; j < vs.length; j++) if (want[i].test(vs[j].lang)) return vs[j];
        return null;
      }
      function blocks() {
        var main = document.getElementById("main") || document.querySelector("main") || document.body;
        return [].slice.call(main.querySelectorAll(SEL)).filter(function (el) {
          if (el.closest('[aria-hidden="true"],[hidden],nav,button,.rd-panel,.tts-bar,.resume-bar,script,style')) return false;
          if (!el.getClientRects().length || el.querySelector(SEL)) return false;
          return /\S/.test(el.innerText || "");
        });
      }
      function pieces(t) {
        t = t.replace(/\s+/g, " ").trim();
        if (t.length < 240) return [t];
        var out = [], cur = "";
        (t.match(/[^.!?;。！？；]+[.!?;。！？；」”"']*\s*/g) || [t]).forEach(function (s) {
          if ((cur + s).length > 240 && cur) { out.push(cur); cur = ""; }
          cur += s;
        });
        if (cur) out.push(cur);
        return out;
      }
      function mark(el) {
        document.querySelectorAll(".tts-now").forEach(function (n) { n.classList.remove("tts-now"); });
        if (!el) return;
        el.classList.add("tts-now");
        var r = el.getBoundingClientRect();
        if (r.top < 90 || r.bottom > innerHeight - 110) el.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      }
      function say(id) {
        if (id !== run) return;
        if (at >= list.length) { stop(); return; }
        var el = list[at], parts = pieces(el.innerText || ""), k = 0, l = lang(), v = voice(l), rate = RATE[stored("ucghk-rate")] || .95;
        mark(el);
        (function next() {
          if (id !== run) return;
          if (k >= parts.length) { at++; say(id); return; }
          var u = new SpeechSynthesisUtterance(parts[k++]);
          u.lang = l; if (v) u.voice = v; u.rate = rate;
          u.onend = function () { next(); };
          u.onerror = function (e) { if (e.error === "interrupted" || e.error === "canceled" || id !== run) return; fail(); };
          synth.speak(u);
        })();
      }
      // speak straight from the tap: iPhones and iPads only let a page start speaking inside the tap itself
      function go() { run++; playing = true; synth.cancel(); paintBar(); say(run); }
      function fail() { run++; playing = false; synth.cancel(); paintBar(true); }
      function pause() { run++; playing = false; synth.cancel(); paintBar(); }
      function stop() { run++; playing = false; synth.cancel(); mark(null); if (bar) { bar.remove(); bar = null; } }
      function step(d) { at = Math.max(0, Math.min(list.length - 1, at + d)); go(); }
      function paintBar(failed) {
        if (!bar) {
          bar = document.createElement("div"); bar.className = "tts-bar"; bar.setAttribute("role", "region"); bar.setAttribute("aria-label", "Read aloud / 朗讀");
          bar.innerHTML = '<span class="tts-t" aria-live="polite"></span>' +
            '<button type="button" class="tts-b" data-tts="back" aria-label="Previous paragraph / 上一段"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 5v14M19 5 9 12l10 7z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></button>' +
            '<button type="button" class="tts-b tts-play" data-tts="play"></button>' +
            '<button type="button" class="tts-b" data-tts="next" aria-label="Next paragraph / 下一段"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M18 5v14M5 5l10 7-10 7z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></button>' +
            '<button type="button" class="tts-b tts-stop" data-tts="stop">' + both("Stop", "停止") + '</button>';
          bar.addEventListener("click", function (e) {
            var b = e.target.closest("[data-tts]"); if (!b) return;
            var a = b.getAttribute("data-tts");
            if (a === "play") playing ? pause() : go(); else if (a === "back") step(-1); else if (a === "next") step(1); else stop();
          });
          document.body.appendChild(bar);
        }
        bar.classList.toggle("tts-failed", !!failed);
        bar.querySelector(".tts-t").innerHTML = failed ? both("Sorry, this device has no voice to read this page aloud.", "抱歉，這部裝置沒有可朗讀本頁的語音。")
          : playing ? both("Reading aloud", "正在朗讀") : both("Paused", "已暫停");
        var p = bar.querySelector(".tts-play");
        p.innerHTML = playing
          ? '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor"/></svg>' + both("Pause", "暫停")
          : '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg>' + both("Play", "繼續");
      }
      // fromTop: the Listen button by the title starts at the title; the one in the settings starts at the part on the screen
      function start(fromTop) {
        list = blocks(); if (!list.length) return;
        at = 0;
        for (var i = 0; i < list.length; i++) { if (fromTop ? list[i].tagName === "H1" : list[i].getBoundingClientRect().bottom > 80) { at = i; break; } }
        go();
        var p = bar && bar.querySelector(".tts-play"); if (p) p.focus();
      }
      document.querySelectorAll("[data-set-lang]").forEach(function (b) { b.addEventListener("click", function () { if (bar) stop(); }); });
      addEventListener("pagehide", function () { try { synth.cancel(); } catch (e) {} });
      return { start: start, stop: stop };
    })();

    // a Listen button under each page's title (not on the home page, which is marked data-no-listen)
    if (TTS) {
      var main = document.getElementById("main") || document.querySelector("main"), h1 = main && !main.hasAttribute("data-no-listen") && main.querySelector("h1");
      if (h1 && !h1.closest("[hidden]")) {
        var lb = document.createElement("button");
        lb.type = "button"; lb.className = "listen-btn";
        lb.innerHTML = SPEAKER + both("Listen to this page", "朗讀本頁");
        lb.addEventListener("click", function () { speak.start(true); });
        h1.insertAdjacentElement("afterend", lb);
      }
    }
  })();
  /* end reading settings */

  var savedLang = store(KEY_LANG);
  var navLang = (navigator.language || "").toLowerCase();
  var initial = PIN || savedLang || (navLang.indexOf("zh") === 0 ? (/^zh-(cn|sg|my|hans)/.test(navLang) ? "sc" : "zh") : "en");
  setLang(initial);
  paintProgress();
  openTarget();
})();

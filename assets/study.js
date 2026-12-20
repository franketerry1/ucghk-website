/* The Bible course, one step at a time.
   A lesson page already holds the whole lesson in order (see content/study.py). This script shows one question at a
   time, keeps the student's place, notes, revealed comments and review answers on this device, and can switch back to
   the whole lesson on one page. It also draws the "My notes" page. Nothing is sent anywhere. */
(function () {
  "use strict";
  function both(en, zh) { return '<span class="l-en">' + en + '</span><span class="l-zh" lang="zh-Hant-HK">' + zh + '</span>'; }
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage is off: the lesson still works for this visit */ } }
  function json(k, fallback) { try { return JSON.parse(get(k) || "null") || fallback; } catch (e) { return fallback; } }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }

  /* ---- notes: one record for the whole course, kept apart from progress so clearing progress never removes them ---- */
  var NKEY = "ucghk-notes";
  function notes() { return json(NKEY, {}); }
  function writeNote(key, text, meta) {
    var d = notes();
    if (String(text).trim()) { meta.t = text; meta.at = Date.now(); d[key] = meta; } else { delete d[key]; }
    set(NKEY, JSON.stringify(d));
  }
  function noteCount() { return Object.keys(notes()).length; }

  /* ---- text size, for the study area ---- */
  var SIZES = ["", "st-large", "st-larger"], size = Math.min(2, Math.max(0, +get("ucghk-text-size") || 0));
  function applySize(box) { SIZES.forEach(function (c) { if (c) box.classList.remove(c); }); if (SIZES[size]) box.classList.add(SIZES[size]); }

  var box = document.getElementById("study");
  if (box && box.getAttribute("data-lesson")) lessonPage(box);
  var np = document.querySelector("[data-notes-page]");
  if (np) notesPage(np);

  /* ================================================================ a lesson */
  function lessonPage(box) {
    var n = box.getAttribute("data-lesson"), KEY = "ucghk-study-" + n, lessonTitle = box.getAttribute("data-title");
    var state = json(KEY, null) || { v: 1, unit: null, step: {}, done: {}, shown: {}, quiz: {}, all: false };
    ["step", "done", "shown", "quiz"].forEach(function (k) { state[k] = state[k] || {}; });
    function save() {
      set(KEY, JSON.stringify(state)); if (started()) set("ucghk-part-" + n, "1");
      /* the one place a returning reader is offered from the home page, the course page and the Booklets page */
      if (state.unit && typeof byId !== "undefined" && byId[state.unit]) {
        var lu = byId[state.unit], part = lu.kind === "study" ? lu.number : "";
        set("ucghk-last", JSON.stringify({ k: "lesson", u: "course/lesson-" + (n < 10 ? "0" : "") + n + ".html#" + state.unit,
          en: "Bible Course: Lesson " + n + (part ? ", Part " + part : ""), zh: "聖經課程：第 " + n + " 課" + (part ? "，第 " + part + " 部分" : ""), at: Date.now() }));
      }
    }
    function started() { return Object.keys(state.done).length > 0 || Object.keys(state.step).some(function (u) { return state.step[u] > 0; }) || !!state.unit; }
    function lessonDone() { var c = json("ucghk-course-v1", {}); return !!(c.lessons && c.lessons[n]); }

    var home = box.querySelector(".st-home"), bar = box.querySelector(".st-bar"), modeP = box.querySelector(".st-mode"), modeBtn = modeP.querySelector("button");
    var units = [].map.call(box.querySelectorAll(".st-unit"), function (el) {
      return { el: el, id: el.id, kind: el.getAttribute("data-kind"), number: el.getAttribute("data-number"),
               label: el.getAttribute("data-label") || el.getAttribute("data-title") || "", labelZh: el.getAttribute("data-label-zh") || el.getAttribute("data-title-zh") || "", steps: [].slice.call(el.querySelectorAll(".st-step")) };
    });
    var byId = {}; units.forEach(function (u, i) { u.i = i; byId[u.id] = u; });
    var parts = units.filter(function (u) { return u.kind === "study"; });
    var cur = { unit: null, step: 0, done: false };

    var nav = document.createElement("nav"); nav.className = "st-nav"; nav.setAttribute("aria-label", "Steps");
    nav.innerHTML = '<button type="button" class="btn st-back"></button><button type="button" class="btn primary st-next"></button>';
    var doneBox = document.createElement("div"); doneBox.className = "st-done"; doneBox.hidden = true;
    box.insertBefore(doneBox, modeP); box.insertBefore(nav, modeP);
    var backBtn = nav.querySelector(".st-back"), nextBtn = nav.querySelector(".st-next");

    function unitName(u) {
      if (u.kind === "study") return both("Part " + u.number, "第" + u.number + "部分");
      if (u.kind === "check") return both("Check yourself", "自我測驗");
      return labelOf(u);
    }
    function labelOf(u) { return u.labelZh ? both(esc(u.label), esc(u.labelZh)) : esc(u.label); }
    function zhNow() { return document.documentElement.getAttribute("data-lang") === "zh"; }
    function inLang(el, name) { return (zhNow() && el.getAttribute(name + "-zh")) || el.getAttribute(name); }          /* a note keeps the language it was written in */
    function hasReview(u) { return u.steps.length && u.steps[u.steps.length - 1].classList.contains("st-review"); }
    function questions(u) { return u.steps.length - (hasReview(u) ? 1 : 0); }

    /* ---- notes ---- */
    var saved = notes(), timers = {};
    each(box.querySelectorAll("textarea[data-note]"), function (ta) {
      var key = ta.getAttribute("data-note");
      if (saved[key]) ta.value = saved[key].t || "";
      ta.addEventListener("input", function () {
        clearTimeout(timers[key]);
        timers[key] = setTimeout(function () {
          writeNote(key, ta.value, { l: +n, lt: inLang(box, "data-title"), p: +ta.getAttribute("data-part"), pt: inLang(ta, "data-part-title"), i: +ta.getAttribute("data-i"), q: inLang(ta, "data-qtext") });
          if (!started()) { state.unit = cur.unit; save(); }
          paintHome();
        }, 400);
      });
    });

    /* ---- comments ---- */
    each(box.querySelectorAll(".st-q"), function (q) {
      var btn = q.querySelector(".st-reveal"), com = q.querySelector(".st-comment"); if (!btn) return;
      btn.addEventListener("click", function () {
        var id = q.getAttribute("data-q"), open = !state.shown[id];
        if (open) state.shown[id] = 1; else delete state.shown[id];
        save(); paintComment(q);
        if (open) com.focus({ preventScroll: true });
      });
      com.setAttribute("tabindex", "-1");
    });
    function paintComment(q) {
      var btn = q.querySelector(".st-reveal"), com = q.querySelector(".st-comment"); if (!btn) return;
      var open = state.all || !!state.shown[q.getAttribute("data-q")];
      com.hidden = !open; btn.hidden = !!state.all;
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.innerHTML = open ? both("Hide the comment", "隱藏註釋") : both("Show the comment", "顯示註釋");
    }

    /* ---- review questions ---- */
    each(box.querySelectorAll(".st-rq"), function (fs) {
      each(fs.querySelectorAll(".st-opt"), function (b) {
        b.addEventListener("click", function () {
          var id = fs.getAttribute("data-r");
          if (typeof state.quiz[id] === "number") return;
          state.quiz[id] = +b.getAttribute("data-i"); save(); paintReview(fs);
        });
      });
      paintReview(fs);
    });
    function paintReview(fs) {
      var chosen = state.quiz[fs.getAttribute("data-r")], answer = +fs.getAttribute("data-answer"), answered = typeof chosen === "number";
      each(fs.querySelectorAll(".st-opt"), function (b) {
        var i = +b.getAttribute("data-i");
        b.classList.toggle("right", answered && i === answer);
        b.classList.toggle("wrong", answered && i === chosen && i !== answer);
        b.querySelector(".st-mark").textContent = answered && i === answer ? "\u2713" : (answered && i === chosen ? "\u2717" : "");
        b.setAttribute("aria-pressed", chosen === i ? "true" : "false");
        if (answered) b.setAttribute("aria-disabled", "true"); else b.removeAttribute("aria-disabled");
      });
      var why = fs.querySelector(".st-why");
      why.hidden = !answered;
      if (answered) {
        var ok = chosen === answer, b = why.querySelector("b");
        b.className = ok ? "right" : "wrong";
        b.innerHTML = ok ? both("Correct.", "答對了。") : both("Not quite.", "不完全對。");
      }
    }

    /* ---- the contents page ---- */
    function paintHome() {
      var doneParts = parts.filter(function (u) { return state.done[u.id]; }).length;
      each(home.querySelectorAll(".st-done-n"), function (s) { s.textContent = doneParts; });
      var meter = home.querySelector(".st-meter i"); if (meter) meter.style.width = (parts.length ? Math.round(doneParts / parts.length * 100) : 0) + "%";
      var finished = lessonDone();
      units.forEach(function (u) {
        var li = home.querySelector('[data-toc="' + u.id + '"]'); if (!li) return;
        var isDone = u.kind === "check" ? finished : !!state.done[u.id];
        var going = !isDone && ((state.step[u.id] | 0) > 0 || state.unit === u.id);
        li.classList.toggle("done", isDone); li.classList.toggle("going", going);
        if (isDone) li.querySelector(".st-num").textContent = "\u2713";
        li.querySelector(".st-status").innerHTML = isDone ? " \u00b7 " + both("Complete", "已完成") : (going ? " \u00b7 " + both("In progress", "進行中") : "");
      });
      var todo = null;
      for (var i = 0; i < units.length; i++) { var u = units[i]; if (!(u.kind === "check" ? finished : state.done[u.id])) { todo = u; break; } }
      var go = home.querySelector(".st-go"), nextLesson = document.querySelector(".pager .next");
      if (todo) {
        go.setAttribute("href", "#" + todo.id);
        go.innerHTML = started() ? both("Continue: ", "繼續：") + unitName(todo) : both("Begin the lesson", "開始本課");
      } else if (nextLesson) {
        go.setAttribute("href", nextLesson.getAttribute("href"));
        go.innerHTML = both("Lesson complete. Go on to the next", "本課已完成，前往下一課");
      }
      var c = noteCount(), row = home.querySelector(".st-notes-n");
      if (row) row.textContent = c ? " (" + c + ")" : "";
    }

    /* ---- showing one thing at a time ---- */
    function paint(focus) {
      var all = !!state.all;
      box.classList.toggle("stepping", !all);
      modeP.hidden = false;
      modeBtn.innerHTML = all ? both("Study one step at a time", "逐步研讀本課") : both("Show the whole lesson on one page", "在同一頁顯示整課");
      each(box.querySelectorAll(".st-q"), paintComment);
      applySize(box);
      if (all) {
        home.hidden = false; bar.hidden = true; nav.hidden = true; doneBox.hidden = true;
        units.forEach(function (u) { u.el.hidden = false; u.steps.forEach(function (s) { s.hidden = false; }); });
        paintHome(); return;
      }
      var u = cur.unit ? byId[cur.unit] : null;
      home.hidden = !!u; bar.hidden = !u; nav.hidden = !u || cur.done; doneBox.hidden = !(u && cur.done);
      units.forEach(function (x) {
        x.el.hidden = x !== u || cur.done;
        x.steps.forEach(function (s, j) { s.hidden = !(x === u && j === cur.step); });
      });
      if (!u) { paintHome(); if (focus) settle(home); return; }
      var count = u.steps.length, where;
      if (u.kind === "study") where = both("Lesson " + n + " \u00b7 Part " + u.number + " of " + parts.length, "第" + n + "課 \u00b7 第" + u.number + "部分（共" + parts.length + "部分）");
      else where = both("Lesson " + n, "第" + n + "課") + " \u00b7 " + unitName(u);
      bar.querySelector(".st-where").innerHTML = where;
      bar.querySelector(".st-progress i").style.width = Math.round((cur.done ? count : cur.step + 1) / count * 100) + "%";
      if (cur.done) { paintDone(u); if (focus) settle(doneBox); return; }
      var last = cur.step === count - 1, nx = units[u.i + 1];
      backBtn.innerHTML = cur.step > 0 ? both("Back", "返回") : both("Contents", "目錄");
      var label;
      if (u.kind === "study") {
        var isReview = hasReview(u) && last;
        if (isReview) label = both("Finish Part " + u.number, "完成第" + u.number + "部分");
        else if (cur.step === questions(u) - 1) label = hasReview(u) ? both("Go to the review", "前往複習") : both("Finish Part " + u.number, "完成第" + u.number + "部分");
        else label = both("Next question", "下一題");
      } else if (u.kind === "check") {
        label = both("Back to the contents", "返回目錄");
      } else {
        label = last ? (nx ? both("Next: ", "下一步：") + unitName(nx) : both("Finish", "完成")) : both("Next", "下一頁");
      }
      nextBtn.innerHTML = label;
      if (focus) settle(u.steps[cur.step]);
    }
    function headerRoom() {      /* the site's header stays at the top of the window: leave room for it */
      var hd = document.querySelector(".site-header"), pos = hd ? getComputedStyle(hd).position : "";
      return (hd && (pos === "sticky" || pos === "fixed") ? hd.offsetHeight : 0) + 12;
    }
    function settle(el) {
      var top = box.getBoundingClientRect().top + window.pageYOffset - headerRoom();
      window.scrollTo(0, Math.max(0, top));
      var h = el.querySelector("h2[tabindex], h3[tabindex]") || el;
      if (!h.hasAttribute("tabindex")) h.setAttribute("tabindex", "-1");
      try { h.focus({ preventScroll: true }); } catch (e) { /* older browsers */ }
    }
    function paintDone(u) {
      var nx = units[u.i + 1], h = '<div class="st-done-mark" aria-hidden="true">\u2713</div><h3 tabindex="-1">' + both("Part " + u.number + " complete", "第" + u.number + "部分已完成") + "</h3>";
      var rqs = u.el.querySelectorAll(".st-rq");
      if (rqs.length) {
        var answered = 0, right = 0;
        each(rqs, function (fs) { var c = state.quiz[fs.getAttribute("data-r")]; if (typeof c === "number") { answered++; if (c === +fs.getAttribute("data-answer")) right++; } });
        h += "<p>" + (answered ? both("You answered " + right + " of " + rqs.length + " review questions correctly.", "複習題答對 " + right + "／" + rqs.length + " 題。")
          : both("You skipped the review. You can come back to it from the contents at any time.", "你略過了複習題，可隨時從目錄返回。")) + "</p>";
      }
      h += '<div class="st-stack">';
      if (nx) h += '<a class="btn primary" href="#' + nx.id + '">' + both("Continue to ", "繼續：") + unitName(nx) + (nx.kind === "study" ? ": " + labelOf(nx) : "") + "</a>";
      h += '<a class="btn" href="notes.html">' + both("My notes", "我的筆記") + '</a><a class="btn" href="#home">' + both("Contents", "目錄") + "</a></div>";
      doneBox.innerHTML = h;
    }

    function open(id, focus) {
      var u = byId[id];
      if (!u) { cur = { unit: null, step: 0, done: false }; paint(focus); return; }
      var idx = Math.min(Math.max(state.step[id] | 0, 0), u.steps.length - 1);
      if (state.done[id] && idx === u.steps.length - 1) idx = 0;       /* coming back to a finished part starts it again */
      cur = { unit: id, step: idx, done: false };
      state.unit = id; state.step[id] = idx; save(); paint(focus);
    }
    function stepTo(idx) { cur.step = idx; cur.done = false; state.step[cur.unit] = idx; save(); paint(true); }

    nextBtn.addEventListener("click", function () {
      var u = byId[cur.unit]; if (!u) return;
      if (cur.step < u.steps.length - 1) { stepTo(cur.step + 1); return; }
      if (u.kind === "check") { location.hash = "home"; return; }
      state.done[u.id] = 1; save();
      var nx = units[u.i + 1];
      if (u.kind === "study") { cur.done = true; paint(true); return; }
      location.hash = nx ? nx.id : "home";
    });
    backBtn.addEventListener("click", function () {
      if (cur.step > 0) stepTo(cur.step - 1); else location.hash = "home";
    });
    modeBtn.addEventListener("click", function () {
      state.all = !state.all; save(); paint(false);
      if (!state.all) route(true); else window.scrollTo(0, Math.max(0, box.getBoundingClientRect().top + window.pageYOffset - headerRoom()));
    });
    bar.querySelector(".st-size").addEventListener("click", function () {
      size = (size + 1) % SIZES.length; set("ucghk-text-size", String(size)); applySize(box);
    });

    function route(focus) {
      var id = decodeURIComponent((location.hash || "").slice(1));
      if (state.all) { paint(false); return; }
      if (byId[id]) open(id, focus);
      else {
        var inside = id && document.getElementById(id), unit = inside && inside.closest ? inside.closest(".st-unit") : null;
        if (unit && byId[unit.id]) {                       /* a link to something inside a part opens that part at that step */
          var u = byId[unit.id], k = u.steps.indexOf(inside.closest(".st-step"));
          state.step[u.id] = k < 0 ? 0 : k; open(u.id, focus);
        } else { cur = { unit: null, step: 0, done: false }; paint(focus && id === "home"); }
      }
    }
    window.addEventListener("hashchange", function () { route(true); });
    /* the quiz at the end marks the lesson complete (site.js); show that on the contents straight away */
    each(box.querySelectorAll("form.check"), function (f) { f.addEventListener("submit", function () { setTimeout(function () { state.done.check = lessonDone() ? 1 : state.done.check; save(); paintHome(); }, 50); }); });
    route(false);
    /* arriving on a link to a part: bring the top of the study into view, clear of the site's header */
    if (cur.unit && !state.all) setTimeout(function () { window.scrollTo(0, Math.max(0, box.getBoundingClientRect().top + window.pageYOffset - headerRoom())); }, 60);
  }

  /* ================================================================ My notes */
  function notesPage(el) {
    var list = el.querySelector(".notes-list"), empty = el.querySelector(".notes-empty"), tools = el.querySelector(".notes-tools"), status = el.querySelector(".notes-status");
    function rows() {
      var d = notes();
      return Object.keys(d).map(function (k) { var x = d[k]; x.key = k; return x; }).sort(function (a, b) { return (a.l - b.l) || (a.p - b.p) || (a.i - b.i); });
    }
    function draw() {
      var r = rows(), h = "", lastL = null, lastP = null;
      empty.hidden = r.length > 0; tools.hidden = r.length === 0;
      r.forEach(function (x, j) {
        if (x.l !== lastL) { h += '<h2><a href="lesson-' + (x.l < 10 ? "0" : "") + x.l + '.html">' + both("Lesson " + x.l, "第" + x.l + "課") + ": " + esc(x.lt || "") + "</a></h2>"; lastL = x.l; lastP = null; }
        if (x.p !== lastP) { h += "<h3>" + both("Part " + x.p, "第" + x.p + "部分") + ": " + esc(x.pt || "") + "</h3>"; lastP = x.p; }
        h += '<div class="notes-item"><p>' + x.i + ". " + esc(x.q || "") + '</p><label class="sr-only" for="note-' + j + '">' + both("Your notes for this question", "你對這道問題的筆記") +
          '</label><textarea id="note-' + j + '" rows="3" data-key="' + esc(x.key) + '"></textarea></div>';
      });
      list.innerHTML = h;
      each(list.querySelectorAll("textarea"), function (ta) {
        var key = ta.getAttribute("data-key"), d = notes()[key];
        ta.value = d ? d.t : "";
        var t;
        ta.addEventListener("input", function () {
          clearTimeout(t);
          t = setTimeout(function () { var all = notes(), x = all[key]; if (x) { x.t = ta.value; x.at = Date.now(); all[key] = x; set(NKEY, JSON.stringify(all)); } }, 400);
        });
      });
    }
    function text() {
      var out = ["Bible Correspondence Course: my notes"], lastL = null, lastP = null;
      rows().forEach(function (x) {
        if (x.l !== lastL) { out.push("", "LESSON " + x.l + ": " + (x.lt || "")); lastL = x.l; lastP = null; }
        if (x.p !== lastP) { out.push("", "Part " + x.p + ": " + (x.pt || "")); lastP = x.p; }
        out.push("", "Q" + x.i + ". " + (x.q || ""), String(x.t).trim());
      });
      return out.join("\n") + "\n";
    }
    var copy = el.querySelector(".notes-copy");
    if (copy) copy.addEventListener("click", function () {
      var t = text(), ok = function () { status.innerHTML = both("Copied. Paste it into an email or a document to keep it.", "已複製。可貼到電郵或文件中保存。"); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, show); else show();
      function show() {
        status.innerHTML = both("Select the text below and copy it.", "請選取以下文字並複製。");
        var ta = document.createElement("textarea"); ta.className = "notes-all"; ta.rows = 12; ta.readOnly = true; ta.value = t;
        var old = el.querySelector(".notes-all"); if (old) old.remove();
        status.parentNode.insertBefore(ta, status.nextSibling); ta.focus(); ta.select();
      }
    });
    draw();
  }
})();

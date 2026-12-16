// Stop Swiping promo page: the app's questionnaire in a phone, and the two demo
// videos in the current language. Answers live only in this page's memory.
(function () {
  "use strict";
  var DATA = window.STOP_SWIPING_QUESTIONS;
  var LANGS = ["nl", "en", "de", "fr"];
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function lang() {
    var l = document.documentElement.lang;
    return LANGS.indexOf(l) === -1 ? "en" : l;
  }
  function t(text) { return text ? (text[lang()] || text.en) : ""; }
  function ui(key) { return t(DATA.ui[key]); }
  function format(template) {
    var args = Array.prototype.slice.call(arguments, 1);
    return template.replace(/\{(\d)\}/g, function (_, i) { return args[i]; });
  }
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  // Keeps a group of headings on one line each, all at the same size: the
  // size the longest of them fits at, never larger than the style's own.
  function fitTogether(nodes) {
    var shown = Array.prototype.filter.call(nodes, function (node) { return node.offsetWidth > 0; });
    shown.forEach(function (node) { node.style.fontSize = ""; });
    var scale = 1;
    shown.forEach(function (node) {
      if (node.scrollWidth > node.clientWidth) scale = Math.min(scale, node.clientWidth / node.scrollWidth);
    });
    if (scale < 1) {
      shown.forEach(function (node) {
        node.style.fontSize = (parseFloat(getComputedStyle(node).fontSize) * scale * 0.98) + "px";
      });
    }
  }

  function lowerFirst(text) { return text.charAt(0).toLocaleLowerCase(lang()) + text.slice(1); }

  // ------------------------------------------------------------ questionnaire

  var app = document.getElementById("q-app");
  if (DATA && app) {
    var screens = [];
    DATA.basics.forEach(function (q) { screens.push({ q: q, section: "basics", kind: q.kind }); });
    DATA.sections.forEach(function (section) {
      section.questions.forEach(function (q) { screens.push({ q: q, section: section.id, kind: "scale" }); });
    });
    var answers = {};
    var index = 0;
    var done = false;

    var answerFor = function (screen) {
      var id = screen.q.id;
      if (!answers[id]) {
        answers[id] = screen.kind === "scale"
          ? { own: null, partner: null, partnerCustom: false, importance: 3 }
          : { own: [], partner: [], max: null, tab: "own" };
      }
      return answers[id];
    };

    var ring = function (fraction) {
      var wrap = el("div", "ring");
      var r = 20, c = 2 * Math.PI * r;
      wrap.innerHTML =
        '<svg viewBox="0 0 46 46" aria-hidden="true"><defs><linearGradient id="ringLight" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="#33cfff"/><stop offset=".55" stop-color="#2952ff"/><stop offset="1" stop-color="#9b4dff"/>' +
        '</linearGradient></defs><circle cx="23" cy="23" r="' + r + '" fill="#090b16" stroke="rgba(255,255,255,.1)" stroke-width="2.6"/>' +
        '<circle cx="23" cy="23" r="' + r + '" fill="none" stroke="url(#ringLight)" stroke-width="2.6" stroke-linecap="round" ' +
        'stroke-dasharray="' + c + '" stroke-dashoffset="' + c * (1 - fraction) + '"/></svg>';
      wrap.appendChild(el("span", "", Math.round(fraction * 100) + "%"));
      return wrap;
    };

    var scaleCard = function (heading, value, low, high, onPick) {
      var card = el("div", "q-card");
      var h = el("h4", "", heading);
      card.appendChild(h);
      var row = el("div", "scale");
      row.setAttribute("role", "radiogroup");
      row.setAttribute("aria-label", heading);
      for (var n = 1; n <= 5; n++) {
        (function (n) {
          var dot = el("button", "dot", String(n));
          dot.type = "button";
          dot.setAttribute("role", "radio");
          dot.setAttribute("aria-checked", value === n ? "true" : "false");
          dot.setAttribute("aria-label", n + (n === 1 ? " · " + low : n === 5 ? " · " + high : ""));
          dot.addEventListener("click", function () { onPick(n); });
          row.appendChild(dot);
        })(n);
      }
      card.appendChild(row);
      var poles = el("div", "poles");
      poles.appendChild(el("span", "", low));
      poles.appendChild(el("span", "", high));
      card.appendChild(poles);
      return card;
    };

    var optionRow = function (label, checked, multi, onPick) {
      var row = el("button", "q-option");
      row.type = "button";
      row.setAttribute("role", multi ? "checkbox" : "radio");
      row.setAttribute("aria-checked", checked ? "true" : "false");
      var tick = el("span", "tick");
      tick.innerHTML = '<svg viewBox="0 0 12 12" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m2.5 6.3 2.3 2.2 4.7-5"/></svg>';
      row.appendChild(el("span", "label", label));
      row.appendChild(tick);
      row.addEventListener("click", onPick);
      return row;
    };

    var toggle = function (list, i, multi) {
      var at = list.indexOf(i);
      if (!multi) return at === -1 ? [i] : list;
      if (at === -1) return list.concat([i]);
      return list.filter(function (x) { return x !== i; });
    };

    var tabs = function (answer, ownSummary, partnerSummary) {
      var bar = el("div", "q-tabs");
      bar.setAttribute("role", "tablist");
      [["own", ui("you"), ownSummary], ["partner", ui("partner"), partnerSummary]].forEach(function (tab) {
        var b = el("button", "q-tab");
        b.type = "button";
        b.setAttribute("role", "tab");
        b.setAttribute("aria-selected", answer.tab === tab[0] ? "true" : "false");
        b.appendChild(el("b", "", tab[1]));
        b.appendChild(el("span", "", tab[2]));
        b.addEventListener("click", function () { answer.tab = tab[0]; render(0); });
        bar.appendChild(b);
      });
      return bar;
    };

    var basicBody = function (screen) {
      var q = screen.q, a = answerFor(screen);
      var list = el("div", "q-list");
      var options = q.options.map(t);
      if (q.kind === "single" || q.kind === "multi") {
        var multi = q.kind === "multi";
        options.forEach(function (label, i) {
          list.appendChild(optionRow(label, a.own.indexOf(i) !== -1, multi, function () {
            a.own = toggle(a.own, i, multi);
            render(0);
          }));
        });
        return list;
      }
      if (q.kind === "limit") {
        var limitLabel = function (i) {
          return i === options.length - 1 ? ui("doesntMatter") : format(ui("atMost"), lowerFirst(options[i]));
        };
        list.appendChild(tabs(a,
          a.own.length ? options[a.own[0]] : ui("notSelected"),
          a.max === null ? ui("notSelected") : limitLabel(a.max)));
        options.forEach(function (label, i) {
          var own = a.tab === "own";
          list.appendChild(optionRow(own ? label : limitLabel(i), own ? a.own[0] === i : a.max === i, false, function () {
            if (own) a.own = [i]; else a.max = i;
            render(0);
          }));
        });
        return list;
      }
      // "pair": the user's own answer and the ones they're open to in a partner.
      var ownMulti = !!q.ownMulti;
      var summary = function (picked, multi) {
        if (!picked.length) return ui("notSelected");
        if (picked.length === 1 || !multi) return options[picked[0]];
        return format(ui("selected"), picked.length);
      };
      list.appendChild(tabs(a, summary(a.own, ownMulti), summary(a.partner, true)));
      options.forEach(function (label, i) {
        var own = a.tab === "own";
        var picked = own ? a.own : a.partner;
        list.appendChild(optionRow(label, picked.indexOf(i) !== -1, own ? ownMulti : true, function () {
          if (own) a.own = toggle(a.own, i, ownMulti); else a.partner = toggle(a.partner, i, true);
          render(0);
        }));
      });
      return list;
    };

    var scaleBody = function (screen) {
      var q = screen.q, a = answerFor(screen);
      var box = el("div", "");
      var low = t(q.low), high = t(q.high);
      box.appendChild(scaleCard(ui("own"), a.own, low, high, function (n) { a.own = n; render(0); }));
      var partnerValue = a.partnerCustom ? a.partner : a.own;
      var partner = scaleCard(ui("ideal"), partnerValue, low, high, function (n) {
        a.partner = n; a.partnerCustom = true; render(0);
      });
      // "Not important" means the question doesn't count: no partner side.
      if (a.importance === 1) partner.classList.add("hidden");
      box.appendChild(partner);
      box.appendChild(scaleCard(ui("importance"), a.importance, ui("notImportant"), ui("veryImportant"), function (n) {
        a.importance = n; render(0);
      }));
      return box;
    };

    var scrollTop = 0;
    var render = function (direction) {
      var oldScroll = app.querySelector(".q-scroll");
      scrollTop = direction === 0 && oldScroll ? oldScroll.scrollTop : 0;
      app.textContent = "";
      var scroll = el("div", "q-scroll");
      var step = el("div", direction === 0 || reduceMotion ? "" : "q-step" + (direction < 0 ? " back" : ""));
      var head = el("div", "q-head");
      var foot = el("div", "q-foot");
      if (done) {
        head.appendChild(el("h3", "q-title", ui("done")));
        head.appendChild(ring(1));
        step.appendChild(head);
        var restart = el("button", "q-continue", ui("restart"));
        restart.type = "button";
        restart.addEventListener("click", function () { answers = {}; index = 0; done = false; render(-1); });
        foot.appendChild(restart);
      } else {
        var screen = screens[index];
        var title = el("h3", "q-title", t(screen.q.title));
        title.id = "q-title";
        head.appendChild(title);
        head.appendChild(ring(index / screens.length));
        step.appendChild(head);
        step.appendChild(el("p", "q-sub", t(screen.q.subtitle)));
        step.appendChild(screen.kind === "scale" ? scaleBody(screen) : basicBody(screen));
        var next = el("button", "q-continue", ui("continue"));
        next.type = "button";
        next.addEventListener("click", function () { go(index + 1); });
        var back = el("button", "q-back", ui("back"));
        back.type = "button";
        back.disabled = index === 0;
        back.addEventListener("click", function () { go(index - 1); });
        foot.appendChild(next);
        foot.appendChild(back);
      }
      scroll.appendChild(step);
      app.appendChild(scroll);
      app.appendChild(foot);
      scroll.scrollTop = scrollTop;
      syncChrome();
      fitTogether(app.querySelectorAll(".q-card h4"));
    };

    var go = function (target) {
      if (target >= screens.length) { done = true; render(1); return; }
      if (target < 0) return;
      var direction = target > index ? 1 : -1;
      index = target;
      done = false;
      render(direction);
    };

    // The section menu above the phone: a button with the current section and
    // question number, opening a list of every section in the ring style.
    var menu = document.getElementById("q-menu");
    var button = document.getElementById("q-section");
    var nameEl = document.getElementById("q-section-name");
    var counter = document.getElementById("q-counter");
    var list = document.getElementById("q-section-list");
    var current = "basics";
    var sectionTitle = function (id) {
      if (id === "basics") return ui("basics");
      for (var i = 0; i < DATA.sections.length; i++) {
        if (DATA.sections[i].id === id) return t(DATA.sections[i].title);
      }
      return "";
    };
    var items = function () { return list ? Array.prototype.slice.call(list.children) : []; };
    var fillPicker = function () {
      if (!list) return;
      list.textContent = "";
      var add = function (id, title, count) {
        var item = el("li", "section-item");
        item.id = "q-section-" + id;
        item.setAttribute("role", "option");
        item.dataset.section = id;
        item.appendChild(el("span", "section-item-name", title));
        item.appendChild(el("span", "section-item-count", String(count)));
        item.addEventListener("click", function () { pick(id); });
        list.appendChild(item);
      };
      add("basics", ui("basics"), DATA.basics.length);
      DATA.sections.forEach(function (section) { add(section.id, t(section.title), section.questions.length); });
    };
    var highlight = function (item) {
      items().forEach(function (other) { other.classList.toggle("active", other === item); });
      if (item) {
        list.setAttribute("aria-activedescendant", item.id);
        item.scrollIntoView({ block: "nearest" });
      }
    };
    var isOpen = function () { return list && !list.hidden; };
    var openMenu = function () {
      if (!list) return;
      list.hidden = false;
      button.setAttribute("aria-expanded", "true");
      highlight(document.getElementById("q-section-" + current));
      list.focus({ preventScroll: true });
    };
    var closeMenu = function (refocus) {
      if (!isOpen()) return;
      list.hidden = true;
      button.setAttribute("aria-expanded", "false");
      if (refocus) button.focus({ preventScroll: true });
    };
    var pick = function (id) {
      closeMenu(true);
      for (var i = 0; i < screens.length; i++) {
        if (screens[i].section === id) { go(i); break; }
      }
    };
    var syncChrome = function () {
      if (!done) current = screens[index].section;
      if (nameEl) nameEl.textContent = sectionTitle(current);
      if (counter) {
        var at = done ? screens.length : index + 1;
        counter.textContent = at + "/" + screens.length;
        counter.setAttribute("aria-label", done ? ui("done") : format(ui("counter"), at, screens.length));
      }
      items().forEach(function (item) {
        item.setAttribute("aria-selected", item.dataset.section === current ? "true" : "false");
      });
      // "What a match sees": only the line for this kind of question stays lit.
      var screen = screens[index];
      var kind = done ? null
        : screen.kind === "scale" ? "scale"
        : (screen.q.id === "religion" || screen.q.id === "partnerGenders") ? "private" : "basics";
      Array.prototype.forEach.call(document.querySelectorAll(".sees [data-kind]"), function (line) {
        var lit = !kind || line.dataset.kind === kind;
        line.classList.toggle("dim", !lit);
        line.classList.toggle("lit", !!kind && lit);
      });
    };
    if (button && list) {
      fillPicker();
      button.addEventListener("click", function () { if (isOpen()) closeMenu(true); else openMenu(); });
      button.addEventListener("keydown", function (event) {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); openMenu(); }
      });
      list.addEventListener("keydown", function (event) {
        var all = items();
        var at = all.indexOf(list.querySelector(".active"));
        if (event.key === "ArrowDown") { event.preventDefault(); highlight(all[Math.min(all.length - 1, at + 1)]); }
        else if (event.key === "ArrowUp") { event.preventDefault(); highlight(all[Math.max(0, at - 1)]); }
        else if (event.key === "Home") { event.preventDefault(); highlight(all[0]); }
        else if (event.key === "End") { event.preventDefault(); highlight(all[all.length - 1]); }
        else if (event.key === "Enter" || event.key === " ") { event.preventDefault(); if (all[at]) pick(all[at].dataset.section); }
        else if (event.key === "Escape") { event.preventDefault(); closeMenu(true); }
        else if (event.key === "Tab") { closeMenu(false); }
      });
      list.addEventListener("mousemove", function (event) {
        var item = event.target.closest && event.target.closest(".section-item");
        if (item && !item.classList.contains("active")) highlight(item);
      });
      document.addEventListener("pointerdown", function (event) {
        if (isOpen() && !menu.contains(event.target)) closeMenu(false);
      });
    }

    render(0);
    new MutationObserver(function () { fillPicker(); render(0); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  }

  // The six differences: every title on one line, all at one size.
  var titles = document.querySelectorAll(".pillar h3");
  var fitTitles = function () { fitTogether(titles); };
  fitTitles();
  new MutationObserver(fitTitles).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  var resizing = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizing);
    resizing = setTimeout(function () {
      fitTitles();
      if (app) fitTogether(app.querySelectorAll(".q-card h4"));
    }, 120);
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTitles);

  // ------------------------------------------------------------ welcome light

  // The looping light stays still for visitors who ask for less motion.
  Array.prototype.forEach.call(document.querySelectorAll("video.light"), function (light) {
    if (reduceMotion) { light.removeAttribute("autoplay"); light.pause(); return; }
    var attempt = light.play();
    if (attempt && attempt.catch) attempt.catch(function () {});
  });

  // ------------------------------------------------------------ demo videos

  var videos = Array.prototype.slice.call(document.querySelectorAll("video[data-demo]"));
  var visible = new Map();
  var userPaused = new Map();
  var held = new Map();          // paused while a detail is open
  var closers = new Map();

  function sourceFor(video, ext) { return "/stop-swiping/videos/" + video.getAttribute("data-demo") + "-" + lang() + "." + ext; }

  function setLanguage(video) {
    var src = sourceFor(video, "mp4");
    if (video.getAttribute("data-src") === src) return;
    if (closers.get(video)) closers.get(video)(false);
    video.setAttribute("data-src", src);
    video.poster = sourceFor(video, "jpg");
    if (video.getAttribute("src")) {
      video.src = src;
      if (visible.get(video) && !userPaused.get(video)) play(video);
    }
  }

  function play(video) {
    if (!video.getAttribute("src")) video.src = video.getAttribute("data-src");
    var attempt = video.play();
    if (attempt && attempt.catch) attempt.catch(function () {});
  }

  // Under each demo, as in the app: "Play from beginning", and pausing below it.
  videos.forEach(function (video) {
    setLanguage(video);
    userPaused.set(video, reduceMotion);
    var way = video.closest(".way");
    var pause = way && way.querySelector(".demo-pause");
    var restart = way && way.querySelector(".demo-restart");
    if (!pause || !restart) return;
    function show() {
      pause.setAttribute("aria-pressed", String(!!userPaused.get(video)));
      // The manual demo rests on its last result: nothing to pause then.
      pause.disabled = video.ended;
    }
    show();
    video.addEventListener("ended", show);
    video.addEventListener("play", show);
    pause.addEventListener("click", function () {
      var paused = !userPaused.get(video);
      userPaused.set(video, paused);
      show();
      if (paused) { video.pause(); return; }
      if (video.ended) return;
      if (closers.get(video)) closers.get(video)(false);
      play(video);
    });
    restart.addEventListener("click", function () {
      if (closers.get(video)) closers.get(video)(false);
      userPaused.set(video, false);
      show();
      if (!video.getAttribute("src")) video.src = video.getAttribute("data-src");
      video.currentTime = 0;
      play(video);
    });
  });

  // The manual demo's results: the card button and the three scores open
  // what the app shows, photographed from the app in the same demo.
  // Places in points of the app's 402 pt wide screen: centre x, centre y, width, height.
  var CROP_TOP = 48;   // points above the video's top edge (tools/record-website-demos.sh)
  var SPOTS = {
    nomatch: { card: [359, 96, 56, 56], together: [201, 300, 200, 112], yours: [84, 451, 150, 104], theirs: [318, 451, 164, 104] },
    match: { card: [359, 96, 56, 56], together: [201, 354, 220, 124], yours: [84, 538, 150, 104], theirs: [318, 538, 164, 104] }
  };
  var manual = document.querySelector('video[data-demo="manual"]');
  var spots = manual && manual.parentNode.querySelector(".hotspots");
  var detail = manual && manual.parentNode.querySelector(".detail");
  if (manual && spots && detail) {
    var image = detail.querySelector("img");
    var closeButton = detail.querySelector(".detail-close");
    var result = null;
    var lastSpot = null;

    var moments = function () {
      try { return JSON.parse(manual.getAttribute("data-moments-" + lang()) || "[]"); } catch (e) { return []; }
    };
    var place = function (which) {
      Array.prototype.forEach.call(spots.querySelectorAll(".hotspot"), function (spot) {
        var r = SPOTS[which][spot.getAttribute("data-detail")];
        spot.style.left = "calc(" + (r[0] - r[2] / 2) + " * var(--pt))";
        spot.style.top = "calc(" + (r[1] - r[3] / 2 - CROP_TOP) + " * var(--pt))";
        spot.style.width = "calc(" + r[2] + " * var(--pt))";
        spot.style.height = "calc(" + r[3] + " * var(--pt))";
      });
    };
    var update = function () {
      var time = manual.currentTime, found = null, spans = moments();
      spans.forEach(function (span, i) {
        // The result settles for a moment before it can be opened.
        if (time >= span[0] + 0.5 && time <= span[1]) found = i === 0 ? "nomatch" : "match";
      });
      // At the end the last result stays on screen.
      if (manual.ended && spans.length) found = spans.length === 1 ? "nomatch" : "match";
      if (!detail.hidden || found === result) return;
      result = found;
      spots.hidden = !found;
      if (found) {
        place(found);
      }
    };
    manual.addEventListener("timeupdate", update);
    manual.addEventListener("seeked", update);
    manual.addEventListener("ended", update);

    var close = function (resume) {
      if (detail.hidden) return;
      detail.hidden = true;
      image.removeAttribute("src");
      held.set(manual, false);
      if (resume !== false && visible.get(manual) && !userPaused.get(manual) && !manual.ended) play(manual);
      if (resume !== false && lastSpot) lastSpot.focus();
    };
    closers.set(manual, close);
    Array.prototype.forEach.call(spots.querySelectorAll(".hotspot"), function (spot) {
      spot.addEventListener("click", function () {
        if (!result) return;
        lastSpot = spot;
        held.set(manual, true);
        manual.pause();
        image.src = "/stop-swiping/videos/details/" + lang() + "/" + result + "-" + spot.getAttribute("data-detail") + ".jpg";
        image.alt = spot.getAttribute("aria-label");
        detail.hidden = false;
        detail.querySelector(".detail-panel").scrollTop = 0;
        closeButton.focus({ preventScroll: true });
      });
    });
    closeButton.addEventListener("click", function () { close(); });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") close();
    });
  }

  if ("IntersectionObserver" in window) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var video = entry.target;
        visible.set(video, entry.isIntersecting);
        if (entry.isIntersecting && !userPaused.get(video) && !held.get(video) && !video.ended) play(video);
        else if (!entry.isIntersecting && !video.paused) video.pause();
      });
    }, { threshold: 0.35 });
    videos.forEach(function (video) { observer.observe(video); });
  }

  new MutationObserver(function () { videos.forEach(setLanguage); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
})();

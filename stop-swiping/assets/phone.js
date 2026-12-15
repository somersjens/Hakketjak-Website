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
    };

    var go = function (target) {
      if (target >= screens.length) { done = true; render(1); return; }
      if (target < 0) return;
      var direction = target > index ? 1 : -1;
      index = target;
      done = false;
      render(direction);
    };

    var chips = document.querySelectorAll("[data-jump]");
    var counter = document.getElementById("q-counter");
    var syncChrome = function () {
      var current = done ? null : screens[index].section;
      Array.prototype.forEach.call(chips, function (chip) {
        chip.setAttribute("aria-current", chip.getAttribute("data-jump") === current ? "true" : "false");
      });
      if (counter) counter.textContent = done ? ui("done") : format(ui("counter"), index + 1, screens.length);
    };
    Array.prototype.forEach.call(chips, function (chip) {
      chip.addEventListener("click", function () {
        var id = chip.getAttribute("data-jump");
        for (var i = 0; i < screens.length; i++) {
          if (screens[i].section === id) { go(i); break; }
        }
        // On a phone the buttons sit below the questionnaire: bring it back into view.
        var phone = document.getElementById("question-phone");
        var box = phone && phone.getBoundingClientRect();
        if (box && (box.top < 0 || box.bottom > window.innerHeight)) {
          phone.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
        }
      });
    });

    render(0);
    new MutationObserver(function () { render(0); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  }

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

  function sourceFor(video, ext) { return "/stop-swiping/videos/" + video.getAttribute("data-demo") + "-" + lang() + "." + ext; }

  function setLanguage(video) {
    var src = sourceFor(video, "mp4");
    if (video.getAttribute("data-src") === src) return;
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

  // The button shows the visitor's choice: playing (pressed) or paused.
  videos.forEach(function (video) {
    setLanguage(video);
    userPaused.set(video, reduceMotion);
    var button = video.closest(".phone").querySelector(".video-toggle");
    if (!button) return;
    button.setAttribute("aria-pressed", String(!userPaused.get(video)));
    button.addEventListener("click", function () {
      var pause = !userPaused.get(video);
      userPaused.set(video, pause);
      button.setAttribute("aria-pressed", String(!pause));
      if (pause) video.pause(); else play(video);
    });
  });

  if ("IntersectionObserver" in window) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var video = entry.target;
        visible.set(video, entry.isIntersecting);
        if (entry.isIntersecting && !userPaused.get(video)) play(video);
        else if (!entry.isIntersecting && !video.paused) video.pause();
      });
    }, { threshold: 0.35 });
    videos.forEach(function (video) { observer.observe(video); });
  }

  new MutationObserver(function () { videos.forEach(setLanguage); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
})();

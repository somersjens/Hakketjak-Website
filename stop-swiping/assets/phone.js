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
    var POP = DATA.population;
    var SVG_NS = "http://www.w3.org/2000/svg";
    // Inside the phone everything is drawn in app points: the screen is 402 pt wide.
    var pt = function (n) { return "calc(" + n + " * var(--pt))"; };
    var ptPx = function () { return app.clientWidth / 402; };
    // Width of a panel's content: the page's 22 pt margins and the panel's 18 pt padding.
    var PANEL = 402 - 44 - 36;
    var THUMB = 24;
    var clamp = function (v, lo, hi) { return Math.min(Math.max(v, lo), hi); };
    var svg = function (tag, attrs) {
      var node = document.createElementNS(SVG_NS, tag);
      Object.keys(attrs || {}).forEach(function (k) { node.setAttribute(k, attrs[k]); });
      return node;
    };
    var uid = 0;

    var screens = [];
    DATA.basics.forEach(function (q) { screens.push({ q: q, section: "basics", kind: q.kind }); });
    DATA.sections.forEach(function (section) {
      section.questions.forEach(function (q) { screens.push({ q: q, section: section.id, kind: "scale" }); });
    });
    // As in the app, the progress card folds into a ring from the languages question on.
    var foldFrom = 0;
    while (foldFrom < screens.length && screens[foldFrom].q.id !== "languages") foldFrom++;
    var answers = {};
    var index = 0;
    var done = false;
    var mounted = [];

    // The visitor's region stands in for the phone's: population figures,
    // school system and units follow it. A region in the browser's languages
    // wins; otherwise the page language's country.
    var region = function () {
      var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""];
      for (var i = 0; i < list.length; i++) {
        var found = /-([A-Za-z]{2})(?:-|$)/.exec(list[i] || "");
        if (found) return found[1].toUpperCase();
      }
      return { nl: "NL", de: "DE", fr: "FR" }[lang()] || null;
    };
    var imperial = function () { return ["US", "GB", "LR", "MM"].indexOf(region()) !== -1; };
    var percentFormat = function (share) {
      var percent = share <= 0 ? 0 : share >= 0.9999 ? 100 : clamp(Math.round(share * 100), 1, 99);
      return new Intl.NumberFormat(lang(), { style: "percent" }).format(percent / 100);
    };
    var numberFormat = function (n) { return new Intl.NumberFormat(lang(), { useGrouping: false }).format(n); };

    // ---------------------------------------------------------- answers

    var today = (function () {
      var now = new Date();
      return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
    })();
    var daysInMonth = function (month, year) { return new Date(year, month, 0).getDate(); };
    var ageOf = function (birth) {
      var age = today.year - birth.year;
      if (today.month < birth.month || (today.month === birth.month && today.day < birth.day)) age -= 1;
      return age;
    };

    var answerFor = function (screen) {
      var id = screen.q.id;
      if (answers[id]) return answers[id];
      var a;
      if (screen.kind === "scale") a = { own: null, partner: null, partnerCustom: false, importance: 3 };
      else if (screen.kind === "birth") a = { date: { year: today.year, month: today.month, day: today.day }, moved: false };
      else if (screen.kind === "ageRange") {
        var age = birthAge();
        var center = age !== null && age >= 18 ? age : 30;
        var lo = clamp(center - 5, 18, 100);
        a = { min: lo, max: clamp(Math.max(lo, center + 5), 18, 100) };
      } else if (screen.kind === "height") a = { cm: 175 };
      else if (screen.kind === "heightRange") a = { min: 50, max: 250 };
      else if (screen.kind === "languages") a = { codes: [lang()] };
      else if (screen.kind === "location") a = { pin: null, km: 50 };
      else if (screen.kind === "pair") {
        a = { own: [], partner: null, tab: "own", system: null };
      } else a = { own: [], max: null, tab: "own" };
      answers[id] = a;
      return a;
    };
    var birthAge = function () {
      var b = answers.dateOfBirth;
      if (!b || !b.moved) return null;
      var d = b.date;
      if (d.day > daysInMonth(d.month, d.year)) return null;
      return ageOf(d);
    };

    // ---------------------------------------------------------- population

    var table = function () { return POP.tables[POP.regions[region()]] || POP.tables.EU27_2020; };
    // Men or women alone when only that gender is chosen; anything else counts both.
    var weights = function () {
      var picked = answers.partnerGenders ? answers.partnerGenders.own : [];
      if (picked.length === 1 && picked[0] === 0) return [1, 0];
      if (picked.length === 1 && picked[0] === 1) return [0, 1];
      return [1, 1];
    };
    var ageCounts = function () {
      var t = table(), w = weights();
      return t.men.map(function (m, i) { return w[0] * m + w[1] * t.women[i]; });
    };
    var ageShare = function (min, max) {
      var counts = ageCounts(), total = 0, kept = 0;
      counts.forEach(function (c, i) {
        var age = 18 + i;
        total += c;
        if (i === counts.length - 1 ? max >= age : (age >= min && age <= max)) kept += c;
      });
      return total ? kept / total : 0;
    };
    var meanHeight = function (means, year) {
      var years = POP.birthYears;
      if (year <= years[0]) return means[0];
      if (year >= years[years.length - 1]) return means[means.length - 1];
      var i = 0;
      while (years[i + 1] <= year) i++;
      return means[i] + (means[i + 1] - means[i]) * (year - years[i]) / (years[i + 1] - years[i]);
    };
    var heightParts = function () {
      var range = answers.partnerAgeRange;
      var middle = range ? (range.min + Math.min(range.max, 70)) / 2 : 35;
      var born = today.year - middle, t = table(), w = weights(), parts = [];
      if (w[0]) parts.push({ w: w[0], mean: meanHeight(t.menHeight, born), sd: 7.0 });
      if (w[1]) parts.push({ w: w[1], mean: meanHeight(t.womenHeight, born), sd: 6.5 });
      return parts;
    };
    // The normal distribution's cumulative share (Abramowitz and Stegun 7.1.26).
    var normalCDF = function (z) {
      var x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x);
      var erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
      return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
    };
    var heightShare = function (min, max) {
      var parts = heightParts(), total = 0, sum = 0;
      parts.forEach(function (p) {
        total += p.w;
        sum += p.w * (normalCDF((max + 0.5 - p.mean) / p.sd) - normalCDF((min - 0.5 - p.mean) / p.sd));
      });
      return total ? sum / total : 0;
    };
    var heightDensity = function (cm) {
      return heightParts().reduce(function (sum, p) {
        var z = (cm - p.mean) / p.sd;
        return sum + p.w * Math.exp(-z * z / 2) / p.sd;
      }, 0);
    };

    // ---------------------------------------------------------- units

    var inchesOf = function (cm) { return Math.round(cm / 2.54); };
    var feetInches = function (cm) { var i = inchesOf(cm); return Math.floor(i / 12) + "′ " + (i % 12) + "″"; };
    var cmText = function (cm) { return numberFormat(cm) + " cm"; };
    var heightText = function (cm) { return imperial() ? feetInches(cm) : cmText(cm); };
    var cmFromInches = function (inches, lo, hi) {
      if (inches <= inchesOf(lo)) return lo;
      if (inches >= inchesOf(hi)) return hi;
      return clamp(Math.round(inches * 2.54), lo, hi);
    };

    // ---------------------------------------------------------- slider scale

    // Values onto the track, as the app's SliderScale: an exponent gives small
    // values more room; a focus gives the usual values 88% of the track.
    var Scale = function (lo, hi, options) {
      this.lo = lo; this.hi = hi;
      this.exponent = (options && options.exponent) || 1;
      var focus = options && options.focus;
      if (focus && focus[0] > lo && focus[1] < hi) {
        var below = focus[0] - lo, above = hi - focus[1], start = 0.12 * below / (below + above);
        this.stops = [[lo, 0], [focus[0], start], [focus[1], start + 0.88], [hi, 1]];
      }
    };
    Scale.prototype.fraction = function (value) {
      var v = clamp(value, this.lo, this.hi);
      if (!this.stops) return Math.pow((v - this.lo) / Math.max(1, this.hi - this.lo), 1 / this.exponent);
      var s = this.stops, i = 0;
      while (i < s.length - 2 && v > s[i + 1][0]) i++;
      return s[i][1] + (s[i + 1][1] - s[i][1]) * (v - s[i][0]) / Math.max(1e-9, s[i + 1][0] - s[i][0]);
    };
    Scale.prototype.continuous = function (fraction) {
      var f = clamp(fraction, 0, 1);
      if (!this.stops) return this.lo + Math.pow(f, this.exponent) * (this.hi - this.lo);
      var s = this.stops, i = 0;
      while (i < s.length - 2 && f > s[i + 1][1]) i++;
      return s[i][0] + (s[i + 1][0] - s[i][0]) * (f - s[i][1]) / Math.max(1e-9, s[i + 1][1] - s[i][1]);
    };
    Scale.prototype.value = function (fraction) { return Math.round(this.continuous(fraction)); };

    // ---------------------------------------------------------- building blocks

    var panel = function (className) { return el("div", "q-panel" + (className ? " " + className : "")); };

    var progressCard = function (fraction) {
      var card = el("div", "q-progress");
      var bar = el("div", "q-progress-bar");
      var fill = el("i", "");
      fill.style.width = (fraction * 100) + "%";
      bar.appendChild(fill);
      card.appendChild(bar);
      card.appendChild(el("span", "", percentFormat(fraction === 0 ? 0 : Math.max(fraction, 0.01))));
      return card;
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

    // Two big numbers with a thin dash, and a line under them.
    var rangeNumbers = function (size) {
      var box = el("div", "q-range-numbers");
      var row = el("div", "q-range-row");
      var lo = el("span", "q-big"), dash = el("span", "q-dash", "–"), hi = el("span", "q-big");
      lo.style.fontSize = hi.style.fontSize = pt(size);
      row.appendChild(lo); row.appendChild(dash); row.appendChild(hi);
      var unit = el("div", "q-unit");
      box.appendChild(row); box.appendChild(unit);
      return { node: box, set: function (a, b, line) { lo.textContent = a; hi.textContent = b; unit.textContent = line; } };
    };

    // The population above a range slider, lit over the chosen range, with
    // that share as a percentage (PoolShareChart).
    var chart = function () {
      var box = el("div", "q-chart");
      var label = el("span", "q-chart-label");
      var plot = svg("svg", { viewBox: "0 0 " + PANEL + " 56", preserveAspectRatio: "none", "aria-hidden": "true" });
      box.appendChild(label);
      box.appendChild(plot);
      var id = "q-chart-" + (++uid);
      var draw = function (spec) {
        var usable = PANEL - THUMB, inset = THUMB / 2;
        var x = function (value) { return inset + spec.scale.fraction(value) * usable; };
        var shape = "", lit, anchor;
        if (spec.bars) {
          var counts = spec.bars, top = Math.max.apply(null, counts) || 1;
          var step = x(spec.first + 1) - x(spec.first), width = Math.max(1, step * 0.62);
          counts.forEach(function (count, i) {
            var h = Math.max(1.5, count / top * 56), cx = x(spec.first + i);
            shape += "M" + (cx - width / 2) + " 56V" + (56 - h + width / 2) + "a" + width / 2 + " " + width / 2 + " 0 0 1 " + width + " 0V56Z";
          });
          var last = spec.first + counts.length - 1;
          var upper = spec.range[1] >= last ? last : spec.range[1], lower = Math.min(spec.range[0], upper);
          lit = [x(lower) - step / 2, x(upper) + step / 2];
          anchor = (lit[0] + lit[1]) / 2;
        } else {
          var samples = 160, points = [], peak = 0, peakX = PANEL / 2;
          for (var s = 0; s <= samples; s++) {
            var value = spec.scale.continuous(s / samples), d = spec.density(value);
            points.push([inset + s / samples * usable, d]);
            if (d > peak) { peak = d; peakX = inset + s / samples * usable; }
          }
          shape = "M" + points[0][0] + " 56";
          points.forEach(function (p) { shape += "L" + p[0].toFixed(2) + " " + (56 - Math.max(1.5, p[1] / (peak || 1) * 56)).toFixed(2); });
          shape += "L" + points[points.length - 1][0] + " 56Z";
          lit = [x(spec.range[0] - 0.5), Math.max(x(spec.range[0] - 0.5), x(spec.range[1] + 0.5))];
          anchor = peakX;
        }
        plot.innerHTML = "";
        var defs = svg("defs");
        var grad = svg("linearGradient", { id: id + "-light", x1: "0", x2: "1", y1: "0", y2: "0" });
        [["0", "#33cfff"], [".5", "#2952ff"], ["1", "#9b4dff"]].forEach(function (stop) {
          grad.appendChild(svg("stop", { offset: stop[0], "stop-color": stop[1] }));
        });
        var clip = svg("clipPath", { id: id + "-shape" });
        clip.appendChild(svg("path", { d: shape }));
        defs.appendChild(grad); defs.appendChild(clip);
        plot.appendChild(defs);
        plot.appendChild(svg("path", { d: shape, fill: "rgba(255,255,255,0.10)" }));
        plot.appendChild(svg("rect", { x: lit[0], y: 0, width: Math.max(0, lit[1] - lit[0]), height: 56,
          fill: "url(#" + id + "-light)", "clip-path": "url(#" + id + "-shape)", class: "q-chart-lit" }));
        label.textContent = percentFormat(spec.share);
        label.style.left = (clamp(anchor, 24, PANEL - 24) / PANEL * 100) + "%";
        box.setAttribute("aria-label", ui("chartLabel") + ": " + label.textContent);
      };
      box.setAttribute("role", "img");
      return { node: box, draw: draw };
    };

    // A track with one or two thumbs (GlowSlider and DualRangeSlider).
    var slider = function (options) {
      var box = el("div", "q-slider");
      var track = el("div", "q-track"), fill = el("div", "q-fill");
      box.appendChild(track); box.appendChild(fill);
      var values = options.values.slice();
      var thumbs = values.map(function (_, i) {
        var thumb = el("span", "q-thumb");
        thumb.tabIndex = 0;
        thumb.setAttribute("role", "slider");
        thumb.setAttribute("aria-label", options.labels[i]);
        thumb.setAttribute("aria-valuemin", options.scale.lo);
        thumb.setAttribute("aria-valuemax", options.scale.hi);
        thumb.addEventListener("keydown", function (event) {
          var delta = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
          if (!delta) return;
          event.preventDefault();
          set(i, values[i] + delta);
        });
        box.appendChild(thumb);
        return thumb;
      });
      var place = function () {
        var f = values.map(function (v) { return options.scale.fraction(v); });
        thumbs.forEach(function (thumb, i) {
          thumb.style.left = "calc(" + f[i] + " * (100% - " + pt(THUMB) + "))";
          thumb.setAttribute("aria-valuenow", values[i]);
          thumb.setAttribute("aria-valuetext", options.describe(values[i]));
        });
        var from = values.length > 1 ? f[0] : 0, to = f[f.length - 1];
        fill.style.left = values.length > 1 ? "calc(" + from + " * (100% - " + pt(THUMB) + ") + " + pt(THUMB / 2) + ")" : pt(THUMB / 2);
        fill.style.width = "max(" + pt(6) + ", calc(" + (to - from) + " * (100% - " + pt(THUMB) + ")))";
      };
      // Thumbs can meet but never cross.
      var set = function (i, value) {
        var next = clamp(value, options.scale.lo, options.scale.hi);
        if (values.length > 1) next = i === 0 ? Math.min(next, values[1]) : Math.max(next, values[0]);
        if (next === values[i]) return;
        values[i] = next;
        place();
        options.onChange(values.slice());
      };
      var active = null, startX = 0;
      var fractionAt = function (clientX) {
        var rect = box.getBoundingClientRect(), thumb = THUMB * ptPx();
        return (clientX - rect.left - thumb / 2) / Math.max(1, rect.width - thumb);
      };
      box.addEventListener("pointerdown", function (event) {
        if (event.button !== 0) return;
        box.setPointerCapture(event.pointerId);
        startX = event.clientX;
        var f = fractionAt(event.clientX);
        if (values.length === 1) active = 0;
        else {
          var d0 = Math.abs(f - options.scale.fraction(values[0])), d1 = Math.abs(f - options.scale.fraction(values[1]));
          active = Math.abs(d0 - d1) < 0.002 ? null : (d0 < d1 ? 0 : 1);
        }
        box.classList.add("dragging");
        if (active !== null) { thumbs[active].classList.add("active"); set(active, options.scale.value(f)); }
        event.preventDefault();
      });
      box.addEventListener("pointermove", function (event) {
        if (!box.classList.contains("dragging")) return;
        if (active === null) {
          // Stacked thumbs: the first movement decides which one moves.
          if (Math.abs(event.clientX - startX) < 3) return;
          active = event.clientX < startX ? 0 : 1;
          thumbs[active].classList.add("active");
        }
        set(active, options.scale.value(fractionAt(event.clientX)));
      });
      var end = function () {
        box.classList.remove("dragging");
        thumbs.forEach(function (thumb) { thumb.classList.remove("active"); });
        active = null;
      };
      box.addEventListener("pointerup", end);
      box.addEventListener("pointercancel", end);
      place();
      return box;
    };

    var boundLabels = function (low, high) {
      var row = el("div", "q-bounds");
      row.setAttribute("aria-hidden", "true");
      row.appendChild(el("span", "", low));
      row.appendChild(el("span", "", high));
      return row;
    };

    // A sheet sliding up inside the phone, as the app's language and country choices.
    var sheet = null;
    var closeSheet = function () {
      if (!sheet) return;
      var old = sheet;
      sheet = null;
      old.classList.add("closing");
      setTimeout(function () { old.remove(); }, reduceMotion ? 0 : 220);
    };
    var openSheet = function (title, fill) {
      closeSheet();
      var layer = el("div", "q-sheet-layer");
      var box = el("div", "q-sheet");
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-modal", "true");
      box.setAttribute("aria-label", title);
      var head = el("div", "q-sheet-head");
      head.appendChild(el("h4", "", title));
      var close = el("button", "q-sheet-close");
      close.type = "button";
      close.setAttribute("aria-label", ui("close"));
      close.addEventListener("click", closeSheet);
      head.appendChild(close);
      box.appendChild(head);
      var body = el("div", "q-sheet-body");
      box.appendChild(body);
      layer.appendChild(box);
      layer.addEventListener("click", function (event) { if (event.target === layer) closeSheet(); });
      layer.addEventListener("keydown", function (event) { if (event.key === "Escape") { event.stopPropagation(); closeSheet(); } });
      app.appendChild(layer);
      sheet = layer;
      fill(body);
      box.tabIndex = -1;
      box.focus({ preventScroll: true });
    };

    // ---------------------------------------------------------- date of birth

    // A scrolling wheel that snaps to whole rows (WheelPicker).
    var ROW = 42;
    var wheel = function (count, selected, label, isEnabled, onChange) {
      var box = el("div", "q-wheel");
      box.tabIndex = 0;
      box.setAttribute("role", "listbox");
      var rows = [];
      for (var i = 0; i < count; i++) {
        (function (i) {
          var row = el("div", "q-wheel-row", label(i));
          row.setAttribute("role", "option");
          row.addEventListener("click", function () { scrollTo(i, true); });
          rows.push(row);
          box.appendChild(row);
        })(i);
      }
      var current = selected;
      var paint = function () {
        var at = box.scrollTop / (ROW * ptPx());
        rows.forEach(function (row, i) {
          var d = Math.min(2.4, Math.abs(i - at));
          row.style.opacity = isEnabled(i) ? String(1 - d * 0.36) : String(Math.max(0.1, 0.36 - d * 0.12));
          row.style.transform = "scale(" + (1 - d * 0.05) + ")";
          row.setAttribute("aria-selected", i === current ? "true" : "false");
        });
      };
      var scrollTo = function (i, smooth) {
        box.scrollTo({ top: i * ROW * ptPx(), behavior: smooth && !reduceMotion ? "smooth" : "auto" });
      };
      var frame = null;
      box.addEventListener("scroll", function () {
        if (frame) return;
        frame = requestAnimationFrame(function () {
          frame = null;
          var i = clamp(Math.round(box.scrollTop / (ROW * ptPx())), 0, count - 1);
          if (i !== current) { current = i; onChange(i); }
          paint();
        });
      });
      box.addEventListener("keydown", function (event) {
        var delta = { ArrowUp: -1, ArrowDown: 1 }[event.key];
        if (!delta) return;
        event.preventDefault();
        scrollTo(clamp(current + delta, 0, count - 1), true);
      });
      mounted.push(function () { scrollTo(selected, false); paint(); });
      return { node: box, repaint: paint };
    };

    var birthBody = function (screen) {
      var a = answerFor(screen);
      var box = el("div", "q-birth");
      var surface = panel("q-wheels");
      var titles = el("div", "q-wheel-titles");
      titles.setAttribute("aria-hidden", "true");
      ["day", "month", "year"].forEach(function (key) { titles.appendChild(el("span", "", ui(key).toLocaleUpperCase(lang()))); });
      surface.appendChild(titles);
      var stage = el("div", "q-wheel-stage");
      stage.appendChild(el("div", "q-wheel-selection"));
      var monthName = function (m) {
        return new Intl.DateTimeFormat(lang(), { month: "long" }).format(new Date(2001, m - 1, 15));
      };
      var firstYear = today.year - 110;
      var status = el("div", "q-birth-status");
      status.setAttribute("aria-live", "polite");
      var dayWheel;
      var update = function () {
        var d = a.date, days = daysInMonth(d.month, d.year);
        if (dayWheel) dayWheel.repaint();
        status.textContent = "";
        if (!a.moved) return;
        var isToday = d.year === today.year && d.month === today.month && d.day === today.day;
        if (d.day > days) {
          status.appendChild(el("p", "q-feedback", format(ui("nonexistent"), monthName(d.month), d.year, days)));
        } else if (!isToday && (d.year > today.year || (d.year === today.year && (d.month > today.month ||
            (d.month === today.month && d.day > today.day))))) {
          status.appendChild(el("p", "q-feedback", ui("future")));
        } else if (!isToday) {
          var age = ageOf(d), readout = el("p", "q-age");
          readout.appendChild(el("b", "", numberFormat(age)));
          readout.appendChild(el("span", "", ui(age === 1 ? "yearOld" : "yearsOld")));
          status.appendChild(readout);
        }
      };
      var change = function (field, value) {
        a.date[field] = value;
        a.moved = true;
        update();
      };
      dayWheel = wheel(31, a.date.day - 1, function (i) { return String(i + 1); },
        function (i) { return i + 1 <= daysInMonth(a.date.month, a.date.year); },
        function (i) { change("day", i + 1); });
      var monthWheel = wheel(12, a.date.month - 1, function (i) { return monthName(i + 1); },
        function () { return true; }, function (i) { change("month", i + 1); });
      var yearWheel = wheel(111, a.date.year - firstYear, function (i) { return String(firstYear + i); },
        function () { return true; }, function (i) { change("year", firstYear + i); });
      dayWheel.node.setAttribute("aria-label", ui("day"));
      monthWheel.node.setAttribute("aria-label", ui("month"));
      yearWheel.node.setAttribute("aria-label", ui("year"));
      dayWheel.node.classList.add("day"); monthWheel.node.classList.add("month"); yearWheel.node.classList.add("year");
      var columns = el("div", "q-wheel-columns");
      columns.appendChild(dayWheel.node); columns.appendChild(monthWheel.node); columns.appendChild(yearWheel.node);
      stage.appendChild(columns);
      surface.appendChild(stage);
      box.appendChild(surface);
      box.appendChild(status);
      update();
      return box;
    };

    // ---------------------------------------------------------- partner age

    var ageRangeBody = function (screen) {
      var a = answerFor(screen);
      var surface = panel("q-range");
      var numbers = rangeNumbers(64);
      var plot = chart();
      var scale = new Scale(18, 100);
      var refresh = function () {
        numbers.set(numberFormat(a.min), numberFormat(a.max), ui("yearsOld"));
        plot.draw({ bars: ageCounts(), first: 18, scale: scale, range: [a.min, a.max], share: ageShare(a.min, a.max) });
      };
      surface.appendChild(numbers.node);
      var controls = el("div", "q-range-controls");
      controls.appendChild(plot.node);
      controls.appendChild(slider({
        values: [a.min, a.max], scale: scale, labels: [ui("youngest"), ui("oldest")],
        describe: function (v) { return numberFormat(v); },
        onChange: function (v) { a.min = v[0]; a.max = v[1]; refresh(); }
      }));
      controls.appendChild(boundLabels("18", "100"));
      surface.appendChild(controls);
      refresh();
      return surface;
    };

    // ---------------------------------------------------------- height

    var heightBody = function (screen) {
      var a = answerFor(screen);
      var inches = imperial();
      var surface = panel("q-height");
      var top = el("div", "q-height-top");
      var line = el("div", "q-height-line");
      var big = el("span", "q-big");
      line.appendChild(big);
      if (!inches) line.appendChild(el("span", "q-height-unit", "cm"));
      var alt = el("div", "q-height-alt");
      top.appendChild(line); top.appendChild(alt);
      surface.appendChild(top);
      var show = function () {
        big.textContent = inches ? feetInches(a.cm) : numberFormat(a.cm);
        alt.textContent = inches ? cmText(a.cm) : feetInches(a.cm);
      };
      // The ruler: one tick per centimetre (or inch), snapping to whole values.
      var lo = inches ? inchesOf(50) : 50, hi = inches ? inchesOf(250) : 250;
      var spacing = inches ? 14 : 10, major = inches ? 12 : 10, mid = inches ? 6 : 5;
      var ruler = el("div", "q-ruler");
      ruler.tabIndex = 0;
      ruler.setAttribute("role", "slider");
      ruler.setAttribute("aria-label", ui("height"));
      var strip = el("div", "q-ruler-strip");
      strip.style.setProperty("--tick", pt(spacing));
      for (var v = lo; v <= hi; v++) {
        (function (v) {
          var tick = el("span", "q-tick" + (v % major === 0 ? " major" : v % mid === 0 ? " mid" : ""));
          tick.appendChild(el("i", ""));
          if (v % major === 0) tick.appendChild(el("b", "", inches ? Math.floor(v / 12) + "′" : String(v)));
          tick.addEventListener("click", function () { go(v, true); });
          strip.appendChild(tick);
        })(v);
      }
      ruler.appendChild(strip);
      var holder = el("div", "q-ruler-holder");
      holder.appendChild(ruler);
      holder.appendChild(el("div", "q-ruler-needle"));
      surface.appendChild(holder);
      var valueNow = function () { return inches ? inchesOf(a.cm) : a.cm; };
      var go = function (value, smooth) {
        ruler.scrollTo({ left: (clamp(value, lo, hi) - lo) * spacing * ptPx(), behavior: smooth && !reduceMotion ? "smooth" : "auto" });
      };
      var frame = null;
      ruler.addEventListener("scroll", function () {
        if (frame) return;
        frame = requestAnimationFrame(function () {
          frame = null;
          var value = clamp(lo + Math.round(ruler.scrollLeft / (spacing * ptPx())), lo, hi);
          if (value === valueNow()) return;
          a.cm = inches ? cmFromInches(value, 50, 250) : value;
          show();
          ruler.setAttribute("aria-valuenow", value);
          ruler.setAttribute("aria-valuetext", heightText(a.cm));
        });
      });
      ruler.addEventListener("keydown", function (event) {
        var delta = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
        if (!delta) return;
        event.preventDefault();
        go(valueNow() + delta, true);
      });
      ruler.setAttribute("aria-valuetext", heightText(a.cm));
      mounted.push(function () {
        // Half the ruler on each side, so the first and last ticks can reach the needle.
        var side = Math.max(0, (ruler.clientWidth - spacing * ptPx()) / 2);
        strip.style.padding = "0 " + side + "px";
        go(valueNow(), false);
      });
      show();
      return surface;
    };

    var heightRangeBody = function (screen) {
      var a = answerFor(screen);
      var inches = imperial();
      var surface = panel("q-range");
      var numbers = rangeNumbers(inches ? 46 : 64);
      var plot = chart();
      var scale = inches ? new Scale(inchesOf(50), inchesOf(250), { focus: [inchesOf(140), inchesOf(215)] })
        : new Scale(50, 250, { focus: [140, 215] });
      var toSlider = function (cm) { return inches ? inchesOf(cm) : cm; };
      var refresh = function () {
        var any = a.min === 50 && a.max === 250;
        numbers.set(inches ? feetInches(a.min) : numberFormat(a.min), inches ? feetInches(a.max) : numberFormat(a.max),
          inches ? (any ? ui("anyHeight") : "ft · in") : (any ? ui("cmAnyHeight") : "cm"));
        plot.draw({ scale: scale, range: [toSlider(a.min), toSlider(a.max)], share: heightShare(a.min, a.max),
          density: function (value) { return heightDensity(inches ? value * 2.54 : value); } });
      };
      surface.appendChild(numbers.node);
      var controls = el("div", "q-range-controls");
      controls.appendChild(plot.node);
      controls.appendChild(slider({
        values: [toSlider(a.min), toSlider(a.max)], scale: scale, labels: [ui("shortest"), ui("tallest")],
        describe: function (v) { return heightText(inches ? cmFromInches(v, 50, 250) : v); },
        onChange: function (v) {
          a.min = inches ? cmFromInches(v[0], 50, 250) : v[0];
          a.max = inches ? cmFromInches(v[1], 50, 250) : v[1];
          refresh();
        }
      }));
      controls.appendChild(boundLabels(heightText(50), heightText(250)));
      surface.appendChild(controls);
      refresh();
      return surface;
    };

    // ---------------------------------------------------------- languages

    var LANGUAGE_CODES = ("aa ab af ak am an ar as av ay az ba be bg bi bm bn bo br bs ca ce ch co cr cs cu cv cy da de dv " +
      "dz ee el en eo es et eu fa ff fi fj fo fr fy ga gd gl gn gu gv ha he hi ho hr ht hu hy hz ia id ie ig ii ik io is it " +
      "iu ja jv ka kg ki kj kk kl km kn ko kr ks ku kv kw ky la lb lg li ln lo lt lu lv mg mh mi mk ml mn mr ms mt my na nb " +
      "nd ne ng nl nn no nr nv ny oc oj om or os pa pi pl ps pt qu rm rn ro ru rw sa sc sd se sg si sk sl sm sn so sq sr ss " +
      "st su sv sw ta te tg th ti tk tl tn to tr ts tt tw ty ug uk ur uz ve vi vo wa wo xh yi yo za zh zu").split(" ");
    var languageName = function (code, inLanguage) {
      try { return new Intl.DisplayNames([inLanguage], { type: "language" }).of(code); } catch (e) { return code; }
    };
    var languageOption = function (code) {
      var name = languageName(code, lang());
      var endonym = languageName(code, code);
      if (endonym && endonym.localeCompare(name, lang(), { sensitivity: "base" }) === 0) endonym = null;
      return { code: code, name: name, endonym: endonym };
    };
    var allLanguages = function () {
      var seen = {};
      return LANGUAGE_CODES.map(languageOption).filter(function (option) {
        var key = (option.name || "").toLowerCase();
        if (!option.name || key === option.code || seen[key]) return false;
        seen[key] = true;
        return true;
      }).sort(function (x, y) { return x.name.localeCompare(y.name, lang(), { numeric: true }); });
    };
    var FLAG_REGIONS = { en: "GB", ar: "SA", fa: "IR", sw: "TZ", ms: "MY", hi: "IN", ur: "PK" };
    var flagFor = function (code) {
      var place = FLAG_REGIONS[code];
      if (!place && window.Intl && Intl.Locale) {
        try { place = new Intl.Locale(code).maximize().region; } catch (e) { place = null; }
      }
      if (!place || !/^[A-Z]{2}$/.test(place)) return "";
      return String.fromCodePoint(0x1F1E6 + place.charCodeAt(0) - 65, 0x1F1E6 + place.charCodeAt(1) - 65);
    };

    var languagePicker = function (a, replacing) {
      openSheet(ui(replacing ? "changeLanguage" : "addALanguage"), function (body) {
        var search = el("label", "q-search");
        var input = el("input", "");
        input.type = "search";
        input.placeholder = ui("searchLanguages");
        input.setAttribute("aria-label", ui("searchLanguages"));
        search.appendChild(input);
        body.appendChild(search);
        var list = el("div", "q-sheet-list");
        body.appendChild(list);
        var options = allLanguages().filter(function (o) { return a.codes.indexOf(o.code) === -1; });
        var suggested = [];
        (navigator.languages || []).forEach(function (tag) {
          var code = String(tag).split("-")[0].toLowerCase();
          if (a.codes.indexOf(code) === -1 && suggested.indexOf(code) === -1 && LANGUAGE_CODES.indexOf(code) !== -1) suggested.push(code);
        });
        var row = function (option) {
          var b = el("button", "q-sheet-row");
          b.type = "button";
          b.appendChild(el("span", "flag", flagFor(option.code)));
          b.appendChild(el("span", "name", option.name));
          if (option.endonym) b.appendChild(el("span", "endonym", option.endonym));
          b.addEventListener("click", function () {
            if (replacing) a.codes[a.codes.indexOf(replacing)] = option.code;
            else a.codes.push(option.code);
            closeSheet();
            render(0);
          });
          return b;
        };
        var section = function (title, items) {
          if (!items.length) return;
          list.appendChild(el("h5", "", title));
          var group = el("div", "q-sheet-group");
          items.forEach(function (o) { group.appendChild(row(o)); });
          list.appendChild(group);
        };
        var fill = function () {
          list.textContent = "";
          var query = input.value.trim().toLocaleLowerCase(lang());
          if (!query) {
            section(ui("suggested"), suggested.map(languageOption));
            section(ui("allLanguages"), options);
          } else {
            section(ui("allLanguages"), options.filter(function (o) {
              return o.name.toLocaleLowerCase(lang()).indexOf(query) !== -1 ||
                (o.endonym || "").toLocaleLowerCase(lang()).indexOf(query) !== -1;
            }));
          }
        };
        input.addEventListener("input", fill);
        fill();
      });
    };

    var languagesBody = function (screen) {
      var a = answerFor(screen);
      var box = el("div", "q-chips");
      a.codes.forEach(function (code) {
        var option = languageOption(code);
        var chip = el("div", "q-chip");
        var name = el("button", "q-chip-name");
        name.type = "button";
        name.appendChild(el("b", "", option.name));
        if (option.endonym) name.appendChild(el("span", "", option.endonym));
        name.addEventListener("click", function () { languagePicker(a, code); });
        chip.appendChild(name);
        if (a.codes.length > 1) {
          var remove = el("button", "q-chip-remove");
          remove.type = "button";
          remove.setAttribute("aria-label", option.name + " ✕");
          remove.addEventListener("click", function () {
            a.codes = a.codes.filter(function (c) { return c !== code; });
            render(0);
          });
          chip.appendChild(remove);
        }
        box.appendChild(chip);
      });
      var add = el("button", "q-chip-add", ui("addLanguage"));
      add.type = "button";
      add.addEventListener("click", function () { languagePicker(a, null); });
      box.appendChild(add);
      return box;
    };

    // ---------------------------------------------------------- search area

    // No real map on the website: a quiet stand-in drawn once. Like the app's
    // map it centres on the pin and zooms with the radius, so the circle keeps
    // its size and more land comes into view.
    var MAP_SPAN = 3.4; // the drawing is 3.4 map widths across, the map in its middle
    var mapArt = (function () {
      var seed = 11;
      var rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      var size = 1564, out = [];
      out.push('<rect width="' + size + '" height="' + size + '" fill="#1f2e2b"/>');
      var coast = "M-10 -10";
      for (var y = 0; y <= size; y += 60) coast += "L" + (520 + 110 * Math.sin(y / 190) + rnd() * 40).toFixed(0) + " " + y;
      out.push('<path d="' + coast + 'L-10 ' + (size + 10) + 'Z" fill="#183463"/>');
      out.push('<ellipse cx="1180" cy="1240" rx="120" ry="70" fill="#183463"/>');
      var river = "M560 300";
      for (var x = 600; x <= size + 40; x += 80) river += "L" + x + " " + (300 + 160 * Math.sin(x / 260) + x * 0.35 + rnd() * 30).toFixed(0);
      out.push('<path d="' + river + '" fill="none" stroke="#183463" stroke-width="7"/>');
      for (var g = 0; g < 26; g++) {
        out.push('<ellipse cx="' + (600 + rnd() * 940).toFixed(0) + '" cy="' + (rnd() * size).toFixed(0) + '" rx="' +
          (30 + rnd() * 70).toFixed(0) + '" ry="' + (20 + rnd() * 45).toFixed(0) + '" fill="#23382f"/>');
      }
      var towns = [];
      for (var i = 0; i < 150; i++) towns.push([580 + rnd() * (size - 580), rnd() * size, 1.4 + rnd() * 2.2]);
      // Each town joined to its two nearest neighbours: a web of small roads.
      var lanes = "";
      towns.forEach(function (town) {
        towns.map(function (other) { return [Math.hypot(other[0] - town[0], other[1] - town[1]), other]; })
          .sort(function (x, y) { return x[0] - y[0]; }).slice(1, 3).forEach(function (near) {
            lanes += "M" + town[0].toFixed(0) + " " + town[1].toFixed(0) + "L" + near[1][0].toFixed(0) + " " + near[1][1].toFixed(0);
          });
      });
      out.push('<path d="' + lanes + '" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="1.6"/>');
      var roads = "";
      for (var r = 0; r < 12; r++) {
        var horizontal = r % 2 === 0, at = (r + 0.5) / 12 * size + (rnd() - 0.5) * 120;
        var p = function (u, v) { return horizontal ? u.toFixed(0) + " " + v.toFixed(0) : v.toFixed(0) + " " + u.toFixed(0); };
        roads += "M" + p(horizontal ? 480 : -20, at) + "C" + p(size * 0.4, at + (rnd() - 0.5) * 260) + " " + p(size * 0.7, at + (rnd() - 0.5) * 260) + " " + p(size + 20, at + (rnd() - 0.5) * 160);
      }
      out.push('<path d="' + roads + '" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="2.6"/>');
      out.push('<g fill="rgba(255,255,255,.5)">' + towns.map(function (t) {
        return '<circle cx="' + t[0].toFixed(0) + '" cy="' + t[1].toFixed(0) + '" r="' + t[2].toFixed(1) + '"/>';
      }).join("") + "</g>");
      return '<svg viewBox="0 0 ' + size + " " + size + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + out.join("") + "</svg>";
    })();
    var locationBody = function (screen) {
      var a = answerFor(screen);
      var box = el("div", "q-location");
      var map = el("div", "q-map");
      map.setAttribute("role", "application");
      map.setAttribute("aria-label", ui("tapMap"));
      var art = el("div", "q-map-art");
      art.innerHTML = mapArt;
      map.appendChild(art);
      map.appendChild(el("div", "q-map-circle"));
      map.appendChild(el("div", "q-map-pin"));
      var place = el("div", "q-map-place", ui("pinned"));
      map.appendChild(place);
      var mine = el("button", "q-map-mine", ui("useLocation"));
      mine.type = "button";
      map.appendChild(mine);
      var below = el("div", "q-location-below");
      var miles = imperial();
      var shown = function (km) { return miles ? Math.round(km / 1.609344) : km; };
      var zoom = function () { return a.pin ? clamp(Math.pow(50 / a.km, 0.55), 0.47, 2.4) : 1; };
      // The pin is kept in map widths from the drawing's middle; the view moves it to the centre.
      var paint = function () {
        var z = zoom(), pin = a.pin || [0.5, 0.5];
        map.classList.toggle("pinned", !!a.pin);
        art.style.transform = "scale(" + z + ") translate(" + ((0.5 - pin[0]) / MAP_SPAN * 100) + "%, " +
          ((0.5 - pin[1]) / MAP_SPAN * 100) + "%)";
      };
      var drop = function (fx, fy) {
        var z = zoom(), pin = a.pin || [0.5, 0.5];
        a.pin = [clamp(pin[0] + (fx - 0.5) / z, -0.9, 1.9), clamp(pin[1] + (fy - 0.5) / z, -0.9, 1.9)];
        render(0);
      };
      map.addEventListener("click", function (event) {
        if (mine.contains(event.target)) return;
        var rect = map.getBoundingClientRect();
        drop((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
      });
      mine.addEventListener("click", function () { drop(0.5, 0.5); });
      if (a.pin) {
        var control = panel("q-radius");
        var head = el("div", "q-radius-head");
        head.appendChild(el("span", "", ui("searchRadius")));
        var value = el("b", "");
        head.appendChild(value);
        head.appendChild(el("span", "unit", miles ? "mi" : "km"));
        control.appendChild(head);
        var bounds = miles ? [Math.round(5 / 1.609344), Math.round(200 / 1.609344)] : [5, 200];
        control.appendChild(slider({
          values: [shown(a.km)], scale: new Scale(bounds[0], bounds[1], { exponent: 1.8 }), labels: [ui("searchRadius")],
          describe: function (v) { return numberFormat(v) + (miles ? " mi" : " km"); },
          onChange: function (v) {
            a.km = miles ? (v[0] <= bounds[0] ? 5 : v[0] >= bounds[1] ? 200 : clamp(Math.round(v[0] * 1.609344), 5, 200)) : v[0];
            value.textContent = numberFormat(shown(a.km));
            paint();
          }
        }));
        value.textContent = numberFormat(shown(a.km));
        below.appendChild(control);
      } else {
        below.appendChild(el("p", "q-map-hint", ui("tapMap")));
      }
      box.appendChild(map);
      box.appendChild(below);
      paint();
      return box;
    };

    // ---------------------------------------------------------- choices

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
    var marker = function (selected, active) {
      var mark = el("span", "mark" + (selected ? " on" : "") + (active ? " active" : ""));
      mark.innerHTML = '<svg viewBox="0 0 12 12" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m2.5 6.3 2.3 2.2 4.7-5"/></svg>';
      return mark;
    };
    var toggle = function (list, i, multi) {
      var at = list.indexOf(i);
      if (!multi) return at === -1 ? [i] : list;
      if (at === -1) return list.concat([i]);
      return list.filter(function (x) { return x !== i; });
    };

    // You and Partner on one surface: two tabs with a ring that moves between them.
    var tabStrip = function (tabValue, partnerTitle, active, onPick) {
      var bar = el("div", "q-tabs");
      bar.setAttribute("role", "tablist");
      var ringNode = el("i", "q-tab-ring" + (active === "partner" ? " partner" : ""));
      bar.appendChild(ringNode);
      [["own", ui("you")], ["partner", partnerTitle]].forEach(function (tab) {
        var value = tabValue(tab[0]);
        var b = el("button", "q-tab");
        b.type = "button";
        b.setAttribute("role", "tab");
        b.setAttribute("aria-selected", active === tab[0] ? "true" : "false");
        b.appendChild(el("b", "", tab[1]));
        b.appendChild(el("span", value.placeholder ? "placeholder" : "", value.text));
        b.addEventListener("click", function () { onPick(tab[0]); });
        bar.appendChild(b);
      });
      return bar;
    };
    // The first own answer moves on to the partner side by itself.
    var handOff = function (a, id) {
      setTimeout(function () {
        if (screens[index].q.id !== id || a.tab !== "own") return;
        a.tab = "partner";
        render(0);
      }, reduceMotion ? 0 : 90);
    };

    var educationSystem = function (a) {
      var systems = DATA.basics.filter(function (q) { return q.id === "education"; })[0].systems;
      var id = a.system || systems.regions[region()] || "intl";
      for (var i = 0; i < systems.systems.length; i++) if (systems.systems[i].id === id) return systems.systems[i];
      return systems.systems[systems.systems.length - 1];
    };
    var countryPicker = function (a) {
      var all = DATA.basics.filter(function (q) { return q.id === "education"; })[0].systems.systems;
      var current = educationSystem(a);
      openSheet(ui("whereSchool"), function (body) {
        body.appendChild(el("p", "q-sheet-note", ui("schoolLevels")));
        var group = el("div", "q-sheet-group");
        all.forEach(function (system) {
          var b = el("button", "q-sheet-row" + (system.id === current.id ? " current" : ""));
          b.type = "button";
          b.appendChild(el("span", "flag" + (system.flag ? "" : " globe"), system.flag || ""));
          b.appendChild(el("span", "name", t(system.place)));
          b.addEventListener("click", function () {
            if (system.id !== current.id) { a.system = system.id; a.own = []; a.partner = null; a.tab = "own"; }
            closeSheet();
            render(0);
          });
          group.appendChild(b);
        });
        body.appendChild(group);
      });
    };

    var pairBody = function (screen) {
      var q = screen.q, a = answerFor(screen);
      var system = q.id === "education" ? educationSystem(a) : null;
      var titles = system ? system.options.map(function (o) { return t(o.title); }) : q.options.map(t);
      var partnerTitles = system ? system.options.map(function (o) { return o.private ? ui("educationNotGiven") : t(o.title); }) : titles;
      var all = titles.map(function (_, i) { return i; });
      if (!a.partner) a.partner = all.slice();
      var ownMulti = !!q.ownMulti, last = titles.length - 1;
      var box = el("div", "");
      var surface = panel("q-pair");
      surface.appendChild(tabStrip(function (side) {
        if (side === "own") {
          if (!a.own.length) return { text: ui(ownMulti ? "choose" : "chooseOne"), placeholder: true };
          return { text: a.own.length === 1 ? titles[a.own[0]] : format(ui("selected"), a.own.length) };
        }
        var n = a.partner.length;
        return { text: n === all.length || n === 0 ? ui("openToAll") : format(ui("selected"), n) };
      }, ui("partner"), a.tab, function (side) { a.tab = side; render(0); }));
      var own = function (i) {
        if (ownMulti) {
          // "No pets" stands alone.
          a.own = i === last ? (a.own.indexOf(last) === -1 ? [last] : []) : toggle(a.own.filter(function (x) { return x !== last; }), i, true);
        } else if (q.canSkip && a.own[0] === i) a.own = [];
        else a.own = [i];
        var complete = ownMulti ? (i === last && a.own[0] === last) : a.own.length === 1;
        render(0);
        if (complete && a.tab === "own") handOff(a, q.id);
      };
      var partner = function (i) { a.partner = toggle(a.partner, i, true); render(0); };
      titles.forEach(function (title, i) {
        var isOwn = a.own.indexOf(i) !== -1, isAccepted = a.partner.indexOf(i) !== -1;
        var selected = a.tab === "own" ? isOwn : isAccepted;
        var row = el("div", "q-row" + (selected ? " selected" : ""));
        var ownHit = el("button", "q-row-own");
        ownHit.type = "button";
        ownHit.setAttribute("role", ownMulti ? "checkbox" : "radio");
        ownHit.setAttribute("aria-checked", isOwn ? "true" : "false");
        ownHit.appendChild(marker(isOwn, a.tab === "own"));
        var name = el("span", "name", a.tab === "partner" ? partnerTitles[i] : title);
        ownHit.appendChild(name);
        ownHit.addEventListener("click", function (event) {
          var onMarker = event.clientX - ownHit.getBoundingClientRect().left < 44 * ptPx();
          if (a.tab === "own" || onMarker) own(i); else partner(i);
        });
        var partnerHit = el("button", "q-row-partner");
        partnerHit.type = "button";
        partnerHit.setAttribute("role", "checkbox");
        partnerHit.setAttribute("aria-checked", isAccepted ? "true" : "false");
        partnerHit.setAttribute("aria-label", ui("partner") + ": " + partnerTitles[i]);
        partnerHit.appendChild(marker(isAccepted, a.tab === "partner"));
        partnerHit.addEventListener("click", function () { partner(i); });
        row.appendChild(ownHit);
        row.appendChild(partnerHit);
        surface.appendChild(row);
      });
      box.appendChild(surface);
      if (system) {
        var chip = el("button", "q-country");
        chip.type = "button";
        chip.appendChild(el("span", "flag" + (system.flag ? "" : " globe"), system.flag || ""));
        chip.appendChild(el("span", "", t(system.schools)));
        chip.addEventListener("click", function () { countryPicker(a); });
        var wrap = el("div", "q-country-wrap");
        wrap.appendChild(chip);
        box.appendChild(wrap);
      }
      return box;
    };

    // How often: your own level, and the most a partner may have (PartnerPreferenceScale).
    var lightColor = function (position) {
      var p = clamp(position, 0, 1);
      var from = p < 0.5 ? [0.20, 0.81, 1] : [0.16, 0.32, 1], to = p < 0.5 ? [0.16, 0.32, 1] : [0.61, 0.30, 1];
      var f = p < 0.5 ? p * 2 : (p - 0.5) * 2;
      return "rgb(" + from.map(function (c, i) { return Math.round((c + (to[i] - c) * f) * 255); }).join(",") + ")";
    };
    var limitBody = function (screen) {
      var q = screen.q, a = answerFor(screen);
      var levels = q.options.map(t);
      var surface = panel("q-pair q-limit" + (a.tab === "partner" ? " partner" : ""));
      surface.appendChild(tabStrip(function (side) {
        var picked = side === "own" ? a.own[0] : a.max;
        if (picked === undefined || picked === null) return { text: ui(side === "own" ? "chooseOne" : "setLimit"), placeholder: true };
        return { text: levels[picked] };
      }, ui("partnerAtMost"), a.tab, function (side) { a.tab = side; render(0); }));
      var max = a.max, half = max ? 0.5 / max : 0;
      var position = function (i) { return max ? i / max : 1; };
      var pickOwn = function (i) {
        var first = a.max === null && a.tab === "own";
        a.own = [i];
        render(0);
        if (first) handOff(a, q.id);
      };
      var pickMax = function (i) { a.max = i; render(0); };
      levels.forEach(function (level, i) {
        var status = max === null ? "open" : i < max ? "accepted" : i === max ? "limit" : "excluded";
        var isOwn = a.own[0] === i;
        var cls = a.tab === "own" ? (isOwn ? " selected" : "") : (status === "limit" ? " selected" : status === "accepted" ? " accepted" : status === "excluded" ? " excluded" : "");
        var row = el("div", "q-row" + cls);
        var ownHit = el("button", "q-row-own");
        ownHit.type = "button";
        ownHit.setAttribute("role", "radio");
        ownHit.setAttribute("aria-checked", isOwn ? "true" : "false");
        ownHit.appendChild(marker(isOwn, a.tab === "own"));
        ownHit.appendChild(el("span", "name", level));
        ownHit.addEventListener("click", function (event) {
          var onMarker = event.clientX - ownHit.getBoundingClientRect().left < 44 * ptPx();
          if (a.tab === "own" || onMarker) pickOwn(i); else pickMax(i);
        });
        var rail = el("button", "q-rail " + status);
        rail.type = "button";
        rail.setAttribute("aria-label", ui("partnerAtMost") + ": " + level);
        var above = el("i", "seg up"), belowSeg = el("i", "seg down");
        var litAbove = i > 0 && (status === "accepted" || status === "limit"), litBelow = status === "accepted";
        if (litAbove) { above.classList.add("lit"); above.style.background = "linear-gradient(" + lightColor(position(i) - half) + "," + lightColor(position(i)) + ")"; }
        if (litBelow) { belowSeg.classList.add("lit"); belowSeg.style.background = "linear-gradient(" + lightColor(position(i)) + "," + lightColor(position(i) + half) + ")"; }
        if (i === 0) above.style.opacity = "0";
        if (i === levels.length - 1) belowSeg.style.opacity = "0";
        rail.appendChild(above);
        rail.appendChild(belowSeg);
        var node = status === "limit" ? el("span", "badge", ui("max")) : el("span", "node");
        if (status === "accepted") { node.style.background = lightColor(position(i)); node.style.boxShadow = "0 0 " + pt(4) + " " + lightColor(position(i)); node.classList.add("lit"); }
        rail.appendChild(node);
        rail.addEventListener("click", function () { pickMax(i); });
        row.appendChild(ownHit);
        row.appendChild(rail);
        surface.appendChild(row);
      });
      return surface;
    };

    var basicBody = function (screen) {
      var q = screen.q, a = answerFor(screen);
      switch (q.kind) {
        case "birth": return birthBody(screen);
        case "ageRange": return ageRangeBody(screen);
        case "height": return heightBody(screen);
        case "heightRange": return heightRangeBody(screen);
        case "languages": return languagesBody(screen);
        case "location": return locationBody(screen);
        case "pair": return pairBody(screen);
        case "limit": return limitBody(screen);
      }
      var list = el("div", "q-list");
      var multi = q.kind === "multi";
      q.options.map(t).forEach(function (label, i) {
        list.appendChild(optionRow(label, a.own.indexOf(i) !== -1, multi, function () {
          a.own = toggle(a.own, i, multi);
          render(0);
        }));
      });
      return list;
    };

    // ---------------------------------------------------------- scale questions

    var scaleCard = function (heading, value, low, high, onPick) {
      var card = el("div", "q-card");
      card.appendChild(el("h4", "", heading));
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

    // ---------------------------------------------------------- screens

    var render = function (direction) {
      closeSheet();
      var oldScroll = app.querySelector(".q-scroll");
      var keep = direction === 0 && oldScroll ? oldScroll.scrollTop : 0;
      mounted = [];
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
        var fraction = index / screens.length;
        if (index < foldFrom) step.appendChild(progressCard(fraction));
        var title = el("h3", "q-title", t(screen.q.title));
        title.id = "q-title";
        head.appendChild(title);
        if (index >= foldFrom) head.appendChild(ring(fraction));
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
      scroll.scrollTop = keep;
      mounted.forEach(function (fn) { fn(); });
      syncChrome();
      fitTogether(app.querySelectorAll(".q-card h4"));
      fitTogether(app.querySelectorAll(".q-row .name"));
      fitTogether(app.querySelectorAll(".q-tab span"));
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
    // Wheels and ruler scroll in pixels: a new phone size lays them out again.
    if (window.ResizeObserver) {
      var shownWidth = app.clientWidth, relayout = null;
      new ResizeObserver(function () {
        if (Math.abs(app.clientWidth - shownWidth) < 1) return;
        shownWidth = app.clientWidth;
        clearTimeout(relayout);
        relayout = setTimeout(function () { render(0); }, 150);
      }).observe(app);
    }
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

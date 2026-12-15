// Stop Swiping pages: the top bar and in-page links, on top of site.js.
(function () {
  "use strict";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // The chosen app and language run in the light's colours (CSS on the
  // sizer site.js fills in); the flag emoji keeps its own colours.
  var control = document.querySelector(".language-control");
  var keepFlags = function () {
    Array.prototype.forEach.call(document.querySelectorAll(".select-sizer"), function (sizer) {
      if (sizer.querySelector(".flag")) return;
      var match = sizer.textContent.match(/^(\S+)\s+(.+)$/);
      if (!match || /[0-9A-Za-z\u00C0-\u024F]/.test(match[1])) return;
      sizer.textContent = "";
      var flag = document.createElement("span");
      flag.className = "flag";
      flag.textContent = match[1];
      sizer.appendChild(flag);
      sizer.appendChild(document.createTextNode(" " + match[2]));
    });
  };
  if (control) {
    keepFlags();
    new MutationObserver(keepFlags).observe(control, { childList: true, subtree: true, characterData: true });
  }

  // site.js reads the hash as the language: in-page links only scroll.
  Array.prototype.forEach.call(document.querySelectorAll('a[href^="#"]'), function (link) {
    var target = document.getElementById(link.getAttribute("href").slice(1));
    if (!target) return;
    link.addEventListener("click", function (event) {
      event.preventDefault();
      target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    });
  });
})();

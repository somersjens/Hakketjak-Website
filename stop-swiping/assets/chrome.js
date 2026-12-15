// Stop Swiping pages: the top bar and in-page links, on top of site.js.
(function () {
  "use strict";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // The chosen app and language run in the light's colours (CSS on the
  // name span); the flag emoji stays outside it, so it keeps its own colours
  // and the gradient never shows in its transparent corners.
  var control = document.querySelector(".language-control");
  var keepFlags = function () {
    Array.prototype.forEach.call(document.querySelectorAll(".select-sizer"), function (sizer) {
      if (sizer.querySelector(".name")) return;
      var text = sizer.textContent;
      var match = text.match(/^(\S+)\s+(.+)$/);
      var hasFlag = match && !/[0-9A-Za-z\u00C0-\u024F]/.test(match[1]);
      sizer.textContent = "";
      if (hasFlag) {
        var flag = document.createElement("span");
        flag.className = "flag";
        flag.textContent = match[1];
        sizer.appendChild(flag);
      }
      var name = document.createElement("span");
      name.className = "name";
      name.textContent = hasFlag ? match[2] : text;
      sizer.appendChild(name);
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

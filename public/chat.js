// Jarvis : la zone de saisie s'étire en hauteur (retour à la ligne automatique) et les messages restent bien au-dessus.
(function () {
  var inp = document.getElementById("inp"), bar = document.getElementById("bar"),
      art = document.getElementById("art"), ms = document.getElementById("msgs");
  if (!inp || !bar || !art || !ms || inp.tagName !== "TEXTAREA" || window.__chat) return;
  window.__chat = true;
  var LINE = 24, PAD = 10, MAX = LINE * 6 + PAD * 2;   // jusqu'à 6 lignes, ensuite la zone défile

  var css = document.createElement("style");
  css.textContent =
    "#bar{align-items:flex-end;transition:border-radius .2s}" +
    "#bar.multi{border-radius:28px}" +
    "#inp{resize:none;display:block;line-height:" + LINE + "px;padding:" + PAD + "px 6px;overflow-y:hidden;white-space:pre-wrap;overflow-wrap:anywhere;" +
    "-webkit-appearance:none;appearance:none}" +
    "#bar.has #inp{padding:" + PAD + "px 6px !important}" +
    "#plus,#mic,#send{margin-bottom:0}" +
    // les messages s'arrêtent toujours juste au-dessus de la barre, quelle que soit sa hauteur et même avec le clavier
    "#msgs{bottom:calc(3.4% + var(--bh, 8.6%) + var(--kb, 0px) + 4px) !important}" +
    // la petite poignée du menu suit le haut de la barre
    "#pgrip{top:auto !important;bottom:calc(3.4% + var(--bh, 8.6%) + var(--kb, 0px) - 2px) !important}";
  document.head.appendChild(css);

  function fit() {
    inp.style.height = "auto";
    var h = Math.max(LINE + PAD * 2, Math.min(inp.scrollHeight, MAX));
    inp.style.height = h + "px";
    inp.style.overflowY = inp.scrollHeight > MAX ? "auto" : "hidden";
    bar.classList.toggle("multi", h > LINE + PAD * 2 + 6);
    if (inp.scrollHeight > MAX) inp.scrollTop = inp.scrollHeight;   // on voit toujours la fin du texte
  }

  // Dès que le texte change (clavier, micro, bouton « modifier »…), la zone se réajuste
  var d = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value");
  Object.defineProperty(inp, "value", {
    configurable: true,
    get: function () { return d.get.call(inp); },
    set: function (v) { d.set.call(inp, v); fit(); }
  });
  inp.addEventListener("input", fit);
  // si la largeur change (le bouton micro se replie ou revient), on recalcule les lignes
  var lastW = 0;
  if (window.ResizeObserver) new ResizeObserver(function () { if (inp.offsetWidth !== lastW) { lastW = inp.offsetWidth; fit(); } }).observe(inp);

  // Entrée envoie ; Maj+Entrée fait un retour à la ligne
  inp.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && e.shiftKey && !e.isComposing) e.stopImmediatePropagation();
  }, true);

  // Hauteur de la barre -> variable CSS, pour garder les messages au-dessus
  function sync() {
    var stick = ms.scrollHeight - ms.scrollTop - ms.clientHeight < 80;
    art.style.setProperty("--bh", bar.offsetHeight + "px");
    if (stick) ms.scrollTop = ms.scrollHeight;
  }
  if (window.ResizeObserver) new ResizeObserver(sync).observe(bar);
  window.addEventListener("resize", sync);
  fit(); sync();
})();

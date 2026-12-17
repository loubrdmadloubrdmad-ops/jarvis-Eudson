// Branche les commandes vocales (operer.js), la maison (maison.js), l'écran Paramètres (reglages.js) et le compte (compte.js)
(function () {
  ["operer.js", "maison.js", "reglages.js", "compte.js"].forEach(function (f) {
    try { var s = document.createElement("script"); s.src = f; document.head.appendChild(s); } catch (e) {}
  });
})();

// Jarvis : vrai professeur. Il passe tout seul en mode cours quand tu veux apprendre (maths, histoire d'Haïti, biologie…),
// répond avec des CHIFFRES, donne un exemple puis un exercice. "Active le mode professeur" le force ; "mode normal" l'arrête.
(function () {
  if (typeof ask !== "function" || window.__prof) return;
  window.__prof = true;
  var KEY = "jarvis_prof", STICKY = 8 * 60 * 1000;   // après un cours, il reste prof 8 minutes (pour tes réponses aux exercices)
  var until = 0, lastProf = false;

  function manual() { try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; } }
  function setManual(v) { try { localStorage.setItem(KEY, v ? "1" : "0"); } catch (e) {} badge(); }
  function active() { return manual() || Date.now() < until; }
  function norm(s) { return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }

  // ---------- Badge ----------
  var st = document.createElement("style");
  st.textContent = "#profb{position:absolute;left:50%;top:calc(env(safe-area-inset-top) + 18px);transform:translateX(-50%);z-index:6;" +
    "padding:6px 14px;border-radius:999px;border:1px solid rgba(255,255,255,.35);background:rgba(8,8,10,.7);color:#e8ebf0;font:500 13px system-ui,sans-serif;display:none;white-space:nowrap}" +
    "#profb.on{display:block}";
  document.head.appendChild(st);
  var b = document.createElement("div"); b.id = "profb";
  (document.getElementById("art") || document.body).appendChild(b);
  function badge() {
    b.textContent = manual() ? "🎓 Mode professeur" : "🎓 Professeur";
    b.classList.toggle("on", active());
  }
  badge();
  setInterval(badge, 15000);

  // ---------- Quand Jarvis doit être professeur ----------
  var BYPASS = /\b(lien|liens|link|url)\b|\b(genere|dessine|cree)\b.*\b(image|photo|logo|dessin)\b|\becris[- ]moi\b.*\b(code|script|programme)\b/;
  var EDU = new RegExp("\\b(" + [
    "explique|expliquer|expliquez|apprends|apprendre|enseigne|enseigner|revise|reviser|revision|devoir|devoirs|examen|exam|interro|exercice|exercices|lecon|lecons|cours|prof|professeur|corrige-moi",
    "fraction|fractions|division|divisions|multiplication|multiplications|addition|additions|soustraction|soustractions|calcul|calculs|calcule|calculer|equation|equations|pourcentage|pourcentages",
    "chiffre romain|chiffres romains|geometrie|algebre|racine carree|puissance|pythagore|theoreme|probabilite|statistique|statistiques|perimetre|aire d|volume d|table de multiplication|tables de multiplication",
    "biologie|cellule|cellules|adn|photosynthese|organe|organes|systeme nerveux|systeme digestif|systeme respiratoire|chimie|atome|atomes|molecule|molecules|physique",
    "grammaire|conjugaison|conjugue|orthographe|participe|subjonctif|dictee|geographie|capitale d|histoire d|histoire de|revolution|independance|dessalines|toussaint|petion|christophe|1804|economie|inflation"
  ].join("|") + ")\\b");
  var DATE = /\b\d{1,2}\s*\/\s*\d{1,2}\s*\/\s*\d{2,4}\b/;
  var MATH = /\d\s*[+×÷−*]\s*\d|\d\s+[-x\/]\s+\d|\bcombien\b.*\b(fait|font|vaut|valent)\b.*\d/;
  var FRAC = /\b\d+\s*\/\s*\d+\b/;

  function wantsProf(message) {
    var n = norm(message);
    if (BYPASS.test(n)) return false;
    if (manual()) return true;
    if (EDU.test(n) || MATH.test(n) || (FRAC.test(n) && !DATE.test(n))) return true;
    return Date.now() < until;
  }

  // ---------- Commandes « mode professeur » / « mode normal » ----------
  var ON = /\b(active|activer|mets|met|passe|lance)\b.*\b(mode )?(prof|professeur|cours)\b|\bmode (prof|professeur|cours)\b(?!.*(stop|arr|desactiv|normal))/;
  var OFF = /\bmode normal\b|\b(arrete|desactive|stop|quitte|enleve)\b.*\b(mode )?(prof|professeur|cours)\b/;

  var orig = window.ask;
  function repondre(text, rep) {
    add(text, "u"); add(rep, "j");
    try { record(text, false, rep); } catch (e) {}
    try { speak(rep); } catch (e) {}
    history.push({ role: "user", content: text }, { role: "assistant", content: rep });
    history = history.slice(-10);
  }
  window.ask = function (text) {
    if (!text || busy || (typeof pending !== "undefined" && pending) || String(text).length > 90) return orig(text);
    var n = norm(text);
    if (OFF.test(n)) { setManual(false); until = 0; badge(); return repondre(text, "OK, retour au mode normal, mon gars."); }
    if (ON.test(n)) { setManual(true); return repondre(text, "Mode professeur activé. Dis-moi ce que tu veux apprendre, et on y va : une explication, un exemple, puis un exercice."); }
    return orig(text);
  };

  // ---------- On prévient le serveur : c'est un cours (il écrit en chiffres, exemple + exercice) ----------
  var f = window.fetch;
  window.fetch = function (u, o) {
    try {
      if (typeof u === "string" && u.indexOf("/api/chat") !== -1 && o && typeof o.body === "string") {
        lastProf = false;
        var j = JSON.parse(o.body);
        if (wantsProf(j.message || "")) {
          j.prof = true; lastProf = true;
          until = Date.now() + STICKY; badge();
          o = Object.assign({}, o, { body: JSON.stringify(j) });
        }
      }
    } catch (e) {}
    return f.call(this, u, o);
  };

  // ---------- À voix haute : "3/4" -> "3 sur 4", "×" -> "fois", etc. ----------
  function lire(t) {
    return String(t)
      .replace(/(\d+)\s*\/\s*(\d+)(\s*\/\s*\d+)?/g, function (m, x, y, d) { return d ? m : x + " sur " + y; })   // 3/4 -> "3 sur 4" (les dates restent telles quelles)
      .replace(/\s*[×*]\s*/g, " fois ")
      .replace(/(\d)\s+x\s+(\d)/g, "$1 fois $2")
      .replace(/\s*÷\s*/g, " divisé par ")
      .replace(/(\d)\s*\+\s*(\d)/g, "$1 plus $2")
      .replace(/\s*[−–]\s*(?=\d)/g, " moins ")
      .replace(/(\d)\s+-\s+(\d)/g, "$1 moins $2")
      .replace(/\s*=\s*/g, " égale ")
      .replace(/(\d)\s*%/g, "$1 pour cent")
      .replace(/√\s*/g, "racine carrée de ")
      .replace(/²/g, " au carré").replace(/³/g, " au cube")
      .replace(/\s{2,}/g, " ");
  }
  var sp = window.speak;
  if (typeof sp === "function") {
    window.speak = function (text) { return sp.call(this, lastProf ? lire(text) : text); };
  }
  window.jarvisProf = { lire: lire, wantsProf: wantsProf };
})();

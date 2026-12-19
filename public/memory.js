// Jarvis : mémoire et carnet partagé.
// 1) Mémoire : "Retiens que mon frère s'appelle Jean" -> il s'en souvient dans toutes les discussions.
// 2) Carnet : ce que Jarvis fait sur le téléphone et dans la maison est noté ici, pour que tous ses cerveaux le sachent.
// 3) Avant d'effacer toute la mémoire, un ami demande « tu es sûr ? ».
(function () {
  if (typeof ask !== "function") return;
  var KEY = "jarvis_memory", JKEY = "jarvis_journal";
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; } }
  function save(a) { try { localStorage.setItem(KEY, JSON.stringify(a.slice(-40))); } catch (e) {} }
  function norm(s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim(); }

  // ---------- Le carnet partagé ----------
  function jload() { try { return JSON.parse(localStorage.getItem(JKEY) || "[]"); } catch (e) { return []; } }
  window.jarvisJournal = {
    add: function (src, txt) {
      try {
        var a = jload();
        a.push({ t: Date.now(), s: String(src || "").slice(0, 20), x: String(txt || "").slice(0, 160) });
        localStorage.setItem(JKEY, JSON.stringify(a.slice(-30)));
      } catch (e) {}
    },
    recent: function (hours) {
      var lim = Date.now() - (hours || 12) * 3600000;
      return jload().filter(function (e) { return e && e.t >= lim; }).slice(-6);
    }
  };
  function journalText() {
    var now = Date.now();
    return window.jarvisJournal.recent(12).map(function (e) {
      var min = Math.max(1, Math.round((now - e.t) / 60000));
      var ago = min < 60 ? "il y a " + min + " min" : "il y a " + Math.round(min / 60) + " h";
      return e.s + " (" + ago + ") : " + e.x;
    }).join(" ; ");
  }

  var RET = /^\s*(?:jarvis[ ,]+)?(?:retiens(?: bien)?|souviens[- ]toi|rappelle[- ]toi|n['’]oublie pas)\s+(?:que\s+|qu['’]|de\s+|d['’])?(.{3,300})$/i;
  var OUB = /^\s*(?:jarvis[ ,]+)?(?:oublie|efface)\s+(?:tout|ta m[ée]moire|la m[ée]moire|ce que je t['’]ai dit)\b/i;
  var QUE = /(qu['’]est[- ]ce que tu sais (?:sur|de) moi|que sais[- ]tu (?:sur|de) moi|ce que tu sais sur moi|ta m[ée]moire|ma m[ée]moire)/i;
  var OUI = /^(oui|ouais|ouaip|yes|ok|okay|d accord|dac|vas y|go|c est bon|fais le|fait le|efface|confirme)\b/;
  var NON = /^(non|nan|annule|annuler|stop|laisse tomber|laisse|surtout pas|garde)\b/;
  var sure = 0;                       // heure à laquelle Jarvis a demandé « tu es sûr ? »

  var orig = window.ask;
  function repondre(text, rep) {
    add(text, "u"); add(rep, "j");
    try { record(text, false, rep); } catch (e) {}
    try { speak(rep); } catch (e) {}
    history.push({ role: "user", content: text }, { role: "assistant", content: rep });
    history = history.slice(-10);
  }

  window.ask = function (text) {
    if (!text || busy || (typeof pending !== "undefined" && pending)) return orig(text);
    var t = String(text), m, n = norm(t);
    if (sure) {
      var wait = Date.now() - sure < 60000;
      sure = 0;
      if (wait && n.split(" ").length <= 4 && OUI.test(n)) { save([]); return repondre(t, "C'est fait, j'ai tout oublié."); }
      if (wait && NON.test(n)) return repondre(t, "Ok, je garde tout.");
    }
    if (OUB.test(t)) {
      if (!load().length) return repondre(t, "Je ne sais encore rien de spécial sur toi, il n'y a rien à oublier.");
      sure = Date.now();
      return repondre(t, "Tu es sûr ? Je ne pourrai pas récupérer ce que je sais sur toi. Dis oui pour tout effacer, ou non pour garder.");
    }
    if ((m = t.match(RET))) {
      var fait = m[1].trim().replace(/[.!\s]+$/, "");
      var mem = load();
      if (mem.indexOf(fait) === -1) mem.push(fait);
      save(mem);
      return repondre(t, "C'est noté, je m'en souviendrai.");
    }
    if (QUE.test(t) && t.length < 80) {
      var l = load();
      return repondre(t, l.length ? "Voilà ce que je sais : " + l.join(" ; ") + "." : "Je ne sais encore rien de spécial sur toi. Dis-moi « retiens que… » et je le garde.");
    }
    return orig(text);
  };

  // À chaque message, on glisse la mémoire et le carnet au début de la conversation envoyée à Jarvis
  var f = window.fetch;
  window.fetch = function (u, o) {
    try {
      if (typeof u === "string" && u.indexOf("/api/chat") !== -1 && o && typeof o.body === "string") {
        var mem = load(), jt = journalText();
        if (mem.length || jt) {
          var b = JSON.parse(o.body), h = (b.history || []).slice(-8);
          while (h.length && h[0].role !== "user") h.shift();
          var intro = "";
          if (mem.length) intro += "Voici ce que tu dois savoir sur moi : " + mem.join(" ; ") + ". ";
          if (jt) intro += "Voici ce que tu viens de faire ou de voir (téléphone, maison) : " + jt + ". ";
          b.history = [
            { role: "user", content: intro + "Utilise-le naturellement, sans le réciter." },
            { role: "assistant", content: "Compris, je m'en souviendrai." }
          ].concat(h);
          o = Object.assign({}, o, { body: JSON.stringify(b) });
        }
      }
    } catch (e) {}
    return f.call(this, u, o);
  };
})();

// Commandes venues de l'écran « Jarvis… » (?go=settings, lib, devices, new, history)
(function () {
  var go = ""; try { go = new URLSearchParams(location.search).get("go") || ""; } catch (e) {}
  if (!go) return;
  try { window.history.replaceState(null, "", location.pathname); } catch (e) {}
  var n = 0, t = setInterval(function () {
    n++;
    try {
      if (go === "settings" && window.jarvisSettings) { clearInterval(t); setTimeout(function () { window.jarvisSettings.open(); }, 300); }
      else if (go === "lib" && window.jarvisLinks) { clearInterval(t); window.jarvisLinks.open(); }
      else if (go === "devices" && window.jarvisSettings) { clearInterval(t); window.jarvisSettings.devices(); }
      else if (go === "new") { clearInterval(t); if (typeof newChat === "function") newChat(); }
      else if (go === "history") { clearInterval(t); var b = document.getElementById("menu") || document.querySelector("[aria-label*='enu']"); if (b) b.click(); }
    } catch (e) {}
    if (n > 40) clearInterval(t);
  }, 250);
})();

// Branche les commandes vocales (operer.js), la maison (maison.js), l'écran Paramètres (reglages.js) et le compte (compte.js).
// async = false : les fichiers se chargent dans cet ordre, toujours le même.
(function () {
  ["operer.js", "maison.js", "reglages.js", "compte.js"].forEach(function (f) {
    try { var s = document.createElement("script"); s.src = f; s.async = false; document.head.appendChild(s); } catch (e) {}
  });
})();

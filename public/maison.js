// Jarvis : la maison. « Allume la lumière du salon », « passe de la musique sur le speaker », « verrouille la porte ».
// Marche seulement quand la maison est branchée (Home Assistant, voir src/maison.js) ; sinon la phrase part vers la discussion normale.
(function () {
  if (window.jarvisMaison) return;
  function norm(s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim(); }
  var VERB = /\b(allume|allumer|eteins|eteindre|eteint|ferme|fermer|ouvre|ouvrir|verrouille|verrouiller|deverrouille|deverrouiller|baisse|monte|augmente|diminue|mets|met|passe|joue|jouer|lance|coupe|stop|arrete|pause|reprends|regle|change)\b/;
  var THING = /\b(lumiere|lumieres|lampe|lampes|led|leds|salon|chambre|cuisine|salle|prise|tele|television|tv|musique|chanson|titre|son|speaker|enceinte|volume|porte|serrure|portail|garage|alarme|ventilateur|clim|climatisation|maison|couleur|rideau|rideaux|volet|volets|veilleuse)\b/;
  var MUSIC = /^(jarvis )?(passe|joue|mets|met|lance) (moi )?(de la |du |la |le |l )?(?!l appli|application|app\b)(.{2,})$/;
  var DEV = /\b(nouvel appareil|nouveaux appareils|nouveau (truc|gadget|bluetooth|capteur|module|boitier)|j ai (achete|branche|connecte|ajoute)|regarde s il y a|cherche (un |des )?(nouvel|nouveaux)|detecte|scanne)\b|\b(quels|liste).{0,20}appareils\b|\bmes appareils connectes\b/;
  var LISTE = /\b(quels|liste|combien).{0,20}appareils\b|\bmes appareils connectes\b/;
  var ready = null;
  // Cherche ce qui est nouveau : on compare avec la dernière liste vue (rien n'est écrit en dur)
  async function devices(text) {
    try {
      var r = await fetch("/api/maison/devices"), d = await r.json();
      if (!d.devices) return { reply: d.reply || "Je n'arrive pas à voir ta maison pour l'instant." };
      var old = null; try { old = JSON.parse(localStorage.getItem("jarvis_devs") || "null"); } catch (e) {}
      var ids = d.devices.map(function (x) { return x.id; });
      try { localStorage.setItem("jarvis_devs", JSON.stringify(ids)); } catch (e) {}
      if (LISTE.test(norm(text))) return { reply: d.devices.length ? "Je vois " + d.devices.length + " appareils : " + d.devices.slice(0, 12).map(function (x) { return x.name; }).join(", ") + (d.devices.length > 12 ? " et d'autres." : ".") : "Je ne vois encore aucun appareil dans ta maison." };
      if (!old) return { reply: d.devices.length ? "C'est la première fois que je regarde : je vois " + d.devices.length + " appareils. La prochaine fois, je te dirai ce qui est nouveau." : "Je ne vois encore aucun appareil. Branche-le, ajoute-le dans l'appli Home Assistant (Réglages, Appareils, Ajouter), puis redis-moi de regarder." };
      var neu = d.devices.filter(function (x) { return old.indexOf(x.id) < 0; });
      if (neu.length) return { reply: "J'ai trouvé du nouveau : " + neu.slice(0, 8).map(function (x) { return x.name; }).join(", ") + ". Tu peux déjà me le commander." };
      return { reply: "Rien de nouveau pour l'instant. Allume l'appareil et mets-le en mode connexion, ajoute-le dans l'appli Home Assistant (Réglages, Appareils, Ajouter), puis redis-moi de regarder." };
    } catch (e) { return { reply: "Je n'arrive pas à joindre le serveur. Vérifie ta connexion." }; }
  }
  function can(text) {
    var n = norm(text).replace(/^jarvis /, "");
    if (DEV.test(n) && n.split(" ").length < 20) return Promise.resolve(true);
    var maybe = (VERB.test(n) && THING.test(n)) || /^(passe|joue) (?!le |la |l )\S+/.test(n);
    if (!maybe || n.split(" ").length > 30) return Promise.resolve(false);
    if (!ready) ready = fetch("/api/maison/status").then(function (r) { return r.json(); }).then(function (d) { return !!d.ready; }, function () { return false; });
    return ready;
  }
  async function run(text, pin) {
    if (DEV.test(norm(text).replace(/^jarvis /, ""))) return devices(text);
    var h = { "Content-Type": "application/json" }; if (pin) h["x-jarvis-pin"] = pin;
    try {
      var r = await fetch("/api/maison/do", { method: "POST", headers: h, body: JSON.stringify({ text: text }) });
      var d = await r.json();
      if (!d.needPin) { try { if (window.jarvisJournal) window.jarvisJournal.add("maison", d.reply || "C'est fait."); } catch (e) {} }   // le carnet partagé
      return { reply: d.reply || "C'est fait.", needPin: !!d.needPin };
    } catch (e) { return { reply: "Je n'arrive pas à joindre le serveur. Vérifie ta connexion." }; }
  }
  window.jarvisMaison = { can: can, run: run };

  // Dans l'écran principal : on se branche devant « ask »
  if (typeof window.ask === "function" && typeof add === "function" && typeof msgs !== "undefined") {
    var orig = window.ask;
    window.ask = function (text) {
      if (!text || (typeof busy !== "undefined" && busy) || (typeof pending !== "undefined" && pending)) return orig(text);
      return can(text).then(async function (ok) {
        if (!ok) return orig(text);
        var pin = ""; try { pin = localStorage.getItem("jarvis_pin") || ""; } catch (e) {}
        var r = await run(text, pin);
        if (r.needPin) {
          var p = prompt("Code secret de Jarvis :") || "";
          if (p) { try { localStorage.setItem("jarvis_pin", p); } catch (e) {} r = await run(text, p); }
        }
        add(text, "u"); add(r.reply, "j");
        try { record(text, false, r.reply); } catch (e) {}
        try { speak(r.reply); } catch (e) {}
        history.push({ role: "user", content: text }, { role: "assistant", content: r.reply }); history = history.slice(-10);
      });
    };
  }
})();

// Jarvis : la maison. « Allume la lumière du salon », « passe de la musique sur le speaker », « verrouille la porte ».
// Marche seulement quand la maison est branchée (Home Assistant, voir src/maison.js) ; sinon la phrase part vers la discussion normale.
(function () {
  if (window.jarvisMaison) return;
  function norm(s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim(); }
  var VERB = /\b(allume|allumer|eteins|eteindre|eteint|ferme|fermer|ouvre|ouvrir|verrouille|verrouiller|deverrouille|deverrouiller|baisse|monte|augmente|diminue|mets|met|passe|joue|jouer|lance|coupe|stop|arrete|pause|reprends|regle|change)\b/;
  var THING = /\b(lumiere|lumieres|lampe|lampes|led|leds|salon|chambre|cuisine|salle|prise|tele|television|tv|musique|chanson|titre|son|speaker|enceinte|volume|porte|serrure|portail|garage|alarme|ventilateur|clim|climatisation|maison|couleur|rideau|rideaux|volet|volets|veilleuse)\b/;
  var MUSIC = /^(jarvis )?(passe|joue|mets|met|lance) (moi )?(de la |du |la |le |l )?(?!l appli|application|app\b)(.{2,})$/;
  var ready = null;
  function can(text) {
    var n = norm(text).replace(/^jarvis /, "");
    var maybe = (VERB.test(n) && THING.test(n)) || /^(passe|joue) (?!le |la |l )\S+/.test(n);
    if (!maybe || n.split(" ").length > 30) return Promise.resolve(false);
    if (!ready) ready = fetch("/api/maison/status").then(function (r) { return r.json(); }).then(function (d) { return !!d.ready; }, function () { return false; });
    return ready;
  }
  async function run(text, pin) {
    var h = { "Content-Type": "application/json" }; if (pin) h["x-jarvis-pin"] = pin;
    try {
      var r = await fetch("/api/maison/do", { method: "POST", headers: h, body: JSON.stringify({ text: text }) });
      var d = await r.json();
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

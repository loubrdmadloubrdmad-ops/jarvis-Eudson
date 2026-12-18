// Jarvis : la voix. Elle vient toujours du serveur (ElevenLabs, puis la voix naturelle de Google si plus de crédits).
// La voix robotique du téléphone n'est plus jamais utilisée : si aucune voix n'est disponible, Jarvis reste silencieux et te dit pourquoi.
// Version rapide : la réponse est coupée en phrases, toutes les phrases sont préparées en même temps,
// et Jarvis commence à parler dès que la première est prête (au lieu d'attendre toute la réponse).
(function () {
  if (typeof speak !== "function" || typeof player === "undefined") return;

  var MAX_CHARS = 520;      // on ne lit jamais plus que ça à voix haute
  var FIRST = 70;           // première partie très courte : la voix démarre vite
  var NEXT = 260;           // les parties suivantes sont un peu plus longues

  // Coupe le texte en parties : une première courte, puis quelques-unes plus longues
  function split(t) {
    t = String(t).replace(/\s+/g, " ").trim();
    if (t.length > MAX_CHARS) {
      var c = t.slice(0, MAX_CHARS), k = Math.max(c.lastIndexOf(". "), c.lastIndexOf("! "), c.lastIndexOf("? "));
      t = k > 60 ? c.slice(0, k + 1) : c;
    }
    var sents = t.match(/[^.!?…]+(?:[.!?…]+|$)\s*/g) || [t];
    var out = [], cur = "", lim = FIRST;
    // une première phrase trop longue est coupée à la virgule : le début part tout de suite
    var f0 = (sents[0] || "").trim();
    if (f0.length > 90) {
      var cut = Math.max(f0.lastIndexOf(", ", 85), f0.lastIndexOf(" ", 80));
      if (cut > 25) { sents = [f0.slice(0, cut + 1)].concat([f0.slice(cut + 1)], sents.slice(1)); }
    }
    sents.forEach(function (s) {
      s = s.trim(); if (!s) return;
      if (cur && (cur + " " + s).length > lim) { out.push(cur); cur = s; lim = NEXT; }
      else cur = cur ? cur + " " + s : s;
    });
    if (cur) out.push(cur);
    return out.slice(0, 4);
  }

  var token = 0, release = null;

  var baseStop = stopSpeak;
  window.stopSpeak = function () {
    token++;
    if (release) { var r = release; release = null; r(); }
    baseStop();
    try { if (window.JarvisApp && JarvisApp.stopSay) JarvisApp.stopSay(); } catch (e) {}
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
  };

  var lastWarn = 0;
  function warn(t) {
    if (Date.now() - lastWarn < 10 * 60 * 1000) return;     // un seul message toutes les 10 minutes
    lastWarn = Date.now();
    toast(t);
  }

  function getAudio(part) {
    return fetch("/api/speak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: part })
    }).then(function (r) {
      if (r.ok) return r.blob();
      return r.json().then(function (j) { throw new Error((j && j.reply) || ("erreur " + r.status)); }, function () { throw new Error("erreur " + r.status); });
    });
  }

  function playBlob(blob, my) {
    return new Promise(function (ok) {
      if (my !== token) return ok();
      var done = function () { player.removeEventListener("ended", done); player.removeEventListener("error", done); release = null; ok(); };
      release = done;
      player.addEventListener("ended", done); player.addEventListener("error", done);
      try { if (player.src && player.src.indexOf("blob:") === 0) URL.revokeObjectURL(player.src); } catch (e) {}
      player.src = URL.createObjectURL(blob);
      spk.classList.add("talk");
      var p = player.play();
      if (p && p.catch) p.catch(function () { warn("Voix : touche l'écran puis réessaie"); done(); });
    });
  }

  // Prépare la voix : lance tout de suite la fabrication du son.
  // ready = la première partie est prête (ou a échoué) ; play() = commence à parler ; done = fini
  window.speakPrepare = function (text) {
    if (!voiceOn || !text) return null;
    var parts = split(text);
    if (!parts.length) return null;
    var my = ++token;
    var got = parts.map(function (p) { var pr = getAudio(p); pr.catch(function () {}); return pr; });
    var ready = got[0].then(function () { return true; }, function () { return false; });
    var started = false, finish;
    var done = new Promise(function (ok) { finish = ok; });
    function play() {
      if (started) return done; started = true;
      (async function () {
        for (var i = 0; i < got.length; i++) {
          if (my !== token) break;
          var blob;
          try { blob = await got[i]; }
          catch (e) { if (i === 0) { spk.classList.remove("talk"); warn("Voix indisponible : " + String(e.message || "").slice(0, 90)); break; } continue; }
          if (my !== token) break;
          await playBlob(blob, my);
        }
        if (my === token) spk.classList.remove("talk");
        finish();
      })();
      return done;
    }
    return { ready: ready, play: play, done: done };
  };

  window.speak = function (text) {
    var g = window.speakPrepare(text);
    return g ? g.play() : Promise.resolve();
  };
})();

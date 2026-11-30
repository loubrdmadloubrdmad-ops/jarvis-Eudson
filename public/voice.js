// Jarvis : la voix. Elle vient toujours du serveur (ElevenLabs, puis la voix naturelle de Google si plus de crédits).
// La voix robotique du téléphone n'est plus jamais utilisée : si aucune voix n'est disponible, Jarvis reste silencieux et te dit pourquoi.
(function () {
  if (typeof speak !== "function" || typeof player === "undefined") return;

  function shorten(t, n) {
    t = String(t).replace(/\s+/g, " ").trim();
    if (t.length <= n) return t;
    var c = t.slice(0, n), k = Math.max(c.lastIndexOf(". "), c.lastIndexOf("! "), c.lastIndexOf("? "));
    return k > 60 ? c.slice(0, k + 1) : c;
  }

  var baseStop = stopSpeak;
  window.stopSpeak = function () {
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

  window.speak = async function (text) {
    if (!voiceOn || !text) return;
    try {
      var r = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: shorten(text, 400) })
      });
      if (!r.ok) {
        var m = ""; try { m = (await r.json()).reply || ""; } catch (e) {}
        spk.classList.remove("talk");
        warn("Voix indisponible" + (m ? " : " + m.slice(0, 90) : ""));
        return;
      }
      var blob = await r.blob();
      if (player.src && player.src.startsWith("blob:")) URL.revokeObjectURL(player.src);
      player.src = URL.createObjectURL(blob);
      spk.classList.add("talk");
      await player.play();
    } catch (e) {
      spk.classList.remove("talk");
      warn("Voix : touche l'écran puis réessaie");
    }
  };
})();

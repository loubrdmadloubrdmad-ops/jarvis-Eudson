// ================= Écran d'entrée de Jarvis (splash) : anneaux vivants, poussière lumineuse, nom qui apparaît, puis fondu vers l'appli =================
// Léger pour le téléphone : on n'anime que transform et opacity, 60 petits points seulement, tout s'arrête et disparaît à la fin.
(function () {
  if (window.__splash || !document.body) return;
  window.__splash = true;
  var reduce = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  var MIN = reduce ? 800 : 3000;      // durée minimale de l'animation (ms)
  var MAX = 7000;                     // sécurité : on ne bloque jamais plus longtemps
  var t0 = Date.now(), done = false, raf = 0;

  var css = document.createElement("style");
  css.textContent =
    "#spl{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;overflow:hidden;" +
    "background:radial-gradient(ellipse at 50% 42%,#1c1f25 0%,#0b0c0f 50%,#030304 100%);color:#e8ebf0;" +
    "font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;touch-action:manipulation;" +
    "transition:opacity .75s ease .12s}" +
    "#spl.out{opacity:0;pointer-events:none}" +
    "#spl canvas{position:absolute;inset:0;width:100%;height:100%}" +
    "#spl .sg{position:relative;display:flex;flex-direction:column;align-items:center;transition:transform .8s cubic-bezier(.4,0,.2,1),opacity .6s ease}" +
    "#spl.out .sg{transform:scale(1.18);opacity:0}" +
    "#spl svg{width:min(62vw,250px);height:auto;display:block;overflow:visible;opacity:0;transform:scale(.55);" +
    "animation:splIn 1.1s cubic-bezier(.2,.85,.25,1) .1s forwards}" +
    "#spl svg *{transform-origin:0 0}" +
    "#spl .r1{animation:splCw 26s linear infinite}" +
    "#spl .r2{animation:splCcw 11s linear infinite}" +
    "#spl .r3{animation:splCw 6s linear infinite}" +
    "#spl .core{animation:splPulse 1.7s ease-in-out infinite alternate}" +
    "#spl .shock{opacity:0;animation:splShock 1.1s cubic-bezier(.15,.7,.3,1) 1.35s forwards}" +
    "#spl .wm{display:flex;margin-top:30px;font-size:clamp(30px,9.5vw,44px);font-weight:300;letter-spacing:.34em;padding-left:.34em;color:#f1f3f6}" +
    "#spl .wm span{display:inline-block;opacity:0;transform:translateY(16px) scale(1.18);filter:blur(8px);" +
    "animation:splLet .75s cubic-bezier(.2,.8,.2,1) forwards}" +
    "#spl .sub{margin-top:12px;font-size:12px;letter-spacing:.42em;padding-left:.42em;color:#8f96a3;opacity:0;animation:splFade .9s ease 2.2s forwards}" +
    "#spl .pb{margin-top:34px;width:110px;height:2px;border-radius:2px;background:rgba(255,255,255,.12);overflow:hidden;opacity:0;animation:splFade .6s ease .6s forwards}" +
    "#spl .pb i{display:block;width:100%;height:100%;background:linear-gradient(90deg,#8f96a3,#fff);transform:scaleX(0);transform-origin:0 50%}" +
    "@keyframes splIn{to{opacity:1;transform:none}}" +
    "@keyframes splCw{to{transform:rotate(360deg)}}" +
    "@keyframes splCcw{to{transform:rotate(-360deg)}}" +
    "@keyframes splPulse{from{transform:scale(.92);opacity:.85}to{transform:scale(1.1);opacity:1}}" +
    "@keyframes splShock{0%{opacity:.9;transform:scale(.4)}100%{opacity:0;transform:scale(3.4)}}" +
    "@keyframes splLet{to{opacity:1;transform:none;filter:blur(0)}}" +
    "@keyframes splFade{to{opacity:1}}" +
    "@keyframes splBar{to{transform:scaleX(1)}}";
  document.head.appendChild(css);

  var NS = "http://www.w3.org/2000/svg";
  var box = document.createElement("div"); box.id = "spl"; box.setAttribute("aria-hidden", "true");
  var cv = document.createElement("canvas"); box.appendChild(cv);
  var sg = document.createElement("div"); sg.className = "sg"; box.appendChild(sg);
  sg.innerHTML =
    '<svg viewBox="-120 -120 240 240">' +
      '<defs>' +
        '<radialGradient id="splc"><stop offset="0" stop-color="#fff"/><stop offset=".25" stop-color="#e3e6eb"/><stop offset=".6" stop-color="#7d838e" stop-opacity=".55"/><stop offset="1" stop-color="#3a3d44" stop-opacity="0"/></radialGradient>' +
        '<linearGradient id="splr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#7d838e"/></linearGradient>' +
      '</defs>' +
      '<g class="r1"><circle r="112" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="1.2" pathLength="240" stroke-dasharray="1 3"/></g>' +
      '<g class="r2"><circle r="98" fill="none" stroke="url(#splr)" stroke-width="2.4" stroke-linecap="round" pathLength="100" stroke-dasharray="17 8"/></g>' +
      '<g class="r3"><circle r="80" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.3" stroke-linecap="round" pathLength="100" stroke-dasharray="22 28"/></g>' +
      '<circle r="62" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="1"/>' +
      '<g class="core"><circle r="56" fill="url(#splc)"/><circle r="11" fill="#fff"/></g>' +
      '<circle class="shock" r="40" fill="none" stroke="#fff" stroke-width="1.6"/>' +
    '</svg>' +
    '<div class="wm"></div><div class="sub">ASSISTANT PERSONNEL</div><div class="pb"><i></i></div>';
  var wm = sg.querySelector(".wm");
  "JARVIS".split("").forEach(function (ch, i) {
    var s = document.createElement("span"); s.textContent = ch; s.style.animationDelay = (1.5 + i * 0.09).toFixed(2) + "s"; wm.appendChild(s);
  });
  var bar = sg.querySelector(".pb i"); bar.style.animation = "splBar " + MIN + "ms cubic-bezier(.4,0,.2,1) .6s forwards";
  document.body.appendChild(box);

  // ---------- Poussière lumineuse (canvas léger) ----------
  var ctx = cv.getContext && cv.getContext("2d"), W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), cx = 0, cy = 0, pts = [];
  function size() {
    W = box.clientWidth; H = box.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var o = sg.querySelector("svg").getBoundingClientRect();
    cx = o.left + o.width / 2; cy = o.top + o.height / 2;
  }
  size(); window.addEventListener("resize", size);
  if (!reduce && ctx) {
    var N = 60;
    for (var i = 0; i < N; i++) {
      pts.push({ a: Math.random() * 6.283, r0: 190 + Math.random() * Math.max(W, H) * 0.6, rt: 128 + Math.random() * 90,
        w: (Math.random() < .5 ? -1 : 1) * (0.12 + Math.random() * 0.35), s: 0.7 + Math.random() * 1.5, p: Math.random() * 6.283, d: Math.random() * 0.5 });
    }
  }
  var last = 0, outAt = 0;
  function frame(now) {
    if (done && !box.parentNode) return;
    raf = requestAnimationFrame(frame);
    if (!ctx || document.hidden) return;
    var t = (Date.now() - t0) / 1000, dt = Math.min((now - last) / 1000 || 0.016, 0.05); last = now;
    var ex = outAt ? Math.min((Date.now() - outAt) / 700, 1) : 0;
    ctx.clearRect(0, 0, W, H);
    for (var k = 0; k < pts.length; k++) {
      var q = pts[k];
      var u = Math.min(Math.max((t - q.d) / 1.5, 0), 1); u = 1 - Math.pow(1 - u, 3);   // les points glissent vers l'orbe
      q.a += q.w * dt * (0.4 + u);
      var r = q.r0 + (q.rt - q.r0) * u; r *= 1 + ex * 2.2;
      var al = (0.15 + 0.55 * u) * (0.6 + 0.4 * Math.sin(t * 2 + q.p)) * (1 - ex);
      ctx.globalAlpha = al; ctx.fillStyle = "#e8ebf0";
      ctx.beginPath(); ctx.arc(cx + Math.cos(q.a) * r, cy + Math.sin(q.a) * r * 0.92, q.s, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  if (ctx && !reduce) raf = requestAnimationFrame(frame);

  // ---------- Fin : fondu doux vers l'écran principal ----------
  function finish() {
    if (done) return; done = true; outAt = Date.now();
    box.classList.add("out");
    setTimeout(function () {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", size);
      if (box.parentNode) box.parentNode.removeChild(box);
      if (css.parentNode) css.parentNode.removeChild(css);
    }, 1000);
  }
  var loaded = document.readyState === "complete";
  if (!loaded) window.addEventListener("load", function () { loaded = true; check(); });
  function check() {
    var spent = Date.now() - t0;
    if ((loaded && spent >= MIN) || spent >= MAX) finish();
    else if (!done) setTimeout(check, Math.max(60, Math.min(250, MIN - spent)));
  }
  check();
  // un toucher après un instant : on passe directement à l'appli
  box.addEventListener("pointerdown", function () { if (Date.now() - t0 > 700) finish(); });
})();

// Correctif d'affichage : les cartes de code ne doivent jamais s'écraser quand la discussion est longue
(function () {
  var f = document.createElement("style");
  f.textContent = ".code{flex:none !important}.m{flex:none}";
  document.head.appendChild(f);
})();

// Bandeau "Installer Jarvis" : apparaît tout seul à l'ouverture du site
(function () {
  var standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  if (standalone) return;
  try { if (Date.now() - Number(localStorage.getItem("jarvis_inst_x") || 0) < 3 * 86400000) return; } catch (e) {}

  var st = document.createElement("style");
  st.textContent =
    "#inst{position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 68px);transform:translateX(-50%);z-index:60;" +
    "width:min(92vw,400px);display:flex;align-items:center;gap:10px;padding:10px 10px 10px 16px;border-radius:999px;" +
    "background:#0b0b0d;border:1px solid rgba(255,255,255,.55);box-shadow:0 0 18px rgba(220,228,240,.3);color:#e8ebf0;" +
    "font:14px system-ui,sans-serif}" +
    "#inst span{flex:1;line-height:1.25}" +
    "#inst b{flex:none;background:#d9dde4;color:#000;border:0;border-radius:999px;padding:9px 14px;font:600 14px system-ui,sans-serif;cursor:pointer}" +
    "#inst i{flex:none;font-style:normal;width:30px;height:30px;display:grid;place-items:center;color:#8e939c;font-size:20px;cursor:pointer}";
  document.head.appendChild(st);

  var box = null, ev = null;
  function close(save) {
    if (box) { box.remove(); box = null; }
    if (save) { try { localStorage.setItem("jarvis_inst_x", String(Date.now())); } catch (e) {} }
  }
  function show(text, btn, fn) {
    if (box) box.remove();
    box = document.createElement("div"); box.id = "inst";
    var s = document.createElement("span"); s.textContent = text; box.appendChild(s);
    if (btn) { var b = document.createElement("b"); b.textContent = btn; b.onclick = fn; box.appendChild(b); }
    var x = document.createElement("i"); x.textContent = "×"; x.onclick = function () { close(true); }; box.appendChild(x);
    document.body.appendChild(box);
  }

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); ev = e;
    show("Installer Jarvis sur ton téléphone", "Installer", function () {
      ev.prompt();
      ev.userChoice.then(function () { ev = null; close(false); });
    });
  });
  window.addEventListener("appinstalled", function () { close(false); });

  // Si Chrome ne propose pas l'installation automatique : on explique quoi toucher
  setTimeout(function () {
    if (!box && /Android/i.test(navigator.userAgent)) {
      show("Pour installer : touche ⋮ puis « Ajouter à l'écran d'accueil »");
    }
  }, 2500);
})();

// ---------- Images : "fais-moi une image de..." ----------
(function () {
  var st = document.createElement("style");
  st.textContent =
    ".m.gen{background:none;border:0;padding:0;border-radius:0}" +
    ".m.gen img{display:block;width:min(300px,76vw);aspect-ratio:1/1;object-fit:cover;border-radius:24px;cursor:pointer}" +
    ".m.gen button{margin-top:8px;background:#d9dde4;color:#000;border:0;border-radius:999px;padding:8px 14px;font:600 13px system-ui,sans-serif;cursor:pointer}";
  document.head.appendChild(st);

  if (typeof ask !== "function") return;
  var orig = ask;
  var norm = function (s) { return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); };
  var A = /\b(fais|fait|faire|genere|generer|cree|creer|dessine|dessiner|donne|montre|imagine|invente)\b.{0,30}\b(image|photo|illustration|dessin|logo|affiche|wallpaper|portrait|visuel|fond d.ecran)s?\b/;
  var B = /^\s*(une?\s+)?(image|photo|dessin|illustration)\s+(de|d.)/;
  function isImg(t) { var n = norm(t); return A.test(n) || B.test(n); }

  window.ask = function (text) {
    if (!text || busy || (typeof pending !== "undefined" && pending) || !isImg(text)) return orig(text);
    return makeImage(text);
  };

  async function makeImage(text) {
    busy = true; stopSpeak();
    add(text, "u");
    var wait = document.createElement("div");
    wait.className = "m j dots"; wait.innerHTML = "<i></i><i></i><i></i>";
    msgs.appendChild(wait); msgs.scrollTop = msgs.scrollHeight;
    var data = {}, status = 0;
    try {
      var r = await fetch("/api/image", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: text })
      });
      status = r.status;
      try { data = await r.json(); } catch (e) {}
    } catch (e) { data = { reply: "Je n'arrive pas à joindre le serveur. Vérifie ta connexion." }; }
    wait.remove();
    var said;
    if (data.image) {
      var d = document.createElement("div"); d.className = "m j gen";
      var im = document.createElement("img"); im.src = data.image; im.className = "zoomable"; im.alt = "Image créée";
      var b = document.createElement("button"); b.textContent = "Télécharger";
      b.onclick = function () { var a = document.createElement("a"); a.href = data.image; a.download = "jarvis-image.jpg"; a.click(); };
      d.append(im, b); msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight;
      said = "Voilà ton image, mon gars.";
      record(text, false, "🖼 Image créée.");
    } else {
      said = data.reply || ("Erreur du serveur (" + status + ")");
      add(said, "j");
    }
    speak(said);
    history.push({ role: "user", content: text }, { role: "assistant", content: data.image ? "(image créée)" : said });
    history = history.slice(-10);
    busy = false;
  }
})();

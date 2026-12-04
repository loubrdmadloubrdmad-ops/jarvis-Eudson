// Jarvis : le compte. Écran « Crée ton compte » (la mallette tombe, s'ouvre, le formulaire en sort),
// connexion avec Google, et sauvegarde automatique de tes données : si tu perds l'appli, tu te reconnectes et tout revient.
(function () {
  if (window.__compte) return;
  window.__compte = true;

  var KEYS = ["jarvis_convs", "jarvis_memory", "jarvis_links", "jarvis_links_del", "jarvis_prof", "jarvis_voice", "jarvis_autosend", "jarvis_confirm", "jarvis_fs"];
  var IN_APP = !!(window.JarvisApp);
  var cfg = null, root = null, lastSig = "", timer = 0;

  function get(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function parse(s, d) { try { var v = JSON.parse(s); return v == null ? d : v; } catch (e) { return d; } }
  function say(t) { try { toast(t); } catch (e) {} }
  function el(t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }

  function token() { return get("jarvis_token", ""); }
  function profile() { return parse(get("jarvis_account", ""), null); }

  function api(path, body) {
    return fetch("/api/account/" + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j.__s = r.status; return j; }); })
      .catch(function () { return { __s: 0, reply: "Pas de connexion." }; });
  }

  // ---------- Données sauvegardées ----------
  function collect() {
    var o = {};
    KEYS.forEach(function (k) { var v = get(k, null); if (v !== null) o[k] = v; });
    return o;
  }
  function sig() { try { return JSON.stringify(collect()).length + ":" + (get("jarvis_convs", "").slice(-60)) + (get("jarvis_memory", "")); } catch (e) { return ""; } }
  function union(a, b, keyOf) {
    var m = {}, out = [];
    (Array.isArray(a) ? a : []).concat(Array.isArray(b) ? b : []).forEach(function (x) { var k = keyOf(x); if (k && !m[k]) { m[k] = 1; out.push(x); } });
    return out;
  }
  // Remet dans le téléphone ce que le compte a gardé, sans rien écraser
  function restore(data) {
    data = data || {};
    var i;
    // discussions : on garde tout, la version la plus récente de chacune
    var loc = parse(get("jarvis_convs", "[]"), []), srv = parse(data.jarvis_convs || "[]", []), map = {};
    loc.concat(srv).forEach(function (c) { if (c && c.id && (!map[c.id] || (c.t || 0) >= (map[c.id].t || 0))) map[c.id] = c; });
    var convsAll = Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return (b.t || 0) - (a.t || 0); }).slice(0, 100);
    try { convs.splice.apply(convs, [0, convs.length].concat(convsAll)); saveConvs(); try { drawList(); } catch (e) {} }
    catch (e) { put("jarvis_convs", JSON.stringify(convsAll)); }
    // mémoire et liens : on additionne
    put("jarvis_memory", JSON.stringify(union(parse(get("jarvis_memory", "[]"), []), parse(data.jarvis_memory || "[]", []), function (x) { return typeof x === "string" && x; }).slice(-40)));
    var kl = function (x) { return x == null ? "" : JSON.stringify(x); };
    put("jarvis_links", JSON.stringify(union(parse(get("jarvis_links", "[]"), []), parse(data.jarvis_links || "[]", []), kl)));
    put("jarvis_links_del", JSON.stringify(union(parse(get("jarvis_links_del", "[]"), []), parse(data.jarvis_links_del || "[]", []), kl)));
    // réglages : ceux du compte, seulement si le téléphone n'en a pas
    ["jarvis_prof", "jarvis_voice", "jarvis_autosend", "jarvis_confirm", "jarvis_fs"].forEach(function (k) {
      if (get(k, null) === null && typeof data[k] === "string") put(k, data[k]);
    });
    try { if (window.jarvisReglages && data.jarvis_fs) document.dispatchEvent(new Event("jarvis-fs")); } catch (e) {}
  }
  // Jarvis t'appelle par ton prénom
  function rememberName(p) {
    if (!p || !p.prenom) return;
    var m = parse(get("jarvis_memory", "[]"), []);
    m = m.filter(function (x) { return !/^Mon prénom est /.test(x); });
    m.push("Mon prénom est " + p.prenom + (p.nom ? " (nom de famille : " + p.nom + ")" : ""));
    put("jarvis_memory", JSON.stringify(m.slice(-40)));
  }

  function saveNow() {
    var t = token(); if (!t) return Promise.resolve(false);
    lastSig = sig();
    return api("save", { token: t, data: collect() }).then(function (r) {
      if (r.__s === 401) { del("jarvis_token"); return false; }      // connexion expirée : on garde tes données sur le téléphone
      return !!r.ok;
    });
  }
  function startAutosave() {
    if (timer) return;
    lastSig = sig();
    timer = setInterval(function () { if (token() && sig() !== lastSig) saveNow(); }, 20000);
    document.addEventListener("visibilitychange", function () { if (document.hidden && token() && sig() !== lastSig) saveNow(); });
  }

  // ---------- Style de l'écran ----------
  var css = el("style");
  css.textContent =
    "#cp{position:fixed;inset:0;z-index:70;background:#1e1e1e;overflow:hidden;color:#fff;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;" +
    "--W:210px;--H:78px;--D:70px;animation:cpin .35s ease both}" +
    "#cp.out{animation:cpout .4s ease forwards;pointer-events:none}" +
    "@keyframes cpin{from{opacity:0}to{opacity:1}}@keyframes cpout{to{opacity:0}}" +
    "#cp .cpx{position:absolute;right:16px;top:calc(env(safe-area-inset-top) + 14px);width:44px;height:44px;border:0;background:none;color:#aaa;font-size:30px;line-height:1;z-index:5;cursor:pointer}" +
    "#cpcase{position:absolute;left:50%;top:50%;width:0;height:0;animation:CPCASE 6s linear forwards}" +
    "#cpsh{position:absolute;left:50%;top:calc(50% + 62px);width:260px;height:26px;margin-left:-130px;border-radius:50%;background:radial-gradient(rgba(0,0,0,.6),rgba(0,0,0,0) 70%);animation:CPSH 6s linear forwards}" +
    "#cpper{position:absolute;left:0;top:0;perspective:900px}" +
    "#cpbox{position:absolute;left:0;top:0;transform-style:preserve-3d;transform:rotateX(-26deg) rotateY(-18deg)}" +
    "#cp .f{position:absolute;left:calc(var(--W) / -2);top:calc(var(--H) / -2);backface-visibility:hidden}" +
    "#cp .lea{background:radial-gradient(circle at 30% 20%,rgba(255,255,255,.18),rgba(255,255,255,0) 55%),linear-gradient(145deg,#b4682b,#7b3d14 70%);border:1px solid #4a230a}" +
    "#cp .front{width:var(--W);height:var(--H);transform:translateZ(calc(var(--D) / 2));border-radius:10px}" +
    "#cp .back{width:var(--W);height:var(--H);transform:rotateY(180deg) translateZ(calc(var(--D) / 2))}" +
    "#cp .left,#cp .right{width:var(--D);height:var(--H);left:calc(var(--D) / -2)}" +
    "#cp .left{transform:rotateY(-90deg) translateZ(calc(var(--W) / 2));filter:brightness(.7)}" +
    "#cp .right{transform:rotateY(90deg) translateZ(calc(var(--W) / 2));filter:brightness(.85)}" +
    "#cp .bottom{width:var(--W);height:var(--D);top:calc(var(--D) / -2);transform:rotateX(-90deg) translateZ(calc(var(--H) / 2));filter:brightness(.5)}" +
    "#cp .inner{width:calc(var(--W) - 10px);height:calc(var(--D) - 10px);left:calc((var(--W) - 10px) / -2);top:calc((var(--D) - 10px) / -2);transform:rotateX(90deg) translateZ(calc(var(--H) / 2 - 8px));background:radial-gradient(#fff6c8,#7a4a1c 60%,#2a1406);backface-visibility:visible}" +
    "#cp .stitch{position:absolute;inset:7px;border:1.5px dashed rgba(255,226,170,.55);border-radius:6px}" +
    "#cp .latch{position:absolute;top:2px;width:26px;height:20px;border-radius:5px;background:linear-gradient(#ffe38a,#c8921c);border:1px solid #7c5610;box-shadow:0 2px 3px rgba(0,0,0,.5);animation:CPLATCH 6s linear forwards}" +
    "#cp .latch:after{content:'';position:absolute;left:9px;top:6px;width:6px;height:6px;border-radius:50%;background:#7c5610}" +
    "#cphinge{position:absolute;left:0;top:calc(var(--H) / -2);transform-style:preserve-3d;transform:translateZ(calc(var(--D) / -2));animation:CPLID 6s linear forwards}" +
    "#cp .ltop{position:absolute;width:var(--W);height:var(--D);left:calc(var(--W) / -2);top:0;transform-origin:50% 0;transform:rotateX(90deg);border-radius:10px;backface-visibility:visible}" +
    "#cp .lfront{position:absolute;width:var(--W);height:30px;left:calc(var(--W) / -2);top:0;transform-origin:50% 0;transform:translateZ(var(--D));border-radius:0 0 10px 10px}" +
    "#cp .handle{position:absolute;left:50%;bottom:10px;width:70px;height:16px;margin-left:-35px;border:6px solid #3b1c08;border-radius:10px;box-shadow:0 2px 0 rgba(255,255,255,.12)}" +
    "#cpbeam{position:absolute;left:50%;top:50%;width:230px;height:420px;margin-left:-115px;margin-top:-420px;opacity:0;background:linear-gradient(to top,rgba(255,238,170,.55),rgba(255,238,170,0));clip-path:polygon(35% 100%,65% 100%,100% 0,0 0);animation:CPBEAM 6s linear forwards}" +
    "#cpform{position:absolute;left:50%;top:50%;width:min(320px,calc(100vw - 40px));margin-left:calc(min(320px,calc(100vw - 40px)) / -2);transform:translateY(-52%);text-align:center;opacity:0;" +
    "animation:CPFORM 6s cubic-bezier(.2,.8,.2,1) forwards}" +
    "#cp.skip #cpcase,#cp.skip #cpsh,#cp.skip #cpbeam{display:none}" +
    "#cp.skip #cpform{animation:none;opacity:1}" +
    "#cpform h1{margin:0;font-size:30px;font-weight:800;letter-spacing:-.3px}" +
    "#cpform p{margin:8px 0 18px;color:#b9b9b9;font-size:14px;line-height:1.4}" +
    "#cpform label{display:block;font-size:14px;margin:12px 0 8px;color:#e6e6e6}" +
    "#cpform .fld{height:50px;border-radius:9px;background:#fff;display:flex;align-items:center;gap:10px;padding:0 14px;margin-bottom:10px;text-align:left}" +
    "#cpform .fld svg{width:20px;height:20px;fill:none;stroke:#333;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;flex:none}" +
    "#cpform .fld input{flex:1;min-width:0;border:0;outline:0;background:none;font:inherit;font-size:16px;color:#111}" +
    "#cpform .btn{display:block;width:100%;height:50px;border:0;border-radius:5px;background:#17a073;color:#fff;font:700 16px system-ui,sans-serif;margin-top:14px;cursor:pointer}" +
    "#cpform .btn:active{filter:brightness(.9)}#cpform .btn[disabled]{opacity:.6}" +
    "#cpform .lnk{display:inline-block;margin-top:16px;background:none;border:0;color:#9db7ff;font-size:14px;cursor:pointer;font-family:inherit}" +
    "#cpform .err{color:#ff8a8a;font-size:13px;min-height:18px;margin-top:8px}" +
    "#cpform .g{display:flex;justify-content:center;min-height:44px;margin:6px 0 2px}" +
    "#cpform .gb{background:#fff;color:#222}" +
    "#cpform .it{opacity:0;transform:translateY(14px);animation:CPIT .5s ease forwards}" +
    "@keyframes CPIT{to{opacity:1;transform:none}}" +
    "@keyframes CPCASE{0%{transform:translateY(-640px) rotate(14deg)}12%{transform:translateY(0) rotate(0) scale(1.08,.9)}14.5%{transform:translateY(0) scale(1,1)}22%{transform:translateY(-110px) rotate(-7deg)}30%{transform:translateY(0) rotate(0) scale(1.05,.94)}32%{transform:translateY(0) scale(1,1)}38%{transform:translateY(-52px) rotate(5deg)}44%{transform:translateY(0) rotate(0) scale(1.03,.97)}46%,64%{transform:translateY(0) scale(1,1)}80%{transform:translateY(40px) scale(.85);opacity:1}92%,100%{transform:translateY(240px) scale(.7);opacity:0}}" +
    "@keyframes CPSH{0%{opacity:0;transform:scale(.3)}12%{opacity:1;transform:scale(1)}22%{transform:scale(.7)}30%{transform:scale(1)}38%{transform:scale(.85)}44%,64%{transform:scale(1);opacity:1}92%,100%{opacity:0;transform:scale(.6)}}" +
    "@keyframes CPLID{0%,48%{transform:translateZ(calc(var(--D) / -2)) rotateX(0)}58%{transform:translateZ(calc(var(--D) / -2)) rotateX(-18deg)}66%,100%{transform:translateZ(calc(var(--D) / -2)) rotateX(-112deg)}}" +
    "@keyframes CPLATCH{0%,44%{transform:translateY(0)}48%{transform:translateY(-6px) rotate(-10deg)}52%,100%{transform:translateY(-6px) rotate(-10deg);opacity:1}}" +
    "@keyframes CPBEAM{0%,60%{opacity:0}68%{opacity:1}84%{opacity:.55}100%{opacity:0}}" +
    "@keyframes CPFORM{0%,64%{opacity:0;transform:translateY(calc(-52% + 120px)) scale(.15)}78%{opacity:1;transform:translateY(-52%) scale(1)}100%{opacity:1;transform:translateY(-52%)}}" +
    "@media (prefers-reduced-motion:reduce){#cp *{animation-duration:.01s !important;animation-delay:0s !important}}";
  document.head.appendChild(css);

  var USER = '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>';
  var MAIL = '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>';
  var KEY = '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

  function build() {
    var c = el("div"); c.id = "cp";
    c.innerHTML =
      '<button class="cpx" type="button" aria-label="Fermer">&times;</button>' +
      '<div id="cpbeam"></div><div id="cpsh"></div>' +
      '<div id="cpcase"><div id="cpper"><div id="cpbox">' +
      '<div class="f lea bottom"></div><div class="f lea left"></div><div class="f lea right"></div><div class="f lea back"></div><div class="f inner"></div>' +
      '<div class="f lea front"><div class="stitch"></div><span class="latch" style="left:28px"></span><span class="latch" style="right:28px"></span></div>' +
      '<div id="cphinge"><div class="ltop lea"><div class="stitch"></div><div class="handle"></div></div>' +
      '<div class="lfront lea"><span class="latch" style="left:28px;top:3px"></span><span class="latch" style="right:28px;top:3px"></span></div></div>' +
      '</div></div></div>' +
      '<div id="cpform"></div>';
    return c;
  }

  // ---------- Écrans du formulaire ----------
  var form, st = { prenom: "", nom: "", email: "" };
  function item(tag, html, delay, cls) { var e = el(tag, "it" + (cls ? " " + cls : "")); e.innerHTML = html; e.style.animationDelay = delay + "s"; return e; }
  function field(icon, type, ph, key, ac) {
    var d = el("div", "fld it"); d.innerHTML = icon; var i = el("input"); i.type = type; i.placeholder = ph; i.value = st[key] || ""; i.autocomplete = ac || "off";
    if (type === "email") { i.setAttribute("inputmode", "email"); i.autocapitalize = "none"; }
    i.addEventListener("input", function () { st[key] = i.value; });
    d.appendChild(i); return d;
  }
  function stepForm(first) {
    form.textContent = ""; var t = first ? 4.3 : 0.02, s = first ? 0.1 : 0.04, n = 0;
    function nx() { return (t + s * n++).toFixed(2); }
    var h = el("h1", "it", "Crée ton compte"); h.style.animationDelay = nx() + "s"; form.appendChild(h);
    form.appendChild(item("p", "Retrouve Jarvis, tes données et tes fichiers partout", nx()));
    form.appendChild(item("label", "Comment tu t'appelles ? *", nx()));
    var f1 = field(USER, "text", "Prénom", "prenom", "given-name"); f1.style.animationDelay = nx() + "s"; form.appendChild(f1);
    var f2 = field(USER, "text", "Nom", "nom", "family-name"); f2.style.animationDelay = nx() + "s"; form.appendChild(f2);
    form.appendChild(item("label", "Ton adresse email *", nx()));
    var f3 = field(MAIL, "email", "ex. toi@gmail.com", "email", "email"); f3.style.animationDelay = nx() + "s"; form.appendChild(f3);
    var err = el("div", "err it"); err.style.animationDelay = nx() + "s"; form.appendChild(err);
    var b = el("button", "btn it", "Suivant"); b.type = "button"; b.style.animationDelay = nx() + "s"; form.appendChild(b);
    var l = el("button", "lnk it", "J'ai déjà un compte"); l.type = "button"; l.style.animationDelay = nx() + "s"; form.appendChild(l);
    b.addEventListener("click", function () {
      var p = st.prenom.trim(), m = st.email.trim();
      if (!p) { err.textContent = "Dis-moi ton prénom."; return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m)) { err.textContent = "Cet email ne semble pas correct."; return; }
      stepGoogle();
    });
    l.addEventListener("click", function () { stepGoogle(); });
  }

  function stepGoogle() {
    form.textContent = ""; var n = 0;
    function nx() { return (0.02 + 0.05 * n++).toFixed(2); }
    var h = el("h1", "it", "Dernière étape"); h.style.animationDelay = nx() + "s"; form.appendChild(h);
    form.appendChild(item("p", "Connecte-toi avec Google. Comme ça, si tu perds l'appli, tu retrouves tout : discussions, mémoire, réglages.", nx()));
    var err = el("div", "err it"); err.style.animationDelay = nx() + "s";
    if (!IN_APP) {
      var g = el("div", "g it"); g.id = "cpg"; g.style.animationDelay = nx() + "s"; form.appendChild(g); form.appendChild(err);
      loadGoogle(function () {
        try {
          google.accounts.id.initialize({ client_id: cfg.client, callback: function (r) { connecter(r.credential, err); }, ux_mode: "popup" });
          google.accounts.id.renderButton(g, { theme: "filled_blue", size: "large", text: "continue_with", shape: "rectangular", width: 280, locale: "fr" });
        } catch (e) { err.textContent = "Google ne s'est pas chargé. Réessaie."; }
      }, err);
    } else {
      // Dans l'appli Android : Google refuse de s'ouvrir dans l'appli, on passe par le navigateur puis on tape un code
      var go = el("button", "btn gb it", "Continuer avec Google"); go.type = "button"; go.style.animationDelay = nx() + "s"; form.appendChild(go);
      form.appendChild(item("p", "Le navigateur s'ouvre. Connecte-toi, il te donne un code à 6 chiffres. Reviens ici et tape-le :", nx()));
      var f = field(KEY, "text", "Code à 6 chiffres", "code"); f.style.animationDelay = nx() + "s"; f.querySelector("input").setAttribute("inputmode", "numeric"); f.querySelector("input").maxLength = 6; form.appendChild(f);
      form.appendChild(err);
      var ok = el("button", "btn it", "Valider"); ok.type = "button"; ok.style.animationDelay = nx() + "s"; form.appendChild(ok);
      go.addEventListener("click", function () {
        var a = el("a"); a.href = location.origin + "/connexion.html"; a.target = "_blank"; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove();
      });
      ok.addEventListener("click", function () {
        var code = String(st.code || "").replace(/\D/g, "");
        if (code.length !== 6) { err.textContent = "Le code a 6 chiffres."; return; }
        ok.disabled = true; err.textContent = "";
        api("claim", { code: code }).then(function (r) { ok.disabled = false; if (r.token) fini(r); else err.textContent = r.reply || "Code refusé."; });
      });
    }
    var back = el("button", "lnk it", "← Retour"); back.type = "button"; back.style.animationDelay = nx() + "s"; form.appendChild(back);
    back.addEventListener("click", function () { stepForm(false); });
  }

  function loadGoogle(ok, err) {
    if (window.google && google.accounts && google.accounts.id) return ok();
    var s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true;
    s.onload = ok; s.onerror = function () { err.textContent = "Impossible de joindre Google. Vérifie ta connexion."; };
    document.head.appendChild(s);
  }
  function connecter(credential, err) {
    err.textContent = "Connexion…";
    api("login", { credential: credential, prenom: st.prenom.trim(), nom: st.nom.trim() }).then(function (r) {
      if (r.token) fini(r); else err.textContent = r.reply || "La connexion a échoué. Réessaie.";
    });
  }

  function fini(r) {
    put("jarvis_token", r.token); put("jarvis_account", JSON.stringify(r.profile || {}));
    restore(r.data); rememberName(r.profile);
    startAutosave(); saveNow();
    close();
    say("Salut " + ((r.profile && r.profile.prenom) || "") + ", ton compte est connecté. Tes données sont sauvegardées.");
    try { window.dispatchEvent(new Event("jarvis-compte")); } catch (e) {}
  }

  function close() {
    if (!root) return;
    var r = root; root = null; r.classList.add("out");
    setTimeout(function () { r.remove(); }, 450);
  }
  function open(skipAnim) {
    if (root) return;
    root = build(); document.body.appendChild(root);
    if (skipAnim) root.classList.add("skip");
    form = root.querySelector("#cpform");
    root.querySelector(".cpx").addEventListener("click", close);
    stepForm(!skipAnim);
  }

  function logout() {
    var t = token();
    if (t) api("logout", { token: t });
    del("jarvis_token"); del("jarvis_account");
    try { window.dispatchEvent(new Event("jarvis-compte")); } catch (e) {}
  }

  window.jarvisCompte = {
    open: function () { if (cfg && cfg.ready) open(true); else say("Le compte n'est pas encore activé."); },
    state: function () { return { ready: !!(cfg && cfg.ready), logged: !!token(), profile: profile() }; },
    saveNow: saveNow, logout: logout
  };

  // On attend la fin de l'écran d'entrée de Jarvis, pour que la mallette tombe sous tes yeux
  function afterSplash(fn, n) {
    n = n || 0;
    if (!document.getElementById("spl") || n > 60) return setTimeout(fn, 250);
    setTimeout(function () { afterSplash(fn, n + 1); }, 150);
  }

  // ---------- Départ ----------
  fetch("/api/account/config", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (c) {
    cfg = c; if (!c || !c.ready) return;
    if (token()) {
      // déjà connecté : on rafraîchit depuis le compte (récupère ce qui manque), puis on sauvegarde automatiquement
      api("load", { token: token() }).then(function (r) {
        if (r.__s === 401) { del("jarvis_token"); afterSplash(function () { open(false); }); return; }
        if (r.data) { restore(r.data); if (r.profile) put("jarvis_account", JSON.stringify(r.profile)); }
        startAutosave();
      });
    } else {
      afterSplash(function () { open(false); });
    }
  }).catch(function () {});
})();

// Jarvis : écran Paramètres (même style que ChatGPT). S'ouvre avec la roue d'engrenage du menu à gauche.
(function () {
  if (window.__reglages) return;
  window.__reglages = true;
  var REPO = "https://github.com/loubrdmadloubrdmad-ops/jarvis-Eudson";

  function get(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function list(k) { try { var a = JSON.parse(localStorage.getItem(k) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function say(t) { try { toast(t); } catch (e) {} }
  function el(t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }

  // ---------- Taille de la police (s'applique tout de suite et à chaque ouverture) ----------
  var FS = [["petite", "Petite", 0.9], ["normale", "Normale", 1], ["grande", "Grande", 1.15], ["tres", "Très grande", 1.3]];
  function fsName(k) { for (var i = 0; i < FS.length; i++) if (FS[i][0] === k) return FS[i][1]; return "Normale"; }
  function applyFont() {
    var k = get("jarvis_fs", "normale"), v = 1;
    for (var i = 0; i < FS.length; i++) if (FS[i][0] === k) v = FS[i][2];
    document.documentElement.style.setProperty("--fs", String(v));
  }

  // ---------- Style ----------
  var css = el("style");
  css.textContent =
    ".m{font-size:calc(16px * var(--fs,1)) !important}.code pre{font-size:calc(13px * var(--fs,1)) !important}" +
    "#rg{display:none;position:fixed;inset:0;z-index:60;background:#1e1e1e;color:#fff;flex-direction:column;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}" +
    "#rg.on{display:flex;animation:rgin .26s cubic-bezier(.2,.8,.2,1) both}" +
    "@keyframes rgin{from{opacity:0;transform:translateX(26px)}to{opacity:1;transform:none}}" +
    ".rgh{flex:none;position:relative;display:flex;align-items:flex-end;justify-content:center;height:calc(env(safe-area-inset-top) + 72px);padding-bottom:16px;border-bottom:1px solid rgba(255,255,255,.1)}" +
    ".rgh h1{margin:0;font-size:19px;font-weight:500}" +
    ".rgb{position:absolute;left:14px;bottom:9px;width:46px;height:46px;border-radius:50%;border:0;background:#363636;color:#fff;display:grid;place-items:center;cursor:pointer;padding:0}" +
    ".rgb svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}" +
    ".rgc{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:6px 14px calc(env(safe-area-inset-bottom) + 34px)}" +
    ".rgt{color:#9a9a9a;font-size:15px;padding:24px 20px 10px}" +
    ".rgg{background:#2b2b2b;border-radius:26px;overflow:hidden;margin-top:14px}" +
    ".rgt + .rgg{margin-top:0}" +
    ".rgr{display:flex;align-items:center;gap:16px;min-height:60px;padding:8px 18px;width:100%;border:0;background:none;color:#fff;font-size:18px;text-align:left;font-family:inherit;cursor:pointer}" +
    ".rgr:active{background:rgba(255,255,255,.07)}" +
    ".rgr svg.i{width:26px;height:26px;flex:none;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}" +
    ".rgr .l{flex:1;min-width:0;line-height:1.3}" +
    ".rgr .l small{display:block;color:#9a9a9a;font-size:14px;margin-top:2px}" +
    ".rgr .v{color:#9a9a9a;font-size:17px;text-align:right;max-width:44%;line-height:1.25}" +
    ".rgr svg.c{width:20px;height:20px;flex:none;fill:none;stroke:#8a8a8a;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}" +
    ".rgr svg.k{width:24px;height:24px;flex:none;fill:none;stroke:#fff;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}" +
    ".rgr.red{color:#ff6b6b}.rgr.off{opacity:.5}" +
    ".rgn{color:#9a9a9a;font-size:15px;line-height:1.5;padding:12px 20px 0}" +
    ".rgf{color:#8a8a8a;font-size:14px;text-align:center;padding:34px 20px 6px}" +
    ".sw{width:52px;height:32px;border-radius:16px;background:#4b4b4b;position:relative;flex:none;transition:background .2s}" +
    ".sw:after{content:'';position:absolute;left:3px;top:3px;width:26px;height:26px;border-radius:50%;background:#fff;transition:left .2s}" +
    ".sw.on{background:#2f5bff}.sw.on:after{left:23px}";
  document.head.appendChild(css);

  // ---------- Icônes ----------
  function svg(cls, inner) { return '<svg class="' + cls + '" viewBox="0 0 24 24">' + inner + "</svg>"; }
  var IC = {
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    db: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
    aa: '<text x="0.5" y="19" font-size="13" font-weight="700" fill="currentColor" stroke="none" font-family="system-ui,sans-serif">A</text><text x="10" y="19" font-size="19" font-weight="700" fill="currentColor" stroke="none" font-family="system-ui,sans-serif">A</text>',
    spark: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><path d="M19 3v4M17 5h4"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
    bt: '<path d="M7 7l10 10-5 5V2l5 5L7 17"/>',
    spk: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
    mic: '<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21a2 2 0 0 0 4 0"/>',
    phone: '<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
    code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 0 1 5 .5c0 1.5-2.5 2-2.5 3.5M12 17h.01"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    back: '<path d="M15 5l-7 7 7 7"/>'
  };
  var CHEV = svg("c", '<path d="M9 5l7 7-7 7"/>');
  var CHECK = svg("k", '<path d="M5 12l5 5 9-10"/>');

  // ---------- Écran ----------
  var root = el("div"); root.id = "rg";
  var head = el("div", "rgh"), title = el("h1"), back = el("button", "rgb");
  back.type = "button"; back.setAttribute("aria-label", "Retour"); back.innerHTML = svg("", IC.back);
  head.append(back, title);
  var body = el("div", "rgc");
  root.append(head, body);
  document.body.appendChild(root);

  var stack = [];
  function open() { stack = ["main"]; root.classList.remove("on"); void root.offsetWidth; root.classList.add("on"); draw(); }
  function close() { root.classList.remove("on"); stack = []; }
  function go(p) { stack.push(p); draw(); }
  function back1() { if (stack.length > 1) { stack.pop(); draw(); } else close(); }
  back.addEventListener("click", back1);
  var sx = null;
  root.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; }, { passive: true });
  root.addEventListener("touchend", function (e) { if (sx !== null && sx < 40 && e.changedTouches[0].clientX - sx > 90) back1(); sx = null; }, { passive: true });

  // Une ligne : icône, texte, valeur grise, flèche ou interrupteur
  function row(o) {
    var b = el("button", "rgr" + (o.red ? " red" : "") + (o.off ? " off" : "")); b.type = "button";
    var h = "";
    if (o.icon) h += svg("i", IC[o.icon]);
    h += '<span class="l"></span>';
    if (o.value != null) h += '<span class="v"></span>';
    if (o.sw) h += '<span class="sw' + (o.sw.on ? " on" : "") + '"></span>';
    else if (o.check) h += CHECK;
    else if (o.chev !== false && o.go !== false) h += CHEV;
    b.innerHTML = h;
    var l = b.querySelector(".l"); l.textContent = o.label;
    if (o.sub) { var s = el("small", "", o.sub); l.appendChild(s); }
    if (o.value != null) b.querySelector(".v").textContent = o.value;
    b.addEventListener("click", function () {
      if (o.sw) { o.sw.on = !o.sw.on; b.querySelector(".sw").classList.toggle("on", o.sw.on); o.sw.set(o.sw.on); }
      else if (o.run) o.run();
    });
    return b;
  }
  function group(rows) { var g = el("div", "rgg"); rows.forEach(function (r) { g.appendChild(r); }); body.appendChild(g); }
  function heading(t) { body.appendChild(el("div", "rgt", t)); }
  function note(t) { body.appendChild(el("div", "rgn", t)); }
  function link(u) { var a = el("a"); a.href = u; a.target = "_blank"; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove(); }
  function fermerEt(f) { close(); setTimeout(f, 260); }

  function nbConvs() { try { return convs.length; } catch (e) { return list("jarvis_convs").length; } }
  function wakeState() { try { return String(window.JarvisApp.heyState()); } catch (e) { return ""; } }
  function hasWake() { return !!(window.JarvisApp && typeof window.JarvisApp.heyState === "function"); }

  // ---------- Pages ----------
  var PAGES = {
    main: function () {
      title.textContent = "Paramètres";
      var mem = list("jarvis_memory").length;
      var cs = window.jarvisCompte ? window.jarvisCompte.state() : null;
      if (cs && cs.ready) {
        group([row({ icon: "user", label: cs.logged ? ((cs.profile && cs.profile.prenom) || "Mon compte") : "Se connecter", sub: cs.logged ? (cs.profile && cs.profile.email) || "" : "Pour retrouver tes données si tu perds l'appli", run: function () {
          if (cs.logged) go("compte"); else fermerEt(function () { window.jarvisCompte.open(); });
        } })]);
      }
      group([
        row({ icon: "user", label: "Mémoire de Jarvis", value: mem ? String(mem) : "", run: function () { go("mem"); } }),
        row({ icon: "db", label: "Contrôle des données", run: function () { go("data"); } })
      ]);
      heading("App");
      group([
        row({ icon: "aa", label: "Taille de la police", value: fsName(get("jarvis_fs", "normale")), run: function () { go("font"); } }),
        row({ icon: "spark", label: "Personnalisation", run: function () { go("perso"); } }),
        row({ icon: "shield", label: "Antivirus & Sécurité", run: function () { fermerEt(function () { try { window.jarvisSettings.security(); } catch (e) { say("Pas encore chargé"); } }); } }),
        row({ icon: "bt", label: "Se connecter aux appareils", run: function () { fermerEt(function () { try { window.jarvisSettings.devices(); } catch (e) { say("Pas encore chargé"); } }); } })
      ]);
      heading("Audio");
      var vo = true; try { vo = !!voiceOn; } catch (e) { vo = get("jarvis_voice", "on") !== "off"; }
      var rows = [
        row({ icon: "spk", label: "Voix de Jarvis", sw: { on: vo, set: function (v) {
          try { voiceOn = v; var s = document.getElementById("spk"); if (s) s.classList.toggle("off", !v); if (!v) stopSpeak(); } catch (e) {}
          put("jarvis_voice", v ? "on" : "off");
        } } }),
        row({ icon: "mic", label: "Envoyer quand je m'arrête de parler", sw: { on: get("jarvis_autosend", "1") !== "0", set: function (v) { put("jarvis_autosend", v ? "1" : "0"); } } })
      ];
      if (hasWake()) {
        var ws = wakeState();
        rows.push(row({ icon: "bell", label: "Mot de réveil", sub: "Jarvis t'écoute écran éteint", sw: { on: ws === "on" || ws === "starting", set: function (v) {
          try { if (v) window.JarvisApp.heySetup(); else window.JarvisApp.heyStop(); } catch (e) {}
          setTimeout(function () { if (stack[stack.length - 1] === "main") draw(); }, 900);
        } } }));
      } else {
        rows.push(row({ icon: "bell", label: "Mot de réveil", value: "Appli Android", run: function () { say("Le mot de réveil marche dans l'appli Android de Jarvis"); } }));
      }
      group(rows);
      note("Quand tu t'arrêtes de parler, ton message part tout seul. Désactive-le pour l'envoyer toi-même.");
      heading("À propos");
      group([
        row({ icon: "phone", label: "Appli Android", value: "Télécharger", run: function () { link(REPO + "/releases/latest"); } }),
        row({ icon: "refresh", label: "Actualiser Jarvis", value: "Mettre à jour", run: actualiser }),
        row({ icon: "code", label: "Code du projet", run: function () { link(REPO); } })
      ]);
      group([row({ icon: "help", label: "Aide et commentaires", run: function () {
        fermerEt(function () { var i = document.getElementById("inp"); if (i) { i.value = "J'ai un problème avec Jarvis : "; i.dispatchEvent(new Event("input", { bubbles: true })); i.focus(); } });
      } })]);
      body.appendChild(el("div", "rgf", "Généré par IA, à titre indicatif seulement. Utiliser légalement."));
    },

    compte: function () {
      title.textContent = "Compte";
      var cs = window.jarvisCompte ? window.jarvisCompte.state() : { profile: {} }, p = cs.profile || {};
      group([
        row({ icon: "user", label: ((p.prenom || "") + " " + (p.nom || "")).trim() || "Mon compte", sub: p.email || "", go: false }),
        row({ icon: "refresh", label: "Sauvegarder maintenant", go: false, run: function () {
          say("Sauvegarde…");
          window.jarvisCompte.saveNow().then(function (ok) { say(ok ? "Sauvegardé dans ton compte." : "Pas réussi. Vérifie ta connexion."); });
        } })
      ]);
      group([row({ icon: "lock", label: "Se déconnecter", red: true, go: false, run: function () {
        if (confirm("Te déconnecter ? Tes données restent dans ton compte et sur ce téléphone.")) { window.jarvisCompte.logout(); stack = ["main"]; draw(); }
      } })]);
      note("Jarvis sauvegarde tes discussions, ta mémoire, tes liens et tes réglages dans ton compte. Si tu perds l'appli, connecte-toi avec le même compte Google et tout revient.");
    },

    mem: function () {
      title.textContent = "Mémoire de Jarvis";
      var m = list("jarvis_memory");
      if (!m.length) { note("Jarvis ne sait encore rien de spécial sur toi. Dis-lui « retiens que… » et il le gardera."); return; }
      var rows = m.map(function (t, n) {
        return row({ label: t, value: "Oublier", go: false, run: function () {
          var a = list("jarvis_memory"); a.splice(n, 1); put("jarvis_memory", JSON.stringify(a)); draw();
        } });
      });
      group(rows);
      group([row({ icon: "trash", label: "Tout oublier", red: true, go: false, run: function () {
        if (confirm("Effacer toute la mémoire de Jarvis ?")) { del("jarvis_memory"); draw(); }
      } })]);
      note("Voilà ce que Jarvis a retenu de toi. Il s'en sert naturellement dans ses réponses.");
    },

    data: function () {
      title.textContent = "Contrôle des données";
      var rows = [
        row({ icon: "chat", label: "Discussions enregistrées", value: String(nbConvs()), go: false, run: function () {
          if (!nbConvs() || !confirm("Effacer toutes les discussions ?")) return;
          try { convs = []; saveConvs(); newChat(); } catch (e) { del("jarvis_convs"); }
          draw();
        } }),
        row({ icon: "user", label: "Mémoire de Jarvis", value: String(list("jarvis_memory").length), go: false, run: function () {
          if (!list("jarvis_memory").length || !confirm("Effacer la mémoire de Jarvis ?")) return;
          del("jarvis_memory"); draw();
        } }),
        row({ icon: "link", label: "Centre de liens", value: String(list("jarvis_links").length), go: false, run: function () {
          if (!list("jarvis_links").length || !confirm("Vider le Centre de liens ?")) return;
          del("jarvis_links"); del("jarvis_links_del"); draw();
        } })
      ];
      if (get("jarvis_pin", "")) rows.push(row({ icon: "lock", label: "Code secret GitHub", value: "Oublier", go: false, run: function () { del("jarvis_pin"); draw(); } }));
      group(rows);
      note("Touche une ligne pour l'effacer de ce téléphone. Si tu as un compte, la sauvegarde de ton compte garde tout : tu peux le retrouver en te reconnectant.");
    },

    font: function () {
      title.textContent = "Taille de la police";
      var cur = get("jarvis_fs", "normale");
      group(FS.map(function (f) {
        return row({ label: f[1], check: cur === f[0], go: false, run: function () { put("jarvis_fs", f[0]); applyFont(); draw(); } });
      }));
      note("Change la taille des messages dans la discussion.");
    },

    perso: function () {
      title.textContent = "Personnalisation";
      group([
        row({ icon: "spark", label: "Mode professeur permanent", sub: "Sinon, Jarvis devient professeur tout seul quand tu veux apprendre.", sw: { on: get("jarvis_prof", "0") === "1", set: function (v) {
          put("jarvis_prof", v ? "1" : "0"); try { window.jarvisProf.refresh(); } catch (e) {}
        } } }),
        row({ icon: "shield", label: "Confirmer avant d'agir", sub: "Avant d'envoyer un message WhatsApp ou de passer un appel.", sw: { on: get("jarvis_confirm", "1") !== "0", set: function (v) { put("jarvis_confirm", v ? "1" : "0"); } } })
      ]);
      note("Tu peux aussi le dire à voix haute : « sans me demander » ou « demande-moi confirmation ».");
    }
  };

  function actualiser() {
    say("Mise à jour…");
    var jobs = [];
    try { if (navigator.serviceWorker) jobs.push(navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); })); } catch (e) {}
    try { if (window.caches) jobs.push(caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); })); } catch (e) {}
    Promise.all(jobs).then(function () { location.reload(); }, function () { location.reload(); });
  }

  function draw() {
    var p = stack[stack.length - 1] || "main", keep = body.scrollTop;
    body.textContent = "";
    (PAGES[p] || PAGES.main)();
    body.scrollTop = keep;
    back.style.display = "";
  }

  // ---------- Branchement : la roue d'engrenage du menu ouvre cet écran ----------
  applyFont();
  document.addEventListener("jarvis-fs", applyFont);
  window.addEventListener("jarvis-compte", function () { if (root.classList.contains("on")) draw(); });
  var dset = document.getElementById("dset");
  if (dset) dset.addEventListener("click", function (e) { e.stopImmediatePropagation(); var d = document.getElementById("drawer"); try { closeDrawer(); } catch (x) {} open(); }, true);
  (function lier(n) {
    if (window.jarvisSettings) { window.jarvisSettings.open = open; return; }
    if (n < 40) setTimeout(function () { lier(n + 1); }, 250);
  })(0);
  window.jarvisReglages = { open: open, close: close };
})();

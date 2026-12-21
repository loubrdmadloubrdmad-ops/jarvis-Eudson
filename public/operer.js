// Jarvis : opérer le téléphone par la voix.
// « Ouvre YouTube », « Écris à Maman sur WhatsApp que j'arrive », « Appelle Jean » : Jarvis comprend, demande confirmation, puis le fait.
// Les actions passent par le pont Android « JarvisOps » (dans l'appli Jarvis). Sur le site seul, il explique qu'il faut l'appli.
(function () {
  if (window.jarvisOps) return;

  function bridge() { return window.JarvisOps || null; }
  function ls(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function norm(s) {
    return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/[^a-z0-9+ ]+/g, " ").replace(/\s+/g, " ").trim();
  }
  function done(reply, again, card) { return { reply: reply, again: !!again, card: !!card }; }
  function isAnswer(x) { return x && typeof x === "object" && x.reply !== undefined; }
  function confirmOn() { return ls("jarvis_confirm", "1") !== "0"; }

  var NO_APP = "Cette commande marche dans l'appli Android Jarvis. Installe le dernier APK, mon gars.";
  var YES = /^(oui|ouais|ouaip|yes|ok|okay|d accord|dac|vas y|go|envoie|envoyer|envoi|confirme|c est bon|fais le|fait le)\b/;
  var NON = /^(non|nan|annule|annuler|stop|laisse tomber|laisse|pas maintenant|surtout pas)\b/;
  var OPEN = /^(?:(?:jarvis|dis)[ ,]+)?(?:(?:peux tu|pourrais tu|tu peux)\s+)?(?:ouvre|ouvrir|lance|lancer|demarre|demarrer)(?: moi)?\s+((?:(?:l|la|le|les|mon|ma|mes|d|de|du|des|application|appli|app)\s+)*)(.+)$/;
  var SETUP = /\b(configure|configurer|active|activer|autorise|autoriser|prepare|preparer)\b.*\b(commandes?|whatsapp|accessibilite|operations?)\b/;
  var CONF_OFF = /\b(sans (?:me )?(?:demander|confirmation)|ne me demande plus|plus besoin de confirm\w*)\b/;
  var CONF_ON = /\b(demande moi (?:la )?confirmation|redemande moi|confirmation (?:avant|obligatoire))\b/;
  var OPS = /\b(ouvre|ouvrir|lance|lancer|demarre|demarrer|appelle|appeler|telephone|whatsapp|watsap|whats app|ecris|ecrire|redige|rediger|compose|composer|envoie|envoyer|dis a|dis lui|message|sms|texto|configure|configurer)\b/;

  var MEMOIRE = /^(?:jarvis )?(?:retiens|souviens toi|rappelle toi|n oublie pas|oublie tout|efface (?:tout|ta memoire|la memoire)|qu est ce que tu sais|que sais tu)\b/;
  var P = null;                       // question en attente (confirmation, nom du contact, texte du message…)
  function ask_(p) { p.t = Date.now(); P = p; }

  // ---------- Comprendre l'ordre ----------
  async function intent(text) {
    var ctrl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 9000) : 0;
    try {
      var r = await fetch("/api/intent", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text }), signal: ctrl ? ctrl.signal : undefined
      });
      if (!r.ok) return null;
      return await r.json();
    } catch (e) { return null; }
    finally { clearTimeout(timer); }
  }

  // ---------- Comprendre l'ordre sans internet : les phrases habituelles (marche même si l'IA est pleine) ----------
  var CALL_RE = /^(?:(?:jarvis|dis)[ ,]+)?(?:(?:peux tu|pourrais tu|tu peux)\s+)?(?:appelle|appeler|telephone a|téléphone à|telephone|passe un appel à|passe un appel a)(?:[- ]moi)?\s+(.+)$/i;
  // « écris à Maman que j'arrive », « écris sur WhatsApp à Jean », « rédige un message WhatsApp à Maman et envoie-le »…
  function localIntent(raw) {
    var s = String(raw || "").trim().normalize("NFC").replace(/[.!?]+$/, "");
    s = s.replace(/[\s,]*(?:et|puis|ensuite|apr[eè]s)?\s*(?:envoie|envoi|envoyer)[- ](?:le|la|lui)\s*$/i, "").trim();
    var d = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    var vm = /(?:^|[\s,])(ecris|ecrire|ecrit|envoie|envoi|envoyer|redige|rediger|compose|composer|dis)(?:[- ]moi)?\b/i.exec(d);
    if (vm) {
      var app = /\b(whatsapp|watsap|whats app)\b/i.test(d), msg = /\b(message|sms|texto)\b/i.test(d);
      var from = vm.index + vm[0].length, rest = d.slice(from);
      var cm = /\b(?:a|au|aux)\s+(.+?)(?=\s+(?:sur\s+(?:whatsapp|watsap|whats app)|que|qu|pour lui dire|en lui disant)\b|\s*:|$)/i.exec(rest);
      var contact = cm ? s.slice(from + cm.index + cm[0].length - cm[1].length, from + cm.index + cm[0].length).trim() : "";
      if (/^(whatsapp|watsap|whats app|propos|peu pres)\b/i.test(norm(contact))) contact = "";
      var ok = app || msg || (contact && /^(ecris|ecrire|ecrit|dis|redige|rediger|compose|composer)$/i.test(vm[1]));
      if (ok && (contact || app || msg)) {
        var tail = cm ? rest.slice(cm.index + cm[0].length) : rest;
        var tm = /(?:\bque\b|\bqu['’]|:|pour lui dire|en lui disant)\s*(.+)$/i.exec(tail);
        var tx = "";
        if (tm) { var off = from + (cm ? cm.index + cm[0].length : 0) + tm.index + tm[0].length - tm[1].length; tx = s.slice(off).trim(); }
        if (tx) tx = tx.charAt(0).toUpperCase() + tx.slice(1) + (/[.!?]$/.test(tx) ? "" : ".");
        return { action: "whatsapp", contact: contact, text: tx };
      }
    }
    var c = CALL_RE.exec(s);
    if (c) return { action: "call", contact: c[1].replace(/\s+(sur whatsapp|svp|s il te plait)$/i, "").trim() };
    return null;
  }

  // ---------- Contacts ----------
  // « ma mère » peut s'appeler Maman, Mère, Mom… dans tes contacts : on essaie les noms de la famille, et on retient le surnom une fois trouvé.
  var FAM = [
    ["mere", "maman", "mama", "mom", "mum", "mother"],
    ["pere", "papa", "dad", "daddy", "father"],
    ["femme", "epouse", "cherie", "amour", "bebe", "wife"],
    ["mari", "epoux", "cheri", "amour", "bebe", "husband"],
    ["frere", "bro", "brother"],
    ["soeur", "sis", "sister"],
    ["oncle", "tonton", "uncle"],
    ["tante", "tata", "tati", "aunt"],
    ["grand mere", "mamie", "mamy", "granny"],
    ["grand pere", "papi", "papy"],
    ["fils", "son"],
    ["fille", "daughter"]
  ];
  var aliasFrom = "";                  // surnom que Jarvis est en train d'apprendre (ex. « ma mere »)
  function aliases() { try { return JSON.parse(ls("jarvis_alias", "{}")) || {}; } catch (e) { return {}; } }
  function saveAlias(from, name) {
    if (!from || !name) return;
    var a = aliases(); a[from] = name; lsSet("jarvis_alias", JSON.stringify(a));
  }
  function variants(q) {
    var n = norm(q), out = [], al = aliases()[n];
    if (al) out.push(al);
    out.push(String(q).trim());
    var core = n.replace(/^(?:ma|mon|mes|ta|ton|tes|sa|son|ses|notre|la|le|les|l)\s+/, "");
    for (var i = 0; i < FAM.length; i++) {
      if (FAM[i].indexOf(core) >= 0) { out = out.concat(FAM[i]); break; }
    }
    if (core && core !== n) out.push(core);
    var seen = {}, res = [];
    out.forEach(function (v) { var k = norm(v); if (k && !seen[k]) { seen[k] = 1; res.push(v); } });
    return res;
  }
  async function resolve(q, again) {
    if (q && typeof q === "object") return { num: q.p, name: q.n };
    q = String(q || "").trim();
    var digits = q.replace(/[^\d+]/g, "");
    if (digits.replace(/\D/g, "").length >= 7) { aliasFrom = ""; return { num: digits, name: q }; }   // un numéro dit tel quel
    var list = [], vs = variants(q);
    for (var i = 0; i < vs.length && !list.length; i++) {
      var raw = String(bridge().findContact(vs[i]));
      if (raw === "need:contacts") {
        try { bridge().setup(); } catch (e) {}
        ask_({ kind: "retry", q: q, next: again });
        return done("J'ai besoin d'accéder à tes contacts. Autorise-les, puis dis-moi « c'est bon » et je continue.", true);
      }
      try { list = JSON.parse(raw); } catch (e) { list = []; }
    }
    if (!list.length) {
      var learn = aliasFrom || norm(q);
      ask_({ kind: "who", next: function (nm) { aliasFrom = learn; return again(nm); } });
      return done("Je ne trouve pas « " + q + " » dans tes contacts. Dis-moi son nom exact ou son numéro, et je m'en souviendrai.", true);
    }
    if (list.length > 1) {
      ask_({ kind: "choose", list: list, next: function (c) { if (aliasFrom) { saveAlias(aliasFrom, c.n); aliasFrom = ""; } return again(c); } });
      return done("J'en ai trouvé plusieurs : " + list.map(function (c) { return c.n; }).join(", ") + ". Lequel ?", true);
    }
    if (aliasFrom) { saveAlias(aliasFrom, list[0].n); aliasFrom = ""; }      // la prochaine fois, ce surnom suffira
    return { num: list[0].p, name: list[0].n };
  }

  // ---------- Conseil d'ami : Jarvis dit ce qu'il voit, propose mieux, puis c'est Eudson qui décide ----------
  var COLERE = /\b(je te deteste|je te hais|connard|connasse|salope|salaud|va te faire|ferme ta gueule|ta gueule|j en ai marre de toi|c est fini entre nous|on est fini|je te quitte|je t emmerde|fous moi la paix|degage)\b/;
  function conseil(kind, name, text, hour) {
    var h = typeof hour === "number" ? hour : new Date().getHours();     // heure du téléphone
    if (kind === "wa" && COLERE.test(norm(text))) {
      return "Attends, mon gars. Ce message risque de blesser " + name + ", et un message parti ne se rattrape pas. Tu peux aussi me le redire autrement et je l'écris.";
    }
    if (h >= 23 || h < 5) {
      return "Il est " + h + " h, " + name + " dort peut-être. Tu veux vraiment " + (kind === "wa" ? "lui écrire" : "l'appeler") + " maintenant ?";
    }
    return "";
  }
  // Le carnet partagé (défini dans memory.js) : ce que Jarvis fait sur le téléphone, tous ses cerveaux le savent
  function jr(src, txt) { try { if (window.jarvisJournal) window.jarvisJournal.add(src, txt); } catch (e) {} }

  // ---------- Actions ----------
  function openApp(name) {
    var B = bridge();
    if (!B) return done(NO_APP);
    name = String(name || "").trim();
    var label = String(B.openApp(name) || "");
    return label ? done("J'ouvre " + label + ".") : done("Je ne trouve pas l'appli « " + name + " » sur ton téléphone.");
  }

  async function wa(contact, text) {
    var B = bridge();
    if (!B) return done(NO_APP);
    if (!contact) { ask_({ kind: "who", next: function (c) { return wa(c, text); } }); return done("À qui je l'envoie ?", true); }
    if (!text) { ask_({ kind: "text", next: function (tx) { return wa(contact, tx); } }); return done("Qu'est-ce que je lui écris ?", true); }
    var c = await resolve(contact, function (cc) { return wa(cc, text); });
    if (isAnswer(c)) return c;
    var run = function () {
      var r = String(B.whatsapp(c.num, text));
      if (r === "ok") { jr("téléphone", "message WhatsApp envoyé à " + c.name); return done("J'envoie ton message à " + c.name + "."); }
      if (r === "manual") return done("Le message pour " + c.name + " est écrit dans WhatsApp, il te reste à appuyer sur envoyer. Pour que j'envoie tout seul, dis : configure les commandes.");
      return done("Je ne trouve pas WhatsApp sur ce téléphone.");
    };
    var adv = conseil("wa", c.name, text);
    if (adv) {                                       // un ami prévient, même si la confirmation est coupée
      ask_({ kind: "confirm", run: run });
      return done(adv + " Dis oui pour envoyer quand même, ou non pour annuler.", true, true);
    }
    if (confirmOn()) {
      ask_({ kind: "confirm", run: run });
      return done("Je dis à " + c.name + " sur WhatsApp : « " + text + " » Dis oui pour envoyer, ou non.", true, true);
    }
    return run();
  }

  async function call(contact) {
    var B = bridge();
    if (!B) return done(NO_APP);
    if (!contact) { ask_({ kind: "who", next: function (c) { return call(c); } }); return done("Qui je dois appeler ?", true); }
    var c = await resolve(contact, function (cc) { return call(cc); });
    if (isAnswer(c)) return c;
    var run = function () {
      var r = String(B.call(c.num));
      jr("téléphone", "appel lancé à " + c.name);
      return r === "ok" ? done("J'appelle " + c.name + ".") : done("J'ai composé le numéro de " + c.name + ", appuie sur appeler.");
    };
    var adv = conseil("call", c.name, "");
    if (adv) {
      ask_({ kind: "confirm", run: run });
      return done(adv + " Dis oui pour lancer l'appel, ou non pour annuler.", true, true);
    }
    if (confirmOn()) {
      ask_({ kind: "confirm", run: run });
      return done("J'appelle " + c.name + ". Dis oui pour lancer l'appel, ou non.", true, true);
    }
    return run();
  }

  function setup() {
    var B = bridge();
    if (!B) return done(NO_APP);
    try { B.setup(); } catch (e) {}
    return done("Je lance la configuration. Autorise les contacts et le téléphone, puis active « Jarvis (commandes) » dans l'accessibilité. Je te guide à l'écran.");
  }

  // ---------- Réponse à une question que Jarvis vient de poser ----------
  async function followUp(raw, t) {
    var p = P; P = null;
    if (Date.now() - p.t > 90000) return undefined;
    if (p.kind === "confirm") {
      if (t.split(" ").length <= 4 && YES.test(t)) return p.run();     // « oui », « vas-y », « envoie » : pas une nouvelle phrase
      if (NON.test(t)) return done("D'accord, j'annule.");
      return undefined;                                                    // autre chose : c'est une nouvelle demande
    }
    if (NON.test(t)) return done("D'accord, j'annule.");
    if (p.kind === "retry") {
      if (t.split(" ").length > 6) return undefined;                  // longue phrase : c'est une nouvelle demande
      // il a autorisé les contacts : on reprend là où on s'était arrêté
      var st = null; try { st = JSON.parse(bridge().state()); } catch (e) {}
      if (st && st.contacts) return p.next(p.q);
      P = p; p.t = Date.now();
      return done("Je n'ai pas encore l'accès aux contacts. Autorise-les dans la fenêtre d'Android, puis redis « c'est bon ».", true);
    }
    if (p.kind === "who" || p.kind === "text") return p.next(raw);
    if (p.kind === "choose") {
      var hit = p.list.filter(function (c) { var n = norm(c.n); return n === t || (t.length > 1 && (n.indexOf(t) >= 0 || t.indexOf(n) >= 0)); });
      if (hit.length === 1) return p.next(hit[0]);
      var num = parseInt(t, 10);
      if (num >= 1 && num <= p.list.length) return p.next(p.list[num - 1]);
      P = p; p.t = Date.now();
      return done("Je n'ai pas compris lequel. Dis le nom complet.", true);
    }
    return undefined;
  }

  // ---------- Point d'entrée : rend null si ce n'est pas une commande ----------
  async function handle(text) {
    var raw = String(text || "").trim();
    if (!raw) return null;
    var t = norm(raw);
    if (!P) aliasFrom = "";
    if (P) { var f = await followUp(raw, t); if (f !== undefined) return f; }
    if (CONF_OFF.test(t)) { lsSet("jarvis_confirm", "0"); return done("C'est noté : j'enverrai et j'appellerai sans te demander. Dis « demande-moi confirmation » pour revenir en arrière."); }
    if (CONF_ON.test(t)) { lsSet("jarvis_confirm", "1"); return done("C'est noté : je te demanderai confirmation avant d'envoyer un message ou d'appeler."); }
    if (SETUP.test(t) && t.split(" ").length < 14) return setup();
    var m = OPEN.exec(t);
    if (m && m[2].split(" ").length <= 4) return openApp(m[2]);
    if (MEMOIRE.test(t)) return null;                               // « retiens que mon frère s'appelle Jean » : c'est de la mémoire, pas un appel
    if (!OPS.test(t) || t.split(" ").length > 70) return null;
    var it = localIntent(raw) || await intent(raw);
    if (!it || it.action === "none") {
      if ((/\b(whatsapp|watsap|appelle|appeler)\b/.test(t) || /\b(ecris|ecrire|envoie|envoyer)(-moi)? (un )?(message|sms|texto)\b/.test(t) || /\b(ecris|ecrire|envoie|envoyer) a (?!propos\b)[a-z]+/.test(t)) && !it) return done("Je n'ai pas réussi à comprendre l'ordre. Dis-le autrement, par exemple : écris à Maman sur WhatsApp que j'arrive.");
      return null;
    }
    if (it.action === "open_app" && it.app) return openApp(it.app);
    if (it.action === "whatsapp") return wa(it.contact, it.text);
    if (it.action === "call") return call(it.contact);
    return null;
  }

  window.jarvisOps = { handle: handle, setup: setup, conseil: conseil, state: function () { try { return JSON.parse(bridge().state()); } catch (e) { return null; } } };

  // ---------- Dans l'écran principal : on se branche devant « ask » ----------
  if (typeof window.ask === "function" && typeof add === "function" && typeof msgs !== "undefined") {
    var st = document.createElement("style");
    st.textContent =
      ".opsc{align-self:flex-start;display:flex;gap:8px;margin:-2px 0 4px 4px;animation:in .25s ease both}" +
      ".opsc button{border:0;border-radius:999px;padding:10px 18px;font:600 14px system-ui,sans-serif;cursor:pointer}" +
      ".opsc .ok{background:#d9dde4;color:#000}.opsc .no{background:#1b1b1e;color:#e8ebf0;border:1px solid rgba(255,255,255,.25)}";
    document.head.appendChild(st);

    var orig = window.ask, working = false;
    var repondre = function (text, r) {
      add(text, "u");
      add(r.reply, "j");
      if (r.card) {
        var box = document.createElement("div"); box.className = "opsc";
        var ok = document.createElement("button"); ok.className = "ok"; ok.textContent = "Oui, vas-y";
        var no = document.createElement("button"); no.className = "no"; no.textContent = "Annuler";
        var fin = function (w) { box.remove(); window.ask(w); };
        ok.onclick = function () { fin("oui"); }; no.onclick = function () { fin("non"); };
        box.append(ok, no); msgs.appendChild(box); msgs.scrollTop = msgs.scrollHeight;
      }
      try { record(text, false, r.reply); } catch (e) {}
      try { speak(r.reply); } catch (e) {}
      history.push({ role: "user", content: text }, { role: "assistant", content: r.reply });
      history = history.slice(-10);
    };
    window.ask = function (text) {
      if (!text || working || (typeof busy !== "undefined" && busy) || (typeof pending !== "undefined" && pending)) return orig(text);
      working = true;
      return handle(text).then(function (r) {
        working = false;
        if (!r) return orig(text);
        document.querySelectorAll(".opsc").forEach(function (b) { b.remove(); });
        repondre(String(text), r);
      }, function () { working = false; return orig(text); });
    };
  }
})();

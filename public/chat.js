// Jarvis : (1) la zone de saisie s'étire en hauteur avec retour à la ligne, les messages restent au-dessus ; (2) pages du menu « + ».

// ================= 1. Zone de saisie qui s'étire =================
(function () {
  var inp = document.getElementById("inp"), bar = document.getElementById("bar"),
      art = document.getElementById("art"), ms = document.getElementById("msgs");
  if (!inp || !bar || !art || !ms || inp.tagName !== "TEXTAREA" || window.__chat) return;
  window.__chat = true;
  var LINE = 24, PAD = 10, MAX = LINE * 6 + PAD * 2;   // jusqu'à 6 lignes, ensuite la zone défile

  var css = document.createElement("style");
  css.textContent =
    "#bar{align-items:flex-end;transition:border-radius .2s}" +
    "#bar.multi{border-radius:28px}" +
    "#inp{resize:none;display:block;line-height:" + LINE + "px;padding:" + PAD + "px 6px;overflow-y:hidden;white-space:pre-wrap;overflow-wrap:anywhere;" +
    "-webkit-appearance:none;appearance:none}" +
    "#bar.has #inp{padding:" + PAD + "px 6px !important}" +
    "#plus,#mic,#send{margin-bottom:0}" +
    // les messages s'arrêtent toujours juste au-dessus de la barre, quelle que soit sa hauteur et même avec le clavier
    "#msgs{bottom:calc(3.4% + var(--bh, 8.6%) + var(--kb, 0px) + 4px) !important}" +
    // la petite poignée du menu suit le haut de la barre
    "#pgrip{top:auto !important;bottom:calc(3.4% + var(--bh, 8.6%) + var(--kb, 0px) - 2px) !important}";
  document.head.appendChild(css);

  function fit() {
    inp.style.height = "auto";
    var h = Math.max(LINE + PAD * 2, Math.min(inp.scrollHeight, MAX));
    inp.style.height = h + "px";
    inp.style.overflowY = inp.scrollHeight > MAX ? "auto" : "hidden";
    bar.classList.toggle("multi", h > LINE + PAD * 2 + 6);
    if (inp.scrollHeight > MAX) inp.scrollTop = inp.scrollHeight;   // on voit toujours la fin du texte
  }

  // Dès que le texte change (clavier, micro, bouton « modifier »…), la zone se réajuste
  var d = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value");
  Object.defineProperty(inp, "value", {
    configurable: true,
    get: function () { return d.get.call(inp); },
    set: function (v) { d.set.call(inp, v); fit(); }
  });
  inp.addEventListener("input", fit);
  // si la largeur change (le bouton micro se replie ou revient), on recalcule les lignes
  var lastW = 0;
  if (window.ResizeObserver) new ResizeObserver(function () { if (inp.offsetWidth !== lastW) { lastW = inp.offsetWidth; fit(); } }).observe(inp);

  // Entrée envoie ; Maj+Entrée fait un retour à la ligne
  inp.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && e.shiftKey && !e.isComposing) e.stopImmediatePropagation();
  }, true);

  // Hauteur de la barre -> variable CSS, pour garder les messages au-dessus
  function sync() {
    var stick = ms.scrollHeight - ms.scrollTop - ms.clientHeight < 80;
    art.style.setProperty("--bh", bar.offsetHeight + "px");
    if (stick) ms.scrollTop = ms.scrollHeight;
  }
  if (window.ResizeObserver) new ResizeObserver(sync).observe(bar);
  window.addEventListener("resize", sync);
  fit(); sync();
})();

// ================= 2. Pages du menu « + » : Améliorations, Se connecter aux appareils, Antivirus & Sécurité =================
(function () {
  var art = document.getElementById("art"), panel = document.getElementById("panel");
  if (!art || window.__pages) return;
  window.__pages = true;
  var SITE = location.origin;
  var REPO = "https://github.com/loubrdmadloubrdmad-ops/jarvis-Eudson";

  function get(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function list(k) { try { var a = JSON.parse(localStorage.getItem(k) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function say(t) { try { toast(t); } catch (e) {} }
  function el(t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }

  var P = {
    bt: "M7 7l10 10-5 5V2l5 5L7 17",
    wifi: "M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01",
    link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
    qr: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM20 14v3M14 20h3M20 20v1",
    phone: "M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM11 18h2",
    shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5L16 9.5",
    file: "M6 2h8l5 5v15H6zM14 2v5h5",
    msg: "M4 4h16v12H8l-4 4z",
    tool: "M14.7 6.3a4 4 0 0 0-5 5L3 18l3 3 6.7-6.7a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z",
    pulse: "M3 12h4l3-8 4 16 3-8h4"
  };
  function icon(n) {
    return '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' + P[n] + '"/></svg>';
  }

  var css = el("style");
  css.textContent =
    ".pg{position:absolute;inset:0;z-index:40;background:#050507;display:none;flex-direction:column;padding:72px 14px 16px;color:#e8ebf0;font-family:system-ui,sans-serif}" +
    ".pg.open{display:flex}" +
    ".pg .sh{display:flex;align-items:center;justify-content:space-between;flex:none;margin-bottom:6px}" +
    ".pg .sh b{font-size:23px;font-weight:600;padding-right:10px}" +
    ".pg .sp{flex:none;margin:0 2px 8px;font-size:15px;color:#8f96a3;line-height:1.3}" +
    ".pg button,.pg input,.pg textarea{font-family:inherit;-webkit-tap-highlight-color:transparent}" +
    ".pg button{cursor:pointer}" +
    ".pg .sx{flex:none;background:none;border:1px solid rgba(255,255,255,.35);color:#e8ebf0;width:36px;height:36px;border-radius:50%;font-size:16px}" +
    ".pg .sb{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding-bottom:20px}" +
    ".pg h3{margin:18px 4px 8px;font-size:13px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:#8f96a3}" +
    ".pg .it{display:flex;align-items:center;gap:12px;padding:13px 14px;margin-bottom:8px;border:1px solid rgba(255,255,255,.16);border-radius:14px;background:rgba(255,255,255,.03)}" +
    ".pg .ic{flex:none;color:#c7ccd4;display:flex;width:34px;justify-content:center}" +
    ".pg .tx{flex:1;min-width:0}" +
    ".pg .tx b{display:block;font-weight:500;font-size:16px}" +
    ".pg .tx span{display:block;font-size:13px;color:#8f96a3;margin-top:3px;line-height:1.35;overflow-wrap:anywhere}" +
    ".pg .sw{flex:none;width:50px;height:30px;border-radius:15px;border:0;background:#3a3d44;position:relative;transition:background .2s;padding:0}" +
    ".pg .sw:after{content:'';position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:transform .2s}" +
    ".pg .sw[aria-checked=true]{background:#d9dde4}" +
    ".pg .sw[aria-checked=true]:after{transform:translateX(20px);background:#000}" +
    ".pg .ac{flex:none;background:rgba(255,255,255,.12);color:#e8ebf0;border:0;border-radius:999px;padding:10px 15px;font-size:14px;text-decoration:none;white-space:nowrap}" +
    ".pg .ac.on{background:#d9dde4;color:#000}" +
    ".pg .ac[disabled]{opacity:.4}" +
    ".pg .nt{color:#8f96a3;font-size:12px;text-align:center;padding:18px 10px 4px;line-height:1.4}" +
    ".pg .bx{padding:13px 14px;margin-bottom:8px;border:1px solid rgba(255,255,255,.16);border-radius:14px;background:rgba(255,255,255,.03)}" +
    ".pg .bx b{display:block;font-weight:500;font-size:16px;margin-bottom:4px}" +
    ".pg .bx p{margin:0 0 10px;font-size:13px;color:#8f96a3;line-height:1.35}" +
    ".pg .fi{width:100%;box-sizing:border-box;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.2);color:#fff;border-radius:12px;padding:11px 12px;font-size:16px;margin-bottom:10px;outline:0;resize:none}" +
    ".pg .rw{display:flex;gap:8px;flex-wrap:wrap}" +
    ".pg .rs{margin-top:12px;padding:12px 13px;border-radius:12px;background:rgba(255,255,255,.06);border-left:4px solid #8f96a3;font-size:14px;line-height:1.4}" +
    ".pg .rs.ok{border-color:#6fd08c}.pg .rs.warn{border-color:#ffcc66}.pg .rs.bad{border-color:#ff6b61}" +
    ".pg .rs strong{display:block;font-size:16px;margin-bottom:5px}" +
    ".pg .rs ul{margin:4px 0 0;padding-left:18px;color:#c9ced6}.pg .rs li{margin:2px 0;overflow-wrap:anywhere}" +
    ".pg .rs code{font-size:11px;color:#aeb3bc;word-break:break-all}" +
    ".pg .md{position:absolute;inset:0;z-index:5;background:rgba(0,0,0,.92);display:none;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:20px;text-align:center}" +
    ".pg .md.on{display:flex}.pg .md canvas{background:#fff;border-radius:12px;max-width:80vw;height:auto}" +
    ".pg .md video{max-width:86vw;max-height:55vh;border-radius:12px}" +
    ".pg .md p{margin:0;font-size:13px;color:#aeb3bc;max-width:80vw;overflow-wrap:anywhere}";
  document.head.appendChild(css);

  // ---------- Fabrique d'une page plein écran ----------
  function makePage(id, title, sub) {
    var d = el("div", "pg"); d.id = id;
    d.innerHTML = '<div class="sh"><b></b><button class="sx" aria-label="Fermer">✕</button></div>' + (sub ? '<p class="sp"></p>' : "") + '<div class="sb"></div><div class="md"></div>';
    d.querySelector(".sh b").textContent = title; if (sub) d.querySelector(".sp").textContent = sub;
    art.appendChild(d);
    var box = d.querySelector(".sb"), modal = d.querySelector(".md");
    var p = { el: d, box: box, modal: modal, build: function () {} };
    p.open = function () { p.build(); d.classList.add("open"); };
    p.close = function () { stopCam(); modal.classList.remove("on"); d.classList.remove("open"); };
    d.querySelector(".sx").onclick = p.close;
    p.head = function (t) { box.appendChild(el("h3", "", t)); };
    p.note = function (t) { box.appendChild(el("div", "nt", t)); };
    // une carte : [icône] titre / sous-titre [bouton]
    p.card = function (o) {
      var row = el("div", "it"), tx = el("div", "tx"), sp;
      if (o.icon) { var ic = el("div", "ic"); ic.innerHTML = icon(o.icon); row.appendChild(ic); }
      tx.appendChild(el("b", "", o.title)); sp = el("span", "", o.sub || ""); if (o.sub != null) tx.appendChild(sp);
      row.appendChild(tx);
      var b = null;
      if (o.btn) {
        b = el(o.href ? "a" : "button", "ac" + (o.on ? " on" : ""), o.btn);
        if (o.href) { b.href = o.href; b.target = "_blank"; b.rel = "noopener"; }
        if (o.run) b.onclick = function () { o.run(b, sp); };
        if (o.disabled) b.disabled = true;
        row.appendChild(b);
      }
      box.appendChild(row);
      return { row: row, sub: sp, btn: b };
    };
    p.toggle = function (title, sub, read, write) {
      var c = p.card({ title: title, sub: sub }), sw = el("button", "sw");
      sw.setAttribute("role", "switch"); sw.setAttribute("aria-label", title);
      function paint() { sw.setAttribute("aria-checked", read() ? "true" : "false"); }
      sw.onclick = function () { write(!read()); paint(); };
      paint(); c.row.appendChild(sw);
    };
    p.action = function (title, sub, label, countFn, run) {
      var n = countFn ? countFn() : -1;
      var c = p.card({ title: title, sub: (sub ? sub + " " : "") + (countFn ? "(" + n + ")" : ""), btn: label, disabled: countFn && !n });
      c.btn.onclick = function () { if (c.btn.disabled) return; if (confirm(title + " : " + label.toLowerCase() + " ?")) { run(); p.build(); } };
    };
    // une zone de saisie + boutons + résultat
    p.tool = function (o) {
      var bx = el("div", "bx"); bx.appendChild(el("b", "", o.title)); bx.appendChild(el("p", "", o.sub));
      var field = null;
      if (o.field) {
        field = el(o.field === "area" ? "textarea" : "input", "fi");
        if (o.field === "area") field.rows = 4; else { field.type = "text"; field.setAttribute("autocapitalize", "off"); field.setAttribute("autocomplete", "off"); }
        field.placeholder = o.ph || ""; bx.appendChild(field);
      }
      var rw = el("div", "rw"), out = el("div"); bx.appendChild(rw); bx.appendChild(out); box.appendChild(bx);
      o.buttons.forEach(function (bt) {
        var b = el("button", "ac" + (bt.on ? " on" : ""), bt.label);
        b.onclick = function () { bt.run(field, out, b); };
        rw.appendChild(b);
      });
      return { field: field, out: out };
    };
    return p;
  }
  function verdict(out, level, title, reasons, extra) {
    out.textContent = "";
    var r = el("div", "rs " + level); r.appendChild(el("strong", "", title));
    if (reasons && reasons.length) { var u = el("ul"); reasons.forEach(function (t) { u.appendChild(el("li", "", t)); }); r.appendChild(u); }
    if (extra) r.appendChild(extra);
    out.appendChild(r);
  }
  function askJarvis(page, text) { page.close(); try { window.ask(text); } catch (e) { say("Jarvis n'est pas prêt, réessaie."); } }

  // =============== AMÉLIORATIONS ===============
  var st = makePage("st", "Améliorations");
  st.build = function () {
    st.box.textContent = "";
    st.head("Voix");
    st.toggle("Voix de Jarvis", "Il lit ses réponses à voix haute.",
      function () { try { return !!voiceOn; } catch (e) { return get("jarvis_voice", "on") !== "off"; } },
      function (v) {
        try { voiceOn = v; var s = document.getElementById("spk"); if (s) s.classList.toggle("off", !v); if (!v) stopSpeak(); } catch (e) {}
        put("jarvis_voice", v ? "on" : "off");
      });
    st.head("Apprendre");
    st.toggle("Mode professeur permanent", "Sinon, Jarvis devient professeur tout seul quand tu veux apprendre.",
      function () { return get("jarvis_prof", "0") === "1"; },
      function (v) { put("jarvis_prof", v ? "1" : "0"); try { window.jarvisProf.refresh(); } catch (e) {} });
    st.head("Micro");
    st.toggle("Envoyer quand je m'arrête de parler", "Désactivé : le texte reste dans la zone et tu l'envoies toi-même.",
      function () { return get("jarvis_autosend", "1") !== "0"; },
      function (v) { put("jarvis_autosend", v ? "1" : "0"); });
    st.head("Sur ce téléphone");
    st.action("Discussions enregistrées", "", "Effacer", function () { try { return convs.length; } catch (e) { return list("jarvis_convs").length; } }, function () {
      try { convs = []; saveConvs(); newChat(); } catch (e) { del("jarvis_convs"); location.reload(); }
    });
    st.action("Mémoire de Jarvis", "Ce qu'il a retenu de toi.", "Effacer", function () { return list("jarvis_memory").length; }, function () { del("jarvis_memory"); });
    st.action("Centre de liens", "", "Vider", function () { return list("jarvis_links").length; }, function () { del("jarvis_links"); });
    if (get("jarvis_pin", "")) st.card({ title: "Code secret GitHub", sub: "Jarvis te le redemandera à la prochaine modification.", btn: "Oublier", run: function () { del("jarvis_pin"); st.build(); } });
    st.head("Application");
    st.card({ title: "Application Android", sub: "Dernière version à installer sur ton téléphone.", btn: "Télécharger", href: REPO + "/releases/latest" });
    st.note("Tout est enregistré sur ce téléphone seulement. Rien n'est envoyé à d'autres personnes.");
  };

  // =============== QR CODE (fabriqué ici, sans rien télécharger) ===============
  function makeQR(text) {
    var bytes = Array.prototype.slice.call(new TextEncoder().encode(text));
    var T = [null, [26, 7, 1], [44, 10, 1], [70, 15, 1], [100, 20, 1], [134, 26, 1], [172, 18, 2], [196, 20, 2], [242, 24, 2], [292, 30, 2], [346, 18, 4]];
    var AL = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
    var v = 1;
    for (; v <= 10; v++) { var cap = T[v][0] - T[v][1] * T[v][2]; if (4 + (v < 10 ? 8 : 16) + 8 * bytes.length <= cap * 8) break; }
    if (v > 10) return null;
    var total = T[v][0], eccLen = T[v][1], nb = T[v][2], dataCW = total - eccLen * nb, size = 17 + 4 * v;
    var bits = [];
    function put(val, n) { for (var i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach(function (b) { put(b, 8); });
    put(0, Math.min(4, dataCW * 8 - bits.length)); while (bits.length % 8) bits.push(0);
    for (var pad = 0xEC; bits.length < dataCW * 8; pad ^= 0xEC ^ 0x11) put(pad, 8);
    var cw = []; for (var i = 0; i < bits.length; i += 8) { var x = 0; for (var j = 0; j < 8; j++) x = (x << 1) | bits[i + j]; cw.push(x); }
    // Reed-Solomon
    var EX = [], LG = []; for (var e = 0, g = 1; e < 255; e++) { EX[e] = g; LG[g] = e; g <<= 1; if (g & 256) g ^= 0x11D; }
    function mul(a, b) { return a && b ? EX[(LG[a] + LG[b]) % 255] : 0; }
    var gen = [1]; for (var d = 0; d < eccLen; d++) { var nx = []; for (var k = 0; k <= gen.length; k++) nx[k] = (k < gen.length ? mul(gen[k], 1) : 0); for (k = 0; k < gen.length; k++) nx[k + 1] ^= mul(gen[k], EX[d]); gen = nx; }
    // gen est du plus haut degré au plus bas
    var short = Math.floor(dataCW / nb), nLong = dataCW % nb, blocks = [], pos = 0;
    for (var bI = 0; bI < nb; bI++) {
      var len = short + (bI >= nb - nLong ? 1 : 0), dat = cw.slice(pos, pos + len); pos += len;
      var rem = []; for (i = 0; i < eccLen; i++) rem.push(0);
      dat.forEach(function (bt) { var f = bt ^ rem.shift(); rem.push(0); for (var q = 0; q < eccLen; q++) rem[q] ^= mul(gen[q + 1], f); });
      blocks.push({ d: dat, e: rem });
    }
    var fin = [], maxD = short + (nLong ? 1 : 0);
    for (i = 0; i < maxD; i++) blocks.forEach(function (b) { if (i < b.d.length) fin.push(b.d[i]); });
    for (i = 0; i < eccLen; i++) blocks.forEach(function (b) { fin.push(b.e[i]); });
    var out = []; fin.forEach(function (b) { for (var q = 7; q >= 0; q--) out.push((b >> q) & 1); });
    // Matrice
    var M = [], F = []; for (var y = 0; y < size; y++) { M.push([]); F.push([]); for (var x2 = 0; x2 < size; x2++) { M[y].push(0); F[y].push(false); } }
    function set(x, y, dk) { M[y][x] = dk ? 1 : 0; F[y][x] = true; }
    for (i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    [[3, 3], [size - 4, 3], [3, size - 4]].forEach(function (c) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
        var xx = c[0] + dx, yy = c[1] + dy, di = Math.max(Math.abs(dx), Math.abs(dy));
        if (xx >= 0 && xx < size && yy >= 0 && yy < size) set(xx, yy, di !== 2 && di !== 4);
      }
    });
    var al = AL[v];
    al.forEach(function (ax, ia) { al.forEach(function (ay, ib) {
      if ((ia === 0 && ib === 0) || (ia === 0 && ib === al.length - 1) || (ia === al.length - 1 && ib === 0)) return;
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }); });
    function format(mask) {
      var data = (1 << 3) | mask, r = data; for (var q = 0; q < 10; q++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      var b = ((data << 10) | r) ^ 0x5412;
      function bit(n) { return ((b >>> n) & 1) !== 0; }
      for (var q2 = 0; q2 <= 5; q2++) set(8, q2, bit(q2));
      set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
      for (q2 = 9; q2 < 15; q2++) set(14 - q2, 8, bit(q2));
      for (q2 = 0; q2 < 8; q2++) set(size - 1 - q2, 8, bit(q2));
      for (q2 = 8; q2 < 15; q2++) set(8, size - 15 + q2, bit(q2));
      set(8, size - 8, true);
    }
    format(0);
    if (v >= 7) {
      var r2 = v; for (var q = 0; q < 12; q++) r2 = (r2 << 1) ^ ((r2 >>> 11) * 0x1F25);
      var vb = (v << 12) | r2;
      for (q = 0; q < 18; q++) { var on = ((vb >>> q) & 1) !== 0, a = size - 11 + q % 3, b2 = Math.floor(q / 3); set(a, b2, on); set(b2, a, on); }
    }
    var n = 0;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) for (var jj = 0; jj < 2; jj++) {
        var cx = right - jj, up = ((right + 1) & 2) === 0, cy = up ? size - 1 - vert : vert;
        if (!F[cy][cx] && n < out.length) { M[cy][cx] = out[n++]; }
      }
    }
    for (y = 0; y < size; y++) for (var x3 = 0; x3 < size; x3++) if (!F[y][x3] && (x3 + y) % 2 === 0) M[y][x3] ^= 1;
    format(0);
    return M;
  }
  function drawQR(canvas, text) {
    var M = makeQR(text); if (!M) return false;
    var s = 8, qz = 4, n = M.length, W = (n + qz * 2) * s;
    canvas.width = canvas.height = W; var c = canvas.getContext("2d");
    c.fillStyle = "#fff"; c.fillRect(0, 0, W, W); c.fillStyle = "#000";
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (M[y][x]) c.fillRect((x + qz) * s, (y + qz) * s, s, s);
    return true;
  }
  window.jarvisQR = { make: makeQR, draw: drawQR };

  // =============== SE CONNECTER AUX APPAREILS ===============
  var cam = null;
  function stopCam() { if (cam) { try { cam.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} cam = null; } }
  var dv = makePage("dv", "Se connecter aux appareils", "Relie ton appareil par Bluetooth ou d'autres moyens");
  function devices() { return list("jarvis_devices"); }

  dv.build = function () {
    dv.box.textContent = "";
    dv.card({ icon: "bt", title: "Bluetooth", sub: "Recherche de périphériques", btn: "Scanner", run: function (b, sp) {
      if (!navigator.bluetooth) { sp.textContent = "Le Bluetooth n'est pas disponible dans cette appli. Ouvre Jarvis dans Chrome."; return; }
      sp.textContent = "Recherche…";
      navigator.bluetooth.requestDevice({ acceptAllDevices: true }).then(function (d) {
        var a = devices().filter(function (x) { return x.id !== d.id; });
        a.unshift({ id: d.id, name: d.name || "Appareil Bluetooth", type: "bt", t: Date.now() });
        put("jarvis_devices", JSON.stringify(a.slice(0, 12))); say("Ajouté : " + (d.name || "appareil Bluetooth")); dv.build();
      }, function (e) { sp.textContent = e && e.name === "NotFoundError" ? "Aucun appareil choisi." : "Bluetooth refusé ou éteint. Active-le puis réessaie."; });
    } });
    dv.card({ icon: "wifi", title: "Wi-Fi / Réseau local", sub: "Réseaux à proximité", btn: "Détecter", run: function (b, sp) {
      var c = navigator.connection || {}, t0 = Date.now();
      var kind = c.type === "wifi" ? "Wi-Fi" : c.type === "cellular" ? "Données mobiles" : (c.effectiveType ? "Réseau " + c.effectiveType : "Réseau");
      sp.textContent = (navigator.onLine ? kind + " connecté" : "Pas de connexion") + (c.downlink ? " · " + c.downlink + " Mb/s" : "") + " · test…";
      fetch("/?ping=" + t0, { cache: "no-store" }).then(function () {
        sp.textContent = kind + " connecté" + (c.downlink ? " · " + c.downlink + " Mb/s" : "") + " · Jarvis répond en " + (Date.now() - t0) + " ms";
      }, function () { sp.textContent = (navigator.onLine ? kind : "Hors ligne") + " · Jarvis ne répond pas"; });
    } });
    dv.card({ icon: "link", title: "Lien de session", sub: "Ouvrir Jarvis sur un autre appareil", btn: "Générer un lien", run: function (b, sp) {
      var u = SITE + "/";
      if (navigator.share) navigator.share({ title: "Jarvis", url: u }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { say("Lien copié"); });
      sp.textContent = u;
    } });
    dv.card({ icon: "qr", title: "QR Code / Partage", sub: "Scanner ou afficher", btn: "Afficher QR", run: function () { showQR(SITE + "/"); } });

    dv.head("Secours : opérer depuis ton téléphone");
    dv.card({ icon: "pulse", title: "Diagnostic de Jarvis", sub: "Vérifie le site, la connexion GitHub et les secrets.", btn: "Tester", run: diag });
    dv.card({ icon: "tool", title: "Modifier le code", sub: "Dépôt GitHub : corrige un fichier.", btn: "Ouvrir", href: REPO });
    dv.card({ icon: "tool", title: "Secrets Cloudflare", sub: "GITHUB_TOKEN, JARVIS_PIN, clés.", btn: "Ouvrir", href: "https://dash.cloudflare.com/?to=/:account/workers/services/view/jarvis-eudson/production/settings" });
    dv.card({ icon: "tool", title: "Déploiements", sub: "Voir si la dernière mise en ligne a réussi.", btn: "Ouvrir", href: "https://dash.cloudflare.com/?to=/:account/workers/services/view/jarvis-eudson/production/deployments" });
    dv.diag = el("div"); dv.box.appendChild(dv.diag);

    dv.head("Appareils connectés");
    dv.card({ icon: "phone", title: "Téléphone principal", btn: "Connecté", on: true });
    devices().forEach(function (d) {
      dv.card({ icon: "bt", title: d.name, sub: "Bluetooth · ajouté le " + new Date(d.t).toLocaleDateString("fr-FR"), btn: "Oublier", run: function () {
        put("jarvis_devices", JSON.stringify(devices().filter(function (x) { return x.id !== d.id; }))); dv.build();
      } });
    });
    dv.note("Les navigateurs ne montrent pas la liste des réseaux Wi-Fi : Jarvis affiche l'état de ta connexion actuelle.");
  };

  function diag(b, sp) {
    var lines = [], level = "ok", old = sp.textContent, pin = get("jarvis_pin", "");
    sp.textContent = "Test en cours…";
    function line(ok, t) { lines.push((ok ? "✅ " : "❌ ") + t); if (!ok) level = "bad"; }
    var t0 = Date.now();
    fetch("/?d=" + t0, { cache: "no-store" }).then(function (r) {
      line(r.ok, "Site Jarvis : " + (r.ok ? "en ligne (" + (Date.now() - t0) + " ms)" : "erreur " + r.status));
    }, function () { line(false, "Site Jarvis : injoignable (vérifie ta connexion)"); }).then(function () {
      var h = { "Content-Type": "application/json" }; if (pin) h["x-jarvis-pin"] = pin;
      return fetch("/api/gh/plan", { method: "POST", headers: h, body: "{}" }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return [r.status, (j && j.reply) || ""]; }); });
    }).then(function (res) {
      if (!res) return;
      var s = res[0], m = res[1];
      if (s === 500 && /JARVIS_PIN/.test(m)) line(false, "GitHub : il manque le secret JARVIS_PIN dans Cloudflare");
      else if (s === 500 && /GITHUB_TOKEN/.test(m)) line(false, "GitHub : il manque le secret GITHUB_TOKEN dans Cloudflare");
      else if (s === 401) { line(true, "GitHub : le serveur répond, secret JARVIS_PIN présent"); lines.push(pin ? "⚠️ Le code secret enregistré sur ce téléphone est incorrect." : "ℹ️ Aucun code secret enregistré ici : Jarvis te le demandera."); if (pin) level = "warn"; }
      else if (s === 404) line(false, "GitHub : la connexion n'est pas installée sur le serveur (src/github.js)");
      else line(true, "GitHub : prêt (secrets présents)");
    }, function () { line(false, "GitHub : le serveur ne répond pas"); }).catch(function () { line(false, "Diagnostic interrompu"); }).then(function () {
      sp.textContent = old;
      verdict(dv.diag, level, level === "ok" ? "Tout est en ordre" : level === "warn" ? "À vérifier" : "Un problème à corriger", lines);
    });
  }

  function showQR(url) {
    var m = dv.modal; m.textContent = ""; m.classList.add("on");
    var c = el("canvas"); drawQR(c, url); m.appendChild(c);
    m.appendChild(el("p", "", url));
    var rw = el("div", "rw"), s = el("button", "ac on", "Scanner un QR"), x = el("button", "ac", "Fermer");
    s.onclick = function () { scanQR(); }; x.onclick = function () { stopCam(); m.classList.remove("on"); };
    rw.appendChild(s); rw.appendChild(x); m.appendChild(rw);
  }
  function scanQR() {
    var m = dv.modal; m.textContent = "";
    if (!window.BarcodeDetector || !navigator.mediaDevices) {
      m.appendChild(el("p", "", "Le scan de QR n'est pas disponible dans cette appli. Utilise l'appareil photo du téléphone ou Chrome."));
      var f = el("button", "ac", "Fermer"); f.onclick = function () { m.classList.remove("on"); }; m.appendChild(f); return;
    }
    var v = el("video"); v.setAttribute("playsinline", ""); v.muted = true; m.appendChild(v);
    var info = el("p", "", "Place le QR devant la caméra…"); m.appendChild(info);
    var x = el("button", "ac", "Fermer"); x.onclick = function () { stopCam(); m.classList.remove("on"); }; m.appendChild(x);
    var det = new BarcodeDetector({ formats: ["qr_code"] });
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }).then(function (s) {
      cam = s; v.srcObject = s; v.play();
      (function loop() {
        if (!cam) return;
        det.detect(v).then(function (r) {
          if (r && r[0]) {
            var t = r[0].rawValue; stopCam(); v.remove(); info.textContent = t;
            var a = checkUrl(t);
            var box = el("div"); m.insertBefore(box, x);
            if (/^https?:\/\//i.test(t)) verdict(box, a.level, a.title, a.reasons);
          } else setTimeout(loop, 250);
        }, function () { setTimeout(loop, 400); });
      })();
    }, function () { info.textContent = "Caméra refusée : autorise-la dans les réglages du téléphone."; });
  }

  // =============== ANTIVIRUS & SÉCURITÉ ===============
  var SHORT = /^(bit\.ly|tinyurl\.com|t\.co|goo\.gl|is\.gd|cutt\.ly|rb\.gy|ow\.ly|shorturl\.at|t\.ly|buff\.ly|rebrand\.ly|tiny\.cc|s\.id|lnkd\.in)$/;
  var BADTLD = /\.(tk|ml|ga|cf|gq|xyz|top|click|zip|mov|work|loan|icu|cam|rest|monster|buzz|support|live|country|stream|download)$/;
  var BRANDS = {
    paypal: ["paypal.com"], google: ["google.com", "google.fr", "gstatic.com", "goo.gl"], facebook: ["facebook.com", "fb.com", "fb.me"],
    whatsapp: ["whatsapp.com", "wa.me"], instagram: ["instagram.com"], apple: ["apple.com", "icloud.com"], microsoft: ["microsoft.com", "live.com", "office.com"],
    netflix: ["netflix.com"], moncash: ["digicelgroup.com", "moncash.digicelgroup.com"], natcash: ["natcom.com.ht", "natcash.com"],
    digicel: ["digicelgroup.com"], natcom: ["natcom.com.ht"], unibank: ["unibankhaiti.com"], sogebank: ["sogebank.com"], bnc: ["bnc.ht"],
    amazon: ["amazon.com"], tiktok: ["tiktok.com"], youtube: ["youtube.com", "youtu.be"], telegram: ["telegram.org", "t.me"]
  };
  var DOWN = /\.(apk|exe|msi|bat|cmd|scr|jar|vbs|ps1|dmg|iso)(\?|$)/i;

  function checkUrl(raw) {
    var s = String(raw || "").trim(), R = [], score = 0, u;
    if (!s) return { level: "warn", title: "Rien à analyser", reasons: ["Colle un lien dans la zone."] };
    var hasProto = /^[a-z][a-z0-9+.-]*:\/\//i.test(s);
    try { u = new URL(hasProto ? s : "https://" + s); } catch (e) { return { level: "warn", title: "Ce n'est pas un lien valide", reasons: ["Je n'arrive pas à lire cette adresse."] }; }
    var host = u.hostname.toLowerCase().replace(/^www\./, ""), labels = host.split("."), reg = labels.slice(-2).join(".");
    if (!/^https?:$/.test(u.protocol)) { score += 4; R.push("Type de lien inhabituel (" + u.protocol + ")"); }
    if (u.protocol === "http:") { score += 2; R.push("Pas de cadenas HTTPS : les données circulent sans protection"); }
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || /^\[/.test(u.host)) { score += 3; R.push("L'adresse est un numéro (IP), pas un vrai nom de site"); }
    if (host.indexOf("xn--") !== -1) { score += 3; R.push("Caractères déguisés (un faux « a » ou « o » peut imiter une vraie marque)"); }
    if (u.username || u.password || /@/.test(s.split("?")[0])) { score += 3; R.push("Contient « @ » : le vrai site est caché derrière un faux nom"); }
    if (SHORT.test(host)) { score += 2; R.push("Lien raccourci : on ne voit pas la vraie destination"); }
    if (BADTLD.test(host)) { score += 2; R.push("Terminaison souvent utilisée pour les arnaques (." + labels[labels.length - 1] + ")"); }
    if (labels.length >= 5) { score += 1; R.push("Beaucoup de sous-domaines (" + labels.length + " parties)"); }
    if ((host.match(/-/g) || []).length >= 3) { score += 1; R.push("Beaucoup de tirets dans le nom"); }
    if ((host.match(/\d/g) || []).length >= 4) { score += 1; R.push("Beaucoup de chiffres dans le nom du site"); }
    if (s.length > 120) { score += 1; R.push("Lien très long"); }
    Object.keys(BRANDS).forEach(function (b) {
      if (host.indexOf(b) !== -1 && !BRANDS[b].some(function (d) { return host === d || host.slice(-d.length - 1) === "." + d; })) {
        score += 4; R.push("Le nom « " + b + " » est dans l'adresse, mais ce n'est pas le site officiel (" + BRANDS[b][0] + ")");
      }
    });
    var path = (u.pathname + u.search).toLowerCase();
    if (/(login|signin|verify|verif|secure|update|confirm|password|motdepasse|bonus|gagn|cadeau|prize|claim|suspend|debloqu)/.test(host + path)) { score += 1; R.push("Mots typiques des pièges (connexion, vérification, cadeau…)"); }
    if (DOWN.test(u.pathname)) { score += 3; R.push("Le lien télécharge un programme (" + (u.pathname.match(DOWN)[1]) + ") : n'installe que depuis le Play Store ou un site officiel"); }
    var level = score >= 5 ? "bad" : score >= 2 ? "warn" : "ok";
    var title = level === "bad" ? "🚫 Dangereux : n'ouvre pas ce lien" : level === "warn" ? "⚠️ Suspect : fais attention" : "✅ Aucun signal d'alerte";
    if (level === "ok") R.push("Domaine : " + reg + (u.protocol === "https:" ? " · HTTPS" : ""), "Ça ne prouve pas que le site est honnête : ne donne jamais ton code ou ton mot de passe.");
    return { level: level, title: title, reasons: R, score: score };
  }

  function checkMsg(text) {
    var n = String(text || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(), R = [], score = 0;
    if (!n.trim()) return { level: "warn", title: "Rien à analyser", reasons: ["Colle le message dans la zone."] };
    function t(re, pts, why) { if (re.test(n)) { score += pts; R.push(why); } }
    t(/(code|pin|mot de passe|otp|cvv|verification).{0,30}(envoy|donn|partag|communiq|repond|fourni)|(envoy|donn|partag|communiq|fourni).{0,30}(code|pin|mot de passe|otp|cvv)/, 4, "Demande ton code, PIN ou mot de passe : un vrai service ne le demande JAMAIS");
    t(/(gagn|felicitation|loterie|tirage|gagnant|cadeau|prix|recompense|bonus)/, 2, "Parle d'un gain ou d'un cadeau que tu n'as pas demandé");
    t(/(frais|payer|paiement|depot|verse|transfert|envoy\w* (de )?l'?argent|western|moncash|natcash|mtcash).{0,40}(recevoir|debloquer|livraison|reclamer|obtenir)|(recevoir|debloquer|reclamer|obtenir).{0,40}(frais|payer|paiement)/, 3, "Te demande de payer pour recevoir quelque chose : classique des arnaques");
    t(/(urgent|immediat|derniere chance|dernier avis|expire|dans les 24|sous 24|rapidement|maintenant)/, 1, "Met la pression (urgence)");
    t(/(compte|carte).{0,25}(bloqu|suspendu|ferme|piratee|limite|desactiv)/, 2, "Dit que ton compte ou ta carte est bloqué(e)");
    t(/(ne (le )?dis|ne dis a personne|garde.{0,10}secret|confidentiel)/, 2, "Te demande de garder le secret");
    t(/(banque|unibank|sogebank|bnc|digicel|natcom|support|service client|equipe|agent)/, 1, "Se présente comme une banque, un opérateur ou un support");
    t(/(papa|maman|fils|fille|cousin|tante|oncle|ami).{0,40}(accident|hopital|urgence|arrete|kidnap|enleve)/, 3, "Histoire d'un proche en danger qui demande de l'argent : appelle la personne directement");
    t(/(nouveau numero|c'est (moi|\w+), j'ai change)/, 2, "« J'ai changé de numéro » : méthode classique pour se faire passer pour un proche");
    var links = String(text).match(/(https?:\/\/[^\s]+|\b[\w-]+(\.[\w-]+)+\/[^\s]*|\bwww\.[^\s]+)/gi) || [];
    links.slice(0, 3).forEach(function (l) {
      var a = checkUrl(l);
      if (a.level !== "ok") { score += a.level === "bad" ? 3 : 1; R.push("Lien " + (a.level === "bad" ? "dangereux" : "suspect") + " : " + l.slice(0, 60)); }
      else { score += 0; R.push("Lien présent : " + l.slice(0, 60)); }
    });
    var level = score >= 5 ? "bad" : score >= 2 ? "warn" : "ok";
    var title = level === "bad" ? "🚫 Très probablement une arnaque" : level === "warn" ? "⚠️ Message suspect" : "✅ Rien d'anormal repéré";
    if (!R.length) R.push("Aucun des signaux classiques d'arnaque.");
    if (level !== "ok") R.push("Ne clique pas, ne réponds pas, ne donne aucun code. Au moindre doute, appelle toi-même l'organisme.");
    return { level: level, title: title, reasons: R };
  }

  var RISK = {
    apk: [3, "Application Android : installe seulement depuis le Play Store ou un site officiel"],
    exe: [3, "Programme Windows"], msi: [3, "Installateur Windows"], bat: [3, "Script Windows"], cmd: [3, "Script Windows"], scr: [3, "Écran de veille Windows (souvent un virus)"],
    jar: [3, "Programme Java"], vbs: [3, "Script Windows"], ps1: [3, "Script PowerShell"], js: [2, "Script JavaScript"], sh: [2, "Script système"],
    zip: [1, "Archive : peut cacher un programme dedans"], rar: [1, "Archive : peut cacher un programme dedans"], "7z": [1, "Archive : peut cacher un programme dedans"],
    docm: [2, "Document Word avec macros"], xlsm: [2, "Classeur Excel avec macros"], pptm: [2, "Présentation avec macros"], iso: [2, "Image disque"], dmg: [2, "Programme Mac"]
  };
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); }
  function checkFile(file, out) {
    var name = file.name, ext = (name.split(".").pop() || "").toLowerCase(), R = [], score = 0;
    R.push("Nom : " + name + " · " + (file.size > 1048576 ? (file.size / 1048576).toFixed(1) + " Mo" : Math.max(1, Math.round(file.size / 1024)) + " Ko"));
    if (RISK[ext]) { score += RISK[ext][0]; R.push("Type ." + ext + " : " + RISK[ext][1]); }
    var parts = name.toLowerCase().split(".");
    if (parts.length > 2 && RISK[ext] && RISK[ext][0] >= 2 && /^(pdf|jpe?g|png|docx?|xlsx?|mp3|mp4|txt|gif)$/.test(parts[parts.length - 2])) { score += 4; R.push("Double extension (« ." + parts[parts.length - 2] + "." + ext + " ») : un programme déguisé en document"); }
    var reader = file.slice(0, 8).arrayBuffer ? file.slice(0, 8).arrayBuffer() : Promise.resolve(new ArrayBuffer(0));
    reader.then(function (head) {
      var h = new Uint8Array(head), asc = String.fromCharCode.apply(null, Array.prototype.slice.call(h, 0, 4));
      var kind = h[0] === 0x4D && h[1] === 0x5A ? "exe" : asc === "\x7FELF" ? "elf" : asc === "%PDF" ? "pdf" : h[0] === 0x50 && h[1] === 0x4B ? "zip" : h[0] === 0xFF && h[1] === 0xD8 ? "jpg" : asc.slice(1, 4) === "PNG" ? "png" : "";
      if ((kind === "exe" || kind === "elf") && ext !== "exe" && ext !== "dll") { score += 5; R.push("Le contenu est un programme, mais le nom dit « ." + ext + " » : fichier déguisé"); }
      else if (kind === "zip" && /^(pdf|jpe?g|png|mp3|mp4|txt|gif)$/.test(ext)) { score += 3; R.push("Le contenu est une archive, pas un ." + ext); }
      else if (kind && /^(pdf|jpe?g|png)$/.test(ext) && kind !== (ext === "jpeg" ? "jpg" : ext)) { score += 2; R.push("Le contenu ne correspond pas à l'extension ." + ext); }
      return file.size < 60 * 1048576 && window.crypto && crypto.subtle ? file.arrayBuffer().then(function (b) { return crypto.subtle.digest("SHA-256", b); }) : null;
    }).then(function (dg) {
      var code = null;
      if (dg) { code = el("code", "", "SHA-256 : " + hex(dg)); }
      var level = score >= 5 ? "bad" : score >= 2 ? "warn" : "ok";
      var title = level === "bad" ? "🚫 Dangereux : ne l'ouvre pas" : level === "warn" ? "⚠️ Fichier à risque" : "✅ Rien d'anormal repéré";
      if (level === "ok") R.push("Je ne vois ni extension dangereuse, ni déguisement.");
      var w = el("div"); if (code) { w.appendChild(el("div", "", "")); w.appendChild(code); }
      verdict(out, level, title, R, w);
    }, function () { verdict(out, "warn", "Impossible de lire ce fichier", R); });
  }

  var sc = makePage("sc", "Antivirus & Sécurité", "Vérifie un lien, un message ou un fichier avant de leur faire confiance.");
  sc.build = function () {
    sc.box.textContent = "";
    sc.tool({ title: "Vérifier un lien", sub: "Colle une adresse reçue par SMS, WhatsApp, mail…", field: "input", ph: "https://…", buttons: [
      { label: "Analyser", on: true, run: function (f, out) {
        var a = checkUrl(f.value), ask = el("button", "ac", "Avis de Jarvis"); ask.style.marginTop = "10px";
        ask.onclick = function () { askJarvis(sc, "Vérifie ce lien et dis-moi si c'est une arnaque ou un danger, en peu de mots : " + f.value); };
        verdict(out, a.level, a.title, a.reasons, f.value.trim() ? ask : null);
      } },
      { label: "Coller", run: function (f) { if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(function (t) { f.value = t; }, function () { say("Colle avec un appui long."); }); else say("Colle avec un appui long."); } }
    ] });
    sc.tool({ title: "Vérifier un message", sub: "SMS, WhatsApp, e-mail : je cherche les signes d'arnaque.", field: "area", ph: "Colle le message ici…", buttons: [
      { label: "Analyser", on: true, run: function (f, out) {
        var a = checkMsg(f.value), ask = el("button", "ac", "Avis de Jarvis"); ask.style.marginTop = "10px";
        ask.onclick = function () { askJarvis(sc, "Est-ce une arnaque ? Explique-moi en peu de mots ce message : " + f.value.slice(0, 700)); };
        verdict(out, a.level, a.title, a.reasons, f.value.trim() ? ask : null);
      } }
    ] });
    var fileIn = el("input"); fileIn.type = "file"; fileIn.style.display = "none"; sc.box.appendChild(fileIn);
    var ft = sc.tool({ title: "Vérifier un fichier", sub: "Je regarde le vrai contenu, pas seulement le nom, et je calcule son empreinte.", buttons: [
      { label: "Choisir un fichier", on: true, run: function () { fileIn.value = ""; fileIn.click(); } }
    ] });
    fileIn.onchange = function () { if (fileIn.files[0]) { ft.out.textContent = "Analyse…"; checkFile(fileIn.files[0], ft.out); } };
    var dt = sc.tool({ title: "État de ce téléphone", sub: "Connexion, autorisations données à Jarvis, stockage.", buttons: [
      { label: "Vérifier", on: true, run: function (f, out) { phoneState(out); } }
    ] });
    sc.note("Je ne peux pas fouiller les autres applications du téléphone depuis un site : pour ça, il faudra la version native de l'appli. Ici je protège ce que tu reçois : liens, messages, fichiers.");
  };
  function phoneState(out) {
    var R = [], bad = 0, names = [["camera", "Caméra"], ["microphone", "Micro"], ["geolocation", "Position"], ["notifications", "Notifications"]];
    R.push((location.protocol === "https:" ? "✅ " : "❌ ") + "Connexion à Jarvis : " + (location.protocol === "https:" ? "chiffrée (HTTPS)" : "NON chiffrée"));
    if (location.protocol !== "https:") bad++;
    R.push((navigator.onLine ? "✅ " : "❌ ") + "Internet : " + (navigator.onLine ? "connecté" : "hors ligne"));
    var jobs = names.map(function (p) {
      return (navigator.permissions ? navigator.permissions.query({ name: p[0] }) : Promise.reject()).then(function (r) {
        R.push((r.state === "denied" ? "⛔ " : r.state === "granted" ? "✅ " : "➖ ") + p[1] + " : " + (r.state === "granted" ? "autorisé" : r.state === "denied" ? "refusé" : "pas encore demandé"));
      }, function () { R.push("➖ " + p[1] + " : inconnu"); });
    });
    Promise.all(jobs).then(function () {
      if (navigator.storage && navigator.storage.estimate) return navigator.storage.estimate().then(function (e) { R.push("✅ Stockage de Jarvis : " + Math.round((e.usage || 0) / 1024) + " Ko utilisés"); }, function () {});
    }).then(function () {
      R.push((navigator.cookieEnabled ? "✅ " : "➖ ") + "Mémoire locale : " + (navigator.cookieEnabled ? "active" : "bloquée"));
      verdict(out, bad ? "bad" : "ok", bad ? "À corriger" : "Rien d'inquiétant", R);
    });
  }

  // =============== Ouverture depuis le menu du + ===============
  var routes = [[/Améliorations/, st], [/Se connecter aux appareils/, dv], [/Antivirus/, sc]];
  if (panel) panel.addEventListener("click", function (e) {
    var r = e.target.closest(".row"); if (!r) return;
    for (var i = 0; i < routes.length; i++) if (routes[i][0].test(r.textContent)) {
      e.stopImmediatePropagation(); panel.classList.remove("open"); routes[i][1].open(); return;
    }
  }, true);
  window.jarvisSettings = { open: function () { st.open(); }, devices: function () { dv.open(); }, security: function () { sc.open(); }, checkUrl: checkUrl, checkMsg: checkMsg };
})();

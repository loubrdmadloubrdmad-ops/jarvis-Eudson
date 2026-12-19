// Jarvis × Maison : il parle à Home Assistant (lumières, prises, TV, enceintes, serrure…).
// Secrets Cloudflare : HA_URL (ex. https://ma-maison.tailxxxx.ts.net), HA_TOKEN (jeton d'accès longue durée de Home Assistant).
// La porte, la serrure et l'alarme demandent toujours le code secret (JARVIS_PIN).
import { SOUL_SHORT } from "./soul.js";

const J = (status, obj) =>
  new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });

const DOMAINS = ["light", "switch", "media_player", "lock", "cover", "scene", "script", "climate", "fan", "alarm_control_panel", "input_boolean"];
const SENSITIVE = /^(lock\.(unlock|open)|alarm_control_panel\.alarm_(disarm|arm_.*|trigger)|cover\.(open_cover|open_cover_tilt|toggle|set_cover_position)|script\.|switch\.turn_off)$/;
const SENSITIVE_ID = /(porte|door|serrure|lock|portail|gate|garage|alarme|alarm|camera|cam_)/i;

function same(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

async function ha(env, path, init) {
  const base = String(env.HA_URL || "").replace(/\/+$/, "");
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    return await fetch(base + path, Object.assign({}, init, {
      headers: Object.assign({ Authorization: "Bearer " + env.HA_TOKEN, "content-type": "application/json" }, (init && init.headers) || {}),
      signal: ctrl.signal
    }));
  } finally { clearTimeout(t); }
}

async function plan(env, text, list) {
  const sys =
    SOUL_SHORT + " Là, tu pilotes la maison avec Home Assistant, et ce que tu dis (say) est ta propre voix, jamais celle d'un système. Voici les appareils (entity_id | nom | état) :\n" + list +
    "\nTransforme la demande en JSON strict, sans texte autour : {\"say\":\"phrase courte en français, ton de pote, à dire à voix haute\",\"calls\":[{\"service\":\"domaine.service\",\"entity_id\":\"...\",\"data\":{}}]}. " +
    "Utilise UNIQUEMENT des entity_id de la liste. Services courants : light.turn_on (data: brightness_pct 0-100, color_name, rgb_color), light.turn_off, switch.turn_on, switch.turn_off, " +
    "media_player.turn_on, media_player.turn_off, media_player.volume_set (data: volume_level 0 à 1), media_player.volume_up, media_player.volume_down, media_player.media_play, media_player.media_pause, " +
    "media_player.play_media (data: media_content_type \"music\", media_content_id = ce qu'il faut jouer), lock.lock, lock.unlock, cover.open_cover, cover.close_cover, climate.set_temperature, scene.turn_on. " +
    "« toute la maison » = toutes les lumières. Si la demande est impossible ou si l'appareil n'existe pas : calls = [] et dis-le dans say.";
  const models = ["gemini-flash-lite-latest", env.GEMINI_MODEL || "gemini-flash-latest"];
  for (const model of models) {
    try {
      const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 8000);
      const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", {
        method: "POST",
        headers: { "x-goog-api-key": env.GEMINI_API_KEY, "content-type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sys }] },
          contents: [{ role: "user", parts: [{ text }] }],
          generationConfig: { maxOutputTokens: 500, temperature: 0.2, responseMimeType: "application/json", thinkingConfig: { thinkingBudget: 0 } }
        }),
        signal: ctrl.signal
      });
      clearTimeout(t);
      if (!r.ok) continue;
      const d = await r.json();
      const p = (d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || [];
      const raw = p.map((x) => x.text || "").join("").replace(/^```(?:json)?|```$/g, "").trim();
      const o = JSON.parse(raw);
      if (o && Array.isArray(o.calls)) return o;
    } catch (e) { /* modèle suivant */ }
  }
  return null;
}

export async function handleMaison(request, env, url) {
  if (!url.pathname.startsWith("/api/maison/")) return null;
  const ready = !!(env.HA_URL && env.HA_TOKEN && env.GEMINI_API_KEY);
  if (url.pathname === "/api/maison/status") return J(200, { ready });

  // Liste des appareils que Home Assistant connaît en ce moment (rien n'est écrit en dur : un nouvel appareil apparaît tout seul)
  if (url.pathname === "/api/maison/devices") {
    if (!ready) return J(200, { ready: false, reply: "La maison n'est pas encore branchée : il manque HA_URL et HA_TOKEN dans Cloudflare." });
    try {
      const r = await ha(env, "/api/states");
      if (!r.ok) return J(200, { ready: true, reply: "Home Assistant ne répond pas (" + r.status + ")." });
      const st = await r.json();
      const devices = st.filter((s) => DOMAINS.includes(String(s.entity_id).split(".")[0]) && s.state !== "unavailable")
        .map((s) => ({ id: s.entity_id, name: (s.attributes && s.attributes.friendly_name) || s.entity_id }));
      return J(200, { ready: true, devices });
    } catch (e) { return J(200, { ready: true, reply: "Je n'arrive pas à joindre ta maison. Vérifie que le lien Tailscale est actif." }); }
  }

  if (url.pathname !== "/api/maison/do" || request.method !== "POST") return J(404, { reply: "Introuvable." });
  if (!ready) return J(200, { reply: "La maison n'est pas encore branchée : il manque HA_URL et HA_TOKEN dans Cloudflare." });

  let b; try { b = await request.json(); } catch { return J(400, { reply: "Requête invalide." }); }
  const text = String(b.text || "").trim().slice(0, 300);
  if (!text) return J(400, { reply: "Dis-moi ce que tu veux faire dans la maison." });

  let states;
  try {
    const r = await ha(env, "/api/states");
    if (!r.ok) return J(200, { reply: r.status === 401 ? "Home Assistant refuse le jeton (HA_TOKEN)." : "Home Assistant ne répond pas (" + r.status + ")." });
    states = await r.json();
  } catch (e) { return J(200, { reply: "Je n'arrive pas à joindre ta maison. Vérifie que le lien Tailscale est actif." }); }

  const own = states.filter((s) => DOMAINS.includes(String(s.entity_id).split(".")[0]) && s.state !== "unavailable").slice(0, 250);
  const list = own.map((s) => s.entity_id + " | " + ((s.attributes && s.attributes.friendly_name) || "") + " | " + s.state).join("\n");
  const p = await plan(env, text, list);
  if (!p) return J(200, { reply: "Je n'ai pas bien compris l'ordre pour la maison. Redis-le autrement." });

  const ids = new Set(own.map((s) => s.entity_id));
  const calls = p.calls.slice(0, 12).filter((c) => c && typeof c.service === "string" && /^[a-z_]+\.[a-z_]+$/.test(c.service) && DOMAINS.includes(c.service.split(".")[0]) && ids.has(c.entity_id));
  if (!calls.length) return J(200, { reply: p.say || "Je ne trouve pas cet appareil dans ta maison." });

  // actions sensibles : le code secret est obligatoire
  const sens = calls.some((c) => SENSITIVE.test(c.service) && (/^(lock|alarm_control_panel)\./.test(c.service) || SENSITIVE_ID.test(c.entity_id)));
  if (sens) {
    const given = String(request.headers.get("x-jarvis-pin") || "");
    if (!env.JARVIS_PIN) return J(200, { reply: "Pour la porte, il faut d'abord mettre le secret JARVIS_PIN dans Cloudflare." });
    if (!same(given, env.JARVIS_PIN)) return J(200, { needPin: true, reply: "C'est la porte ou l'alarme : donne-moi ton code secret." });
  }

  let ok = 0, fail = 0;
  for (const c of calls) {
    const [dom, svc] = c.service.split(".");
    try {
      const r = await ha(env, "/api/services/" + dom + "/" + svc, { method: "POST", body: JSON.stringify(Object.assign({}, (c.data && typeof c.data === "object") ? c.data : {}, { entity_id: c.entity_id })) });
      if (r.ok) ok++; else fail++;
    } catch (e) { fail++; }
  }
  if (!ok) return J(200, { reply: "Home Assistant n'a pas pu faire ça." });
  return J(200, { reply: (p.say || "C'est fait.") + (fail ? " Un des appareils n'a pas répondu." : "") });
}

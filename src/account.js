// Jarvis : le compte. Connexion avec Google + sauvegarde de tes données (discussions, mémoire, liens, réglages).
// Si tu perds l'appli, tu te reconnectes et tout revient. Les données sont gardées dans Cloudflare KV (gratuit).
// Il faut : le secret GOOGLE_CLIENT_ID et la liaison KV « JARVIS_KV ». Sans ça, le compte reste désactivé et Jarvis marche comme avant.

const json = (status, obj) =>
  new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

// Les seules choses qu'on sauvegarde
const KEYS = ["jarvis_convs", "jarvis_memory", "jarvis_links", "jarvis_links_del", "jarvis_prof", "jarvis_voice", "jarvis_autosend", "jarvis_confirm", "jarvis_fs"];
const MAX_VALUE = 2 * 1024 * 1024;       // 2 Mo par élément
const SESSION_DAYS = 180;

function hex(n) {
  const a = new Uint8Array(n); crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
}
function code6() {
  const a = new Uint32Array(1); crypto.getRandomValues(a);
  return String(100000 + (a[0] % 900000));
}
const ready = (env) => !!(env.JARVIS_KV && env.GOOGLE_CLIENT_ID);

// Vérifie le jeton Google : il doit venir de notre application et être valide
async function checkGoogle(env, credential) {
  if (!credential || typeof credential !== "string" || credential.length > 4000) return null;
  try {
    const r = await fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(credential));
    if (!r.ok) return null;
    const t = await r.json();
    if (t.aud !== env.GOOGLE_CLIENT_ID) return null;
    if (t.iss !== "accounts.google.com" && t.iss !== "https://accounts.google.com") return null;
    if (String(t.email_verified) !== "true") return null;
    if (Number(t.exp) * 1000 < Date.now()) return null;
    if (!t.sub || !t.email) return null;
    return { sub: String(t.sub), email: String(t.email), prenom: String(t.given_name || ""), nom: String(t.family_name || "") };
  } catch (e) { return null; }
}

async function newSession(env, sub) {
  const token = hex(24);
  await env.JARVIS_KV.put("s:" + token, sub, { expirationTtl: SESSION_DAYS * 86400 });
  return token;
}
async function whoIs(env, token) {
  if (!token || typeof token !== "string" || token.length !== 48) return null;
  return await env.JARVIS_KV.get("s:" + token);
}

// Fusionne : on ne perd jamais rien (même si tu effaces des discussions sur le téléphone, la sauvegarde les garde)
function parse(s) { try { return JSON.parse(s); } catch (e) { return null; } }
function union(a, b, keyOf, max) {
  const m = new Map();
  for (const x of (Array.isArray(a) ? a : []).concat(Array.isArray(b) ? b : [])) { const k = keyOf(x); if (k) m.set(k, x); }
  const out = Array.from(m.values());
  return max ? out.slice(-max) : out;
}
function merge(old, inc) {
  const out = Object.assign({}, old);
  for (const k of KEYS) {
    if (typeof inc[k] !== "string") continue;
    if (inc[k].length > MAX_VALUE) continue;
    if (k === "jarvis_convs") {
      const m = new Map();
      for (const c of (parse(old[k]) || []).concat(parse(inc[k]) || [])) {
        if (!c || !c.id) continue;
        const p = m.get(c.id);
        if (!p || (c.t || 0) >= (p.t || 0)) m.set(c.id, c);
      }
      out[k] = JSON.stringify(Array.from(m.values()).sort((x, y) => (y.t || 0) - (x.t || 0)).slice(0, 100));
    } else if (k === "jarvis_memory") {
      out[k] = JSON.stringify(union(parse(old[k]), parse(inc[k]), (x) => typeof x === "string" && x, 40));
    } else if (k === "jarvis_links" || k === "jarvis_links_del") {
      out[k] = JSON.stringify(union(parse(old[k]), parse(inc[k]), (x) => (x == null ? "" : JSON.stringify(x)), 300));
    } else {
      out[k] = inc[k];
    }
  }
  return out;
}
function clean(data) {
  const o = {};
  if (data && typeof data === "object") for (const k of KEYS) if (typeof data[k] === "string" && data[k].length <= MAX_VALUE) o[k] = data[k];
  return o;
}

export async function handleAccount(request, env, url) {
  const p = url.pathname;
  if (!p.startsWith("/api/account/")) return null;
  const route = p.slice("/api/account/".length);

  if (route === "config" && request.method === "GET") {
    return json(200, { ready: ready(env), client: ready(env) ? env.GOOGLE_CLIENT_ID : "" });
  }
  if (request.method !== "POST") return json(405, { reply: "Méthode non permise." });
  if (!ready(env)) return json(503, { reply: "Le compte n'est pas encore activé." });

  let b;
  try { b = await request.json(); } catch (e) { return json(400, { reply: "Requête invalide." }); }

  // Connexion avec Google
  if (route === "login") {
    const g = await checkGoogle(env, b.credential);
    if (!g) return json(401, { reply: "Google n'a pas confirmé ta connexion. Réessaie." });
    const key = "u:" + g.sub;
    let u = await env.JARVIS_KV.get(key, "json");
    if (!u) {
      u = {
        prenom: String(b.prenom || g.prenom || "").trim().slice(0, 40),
        nom: String(b.nom || g.nom || "").trim().slice(0, 40),
        email: g.email, data: {}, t: Date.now()
      };
      await env.JARVIS_KV.put(key, JSON.stringify(u));
    }
    const token = await newSession(env, g.sub);
    // Connexion faite depuis un navigateur pour l'appli Android : on rend aussi un code à taper dans l'appli
    let code = "";
    if (b.pair) {
      code = code6();
      await env.JARVIS_KV.put("p:" + code, token, { expirationTtl: 300 });
    }
    return json(200, { token, code, profile: { prenom: u.prenom, nom: u.nom, email: u.email }, data: u.data || {} });
  }

  // L'appli Android échange le code à 6 chiffres contre sa connexion
  if (route === "claim") {
    const code = String(b.code || "").replace(/\D/g, "");
    if (code.length !== 6) return json(400, { reply: "Le code a 6 chiffres." });
    const token = await env.JARVIS_KV.get("p:" + code);
    if (!token) return json(401, { reply: "Code inconnu ou trop vieux. Refais la connexion." });
    await env.JARVIS_KV.delete("p:" + code);
    const sub = await whoIs(env, token);
    const u = sub && (await env.JARVIS_KV.get("u:" + sub, "json"));
    if (!u) return json(401, { reply: "Compte introuvable." });
    return json(200, { token, profile: { prenom: u.prenom, nom: u.nom, email: u.email }, data: u.data || {} });
  }

  // Les routes suivantes demandent d'être connecté
  const sub = await whoIs(env, b.token);
  if (!sub) return json(401, { reply: "Connexion expirée." });
  const key = "u:" + sub;
  const u = await env.JARVIS_KV.get(key, "json");
  if (!u) return json(401, { reply: "Compte introuvable." });

  if (route === "load") {
    return json(200, { profile: { prenom: u.prenom, nom: u.nom, email: u.email }, data: u.data || {} });
  }
  if (route === "save") {
    u.data = merge(u.data || {}, clean(b.data));
    u.t = Date.now();
    const s = JSON.stringify(u);
    if (s.length > 20 * 1024 * 1024) return json(413, { reply: "Trop de données." });
    await env.JARVIS_KV.put(key, s);
    return json(200, { ok: true, t: u.t });
  }
  if (route === "profile") {
    u.prenom = String(b.prenom || u.prenom || "").trim().slice(0, 40);
    u.nom = String(b.nom || u.nom || "").trim().slice(0, 40);
    await env.JARVIS_KV.put(key, JSON.stringify(u));
    return json(200, { ok: true, profile: { prenom: u.prenom, nom: u.nom, email: u.email } });
  }
  if (route === "logout") {
    await env.JARVIS_KV.delete("s:" + b.token);
    return json(200, { ok: true });
  }
  return json(404, { reply: "Inconnu." });
                         }

// Jarvis : comprend un ordre dit à voix haute (ouvrir une appli, écrire sur WhatsApp, appeler) et le range dans un petit JSON.
const PROMPT =
  "Tu analyses une commande vocale d'Eudson (Haïti) pour piloter son téléphone Android. " +
  "Réponds UNIQUEMENT par un objet JSON de la forme {\"action\":\"open_app|whatsapp|call|none\",\"app\":\"\",\"contact\":\"\",\"text\":\"\"}. " +
  "open_app : il demande d'ouvrir ou de lancer une application (app = le nom de l'appli). " +
  "whatsapp : il demande d'écrire ou d'envoyer un message WhatsApp à quelqu'un (contact = le nom ou le numéro tel qu'il l'a dit ; " +
  "text = le message à envoyer, rédigé à la première personne comme Eudson l'écrirait lui-même, sans « dis-lui que » ni « écris »). " +
  "call : il demande d'appeler quelqu'un (contact). " +
  "none : tout le reste (question, discussion, demande d'information, image, code…). " +
  "Si le contact ou le message n'est pas dit, laisse le champ vide. Ne devine JAMAIS un contact ni un message. " +
  "Exemples : « écris à Maman sur WhatsApp que j'arrive » -> {\"action\":\"whatsapp\",\"app\":\"\",\"contact\":\"Maman\",\"text\":\"J'arrive.\"} ; " +
  "« ouvre YouTube » -> {\"action\":\"open_app\",\"app\":\"YouTube\",\"contact\":\"\",\"text\":\"\"} ; " +
  "« appelle Jean » -> {\"action\":\"call\",\"app\":\"\",\"contact\":\"Jean\",\"text\":\"\"} ; " +
  "« c'est quoi la photosynthèse » -> {\"action\":\"none\",\"app\":\"\",\"contact\":\"\",\"text\":\"\"}.";

const out = (obj, status) =>
  new Response(JSON.stringify(obj), { status: status || 200, headers: { "Content-Type": "application/json; charset=utf-8" } });

export function cleanIntent(raw) {
  let s = String(raw || "").trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  let o;
  try { o = JSON.parse(s); } catch (e) {
    const m = s.match(/\{[\s\S]*\}/);
    try { o = m ? JSON.parse(m[0]) : null; } catch (e2) { o = null; }
  }
  if (!o || typeof o !== "object") return { action: "none" };
  const action = ["open_app", "whatsapp", "call"].includes(o.action) ? o.action : "none";
  const str = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  return { action, app: str(o.app, 60), contact: str(o.contact, 80), text: str(o.text, 1500) };
}

export async function handleIntent(request, env, url) {
  if (url.pathname !== "/api/intent" || request.method !== "POST") return null;
  if (!env.GEMINI_API_KEY) return out({ action: "none", error: "no-key" });
  let b;
  try { b = await request.json(); } catch (e) { return out({ action: "none" }, 400); }
  const text = String(b.text || "").trim().slice(0, 600);
  if (!text) return out({ action: "none" });

  const models = [env.GEMINI_MODEL || "gemini-flash-latest", "gemini-3.8-flash", "gemini-flash-lite-latest"];
  for (const model of models) {
    for (const rapide of [true, false]) {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 7000);
      try {
        const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", {
          method: "POST",
          headers: { "x-goog-api-key": env.GEMINI_API_KEY, "content-type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: PROMPT }] },
            contents: [{ role: "user", parts: [{ text }] }],
            generationConfig: Object.assign(
              { temperature: 0, maxOutputTokens: 300, responseMimeType: "application/json" },
              rapide ? { thinkingConfig: { thinkingBudget: 0 } } : {}
            )
          }),
          signal: ctrl.signal
        });
        if (r.status === 400 && rapide) continue;      // ce modèle refuse l'option rapide : on réessaie sans
        if (!r.ok) break;                              // modèle suivant
        const d = await r.json();
        const parts = (d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || [];
        return out(cleanIntent(parts.map((p) => p.text || "").join("")));
      } catch (e) {
        break;
      } finally { clearTimeout(t); }
    }
  }
  // Gemini est plein : Workers AI (gratuit) prend le relais
  if (env.AI) {
    try {
      const o = await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
        messages: [{ role: "system", content: PROMPT }, { role: "user", content: text }],
        max_tokens: 250, temperature: 0
      });
      return out(cleanIntent(o && (o.response || (o.result && o.result.response))));
    } catch (e) { /* tant pis */ }
  }
  return out({ action: "none", error: "busy" });
}

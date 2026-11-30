// Jarvis : la voix. 1) ElevenLabs (ta voix) ; 2) si elle n'a plus de crédits, la voix naturelle de Google (Gemini) avec la même clé GEMINI_API_KEY.
// On n'utilise plus jamais la voix robotique du téléphone.
const GEMINI_TTS = ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"];
let elOffUntil = 0;      // après un refus d'ElevenLabs (crédits finis, clé…), on passe directement à Gemini pendant 30 minutes

const json = (status, obj) =>
  new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });

function b64ToBytes(b64) {
  const bin = atob(b64);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}

// Gemini rend du son brut (PCM 16 bits) : on y ajoute l'en-tête WAV pour que le téléphone sache le lire.
export function wavFromPcm(pcm, rate) {
  const h = new ArrayBuffer(44), v = new DataView(h);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); v.setUint32(4, 36 + pcm.length, true); w(8, "WAVE"); w(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36, "data"); v.setUint32(40, pcm.length, true);
  const out = new Uint8Array(44 + pcm.length);
  out.set(new Uint8Array(h), 0); out.set(pcm, 44);
  return out;
}

export async function speakGemini(env, text) {
  const voice = env.GEMINI_VOICE || "Puck";
  for (const model of GEMINI_TTS) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 20000);
    try {
      const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", {
        method: "POST",
        headers: { "x-goog-api-key": env.GEMINI_API_KEY, "content-type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: "Dis avec chaleur, d'une voix naturelle et détendue, comme un ami : " + text }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } }, languageCode: "fr-FR" }
          }
        }),
        signal: ctrl.signal
      });
      if (!r.ok) continue;
      const d = await r.json();
      const parts = (d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || [];
      const part = parts.find((p) => (p.inlineData || p.inline_data));
      const inl = part && (part.inlineData || part.inline_data);
      if (!inl || !inl.data) continue;
      const bytes = b64ToBytes(inl.data);
      if (bytes.length > 44 && bytes[0] === 82 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 70) return bytes;   // déjà un WAV
      const m = /rate=(\d+)/.exec(String(inl.mimeType || inl.mime_type || ""));
      return wavFromPcm(bytes, m ? parseInt(m[1], 10) : 24000);
    } catch (e) { /* modèle suivant */ }
    finally { clearTimeout(t); }
  }
  return null;
}

export async function handleSpeak(request, env, url) {
  if (url.pathname !== "/api/speak" || request.method !== "POST") return null;
  let b;
  try { b = await request.json(); } catch (e) { return json(400, { reply: "Requête invalide." }); }
  const text = String(b.text || "").trim().slice(0, 700);
  if (!text) return json(400, { reply: "Texte vide." });

  let why = "";
  if (env.ELEVENLABS_API_KEY && env.ELEVENLABS_VOICE_ID && Date.now() > elOffUntil) {
    try {
      const r = await fetch(
        "https://api.elevenlabs.io/v1/text-to-speech/" + encodeURIComponent(env.ELEVENLABS_VOICE_ID) + "?output_format=mp3_44100_64",
        {
          method: "POST",
          headers: { "xi-api-key": env.ELEVENLABS_API_KEY, "content-type": "application/json" },
          body: JSON.stringify({
            text,
            model_id: env.ELEVENLABS_MODEL || "eleven_flash_v2_5",
            voice_settings: { stability: 0.45, similarity_boost: 0.8 }
          })
        }
      );
      if (r.ok) return new Response(r.body, { status: 200, headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store", "X-Voice": "elevenlabs" } });
      why = "ElevenLabs " + r.status + " : " + (await r.text()).slice(0, 140);
      if ([401, 402, 403, 429].includes(r.status)) elOffUntil = Date.now() + 30 * 60 * 1000;
    } catch (e) { why = "ElevenLabs injoignable"; }
  } else if (env.ELEVENLABS_API_KEY && Date.now() <= elOffUntil) {
    why = "ElevenLabs en pause (plus de crédits ?)";
  }

  if (env.GEMINI_API_KEY) {
    const wav = await speakGemini(env, text);
    if (wav) return new Response(wav, { status: 200, headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store", "X-Voice": "gemini" } });
    why += (why ? " | " : "") + "Gemini sans réponse";
  }
  return json(502, { reply: why || "Voix non configurée." });
                                         }

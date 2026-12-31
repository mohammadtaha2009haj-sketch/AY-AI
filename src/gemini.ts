// Google AI Studio (Gemini) gateway. The API key stays in the Worker.
import { track } from "./quota";
const BASE = "https://generativelanguage.googleapis.com";
export const FLASH = "gemini-3.8-flash", LITE = "gemini-3.5-flash-lite";
const EMBED = "gemini-embedding-2", STT = "gemini-3.5-transcribe", LIVE = "gemini-3.8-live";
export const GEMINI_DIM = 768;
export const isGemini = (m: string) => m === FLASH || m === LITE;
export const GEMINI_MODELS = [
  { id: FLASH, name: "Gemini 3.8 Flash", task: "text-generation", provider: "Google AI Studio", freeTier: true, chatEnabled: true },
  { id: LITE, name: "Gemini 3.5 Flash-Lite", task: "text-generation", provider: "Google AI Studio", freeTier: true, chatEnabled: true },
];
const out = (error: string, status: number) => new Response(JSON.stringify({ error }), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

// Gemini is limited to the GEMINI_OWNER_EMAIL account. Set the secret to * to open it to every account.
export async function allowed(env: any, userId: string): Promise<boolean> {
  const owner = String(env.GEMINI_OWNER_EMAIL || "").trim().toLowerCase();
  if (!env.GEMINI_API_KEY || !owner) return false;
  if (owner === "*") return true;
  const row: any = await env.DB.prepare("SELECT email FROM users WHERE id=?").bind(userId).first();
  return String(row?.email || "").toLowerCase() === owner;
}
// 15 requests per minute per account.
export async function underLimit(env: any, userId: string): Promise<boolean> {
  const t = Math.floor(Date.now() / 1000);
  const row: any = await env.DB.prepare(`INSERT INTO auth_attempts (bucket,attempts,window_started_at) VALUES (?1,1,?2)
    ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN window_started_at<=?2-60 THEN 1 ELSE attempts+1 END,
    window_started_at=CASE WHEN window_started_at<=?2-60 THEN ?2 ELSE window_started_at END RETURNING attempts`).bind(`gemini:${userId}`, t).first();
  return (row?.attempts || 0) <= 15;
}
export class GeminiError extends Error {
  status: number;
  constructor(status: number) {
    super(status === 429 ? "سهمیه رایگان Gemini موقتاً تمام شده است. کمی بعد دوباره امتحان کنید."
      : status === 401 || status === 403 ? "کلید Gemini پذیرفته نشد. Secret با نام GEMINI_API_KEY را بررسی کنید."
      : "ارتباط با Gemini ناموفق بود. دوباره تلاش کنید.");
    this.status = status;
  }
}
async function spend(env: any, userId: string, model: string) {
  if (!await track(env, userId, model)) throw new GeminiError(429);
}
async function call(env: any, path: string, body: unknown): Promise<any> {
  let response: Response;
  try {
    response = await fetch(`${BASE}/v1beta/${path}`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY }, body: JSON.stringify(body), signal: AbortSignal.timeout(120000) });
  } catch { throw new GeminiError(504); }
  if (!response.ok) {
    console.error("[AY-AI gemini]", path, response.status, (await response.text()).slice(0, 500));
    throw new GeminiError(response.status);
  }
  return response.json();
}
// messages use the same shape as Workers AI: {role, content}; images attach to the last user message.
export async function generate(env: any, userId: string, model: string, system: string, messages: any[], images: Array<{ mime: string; base64: string }> = [], maxTokens = 32768) {
  const contents = messages.map(m => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: String(m.content) }] as any[] }));
  const last = [...contents].reverse().find(c => c.role === "user");
  for (const i of images) last?.parts.push({ inlineData: { mimeType: i.mime, data: i.base64 } });
  const body = { systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { maxOutputTokens: maxTokens } };
  let used = model, data: any;
  try { await spend(env, userId, used); data = await call(env, `models/${used}:generateContent`, body); }
  catch (error) {
    // Main model busy or out of quota: answer with Flash-Lite instead.
    if (model !== FLASH || !(error instanceof GeminiError) || ![429, 500, 503].includes(error.status)) throw error;
    used = LITE;
    await spend(env, userId, used);
    data = await call(env, `models/${used}:generateContent`, body);
  }
  const candidate = data?.candidates?.[0];
  const text = (candidate?.content?.parts || []).filter((p: any) => !p.thought).map((p: any) => p.text || "").join("");
  return { text, model: used, cut: candidate?.finishReason === "MAX_TOKENS", usage: { prompt_tokens: data?.usageMetadata?.promptTokenCount || 0, completion_tokens: data?.usageMetadata?.candidatesTokenCount || 0 } };
}
export async function embedTexts(env: any, userId: string, texts: string[], query = false): Promise<number[][]> {
  await spend(env, userId, EMBED);
  const data = await call(env, `models/${EMBED}:batchEmbedContents`, { requests: texts.map(t => ({ model: `models/${EMBED}`, content: { parts: [{ text: query ? `task: search result | query: ${t}` : `title: none | text: ${t}` }] }, outputDimensionality: GEMINI_DIM })) });
  return (data.embeddings || []).map((e: any) => e.values);
}
const TASKS: Record<string, string> = {
  summarize: "Summarize the text briefly in its own language.",
  classify: "Classify the text. Reply with a short category name only, in its own language.",
  process: "Do the simple text-processing request that the user gives. Reply with the result only.",
};
export async function handleLight(request: Request, env: any, userId: string) {
  const body = await request.json() as { task?: string; text?: string };
  const task = TASKS[String(body.task)], text = String(body.text || "").trim().slice(0, 100000);
  if (!task || !text) return out("task (summarize | classify | process) and text are required.", 400);
  const r = await generate(env, userId, LITE, task, [{ role: "user", content: text }], [], 4096);
  return new Response(JSON.stringify({ text: r.text, model: r.model }), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}
export async function handleTranscribe(request: Request, env: any, userId: string) {
  const file = (await request.formData()).get("file") as any;
  if (!file || typeof file === "string") return out("An audio file field is required.", 400);
  const mime = String(file.type).split(";")[0].replace("audio/mp4", "audio/m4a");
  if (!mime.startsWith("audio/")) return out("Only audio files are supported.", 415);
  if (!file.size || file.size > 10 * 1024 * 1024) return out("Audio must be 10 MB or smaller.", 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  await spend(env, userId, STT);
  const data = await call(env, "interactions", { model: STT, store: false, input: [{ type: "audio", data: btoa(binary), mime_type: mime }] });
  const text = (data.steps || []).filter((s: any) => s.type === "model_output").flatMap((s: any) => s.content || []).map((c: any) => c.text || "").join("");
  return new Response(JSON.stringify({ text, model: STT }), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}
// WebSocket relay for live voice. The Worker sends the setup message, so the browser cannot choose the model.
export async function handleLive(request: Request, env: any, userId: string) {
  if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") return out("WebSocket upgrade required.", 426);
  const response: any = await fetch(`${BASE}/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`, { headers: { upgrade: "websocket" } });
  const upstream = response.webSocket;
  if (!upstream) return out(new GeminiError(response.status).message, 502);
  await spend(env, userId, LIVE); // only connected sessions are counted
  const Pair = (globalThis as any).WebSocketPair;
  const [client, server] = Object.values(new Pair()) as any[];
  upstream.binaryType = server.binaryType = "arraybuffer";
  upstream.accept(); server.accept();
  upstream.send(JSON.stringify({ setup: { model: `models/${LIVE}`, generationConfig: { responseModalities: ["AUDIO"] } } }));
  server.addEventListener("message", (e: any) => {
    try {
      const message = JSON.parse(typeof e.data === "string" ? e.data : new TextDecoder().decode(e.data));
      if (!message.setup) upstream.send(JSON.stringify(message));
    } catch { server.close(1003, "Invalid message"); upstream.close(1000); }
  });
  upstream.addEventListener("message", (e: any) => server.send(e.data));
  const end = (other: any) => () => { try { other.close(1000); } catch { /* already closed */ } };
  server.addEventListener("close", end(upstream));
  upstream.addEventListener("close", (e: any) => { try { server.close(1011, String(e.reason || "").slice(0, 100)); } catch { /* already closed */ } });
  return new Response(null, { status: 101, webSocket: client } as any);
}

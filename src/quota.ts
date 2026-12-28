export const LIMITS = { chat: 5000, image: 3000, file: 2000 };
type Section = keyof typeof LIMITS;
const day = () => new Date().toISOString().slice(0, 10);
const RATES: Record<string, [number, number]> = { "@cf/google/gemma-4-26b-a4b-it": [9091, 27273], "@cf/zai-org/glm-4.7-flash": [5500, 36400], "@cf/baai/bge-m3": [1075, 0] };
export const bytes = (s: string) => new TextEncoder().encode(s).length;
export const tokenCost = (m: string, input: number, output: number) => Math.ceil((input * RATES[m][0] + output * RATES[m][1]) / 1e6);
// 1024x1024 = 4 tiles; Phoenix also bills 10 per step (25 steps)
export const imageCost = (m: string) => m.includes("phoenix") ? 4 * 530 + 25 * 10 : Math.ceil(4 * 26.05);

export async function reserve(env: any, section: Section, model: string, cost: number): Promise<string | null> {
  const id = crypto.randomUUID();
  const row = await env.DB.prepare(`INSERT INTO ai_usage_events (id,day_utc,section,model,neurons)
    SELECT ?1,?2,?3,?4,?5 WHERE (SELECT COALESCE(SUM(neurons),0) FROM ai_usage_events WHERE day_utc=?2 AND section=?3)+?5<=?6 RETURNING id`)
    .bind(id, day(), section, model, Math.max(1, Math.ceil(cost)), LIMITS[section]).first();
  return row ? id : null;
}
export async function settle(env: any, id: string, model: string, u: any) {
  if (u?.prompt_tokens == null || u?.completion_tokens == null) return; // keep the reservation
  await env.DB.prepare("UPDATE ai_usage_events SET neurons=? WHERE id=?").bind(tokenCost(model, u.prompt_tokens, u.completion_tokens), id).run();
}
export const release = (env: any, id: string) => env.DB.prepare("DELETE FROM ai_usage_events WHERE id=?").bind(id).run();

export async function usage(env: any) {
  const { results } = await env.DB.prepare("SELECT section,model,SUM(neurons) AS used FROM ai_usage_events WHERE day_utc=? GROUP BY section,model").bind(day()).all();
  const sections = Object.entries(LIMITS).map(([section, limit]) => {
    const models = results.filter((r: any) => r.section === section);
    const used = models.reduce((n: number, r: any) => n + r.used, 0);
    return { section, limit, used, remaining: Math.max(0, limit - used), percent: Math.round(used / limit * 100), models };
  });
  return { dayUtc: day(), sections };
}
export async function runImage(ai: any, model: string, prompt: string, width = 1024, height = 1024) {
  // Phoenix defaults to guidance=2, which can underweight prompt adherence.
  // Use a stronger guidance value without increasing diffusion steps or quota cost.
  let input: any = { prompt, width, height, num_steps: 25 };
  if (model.includes("phoenix")) {
    input = {
      prompt,
      width,
      height,
      num_steps: 25,
      guidance: 7,
      negative_prompt: "blurry, low quality, low resolution, distorted, malformed details, duplicated objects, visual artifacts, watermark, unintended text",
    };
  }
  if (model.includes("flux-2")) {
    const form = new FormData();
    form.append("prompt", prompt); form.append("width", String(width)); form.append("height", String(height));
    const r = new Response(form);
    input = { multipart: { body: r.body, contentType: r.headers.get("content-type") } };
  }
  const out: any = await ai.run(model, input);
  if (out?.image) return out;
  const b = new Uint8Array(await new Response(out).arrayBuffer());
  let s = ""; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  return { image: btoa(s) };
}

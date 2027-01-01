export const LIMITS = { chat: 7000, file: 3000 };
type Section = keyof typeof LIMITS;
const day = () => new Date().toISOString().slice(0, 10);
const RATES: Record<string, [number, number]> = { "@cf/google/gemma-4-26b-a4b-it": [9091, 27273], "@cf/zai-org/glm-4.7-flash": [5500, 36400], "@cf/baai/bge-m3": [1075, 0] };
export const bytes = (s: string) => new TextEncoder().encode(s).length;
export const tokenCost = (m: string, input: number, output: number) => Math.ceil((input * RATES[m][0] + output * RATES[m][1]) / 1e6);
let ready = false;
async function ensure(env: any) {
  if (ready) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS ai_user_usage (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, day_utc TEXT NOT NULL, section TEXT NOT NULL, model TEXT NOT NULL, neurons INTEGER NOT NULL)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS ai_user_usage_day ON ai_user_usage(day_utc, section, user_id)").run();
  ready = true;
}
// Per-account limit, plus the same ceiling for the whole site so the free Cloudflare quota is never exceeded.
export async function reserve(env: any, userId: string, section: Section, model: string, cost: number): Promise<string | null> {
  await ensure(env);
  const id = crypto.randomUUID();
  const row = await env.DB.prepare(`INSERT INTO ai_user_usage (id,user_id,day_utc,section,model,neurons)
    SELECT ?1,?2,?3,?4,?5,?6 WHERE (SELECT COALESCE(SUM(neurons),0) FROM ai_user_usage WHERE day_utc=?3 AND section=?4 AND user_id=?2)+?6<=?7
    AND (SELECT COALESCE(SUM(neurons),0) FROM ai_user_usage WHERE day_utc=?3 AND section=?4)+?6<=?7 RETURNING id`)
    .bind(id, userId, day(), section, model, Math.max(1, Math.ceil(cost)), LIMITS[section]).first();
  return row ? id : null;
}
export async function settle(env: any, id: string, model: string, u: any) {
  if (u?.prompt_tokens == null || u?.completion_tokens == null) return; // keep the reservation
  await env.DB.prepare("UPDATE ai_user_usage SET neurons=? WHERE id=?").bind(tokenCost(model, u.prompt_tokens, u.completion_tokens), id).run();
}
export const release = (env: any, id: string) => env.DB.prepare("DELETE FROM ai_user_usage WHERE id=?").bind(id).run();

export async function usage(env: any, userId: string) {
  await ensure(env);
  const { results } = await env.DB.prepare("SELECT section,model,SUM(neurons) AS used, SUM(CASE WHEN user_id=?2 THEN neurons ELSE 0 END) AS mine FROM ai_user_usage WHERE day_utc=?1 GROUP BY section,model").bind(day(), userId).all();
  const sections = Object.entries(LIMITS).map(([section, limit]) => {
    const rows = results.filter((r: any) => r.section === section);
    const used = rows.reduce((n: number, r: any) => n + r.mine, 0);
    const site = rows.reduce((n: number, r: any) => n + r.used, 0);
    const models = rows.filter((r: any) => r.mine > 0).map((r: any) => ({ section, model: r.model, used: r.mine }));
    return { section, limit, used, remaining: Math.max(0, Math.min(limit - used, limit - site)), percent: Math.round(used / limit * 100), models };
  });
  return { dayUtc: day(), sections };
}

// AY AI's own daily request caps per account for Google models (Google does not report a remaining balance).
export const GOOGLE_CAPS: Record<string, number> = { "gemini-3.8-flash": 1000, "gemini-3.5-flash-lite": 3000, "gemini-embedding-2": 500, "gemini-3.5-transcribe": 1000, "gemini-3.8-live": 300 };
export async function track(env: any, userId: string, model: string): Promise<boolean> {
  await ensure(env);
  const row = await env.DB.prepare(`INSERT INTO ai_user_usage (id,user_id,day_utc,section,model,neurons)
    SELECT ?1,?2,?3,'google',?4,1 WHERE (SELECT COUNT(*) FROM ai_user_usage WHERE day_utc=?3 AND section='google' AND user_id=?2 AND model=?4)<?5 RETURNING id`)
    .bind(crypto.randomUUID(), userId, day(), model, GOOGLE_CAPS[model]).first();
  return !!row;
}
export async function googleUsage(env: any, userId: string) {
  await ensure(env);
  const { results } = await env.DB.prepare("SELECT model,COUNT(*) AS used FROM ai_user_usage WHERE day_utc=? AND user_id=? AND section='google' GROUP BY model").bind(day(), userId).all();
  return Object.entries(GOOGLE_CAPS).map(([model, limit]) => ({ model, limit, remaining: Math.max(0, limit - Number(results.find((r: any) => r.model === model)?.used || 0)) }));
}

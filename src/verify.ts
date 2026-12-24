type Env = any;
const now = () => Math.floor(Date.now() / 1000);
const random = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, "0")).join("");
const sha = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))), b => b.toString(16).padStart(2, "0")).join("");

// Verification is enforced for new signups only when a sender is configured.
export const mailEnabled = (env: Env) => Boolean(env.EMAIL_VERIFICATION === "on" && env.RESEND_API_KEY && env.MAIL_FROM && env.APP_URL);

export async function isPending(env: Env, userId: string) {
  if (!mailEnabled(env)) return false; // switched off: login never depends on the new table
  const row = await env.DB.prepare("SELECT verified FROM account_verification WHERE user_id=?").bind(userId).first();
  return Boolean(row) && !row.verified;
}
export async function sendVerification(env: Env, userId: string, email: string) {
  const token = random();
  await env.DB.prepare("INSERT INTO account_verification (user_id,verified,token_hash,expires_at) VALUES (?,0,?,?) ON CONFLICT(user_id) DO UPDATE SET token_hash=excluded.token_hash,expires_at=excluded.expires_at")
    .bind(userId, await sha(token), now() + 3600).run();
  const link = `${new URL("/api/auth/verify", env.APP_URL)}?token=${token}`;
  const res = await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: env.MAIL_FROM, to: [email], subject: "AY AI: تأیید ایمیل", text: `برای تأیید ایمیل این لینک را باز کنید (یک ساعت اعتبار دارد):\n${link}\nاگر شما ثبت‌نام نکرده‌اید، آن را نادیده بگیرید.` }) });
  return res.ok;
}
// The form asks for the password, so a squatter's account is never activated by the inbox owner's click.
export function verifyPage(token: string) {
  const safe = /^[0-9a-f]{64}$/.test(token) ? token : "";
  return new Response(`<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AY AI</title><form method="post" action="/api/auth/verify"><p>رمزی را که هنگام ثبت‌نام انتخاب کردید وارد کنید.</p><input type="hidden" name="token" value="${safe}"><input type="password" name="password" required> <button>تأیید ایمیل</button></form></html>`,
    { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "same-origin", "content-security-policy": "default-src 'none'; form-action 'self'; frame-ancestors 'none'" } });
}
export async function confirmEmail(env: Env, token: string, password: string, check: (p: string, h: string) => Promise<boolean>) {
  const row = await env.DB.prepare("SELECT v.user_id,u.password_hash FROM account_verification v JOIN users u ON u.id=v.user_id WHERE v.token_hash=? AND v.expires_at>? AND v.verified=0").bind(await sha(token), now()).first();
  if (!row || !await check(password, row.password_hash)) return false;
  await env.DB.prepare("UPDATE account_verification SET verified=1,token_hash=NULL,expires_at=NULL WHERE user_id=?").bind(row.user_id).run();
  return true;
}
// Email equality alone never signs in to, links or changes an existing account.
export async function googleUser(env: Env, p: { id: string; email: string; name: string; unusableHash: string; linkUserId?: string }) {
  const select = "SELECT u.id,u.name,u.email FROM users u";
  const linked = await env.DB.prepare(`${select} JOIN account_verification v ON v.user_id=u.id WHERE v.google_id=?`).bind(p.id).first();
  if (p.linkUserId) {
    if (linked) return linked.id === p.linkUserId ? { user: linked } : { error: "google_in_use" };
    const owner = await env.DB.prepare(`${select} WHERE u.id=?`).bind(p.linkUserId).first();
    if (!owner || String(owner.email).toLowerCase() !== p.email) return { error: "email_mismatch" };
    await env.DB.prepare("INSERT INTO account_verification (user_id,verified,google_id) VALUES (?,1,?) ON CONFLICT(user_id) DO UPDATE SET verified=1,google_id=excluded.google_id WHERE account_verification.google_id IS NULL").bind(owner.id, p.id).run();
    const row = await env.DB.prepare("SELECT google_id FROM account_verification WHERE user_id=?").bind(owner.id).first();
    return row?.google_id === p.id ? { user: owner } : { error: "already_linked" };
  }
  if (linked) return { user: linked };
  const id = crypto.randomUUID();
  await env.DB.prepare("INSERT INTO users (id,name,email,password_hash,created_at) VALUES (?,?,?,?,?) ON CONFLICT(email) DO NOTHING").bind(id, p.name, p.email, p.unusableHash, now()).run();
  const user = await env.DB.prepare(`${select} WHERE u.id=?`).bind(id).first();
  if (!user) return { error: "link_required" };
  await env.DB.prepare("INSERT INTO account_verification (user_id,verified,google_id) VALUES (?,1,?)").bind(id, p.id).run();
  return { user };
}

(() => {
const fa = () => document.documentElement.lang !== "en";
const t = (p, e) => fa() ? p : e;
const svg = d => `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
const MIC = svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>');
const WAVE = svg('<path d="M4 10v4M8 6.5v11M12 3.5v17M16 7.5v9M20 10v4"/>');
const STOP = svg('<rect x="7" y="7" width="10" height="10" rx="2.5" fill="currentColor"/>');
const el = (tag, cls, html = "") => { const n = document.createElement(tag); n.className = cls; n.innerHTML = html; if (tag === "button") n.type = "button"; return n; };
const toast = text => { const n = el("div", "ayv-toast"); n.setAttribute("role", "alert"); n.textContent = text; document.body.append(n); setTimeout(() => n.remove(), 5000); };
const micError = e => toast(e?.name === "NotAllowedError" ? t("دسترسی میکروفون را در تنظیمات مرورگر فعال کنید.", "Allow microphone access in your browser settings.") : t("میکروفون در دسترس نیست.", "Microphone is not available."));
const getMic = () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });

// Voice to text
const dictate = el("button", "ayv-btn ayv-dictate", MIC);
let recorder = null, busy = false, limit = 0;
const state = s => {
  dictate.dataset.state = s;
  dictate.innerHTML = s === "rec" ? STOP : MIC;
  dictate.title = s === "rec" ? t("پایان ضبط", "Stop recording") : s === "wait" ? t("در حال تبدیل…", "Transcribing…") : t("تبدیل صدا به متن", "Voice to text");
  dictate.setAttribute("aria-label", dictate.title);
};
const insert = text => {
  const box = document.querySelector(".chat-textarea");
  if (!box) return;
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(box, [box.value.trim(), text.trim()].filter(Boolean).join(" "));
  box.dispatchEvent(new Event("input", { bubbles: true }));
  box.focus();
};
dictate.onclick = async () => {
  if (recorder) return recorder.stop();
  if (busy || live) return;
  busy = true;
  let stream;
  try { stream = await getMic(); recorder = new MediaRecorder(stream); }
  catch (e) { stream?.getTracks().forEach(x => x.stop()); busy = false; return micError(e); }
  const parts = [];
  recorder.ondataavailable = e => parts.push(e.data);
  recorder.onstop = async () => {
    clearTimeout(limit);
    stream.getTracks().forEach(x => x.stop());
    const type = recorder.mimeType.split(";")[0] || "audio/webm";
    recorder = null; state("wait");
    try {
      const form = new FormData(); form.append("file", new File(parts, "voice", { type }));
      const r = await fetch("/api/transcribe", { method: "POST", body: form }), d = await r.json();
      if (!r.ok) throw new Error(d.error);
      if (d.text) insert(d.text); else toast(t("گفتاری شنیده نشد. دوباره ضبط کنید.", "No speech was heard. Record again."));
    } catch (e) { toast(e.message || t("تبدیل صدا ناموفق بود.", "Transcription failed.")); }
    busy = false; state("idle");
  };
  recorder.start(); state("rec");
  limit = setTimeout(() => recorder?.stop(), 120000);
};

// Live conversation
let live = null;
async function openLive() {
  if (live || busy) return;
  const panel = el("div", "ayv-live"); panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true"); panel.dir = fa() ? "rtl" : "ltr";
  panel.setAttribute("aria-label", t("گفت‌وگوی زنده", "Live conversation"));
  const orb = el("div", "ayv-orb", "<i></i><i></i><b></b>"), status = el("p", "ayv-status"), bar = el("div", "ayv-bar");
  const mute = el("button", "ayv-pill"), end = el("button", "ayv-pill ayv-end");
  status.setAttribute("aria-live", "polite"); status.textContent = t("در حال اتصال…", "Connecting…");
  mute.textContent = t("بی‌صدا کردن", "Mute"); end.textContent = t("پایان گفت‌وگو", "End conversation");
  bar.append(mute, end); panel.append(orb, status, bar); document.body.append(panel); end.focus();
  const s = live = { muted: false, ready: false, at: 0, playing: new Set() };
  const hush = () => { s.playing.forEach(n => n.stop()); s.playing.clear(); s.at = 0; };
  const key = e => { if (e.key === "Escape") s.close(); };
  s.close = () => {
    if (live !== s) return;
    live = null; hush(); s.stream?.getTracks().forEach(x => x.stop()); s.ws?.close(); s.ctx?.close();
    removeEventListener("keydown", key); removeEventListener("popstate", s.close); panel.remove();
  };
  const fail = text => { s.close(); toast(text); };
  end.onclick = s.close; addEventListener("keydown", key); addEventListener("popstate", s.close);
  mute.onclick = () => {
    s.muted = !s.muted; mute.setAttribute("aria-pressed", s.muted);
    mute.textContent = s.muted ? t("باز کردن صدا", "Unmute") : t("بی‌صدا کردن", "Mute");
    if (s.muted && s.ready) s.ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } }));
  };
  const level = pcm => { let sum = 0; for (let i = 0; i < pcm.length; i += 8) sum += Math.abs(pcm[i]); orb.style.setProperty("--level", Math.min(1, sum / (pcm.length / 8) / 6000)); };
  try {
    s.ctx = new AudioContext(); s.ctx.resume();
    s.stream = await getMic();
    if (live !== s) return s.stream.getTracks().forEach(x => x.stop());
    await s.ctx.audioWorklet.addModule("/ay-mic.js");
    if (live !== s) return;
  } catch (e) { s.close(); return micError(e); }
  const node = new AudioWorkletNode(s.ctx, "ay-mic");
  s.ctx.createMediaStreamSource(s.stream).connect(node); node.connect(s.ctx.destination);
  node.port.onmessage = e => {
    if (!s.ready || s.muted || s.ws.readyState !== 1) return;
    if (!s.playing.size) level(new Int16Array(e.data));
    s.ws.send(JSON.stringify({ realtimeInput: { audio: { data: btoa(String.fromCharCode(...new Uint8Array(e.data))), mimeType: "audio/pcm;rate=16000" } } }));
  };
  s.ws = new WebSocket(location.origin.replace(/^http/, "ws") + "/api/live");
  s.ws.binaryType = "arraybuffer";
  s.ws.onclose = () => { if (live === s) fail(t("گفت‌وگوی زنده قطع شد. دوباره تلاش کنید.", "The live conversation was disconnected. Try again.")); };
  s.ws.onmessage = e => {
    const m = JSON.parse(typeof e.data === "string" ? e.data : new TextDecoder().decode(e.data));
    if (m.setupComplete) { s.ready = true; status.textContent = t("صحبت کنید، می‌شنوم", "Go ahead, I'm listening"); }
    const c = m.serverContent;
    if (c?.interrupted) hush();
    for (const p of c?.modelTurn?.parts || []) {
      if (!p.inlineData) continue;
      const pcm = new Int16Array(Uint8Array.from(atob(p.inlineData.data), x => x.charCodeAt(0)).buffer);
      const buffer = s.ctx.createBuffer(1, pcm.length, 24000); buffer.getChannelData(0).set(Float32Array.from(pcm, v => v / 32768));
      const src = s.ctx.createBufferSource(); src.buffer = buffer; src.connect(s.ctx.destination);
      s.at = Math.max(s.at, s.ctx.currentTime); src.start(s.at); s.at += buffer.duration;
      s.playing.add(src); src.onended = () => { s.playing.delete(src); if (!s.playing.size) panel.dataset.speaking = ""; };
      panel.dataset.speaking = "1"; level(pcm);
    }
  };
}
const talk = el("button", "ayv-btn ayv-talk", WAVE);
talk.onclick = openLive;

// Show the buttons only to accounts that have Gemini.
let allowed = false, checked = 0;
const mount = () => {
  const host = document.querySelector(".chat-composer-actions");
  if (!host) return;
  if (!allowed) {
    if (Date.now() - checked < 10000) return;
    checked = Date.now();
    fetch("/api/models").then(r => r.json()).then(d => { allowed = !!d.models?.some(m => m.id === "gemini-3.8-flash"); if (allowed) mount(); }).catch(() => {});
    return;
  }
  talk.title = t("گفت‌وگوی زنده", "Live conversation"); talk.setAttribute("aria-label", talk.title);
  if (!host.contains(dictate)) { if (!recorder && !busy) state("idle"); host.prepend(dictate, talk); }
};
new MutationObserver(mount).observe(document.documentElement, { childList: true, subtree: true });
mount();
})();

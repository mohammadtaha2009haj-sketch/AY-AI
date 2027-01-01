(() => {
const fa = () => document.documentElement.lang !== "en";
const t = (p, e) => fa() ? p : e;
const svg = d => `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
const MIC = svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>');
const WAVE = svg('<path d="M4 10v4M8 6.5v11M12 3.5v17M16 7.5v9M20 10v4"/>');
const STOP = svg('<rect x="7" y="7" width="10" height="10" rx="2.5" fill="currentColor"/>');
const MUTED = svg('<path d="M15 9V6a3 3 0 0 0-5.7-1.3M9 9v2a3 3 0 0 0 4.5 2.6M5.5 11a6.5 6.5 0 0 0 10.3 5.3M12 17.5V21M4 4l16 16"/>');
const CLOSE = svg('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>');
const control = (button, icon, label) => { button.innerHTML = `<span>${icon}</span><small>${label}</small>`; };
// Liquid glass sphere drawn with WebGL; the CSS orb stays as the fallback.
const FRAG = `precision highp float;uniform vec2 r;uniform float t,l,s;
float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p*=2.03;a*=.5;}return v;}
void main(){vec2 p=(gl_FragCoord.xy*2.-r)/r.y;float a=atan(p.y,p.x),d=length(p);
float R=.68+l*.07+(n(vec3(cos(a)*2.,sin(a)*2.,t*.9))-.5)*(.025+l*.09);
vec3 deep=vec3(.02,.07,.22),sea=mix(vec3(.05,.55,.78),vec3(.42,.28,.85),s),foam=mix(vec3(.62,.97,1.),vec3(.9,.78,1.),s);
float halo=exp(-max(d-R,0.)*9.)*(.34+l*.5);vec4 o=vec4(sea*halo,halo);
if(d<R+.01){vec2 q=p/R;float z=sqrt(max(1.-dot(q,q),0.));vec3 N=vec3(q,z);
float c=cos(t*.22),k=sin(t*.22);vec3 m=vec3(c*N.x+k*N.z,N.y,c*N.z-k*N.x);
vec3 w=vec3(fbm(m*1.7+t*.16),fbm(m*1.7+4.-t*.13),fbm(m*1.7+8.));float f=fbm(m*2.1+w*2.4);
vec3 col=mix(deep,sea,smoothstep(.3,.68,f));col=mix(col,foam,smoothstep(.56,.8,f)*(.75+l*.4));
vec3 L=normalize(vec3(-.55,.65,.6));col*=.45+.75*max(dot(N,L),0.);
float fr=pow(1.-z,2.6);col+=foam*fr*.85;
vec3 H=normalize(L+vec3(0,0,1));col+=vec3(1.)*(pow(max(dot(N,H),0.),120.)*.95+pow(max(dot(N,H),0.),14.)*.16);
col+=sea*pow(max(dot(N,normalize(vec3(.5,-.7,.3))),0.),5.)*.7;
float e=smoothstep(R+.01,R-.01,d);o=mix(o,vec4(col,1.),e);}
gl_FragColor=o;}`;
function paint(orb, panel) {
  const c = document.createElement("canvas"), size = Math.round(320 * Math.min(devicePixelRatio || 1, 2)); c.width = c.height = size;
  const gl = c.getContext("webgl"); if (!gl) return;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, "attribute vec2 v;void main(){gl_Position=vec4(v,0.,1.);}"], [gl.FRAGMENT_SHADER, FRAG]]) { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(prog, sh); }
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const u = name => gl.getUniformLocation(prog, name), R = u("r"), T = u("t"), L = u("l"), S = u("s");
  orb.append(c); orb.classList.add("ayv-gl");
  const slow = matchMedia("(prefers-reduced-motion: reduce)").matches ? .2 : 1;
  let level = 0, speak = 0;
  const frame = ms => {
    if (!panel.isConnected) return gl.getExtension("WEBGL_lose_context")?.loseContext();
    level += ((orb.lv || 0) - level) * .14; orb.lv = (orb.lv || 0) * .93; speak += ((panel.dataset.speaking ? 1 : 0) - speak) * .06;
    gl.uniform2f(R, size, size); gl.uniform1f(T, ms / 1000 * slow); gl.uniform1f(L, level); gl.uniform1f(S, speak);
    gl.drawArrays(gl.TRIANGLES, 0, 3); requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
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
  control(mute, MIC, t("بی‌صدا", "Mute")); control(end, CLOSE, t("پایان", "End"));
  bar.append(mute, end); panel.append(orb, status, bar); document.body.append(panel); paint(orb, panel); end.focus();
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
    control(mute, s.muted ? MUTED : MIC, s.muted ? t("وصل صدا", "Unmute") : t("بی‌صدا", "Mute"));
    if (s.muted && s.ready) s.ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } }));
  };
  try {
    s.ctx = new AudioContext(); s.ctx.resume();
    s.stream = await getMic();
    if (live !== s) return s.stream.getTracks().forEach(x => x.stop());
    await s.ctx.audioWorklet.addModule("/ay-mic.js");
    if (live !== s) return;
  } catch (e) { s.close(); return micError(e); }
  const node = new AudioWorkletNode(s.ctx, "ay-mic");
  const source = s.ctx.createMediaStreamSource(s.stream); source.connect(node);
  const micA = s.ctx.createAnalyser(), outA = s.ctx.createAnalyser(), wave = new Float32Array(1024);
  micA.fftSize = outA.fftSize = 1024; source.connect(micA); outA.connect(s.ctx.destination); s.out = outA;
  const loud = a => { a.getFloatTimeDomainData(wave); let sum = 0; for (const v of wave) sum += v * v; return Math.min(1, Math.sqrt(sum / wave.length) * 7); };
  const follow = () => { if (live !== s) return; orb.lv = Math.max(s.muted ? 0 : loud(micA), loud(outA)); orb.style.setProperty("--level", orb.lv.toFixed(3)); requestAnimationFrame(follow); };
  follow(); node.connect(s.ctx.destination);
  node.port.onmessage = e => {
    if (!s.ready || s.muted || s.ws.readyState !== 1) return;
    s.ws.send(JSON.stringify({ realtimeInput: { audio: { data: btoa(String.fromCharCode(...new Uint8Array(e.data))), mimeType: "audio/pcm;rate=16000" } } }));
  };
  s.ws = new WebSocket(location.origin.replace(/^http/, "ws") + "/api/live");
  s.ws.binaryType = "arraybuffer";
  s.ws.onclose = e => { if (live === s) fail(/quota|exhaust/i.test(e.reason) ? t("سهمیه رایگان گوگل برای گفت‌وگوی زنده فعلاً تمام شده است.", "Google’s free quota for live voice is used up for now.") : t("گفت‌وگوی زنده قطع شد. دوباره تلاش کنید.", "The live conversation was disconnected. Try again.")); };
  s.ws.onmessage = e => {
    const m = JSON.parse(typeof e.data === "string" ? e.data : new TextDecoder().decode(e.data));
    if (m.setupComplete) { s.ready = true; status.textContent = t("صحبت کنید، می‌شنوم", "Go ahead, I'm listening"); }
    const c = m.serverContent;
    if (c?.interrupted) hush();
    for (const p of c?.modelTurn?.parts || []) {
      if (!p.inlineData) continue;
      const pcm = new Int16Array(Uint8Array.from(atob(p.inlineData.data), x => x.charCodeAt(0)).buffer);
      const buffer = s.ctx.createBuffer(1, pcm.length, 24000); buffer.getChannelData(0).set(Float32Array.from(pcm, v => v / 32768));
      const src = s.ctx.createBufferSource(); src.buffer = buffer; src.connect(s.out || s.ctx.destination);
      s.at = Math.max(s.at, s.ctx.currentTime); src.start(s.at); s.at += buffer.duration;
      s.playing.add(src); src.onended = () => { s.playing.delete(src); if (!s.playing.size) panel.dataset.speaking = ""; };
      panel.dataset.speaking = "1";
    }
  };
}
const talk = el("button", "ayv-btn ayv-talk", WAVE);
talk.onclick = openLive;

// Round "new chat" button under the menu button, replacing the old header bar.
const fresh = el("button", "ayv-new", svg('<path d="M12 3.5a8.5 8.5 0 0 0-7.4 12.7L3.5 20.5l4.5-1.1A8.5 8.5 0 1 0 12 3.5Z"/><path d="M12 8.5v7M8.5 12h7"/>'));
fresh.onclick = () => document.querySelector(".chat-new-btn")?.click();
const mountNew = () => {
  const page = document.querySelector(".chat-page");
  if (!page) return;
  fresh.title = t("گفت‌وگوی جدید", "New chat"); fresh.setAttribute("aria-label", fresh.title);
  if (!page.contains(fresh)) page.append(fresh);
};
new MutationObserver(mountNew).observe(document.documentElement, { childList: true, subtree: true });
mountNew();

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

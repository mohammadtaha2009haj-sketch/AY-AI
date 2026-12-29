(() => {
  "use strict";
  if (window.__AY_LIVE_VOICE__) return;
  window.__AY_LIVE_VOICE__ = true;

  const css = `
    #ay-live-launch{position:fixed;z-index:9998;inset-inline-end:18px;bottom:18px;border:1px solid rgba(115,170,255,.55);border-radius:999px;padding:12px 17px;background:#172b49;color:#fff;box-shadow:0 8px 28px #0005;font:600 13px system-ui;cursor:pointer}
    #ay-live-launch:hover{background:#203c63}
    #ay-live-panel{position:fixed;z-index:9999;inset-inline-end:16px;bottom:76px;width:min(360px,calc(100vw - 32px));max-height:min(70vh,560px);display:flex;flex-direction:column;gap:12px;padding:16px;border:1px solid rgba(130,160,205,.28);border-radius:18px;background:rgba(9,15,27,.97);color:#eaf1fc;box-shadow:0 18px 60px #0009;font:13px/1.6 system-ui;direction:rtl}
    #ay-live-panel[hidden]{display:none}
    #ay-live-panel button{border:1px solid #536985;border-radius:10px;padding:9px 13px;background:#203956;color:#fff;font:600 13px system-ui;cursor:pointer}
    #ay-live-panel button:disabled{opacity:.5;cursor:not-allowed}
    #ay-live-panel .ay-live-head{display:flex;align-items:center;justify-content:space-between;font-size:15px;font-weight:700}
    #ay-live-panel .ay-live-head button{padding:3px 9px;background:transparent}
    #ay-live-status{color:#a9bddb;min-height:22px}
    #ay-live-log{overflow:auto;min-height:100px;max-height:34vh;display:flex;flex-direction:column;gap:8px}
    #ay-live-log p{margin:0;padding:8px 10px;border-radius:10px;background:#14243a;white-space:pre-wrap;overflow-wrap:anywhere}
    #ay-live-log p[data-role="user"]{background:#20344e}
    #ay-live-actions{display:flex;gap:8px;flex-wrap:wrap}
    #ay-live-actions button[data-stop]{background:#4b2630;border-color:#80515c}
    @media(max-width:520px){#ay-live-launch{bottom:12px;inset-inline-end:12px}#ay-live-panel{bottom:68px;inset-inline-end:8px;width:calc(100vw - 16px)}}
  `;
  const style = document.createElement("style");
  style.textContent = css;
  document.head.append(style);

  const launch = document.createElement("button");
  launch.id = "ay-live-launch";
  launch.type = "button";
  launch.textContent = "گفت‌وگوی زنده";
  launch.setAttribute("aria-controls", "ay-live-panel");
  launch.setAttribute("aria-expanded", "false");

  const panel = document.createElement("section");
  panel.id = "ay-live-panel";
  panel.hidden = true;
  panel.setAttribute("aria-label", "گفت‌وگوی صوتی زنده با AY AI");
  panel.innerHTML = `
    <div class="ay-live-head"><span>گفت‌وگوی صوتی زنده</span><button type="button" data-close aria-label="بستن">×</button></div>
    <div id="ay-live-status" role="status" aria-live="polite">برای شروع، میکروفون را فعال کنید.</div>
    <div id="ay-live-log" aria-live="polite"></div>
    <div id="ay-live-actions"><button type="button" data-start>شروع گفتگو</button><button type="button" data-stop disabled>پایان گفتگو</button></div>
    <div style="font-size:11px;color:#8ea3c1">صدا هنگام گفتگو به Google Gemini ارسال می‌شود. در طرح رایگان Google ممکن است از محتوای ارسالی برای بهبود محصولات استفاده کند. برای توقف، «پایان گفتگو» را بزنید.</div>
  `;
  document.body.append(launch, panel);

  const status = panel.querySelector("#ay-live-status");
  const log = panel.querySelector("#ay-live-log");
  const startButton = panel.querySelector("[data-start]");
  const stopButton = panel.querySelector("[data-stop]");
  const closeButton = panel.querySelector("[data-close]");
  let socket = null;
  let stream = null;
  let audioContext = null;
  let source = null;
  let worklet = null;
  let silentGain = null;
  let nextPlaybackTime = 0;
  let active = false;
  let startLock = false;

  const setStatus = (message) => { status.textContent = message; };
  const appendLine = (role, message) => {
    if (!message) return;
    const last = log.lastElementChild;
    if (last && last.dataset.role === role && role === "assistant") last.textContent += message;
    else {
      const p = document.createElement("p");
      p.dataset.role = role;
      p.textContent = message;
      log.append(p);
    }
    log.scrollTop = log.scrollHeight;
  };
  const toBase64 = (bytes) => {
    let binary = "";
    const step = 0x8000;
    for (let i = 0; i < bytes.length; i += step) binary += String.fromCharCode(...bytes.subarray(i, i + step));
    return btoa(binary);
  };
  const floatToPcm16 = (float32) => {
    const pcm = new Int16Array(float32.length);
    for (let i = 0; i < float32.length; i++) {
      const value = Math.max(-1, Math.min(1, float32[i]));
      pcm[i] = value < 0 ? value * 32768 : value * 32767;
    }
    return new Uint8Array(pcm.buffer);
  };
  const playPcm24k = (base64) => {
    if (!audioContext || !base64) return;
    const raw = atob(base64);
    const count = Math.floor(raw.length / 2);
    if (!count) return;
    const buffer = audioContext.createBuffer(1, count, 24000);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < count; i++) {
      let sample = raw.charCodeAt(i * 2) | (raw.charCodeAt(i * 2 + 1) << 8);
      if (sample >= 32768) sample -= 65536;
      channel[i] = sample / 32768;
    }
    const node = audioContext.createBufferSource();
    node.buffer = buffer;
    node.connect(audioContext.destination);
    const when = Math.max(audioContext.currentTime + 0.02, nextPlaybackTime);
    node.start(when);
    nextPlaybackTime = when + buffer.duration;
  };
  const send = (payload) => {
    if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(payload));
  };

  async function stopSession(message = "گفتگو پایان یافت.") {
    active = false;
    if (worklet) { try { worklet.port.onmessage = null; worklet.disconnect(); } catch {} worklet = null; }
    if (source) { try { source.disconnect(); } catch {} source = null; }
    if (silentGain) { try { silentGain.disconnect(); } catch {} silentGain = null; }
    if (stream) { for (const track of stream.getTracks()) track.stop(); stream = null; }
    if (socket) {
      const old = socket;
      socket = null;
      try { if (old.readyState === WebSocket.OPEN || old.readyState === WebSocket.CONNECTING) old.close(1000, "User ended session"); } catch {}
    }
    if (audioContext) { const old = audioContext; audioContext = null; try { await old.close(); } catch {} }
    nextPlaybackTime = 0;
    startButton.disabled = false;
    stopButton.disabled = true;
    setStatus(message);
  }

  async function startSession() {
    if (startLock || active) return;
    startLock = true;
    startButton.disabled = true;
    log.replaceChildren();
    setStatus("در حال آماده‌سازی اتصال امن...");
    try {
      const auth = await fetch("/api/auth/me", { credentials: "same-origin" });
      if (!auth.ok) throw new Error("ابتدا وارد حساب AY AI شوید.");
      setStatus("در انتظار اجازه میکروفون...");
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
      const tokenResponse = await fetch("/api/live/token", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: "{}" });
      const tokenData = await tokenResponse.json().catch(() => ({}));
      if (!tokenResponse.ok || !tokenData.token) throw new Error(tokenData.error || "دریافت توکن Gemini Live ناموفق بود.");

      audioContext = new AudioContext({ sampleRate: 16000 });
      await audioContext.audioWorklet.addModule("/ay-live-worklet.js");

      const wsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(tokenData.token)}`;
      socket = new WebSocket(wsUrl);
      socket.onopen = () => {
        send({ setup: tokenData.setup });
        setStatus("اتصال برقرار شد؛ در حال آماده‌سازی گفتگو...");
      };
      socket.onmessage = async (event) => {
        let data;
        try { data = JSON.parse(typeof event.data === "string" ? event.data : await event.data.text()); } catch { return; }
        if (data.setupComplete) {
          active = true;
          startButton.disabled = true;
          stopButton.disabled = false;
          setStatus("در حال گوش‌دادن؛ صحبت کنید.");
          try {
            await audioContext.resume();
            source = audioContext.createMediaStreamSource(stream);
            worklet = new AudioWorkletNode(audioContext, "ay-live-capture", { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1 });
            silentGain = audioContext.createGain();
            silentGain.gain.value = 0;
            worklet.port.onmessage = (e) => {
              if (!active || !socket || socket.readyState !== WebSocket.OPEN) return;
              const pcm = floatToPcm16(e.data);
              send({ realtimeInput: { audio: { data: toBase64(pcm), mimeType: "audio/pcm;rate=16000" } } });
            };
            source.connect(worklet);
            worklet.connect(silentGain);
            silentGain.connect(audioContext.destination);
          } catch (error) { await stopSession(error.message || "فعال‌سازی میکروفون ناموفق بود."); }
          return;
        }
        if (data.serverContent) {
          const content = data.serverContent;
          if (content.inputTranscription?.text) appendLine("user", content.inputTranscription.text);
          if (content.outputTranscription?.text) appendLine("assistant", content.outputTranscription.text);
          for (const part of (content.modelTurn?.parts || [])) {
            if (part.inlineData?.data && String(part.inlineData.mimeType || "").startsWith("audio/pcm")) playPcm24k(part.inlineData.data);
          }
          if (content.turnComplete) setStatus("در حال گوش‌دادن؛ صحبت کنید.");
        }
        if (data.goAway) setStatus("اتصال در حال پایان است؛ گفتگو را دوباره شروع کنید.");
        if (data.error) await stopSession(data.error.message || "خطای Gemini Live.");
      };
      socket.onerror = () => { if (active || socket) stopSession("اتصال به Gemini Live با خطا روبه‌رو شد."); };
      socket.onclose = (event) => {
        if (active || stream || audioContext) stopSession(event.reason || `اتصال بسته شد (${event.code}).`);
      };
      stopButton.disabled = false;
    } catch (error) {
      await stopSession(error instanceof Error ? error.message : "شروع گفتگو ناموفق بود.");
    } finally {
      startLock = false;
      if (!active && !socket) startButton.disabled = false;
    }
  }

  launch.addEventListener("click", () => {
    const open = panel.hidden;
    panel.hidden = !open;
    launch.setAttribute("aria-expanded", String(open));
  });
  closeButton.addEventListener("click", () => {
    panel.hidden = true;
    launch.setAttribute("aria-expanded", "false");
  });
  startButton.addEventListener("click", startSession);
  stopButton.addEventListener("click", () => stopSession());
  window.addEventListener("pagehide", () => { if (active || stream) stopSession("صفحه بسته شد."); });
})();

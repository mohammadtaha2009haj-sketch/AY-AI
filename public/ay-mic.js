// Downsamples microphone audio to 16 kHz PCM16 in ~100 ms chunks.
class AYMic extends AudioWorkletProcessor {
  constructor() { super(); this.out = []; this.pos = 0; }
  process(inputs) {
    const input = inputs[0][0];
    if (!input) return true;
    const step = sampleRate / 16000;
    for (; this.pos < input.length; this.pos += step) this.out.push(Math.max(-1, Math.min(1, input[Math.floor(this.pos)])) * 32767);
    this.pos -= input.length;
    if (this.out.length >= 1600) { const pcm = Int16Array.from(this.out.splice(0)); this.port.postMessage(pcm.buffer, [pcm.buffer]); }
    return true;
  }
}
registerProcessor("ay-mic", AYMic);

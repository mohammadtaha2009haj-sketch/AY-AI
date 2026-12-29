class AYLiveCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.pending = [];
    this.pendingLength = 0;
  }
  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (!channel || !channel.length) return true;
    const copy = new Float32Array(channel);
    this.pending.push(copy);
    this.pendingLength += copy.length;
    while (this.pendingLength >= 1024) {
      const frame = new Float32Array(1024);
      let offset = 0;
      while (offset < frame.length) {
        const first = this.pending[0];
        const take = Math.min(first.length, frame.length - offset);
        frame.set(first.subarray(0, take), offset);
        offset += take;
        if (take === first.length) this.pending.shift();
        else this.pending[0] = first.slice(take);
        this.pendingLength -= take;
      }
      this.port.postMessage(frame, [frame.buffer]);
    }
    return true;
  }
}
registerProcessor("ay-live-capture", AYLiveCapture);

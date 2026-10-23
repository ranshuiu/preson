// A small, offline laugh synthesizer. No microphone, remote API or audio tracking.
export class LaughAudio {
  context = null;
  gain = null;
  source = null;
  buffer = null;
  volume = 0.45;
  muted = false;

  configure({ volume, muted }) {
    this.volume = volume;
    this.muted = muted;
    if (this.gain) this.gain.gain.setTargetAtTime(muted ? 0 : volume * 0.65, this.context.currentTime, 0.025);
  }

  async play() {
    if (this.muted || this.volume === 0) return;
    try {
      if (!this.context) {
        this.context = new AudioContext();
        this.gain = this.context.createGain();
        this.gain.connect(this.context.destination);
      }
      await this.context.resume();
      this.stop();
      this.configure(this);
      if (!this.buffer) this.buffer = this.makeBuffer();
      this.source = this.context.createBufferSource();
      this.source.buffer = this.buffer;
      this.source.connect(this.gain);
      this.source.start();
    } catch (error) {
      console.warn('笑声音频暂不可用', error.message);
    }
  }

  stop() {
    if (this.source) {
      try { this.source.stop(); } catch { /* Already ended. */ }
      this.source.disconnect();
      this.source = null;
    }
  }

  makeBuffer() {
    const rate = this.context.sampleRate;
    const buffer = this.context.createBuffer(1, Math.ceil(rate * 3.2), rate);
    const data = buffer.getChannelData(0);
    const syllables = [0.18, 0.42, 0.66, 0.91, 1.16, 1.39, 1.62, 1.86, 2.13, 2.43, 2.76];
    let phase = 0;
    let seed = 719;
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      const index = syllables.findLastIndex(start => t >= start);
      if (index < 0) continue;
      const dt = t - syllables[index];
      const length = index > 8 ? 0.28 : 0.19;
      if (dt > length) continue;
      const envelope = Math.sin(Math.PI * dt / length) ** 1.7;
      const pitch = 150 + Math.sin(index * 2.3) * 24 + 70 * Math.exp(-dt * 18);
      phase += 2 * Math.PI * pitch / rate;
      let voice = 0;
      for (let h = 1; h <= 20; h++) {
        const f = h * pitch;
        const formant = Math.exp(-(((f - 760) / 260) ** 2)) + 0.65 * Math.exp(-(((f - 1220) / 340) ** 2)) + 0.15 * Math.exp(-(((f - 2600) / 450) ** 2));
        voice += Math.sin(phase * h) * (0.15 / h + formant * 0.22);
      }
      seed = (seed * 16807) % 2147483647;
      const breath = (seed / 2147483647 * 2 - 1) * 0.045;
      const rumble = Math.sin(t * Math.PI * 2 * 49) * Math.exp(-t * 2) * 0.035;
      data[i] = Math.tanh((voice + breath) * 1.8) * envelope * 0.75 + rumble;
    }
    return buffer;
  }
}

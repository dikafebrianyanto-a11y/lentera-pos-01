// Tiny synthesized sound: engine hum, ring chimes, drop thumps, rain noise.
// Everything is generated with WebAudio, so the game ships no audio files.

export class LanternAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.rainGain = null;
  }

  ensure() {
    if (this.ctx || typeof AudioContext === "undefined") return;
    this.ctx = new AudioContext();
    const ctx = this.ctx;

    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = "sawtooth";
    this.engineOsc.frequency.value = 72;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter).connect(this.engineGain).connect(ctx.destination);
    this.engineOsc.start();

    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const rain = ctx.createBufferSource();
    rain.buffer = noise;
    rain.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = "bandpass";
    rainFilter.frequency.value = 1800;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    rain.connect(rainFilter).connect(this.rainGain).connect(ctx.destination);
    rain.start();
  }

  setEngine(throttle, speed, rainAmount) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const level = this.muted ? 0 : 0.015 + throttle * 0.05;
    this.engineGain.gain.setTargetAtTime(level, t, 0.12);
    this.engineOsc.frequency.setTargetAtTime(58 + throttle * 74 + speed * 0.12, t, 0.12);
    this.rainGain.gain.setTargetAtTime(this.muted ? 0 : rainAmount * 0.035, t, 0.3);
  }

  tone(freq, seconds, type = "sine", volume = 0.12, delay = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  ring() { this.tone(880, 0.22); this.tone(1318, 0.3, "sine", 0.09, 0.07); }
  drop() { this.tone(220, 0.18, "triangle", 0.14); this.tone(660, 0.25, "sine", 0.08, 0.12); }
  alarm() { this.tone(392, 0.16, "square", 0.05); this.tone(392, 0.16, "square", 0.05, 0.2); }
  thud() { this.tone(82, 0.35, "triangle", 0.22); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.34, "triangle", 0.11, i * 0.11)); }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}

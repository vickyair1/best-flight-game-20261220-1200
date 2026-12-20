// Solstice Isles — every sound synthesised with WebAudio, no audio files.
// A low engine growl tracks throttle, filtered noise becomes slipstream
// and rain, and small tuned chimes mark rings, cargo and touchdown.

export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.engineOsc = null;
    this.engineGain = null;
    this.windGain = null;
    this.windFilter = null;
  }

  ensureStarted() {
    if (this.ctx || typeof window === 'undefined' || !window.AudioContext) return;
    const ctx = new window.AudioContext();
    this.ctx = ctx;
    // Engine: two detuned saws through a low-pass, pitch follows throttle.
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 62;
    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.value = 31;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(engineFilter);
    sub.connect(engineFilter);
    engineFilter.connect(this.engineGain);
    this.engineGain.connect(ctx.destination);
    this.engineOsc.start();
    sub.start();
    this.subOsc = sub;
    // Slipstream: looped noise through a band-pass that opens with speed.
    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28;
      data[i] = last * 1.6;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 640;
    this.windFilter.Q.value = 0.55;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.0;
    noise.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(ctx.destination);
    noise.start();
  }

  update(throttle, speed, rain, muted) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const on = this.enabled && !muted;
    const rpm = 52 + throttle * 96;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.subOsc.frequency.setTargetAtTime(rpm / 2, t, 0.08);
    this.engineGain.gain.setTargetAtTime(on ? 0.028 + throttle * 0.05 : 0, t, 0.12);
    this.windFilter.frequency.setTargetAtTime(420 + speed * 9 + rain * 900, t, 0.15);
    this.windGain.gain.setTargetAtTime(on ? Math.min(0.16, speed * 0.0011 + rain * 0.09) : 0, t, 0.15);
  }

  tone(freq, startOffset, duration, gain, type = 'sine') {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const start = ctx.currentTime + startOffset;
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(gain, start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  ringChime(centre) {
    this.tone(880, 0, 0.32, 0.11);
    this.tone(1318, 0.07, 0.38, 0.1);
    if (centre) this.tone(1760, 0.14, 0.5, 0.11);
  }

  cargoThunk(onPad) {
    this.tone(onPad ? 523 : 349, 0, 0.3, 0.1, 'triangle');
    this.tone(onPad ? 784 : 466, 0.09, 0.42, 0.1, 'triangle');
  }

  touchdown(soft) {
    this.tone(soft ? 196 : 110, 0, 0.4, 0.16, 'triangle');
    this.tone(659, 0.12, 0.4, 0.08);
    this.tone(988, 0.22, 0.55, 0.08);
  }

  warningBeep() {
    this.tone(1175, 0, 0.14, 0.055, 'square');
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }
}

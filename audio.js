// Procedural lo-fi music + UI sounds, generated live with the Web Audio API.
// No audio files needed. Swap in a real track later via `useTrack(url)`.

const CHORDS = [
  [53, 57, 60, 64], // Fmaj7
  [52, 55, 59, 62], // Em7
  [50, 53, 57, 60], // Dm7
  [48, 52, 55, 59], // Cmaj7
];
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class Sound {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.bpm = 74;
    this.nextTime = 0;
    this.step = 0; // 8th-note counter
    this._typingUntil = 0;
  }

  _init() {
    if (this.ctx) return;
    const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());

    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);

    // warm "tape" filter on music
    this.musicTone = ctx.createBiquadFilter();
    this.musicTone.type = "lowpass";
    this.musicTone.frequency.value = 2400;
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.55;
    this.musicBus.connect(this.musicTone).connect(this.master);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.7;
    this.sfxBus.connect(this.master);

    // small reverb
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this._impulse(2.4);
    const wet = ctx.createGain();
    wet.gain.value = 0.28;
    this.reverb.connect(wet).connect(this.master);

    this.noise = this._noiseBuffer(1);
    this._startCrackle();
    this._startHum();

    this.nextTime = ctx.currentTime + 0.1;
    this._timer = setInterval(() => this._schedule(), 25);
  }

  get on() { return this.enabled; }

  toggle(force) {
    this._init();
    this.enabled = force ?? !this.enabled;
    const t = this.ctx.currentTime;
    this.ctx.resume();
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(this.enabled ? 0.9 : 0, t, 0.35);
    return this.enabled;
  }

  // ───────── music ─────────
  _schedule() {
    if (!this.ctx || this.ctx.state !== "running") return;
    const eighth = 60 / this.bpm / 2;
    while (this.nextTime < this.ctx.currentTime + 0.2) {
      this._playStep(this.step, this.nextTime, eighth);
      // lazy swing
      this.nextTime += eighth * (this.step % 2 === 0 ? 1.12 : 0.88);
      this.step++;
    }
  }

  _playStep(step, t, eighth) {
    const inBar = step % 8;
    const bar = Math.floor(step / 8);
    const chord = CHORDS[bar % CHORDS.length];

    if (inBar === 0) {
      const dur = eighth * 8;
      chord.forEach((n, i) => this._pad(mtof(n), t + i * 0.015, dur));
      this._bass(mtof(chord[0] - 12), t, eighth * 3);
    }
    if (inBar === 5) this._bass(mtof(chord[0] - 12), t, eighth * 2, 0.6);

    // drums
    if (inBar === 0 || inBar === 5) this._kick(t);
    if (inBar === 2 || inBar === 6) this._snare(t);
    this._hat(t, inBar % 2 ? 0.025 : 0.045);

    // sparse melody (keys)
    if (Math.random() < 0.32 && inBar !== 0) {
      const scale = [0, 2, 4, 7, 9].map((s) => chord[0] + 12 + s);
      const n = scale[Math.floor(Math.random() * scale.length)] + (Math.random() < 0.3 ? 12 : 0);
      this._keys(mtof(n), t);
    }
  }

  _env(gain, t, a, peak, d) {
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peak, t + a);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  _pad(f, t, dur) {
    const c = this.ctx;
    const g = c.createGain();
    const lp = c.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 900;
    [0, 6].forEach((det, i) => {
      const o = c.createOscillator();
      o.type = i ? "sine" : "triangle";
      o.frequency.value = f; o.detune.value = det;
      o.connect(lp); o.start(t); o.stop(t + dur + 0.6);
    });
    lp.connect(g); g.connect(this.musicBus); g.connect(this.reverb);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.035, t + 0.5);
    g.gain.setValueAtTime(0.035, t + dur - 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.5);
  }

  _bass(f, t, dur, v = 1) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = "sine"; o.frequency.value = f;
    const g = c.createGain();
    o.connect(g).connect(this.musicBus);
    this._env(g, t, 0.02, 0.16 * v, dur);
    o.start(t); o.stop(t + dur + 0.1);
  }

  _keys(f, t) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = "sine"; o.frequency.value = f;
    const o2 = c.createOscillator(); o2.type = "triangle"; o2.frequency.value = f * 2;
    const g = c.createGain(); const g2 = c.createGain(); g2.gain.value = 0.15;
    o.connect(g); o2.connect(g2).connect(g);
    g.connect(this.musicBus); g.connect(this.reverb);
    this._env(g, t, 0.005, 0.05, 0.9);
    o.start(t); o2.start(t); o.stop(t + 1); o2.stop(t + 1);
  }

  _kick(t) {
    const c = this.ctx;
    const o = c.createOscillator(); const g = c.createGain();
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    o.connect(g).connect(this.musicBus);
    this._env(g, t, 0.003, 0.3, 0.28);
    o.start(t); o.stop(t + 0.35);
  }

  _noiseHit(t, type, freq, peak, dur, bus = this.musicBus) {
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = c.createGain();
    s.connect(f).connect(g).connect(bus);
    this._env(g, t, 0.002, peak, dur);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  _snare(t) { this._noiseHit(t, "bandpass", 1800, 0.07, 0.16); }
  _hat(t, v) { this._noiseHit(t, "highpass", 7000, v, 0.04); }

  _startCrackle() {
    const c = this.ctx;
    const len = c.sampleRate * 3;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * 0.012;
      if (Math.random() < 0.0004) d[i] = (Math.random() * 2 - 1) * 0.5;
    }
    const s = c.createBufferSource(); s.buffer = buf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 1200;
    const g = c.createGain(); g.gain.value = 0.25;
    s.connect(f).connect(g).connect(this.musicBus);
    s.start();
  }

  // ───────── scan hum (driven by scroll) ─────────
  _startHum() {
    const c = this.ctx;
    this.humOsc = c.createOscillator(); this.humOsc.type = "sawtooth"; this.humOsc.frequency.value = 90;
    this.humOsc2 = c.createOscillator(); this.humOsc2.type = "sine"; this.humOsc2.frequency.value = 180;
    this.humFilter = c.createBiquadFilter(); this.humFilter.type = "lowpass"; this.humFilter.frequency.value = 400; this.humFilter.Q.value = 6;
    this.humGain = c.createGain(); this.humGain.gain.value = 0;
    this.humOsc.connect(this.humFilter); this.humOsc2.connect(this.humFilter);
    this.humFilter.connect(this.humGain).connect(this.sfxBus);
    this.humOsc.start(); this.humOsc2.start();
  }

  setScan(active, p) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.humGain.gain.setTargetAtTime(active ? 0.05 : 0, t, 0.12);
    const f = 70 + p * 140;
    this.humOsc.frequency.setTargetAtTime(f, t, 0.08);
    this.humOsc2.frequency.setTargetAtTime(f * 2.01, t, 0.08);
    this.humFilter.frequency.setTargetAtTime(300 + p * 1400, t, 0.08);
    // music gets "muffled" during the scan
    this.musicTone.frequency.setTargetAtTime(active ? 900 : 2400, t, 0.4);
  }

  // ───────── UI sounds ─────────
  _blip(f1, f2, dur, peak, type = "sine") {
    if (!this.enabled) return;
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f1, t);
    o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = c.createGain();
    o.connect(g).connect(this.sfxBus);
    this._env(g, t, 0.004, peak, dur);
    o.start(t); o.stop(t + dur + 0.05);
  }
  hover() { this._blip(1400, 1700, 0.05, 0.03); }
  click() { this._blip(700, 260, 0.12, 0.12); }
  reveal() {
    this._blip(880, 880, 0.09, 0.05, "triangle");
    setTimeout(() => this._blip(1320, 1320, 0.14, 0.05, "triangle"), 70);
  }
  chapter() { this._blip(520, 780, 0.22, 0.06, "triangle"); }
  whoosh() {
    if (!this.enabled) return;
    const c = this.ctx, t = c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 1.2;
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(2500, t + 0.5);
    const g = c.createGain();
    s.connect(f).connect(g).connect(this.sfxBus);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.08, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    s.start(t); s.stop(t + 0.7);
  }

  // soft keyboard clicks while the avatar types (hero)
  typing(active) {
    if (!this.enabled || !active) return;
    const now = this.ctx.currentTime;
    if (now < this._typingUntil) return;
    this._typingUntil = now + 0.07 + Math.random() * 0.16;
    if (Math.random() < 0.12) { this._typingUntil += 0.6; return; } // pause to "think"
    this._noiseHit(now, "bandpass", 3000 + Math.random() * 2000, 0.03, 0.03, this.sfxBus);
  }

  // ───────── helpers ─────────
  _noiseBuffer(sec) {
    const c = this.ctx;
    const b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  _impulse(sec) {
    const c = this.ctx;
    const len = c.sampleRate * sec;
    const b = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    return b;
  }
}

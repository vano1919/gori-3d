/**
 * Lightweight procedural WebAudio soundscape for Gori 3D (zero external audio downloads):
 * speed-reactive wind & tire hum, river proximity, daytime birdsong, and crisp bicycle bell.
 */
export class SoundSystem {
  constructor() {
    this.ctx = null;
    this.muted = true;
    this.windGain = null;
    this.tireGain = null;
    this.riverGain = null;
    this.birdTimer = 0;
  }

  toggle() {
    if (!this.ctx) this._init();
    this.muted = !this.muted;
    if (this.ctx.state === 'suspended' && !this.muted) {
      this.ctx.resume();
    }
    if (this.windGain) this.windGain.gain.setTargetAtTime(this.muted ? 0 : 0.04, this.ctx.currentTime, 0.1);
    if (this.tireGain) this.tireGain.gain.setTargetAtTime(this.muted ? 0 : 0.01, this.ctx.currentTime, 0.1);
    if (this.riverGain) this.riverGain.gain.setTargetAtTime(this.muted ? 0 : 0.01, this.ctx.currentTime, 0.1);
    return !this.muted;
  }

  _init() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();

    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = buf;
    windSrc.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 0.7;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;
    windSrc.connect(windFilter).connect(this.windGain).connect(this.ctx.destination);
    windSrc.start();

    const tireOsc = this.ctx.createOscillator();
    tireOsc.type = 'triangle';
    tireOsc.frequency.value = 62;
    const tireFilter = this.ctx.createBiquadFilter();
    tireFilter.type = 'lowpass';
    tireFilter.frequency.value = 180;
    this.tireGain = this.ctx.createGain();
    this.tireGain.gain.value = 0;
    tireOsc.connect(tireFilter).connect(this.tireGain).connect(this.ctx.destination);
    tireOsc.start();

    const riverSrc = this.ctx.createBufferSource();
    riverSrc.buffer = buf;
    riverSrc.loop = true;
    const riverFilter = this.ctx.createBiquadFilter();
    riverFilter.type = 'lowpass';
    riverFilter.frequency.value = 620;
    this.riverGain = this.ctx.createGain();
    this.riverGain.gain.value = 0;
    riverSrc.connect(riverFilter).connect(this.riverGain).connect(this.ctx.destination);
    riverSrc.start();
  }

  ringBell() {
    if (!this.ctx) this._init();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const now = this.ctx.currentTime;
    for (const freq of [1620, 3240]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(freq === 1620 ? 0.14 : 0.06, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.7);
    }
  }

  update(dt, speedMs, isNight, lon = 44.1118, lat = 41.9818) {
    if (!this.ctx || this.muted) return;
    const spd = Math.min(1, Math.abs(speedMs) / 12);
    this.windGain.gain.setTargetAtTime(0.025 + spd * 0.085, this.ctx.currentTime, 0.12);
    this.tireGain.gain.setTargetAtTime(spd * 0.022, this.ctx.currentTime, 0.12);

    const dMtkvari = Math.abs(lat - 41.977) * 111000;
    const dLiakhvi = Math.abs(lon - 44.103) * 82000;
    const riverDist = Math.min(dMtkvari, dLiakhvi);
    const riverVol = Math.max(0, Math.min(1, 1 - riverDist / 380)) * 0.065;
    if (this.riverGain) this.riverGain.gain.setTargetAtTime(riverVol, this.ctx.currentTime, 0.25);

    if (!isNight) {
      this.birdTimer -= dt;
      if (this.birdTimer <= 0) {
        this.birdTimer = 3.5 + Math.random() * 5.0;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const base = 2400 + Math.random() * 1400;
        osc.frequency.setValueAtTime(base, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(base * 1.25, this.ctx.currentTime + 0.09);
        g.gain.setValueAtTime(0.0001, this.ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.012, this.ctx.currentTime + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.12);
        osc.connect(g).connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.14);
      }
    }
  }
}

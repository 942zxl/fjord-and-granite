// Fjord & Granite — zero-asset procedural Web Audio curling synthesizer:
// pebbled-ice granite roar, rhythmic broom swish, impulse-scaled stone clack & club chimes.

export class CurlingAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.roarGain = null;
    this.roarFilter = null;
    this.sweepGain = null;
    this.sweepFilter = null;
    this.noiseBuffer = null;
  }

  /** Lazily unlock Web Audio context on first user gesture. */
  ensureReady() {
    if (this.muted) return false;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.buildContinuousLoops();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.roarGain && this.ctx) {
      this.roarGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
    if (this.sweepGain && this.ctx) {
      this.sweepGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
    }
  }

  buildContinuousLoops() {
    const sr = this.ctx.sampleRate;
    const len = sr * 2;
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 3.1 + white * 0.25;
    }
    this.noiseBuffer = buf;

    // 1. Continuous pebbled-ice granite roar loop
    const roarSrc = this.ctx.createBufferSource();
    roarSrc.buffer = buf;
    roarSrc.loop = true;

    this.roarFilter = this.ctx.createBiquadFilter();
    this.roarFilter.type = 'bandpass';
    this.roarFilter.frequency.value = 140;
    this.roarFilter.Q.value = 1.6;

    this.roarGain = this.ctx.createGain();
    this.roarGain.gain.value = 0;

    roarSrc.connect(this.roarFilter);
    this.roarFilter.connect(this.roarGain);
    this.roarGain.connect(this.ctx.destination);
    roarSrc.start();

    // 2. Continuous sweeping broom swish loop
    const sweepSrc = this.ctx.createBufferSource();
    sweepSrc.buffer = buf;
    sweepSrc.loop = true;

    this.sweepFilter = this.ctx.createBiquadFilter();
    this.sweepFilter.type = 'bandpass';
    this.sweepFilter.frequency.value = 1950;
    this.sweepFilter.Q.value = 2.4;

    this.sweepGain = this.ctx.createGain();
    this.sweepGain.gain.value = 0;

    sweepSrc.connect(this.sweepFilter);
    this.sweepFilter.connect(this.sweepGain);
    this.sweepGain.connect(this.ctx.destination);
    sweepSrc.start();
  }

  /** Modulate stone slide roar & rhythmic broom scrub loudness every frame. */
  updateMotionAudio(maxSpeed, isSweeping, sweepPhase) {
    if (!this.ctx || this.muted || !this.roarGain) return;
    const now = this.ctx.currentTime;

    const targetRoar = maxSpeed > 0.04 ? Math.min(0.24, maxSpeed * 0.052) : 0;
    const targetFreq = 95 + Math.min(260, maxSpeed * 42);
    this.roarGain.gain.setTargetAtTime(targetRoar, now, 0.05);
    this.roarFilter.frequency.setTargetAtTime(targetFreq, now, 0.06);

    const pulse = isSweeping ? 0.35 + 0.65 * Math.abs(Math.sin(sweepPhase)) : 0;
    this.sweepGain.gain.setTargetAtTime(isSweeping ? 0.14 * pulse : 0, now, 0.025);
    this.sweepFilter.frequency.setTargetAtTime(1600 + 850 * pulse, now, 0.03);
  }

  /** Synthesize authentic high-density granite-on-granite CLACK scaled by impact impulse. */
  playGraniteClack(impulse = 1.0) {
    if (!this.ensureReady()) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.75, 0.18 + impulse * 0.16);

    // Resonant stone modal partials
    for (const [freq, decay, ratio] of [[1380, 0.075, 1.0], [2620, 0.045, 0.55], [760, 0.095, 0.42]]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.88, now + decay);
      gain.gain.setValueAtTime(vol * ratio, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + decay);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + decay + 0.01);
    }

    // Crisp transient crack
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1800;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(vol * 0.7, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
      noise.connect(hp);
      hp.connect(ng);
      ng.connect(this.ctx.destination);
      noise.start(now);
      noise.stop(now + 0.04);
    }
  }

  /** Play soft tactile wooden click for scoreboard flip or spin toggle. */
  playWoodClick() {
    if (!this.ensureReady()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.04);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  /** Play warm Nordic chord on end scoring or match completion. */
  playScoreChime(points = 1) {
    if (!this.ensureReady()) return;
    const now = this.ctx.currentTime;
    const notes = points > 0 ? [392.0, 493.88, 587.33, 783.99] : [329.63, 392.0];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.075;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.65);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.7);
    });
  }
}

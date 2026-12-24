export class RallyAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSub: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private driftNoise: AudioBufferSourceNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;
  private driftGain: GainNode | null = null;
  private nitroNoise: AudioBufferSourceNode | null = null;
  private nitroFilter: BiquadFilterNode | null = null;
  private nitroGain: GainNode | null = null;
  private initialized = false;
  public muted = false;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.4;
      this.masterGain.connect(this.ctx.destination);

      // Engine synth: sawtooth roar + triangle low rumble
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 180;
      this.engineFilter.Q.value = 3.2;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 52;
      this.engineOsc.connect(this.engineFilter);

      this.engineSub = this.ctx.createOscillator();
      this.engineSub.type = 'triangle';
      this.engineSub.frequency.value = 26;
      this.engineSub.connect(this.engineFilter);

      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.engineOsc.start();
      this.engineSub.start();

      // Sand drift hiss: looping white noise through bandpass filter
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.driftNoise = this.ctx.createBufferSource();
      this.driftNoise.buffer = noiseBuf;
      this.driftNoise.loop = true;

      this.driftFilter = this.ctx.createBiquadFilter();
      this.driftFilter.type = 'bandpass';
      this.driftFilter.frequency.value = 780;
      this.driftFilter.Q.value = 1.4;

      this.driftGain = this.ctx.createGain();
      this.driftGain.gain.value = 0;

      this.driftNoise.connect(this.driftFilter);
      this.driftFilter.connect(this.driftGain);
      this.driftGain.connect(this.masterGain);
      this.driftNoise.start();

      // Nitro turbine whoosh: filtered noise layer engaged during boost at speed
      this.nitroNoise = this.ctx.createBufferSource();
      this.nitroNoise.buffer = noiseBuf;
      this.nitroNoise.loop = true;

      this.nitroFilter = this.ctx.createBiquadFilter();
      this.nitroFilter.type = 'bandpass';
      this.nitroFilter.frequency.value = 1150;
      this.nitroFilter.Q.value = 0.85;

      this.nitroGain = this.ctx.createGain();
      this.nitroGain.gain.value = 0;

      this.nitroNoise.connect(this.nitroFilter);
      this.nitroFilter.connect(this.nitroGain);
      this.nitroGain.connect(this.masterGain);
      this.nitroNoise.start();

      this.initialized = true;
    } catch {
      // Audio unavailable
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.4, this.ctx.currentTime, 0.04);
    }
  }

  public updateTelemetry(
    speedKmh: number,
    gear: number,
    rpmRatio: number,
    throttleActive: boolean,
    boostActive: boolean,
    driftIntensity: number,
    active: boolean
  ): void {
    if (!this.initialized || !this.ctx || !this.engineOsc || !this.engineSub || !this.engineFilter || !this.engineGain || !this.driftGain) {
      return;
    }
    const t = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, t, 0.12);
      this.driftGain.gain.setTargetAtTime(0, t, 0.08);
      this.nitroGain?.gain.setTargetAtTime(0, t, 0.08);
      return;
    }

    // Map pitch strictly to actual vehicle velocity (KM/H) + current gear RPM
    // So the engine only roars at high pitch when the car is genuinely moving fast.
    const realSpeed = Math.max(0, speedKmh);
    const speedFactor = Math.min(1.45, realSpeed / 185);
    const gearNorm = Math.max(0, Math.min(1, (gear - 1) / 4));
    const motionGate = Math.min(1, realSpeed / 28); // fades in gear RPM sweep as wheels roll
    const rpmDrive = Math.max(0, Math.min(1, rpmRatio)) * motionGate;

    const idleFreq = 37;
    const baseFreq =
      idleFreq +
      speedFactor * 118 +
      rpmDrive * (26 + gearNorm * 34) +
      (boostActive && realSpeed > 25 ? Math.min(1, realSpeed / 110) * 24 : 0);

    const filterCutoff =
      150 +
      speedFactor * 760 +
      rpmDrive * 320 +
      (boostActive && realSpeed > 25 ? 280 : throttleActive ? Math.min(1, realSpeed / 60) * 140 : 0);

    const engineVol =
      0.065 +
      Math.min(0.14, speedFactor * 0.1) +
      rpmDrive * 0.045 +
      (boostActive && realSpeed > 25 ? 0.035 : throttleActive ? Math.min(1, realSpeed / 50) * 0.025 : 0);

    this.engineOsc.frequency.setTargetAtTime(baseFreq, t, 0.05);
    this.engineSub.frequency.setTargetAtTime(baseFreq * 0.5, t, 0.05);
    this.engineFilter.frequency.setTargetAtTime(filterCutoff, t, 0.05);
    this.engineGain.gain.setTargetAtTime(engineVol, t, 0.06);

    const driftVol = Math.min(0.24, driftIntensity * 0.18);
    this.driftGain.gain.setTargetAtTime(driftVol, t, 0.05);

    if (this.nitroGain && this.nitroFilter) {
      const nitroTarget = boostActive ? Math.min(0.18, 0.08 + speedFactor * 0.09) : 0;
      const nitroFreq = 900 + speedFactor * 1250;
      this.nitroFilter.frequency.setTargetAtTime(nitroFreq, t, 0.06);
      this.nitroGain.gain.setTargetAtTime(nitroTarget, t, 0.06);
    }
  }

  public playGearShift(upshift = true): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(upshift ? 165 : 120, t);
    osc.frequency.exponentialRampToValueAtTime(upshift ? 58 : 72, t + 0.075);
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
    osc.start(t);
    osc.stop(t + 0.09);
  }

  public playCoin(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;

    // Bright metallic bell synthesis using classic bell overtone ratios
    const fundamental = 1174.66; // D6 clear golden bell tone
    const partials: Array<{ ratio: number; gain: number; dur: number; type: OscillatorType }> = [
      { ratio: 1.0, gain: 0.34, dur: 0.68, type: 'sine' },
      { ratio: 2.0, gain: 0.16, dur: 0.52, type: 'sine' },
      { ratio: 2.756, gain: 0.12, dur: 0.38, type: 'sine' },
      { ratio: 4.07, gain: 0.08, dur: 0.24, type: 'triangle' },
    ];

    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(fundamental * p.ratio, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(p.gain, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, t + p.dur);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.onended = () => {
        osc.disconnect();
        g.disconnect();
      };
      osc.start(t);
      osc.stop(t + p.dur + 0.03);
    }
  }

  public playCheckpoint(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      const st = t + i * 0.07;
      osc.frequency.setValueAtTime(freq, st);
      g.gain.setValueAtTime(0.2, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.34);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.onended = () => {
        osc.disconnect();
        g.disconnect();
      };
      osc.start(st);
      osc.stop(st + 0.36);
    });
  }

  public playUpgrade(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.08);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
    osc.start(t);
    osc.stop(t + 0.18);
  }

  public playStageUnlock(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    // Triumphant major arpeggio + celebratory top shimmer chord
    const notes: Array<{ freq: number; delay: number; dur: number; type: OscillatorType; gain: number }> = [
      { freq: 523.25, delay: 0.0, dur: 0.34, type: 'triangle', gain: 0.2 },
      { freq: 659.25, delay: 0.09, dur: 0.36, type: 'triangle', gain: 0.2 },
      { freq: 783.99, delay: 0.18, dur: 0.42, type: 'triangle', gain: 0.22 },
      { freq: 1046.5, delay: 0.28, dur: 0.78, type: 'triangle', gain: 0.24 },
      { freq: 1318.5, delay: 0.34, dur: 0.72, type: 'sine', gain: 0.16 },
      { freq: 1567.98, delay: 0.42, dur: 0.68, type: 'sine', gain: 0.14 },
    ];
    for (const n of notes) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = n.type;
      const st = t + n.delay;
      osc.frequency.setValueAtTime(n.freq, st);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(n.gain, st + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, st + n.dur);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.onended = () => {
        osc.disconnect();
        g.disconnect();
      };
      osc.start(st);
      osc.stop(st + n.dur + 0.04);
    }
  }

  public playImpact(strength = 0.6): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.18);
    g.gain.setValueAtTime(Math.min(0.32, strength * 0.25), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
    osc.start(t);
    osc.stop(t + 0.22);
  }

  public dispose(): void {
    try {
      this.engineOsc?.stop();
      this.engineSub?.stop();
      this.driftNoise?.stop();
      this.nitroNoise?.stop();
      this.engineOsc?.disconnect();
      this.engineSub?.disconnect();
      this.engineFilter?.disconnect();
      this.engineGain?.disconnect();
      this.driftNoise?.disconnect();
      this.driftFilter?.disconnect();
      this.driftGain?.disconnect();
      this.nitroNoise?.disconnect();
      this.nitroFilter?.disconnect();
      this.nitroGain?.disconnect();
      this.masterGain?.disconnect();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.initialized = false;
    this.engineOsc = null;
    this.engineSub = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.driftNoise = null;
    this.driftFilter = null;
    this.driftGain = null;
    this.nitroNoise = null;
    this.nitroFilter = null;
    this.nitroGain = null;
    this.masterGain = null;
    this.ctx = null;
  }
}

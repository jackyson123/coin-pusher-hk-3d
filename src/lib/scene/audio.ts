/**
 * Web Audio synthesised arcade soundscape for 旺角推銀機王 3D.
 * Every sound is generated at runtime — no audio assets are downloaded.
 */

type Ctx = AudioContext;

export class AudioEngine {
  private ctx: Ctx | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientNodes: AudioNode[] = [];
  private ambientGain: GainNode | null = null;
  private muted = false;
  private unlocked = false;
  private lastClinkAt = 0;
  private clinkBudget = 0;
  private clinkWindowStart = 0;

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.master && this.ctx) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(muted ? 0 : 0.55, t, 0.04);
    }
  }

  /** Called from a user gesture. Safe to call repeatedly. */
  unlock() {
    if (this.unlocked) {
      void this.ctx?.resume().catch(() => {});
      return;
    }
    try {
      const AC: typeof AudioContext | undefined =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      this.ctx = ctx;
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.55;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 5;
      comp.attack.value = 0.004;
      comp.release.value = 0.16;
      master.connect(comp);
      comp.connect(ctx.destination);
      this.master = master;

      // white-noise buffer used by several effects
      const len = Math.floor(ctx.sampleRate * 0.5);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;

      this.unlocked = true;
      void ctx.resume().catch(() => {});
      this.startAmbient();
    } catch {
      // audio unavailable: game stays silent
    }
  }

  private startAmbient() {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || this.ambientNodes.length) return;
    const g = ctx.createGain();
    g.gain.value = 0.0;
    g.gain.setTargetAtTime(0.12, ctx.currentTime, 1.5);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 240;
    lp.Q.value = 0.8;
    g.connect(lp);
    lp.connect(master);

    const freqs = [55, 82.41, 110.4];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = f;
      const og = ctx.createGain();
      og.gain.value = 0.28;
      osc.connect(og);
      og.connect(g);
      osc.start();
      this.ambientNodes.push(osc, og);
    }
    // slow filter wobble for an arcade-room hum
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 70;
    lfo.connect(lfoGain);
    lfoGain.connect(lp.frequency);
    lfo.start();
    this.ambientNodes.push(lfo, lfoGain);
    this.ambientGain = g;
  }

  private blip(
    freq: number,
    opts: { type?: OscillatorType; dur?: number; gain?: number; slideTo?: number; delay?: number; attack?: number } = {},
  ) {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || this.muted) return;
    const t0 = ctx.currentTime + (opts.delay ?? 0);
    const dur = opts.dur ?? 0.12;
    const osc = ctx.createOscillator();
    osc.type = opts.type ?? "sine";
    osc.frequency.setValueAtTime(freq, t0);
    if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slideTo), t0 + dur);
    const g = ctx.createGain();
    const peak = opts.gain ?? 0.2;
    const atk = opts.attack ?? 0.004;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private noise(opts: { dur?: number; gain?: number; type?: BiquadFilterType; freq?: number; q?: number; delay?: number; slideTo?: number } = {}) {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || this.muted || !this.noiseBuffer) return;
    const t0 = ctx.currentTime + (opts.delay ?? 0);
    const dur = opts.dur ?? 0.08;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = ctx.createBiquadFilter();
    filt.type = opts.type ?? "bandpass";
    filt.frequency.setValueAtTime(opts.freq ?? 3000, t0);
    if (opts.slideTo) filt.frequency.exponentialRampToValueAtTime(Math.max(30, opts.slideTo), t0 + dur);
    filt.Q.value = opts.q ?? 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(opts.gain ?? 0.15, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(master);
    src.start(t0, Math.random() * 0.2, dur + 0.02);
  }

  /** Metallic coin clink; `vol` 0..1. Heavily throttled so cascades stay pleasant. */
  coinClink(vol = 0.5) {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    if (now - this.clinkWindowStart > 0.25) {
      this.clinkWindowStart = now;
      this.clinkBudget = 0;
    }
    if (now - this.lastClinkAt < 0.028 || this.clinkBudget > 7) return;
    this.lastClinkAt = now;
    this.clinkBudget += 1;
    const v = Math.max(0.08, Math.min(1, vol));
    const base = 2400 + Math.random() * 1700;
    const ratios = [1, 1.47, 2.09, 2.83];
    for (let i = 0; i < ratios.length; i += 1) {
      this.blip(base * ratios[i], {
        type: i % 2 ? "triangle" : "sine",
        dur: 0.05 + Math.random() * 0.07,
        gain: 0.09 * v * (1 - i * 0.18),
        slideTo: base * ratios[i] * 0.985,
      });
    }
    this.noise({ dur: 0.025, gain: 0.05 * v, freq: 5500 + Math.random() * 2000, q: 3 });
  }

  drop() {
    this.blip(880, { type: "triangle", dur: 0.07, gain: 0.1, slideTo: 440 });
    this.noise({ dur: 0.04, gain: 0.05, freq: 2400, q: 1.5 });
  }

  coinWin(value: number) {
    const base = value >= 10 ? 1320 : value >= 5 ? 1100 : value >= 2 ? 990 : 880;
    this.blip(base, { type: "triangle", dur: 0.22, gain: 0.2 });
    this.blip(base * 1.5, { type: "sine", dur: 0.3, gain: 0.14, delay: 0.05 });
    this.noise({ dur: 0.12, gain: 0.06, freq: 7200, q: 2, delay: 0.01 });
  }

  slotHit() {
    const notes = [1046, 1318, 1568, 2093];
    notes.forEach((n, i) => {
      this.blip(n, { type: "triangle", dur: 0.22, gain: 0.18, delay: i * 0.055 });
      this.blip(n * 2, { type: "sine", dur: 0.16, gain: 0.07, delay: i * 0.055 });
    });
    this.noise({ dur: 0.2, gain: 0.06, freq: 8000, q: 2.5 });
  }

  feverStart() {
    const seq: Array<[number, number]> = [
      [523, 0],
      [659, 0.09],
      [784, 0.18],
      [1046, 0.27],
      [1318, 0.36],
      [1568, 0.45],
      [2093, 0.56],
    ];
    for (const [f, d] of seq) {
      this.blip(f, { type: "sawtooth", dur: 0.28, gain: 0.14, delay: d });
      this.blip(f * 0.5, { type: "triangle", dur: 0.3, gain: 0.12, delay: d });
    }
    this.blip(120, { type: "sawtooth", dur: 1.1, gain: 0.16, slideTo: 480, delay: 0.05 });
    this.noise({ dur: 0.9, gain: 0.1, freq: 1200, q: 0.8, slideTo: 6500, delay: 0.02 });
  }

  feverEnd() {
    this.blip(880, { type: "triangle", dur: 0.3, gain: 0.14, slideTo: 330 });
    this.blip(440, { type: "sine", dur: 0.45, gain: 0.1, slideTo: 165, delay: 0.12 });
  }

  prize(kindIndex: number) {
    const scales = [
      [784, 988, 1175, 1568],
      [698, 880, 1046, 1397],
      [659, 830, 988, 1319],
      [740, 932, 1109, 1480],
      [880, 1109, 1319, 1760],
      [784, 1046, 1319, 1568],
      [830, 988, 1245, 1661],
      [740, 988, 1175, 1480],
      [659, 988, 1319, 1568],
      [988, 1245, 1480, 1976],
    ];
    const notes = scales[kindIndex % scales.length];
    notes.forEach((n, i) => {
      this.blip(n, { type: "triangle", dur: 0.32, gain: 0.2, delay: i * 0.07 });
      this.blip(n * 1.5, { type: "sine", dur: 0.26, gain: 0.09, delay: i * 0.07 + 0.02 });
    });
    this.noise({ dur: 0.5, gain: 0.07, freq: 9000, q: 2, delay: 0.05 });
    this.blip(1568, { type: "sine", dur: 0.6, gain: 0.1, delay: notes.length * 0.07 });
  }

  gutter() {
    this.blip(180, { type: "sine", dur: 0.26, gain: 0.24, slideTo: 70 });
    this.noise({ dur: 0.16, gain: 0.12, freq: 500, q: 0.9, slideTo: 180 });
    this.blip(320, { type: "triangle", dur: 0.18, gain: 0.07, slideTo: 130, delay: 0.09 });
  }

  shake() {
    this.noise({ dur: 0.42, gain: 0.3, type: "lowpass", freq: 420, q: 0.7, slideTo: 120 });
    this.blip(70, { type: "sine", dur: 0.45, gain: 0.32, slideTo: 38 });
    for (let i = 0; i < 5; i += 1) {
      this.blip(1800 + Math.random() * 1400, { type: "triangle", dur: 0.06, gain: 0.06, delay: 0.03 + i * 0.045 });
    }
  }

  tilt() {
    this.blip(140, { type: "square", dur: 0.22, gain: 0.18 });
    this.blip(140, { type: "square", dur: 0.22, gain: 0.18, delay: 0.26 });
    this.blip(105, { type: "square", dur: 0.5, gain: 0.18, delay: 0.52 });
    this.noise({ dur: 0.5, gain: 0.08, type: "lowpass", freq: 300, q: 1 });
  }

  restock() {
    this.blip(523, { type: "sine", dur: 0.16, gain: 0.1 });
    this.blip(659, { type: "sine", dur: 0.16, gain: 0.1, delay: 0.1 });
    this.blip(784, { type: "sine", dur: 0.22, gain: 0.1, delay: 0.2 });
  }

  ui() {
    this.blip(1200, { type: "sine", dur: 0.045, gain: 0.07 });
  }

  /* ---------------- v2.0.0 sounds ---------------- */

  /** Cascade 連擊: escalating arpeggio, higher pitch for every extra link in the chain. */
  cascade(level: number) {
    const lv = Math.max(2, Math.min(8, Math.floor(level)));
    const base = 660 * Math.pow(2, (lv - 2) * 0.26);
    const steps = [1, 1.25, 1.5, 2];
    steps.forEach((m, i) => {
      this.blip(base * m, { type: "triangle", dur: 0.16, gain: 0.17, delay: i * 0.045 });
      this.blip(base * m * 2, { type: "sine", dur: 0.12, gain: 0.07, delay: i * 0.045 });
    });
    this.noise({ dur: 0.14, gain: 0.05, freq: 8000 + lv * 400, q: 2.5 });
  }

  /** Lucky Wheel spin: fast rising tick sequence + shimmer. */
  luckySpin() {
    for (let i = 0; i < 10; i += 1) {
      this.blip(700 + i * 140, { type: "square", dur: 0.045, gain: 0.06, delay: i * 0.055 });
    }
    this.blip(420, { type: "sawtooth", dur: 0.5, gain: 0.09, slideTo: 1680, delay: 0.05 });
    this.noise({ dur: 0.4, gain: 0.06, freq: 5200, q: 1.6, slideTo: 9500 });
  }

  /** Giant gold bullion pays out. */
  bullion() {
    const notes = [523, 659, 784, 1046, 1318, 1568];
    notes.forEach((n, i) => {
      this.blip(n, { type: "triangle", dur: 0.3, gain: 0.2, delay: i * 0.06 });
      this.blip(n * 2, { type: "sine", dur: 0.24, gain: 0.09, delay: i * 0.06 });
    });
    this.blip(90, { type: "sine", dur: 0.55, gain: 0.28, slideTo: 50 });
    this.noise({ dur: 0.45, gain: 0.12, type: "lowpass", freq: 1400, q: 0.7, slideTo: 300, delay: 0.06 });
  }

  heavyDrop() {
    this.blip(520, { type: "triangle", dur: 0.12, gain: 0.16, slideTo: 260 });
    this.blip(130, { type: "sine", dur: 0.16, gain: 0.2, slideTo: 80 });
    this.noise({ dur: 0.06, gain: 0.08, freq: 1500, q: 1.2 });
  }

  spreadDrop() {
    for (let i = 0; i < 3; i += 1) {
      this.blip(760 + i * 130, { type: "triangle", dur: 0.07, gain: 0.1, slideTo: 520 + i * 120, delay: i * 0.03 });
    }
    this.noise({ dur: 0.05, gain: 0.05, freq: 2600, q: 1.5 });
  }

  megaDrop() {
    this.blip(320, { type: "sawtooth", dur: 0.26, gain: 0.16, slideTo: 140 });
    this.blip(70, { type: "sine", dur: 0.34, gain: 0.24, slideTo: 42 });
    this.noise({ dur: 0.18, gain: 0.1, freq: 900, q: 1, slideTo: 300 });
  }

  megaImpact() {
    this.blip(58, { type: "sine", dur: 0.55, gain: 0.34, slideTo: 32 });
    this.noise({ dur: 0.4, gain: 0.26, type: "lowpass", freq: 700, q: 0.8, slideTo: 120 });
    for (let i = 0; i < 6; i += 1) {
      this.blip(1500 + Math.random() * 1600, { type: "triangle", dur: 0.07, gain: 0.07, delay: 0.03 + i * 0.035 });
    }
  }

  missionComplete() {
    const notes = [784, 988, 1175, 1568];
    notes.forEach((n, i) => {
      this.blip(n, { type: "triangle", dur: 0.2, gain: 0.17, delay: i * 0.07 });
      this.blip(n * 1.5, { type: "sine", dur: 0.18, gain: 0.07, delay: i * 0.07 + 0.02 });
    });
  }

  rankUp() {
    const seq: Array<[number, number]> = [
      [523, 0],
      [659, 0.1],
      [784, 0.2],
      [1046, 0.3],
      [1318, 0.42],
      [1568, 0.56],
    ];
    for (const [f, d] of seq) {
      this.blip(f, { type: "sawtooth", dur: 0.3, gain: 0.13, delay: d });
      this.blip(f * 0.5, { type: "triangle", dur: 0.32, gain: 0.1, delay: d });
    }
    this.noise({ dur: 0.7, gain: 0.08, freq: 1500, q: 0.8, slideTo: 8000, delay: 0.1 });
  }

  dispose() {
    try {
      for (const n of this.ambientNodes) {
        const s = n as OscillatorNode;
        if (typeof s.stop === "function") {
          try {
            s.stop();
          } catch {
            // already stopped
          }
        }
        n.disconnect();
      }
      this.ambientNodes = [];
      this.ambientGain?.disconnect();
      void this.ctx?.close().catch(() => {});
    } catch {
      // ignore
    }
    this.ctx = null;
    this.master = null;
    this.unlocked = false;
  }
}

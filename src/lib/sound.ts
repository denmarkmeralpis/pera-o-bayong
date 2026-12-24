import type { SoundKey, SoundSettings } from '../../shared/types';

/**
 * All default sound effects are synthesized live with the Web Audio API, so the
 * game works offline with zero audio files. Hosts can upload their own sounds to
 * replace any of them.
 */

interface ToneOpts {
  type?: OscillatorType;
  freq: number;
  freqEnd?: number;
  start: number;
  dur: number;
  gain?: number;
  attack?: number;
  detune?: number;
  lowpass?: number;
  vibrato?: { rate: number; depth: number };
}

interface NoiseOpts {
  start: number;
  dur: number;
  gain?: number;
  type?: BiquadFilterType;
  freq?: number;
  freqEnd?: number;
  q?: number;
  attack?: number;
}

class Voice {
  nodes: AudioScheduledSourceNode[] = [];
  constructor(
    public ctx: AudioContext,
    public out: AudioNode,
    private noiseBuf: AudioBuffer,
  ) {}

  tone(o: ToneOpts) {
    const { ctx } = this;
    const osc = ctx.createOscillator();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(o.freq, o.start);
    if (o.freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.freqEnd), o.start + o.dur);
    if (o.detune) osc.detune.value = o.detune;
    const g = ctx.createGain();
    const peak = o.gain ?? 0.25;
    const attack = o.attack ?? 0.006;
    g.gain.setValueAtTime(0.0001, o.start);
    g.gain.exponentialRampToValueAtTime(peak, o.start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, o.start + o.dur);
    let node: AudioNode = osc;
    if (o.lowpass) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.lowpass;
      node.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(this.out);
    if (o.vibrato) {
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.frequency.value = o.vibrato.rate;
      lg.gain.value = o.vibrato.depth;
      lfo.connect(lg);
      lg.connect(osc.frequency);
      lfo.start(o.start);
      lfo.stop(o.start + o.dur + 0.05);
      this.nodes.push(lfo);
    }
    osc.start(o.start);
    osc.stop(o.start + o.dur + 0.05);
    this.nodes.push(osc);
  }

  noise(o: NoiseOpts) {
    const { ctx } = this;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = o.type ?? 'bandpass';
    f.frequency.setValueAtTime(o.freq ?? 1000, o.start);
    if (o.freqEnd) f.frequency.exponentialRampToValueAtTime(o.freqEnd, o.start + o.dur);
    f.Q.value = o.q ?? 1;
    const g = ctx.createGain();
    const peak = o.gain ?? 0.2;
    g.gain.setValueAtTime(0.0001, o.start);
    g.gain.exponentialRampToValueAtTime(peak, o.start + (o.attack ?? 0.003));
    g.gain.exponentialRampToValueAtTime(0.0001, o.start + o.dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.out);
    src.start(o.start, Math.random() * 1.5);
    src.stop(o.start + o.dur + 0.05);
    this.nodes.push(src);
  }

  /** A brassy note made of two detuned saws. */
  brass(freq: number, start: number, dur: number, gain = 0.12, lowpass = 2200) {
    this.tone({ type: 'sawtooth', freq, start, dur, gain, attack: 0.03, lowpass });
    this.tone({ type: 'sawtooth', freq, start, dur, gain: gain * 0.8, attack: 0.03, lowpass, detune: 9 });
  }

  bell(freq: number, start: number, dur: number, gain = 0.18) {
    this.tone({ freq, start, dur, gain });
    this.tone({ freq: freq * 2.76, start, dur: dur * 0.45, gain: gain * 0.25 });
    this.tone({ freq: freq * 5.4, start, dur: dur * 0.2, gain: gain * 0.1 });
  }

  crash(start: number, dur = 1.8, gain = 0.32) {
    this.noise({ start, dur, gain, type: 'highpass', freq: 4500, q: 0.5 });
  }

  boom(start: number, gain = 0.6) {
    this.tone({ freq: 95, freqEnd: 32, start, dur: 0.9, gain });
  }

  claps(start: number, duration: number, density = 70, gain = 0.22) {
    const count = Math.floor(duration * density);
    for (let i = 0; i < count; i++) {
      const p = Math.random();
      const t = start + p * duration;
      const env = Math.min(1, p / 0.15) * Math.min(1, (1 - p) / 0.35);
      this.noise({
        start: t,
        dur: 0.03 + Math.random() * 0.03,
        gain: Math.max(0.002, gain * env * (0.4 + Math.random() * 0.6)),
        freq: 900 + Math.random() * 1600,
        q: 1.3,
        attack: 0.001,
      });
    }
    this.noise({ start, dur: duration, gain: 0.03, type: 'lowpass', freq: 2500, attack: 0.3 });
  }
}

type Synth = (v: Voice, t: number, opts: { duration?: number }) => void;

const N = {
  G2: 98,
  A2: 110,
  C3: 130.81,
  D3: 146.83,
  G3: 196,
  Ab3: 207.65,
  A3: 220,
  Bb3: 233.08,
  C4: 261.63,
  E4: 329.63,
  G4: 392,
  A4: 440,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  G5: 783.99,
  A5: 880,
  C6: 1046.5,
  E6: 1318.5,
  G6: 1568,
  C7: 2093,
};

const SYNTHS: Record<SoundKey, Synth> = {
  jingle: (v, t) => {
    for (let i = 0; i < 14; i++) {
      v.noise({ start: t + i * 0.11 + (i % 2) * 0.02, dur: 0.16, gain: 0.16, type: 'bandpass', freq: 7500, q: 3 });
    }
    [N.C6, N.E6, N.G6, N.C7].forEach((f, i) => v.bell(f, t + 0.15 + i * 0.14, 1.1, 0.09));
  },
  whoosh: (v, t) => {
    v.noise({ start: t, dur: 0.75, gain: 0.32, freq: 300, freqEnd: 3800, q: 0.9, attack: 0.3 });
  },
  intro: (v, t) => {
    v.noise({ start: t, dur: 0.4, gain: 0.25, freq: 400, freqEnd: 4000, q: 0.8, attack: 0.35 });
    v.boom(t + 0.38, 0.7);
    v.crash(t + 0.38, 1.6, 0.28);
    [N.G4, N.B4, N.D5].forEach((f) => v.brass(f, t + 0.38, 0.7, 0.08));
    [N.C5, N.E5, N.G5].forEach((f) => v.brass(f, t + 0.62, 1.1, 0.08));
  },
  point: (v, t) => {
    v.tone({ type: 'triangle', freq: 880, freqEnd: 1320, start: t, dur: 0.14, gain: 0.18 });
  },
  select: (v, t) => {
    v.noise({ start: t, dur: 0.35, gain: 0.15, freq: 800, freqEnd: 5000, attack: 0.2 });
    v.bell(N.C6, t + 0.18, 1.8, 0.22);
    v.bell(N.G6, t + 0.26, 1.5, 0.12);
    v.boom(t + 0.18, 0.4);
  },
  offer: (v, t) => {
    v.noise({ start: t, dur: 0.08, gain: 0.3, type: 'highpass', freq: 3000 });
    v.tone({ type: 'square', freq: N.E6, start: t + 0.05, dur: 0.14, gain: 0.08, lowpass: 5000 });
    v.tone({ type: 'square', freq: 1760, start: t + 0.17, dur: 0.55, gain: 0.08, lowpass: 5000 });
    v.tone({ freq: 2637, start: t + 0.17, dur: 0.7, gain: 0.06 });
    for (let i = 0; i < 6; i++) v.noise({ start: t + 0.2 + i * 0.05, dur: 0.08, gain: 0.07, freq: 6000 + i * 400, q: 4 });
  },
  offerDown: (v, t) => {
    v.tone({ type: 'triangle', freq: 660, freqEnd: 330, start: t, dur: 0.35, gain: 0.22 });
    v.tone({ type: 'triangle', freq: 495, freqEnd: 247, start: t + 0.2, dur: 0.5, gain: 0.18 });
  },
  final: (v, t) => {
    v.brass(N.D3, t, 0.2, 0.16, 900);
    v.boom(t, 0.5);
    v.brass(N.D3, t + 0.3, 0.2, 0.16, 900);
    v.boom(t + 0.3, 0.5);
    v.brass(N.A2, t + 0.62, 1.8, 0.18, 1000);
    v.brass(N.A3, t + 0.62, 1.8, 0.08, 1400);
    v.boom(t + 0.62, 0.8);
    v.crash(t + 0.62, 2, 0.22);
  },
  heartbeat: (v, t) => {
    [0, 0.24, 0.95, 1.19].forEach((s, i) => v.tone({ freq: 62, freqEnd: 38, start: t + s, dur: 0.2, gain: i % 2 === 0 ? 0.8 : 0.55 }));
  },
  tick: (v, t) => {
    v.tone({ type: 'square', freq: 1250, start: t, dur: 0.05, gain: 0.09, lowpass: 3000 });
    v.tone({ freq: 420, start: t, dur: 0.06, gain: 0.12 });
  },
  buzzer: (v, t) => {
    v.tone({ type: 'sawtooth', freq: 110, start: t, dur: 1.2, gain: 0.22, lowpass: 900, attack: 0.01 });
    v.tone({ type: 'sawtooth', freq: 117, start: t, dur: 1.2, gain: 0.18, lowpass: 900, attack: 0.01 });
    v.tone({ type: 'square', freq: 55, start: t, dur: 1.2, gain: 0.1, lowpass: 400 });
  },
  drumroll: (v, t, { duration = 4 }) => {
    const step = 0.048;
    for (let s = 0; s < duration; s += step) {
      const p = s / duration;
      const g = 0.06 + 0.26 * p * p;
      v.noise({ start: t + s, dur: 0.07, gain: g, type: 'highpass', freq: 1300, q: 0.7, attack: 0.002 });
      v.tone({ type: 'triangle', freq: 185, start: t + s, dur: 0.05, gain: g * 0.6 });
    }
  },
  count: (v, t) => {
    v.tone({ freq: 210, freqEnd: 90, start: t, dur: 0.4, gain: 0.55 });
    v.tone({ type: 'triangle', freq: 880, start: t, dur: 0.18, gain: 0.1 });
    v.noise({ start: t, dur: 0.12, gain: 0.12, type: 'highpass', freq: 2500 });
  },
  reveal: (v, t) => {
    v.crash(t, 2.4, 0.4);
    v.boom(t, 0.75);
    [N.G6, N.C7, 2637, 3136, 4186].forEach((f, i) => v.bell(f, t + 0.05 + i * 0.06, 0.8, 0.05));
  },
  jackpot: (v, t) => {
    const arp = [N.C5, N.E5, N.G5, N.C6];
    arp.forEach((f, i) => v.brass(f, t + i * 0.13, 0.22, 0.1, 3000));
    [N.C5, N.E5, N.G5, N.C6].forEach((f) => v.brass(f, t + 0.55, 1.6, 0.07, 3200));
    [N.A4, N.C5, N.E5].forEach((f) => v.brass(f, t + 0.55 + 1.65, 0.25, 0.06, 3000));
    [N.C5, N.E5, N.G5, N.C6].forEach((f) => v.brass(f, t + 2.45, 1.8, 0.07, 3200));
    v.crash(t + 0.55, 2.2, 0.25);
    v.crash(t + 2.45, 2.2, 0.25);
    for (let i = 0; i < 20; i++) v.noise({ start: t + 0.55 + i * 0.12, dur: 0.14, gain: 0.08, freq: 7500, q: 3 });
    v.claps(t + 0.8, 3.5, 60, 0.16);
  },
  celebrate: (v, t) => {
    [N.G4, N.C5, N.E5, N.G5].forEach((f, i) => v.brass(f, t + i * 0.1, 0.18, 0.09, 2800));
    [N.C5, N.E5, N.G5].forEach((f) => v.brass(f, t + 0.42, 1.3, 0.07, 3000));
    v.crash(t + 0.42, 1.8, 0.2);
    v.claps(t + 0.5, 2.6, 55, 0.15);
  },
  funny: (v, t) => {
    const notes = [N.Bb3, N.A3, N.Ab3];
    notes.forEach((f, i) => v.tone({ type: 'sawtooth', freq: f, start: t + i * 0.42, dur: 0.38, gain: 0.16, attack: 0.04, lowpass: 1100 }));
    v.tone({
      type: 'sawtooth',
      freq: N.G3,
      freqEnd: 185,
      start: t + 1.26,
      dur: 1.5,
      gain: 0.17,
      attack: 0.04,
      lowpass: 1100,
      vibrato: { rate: 6, depth: 7 },
    });
  },
  regret: (v, t) => {
    v.tone({ type: 'triangle', freq: 620, freqEnd: 300, start: t, dur: 1.1, gain: 0.18, attack: 0.08, vibrato: { rate: 5, depth: 8 } });
    v.tone({ type: 'triangle', freq: 470, freqEnd: 228, start: t + 0.05, dur: 1.1, gain: 0.14, attack: 0.08, vibrato: { rate: 5, depth: 6 } });
    v.tone({ type: 'sine', freq: N.A2, start: t, dur: 1.4, gain: 0.15 });
  },
  applause: (v, t, { duration = 3.2 }) => {
    v.claps(t, duration, 75, 0.22);
  },
  horn: (v, t) => {
    for (const [s, d] of [
      [0, 0.16],
      [0.22, 0.16],
      [0.44, 0.7],
    ]) {
      v.tone({ type: 'sawtooth', freq: 466, start: t + s, dur: d, gain: 0.12, attack: 0.01, lowpass: 2600 });
      v.tone({ type: 'sawtooth', freq: 470, start: t + s, dur: d, gain: 0.1, attack: 0.01, lowpass: 2600 });
      v.tone({ type: 'square', freq: 233, start: t + s, dur: d, gain: 0.06, attack: 0.01, lowpass: 1800 });
    }
  },
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private enabled = true;
  private volume = 0.8;
  private custom: Partial<Record<SoundKey, string>> = {};
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private active = new Map<SoundKey, Set<AudioScheduledSourceNode>>();
  private listeners = new Set<() => void>();

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const AC =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    const ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = this.volume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.ratio.value = 6;
    master.connect(comp);
    comp.connect(ctx.destination);
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.ctx = ctx;
    this.master = master;
    this.noiseBuf = buf;
    ctx.onstatechange = () => this.listeners.forEach((l) => l());
    return ctx;
  }

  get unlocked() {
    return this.ctx?.state === 'running';
  }

  onChange(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async unlock(): Promise<boolean> {
    const ctx = this.ensure();
    if (!ctx) return false;
    if (ctx.state !== 'running') {
      try {
        await ctx.resume();
      } catch {
        /* ignore */
      }
    }
    this.listeners.forEach((l) => l());
    return this.unlocked;
  }

  configure(s: SoundSettings) {
    this.enabled = s.enabled;
    this.volume = s.volume;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(s.volume, this.ctx.currentTime, 0.05);
    this.custom = { ...s.custom };
    // Warm the cache so custom sounds play instantly.
    if (this.ctx) Object.values(this.custom).forEach((url) => url && void this.load(url));
  }

  private load(url: string): Promise<AudioBuffer | null> {
    const ctx = this.ctx;
    if (!ctx) return Promise.resolve(null);
    let p = this.buffers.get(url);
    if (!p) {
      p = fetch(url)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('fetch failed'))))
        .then((b) => ctx.decodeAudioData(b))
        .catch(() => null);
      this.buffers.set(url, p);
    }
    return p;
  }

  private track(key: SoundKey, nodes: AudioScheduledSourceNode[]) {
    let set = this.active.get(key);
    if (!set) this.active.set(key, (set = new Set()));
    for (const n of nodes) {
      set.add(n);
      n.addEventListener('ended', () => set!.delete(n));
    }
  }

  play(key: SoundKey, opts: { duration?: number; force?: boolean } = {}) {
    if (!this.enabled && !opts.force) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.master || !this.noiseBuf) return;
    const url = this.custom[key];
    if (url) {
      void this.load(url).then((buffer) => {
        if (!buffer || !this.master) return;
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(this.master);
        src.start();
        this.track(key, [src]);
      });
      return;
    }
    const voice = new Voice(ctx, this.master, this.noiseBuf);
    SYNTHS[key](voice, ctx.currentTime + 0.02, opts);
    this.track(key, voice.nodes);
  }

  stop(key: SoundKey) {
    const set = this.active.get(key);
    if (!set) return;
    for (const n of set) {
      try {
        n.stop();
      } catch {
        /* already stopped */
      }
    }
    set.clear();
  }

  stopAll() {
    for (const key of this.active.keys()) this.stop(key);
  }
}

export const sound = new SoundEngine();

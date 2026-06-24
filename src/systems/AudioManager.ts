// Minimal Web Audio synth — zero asset SFX/BGM.
// All sounds are generated on the fly. Safe to call before user gesture
// (the context is resumed on first interaction).

type SfxName =
  | 'shot'
  | 'enemyHit'
  | 'enemyDie'
  | 'graze'
  | 'overdrive'
  | 'playerHit'
  | 'powerup'
  | 'bossDie'
  | 'select';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private muted = false;
  private lastPlay: Record<string, number> = {};
  private bgmTimer: number | null = null;
  private bgmStep = 0;

  init() {
    if (this.ctx) return;
    try {
      const Ctor =
        (window as unknown as { AudioContext: typeof AudioContext }).AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  resume() {
    this.ctx?.resume?.();
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.35;
    return this.muted;
  }

  isMuted() {
    return this.muted;
  }

  private now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  /** Throttle a sound so spammy events (shots) don't clip. */
  private throttled(name: string, minGapMs: number, t: number): boolean {
    const last = this.lastPlay[name] ?? -1;
    if (t - last < minGapMs / 1000) return true;
    this.lastPlay[name] = t;
    return false;
  }

  private blip(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    slideTo?: number,
  ) {
    if (!this.ctx || this.muted) return;
    const t = this.now();
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, hp = 800) {
    if (!this.ctx || this.muted) return;
    const t = this.now();
    const frames = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, frames, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = hp;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t);
  }

  play(name: SfxName) {
    if (!this.ctx || this.muted) return;
    const t = this.now();
    switch (name) {
      case 'shot':
        if (this.throttled('shot', 55, t)) return;
        this.blip(880, 0.07, 'square', 0.06, 1500);
        break;
      case 'enemyHit':
        if (this.throttled('enemyHit', 30, t)) return;
        this.blip(320, 0.04, 'square', 0.05, 200);
        break;
      case 'enemyDie':
        if (this.throttled('enemyDie', 40, t)) return;
        this.blip(200, 0.18, 'sawtooth', 0.12, 60);
        this.noise(0.12, 0.08);
        break;
      case 'graze':
        if (this.throttled('graze', 60, t)) return;
        this.blip(1760, 0.05, 'sine', 0.05, 2400);
        break;
      case 'overdrive':
        this.blip(140, 0.5, 'sawtooth', 0.2, 880);
        this.blip(280, 0.5, 'square', 0.1, 1320);
        break;
      case 'playerHit':
        this.blip(180, 0.4, 'sawtooth', 0.22, 40);
        this.noise(0.3, 0.18, 300);
        break;
      case 'powerup':
        this.blip(523, 0.08, 'square', 0.12, 523);
        window.setTimeout(() => this.blip(784, 0.12, 'square', 0.12, 784), 70);
        break;
      case 'bossDie':
        this.blip(120, 1.2, 'sawtooth', 0.25, 30);
        this.noise(1.0, 0.2, 200);
        break;
      case 'select':
        this.blip(660, 0.08, 'square', 0.12, 990);
        break;
    }
  }

  // A simple evolving arpeggio loop as ambient BGM.
  startBgm() {
    if (!this.ctx || this.bgmTimer !== null) return;
    const scale = [220, 277, 330, 440, 330, 277];
    this.bgmStep = 0;
    this.bgmTimer = window.setInterval(() => {
      if (this.muted || !this.ctx) return;
      const f = scale[this.bgmStep % scale.length];
      this.blip(f, 0.22, 'triangle', 0.04, f);
      if (this.bgmStep % 4 === 0) this.blip(f / 2, 0.4, 'sine', 0.05);
      this.bgmStep++;
    }, 230);
  }

  stopBgm() {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

export const audio = new AudioManager();

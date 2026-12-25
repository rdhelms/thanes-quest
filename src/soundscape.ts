// Plays what the game says can be heard (engine/heard.ts) with the sounds of voices.ts. What goes
// on all the while is a few loops of noise, each through a filter or two that the wind leans on;
// everything else is played once from where it is. It is given the time for whatever it does, so
// that it can be rendered faster than it is heard, and measured (tools/listen.ts).

import type { Cue, Heard, Steady } from './engine/heard';
import { stream, vnoise } from './engine/noise';
import { loop, RATE, render, variants, voiceNamed } from './voices';

type Ctx = BaseAudioContext;

/** The most that is ever sounding at once, besides what goes on all the while. */
const MOST = 20;
/** Everything but the music, against the music. */
const LEVEL = 0.8;

/** One thing that goes on: a loop, through its filters, as loud as it is asked to be. */
class Bed {
  private src: AudioBufferSourceNode | null = null;
  private gain: GainNode;
  private pan: StereoPannerNode | null;
  readonly filters: BiquadFilterNode[];
  private quietAt = 0;

  constructor(private scape: Soundscape, private buf: string, out: AudioNode, filters: [BiquadFilterType, number, number][]) {
    const { ctx } = scape;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.filters = filters.map(([type, f, q]) => {
      const n = ctx.createBiquadFilter();
      n.type = type;
      n.frequency.value = f;
      n.Q.value = q;
      return n;
    });
    this.pan = panner(ctx, 0);
    const chain: AudioNode[] = [...this.filters, this.gain, ...(this.pan ? [this.pan] : [])];
    chain.reduce((a, b) => a.connect(b)).connect(out);
  }

  /** As loud as this, from there, by and by. Something that has not been heard for a while is let stop. */
  set(vol: number, pan: number, t: number, slow: number): void {
    if (vol > 0.0004) {
      if (!this.src) {
        const loop = this.scape.looped(this.buf, t);
        if (!loop) return;
        this.src = this.scape.ctx.createBufferSource();
        this.src.buffer = loop;
        this.src.loop = true;
        this.src.connect(this.filters[0] ?? this.gain);
        this.src.start(t, (loop.duration * 0.37) % 1);
      }
      this.quietAt = Infinity;
    } else if (this.src) {
      if (this.quietAt === Infinity) this.quietAt = t;
      if (t - this.quietAt > 5) {
        this.src.stop(t);
        this.src = null;
      }
    }
    if (!this.src) return;
    this.gain.gain.setTargetAtTime(vol, t, slow);
    this.pan?.pan.setTargetAtTime(pan, t, 0.12);
  }
}

/** Not every browser has one: without it, everything is heard from the middle. */
function panner(ctx: Ctx, pan: number): StereoPannerNode | null {
  if (!ctx.createStereoPanner) return null;
  const n = ctx.createStereoPanner();
  n.pan.value = pan;
  return n;
}

export class Soundscape {
  /** Where the music goes in, so that what stops everything stops that too. */
  readonly music: GainNode;
  private all: GainNode;
  private world: GainNode;
  private once: GainNode;
  private air: GainNode;
  private verb: ConvolverNode | null = null;
  private wet: GainNode;
  private made = new Map<string, AudioBuffer>();
  private beds: Record<'low' | 'mid' | 'high' | 'pines' | 'snow' | 'rain' | 'fire' | 'water' | 'trickle', Bed>;
  private roll = stream(4409);
  private last = new Map<string, number>();
  private ends: number[] = [];
  private held = false;
  private under = false;
  private on = true;
  private awake = true;

  constructor(readonly ctx: Ctx, out: AudioNode = ctx.destination) {
    // Nothing is let through louder than this, whatever comes at once.
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -9;
    limit.knee.value = 6;
    limit.ratio.value = 14;
    limit.attack.value = 0.002;
    limit.release.value = 0.16;
    this.all = this.fader(1);
    this.all.connect(limit).connect(out);
    this.music = this.fader(1);
    this.music.connect(this.all);
    this.world = this.fader(LEVEL);
    this.world.connect(this.all);
    this.once = this.fader(1);
    this.once.connect(this.world);
    this.air = this.fader(1);
    this.air.connect(this.world);
    this.wet = this.fader(0.5);
    this.wet.connect(this.world);
    const bed = (buf: string, ...f: [BiquadFilterType, number, number][]): Bed => new Bed(this, buf, this.air, f);
    this.beds = {
      low: bed('brown', ['lowpass', 260, 0.5], ['highpass', 60, 0.5]),
      mid: bed('white', ['bandpass', 480, 2.2], ['lowpass', 1400, 0.5]),
      high: bed('white', ['bandpass', 940, 6]),
      pines: bed('white', ['bandpass', 1250, 0.6], ['lowpass', 2600, 0.5]),
      snow: bed('white', ['highpass', 2600, 0.5], ['lowpass', 6200, 0.5]),
      rain: bed('rain', ['lowpass', 5200, 0.5]),
      fire: bed('fire', ['lowpass', 4200, 0.4]),
      water: bed('water', ['lowpass', 2600, 0.4]),
      trickle: bed('trickle', ['lowpass', 2800, 0.4]),
    };
  }

  private fader(v: number): GainNode {
    const g = this.ctx.createGain();
    g.gain.value = v;
    return g;
  }

  private keep(id: string, make: () => Float32Array): AudioBuffer {
    let b = this.made.get(id);
    if (!b) {
      const d = make();
      b = this.ctx.createBuffer(1, d.length, RATE);
      b.getChannelData(0).set(d);
      this.made.set(id, b);
    }
    return b;
  }
  /**
   * Until when a sound that is not here yet is on its way from somewhere else (voices.worker.ts), and
   * goes unheard until it comes: making it here as well would hold up the picture, just as the game
   * begins. After that, or with nobody making them, one that is wanted is made there and then.
   */
  coming = 0;
  looped = (id: string, t: number): AudioBuffer | null => this.whenMade(`~${id}`, t, () => loop(id));
  private voice = (id: string, k: number, t: number): AudioBuffer | null => this.whenMade(`${id}/${k}`, t, () => render(id, k));
  private whenMade = (id: string, t: number, make: () => Float32Array): AudioBuffer | null => (t < this.coming && !this.made.has(id) ? null : this.keep(id, make));

  /** A sound made somewhere else, to be kept for when it is wanted. */
  take(id: string, d: Float32Array): void {
    this.keep(id, () => d);
  }

  /** Whether the world is to be heard at all (the player's own setting). The music has its own. */
  setEnabled(on: boolean, t = this.ctx.currentTime): void {
    if (on === this.on) return;
    this.on = on;
    this.world.gain.setTargetAtTime(on ? LEVEL : 0, t, 0.08);
  }

  /** Nobody is looking at the game: it goes quiet, music and all, and comes back when they do. */
  rest(away: boolean, t = this.ctx.currentTime): void {
    if (away !== this.awake) return;
    this.awake = !away;
    this.all.gain.cancelScheduledValues(t);
    this.all.gain.setTargetAtTime(away ? 0 : 1, t, away ? 0.12 : 0.4);
  }

  /** What goes on all the while, as it stands now. To be told a few times a second: the wind comes and goes between. */
  update(h: Heard, t = this.ctx.currentTime): void {
    const b = this.beds;
    // A word that stops the air stops everything, at once; when it lets go, it all comes back by degrees.
    if (h.held !== this.held) {
      this.held = h.held;
      for (const g of [this.air, this.music]) {
        g.gain.cancelScheduledValues(t);
        g.gain.setTargetAtTime(h.held ? 0 : 1, t, h.held ? 0.04 : 0.7);
      }
    }
    const under = h.space === 'vault' && !h.held;
    if (under !== this.under) this.stand((this.under = under), t);

    // Gusts: slow, and never quite the same twice. A hard wind has more in it to come and go.
    const slow = vnoise(t * 0.11, 3.5, 41);
    const quick = vnoise(t * 0.43, 9.5, 43);
    const gust = Math.min(1, Math.max(0, slow * 0.75 + quick * 0.5 - 0.12));
    const w = h.held ? 0 : h.wind;
    const roof = h.space === 'room';
    const lag = 0.5 - 0.1 * Math.min(3, w);
    // Under a roof, or the ground, there is still a little air: only a word leaves none at all.
    b.low.set(0.23 * (h.held || h.space === 'open' ? w : Math.max(w, 0.09)) * (0.45 + 0.75 * gust), 0, t, lag);
    b.low.filters[0].frequency.setTargetAtTime((roof ? 170 : 230) + 110 * w * gust, t, lag);
    const way = (vnoise(t * 0.07, 5.5, 47) - 0.5) * 0.9;
    b.mid.set(roof ? 0.08 * w * gust : 0.32 * w ** 1.15 * (0.2 + gust), way, t, lag);
    b.mid.filters[0].frequency.setTargetAtTime(330 + 90 * w + 260 * gust, t, lag);
    // The note a wind finds, when there is enough of it.
    b.high.set(roof || w < 0.7 ? 0 : 0.09 * (w - 0.6) * gust * gust * gust, -way, t, lag);
    b.high.filters[0].frequency.setTargetAtTime(640 + 130 * w + 420 * quick, t, lag * 1.6);
    b.pines.set(roof ? 0 : 0.17 * h.trees * Math.min(1.8, w) * (0.12 + gust * gust), way, t, lag * 1.4);
    b.snow.set(0.36 * h.snow ** 1.2 * (0.5 + 0.5 * gust * Math.min(1, w)), way * 0.5, t, 0.4);
    b.rain.set(0.17 * h.rain, 0, t, 0.8);
    const near = (bed: Bed, s: Steady, loud: number): void => bed.set(h.held ? 0 : loud * s.vol, s.pan, t, 0.15);
    near(b.fire, h.fire, 0.36);
    // Water that has a way to run is heard for itself; a thaw is only a trickle under everything.
    near(b.water, h.water.vol > 0.5 ? h.water : { vol: 0, pan: 0 }, 0.42);
    near(b.trickle, h.water.vol > 0.5 ? { vol: 0, pan: 0 } : h.water, 0.4);
  }

  /** Go in under stone, or come out: there, everything comes back off the walls. */
  private stand(under: boolean, t: number): void {
    if (under && !this.verb) {
      const n = Math.floor(this.ctx.sampleRate * 1.5);
      const buf = this.ctx.createBuffer(2, n, this.ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        const roll = stream(71 + ch);
        let low = 0;
        // Bright to begin with, and duller as it goes on.
        for (let i = Math.floor(n * 0.012); i < n; i++) d[i] = (low += (roll() * 2 - 1 - low) * (0.75 - 0.6 * (i / n))) * (1 - i / n) ** 3.2;
      }
      this.verb = this.ctx.createConvolver();
      this.verb.buffer = buf;
      this.verb.connect(this.wet);
    }
    if (under) this.once.connect(this.verb!);
    else if (this.verb) this.once.disconnect(this.verb);
    this.wet.gain.setTargetAtTime(under ? 0.55 : 0, t, 0.05);
  }

  /** Something heard once, from where it is. */
  play(cue: Cue, t = this.ctx.currentTime): void {
    const id = voiceNamed(cue.s);
    if (!id || !this.on || !this.awake) return;
    this.ends = this.ends.filter((e) => e > t);
    if (this.ends.length >= MOST) return;
    // Never the same one twice running, where there is another.
    const n = variants(id);
    let k = Math.floor(this.roll() * n);
    if (n > 1 && k === this.last.get(id)) k = (k + 1) % n;
    this.last.set(id, k);
    const made = this.voice(id, k, t);
    if (!made) return;
    const src = this.ctx.createBufferSource();
    src.buffer = made;
    src.playbackRate.value = cue.k;
    const g = this.fader(cue.vol);
    const pan = cue.pan ? panner(this.ctx, cue.pan) : null;
    if (pan) src.connect(g).connect(pan).connect(this.once);
    else src.connect(g).connect(this.once);
    src.start(t);
    this.ends.push(t + src.buffer.duration / cue.k);
  }
}

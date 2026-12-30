// What a blow leaves in the air behind it: the sweep of a blade, snow thrown up, a roar going out, and
// the hero himself where he was a moment ago. Each is there for a few ticks, and is drawn as anybody
// standing there would be. The moves they belong to are in farmoves.ts.

import { bodies, charSprite, sunk, type Sprite } from './doll';
import { greatHands, type Drawn } from './greats';
import { bayer4, hash2 } from './noise';
import { R } from './palette';
import type { Sim } from './sim';
import type { CharSpec, Dir } from './types';

type Fx = 'fxarc' | 'fxring' | 'fxline' | 'fxspray' | 'fxroar' | 'fxshield';

/** A picture made a point at a time, its foot in the middle of the bottom of it: `at` gives a tone from 0 to 4 (none, up to white) for each. */
function paint(half: number, up: number, low: number, ramp: number, at: (x: number, y: number) => number): Sprite {
  const [w, h] = [half * 2 + 1, up + low + 1];
  const cells = new Uint8Array(w * h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const [x, y] = [i - half, j - up];
      const v = Math.floor(at(x, y) + bayer4(i, j) - 0.5);
      if (v > 0) cells[j * w + i] = 1 + ramp * 4 + Math.min(3, v - 1);
    }
  return { w, h, ox: half, oy: up, cells };
}

/** How much of it there still is, `f` ticks in, of `n`. */
const left = (f: number, n: number): number => Math.max(0, 1 - f / n);

/** A bright edge: white in the middle of it, and blue to either side, to be seen against snow and against a wood alike. `k` is how far off the middle it is (1 at the edge), `lit` how much of it is left. */
const flash = (k: number, lit: number): number => (k > 1 || lit <= 0 ? 0 : k < 0.5 ? 2.5 + 1.6 * lit : 1 + 1.2 * lit);

/** The sweep of a blade brought down from over the head: a crescent, thickest where it is now. */
bodies.fxarc = (f) => paint(46, 56, 6, R.ice, (x, y) => {
  const [dx, dy] = [x - 2, y + 20];
  const d = Math.hypot(dx, dy * 1.05);
  // From straight up (0) round to down in front (1).
  const a = (Math.atan2(dx, -dy) + 0.5) / 2.6;
  if (a < 0 || a > 1) return 0;
  const lit = left(f, 7);
  const thick = 10 * Math.sqrt(a) * lit;
  return thick < 0.8 ? 0 : flash(Math.abs(d - 33 + thick / 2) / (thick / 2), lit * (0.3 + a));
});
/** The same, right round him, level: brightest at the point of it, that has gone once round by the end. */
bodies.fxring = (f) => paint(52, 44, 12, R.ice, (x, y) => {
  const [dx, dy] = [x / 48, (y + 15) / 17];
  const d = Math.hypot(dx, dy);
  if (d > 1 || d < 0.4) return 0;
  const turn = (Math.atan2(dy, dx) / (2 * Math.PI) + 1) % 1;
  const behind = (f / 5 - turn + 2) % 1;
  const lit = f < 5 && turn > f / 5 + 0.05 ? 0 : (1 - behind * 0.8) * left(f, 9);
  const thick = 0.34 * lit;
  return thick < 0.03 ? 0 : flash(Math.abs(d - 1 + thick / 2) / (thick / 2), lit);
});
/** A thrust: one long line, with a head to it, that goes out and thins. */
bodies.fxline = (f) => paint(78, 30, 2, R.ice, (x, y) => {
  const [from, to] = [14 + f * 8, 77];
  if (x < from || x > to) return 0;
  const k = (x - from) / (to - from || 1);
  const thick = (1 + 4.4 * (k < 0.85 ? k : (1 - k) * 5.6)) * left(f, 6);
  return thick < 0.4 ? 0 : flash(Math.abs(y + 17.5) / thick, left(f, 6));
});
/** What somebody running has in front of them: the face of a shield, seen nearly edge on, and the air going round it. */
bodies.fxshield = (f) => {
  const s = paint(22, 46, 4, R.ice, (x, y) => {
    const d = Math.hypot((x + 10) / 1.05, (y + 18) / 1.25);
    return x < 4 ? 0 : flash(Math.abs(d - 23 - (f & 1)) / 2.2, 0.8);
  });
  for (let y = -10; y <= 10; y++)
    for (let x = -4; x <= 4; x++) {
      const d = Math.hypot(x / 4.2, y / 10.4);
      if (d > 1) continue;
      const [ramp, t] = d > 0.78 ? [R.metal, x < 0 ? 1 : 2] : Math.hypot(x, y * 0.8) < 2.2 ? [R.metal, 3] : [R.wood, x > 1 ? 3 : 2];
      s.cells[(y - 19 + s.oy) * s.w + x + s.ox] = 1 + ramp * 4 + t;
    }
  return s;
};
/** Snow, or whatever the ground is made of, in the air: so many bits of it, going up and out, and coming down. */
bodies.fxspray = (f, _, spec) => {
  const s = paint(72, 54, 6, R[spec.skin], () => 0);
  const put = (x: number, y: number, t: number): void => {
    const [i, j] = [Math.round(x) + s.ox, Math.round(y) + s.oy];
    if (i >= 0 && j >= 0 && i < s.w && j < s.h) s.cells[j * s.w + i] = 1 + R[spec.skin] * 4 + t;
  };
  for (let k = 0; k < 190; k++) {
    const v = 1.5 + hash2(k, 1, 5) * 7;
    const rise = 1 + hash2(k, 2, 5) * 6.4;
    const t = f + 1;
    const [x, y] = [v * t * 0.95, -(rise * t - 0.42 * t * t) + (hash2(k, 3, 5) - 0.5) * 8];
    if (y > 4 || hash2(k, 4, 5) > left(f, 9) + 0.15) continue;
    const tone = hash2(k, 5, 5) < 0.6 ? 3 : 2;
    // (White on white is nothing at all: it is the shadow under each lump of it that is seen.)
    put(x, y, tone);
    put(x + 1, y, tone);
    put(x, y + 1, 1);
    if (k % 3) put(x + 1, y + 1, 0);
    if (k % 4 === 0) put(x + 2, y, tone), put(x + 2, y + 1, 1);
  }
  return s;
};
/** Noise, going out every way from somebody's mouth. */
bodies.fxroar = (f) => paint(120, 66, 40, R.ice, (x, y) => {
  const d = Math.hypot(x, (y + 28) * 1.6);
  let v = 0;
  for (const k of [0, 1, 2]) {
    const r = 10 + (f - k * 2) * 12;
    if (f >= k * 2) v = Math.max(v, flash(Math.abs(d - r) / (3.4 - k * 0.7), left(f, 11) - k * 0.1));
  }
  return v;
});
/** Whoever was there a moment ago: every other point of them, for what is behind to be seen through. */
bodies.fxghost = (f, act, spec) => {
  // (In the air with the blade up, or on the run.)
  const s = charSprite({ ...spec, body: undefined }, 'side', f > 5 ? 'walk' : act, f > 5 ? f - 6 : f);
  return { ...s, cells: s.cells.map((c, i) => ((i % s.w) + Math.floor(i / s.w)) & 1 ? 0 : c) };
};
for (const b of ['fxarc', 'fxring', 'fxline', 'fxspray', 'fxroar', 'fxshield', 'fxghost']) sunk.add(b);

const plain: CharSpec = { skin: 'snow', hair: 'snow', hairStyle: 'short', tunic: 'snow', legs: 'snow', boots: 'snow' };
const GHOST: CharSpec = { body: 'fxghost', skin: 'ice', hair: 'ice', hairStyle: 'short', tunic: 'ice', legs: 'ice', boots: 'ice', cloak: 'ice', outline: 'ice', armed: true, bias: 1 };

interface Left { of: Fx | 'ghost'; x: number; y: number; dir: Dir; from: number; life: number; alt: number; room: string }
const trails = new WeakMap<Sim, Left[]>();

/** Something is left in the air here, for so many ticks. */
export function trail(sim: Sim, of: Left['of'], x: number, y: number, dir: Dir, life: number, alt = 0): void {
  const list = trails.get(sim) ?? [];
  list.push({ of, x, y, dir, life, alt, from: sim.state.tick, room: sim.state.room });
  trails.set(sim, list);
}

/** What snow is, here: in the Cinder Country, ash; and under the ground, dust. */
const loose = (sim: Sim): CharSpec['skin'] => (sim.room.scene.kind === 'outdoor' ? 'snow' : 'rock');

const houndWas = greatHands.hound;
greatHands.hound = (sim) => {
  const was = houndWas?.(sim) ?? [];
  const list = trails.get(sim)?.filter((q) => sim.state.tick - q.from < q.life && q.room === sim.state.room && sim.state.tick >= q.from);
  if (!list?.length) return void trails.delete(sim), was;
  trails.set(sim, list);
  return [...was, ...list.map((q): Drawn => {
    const ghost = q.of === 'ghost';
    const back = Math.min(q.y, sim.p.y) - 0.2;
    const skin = q.of === 'fxspray' ? loose(sim) : 'snow';
    return {
      key: `heel:${q.of}${q.of === 'fxspray' ? skin : ''}`,
      spec: ghost ? GHOST : { ...plain, skin, body: q.of as Fx },
      // (In front of whoever left it; and somebody who was there a moment ago, behind.)
      at: { x: q.x, y: ghost ? back : q.y + 0.7, dir: q.dir, act: 'swing', frame: ghost ? (q.alt ? 0 : 6) : sim.state.tick - q.from, ai: { alt: ghost ? q.alt + back - q.y : q.alt } },
    };
  })];
};

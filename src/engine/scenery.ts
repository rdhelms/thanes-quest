// More of the prop library: landmarks, camp and farm pieces, and furniture. Importing this file
// registers them alongside the basics in props.ts.

import { R, isRamp } from './palette';
import { PROPS } from './props';
import { PH, PW, Scene, line } from './scene';
import { Near, NearFbm, clamp, fbm, hash2, vnoise } from './noise';
import type { PropDef } from './types';

type P = PropDef;

/** Strokes for four rune shapes, in a 5x8 box. */
const GLYPHS: Record<string, number[][]> = {
  a: [[2, 0, 2, 7], [2, 1, 4, 3], [2, 4, 4, 2], [2, 4, 0, 6]],
  b: [[1, 0, 1, 7], [1, 0, 4, 2], [4, 2, 1, 4], [1, 4, 4, 7]],
  c: [[0, 0, 2, 3], [4, 0, 2, 3], [2, 3, 2, 7], [0, 7, 4, 7]],
  // The sun's: a bolt of it.
  sun: [[4, 0, 0, 3], [0, 3, 4, 4], [4, 4, 0, 7]],
};

function glyph(sc: Scene, x: number, y: number, v: string | undefined, scale: number, ramp: number, shade: number, base: number): void {
  for (const [x0, y0, x1, y1] of GLYPHS[v ?? 'a'] ?? GLYPHS.a)
    line(sc, x + (x0 - 2) * scale + 0.5, y + (y0 - 3.5) * scale + 0.5, x + (x1 - 2) * scale + 0.5, y + (y1 - 3.5) * scale + 0.5, ramp, shade, base, Math.max(1.1, scale * 0.9));
}

function stone(sc: Scene, p: P): void {
  const { x, y } = p;
  const h = p.h ?? 44;
  const seed = p.seed ?? 1;
  const lit = p.lit === 1;
  for (let py = y - h; py < y; py++) {
    const t = (y - py) / h;
    const hw = h * 0.17 * (1 - 0.4 * t * t) + (vnoise(py * 0.25, 3, seed) - 0.5) * 2;
    const cx = x + t * h * 0.07;
    for (let px = Math.floor(cx - hw); px <= cx + hw; px++) {
      const nx = (px - cx) / hw;
      if (t > 0.94 - 0.05 * Math.abs(nx)) sc.put(px, py, R.snow, nx < 0.3 ? 0.97 : 0.66, y);
      else sc.put(px, py, R.rock, 0.56 - 0.3 * nx + (fbm(px * 0.3, py * 0.2, seed, 3) - 0.5) * 0.3 - (py > y - 3 ? 0.1 : 0), y);
    }
  }
  if (p.v !== 'plain') glyph(sc, Math.round(x + h * 0.035), Math.round(y - h * 0.5), p.v, h / 22, lit ? R.glow : R.rock, lit ? 0.95 : 0.12, y);
  sc.blockEllipse(x, y - 1, h * 0.2, 3);
}

function mound(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 220;
  const h = p.h ?? 72;
  const open = p.v === 'open';
  // 'drift': only a long mound, its door under the snow. 'shut': the door, with its slab in it and nothing cut on it.
  const drift = p.v === 'drift';
  for (let px = Math.floor(x - w / 2); px <= x + w / 2; px++) {
    const nx = (px - x) / (w / 2);
    const top = y - h * Math.sqrt(Math.max(0, 1 - nx * nx)) * (0.88 + 0.12 * vnoise(px * 0.04, 3, 81));
    for (let py = Math.floor(top); py < y; py++) {
      const d = py - top;
      const rocky = fbm(px * 0.07, py * 0.09, 82, 3) > 0.66 && d > 6;
      if (rocky) sc.put(px, py, R.rock, 0.4 - 0.15 * nx + 0.2 * vnoise(px * 0.4, py * 0.4, 83), y);
      else sc.put(px, py, R.snow, (d < 2 ? 1 : 0.86) - 0.26 * clamp(nx * 0.7 + 0.3) + 0.1 * (fbm(px * 0.03, py * 0.06, 84, 2) - 0.5), y);
    }
  }
  // Doorway: two uprights and a lintel, as tall as the mound allows.
  const dh = Math.min(48, Math.round(h * 0.7));
  for (let py = y - dh; py < y && !drift; py++)
    for (let px = x - 22; px <= x + 22; px++) {
      const ax = Math.abs(px - x);
      const lintel = py < y - dh + 9;
      if (!lintel && ax > 18) continue;
      if (lintel || ax > 11) {
        const s = 0.7 - 0.012 * (px - x) + (fbm(px * 0.3, py * 0.3, 85, 2) - 0.5) * 0.25;
        sc.put(px, py, R.rock, py === y - dh || ax === 12 ? s + 0.15 : py === y - dh + 8 ? 0.25 : s, y);
        if (py === y - dh) sc.put(px, py - 1, R.snow, 0.98, y);
      } else if (open) {
        const step = y - py;
        sc.put(px, py, step < 10 && step % 3 === 0 ? R.stone : R.ink, 0.3, y);
      } else {
        sc.put(px, py, R.rock, 0.3 + (fbm(px * 0.25, py * 0.25, 86, 2) - 0.5) * 0.14 - (ax < 1 ? 0.1 : 0), y);
      }
    }
  if (!open && !drift && p.v !== 'shut') glyph(sc, x, y - 22, 'a', 2, R.glow, 0.5, y);
  sc.blockRect(x - w / 2 + 8, y - 12, x + w / 2 - 8, y + 1);
}

function tent(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 46;
  const h = w * 0.82;
  for (let py = Math.floor(y - h); py < y; py++) {
    const t = (py - (y - h)) / h;
    const hw = (w / 2) * t;
    for (let px = Math.floor(x - hw); px <= x + hw; px++) {
      const dx = px - x;
      if (Math.abs(dx) < 6 * t - 1.5 && t > 0.3) sc.put(px, py, R.ink, 0, y);
      else if (hw - Math.abs(dx) < 2.2 && dx < 0) sc.put(px, py, R.snow, 0.96, y);
      else sc.put(px, py, R.leather, 0.74 - 0.5 * (dx / (w / 2)) + (vnoise(px * 0.2 + py * 0.3, py * 0.1, 87) - 0.5) * 0.2 - (py % 9 === 0 ? 0.12 : 0), y);
    }
  }
  line(sc, x - 3, y - h + 3, x + 4, y - h - 6, R.wood, 0.3, y, 1.4);
  line(sc, x + 3, y - h + 3, x - 4, y - h - 6, R.wood, 0.45, y, 1.4);
  sc.blockRect(x - w / 2 + 2, y - 7, x + w / 2 - 2, y + 1);
}

function campfire(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let py = y - 5; py <= y + 3; py++)
    for (let px = x - 14; px <= x + 14; px++)
      if (((px - x) / 14) ** 2 + ((py - y + 1) / 4.5) ** 2 < 1) sc.put(px, py, R.earth, 0.3 + 0.2 * hash2(px, py, 88));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const cx = Math.round(x + Math.cos(a) * 9);
    const cy = Math.round(y - 1 + Math.sin(a) * 3);
    for (let dy = -2; dy <= 0; dy++) for (let dx = -1; dx <= 1; dx++) sc.put(cx + dx, cy + dy, R.rock, dy === -2 ? 0.75 : dx < 1 ? 0.5 : 0.3, cy + 1);
  }
  // 'ash' is a fire made and left: grey ash in the ring, a burnt stub or two, snow coming back over it.
  if (p.v === 'ash') {
    for (let py = y - 3; py <= y + 1; py++)
      for (let px = x - 7; px <= x + 7; px++)
        if (((px - x) / 7) ** 2 + ((py - y + 1) / 2.4) ** 2 < 1) sc.put(px, py, hash2(px, py, 87) < 0.3 ? R.snow : R.rock, hash2(px, py, 87) < 0.3 ? 0.85 : 0.12 + 0.22 * hash2(px, py, 86), y);
    line(sc, x - 4, y - 1, x + 2, y - 2, R.ink, 0.15, y, 1.4);
    sc.blockEllipse(x, y - 1, 11, 3.5);
    return;
  }
  line(sc, x - 6, y - 1, x + 6, y - 4, R.wood, 0.25, y, 2);
  line(sc, x + 6, y - 1, x - 6, y - 4, R.wood, 0.35, y, 2);
  sc.blockEllipse(x, y - 1, 11, 3.5);
  // 'cold' is a fire that has been out a long time: the ring and the sticks, and a kettle on a tripod over them.
  if (p.v !== 'cold' && p.v !== 'kettle') sc.flames.push({ x, y, up: 2, size: 0.85 });
  if (p.v === 'cold' || p.v === 'kettle') {
    line(sc, x - 7, y, x, y - 15, R.wood, 0.34, y, 1.2);
    line(sc, x + 7, y, x, y - 15, R.wood, 0.46, y, 1.2);
    for (let dy = 0; dy < 5; dy++) for (let dx = -3; dx <= 3; dx++) if (Math.abs(dx) < 3 || (dy > 0 && dy < 4)) sc.put(x + dx, y - 10 + dy, R.metal, dx < 0 ? 0.3 : 0.16, y);
    sc.put(x, y - 11, R.metal, 0.4, y);
    sc.put(x, y - 12, R.metal, 0.3, y);
    if (p.v === 'kettle') sc.flames.push({ x, y, up: 2, size: 0.7 });
    else for (let dx = -2; dx <= 2; dx++) sc.put(x + dx, y - 11, R.snow, 0.95, y);
  }
}

/** A loaded sledge, left where it stopped: runners, a lashed load with a cradle on top, and snow on all of it. */
function sledge(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let dx = -13; dx <= 13; dx++) {
    sc.put(x + dx, y, R.wood, 0.3, y);
    sc.put(x + dx, y - 1, R.wood, dx > 11 ? 0.3 : 0.5, y);
  }
  // The runner curls up at the front.
  for (let k = 0; k < 4; k++) sc.put(x + 13 + Math.min(k, 2), y - 1 - k, R.wood, 0.4, y);
  // A bier: one long, low load under a hide, roped down, and nothing else on it.
  if (p.v === 'bier') {
    for (let dy = 2; dy <= 6; dy++)
      for (let dx = -11; dx <= 10; dx++) {
        const top = dx < -8 ? 4 : dx > 7 ? 5 : dx > 4 ? 6 : 5;
        if (dy > top) continue;
        const rope = dx === -5 || dx === 1 || dx === 7;
        sc.put(x + dx, y - dy, rope ? R.thatch : R.leather, rope ? 0.6 : 0.28 + 0.25 * hash2(dx >> 1, dy, 63), y);
      }
    for (let dx = -10; dx <= 9; dx++) if (hash2(dx, 5, 64) > 0.45) sc.put(x + dx, y - (dx > 4 && dx < 8 ? 7 : 6), R.snow, 0.96, y);
    sc.blockRect(x - 13, y - 3, x + 14, y + 1);
    return;
  }
  for (let dy = 2; dy <= 9; dy++)
    for (let dx = -11; dx <= 9; dx++) {
      const top = 9 - (Math.abs(dx + 1) > 7 ? 3 : 0);
      if (dy > top) continue;
      const rope = dx === -6 || dx === 4;
      sc.put(x + dx, y - dy, rope ? R.thatch : dy > 5 ? R.cream : R.leather, rope ? 0.6 : 0.3 + 0.3 * hash2(dx >> 1, dy >> 1, 61) + (dx < -8 ? -0.1 : 0), y);
    }
  // The cradle, lashed on top, hood to the back.
  for (let dy = 10; dy <= 13; dy++) for (let dx = -6; dx <= 3; dx++) if (dy < 13 || dx < -2) sc.put(x + dx, y - dy, R.wood, dx < -2 ? 0.62 : 0.5 - 0.06 * (dy - 10), y);
  for (let dx = -12; dx <= 10; dx++) if (hash2(dx, 3, 62) > 0.25) sc.put(x + dx, y - (dx < -6 ? 14 : dx > 3 ? 10 : 12) + (dx < -6 && dx > -9 ? -0 : 0), R.snow, 0.96, y);
  for (let dx = -9; dx <= -3; dx++) sc.put(x + dx, y - 14, R.snow, 0.98, y);
  sc.blockRect(x - 13, y - 3, x + 14, y + 1);
}

/** A hole cut in ice for fishing, skinned over, with the rod still standing in it. */
function icehole(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let dy = -4; dy <= 4; dy++)
    for (let dx = -15; dx <= 15; dx++) {
      const d = Math.hypot(dx / 15, dy / 4);
      if (d >= 1 + (hash2(x + dx, y + dy, 65) - 0.5) * 0.3) continue;
      if (Math.hypot(dx / 6.5, dy / 2.4) < 1) sc.put(x + dx, y + dy, R.water, 0.02 + 0.14 * hash2(dx, dy, 66));
      else if (Math.hypot(dx / 8.5, dy / 3.3) < 1) sc.put(x + dx, y + dy, R.snow, 0.98);
      else sc.put(x + dx, y + dy, R.ice, 0.45 + 0.3 * hash2((x + dx) >> 1, y + dy, 67) - 0.2 * d);
    }
  // A hole new cut has no rod in it yet; one left a while has skinned over, white.
  if (p.v === 'skin') for (let dy = -2; dy <= 2; dy++) for (let dx = -6; dx <= 6; dx++) if (Math.hypot(dx / 6.5, dy / 2.4) < 1) sc.put(x + dx, y + dy, R.ice, 0.78 + 0.12 * hash2(dx, dy, 68));
  if (p.v) return;
  // The rod, wedged upright with a stone, and the line going down.
  line(sc, x + 9, y + 2, x + 3, y - 22, R.wood, 0.4, y + 3, 1.4);
  for (let k = 0; k < 21; k++) sc.put(x + 2, y - 21 + k, R.cream, 0.8, y + 3);
  for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 4; dx++) sc.put(x + 8 + dx, y + 1 + dy, R.rock, 0.5 - 0.1 * dx, y + 3);
}

/** A snare set across a hare's run: a peg, and a loop of wire at the height of a hare's head; with `hare`, a hare in it. */
function snare(sc: Scene, p: P): void {
  const { x, y } = p;
  line(sc, x - 5, y + 1, x - 5, y - 8, R.wood, 0.42, y + 2, 1.4);
  for (let k = 0; k < 16; k++) {
    const t = (k / 16) * Math.PI * 2;
    sc.put(Math.round(x + Math.cos(t) * 3.2), Math.round(y - 4 + Math.sin(t) * 2.6), R.metal, 0.7, y + 2);
  }
  line(sc, x - 5, y - 6, x - 2, y - 5, R.metal, 0.6, y + 2, 1);
  if (p.v !== 'hare') return;
  // Stretched out on the snow where the wire took it, white on white but for the ear tips.
  for (let dy = -3; dy <= 1; dy++)
    for (let dx = -7; dx <= 7; dx++) if ((dx / 7) ** 2 + ((dy + 1) / 2.2) ** 2 < 1) sc.put(x + 3 + dx, y + dy, R.white, 0.62 - 0.08 * dy + 0.1 * hash2(dx, dy, 69), y + 2);
  line(sc, x - 3, y - 2, x - 8, y - 3, R.white, 0.55, y + 2, 1);
  sc.put(x - 8, y - 3, R.ink, 0, y + 2);
  sc.put(x - 7, y - 4, R.ink, 0, y + 2);
}

/** A small iron-bound box, its foot at x, y: shut, or (`open`) with its lid back, or (`broken`) in pieces. */
function box(sc: Scene, x: number, y: number, v: string | undefined, base: number): void {
  if (v === 'broken') {
    // Staves and a lid, thrown apart, and a band of iron.
    line(sc, x - 9, y - 1, x - 3, y - 3, R.wood, 0.42, base, 1.6);
    line(sc, x + 2, y, x + 9, y - 2, R.wood, 0.3, base, 1.6);
    line(sc, x - 2, y - 4, x + 3, y - 6, R.wood, 0.5, base, 1.4);
    line(sc, x - 6, y + 1, x + 5, y + 1, R.metal, 0.35, base, 1);
    return;
  }
  for (let dy = 0; dy < 6; dy++)
    for (let dx = -6; dx <= 6; dx++) sc.put(x + dx, y - dy, R.wood, (dx < 0 ? 0.42 : 0.28) + 0.06 * hash2(x + dx, y - dy, 31), base);
  for (const bx of [-4, 4]) for (let dy = 0; dy < 6; dy++) sc.put(x + bx, y - dy, R.metal, 0.3, base);
  if (v === 'open') {
    // The lid stands up behind it, and the inside is dark.
    for (let dy = 6; dy < 11; dy++) for (let dx = -6; dx <= 6; dx++) sc.put(x + dx, y - dy, R.wood, 0.2 + 0.05 * hash2(dx, dy, 32), base - 1);
    for (let dx = -5; dx <= 5; dx++) sc.put(x + dx, y - 6, R.ink, 0, base);
  } else {
    for (let dx = -6; dx <= 6; dx++) sc.put(x + dx, y - 6, R.wood, 0.55, base);
    sc.put(x, y - 3, R.metal, 0.6, base);
  }
}

/**
 * A box frozen into a hummock of grey ice, where meltwater ran over it in some thaw and set again.
 * `thawed`: thawed out and standing in slush; `open`: the same, opened; `broken`: burst, with the ice round it.
 */
function icebox(sc: Scene, p: P): void {
  const { x, y } = p;
  if (p.v === 'open' || p.v === 'broken' || p.v === 'thawed') {
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -15; dx <= 15; dx++) {
        const d = Math.hypot(dx / 15, dy / 3.5);
        if (d >= 1 + (hash2(x + dx, y + dy, 33) - 0.5) * 0.3) continue;
        sc.put(x + dx, y + dy, d < 0.7 ? R.water : R.ice, d < 0.7 ? 0.25 + 0.2 * hash2(dx, dy, 34) : 0.5 + 0.3 * hash2(dx, dy, 35));
      }
    if (p.v === 'broken') for (const [dx, dy] of [[-12, -1], [11, 0], [-8, 2], [7, -3]]) for (let k = 0; k < 3; k++) sc.put(x + dx + k, y + dy - (k >> 1), R.ice, 0.85, y + 2);
    box(sc, x, y, p.v === 'thawed' ? 'shut' : p.v, y + 2);
    return;
  }
  // The hummock, and the box a dark shape in the heart of it.
  for (let dy = -12; dy <= 2; dy++)
    for (let dx = -14; dx <= 14; dx++) {
      const top = -11 * Math.sqrt(Math.max(0, 1 - (dx / 14) ** 2)) + (hash2(x + dx, 5, 36) - 0.5) * 2;
      if (dy < top) continue;
      const inside = Math.abs(dx) <= 6 && dy <= 0 && dy > -7;
      const rim = dy - top < 1.3;
      // The box shows through the ice: wood and iron on every other pixel, ice on the rest.
      if (inside && hash2(x + dx, y + dy, 39) < (dy === -6 ? 0.85 : 0.6)) sc.put(x + dx, y + dy, Math.abs(dx) === 4 ? R.metal : R.wood, Math.abs(dx) === 4 ? 0.35 : dx < 0 ? 0.4 : 0.28, y + 2);
      else sc.put(x + dx, y + dy, R.ice, inside ? 0.45 : rim ? 0.95 : 0.55 + 0.25 * (dx < 0 ? 1 : 0.4) * (1 + dy / 12) + 0.1 * hash2(x + dx, y + dy, 38), y + 2);
    }
  // A glint on the iron of the lock, through the ice.
  sc.put(x, y - 3, R.metal, 0.5, y + 2);
  sc.put(x - 8, y - 7, R.snow, 1, y + 2);
  sc.put(x - 7, y - 8, R.snow, 1, y + 2);
  // It is drawn only while it is frozen in, so it is not in the way: nothing out of the ordinary
  // in a place may ever shut anybody into a corner of it.
}

/**
 * A spring frozen as it ran: a long grey tongue of ice, with a red stag in it to the shoulders,
 * head up and antlers clear of it. `free`: the ice broken open, the stag gone, slush and shards left.
 */
function icestag(sc: Scene, p: P): void {
  const { x, y } = p;
  const free = p.v === 'free';
  // The ice, wider than it is high, scored with claws.
  for (let dy = -9; dy <= 3; dy++)
    for (let dx = -22; dx <= 22; dx++) {
      const top = -8 * Math.sqrt(Math.max(0, 1 - (dx / 22) ** 2)) + (hash2(x + dx, 7, 41) - 0.5) * 1.6;
      if (dy < (free ? Math.max(top, -2) : top)) continue;
      const d = Math.hypot(dx / 22, dy / 4);
      if (free && d < 0.55) sc.put(x + dx, y + dy, R.water, 0.25 + 0.2 * hash2(dx, dy, 42), y + 2);
      else sc.put(x + dx, y + dy, R.ice, dy - top < 1.3 ? 0.95 : 0.5 + 0.25 * (dx < 0 ? 1 : 0.5) + 0.1 * hash2(x + dx, y + dy, 43), y + 2);
    }
  if (free) {
    for (const [dx, dy] of [[-18, -2], [16, -1], [-9, 2], [10, -3], [4, 2]]) for (let k = 0; k < 3; k++) sc.put(x + dx + k, y + dy - (k >> 1), R.ice, 0.9, y + 3);
    return;
  }
  // Claw marks across the face of it.
  for (const cx of [-17, -14, 12, 15]) for (let k = 0; k < 4; k++) sc.put(x + cx + (k >> 1), y - 3 + k, R.ice, 0.25, y + 3);
  // The stag: its back a dark line under the ice, and its neck and head up out of it.
  for (let dx = -8; dx <= 6; dx++) if (hash2(x + dx, y, 44) < 0.7) sc.put(x + dx, y - 5, R.wood, 0.45, y + 3);
  for (let k = 0; k < 9; k++) for (let w = 0; w < 3; w++) sc.put(x + 5 + (k >> 2) + w, y - 7 - k, R.wood, w === 0 ? 0.55 : 0.38, y + 3);
  // The head, turned toward the gap, and an eye.
  for (let dx = 0; dx < 6; dx++) for (let dy = 0; dy < 3; dy++) sc.put(x + 7 + dx, y - 17 + dy, R.wood, dy === 0 ? 0.6 : 0.42, y + 3);
  sc.put(x + 9, y - 17, R.ink, 0, y + 4);
  // Antlers.
  line(sc, x + 8, y - 17, x + 4, y - 27, R.cream, 0.4, y + 3, 1);
  line(sc, x + 6, y - 22, x + 1, y - 24, R.cream, 0.4, y + 3, 1);
  line(sc, x + 10, y - 17, x + 13, y - 27, R.cream, 0.5, y + 3, 1);
  line(sc, x + 12, y - 23, x + 17, y - 25, R.cream, 0.5, y + 3, 1);
  // Frost on the shoulders.
  sc.put(x + 5, y - 8, R.snow, 1, y + 3);
  sc.put(x + 6, y - 9, R.snow, 1, y + 3);
  sc.blockEllipse(x, y - 1, 20, 3.5);
}

/**
 * A cart gone over on its side, one wheel in the air, its load spilled: stove-in barrels and
 * silver fish frozen in heaps across the snow.
 */
function cart(sc: Scene, p: P): void {
  const { x, y } = p;
  // The fish, a long spill of silver.
  for (let k = 0; k < 70; k++) {
    const fx = x - 30 + Math.floor(hash2(k, 3, 51) * 46);
    const fy = y - 1 + Math.floor(hash2(k, 4, 52) * 6);
    sc.put(fx, fy, R.metal, 0.6 + 0.35 * hash2(k, 5, 53), fy);
    sc.put(fx + 1, fy, R.metal, 0.45, fy);
  }
  // The bed of the cart, on its side: planks seen from below.
  for (let dy = 0; dy < 16; dy++)
    for (let dx = 0; dx < 30; dx++) sc.put(x + dx, y - 16 + dy, R.wood, (dx % 6 === 0 ? 0.18 : 0.38) + 0.06 * hash2(dx, dy, 54) + (dy === 0 ? 0.2 : 0), y);
  for (let dx = 0; dx < 30; dx++) sc.put(x + dx, y - 17, R.snow, 0.95, y);
  // The wheel that is up, and the axle.
  for (let a = 0; a < 32; a++) {
    const t = (a / 32) * Math.PI * 2;
    sc.put(Math.round(x + 15 + Math.cos(t) * 7), Math.round(y - 23 + Math.sin(t) * 5), R.wood, 0.5, y);
  }
  line(sc, x + 8, y - 23, x + 22, y - 23, R.wood, 0.4, y, 1);
  line(sc, x + 15, y - 28, x + 15, y - 18, R.wood, 0.4, y, 1);
  // Letters along the side, once red.
  for (let dx = 4; dx < 26; dx += 2) sc.put(x + dx, y - 8, R.red, 0.3, y);
  sc.blockRect(x, y - 6, x + 30, y + 1);
}

/**
 * A pine with a bundle of hide hung high on one bough, on a cord, out of the reach of wolves.
 * `down`: the bundle gone and the cord hanging; `felled`: the tree cut down, and only a stump
 * left, with the trunk along the snow beside it.
 */
function hungpine(sc: Scene, p: P): void {
  const { x, y } = p;
  const h = p.h ?? 78;
  const seed = p.seed ?? 3;
  if (p.v === 'felled') {
    for (let dy = 0; dy < 5; dy++) for (let dx = -3; dx <= 3; dx++) sc.put(x + dx, y - dy, R.wood, dy === 4 ? 0.7 : dx < 0 ? 0.45 : 0.25, y);
    // The trunk, lying where it fell, with a few green boughs still on it and snow along its top.
    for (let k = 0; k < 44; k++) {
      sc.put(x + 6 + k, y + 3 - Math.round(k * 0.06), R.wood, 0.3, y + 4);
      sc.put(x + 6 + k, y + 2 - Math.round(k * 0.06), k % 7 < 3 ? R.snow : R.wood, k % 7 < 3 ? 0.9 : 0.42, y + 4);
      if (k > 20 && k % 5 === 0) line(sc, x + 6 + k, y + 2, x + 9 + k, y - 2, R.pine, 0.3, y + 4, 1.4);
    }
    sc.blockEllipse(x, y - 1, 4, 2);
    return;
  }
  PROPS.pine.draw(sc, { t: 'pine', x, y, h, seed }, { kind: 'outdoor' } as never);
  const bx = x + Math.round(h * 0.16);
  const by = y - Math.round(h * 0.62);
  const low = y - Math.round(h * (p.v === 'down' ? 0.52 : 0.4));
  for (let py = by; py < low; py++) sc.put(bx, py, R.cream, 0.55, y);
  if (p.v === 'down') return;
  // The bundle: oiled hide, roped round, with a little roof of snow on it.
  for (let dy = -4; dy <= 4; dy++)
    for (let dx = -3; dx <= 3; dx++) {
      if ((dx / 3.4) ** 2 + (dy / 4.6) ** 2 >= 1) continue;
      const roofed = dy < -2;
      sc.put(bx + dx, low + 4 + dy, roofed ? R.snow : R.leather, roofed ? 0.95 : (dx < 0 ? 0.5 : 0.3) + (dy === 1 ? -0.15 : 0), y);
    }
}

/**
 * Something lying under the ice of a mere: a box lashed to a broken sledge. `under`: a dark shape
 * seen through the ice; `up`: the ice broken open over it and the box afloat in black water;
 * `held`: frozen fast at the top of new white ice; `gone`: a scar of new ice where it was.
 */
function sunken(sc: Scene, p: P): void {
  const { x, y } = p;
  const v = p.v ?? 'under';
  if (v === 'under') {
    // Seen through the ice: the load, square and dark, and the long runner of the sledge beside it,
    // curled up at its front. The edges go soft, the way things do under water.
    const dark = (px: number, py: number, depth: number): void => {
      if (hash2(px, py, 41) < depth) sc.put(px, py, R.water, 0.18 + 0.12 * hash2(px, py, 42));
    };
    for (let dy = -4; dy <= 2; dy++) for (let dx = -8; dx <= 6; dx++) dark(x + dx, y + dy, Math.abs(dx) > 6 || dy < -3 || dy > 1 ? 0.45 : 0.92);
    for (let dx = -14; dx <= 12; dx++) dark(x + dx, y + 4, 0.75);
    for (let k = 0; k < 3; k++) dark(x + 13 + k, y + 3 - k, 0.8);
    return;
  }
  const rx = v === 'up' ? 15 : 13;
  for (let dy = -5; dy <= 5; dy++)
    for (let dx = -rx - 4; dx <= rx + 4; dx++) {
      const d = Math.hypot(dx / rx, dy / 4.5);
      if (d >= 1.2 + (hash2(x + dx, y + dy, 43) - 0.5) * 0.3) continue;
      if (v === 'up') sc.put(x + dx, y + dy, d < 1 ? R.water : R.ice, d < 1 ? 0.04 + 0.12 * hash2(dx, dy, 44) : 0.85 + 0.15 * hash2(dx, dy, 45));
      else sc.put(x + dx, y + dy, R.ice, 0.82 + 0.15 * hash2((x + dx) >> 1, y + dy, 46) - (hash2(dx, dy, 47) > 0.93 ? 0.4 : 0));
    }
  // Plates of broken ice, tipped up round the hole.
  if (v === 'up') for (const [dx, dy] of [[-14, -2], [12, -3], [-9, 4], [10, 3]]) for (let k = 0; k < 4; k++) sc.put(x + dx + k, y + dy - (k >> 1), R.snow, 0.95, y + 5);
  if (v === 'up' || v === 'held') box(sc, x + 1, y + 1, 'shut', y + 3);
}

/** A long hump of drifted snow with something asleep under it: a breathing-hole on top, and a little steam. */
function hump(sc: Scene, p: P): void {
  const { x, y } = p;
  // A bear's ('bear') is longer, and lit from the left, so that its far side shows blue against the snow behind it.
  const bear = p.v === 'bear';
  const rx = bear ? 26 : 20;
  const ht = bear ? 11 : 10;
  for (let dy = -ht - 1; dy <= 0; dy++)
    for (let dx = -rx; dx <= rx; dx++) {
      const top = -ht * Math.sqrt(Math.max(0, 1 - (dx / rx) ** 2)) * (0.86 + 0.14 * Math.cos(dx * (bear ? 0.25 : 0.3)));
      if (dy < top) continue;
      const edge = dy - top < 1.2;
      const shade = bear
        ? edge ? (dx < 8 ? 1 : 0.78) : dy >= -1 ? 0.5 : 0.84 - 0.42 * clamp((dx + 10) / 30) - 0.18 * clamp((dy + 5) / 5) + 0.05 * hash2(x + dx, y + dy, 71)
        : edge ? 1 : 0.9 - 0.34 * clamp((dx + 6) / 26) - 0.02 * dy + 0.05 * hash2(x + dx, y + dy, 71);
      sc.put(x + dx, y + dy, R.snow, shade, y);
    }
  // The hole, rimmed with frost, and what comes out of it.
  for (let dx = -1; dx <= 1; dx++) sc.put(x - 3 + dx, y - 9, R.rock, 0.05, y);
  sc.put(x - 5, y - 9, R.ice, 1, y);
  sc.put(x - 1, y - 9, R.ice, 1, y);
  for (let k = 0; k < 7; k++) if (k % 2 === 0) sc.put(x - 3 + (k > 3 ? 1 : 0), y - 11 - k, R.rock, 0.86, y);
  sc.blockEllipse(x, y - 1, rx - 1, 4);
}

/**
 * A post driven into the snow, with something hung on it. v: 'skates' is a pair of bone skates on
 * their thongs; v: 'horn' is a tarred ferry-post with an iron mooring ring and a horn on a cord.
 */
function post(sc: Scene, p: P): void {
  const { x, y } = p;
  const tall = p.v === 'horn' ? 34 : 24;
  const tar = p.v === 'horn';
  // The ferry-post is as thick as a man.
  const half = tar ? 3 : 1;
  for (let py = y - tall; py < y; py++)
    for (let dx = -half; dx <= half; dx++) sc.put(x + dx, py, R.wood, (tar ? 0.08 : 0.3) + (dx < 0 ? 0.18 : 0) + 0.06 * hash2(dx, py, 63), y);
  for (let dx = -half; dx <= half; dx++) sc.put(x + dx, y - tall - 1, R.snow, 0.97, y);
  if (p.v === 'skates') {
    // Two skates hanging blade-down on their thongs from one nail, one either side of the stake.
    sc.put(x, y - 20, R.metal, 0.7, y);
    for (const side of [-1, 1]) {
      const x0 = x + side * 2;
      const x1 = x + side * 9;
      line(sc, x, y - 20, x0 + side, y - 13, R.leather, 0.3, y, 1);
      line(sc, x, y - 20, x1, y - 13, R.leather, 0.3, y, 1);
      for (let k = 0; k <= 7; k++) {
        const px = x0 + side * k;
        sc.put(px, y - 12, R.cream, 0.8 - 0.04 * k, y);
        sc.put(px, y - 11, R.cream, 0.42, y);
      }
      // The toe turns up.
      sc.put(x1 + side, y - 13, R.cream, 0.7, y);
    }
  } else if (tar) {
    // The mooring ring, low down, and the horn hung on a cord near the top.
    for (let a = 0; a < 10; a++) sc.put(Math.round(x + 5 + Math.cos((a / 10) * Math.PI * 2) * 2.2), Math.round(y - 9 + Math.sin((a / 10) * Math.PI * 2) * 2.2), R.metal, 0.4, y);
    line(sc, x + 3, y - 28, x + 6, y - 19, R.thatch, 0.6, y, 1);
    // The horn: wide at the mouth, curling up to a dark tip.
    for (let k = 0; k < 11; k++) {
      const hx = x + 4 + k;
      const hy = y - 18 - Math.round(Math.sin((k / 10) * Math.PI * 0.75) * 4);
      const thick = k < 4 ? 3 : k < 8 ? 2 : 1;
      for (let j = 0; j < thick; j++) sc.put(hx, hy + j - (k < 4 ? 1 : 0), k > 8 ? R.wood : R.cream, k > 8 ? 0.15 : j === 0 ? 0.62 : 0.36, y);
    }
  }
  sc.blockEllipse(x, y - 1, half + 2, 2);
}

/** A domed bread oven of fired clay, its mouth to the front. With v: 'lit', there is fire in it. */
function oven(sc: Scene, p: P): void {
  const { x, y } = p;
  const lit = p.v === 'lit';
  for (let dy = -17; dy <= 0; dy++)
    for (let dx = -15; dx <= 15; dx++) {
      const top = -17 * Math.sqrt(Math.max(0, 1 - (dx / 15) ** 2));
      if (dy < top) continue;
      const nx = dx / 15;
      // The mouth: a low arch on the front, a little to the left.
      const m = Math.hypot((dx + 3) / 6, (dy + 2) / 8);
      if (dy > -8 && m < 1) {
        if (lit && dy > -4) sc.put(x + dx, y + dy, R.fire, 0.35 + 0.4 * hash2(dx, dy, 68), y);
        else sc.put(x + dx, y + dy, R.ink, 0, y);
        continue;
      }
      if (m < 1.25 && dy > -10) sc.put(x + dx, y + dy, R.stone, 0.62 - 0.2 * nx, y);
      else if (dy - top < 2.2 && nx < 0.6) sc.put(x + dx, y + dy, R.snow, nx < 0.1 ? 0.97 : 0.75, y);
      else sc.put(x + dx, y + dy, R.earth, 0.66 - 0.36 * nx + 0.1 * (vnoise((x + dx) * 0.4, (y + dy) * 0.4, 69) - 0.5) - (dy > -2 ? 0.12 : 0), y);
    }
  if (lit) sc.flames.push({ x: x - 3, y: y - 1, up: 1, size: 0.45 });
  sc.blockEllipse(x, y - 1, 14, 3.5);
}

/** A square tower, broken at the top; `v: 'whole'` is one that is not, with its roof on. */
function tower(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 50;
  const h = p.h ?? 112;
  const seed = p.seed ?? 5;
  const hw = w / 2;
  const whole = p.v === 'whole';
  for (let px = Math.floor(x - hw); px <= x + hw; px++) {
    const nx = (px - x) / hw;
    const top = whole ? y - h : y - h + (vnoise(px * 0.16, 1, seed) - 0.3) * 16 + (nx > 0 ? 26 * nx * nx : 0);
    for (let py = Math.floor(top); py < y - 3 * nx * nx; py++) {
      const row = Math.floor(py / 7);
      const off = row & 1 ? 6 : 0;
      const joint = ((py % 7) + 7) % 7 === 0 || (px + off) % 12 === 0;
      let s = 0.64 - 0.3 * nx - 0.12 * nx * nx + (hash2(Math.floor((px + off) / 12), row, seed) - 0.5) * 0.16 + (fbm(px * 0.2, py * 0.2, seed + 1, 2) - 0.5) * 0.14;
      if (joint) s *= 0.6;
      if (py - top < 2.2) sc.put(px, py, R.snow, nx < 0.3 ? 0.97 : 0.7, y);
      else sc.put(px, py, R.rock, s, y);
    }
  }
  if (whole) {
    // The roof: four sides to a point, most of its snow gone, over an eave that stands out from the wall.
    const rise = Math.round(w * 0.8);
    for (let k = 0; k < rise; k++) {
      const half = (hw + 3) * (1 - k / rise);
      for (let px = Math.round(x - half); px <= Math.round(x + half); px++) {
        const bare = hash2(px >> 1, k >> 1, seed + 5) < 0.55 - 0.3 * (k / rise);
        sc.put(px, y - h - 1 - k, bare ? R.rock : R.snow, bare ? (px > x ? 0.24 : 0.4) : px > x ? 0.7 : 0.94, y);
      }
    }
    for (let px = Math.round(x - hw - 3); px <= x + hw + 3; px++) sc.put(px, y - h, R.rock, 0.14, y);
  }
  // Doorway and arrow slits
  for (let py = y - 26; py < y - 1; py++)
    for (let px = x - 7; px <= x + 7; px++) {
      const arch = py < y - 19 ? Math.hypot(px - x, py - (y - 19)) : Math.abs(px - x);
      if (arch < 7) sc.put(px, py, R.ink, 0, y);
      else if (arch < 8.5) sc.put(px, py, R.rock, 0.82, y);
    }
  for (const [sx, sy] of whole ? [[-1, h - 6], [-1, h - 26]] : [[-9, 62], [8, 84], [-3, 46]])
    for (let k = 0; k < 8; k++) {
      sc.put(x + sx, y - sy + k, R.ink, 0, y);
      sc.put(x + sx + 1, y - sy + k, R.ink, 0, y);
    }
  sc.blockEllipse(x, y - 3, hw + 2, 5);
}

function haystack(sc: Scene, p: P): void {
  const { x, y } = p;
  const r = p.r ?? 14;
  for (let py = Math.floor(y - r * 1.1); py < y; py++)
    for (let px = x - r; px <= x + r; px++) {
      const nx = (px - x) / r;
      const ny = (py - y) / (r * 1.1);
      if (nx * nx + ny * ny > 1) continue;
      if (ny < -0.62 + 0.2 * vnoise(px * 0.3, 2, 91) - 0.1 * nx) sc.put(px, py, R.snow, nx < 0.2 ? 0.96 : 0.66, y);
      else sc.put(px, py, R.thatch, 0.62 - 0.32 * nx + 0.3 * (vnoise(px * 0.9, py * 0.15, 92) - 0.5), y);
    }
  sc.blockEllipse(x, y - 1, r * 0.95, 3.5);
}

function sheep(sc: Scene, p: P): void {
  const { x, y } = p;
  const dir = (p.seed ?? 0) & 1 ? -1 : 1;
  for (const lx of [-5, -3, 3, 5]) for (let k = 1; k <= 4; k++) sc.put(x + lx, y - k, R.fur, 0.15, y);
  for (let py = y - 13; py <= y - 3; py++)
    for (let px = x - 9; px <= x + 9; px++) {
      const nx = (px - x) / 8;
      const ny = (py - (y - 8)) / 4.8;
      const d = nx * nx + ny * ny + (hash2(px, py, 93) - 0.5) * 0.3;
      if (d < 1) sc.put(px, py, R.white, 0.8 - 0.25 * nx - 0.3 * ny + 0.15 * (hash2(px >> 1, py >> 1, 94) - 0.5), y);
    }
  for (let py = y - 13; py <= y - 8; py++)
    for (let px = -3; px <= 2; px++)
      if ((px / 3) ** 2 + ((py - (y - 10.5)) / 2.8) ** 2 < 1) sc.put(x + dir * 9 + px, py, R.fur, px < 0 ? 0.3 : 0.18, y);
  // v: 'shorn' has had the wool off: thin, and pink through what is left.
  if (p.v === 'shorn')
    for (let py = y - 13; py <= y - 3; py++)
      for (let px = x - 9; px <= x + 9; px++) {
        const i = py * PW + px;
        if (px < 0 || px >= PW || sc.pri[i] !== y || sc.ramp[i] !== R.white) continue;
        if (py > y - 5 || py < y - 10) sc.put(px, py, R.cream, 0.25, y);
        else sc.put(px, py, R.cream, 0.8 - 0.05 * (py - y + 10), y);
      }
  sc.blockEllipse(x, y - 1, 9, 2.5);
}

function barrel(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let py = y - 16; py < y; py++) {
    const t = (y - py) / 16;
    const hw = 6 + 1.6 * Math.sin(t * Math.PI);
    for (let px = Math.floor(x - hw); px <= x + hw; px++) {
      const nx = (px - x) / hw;
      const band = py === y - 13 || py === y - 4;
      if (py < y - 14) sc.put(px, py, R.wood, 0.72 - 0.1 * nx, y);
      else if (band) sc.put(px, py, R.metal, 0.5 - 0.3 * nx, y);
      else sc.put(px, py, R.wood, 0.5 - 0.3 * nx - ((px - x + 20) % 3 === 0 ? 0.14 : 0), y);
    }
  }
  sc.blockEllipse(x, y - 1, 8, 2.5);
}

/** Something wooden, broken up: staves and rails lying every way. */
function splinters(sc: Scene, p: P): void {
  const { x, y } = p;
  for (const [dx, dy, ex, ey, s] of [[-9, -1, 5, -4, 0.5], [-5, 1, 9, 0, 0.66], [-2, -5, 6, 1, 0.42], [-8, -4, -1, 1, 0.6], [2, -3, 11, -5, 0.5]] as const) line(sc, x + dx, y + dy, x + ex, y + ey, R.wood, s, y, 1.8);
}

/** Crockery, trodden small. */
function sherds(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let k = 0; k < 16; k++) {
    const px = Math.round(x - 11 + 22 * hash2(k, 3, 611));
    const py = Math.round(y - 4 + 6 * hash2(k, 5, 612));
    sc.put(px, py, R.leather, 0.45 + 0.3 * hash2(k, 7, 613), y);
    if (k % 3) sc.put(px + 1, py, R.leather, 0.35, y);
  }
}

/** A heap of snow that was something. */
function heap(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let py = y - 6; py < y; py++) for (let px = x - 9; px <= x + 9; px++) if (((px - x) / 9) ** 2 + ((y - py) / 6) ** 2 < 0.8 + 0.4 * hash2(px, py, 614)) sc.put(px, py, R.snow, 0.9 - 0.02 * (px - x), y);
}

/** An anvil on its block. `w` makes a bigger one; `ramp` makes it of something other than iron. */
function anvil(sc: Scene, p: P): void {
  const { x, y } = p;
  const k = (p.w ?? 18) / 18;
  const body = p.ramp && isRamp(p.ramp) ? R[p.ramp] : R.metal;
  const base = p.ramp ? R.stone : R.wood;
  const mid = Math.floor(y - 8 * k);
  for (let py = mid; py < y; py++) for (let px = Math.floor(x - 6 * k); px <= x + 6 * k; px++) sc.put(px, py, base, py === mid ? 0.72 : 0.46 - (0.03 * (px - x)) / k, y);
  for (let py = Math.floor(y - 16 * k); py < mid; py++)
    for (let px = Math.floor(x - 9 * k); px <= x + 8 * k; px++) {
      const row = (py - (y - 16 * k)) / k;
      const dx = (px - x) / k;
      const ok = row < 3 ? dx > -9 + (2 - row) * 2 : row < 6 ? Math.abs(dx) < 3 : Math.abs(dx) < 6;
      if (ok) sc.put(px, py, body, row < 1 ? 0.85 : 0.4 - 0.03 * dx, y);
    }
  sc.blockEllipse(x, y - 1, 9 * k, 2.5 * k);
}

function signpost(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let py = y - 22; py < y; py++) {
    sc.put(x, py, R.wood, 0.55, y);
    sc.put(x + 1, py, R.wood, 0.3, y);
  }
  for (let py = y - 21; py < y - 13; py++)
    for (let px = x - 9; px <= x + 10; px++) {
      const edge = py === y - 21 || py === y - 14 || px === x - 9 || px === x + 10;
      const mark = (py === y - 18 || py === y - 16) && px > x - 6 && px < x + 7 && hash2(px, py, 95) > 0.3;
      sc.put(px, py, R.wood, edge ? 0.3 : mark ? 0.15 : 0.7, y);
    }
  for (let px = x - 9; px <= x + 10; px++) sc.put(px, y - 22, R.snow, 0.97, y);
  sc.blockEllipse(x, y - 1, 3, 2);
}

/** Planks across a river. x is the centre line, y the middle of the water, h the length. */
function bridge(sc: Scene, p: P): void {
  const { x, y } = p;
  const span = p.h ?? 40;
  const y0 = Math.round(y - span / 2);
  const y1 = Math.round(y + span / 2);
  for (let py = y0; py <= y1; py++)
    for (let px = x - 13; px <= x + 13; px++) {
      const rail = Math.abs(px - x) === 13;
      sc.put(px, py, R.wood, rail ? 0.22 : (py - y0) % 4 === 0 ? 0.2 : 0.56 + (vnoise(px * 0.5, Math.floor((py - y0) / 4) * 7, 96) - 0.5) * 0.2);
    }
  for (const cx of [x - 13, x + 13])
    for (const cy of [y0 + 2, y1]) {
      for (let k = 0; k < 10; k++) {
        sc.put(cx, cy - k, R.wood, 0.5, cy);
        sc.put(cx + 1, cy - k, R.wood, 0.28, cy);
      }
      sc.put(cx, cy - 10, R.snow, 0.98, cy);
      sc.put(cx + 1, cy - 10, R.snow, 0.9, cy);
    }
  sc.unblockRect(x - 10, y0 - 3, x + 11, y1 + 4);
}

// ---------------------------------------------------------------------------------------------
// Indoors. For anything against the back wall, y is the floor line.

function hearth(sc: Scene, p: P): void {
  const { x, y } = p;
  const lit = p.lit === 1;
  for (let py = 0; py < y; py++)
    for (let px = x - 30; px <= x + 30; px++) {
      const ax = Math.abs(px - x);
      const mantle = py >= y - 48 && py < y - 43;
      const breast = py < y - 48 && ax <= 20;
      const surround = py >= y - 43 && ax <= 26;
      if (!mantle && !breast && !surround) continue;
      if (mantle) {
        sc.put(px, py, R.wood, py === y - 48 ? 0.85 : 0.5, y);
        continue;
      }
      if (surround && ax < 14 && py >= y - 27) {
        const ember = lit && py > y - 6 ? 0.25 + 0.3 * hash2(px, py, 97) : 0;
        if (ember) sc.put(px, py, R.fire, ember, y);
        else sc.put(px, py, py > y - 4 ? R.rock : R.ink, lit ? 0.25 : 0.38, y);
        continue;
      }
      const row = Math.floor(py / 8);
      const off = row & 1 ? 7 : 0;
      const joint = py % 8 === 0 || (px + off) % 14 === 0;
      let s = 0.56 + (hash2(Math.floor((px + off) / 14), row, 98) - 0.5) * 0.18 - 0.006 * (px - x) + (fbm(px * 0.2, py * 0.2, 99, 2) - 0.5) * 0.14;
      if (joint) s *= 0.55;
      if (breast) s *= 0.8;
      sc.put(px, py, R.rock, s, y);
    }
  line(sc, x - 8, y - 3, x + 8, y - 5, R.wood, lit ? 0.12 : 0.3, y, 2.4);
  line(sc, x + 8, y - 2, x - 6, y - 6, R.wood, lit ? 0.16 : 0.36, y, 2.4);
  if (lit) sc.flames.push({ x, y: y + 1, up: 4, size: 1.15 });
}

function table(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 50;
  const hw = w / 2;
  for (const lx of [-hw + 2, hw - 4]) for (let py = y - 9; py < y; py++) for (let k = 0; k < 3; k++) sc.put(x + lx + k, py, R.wood, 0.34 - 0.06 * k, y);
  for (let py = y - 18; py < y - 9; py++) {
    const skew = Math.round((y - 9 - py) * 0.5);
    for (let px = Math.floor(x - hw + skew); px <= x + hw + skew; px++)
      sc.put(px, py, R.wood, 0.72 + (vnoise(px * 0.15, py * 0.9, 101) - 0.5) * 0.14 - (py === y - 18 ? 0.2 : 0), y);
  }
  for (let py = y - 9; py < y - 6; py++) for (let px = Math.floor(x - hw); px <= x + hw; px++) sc.put(px, py, R.wood, py === y - 9 ? 0.5 : 0.36, y);
  // A mug and a candle stub
  for (let k = 0; k < 4; k++) {
    sc.put(x - 8, y - 16 - k, R.metal, 0.6, y);
    sc.put(x - 7, y - 16 - k, R.metal, 0.35, y);
  }
  for (let k = 0; k < 3; k++) sc.put(x + 9, y - 16 - k, R.cream, 0.9, y);
  sc.put(x + 9, y - 19, R.fire, 0.8, y);
  sc.blockRect(x - hw - 1, y - 6, x + hw + 2, y + 1);
}

/** A box bed seen from the side and a little above: headboard, pillow, a striped wool blanket. */
function bed(sc: Scene, p: P): void {
  const { x, y } = p;
  const cloth = p.ramp && isRamp(p.ramp) ? R[p.ramp] : R.red;
  const l = x - 24;
  const r = x + 24;
  const span = r - l;
  // legs
  for (const lx of [l + 1, r - 3]) for (let py = y - 4; py < y; py++) for (let k = 0; k < 3; k++) sc.put(lx + k, py, R.wood, 0.3 - 0.05 * k, y);
  // near side: mattress edge at the head, blanket hanging over the rest, then the rail
  for (let py = y - 13; py < y - 4; py++)
    for (let px = l; px <= r; px++) {
      const u = (px - l) / span;
      const k = py - (y - 13);
      if (py >= y - 6) sc.put(px, py, R.wood, py === y - 6 ? 0.66 : 0.42, y);
      else if (u < 0.3) sc.put(px, py, R.cream, k === 0 ? 0.9 : 0.62, y);
      else if (py === y - 7) sc.put(px, py, R.cream, 0.7, y);
      else sc.put(px, py, (px - l) % 9 < 2 ? R.cream : cloth, (px - l) % 9 < 2 ? 0.6 : 0.5 - 0.03 * k, y);
    }
  // top of the bed, leaning away from the viewer
  for (let py = y - 22; py < y - 13; py++) {
    const k = y - 13 - py;
    const skew = Math.round(k * 0.5);
    for (let px = l + skew; px <= r + skew; px++) {
      const u = (px - l - skew) / span;
      if (u < 0.3) {
        const pillow = u > 0.05 && u < 0.26 && k > 1 && k < 8;
        const edge = pillow && (u < 0.08 || u > 0.23 || k === 2 || k === 7);
        sc.put(px, py, pillow ? R.white : R.cream, pillow ? (edge ? 0.7 : 1) : 0.82, y);
      } else {
        const stripe = (px - l - skew) % 9 < 2;
        const fold = u < 0.34;
        sc.put(px, py, stripe ? R.cream : cloth, fold ? 0.5 : (stripe ? 0.9 : 0.78) - 0.004 * (px - x) - 0.012 * k, y);
      }
    }
  }
  // Somebody in it, under every fur there is: a head on the pillow, and the shape of a small body.
  if (p.v === 'sleeper') {
    const hx = l + 3 + Math.round(0.16 * span);
    const hy = y - 18;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        if ((dx / 3.2) ** 2 + (dy / 2.4) ** 2 > 1) continue;
        sc.put(hx + dx, hy + dy, dx < -1 || dy === -2 ? R.brown : R.skin, dx < -1 || dy === -2 ? 0.4 : 0.7 - 0.08 * dy, y);
      }
    for (let px = hx + 5; px < hx + 26; px++) {
      const t = (px - hx - 5) / 21;
      const lift = Math.round(2 * Math.sin(Math.PI * Math.min(1, t * 1.3)));
      for (let k = 0; k < lift; k++) sc.put(px + 1, hy - 1 - k, R.cream, 0.95, y);
    }
  }
  // headboard and footboard
  for (let py = y - 33; py < y; py++)
    for (let px = l - 4; px <= l; px++) {
      if (py < y - 31 && (px === l - 4 || px === l)) continue;
      sc.put(px, py, R.wood, px === l - 4 ? 0.74 : py % 6 === 0 ? 0.34 : 0.52, y);
    }
  for (let py = y - 19; py < y; py++) for (let px = r; px <= r + 4; px++) sc.put(px, py, R.wood, px === r ? 0.6 : py === y - 19 ? 0.7 : 0.38, y);
  sc.blockRect(x - 29, y - 6, x + 30, y + 1);
}

function shelf(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 40;
  const hw = w / 2;
  const SPINES = [R.red, R.blue, R.green, R.purple, R.cream, R.leather];
  for (let py = y - 50; py < y; py++)
    for (let px = Math.floor(x - hw); px <= x + hw; px++) {
      const frame = px < x - hw + 2 || px > x + hw - 2 || py < y - 48;
      const k = (y - py) % 16;
      if (frame || k < 2) {
        sc.put(px, py, R.wood, frame ? 0.36 : k === 1 ? 0.6 : 0.3, y);
        continue;
      }
      const book = Math.floor((px - (x - hw)) / 3);
      const tier = Math.floor((y - py) / 16);
      const tall = 7 + Math.floor(hash2(book, tier, 103) * 6);
      if (hash2(book, tier, 104) < 0.82 && k - 2 < tall) sc.put(px, py, SPINES[Math.floor(hash2(book, tier, 105) * SPINES.length)], (px - (x - hw)) % 3 === 0 ? 0.3 : 0.62, y);
      else sc.put(px, py, R.ink, 0, y);
    }
}

/** A serving counter: plank front, a thick top leaning away, and the innkeeper's wares on it. */
function counter(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 92;
  const hw = w / 2;
  const h = 24;
  const depth = 7;
  const top = y - h;
  for (let py = top; py < y; py++)
    for (let px = Math.floor(x - hw); px <= x + hw; px++) {
      const lx = px - Math.floor(x - hw);
      let s = 0.52 + (vnoise(px * 0.1, py * 0.6, 106) - 0.5) * 0.12;
      if (lx % 12 === 0) s = 0.22;
      if (py - top < 3) s = 0.26 + 0.05 * (py - top);
      if (py === top + 9 || py === y - 6) s = 0.34;
      if (py === top + 10 || py === y - 5) s = 0.66;
      if (py >= y - 2) s = 0.2;
      sc.put(px, py, R.wood, s, y);
    }
  for (let py = top - depth; py < top; py++) {
    const k = top - py;
    const skew = Math.round(k * 0.6);
    for (let px = Math.floor(x - hw - 2 + skew); px <= x + hw + 2 + skew; px++)
      sc.put(px, py, R.wood, 0.84 - 0.025 * k + (vnoise(px * 0.12, py * 0.9, 107) - 0.5) * 0.1, y);
  }
  for (let px = Math.floor(x - hw - 2); px <= x + hw + 2; px++) {
    sc.put(px, top, R.wood, 1, y);
    sc.put(px, top + 1, R.wood, 0.7, y);
  }
  // Wares standing on the counter: a mug, a green bottle, a red draught, a jug.
  const stand = top - 3;
  const block = (bx: number, bw: number, bh: number, ramp: number, shade: number): void => {
    for (let py = stand - bh; py < stand; py++)
      for (let px = bx; px < bx + bw; px++) sc.put(px, py, ramp, py === stand - bh ? shade + 0.25 : px === bx ? shade + 0.1 : px === bx + bw - 1 ? shade - 0.2 : shade, y);
  };
  const left = Math.floor(x - hw);
  block(left + 10, 5, 6, R.metal, 0.55);
  block(left + 26, 4, 7, R.green, 0.6);
  block(left + 27, 2, 10, R.green, 0.7);
  block(left + Math.round(w * 0.56), 4, 5, R.red, 0.7);
  block(left + Math.round(w * 0.56) + 1, 2, 7, R.cream, 0.7);
  block(left + w - 18, 6, 8, R.leather, 0.6);
  block(left + w - 16, 2, 10, R.leather, 0.5);
  sc.blockRect(x - hw - 1, y - 6, x + hw + 2, y + 1);
}

function throne(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let py = y - 40; py < y; py++)
    for (let px = x - 11; px <= x + 11; px++) {
      const ax = Math.abs(px - x);
      const back = py < y - 13 && ax <= 8;
      const seat = py >= y - 13 && py < y - 9;
      const arm = py >= y - 20 && py < y - 13 && ax >= 9;
      const leg = py >= y - 9 && ax >= 8;
      if (!back && !seat && !arm && !leg) continue;
      const carve = back && (ax + py) % 6 === 0 && py > y - 36;
      sc.put(px, py, R.wood, carve ? 0.75 : back ? 0.42 - 0.012 * (px - x) : seat ? 0.66 : 0.34, y);
    }
  for (const dx of [-8, 8]) for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) sc.put(x + dx - 1 + j, y - 43 + k, R.gold, k === 0 ? 0.95 : 0.6, y);
  sc.blockRect(x - 12, y - 5, x + 13, y + 1);
}

function doorway(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let py = y - 38; py < y; py++)
    for (let px = x - 12; px <= x + 12; px++) {
      const frame = Math.abs(px - x) > 9 || py < y - 35;
      const band = py === y - 28 || py === y - 27 || py === y - 9 || py === y - 8;
      if (frame) sc.put(px, py, R.wood, 0.74 - 0.01 * (px - x), y);
      else if (band) sc.put(px, py, R.metal, 0.36, y);
      else sc.put(px, py, R.wood, (px - x + 40) % 5 === 0 ? 0.1 : 0.28 + 0.05 * (((px - x + 40) / 5) & 1), y);
    }
  sc.put(x + 6, y - 17, R.metal, 0.85, y);
  sc.put(x + 6, y - 16, R.metal, 0.5, y);
  // Light under the door; and, in the winter, a little snow blown in across the threshold: the way out.
  for (let px = x - 9; px <= x + 9; px++) sc.put(px, y - 1, R.snow, 0.9, y);
  if (p.v !== 'dry') for (let dy = 0; dy < 4; dy++)
    for (let px = x - 9 + dy * 2; px <= x + 9 - dy * 2; px++) if (hash2(px, y + dy, 613) > 0.25 + dy * 0.15) sc.put(px, y + dy, R.snow, 0.78 - dy * 0.1, 0);
}

function banner(sc: Scene, p: P): void {
  const { x, y } = p;
  const ramp = p.ramp && isRamp(p.ramp) ? R[p.ramp] : R.red;
  for (let px = x - 9; px <= x + 9; px++) sc.put(px, y - 1, R.wood, 0.3);
  for (let py = y; py < y + 34; py++)
    for (let px = x - 7; px <= x + 7; px++) {
      const k = py - y;
      if (k > 27 && Math.abs(px - x) > 34 - k) continue;
      const emblem = Math.abs(px - x) + Math.abs(k - 13) < 5;
      sc.put(px, py, emblem ? R.gold : ramp, (emblem ? 0.8 : 0.62) - 0.03 * (px - x) + 0.06 * Math.sin(px * 0.9));
    }
}

function treasure(sc: Scene, p: P): void {
  const { x, y } = p;
  const r = p.r ?? 20;
  for (let py = Math.floor(y - r * 0.5); py < y; py++)
    for (let px = x - r; px <= x + r; px++) {
      const nx = (px - x) / r;
      const ny = (py - y) / (r * 0.5);
      if (nx * nx + ny * ny + (hash2(px, py, 107) - 0.5) * 0.3 > 1) continue;
      const spark = hash2(px, py, 108);
      sc.put(px, py, R.gold, spark > 0.93 ? 1 : 0.6 - 0.3 * nx - 0.25 * (ny + 0.5) + 0.3 * (spark - 0.5), y);
    }
  sc.blockEllipse(x, y - 1, r * 0.9, 3);
}

/** A rune on the wall or floor; it sits behind everything. */
function rune(sc: Scene, p: P): void {
  glyph(sc, p.x, p.y, p.v, (p.h ?? 16) / 8, p.lit === 0 ? R.ink : R.glow, 0.92, 0);
}

/** A dead tree: a bare trunk and a few crooked limbs carrying a line of snow. */
/** A waterfall down the face of a crag: frozen in ropes and pillars, or with v: 'run', let go again. */
function icefall(sc: Scene, p: P): void {
  if (sc.bare) return;
  const { x, y } = p;
  const [h, w, seed, run] = [p.h ?? 40, p.w ?? 14, p.seed ?? 1, p.v === 'run'];
  const [ropes, gaps] = [new Near(seed), new Near(seed + 1)];
  for (let up = 0; up < h; up++) {
    const t = up / h;
    // Narrow at the lip, and spread at the foot.
    const half = w * (0.3 + 0.5 * (1 - t) ** 1.6) + (gaps.at(up * 0.16, 3) - 0.5) * 5;
    for (let dx = -Math.ceil(half); dx <= half; dx++) {
      const r = ropes.at(dx * 0.62 + 20, up * 0.05);
      const edge = Math.abs(dx) / half;
      if (edge > 0.72 && r < 0.42) continue;
      if (run && r > 0.34) sc.put(x + dx, y - up, r > 0.6 ? R.snow : R.water, r > 0.6 ? 0.9 : 0.55 + 0.4 * r, y);
      else sc.put(x + dx, y - up, R.ice, clamp(0.16 + 0.95 * r - 0.16 * edge), y);
    }
  }
}

/** A pool of hot water in bare wet ground, moss round the edge, and the smoke of it going up. */
function hotspring(sc: Scene, p: P): void {
  if (sc.bare) return;
  const { x, y } = p;
  const seed = p.seed ?? 1;
  for (let dy = -13; dy <= 13; dy++)
    for (let dx = -44; dx <= 44; dx++) {
      const n = vnoise((x + dx) * 0.11, (y + dy) * 0.22, seed);
      const d = Math.hypot(dx / 25, dy / 7.5) * (0.8 + 0.4 * n);
      if (d < 0.86) sc.put(x + dx, y + dy, R.water, 0.45 + 0.5 * vnoise((x + dx) * 0.14, (y + dy) * 0.5, seed + 1), 0);
      else if (d < 1) sc.put(x + dx, y + dy, R.rock, 0.2 + 0.3 * n, 0);
      else if (d < 1.28) sc.put(x + dx, y + dy, R.green, 0.35 + 0.6 * hash2(dx, dy, seed), 0);
      else if (d < 1.56 && n > 0.36) sc.put(x + dx, y + dy, R.earth, 0.2 + 0.5 * n, 0);
    }
  for (let up = 0; up < 58; up++)
    for (let dx = -26; dx <= 26; dx++) {
      const wide = 7 + up * 0.3;
      const off = Math.abs(dx - Math.sin(up * 0.11 + seed) * (2 + up * 0.09)) / wide;
      if (off < 1 && fbm((x + dx) * 0.11, (y - up) * 0.09, seed + 2, 3) - 0.3 * off - up * 0.003 > 0.14 + 0.34 * hash2(dx, up, seed)) sc.put(x + dx, y - 3 - up, R.snow, 0.72 + 0.28 * hash2(dx, up, 4), 0);
    }
}

/** What stands close to at the foot of the picture where there are no trees: reeds in the ice, heather, or rock. All of it below where anybody walks. */
function fringe(sc: Scene, p: P, v: 'reeds' | 'heather' | 'outcrop'): void {
  if (sc.bare) return;
  const { x, y } = p;
  const [h, seed] = [p.h ?? 26, p.seed ?? 1];
  if (v === 'outcrop') {
    const w = 40;
    const grain = new NearFbm(seed + 2, 2);
    for (let px = Math.floor(x - w); px <= x + w; px++) {
      const tall = (h + 8) * (1 - Math.abs(px - x) / w) ** 0.6 * (0.7 + 0.5 * vnoise(px * 0.11, 1, seed));
      for (let py = Math.floor(y - tall); py < PH; py++) {
        const [d, n] = [py - (y - tall), grain.at(px * 0.2, py * 0.2)];
        sc.put(px, py, d < 2 + 3 * n ? R.snow : R.rock, d < 2 + 3 * n ? 0.9 : 0.2 + 0.4 * n + (px < x ? 0.12 : 0), 255);
      }
    }
    return;
  }
  for (let k = 0; k < (v === 'reeds' ? 34 : 60); k++) {
    const px = x + (hash2(k, 1, seed) - 0.5) * 84;
    const tall = v === 'reeds' ? h + 26 * hash2(k, 2, seed) : h * 0.4 + 12 * hash2(k, 2, seed);
    const lean = (hash2(k, 3, seed) - 0.4) * (v === 'reeds' ? 12 : 16);
    line(sc, px, y, px + lean, y - tall, v === 'reeds' ? R.thatch : k % 3 ? R.earth : R.wood, 0.3 + 0.5 * hash2(k, 4, seed), 255, 1);
    if (v === 'reeds' && k % 3 === 0) line(sc, px + lean, y - tall, px + lean, y - tall - 4, R.wood, 0.3, 255, 1.8);
    if (v === 'heather' && k % 4 === 0) line(sc, px + lean - 2, y - tall, px + lean + 2, y - tall, R.snow, 0.92, 255, 1);
  }
}

function deadtree(sc: Scene, p: P): void {
  const { x, y } = p;
  const h = p.h ?? 50;
  const seed = p.seed ?? 1;
  // With v: 'burnt', what a fire left: black, and short in the limb.
  const bark = p.v === 'burnt' ? R.ink : R.wood;
  const lean = (hash2(seed, 1, 5) - 0.5) * 0.28;
  const at = (t: number): number => x + lean * h * t + Math.sin(t * 5 + seed) * 1.2;
  for (let py = y - h; py < y; py++) {
    const t = (y - py) / h;
    const hw = (1 - t) * h * 0.045 + 0.7;
    const cx = at(t);
    for (let px = Math.floor(cx - hw); px <= cx + hw; px++) sc.put(px, py, bark, (px < cx ? 0.5 : 0.26) + 0.1 * hash2(px, py, seed), y);
  }
  const n = 4 + Math.floor(hash2(seed, 2, 5) * 3);
  for (let k = 0; k < n; k++) {
    const t = 0.34 + 0.56 * (k / n) + hash2(seed, 10 + k, 5) * 0.05;
    const side = (k + (seed & 1)) & 1 ? 1 : -1;
    const bx = at(t);
    const by = y - h * t;
    const len = (p.v === 'burnt' ? 0.6 : 1) * h * (0.36 - 0.24 * t) * (0.7 + hash2(seed, 20 + k, 5) * 0.6);
    const mx = bx + side * len * 0.55;
    const my = by - len * 0.18;
    const ex = bx + side * len;
    const ey = by - len * (0.5 + hash2(seed, 30 + k, 5) * 0.4);
    line(sc, bx, by, mx, my, bark, 0.3, y, 1.9);
    line(sc, mx, my, ex, ey, bark, 0.36, y, 1.2);
    line(sc, mx, my, mx + side * len * 0.18, my - len * 0.42, bark, 0.3, y, 1);
    line(sc, bx + side, by - 1.6, mx, my - 1.6, R.snow, 0.95, y, 1);
    // With v: 'ropes', something hangs from the bigger limbs.
    if (p.v === 'ropes' && len > 14) {
      const drop = 12 + hash2(seed, 40 + k, 5) * 16;
      line(sc, mx, my, mx, my + drop, R.cream, 0.55, y, 1);
      for (let a = 0; a < 8; a++) sc.put(Math.round(mx + Math.cos((a / 8) * Math.PI * 2) * 2), Math.round(my + drop + 3 + Math.sin((a / 8) * Math.PI * 2) * 3), R.cream, 0.5, y);
    }
  }
  // With v: 'lantern', a horn lantern hangs from a limb of its own, high up; 'lamplit' is the same, burning.
  if (p.v === 'lantern' || p.v === 'lamplit') {
    const bx = at(0.66);
    const by = Math.round(y - h * 0.66);
    const ex = Math.round(bx + 12);
    line(sc, bx, by, ex, by - 3, R.wood, 0.34, y, 1.6);
    line(sc, bx + 1, by - 1.6, ex, by - 4.6, R.snow, 0.95, y, 1);
    for (let k = 1; k <= 3; k++) sc.put(ex, by - 3 + k, R.metal, 0.3, y);
    const lit = p.v === 'lamplit';
    for (let dy = 0; dy < 6; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const frame = dy === 0 || dy === 5 || Math.abs(dx) === 2;
        sc.put(ex + dx, by + 1 + dy, frame ? R.metal : lit ? R.fire : R.cream, frame ? 0.35 : lit ? 0.75 + 0.2 * (dy === 3 ? 1 : 0) : 0.3, y);
      }
  }
  sc.blockEllipse(x, y - 1, Math.max(3, h * 0.05), 2.5);
}

/**
 * A great dead oak alone on a rise: a trunk as broad as a door, and limbs that spread wider than
 * a hall. h is its height, w the spread of its crown. v: 'ropes' hangs a dozen ropes from the
 * limbs, some with somebody in the loop and crows over the top; 'cut' leaves only the cut ends.
 */
function greatoak(sc: Scene, p: P): void {
  const { x, y } = p;
  const h = p.h ?? 110;
  const spread = p.w ?? 170;
  const seed = p.seed ?? 1;
  // The rise it stands on.
  for (let dy = -9; dy <= 0; dy++)
    for (let dx = -70; dx <= 70; dx++) {
      const top = -8 * Math.sqrt(Math.max(0, 1 - (dx / 70) ** 2));
      if (dy < top) continue;
      sc.put(x + dx, y + dy, R.snow, dy - top < 1.2 ? 1 : 0.92 - 0.3 * clamp((dx + 20) / 90) + 0.04 * hash2(x + dx, y + dy, seed + 3), y - 6);
    }
  const trunkH = h * 0.42;
  const fork = y - trunkH;
  const at = (py: number): number => x + Math.sin((y - py) * 0.09 + seed) * 1.5;
  for (let py = Math.floor(fork); py < y - 2; py++) {
    const t = (y - py) / trunkH;
    const hw = 7 + 5 * (1 - t) + (t < 0.14 ? 7 * (1 - t / 0.14) ** 2 : 0);
    const cx = at(py);
    for (let px = Math.floor(cx - hw); px <= cx + hw; px++) {
      const u = (px - cx) / hw;
      const furrow = hash2(Math.round(px * 0.7), py >> 2, seed) < 0.3 ? -0.12 : 0;
      sc.put(px, py, R.wood, 0.42 - 0.24 * u + furrow + 0.06 * hash2(px, py, seed + 1), y);
    }
  }
  // Limbs, forking as they go; where one runs out level, a rope can hang from it.
  const hangs: [number, number][] = [];
  const limb = (x0: number, y0: number, ang: number, len: number, thick: number, depth: number, k: number): void => {
    const bend = (hash2(seed, k, 41) - 0.5) * 0.5;
    const mx = x0 + Math.cos(ang) * len * 0.5;
    const my = y0 - Math.sin(ang) * len * 0.5;
    const ex = mx + Math.cos(ang + bend) * len * 0.5;
    const ey = my - Math.sin(ang + bend) * len * 0.5;
    line(sc, x0, y0, mx, my, R.wood, 0.3, y, thick);
    line(sc, mx, my, ex, ey, R.wood, 0.34, y, thick * 0.85);
    if (thick > 1.6 && Math.abs(Math.sin(ang + bend)) < 0.75) line(sc, mx, my - thick / 2, ex, ey - thick * 0.42, R.snow, 0.95, y, 1);
    if (depth > 0 && depth < 3 && Math.abs(Math.sin(ang)) < 0.7) hangs.push([Math.round(mx), Math.round(my)]);
    if (depth >= 3 || thick < 1.1) return;
    const n = depth === 0 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const turn = (i - (n - 1) / 2) * 0.7 + (hash2(seed, k * 7 + i, 42) - 0.5) * 0.4;
      // Branches turn up, as an oak's do, but never back past the vertical.
      let a = ang + turn * (depth === 0 ? 0.8 : 1);
      a = a + (Math.PI / 2 - a) * 0.12;
      limb(ex, ey, a, len * (0.55 + 0.15 * hash2(seed, k * 7 + i, 43)), thick * 0.6, depth + 1, k * 7 + i + 1);
    }
  };
  const reach = spread / 2;
  const limbs: [number, number, number][] = [
    [Math.PI * 0.93, reach * 0.62, 6],
    [Math.PI * 0.78, reach * 0.56, 5.5],
    [Math.PI * 0.55, h * 0.36, 5],
    [Math.PI * 0.3, reach * 0.58, 5.5],
    [Math.PI * 0.08, reach * 0.62, 6],
  ];
  limbs.forEach(([a, len, th], k) => limb(at(fork) + Math.cos(a) * 4, fork + 2 + (k === 0 || k === 4 ? 6 : 0), a, len, th, 0, 100 + k));
  if (p.v === 'ropes' || p.v === 'cut') {
    // A dozen ropes and more, from the level limbs, spread across the tree.
    hangs.sort((a, b) => a[0] - b[0]);
    const step = Math.max(1, hangs.length / 14);
    for (let f = 0; f < hangs.length; f += step) {
      const [rx, ry] = hangs[Math.floor(f)];
      const k = Math.floor(f);
      if (p.v === 'cut') {
        line(sc, rx, ry, rx, ry + 3 + hash2(seed, k, 44) * 4, R.cream, 0.45, y, 1);
        continue;
      }
      const drop = 10 + Math.round(hash2(seed, k, 45) * 14);
      line(sc, rx, ry, rx, ry + drop, R.cream, 0.5, y, 1);
      if (hash2(seed, k, 46) < 0.4) {
        // Somebody in it, with their back to you: a dark shape, nothing more.
        const top = ry + drop;
        for (let dy = 0; dy < 12; dy++)
          for (let dx = -2; dx <= 2; dx++) {
            const w = dy < 3 ? 1 : dy < 9 ? 2 : dx === 0 ? -1 : 1;
            if (Math.abs(dx) > w || (dy >= 9 && dx === 0)) continue;
            sc.put(rx + dx, top + 1 + dy, dy < 3 ? R.brown : R.leather, 0.12 + 0.06 * (dx < 0 ? 1 : 0), y);
          }
      } else for (let a = 0; a < 8; a++) sc.put(Math.round(rx + Math.cos((a / 8) * Math.PI * 2) * 2), Math.round(ry + drop + 3 + Math.sin((a / 8) * Math.PI * 2) * 3), R.cream, 0.5, y);
    }
  }
  if (p.v === 'ropes') {
    // Crows, going round the top of it.
    for (let k = 0; k < 7; k++) {
      const cx = Math.round(x + (hash2(seed, k, 47) - 0.5) * spread * 0.8);
      const cy = Math.round(y - h - 4 + hash2(seed, k, 48) * 18);
      for (const [dx, dy] of [[-2, -1], [-1, 0], [0, 0], [1, 0], [2, -1]]) sc.put(cx + dx, cy + dy, R.ink, 0, y);
    }
  }
  sc.blockEllipse(x, y - 1, 14, 3.5);
}

/** A dolmen: two uprights and a capstone, big enough to walk under. */
function dolmen(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 64;
  const h = p.h ?? 44;
  const seed = p.seed ?? 1;
  const rock = (px: number, py: number, nx: number, base: number): void =>
    sc.put(px, py, R.rock, 0.56 - 0.3 * nx + (fbm(px * 0.3, py * 0.2, seed, 3) - 0.5) * 0.3, base);
  for (const side of [-1, 1]) {
    const cx = x + side * (w * 0.32);
    for (let py = Math.floor(y - h * 0.72); py < y; py++) {
      const hw = w * 0.08 + (vnoise(py * 0.2, side, seed) - 0.5) * 2;
      for (let px = Math.floor(cx - hw); px <= cx + hw; px++) rock(px, py, (px - cx) / hw, y);
    }
    sc.blockEllipse(cx, y - 1, w * 0.1, 3);
  }
  for (let px = Math.floor(x - w / 2); px <= x + w / 2; px++) {
    const nx = (px - x) / (w / 2);
    const top = y - h + 4 * nx * nx + (vnoise(px * 0.15, 3, seed) - 0.5) * 3;
    const foot = y - h * 0.7 + 2 * nx;
    for (let py = Math.floor(top); py < foot; py++) {
      if (py - top < 2.4) sc.put(px, py, R.snow, nx < 0.2 ? 0.97 : 0.68, y);
      else rock(px, py, nx * 0.7 + (py - top) / (foot - top) * 0.5, y);
    }
  }
  // The rune under the capstone shows only with v: 'lit': dull red, like a coal seen through a hand.
  if (p.v === 'lit') glyph(sc, x, Math.round(y - h * 0.83), 'sun', h / 52, R.fire, 0.4, y + 1);
}

/** A great bronze bell, canted over and sunk to its shoulder. */
function bell(sc: Scene, p: P): void {
  const { x, y } = p;
  const r = p.r ?? 20;
  for (let py = Math.floor(y - r * 1.15); py < y; py++)
    for (let px = Math.floor(x - r - 2); px <= x + r + 2; px++) {
      // Leaning a little to the right.
      const nx = (px - x - (y - py) * 0.18) / r;
      const ny = (py - y) / (r * 1.15);
      if (nx * nx + ny * ny > 1) continue;
      const green = vnoise(px * 0.3, py * 0.3, 61) > 0.62;
      const lit = 0.34 - 0.42 * nx - 0.3 * ny + (hash2(px, py, 62) - 0.5) * 0.08;
      if (ny < -0.86 + 0.1 * nx) sc.put(px, py, R.snow, 0.95, y);
      else if (green) sc.put(px, py, R.glow, 0.3 + lit * 0.4, y);
      else sc.put(px, py, R.gold, lit - (Math.abs(ny + 0.3) < 0.035 ? 0.2 : 0), y);
    }
  sc.blockEllipse(x, y - 1, r * 0.9, 3.5);
}

/** A crag: a jagged outcrop of bare rock, snow on its ledges. */
function crag(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 60;
  const h = p.h ?? 50;
  const seed = p.seed ?? 1;
  const hw = w / 2;
  const pegAt = Math.floor(x - hw) + Math.round(hw * 0.88);
  let pegTop = y;
  for (let px = Math.floor(x - hw); px <= x + hw; px++) {
    const nx = (px - x) / hw;
    const prof = (1 - Math.abs(nx) ** 1.7) * (0.5 + 0.5 * vnoise(px * 0.09, 2, seed)) + 0.1 * vnoise(px * 0.4, 5, seed);
    const top = y - h * clamp(prof);
    for (let py = Math.floor(top); py < y - 2 * nx * nx; py++) {
      const d = py - top;
      const face = vnoise(px * 0.14 + py * 0.05, py * 0.1, seed + 1);
      const crack = Math.abs(vnoise(px * 0.25, py * 0.06, seed + 2) - 0.5) < 0.035;
      let s = 0.52 - 0.3 * nx + (face - 0.5) * 0.44 + (fbm(px * 0.3, py * 0.3, seed + 3, 2) - 0.5) * 0.16;
      if (crack) s *= 0.5;
      if (d < 2.5 + 2 * vnoise(px * 0.3, 1, seed + 4)) sc.put(px, py, R.snow, nx < 0.25 ? 0.97 : 0.68, y);
      else if (d > 6 && vnoise(px * 0.16, py * 0.55, seed + 5) > 0.8) sc.put(px, py, R.snow, nx < 0.25 ? 0.9 : 0.62, y);
      else sc.put(px, py, R.rock, s, y);
    }
    if (px === pegAt) pegTop = top;
  }
  // With v: 'pegs', iron pegs are driven into the face a stride apart, like the rungs of a ladder.
  if (p.v === 'pegs')
    for (let py = y - 5, k = 0; py > pegTop + 5; py -= 5, k++) {
      const px = pegAt + (k & 1 ? 4 : 0);
      for (let j = 0; j < 3; j++) {
        sc.put(px + j, py, R.metal, 1 - 0.2 * j, y + 1);
        sc.put(px + j, py + 1, R.ink, 0, y + 1);
      }
    }
  sc.blockEllipse(x, y - 2, hw * 0.92, Math.max(3, h * 0.07));
}

/** A cairn of flat stones. With v: 'pole', a waymark: a stick and a rag on top. */
function cairn(sc: Scene, p: P): void {
  const { x, y } = p;
  const seed = p.seed ?? 1;
  // Raised over somebody: as long as a person lying down, and low, one round stone laid against another.
  if (p.v === 'grave') {
    for (const [row, half, n] of [[0, 25, 9], [1, 21, 8], [2, 15, 6]])
      for (let i = 0; i < n; i++) {
        const cx = x - half + ((2 * half) / (n - 1)) * i + (hash2(i, row, seed) - 0.5) * 2;
        const cy = y - 3 - row * 4 + (hash2(i, row, seed + 1) - 0.5) * 1.5;
        const rw = 3.2 + hash2(i, row, seed + 2) * 1.6;
        const tone = 0.52 + row * 0.05 + (hash2(i, row, seed + 3) - 0.5) * 0.16;
        for (let py = Math.floor(cy - 3); py <= cy + 3; py++)
          for (let px = Math.floor(cx - rw); px <= cx + rw; px++) {
            const nx = (px - cx) / rw;
            const ny = (py - cy) / 2.9;
            const d = nx * nx + ny * ny;
            if (d <= 1.1) sc.put(px, py, R.rock, d > 0.8 ? tone - 0.26 : tone - 0.16 * nx - 0.2 * ny, y);
          }
      }
    sc.blockEllipse(x, y - 1, 25, 3);
    return;
  }
  // Pulled apart, there is only the bottom of it.
  for (let k = 0; k < (p.v === 'down' ? 1 : 5); k++) {
    const cy = y - 2 - k * 3;
    const rw = 9 - k * 1.5 + hash2(seed, k, 9);
    const off = (hash2(seed, k + 9, 9) - 0.5) * 2;
    for (let py = cy - 2; py <= cy + 1; py++)
      for (let px = Math.floor(x + off - rw); px <= x + off + rw; px++) {
        const nx = (px - x - off) / rw;
        const ny = (py - cy) / 2;
        if (nx * nx + ny * ny > 1.15) continue;
        if (k === 4 && py === cy - 2) sc.put(px, py, R.snow, 0.96, y);
        else sc.put(px, py, R.rock, 0.6 - 0.28 * nx - 0.18 * ny + (hash2(px, py, seed) - 0.5) * 0.1, y);
      }
  }
  if (p.v === 'frame') {
    // A pedlar's carrying-frame of bent ash leaning on it: two uprights, rungs, a shelf at the foot, and the straps.
    for (const dx of [8, 15]) line(sc, x + dx, y - 1, x + dx - 5, y - 25, R.wood, 0.62, y + 1, 1.6);
    for (const t of [0.35, 0.65, 0.92]) line(sc, x + 8 - 5 * t, y - 1 - 24 * t, x + 15 - 5 * t, y - 1 - 24 * t, R.wood, 0.5, y + 1, 1.2);
    line(sc, x + 7, y - 3, x + 18, y - 3, R.wood, 0.4, y + 1, 1.8);
    for (const dx of [10, 13]) line(sc, x + dx, y - 6, x + dx - 3, y - 20, R.leather, 0.3, y + 1, 1);
  }
  if (p.v === 'pole') {
    line(sc, x + 1, y - 15, x + 2, y - 34, R.wood, 0.3, y, 1.5);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) sc.put(x + 3 + i, y - 33 + j + (i >> 2), R.red, 0.62 - i * 0.04, y);
  }
  sc.blockEllipse(x, y - 1, 9, 2.5);
}

/** An iron door-key on a thong, hung from the top stone of a cairn. */
function doorkey(sc: Scene, p: P): void {
  const { x, y } = p;
  line(sc, x - 3, y - 15, x, y - 11, R.leather, 0.35, y + 1, 1);
  line(sc, x + 3, y - 15, x, y - 11, R.leather, 0.35, y + 1, 1);
  for (const [dx, dy] of [[-1, -11], [0, -11], [1, -11], [-1, -10], [1, -10], [-1, -9], [0, -9], [1, -9], [0, -8], [0, -7], [0, -6], [0, -5], [1, -6], [2, -6], [1, -4], [2, -4], [0, -4]]) sc.put(x + dx, y + dy, R.ink, 0.5, y + 1);
}

/** A length of ruined wall, its top broken down. */
function wall(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 60;
  const h = p.h ?? 26;
  const seed = p.seed ?? 1;
  for (let px = Math.floor(x - w / 2); px <= x + w / 2; px++) {
    const nx = (px - x) / (w / 2);
    const top = y - h * (0.3 + 0.7 * vnoise(px * 0.07, 3, seed));
    for (let py = Math.floor(top); py < y; py++) {
      const row = Math.floor(py / 6);
      const off = row & 1 ? 5 : 0;
      const joint = ((py % 6) + 6) % 6 === 0 || (px + off) % 10 === 0;
      let s = 0.6 - 0.2 * nx + (hash2(Math.floor((px + off) / 10), row, seed) - 0.5) * 0.18;
      if (joint) s *= 0.6;
      if (py - top < 2) sc.put(px, py, R.snow, 0.94, y);
      else sc.put(px, py, R.rock, s, y);
    }
  }
  sc.blockRect(x - w / 2, y - 4, x + w / 2 + 1, y + 1);
}

/** A wall of blue ice. With v: 'open', a doorway stands in its foot, edged with light. */
function icegate(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 100;
  const h = p.h ?? 74;
  const seed = p.seed ?? 1;
  const hw = w / 2;
  for (let px = Math.floor(x - hw); px <= x + hw; px++) {
    const nx = (px - x) / hw;
    const top = y - h * (0.78 + 0.22 * vnoise(px * 0.07, 1, seed)) * (1 - 0.3 * nx * nx);
    for (let py = Math.floor(top); py < y; py++) {
      const d = py - top;
      const streak = vnoise(px * 0.3, py * 0.035, seed + 1);
      const deep = fbm(px * 0.05, py * 0.05, seed + 2, 3);
      if (d < 2.2) sc.put(px, py, R.snow, nx < 0.2 ? 0.98 : 0.7, y);
      else sc.put(px, py, R.ice, 0.5 + 0.34 * streak - 0.22 * nx + 0.2 * (deep - 0.5) - (py > y - 4 ? 0.12 : 0), y);
    }
  }
  if (p.v === 'open') {
    for (let py = y - 34; py < y; py++)
      for (let px = x - 11; px <= x + 11; px++) {
        const a = py < y - 23 ? Math.hypot(px - x, py - (y - 23)) : Math.abs(px - x);
        if (a < 9) sc.put(px, py, R.ink, 0, y);
        else if (a < 11) sc.put(px, py, R.glow, 0.9, y);
      }
  } else glyph(sc, x, y - 22, 'c', 2.2, R.water, 0.5, y);
  sc.blockRect(x - hw, y - 5, x + hw + 1, y + 2);
}

/**
 * The wall of a march: a ridge of sheer rock all along one side of the picture (v: 'n', 's', 'e'
 * or 'w'), too steep to climb. Where there is a pass, w is the width of the gap through it, at
 * the middle of that side; either side of a gap the ridge drops away to scree.
 */
function scarp(sc: Scene, p: P): void {
  const side = p.v ?? 'e';
  const seed = p.seed ?? 1;
  const gap = p.w ?? 0;
  const wt = sc.walkTop;
  const [faces, cracks, grain, lips, ledges] = [new Near(seed + 1), new Near(seed + 2), new NearFbm(seed + 3, 2), new Near(seed + 4), new Near(seed + 5)];
  const rock = (px: number, py: number, top: number, lit: number, base: number): void => {
    // Where only the ground is wanted, there is no rock to draw.
    if (sc.bare) return;
    const d = py - top;
    const face = faces.at(px * 0.16 + py * 0.04, py * 0.11);
    const crack = Math.abs(cracks.at(px * 0.3, py * 0.05) - 0.5) < 0.03;
    let s = lit + (face - 0.5) * 0.4 + (grain.at(px * 0.3, py * 0.3) - 0.5) * 0.16;
    if (crack) s *= 0.5;
    if (d < 2.2 + 2 * lips.at(px * 0.3, 1)) sc.put(px, py, R.snow, lit > 0.45 ? 0.95 : 0.7, base);
    else if (d > 6 && ledges.at(px * 0.18, py * 0.6) > 0.82) sc.put(px, py, R.snow, lit > 0.45 ? 0.86 : 0.6, base);
    else sc.put(px, py, R.rock, s, base);
  };
  if (side === 'e' || side === 'w') {
    const mid = 134;
    // A ridge running away from the viewer along the edge. Nearer rock stands in front of farther,
    // and hides nearly all of it: so it is drawn from its near end to its far one, and only where
    // nothing nearer has been drawn already.
    const drawn = new Uint8Array(PW * PH);
    const broken = new Near(seed + 6);
    for (let fy = PH - 1; fy >= wt - 3; fy--) {
      if (gap && Math.abs(fy - mid) < gap / 2) continue;
      const near = Math.max(0, (fy - wt) / (PH - wt));
      const scree = gap > 0 && fy > mid;
      const reach = (scree ? 14 : 22 + near * 16) + vnoise(fy * 0.08, 1, seed) * 16 + vnoise(fy * 0.4, 4, seed) * 5;
      const tall = scree ? 9 + vnoise(fy * 0.3, 2, seed) * 10 : 58 + near * 44 + vnoise(fy * 0.07, 3, seed) * 26;
      const inner = side === 'e' ? PW - reach : reach;
      for (let k = 0; !sc.bare && k <= reach + 1; k++) {
        const px = side === 'e' ? Math.floor(inner) + k : Math.ceil(inner) - k;
        const t = Math.min(1, k / Math.max(1, reach));
        // Low at its inner face and rising toward the edge of the picture, with a broken skyline.
        const h = tall * (0.3 + 0.7 * t ** 0.6) + (broken.at(px * 0.22, fy * 0.06) - 0.5) * 16;
        const lit = (side === 'e' ? 0.6 : 0.36) - 0.12 * t;
        if (px < 0 || px >= PW) continue;
        for (let py = Math.max(0, Math.floor(fy - h)); py <= fy; py++) {
          const i = py * PW + px;
          if (drawn[i]) continue;
          drawn[i] = 1;
          rock(px, py, fy - h, lit, fy + 1);
        }
      }
      if (side === 'e') sc.blockRect(inner - 3, fy - 1, PW, fy + 1);
      else sc.blockRect(0, fy - 1, inner + 4, fy + 1);
    }
    return;
  }
  if (side === 's') {
    // Along the very front of the picture: the near face of the wall, close enough to fill the
    // foot of the frame and rise up past the edges of it. Where there is a pass, the rock stands
    // sheer either side of a throat at the middle, and the way south is down that.
    for (let px = 0; px < PW; px++) {
      const off = Math.abs(px - 160) - gap / 2;
      if (gap && off < 0) continue;
      const e = Math.abs(px - 160) / 160;
      const jag = (vnoise(px * 0.3, 5, seed + 6) - 0.5) * 7;
      let tall = 22 + vnoise(px * 0.06, 3, seed) * 10 + 42 * e ** 2.2 + jag;
      if (gap) tall = Math.max(tall, 66 - off * 0.9 + jag);
      const foot = PH + 4;
      // Never so high that it leaves no strip of ground to walk along under it.
      if (!gap || off > 30) tall = Math.min(tall, foot - (wt + 34));
      const top = foot - tall;
      const lit = 0.4 + 0.12 * (vnoise(px * 0.06, 8, seed + 8) - 0.5);
      for (let py = Math.floor(top); py < foot; py++) rock(px, py, top, lit, 255);
      // Nobody stands where the rock is drawn: the near face is in front of everything, so what
      // can be walked on stops where it begins.
      sc.blockRect(px, Math.floor(top) + 2, px + 1, PH);
    }
    return;
  }
  // Across the back of the picture.
  for (let px = 0; px < PW; px++) {
    const off = Math.abs(px - 160) - gap / 2;
    if (gap && off < 0) continue;
    // Either side of a gap the rock comes down in a slope, like the shoulders of a notch.
    const shoulder = gap ? 0.3 + 0.7 * Math.min(1, off / 34) : 1;
    const jag = vnoise(px * 0.2, 1, seed + 7) * 3;
    const foot = wt + 9 + jag;
    const tall = (40 + vnoise(px * 0.05, 3, seed) * 30) * shoulder + (vnoise(px * 0.3, 5, seed + 6) - 0.5) * 5;
    const top = foot - tall;
    const lit = 0.56 + 0.14 * (vnoise(px * 0.06, 8, seed + 8) - 0.5);
    for (let py = Math.floor(top); py < foot; py++) rock(px, py, top, lit, foot);
    sc.blockRect(px, 0, px + 1, foot + 1);
  }
}

const draw = (fn: (sc: Scene, p: P) => void) => ({ draw: fn });
const shaded = (fn: (sc: Scene, p: P) => void, dx: number, rx: number, ry: number) => ({
  draw: fn,
  shadow: (sc: Scene, p: P, def: { kind: string }): void => void (def.kind === 'outdoor' && sc.shadowEllipse(p.x + dx, p.y + 1, rx, ry)),
});

Object.assign(PROPS, {
  stone: shaded(stone, 8, 14, 3.5),
  mound: draw(mound),
  tent: shaded(tent, 14, 26, 4),
  campfire: draw(campfire),
  tower: shaded(tower, 20, 34, 6),
  haystack: shaded(haystack, 8, 18, 4),
  sheep: shaded(sheep, 3, 11, 2.5),
  barrel: shaded(barrel, 4, 10, 2.5),
  anvil: shaded(anvil, 4, 11, 2.5),
  signpost: shaded(signpost, 5, 8, 2),
  splinters: draw(splinters),
  sherds: draw(sherds),
  heap: draw(heap),
  bridge: draw(bridge),
  hearth: draw(hearth),
  table: draw(table),
  bed: draw(bed),
  shelf: draw(shelf),
  counter: draw(counter),
  throne: draw(throne),
  doorway: draw(doorway),
  banner: draw(banner),
  treasure: draw(treasure),
  rune: draw(rune),
  icegate: { draw: icegate, shadow: (sc: Scene, p: P, def: { kind: string }): void => void (def.kind === 'outdoor' && sc.shadowEllipse(p.x + 10, p.y + 2, (p.w ?? 100) * 0.56, 5)) },
  deadtree: shaded(deadtree, 6, 10, 2.5),
  greatoak: draw(greatoak),
  bell: shaded(bell, 8, 22, 3.5),
  dolmen: shaded(dolmen, 10, 40, 5),
  cairn: shaded(cairn, 5, 12, 2.5),
  doorkey: draw(doorkey),
  sledge: shaded(sledge, 6, 18, 3),
  hump: shaded(hump, 8, 26, 4),
  icehole: draw(icehole),
  snare: draw(snare),
  icebox: shaded(icebox, 6, 14, 3),
  icestag: shaded(icestag, 6, 20, 3.5),
  cart: shaded(cart, 14, 20, 3),
  hungpine: { draw: hungpine, shadow: (sc: Scene, p: P): void => void (p.v !== 'felled' && sc.shadowEllipse(p.x + (p.h ?? 78) * 0.2, p.y + 1, (p.h ?? 78) * 0.28, Math.max(2, (p.h ?? 78) * 0.05))) },
  sunken: draw(sunken),
  post: draw(post),
  oven: shaded(oven, 6, 16, 3.5),
  scarp: draw(scarp),
  icefall: draw(icefall),
  hotspring: draw(hotspring),
  reeds: draw((sc, p) => fringe(sc, p, 'reeds')),
  heather: draw((sc, p) => fringe(sc, p, 'heather')),
  outcrop: draw((sc, p) => fringe(sc, p, 'outcrop')),
  crag: { draw: crag, shadow: (sc: Scene, p: P, def: { kind: string }): void => void (def.kind === 'outdoor' && sc.shadowEllipse(p.x + (p.w ?? 60) * 0.22, p.y + 1, (p.w ?? 60) * 0.62, 5)) },
  wall: { draw: wall, shadow: (sc: Scene, p: P, def: { kind: string }): void => void (def.kind === 'outdoor' && sc.shadowEllipse(p.x + 8, p.y + 1, (p.w ?? 60) * 0.56, 3.5)) },
});

// Referenced so bundlers keep the registration above when this file is imported for its effect.
export const SCENERY_READY = PW > 0;


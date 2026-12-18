// The ways through the first wall, drawn as their words have them: the roofless toll-house and its
// chain, a sledge of somebody's house, a frozen spring, a ferry landing dug in the snow, the
// register in its tent, seats cut round a cask, the drovers' walls. Importing this file registers
// them alongside the rest of the library, as scenery.ts and under.ts are.
//
// y is always the foot line: where the thing meets the snow.

import { R } from './palette';
import { PROPS } from './props';
import { PW, Scene, line } from './scene';
import { clamp, fbm, hash2, vnoise } from './noise';
import type { PropDef } from './types';

type P = PropDef;

/** Smoke going up from a point, straight in the frost, thinning as it rises. */
export function smoke(sc: Scene, x: number, y: number, n = 26, lean = 0.12, seed = 50): void {
  for (let k = 0; k < n; k++) {
    const cx = x + k * lean + Math.sin(k * 0.45 + seed) * 1.2;
    const cy = y - 2 - k * 1.25;
    const rad = 1.4 + k * 0.16;
    for (let py = Math.floor(cy - rad); py <= cy + rad; py++)
      for (let px = Math.floor(cx - rad); px <= cx + rad; px++)
        if (Math.hypot(px - cx, py - cy) < rad && hash2(px, py, seed) > 0.3 + k * 0.022) sc.put(px, py, R.rock, 0.84 + 0.16 * hash2(px, py, seed + 1));
  }
}

/** Paint the ground, under whatever stands on it already: for things that lie flat in the snow. */
function ground(sc: Scene, x: number, y: number, ramp: number, shade: number): void {
  const px = Math.floor(x);
  const py = Math.floor(y);
  if (px < 0 || px >= PW || py < 0 || py >= sc.ramp.length / PW) return;
  if (sc.pri[py * PW + px] === 0) sc.put(px, py, ramp, shade, 0);
}

/** Coursed stone, for anything built of it: shade at a point, with the joints dark. */
function coursed(px: number, py: number, seed: number, rowH = 5): number {
  const row = Math.floor(py / rowH);
  const off = hash2(row, 1, seed) * 12;
  const bw = 7 + Math.floor(hash2(row, 2, seed) * 6);
  const bx = Math.floor((px + off) / bw);
  const joint = ((py % rowH) + rowH) % rowH === 0 || Math.floor((px + off) % bw) === 0;
  const s = 0.5 + (hash2(bx, row, seed + 3) - 0.5) * 0.22 + (fbm(px * 0.3, py * 0.3, seed + 4, 2) - 0.5) * 0.12;
  return joint ? s * 0.55 : s;
}

/**
 * A toll-house with no roof: a front wall of coursed stone with a door in it and a board nailed up
 * beside the door, chalked; the gable end going back on the right; over the front wall, the inside
 * of the back one. With a fire inside (the default), its light is in the door and its smoke goes
 * up out of the walls; with v: 'cold', nobody is keeping it.
 */
function tollhouse(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 60;
  const h = p.h ?? 28;
  const seed = p.seed ?? 4;
  const lit = p.v !== 'cold';
  const x0 = Math.round(x - w / 2);
  const x1 = Math.round(x + w / 2);
  const D = 9; // how far back the house goes, as it is seen: up and to the right
  const ragged = (px: number): number => Math.round((vnoise(px * 0.18, 3, seed) - 0.5) * 6 + (hash2(px >> 2, 4, seed) < 0.15 ? 2 : 0));
  // The inside face of the back wall, over the front one: in shadow, lit low down by the fire.
  for (let px = x0 + 3; px < x1 + D - 2; px++) {
    const top = y - D - h + ragged(px + 40) - 2;
    for (let py = top; py < y - h + 3; py++) {
      if (py - top < 1) { sc.put(px, py, R.snow, 0.9, y - D); continue; }
      sc.put(px, py, R.rock, coursed(px, py, seed + 9) * 0.5 + 0.04, y - D);
    }
  }
  // The gable end, going back on the right: darker, its peak broken off.
  for (let k = 0; k <= D; k++) {
    const px = x1 + k;
    const top = y - h - k + ragged(px + 90) - Math.round(10 * clamp(1 - Math.abs(k - D / 2) / (D / 2 + 1)));
    for (let py = top; py < y - k; py++) {
      if (py - top < 2) sc.put(px, py, R.snow, 0.78, y - 1);
      else sc.put(px, py, R.rock, coursed(px * 1.4, py, seed + 7) * 0.62, y - 1);
    }
  }
  // The front wall, with its ragged top, snow along it, and its corners in bigger stones.
  const door = [x - 12, x - 2]; // the doorway, left of the middle
  const dTop = y - 19;
  for (let px = x0; px <= x1; px++) {
    const top = y - h + ragged(px);
    for (let py = top; py < y; py++) {
      const inDoor = px >= door[0] && px <= door[1] && py >= dTop;
      if (inDoor) continue;
      if (py - top < 2) { sc.put(px, py, R.snow, py === top ? 0.98 : 0.86, y); continue; }
      const corner = px - x0 < 4 || x1 - px < 4;
      let s = corner ? coursed(px, py, seed + 2, 7) + 0.08 : coursed(px, py, seed);
      s += 0.12 * (1 - (px - x0) / w) - 0.08 * ((py - top) / h < 0.15 ? 1 : 0);
      sc.put(px, py, R.rock, s, y);
    }
  }
  // The lintel, one long stone.
  for (let px = door[0] - 2; px <= door[1] + 2; px++) for (let py = dTop - 3; py < dTop; py++) sc.put(px, py, R.rock, py === dTop - 3 ? 0.78 : 0.5, y);
  // The doorway: dark, and with a fire inside, warm toward the foot.
  for (let px = door[0]; px <= door[1]; px++)
    for (let py = dTop; py < y; py++) {
      const t = (py - dTop) / (y - dTop);
      const g = lit ? (t - 0.55) * 2.2 - Math.abs(px - (door[0] + door[1]) / 2) / 9 + 0.3 * hash2(px, py, 66) : 0;
      if (g > 0.35) sc.put(px, py, R.fire, clamp(0.02 + 0.22 * g), y);
      else sc.put(px, py, R.ink, 0, y);
    }
  // The board, nailed up beside the door, with the chalk on it in rows.
  const bx = door[1] + 6;
  const by = y - 22;
  for (let py = by; py < by + 11; py++)
    for (let px = bx; px < bx + 15; px++) sc.put(px, py, R.wood, (py === by ? 0.5 : 0.2) + 0.08 * hash2(px, py >> 2, 67) - (px === bx + 14 ? 0.08 : 0), y);
  for (const [nx, ny] of [[1, 1], [13, 1], [1, 9], [13, 9]]) sc.put(bx + nx, by + ny, R.metal, 0.75, y);
  for (let row = 0; row < 3; row++) {
    const ry = by + 3 + row * 2;
    const len = [10, 8, 11][row];
    for (let k = 0; k < len; k++) if (hash2(k, row, 68) > 0.25) sc.put(bx + 2 + k, ry, R.snow, 0.92, y);
  }
  // A slash of chalk under it all, longer: ALL OF IT.
  for (let k = 0; k < 9; k++) sc.put(bx + 3 + k, by + 9, R.snow, 1, y);
  // A slit of a window in the gable end, and snow drifted against the foot of the walls.
  for (let py = y - 18; py < y - 12; py++) sc.put(x1 + 4, py - 2, R.ink, 0, y - 1);
  for (let px = x0 - 3; px <= x1 + D; px++) {
    const dh = Math.round(2 + 2 * vnoise(px * 0.2, 8, seed));
    for (let k = 0; k < dh; k++) if (!(px >= door[0] && px <= door[1] && k > 0)) sc.put(px, y - 1 - k + (px > x1 ? -(px - x1) : 0), R.snow, 0.8 + 0.05 * k, y);
  }
  if (lit) {
    smoke(sc, x + 8, y - h - D - 2, 30, 0.1, seed + 51);
    // The fire itself, just inside the door, seen through it.
    sc.flames.push({ x: (door[0] + door[1]) / 2, y: y - 1, up: 1, size: 0.55 });
  }
  sc.blockRect(x0 - 1, y - 8, x1 + D, y + 1);
}

/**
 * A chain slung between two posts, across the road, at the height of a man's chest; or, with
 * v: 'down', lying in the snow between them. x, y is the left post's foot; x1 the right post.
 */
function chain(sc: Scene, p: P): void {
  const { x, y } = p;
  const x1 = p.x1 ?? x + 56;
  const top = p.h ?? 21;
  const down = p.v === 'down';
  const n = Math.max(2, Math.round(x1 - x));
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const px = x + (x1 - x) * t;
    const sag = down ? 0 : 9 * Math.sin(Math.PI * t);
    const py = down ? y + 2 + Math.round(Math.sin(t * 9) * 1.2) : y - top + sag;
    // Links: a dark and a bright pixel by turns, and every other link stood on its edge.
    const edge = Math.floor(k / 2) % 2 === 0;
    sc.put(px, py, R.metal, k % 2 ? 0.25 : 0.7, down ? 0 : y);
    if (edge && !down) sc.put(px, py - 1, R.metal, 0.45, y);
    if (down && edge) sc.put(px, py - 1, R.metal, 0.35, 0);
  }
  // Where it is made fast: a staple in each post.
  for (const px of [x, x1]) sc.put(px + (px === x ? 1 : -1), y - top, R.metal, 0.9, y);
}

/**
 * A sledge piled with a house taken down: beams with their ends to the front, a lintel and two
 * doorposts laid along, and on top of all a door of planks studded with iron. Snow on it.
 */
function timbers(sc: Scene, p: P): void {
  const { x, y } = p;
  const L = 24;
  // Runners, curling up at the front.
  for (let dx = -L; dx <= L; dx++) {
    sc.put(x + dx, y, R.wood, 0.28, y);
    sc.put(x + dx, y - 1, R.wood, 0.46, y);
    if (dx % 9 === 0 && dx < L - 2) for (let k = 2; k < 4; k++) sc.put(x + dx, y - k, R.wood, 0.32, y);
  }
  for (let k = 0; k < 5; k++) sc.put(x + L + Math.min(k, 3), y - 1 - k, R.wood, 0.42, y);
  // Beams, stacked three and two, their sawn ends toward us: squares of pale end grain.
  const ends: [number, number][] = [[-20, 4], [-9, 4], [2, 4], [13, 4], [-14, 10], [-3, 10], [8, 10]];
  for (let dy = 4; dy < 16; dy++)
    for (let dx = -L + 2; dx <= L - 4; dx++) {
      const layer = dy < 10 ? 0 : 1;
      if (layer && (dx < -18 || dx > 15)) continue;
      sc.put(x + dx, y - dy, R.wood, 0.36 + 0.1 * vnoise(dx * 0.5, dy, 71) - (dy === 9 || dy === 15 ? 0.14 : 0), y);
    }
  for (const [ex, ey] of ends)
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 6; i++) {
        const ring = Math.hypot(i - 2.5, j - 2) < 1.2;
        sc.put(x + ex + i, y - ey - j - 1, R.wood, i === 0 || j === 4 ? 0.3 : ring ? 0.58 : 0.72, y);
      }
  // A doorpost laid along the top, with the iron of its hinge-pins still in it.
  for (let dx = -16; dx <= 14; dx++) for (let dy = 16; dy < 19; dy++) sc.put(x + dx, y - dy, R.wood, dy === 18 ? 0.62 : 0.44, y);
  for (const hx of [-10, 6]) { sc.put(x + hx, y - 17, R.metal, 0.3, y); sc.put(x + hx + 1, y - 17, R.metal, 0.6, y); }
  // The door, on top of all, a little askew: planks, two iron bands, and studs.
  for (let dy = 19; dy < 25; dy++)
    for (let dx = -13; dx <= 11; dx++) {
      const px = x + dx + Math.round((dy - 19) * 0.3);
      const band = dx === -8 || dx === 6;
      const stud = (dx === -8 || dx === 6) && (dy === 20 || dy === 23);
      sc.put(px, y - dy, stud ? R.metal : band ? R.metal : R.wood, stud ? 0.85 : band ? 0.3 : (dx + 13) % 5 === 0 ? 0.32 : 0.5 + 0.06 * hash2(dx, dy, 72), y);
    }
  // Snow along the tops.
  for (let dx = -12; dx <= 13; dx++) if (hash2(dx, 1, 73) > 0.2) sc.put(x + dx + 2, y - 25, R.snow, 0.97, y);
  for (let dx = -20; dx <= -15; dx++) sc.put(x + dx, y - 16, R.snow, 0.95, y);
  sc.blockRect(x - L, y - 4, x + L + 3, y + 1);
}

/**
 * A spring that froze as it ran: out of a cleft at the foot of the rock, a long grey tongue of ice
 * down over the stones, to x1, y1. It lies flat, and can be walked over.
 */
function icetongue(sc: Scene, p: P): void {
  const { x, y } = p;
  const x1 = p.x1 ?? x - 60;
  const y1 = p.y1 ?? y + 40;
  const len = Math.hypot(x1 - x, (y1 - y) * 2);
  const steps = Math.ceil(len);
  // The stones it ran over, poking through.
  const stones: [number, number, number][] = [];
  for (let k = 0; k < 9; k++) {
    const t = 0.08 + 0.85 * hash2(k, 1, 74);
    stones.push([x + (x1 - x) * t + (hash2(k, 2, 74) - 0.5) * 14 * (0.4 + t), y + (y1 - y) * t + (hash2(k, 3, 74) - 0.5) * 4, 2 + hash2(k, 4, 74) * 2.5]);
  }
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const cx = x + (x1 - x) * t + Math.sin(t * 7) * 3;
    const cy = y + (y1 - y) * t;
    const hw = 3 + 13 * t ** 0.8 + 2 * vnoise(t * 9, 1, 75);
    for (let dx = -hw; dx <= hw; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const px = Math.round(cx + dx);
        const py = Math.round(cy + dy * 0.6 * (1 + t));
        const edge = Math.abs(dx) > hw - 1.5;
        // Ripples across it where it froze as it ran, and a darker vein down the middle.
        const rip = Math.sin((t * len) * 0.55 + dx * 0.15) > 0.82;
        // Grey, where it is thick; blue only at the edges and along the ripples.
        if (edge || rip) ground(sc, px, py, R.ice, edge ? 0.9 : 0.7);
        else ground(sc, px, py, R.snow, 0.4 + 0.14 * vnoise(px * 0.2, py * 0.3, 76) - (Math.abs(dx) < 2 ? 0.08 : 0));
      }
    }
  }
  for (const [sx, sy, r] of stones)
    for (let py = Math.floor(sy - r); py <= sy + 1; py++)
      for (let px = Math.floor(sx - r * 1.4); px <= sx + r * 1.4; px++)
        if (((px - sx) / (r * 1.4)) ** 2 + ((py - sy) / r) ** 2 < 1) ground(sc, px, py, py < sy - r + 1.2 ? R.ice : R.rock, py < sy - r + 1.2 ? 0.9 : 0.28 + 0.2 * hash2(px, py, 77));
  // The cleft it came out of: dark rock, and the ice bulging out of it in grey lumps.
  for (let py = y - 14; py <= y; py++)
    for (let px = x - 9; px <= x + 9; px++) {
      const d = Math.hypot((px - x) / 9, (py - y) / 14);
      if (d > 1) continue;
      const mouth = Math.abs(px - x) < 2.5 - (y - py) * 0.08 && py > y - 11;
      sc.put(px, py, mouth ? R.ink : d > 0.55 ? R.rock : R.ice, mouth ? 0 : d > 0.55 ? 0.25 + 0.2 * hash2(px, py, 78) : 0.5 + 0.3 * vnoise(px * 0.5, py * 0.5, 79), y);
    }
  // Icicles hanging over the mouth.
  for (const ix of [-5, -3, 2, 4]) for (let k = 0; k < 3 + (ix & 1) * 2; k++) sc.put(x + ix, y - 12 + k, R.ice, 0.95 - 0.1 * k, y);
}

/**
 * A ferry landing dug in the snow, far from any water: square and flat, its back cut sheer, steps
 * cut down into it on the left, a tarred post at the corner to tie up to. x, y is the middle of
 * its floor; it is walked on like any ground.
 */
function landing(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 64;
  const d = p.h ?? 22;
  const x0 = x - w / 2;
  const x1 = x + w / 2;
  const top = y - d / 2;
  const bot = y + d / 2;
  for (let py = Math.floor(top); py <= bot; py++)
    for (let px = Math.floor(x0); px <= x1; px++) {
      // Seen from above, the back is a sheer cut face under a bright lip; the floor is trodden flat
      // and lies in the cut's shadow toward the back and the left; the near edge is a bright rim.
      const fy = py - top;
      const fx = px - x0;
      let s: number;
      if (fy < 1) s = 0.99;
      else if (fy < 2) s = 0.2;
      else if (fy < 6) s = 0.42 - 0.03 * fy + ((px * 7) % 5 === 0 ? -0.06 : 0) + 0.03 * hash2(px, py, 81);
      else if (bot - py < 1.2 || x1 - px < 1.2) s = 0.98;
      else if (fx < 3) s = 0.3 + 0.04 * fx;
      else s = 0.36 + 0.16 * Math.min(1, (fy - 6) / 9) + 0.06 * vnoise(px * 0.25, py * 0.4, 82) - ((px + py * 3) % 11 === 0 ? 0.08 : 0);
      ground(sc, px, py, R.snow, s);
    }
  // Steps cut down into it on the left: three treads, each a bright edge over a shadow.
  for (let k = 0; k < 3; k++) {
    const sx = Math.floor(x0) - 9 + k * 3;
    for (let px = sx; px < sx + 3; px++)
      for (let py = Math.floor(top) + 4 + k * 2; py <= bot - 2; py++) ground(sc, px, py, R.snow, py === Math.floor(top) + 4 + k * 2 ? 0.98 : 0.5 + 0.08 * k);
  }
  // Boot prints across the floor, in and out.
  for (let k = 0; k < 9; k++) {
    const fx = Math.round(x0 + 8 + k * 6 + (k & 1));
    const fy = Math.round(y + 2 + (k & 1 ? 3 : -2));
    ground(sc, fx, fy, R.snow, 0.42);
    ground(sc, fx + 1, fy, R.snow, 0.46);
  }
}

/**
 * A tent of black tarred canvas over oars, with brass rings along its hem and a stovepipe through
 * its top, smoking (v: 'tar'; with v: 'tarcold', no smoke). v: 'open' is a leather tent with its
 * front tied back, and the dark inside showing.
 */
function bigtent(sc: Scene, p: P): void {
  const { x, y } = p;
  const tar = p.v === 'tar' || p.v === 'tarcold';
  const w = p.w ?? (tar ? 54 : 50);
  const h = w * 0.78;
  const open = p.v === 'open';
  const ramp = tar ? R.stone : R.leather;
  for (let py = Math.floor(y - h); py < y; py++) {
    const t = (py - (y - h)) / h;
    const hw = (w / 2) * t;
    for (let px = Math.floor(x - hw); px <= x + hw; px++) {
      const dx = px - x;
      const nx = dx / (w / 2);
      // The door: tied back in a wide triangle when open, a slit when not.
      const doorW = open ? 11 * t : 4 * t;
      if (Math.abs(dx) < doorW - 1 && t > (open ? 0.22 : 0.35)) {
        // Inside: dark, with the lamp's light low down.
        const lamp = open ? clamp(1 - Math.hypot(dx / 9, (t - 0.85) * 4)) : 0;
        sc.put(px, py, lamp > 0.25 ? R.fire : R.ink, lamp > 0.25 ? 0.1 + 0.25 * lamp : 0, y);
        continue;
      }
      // The flaps, tied back: folds of a lighter edge either side of the door.
      if (open && Math.abs(dx) < doorW + 3 && t > 0.22) {
        sc.put(px, py, ramp, 0.62 - 0.12 * ((Math.abs(dx) + py) % 3 === 0 ? 1 : 0), y);
        continue;
      }
      if (hw - Math.abs(dx) < 2.2 && dx < 0) sc.put(px, py, R.snow, 0.96, y);
      else if (tar) {
        // Tarred canvas: near black, with a shine down the seams.
        const seam = Math.abs(((px - x) * 0.9 + (py - y) * 0.25) % 9) < 0.8;
        sc.put(px, py, ramp, (seam ? 0.42 : 0.2) - 0.08 * nx + 0.06 * vnoise(px * 0.3, py * 0.2, 83), y);
      } else sc.put(px, py, ramp, 0.74 - 0.5 * nx + (vnoise(px * 0.2 + py * 0.3, py * 0.1, 87) - 0.5) * 0.2 - (py % 9 === 0 ? 0.12 : 0), y);
    }
  }
  if (open)
    // The ties, holding the flaps back.
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) sc.put(x + s * (11 * 0.6 + 2), y - h * 0.4 + k, R.thatch, 0.7, y);
  if (tar) {
    // The brass rings along the hem, and oar blades for poles, crossed at the top.
    for (let k = -3; k <= 3; k++) sc.put(Math.round(x + k * (w / 8)), y - 2, R.gold, 0.85, y);
    for (const s of [-1, 1]) {
      line(sc, x - s * 3, y - h + 3, x + s * 6, y - h - 9, R.wood, s < 0 ? 0.55 : 0.4, y, 1.4);
      for (let k = 0; k < 4; k++) for (let j = -1; j <= 1; j++) sc.put(x + s * (6 + k * 0.5) + j, y - h - 10 - k, R.wood, 0.6, y);
    }
    // The stovepipe, out through the canvas on the right, and its smoke.
    const sx = Math.round(x + w * 0.2);
    const sy = Math.round(y - h * 0.62);
    for (let py = sy - 10; py < sy + 1; py++) for (let px = sx; px < sx + 3; px++) sc.put(px, py, R.metal, px === sx ? 0.55 : 0.25, y);
    for (let px = sx - 1; px < sx + 4; px++) sc.put(px, sy - 11, R.metal, 0.4, y);
    if (p.v === 'tar') smoke(sc, sx + 1, sy - 12, 28, 0.14, 84);
  } else {
    line(sc, x - 3, y - h + 3, x + 4, y - h - 6, R.wood, 0.3, y, 1.4);
    line(sc, x + 3, y - h + 3, x - 4, y - h - 6, R.wood, 0.45, y, 1.4);
  }
  sc.blockRect(x - w / 2 + 2, y - 7, x + w / 2 - 2, y + 1);
}

/**
 * A sledge set down for a table, with a great book open on it, a stone on each page to keep the
 * wind out of it, and an ink-horn and pen.
 */
function ledger(sc: Scene, p: P): void {
  const { x, y } = p;
  // The sledge, end on: a slatted bed on two runners.
  for (let dx = -14; dx <= 14; dx++) {
    sc.put(x + dx, y, R.wood, 0.26, y);
    for (let dy = 4; dy < 7; dy++) sc.put(x + dx, y - dy, R.wood, dy === 6 ? 0.6 : 0.4 - (dx % 5 === 0 ? 0.1 : 0), y);
  }
  for (const rx of [-12, 12]) for (let dy = 1; dy < 4; dy++) sc.put(x + rx, y - dy, R.wood, 0.32, y);
  // The book: boards under, and two broad pages bowing up to the spine.
  for (let dx = -12; dx <= 12; dx++) {
    const bow = Math.round(2 - Math.abs(dx) / 6);
    sc.put(x + dx, y - 7, R.leather, 0.3, y);
    for (let k = 0; k < 2 + bow; k++) sc.put(x + dx, y - 8 - k, R.cream, dx === 0 ? 0.35 : k === 1 + bow ? 0.95 : 0.78, y);
    // Lines of writing on each page.
    if (Math.abs(dx) > 2 && Math.abs(dx) < 11 && dx % 2 === 0) sc.put(x + dx, y - 8 - Math.min(1, bow), R.ink, 0, y);
  }
  // A stone on each page.
  for (const sx of [-7, 7])
    for (let dy = 0; dy < 3; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + dy < 4) sc.put(x + sx + dx, y - 11 - dy + (Math.abs(sx) > 0 ? 1 : 0), R.rock, dy === 2 ? 0.75 : 0.45 - 0.06 * dx, y);
  // The ink-horn at the corner, and the pen.
  for (let dy = 0; dy < 3; dy++) sc.put(x + 15, y - 7 - dy, R.cream, 0.5, y);
  line(sc, x + 15, y - 10, x + 18, y - 15, R.white, 0.9, y, 1);
  sc.blockRect(x - 15, y - 3, x + 16, y + 1);
}

/** Seats cut out of the snow: a low block with a flat, trodden top and a cut face in shadow. */
function snowseat(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 16;
  const h = 6;
  for (let py = y - h; py <= y; py++)
    for (let px = x - w / 2; px <= x + w / 2; px++) {
      const top = py < y - h + 3;
      const nx = (px - x) / (w / 2);
      sc.put(px, py, R.snow, top ? (py === y - h ? 0.98 : 0.82) : 0.5 - 0.12 * nx + 0.06 * hash2(px, py, 85), y);
    }
  // Spade marks down the cut face.
  for (let k = -w / 2 + 3; k < w / 2 - 1; k += 4) for (let py = y - 2; py <= y; py++) sc.put(x + k, py, R.snow, 0.36, y);
  sc.blockRect(x - w / 2, y - 3, x + w / 2 + 1, y + 1);
}

/**
 * The track of a cask rolled a long way: a flattened band in the snow with a ridge either side,
 * from x, y off to x1, y1. On the ground only.
 */
function rolled(sc: Scene, p: P): void {
  const { x, y } = p;
  const x1 = p.x1 ?? PW + 4;
  const y1 = p.y1 ?? y;
  const n = Math.ceil(Math.hypot(x1 - x, y1 - y));
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const cx = x + (x1 - x) * t;
    const cy = y + (y1 - y) * t + Math.sin(t * 5) * 1.5;
    // Pressed down in the middle, a little heaped along the near side.
    for (let dy = -3; dy <= 3; dy++) {
      const s = dy === 3 ? 0.95 : dy === -3 ? 0.78 : 0.66 + 0.05 * hash2(Math.round(cx) >> 1, dy, 86);
      ground(sc, cx, cy + dy, R.snow, s);
    }
  }
}

/**
 * A length of drystone dyke, the stones piled without mortar, snow along the top: from x, y to
 * x1, y1 (feet), h high.
 */
function dyke(sc: Scene, p: P): void {
  const { x, y } = p;
  const x1 = p.x1 ?? x + 40;
  const y1 = p.y1 ?? y;
  const h = p.h ?? 9;
  const seed = p.seed ?? 3;
  const n = Math.ceil(Math.hypot(x1 - x, y1 - y));
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const fx = x + (x1 - x) * t;
    const fy = y + (y1 - y) * t;
    // Gaps where it has fallen, and its height wandering.
    if (vnoise(t * 6, 2, seed) < 0.22) continue;
    const top = Math.round(h * (0.65 + 0.35 * vnoise(t * 9, 3, seed)));
    for (let j = 0; j < top; j++) {
      const py = Math.round(fy - j);
      const px = Math.round(fx);
      const s = coursed(px * 1.2, py * 1.6 + seed, seed, 3);
      if (j === top - 1) sc.put(px, py, R.snow, 0.95, Math.round(fy));
      else sc.put(px, py, R.rock, s * 0.9 + 0.12, Math.round(fy));
    }
    sc.blockRect(fx - 1, fy - 2, fx + 1, fy + 1);
  }
}

/**
 * A standing stone with strokes cut over all its face in rows, each row shorter than the one above
 * it, and below the last, clean stone.
 */
function tallystone(sc: Scene, p: P): void {
  const { x, y } = p;
  const h = p.h ?? 30;
  const seed = p.seed ?? 5;
  for (let py = y - h; py < y; py++) {
    const t = (y - py) / h;
    const hw = 5.5 * (1 - 0.35 * t * t) + (vnoise(py * 0.25, 3, seed) - 0.5) * 1.6;
    for (let px = Math.floor(x - hw); px <= x + hw; px++) {
      const nx = (px - x) / hw;
      if (t > 0.94 - 0.05 * Math.abs(nx)) sc.put(px, py, R.snow, nx < 0.3 ? 0.97 : 0.66, y);
      else sc.put(px, py, R.rock, 0.58 - 0.28 * nx + (fbm(px * 0.3, py * 0.2, seed, 3) - 0.5) * 0.22, y);
    }
  }
  // The rows: short strokes, cut dark, getting shorter down the stone.
  const rows = Math.floor((h - 10) / 3);
  for (let r = 0; r < rows; r++) {
    const ry = y - h + 5 + r * 3;
    const len = Math.max(1, Math.round(5 - r * 0.7));
    for (let k = 0; k < len; k++) {
      sc.put(x - 4 + k * 2, ry, R.rock, 0.1, y);
      sc.put(x - 4 + k * 2, ry + 1, R.rock, 0.16, y);
    }
  }
  sc.blockEllipse(x, y - 1, 5, 2.5);
}

/** A barrel stood on end with its staves stove in, frozen fish showing in the break. */
function stove(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let py = y - 15; py < y; py++) {
    const t = (y - py) / 15;
    const hw = 6 + 1.5 * Math.sin(t * Math.PI);
    for (let px = Math.floor(x - hw); px <= x + hw; px++) {
      const nx = (px - x) / hw;
      // Broken off at different heights.
      const stave = Math.floor((px - x + 20) / 3);
      const cut = y - 15 + Math.floor(hash2(stave, 1, 87) * 7) + (nx > 0.2 && nx < 0.8 ? 5 : 0);
      if (py < cut) continue;
      const hole = nx > 0.2 && nx < 0.8 && py < y - 6;
      const band = py === y - 4;
      if (hole) sc.put(px, py, (px + py) % 3 ? R.metal : R.ink, (px + py) % 3 ? 0.55 + 0.3 * hash2(px, py, 88) : 0, y);
      else sc.put(px, py, band ? R.metal : R.wood, band ? 0.5 - 0.3 * nx : 0.5 - 0.3 * nx - ((px - x + 20) % 3 === 0 ? 0.14 : 0), y);
    }
  }
  // A stave sprung loose, lying by it.
  line(sc, x + 8, y + 1, x + 16, y - 1, R.wood, 0.45, y, 1.2);
  sc.blockEllipse(x, y - 1, 8, 2.5);
}

const shaded = (fn: (sc: Scene, p: P) => void, dx: number, rx: number, ry: number) => ({
  draw: fn,
  shadow: (sc: Scene, p: P, def: { kind: string }): void => void (def.kind === 'outdoor' && sc.shadowEllipse(p.x + dx, p.y + 1, rx, ry)),
});
const draw = (fn: (sc: Scene, p: P) => void) => ({ draw: fn });

Object.assign(PROPS, {
  tollhouse: shaded(tollhouse, 8, 38, 4),
  chain: draw(chain),
  timbers: shaded(timbers, 6, 28, 3.5),
  icetongue: draw(icetongue),
  landing: draw(landing),
  bigtent: shaded(bigtent, 16, 30, 4),
  ledger: shaded(ledger, 3, 17, 2.5),
  snowseat: shaded(snowseat, 3, 10, 2),
  rolled: draw(rolled),
  dyke: draw(dyke),
  tallystone: shaded(tallystone, 7, 10, 2.5),
  stove: shaded(stove, 4, 10, 2.5),
});

// Referenced so bundlers keep the registration above when this file is imported for its effect.
export const PASSES_READY = PW > 0;

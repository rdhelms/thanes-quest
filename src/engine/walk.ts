// Working out where the player can walk in a picture: used to check hand-made rooms, and to make
// sure generated ones can be crossed.

import { PH, PW, footOf, type Scene } from './scene';

/** Mark every ground pixel the player could stand on, starting from one point. */
export function reachable(sc: Scene, sx: number, sy: number, shut?: (x: number, y: number) => boolean): Uint8Array {
  const foot = footOf();
  const seen = new Uint8Array(PW * foot);
  // Exactly where the player's feet may be: below the top of the ground and above the foot of the
  // picture (stepping past either is leaving the room), and clear to either side. `shut` marks
  // ground that is not to be crossed.
  const { ctl } = sc;
  const free = (x: number, y: number): boolean => {
    if (y <= sc.walkTop || y >= foot - 2 || x < 4 || x >= PW - 4) return false;
    if (y >= PH) return !sc.blocked(x, y) && !sc.blocked(x - 4, y) && !sc.blocked(x + 4, y) && !shut?.(x, y);
    const i = y * PW + x;
    return !ctl[i] && !ctl[i - 4] && !ctl[i + 4] && !shut?.(x, y);
  };
  // Every point goes on the pile once at most, marked as it does.
  const pile = new Int32Array(PW * foot);
  let n = 0;
  const add = (x: number, y: number): void => {
    const i = y * PW + x;
    if (seen[i] || !free(x, y)) return;
    seen[i] = 1;
    pile[n++] = i;
  };
  // Start from the nearest free spot, as arriving players are nudged the same way.
  for (let r = 0; r < 60 && !n; r += 2)
    for (let k = 0; k < 16 && !n; k++) add(Math.round(sx + Math.cos((k / 16) * Math.PI * 2) * r), Math.round(sy + Math.sin((k / 16) * Math.PI * 2) * r * 0.5));
  while (n) {
    const i = pile[--n];
    const x = i % PW;
    const y = (i / PW) | 0;
    add(x + 2, y);
    add(x - 2, y);
    add(x + 1, y);
    add(x - 1, y);
    add(x, y + 1);
    add(x, y - 1);
  }
  return seen;
}

const mains = new WeakMap<Scene, Uint8Array>();

/**
 * The ground a room is really made of: everything that can be walked to from its middle. A patch
 * of free ground walled off from that (behind a tree at the edge, say) is not part of it, and
 * nobody should ever be put down there.
 */
export function mainGround(sc: Scene): Uint8Array {
  let seen = mains.get(sc);
  if (!seen || seen.length !== PW * footOf()) {
    seen = reachable(sc, PW / 2, Math.round((sc.walkTop + PH) / 2));
    for (const [x, y] of sc.grounds) {
      const more = reachable(sc, x, y);
      for (let i = 0; i < seen.length; i++) seen[i] |= more[i];
    }
    mains.set(sc, seen);
  }
  return seen;
}

/**
 * The nearest point of a room's real ground to somewhere, which may be that very point. `margin`
 * keeps the answer that far in from the side edges.
 */
export function nearestGround(sc: Scene, x: number, y: number, margin = 7): [number, number] {
  const ground = mainGround(sc);
  // Somewhere with a step to be taken from it: a foothold no wider than a boot, between a tree and a cliff, is no place to be.
  const roomy = (px: number, py: number): boolean => ground[py * PW + px] === 1 && [[2, 0], [-2, 0], [0, 1], [0, -1]].some(([dx, dy]) => ground[(py + dy) * PW + px + dx] === 1);
  const good = (px: number, py: number): boolean => px >= margin && px < PW - margin && py > sc.walkTop && py < footOf() - 2 && roomy(px, py);
  const [rx, ry] = [Math.round(x), Math.round(y)];
  if (rx >= 0 && rx < PW && ry >= 0 && ry < footOf() && roomy(rx, ry)) return [x, y];
  for (let r = 2; r < 220; r += 2)
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const px = Math.round(x + Math.cos(a) * r);
      const py = Math.round(y + Math.sin(a) * r * 0.5);
      if (good(px, py)) return [px, py];
    }
  return [x, y];
}

/** How much of somebody standing here shows, 0 to 1, past whatever stands in front of them. */
export function showing(sc: Scene, x: number, y: number): number {
  let all = 0;
  let seen = 0;
  for (let py = Math.max(0, y - 32); py <= y; py++)
    for (let px = Math.max(0, x - 4); px <= Math.min(PW - 1, x + 4); px++) {
      all++;
      if (!(sc.pri[py * PW + px] > y)) seen++;
    }
  return seen / all;
}

/**
 * Where somebody walking in at the edge of a picture comes into it: here, or if a tree or a wall
 * would hide them, the nearest spot a few steps along the edge or in from it where they show.
 */
export function inSight(sc: Scene, x: number, y: number, upright = false): [number, number] {
  const [rx, ry] = [Math.round(x), Math.round(y)];
  if (showing(sc, rx, ry) >= 0.4) return [x, y];
  const ground = mainGround(sc);
  let best: [number, number] = [x, y];
  let least = Infinity;
  if (upright) {
    // Along the top or the foot of the picture, as far as the end of a house.
    const down = ry < (sc.walkTop + footOf()) / 2 ? 1 : -1;
    for (let dy = 0; dy <= 28; dy += 2)
      for (let dx = -96; dx <= 96; dx += 4) {
        const [px, py] = [rx + dx, ry + dy * down];
        const cost = Math.abs(dx) + dy * 2.5;
        if (cost < least && px > 12 && px < PW - 13 && py > sc.walkTop && py < footOf() - 2 && ground[py * PW + px] === 1 && showing(sc, px, py) >= 0.6) [best, least] = [[px, py], cost];
      }
    return best;
  }
  const inward = rx < PW / 2 ? 1 : -1;
  for (let dx = 0; dx <= 40; dx += 4)
    for (let dy = -44; dy <= 44; dy += 4) {
      const [px, py] = [rx + dx * inward, ry + dy];
      const cost = dx + Math.abs(dy) * 1.5;
      if (cost < least && py > sc.walkTop && py < footOf() - 2 && ground[py * PW + px] === 1 && showing(sc, px, py) >= 0.6) [best, least] = [[px, py], cost];
    }
  return best;
}

/** Could the player get within reach of a point? */
export function canReach(seen: Uint8Array, x: number, y: number, d: number): boolean {
  for (let py = Math.max(0, Math.floor(y - d / 2)); py <= Math.min(footOf() - 1, y + d / 2); py++)
    for (let px = Math.max(0, Math.floor(x - d)); px <= Math.min(PW - 1, x + d); px++)
      if (seen[py * PW + px] && Math.hypot(px - x, (py - y) * 2) <= d) return true;
  return false;
}


/** Which of a room's edges cannot be walked to from the ground reachable in `seen`. */
export function blockedEdges(seen: Uint8Array, walkTop: number, sides: string): string[] {
  const col = (x: number): boolean => {
    for (let y = walkTop; y < footOf(); y++) if (seen[y * PW + x]) return true;
    return false;
  };
  const row = (y: number): boolean => {
    for (let x = 0; x < PW; x++) if (seen[y * PW + x]) return true;
    return false;
  };
  const open: Record<string, boolean> = { w: col(7), e: col(PW - 8), n: row(walkTop + 1), s: row(footOf() - 3) };
  return [...sides].filter((side) => !open[side]);
}

/** One tick of walking: the direction held, and where it leaves the walker. */
export interface Pace {
  dx: number;
  dy: number;
  x: number;
  y: number;
}

/**
 * The way from one point to as near another as the ground allows, round whatever stands between:
 * one pace per tick, moving exactly as a walker does (two across, then one up or down, each only
 * if the ground is free). `shut` marks ground not to be set foot on. `side` is how far in from
 * the side edges a walker must stay.
 */
export function routeTo(sc: Scene, sx: number, sy: number, tx: number, ty: number, shut: (x: number, y: number) => boolean = () => false, side = 6): Pace[] {
  const free = (x: number, y: number): boolean =>
    x >= side && x <= PW - 1 - side && y > sc.walkTop && y < footOf() - 2 && !sc.blocked(x, y) && !sc.blocked(x - 4, y) && !sc.blocked(x + 4, y) && !shut(x, y);
  const [x0, y0] = [Math.round(sx), Math.round(sy)];
  // Where each point was reached from, and by which of the eight directions (0 is unvisited).
  const from = new Int32Array(PW * footOf()).fill(-1);
  const how = new Uint8Array(PW * footOf());
  const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const start = y0 * PW + x0;
  from[start] = start;
  const queue = [start];
  let best = start;
  let bestD = Math.hypot(x0 - tx, (y0 - ty) * 2);
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head];
    const x = i % PW;
    const y = (i / PW) | 0;
    const d = Math.hypot(x - tx, (y - ty) * 2);
    if (d < bestD) [best, bestD] = [i, d];
    for (let k = 0; k < 8; k++) {
      const [dx, dy] = DIRS[k];
      const nx = dx && free(x + dx * 2, y) ? x + dx * 2 : x;
      const ny = dy && free(nx, y + dy) ? y + dy : y;
      // A pace that is half refused (sliding along a wall) is left to the straight ones.
      if ((dx && nx === x) || (dy && ny === y)) continue;
      const n = ny * PW + nx;
      if (from[n] >= 0) continue;
      from[n] = i;
      how[n] = k;
      queue.push(n);
    }
  }
  const paces: Pace[] = [];
  for (let i = best; i !== start; i = from[i]) paces.push({ dx: DIRS[how[i]][0], dy: DIRS[how[i]][1], x: i % PW, y: (i / PW) | 0 });
  return paces.reverse();
}

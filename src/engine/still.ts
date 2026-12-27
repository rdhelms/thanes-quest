// The still country beyond the north gate, where a word has held the weather for a hundred years:
// snow that hangs in the air, a raven stopped at the top of a wingbeat, a town a long way off
// with no smoke over it, and the hollow where she kneels. Importing this file registers the props.

import { LAYERS } from './layers';
import { R } from './palette';
import { PROPS, threads } from './props';
import { PH, PW, Scene } from './scene';
import { clamp, fbm, hash2, vnoise } from './noise';
import type { PropDef } from './types';

type P = PropDef;

/**
 * A town a long way off, standing on the horizon at y: a long row of roofs under snow, with
 * towers over them, grey-blue with distance, and no smoke over any of it. `w` wide. v: 'thaw' is
 * the same town with the snow sliding off its roofs.
 */
function town(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 90;
  const seed = p.seed ?? 1;
  const thaw = p.v === 'thaw';
  // Bigger (nearer) towns are a little darker: the air between is thinner.
  const near = clamp((w - 60) / 80);
  const wall = 0.26 - 0.1 * near;
  const put = (px: number, py: number, ramp: number, shade: number): void => sc.put(px, py, ramp, shade, 1);
  /** A building: a wall `h` high, and over it a pitched roof under snow. */
  const house = (x0: number, bw: number, h: number, pitch: number): void => {
    for (let py = y - h; py < y; py++) for (let px = x0; px < x0 + bw; px++) put(px, py, R.snow, wall + (px === x0 ? -0.06 : 0));
    const peak = Math.max(2, Math.round(bw * pitch));
    for (let k = 0; k < peak; k++) {
      const half = (bw / 2 + 1) * (1 - k / peak);
      const cx = x0 + bw / 2 - 0.5;
      for (let px = Math.round(cx - half); px <= Math.round(cx + half); px++) {
        // The snow on the roof, with its dark eave under it; thawing, it is sliding off in patches.
        const bare = thaw && hash2(px, k, seed + 9) < 0.5 - 0.3 * (k / peak);
        put(px, y - h - 1 - k, bare ? R.rock : R.snow, bare ? 0.32 : 0.92 + 0.08 * (k / peak) - (px > cx ? 0.12 : 0));
      }
    }
    for (let px = x0 - 1; px <= x0 + bw; px++) put(px, y - h, R.snow, wall - 0.12);
  };
  /** A tower: tall, square, with a pointed cap, and a dark window near the top. */
  const tower = (cx: number, tw: number, h: number): void => {
    const x0 = Math.round(cx - tw / 2);
    for (let py = y - h; py < y; py++) for (let px = x0; px < x0 + tw; px++) put(px, py, R.snow, wall + 0.04 - (px === x0 ? 0.06 : 0) + (px === x0 + tw - 1 ? 0.06 : 0));
    put(Math.round(cx), y - h + 3, R.stone, 0.2);
    put(Math.round(cx), y - h + 4, R.stone, 0.2);
    const cap = Math.round(tw * 1.1);
    for (let k = 0; k < cap; k++) {
      const half = (tw / 2 + 0.6) * (1 - k / cap);
      for (let px = Math.round(cx - half); px <= Math.round(cx + half - 0.5); px++) {
        const bare = thaw && hash2(px, k, seed + 11) < 0.4;
        put(px, y - h - 1 - k, bare ? R.rock : R.snow, bare ? 0.3 : px >= cx ? 0.78 : 0.96);
      }
    }
  };
  // Behind: a long low line of roofs. In front of it, the taller houses, and the towers among them.
  for (let px = Math.round(x - w / 2); px < x + w / 2; px += 5) house(px, 5, 2 + Math.floor(hash2(px, 1, seed) * 2), 0.5);
  const towers = [[-0.34, 0.5], [-0.05, 1], [0.12, 0.7], [0.38, 0.45]];
  const scale = w / 90;
  for (let px = Math.round(x - w / 2 + 2); px < x + w / 2 - 6; ) {
    const bw = 6 + Math.floor(hash2(px, 2, seed) * 6 * scale);
    house(px, bw, 4 + Math.floor(hash2(px, 3, seed) * 4 * scale), 0.45 + 0.2 * hash2(px, 4, seed));
    px += bw + 1 + Math.floor(hash2(px, 5, seed) * 3);
  }
  for (const [at, tall] of towers) tower(x + at * w, Math.max(3, Math.round(5 * scale)), Math.round((10 + 16 * tall) * scale));
  // The snow drifted up against the foot of it all.
  for (let px = Math.round(x - w / 2 - 4); px < x + w / 2 + 4; px++) {
    const drift = 1 + Math.round(1.5 * vnoise(px * 0.2, 1, seed));
    for (let k = 0; k < drift; k++) put(px, y - k, R.snow, 0.78 + 0.06 * k);
  }
}

/**
 * A raven stopped in the air at the top of a wingbeat, wings half open and raised, head turned
 * to one side, one eye catching the light. Drawn over whatever is behind it at (x, y).
 */
function raven(sc: Scene, p: P): void {
  // Head to the left, tail to the right, both wings raised behind it to the top of the beat, the
  // long feathers of their ends spread like fingers. '#' black, '+' the blue-black sheen along the
  // wing, 'e' the eye toward you, 'b' the beak.
  const art = [
    '.................#..#..........#..#...',
    '................#..#..........#..#....',
    '...............#.###.........#.###....',
    '..............#.####........#.####....',
    '.............######........######.....',
    '............######+.......######+.....',
    '...........######+.......######+......',
    '..........######+.......######+.......',
    '.........######+.......######+........',
    '........######+.......######+.........',
    '.......######+......+######+..........',
    '......######++....++######............',
    '...e########+++++######...............',
    '.bb#####################..###.........',
    'b..######################+#####.......',
    '.....#####################..####......',
    '........#############.........###.....',
    '...........######..............#......',
    '............#..#......................',
  ];
  const ox = p.x - 19;
  const oy = p.y - 12;
  art.forEach((row, j) =>
    [...row].forEach((ch, i) => {
      if (ch === '.') return;
      const [ramp, shade] = ch === '+' ? [R.blue, 0.12] : ch === 'e' ? [R.ice, 0.95] : ch === 'b' ? [R.rock, 0.3] : [R.stone, j < 12 ? 0.15 : 0.07];
      // In front of the snow it hangs in, so that the snow's haze does not swallow it.
      sc.put(ox + i, oy + j, ramp, shade, 101);
    }),
  );
}

/**
 * The old road, running straight north from the foot (x, y) for `h` rows: as wide as a cart (`w`, at
 * its foot), and flagged. Under snow nobody has trodden there is only the lie of it to be seen, a
 * shallow trough between two edges. v: 'flags' is with the snow going, and its stones showing through in
 * places. It is ground, and lies under everything that stands on it.
 */
function oldroad(sc: Scene, p: P): void {
  const [h, w, seed] = [p.h ?? 80, p.w ?? 40, p.seed ?? 1];
  for (let py = Math.max(0, p.y - h); py < Math.min(PH, p.y); py++) {
    const near = clamp((py - (p.y - h)) / h);
    const half = (w / 2) * (0.42 + 0.58 * near);
    for (let px = Math.floor(p.x - half - 2); px <= p.x + half + 2; px++) {
      const i = py * PW + px;
      if (px < 0 || px >= PW || sc.pri[i] || sc.ramp[i] !== R.snow) continue;
      const d = px + 0.5 - p.x;
      const a = Math.abs(d) + (vnoise(py * 0.18, d > 0 ? 1 : 2, seed) - 0.5) * 2.4;
      if (a > half) continue;
      // Lit from the left: the near side of the trough is in its own shadow, and the far side catches the light.
      const rim = half - a;
      if (rim < 2.6) [sc.ramp[i], sc.shade[i]] = [R.snow, d < 0 ? 0.52 + 0.08 * rim : 1];
      else sc.shade[i] = clamp(sc.shade[i] * 0.93);
      if (p.v !== 'flags' || rim < 1 || fbm(px * 0.06, py * 0.11, seed + 3, 3) > 0.5) continue;
      // The flags: long ones, laid across, in courses that get closer together the further off they are.
      const deep = 3 + Math.round(4 * near);
      const row = Math.floor(py / deep);
      const along = (d / half) * 2.5 + (row & 1 ? 0.5 : 0);
      const seam = py % deep === 0 || Math.abs(along - Math.round(along)) < 0.09;
      [sc.ramp[i], sc.shade[i]] = [R.rock, seam ? 0.12 : 0.42 + 0.26 * hash2(Math.floor(along + 0.5), row, seed)];
    }
  }
}

/**
 * Snow that hangs in the air and does not fall. A band of it right across the picture, down to y
 * and `h` deep. The far part of it (the top of the band) is so thick that the air is more snow than
 * air, and whatever is beyond shows through it as through a fog; nearer, the flakes stand apart,
 * each a small cold point, and the nearest are crystals. With `w`, a way has been pushed through
 * the middle of it, that wide: its walls stand sharp, and blue in their own shadow. v: 'wall' is
 * snow so thick at the foot of the band that there is no going between the flakes.
 */
function hangsnow(sc: Scene, p: P): void {
  const h = p.h ?? 40;
  const gap = p.w ?? 0;
  const seed = p.seed ?? 1;
  const top = p.y - h;
  // The way through runs off toward the horizon (`r`), narrowing as it goes, as a road does.
  const hz = p.r ?? p.y - 44;
  const inGap = (px: number, py: number): boolean => {
    if (gap <= 0 || py < hz) return false;
    const narrow = p.y - hz > 0 ? clamp((py - hz) / Math.min(p.y - hz, 44)) : 1;
    return Math.abs(px - PW / 2) < (gap / 2) * narrow + (vnoise(py * 0.3, 1, seed) - 0.5) * 3 * narrow;
  };
  for (let py = Math.max(0, top); py < Math.min(PH, p.y); py++) {
    // 0 at the near edge of the band, 1 at the far edge.
    const t = (p.y - py) / h;
    const fog = clamp(t * 1.1 - 0.15);
    for (let px = 0; px < PW; px++) {
      const i = py * PW + px;
      const open = inGap(px, py);
      const edge = gap > 0 && !open && (inGap(px - 2, py) || inGap(px + 2, py) || inGap(px - 3, py) || inGap(px + 3, py));
      const wall = p.v === 'wall' ? clamp(1 - (p.y - py) / 40 + (vnoise(px * 0.05, 3, seed) - 0.5) * 0.5) : 0;
      // The fog: whatever is behind goes pale, as if seen through gauze, and the more so the
      // further off it is. Not in the way the word made, where the air is clear.
      if (!open && fog > 0 && sc.pri[i] <= p.y) {
        const was = sc.ramp[i] === R.snow || sc.ramp[i] === R.sky || sc.ramp[i] === R.ice ? sc.shade[i] : sc.shade[i] * 0.55;
        const veil = fog * (0.45 + 0.2 * vnoise(px * 0.04, py * 0.07, seed + 3));
        sc.put(px, py, R.snow, clamp(was + (0.9 - was) * veil), sc.pri[i]);
      }
      if (open) continue;
      // The flakes: far ones a single pale blue point among many, near ones apart, white, with a
      // blue shadow under them.
      const n = hash2(px, py, seed);
      const dense = 0.03 + 0.1 * t + 0.5 * wall + (edge ? (wall ? 0.9 : 0.3) : 0);
      if (n > dense) continue;
      const blue = hash2(px, py, seed + 1);
      if (wall && edge) sc.put(px, py, R.ice, 0.3 + 0.3 * blue, p.y);
      else if (t > 0.45 || edge || wall > 0.1) sc.put(px, py, blue < 0.55 ? R.ice : R.snow, blue < 0.55 ? 0.5 + 0.3 * blue : 1, p.y);
      else {
        sc.put(px, py, R.snow, 1, p.y);
        sc.put(px, py + 1, R.ice, 0.45 + 0.2 * blue, p.y);
      }
    }
  }
  // The nearest: crystals, a few pixels across, standing in the air at the foot of the band.
  for (let k = 0; k < Math.round(h * 0.6); k++) {
    const px = Math.floor(hash2(k, 1, seed + 6) * PW);
    const py = Math.floor(p.y - h * 0.45 * hash2(k, 2, seed + 6));
    if (inGap(px, py) || inGap(px - 2, py) || inGap(px + 2, py)) continue;
    sc.put(px, py, R.snow, 1, p.y);
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) sc.put(px + dx, py + dy, R.ice, 0.62, p.y);
  }
  // The walls of the way through, blue in their own shadow, and its floor too.
  if (gap > 0)
    for (let py = Math.max(0, top); py < Math.min(PH, p.y); py++)
      for (let px = Math.round(PW / 2 - gap / 2 - 3); px <= PW / 2 + gap / 2 + 3; px++) {
        if (!inGap(px, py)) continue;
        const d = Math.min(Math.abs(px - (PW / 2 - gap / 2)), Math.abs(px - (PW / 2 + gap / 2)));
        if (d < 2 && hash2(px, py, seed + 7) < 0.6) sc.put(px, py, R.ice, 0.55, p.y);
      }
}

/**
 * The hollow she kneels in, at (x, y): a bowl trodden down into the snow, `w` across, shadowed
 * blue inside, with a lip of drift round it lit along its far side. In front of where she kneels
 * is the drift she keeps her hands on. v says what it shows:
 *   'drift'   a smooth low drift (what anybody would see)
 *   'window'  the drift wiped clear as a window by ORUN, and under it a small boy curled on his
 *             side facing her, with his breath hanging white in front of his mouth, not finished
 *   'boy'     the drift gone, and the boy lying in the open, snow settling on him
 *   'bare'    only the hollow, while she is still kneeling in it
 *   'empty'   only the hollow, and the print of two knees
 *   'both'    the hollow, the print of two knees, and a smaller hollow in front of them
 */
function hollow(sc: Scene, p: P): void {
  const { x, y } = p;
  const rx = (p.w ?? 100) / 2;
  const ry = rx * 0.24;
  const v = p.v ?? 'drift';
  // The bowl: deeper toward its middle, and lit from the upper left, so the near inside wall is
  // in shadow and the far one catches the light.
  for (let dy = -Math.ceil(ry) - 2; dy <= Math.ceil(ry) + 2; dy++)
    for (let dx = -Math.ceil(rx) - 3; dx <= Math.ceil(rx) + 3; dx++) {
      const d = Math.hypot(dx / rx, dy / ry);
      const px = x + dx;
      const py = y + dy;
      if (py < 0 || py >= PH || px < 0 || px >= PW || sc.pri[py * PW + px] !== 0) continue;
      if (d < 1) {
        const depth = 1 - d * d;
        const lit = dy < 0 ? 0.08 : -0.1;
        sc.put(px, py, R.snow, clamp(0.72 - 0.26 * depth + lit * d + 0.03 * vnoise(px * 0.2, py * 0.3, 41)), 0);
      } else if (d < 1.22) {
        // The lip of drift: bright on the far side, where the light falls on it; grey on the near.
        const far = dy < 0;
        sc.put(px, py, R.snow, far ? 1 : d < 1.08 ? 0.7 : 0.86, 0);
      }
    }
  const ground = (px: number, py: number, ramp: number, shade: number, base = 0): void => sc.put(x + px, y + py, ramp, shade, base);
  if (v === 'drift' || v === 'window') {
    // The drift, a smooth low hump in front of where she kneels, with her hands on it.
    const cx = 0;
    const cy = 6;
    for (let dy = -4; dy <= 2; dy++)
      for (let dx = -13; dx <= 13; dx++) {
        const top = -4 * Math.sqrt(Math.max(0, 1 - (dx / 13) ** 2));
        if (dy < top) continue;
        const win = v === 'window' && Math.abs(dx) < 11 && dy > top + 0.6 && dy < 2;
        ground(cx + dx, cy + dy, win ? R.ice : R.snow, win ? 0.62 + 0.18 * (dy - top < 1.6 ? 1 : 0) : dy - top < 1 ? 1 : 0.9 - 0.06 * (dy + 4) - 0.1 * clamp(dx / 13), y + cy + 2);
      }
    if (v === 'window') {
      // Under the ice: a small boy curled on his side, facing her, knees drawn up.
      const by = cy;
      const bx = cx;
      const base = y + cy + 3;
      // Coat (red), legs drawn up (brown), boots (dark).
      for (let dx = -5; dx <= 2; dx++) for (let dy = -1; dy <= 1; dy++) ground(bx + dx, by + dy, R.red, dy < 0 ? 0.62 : 0.45, base);
      for (const [dx, dy] of [[3, 0], [4, 0], [4, 1], [3, 1], [2, 1]]) ground(bx + dx, by + dy, R.brown, 0.55, base);
      ground(bx + 5, by + 1, R.leather, 0.2, base);
      ground(bx + 5, by, R.leather, 0.2, base);
      // Head, toward her (up and to the left), with a cap of brown hair.
      for (const [dx, dy] of [[-7, -1], [-8, -1], [-7, 0], [-8, 0], [-6, -1]]) ground(bx + dx, by + dy, R.skin, 0.75, base);
      for (const [dx, dy] of [[-8, -2], [-7, -2], [-6, -2], [-9, -1]]) ground(bx + dx, by + dy, R.brown, 0.5, base);
      // The mouth a little open, and in front of it his breath, a small white cloud, halfway out.
      ground(bx - 9, by, R.skin, 0.3, base);
      for (const [dx, dy, s] of [[-11, 0, 1], [-12, -1, 1], [-12, 0, 1], [-13, -1, 0.9], [-11, -1, 0.85], [-13, 0, 0.8]] as const) ground(bx + dx, by + dy, R.white, s, base);
    }
  }
  if (v === 'boy') {
    // In the open now, in a hollow the snow is filling: the same small shape, gone still, with
    // the snow beginning to lie on his coat.
    const by = 6;
    const base = y + by + 3;
    for (let dx = -5; dx <= 2; dx++) for (let dy = -1; dy <= 1; dy++) ground(dx, by + dy, hash2(dx, dy, 5) < 0.3 ? R.snow : R.red, hash2(dx, dy, 5) < 0.3 ? 0.95 : dy < 0 ? 0.62 : 0.45, base);
    for (const [dx, dy] of [[3, 0], [4, 0], [4, 1], [3, 1], [2, 1]]) ground(dx, by + dy, R.brown, 0.5, base);
    for (const [dx, dy] of [[-7, -1], [-8, -1], [-7, 0], [-8, 0], [-6, -1]]) ground(dx, by + dy, R.skin, 0.62, base);
    for (const [dx, dy] of [[-8, -2], [-7, -2], [-6, -2], [-9, -1]]) ground(dx, by + dy, R.brown, 0.45, base);
  }
  if (v === 'empty' || v === 'both' || v === 'boy') {
    // The print of two knees, where she knelt.
    for (const kx of [-3, 3]) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 0; dy++) ground(kx + dx, dy - 2, R.snow, 0.5, 0);
  }
  if (v === 'both') for (let dx = -9; dx <= 9; dx++) for (let dy = -2; dy <= 2; dy++) if ((dx / 9) ** 2 + (dy / 2.4) ** 2 < 1) ground(dx, 6 + dy, R.snow, 0.62 + 0.04 * dy, 0);
}

/**
 * The horn box, open, in her hands, at (x, y): with v 'dull', the coal in it as grey as it was; with
 * 'awake', gone from grey to orange, and the light of it on her hands and on the snow.
 */
function coalbox(sc: Scene, p: P): void {
  const { x, y } = p;
  const base = y + 4;
  const awake = p.v === 'awake';
  if (awake)
    for (let dy = -7; dy <= 7; dy++)
      for (let dx = -14; dx <= 14; dx++) {
        const d = Math.hypot(dx / 14, dy / 7);
        if (d < 1 && dy > 1 && hash2(x + dx, y + dy, 71) > d * 0.9 + 0.12) sc.put(x + dx, y + dy, R.cream, 0.95 - 0.3 * d, 1);
      }
  // Her two hands, cupped round it, and the ring on one.
  for (const s of [-1, 1]) for (let dy = -1; dy <= 1; dy++) sc.put(x + s * 4, y + dy, R.white, dy < 0 ? 0.8 : 0.6, base);
  sc.put(x - 4, y, R.gold, 0.95, base);
  for (let dx = -3; dx <= 3; dx++) {
    sc.put(x + dx, y + 1, R.leather, 0.25, base);
    sc.put(x + dx, y, R.leather, 0.6, base);
    if (Math.abs(dx) < 3) {
      sc.put(x + dx, y - 1, awake ? R.fire : R.rock, awake ? 0.75 + 0.25 * (1 - Math.abs(dx) / 3) : 0.5, base);
      if (Math.abs(dx) < 2) sc.put(x + dx, y - 2, awake ? R.fire : R.rock, awake ? 0.85 : 0.65, base);
    }
  }
}

/**
 * The boy in her arms, held against her, over the figure of her kneeling at (x, y): his head on her
 * shoulder, his legs across her lap, her sleeves round him, and the snow still on his coat. `w`
 * brings it in front of somebody standing (the Thane, with him in the hall), whose feet are lower.
 */
function gathered(sc: Scene, p: P): void {
  const { x, y } = p;
  const base = y + (p.w ?? 3);
  const put = (dx: number, dy: number, ramp: number, shade: number): void => sc.put(x + dx, y + dy, ramp, shade, base);
  // Row by row, from his hair down: h hair, s skin, e a shut eye, r and R his red coat, w the snow
  // on it, l his legs over her arm, b boots, f and F her sleeves, k her hands, and o the edge that
  // tells him from her.
  const ART = [
    '  ohhhho        ',
    ' ohhhhhho       ',
    ' ohhsssso       ',
    ' ohsseseo       ',
    ' oosssssoo      ',
    ' offsssrwwo     ',
    ' ofFrrrrrrwoo   ',
    ' ofFFrrrrrrrroo ',
    '  offFFrrRRRllo ',
    '  ooffFFFkkRlllo',
    '    ooffFFkkollo',
    '      ooooo olbo',
    '            obbo',
    '             oo ',
  ];
  const INK: Record<string, [number, number]> = {
    h: [R.brown, 0.55], s: [R.skin, 0.85], e: [R.brown, 0.15], r: [R.red, 0.68], R: [R.red, 0.4], w: [R.snow, 1], l: [R.brown, 0.75], b: [R.leather, 0.3],
    f: [R.fur, 0.85], F: [R.fur, 0.5], k: [R.white, 0.9], o: [R.ink, 0],
  };
  ART.forEach((row, j) => [...row].forEach((c, i) => INK[c] && put(i - 8, j - 19, INK[c][0], INK[c][1])));
}

/** A breath going out of somebody lying at (x, y): a long thin thread of white, up toward the roof. */
function breath(sc: Scene, p: P): void {
  for (let k = 0; k < 46; k++) {
    const px = Math.round(p.x - 3 - k * 0.5 + Math.sin(k * 0.22) * (1 + k * 0.05));
    const s = clamp(1.05 - k * 0.014);
    if (k % 5 === 4 && k > 20) continue;
    sc.put(px, p.y - k, R.white, s, 124);
    if (k > 8 && k % 3) sc.put(px + 1, p.y - k, R.white, s * 0.8, 124);
  }
}

/** Her two hands, spread flat on the drift in front of her, pale with cold; a brass ring on one. */
function hands(sc: Scene, p: P): void {
  for (const side of [-1, 1])
    for (let dx = 0; dx < 3; dx++) {
      sc.put(p.x + side * (3 + dx), p.y, R.white, 0.75 - 0.15 * dx, p.y + 1);
      if (dx < 2) sc.put(p.x + side * (3 + dx), p.y - 1, R.white, 0.55, p.y + 1);
    }
  sc.put(p.x - 4, p.y, R.gold, 0.95, p.y + 2);
}

/** How each of the great landmarks looks from `d` cells off, standing on the skyline at (x, y): greatart.ts has them, and comes later. */
export const SKYLINE: Record<string, (put: (px: number, py: number, shade?: number) => void, x: number, y: number, d: number) => void> = {};

/**
 * A place seen a long way off, on the horizon at (x, y): smaller and paler the more screens off it
 * is (`r`). v: 'oak' a great dead tree; 'gate' two square towers in a long wall; 'dolmen' a stone
 * table on its legs; 'smoke' one thread of smoke going straight up, 'smokes' eleven.
 */
function far(sc: Scene, p: P): void {
  const d = Math.max(1, p.r ?? 2);
  const { x } = p;
  // It stands on the country as it lies: over whatever is nearer than it is, and hides it.
  let y = p.y;
  if (sc.far) for (let py = 0; py < y; py++) {
    const off = sc.far[py * PW + clamp(Math.round(x), 0, PW - 1)] & 127;
    if (off && off < d * 15) y = py + 1;
  }
  // Blue-grey with the air between, the paler the further.
  const tone = clamp(0.5 + 0.08 * d, 0, 0.95);
  // Behind the nearer country: the forest on the horizon, and the snow on its tops, stand in front.
  const behind = (px: number, py: number): boolean => {
    px = Math.floor(px);
    py = Math.floor(py);
    if (px < 0 || px >= PW || py < 0 || py >= PH) return true;
    for (let k = 0; k < 4 && py + k < PH; k++) {
      const i = (py + k) * PW + px;
      if (sc.ramp[i] === R.pine && sc.pri[i] === 0) return true;
      if (k === 0 && sc.ramp[i] !== R.snow) break;
    }
    return false;
  };
  const put = (px: number, py: number, shade = tone): void => {
    if (behind(px, py)) return;
    if (shade >= 0.85) sc.put(px, py, R.snow, shade, 1);
    else sc.put(px, py, R.stone, shade, 1);
  };
  if (SKYLINE[p.v!]) SKYLINE[p.v!](put, x, y, d);
  else if (p.v === 'oak') {
    // A trunk and a crown of bare limbs, each forking twice.
    const h = Math.round(36 / d + 6);
    const t = Math.max(1, Math.round(4 / d));
    for (let py = y - Math.round(h * 0.5); py < y; py++) for (let dx = 0; dx < t; dx++) put(x + dx, py);
    const limb = (x0: number, y0: number, ang: number, len: number, k: number): void => {
      const [x1, y1] = [x0 + Math.cos(ang) * len, y0 - Math.sin(ang) * len];
      const w = Math.max(1, Math.round((k + 1) * 0.6 * (2 / d)));
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) + 1;
      for (let j = 0; j <= n; j++) for (let dx = 0; dx < w; dx++) put(x0 + ((x1 - x0) * j) / n + dx - (w >> 1), y0 + ((y1 - y0) * j) / n);
      if (k > 0) for (const turn of [-0.45, 0.4]) limb(x1, y1, ang + turn + (hash2(x0, y0, k) - 0.5) * 0.3, len * 0.66, k - 1);
    };
    for (const a of [Math.PI * 0.32, Math.PI * 0.55, Math.PI * 0.76]) limb(x + t / 2, y - h * 0.5, a, h * 0.32, 2);
  } else if (p.v === 'gate') {
    // The wall, running across as far as can be seen, and the two towers standing up out of it.
    const wall = Math.round(8 / d + 2);
    for (let px = 0; px < PW; px++) {
      const top = y - wall - Math.round(2 * vnoise(px * 0.08, 1, 5) / d);
      for (let py = top; py < y; py++) put(px, py, py === top ? 0.9 : tone + 0.06);
    }
    const th = Math.round(28 / d + 5);
    const tw = Math.max(2, Math.round(9 / d));
    for (const side of [-1, 1]) {
      const cx = x + side * Math.round(12 / d + 2);
      for (let py = y - wall - th; py < y - wall + 1; py++) for (let dx = 0; dx < tw; dx++) put(cx - (tw >> 1) + dx, py, tone - (dx === 0 ? 0.04 : 0));
      // Snow on the tops, and a crenel or two.
      for (let dx = 0; dx < tw; dx++) put(cx - (tw >> 1) + dx, y - wall - th - 1, dx % 2 ? 0.9 : tone);
    }
  } else if (p.v === 'dolmen') {
    // On a bare rise, over the forest between.
    const h = Math.round(14 / d + 3);
    const w = Math.round(20 / d + 4);
    const lift = 8;
    const half = Math.round(w * 1.6);
    for (let dx = -half; dx <= half; dx++) {
      const top = y - Math.round(lift * Math.cos(((dx / half) * Math.PI) / 2) ** 0.6);
      for (let py = top; py < y + 2; py++) put(x + dx, py, py === top ? 0.92 : clamp(tone + 0.18 - 0.02 * (y - py), 0, 0.84));
    }
    const yb = y - lift + 1;
    for (const side of [-1, 1]) for (let py = yb - h; py < yb; py++) for (let dx = 0; dx < Math.max(1, Math.round(3 / d)); dx++) put(x + side * Math.round(w * 0.3) + dx, py);
    for (let py = yb - h - Math.max(1, Math.round(4 / d)); py < yb - h; py++) for (let dx = -w / 2; dx < w / 2; dx++) put(Math.round(x + dx), py, py === yb - h - 1 ? tone : 0.9);
  } else if (p.v === 'smoke' || p.v === 'smokes') {
    threads(sc, x, y, d, p.v === 'smokes' ? 11 : 1, 0);
  }
}

/** The sea, from the horizon at y down to the stones h below it: grey water to the edge of seeing, in long low waves that are larger the nearer they come. */
function sea(sc: Scene, p: P): void {
  const h = p.h ?? 40;
  const seed = p.seed ?? 1;
  for (let k = 0; k < h; k++) {
    // How near this row is, 0 at the skyline and 1 at the quay.
    const near = k / h;
    for (let x = 0; x < PW; x++) {
      const swell = vnoise(x * (0.09 - 0.06 * near), (k * k) / (4 + h * near * 1.4) + seed, seed);
      const crest = vnoise(x * 0.16, k * 0.9, seed + 3) * (0.5 + 0.5 * swell);
      if (near > 0.12 && swell > 0.62 && crest > 0.52) sc.put(x, p.y + k, R.ice, 0.35 + 0.5 * crest, 1);
      else sc.put(x, p.y + k, R.water, 0.86 - 0.42 * near + 0.34 * (swell - 0.5), 1);
    }
  }
  // Where it meets the sky there is a line, and it is the straightest thing in the picture.
  for (let x = 0; x < PW; x++) sc.put(x, p.y, R.water, 0.5, 1);
}

/** The edge of a quay, from side to side at y: dressed stones, dark below, with iron rings let into them. */
function quay(sc: Scene, p: P): void {
  const seed = p.seed ?? 1;
  for (let x = 0; x < PW; x++) {
    const stone = Math.floor((x + 9 * hash2(Math.floor(x / 23), 1, seed)) / 23);
    const joint = Math.floor((x + 9 * hash2(Math.floor(x / 23), 1, seed)) % 23) === 0;
    for (let k = 0; k < 7; k++) sc.put(x, p.y - 3 + k, R.rock, k < 1 ? 0.86 : k < 4 ? (joint ? 0.3 : 0.62 + 0.14 * hash2(stone, 2, seed)) : 0.5 - 0.06 * k, 1);
  }
  for (const x of [44, 116, 204, 276]) {
    for (let a = 0; a < 16; a++) sc.put(Math.round(x + 3.2 * Math.cos((a / 16) * Math.PI * 2)), Math.round(p.y + 1 + 2.4 * Math.sin((a / 16) * Math.PI * 2)), R.metal, a < 8 ? 0.16 : 0.4, 1);
  }
}

Object.assign(PROPS, {
  sea: { draw: sea },
  quay: { draw: quay },
  far: { draw: far },
  // Footprints in the snow from (x, y) to (x1, y1), as the prints layer makes them; v is whose.
  // `lit` is how deep they are: 2 is sharp-edged and fresh.
  prints: {
    draw: (sc: Scene, p: P, def: Parameters<(typeof LAYERS)[string]>[2]): void => {
      for (let k = 0; k < (p.lit ?? 1); k++) LAYERS.prints?.(sc, { t: 'prints', pts: [[p.x, p.y], [p.x1 ?? p.x, p.y1 ?? p.y]], v: p.v ?? 'boots', seed: p.seed ?? 7 }, def);
    },
  },
  town: { draw: town },
  raven: { draw: raven },
  oldroad: { draw: oldroad },
  hangsnow: { draw: hangsnow },
  hollow: { draw: hollow },
  hands: { draw: hands },
  coalbox: { draw: coalbox },
  gathered: { draw: gathered },
  breath: { draw: breath },
});

export const STILL_READY = PW > 0;

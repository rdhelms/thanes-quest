// The map's drawings: everything on it is penned here, line by line, in the manner of an old chart
// (brown ink on vellum, with a thin wash of colour). Lengths are in the map's own units: a place
// is 100 across and 76 down (CELL in engine/atlas.ts), and y is where a thing stands.

import { CELL, middle, type Atlas, type Side, type Spot, type Way } from './engine/atlas';
import { clamp, hash2, lerp, mix, stream, vnoise } from './engine/noise';

type Ctx = CanvasRenderingContext2D;
type Pt = readonly [number, number];
type Rand = () => number;

const INK = '#35251a';
const FAINT = 'rgba(66, 45, 28, 0.55)';
const SNOW = '#f6f4ea';
export const LETTERS = '"Palatino Linotype", Palatino, "Iowan Old Style", "Book Antiqua", "URW Palladio L", "P052", Georgia, serif';

// --- the pen

function line(g: Ctx, pts: readonly Pt[], w: number, ink = INK, close = false): void {
  trace(g, pts, close);
  g.lineWidth = w;
  g.strokeStyle = ink;
  g.stroke();
}
function trace(g: Ctx, pts: readonly Pt[], close = false): void {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (close) g.closePath();
}
function shape(g: Ctx, pts: readonly Pt[], wash: string, w = 0, ink = INK): void {
  trace(g, pts, true);
  g.fillStyle = wash;
  g.fill();
  if (w) {
    g.lineWidth = w;
    g.strokeStyle = ink;
    g.stroke();
  }
}
/** A line drawn round through its points, as a hand draws one. */
function flow(g: Ctx, pts: readonly Pt[], close = false): void {
  g.beginPath();
  const n = pts.length;
  if (close) {
    const mid = (i: number): Pt => [(pts[i % n][0] + pts[(i + 1) % n][0]) / 2, (pts[i % n][1] + pts[(i + 1) % n][1]) / 2];
    g.moveTo(...(mid(n - 1) as [number, number]));
    for (let i = 0; i < n; i++) g.quadraticCurveTo(pts[i][0], pts[i][1], ...(mid(i) as [number, number]));
    g.closePath();
    return;
  }
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < n - 1; i++) g.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
  g.lineTo(pts[n - 1][0], pts[n - 1][1]);
}

/** Wash what has just been traced, and ink round it; or only ink along it. */
function ink(g: Ctx, wash: string | null, w: number, with_ = INK): void {
  if (wash) (g.fillStyle = wash), g.fill();
  g.lineWidth = w;
  g.strokeStyle = with_;
  g.stroke();
}

// --- what grows, and what stands of itself

const PINES = [['#5d7568', '#4c6358'], ['#5f7a5f', '#4c664c'], ['#62804f', '#4c6a3e']];

function pine(g: Ctx, x: number, y: number, s: number, thaw: number, r: Rand): void {
  const [wash, dark] = PINES[thaw];
  const lean = (r() - 0.5) * 1.2;
  const tall = s * (0.88 + r() * 0.3);
  line(g, [[x, y], [x, y - tall * 0.25]], s * 0.1);
  const half = s * 0.33;
  const edge = (side: number): Pt[] => {
    const out: Pt[] = [];
    for (let k = 0; k < 3; k++) {
      const top = tall * (1 - k * 0.27);
      out.push([x + lean + side * half * (0.12 + k * 0.17), y - top + tall * 0.02], [x + side * half * (0.48 + k * 0.27), y - top + tall * 0.34 + r() * 0.6]);
    }
    return out;
  };
  const [left, right] = [edge(-1), edge(1)];
  const all: Pt[] = [[x + lean, y - tall], ...right.slice(1), ...left.slice(1).reverse()];
  shape(g, all, wash);
  // The side away from the light.
  shape(g, [[x + lean, y - tall], ...right.slice(1), [x + half * 0.1, y - tall * 0.12]], dark);
  // Snow lying on the boughs.
  if (thaw < 2) for (let k = 0; k < 3; k++) if (thaw === 0 || k === 0) line(g, [left[k * 2], left[k * 2 + 1]].map(([a, b]) => [a + s * 0.05, b - s * 0.01] as Pt), s * 0.1, SNOW);
  line(g, all, s * 0.042, INK, true);
}

/** A tree with no leaves on it. */
function bare(g: Ctx, x: number, y: number, s: number, r: Rand, ink = INK): void {
  const limb = (x0: number, y0: number, a: number, len: number, w: number, deep: number): void => {
    const bend = (r() - 0.5) * 0.5;
    const x1 = x0 + Math.cos(a) * len;
    const y1 = y0 + Math.sin(a) * len;
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(x0 + Math.cos(a + bend) * len * 0.5, y0 + Math.sin(a + bend) * len * 0.5, x1, y1);
    g.lineWidth = w;
    g.strokeStyle = ink;
    g.stroke();
    if (!deep) return;
    const n = deep > 1 ? 3 : 2;
    for (let i = 0; i < n; i++) limb(x1, y1, a + (i - (n - 1) / 2) * (0.75 + r() * 0.3) + (r() - 0.5) * 0.2, len * (0.58 + r() * 0.2), w * 0.62, deep - 1);
  };
  limb(x, y, -Math.PI / 2 + (r() - 0.5) * 0.2, s * 0.38, s * 0.1, 2);
}

/** A mountain: a ragged ridge line, its far side in shadow, and snow on its head. */
function mountain(g: Ctx, x: number, y: number, w: number, h: number, thaw: number, r: Rand): void {
  const px = x + (r() - 0.5) * w * 0.16;
  const slope = (side: number): Pt[] => {
    const out: Pt[] = [];
    for (let k = 1; k <= 5; k++) {
      const t = k / 5;
      const jag = k < 5 ? (r() - 0.5) * h * 0.09 : 0;
      out.push([px + (x + (side * w) / 2 - px) * (t * 0.86 + 0.14 * t * t) + (k < 5 ? (r() - 0.5) * w * 0.045 : 0), y - h + h * t ** 0.92 + jag]);
    }
    return out;
  };
  const left = slope(-1);
  const right = slope(1);
  const top: Pt = [px, y - h];
  shape(g, [top, ...right, ...left.slice().reverse()], ['#dfdccf', '#d8d3c0', '#cfcab0'][thaw]);
  // The spur that comes down toward the eye, with the light on one side of it and not on the other.
  const spur: Pt[] = [top];
  for (let k = 1; k <= 4; k++) spur.push([px + (k % 2 ? 1 : -0.35) * w * (0.045 + 0.018 * k) + (r() - 0.5) * w * 0.03, y - h + (h * k * 0.94) / 4]);
  shape(g, [...spur, ...right.slice().reverse()], ['#a7a49d', '#a19b8d', '#98937c'][thaw]);
  // Snow on the head of it, down to a ragged edge.
  const deep = [0.46, 0.36, 0.24][thaw];
  const at = (side: Pt[], t: number): Pt => {
    const all = [top, ...side];
    const i = Math.min(all.length - 2, Math.floor(t * 5));
    const f = t * 5 - i;
    return [lerp(all[i][0], all[i + 1][0], f), lerp(all[i][1], all[i + 1][1], f)];
  };
  const [sl, sr] = [at(left, deep), at(right, deep * 0.85)];
  const hem: Pt[] = [];
  for (let k = 1; k < 6; k++) hem.push([lerp(sr[0], sl[0], k / 6), lerp(sr[1], sl[1], k / 6) + (k % 2 ? -1 : 1) * h * 0.055]);
  shape(g, [top, at(right, deep * 0.4), sr, ...hem, sl, at(left, deep * 0.5)], SNOW);
  shape(g, [top, at(right, deep * 0.4), sr, ...hem.slice(0, 2), spur[1]], '#cdd3da');
  // Hatching, down the dark side.
  g.beginPath();
  for (let k = 0; k < 7; k++) {
    const t = 0.32 + k * 0.095;
    const [ax, ay] = at(right, Math.min(0.98, t));
    const len = h * (0.13 + 0.16 * r()) * (1.1 - t * 0.5);
    g.moveTo(ax - w * 0.02, ay + h * 0.015);
    g.lineTo(ax - w * 0.02 - len * 0.32, Math.min(y, ay + len));
  }
  g.lineWidth = 0.55;
  g.strokeStyle = FAINT;
  g.stroke();
  line(g, spur, 0.6, FAINT);
  line(g, [...left.slice().reverse(), top], 0.95);
  line(g, [top, ...right], 1.35);
}

function hill(g: Ctx, x: number, y: number, w: number, h: number, thaw: number, r: Rand): void {
  g.beginPath();
  g.moveTo(x - w / 2, y);
  g.bezierCurveTo(x - w * 0.28, y - h * 1.15, x + w * 0.14, y - h * 1.25, x + w / 2, y);
  g.fillStyle = ['#f3f1e7', '#e6e4cc', '#d0d2a4'][thaw];
  g.fill();
  g.lineWidth = 0.8;
  g.strokeStyle = INK;
  g.stroke();
  g.beginPath();
  for (let k = 0; k < 5; k++) {
    const t = 0.52 + k * 0.085;
    const hx = x - w / 2 + w * t;
    const hy = y - h * 3.5 * t * (1 - t) * (1.06 - 0.2 * (t - 0.5));
    g.moveTo(hx, hy + 1);
    g.quadraticCurveTo(hx + w * 0.03, hy + h * 0.2, hx + w * 0.015, Math.min(y, hy + h * (0.3 + r() * 0.2)));
  }
  g.lineWidth = 0.5;
  g.strokeStyle = FAINT;
  g.stroke();
}

/** Blown snow, or, once it is gone, grass. */
function tuft(g: Ctx, x: number, y: number, thaw: number, r: Rand): void {
  g.beginPath();
  if (thaw === 2) for (let k = -1; k <= 1; k++) g.moveTo(x + k * 1.3, y), g.quadraticCurveTo(x + k * 1.5, y - 2, x + k * 2.6, y - 3 - r() * 1.6);
  else {
    const w = 5 + r() * 6;
    g.moveTo(x - w, y);
    g.quadraticCurveTo(x - w * 0.2, y - 2.6, x + w, y - 0.4);
    g.moveTo(x - w * 0.2, y + 2);
    g.quadraticCurveTo(x + w * 0.4, y + 0.6, x + w * 0.9, y + 1.6);
  }
  g.lineWidth = 0.55;
  g.strokeStyle = thaw === 2 ? '#5b6b35' : 'rgba(82, 92, 112, 0.7)';
  g.stroke();
}

function boulder(g: Ctx, x: number, y: number, s: number, r: Rand): void {
  const pts: Pt[] = [[x - s, y], [x - s * 0.8, y - s * (0.6 + r() * 0.3)], [x - s * 0.1, y - s * (1 + r() * 0.3)], [x + s * 0.7, y - s * 0.7], [x + s, y]];
  shape(g, pts, '#c2beb2', 0.7);
  line(g, [[x - s * 0.1, y - s], [x + s * 0.2, y - s * 0.4], [x, y]], 0.45, FAINT);
}

/** Water: a shore, and lines following it in, closer to it and fainter further out, as they are engraved. */
function mere(g: Ctx, x: number, y: number, rx: number, ry: number, thaw: number, seed: number, r: Rand): void {
  const ring = (k: number): Pt[] =>
    Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2;
      const n = 0.78 + 0.42 * vnoise(Math.cos(a) * 1.6 + 9, Math.sin(a) * 1.6 + 9, seed);
      return [x + Math.cos(a) * rx * n * k, y + Math.sin(a) * ry * n * k] as const;
    });
  flow(g, ring(1), true);
  const wash = g.createLinearGradient(x - rx, y - ry, x + rx, y + ry);
  const [a, b] = [['#e3eef0', '#b3cbd3'], ['#d3e3e4', '#97b8c0'], ['#a9c9cb', '#6f9da8']][thaw];
  wash.addColorStop(0, a);
  wash.addColorStop(1, b);
  g.fillStyle = wash;
  g.fill();
  g.lineWidth = 1.1;
  g.strokeStyle = INK;
  g.stroke();
  [0.9, 0.79, 0.66, 0.5].forEach((k, i) => {
    flow(g, ring(k), true);
    g.lineWidth = 0.5;
    g.strokeStyle = `rgba(52, 88, 108, ${0.55 - i * 0.12})`;
    g.stroke();
  });
  if (thaw < 2)
    // Cracks in the ice.
    for (let k = 0; k < 3; k++) {
      let [cx, cy] = [x + (r() - 0.5) * rx, y + (r() - 0.5) * ry * 0.8];
      const pts: Pt[] = [[cx, cy]];
      for (let i = 0; i < 4; i++) pts.push([(cx += rx * 0.1 * (0.6 + r())), (cy += (r() - 0.5) * ry * 0.4)]);
      line(g, pts, 0.55, 'rgba(255, 255, 255, 0.95)');
    }
}

function river(g: Ctx, x: number, y: number, w: number, thaw: number): void {
  const bank = (o: number): Pt[] => Array.from({ length: 9 }, (_, i) => [x - w / 2 + (w * i) / 8, y + Math.sin(i * 0.95 + 0.6) * 6 + o * (0.25 + 0.75 * Math.sin((Math.PI * (i + 0.4)) / 8.8))] as const);
  const [up, down] = [bank(-7), bank(7)];
  flow(g, [...up, ...down.slice().reverse()]);
  g.fillStyle = ['#c3d8de', '#a9c6cd', '#7eabb6'][thaw];
  g.fill();
  for (const [b, lw] of [[up, 0.9], [down, 1.2]] as const) flow(g, b), (g.lineWidth = lw), (g.strokeStyle = INK), g.stroke();
  for (const o of [-3.5, 0, 3.5]) flow(g, bank(o)), (g.lineWidth = 0.45), (g.strokeStyle = 'rgba(52, 88, 108, 0.5)'), g.stroke();
}

// --- what people have built

interface House {
  w?: number;
  /** A fire under the roof, and smoke over it. */
  smoke?: boolean;
  /** The roof has fallen in. */
  ruin?: boolean;
  roof?: string;
  thaw: number;
}

/** A long house: its gable end toward the eye, and its roof running back to the right. */
function house(g: Ctx, x: number, y: number, s: number, r: Rand, o: House): void {
  const w = s * (o.w ?? 1.5);
  const [gw, wall, ridge] = [s * 0.72, s * 0.42, s * 0.98];
  const rise = s * 0.12;
  const x0 = x - (gw + w) / 2;
  const [a, b, top]: Pt[] = [[x0, y], [x0 + gw, y], [x0 + gw / 2, y - ridge]];
  const back: Pt = [x0 + gw / 2 + w, y - ridge - rise];
  shape(g, [b, [b[0] + w, y - rise], [b[0] + w, y - wall - rise], [b[0], y - wall]], '#a58862', s * 0.055);
  const thatch = o.roof ?? (o.thaw === 2 ? '#c2a35c' : o.thaw === 1 ? '#e3dcc0' : SNOW);
  if (o.ruin) {
    // Bare rafters, and the sky between them.
    shape(g, [top, [b[0] + s * 0.12, y - wall + s * 0.06], [b[0] + w * 0.4, y - wall - rise * 0.4], [x0 + gw / 2 + w * 0.3, y - ridge - rise * 0.3]], thatch, s * 0.05);
    for (let k = 1; k <= 3; k++) line(g, [[lerp(top[0], back[0], 0.32 + k * 0.2), lerp(top[1], back[1], 0.32 + k * 0.2) + (k % 2) * s * 0.12], [b[0] + w * (0.32 + k * 0.2), y - wall - rise * (0.32 + k * 0.2)]], s * 0.055);
  } else {
    shape(g, [top, [b[0] + s * 0.12, y - wall + s * 0.06], [b[0] + w + s * 0.1, y - wall - rise + s * 0.05], back], thatch, s * 0.06);
    g.beginPath();
    for (let k = 1; k <= 5; k++) {
      const t = k / 6 + (r() - 0.5) * 0.05;
      g.moveTo(lerp(top[0], back[0], t) + s * 0.1, lerp(top[1], back[1], t) + s * 0.18);
      g.lineTo(lerp(b[0], b[0] + w, t) + s * 0.08, y - wall - rise * t - s * 0.02);
    }
    g.lineWidth = s * 0.03;
    g.strokeStyle = FAINT;
    g.stroke();
  }
  shape(g, [a, b, [b[0], y - wall], top, [a[0], y - wall]], '#c6a87c', s * 0.055);
  // The bargeboards cross over the gable, as they do in the north.
  const cross = s * 0.13;
  line(g, [[a[0] - s * 0.09, y - wall + s * 0.09], [top[0] + cross * 0.6, top[1] - cross]], s * 0.085);
  line(g, [[b[0] + s * 0.09, y - wall + s * 0.09], [top[0] - cross * 0.6, top[1] - cross]], s * 0.085);
  shape(g, [[top[0] - s * 0.1, y], [top[0] + s * 0.1, y], [top[0] + s * 0.1, y - s * 0.3], [top[0] - s * 0.1, y - s * 0.3]], o.smoke ? '#e59a35' : '#2f2018', s * 0.035);
  if (o.smoke) smoke(g, lerp(top[0], back[0], 0.6), lerp(top[1], back[1], 0.6), s * 1.25, r);
}

function smoke(g: Ctx, x: number, y: number, h: number, r: Rand): void {
  const way = 0.24 + r() * 0.12;
  for (const [o, w, ink] of [[0, h * 0.13, 'rgba(250, 247, 236, 0.85)'], [-h * 0.05, 0.6, 'rgba(66, 45, 28, 0.7)'], [h * 0.06, 0.45, 'rgba(66, 45, 28, 0.45)']] as const) {
    g.beginPath();
    g.moveTo(x + o * 0.4, y);
    g.bezierCurveTo(x - h * 0.22 + o, y - h * 0.3, x + h * (way + 0.24) + o, y - h * 0.5, x + h * way + o, y - h * 0.75);
    g.quadraticCurveTo(x + h * (way - 0.12) + o, y - h * 0.92, x + h * (way + 0.12) + o * 2, y - h);
    g.lineWidth = w;
    g.strokeStyle = ink;
    g.stroke();
  }
}

function tent(g: Ctx, x: number, y: number, s: number): void {
  shape(g, [[x + s * 0.1, y - s], [x + s * 1.1, y - s * 0.12], [x + s * 0.45, y]], '#a98458', 0.8);
  shape(g, [[x - s * 0.55, y], [x + s * 0.1, y - s], [x + s * 0.45, y]], '#d3b688', 0.9);
  shape(g, [[x - s * 0.1, y], [x + s * 0.08, y - s * 0.62], [x + s * 0.16, y]], '#2f2018');
  line(g, [[x + s * 0.02, y - s * 1.16], [x + s * 0.1, y - s], [x + s * 0.2, y - s * 1.14]], 0.8);
}

function fire(g: Ctx, x: number, y: number, s: number): void {
  for (const [k, c] of [[1, '#c8501c'], [0.6, '#f0a93a']] as const) {
    g.beginPath();
    g.moveTo(x - s * 0.4 * k, y);
    g.quadraticCurveTo(x - s * 0.5 * k, y - s * 0.6 * k, x, y - s * 1.2 * k);
    g.quadraticCurveTo(x + s * 0.5 * k, y - s * 0.5 * k, x + s * 0.4 * k, y);
    g.fillStyle = c;
    g.fill();
  }
  line(g, [[x - s * 0.7, y + 0.6], [x + s * 0.6, y - s * 0.12]], s * 0.2);
  line(g, [[x + s * 0.7, y + 0.6], [x - s * 0.6, y - s * 0.12]], s * 0.2);
}

/** A square tower; `broken`, its head has come down. */
function tower(g: Ctx, x: number, y: number, w: number, h: number, broken: boolean, r: Rand): void {
  const d = w * 0.3;
  const t = y - h;
  const head: Pt[] = broken
    ? [[x + w / 2, t + h * 0.3], [x + w * 0.28, t + h * 0.24], [x + w * 0.16, t + h * 0.08], [x - w * 0.12, t + h * 0.14], [x - w * 0.24, t], [x - w / 2, t + h * 0.05]]
    : [[x + w / 2, t]];
  shape(g, [[x + w / 2, y], [x + w / 2 + d, y - d * 0.5], [x + w / 2 + d, (broken ? t + h * 0.38 : t) - d * 0.5], [x + w / 2, broken ? t + h * 0.3 : t]], '#928d81', 0.8);
  shape(g, [[x - w / 2, y], [x + w / 2, y], ...head, ...(broken ? [] : [[x - w / 2, t] as Pt])], '#cfcaba', 1);
  if (!broken) {
    const m = w / 5;
    for (const k of [-2, 0, 2]) shape(g, [[x + k * m - m / 2, t + 1], [x + k * m + m / 2, t + 1], [x + k * m + m / 2, t - m], [x + k * m - m / 2, t - m]], '#e6e3d6', 0.7);
  }
  // Courses of stone, here and there.
  g.beginPath();
  for (let k = 0; k < 9; k++) {
    const [cx, cy] = [x + (r() - 0.5) * w * 0.7, y - h * (0.08 + r() * 0.58)];
    g.moveTo(cx - w * 0.09, cy);
    g.lineTo(cx + w * 0.09, cy);
    g.lineTo(cx + w * 0.09, cy + w * 0.1);
  }
  g.lineWidth = 0.5;
  g.strokeStyle = FAINT;
  g.stroke();
  shape(g, [[x - w * 0.09, y - h * 0.5], [x + w * 0.09, y - h * 0.5], [x + w * 0.09, y - h * 0.66], [x, y - h * 0.72], [x - w * 0.09, y - h * 0.66]], '#2f2018');
}

const rune = (g: Ctx, x: number, y: number, s: number, ink: string): void => {
  line(g, [[x, y], [x, y - s]], s * 0.16, ink);
  line(g, [[x, y - s * 0.95], [x + s * 0.4, y - s * 0.65], [x, y - s * 0.4]], s * 0.13, ink);
};

function menhir(g: Ctx, x: number, y: number, w: number, h: number, r: Rand): void {
  const lean = (r() - 0.5) * w * 0.5;
  shape(g, [[x - w / 2, y], [x - w * 0.42 + lean, y - h * 0.86], [x + lean, y - h], [x + w * 0.4 + lean, y - h * 0.82], [x + w / 2, y]], '#cbc7ba', 0.85);
  shape(g, [[x + w * 0.12, y], [x + w * 0.1 + lean, y - h * 0.9], [x + w * 0.4 + lean, y - h * 0.82], [x + w / 2, y]], '#928e84');
}

// --- the places

/** Something to be drawn, and how far down the sheet it stands: what is nearer goes over what is further. */
interface Item {
  y: number;
  draw: () => void;
}

function place(g: Ctx, s: Spot, a: Atlas, put: (y: number, draw: () => void) => void): void {
  const [cx, cy] = middle(s.x, s.y);
  const seed = mix(s.x, s.y, 6113);
  const r = stream(seed);
  const T = s.thaw;
  /** So many things about the place, spread so that no two crowd each other, and none in the middle (`clear` across). */
  const about = (n: number, clear: number, each: (x: number, y: number, r: Rand) => void): void => {
    const had: Pt[] = [];
    for (let k = 0; k < n; k++)
      for (let t = 0; t < 7; t++) {
        const [x, y] = [cx + (r() - 0.5) * CELL.w * 1.04, cy + (r() - 0.5) * CELL.h * 1.0 + 4];
        if (clear && Math.hypot(x - cx, (y - cy - 2) * 1.5) < clear) continue;
        if (had.some(([p, q]) => Math.hypot(p - x, (q - y) * 1.6) < 12)) continue;
        had.push([x, y]);
        const own = stream(mix(seed, k));
        put(y, () => each(x, y, own));
        break;
      }
  };
  const open = (n: number, clear: number): void => {
    about(n, clear, (x, y, r2) => (r2() < 0.2 ? pine(g, x, y, 11 + r2() * 4, T, r2) : tuft(g, x, y, T, r2)));
  };
  const own = stream(mix(seed, 991));
  const here = (dy: number, draw: () => void): void => put(cy + dy, draw);
  /** The same for a great landmark, drawn larger than life about its foot. */
  const great = (dy: number, draw: () => void): void => put(cy + dy, () => {
    g.save();
    g.translate(cx, cy + 14);
    g.scale(1.4, 1.4);
    g.translate(-cx, -cy - 14);
    draw();
    g.restore();
  });

  switch (s.mark) {
    case 'wood':
      return about(s.named ? 21 : 17, 0, (x, y, r2) => pine(g, x, y, 17 + r2() * 7, T, r2));
    case 'dead':
      return about(9, 0, (x, y, r2) => (r2() < 0.75 ? bare(g, x, y, 20 + r2() * 6, r2, '#4a382b') : boulder(g, x, y, 3 + r2() * 2, r2)));
    case 'crag':
    case 'stone': {
      const high = s.named ? 1.2 : 1;
      const row = [[-26, -12, 46, 36], [22, -15, 50, 42], [-4, 6, 52, 40], [32, 14, 34, 24], [-34, 18, 36, 24]];
      for (const [x, y, w, h] of row) {
        const [mx, my, k] = [cx + x + (r() - 0.5) * 12, cy + y + (r() - 0.5) * 6 + 6, high * (0.86 + r() * 0.26)];
        const own2 = stream(mix(seed, x, y));
        put(my, () => mountain(g, mx, my, w * k, h * k, T, own2));
      }
      return about(3, 0, (x, y, r2) => boulder(g, x, y + 18, 3 + r2() * 2, r2));
    }
    case 'mere':
    case 'bell':
      here(-20, () => mere(g, cx, cy, s.mark === 'bell' ? 43 : 37, s.mark === 'bell' ? 27 : 23, T, seed, own));
      if (s.mark === 'bell')
        here(6, () => {
          // Canted over, and half of it under the ice.
          g.save();
          g.translate(cx, cy + 6);
          g.rotate(0.32);
          g.beginPath();
          g.moveTo(-13, 0);
          g.quadraticCurveTo(-8, -6, -7.5, -15);
          g.quadraticCurveTo(-6, -22, 0, -22);
          g.quadraticCurveTo(6, -22, 7.5, -15);
          g.quadraticCurveTo(8, -6, 13, 0);
          g.quadraticCurveTo(0, 5, -13, 0);
          g.fillStyle = '#6d9c84';
          g.fill();
          g.lineWidth = 1.2;
          g.strokeStyle = INK;
          g.stroke();
          line(g, [[-10.5, -4], [0, -1.5], [10.5, -4]], 0.7);
          line(g, [[-7.4, -14], [0, -12], [7.4, -14]], 0.7);
          line(g, [[-3, -22], [-2, -26], [2, -26], [3, -22]], 1.4);
          g.restore();
        });
      return about(5, 41, (x, y, r2) => (r2() < 0.6 ? pine(g, x, y, 14 + r2() * 5, T, r2) : tuft(g, x, y, T, r2)));
    case 'water':
      here(-30, () => river(g, cx, cy + 4, 108, T));
      here(12, () => {
        for (let k = 0; k < 5; k++) boulder(g, cx - 3 + k * 1.4 + (own() - 0.5) * 2, cy - 1 + k * 3.6, 2.6, own);
      });
      return about(6, 26, (x, y, r2) => (Math.abs(y - cy - 4) < 14 ? undefined : pine(g, x, y, 13 + r2() * 5, T, r2)));
    case 'village': {
      const at = [[-22, -11, 15], [6, -16, 14], [27, -7, 13], [-31, 6, 14], [-3, 3, 19], [24, 11, 15], [-15, 20, 14], [9, 23, 13]];
      at.forEach(([x, y, k], i) => {
        const r2 = stream(mix(seed, i));
        put(cy + y, () => house(g, cx + x, cy + y, k * 1.05, r2, { w: i === 4 ? 1.7 : 1.15, smoke: a.lit || i === 4, thaw: T }));
      });
      return about(4, 50, (x, y, r2) => pine(g, x, y, 14 + r2() * 4, T, r2));
    }
    case 'farm':
      here(-6, () => house(g, cx + 20, cy - 5, 15, own, { w: 1.1, thaw: T }));
      here(6, () => house(g, cx - 10, cy + 6, 20, own, { w: 1.6, smoke: true, thaw: T }));
      here(26, () => {
        // A field, and the fence about it.
        for (let k = 0; k < 5; k++) line(g, [[cx - 24 + k * 9, cy + 14], [cx - 30 + k * 11, cy + 27]], 0.6, T === 2 ? '#6c7a35' : FAINT);
        line(g, [[cx - 34, cy + 28], [cx + 26, cy + 28]], 0.7);
        line(g, [[cx - 34, cy + 25.5], [cx + 26, cy + 25.5]], 0.6);
        for (let k = 0; k <= 8; k++) line(g, [[cx - 34 + k * 7.5, cy + 30], [cx - 34 + k * 7.5, cy + 23.5]], 0.9);
      });
      return open(5, 42);
    case 'camp':
      here(-7, () => tent(g, cx + 14, cy - 5, 18));
      here(6, () => tent(g, cx - 20, cy + 5, 21));
      here(13, () => (fire(g, cx + 5, cy + 13, 6), smoke(g, cx + 5, cy + 5, 20, own)));
      return about(7, 36, (x, y, r2) => pine(g, x, y, 14 + r2() * 5, T, r2));
    case 'tower':
      here(12, () => {
        hill(g, cx, cy + 16, 62, 15, T, own);
        tower(g, cx, cy + 9, 17, 40, true, own);
        boulder(g, cx + 19, cy + 13, 3.5, own);
        boulder(g, cx + 25, cy + 15, 2.4, own);
        boulder(g, cx - 17, cy + 14, 2.8, own);
      });
      return open(6, 38);
    // The ways down out past the first wall (engine/mouths.ts): a tree blown over, a roof in a lake, a split rock, and a chimney.
    case 'mouth.tree':
      here(12, () => {
        shape(g, [[cx - 6, cy - 5], [cx + 40, cy - 3], [cx + 40, cy + 2], [cx - 6, cy + 7]], '#a58a66', 1.1);
        for (const k of [16, 24, 32]) line(g, [[cx + k, cy - 3], [cx + k + 6, cy - 15]], 0.9), line(g, [[cx + k + 3, cy - 9], [cx + k + 10, cy - 11]], 0.7);
        shape(g, Array.from({ length: 14 }, (_, k): Pt => { const a = (k / 14) * Math.PI * 2; const r2 = 15 + own() * 5; return [cx - 13 + Math.cos(a) * r2 * 0.8, cy + Math.sin(a) * r2]; }), '#8f7656', 1.2);
        for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2 + 0.2; line(g, [[cx - 13, cy], [cx - 13 + Math.cos(a) * 18, cy + Math.sin(a) * 23]], 0.8); }
        shape(g, [[cx - 20, cy + 19], [cx - 17, cy + 9], [cx - 9, cy + 9], [cx - 6, cy + 19]], INK);
      });
      return about(6, 38, (x, y, r2) => pine(g, x, y, 14 + r2() * 5, T, r2));
    case 'mouth.roof':
      here(-20, () => mere(g, cx, cy + 6, 40, 20, T, seed, own));
      here(12, () => {
        shape(g, [[cx + 2, cy - 22], [cx + 22, cy - 18], [cx + 36, cy + 10], [cx + 19, cy + 13]], '#d9d2bf', 1);
        shape(g, [[cx - 18, cy + 13], [cx + 2, cy - 22], [cx + 19, cy + 13]], '#a58a66', 1.2);
        for (const k of [-1, 1]) line(g, [[cx + 2 - k * 3, cy - 17], [cx + 2 + k * 7, cy - 30]], 1.2);
        for (const k of [-9, -3, 9]) line(g, [[cx + 1 + k, cy + 12], [cx + 1 + k * 0.7, cy - 2]], 0.5);
        shape(g, [[cx - 2, cy + 13], [cx - 2, cy + 3], [cx + 5, cy + 3], [cx + 5, cy + 13]], INK);
      });
      return open(5, 42);
    case 'mouth.cleft':
      here(12, () => {
        shape(g, [[cx - 32, cy + 17], [cx - 20, cy - 8], [cx - 9, cy - 24], [cx - 1, cy - 28], [cx - 3, cy - 10], [cx + 2, cy + 3], [cx - 3, cy + 17]], '#c4bfb0', 1.2);
        shape(g, [[cx + 6, cy + 17], [cx + 9, cy + 2], [cx + 4, cy - 10], [cx + 6, cy - 24], [cx + 15, cy - 16], [cx + 24, cy], [cx + 32, cy + 17]], '#aaa598', 1.2);
        shape(g, [[cx - 3, cy + 17], [cx + 2, cy + 3], [cx - 3, cy - 10], [cx - 1, cy - 28], [cx + 6, cy - 24], [cx + 4, cy - 10], [cx + 9, cy + 2], [cx + 6, cy + 17]], INK);
        for (const [a, b] of [[-22, 2], [-14, -9], [17, -4], [22, 7]]) line(g, [[cx + a, cy + b], [cx + a + 3, cy + b + 9]], 0.7);
      });
      return open(6, 40);
    case 'mouth.stack':
      here(12, () => {
        shape(g, [[cx - 11, cy + 15], [cx - 6, cy - 22], [cx + 6, cy - 22], [cx + 11, cy + 15]], '#8d887c', 1.2);
        shape(g, [[cx - 8, cy - 22], [cx - 8, cy - 27], [cx + 8, cy - 27], [cx + 8, cy - 22]], '#8d887c', 1.1);
        for (let k = 0; k < 6; k++) line(g, [[cx - 9.5 + k * 0.7, cy + 9 - k * 6], [cx + 9.5 - k * 0.7, cy + 9 - k * 6]], 0.5);
        shape(g, [[cx - 5, cy + 15], [cx - 5, cy + 6], [cx, cy + 2], [cx + 5, cy + 6], [cx + 5, cy + 15]], INK);
        smoke(g, cx, cy - 28, 24, own);
        boulder(g, cx + 22, cy + 14, 3.2, own);
        boulder(g, cx - 21, cy + 15, 2.6, own);
      });
      return open(6, 38);
    // What the player has had built (engine/raise.ts).
    case 'built.bridge':
      here(-30, () => river(g, cx, cy + 4, 108, T));
      here(12, () => {
        shape(g, [[cx - 22, cy + 13], [cx - 14, cy - 5], [cx, cy - 11], [cx + 14, cy - 5], [cx + 22, cy + 13], [cx + 12, cy + 13], [cx + 8, cy + 4], [cx, cy], [cx - 8, cy + 4], [cx - 12, cy + 13]], '#cfcaba', 1.1);
        for (const k of [-0.6, -0.25, 0.25, 0.6]) line(g, [[cx + k * 11, cy + 1 + Math.abs(k) * 5], [cx + k * 17, cy - 10 + Math.abs(k) * 8]], 0.6);
      });
      return about(6, 26, (x, y, r2) => (Math.abs(y - cy - 4) < 14 ? undefined : pine(g, x, y, 13 + r2() * 5, T, r2)));
    case 'built.mill':
      here(-20, () => river(g, cx, cy + 10, 96, T));
      here(12, () => {
        house(g, cx + 8, cy + 6, 21, own, { w: 1.2, thaw: T });
        for (const k of [11, 8]) g.beginPath(), g.arc(cx - 17, cy + 2, k, 0, Math.PI * 2), (g.lineWidth = 1.2), (g.strokeStyle = INK), g.stroke();
        for (let k = 0; k < 8; k++) line(g, [[cx - 17, cy + 2], [cx - 17 + Math.cos((k * Math.PI) / 4) * 13, cy + 2 + Math.sin((k * Math.PI) / 4) * 13]], 0.8);
      });
      return open(5, 42);
    case 'built.beacon':
      here(12, () => {
        hill(g, cx, cy + 16, 62, 15, T, own);
        tower(g, cx, cy + 9, 17, 38, false, own);
        fire(g, cx + 2, cy - 30, 10);
      });
      return open(6, 38);
    case 'built.drove':
      here(-4, () => {
        for (const o of [-13, 13]) {
          line(g, [[cx + o * 0.5, cy - 20], [cx + o * 0.8, cy], [cx + o * 1.5, cy + 24]], 2.2, '#8d887c');
          line(g, [[cx + o * 0.5, cy - 20], [cx + o * 0.8, cy], [cx + o * 1.5, cy + 24]], 0.8);
        }
        menhir(g, cx - 24, cy + 2, 6, 17, own);
      });
      return open(6, 36);
    case 'shrine':
      for (let k = 0; k < 9; k++) {
        const t = ((k + 0.3) / 9) * Math.PI * 2;
        const [x, y] = [cx + Math.cos(t) * 25, cy + 6 + Math.sin(t) * 12];
        const r2 = stream(mix(seed, k));
        put(y, () => menhir(g, x, y, 5.5, 13 + r2() * 5, r2));
      }
      here(6, () => (menhir(g, cx, cy + 8, 8, 21, own), rune(g, cx - 1, cy - 1, 8, '#1d8f8c')));
      return open(6, 40);
    case 'barrow':
      here(16, () => {
        hill(g, cx, cy + 17, 74, 30, T, own);
        shape(g, [[cx - 9, cy + 17], [cx - 8, cy + 3], [cx + 8, cy + 3], [cx + 9, cy + 17]], '#17302f');
        rune(g, cx - 1.4, cy + 14.5, 8.5, '#58cfc4');
        menhir(g, cx - 10, cy + 17.5, 5, 15, own);
        menhir(g, cx + 10, cy + 17.5, 5, 15, own);
        shape(g, [[cx - 15, cy + 3.5], [cx - 13, cy - 1.5], [cx + 14, cy - 2], [cx + 15, cy + 3]], '#cbc7ba', 0.9);
      });
      return open(5, 44);
    case 'steading':
      here(8, () => house(g, cx - 3, cy + 9, 18, own, { w: 1.5, ruin: true, thaw: T }));
      here(4, () => bare(g, cx + 28, cy + 5, 24, own));
      return open(6, 38);
    case 'lived':
      here(-3, () => house(g, cx + 20, cy - 3, 11, own, { w: 1, thaw: T }));
      here(9, () => house(g, cx - 6, cy + 9, 18, own, { w: 1.45, smoke: true, thaw: T }));
      here(20, () => {
        for (let k = 0; k <= 5; k++) line(g, [[cx + 8 + k * 5, cy + 20], [cx + 8 + k * 5, cy + 14.5]], 0.9);
        line(g, [[cx + 8, cy + 16.5], [cx + 33, cy + 16.5]], 0.7);
      });
      return open(6, 40);
    case 'home':
      here(10, () => {
        house(g, cx - 4, cy + 10, 21, own, { w: 1.35, smoke: true, thaw: T });
        // A banner by the door.
        line(g, [[cx + 28, cy + 12], [cx + 28, cy - 20]], 1.1);
        shape(g, [[cx + 28, cy - 20], [cx + 42, cy - 17.5], [cx + 37, cy - 13.5], [cx + 42, cy - 9.5], [cx + 28, cy - 8]], '#a92f27', 0.8);
      });
      return open(6, 44);
    case 'post':
      // An outpost: a wall of stakes, a roof behind it, and a green flag over the gate.
      here(8, () => house(g, cx + 2, cy + 5, 15, own, { w: 1.3, smoke: true, thaw: T }));
      here(16, () => {
        for (let k = -5; k <= 5; k++) if (k) shape(g, [[cx + k * 5 - 2.2, cy + 14], [cx + k * 5 + 2.2, cy + 14], [cx + k * 5 + 2.2, cy + 2], [cx + k * 5, cy - 1.5], [cx + k * 5 - 2.2, cy + 2]], '#a98257', 0.7);
        line(g, [[cx - 24, cy + 12], [cx - 24, cy - 24]], 1.1);
        shape(g, [[cx - 24, cy - 24], [cx - 8, cy - 21.5], [cx - 13, cy - 17.5], [cx - 8, cy - 13.5], [cx - 24, cy - 12]], '#3f7d3a', 0.8);
      });
      return open(6, 44);
    case 'gate':
      here(14, () => {
        shape(g, [[cx - 20, cy + 12], [cx + 20, cy + 12], [cx + 20, cy - 14], [cx - 20, cy - 14]], '#b9b4a6', 1);
        for (let k = -2; k <= 2; k++) shape(g, [[cx + k * 7 - 2, cy - 13.5], [cx + k * 7 + 2, cy - 13.5], [cx + k * 7 + 2, cy - 18], [cx + k * 7 - 2, cy - 18]], '#d8d4c6', 0.7);
        g.beginPath();
        g.moveTo(cx - 7, cy + 12);
        g.lineTo(cx - 7, cy + 1);
        g.arc(cx, cy + 1, 7, Math.PI, 0);
        g.lineTo(cx + 7, cy + 12);
        g.fillStyle = '#241a14';
        g.fill();
        tower(g, cx - 22, cy + 14, 16, 42, false, own);
        tower(g, cx + 20, cy + 14, 16, 42, false, own);
      });
      return about(4, 46, (x, y, r2) => boulder(g, x, y, 3 + r2() * 2, r2));
    case 'oak':
      here(18, () => {
        hill(g, cx, cy + 20, 66, 13, T, own);
        // One tree, and what hangs in it.
        const y = cy + 12;
        const limb = (pts: Pt[], w: number): void => (flow(g, pts), (g.lineWidth = w), (g.strokeStyle = INK), g.stroke());
        limb([[cx - 5, y + 2], [cx - 2.5, y - 6], [cx - 1, y - 18]], 6);
        limb([[cx + 4, y + 2], [cx + 1, y - 6], [cx, y - 18]], 5);
        for (const [x1, y1, x2, y2] of [[-14, -22, -32, -24], [-12, -30, -26, -40], [-3, -34, -6, -50], [8, -32, 16, -46], [13, -26, 30, -34], [15, -19, 33, -19]]) {
          limb([[cx, y - 15], [cx + x1, y + y1], [cx + x2, y + y2]], 2.3);
          for (const k of [0.45, 0.75]) {
            const [bx, by] = [cx + lerp(x1, x2, k), y + lerp(y1, y2, k)];
            limb([[bx, by], [bx + (x2 - x1) * 0.18, by - 5], [bx + (x2 - x1) * 0.24, by - 11]], 0.9);
          }
        }
        for (const [x, y1, len] of [[-27, -24, 13], [-19, -23, 9], [22, -20, 13], [29, -19, 9]]) {
          line(g, [[cx + x, y + y1], [cx + x, y + y1 + len]], 0.7);
          g.beginPath();
          g.ellipse(cx + x, y + y1 + len + 2, 1.6, 2.2, 0, 0, Math.PI * 2);
          g.lineWidth = 0.8;
          g.stroke();
        }
      });
      return open(4, 42);
    case 'table':
      here(16, () => {
        hill(g, cx, cy + 19, 74, 14, T, own);
        menhir(g, cx - 17, cy + 12, 11, 30, own);
        menhir(g, cx + 17, cy + 12, 11, 30, own);
        shape(g, [[cx - 31, cy - 14], [cx - 28, cy - 24], [cx + 27, cy - 25], [cx + 33, cy - 15], [cx + 25, cy - 13]], '#dedacd', 1.2);
        shape(g, [[cx - 31, cy - 14], [cx + 33, cy - 15], [cx + 25, cy - 11], [cx - 24, cy - 11]], '#8d887c', 0.7);
      });
      return open(5, 44);
    case 'great.greatfir':
      great(16, () => pine(g, cx, cy + 20, 54, T, own));
      return about(9, 26, (x, y, r2) => pine(g, x, y, 13 + r2() * 4, T, r2));
    case 'great.stonehead':
      great(16, () => {
        flow(g, [[cx - 26, cy + 18], [cx - 27, cy - 4], [cx - 12, cy - 19], [cx + 10, cy - 17], [cx + 18, cy - 6], [cx + 25, cy + 3], [cx + 19, cy + 7], [cx + 21, cy + 18]], true);
        ink(g, '#cbc7ba', 1.3);
        flow(g, [[cx + 1, cy - 3], [cx + 7, cy], [cx + 14, cy - 2]]);
        ink(g, null, 1.4);
        flow(g, [[cx - 3, cy - 8], [cx + 6, cy - 11], [cx + 16, cy - 7]]);
        ink(g, null, 1);
        hill(g, cx - 2, cy + 23, 66, 9, T, own);
      });
      return open(5, 36);
    case 'great.greatfall':
      great(10, () => {
        mountain(g, cx - 24, cy + 14, 42, 46, T, own);
        mountain(g, cx + 24, cy + 14, 42, 44, T, own);
        shape(g, [[cx - 9, cy - 20], [cx + 9, cy - 20], [cx + 12, cy + 16], [cx - 12, cy + 16]], '#dfeaf0', 1.2);
        for (const k of [-6, -2, 2, 6]) line(g, [[cx + k * 0.9, cy - 18], [cx + k * 1.2, cy + 8 + Math.abs(k)]], 0.8, '#6f93a8');
      });
      return about(4, 40, (x, y, r2) => pine(g, x, y, 12 + r2() * 4, T, r2));
    case 'great.iceship':
      here(-20, () => mere(g, cx, cy + 6, 42, 24, T, seed, own));
      great(14, () => {
        line(g, [[cx, cy + 8], [cx, cy - 30]], 1.8);
        shape(g, [[cx - 16, cy - 27], [cx + 17, cy - 26], [cx + 15, cy - 9], [cx + 8, cy - 13], [cx + 3, cy - 5], [cx - 5, cy - 12], [cx - 14, cy - 6]], '#e4d3ac', 1);
        for (const k of [-9, 1, 10]) line(g, [[cx + k, cy - 26], [cx + k, cy - 13]], 2.4, 'rgba(160, 50, 36, 0.7)');
        flow(g, [[cx - 30, cy - 10], [cx - 26, cy + 4], [cx - 14, cy + 13], [cx + 14, cy + 13], [cx + 26, cy + 4], [cx + 31, cy - 12], [cx + 24, cy], [cx, cy + 4], [cx - 23, cy]], true);
        ink(g, '#8a6238', 1.2);
      });
      return about(4, 44, (x, y, r2) => tuft(g, x, y, T, r2));
    case 'great.rockarch':
      great(16, () => {
        flow(g, [[cx - 27, cy + 18], [cx - 24, cy - 6], [cx - 8, cy - 24], [cx + 12, cy - 22], [cx + 25, cy - 4], [cx + 28, cy + 18], [cx + 15, cy + 18], [cx + 12, cy], [cx + 2, cy - 8], [cx - 8, cy - 2], [cx - 11, cy + 18]], true);
        ink(g, '#c9c5b7', 1.4);
        for (const [x, y] of [[-20, 4], [-15, -10], [16, -8], [20, 6]]) line(g, [[cx + x, cy + y], [cx + x + 5, cy + y + 1]], 0.7, FAINT);
      });
      return open(5, 38);
    case 'great.giantribs':
      great(14, () => {
        for (let k = 0; k < 6; k++) {
          const [x, h] = [cx - 26 + k * 9, 30 - Math.abs(k - 2.2) * 3.4];
          flow(g, [[x, cy + 14], [x - 3, cy + 14 - h * 0.6], [x + 4, cy + 14 - h * 0.95], [x + 11, cy + 16 - h]]);
          ink(g, null, 4.4);
          ink(g, null, 2.2, '#f1ead2');
        }
        flow(g, [[cx + 24, cy + 14], [cx + 25, cy + 3], [cx + 33, cy], [cx + 43, cy + 9], [cx + 42, cy + 14]], true);
        ink(g, '#f1ead2', 1.1);
        boulder(g, cx + 32, cy + 8, 1.5, own);
      });
      return open(5, 42);
    case 'great.ruinfort':
      great(14, () => {
        shape(g, [[cx - 6, cy + 16], [cx - 6, cy - 2], [cx + 2, cy - 4], [cx + 9, cy], [cx + 16, cy + 1], [cx + 22, cy + 7], [cx + 32, cy + 9], [cx + 32, cy + 16]], '#cfcaba', 1);
        shape(g, [[cx + 5, cy + 16], [cx + 5, cy + 8], [cx + 9, cy + 5], [cx + 13, cy + 8], [cx + 13, cy + 16]], '#2f2018');
        tower(g, cx - 15, cy + 16, 19, 44, true, own);
      });
      return open(5, 40);
    case 'great.logfort':
      great(14, () => {
        const log = '#b98d57';
        for (let k = 0; k < 12; k++) {
          const [x, h] = [cx - 30 + k * 5.6, 20 - (k > 8 ? (k - 8) * 4 : 0) + (k % 2 ? 2 : 0)];
          if (k === 5 || k === 6) continue;
          shape(g, [[x, cy + 16], [x, cy + 16 - h + 4], [x + 2.8, cy + 16 - h], [x + 5.6, cy + 16 - h + 4], [x + 5.6, cy + 16]], log, 0.9);
        }
        shape(g, [[cx - 2, cy + 16], [cx - 2, cy + 2], [cx + 9, cy + 2], [cx + 9, cy + 16]], '#2f2018');
        for (const [a, b] of [[-26, -23], [-10, -13]]) line(g, [[cx + a, cy + 2], [cx + b, cy - 16]], 1.3);
        shape(g, [[cx - 27, cy - 9], [cx - 9, cy - 9], [cx - 9, cy - 16], [cx - 27, cy - 16]], log, 1);
        shape(g, [[cx - 30, cy - 18], [cx - 18, cy - 29], [cx - 6, cy - 18]], '#efe8d6', 1);
      });
      return open(5, 40);
    case 'great.gatefort':
      great(14, () => {
        shape(g, [[cx - 6, cy + 16], [cx - 6, cy - 8], [cx + 8, cy - 8], [cx + 8, cy + 16]], '#cfcaba', 1);
        shape(g, [[cx - 4, cy + 16], [cx - 4, cy + 6], [cx + 1, cy + 2], [cx + 6, cy + 6], [cx + 6, cy + 16]], '#2f2018');
        tower(g, cx - 15, cy + 16, 18, 42, true, own);
        shape(g, [[cx + 8, cy + 16], [cx + 8, cy - 22], [cx + 12, cy - 18], [cx + 17, cy - 16], [cx + 24, cy - 6], [cx + 24, cy + 16]], '#cfcaba', 1);
        shape(g, [[cx + 24, cy + 16], [cx + 24, cy + 6], [cx + 31, cy + 9], [cx + 36, cy + 16]], '#cfcaba', 1);
      });
      return open(5, 40);
    case 'great.broch':
      great(14, () => {
        shape(g, [[cx - 27, cy + 16], [cx - 23, cy - 6], [cx - 21, cy - 23], [cx + 2, cy - 22], [cx + 9, cy - 12], [cx + 17, cy - 8], [cx + 21, cy + 2], [cx + 27, cy + 6], [cx + 28, cy + 16]], '#cfcaba', 1.3);
        for (const k of [0, 1, 2, 3]) line(g, [[cx - 23 + k, cy + 9 - k * 8], [cx + (k > 2 ? 0 : 14 - k * 2), cy + 9.6 - k * 8]], 0.6);
        shape(g, [[cx - 2, cy + 16], [cx - 1, cy + 5], [cx + 8, cy + 5], [cx + 9, cy + 16]], '#2f2018');
        line(g, [[cx - 5, cy + 4], [cx + 12, cy + 4]], 1.8);
      });
      return open(5, 42);
    case 'great.kettle':
      great(14, () => {
        shape(g, [[cx - 38, cy + 18], [cx - 20, cy], [cx - 9, cy - 16], [cx - 3, cy - 13], [cx + 4, cy - 14], [cx + 9, cy - 17], [cx + 20, cy + 1], [cx + 38, cy + 18]], '#6b5f56', 1.4);
        for (const [x, y] of [[-14, 0], [-4, -4], [8, 2], [18, 8], [-22, 9]]) line(g, [[cx + x, cy + y], [cx + x + (x < 0 ? -5 : 5), cy + y + 8]], 0.8);
        line(g, [[cx, cy - 12], [cx - 2, cy - 4], [cx + 2, cy + 3]], 1.6, '#c8501c');
        smoke(g, cx + 1, cy - 16, 24, own);
      });
      return about(4, 42, (x, y, r2) => bare(g, x, y, 15 + r2() * 4, r2, '#4a382b'));
    case 'great.fallenstar':
      great(12, () => {
        g.beginPath();
        g.ellipse(cx, cy + 8, 34, 14, 0, 0, Math.PI * 2);
        ink(g, '#8f8476', 1.1);
        for (let k = 0; k < 8; k++) {
          const t = (k / 8) * Math.PI * 2 + 0.2;
          line(g, [[cx + Math.cos(t) * 21, cy - 4 + Math.sin(t) * 19], [cx + Math.cos(t) * (k % 2 ? 27 : 32), cy - 4 + Math.sin(t) * (k % 2 ? 24 : 29)]], 1, '#a5401c');
        }
        shape(g, [[cx - 14, cy + 9], [cx - 16, cy - 5], [cx - 5, cy - 16], [cx + 9, cy - 13], [cx + 16, cy], [cx + 11, cy + 10]], '#574a43', 1.4);
        line(g, [[cx - 6, cy - 13], [cx - 2, cy - 4], [cx - 6, cy + 5]], 1.6, '#e0702a');
        line(g, [[cx - 2, cy - 4], [cx + 8, cy + 1]], 1.4, '#e0702a');
      });
      return about(4, 42, (x, y, r2) => bare(g, x, y, 15 + r2() * 4, r2, '#4a382b'));
    case 'great.glassspires':
      great(16, () => {
        for (const [x, w, h, lean] of [[-22, 9, 24, -7], [20, 10, 27, 8], [-10, 11, 38, -4], [9, 11, 33, 5], [0, 13, 46, 1]]) {
          shape(g, [[cx + x - w / 2, cy + 17], [cx + x + lean, cy + 17 - h], [cx + x + w / 2, cy + 17]], '#3c3a48', 1);
          shape(g, [[cx + x - w / 2, cy + 17], [cx + x + lean, cy + 17 - h], [cx + x - w * 0.05, cy + 17]], '#8a8aa0');
        }
      });
      return about(4, 38, (x, y, r2) => boulder(g, x, y, 2.5 + r2() * 2, r2));
    default: {
      // Open country: long low hills, and what the wind does with the snow on them.
      if (r() < 0.62) {
        const [x, y, w] = [cx + (r() - 0.5) * 40, cy + (r() - 0.3) * 22, 40 + r() * 18];
        put(y, () => hill(g, x, y, w, 10 + own() * 5, T, own));
      }
      if (s.named) {
        // Somewhere with a name, that nothing better tells: a cairn stands on it.
        here(10, () => [[-5, 0, 5], [5, 0, 5], [0, -5, 4.6], [0, -10, 3.4], [0.5, -14, 2.2]].forEach(([x, y, k]) => boulder(g, cx + x, cy + 10 + y, k, own)));
        return open(6, 26);
      }
      return open(6, 0);
    }
  }
}

/** The walls of the marches: a range of mountains along every side of a place that is walled, and round the corners of it in a curve. */
function range(g: Ctx, a: Atlas, put: (y: number, draw: () => void) => void, all: Atlas['walls']): void {
  const at = new Map(all.map((w) => [`${w.x},${w.y},${w.way}`, w]));
  const mid = (w: { x: number; y: number; way: string }): Pt => (w.way === 'across' ? [(w.x + 0.5) * CELL.w, w.y * CELL.h] : [w.x * CELL.w, (w.y + 0.5) * CELL.h]);
  /** The wall that goes on from a corner, where one and only one does, and it turns there. */
  const turns = (w: { x: number; y: number; way: string }, cx: number, cy: number): Pt | null => {
    const on = [[cx, cy, 'across'], [cx - 1, cy, 'across'], [cx, cy, 'down'], [cx, cy - 1, 'down']].filter(([x, y, way]) => at.has(`${x},${y},${way}`) && !(x === w.x && y === w.y && way === w.way));
    return on.length === 1 && on[0][2] !== w.way ? mid({ x: on[0][0] as number, y: on[0][1] as number, way: on[0][2] as string }) : null;
  };
  for (const w of a.walls) {
    const seed = mix(w.x, w.y, w.way === 'across' ? 5 : 6);
    const thaw = (a.at.get(`${w.x},${w.y}`) ?? a.at.get(w.way === 'across' ? `${w.x},${w.y - 1}` : `${w.x - 1},${w.y}`))?.thaw ?? 0;
    const across = w.way === 'across';
    const m = mid(w);
    const ends: { c: Pt; to: Pt | null }[] = [[w.x, w.y], across ? [w.x + 1, w.y] : [w.x, w.y + 1]].map(([x, y]) => ({ c: [x * CELL.w, y * CELL.h] as Pt, to: turns(w, x, y) }));
    const n = 5;
    for (let k = 0; k < n; k++) {
      const r = stream(mix(seed, k));
      const t = (k + 0.5) / n;
      if (w.gap && Math.abs(t - 0.5) < (across ? 0.13 : 0.2)) continue;
      const e = ends[t < 0.5 ? 0 : 1];
      // From the middle of this side to its corner; or, where the wall turns, to half way round the turn.
      const u = Math.abs(t - 0.5);
      const on = (q: 0 | 1): number => (e.to ? (1 - u) ** 2 * m[q] + 2 * u * (1 - u) * e.c[q] + u * u * e.to[q] : lerp(m[q], e.c[q], u * 2));
      const jig = across ? [(r() - 0.5) * 8, 7 + (r() - 0.5) * 9] : [(k % 2 ? 13 : -11) + (r() - 0.5) * 12, 9 + (r() - 0.5) * 6];
      const [x, y] = [on(0) + jig[0], on(1) + jig[1]];
      const big = r();
      const [mw, mh] = [36 + big * 22, 28 + big * 22];
      put(y, () => mountain(g, x, y, mw, mh, thaw, r));
    }
  }
}

/** Roads and paths, from the middle of one place to the middle of the next. */
function ways(g: Ctx, a: Atlas): void {
  const bend = (x: number, y: number, side: Side): Pt[] => {
    // To the middle of the side they share, a little off it; the same from whichever of the two it is reckoned.
    const [ex, ey, across] = side === 'e' ? [x + 1, y, 0] : side === 'w' ? [x, y, 0] : side === 's' ? [x, y + 1, 1] : [x, y, 1];
    const off = (hash2(ex, ey, 71 + across) - 0.5) * 0.24;
    const end: Pt = across ? [(ex + 0.5 + off) * CELL.w, ey * CELL.h] : [ex * CELL.w, (ey + 0.5 + off) * CELL.h];
    const [cx, cy] = middle(x, y);
    // It comes to the side squarely, so that the two halves of it run into one line.
    const by: Pt = across ? [end[0], lerp(cy, end[1], 0.55)] : [lerp(cx, end[0], 0.55), end[1]];
    return [[cx, cy + 6], [lerp(cx, by[0], 0.55), lerp(cy + 6, by[1], 0.55)], by, end];
  };
  /** The way through a place: in at one side of it and out at the other in one line, or from the middle out to each. */
  const through = (w: Way, draw: () => void): void => {
    const arms = w.sides.map((side) => bend(w.x, w.y, side));
    if (arms.length === 2) flow(g, [...arms[0].slice().reverse(), ...arms[1].slice(1)]), draw();
    else for (const arm of arms) flow(g, arm), draw();
  };
  const pen = (w: number, ink: string) => (): void => {
    g.lineWidth = w;
    g.strokeStyle = ink;
    g.stroke();
  };
  g.setLineDash([3.4, 3.6]);
  for (const w of a.paths) through(w, pen(1.5, 'rgba(110, 66, 34, 0.75)'));
  g.setLineDash([]);
  for (const draw of [pen(5.4, '#5b3a21'), pen(3.6, '#ecd9a9')]) for (const w of a.roads) through(w, draw);
}

// --- the sheet

/** The wash each kind of place is given: in the winter, as it thaws, and after. */
const WASH: Record<string, [number, number, number][]> = {
  open: [[240, 239, 230], [226, 224, 196], [203, 207, 152]],
  wood: [[199, 209, 194], [186, 199, 165], [163, 184, 128]],
  dead: [[219, 209, 190], [208, 197, 168], [194, 184, 140]],
  mere: [[222, 231, 229], [208, 219, 205], [184, 200, 158]],
  crag: [[218, 215, 206], [209, 204, 186], [193, 189, 156]],
};
const WASHED: Record<string, string> = { wood: 'wood', dead: 'dead', oak: 'open', mere: 'mere', bell: 'mere', water: 'mere', crag: 'crag', stone: 'crag', gate: 'crag', camp: 'wood' };
/** What each of the countries beyond the first wall is washed with, over its own ground. */
const LANDS: Record<NonNullable<Spot['land']>, [number, number, number]> = { tall: [150, 160, 122], broken: [172, 200, 208], bare: [200, 164, 112], black: [142, 130, 124] };
const HEARSAY: [number, number, number] = [236, 219, 180];
const VELLUM: [number, number, number] = [217, 193, 145];
const smooth = (t: number): number => clamp(t) * clamp(t) * (3 - 2 * clamp(t));

/** So many points of the wash to a place, across: it is laid on small and spread, as a wash is. */
const GRAIN = 12;

/** The vellum itself, and the wash over the country known, for a part of the sheet. */
function wash(a: Atlas, x0: number, y0: number, w: number, h: number): HTMLCanvasElement {
  const k = GRAIN / CELL.w;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * k) + 1;
  c.height = Math.ceil(h * k) + 1;
  const g = c.getContext('2d')!;
  const img = g.createImageData(c.width, c.height);
  // The places in this part of the sheet, in rows, with two to spare at every side; and which of them
  // are anywhere near a place that is known. (Most of a map is not, and has no need of a wash.)
  const [gx, gy] = [Math.floor(x0 / CELL.w) - 2, Math.floor(y0 / CELL.h) - 2];
  const cols = Math.ceil(w / CELL.w) + 6;
  const rows = Math.ceil(h / CELL.h) + 6;
  const spots: (Spot | undefined)[] = Array.from({ length: cols * rows }, (_, i) => a.at.get(`${gx + (i % cols)},${gy + Math.floor(i / cols)}`));
  const near = spots.map((_, i) => [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => spots[i + dy * cols + dx])));
  for (let j = 0, o = 0; j < c.height; j++)
    for (let i = 0; i < c.width; i++, o += 4) {
      const [wx, wy] = [x0 + i / k, y0 + j / k];
      const old = vnoise(wx * 0.011, wy * 0.011, 5) * 0.6 + vnoise(wx * 0.05, wy * 0.05, 6) * 0.4;
      const age = 0.86 + old * 0.22;
      img.data[o + 3] = 255;
      if (!near[(Math.floor(wy / CELL.h) - gy) * cols + Math.floor(wx / CELL.w) - gx]) {
        for (let q = 0; q < 3; q++) img.data[o + q] = VELLUM[q] * age;
        continue;
      }
      // The edges of one kind of ground wander into the next, as country does.
      const u = wx / CELL.w + (vnoise(wx * 0.035, wy * 0.035, 31) - 0.5) * 0.5 - 0.5;
      const v = wy / CELL.h + (vnoise(wx * 0.035, wy * 0.035, 37) - 0.5) * 0.56 - 0.5;
      const [xi, yi] = [Math.floor(u), Math.floor(v)];
      const [fu, fv] = [smooth((u - xi - 0.18) / 0.64), smooth((v - yi - 0.18) / 0.64)];
      let [much, told] = [0, 0];
      let [r, gr, b, n] = [0, 0, 0, 0];
      for (let q = 0; q < 4; q++) {
        const [dx, dy] = [q & 1, q >> 1];
        const f = (dx ? fu : 1 - fu) * (dy ? fv : 1 - fv);
        if (f <= 0) continue;
        const s = spots[(yi + dy - gy) * cols + xi + dx - gx];
        if (s) told += f;
        if (!s?.mark) continue;
        much += f;
        const own = WASH[WASHED[s.mark] ?? 'open'][s.thaw];
        const land = s.land && LANDS[s.land];
        const col = land ? own.map((v, q) => lerp(v, land[q], 0.55)) : own;
        (r += col[0] * f), (gr += col[1] * f), (b += col[2] * f), (n += f);
      }
      const edge = much + (vnoise(wx * 0.09, wy * 0.09, 43) - 0.5) * 0.22;
      const lay = smooth((edge - 0.24) / 0.3) * 0.94;
      // Known of, and not walked: the vellum is rubbed a little paler, and that is all.
      const pale = 0.6 * smooth(told * 1.3);
      // Where a wash dries, its edge is darkest.
      const rim = 1 - 0.1 * clamp(1 - Math.abs(edge - 0.3) / 0.12);
      const tone = 0.96 + old * 0.07;
      for (let q = 0; q < 3; q++) {
        const skin = lerp(VELLUM[q] * age, HEARSAY[q], pale);
        img.data[o + q] = (n ? lerp(skin, ([r, gr, b][q] / n) * tone, lay) : skin) * rim;
      }
    }
  g.putImageData(img, 0, 0);
  return c;
}

/** The tooth of the vellum: a fine speckle, that is the same all over it. */
let tooth: HTMLCanvasElement | null = null;
function speckle(): HTMLCanvasElement {
  if (tooth) return tooth;
  tooth = document.createElement('canvas');
  tooth.width = tooth.height = 192;
  const g = tooth.getContext('2d')!;
  const img = g.createImageData(192, 192);
  for (let i = 0; i < 192 * 192; i++) {
    const n = hash2(i % 192, Math.floor(i / 192), 9);
    img.data.set([70, 44, 20, n > 0.985 ? 46 : n * 19], i * 4);
  }
  g.putImageData(img, 0, 0);
  return tooth;
}

/** Lines of the winds, from the middle of the known world, as sea-charts have them. */
function winds(g: Ctx): void {
  g.lineWidth = 0.6;
  for (const [wx, wy, n] of [[0, 0, 32], [9, -7, 16], [-9, 7, 16], [9, 8, 16], [-9, -8, 16]]) {
    const [cx, cy] = middle(wx, wy);
    g.beginPath();
    for (let k = 0; k < n; k++) {
      const t = (k / n) * Math.PI * 2;
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(t) * 6000, cy + Math.sin(t) * 6000);
    }
    g.strokeStyle = n === 32 ? 'rgba(122, 74, 34, 0.26)' : 'rgba(122, 74, 34, 0.17)';
    g.stroke();
  }
}

/** The names, each set by its place where there is room for it: those that matter most are set first. */
function names(g: Ctx, a: Atlas, z: number, part: { x: number; y: number; w: number; h: number }): void {
  const rank = (s: Spot): number => (s.goal ? 0 : s.mark === 'village' || s.mark === 'home' || s.mark === 'post' ? 1 : s.folk ? 3 : 2);
  const set: { x: number; y: number; w: number; h: number }[] = [];
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  // The countries first, in wide letters, under everything.
  for (const l of a.lands) {
    const [cx, cy] = middle(l.x, l.y);
    const size = (21 * clamp(z / 0.85, 0.7, 1.4)) / z;
    g.font = `600 ${size}px ${LETTERS}`;
    if ('letterSpacing' in g) (g as unknown as { letterSpacing: string }).letterSpacing = `${0.32 * size}px`;
    g.lineWidth = size * 0.3;
    g.strokeStyle = 'rgba(243, 235, 212, 0.6)';
    g.strokeText(l.name.toUpperCase(), cx, cy + CELL.h / 2);
    g.fillStyle = 'rgba(112, 40, 22, 0.85)';
    g.fillText(l.name.toUpperCase(), cx, cy + CELL.h / 2);
    const w = g.measureText(l.name.toUpperCase()).width;
    set.push({ x: cx - w / 2, y: cy + CELL.h / 2 - size / 2, w, h: size });
  }
  for (const s of a.spots.filter((c) => (c.named || c.goal) && c.name).sort((p, q) => rank(p) - rank(q))) {
    const [cx, cy] = middle(s.x, s.y);
    if (cx < part.x - 100 || cx > part.x + part.w + 100 || cy < part.y - 100 || cy > part.y + part.h + 100) continue;
    const great = s.mark === 'village' || s.mark === 'home' || s.mark === 'post';
    // In the screen's own pixels, so that a name can be read however far off the map is held.
    const px = (great ? 17 : 13.5) * clamp(z / 0.85, 0.74, 1.3);
    const size = px / z;
    g.font = `${great ? '600 ' : 'italic 600 '}${size}px ${LETTERS}`;
    if ('letterSpacing' in g) (g as unknown as { letterSpacing: string }).letterSpacing = `${(great ? 0.08 : 0.02) * size}px`;
    const text = great ? s.name.toUpperCase() : s.name;
    const w = g.measureText(text).width;
    const spot = [31, -39, 39, -47].map((dy) => ({ x: cx - w / 2, y: cy + dy + (dy > 0 ? size * 0.35 : -size * 0.2) - size / 2, w, h: size })).find((b) => !set.some((o) => b.x < o.x + o.w + size * 0.4 && b.x + b.w + size * 0.4 > o.x && b.y < o.y + o.h * 1.25 && b.y + b.h * 1.25 > o.y));
    if (!spot) continue;
    set.push(spot);
    g.lineWidth = size * 0.34;
    g.strokeStyle = 'rgba(243, 235, 212, 0.9)';
    g.strokeText(text, cx, spot.y + size / 2);
    g.fillStyle = great ? '#7c1f17' : '#2b1c12';
    g.fillText(text, cx, spot.y + size / 2);
  }
}

/**
 * Draw a part of the sheet, at `z` pixels of the page to a unit and `dense` of the canvas to one of
 * the page. All of it is reckoned from where each thing stands, so that any two parts agree.
 */
export function drawSheet(canvas: HTMLCanvasElement, a: Atlas, part: { x: number; y: number; w: number; h: number }, z: number, dense: number): void {
  const s = z * dense;
  canvas.width = Math.round(part.w * s);
  canvas.height = Math.round(part.h * s);
  const g = canvas.getContext('2d')!;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  const base = wash(a, part.x, part.y, part.w, part.h);
  const per = (CELL.w / GRAIN) * s;
  g.drawImage(base, -per / 2, -per / 2, base.width * per, base.height * per);
  g.fillStyle = g.createPattern(speckle(), 'repeat')!;
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.setTransform(s, 0, 0, s, -part.x * s, -part.y * s);
  g.lineJoin = g.lineCap = 'round';
  winds(g);
  ways(g, a);
  const items: Item[] = [];
  const put = (y: number, draw: () => void): void => void items.push({ y, draw });
  const near = (x: number, y: number): boolean => (x + 1.5) * CELL.w > part.x && (x - 0.5) * CELL.w < part.x + part.w && (y + 1.8) * CELL.h > part.y && (y - 0.5) * CELL.h < part.y + part.h;
  for (const c of a.spots) if (c.mark && near(c.x, c.y)) place(g, c, a, put);
  range(g, { ...a, walls: a.walls.filter((w) => near(w.x, w.y)) }, put, a.walls);
  items.sort((p, q) => p.y - q.y).forEach((i) => i.draw());
  names(g, a, z, part);
}

// --- what lies round the sheet, and does not move with it

/** A rose of the winds, with north to the top of it. */
export function drawRose(g: Ctx, x: number, y: number, r: number): void {
  g.save();
  g.translate(x, y);
  g.lineJoin = 'round';
  for (const [k, w] of [[1, 0.035], [0.86, 0.016], [0.36, 0.02]]) {
    g.beginPath();
    g.arc(0, 0, r * 0.7 * k, 0, Math.PI * 2);
    if (k === 1) (g.fillStyle = 'rgba(238, 222, 184, 0.82)'), g.fill();
    g.lineWidth = r * w;
    g.strokeStyle = INK;
    g.stroke();
  }
  for (let k = 0; k < 32; k++) {
    const t = (k / 32) * Math.PI * 2;
    line(g, [[Math.cos(t) * r * 0.6, Math.sin(t) * r * 0.6], [Math.cos(t) * r * 0.7, Math.sin(t) * r * 0.7]], r * 0.018);
  }
  const point = (t: number, len: number, wide: number, light: string, dark: string): void => {
    g.save();
    g.rotate(t);
    shape(g, [[0, 0], [-wide, -wide], [0, -len]], light, r * 0.022);
    shape(g, [[0, 0], [wide, -wide], [0, -len]], dark, r * 0.022);
    g.restore();
  };
  for (let k = 0; k < 4; k++) point(((k + 0.5) * Math.PI) / 2, r * 0.62, r * 0.12, '#efe0b8', '#8a5a30');
  for (let k = 0; k < 4; k++) point((k * Math.PI) / 2, r * 0.92, r * 0.15, '#f3e7c6', k ? INK : '#a92f27');
  g.beginPath();
  g.arc(0, 0, r * 0.07, 0, Math.PI * 2);
  g.fillStyle = '#d9a63a';
  g.fill();
  g.lineWidth = r * 0.025;
  g.strokeStyle = INK;
  g.stroke();
  g.fillStyle = '#7c1f17';
  g.font = `700 ${r * 0.3}px ${LETTERS}`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillText('N', 0, -r * 0.98);
  g.restore();
}

/** The border: a ruled band, dark and light by turns, with a knot at each corner, and the edges of the vellum gone brown. */
export function drawBorder(canvas: HTMLCanvasElement, w: number, h: number, dense: number, safe: { t: number; r: number; b: number; l: number }): void {
  canvas.width = Math.round(w * dense);
  canvas.height = Math.round(h * dense);
  const g = canvas.getContext('2d')!;
  g.scale(dense, dense);
  // Dark toward the edges.
  const dusk = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.38, w / 2, h / 2, Math.hypot(w, h) * 0.56);
  dusk.addColorStop(0, 'rgba(74, 42, 14, 0)');
  dusk.addColorStop(0.6, 'rgba(74, 42, 14, 0.13)');
  dusk.addColorStop(1, 'rgba(50, 26, 8, 0.52)');
  g.fillStyle = dusk;
  g.fillRect(0, 0, w, h);
  const m = Math.min(w, h) < 520 ? 8 : 14;
  const [x0, y0, x1, y1] = [safe.l + m, safe.t + m, w - safe.r - m, h - safe.b - m];
  const band = Math.min(w, h) < 520 ? 5 : 7;
  // Outside the border, the dark board it is pinned to.
  g.beginPath();
  g.rect(0, 0, w, h);
  g.rect(x0, y0, x1 - x0, y1 - y0);
  g.fillStyle = '#2a1a10';
  g.fill('evenodd');
  const frame = (o: number, lw: number, ink: string): void => {
    g.lineWidth = lw;
    g.strokeStyle = ink;
    g.strokeRect(x0 + o, y0 + o, x1 - x0 - 2 * o, y1 - y0 - 2 * o);
  };
  frame(band / 2, band + 2, INK);
  frame(band / 2, band, '#ead8a8');
  const step = band * 5;
  g.fillStyle = INK;
  for (const [len, at] of [[x1 - x0, 0], [y1 - y0, 1]] as const) {
    const n = Math.max(3, Math.round(len / step) | 1);
    for (let k = 1; k < n; k += 2) {
      const [a, l] = [(len * k) / n, len / n];
      if (at) g.fillRect(x0, y0 + a, band, l), g.fillRect(x1 - band, y0 + a, band, l);
      else g.fillRect(x0 + a, y0, l, band), g.fillRect(x0 + a, y1 - band, l, band);
    }
  }
  frame(band + 3, 1, INK);
  for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]] as const) knot(g, x + (x === x0 ? 1 : -1) * band * 0.9, y + (y === y0 ? 1 : -1) * band * 0.9, band * 2.1);
}

/** Two loops through each other, over and under. */
function knot(g: Ctx, x: number, y: number, s: number): void {
  g.save();
  g.translate(x, y);
  shape(g, [[-s, -s], [s, -s], [s, s], [-s, s]], '#ead8a8', 1.2);
  const loop = (w: number, ink: string, turn: number, from = 0, to = Math.PI * 2): void => {
    g.save();
    g.rotate(turn);
    g.beginPath();
    g.ellipse(0, 0, s * 0.8, s * 0.34, 0, from, to);
    g.lineWidth = w;
    g.strokeStyle = ink;
    g.stroke();
    g.restore();
  };
  const q = Math.PI / 4;
  for (const [t, a, b] of [[q, 0, Math.PI * 2], [-q, 0, Math.PI * 2], [q, 0.3, 1.5], [q, Math.PI + 0.3, Math.PI + 1.5]] as const) loop(s * 0.26, INK, t, a, b), loop(s * 0.14, '#b23a2c', t, a, b);
  g.restore();
}

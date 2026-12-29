// The few things oddments.ts has standing about in the far country that nothing else has a use for,
// as they are drawn. y is the foot line. Importing this file registers them with the rest of the library.

import { hash2 } from './noise';
import { R, type RampName } from './palette';
import { PROPS } from './props';
import { line, type Scene } from './scene';
import type { PropDef as P } from './types';

type Key = Record<string, [RampName, number]>;
/** Drawn cell by cell, standing on (x, y): a letter for what each is made of, and how light it is. */
function cells(sc: Scene, x: number, y: number, rows: string[], key: Key): void {
  rows.forEach((row, j) => [...row].forEach((ch, i) => {
    const it = key[ch];
    if (it) sc.put(x + i - (row.length >> 1), y - rows.length + j + 1, R[it[0]], it[1] + 0.05 * (hash2(i, j, 611) - 0.5), y);
  }));
}

const AXE = ['..........hh....', '...........hh...', '............hh..', '.............hh.', '..............hh', '..............hh', '.............hh.', '.............hh.', '............hh..', '........mm..hh..', '.......MMmmhh...', '.......MMMmHh...', '........MMMm....', '..ssssssMMssss..', '.srrrrrrMrrrrrs.', '.brRrrRrrrRrrrb.', '.bbrrrrrrrrrrbb.', '.bbbbbbbbbbbbdb.', '.bBbbbdbbbbbbdb.', '.bBbbbdbbBbbbdb.', '.bBbbbdbbBbbbdb.', '.bBbbbdbbBbbbddb', 'bbBbbddbbBbbbbdd'];
function axestump(sc: Scene, p: P): void {
  const bare = p.v === 'bare';
  cells(sc, p.x, p.y, AXE.slice(bare ? 13 : 0).map((r) => (bare ? r.replace(/M/g, 'd') : r)), { h: ['wood', 0.8], H: ['wood', 0.5], m: ['metal', 0.9], M: ['metal', 0.55], s: ['snow', 0.95], r: ['wood', 0.9], R: ['wood', 0.72], b: ['wood', 0.42], B: ['wood', 0.58], d: ['wood', 0.2] });
  sc.blockRect(p.x - 7, p.y - 4, p.x + 8, p.y + 1);
}

const TUB = ['.cc..................................cc.', 'cCCc................................cCCc', 'cCccccwwwwwwwwwwwwwwwwwwwwwwwwwwwwccccCc', '.cCCcwWwwwwWWwwwwwwWWWwwwwwwWwwwwwcCCCc.', '..cCCCCcccccccccccccccccccccccccCCCCCd..', '..cCHHCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCdd..', '...CHHCCCCCCCCCCCCCCCCCCCCCCCCCCCCCdd...', '...CHCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCdd...', '....CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCdd....', '....CCCCCCCCCCCCCCCCCCCCCCCCCCCCCddd....', '.....CCCCCCCCCCCCCCCCCCCCCCCCCCdddd.....', '......ddCCCCCCCCCCCCCCCCCCCddddddd......', '.......ddddddddddddddddddddddddd........', '......kk........................kk......', '.....kkk........................kkk.....', '.....kk..........................kk.....'];
function copperbath(sc: Scene, p: P): void {
  cells(sc, p.x, p.y, TUB, { c: ['stoneW', 0.95], C: ['stoneW', 0.7], H: ['stoneW', 1], d: ['stoneW', 0.42], w: ['water', 0.85], W: ['ice', 0.8], k: ['metal', 0.3] });
  // Steam: thin, and thinner as it goes up.
  for (let k = 0; k < 34; k++) for (const [at, sway] of [[-9, 0], [1, 2], [11, 4]]) {
    const cx = p.x + at + 3 * Math.sin(k * 0.26 + sway);
    const w = 1.4 + k * 0.09;
    for (let dx = -Math.ceil(w); dx <= w; dx++) if (Math.abs(dx) <= w && hash2(at + dx, k, 77) > 0.35 + k * 0.017) sc.put(cx + dx, p.y - 15 - k, R.snow, 0.72 - 0.004 * k, p.y);
  }
  sc.blockRect(p.x - 19, p.y - 6, p.x + 19, p.y + 1);
}

const HEN = ['....rr......', '...rrkk.....', '..ykkok.....', '...Rkkk...k.', '...Rkkkk.kKk', '....kkkkkKKk', '....kKKkkkKk', '....kKKKkkk.', '...skkKkkks.', '.sSssskksssS', 'SsSsSsssSsSs', '.SsSssSsSsS.'];
const blackhen = (sc: Scene, p: P): void => cells(sc, p.x, p.y, HEN, { r: ['red', 0.8], R: ['red', 0.55], k: ['stone', 0.12], K: ['stone', 0.45], y: ['gold', 0.7], o: ['gold', 1], s: ['thatch', 0.8], S: ['thatch', 0.45] });

const COAT = ['.....gGGGg.....', '....gGkkkGg....', 'ggg.GGkkkGG.ggg', 'gGGgGGGkGGGgGGd', 'gGGGGGGGGGGGGGd', '.gGGGGGbGGGGGd.', '...gGGGGGGGGd..', '...gGGGbGGGdd..', '...gGGGGGGGdd..', '...gGGGbGGGdd..', '...llllLllldd..', '...gGGGGGGGdd..', '..gGGGGbGGGGdd.', '..gGGGGGGGGGdd.', '..gGGGGbGGGGdd.', '..gGGGGGGGGGdd.', '..gGGGGdGGGGdd.', '.gGGGGGdGGGGGdd', '.gGGGGGdGGGGGdd', '.gGGGGGdGGGGGdd', '.wgGwGGdGwGGGwd', '.w..w..w.w..w..', '....w....w.....'];
function icecoat(sc: Scene, p: P): void {
  cells(sc, p.x, p.y, COAT, { g: ['ice', 0.8], G: ['blue', 0.55], d: ['blue', 0.25], k: ['ink', 0], b: ['ice', 0.95], l: ['leather', 0.6], L: ['gold', 0.8], w: ['ice', 0.95] });
  sc.blockRect(p.x - 6, p.y - 3, p.x + 7, p.y + 1);
}

const tallhat = (sc: Scene, p: P): void => cells(sc, p.x, p.y, ['..wwwww..', '..kKkkk..', '..kKkkk..', '..kKkkk..', '..rrrrr..', '..kKkkk..', 'kkkkkkkkk'], { w: ['snow', 0.9], k: ['stone', 0.16], K: ['stone', 0.42], r: ['red', 0.7] });

/** Planted, with one word on it. */
function mineflag(sc: Scene, p: P): void {
  const { x, y } = p;
  if (p.v === 'pole') return void line(sc, x, y, x + 1, y - 46, R.wood, 0.7, y, 1.6);
  line(sc, x, y, x + 1, y - 46, R.wood, 0.7, y, 1.6);
  const word = ['X...X.X.X..X.XXX', 'XX.XX.X.XX.X.X..', 'X.X.X.X.X.XX.XX.', 'X...X.X.X..X.X..', 'X...X.X.X..X.XXX'];
  for (let i = 0; i < 30; i++) {
    const wave = Math.round(1.6 * Math.sin(i * 0.34));
    for (let j = 0; j < 19; j++) {
      if (i > 26 && (j + i) % 5 < i - 26) continue;
      const lettered = word[Math.floor(j - 7)]?.[i - 7] === 'X';
      const edge = j < 2 || j > 16;
      sc.put(x + 2 + i, y - 45 + j + wave, lettered || edge ? R.gold : R.red, (lettered ? 0.95 : edge ? 0.6 : 0.62) - 0.14 * Math.cos(i * 0.34), y);
    }
  }
}

/** A peg, and a rope from it going up into the sky as tight as a bowstring, to something too far up to make out. */
function kiterope(sc: Scene, p: P): void {
  const { x, y } = p;
  const to = x < 160 ? 1 : -1;
  for (let k = 0; k <= y - 13; k++) sc.put(x + to * (k * 0.5 + 4 * Math.sin((k / (y - 13)) * Math.PI)), y - 6 - k, R.thatch, k % 3 ? 0.62 : 0.3, y);
  line(sc, x - 2 * to, y, x + to, y - 9, R.wood, 0.55, y, 2.4);
  sc.put(x + to, y - 9, R.wood, 0.95, y);
}

const SHIRT = ['aa.........aa', 'aA.........Aa', 'aAa..kkk..aAa', '.aAaaAAAaaAa.', '..aAAAAAAAa..', '...AAAAAAA...', '...AAAAAAA...', '...AaAAAAA...', '...AaAAAAA...', '...AaAAAaA...', '...wAwAAwA...', '....w..w.....'];
/** Shirts on a line between two posts, frozen with their arms in the air. */
function washing(sc: Scene, p: P): void {
  const { x, y } = p;
  for (const side of [-34, 34]) line(sc, x + side, y, x + side, y - 26, R.wood, 0.6, y - 1, 2);
  for (let i = -34; i <= 34; i++) sc.put(x + i, y - 24 + 3 * (1 - (i / 34) ** 2), R.thatch, 0.7, y - 1);
  for (const [at, ramp] of [[-22, 'red'], [-1, 'cream'], [20, 'green']] as [number, RampName][]) cells(sc, x + at, y - 9 + Math.abs(at % 3), SHIRT, { a: [ramp, 0.85], A: [ramp, 0.55], k: ['ink', 0], w: ['ice', 0.95] });
}

/** Pairs of boots stood in a ring, toes in. */
function boots(sc: Scene, p: P): void {
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.3;
    const [x, y] = [Math.round(p.x + 24 * Math.cos(a)), Math.round(p.y - 2 + 8 * Math.sin(a))];
    const rows = ['kk.kk', 'bb.bb', 'bb.bb', 'bB.bB', 'BBBBB'];
    cells(sc, x, y, k % 2 ? rows : rows.slice(1), { b: [k % 3 ? 'leather' : 'grey', 0.75], B: [k % 3 ? 'leather' : 'grey', 0.45], k: ['cream', 0.8] });
  }
}

/** Arrows, come down out of the sky and stood in the ground. */
function stuckarrows(sc: Scene, p: P): void {
  for (let k = 0; k < 11; k++) {
    const x = Math.round(p.x - 34 + k * 6.6 + 3 * hash2(k, 1, 5));
    const y = Math.round(p.y - 9 + 14 * hash2(k, 2, 5));
    const lean = 2 + Math.round(2 * hash2(k, 3, 5));
    line(sc, x, y, x + lean, y - 15, k % 2 ? R.thatch : R.cream, 0.8, y, 2);
    for (const j of [0, 1, 2]) sc.put(x + lean - 1 + (j & 1) * 2, y - 16 - j, R[k % 3 ? 'white' : 'red'], 0.9, y), sc.put(x + lean, y - 16 - j, R.ink, 0, y);
  }
}

const small = (rx: number, ry = 2) => (sc: Scene, p: P): void => void sc.shadowEllipse(p.x + 2, p.y, rx, ry);
Object.assign(PROPS, {
  axestump: { draw: axestump, shadow: small(10, 2.6) }, copperbath: { draw: copperbath, shadow: small(20, 2.6) }, blackhen: { draw: blackhen, shadow: small(8) }, icecoat: { draw: icecoat, shadow: small(9) },
  washing: { draw: washing }, bootring: { draw: boots }, stuckarrows: { draw: stuckarrows },
  tallhat: { draw: tallhat }, mineflag: { draw: mineflag, shadow: small(4, 1.2) }, kiterope: { draw: kiterope, shadow: small(3, 1) },
});

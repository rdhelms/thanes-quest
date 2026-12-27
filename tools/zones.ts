import { content } from '../src/game/content';
import { bandOf, crossingAt, homes, isPass, lair, sights, parseWild, kindAt, wildId } from '../src/engine/frontier';
import { BEYOND, passList, walled, zoneAt, STEP, SIDES, passAt } from '../src/engine/marches';
const R = 34;
for (let y = -15; y <= 32; y++) { let s = ''; for (let x = -R; x <= R; x++) s += isPass(content, x, y) ? '+' : (!x && !y) ? 'O' : zoneAt(content, x, y) === BEYOND ? ' ' : '.12345678'[zoneAt(content, x, y)]; console.log(s); }
const old = (x: number, y: number) => content.frontier!.marches!.rings.findIndex((r) => Math.max(Math.abs(x), Math.abs(y)) <= r);
const tell = (n: string, [x, y]: number[]) => { if (old(x, y) !== zoneAt(content, x, y)) console.log('moved country', n, x, y, old(x, y), zoneAt(content, x, y)); };
for (const [n, at] of Object.entries(content.frontier!.grid)) tell(n, at);
for (const [n, at] of Object.entries(homes(content))) tell('home ' + n, at);
for (const [id, s] of sights(content)) tell('sight ' + s.name, parseWild(id)!);
for (const k of Object.keys(content.frontier!.marches!.crossings ?? {})) { const [x, y] = k.split(',').map(Number); if (!isPass(content, x, y)) console.log('no pass at crossing', k); }
for (const k of Object.keys(content.settle?.sites ?? {})) tell('site', k.split(',').map(Number));
// three walls, facing walls, and reach
const n: Record<string, number> = {}; const bad: string[] = [];
for (let y = -14; y <= 50; y++) for (let x = -50; x <= 50; x++) { const z = zoneAt(content, x, y); if (z === BEYOND) continue; const w = walled(content, x, y).join(''); n[w] = (n[w] ?? 0) + 1; if (w.length > 2 || w === 'ns' || w === 'ew') bad.push(`${x},${y}:${w}`); }
console.log(n, 'bad', bad.join(' '));
const per: Record<number, number> = {}; for (const [x, y] of passList(content)) per[zoneAt(content, x, y)] = (per[zoneAt(content, x, y)] ?? 0) + 1; console.log('passes', per);
// flood from home through passes
const seen = new Set(['0,0']); const q = [[0, 0]]; for (const [x, y] of q) for (const s of SIDES) { const [u, v] = [x + STEP[s][0], y + STEP[s][1]]; if (Math.max(Math.abs(u), Math.abs(v)) > 58 || seen.has(`${u},${v}`) || zoneAt(content, u, v) === BEYOND) continue; const e = zoneAt(content, u, v) === zoneAt(content, x, y) || passAt(content, x, y) === s || (passAt(content, u, v) && STEP[passAt(content, u, v)!].join() === [x - u, y - v].join()); if (!e) continue; seen.add(`${u},${v}`); q.push([u, v]); }
let cut = ''; for (let y = -14; y <= 50; y++) for (let x = -50; x <= 50; x++) if (zoneAt(content, x, y) !== BEYOND && !seen.has(`${x},${y}`)) cut += ` ${x},${y}`;
console.log('unreachable:', cut);
let ch = 0, all = 0; for (let y = -10; y <= 28; y++) for (let x = -28; x <= 28; x++) { all++; if (old(x, y) !== zoneAt(content, x, y)) ch++; } console.log('changed country', ch, 'of', all);

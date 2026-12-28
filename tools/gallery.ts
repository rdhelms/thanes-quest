// QA tool: contact sheets in /tmp/gal of every vault room (vaults), of rooms (rooms), and of fires and frost (cold).
import { writeFileSync } from 'node:fs';
import { Renderer, SH, SW } from '../src/engine/render';
import { planUnder, vaultRoomId } from '../src/engine/vaults';
import { content } from '../src/game/content';
import '../src/game/all';
import { frame, png, setup, type Opts } from './shotlib';
import type { Shell } from '../src/engine/shell';

const base = (): Opts => ({ touch: false, score: 0, silver: 0, live: false, hurt: 0, tick: 0, night: false, ticks: 0, cmds: [], flags: [], gives: [], spawns: [], scale: 2, keep: false });
const renderer = new Renderer();
export function sheet(out: string, shots: Uint8Array[], cols = 3): void {
  const rows = Math.ceil(shots.length / cols);
  const W = cols * SW, H = rows * SH;
  const rgb = new Uint8Array(W * H * 3);
  shots.forEach((shot, k) => {
    const ox = (k % cols) * SW, oy = Math.floor(k / cols) * SH;
    for (let y = 0; y < SH; y++) rgb.set(shot.subarray(y * SW * 3, (y + 1) * SW * 3), ((oy + y) * W + ox) * 3);
  });
  writeFileSync(out, png(W, H, rgb));
  console.log(out, shots.length);
}
export function shot(room: string, x?: number, y?: number, more: Partial<Opts> = {}, then?: (s: Shell) => void): Uint8Array {
  const o = { ...base(), ...more };
  const s = setup(room, x, y, o);
  then?.(s);
  return frame(s, renderer);
}
const mode = process.argv[2];
if (mode === 'vaults') {
  const R = Number(process.argv[3] ?? 12);
  const byPiece = new Map<string, string[]>();
  for (let y = -R; y <= R; y++)
    for (let x = -R; x <= R; x++) {
      const plan = planUnder(content, x, y);
      if (!plan) continue;
      plan.rooms.forEach((p, k) => {
        const key = `${plan.def.id}.${p}`;
        if (!byPiece.has(key)) byPiece.set(key, []);
        byPiece.get(key)!.push(vaultRoomId(x, y, k));
      });
    }
  for (const [k, v] of byPiece) console.log(k, v.length, v.slice(0, 4).join(' '));
  for (const kind of ['barrow', 'mine', 'cellar', 'undercroft', 'rootway', 'drowned', 'windstair', 'oldforge']) {
    const shots: Uint8Array[] = [];
    for (const [k, v] of byPiece) if (k.startsWith(kind + '.')) for (const id of v.slice(0, 3)) shots.push(shot(id, 160, 130, { gives: ['torch'], cmds: ['light torch'] }));
    sheet(`/tmp/gal/${process.env.OUT ?? "vault"}-${kind}.png`, shots, 3);
  }
}
if (mode === 'rooms') {
  const night = process.argv.includes('--night');
  const ids = process.argv.slice(3).filter((a) => !a.startsWith('--'));
  sheet(`/tmp/gal/${process.env.OUT ?? 'rooms'}.png`, ids.map((id) => shot(id, undefined, undefined, { night })), Number(process.env.COLS ?? 3));
}
if (mode === 'cold') {
  const room = process.argv[3] ?? 'wild_3_3';
  const shots: Uint8Array[] = [];
  for (const night of [false, true]) {
    shots.push(shot(room, 150, 140, { night, gives: ['flint'], cmds: ['make camp'], ticks: 30 }));
    shots.push(shot(room, 150, 140, { night, gives: ['flint'], cmds: ['make camp', 'sit by the fire'], ticks: 30 }));
    shots.push(shot(room, 150, 140, { night, gives: ['flint'], cmds: ['make camp'], ticks: 30 }, (s) => { s.sim.state.flags['camp.out'] = s.sim.state.tick; s.tick(); }));
  }
  for (const w of [70, 50, 20, 5]) shots.push(shot(room, 150, 140, { ticks: 2 }, (s) => { s.sim.p.warm = w; }));
  sheet(`/tmp/gal/cold.png`, shots, 3);
}

// Shared by the screenshot tools: a game set up at a spot, one frame as RGB, and PNG writing.

import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { roomOf, wildId } from '../src/engine/frontier';
import { drawText } from '../src/engine/font';
import { GLOWING, PALETTE, UI } from '../src/engine/palette';
import { Renderer, SH, SW } from '../src/engine/render';
import { Shell } from '../src/engine/shell';
import { DAY_LENGTH } from '../src/engine/sim';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  out.set([...type].map((ch) => ch.charCodeAt(0)), 4);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc(out.subarray(4, 8 + data.length)));
  return out;
}
export function png(w: number, h: number, rgb: Uint8Array): Uint8Array {
  const raw = new Uint8Array(h * (w * 3 + 1));
  for (let y = 0; y < h; y++) raw.set(rgb.subarray(y * w * 3, (y + 1) * w * 3), y * (w * 3 + 1) + 1);
  const head = new Uint8Array(13);
  const dv = new DataView(head.buffer);
  dv.setUint32(0, w);
  dv.setUint32(4, h);
  head.set([8, 2, 0, 0, 0], 8);
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) (out.set(p, at), (at += p.length));
  return out;
}

/** One frame as RGB, with the night tint the browser applies. */
export function frame(shell: Shell, renderer: Renderer): Uint8Array {
  const fb = renderer.draw(shell);
  const n = renderer.night;
  const box = renderer.overlay;
  const rgb = new Uint8Array(SW * SH * 3);
  for (let y = 0, i = 0; y < SH; y++)
    for (let x = 0; x < SW; x++, i++) {
      const c = PALETTE[fb[i]];
      const plain = !(y >= 8 && y < 176 && n > 0) || (y >= renderer.band && y < renderer.band + 9) || (box && x >= box.x && x < box.x + box.w && y >= box.y && y < box.y + box.h) || GLOWING.has(fb[i]);
      rgb[i * 3] = Math.round(c[0] * (plain ? 1 : 1 - 0.6 * n));
      rgb[i * 3 + 1] = Math.round(c[1] * (plain ? 1 : 1 - 0.48 * n));
      rgb[i * 3 + 2] = Math.round(c[2] * (plain ? 1 : 1 - 0.2 * n));
    }
  return rgb;
}

export function memory(): { get(k: string): string | null; set(k: string, v: string): void } {
  const m = new Map<string, string>();
  return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v) };
}

export interface Opts { touch: boolean; score: number; silver: number; seen: number; live: boolean; hurt: number; tick: number; night: boolean; ticks: number; cmds: string[]; flags: [string, string][]; gives: string[]; spawns: string[]; scale: number; keep: boolean }

export function setup(room: string, x: number | undefined, y: number | undefined, o: Opts): Shell {
  const shell = new Shell(content, memory(), true, behaviours);
  shell.modals = [];
  shell.roomy = o.touch;
  const sim = shell.sim;
  for (const [k, v] of o.flags) sim.state.flags[k] = v === 'true' ? true : isNaN(Number(v)) ? v : Number(v);
  for (const g of o.gives) sim.give(g);
  if (o.score) sim.state.score = o.score;
  if (o.silver) sim.p.gold = o.silver;
  for (let y = -o.seen; y <= o.seen; y++) for (let x = -o.seen; x <= o.seen; x++) if (roomOf(content, wildId(x, y))) sim.state.flags[`seen.${wildId(x, y)}`] = true;
  for (const id of o.seen ? Object.keys(content.frontier?.grid ?? {}) : []) sim.state.flags[`seen.${id}`] = true;
  if (o.night) sim.state.tick = Math.round(DAY_LENGTH * 0.7);
  if (o.tick) sim.state.tick = o.tick;
  sim.enterRoom(room, x ?? 160, y ?? Math.round((sim.scene(room).walkTop + 168) / 2));
  shell.tick();
  shell.modals = [];
  // Extra creatures, lined up to the right of the player and held still for their portrait.
  o.spawns.forEach((kind, i) => {
    sim.spawn(kind, sim.p.x + 40 + i * 44, sim.p.y);
    const a = sim.rs.actors[sim.rs.actors.length - 1];
    if (!o.live) a.ai.frozen = 1e6;
    a.dir = 'left';
    a.ai.max = a.hp;
    a.hp -= o.hurt;
  });
  for (const c of o.cmds) {
    // "key:Enter" presses a key instead of typing a line.
    if (c.startsWith('key:')) shell.keyDown(c.slice(4));
    // "point:200,150" points at the picture, as a click or a tap would.
    else if (c.startsWith('point:')) shell.walkTo(...(c.slice(6).split(',').map(Number) as [number, number]));
    else shell.submit(c);
    shell.tick();
    if (!o.keep) shell.modals = [];
  }
  for (let i = 0; i < o.ticks; i++) {
    shell.tick();
    if (!o.keep) shell.modals = [];
  }
  shell.noteUntil = 0;
  return shell;
}


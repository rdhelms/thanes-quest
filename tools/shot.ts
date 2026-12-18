// QA tool: draws game screens to PNG files without a browser.
//
//   npm run shot -- out.png sheet village inn hall          a contact sheet of rooms
//   npm run shot -- out.png sheet wild_2_1 wild_3_1 --night  the same after dark
//   npm run shot -- out.png room camp 200 150 --cmd "look" --ticks 40
//   npm run shot -- public/card.png card village 160 120     the 1200x630 picture shown when a link is shared
//
// Options: --night, --ticks N (run the game N ticks first), --cmd "line" (type a line; repeatable),
// --flag name=value, --give item, --scale N, --keep (leave message boxes open), --score N,
// --silver N, --touch (rows spaced for fingers, as on a phone), --seen R (every screen within R of the valley counts as walked, for a picture of the
// map). A --cmd of "key:..." presses a key instead of typing: "key:Escape" opens the menu, "key:Tab"
// the bag.

import { writeFileSync } from 'node:fs';
import { drawText } from '../src/engine/font';
import { PALETTE, UI } from '../src/engine/palette';
import { Renderer, SH, SW } from '../src/engine/render';
import { content } from '../src/game/content';
import { frame, png, setup, type Opts } from './shotlib';

function main(): void {
  const args = process.argv.slice(2);
  const o: Opts = { touch: false, score: 0, silver: 0, seen: 0, live: false, hurt: 0, tick: 0, night: false, ticks: 0, cmds: [], flags: [], gives: [], spawns: [], scale: 2, keep: false };
  const rest: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--night') o.night = true;
    else if (a === '--live') o.live = true;
    else if (a === '--seen') o.seen = Number(args[++i]);
    else if (a === '--score') o.score = Number(args[++i]);
    else if (a === '--touch') o.touch = true;
    else if (a === '--silver') o.silver = Number(args[++i]);
    else if (a === '--hurt') o.hurt = Number(args[++i]);
    else if (a === '--keep') o.keep = true;
    else if (a === '--ticks') o.ticks = Number(args[++i]);
    else if (a === '--tick') o.tick = Number(args[++i]);
    else if (a === '--scale') o.scale = Number(args[++i]);
    else if (a === '--cmd') o.cmds.push(args[++i]);
    else if (a === '--give') o.gives.push(args[++i]);
    else if (a === '--spawn') o.spawns.push(args[++i]);
    else if (a === '--flag') o.flags.push(args[++i].split('=') as [string, string]);
    else rest.push(a);
  }
  const [out, mode, ...names] = rest;
  const renderer = new Renderer();
  if (mode === 'card') {
    const shell = setup(names[0], names[1] ? Number(names[1]) : undefined, names[2] ? Number(names[2]) : undefined, o);
    shell.sim.p.dir = 'down';
    return card(out, frame(shell, renderer));
  }
  const shots: Uint8Array[] = [];
  if (mode === 'room') shots.push(frame(setup(names[0], names[1] ? Number(names[1]) : undefined, names[2] ? Number(names[2]) : undefined, o), renderer));
  else for (const n of names) shots.push(frame(setup(n, undefined, undefined, o), renderer));
  const s = mode === 'room' ? o.scale : 1;
  const cols = mode === 'room' ? 1 : Math.min(4, shots.length);
  const rows = Math.ceil(shots.length / cols);
  const W = cols * SW * s;
  const H = rows * SH * s;
  const rgb = new Uint8Array(W * H * 3);
  shots.forEach((shot, k) => {
    const ox = (k % cols) * SW * s;
    const oy = Math.floor(k / cols) * SH * s;
    for (let y = 0; y < SH * s; y++)
      for (let x = 0; x < SW * s; x++) {
        const si = (Math.floor(y / s) * SW + Math.floor(x / s)) * 3;
        const di = ((oy + y) * W + ox + x) * 3;
        rgb[di] = shot[si];
        rgb[di + 1] = shot[si + 1];
        rgb[di + 2] = shot[si + 2];
      }
  });
  writeFileSync(out, png(W, H, rgb));
  console.log(`${out}: ${W}x${H}, ${shots.length} screen(s)`);
}

/**
 * The picture a link preview shows: a screen without the score line or typing line, with the
 * game's name over the sky as on its title screen, at four pixels to one. The picture
 * is 320x168, the same shape as a link preview's 1200x630, so a 300x158 window of it fills one.
 */
function card(out: string, shot: Uint8Array): void {
  const ink = new Uint8Array(SW * SH);
  const name = content.title.toUpperCase();
  const nx = (SW - name.length * 16) >> 1;
  drawText(ink, SW, nx + 2, 16, name, 1, -1, 2);
  drawText(ink, SW, nx, 14, name, 2, -1, 2);
  const colour = [null, PALETTE[UI.black], PALETTE[UI.gold]];
  for (let i = 0; i < SW * SH; i++) {
    const c = colour[ink[i]];
    if (c) shot.set(c, i * 3);
  }
  const s = 4, W = 1200, H = 630, left = 10, top = 8;
  const rgb = new Uint8Array(W * H * 3);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) rgb.set(shot.subarray(((top + Math.floor(y / s)) * SW + left + Math.floor(x / s)) * 3, ((top + Math.floor(y / s)) * SW + left + Math.floor(x / s)) * 3 + 3), (y * W + x) * 3);
  writeFileSync(out, png(W, H, rgb));
  console.log(`${out}: ${W}x${H}`);
}

main();

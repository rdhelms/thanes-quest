// QA tool: a sheet of characters in every pose and facing, much enlarged, as a PNG.
//
//   npm run poses -- out.png odd marta kneeler hero hero+mail+muffler
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { charSprite } from '../src/engine/doll';
import { PALETTE, spriteColour } from '../src/engine/palette';
import type { Facing } from '../src/engine/doll';
import type { Act } from '../src/engine/types';
import { content } from '../src/game/content';
import '../src/game/all';

const [out, ...who] = process.argv.slice(2);
const acts: Act[] = ['idle', 'sit', 'kneel'];
const facings: Facing[] = ['down', 'side', 'up'];
const K = 6;
const CW = 40;
const CH = 52;
const cols = acts.length * facings.length;
const W = cols * CW * K;
const H = who.length * CH * K;
const rgb = new Uint8Array(W * H * 3).fill(200);
who.forEach((id, row) => {
  // hero+muffler+mail: the hero wearing those
  const [base, ...worn] = id.split('+');
  const spec = base === 'hero' ? Object.assign({}, content.hero, ...worn.map((w) => content.items[w].wear)) : (content.chars[id] ?? content.enemies[id]).spec;
  let col = 0;
  for (const act of acts)
    for (const f of facings) {
      const sp = charSprite(spec, f, act, 0);
      const x0 = col * CW + 20 - sp.ox;
      const y0 = row * CH + 46 - sp.oy;
      for (let j = 0; j < sp.h; j++)
        for (let i = 0; i < sp.w; i++) {
          const c = sp.cells[j * sp.w + i];
          if (!c) continue;
          const [r, g, b] = PALETTE[spriteColour((c - 1) >> 2, (c - 1) & 3)];
          for (let v = 0; v < K; v++)
            for (let u = 0; u < K; u++) {
              const p = (((y0 + j) * K + v) * W + (x0 + i) * K + u) * 3;
              rgb[p] = r;
              rgb[p + 1] = g;
              rgb[p + 2] = b;
            }
        }
      for (let y = 0; y < CH * K; y++) {
        const p = ((row * CH * K + y) * W + (col * CW + CW) * K - 1) * 3;
        rgb[p] = rgb[p + 1] = rgb[p + 2] = 120;
      }
      // the ground line
      for (let x = 0; x < CW * K; x++) {
        const p = (((row * CH + 46) * K) * W + col * CW * K + x) * 3;
        rgb[p] = 90; rgb[p + 1] = 60; rgb[p + 2] = 60;
      }
      col++;
    }
});
const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b: Uint8Array): number => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t: string, d: Uint8Array): Uint8Array => { const o = new Uint8Array(12 + d.length); const v = new DataView(o.buffer); v.setUint32(0, d.length); o.set([...t].map((c) => c.charCodeAt(0)), 4); o.set(d, 8); v.setUint32(8 + d.length, crc(o.subarray(4, 8 + d.length))); return o; };
const raw = new Uint8Array(H * (W * 3 + 1));
for (let y = 0; y < H; y++) raw.set(rgb.subarray(y * W * 3, (y + 1) * W * 3), y * (W * 3 + 1) + 1);
const hd = new Uint8Array(13); const dv = new DataView(hd.buffer); dv.setUint32(0, W); dv.setUint32(4, H); hd.set([8, 2, 0, 0, 0], 8);
const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', deflateSync(raw)), chunk('IEND', new Uint8Array())];
const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) (all.set(p, at), (at += p.length));
writeFileSync(out, all);
console.log(`${out}: ${W}x${H}`);

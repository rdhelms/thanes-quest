// What the game sounds like, for somebody who cannot listen: plays short pieces of it without a
// screen or a speaker, says how loud each is and where in the ear it lies, and keeps each as a
// sound file for somebody who can.
//
//   npm run listen                      every piece: a storm, a fire at night, a fight, ...
//   npm run listen -- blizzard vault    only these
//   OUT=/some/folder npm run listen     where the files go (tools/out/audio)
//   CUES=1 npm run listen -- wolves     say everything that was heard, and when
//
// Loudness is in LUFS, as broadcasters measure it: speech on the radio is about -23, and a quiet
// room about -40. `peak` is in dBFS, and must stay under 0. `cost` is how much of one core of this
// machine the sound took. It needs Playwright and a Chromium, as tools/browser.cjs does.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const require = createRequire(resolve('package.json'));
const { chromium } = require(process.env.PLAYWRIGHT ?? 'playwright') as { chromium: { launch(): Promise<any> } };
const OUT = resolve(process.env.OUT ?? 'tools/out/audio');
const HZ = 44100;

const db = (x: number): number => (x > 0 ? 10 * Math.log10(x) : -Infinity);

/** One of the two filters loudness is weighed through (ITU-R BS.1770, at 48 kHz; near enough at 44.1). */
function biquad(x: Float32Array, [b0, b1, b2, a1, a2]: number[]): Float32Array {
  const y = new Float32Array(x.length);
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    [x2, x1, y2, y1] = [x1, x[i], y1, v];
    y[i] = v;
  }
  return y;
}
const weigh = (x: Float32Array): Float32Array => biquad(biquad(x, [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585]), [1, -2, 1, -1.99004745483398, 0.99007225036621]);

/** How loud, over blocks of 400 ms: on the whole (leaving out the silences), and the loudest block. */
function loudness(ch: Float32Array[]): { whole: number; most: number } {
  const w = ch.map(weigh);
  const n = Math.floor(0.4 * HZ);
  const blocks: number[] = [];
  for (let i = 0; i + n <= w[0].length; i += n >> 2) {
    let sum = 0;
    for (const c of w) for (let j = i; j < i + n; j++) sum += c[j] * c[j];
    blocks.push(sum / n);
  }
  const lk = (p: number): number => db(p) - 0.691;
  const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
  const loud = blocks.filter((b) => lk(b) > -70);
  const gate = lk(mean(loud)) - 10;
  return { whole: lk(mean(loud.filter((b) => lk(b) > gate))), most: lk(Math.max(...blocks)) };
}

/** What share of it lies below 200 Hz (which a phone cannot make), from there to 2 kHz, to 6 kHz, and above. */
function bands(x: Float32Array): number[] {
  const N = 2048;
  const pw = new Float64Array(N / 2);
  const [re, im] = [new Float64Array(N), new Float64Array(N)];
  for (let s = 0; s + N <= x.length; s += N * 4) {
    for (let i = 0; i < N; i++) (re[i] = x[s + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N))), (im[i] = 0);
    for (let i = 1, j = 0; i < N; i++) {
      let b = N >> 1;
      for (; j & b; b >>= 1) j ^= b;
      j ^= b;
      if (i < j) [re[i], re[j]] = [re[j], re[i]];
    }
    for (let l = 2; l <= N; l <<= 1)
      for (let k = 0; k < l / 2; k++) {
        const [c, d] = [Math.cos((-2 * Math.PI * k) / l), Math.sin((-2 * Math.PI * k) / l)];
        for (let i = k; i < N; i += l) {
          const o = i + l / 2;
          const [p, q] = [re[o] * c - im[o] * d, re[o] * d + im[o] * c];
          (re[o] = re[i] - p), (im[o] = im[i] - q), (re[i] += p), (im[i] += q);
        }
      }
    for (let k = 1; k < N / 2; k++) pw[k] += re[k] ** 2 + im[k] ** 2;
  }
  const out = [0, 0, 0, 0];
  let all = 0;
  pw.forEach((p, k) => {
    const f = (k * HZ) / N;
    out[f < 200 ? 0 : f < 2000 ? 1 : f < 6000 ? 2 : 3] += p;
    all += p;
  });
  return out.map((p) => Math.round((100 * p) / (all || 1)));
}

function wav(both: Float32Array): Buffer {
  const b = Buffer.alloc(44 + both.length * 2);
  b.write('RIFF', 0), b.writeUInt32LE(36 + both.length * 2, 4), b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16), b.writeUInt16LE(1, 20), b.writeUInt16LE(2, 22), b.writeUInt32LE(HZ, 24), b.writeUInt32LE(HZ * 4, 28), b.writeUInt16LE(4, 32), b.writeUInt16LE(16, 34);
  b.write('data', 36), b.writeUInt32LE(both.length * 2, 40);
  both.forEach((x, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x)) * 32767), 44 + i * 2));
  return b;
}

const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', (e: Error) => (console.error(e), (process.exitCode = 1)));
await page.addScriptTag({ content: readFileSync(process.env.PAGE!, 'utf8') });
const all: string[] = await page.evaluate('window.pieces');
const wanted = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
console.log('piece             loudness  loudest     peak   silent   <200 -2k -6k  6k+   cost');
for (const name of wanted.length ? wanted : all) {
  const got = await page.evaluate(([n, hz]: [string, number]) => (window as any).listen(n, hz), [name, HZ]);
  const raw = Buffer.from(got.pcm, 'base64');
  const both = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  const ch = [0, 1].map((c) => Float32Array.from({ length: both.length / 2 }, (_, i) => both[2 * i + c]));
  const { whole, most } = loudness(ch);
  let peak = 0;
  let still = 0;
  for (let i = 0; i < both.length; i++) {
    const a = Math.abs(both[i]);
    if (a > peak) peak = a;
    if (a < 0.0003) still++;
  }
  const f = (x: number, w: number): string => (Number.isFinite(x) ? x.toFixed(1) : '-').padStart(w);
  console.log(name.padEnd(17), f(whole, 8), f(most, 8), f(2 * db(peak), 8), `${Math.round((100 * still) / both.length)}%`.padStart(8), ' ', bands(ch[0]).map((x) => String(x).padStart(3)).join(' '), `${((got.took / got.seconds) * 0.1).toFixed(2)}%`.padStart(8));
  if (peak >= 1) (console.error(`${name}: too loud, and clips`), (process.exitCode = 1));
  if (process.env.CUES) console.log(got.cues.join('\n'));
  writeFileSync(join(OUT, `${name}.wav`), wav(both));
}
await browser.close();

// How the built game runs on a cheap phone: how long it takes to start on a slow line, how much of
// each frame it uses in the heaviest places, how long walking into new country holds the picture
// still, what it does when nothing is happening, and what it keeps in memory over a long game.
// Each figure has a budget; the script ends with an error if one is broken.
//
//   npm run perf                 build the game and measure it
//   DIST=/some/dist npm run perf ...or measure a build made elsewhere (to compare two)
//   ONLY=storm npm run perf      only the parts whose names hold this
//   SLOW=4 npm run perf          how many times slower than this machine the phone is (6)
//
// The phone is Chromium made that many times slower, 360x740 at two pixels to the point, on a slow
// 4G line: what Chrome's own tools call a low-end mobile. Run it with nothing else going on: other
// work on the machine makes every time longer. It needs Playwright and a Chromium, as
// tools/browser.cjs does.

import { createServer, type Server } from 'node:http';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';
import { roomOf, wildId } from '../src/engine/frontier';
import { Shell } from '../src/engine/shell';
import { DAY_LENGTH, Sim } from '../src/engine/sim';
import type { GameState } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';
import { weigh } from './budget';

const DIST = resolve(process.env.DIST ?? 'dist');
const SLOW = Number(process.env.SLOW ?? 6);
const ONLY = process.env.ONLY ?? '';

/**
 * What each figure may be at most: a little above what it was when this was last seen to (the
 * numbers wander by a tenth or so from run to run). The game ticks every 50 ms, so a frame that takes
 * longer than that is a tick shown late. Raise one only for something worth the wait.
 */
const BUDGET: Record<string, number> = {
  'load: something to see, ms': 1500,
  'load: title, ms': 3500,
  'load: first words, ms': 4200,
  'load: walking, ms': 6500,
  'again: title, ms': 2000,
  'again: walking, ms': 3300,
  'frame: middling, ms': 20,
  'frame: slowest in twenty, ms': 42,
  'frame: worst, ms': 150,
  'busy: main thread, %': 62,
  'new country: worst frame, ms': 320,
  'idle: pictures a second': 21,
  'idle: main thread, %': 32,
  'long game: grown by, MB': 40,
};

// ---------------------------------------------------------------------------------------------
// The games to measure, made without a browser.

const at = (day: number, hour: number): number => Math.round((day + hour / 24 - 0.12) * DAY_LENGTH);

/** A game some way on, set down somewhere. */
function game(room: string, x: number, y: number, tick: number, flags: GameState['flags'] = {}): Sim {
  const sim = new Sim(content, { behaviours });
  Object.assign(sim.state.flags, { 'hearth.lit': true, 'hint.night': true }, flags);
  sim.state.tick = tick;
  sim.state.score = 100;
  Object.assign(sim.p, { hp: 1e6, maxHp: 1e6 });
  sim.enterRoom(room, x, y);
  for (let i = 0; i < 3; i++) sim.step();
  sim.drain();
  return sim;
}

const crowd = (sim: Sim, kinds: string[]): Sim => {
  kinds.forEach((k, i) => sim.spawn(k, 40 + ((i * 53) % 240), 112 + ((i * 17) % 48)));
  return sim;
};

const camped = (sim: Sim): Sim => {
  Object.assign(sim.state.flags, { 'camp.room': sim.state.room, 'camp.x': sim.p.x + 26, 'camp.y': sim.p.y, 'camp.out': sim.state.tick + 9600 });
  return sim;
};

const THAWED = { 'winter.broken': true, 'winter.tick': 1, 'thaw.home': true, 'hall.thaw': true };

/** The first cell out from home that has what is wanted. */
const find = (want: (x: number, y: number) => boolean): [number, number] => {
  for (let r = 2; r < 12; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.max(Math.abs(x), Math.abs(y)) === r && want(x, y)) return [x, y];
  throw new Error('nowhere like that');
};

function scenes(): Record<string, Sim> {
  const vault = find((x, y) => !!roomOf(content, `vault_${x}_${y}_1`));
  return {
    village: game('village', 160, 140, at(1, 11)),
    storm: camped(crowd(game('wild_3_2', 160, 140, at(3, 23), { 'sky.is': 'blizzard' }), ['deer', 'deer', 'deer', 'deer', 'raven', 'raven', 'wolf', 'wolf', 'bandit', 'archer'])),
    fog: crowd(game('wild_3_3', 160, 140, at(3, 11), { 'sky.is': 'fog' }), ['deer', 'deer', 'deer', 'deer', 'raven', 'raven', 'wolf']),
    thawed: crowd(game('village', 160, 140, at(9, 15), THAWED), ['deer', 'deer', 'raven', 'raven']),
    vault: crowd(game(`vault_${vault[0]}_${vault[1]}_1`, 160, 140, at(3, 11), { light: at(30, 0) }), ['wight', 'wight']),
  };
}

/** Set down a few paces from the edge of the picture, with country beyond it nobody has walked. */
const brink = (x: number, y: number, tick: number, sky: string): Sim => {
  const sim = game(wildId(x, y), 296, 150, tick, { 'sky.is': sky });
  sim.rs.actors = [];
  return sim;
};

const saved = (sim: Sim): Record<string, string> => ({
  'thanes-quest:save:auto': JSON.stringify({ v: 1, content: content.saveVersion, label: 'Measured', state: sim.state }),
  // No statistics: nothing that is not the game's own work.
  'thanes-quest:settings': JSON.stringify({ stats: false, waits: false }), // (A fight that waits is a picture standing still: the work is in one that does not.)
});

// ---------------------------------------------------------------------------------------------
// The game as the live address serves it.

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

function serve(): Promise<{ server: Server; url: string }> {
  // The script goes as the build squeezed it (worker/); Cloudflare squeezes the rest as it sends
  // them, about as hard as this.
  const squeezed = new Map<string, Buffer>();
  const server = createServer((req, res) => {
    const path = join(DIST, decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname).replace(/\/$/, '/index.html'));
    if (!path.startsWith(DIST) || !existsSync(path) || !statSync(path).isFile()) return void res.writeHead(404).end();
    let body = squeezed.get(path);
    if (!body) squeezed.set(path, (body = existsSync(`${path}.br`) ? readFileSync(`${path}.br`) : brotliCompressSync(readFileSync(path), { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } })));
    const kept = path.includes('/assets/') && existsSync(`${path}.br`);
    res.writeHead(200, { 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream', 'Content-Encoding': 'br', 'Content-Length': body.length, 'Cache-Control': kept ? 'public, max-age=31536000, immutable' : 'no-store' });
    res.end(body);
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done({ server, url: `http://127.0.0.1:${(server.address() as { port: number }).port}/` })));
}

// ---------------------------------------------------------------------------------------------
// The phone.

/** Run in the page before the game: notes how long each frame's work takes, and when things are drawn. */
const WATCH = `(() => {
  const w = window.__watch = { frames: [], drawn: 0, first: 0 };
  const raf = window.requestAnimationFrame.bind(window);
  let stamp = -1;
  window.requestAnimationFrame = (f) => raf((t) => {
    const s = performance.now();
    f(t);
    const ms = performance.now() - s;
    if (t === stamp) w.frames[w.frames.length - 1].ms += ms;
    else (stamp = t), w.frames.push({ t, ms });
  });
  const put = CanvasRenderingContext2D.prototype.putImageData;
  CanvasRenderingContext2D.prototype.putImageData = function (...a) {
    w.drawn++;
    if (!w.first) w.first = performance.now();
    return put.apply(this, a);
  };
})()`;

type Frames = { frames: { t: number; ms: number }[]; drawn: number; first: number };
/* eslint-disable @typescript-eslint/no-explicit-any */
type Page = any;

const figures: { name: string; what: string; v: number }[] = [];
const note = (name: string, what: string, v: number): void => void figures.push({ name, what, v });

async function phone(browser: Page, store: Record<string, string>, line: boolean): Promise<{ page: Page; cdp: Page; ctx: Page }> {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript(`if (!localStorage.length) for (const [k, v] of Object.entries(${JSON.stringify(store)})) localStorage.setItem(k, v);`);
  await ctx.addInitScript(WATCH);
  const page = await ctx.newPage();
  page.on('pageerror', (e: Error) => console.error('error in the page:', e.message));
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Performance.enable');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOW });
  if (line) {
    await cdp.send('Network.enable');
    // Lighthouse's slow 4G: 1.6 Mb/s and 150 ms there and back, as Chrome's tools apply it.
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 562.5, downloadThroughput: (1.6 * 1024 * 1024 * 0.9) / 8, uploadThroughput: (750 * 1024 * 0.9) / 8 });
  }
  return { page, cdp, ctx };
}

const busy = async (cdp: Page): Promise<{ at: number; task: number }> => {
  const m = Object.fromEntries(((await cdp.send('Performance.getMetrics')) as { metrics: { name: string; value: number }[] }).metrics.map((x) => [x.name, x.value]));
  return { at: m.Timestamp, task: m.TaskDuration };
};

/** Read whatever box is up, until the game is going. */
async function read(page: Page): Promise<void> {
  for (let i = 0; i < 80 && (await page.evaluate(() => document.documentElement.classList.contains('boxed'))); i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
  }
}

/** Take up the saved game from the title. */
async function goOn(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await page.waitForSelector('#phone .act');
  await page.waitForTimeout(300);
  await page.locator('#phone .act', { hasText: 'Continue' }).tap();
  await page.waitForTimeout(700);
  await read(page);
}

async function during(page: Page, cdp: Page, act: () => Promise<void>): Promise<{ frames: number[]; gaps: number[]; drawn: number; busy: number; secs: number }> {
  await page.evaluate('window.__watch.frames.length = 0, window.__watch.drawn = 0');
  const from = await busy(cdp);
  await act();
  const to = await busy(cdp);
  const w = (await page.evaluate('window.__watch')) as Frames;
  const gaps = w.frames.slice(1).map((f, i) => f.t - w.frames[i].t);
  return { frames: w.frames.map((f) => f.ms).sort((a, b) => a - b), gaps, drawn: w.drawn, busy: (100 * (to.task - from.task)) / (to.at - from.at), secs: to.at - from.at };
}

const of = (sorted: number[], p: number): number => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? 0;

async function main(): Promise<void> {
  if (!existsSync(join(DIST, 'index.html'))) throw new Error(`no build in ${DIST}: npm run build first`);
  const { chromium } = createRequire(join(process.cwd(), 'package.json'))('playwright');
  const { server, url } = await serve();
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const wanted = (name: string): boolean => name.includes(ONLY);

  if (wanted('weight')) {
    const files = readdirSync(join(DIST, 'assets')).filter((f) => f.endsWith('.js.br'));
    const page = brotliCompressSync(readFileSync(join(DIST, 'index.html')), { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } }).length;
    for (const { part, kb, most } of weigh(files.map((name) => ({ name, bytes: statSync(join(DIST, 'assets', name)).size })), page)) {
      BUDGET[`weight: ${part}, KB`] = most;
      note('weight', `${part}, KB`, kb);
    }
  }

  if (wanted('load')) {
    // The middle one of three, each a phone that has never seen the game: the first page a browser opens is slower than the rest.
    const runs: number[][] = [];
    for (let i = 0; i < 3; i++) {
      const { page, ctx } = await phone(browser, { 'thanes-quest:settings': '{"stats":false}' }, true);
      /** From the page being asked for: the title, the first words of a new saga, and the hero free to walk, for someone who reads none of it. */
      const visit = async (): Promise<number[]> => {
        await page.goto(url);
        await page.waitForSelector('#phone .act');
        const now = (): Promise<number> => page.evaluate(() => performance.now());
        const title: number = await page.evaluate('window.__watch.first');
        await page.locator('#phone .act', { hasText: 'Begin a new saga' }).tap();
        await page.waitForSelector('#phone .words');
        const words = await now();
        await read(page);
        return [title, words, await now()];
      };
      const paint = (): Promise<number> => page.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0);
      const first = await visit();
      const seen = await paint();
      // Everything has come before the second visit, as it will have.
      await page.waitForLoadState('networkidle');
      runs.push([seen, ...first, ...(await visit())]);
      await ctx.close();
    }
    const middle = (k: number): number => runs.map((r) => r[k]).sort((a, b) => a - b)[1];
    ['something to see, ms', 'title, ms', 'first words, ms', 'walking, ms'].forEach((what, k) => note('load', what, middle(k)));
    ['title, ms', 'first words, ms', 'walking, ms'].forEach((what, k) => note('again', what, middle(k + 4)));
  }

  for (const [name, sim] of Object.entries(scenes())) {
    if (!wanted(name)) continue;
    const { page, cdp, ctx } = await phone(browser, saved(sim), false);
    await goOn(page, url);
    // Walking to and fro, as a player does.
    const m = await during(page, cdp, async () => {
      for (let i = 0; i < 3; i++)
        for (const key of ['ArrowLeft', 'ArrowRight']) {
          await page.keyboard.down(key);
          await page.waitForTimeout(700);
          await page.keyboard.up(key);
          await read(page);
        }
    });
    note(name, 'frame: middling, ms', of(m.frames, 0.5));
    note(name, 'frame: slowest in twenty, ms', of(m.frames, 0.95));
    note(name, 'frame: worst, ms', of(m.frames, 1));
    note(name, 'busy: main thread, %', m.busy);
    note(name, '(frames a second)', m.frames.length / m.secs);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/${name}.png` });
    await ctx.close();
  }

  if (wanted('new country')) {
    const worst: number[] = [];
    for (const [x, y, hour, sky] of [[2, 3, 11, 'clear'], [-3, 2, 23, 'heavy'], [4, -3, 11, 'snow'], [-4, 4, 23, 'clear']] as const) {
      const { page, cdp, ctx } = await phone(browser, saved(brink(x, y, at(3, hour), sky)), false);
      await goOn(page, url);
      const m = await during(page, cdp, async () => {
        await page.keyboard.down('ArrowRight');
        await page.waitForTimeout(2500);
        await page.keyboard.up('ArrowRight');
      });
      worst.push(of(m.frames, 1));
      if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/edge${worst.length}.png` });
      await ctx.close();
    }
    console.log('new country, each:', worst.map((v) => v.toFixed(0)).join(', '));
    note('new country', 'worst frame, ms', Math.max(...worst));
  }

  if (wanted('idle')) {
    // A box left open, as while somebody reads or has put the phone down.
    const { page, cdp, ctx } = await phone(browser, saved(game('hall', 160, 140, at(1, 11))), false);
    await goOn(page, url);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    const m = await during(page, cdp, () => page.waitForTimeout(4000));
    note('idle', 'pictures a second', m.drawn / m.secs);
    note('idle', 'main thread, %', m.busy);
    await ctx.close();
  }
  await browser.close();
  server.close();

  if (wanted('long game')) {
    // Three hundred places walked through, about what ten hours of wandering sees.
    const mem = (): number => {
      (globalThis as { gc?: () => void }).gc?.();
      const m = process.memoryUsage();
      return (m.heapUsed + m.arrayBuffers) / 1e6;
    };
    const { Renderer } = await import('../src/engine/render');
    const shell = new Shell(content, { get: () => null, set: () => {} }, false, behaviours);
    const renderer = new Renderer();
    const from = mem();
    let n = 0;
    for (let r = 2; n < 300; r++)
      for (let y = -r; y <= r && n < 300; y++)
        for (let x = -r; x <= r && n < 300; x++) {
          if (Math.max(Math.abs(x), Math.abs(y)) !== r || !roomOf(content, wildId(x, y))) continue;
          shell.sim.enterRoom(wildId(x, y), 160, 140);
          shell.tick();
          shell.modals = [];
          renderer.draw(shell);
          n++;
        }
    note('long game', 'grown by, MB', mem() - from);
  }

  let broken = 0;
  for (const f of figures) {
    const most = BUDGET[f.what] ?? BUDGET[`${f.name}: ${f.what}`];
    const over = most !== undefined && f.v > most;
    if (over) broken++;
    console.log(`${over ? 'OVER' : '    '} ${f.name.padEnd(12)} ${f.what.padEnd(32)} ${f.v.toFixed(1).padStart(8)}${most === undefined ? '' : `   (at most ${most})`}`);
  }
  if (!broken) return;
  console.error(`${broken} over budget`);
  process.exitCode = 1;
}

void main();

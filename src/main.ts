// Browser boot: a canvas, the keyboard and a frame loop. Everything else is headless. This is the
// first part of the game to be fetched, and what it brings with it is waited for by everybody: the
// rest comes in parts of its own (src/parts.ts).

import type { Chart } from './chart';
import { GLOWING, PALETTE } from './engine/palette';
import { Renderer, SH, SW } from './engine/render';
import { Shell } from './engine/shell';
import { front } from './game/front';
import { everyFrame, soon, startFrames } from './frames';
import type { Music } from './music';
import { bring } from './parts';
import { listenOn, outbox, report, sendFeedback, startStats, watchCrashes } from './stats';
import { isTouchDevice, setupBar, setupPointer, setupTouch } from './touch';

const canvas = document.getElementById('screen') as HTMLCanvasElement;
canvas.width = SW;
canvas.height = SH;
const ctx = canvas.getContext('2d')!;
let image = ctx.createImageData(SW, SH);
let rgba = new Uint32Array(image.data.buffer);
const pal32 = new Uint32Array(256);
PALETTE.forEach((c, i) => (pal32[i] = (255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]));
// The same palette at eight depths of night: darker and bluer, except for things that glow.
const NIGHTS = 8;
const nightPal = Array.from({ length: NIGHTS + 1 }, (_, k) => {
  const n = k / NIGHTS;
  const pal = new Uint32Array(256);
  PALETTE.forEach((c, i) => {
    const lit = GLOWING.has(i);
    const r = Math.round(c[0] * (lit ? 1 : 1 - 0.6 * n));
    const g = Math.round(c[1] * (lit ? 1 : 1 - 0.48 * n));
    const b = Math.round(c[2] * (lit ? 1 : 1 - 0.2 * n));
    pal[i] = (255 << 24) | (b << 16) | (g << 8) | r;
  });
  return pal;
});
const PIC_TOP = 8;
const PIC_BOTTOM = 176;

const store = {
  get: (k: string): string | null => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  // Storage may be full or disabled, and this then throws: the shell tells the player.
  set: (k: string, v: string): void => localStorage.setItem(k, v),
};

// Crash reports, feedback and anonymous play statistics: only from the hosted game. A copy run
// locally sends nothing; what it would have sent to Sentry is kept in `outbox` (game.outbox).
const hosted = !import.meta.env.DEV && !/^(localhost|127\.|\[::1\]$)/.test(location.hostname);
const touch = isTouchDevice();
let up: Shell | undefined;
watchCrashes(() => up, touch, !hosted);

// The rest of the game is on its way while this part is still being set up.
let whole: typeof import('./whole') | undefined;
let music: Music | undefined;
bring(() => import('./whole'), (w) => {
  whole = w;
  music = new w.Music(w.content.music);
  arrived(() => shell.take(w.content, w.behaviours));
  w.lookAhead(shell);
  w.setupFeedback(shell, touch, (words, email) => sendFeedback(shell, touch, words, email));
  bring(() => import('./game/under'), (u) => arrived(() => u.dig(w.content)), missed);
  bring(() => import('./game/after'), (a) => arrived(() => a.turn(w.content)), missed);
  if (import.meta.env.DEV) Object.assign(window, { game: { shell, renderer, content: w.content, music, outbox } });
}, missed);
/** A part has come, and is put where it goes. */
function arrived(put: () => void): void {
  shell.missed = 0;
  put();
  soon();
}
/** One did not, and will be asked for again. A line that drops now and then is nobody's news; one that goes on failing is. */
function missed(why: unknown): void {
  if (++shell.missed === 3) report('part', why);
  soon();
}

const shell = (up = new Shell(front, store, import.meta.env.DEV));
shell.trouble = report;
shell.reload = () => location.reload();
shell.clock = () => Date.now();
shell.showTitle();
const renderer = new Renderer();
/** Sound may only start after a key or tap; this is called from both. */
const wake = (): void => void (whole && music?.attach(whole.unlockSound().music));

const bar = document.getElementById('bar')!;
/**
 * The buttons that offer what can be done, where there is a keyboard: how tall one is, the gap
 * between rows of them, the gap between them and the picture, and how wide they are as a column.
 * The first three are the stylesheet's own figures.
 */
const BAR = { row: 28, gap: 6, clear: 10, side: 184 };

/**
 * Largest whole-pixel scale that fits the window, leaving room for the touch controls if shown,
 * or else for the buttons that offer what can be done.
 */
const steady = { w: 0, h: 0, view: 0 };
/** The fewest columns of the picture ever shown at once: three quarters of it. */
const MIN_VIEW = 240;
const box = { w: SW, h: SH };
const frameEl = document.getElementById('view')!;
function fit(): void {
  const dpr = window.devicePixelRatio || 1;
  const vw = window.innerWidth;
  // On phones the visible height shrinks when the on-screen keyboard opens. Android shrinks the
  // window; Safari leaves it, and pans what can be seen down over it to keep the typing line in
  // sight. Either way the page is fitted to what can be seen, and moved to where that is.
  const vv = window.visualViewport;
  const vh = vv?.height ?? window.innerHeight;
  let w = vw;
  let h = vh;
  let upright = false;
  if (touch) {
    document.body.style.height = `${vh}px`;
    document.body.style.top = `${vv?.offsetTop ?? 0}px`;
    // Which way up the phone is, and whether it is a short one, are judged from the screen without
    // the keyboard: a short phone with its keyboard up is still upright.
    const root = document.documentElement;
    const typing = root.classList.contains('typing');
    if (!typing || vw !== steady.w) [steady.w, steady.h] = [vw, vh];
    const landscape = steady.w > steady.h;
    root.classList.toggle('upright', !landscape);
    root.classList.toggle('sideways', landscape);
    root.classList.toggle('low', steady.h <= 700);
    if (landscape) {
      // Sideways, the pad and buttons sit either side of the picture, and the offers under it.
      w -= 2 * 156;
      h -= (document.getElementById('ui')?.offsetHeight ?? 0) + 24;
    } else {
      // Upright, the picture sits at the top, the pad and buttons at the foot of the screen, and
      // between them the game's words and the offers. The picture is given all the height that
      // leaves, but for room for a few lines of words and two rows of offers (more rows push the
      // words up, never the picture down, so that it does not jump about as they come and go).
      upright = true;
      const pads = document.getElementById('pads');
      const say = document.getElementById('say');
      const low = steady.h <= 700;
      const words = typing ? 100 : low ? 150 : 190;
      const controls = typing ? 0 : (pads?.offsetHeight ?? 136) + (low ? 14 : 18) + 30 + 2 * 36 + 6;
      const room = h - 6 - controls - (say?.offsetHeight || 40) - 24 - words;
      const rows = PIC_BOTTOM;
      // Narrow as a phone is, the whole picture across it would be a strip. Where there is the
      // height, it is shown larger and a part at a time (never less than three quarters of it),
      // following the hero.
      const across = vw / SW;
      if (!typing) steady.view = room > across * rows ? Math.max(MIN_VIEW, Math.min(SW, vw / (room / rows))) : SW;
      const vwCols = steady.view || SW;
      const scale = Math.max(0.5, Math.min(vw / vwCols, room / rows));
      renderer.zoomW = vwCols;
      renderer.panel = true;
      box.w = vwCols * scale;
      box.h = rows * scale;
      sizeCanvas();
      return;
    }
  }
  renderer.zoomW = SW;
  renderer.panel = false;
  // With a keyboard, snap to whole device pixels for even lettering. On a phone, size matters more:
  // fill the width.
  const snap = (exact: number): number => Math.max(1, Math.floor(exact * dpr)) / dpr;
  let scale = Math.max(0.5, Math.min(w / SW, h / SH));
  if (!touch) {
    // The offers go in a row under the picture. A window too short to hold both without the
    // picture dropping a size, but with width to spare, has them in a column beside it instead.
    const under = snap(Math.min(w / SW, (h - BAR.clear - BAR.row) / SH));
    const beside = snap(Math.min((w - BAR.clear - BAR.side) / SW, h / SH));
    const side = beside > under;
    scale = side ? beside : under;
    // Its size is fixed here, so that nothing moves as the buttons come and go: the picture's
    // width and one row of buttons, or two where there is room for a second.
    const two = 2 * BAR.row + BAR.gap;
    document.documentElement.classList.toggle('beside', side);
    bar.style.width = `${side ? BAR.side : SW * scale}px`;
    bar.style.height = `${side ? SH * scale : h - SH * scale - BAR.clear >= two ? two : BAR.row}px`;
  }
  box.w = SW * scale;
  box.h = SH * scale;
  sizeCanvas();
}

/**
 * The picture's frame, as fit() sized it, and the picture in it: the canvas holds just what is
 * shown.
 */
function sizeCanvas(): void {
  const s = Math.min(box.w / canvas.width, box.h / canvas.height);
  frameEl.style.width = `${box.w}px`;
  frameEl.style.height = `${box.h}px`;
  canvas.style.width = `${canvas.width * s}px`;
  canvas.style.height = `${canvas.height * s}px`;
}
if (touch) {
  // There is no Shift key on a phone: the button says Guard.
  shell.pads = true;
  front.text.shieldHint = 'Shield on your arm. Hold Guard to raise it.';
  setupTouch(shell, renderer, canvas, fit);
}
else setupBar(shell);
setupPointer(shell, renderer, canvas);
// The map is no part of the first download: it is fetched once the game is up, or when it is first
// opened, if that is sooner. Where it cannot be had, it is asked for again.
let chart: Chart | undefined;
let unrolling = false;
function unroll(): void {
  if (chart || unrolling) return;
  unrolling = true;
  import('./chart').then((c) => ((chart = c.setupChart(shell, touch)), soon()), () => setTimeout(() => (unrolling = false), 2000));
}
window.addEventListener('resize', () => (fit(), chart?.fit()));
fit();

window.addEventListener('keydown', (e) => {
  wake();
  // Typing in the touch command field, or in the feedback box, is handled there.
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  if (e.metaKey || e.altKey || (e.ctrlKey && e.key !== 'Control')) return;
  // A held arrow key repeats; only the first press counts, so walking can be halted at a door.
  if (e.repeat && (e.key.startsWith('Arrow') || e.key === 'Control' || e.key === 'Shift')) return void e.preventDefault();
  if (shell.keyDown(e.key)) e.preventDefault();
});
window.addEventListener('keyup', (e) => shell.keyUp(e.key));
// Looking away pauses the game: the world is real-time, and wolves do not wait.
window.addEventListener('blur', () => shell.pause());
// A phone puts a page away without warning, and may never give it back: keep the game first.
document.addEventListener('visibilitychange', () => document.hidden && (shell.keep(), shell.pause()));
window.addEventListener('pagehide', () => shell.keep());
window.addEventListener('pointerdown', wake);

// Nothing is heard from a page that is not being looked at, and nothing is spent on it.
document.addEventListener('visibilitychange', () => whole?.restSound(document.hidden));
window.addEventListener('blur', () => whole?.restSound(true));
window.addEventListener('focus', () => whole?.restSound(false));

/**
 * The game moves twenty times a second, and a screen is refreshed sixty times or more: a picture is
 * drawn only when there is something new to show. That is each of the shell's ticks, and at once
 * whatever the player does to a menu, the typing line or the window. Once a box has been
 * left open and nothing touched for some while, whoever was playing has put the game down: the
 * snow behind the box then moves once a second, to spare the battery.
 */
const drawn: unknown[] = [];
const ASLEEP_MS = 120000;
let touched = performance.now();
for (const type of ['keydown', 'pointerdown', 'pointermove', 'focus'] as const) window.addEventListener(type, () => (touched = performance.now()), { capture: true, passive: true });
function news(now: number): boolean {
  const m = shell.modal;
  const [a, b, c] = m?.k === 'list' ? [m.sel, m.top, 0] : [0, 0, 0];
  const tick = m && now - touched > ASLEEP_MS ? Math.floor(shell.uiTick / 20) : shell.uiTick;
  const is = [tick, shell.sim, m, a, b, c, shell.input, renderer.zoomW, renderer.panel, canvas.width];
  if (is.every((v, i) => v === drawn[i])) return false;
  drawn.splice(0, drawn.length, ...is);
  return true;
}

const guardBtn = document.querySelector<HTMLButtonElement>('#acts .guard');
const hitBtn = document.querySelector<HTMLButtonElement>('#acts .hit');
let last = performance.now();
function frame(now: number): void {
  shell.advance(now - last);
  last = now;
  whole?.hear(shell, now);
  // The map covers the window: there is no call to draw the place under it.
  if (shell.modal?.k === 'map') unroll();
  if (chart?.update()) return void (drawn.length = 0);
  if (!news(now)) return;
  // A blow is felt in the hand, on a phone that allows it (and only while sound effects are on: the
  // same switch turns both off). Several in one frame are felt as the hardest of them.
  const buzz = Math.max(0, ...shell.buzz.splice(0));
  if (buzz && touch && shell.settings.sound && 'vibrate' in navigator) navigator.vibrate(buzz);
  if (music) {
    music.setEnabled(shell.settings.music);
    // With the rest of what can be heard switched off, a tune that stopped would only leave a silence.
    music.rests = shell.settings.sound;
    music.cue(shell.musicCue());
  }
  // While a blow is coming that they know a guard would turn, the Guard button lights up; and Hit, when something is left open.
  if (touch) (guardBtn?.classList.toggle('now', shell.guardNow()), hitBtn?.classList.toggle('now', shell.hitNow()));
  const fb = renderer.draw(shell);
  // Only the columns in view are put on the canvas; held upright, without the lines under the
  // picture either (the page shows what they would say).
  const { x: vx, w: vw } = renderer.view;
  const rows = renderer.panel ? PIC_BOTTOM : SH;
  if (canvas.width !== vw || canvas.height !== rows) {
    canvas.width = vw;
    canvas.height = rows;
    image = ctx.createImageData(vw, rows);
    rgba = new Uint32Array(image.data.buffer);
    sizeCanvas();
  }
  // The picture takes on the hour; the status line, typing line and any message box do not.
  const dusk = nightPal[Math.round(renderer.night * NIGHTS)];
  const over = renderer.overlay;
  for (let y = 0, i = 0; y < rows; y++) {
    const inPic = y >= PIC_TOP && y < PIC_BOTTOM && renderer.night > 0 && !(y >= renderer.band && y < renderer.band + 9);
    const pal = inPic ? dusk : pal32;
    const end = y * SW + vx + vw;
    for (let j = end - vw; j < end; j++) rgba[i++] = pal[fb[j]];
    // A box over the picture is not in the dusk.
    if (inPic && over && y >= over.y && y < over.y + over.h)
      for (let x = Math.max(vx, over.x); x < Math.min(vx + vw, over.x + over.w); x++) rgba[y * vw + x - vx] = pal32[fb[y * SW + x]];
  }
  ctx.putImageData(image, 0, 0);
}
everyFrame(frame);
// The first picture is up: the page's word that the game is loading has done its work.
everyFrame(() => document.getElementById('coming')?.remove());
// And the title can be read: whatever else a visit may want is fetched while it is.
setTimeout(() => (unroll(), listenOn()), 2500);
// Under the open map nothing stirs, and the map wakes for itself when it is touched.
startFrames(() => (shell.modal?.k === 'map' ? 250 : shell.due));

if (hosted) startStats(shell, touch);


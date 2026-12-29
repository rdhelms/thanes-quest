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
import { setupPhone, type Phone } from './phone';
import type { Store } from './sync';
import { PH, footOf, setDeep } from './engine/scene';
import { listenOn, outbox, report, sendFeedback, startStats, watchCrashes } from './stats';
import { isTouchDevice, setupBar, setupPointer } from './touch';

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

const store: Store = {
  get: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  // Storage may be full or disabled, and this then throws: the shell tells the player.
  set: (k, v) => {
    localStorage.setItem(k, v);
    store.told?.(k);
  },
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
  w.lookAhead(shell, renderer);
  w.setupFeedback(shell, touch, (words, email) => sendFeedback(shell, touch, words, email));
  bring(() => import('./game/under'), (u) => arrived(() => u.dig(w.content)), missed);
  bring(() => import('./game/after'), (a) => arrived(() => a.turn(w.content)), missed);
  bring(() => import('./game/spring'), (t) => arrived(() => t.melt(w.content)), missed);
  bring(() => import('./game/faces'), (f) => arrived(() => f.show()), missed);
  // (Nobody is kept waiting for this, nor told if it does not come: it is wanted only by whoever has an account, or would like one.)
  bring(() => import('./account'), (a) => a.setupAccount(shell, store), () => {});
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
shell.visit = (path) => void window.open(path, '_blank', 'noopener');
shell.clock = () => Date.now();
shell.showTitle();
const renderer = new Renderer();
/** Sound may only start after a key or tap; this is called from both. */
const wake = (): void => void (whole && music?.attach(whole.unlockSound().music));

let phone: Phone | null = null;
const bar = document.getElementById('bar')!;
/**
 * The buttons that offer what can be done, where there is a keyboard: how tall one is, the gap
 * between rows of them, the gap between them and the picture, and how wide they are as a column.
 * The first three are the stylesheet's own figures.
 */
const BAR = { row: 28, gap: 6, clear: 10, side: 184 };

/** A phone's screen, as it is without the keyboard. */
const steady = { w: 0, h: 0 };
/**
 * A phone held upright: how many columns of the picture fill the width of it; the most rows of sky
 * drawn on over it; and the height kept under it, in CSS pixels, for a thumb on either side: the
 * place ends there, to the eye and to the foot, between the two lowest of the offers (phone.css), so
 * that no button lies across the edge of it. Where that is more than the picture and the sky
 * come to, the ground runs on under the picture and can be walked on, for so many rows at most.
 */
const TALL = { cols: 200, sky: 128, hands: 211, walk: 40 };
function lay(vw: number, vh: number): { up: number; walk: number; scale: number; cols: number } {
  const room = vh - TALL.hands - Math.max(14, probe.offsetHeight);
  // A screen too short for that shows more of the picture's width, and so less of its height in all.
  const cols = Math.min(SW, Math.max(TALL.cols, Math.ceil((PH * vw) / Math.max(120, room))));
  const scale = vw / cols;
  const up = Math.max(0, Math.min(TALL.sky, Math.floor(room / scale) - PH));
  const walk = Math.max(0, Math.min(TALL.walk, Math.floor(room / scale) - up - PH));
  return { up, walk, scale, cols };
}
/**
 * A phone held sideways, or a tablet: the whole width of the picture, as large as the screen will
 * take it, with more sky and more ground where there is height to spare.
 */
function broad(vw: number, vh: number): { up: number; walk: number; scale: number; cols: number } {
  const scale = Math.min(vw / SW, vh / PH);
  const spare = Math.max(0, Math.floor(vh / scale) - PH);
  const up = Math.min(TALL.sky, Math.round(spare * 0.6));
  return { up, walk: Math.min(TALL.walk, spare - up), scale, cols: SW };
}
/** As tall as the strip at the foot of the screen that belongs to the phone itself. */
const probe = document.getElementById('safe')!;
/** How large a point of the picture is, in CSS pixels. */
const box = { scale: 1 };
const frameEl = document.getElementById('view')!;
/** How far under the picture can be walked. If it comes to less than it was (the phone is turned on its side), nobody is left standing past it. */
function ground(rows: number): void {
  setDeep(rows);
  if (!shell.sim) return;
  for (const a of [shell.sim.p, ...shell.sim.rs.actors]) a.y = Math.min(a.y, footOf() - 3);
}
function fit(): void {
  const dpr = window.devicePixelRatio || 1;
  const vw = window.innerWidth;
  // On phones the visible height shrinks when the on-screen keyboard opens. Android shrinks the
  // window; Safari leaves it, and pans what can be seen down over it to keep the typing line in
  // sight. Either way the page is fitted to what can be seen, and moved to where that is.
  const vv = window.visualViewport;
  const vh = vv?.height ?? window.innerHeight;
  if (touch) {
    document.body.style.height = `${vh}px`;
    document.body.style.top = `${vv?.offsetTop ?? 0}px`;
    // Which way up the phone is is judged from the screen without the keyboard.
    const root = document.documentElement;
    if (!root.classList.contains('typing') || vw !== steady.w) [steady.w, steady.h] = [vw, vh];
    const sideways = steady.w > steady.h;
    root.classList.toggle('sideways', sideways);
    // The picture, with more sky over it, and more ground under it where there is room to spare; held
    // upright it ends where the controls begin (src/phone.ts).
    const { up, walk, scale, cols } = (sideways ? broad : lay)(steady.w, steady.h);
    ground(walk);
    renderer.bare = true;
    renderer.zoomW = cols;
    renderer.extra = { up, down: walk };
    box.scale = scale;
    sizeCanvas();
    phone?.fitted(vh, (up + PH) * scale, (up + PH + walk) * scale);
    return;
  }
  // Whole device pixels, for even lettering.
  const snap = (exact: number): number => Math.max(1, Math.floor(exact * dpr)) / dpr;
  // The offers go in a row under the picture. A window too short to hold both without the
  // picture dropping a size, but with width to spare, has them in a column beside it instead.
  const under = snap(Math.min(vw / SW, (vh - BAR.clear - BAR.row) / SH));
  const beside = snap(Math.min((vw - BAR.clear - BAR.side) / SW, vh / SH));
  const side = beside > under;
  const scale = side ? beside : under;
  // Its size is fixed here, so that nothing moves as the buttons come and go: the picture's
  // width and one row of buttons, or two where there is room for a second.
  const two = 2 * BAR.row + BAR.gap;
  document.documentElement.classList.toggle('beside', side);
  bar.style.width = `${side ? BAR.side : SW * scale}px`;
  bar.style.height = `${side ? SH * scale : vh - SH * scale - BAR.clear >= two ? two : BAR.row}px`;
  box.scale = scale;
  sizeCanvas();
}

/** The canvas holds just what is shown of the picture: in the middle of the screen, on a phone. */
function sizeCanvas(): void {
  const [w, h] = [canvas.width * box.scale, canvas.height * box.scale];
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  if (!touch) return;
  frameEl.style.width = `${w}px`;
  frameEl.style.height = `${h}px`;
  frameEl.style.left = `${(steady.w - w) / 2}px`;
}
if (touch) {
  shell.pads = true;
  front.text.shieldHint = 'Shield on your arm. Hold the shield button to raise it.';
  phone = setupPhone(shell, renderer, fit);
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
// (A finger is only taken at its word once it is lifted.)
window.addEventListener('pointerup', wake);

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
  const is = [tick, shell.sim, m, a, b, c, shell.input, renderer.zoomW, renderer.extra, renderer.peek, canvas.width];
  if (is.every((v, i) => v === drawn[i])) return false;
  drawn.splice(0, drawn.length, ...is);
  return true;
}

/**
 * Put a row of the picture on the page, in the colours of the hour: only the points that are not
 * what they were (`was`), four at a time, for from one picture to the next most of them are the
 * same. By itself, because a browser makes quicker work of a small plain loop.
 */
function ink(to: Uint32Array, was: Int32Array, at: number, now: Int32Array, from: number, n: number, sheet: Uint8Array, pal: Uint32Array): void {
  for (const end = from + n; from < end; from++, at++) {
    if (now[from] === was[at]) continue;
    was[at] = now[from];
    const i = at * 4;
    const j = from * 4;
    to[i] = pal[sheet[j]];
    to[i + 1] = pal[sheet[j + 1]];
    to[i + 2] = pal[sheet[j + 2]];
    to[i + 3] = pal[sheet[j + 3]];
  }
}
/** The points of the picture as they were last put on the page, and in which colours. */
let was = new Int32Array(0);
let inked: Uint32Array | null = null;
/** The colours of the hour as the picture goes dark, from one place to another. */
function dimmed(pal: Uint32Array, dark: number): Uint32Array {
  if (!dark) return pal;
  const k = 256 * (1 - dark);
  return pal.map((c) => (0xff000000 | ((((c >> 16) & 255) * k) & 0xff00) << 8 | (((c >> 8) & 255) * k) & 0xff00 | (((c & 255) * k) >> 8)) >>> 0);
}
/** The picture as it was last drawn. */
let sheet: Uint8Array | undefined;
function paint(fb: Uint8Array): void {
  // Only the columns in view are put on the canvas; and on a phone, only the place, without the
  // lines over and under it (the page shows what they would say).
  const { x: vx, w: vw } = renderer.view;
  const { up, down } = renderer.extra;
  const rows = touch ? up + PH + down : SH;
  if (canvas.width !== vw || canvas.height !== rows) {
    canvas.width = vw;
    canvas.height = rows;
    sizeCanvas();
  }
  // (The whole width is kept, though only some of it is shown, so that nothing has to be done again as the view moves along it.)
  if (image.height !== rows || !inked) {
    image = ctx.createImageData(SW, rows);
    rgba = new Uint32Array(image.data.buffer);
    was = new Int32Array((SW * rows) >> 2);
    inked = null;
  }
  // The picture takes on the hour; the status line, typing line and any message box do not.
  const dusk = dimmed(nightPal[Math.round(renderer.night * NIGHTS)], shell.veil);
  if (touch) {
    if (inked !== dusk) was.fill(-1), (inked = dusk);
    // Three sheets one over another: the sky, the picture, and the ground under it.
    const [first, n] = [vx >> 2, ((vx + vw + 3) >> 2) - (vx >> 2)];
    let at = first;
    for (const [sheet, from, many] of [[renderer.top, 0, up], [fb, PIC_TOP, PH], [renderer.foot, 0, down]] as const) {
      const now = new Int32Array(sheet.buffer);
      for (let y = from; y < from + many; y++, at += SW >> 2) ink(rgba, was, at, now, y * (SW >> 2) + first, n, sheet, dusk);
    }
    return ctx.putImageData(image, -vx, 0, vx, 0, vw, rows);
  }
  inked = dusk;
  const over = shell.leaving ? null : renderer.overlay;
  for (let y = 0; y < rows; y++) {
    const inPic = y >= PIC_TOP && y < PIC_BOTTOM && (renderer.night > 0 || shell.veil > 0) && !(renderer.band >= 0 && y >= renderer.band);
    const pal = inPic ? dusk : pal32;
    for (let i = y * SW + vx, end = i + vw; i < end; i++) rgba[i] = pal[fb[i]];
    // A box over the picture is not in the dusk.
    if (inPic && over && y >= over.y && y < over.y + over.h)
      for (let x = Math.max(vx, over.x); x < Math.min(vx + vw, over.x + over.w); x++) rgba[y * SW + x] = pal32[fb[y * SW + x]];
  }
  ctx.putImageData(image, -vx, 0, vx, 0, vw, rows);
}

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
  paint((sheet = shell.leaving && sheet ? sheet : renderer.draw(shell)));
  phone?.frame();
}
everyFrame(frame);
// The first picture is up: the page's word that the game is loading has done its work.
everyFrame(() => document.getElementById('coming')?.remove());
// And the title can be read: whatever else a visit may want is fetched while it is.
setTimeout(() => (unroll(), listenOn()), 2500);
// Under the open map nothing stirs, and the map wakes for itself when it is touched.
startFrames(() => (shell.modal?.k === 'map' ? 250 : shell.due));

if (hosted) startStats(shell, touch);


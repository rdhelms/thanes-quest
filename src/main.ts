// Browser boot: a canvas, the keyboard, sound and a frame loop. Everything else is headless.

import { GLOWING, PALETTE } from './engine/palette';
import { Renderer, SH, SW } from './engine/render';
import { Shell } from './engine/shell';
import { behaviours } from './game/behaviours';
import { content } from './game/content';
import { Music, measure } from './music';
import { playSound, unlockSound } from './sound';
import { setupFeedback } from './feedback';
import { outbox, sendFeedback, startSentry, startStats } from './stats';
import { setupPhone, type Phone } from './phone';
import { PH, footOf, setDeep } from './engine/scene';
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
  set: (k: string, v: string): void => {
    try {
      localStorage.setItem(k, v);
    } catch {
      // Storage may be full or disabled; the game still runs, it just cannot save.
    }
  },
};

const shell = new Shell(content, store, import.meta.env.DEV, behaviours);
shell.showTitle();
const renderer = new Renderer();
const music = new Music(content.music);
/** Sound may only start after a key or tap; this is called from both. */
const wake = (): void => music.attach(unlockSound());

const touch = isTouchDevice() || !!import.meta.env.VITE_PRIVATE;
let phone: Phone | null = null;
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
/**
 * A phone held upright: how many columns of the picture fill the width of it; the most rows of sky
 * drawn on over it; and the height kept under it, in CSS pixels, for a thumb on either side. The
 * ground under it can be walked on as far down as the top of the thumbstick (`sticks`), or for so
 * many rows (`walk`), whichever is less: a longer way than that is only longer.
 */
const TALL = { cols: 200, sky: 128, hands: 232, sticks: 176, walk: 28 };
const tall = { scale: 1 };
function lay(vw: number, vh: number): { up: number; down: number; walk: number; scale: number; cols: number } {
  const room = vh - TALL.hands - probe.offsetHeight;
  // A screen too short for that shows more of the picture's width, and so less of its height in all.
  const cols = Math.min(SW, Math.max(TALL.cols, Math.ceil((PH * vw) / Math.max(120, room))));
  const scale = vw / cols;
  const up = Math.max(0, Math.min(TALL.sky, Math.floor(room / scale) - PH));
  // (As much again is drawn past the foot of the screen, for when the picture is lifted.)
  // The way out over the foot of the place is down near the controls, not halfway up the ground over them.
  const walk = Math.max(0, Math.min(TALL.walk, Math.floor((vh - TALL.sticks - probe.offsetHeight) / scale) - up - PH));
  return { up, down: Math.max(0, Math.ceil(vh / scale) - PH), walk, scale, cols };
}
/** As tall as the strip at the foot of the screen that belongs to the phone itself. */
const probe = document.getElementById('safe')!;
const box = { w: SW, h: SH };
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
  let w = vw;
  let h = vh;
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
      // Upright, the place fills the screen: the picture across it, with more sky over it, and the
      // ground running on under it to the foot of the screen, where the controls are (src/phone.ts).
      const { up, down, walk, scale, cols } = lay(steady.w, steady.h);
      ground(walk);
      renderer.zoomW = cols;
      renderer.panel = true;
      renderer.extra = { up, down };
      // The map: seven places across, and as many up and down as the middle of the screen holds.
      const cell = (steady.w * 16) / renderer.chartSize.w;
      renderer.tall.rows = Math.max(5, Math.min(23, Math.floor((steady.h - 250) / cell) - 1 | 1));
      tall.scale = scale;
      sizeCanvas();
      phone?.fitted(vh, (up + PH) * scale);
      return;
    }
  }
  renderer.extra = { up: 0, down: 0 };
  ground(0);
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
 * shown (the map, held upright, is shown whole within the same frame, smaller).
 */
function sizeCanvas(): void {
  if (renderer.extra.up + renderer.extra.down > 0) {
    // The map is shown whole, across the screen; the place, from the top of it to the foot.
    const s = steady.w / canvas.width;
    frameEl.style.width = canvas.style.width = `${steady.w}px`;
    frameEl.style.height = canvas.style.height = `${canvas.height * s}px`;
    return;
  }
  const s = Math.min(box.w / canvas.width, box.h / canvas.height);
  frameEl.style.width = `${box.w}px`;
  frameEl.style.height = `${box.h}px`;
  canvas.style.width = `${canvas.width * s}px`;
  canvas.style.height = `${canvas.height * s}px`;
}
if (touch) {
  // There is no Shift key on a phone: the button says Guard.
  content.text.parryHint = 'A gold ! means a blow is coming. The shield under your thumb lights up gold with it: hold it then, to turn the blow aside.';
  content.text.shieldHint = 'Shield on your arm. Hold the shield button to raise it.';
  setupTouch(shell, renderer, canvas, fit);
  phone = setupPhone(shell, renderer, fit, (e) => pointer?.tap(e));
}
else setupBar(shell);
const pointer = setupPointer(shell, renderer, canvas);
window.addEventListener('resize', fit);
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

const guardBtn = document.querySelector<HTMLButtonElement>('#acts .guard');
let last = performance.now();
function frame(now: number): void {
  shell.advance(now - last);
  last = now;
  for (const id of shell.sounds.splice(0)) playSound(id);
  // A blow is felt in the hand, on a phone that allows it (and only while sound effects are on: the
  // same switch turns both off). Several in one frame are felt as the hardest of them.
  const buzz = Math.max(0, ...shell.buzz.splice(0));
  if (buzz && touch && shell.settings.sound && 'vibrate' in navigator) navigator.vibrate(buzz);
  music.setEnabled(shell.settings.music);
  music.cue(shell.musicCue());
  // While a blow is coming that a guard would turn, the Guard button lights up.
  if (touch) guardBtn?.classList.toggle('now', shell.guardNow());
  const fb = renderer.draw(shell);
  // Only the columns in view are put on the canvas; held upright, without the lines under the
  // picture either (the page shows what they would say).
  const { x: vx, w: vw } = renderer.view;
  const { up, down } = renderer.extra;
  const page = up + down > 0;
  const map = shell.modal?.k === 'map';
  const rows = page ? (map ? renderer.chartSize.h : up + PH + down) : SH;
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
  if (page && !map) {
    // Three sheets one over another: the sky, the picture, and the ground.
    for (let y = 0, i = 0; y < rows; y++) {
      const [sheet, row] = y < up ? [renderer.top, y] : y < up + PH ? [fb, y - up + PIC_TOP] : [renderer.foot, y - up - PH];
      for (let x = 0, j = row * SW + vx; x < vw; x++, i++, j++) rgba[i] = dusk[sheet[j]];
    }
  } else if (page) for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < vw; x++, i++) rgba[i] = pal32[renderer.chart[y * SW + x]];
  else for (let y = 0, i = 0; y < rows; y++) {
    const inPic = y >= PIC_TOP && y < PIC_BOTTOM && renderer.night > 0 && !(y >= renderer.band && y < renderer.band + 9);
    for (let x = vx, j = y * SW + vx; x < vx + vw; x++, i++, j++) {
      const plain = !inPic || (over && x >= over.x && x < over.x + over.w && y >= over.y && y < over.y + over.h);
      rgba[i] = (plain ? pal32 : dusk)[fb[j]];
    }
  }
  ctx.putImageData(image, 0, 0);
  if (page) phone?.frame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Crash reports, feedback and anonymous play statistics: only from the hosted game. A copy run
// locally sends nothing; what it would have sent to Sentry is kept in `outbox` (game.outbox).
const hosted = !import.meta.env.DEV && !import.meta.env.VITE_PRIVATE && !/^(localhost|127\.|\[::1\]$)/.test(location.hostname);
startSentry(shell, touch, !hosted);
if (hosted) startStats(shell, touch);
// (A private copy, made to be tried, sends nothing at all, and says that it could not.)
setupFeedback(shell, touch, (words, email) => (import.meta.env.VITE_PRIVATE ? Promise.resolve(false) : sendFeedback(shell, touch, words, email)));

if (import.meta.env.DEV) Object.assign(window, { game: { shell, renderer, content, music, measure, outbox } });


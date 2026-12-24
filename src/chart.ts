// The map, laid over the whole window while it is open: a sheet of drawn country that is dragged
// and pinched as any map is, and over it, not moving with it, a border, the rose of the winds, and
// what the place pointed at is called. The sheet is a canvas at the screen's own resolution. It is
// drawn once, for rather more than is in view, and then only slid about, so that a phone has next
// to nothing to do; it is drawn again when the view has gone past the edge of it, or been held
// nearer or further off. Where the player stands, and where they have been sent, are elements of
// the page laid on it. The shell knows only which place is pointed at (its `map` modal).

import './chart.css';
import { CELL, atlas, framed, middle, onScreen, placeName, pointer, under, within, type Atlas, type Edge, type View } from './engine/atlas';
import { clamp } from './engine/noise';
import type { Modal, Shell } from './engine/shell';
import { roomOf } from './engine/frontier';
import { drawBorder, drawRose, drawSheet } from './inks';

type MapModal = Extract<Modal, { k: 'map' }>;

/** How near and how far off the map can be held, in pixels of the page to one of its units (a place is a hundred across). */
const NEAREST = 1.9;
const FURTHEST = 0.3;
/** How much of the sheet is drawn past each edge of the view, as a part of the view. */
const SPARE = 0.4;
/** The most of the sheet to draw at once, in pixels of the canvas: a phone has only so much room for pictures. */
const MOST = { touch: 5.5e6, desk: 9e6 };

const PENNANT = '<svg viewBox="0 0 40 52" aria-hidden="true"><path d="M9 3v46" stroke="#1d130c" stroke-width="5" stroke-linecap="round"/><path d="M11 5h25l-8 9 8 9H11z" fill="#f2bf3f" stroke="#1d130c" stroke-width="3" stroke-linejoin="round"/><path d="M11 5h25l-4 4.500H11z" fill="#ffe08a"/><path d="M9 3v46" stroke="#8a5a30" stroke-width="2" stroke-linecap="round"/></svg>';
const PIN = '<svg viewBox="0 0 40 52" aria-hidden="true"><path d="M20 49C14 38 5 29 5 18a15 15 0 0 1 30 0c0 11-9 20-15 31z" fill="#c22f24" stroke="#1d130c" stroke-width="3" stroke-linejoin="round"/><path d="M10 15a11 11 0 0 1 11-8" fill="none" stroke="#f0887c" stroke-width="3" stroke-linecap="round"/><circle cx="20" cy="18" r="6" fill="#fbeecb" stroke="#1d130c" stroke-width="2.500"/></svg>';
const HEAD = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 7l24 9-24 9 5-9z" fill="currentColor" stroke="#1d130c" stroke-width="2.500" stroke-linejoin="round"/></svg>';

export interface Chart {
  /** Keep up with the shell: open, shut, or point somewhere else. True while the map covers the window. */
  update(): boolean;
  /** The window has changed its size. */
  fit(): void;
}

export function setupChart(shell: Shell, touch: boolean): Chart {
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, html = ''): HTMLElementTagNameMap[K] => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html) e.innerHTML = html;
    return e;
  };
  /** A button that is never left holding the keyboard: Enter and the arrows belong to the map. */
  const button = (cls: string, label: string, act: () => void, html = ''): HTMLButtonElement => {
    const b = el('button', cls, html);
    b.type = 'button';
    b.tabIndex = -1;
    if (html) b.setAttribute('aria-label', label);
    else b.textContent = label;
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', act);
    return b;
  };

  const root = el('div', touch ? 'fingers' : '');
  root.id = 'chart';
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Map');
  let sheet = el('canvas', 'sheet');
  let spareSheet = el('canvas', 'sheet');
  const marks = el('div', 'marks');
  const border = el('canvas', 'border');
  const rose = el('canvas', 'rose');
  const ring = el('div', 'ring');
  const you = el('div', 'mark you', `<i></i>${PIN}`);
  marks.append(ring, you);
  const title = el('h2', '', '<span>The country so far</span>');
  const shut = button('shut', 'Close the map', () => map && shell.modal === map && shell.keyDown('Escape'), '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"/></svg>');
  const foot = el('div', 'legend');
  const words = el('p', 'where');
  words.setAttribute('aria-live', 'polite');
  const hint = el('p', 'hint');
  const goals = el('div', 'goals');
  const go = button('go', 'Walk there', () => map && shell.modal === map && shell.mapTarget() && shell.press());
  foot.append(words, hint, go, goals);
  const nearer = el('div', 'nearer');
  nearer.append(button('', 'Nearer', () => hold(1.35), '+'), button('', 'Further off', () => hold(1 / 1.35), '&minus;'));
  root.append(sheet, spareSheet, border, rose, marks, title, shut, nearer, foot);
  document.body.append(root);

  /** The map open now, or the last that was: come back to (from a question asked over it), it is as it was left. */
  let map: MapModal | null = null;
  let a: Atlas | null = null;
  let v: View = { x: 0, y: 0, z: 1, w: 0, h: 0 };
  /** Where the view is gliding to, if it is. */
  let to: { x: number; y: number; z: number } | null = null;
  let drawn: { x: number; y: number; w: number; h: number; z: number; dense: number } | null = null;
  let pointed = '';
  let flags: { x: number; y: number; at: HTMLElement; arrow: HTMLButtonElement }[] = [];
  let edge: Edge = { top: 0, right: 0, bottom: 0, left: 0 };
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  // --- drawing it

  function ink(): void {
    const dpr = window.devicePixelRatio || 1;
    const [w, h] = [(v.w * (1 + 2 * SPARE)) / v.z, (v.h * (1 + 2 * SPARE)) / v.z];
    const area = w * h * v.z * v.z;
    const dense = Math.min(dpr, 2.5, Math.sqrt((touch ? MOST.touch : MOST.desk) / area));
    drawn = { x: v.x - w / 2, y: v.y - h / 2, w, h, z: v.z, dense };
    // Drawn on the sheet that is out of sight, and then changed for the other, so that it never blinks.
    drawSheet(spareSheet, a!, drawn, v.z, dense);
    [sheet, spareSheet] = [spareSheet, sheet];
    sheet.style.width = `${w * v.z}px`;
    sheet.style.height = `${h * v.z}px`;
    sheet.style.visibility = '';
    spareSheet.style.visibility = 'hidden';
  }

  const lay = (e: HTMLElement, x: number, y: number, turn = ''): void => void (e.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)${turn}`);

  /** Is the view past the edge of what is drawn (or, `soon`, coming near to it)? */
  function past(soon: boolean): boolean {
    if (!drawn) return true;
    const k = soon ? 0.15 : 0;
    const [hw, hh] = [(v.w / 2 / v.z) * (1 + k), (v.h / 2 / v.z) * (1 + k)];
    return v.x - hw < drawn.x || v.x + hw > drawn.x + drawn.w || v.y - hh < drawn.y || v.y + hh > drawn.y + drawn.h;
  }

  /** Put everything where the view has it. */
  function show(settled: boolean): void {
    if (!a || !map) return;
    v = within(v, a, edge);
    if (past(settled) || (settled && Math.abs(Math.log(v.z / drawn!.z)) > 0.02)) ink();
    const d = drawn!;
    const [sx, sy] = onScreen(v, d.x, d.y);
    lay(sheet, sx, sy, ` scale(${v.z / d.z})`);
    const cx = a.x + map.dx;
    const cy = a.y + map.dy;
    lay(ring, ...onScreen(v, cx * CELL.w, cy * CELL.h));
    ring.style.width = `${CELL.w * v.z}px`;
    ring.style.height = `${CELL.h * v.z}px`;
    ring.hidden = !(map.dx || map.dy);
    lay(you, ...onScreen(v, ...middle(a.x, a.y)));
    for (const f of flags) {
      const p = pointer(v, f.x, f.y, edge);
      f.arrow.hidden = !p;
      f.at.hidden = !!p;
      if (p) {
        lay(f.arrow, p.x, p.y);
        (f.arrow.firstElementChild as HTMLElement).style.transform = `rotate(${p.turn}rad)`;
      } else if (f.at !== you) lay(f.at, ...onScreen(v, ...middle(f.x, f.y)));
    }
  }

  // --- moving about it

  let asked = 0;
  let last = 0;
  let glide: { vx: number; vy: number } | null = null;
  /** One loop, that runs only while the view is on the move. */
  function step(now: number): void {
    asked = 0;
    const dt = Math.min(50, now - last || 16);
    last = now;
    if (to) {
      const k = still.matches ? 1 : 1 - 0.988 ** dt;
      v = { ...v, x: v.x + (to.x - v.x) * k, y: v.y + (to.y - v.y) * k, z: v.z * (to.z / v.z) ** k };
      if (Math.hypot(to.x - v.x, to.y - v.y) * v.z < 0.5 && Math.abs(Math.log(to.z / v.z)) < 0.004) (v = { ...v, ...to }), (to = null);
    } else if (glide) {
      const was = [v.x, v.y];
      v = within({ ...v, x: v.x - (glide.vx * dt) / v.z, y: v.y - (glide.vy * dt) / v.z }, a!, edge);
      glide.vx *= 0.995 ** dt;
      glide.vy *= 0.995 ** dt;
      if (Math.hypot(glide.vx, glide.vy) < 0.02 || (v.x === was[0] && v.y === was[1])) glide = null;
    }
    const moving = !!to || !!glide || fingers.size > 0;
    show(!moving);
    if (to || glide) move();
  }
  function move(): void {
    if (!asked) asked = requestAnimationFrame(step);
  }

  /** Held nearer or further off, keeping the point under (px, py) where it is. */
  function hold(by: number, px = v.w / 2, py = v.h / 2, now = false): void {
    const from = to ?? v;
    const z = clamp(from.z * by, FURTHEST, NEAREST);
    const [wx, wy] = [(px - v.w / 2) / from.z + from.x, (py - v.h / 2) / from.z + from.y];
    const next = within({ ...v, x: wx - (px - v.w / 2) / z, y: wy - (py - v.h / 2) / z, z }, a!, edge);
    glide = null;
    if (now) (v = next), (to = null);
    else to = { x: next.x, y: next.y, z: next.z };
    move();
  }

  /** Bring a place into view, if it is not comfortably in it. */
  function seek(x: number, y: number): void {
    const [wx, wy] = middle(x, y);
    const at = to ? { ...v, ...to } : v;
    const [px, py] = onScreen(at, wx, wy);
    const [mx, my] = [CELL.w * at.z * 0.9, CELL.h * at.z * 0.9];
    const [l, r, t, b] = [edge.left + mx / 2, v.w - edge.right - mx / 2, edge.top + my / 2, v.h - edge.bottom - my / 2];
    const off = (p: number, lo: number, hi: number): number => (lo > hi ? p - (lo + hi) / 2 : p < lo ? p - lo : p > hi ? p - hi : 0);
    const [dx, dy] = [off(px, l, r), off(py, t, b)];
    if (!dx && !dy) return;
    const next = within({ ...at, x: at.x + dx / at.z, y: at.y + dy / at.z }, a!, edge);
    to = { x: next.x, y: next.y, z: next.z };
    glide = null;
    move();
  }

  const fingers = new Map<number, { x: number; y: number }>();
  let held: { x: number; y: number; t: number; moved: boolean; vx: number; vy: number } | null = null;
  root.addEventListener('pointerdown', (e) => {
    if ((e.target as Element).closest('button') || (e.pointerType === 'mouse' && e.button)) return;
    e.preventDefault();
    root.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    // A second finger is a pinch, and no tap.
    held = { x: e.clientX, y: e.clientY, t: e.timeStamp, moved: fingers.size > 1, vx: 0, vy: 0 };
    to = glide = null;
  });
  root.addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f || !held || !a) return;
    const spread = (): [number, number, number] => {
      const [p, q] = [...fingers.values()];
      return [Math.hypot(p.x - q.x, p.y - q.y), (p.x + q.x) / 2, (p.y + q.y) / 2];
    };
    if (fingers.size > 1) {
      const [d0, x0, y0] = spread();
      [f.x, f.y] = [e.clientX, e.clientY];
      const [d1, x1, y1] = spread();
      const top = root.getBoundingClientRect();
      v = { ...v, x: v.x - (x1 - x0) / v.z, y: v.y - (y1 - y0) / v.z };
      hold(d1 / Math.max(1, d0), x1 - top.left, y1 - top.top, true);
      return;
    }
    if (!held.moved && Math.hypot(e.clientX - held.x, e.clientY - held.y) < (e.pointerType === 'mouse' ? 4 : 8)) return;
    held.moved = true;
    root.classList.add('dragged');
    const [dx, dy] = [e.clientX - f.x, e.clientY - f.y];
    const dt = Math.max(1, e.timeStamp - held.t);
    held.vx += (dx / dt - held.vx) * 0.4;
    held.vy += (dy / dt - held.vy) * 0.4;
    held.t = e.timeStamp;
    [f.x, f.y] = [e.clientX, e.clientY];
    v = { ...v, x: v.x - dx / v.z, y: v.y - dy / v.z };
    move();
  });
  for (const type of ['pointerup', 'pointercancel'] as const)
    root.addEventListener(type, (e) => {
      if (!fingers.delete(e.pointerId) || !held) return;
      if (fingers.size) return;
      root.classList.remove('dragged');
      const h = held;
      held = null;
      const m = map;
      if (h.moved) {
        // Let go of while it was moving, it runs on a little.
        if (type === 'pointerup' && e.timeStamp - h.t < 60 && Math.hypot(h.vx, h.vy) > 0.15 && !still.matches) glide = { vx: h.vx, vy: h.vy };
        return move();
      }
      if (type === 'pointercancel' || !m || shell.modal !== m || !a) return;
      // A tap points at a place; a second on the same place sets out for it, if it can be walked to.
      const top = root.getBoundingClientRect();
      const [x, y] = under(v, e.clientX - top.left, e.clientY - top.top);
      if (x - a.x === m.dx && y - a.y === m.dy) {
        if (shell.mapTarget()) shell.press();
        return;
      }
      point(x, y);
    });
  root.addEventListener('wheel', (e) => {
    e.preventDefault();
    const top = root.getBoundingClientRect();
    hold(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -160, 160) * (e.ctrlKey ? 0.012 : 0.0025)), e.clientX - top.left, e.clientY - top.top, true);
  }, { passive: false });
  // Safari pinches the page as well, unless it is told not to.
  root.addEventListener('gesturestart', (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => {
    if (root.hidden || e.ctrlKey || e.metaKey || e.altKey || !/^[-+=_]$/.test(e.key)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    hold(e.key === '+' || e.key === '=' ? 1.35 : 1 / 1.35);
  }, { capture: true });

  /** Point at a place, as far as the shell lets the map be looked over. */
  function point(x: number, y: number): void {
    if (!map || !a || shell.modal !== map) return;
    shell.pointMap(x - a.x, y - a.y);
    // (Also when it was pointed at already, and has been dragged out of view since.)
    seek(a.x + map.dx, a.y + map.dy);
  }

  // --- opening it

  function measure(): void {
    const box = root.getBoundingClientRect();
    [v.w, v.h] = [box.width, box.height];
    const css = getComputedStyle(root);
    const safe = { t: parseFloat(css.paddingTop), r: parseFloat(css.paddingRight), b: parseFloat(css.paddingBottom), l: parseFloat(css.paddingLeft) };
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    drawBorder(border, v.w, v.h, dpr, safe);
    const size = rose.clientWidth;
    if (!size) return;
    rose.width = rose.height = Math.round(size * dpr);
    const g = rose.getContext('2d')!;
    g.scale(dpr, dpr);
    drawRose(g, size / 2, size * 0.56, size * 0.42);
  }
  /** What of the window is not covered by the words at the head and the foot of it. */
  function clear(): void {
    const box = root.getBoundingClientRect();
    const f = foot.getBoundingClientRect();
    const t = title.getBoundingClientRect();
    // (An arrow, or a flag on its pole, is to stand clear of them.) On a phone on its side they are in a column at the left.
    edge = v.h < 520 && v.w > v.h ? { top: 66, right: 52, bottom: 46, left: f.right - box.left + 34 } : { top: t.bottom - box.top + 44, right: 46, bottom: box.bottom - f.top + 34, left: 46 };
  }

  function open(m: MapModal): void {
    const again = m === map;
    map = m;
    a = atlas(shell.sim);
    root.hidden = false;
    measure();
    flags.forEach((f) => (f.at !== you && f.at.remove(), f.arrow.remove()));
    goals.replaceChildren();
    const mark = (x: number, y: number, name: string, at: HTMLElement, kind: string, icon: string): void => {
      const arrow = button(`arrow ${kind}`, `Show ${name}`, () => point(x, y), `<b>${HEAD}</b>${icon}`);
      marks.append(at, arrow);
      flags.push({ x, y, at, arrow });
    };
    flags = [];
    mark(a.x, a.y, 'where you are', you, 'home', PIN);
    for (const s of a.spots) {
      if (!s.goal || s.here) continue;
      const name = s.name || 'where you were sent';
      mark(s.x, s.y, name, el('div', 'mark goal', `<i></i>${PENNANT}`), 'sent', PENNANT);
      // (Each of them can be found with one touch, however far off it is.)
      if (goals.childElementCount < 3) {
        const b = button('row', name, () => point(s.x, s.y));
        b.insertAdjacentHTML('afterbegin', PENNANT);
        goals.append(b);
      }
    }
    pointed = '';
    say();
    if (!again) {
      // As much of what is known as can be shown at a size to be read, about where the player stands.
      const [w, h] = [(a.x1 - a.x0 + 2) * CELL.w, (a.y1 - a.y0 + 2) * CELL.h];
      const fits = Math.min((v.w - edge.left - edge.right) / w, (v.h - edge.top - edge.bottom) / h);
      const small = Math.min(v.w, v.h) < 520;
      v.z = clamp(fits, small ? 0.66 : 0.88, small ? 1.2 : 1.5);
      [v.x, v.y] = middle(a.x, a.y);
      v.x -= (edge.left - edge.right) / 2 / v.z;
      v.y -= (edge.top - edge.bottom) / 2 / v.z;
      v = framed(v, a, edge);
    }
    to = glide = null;
    fingers.clear();
    held = null;
    drawn = null;
    show(true);
    if (map.dx || map.dy) seek(a.x + map.dx, a.y + map.dy);
  }

  /** The words at the foot: what is pointed at, and what can be done about it. */
  function say(): void {
    const m = map!;
    const { name, away } = placeName(shell.sim, a!, m.dx, m.dy);
    words.replaceChildren(name);
    if (away) words.append(Object.assign(document.createElement('small'), { textContent: away }));
    else words.append(Object.assign(document.createElement('small'), { textContent: 'You are here' }));
    const target = shell.mapTarget();
    go.hidden = !target;
    if (target) go.textContent = `Walk to ${roomOf(shell.sim.content, target)?.name ?? name}`;
    const back = shell.backToMenu ? 'back' : 'close';
    const bar = shell.mapBar();
    const s = a!.at.get(`${a!.x + m.dx},${a!.y + m.dy}`);
    hint.textContent = target ? (touch ? '' : `Enter walks there. Esc: ${back}`) : bar && s?.named && s.mark ? bar : touch ? (away ? '' : 'Drag to look about. Tap a place to name it.') : `Drag, or use the arrow keys, to look about. Scroll to go nearer. Esc: ${back}`;
    hint.hidden = !hint.textContent;
    clear();
  }

  return {
    update(): boolean {
      const m = shell.modal;
      if (m?.k !== 'map') {
        if (!root.hidden) {
          root.hidden = true;
          // It is drawn afresh whenever it is opened: until then it need take up no room.
          for (const c of [sheet, spareSheet, border]) c.width = c.height = 0;
        }
        return false;
      }
      if (root.hidden || m !== map) open(m);
      const is = `${m.dx},${m.dy}`;
      if (is !== pointed) {
        const first = !pointed;
        pointed = is;
        say();
        if (!first) seek(a!.x + m.dx, a!.y + m.dy), move();
      }
      return true;
    },
    fit(): void {
      if (root.hidden || !a) return;
      measure();
      clear();
      drawn = null;
      show(true);
    },
  };
}

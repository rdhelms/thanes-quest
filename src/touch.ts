// Pointing, for every kind of device: at the picture with a finger or a mouse, by a thumb on a stick,
// and, where there is a keyboard, at the buttons that offer what can be done here. (A phone's own
// controls are in src/phone.ts.) All of it just feeds the same key presses and typed lines a keyboard would.

import type { Renderer } from './engine/render';
import { footOf } from './engine/scene';
import type { Shell } from './engine/shell';
import { everySoOften } from './frames';
import { spots, Steady } from './steady';

const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'] as const;

export function isTouchDevice(): boolean {
  return new URLSearchParams(location.search).has('touch') || matchMedia('(hover: none) and (pointer: coarse)').matches;
}

/**
 * Walking by a thumb held away from a middle, in any of eight directions: given how far it is from
 * the middle, and how near counts as not at all, holds down the arrow keys that go that way, and
 * lets go of the rest. Answers with the ways, in words.
 */
export function steering(shell: Shell): (dx: number, dy: number, dead: number) => string {
  const held = new Set<string>();
  return (dx, dy, dead) => {
    const want = new Set<string>();
    if (Math.hypot(dx, dy) > dead) {
      const a = Math.atan2(dy, dx);
      const slice = Math.PI / 8;
      if (Math.abs(a) < 3 * slice) want.add('ArrowRight');
      if (Math.abs(a) > 5 * slice) want.add('ArrowLeft');
      if (a > slice && a < 7 * slice) want.add('ArrowDown');
      if (a < -slice && a > -7 * slice) want.add('ArrowUp');
    }
    for (const k of ARROWS) {
      if (want.has(k) && !held.has(k)) shell.keyDown(k);
      if (!want.has(k) && held.has(k)) shell.keyUp(k);
    }
    held.clear();
    want.forEach((k) => held.add(k));
    return [...want].map((k) => k.slice(5).toLowerCase()).join(' ');
  };
}

/**
 * Keep a row of buttons showing what can be done where the player stands: the shell's
 * suggestions, each with the digit key that does the same. A button stays the same button for as
 * long as its offer stands, and only its words change (a word's wait counting down), so that a
 * click is never lost to the row being built again under the pointer.
 */
function offers(shell: Shell, row: HTMLElement): void {
  const made = new Map<string, HTMLButtonElement>();
  let order = '';
  let fighting: object | null = null;
  const steady = new Steady();
  row.addEventListener('scroll', () => steady.moved());
  addEventListener('resize', () => steady.moved());
  // The mouse is down on the row: until it is let go, nothing in it moves. And pressed just as the
  // row changed, it means what was there when it set out (src/steady.ts).
  let pressing = false;
  row.addEventListener('pointerdown', (e) => {
    const here = (e.target as Element).closest<HTMLElement>('[data-line]')?.dataset.line ?? null;
    const meant = steady.meant(performance.now(), e.clientX, e.clientY, here);
    pressing = !!here;
    if (meant === here) return;
    const instead = (c: MouseEvent): void => {
      c.stopPropagation();
      if (meant && shell.suggest().some((s) => s.line === meant)) shell.submit(meant, 'offered');
    };
    row.addEventListener('click', instead, { capture: true, once: true });
    addEventListener('pointerup', () => setTimeout(() => row.removeEventListener('click', instead, true)), { once: true });
  }, true);
  for (const t of ['pointerup', 'pointercancel'] as const) addEventListener(t, () => setTimeout(() => (pressing = false)));
  everySoOften(100, () => {
    if (pressing && !shell.modal) return;
    const list = shell.suggest();
    // For as long as a fight is on nothing in the row moves: what can no longer be done leaves its place
    // empty, and what is new comes at the end.
    const held = shell.embattled;
    const buttons = list.map((s) => {
      let b = made.get(s.line);
      if (!b) {
        b = document.createElement('button');
        b.type = 'button';
        b.dataset.line = s.line;
        b.addEventListener('click', () => shell.submit(s.line, 'offered'));
        made.set(s.line, b);
      }
      const look = `${s.key ?? ''}|${s.label}|${s.wait ?? ''}`;
      if (b.dataset.look !== look) {
        b.dataset.look = look;
        // (Nor does a button that says more, or less, than it did shift the ones after it.)
        b.style.minWidth = held && b.offsetWidth ? `${b.offsetWidth}px` : '';
        b.replaceChildren();
        if (s.key) {
          const k = document.createElement('kbd');
          k.textContent = s.key;
          b.append(k);
        }
        b.append(s.label);
        // A word not ready yet keeps its place, dimmed, with the seconds until it is.
        b.classList.toggle('wait', s.wait !== undefined);
        if (s.wait !== undefined) {
          const w = document.createElement('small');
          w.textContent = ` ${s.wait}`;
          b.append(w);
        }
      }
      return b;
    });
    const stays = held && fighting === held ? ([...row.children] as HTMLButtonElement[]) : [];
    if (fighting && !held) for (const b of buttons) b.style.minWidth = '';
    fighting = held;
    for (const [line, b] of [...made]) {
      const gone = !list.some((s) => s.line === line);
      if (gone && !stays.includes(b)) made.delete(line);
      else b.classList.toggle('gone', gone);
    }
    const shown = [...stays, ...buttons.filter((b) => !stays.includes(b))];
    const now = shown.map((b) => b.dataset.line + (b.classList.contains('gone') ? '-' : '')).join('|');
    if (now === order) return;
    order = now;
    if (stays.length) row.append(...shown.slice(stays.length));
    else row.replaceChildren(...shown);
    // A little room before what is known and carried, where its numbers start again from 1.
    if (!stays.length) buttons.forEach((b, i) => b.classList.toggle('belt', i > 0 && list[i].key === '1'));
    // What belongs to this spot is at the front: a row that changes is shown from its start again.
    if (!stays.length) row.scrollTop = row.scrollLeft = 0;
    steady.shown(performance.now(), spots(row));
  });
}

/**
 * With a keyboard and a mouse: the suggestions as numbered buttons by the picture, and the bag
 * and the menu beside them, so that nothing has to be typed. The typing line stays where it is,
 * for whoever would rather.
 */
export function setupBar(shell: Shell): void {
  const bar = document.getElementById('bar')!;
  const row = document.getElementById('offers')!;
  offers(shell, row);
  // More offers than there is room for: a button turns to the next of them, and round to the first again.
  const more = document.getElementById('more') as HTMLButtonElement;
  const atEnd = (): boolean => row.scrollTop + row.clientHeight >= row.scrollHeight - 1;
  const mark = (): void => {
    more.hidden = row.scrollHeight <= row.clientHeight + 1;
    bar.classList.toggle('over', !atEnd());
  };
  everySoOften(250, mark);
  more.addEventListener('click', () => {
    // The gap between rows of buttons is the stylesheet's.
    row.scrollTop = atEnd() ? 0 : row.scrollTop + row.clientHeight + 6;
    mark();
  });
  for (const b of bar.querySelectorAll<HTMLButtonElement>('#keys button[data-key]')) b.addEventListener('click', () => shell.keyDown(b.dataset.key!));
  // The links out open in tabs of their own, and must not be left holding the keyboard either.
  for (const link of bar.querySelectorAll<HTMLAnchorElement>('.out a')) link.addEventListener('click', () => link.blur());
  // A clicked button must not be left holding the keyboard: Enter and Space belong to the game,
  // and would otherwise press the button again as well.
  bar.addEventListener('mousedown', (e) => e.target instanceof Element && e.target.closest('button') && e.preventDefault());
}

/**
 * The game wraps its words to fit the box in the picture. On a phone they reflow to the page's
 * width instead: a line break the wrapping made is a space again, and one the writer made is kept.
 */
export function unwrap(text: string, cols: number): string {
  const lines = text.split('\n');
  // A line too long for the box was never wrapped at all.
  if (lines.some((l) => l.length > cols)) return text;
  let out = lines[0];
  for (let i = 1; i < lines.length; i++) {
    const prev = lines[i - 1];
    const next = lines[i];
    const soft = prev && next && prev.length + 1 + next.split(' ')[0].length > cols;
    out += (soft ? ' ' : '\n') + next;
  }
  return out;
}

/**
 * A tap or a click on the picture answers a message or picks a row from a list; and with nothing
 * open, it deals with who or what is there. The ground is not walked by pointing at it. For fingers and for mice alike.
 */
export function setupPointer(shell: Shell, renderer: Renderer, canvas: HTMLCanvasElement): void {
  /** Where in the framebuffer a pointer is: the canvas may hold only a part of it, larger. */
  const at = (e: PointerEvent): [number, number] => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * canvas.width + renderer.view.x, ((e.clientY - r.top) / r.height) * canvas.height + renderer.row0];
  };
  /** Where in the picture a pointer is, or null if it is above or below it. */
  const spot = (e: PointerEvent): [number, number] | null => {
    const [fx, fy] = at(e);
    let [x, y] = [fx, fy - 8];
    return y >= 0 && y < footOf() ? [Math.round(x), Math.round(y)] : null;
  };
  // A mouse shows a hand over whatever a click would do something to.
  canvas.addEventListener('pointermove', (e) => {
    const at = e.pointerType === 'mouse' ? spot(e) : null;
    canvas.style.cursor = at && shell.aim(...at) ? 'pointer' : '';
  });
  // On a tall screen the picture is wider than what is shown of it: a finger drawn across it looks
  // along it, and one that only touches it means the spot, as it lifts.
  let look: { id: number; x: number; peek: number; moved: boolean; at: [number, number] | null } | null = null;
  canvas.addEventListener('pointermove', (e) => {
    if (!look || e.pointerId !== look.id) return;
    const dx = e.clientX - look.x;
    if (Math.abs(dx) > 10) look.moved = true;
    if (look.moved) renderer.peek = look.peek - (dx / canvas.getBoundingClientRect().width) * canvas.width;
  });
  for (const type of ['pointerup', 'pointercancel'] as const)
    canvas.addEventListener(type, (e) => {
      const l = look;
      if (!l || e.pointerId !== l.id) return;
      look = null;
      if (type === 'pointerup' && !l.moved && l.at && !shell.modal) shell.point(...l.at, e.pointerType !== 'mouse');
    });
  canvas.addEventListener('pointerdown', (e) => {
    const m = shell.modal;
    if (!m && renderer.bare) {
      // (In a fight there is no time to wait for the finger to lift.)
      const at = spot(e);
      if (shell.danger) return void (at && shell.point(...at, e.pointerType !== 'mouse'));
      look = { id: e.pointerId, x: e.clientX, peek: renderer.peek, moved: false, at };
      canvas.setPointerCapture(e.pointerId);
      return;
    }
    if (!m) {
      // With nothing to answer, pointing at somebody or something means: talk to them, take it, look at it.
      const at = spot(e);
      if (at) shell.point(...at, e.pointerType !== 'mouse');
      return;
    }
    e.preventDefault();
    if (m.k === 'list') {
      const [x, y] = at(e);
      const row = renderer.hitList(x, y);
      if (row < 0) {
        // A tap off a list that can be put away puts it away.
        const o = renderer.overlay;
        if (m.cancel && o && (x < o.x || x >= o.x + o.w || y < o.y || y >= o.y + o.h)) shell.keyDown('Escape');
        return;
      }
      if (shell.justShown || shell.holdingCard) return;
      // A finger that lands on a row that costs or fetches silver only marks it: a second tap trades.
      if (e.pointerType !== 'mouse' && row !== m.sel && /\(\d+ silver\)/.test(m.items[row])) {
        m.sel = row;
        shell.noteText = 'Tap it again to trade.';
        shell.noteUntil = shell.uiTick + 60;
        return;
      }
      m.sel = row;
    }
    shell.press();
  });
}


// Touch controls for phones and tablets: a thumb pad, action buttons, a command field that uses
// the device's own keyboard, and a row of suggestions for what can be done here. All of it just
// feeds the same key presses and typed lines a keyboard would. Also here, for every kind of
// device: pointing at the picture, and the same suggestions as numbered buttons for a desktop.

import { chart, roomOf } from './engine/frontier';
import type { Renderer } from './engine/render';
import { deep, footOf } from './engine/scene';
import type { Modal, Shell } from './engine/shell';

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

export function setupTouch(shell: Shell, renderer: Renderer, canvas: HTMLCanvasElement, refit: () => void): void {
  document.documentElement.classList.add('touch');
  shell.startHint = 'Pad walks. Tap a button below, or type.';
  shell.roomy = true;
  shell.helpText = 'helpTouch';
  // These buttons carry no numbers, so a keyboard's digits are only digits here.
  shell.digits = false;

  // --- thumb pad: slide in any of eight directions
  const pad = document.getElementById('dpad')!;
  const steer = steering(shell);
  const aim = (e: PointerEvent): void => {
    const r = pad.getBoundingClientRect();
    pad.dataset.dir = steer(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2), r.width * 0.12);
  };
  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    pad.setPointerCapture(e.pointerId);
    aim(e);
  });
  pad.addEventListener('pointermove', (e) => pad.hasPointerCapture(e.pointerId) && aim(e));
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) pad.addEventListener(type, () => (pad.dataset.dir = steer(0, 0, 1)));

  // --- action buttons
  for (const b of document.querySelectorAll<HTMLButtonElement>('#acts button')) {
    const key = b.dataset.key!;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      b.classList.add('down');
      shell.keyDown(key);
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave'] as const)
      b.addEventListener(type, () => {
        if (!b.classList.contains('down')) return;
        b.classList.remove('down');
        shell.keyUp(key);
      });
  }

  // --- the command field
  const form = document.getElementById('say') as HTMLFormElement;
  const field = document.getElementById('cmd') as HTMLInputElement;
  field.addEventListener('input', () => (shell.input = field.value.slice(0, 37)));
  field.addEventListener('focus', () => {
    document.documentElement.classList.add('typing');
    refit();
  });
  field.addEventListener('blur', () => {
    document.documentElement.classList.remove('typing');
    refit();
  });
  // Words put on the line for the player to finish: in the field, with the keyboard up for them.
  shell.prefill = (text) => {
    field.value = shell.input = text;
    field.focus();
    field.setSelectionRange(text.length, text.length);
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const line = field.value;
    field.value = '';
    // The keyboard stays up, for the next line: what is said back is shown above it.
    // Over an open box or menu the line is kept, and sent as it is put away.
    const m = shell.modal;
    // A choice that must be made (what now, after dying) is made by its own rows.
    if (m?.k === 'list' && !m.cancel) shell.input = '';
    else if (m) {
      shell.input = line.trim() ? line : '';
      shell.keyDown('Enter');
    } else {
      shell.input = '';
      if (line.trim()) shell.submit(line);
    }
  });

  // --- suggestions
  offers(shell, document.getElementById('chips')!, false);

  setupPanel(shell);

  // Android's back gesture puts the keyboard away and leaves the field holding the focus: once
  // what can be seen is back to its full height, the field lets go, and the pad comes back.
  let full = 0;
  let up = false;
  field.addEventListener('focus', () => ([full, up] = [window.visualViewport?.height ?? window.innerHeight, false]));
  const viewport = (): void => {
    const h = window.visualViewport?.height ?? window.innerHeight;
    if (document.activeElement !== field) [full, up] = [h, false];
    else if (h < full - 150) up = true;
    else if (up && h > full - 60) {
      up = false;
      field.blur();
    }
    refit();
  };
  window.visualViewport?.addEventListener('resize', viewport);
  window.visualViewport?.addEventListener('scroll', refit);
  // A tap on the picture, with nothing open, is a move in the world: the keyboard goes away.
  canvas.addEventListener('pointerdown', () => !shell.modal && field.blur());
  // Safari ignores the page's "no zooming"; a pinch would otherwise zoom the whole game.
  document.addEventListener('gesturestart', (e) => e.preventDefault());
}

/**
 * Keep a row of buttons showing what can be done where the player stands: the shell's
 * suggestions. With `numbered`, each shows the digit key that does the same. A button stays the
 * same button for as long as its offer stands, and only its words change (a word's wait counting
 * down), so that a tap is never lost to the row being built again under the finger.
 */
function offers(shell: Shell, row: HTMLElement, numbered: boolean): void {
  const made = new Map<string, HTMLButtonElement>();
  let order = '';
  setInterval(() => {
    const list = shell.suggest();
    const buttons = list.map((s) => {
      let b = made.get(s.line);
      if (!b) {
        b = document.createElement('button');
        b.type = 'button';
        b.addEventListener('click', () => shell.submit(s.line, 'offered'));
        made.set(s.line, b);
      }
      const look = `${numbered ? s.key ?? '' : ''}|${s.label}|${s.wait ?? ''}`;
      if (b.dataset.look !== look) {
        b.dataset.look = look;
        b.replaceChildren();
        if (numbered && s.key) {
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
    for (const line of [...made.keys()]) if (!list.some((s) => s.line === line)) made.delete(line);
    const now = list.map((s) => s.line).join('|');
    if (now === order) return;
    order = now;
    row.replaceChildren(...buttons);
    // A little room before what is known and carried, where its numbers start again from 1.
    buttons.forEach((b, i) => b.classList.toggle('belt', numbered && i > 0 && list[i].key === '1'));
    // What belongs to this spot is at the front: a row that changes is shown from its start again.
    row.scrollTop = 0;
    row.scrollLeft = 0;
  }, 100);
}

/**
 * With a keyboard and a mouse: the suggestions as numbered buttons by the picture, and the bag
 * and the menu beside them, so that nothing has to be typed. The typing line stays where it is,
 * for whoever would rather.
 */
export function setupBar(shell: Shell): void {
  const bar = document.getElementById('bar')!;
  const row = document.getElementById('offers')!;
  offers(shell, row, true);
  // More offers than there is room for: a button turns to the next of them, and round to the first again.
  const more = document.getElementById('more') as HTMLButtonElement;
  const atEnd = (): boolean => row.scrollTop + row.clientHeight >= row.scrollHeight - 1;
  const mark = (): void => {
    more.hidden = row.scrollHeight <= row.clientHeight + 1;
    bar.classList.toggle('over', !atEnd());
  };
  setInterval(mark, 250);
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
 * Held upright, a phone has room under the picture for the game's words in the page's own type,
 * at a size that can be read: the open message or page, the open menu as rows to tap, and, with
 * nothing open, the last few things said. Built from the shell's state each frame, like the
 * suggestions; a tap here does just what OK or a tap on the box in the picture would.
 */
function setupPanel(shell: Shell): void {
  const panel = document.getElementById('panel')!;
  const said: { who?: string; text: string; raw: string; open: boolean; note?: boolean }[] = [];
  const KEEP = 8;
  let noted = '';
  let seen: Modal | undefined | null = null;
  let sel = -1;
  let rows: HTMLButtonElement[] = [];
  /** Run each frame while the past is shown: keeps it at the newest as the room for it changes. */
  let keep: (() => void) | null = null;

  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string): HTMLElementTagNameMap[K] => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  /** A card: a heading, a body that scrolls if it must, and room for a line at its foot. */
  const card = (kind: string, head?: string, close?: () => void, closeLabel?: string): [HTMLDivElement, HTMLDivElement] => {
    const c = el('div', `card ${kind}`);
    if (head || close) {
      const h = el('div', 'head');
      h.append(el('span', '', head ?? ''));
      if (close) {
        const x = el('button', closeLabel ? 'close done' : 'close', closeLabel ?? '\u2715');
        x.type = 'button';
        x.setAttribute('aria-label', closeLabel ?? 'Close');
        x.addEventListener('click', () => close());
        h.append(x);
      }
      c.append(h);
    }
    const body = el('div', 'body');
    c.append(body);
    // Words or rows running on past the foot of the card fade out there, to say there is more.
    const below = (): void => void body.classList.toggle('below', body.scrollTop + body.clientHeight < body.scrollHeight - 4);
    body.addEventListener('scroll', below);
    requestAnimationFrame(below);
    return [c, body];
  };
  /**
   * A tap on a message or a page answers it, as OK does; but where the words run on past the
   * foot of the card, a tap first shows the rest of them.
   */
  const answerable = (c: HTMLElement, body: HTMLElement, more: boolean): void => {
    const go = el('div', 'go');
    c.append(go);
    const hidden = (): boolean => body.scrollTop + body.clientHeight < body.scrollHeight - 4;
    const label = (): void => void (go.textContent = hidden() ? 'Tap to read on \u25be' : more ? 'Tap for more \u25b8' : 'Tap to go on \u25b8');
    body.addEventListener('scroll', label);
    requestAnimationFrame(label);
    c.addEventListener('click', () => {
      if (shell.modal !== seen) return;
      if (hidden()) body.scrollBy({ top: body.clientHeight - 24, behavior: 'smooth' });
      else shell.press();
    });
  };

  const build = (m: Modal | undefined): void => {
    keep = null;
    rows = [];
    sel = -1;
    // The feedback box stands over everything, and the panel makes way for it.
    if (m?.k === 'feedback') return void panel.replaceChildren();
    if (!m) {
      // Nothing open: what was said lately, dimmed, newest at the foot.
      const [c, body] = card('past');
      for (const s of said) {
        const p = el('p', s.note ? 'note' : '');
        if (s.who) p.append(el('b', '', s.who + ' '));
        p.append(s.text);
        body.append(p);
      }
      panel.replaceChildren(...(said.length ? [c] : []));
      // Kept scrolled to the newest, as the space for it changes, unless the player has scrolled back.
      let pinned = true;
      const pin = (): void => void (pinned && (body.scrollTop = body.scrollHeight));
      // Only going up is scrolling back: the space for it getting smaller (another row of buttons) is not.
      let was = 0;
      body.addEventListener('scroll', () => {
        if (body.scrollTop + body.clientHeight >= body.scrollHeight - 4) pinned = true;
        else if (body.scrollTop < was - 1) pinned = false;
        was = body.scrollTop;
      });
      keep = pin;
      pin();
      return;
    }
    let c: HTMLDivElement;
    let body: HTMLDivElement;
    if (m.k === 'msg') {
      [c, body] = card('msg', m.who);
      body.append(el('p', 'words', unwrap(m.text, 32)));
      // In a conversation, the last of a reply says how to go on: ask something else, or be done.
      if (shell.talking && !m.more) {
        const ways = el('div', 'ways');
        const way = (label: string, cls: string, act: () => void): void => {
          const b = el('button', `row ${cls}`, label);
          b.type = 'button';
          b.addEventListener('click', (e) => {
            e.stopPropagation();
            if (shell.modal === m) act();
          });
          ways.append(b);
        };
        way('Ask something else', 'more', () => shell.press());
        way('Done', 'done', () => shell.endTalk());
        c.append(ways);
        // A tap anywhere else on it goes on with the conversation, as OK does.
        c.addEventListener('click', () => shell.modal === m && shell.press());
      } else answerable(c, body, !!m.more);
    } else if (m.k === 'page') {
      [c, body] = card('page', m.title);
      // A page laid out in columns keeps its columns; any other reads as running text.
      const cols = m.lines.some((l) => /\S {2,}\S/.test(l));
      body.append(el('p', cols ? 'words cols' : 'words', cols ? m.lines.join('\n') : unwrap(m.lines.join('\n'), 34)));
      answerable(c, body, !!m.more);
    } else if (m.k === 'list') {
      // A conversation's last row is Farewell: here it is the Done at the top, always in reach.
      const talk = !!shell.talking && m.items[m.items.length - 1] === 'Farewell';
      [c, body] = card('list', m.title, m.cancel ? () => shell.modal === m && (talk ? shell.endTalk() : shell.keyDown('Escape')) : undefined, talk ? 'Done' : undefined);
      rows = (talk ? m.items.slice(0, -1) : m.items).map((item, i) => {
        // A row laid out in two columns (a thing and its weight) keeps the second at the right.
        const cols = /^(.*\S) {2,}(\S+)$/.exec(item);
        const b = el('button', m.quiet?.includes(i) ? 'row quiet' : 'row', cols ? cols[1] : item);
        if (cols) b.append(el('span', 'num', cols[2]));
        b.type = 'button';
        b.addEventListener('click', () => {
          if (shell.modal !== m || shell.holdingCard) return;
          m.sel = i;
          shell.press();
        });
        return b;
      });
      body.append(...rows);
      // A long menu of short rows goes in two columns, so more of it is in reach at once.
      if (m.items.length > 5 && m.items.every((t) => t.length <= 16)) body.classList.add('two');
      // Rows that would run past the foot of the card close up, then go in two columns, then close
      // up further, until every one of them is in sight: none should have to be scrolled to.
      const shown = rows.map((r) => r.textContent ?? '');
      requestAnimationFrame(() => {
        const over = (): boolean => body.scrollHeight > body.clientHeight + 2;
        if (over()) body.classList.add('tight');
        if (over() && shown.length > 5 && shown.every((t) => t.length <= 26)) body.classList.add('two');
        if (over()) body.classList.add('tighter');
        body.dispatchEvent(new Event('scroll'));
      });
    } else {
      [c, body] = card('map', 'The map');
      body.append(el('p', 'words', 'Tap a place on the map to see its name; tap a place you have been to a second time to walk there. Drag the map to look about it.'));
      // Each place you have been sent, to find on the map with one tap, however far off it is.
      const cells = chart(shell.sim.content, shell.sim.state.flags, shell.sim.state.room);
      const here = cells.find((g) => g.here);
      for (const g of cells) {
        if (!g.goal || g.here || !here) continue;
        const b = el('button', 'row', `Show: ${g.name || 'where you were sent'}`);
        b.type = 'button';
        b.addEventListener('click', () => {
          if (shell.modal !== m) return;
          m.dx = g.x - here.x;
          m.dy = g.y - here.y;
        });
        body.append(b);
      }
      // A place already been to, under the cursor, with the way to it open: walk there.
      const go = el('button', 'row', '');
      go.type = 'button';
      go.style.display = 'none';
      go.addEventListener('click', () => shell.modal === m && shell.mapTarget() && shell.press());
      body.prepend(go);
      keep = (): void => {
        const to = shell.modal === m ? shell.mapTarget() : null;
        const name = to ? roomOf(shell.sim.content, to)?.name ?? to : '';
        go.style.display = to ? '' : 'none';
        if (to && go.textContent !== `Walk to ${name}`) go.textContent = `Walk to ${name}`;
      };
      const b = el('button', 'row', 'Close the map');
      b.type = 'button';
      b.addEventListener('click', () => shell.modal === m && shell.keyDown('Escape'));
      c.append(b);
    }
    // At the title and the main menu, under the rows: the ways out, to the rest of Daventry and to the source.
    const out = m.k === 'list' && m.front ? document.getElementById('out-corner')?.cloneNode(true) : null;
    if (out instanceof HTMLElement) {
      out.removeAttribute('id');
      // On a short phone the main menu needs the room more than the link does; the title screen has it to spare.
      if (m.k === 'list' && !m.banner) out.classList.add('in-menu');
    }
    panel.replaceChildren(...(out ? [c, out] : [c]));
  };

  let game = shell.sim;
  const frame = (): void => {
    const m = shell.modal;
    // Another game taken up (begun, restored, tried again): what was said in the last one goes.
    if (shell.sim !== game) {
      game = shell.sim;
      said.length = 0;
      seen = null;
    }
    document.documentElement.classList.toggle('boxed', !!m);
    document.documentElement.classList.toggle('talking', !!m && !!shell.talking);
    document.documentElement.classList.toggle('front', m?.k === 'list' && !!m.front);
    if (m !== seen) {
      // Remember what is said as it is shown; a message that runs over several boxes is kept whole.
      const last = said[said.length - 1];
      if (m && m.k === 'msg' && !m.any) {
        if (last?.open && last.who === m.who) {
          last.raw += '\n' + m.text;
          last.text = unwrap(last.raw, 32);
        } else said.push({ who: m.who, text: unwrap(m.text, 32), raw: m.text, open: false });
        said[said.length - 1].open = !!m.more;
        if (said.length > KEEP) said.shift();
      } else if (last && m?.k !== 'msg') last.open = false;
      seen = m;
      build(m);
    }
    // A passing remark under the picture (a room's name, a hint) joins them too.
    const note = `${shell.noteText}|${shell.noteUntil}`;
    if (note !== noted) {
      noted = note;
      const last = said[said.length - 1];
      if (shell.noteText && !(last?.note && last.text === shell.noteText)) {
        // While a message is still running over its boxes, the remark goes before it, not into the middle of it.
        const entry = { text: shell.noteText, raw: shell.noteText, open: false, note: true };
        if (last?.open) said.splice(said.length - 1, 0, entry);
        else said.push(entry);
        if (said.length > KEEP) said.shift();
        if (!m || last?.open) build(m);
      }
    }
    keep?.();
    if (m?.k === 'list' && m.sel !== sel) {
      rows[sel]?.classList.remove('sel');
      sel = m.sel;
      rows[sel]?.classList.add('sel');
      rows[sel]?.scrollIntoView({ block: 'nearest' });
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/**
 * The game wraps its words to fit the box in the picture. Here they reflow to the panel's width
 * instead: a line break the wrapping made is a space again, and one the writer made is kept.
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
 * A tap or a click on the picture answers a message, picks a row from a list, or looks at a place
 * on the map; and with nothing open, it goes to the spot, or deals with who or what is there.
 * For fingers and for mice alike.
 */
export function setupPointer(shell: Shell, renderer: Renderer, canvas: HTMLCanvasElement): { tap: (e: PointerEvent) => void } {
  /** Where in the framebuffer a pointer is: the canvas may hold only a part of it, larger. */
  const at = (e: PointerEvent): [number, number] => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * canvas.width + renderer.view.x, ((e.clientY - r.top) / r.height) * canvas.height + renderer.row0];
  };
  /** Where in the picture a pointer is, or null if it is on the lines above or below it. */
  const spot = (e: PointerEvent): [number, number] | null => {
    const [fx, fy] = at(e);
    let [x, y] = [fx, fy - 8];
    // The sky drawn on over the picture is still the sky: the way on, over the skyline.
    if (renderer.extra.up && y < 0) y = 0;
    // And all the ground past where it can be walked on is the way out over the foot of it.
    if (deep && y >= footOf()) y = footOf() - 1;
    // Over a narrower view (a phone held upright), a tap at its very edge means on that way, out
    // of the picture: the edge of what is shown is not yet the edge of the place.
    const { x: vx, w: vw } = renderer.view;
    // (Where the view can be dragged along, only the edge of the place itself is.)
    const drags = renderer.extra.up + renderer.extra.down > 0;
    if (vw < 320 && x <= vx + 5 && (!drags || vx < 2)) x = 0;
    else if (vw < 320 && x >= vx + vw - 6 && (!drags || vx + vw > 318)) x = 319;
    return y >= 0 && y < footOf() ? [Math.round(x), Math.round(y)] : null;
  };
  // A mouse shows a hand over anybody or anything that a click would do more than walk to.
  canvas.addEventListener('pointermove', (e) => {
    const at = e.pointerType === 'mouse' ? spot(e) : null;
    canvas.style.cursor = at && shell.aim(...at) ? 'pointer' : '';
  });
  // The map, dragged: the view, and the cursor with it, follow the finger a place at a time.
  let drag: { id: number; x: number; y: number; vx: number; vy: number; dx: number; dy: number; moved: boolean } | null = null;
  canvas.addEventListener('pointermove', (e) => {
    const m = shell.modal;
    if (!drag || e.pointerId !== drag.id || m?.k !== 'map') return;
    const [x, y] = at(e);
    const cell = renderer.mapCell;
    if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) > 6) drag.moved = true;
    if (!drag.moved || !cell) return;
    const [sx, sy] = [Math.round((x - drag.x) / cell.cw), Math.round((y - drag.y) / cell.ch)];
    [m.vx, m.vy, m.dx, m.dy] = [drag.vx - sx, drag.vy - sy, drag.dx - sx, drag.dy - sy];
  });
  for (const type of ['pointerup', 'pointercancel'] as const)
    canvas.addEventListener(type, (e) => {
      const m = shell.modal;
      const d = drag;
      if (!d || e.pointerId !== d.id) return;
      drag = null;
      if (d.moved || type === 'pointercancel' || m?.k !== 'map') return;
      // A tap on the map looks at that place; a tap off it closes the map.
      const cell = renderer.hitMap(d.x, d.y);
      if (cell && (cell[0] !== m.dx || cell[1] !== m.dy)) {
        [m.dx, m.dy] = cell;
        return;
      }
      shell.press();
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
    if (!m && renderer.extra.up + renderer.extra.down > 0) {
      // (In a fight there is no time to wait for the finger to lift.)
      const at = spot(e);
      if (shell.danger) return void (at && shell.point(...at, e.pointerType !== 'mouse'));
      look = { id: e.pointerId, x: e.clientX, peek: renderer.peek, moved: false, at };
      canvas.setPointerCapture(e.pointerId);
      return;
    }
    if (!m) {
      // With nothing to answer, pointing at the picture means: go there, and talk to whoever or
      // take or look at whatever was pointed at.
      const at = spot(e);
      if (at) shell.point(...at, e.pointerType !== 'mouse');
      return;
    }
    e.preventDefault();
    if (m.k === 'map') {
      // A finger (or a mouse) on the map may drag it about, or may only tap: which, is known when it lifts.
      const [x, y] = at(e);
      drag = { id: e.pointerId, x, y, vx: m.vx ?? 0, vy: m.vy ?? 0, dx: m.dx, dy: m.dy, moved: false };
      canvas.setPointerCapture(e.pointerId);
      return;
    }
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
  // A tap that something lying over the picture (the thumbstick) had no use for.
  return { tap: (e) => { const to = spot(e); if (to && !shell.modal) shell.point(...to, true); } };
}


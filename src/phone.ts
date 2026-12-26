// The game on a phone or a tablet, either way up. The place fills the screen (src/main.ts); everything here lies
// over it, each thing where a phone's games have taught a thumb to look for it: health at the top
// left; the bag, the map and the menu at the top right; a stick under the left thumb; the sword and
// the shield under the right, once there is one to use; and over them what can be done where the
// player stands, in words. Talk comes up in a box at the foot of the screen, and the bag and the
// menus as sheets drawn up from it. All of it only feeds the shell the keys and
// the lines that a keyboard would.

import { warmth } from './engine/cold';
import { drawText } from './engine/font';
import { ICONS } from './engine/icons';
import { PALETTE, spriteColour } from './engine/palette';
import type { Renderer } from './engine/render';
import { PH, footOf } from './engine/scene';
import { REWARD, feats, fresh, inText, renown, tasks, type Feat, type Task } from './engine/goals';
import type { Modal, Offer, Shell } from './engine/shell';
import type { ItemDef, PlayerState } from './engine/types';
import { atHand } from './athand';
import { everySoOften } from './frames';
import { glyph, type Glyph } from './glyphs';
import { places, spots, Steady } from './steady';
import { steering, unwrap } from './touch';
import './phone.css';

export interface Phone {
  /** The page has been laid out: how much of it can be seen, and how far down the picture's own foot is. */
  fitted(seen: number, ground: number): void;
  /** Run with every frame. */
  frame(): void;
}

type List = Extract<Modal, { k: 'list' }>;
type Page = Extract<Modal, { k: 'page' }>;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...inner: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...inner);
  return e;
}

/**
 * A button. It answers as the finger lifts, if the finger is still on it: unlike a click, that
 * works while the other thumb is holding the stick.
 */
function button(cls: string, act: () => void, ...inner: (Node | string)[]): HTMLButtonElement {
  const b = el('button', cls, ...inner);
  b.type = 'button';
  let down: { id: number; y: number } | null = null;
  b.addEventListener('pointerdown', (e) => {
    down = { id: e.pointerId, y: e.clientY };
    b.classList.add('down');
  });
  const off = (): void => ((down = null), b.classList.remove('down'));
  b.addEventListener('pointercancel', off);
  b.addEventListener('pointerup', (e) => {
    const mine = down?.id === e.pointerId && Math.abs(e.clientY - down.y) < 14;
    off();
    const r = b.getBoundingClientRect();
    if (mine && e.clientX > r.left - 12 && e.clientX < r.right + 12) act();
  });
  // From a keyboard, or read out: a click that no finger made.
  b.addEventListener('click', (e) => e.detail === 0 && act());
  return b;
}

/** What a thing is drawn as, where it has no picture of its own. */
const STAND_IN: Record<string, string> = { weapon: 'sword', bow: 'bow', shield: 'shield', potion: 'potion', tome: 'tome', food: 'meat', armor: 'hide', wrap: 'hide', trinket: 'amulet', arrows: 'arrows', gear: 'boots', misc: 'sack' };
const OWN: Record<string, string> = { log: 'firewood', flint: 'lump', coals: 'lump', bottle: 'stonebottle', ember: 'lump', glove: 'mittens', bearcloak: 'pelt', harefoot: 'pelt', antlers: 'bones', hearthstone: 'lump' };

function picture(id: string, it: ItemDef | undefined): HTMLCanvasElement {
  const icon = ICONS[it?.icon ?? ''] ?? ICONS[id] ?? ICONS[OWN[id] ?? ''] ?? ICONS[STAND_IN[it?.kind ?? 'misc'] ?? 'sack'] ?? ICONS.sack;
  const c = el('canvas');
  // As large as fits a square, by whole pixels, so that a small thing and a great one are both clear.
  [c.width, c.height] = [icon.w, icon.h];
  const k = Math.max(2, Math.min(5, Math.floor(50 / Math.max(icon.w, icon.h))));
  c.style.setProperty('--w', `${icon.w * k}px`);
  c.style.setProperty('--h', `${icon.h * k}px`);
  const g = c.getContext('2d')!;
  icon.px.forEach((p, i) => {
    if (!p) return;
    g.fillStyle = `rgb(${PALETTE[spriteColour(p[0], p[1])].join(',')})`;
    g.fillRect(i % icon.w, Math.floor(i / icon.w), 1, 1);
  });
  return c;
}

/** The game's name in its own lettering, one word to a line. */
function nameplate(text: string): HTMLCanvasElement {
  const words = text.split(' ');
  const w = Math.max(...words.map((t) => t.length)) * 8 + 4;
  const h = words.length * 11 + 2;
  const buf = new Uint8Array(w * h);
  words.forEach((t, i) => {
    const [x, y] = [2 + ((w - 4 - t.length * 8) >> 1), 1 + i * 11];
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [0, 2], [1, 2]]) drawText(buf, w, x + dx, y + dy, t, 1);
    drawText(buf, w, x, y, t, 2);
  });
  const c = el('canvas', 'name');
  c.width = w;
  c.height = h;
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', text);
  const g = c.getContext('2d')!;
  // Gold, paler where the light falls on the top of each letter.
  const gold = ['#fff0b4', '#ffe08a', '#f7cd62', '#efbc48', '#e4a836', '#cf8f2a', '#b87a24'];
  buf.forEach((v, i) => {
    if (!v) return;
    g.fillStyle = v === 1 ? '#0b0d18' : gold[Math.min(6, Math.max(0, (Math.floor(i / w) - 1) % 11))];
    g.fillRect(i % w, Math.floor(i / w), 1, 1);
  });
  return c;
}

/** The drawing for something offered, by what it would do. */
function drawingFor(o: Offer): Glyph {
  const verb = o.line.split(' ')[0];
  if (verb === 'talk') return 'talk';
  if (verb === 'look' || verb === 'read' || verb === 'examine') return 'eye';
  if (verb === 'leave') return 'out';
  if (o.line === 'go in') return 'enter';
  if (verb === 'ready') return /bow/.test(o.label) ? 'bow' : 'sword';
  if (verb === 'light' || verb === 'burn' || /fire|coal/.test(o.line)) return 'flame';
  if (verb === 'drink') return 'flask';
  if (o.line === 'step aside' || o.line === 'back away') return 'step';
  if (o.line === 'stand your ground') return 'shield';
  return 'hand';
}

export function setupPhone(shell: Shell, renderer: Renderer, refit: () => void, tap: (e: PointerEvent) => void): Phone {
  const root = document.documentElement;
  root.classList.add('touch');
  // The offers carry no numbers here, so a keyboard's digits are only digits.
  shell.digits = false;
  shell.startHint = 'Slide your thumb on the left to walk, or tap where you want to go.';
  shell.helpText = 'helpPhone';
  shell.boards = true;
  const at = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
  const stage = at('phone');

  // --- the top of the screen: how the hero is, and the way to the bag, the map and the menu
  const gauge = (kind: string, label: string): [HTMLDivElement, HTMLElement] => {
    const fill = el('i');
    const g = el('div', `gauge ${kind}`, fill);
    g.setAttribute('role', 'meter');
    g.setAttribute('aria-label', label);
    return [g, fill];
  };
  const [hp, hpFill] = gauge('hp', 'Health');
  const [sp, spFill] = gauge('sp', 'Stamina');
  const [mp, mpFill] = gauge('mp', 'Mana');
  const boons = el('div', 'boons');
  const vitals = el('div', 'vitals', hp, sp, mp, boons);
  const tool = (g: Glyph, label: string, act: () => void): HTMLButtonElement => {
    const b = button('tool', act, glyph(g));
    b.setAttribute('aria-label', label);
    return b;
  };
  const free = (act: () => void) => (): void => void (!shell.modal && act());
  const toQuests = tool('scroll', 'Quests', free(() => shell.submit('quests', 'offered')));
  const toBag = tool('bag', 'Bag', free(() => shell.keyDown('Tab')));
  const toMap = tool('map', 'Map', free(() => shell.submit('map', 'offered')));
  const toMenu = tool('menu', 'Menu', free(() => shell.keyDown('Escape')));
  const tools = el('div', 'tools', toQuests, toBag, toMap, toMenu);
  /** A mark at the corner of a button: something it leads to has not been looked at. With a number, how many. */
  const badge = (b: HTMLElement, n: number, name: string, count = false): void => {
    const now = n ? (count ? String(Math.min(9, n)) : 'new') : '';
    if ((b.dataset.badge ?? '') === now) return;
    b.dataset.badge = now;
    if (!now) delete b.dataset.badge;
    b.setAttribute('aria-label', n ? `${name}, ${count ? `${n} new` : 'something new'}` : name);
  };
  const badges = (): void => {
    // (While something big is going on none is put up; one that has been looked at still goes.)
    const { sim, hushed } = shell;
    const mark = (b: HTMLElement, n: number, name: string, count = false): void => void ((!hushed || !n) && badge(b, n, name, count));
    mark(toQuests, fresh(sim, 'quests').length + renown(sim).owed, 'Quests', true);
    mark(toBag, fresh(sim, 'bag').length, 'Bag');
    mark(toMap, fresh(sim, 'map').length, 'Map');
  };
  everySoOften(250, () => !shell.modal && badges());
  const boss = el('div', 'boss', el('b'), el('div', 'gauge hp', el('i')));
  const place = el('div', 'place');
  // In a fight that is waiting for the player, that it is.
  const turn = el('div', 'turn');
  const toast = el('div', 'toast');
  toast.setAttribute('aria-live', 'polite');
  // What has just been earned: a feat or a new name in a card of its own, and points as they come.
  const prize = el('div', 'prize');
  prize.setAttribute('aria-live', 'polite');
  const plus = el('div', 'plus');
  const top = el('div', 'top', el('div', 'bar', vitals, tools), boss, place, turn, toast, prize);

  // --- the left thumb: a stick that comes up under it, wherever it lands
  const nub = el('i');
  const ring = el('div', 'ring', nub);
  const stick = el('div', 'stick', ring);
  stick.setAttribute('aria-label', 'Walk');
  const steer = steering(shell);
  let held: { id: number; x: number; y: number } | null = null;
  /** Where and when the thumb came down: one that only touches, and goes, is a tap on the ground behind the stick. */
  let came = { x: 0, y: 0, at: 0, still: false };
  const lean = (dx: number, dy: number): void => {
    const far = Math.hypot(dx, dy);
    const k = far > 40 ? 40 / far : 1;
    nub.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    steer(dx, dy, 9);
  };
  const letGo = (): void => {
    if (!held) return;
    held = null;
    lean(0, 0);
    stick.classList.remove('on');
    ring.style.left = ring.style.top = '';
  };
  stick.addEventListener('pointerdown', (e) => {
    if (held || shell.modal) return;
    e.preventDefault();
    stick.setPointerCapture(e.pointerId);
    const r = stick.getBoundingClientRect();
    // Whole on the screen, however near the edge the thumb came down.
    const x = Math.max(58, e.clientX - r.left);
    const y = Math.min(r.height - 62, Math.max(58, e.clientY - r.top));
    held = { id: e.pointerId, x: r.left + x, y: r.top + y };
    came = { x: e.clientX, y: e.clientY, at: e.timeStamp, still: true };
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
    stick.classList.add('on');
    lean(e.clientX - held.x, e.clientY - held.y);
  });
  stick.addEventListener('pointermove', (e) => {
    if (held?.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - came.x, e.clientY - came.y) > 10) came.still = false;
    const [dx, dy] = [e.clientX - held.x, e.clientY - held.y];
    // A thumb that slides on past the rim takes the stick along with it, so turning back is quick.
    const far = Math.hypot(dx, dy);
    if (far > 62) {
      held.x += (dx * (far - 62)) / far;
      held.y += (dy * (far - 62)) / far;
    }
    lean(e.clientX - held.x, e.clientY - held.y);
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    stick.addEventListener(t, (e) => {
      if (held?.id !== e.pointerId) return;
      letGo();
      if (t === 'pointerup' && came.still && e.timeStamp - came.at < 260) tap(e);
    });

  // --- the right thumb: the sword and the shield, and the flask and the runes within reach of it
  const press = (cls: string, key: string, g: Glyph, label: string): HTMLButtonElement => {
    const b = el('button', cls, glyph(g));
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      b.classList.add('down');
      shell.keyDown(key);
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      b.addEventListener(t, () => {
        if (!b.classList.contains('down')) return;
        b.classList.remove('down');
        shell.keyUp(key);
      });
    return b;
  };
  const hit = press('hit', 'Control', 'sword', 'Attack');
  const guard = press('guard', 'Shift', 'shield', 'Guard');
  const count = el('small');
  const flask = button('flask', () => shell.submit('drink potion', 'offered'), glyph('flask'), count);
  flask.setAttribute('aria-label', 'Drink a draught');
  let runesOpen = false;
  const runes = button('runes', () => (runesOpen = !runesOpen), glyph('rune'));
  runes.setAttribute('aria-label', 'Runes and spells');
  const arms = el('div', 'arms', hit, guard, flask, runes);
  const deeds = el('div', 'deeds');
  const write = el('button', 'write', glyph('keyboard'), 'Type');
  write.type = 'button';
  write.setAttribute('aria-label', 'Type what you want to do');

  // --- typing: the line over the phone's own keyboard, with what was said last above it
  const field = el('input');
  Object.assign(field, { type: 'text', placeholder: 'Say or do anything', autocomplete: 'off', spellcheck: false, enterKeyHint: 'send', maxLength: 96, id: 'phone-line' });
  field.setAttribute('autocapitalize', 'none');
  field.setAttribute('autocorrect', 'off');
  field.setAttribute('aria-label', 'Say or do anything');
  const send = el('button', 'send', glyph('send'));
  send.type = 'submit';
  send.setAttribute('aria-label', 'Send');
  const shut = button('shut', () => field.blur(), glyph('down'));
  shut.setAttribute('aria-label', 'Put the keyboard away');
  // A tap on a button must not take the keyboard away before it has done its work.
  for (const b of [shut, send]) b.addEventListener('pointerdown', (e) => e.preventDefault());
  const ideas = el('div', 'ideas');
  const line = el('form', 'line', shut, field, send);
  const desk = el('div', 'desk', ideas, line);
  write.addEventListener('click', () => {
    root.classList.add('typing');
    field.focus();
  });
  field.addEventListener('focus', () => {
    root.classList.add('typing');
    shell.writing = true;
    refit();
  });
  field.addEventListener('blur', () => {
    root.classList.remove('typing');
    shell.writing = false;
    shell.input = '';
    field.value = '';
    refit();
  });
  // Android's back gesture puts the keyboard away and leaves the field holding the focus: once what
  // can be seen is back to its full height, the field lets go, and the controls come back.
  let full = 0;
  let raised = false;
  const visible = (): number => window.visualViewport?.height ?? window.innerHeight;
  field.addEventListener('focus', () => ([full, raised] = [visible(), false]));
  window.visualViewport?.addEventListener('resize', () => {
    const h = visible();
    if (document.activeElement !== field) [full, raised] = [h, false];
    else if (h < full - 120) raised = true;
    else if (raised && h > full - 60) (raised = false), field.blur();
    refit();
  });
  window.visualViewport?.addEventListener('scroll', refit);
  // A tap on the picture, with nothing open, is a move in the world: the keyboard goes away.
  at('screen').addEventListener('pointerdown', () => !shell.modal && field.blur());
  // Safari ignores the page's "no zooming"; a pinch would otherwise zoom the whole game.
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  field.addEventListener('input', () => {
    shell.input = field.value;
    line.classList.toggle('full', !!field.value.trim());
  });
  shell.prefill = (text) => {
    root.classList.add('typing');
    field.value = shell.input = text;
    field.focus();
    field.setSelectionRange(text.length, text.length);
  };
  const say = (text: string): void => {
    field.value = shell.input = '';
    line.classList.remove('full');
    const m = shell.modal;
    if (!text.trim()) return void (m && shell.press());
    if (m?.k === 'list' && !m.cancel) return;
    if (m) (shell.input = text), shell.keyDown('Enter');
    else shell.submit(text);
  };
  line.addEventListener('submit', (e) => {
    e.preventDefault();
    say(field.value);
  });

  // --- what is open: a box of talk, a sheet, or the title
  const box = el('div', 'box');
  const veil = el('div', 'veil');
  veil.addEventListener('pointerup', () => {
    const m = shell.modal;
    if (!m || shell.justShown) return;
    if (m.k === 'list') m.cancel && shell.keyDown('Escape');
    else if (m.k !== 'map') answer();
  });

  const rime = el('div', 'rime');
  stage.append(el('div', 'dusk'), rime, el('div', 'blood'), stick, plus, top, write, deeds, arms, veil, box, desk);
  stage.addEventListener('contextmenu', (e) => e.preventDefault());

  /** Go on from a message or a page: the rest of it first, if it runs on past the foot of the box. */
  const answer = (): void => {
    if (shell.justShown) return;
    const b = box.querySelector('.words');
    if (b && b.scrollTop + b.clientHeight < b.scrollHeight - 6) return void b.scrollBy({ top: b.clientHeight - 40, behavior: 'smooth' });
    shell.press();
  };
  const pick = (m: List, i: number) => (): void => {
    if (shell.modal !== m || shell.holdingCard || shell.justShown) return;
    m.sel = i;
    shell.press();
  };
  const away = (m: Modal) => (): void => void (shell.modal === m && !shell.justShown && shell.keyDown('Escape'));

  /** The head of a sheet: what it is, a line under that, and the way out (or back) at its corner. */
  const head = (title: string, under: string, m: Modal | null, back = false): HTMLDivElement => {
    const h = el('div', 'head');
    if (back && m) h.append(button('round', away(m), glyph('back')));
    h.append(el('div', '', el('h2', '', title), ...(under ? [el('p', '', under)] : [])));
    if (!back && m) {
      const x = button('round', away(m), glyph('close'));
      x.setAttribute('aria-label', 'Close');
      h.append(x);
    }
    return h;
  };

  /** One row of a list: its words, and at the right whatever goes with them (a weight, a price, a switch). */
  const row = (text: string, act: () => void, cls = ''): HTMLButtonElement => {
    const cols = /^(.*\S) {2,}(\S+)$/.exec(text);
    const price = /^(.*\S) \((\d+ silver)\)$/.exec(text);
    const flip = /^(.*): (on|off)$/.exec(text);
    const pair = /^([^:]{3,28}): (.+)$/.exec(text);
    const b = button(`row ${cls}`, act);
    if (flip) {
      b.append(el('span', '', flip[1]), el('span', `switch ${flip[2]}`));
      b.setAttribute('role', 'switch');
      b.setAttribute('aria-checked', String(flip[2] === 'on'));
    } else if (cols || price) b.append(el('span', '', (cols ?? price)![1]), el('em', '', (cols ?? price)![2]));
    else if (pair) b.append(el('span', '', pair[1], el('small', '', pair[2])));
    else b.append(el('span', '', text));
    return b;
  };

  const items = shell.sim.content.items;
  const upper = (s: string): string => s[0].toUpperCase() + s.slice(1);

  const buildBag = (m: List): Node[] => {
    const [title, ...rest] = m.title.split('\n');
    const load = /Load: (\S+)( \(too full\))?/.exec(m.title);
    const silver = /Silver: (\d+)/.exec(m.title);
    const p = shell.sim.p;
    const grid = el('div', 'grid');
    m.bag!.forEach((id, i) => {
      const on = shell.sim.onPerson(id) || p.nock === id;
      const n = p.inv[id] ?? 0;
      const t = button(on ? 'tile on' : 'tile', pick(m, i), picture(id, items[id]), el('span', '', upper(items[id]?.short ?? items[id]?.name ?? id)));
      if (n > 1) t.append(el('b', '', String(n)));
      if (m.fresh?.includes(i)) t.dataset.badge = 'new';
      if (on) t.append(el('u', '', p.weapon === id || p.shield === id ? 'In hand' : p.nock === id ? 'Ready' : 'Worn'));
      grid.append(t);
    });
    const extra = m.items.slice(m.bag!.length, -1).map((t, i) => row(t, pick(m, m.bag!.length + i), 'on'));
    const body = el('div', 'words', ...(m.bag!.length ? [grid] : [el('p', 'none', rest[0] ?? '')]), ...extra);
    const under = [silver ? `${silver[1]} silver` : '', load ? `carrying ${load[1].replace('/', ' of ')}${load[2] ?? ''}` : ''].filter(Boolean).join(', ');
    return [head(title === 'Your bag' ? 'Bag' : title, under, m, m.items[m.items.length - 1] === 'Back'), body];
  };

  const buildItem = (m: List): Node[] => {
    const [title, weight, ...look] = m.title.split('\n');
    const acts = m.items.slice(0, -1).map((t, i) => button(i ? 'act' : 'act main', pick(m, i), t));
    return [
      head('Bag', '', m, true),
      el('div', 'words', el('div', 'thing', el('div', 'frame', picture(m.item!, items[m.item!])), el('div', '', el('h3', '', title), el('p', '', weight))), el('p', 'look', look.join('\n'))),
      el('div', 'acts', ...acts),
    ];
  };

  const bar = (n: number, of: number): HTMLDivElement => {
    const fill = el('i');
    fill.style.width = `${Math.round((100 * Math.max(0, Math.min(n, of))) / Math.max(1, of))}%`;
    return el('div', 'along', fill);
  };
  /** Close what is open, and do something else instead. */
  const instead = (m: Modal, line: string) => (): void => {
    if (shell.modal !== m || shell.justShown) return;
    shell.keyDown('Escape');
    shell.submit(line, 'offered');
  };

  /** What a reward would add to, as it stands, and what more of it is for. */
  const POOL = { health: (p: PlayerState) => p.maxHp, stamina: (p: PlayerState) => p.maxSp, mana: (p: PlayerState) => p.maxMp };
  const DOES = { health: 'take more blows', stamina: 'fight for longer', mana: 'cast more spells' };

  /** What there is to do: how far the player's name has got, what they are about, and what they could take up. */
  const buildQuests = (m: Page): Node[] => {
    const { sim } = shell;
    const r = renown(sim);
    const { open, leads, done } = tasks(sim);
    const news = new Set(m.board!.fresh.map((k) => k.split(':')[0]));
    const again = (): void => {
      const at = box.querySelector('.words')?.scrollTop ?? 0;
      box.replaceChildren(...buildQuests(m));
      box.querySelector('.words')!.scrollTop = at;
    };
    const card = (t: Task): HTMLElement =>
      el('div', 'quest', el('h3', '', t.name, ...(news.has(t.id) ? [el('em', 'new', 'New')] : [])), el('p', '', t.text), ...(t.marked ? [button('link', instead(m, 'map'), glyph('map'), 'Show on the map')] : []));
    const got = feats(sim).filter((f) => f.got).length;
    const known = el('div', 'renown', el('div', '', el('b', '', r.title), el('span', '', `${r.points} renown`)), bar(r.points - r.from, (r.to ?? r.points) - r.from), el('p', '', r.next ? `${r.to! - r.points} more to be ${inText(r.next)}, and choose a reward` : 'Nobody is better known.'));
    if (r.owed) {
      known.classList.add('owed');
      known.append(el('h3', '', r.owed > 1 ? `Choose a reward (${r.owed} waiting)` : 'Choose a reward'), el('div', 'acts', ...(['health', 'stamina', 'mana'] as const).map((k) => button('act main', () => (shell.claim(k), again()), upper(k), el('small', '', `${POOL[k](sim.p)} to ${POOL[k](sim.p) + REWARD}`), el('small', '', DOES[k])))));
    }
    return [
      head('Quests', '', m, shell.backToMenu),
      el('div', 'words', known, button('row feats', instead(m, 'feats'), el('span', '', 'Achievements'), ...(fresh(sim, 'feats').length ? [el('em', 'new', 'New')] : []), el('em', '', `${got} of ${feats(sim).length}`), glyph('next')),
        ...(open.length ? [el('h4', '', 'Under way'), ...open.map(card)] : []),
        ...(leads.length ? [el('h4', '', 'Worth looking into'), ...leads.map(card)] : []),
        ...(open.length || leads.length ? [] : [el('p', 'none', sim.text('noQuests'))]),
        ...(done.length ? [el('h4', '', 'Done'), ...done.map((t) => el('div', 'quest over', glyph('check'), el('h3', '', t.name)))] : [])),
    ];
  };

  /** Every feat: the ones done first, newest of all at the head, then the nearest to being done. */
  const buildFeats = (m: Page): Node[] => {
    const all = feats(shell.sim);
    const news = new Set(m.board!.fresh);
    const near = (f: Feat): number => (f.of ? f.n! / f.of : 0);
    const got = all.filter((f) => f.got).sort((a, b) => Number(news.has(b.id)) - Number(news.has(a.id)));
    const rest = all.filter((f) => !f.got).sort((a, b) => Number(a.name === '???') - Number(b.name === '???') || near(b) - near(a));
    const line = (f: Feat): HTMLElement =>
      el('div', f.got ? 'feat got' : 'feat', el('div', 'medal', glyph(f.got ? 'trophy' : f.name === '???' ? 'lock' : 'trophy')),
        el('div', '', el('h3', '', f.name, ...(news.has(f.id) ? [el('em', 'new', 'New')] : [])), el('p', '', f.text), ...(f.of && !f.got ? [el('div', 'count', bar(f.n!, f.of), `${f.n} of ${f.of}`)] : [])), el('em', '', `+${f.points}`));
    return [
      head('Achievements', `${got.length} of ${all.length} done`, m, shell.backToMenu),
      el('div', 'words', ...got.map(line), ...(rest.length ? [el('h4', '', 'Still to do'), ...rest.map(line)] : [])),
    ];
  };

  /** The ways out, to the rest of Daventry and to the source: on the title and at the foot of the menu, as they are beside the bag and the menu where there is a keyboard. */
  const out = (): Node[] => [...document.querySelectorAll('#keys .out')].map((o) => o.cloneNode(true));

  let seen: Modal | undefined;
  let kind = '';

  const build = (m: Modal | undefined): void => {
    const was = kind;
    kind = '';
    // (The feedback box and the map are laid over all of this: src/feedback.ts, src/chart.ts.)
    if (!m || m.k === 'feedback' || m.k === 'map') return void box.replaceChildren();
    if (m.k === 'msg') {
      kind = 'talk';
      const words = el('div', 'words', el('p', '', unwrap(m.text, 32)));
      box.replaceChildren(...(m.who ? [el('h2', '', m.who)] : []), words, ...(m.stays ? [] : [el('div', 'on', glyph('down'))]));
    } else if (m.k === 'page' && m.board) {
      kind = 'sheet tall';
      box.replaceChildren(...(m.board.of === 'quests' ? buildQuests(m) : buildFeats(m)));
    } else if (m.k === 'page') {
      kind = 'sheet tall';
      const cols = m.lines.some((l) => /\S {2,}\S/.test(l));
      const text = cols ? m.lines.join('\n') : unwrap(m.lines.join('\n'), 34);
      const heads = new Set((m.heads ?? []).map((i) => m.lines[i]));
      const body = el('div', cols ? 'words cols' : 'words', ...text.split('\n\n').map((t) => {
        const p = el('p');
        t.split('\n').forEach((l, i) => p.append(...(i ? ['\n'] : []), heads.has(l) ? el('strong', '', l) : l));
        return p;
      }));
      box.replaceChildren(head(m.title, '', m), body, ...(m.more ? [el('div', 'acts', button('act main', answer, 'Next page'))] : []));
    } else if (m.banner) {
      // The title, over the place itself: the way on first, and largest.
      kind = 'title';
      const order = m.items.map((_, i) => i).sort((a, b) => Number(b === m.sel) - Number(a === m.sel));
      box.replaceChildren(
        nameplate(m.banner), el('p', 'tag', m.title), el('div', 'gap'),
        el('div', 'ways', ...order.map((i) => {
          const [a, ...b] = m.items[i].split(': ');
          const quiet = m.quiet?.includes(i);
          return button(quiet ? 'act plain' : i === m.sel ? 'act main' : 'act', pick(m, i), a, ...(b.length ? [el('small', '', b.join(': '))] : []));
        })),
        ...out(),
      );
    } else if (m.bag) {
      kind = 'sheet tall';
      box.replaceChildren(...buildBag(m));
    } else if (m.item) {
      kind = 'sheet';
      box.replaceChildren(...buildItem(m));
    } else if (shell.talking && m.items[m.items.length - 1] === 'Farewell') {
      // Talk: what can be asked, a row to each, and the way out of it always in sight at the foot.
      kind = 'talk ask';
      const rows = m.items.slice(0, -1).map((t, i) => row(t, pick(m, i)));
      box.replaceChildren(el('h2', '', m.title), el('div', 'words', ...rows), row('Farewell', pick(m, m.items.length - 1), 'bye'));
    } else {
      const [title, ...rest] = m.title.split('\n');
      const lead = !!m.lead || !rest.length;
      const last = m.items[m.items.length - 1];
      const back = m.cancel && /^(Back|Close|No)$/.test(last) && m.items.length > 2;
      const menu = !!m.front;
      const names = m.items.map((t, i) => [t, i] as const).filter(([t, i]) => !(back && i === m.items.length - 1) && !(menu && (t === 'Resume' || t === 'Bag' || t === 'Map' || t.startsWith('Walking: '))));
      const short = names.length <= 3 && !menu;
      kind = short ? 'sheet ask' : 'sheet tall';
      const h = head(lead ? title : unwrap(m.title, 32), lead ? rest.filter(Boolean).join('  ') : '', m.cancel ? m : null, back && last === 'Back');
      if (short) box.replaceChildren(h, el('div', 'acts down', ...names.map(([t, i], k) => button(k ? 'act' : 'act main', pick(m, i), t))));
      else
        box.replaceChildren(h, el('div', 'words', ...names.map(([t, i]) => {
          const b = row(t, pick(m, i));
          if (m.fresh?.includes(i)) b.append(el('em', 'new', 'New'));
          return b;
        }), ...(menu ? out() : [])));
    }
    // It comes up from the foot of the screen, but only from nothing: one box after another just changes.
    box.className = `box ${kind}`;
    if (!was || was.split(' ')[0] !== kind.split(' ')[0]) box.classList.add('rise');
  };
  let from: { id: number; y: number } | null = null;
  box.addEventListener('pointerdown', (e) => (from = { id: e.pointerId, y: e.clientY }));
  box.addEventListener('pointerup', (e) => {
    const still = from?.id === e.pointerId && Math.abs(e.clientY - from.y) < 10;
    const m = shell.modal;
    if (still && m && m === seen && m.k === 'msg') answer();
    from = null;
  });
  // Words that run on past the foot fade out there.
  const edge = (): void => {
    const b = box.querySelector('.words');
    if (b) b.classList.toggle('more', b.scrollTop + b.clientHeight < b.scrollHeight - 6);
  };

  // --- what can be done here
  const made = new Map<string, HTMLButtonElement>();
  let order = '';
  /** What is in the row, to the letter. */
  let inRow = '';
  let all = false;
  let where = '';
  /** Which offer stands in which place over the sword, top to bottom. */
  let slots: (string | null)[] = [];
  const steady = new Steady();
  /** A finger is on the row: until it lifts, nothing in it moves. */
  let pressing: number | null = null;
  const MORE = '\u2026';
  const offerButton = (o: Offer, g: Glyph): HTMLButtonElement => {
    let b = made.get(o.line);
    if (!b) {
      b = button('deed', () => take(o.line));
      b.dataset.line = o.line;
      made.set(o.line, b);
    }
    const look = `${g}|${o.label}|${o.wait ?? ''}`;
    if (b.dataset.look !== look) {
      b.dataset.look = look;
      // ("Step aside (8 breath)": what it costs is said after it, more quietly, or under it if it is long.)
      const [, name, cost] = /^(.*?) \((.*)\)$/.exec(o.label) ?? [, o.label, ''];
      b.replaceChildren(glyph(g), ...(name!.length + cost!.length > 24 && cost ? [el('div', 'two', el('span', '', name!), el('small', '', cost))] : [el('span', '', name!), ...(cost ? [el('small', '', cost)] : [])]), ...(o.wait === undefined ? [] : [el('em', '', String(o.wait))]));
      b.classList.toggle('wait', o.wait !== undefined);
    }
    return b;
  };
  const moreButton = button('deed more', () => take(MORE), glyph('more'));
  moreButton.dataset.line = MORE;
  moreButton.setAttribute('aria-label', 'More things to do here');
  /** One of the row has been pressed. */
  const take = (l: string): void => {
    if (l === MORE) return void (all = !all);
    // The list folds away, and the row may change: whoever taps there again at once meant this.
    if (all || runesOpen) steady.answered(performance.now(), deeds.getBoundingClientRect());
    all = runesOpen = false;
    slots = [];
    shell.submit(l, 'offered');
  };
  // (Drawn along by a finger, the list is where the finger put it.)
  deeds.addEventListener('scroll', () => steady.moved());
  // A finger coming down just as the row changed means what was there when it set out (src/steady.ts).
  document.addEventListener('pointerdown', (e) => {
    if (shell.modal || !(e.target instanceof Element) || !(stage.contains(e.target) || e.target.id === 'screen')) return;
    const on = e.target.closest<HTMLElement>('[data-line]');
    if (!on && e.target.closest('button, input, form')) return;
    const now = performance.now();
    const here = on?.dataset.line ?? null;
    const meant = steady.meant(now, e.clientX, e.clientY, here);
    if (meant === null) steady.walked(now, e.clientX, e.clientY);
    if (here) pressing = e.pointerId;
    if (meant === here) return;
    e.stopPropagation();
    e.preventDefault();
    if (meant === null) return tap(e);
    const lift = (u: PointerEvent): void => {
      if (u.pointerId !== e.pointerId) return;
      for (const t of ['pointerup', 'pointercancel'] as const) document.removeEventListener(t, lift, true);
      if (u.type !== 'pointerup' || !meant || shell.modal || Math.hypot(u.clientX - e.clientX, u.clientY - e.clientY) > 14) return;
      if (meant === MORE || shell.suggest().some((o) => o.line === meant)) take(meant);
    };
    for (const t of ['pointerup', 'pointercancel'] as const) document.addEventListener(t, lift, true);
  }, true);
  for (const t of ['pointerup', 'pointercancel'] as const)
    document.addEventListener(t, (e) => void (e.pointerId === pressing && setTimeout(() => (pressing = null))), true);
  /** The first use of each control is pointed out, once, and never again. */
  let walked = false;

  let boxed = false;
  /** Where the row of offers stands. */
  let foot = { lies: '', at: new DOMRect() };
  addEventListener('resize', () => (foot.lies = ''));
  const offers = (): void => {
    if (shell.modal) return void (boxed = true);
    const sim = shell.sim;
    const p = sim.p;
    // A box has gone: whoever is still tapping through it is not walking off, or pressing what has come up under it.
    if (boxed) (boxed = false), (slots = []), steady.answered(performance.now(), { left: 0, top: 0, right: 1e5, bottom: 1e5 });
    if (pressing !== null) return;
    if (where !== sim.state.room) (where = sim.state.room), (all = false), (runesOpen = false), (slots = []);
    const { here, magic, asks, tucked } = sim.holding(() => atHand(shell));
    const danger = shell.danger;
    const armed = !!p.weapon || danger;
    const bow = sim.content.items[p.weapon ?? '']?.kind === 'bow';
    arms.hidden = !armed && !magic.length && !p.inv.potion;
    hit.hidden = guard.hidden = !armed;
    const face: Glyph = bow ? 'bow' : p.weapon ? 'sword' : 'fist';
    if (hit.dataset.face !== face) hit.dataset.face = face, hit.replaceChildren(glyph(face));
    flask.hidden = !p.inv.potion;
    text(count, String(p.inv.potion ?? ''));
    flask.classList.toggle('now', danger && p.hp < p.maxHp * 0.5);
    runes.hidden = !magic.length;
    runes.classList.toggle('open', runesOpen);
    stage.classList.toggle('armed', armed);
    stage.classList.toggle('danger', danger);
    stage.classList.toggle('reach', !flask.hidden || !runes.hidden);
    // As many as there is room for under the picture, over the buttons: two at least, three at most.
    const taken = 18 + (!flask.hidden || !runes.hidden ? 162 : armed ? 98 : 0);
    const room = root.classList.contains('sideways') ? Math.max(1, Math.min(3, Math.floor((size.visible - 60 - taken) / 54))) : Math.max(2, Math.min(3, Math.round((size.visible - size.ground - taken) / 54)));
    // Over the sword, each keeps its place for as long as it stands. (Nothing comes up where somebody
    // is tapping their way along the ground: their next tap would be on it.)
    // (Measured again only when what places it has changed: to measure it is to have the page laid out.)
    const lies = `${root.className}/${stage.className}/${size.visible}`;
    if (lies !== foot.lies) foot = { lies, at: deeds.getBoundingClientRect() };
    const r = foot.at;
    const still = !danger && steady.tapping(performance.now(), { left: r.right - 262, right: r.right, top: r.bottom - room * 54, bottom: r.bottom });
    const lines = here.filter((o) => !tucked(o)).map((o) => o.line);
    slots = still && slots.length ? slots.map((l) => (l !== null && lines.includes(l) ? l : null)) : still ? Array(room).fill(null) : places(slots, lines, room);
    const list = runesOpen || all;
    const shown = runesOpen ? magic : all ? here : slots.flatMap((l) => here.filter((o) => o.line === l));
    const extra = !runesOpen && here.length > shown.length;
    const now = (runesOpen ? magic.map((o) => o.line) : all ? here.map((o) => o.line) : slots).join('|') + (list ? '-' : extra ? '+' : '') + [r.right, r.bottom];
    const buttons = shown.map((o) => offerButton(o, runesOpen ? 'rune' : drawingFor(o)));
    shown.forEach((o, i) => {
      buttons[i].classList.toggle('asks', asks(o));
      // What would answer the blow that is coming, once that has been learned.
      buttons[i].classList.toggle('now', (o.line === 'step aside' && shell.answers('aside')) || (o.line === 'stand your ground' && shell.answers('stand')));
    });
    inRow = now + buttons.map((b) => b.dataset.look).join();
    for (const l of [...made.keys()]) if (![...here, ...magic].some((s) => s.line === l)) made.delete(l);
    if (now !== order) {
      order = now;
      // The rest of them are a tap away, by a button that is always in the same place, at the end of
      // the lowest; and all of them together are a list, that scrolls if it must.
      moreButton.replaceChildren(glyph(all ? 'down' : 'more'));
      moreButton.setAttribute('aria-label', all ? 'Fewer things to do' : `${here.length - shown.length} more things to do here`);
      moreButton.disabled = !extra && !all;
      deeds.classList.toggle('all', all);
      if (all) deeds.replaceChildren(...buttons, el('div', 'last', moreButton)), (deeds.scrollTop = 0);
      else if (runesOpen) deeds.replaceChildren(...buttons);
      else {
        const rows = slots.map((l) => (l === null ? el('div', 'gap') : buttons[shown.findIndex((o) => o.line === l)]));
        deeds.replaceChildren(...rows.slice(0, -1), el('div', 'last', rows[rows.length - 1], moreButton));
      }
      steady.shown(performance.now(), spots(deeds));
    }
    // With the keyboard up, the same things over it: they are also a lesson in what can be typed.
    if (shell.writing) {
      const lines = [...here, ...magic].map((o) => o.line);
      if (ideas.dataset.now !== lines.join('|')) {
        ideas.dataset.now = lines.join('|');
        ideas.replaceChildren(...lines.map((l) => {
          const b = button('', () => say(l), l);
          b.addEventListener('pointerdown', (e) => e.preventDefault());
          return b;
        }));
        ideas.scrollLeft = 0;
      }
    }
  };
  everySoOften(100, offers);

  const width = (e: HTMLElement, v: number, max: number): void => void (e.style.transform = `scaleX(${Math.max(0, Math.min(1, v / Math.max(1, max)))})`);
  const text = (e: HTMLElement, t: string): void => void (e.textContent !== t && (e.textContent = t));
  let game = shell.sim;
  let size = { visible: 0, ground: 0, width: 0 };
  /** Where the row of offers and the button to type with were when last measured, and how the page stood then. */
  let areas: { left: number; top: number; right: number; bottom: number }[] = [];
  let stood = '';
  let lifted = 0;
  let settling = 0;
  let prizeTill = 0;
  let prizeShown = 0;
  let lay: Modal | undefined;
  /**
   * With the keyboard up, or somebody talking, the picture is drawn up behind what has come up from
   * the foot of the screen, so that the hero, and whoever it is, still stand in sight over it.
   */
  const lift = (): void => {
    const { ground, visible } = size;
    const canvas = at('screen') as HTMLCanvasElement;
    const row = canvas.clientHeight / canvas.height;
    let up = 0;
    if (root.classList.contains('typing')) up = Math.max(ground, ground + (shell.view.p.y + 9 - 168) * row) - (visible - 112);
    if (shell.modal && kind.startsWith('talk') && box.clientHeight) up = Math.max(up, ground - (168 - Math.min(footOf(), shell.view.p.y + 9)) * row - (box.offsetTop - 6));
    up = Math.round(Math.max(0, Math.min(ground - 200, up)));
    // Only what can be seen of the ground is drawn: more of it from the moment the picture starts to rise, and less once it has come down.
    const rows = Math.ceil((visible + up) / (ground / (renderer.extra.up + PH))) - renderer.extra.up - PH + 1;
    clearTimeout(settling);
    if (rows >= renderer.shown || renderer.shown === Infinity) renderer.shown = rows;
    else settling = window.setTimeout(() => (renderer.shown = rows), 300);
    if (up === lifted) return;
    lifted = up;
    at('view').style.transform = up ? `translateY(${-up}px)` : '';
  };

  return {
    fitted(visible, ground) {
      stage.style.setProperty('--ground', `${ground}px`);
      stage.style.height = `${visible}px`;
      // With the keyboard up the picture is drawn up behind it, so that the hero stands over the line.
      size = { visible, ground, width: window.innerWidth };
      lift();
    },
    frame() {
      const m = shell.modal;
      if (shell.sim !== game) (game = shell.sim), (seen = undefined), (box.dataset.for = '');
      if (m !== seen) {
        seen = m;
        if (m) letGo();
        build(m);
        requestAnimationFrame(edge);
      }
      stage.classList.toggle('open', !!m);
      root.classList.toggle('boxed', !!m);
      stage.dataset.kind = m ? kind.split(' ')[0] : '';
      if (m !== lay) (lay = m), lift();
      const p = shell.view.p;
      width(hpFill, p.hp, p.maxHp);
      width(spFill, p.sp, p.maxSp);
      width(mpFill, p.mp, p.maxMp);
      hp.classList.toggle('low', p.hp < p.maxHp * 0.3 && !p.dead);
      // Too tired to strike with any weight (see combat.ts): the bar says so, and so does the sword.
      const tired = p.sp < 5 && !p.dead;
      sp.classList.toggle('low', tired);
      hit.classList.toggle('tired', tired);
      text(boons, renderer.boons(shell.view).map(([t]) => t).join(', '));
      // Walking behind the buttons over the thumbs, the hero shows through them. (Where they are is
      // measured only when it can have changed: to measure is to have the page laid out again.)
      const walks = p.act === 'walk' && !m;
      const stands = `${root.className}/${stage.className}/${size.visible}/${size.ground}/${inRow}`;
      if (walks && stands !== stood) (stood = stands), (areas = [deeds, write].map((e) => ({ left: e.offsetLeft, top: e.offsetTop, right: e.offsetLeft + e.offsetWidth, bottom: e.offsetTop + e.offsetHeight })));
      const point = size.ground / (renderer.extra.up + PH);
      const [hx, hy] = [(size.width - renderer.view.w * point) / 2 + (p.x - renderer.view.x) * point, size.ground + (p.y - PH) * point];
      [deeds, write].forEach((e, i) => {
        const a = areas[i];
        e.classList.toggle('behind', walks && hx + 14 > a.left && hx - 14 < a.right && hy > a.top && hy - 34 * point < a.bottom);
      });
      const jolt = shell.uiTick < shell.jolt.until && shell.jolt.hurt;
      stage.classList.toggle('hurt', jolt);
      // (In hundredths, so that the page has something to do only when there is something to see.)
      const cold = String(Math.round(100 * Math.max(0, Math.min(1, (64 - warmth(shell.view)) / 60))) / 100);
      if (rime.style.opacity !== cold) rime.style.opacity = cold;
      guard.classList.toggle('now', shell.guardNow());
      hit.classList.toggle('now', shell.hitNow());
      turn.hidden = !shell.yourMove || !!m;
      if (!turn.hidden) text(turn, shell.sim.content.fight!.words.yours);
      // A box that holds back while the picture shows something (a fire that will not take).
      stage.classList.toggle('late', shell.late);
      const foe = shell.sim.rs.actors.find((a) => a.kind === 'enemy' && a.act !== 'dead' && shell.sim.content.enemies[a.ref]?.ai === 'boss');
      boss.hidden = !foe || !!m;
      if (foe) {
        const def = shell.sim.content.enemies[foe.ref];
        text(boss.firstChild as HTMLElement, upper(def.name));
        width(boss.lastChild!.firstChild as HTMLElement, foe.hp, foe.ai.max ?? def.hp);
      }
      const ban = shell.banner;
      const named = !!ban && shell.uiTick < ban.until && !m;
      if (named) text(place, ban!.text);
      place.classList.toggle('show', named);
      // (The name of the place, across the sky, is not said twice.)
      const note = shell.uiTick < shell.noteUntil && !m && !(named && shell.noteText === ban!.text);
      if (note) text(toast, shell.noteText);
      toast.classList.toggle('show', note);
      // What has been earned, one at a time, while nothing else has the screen.
      const gain = shell.gains[0];
      if (gain && !m && shell.uiTick >= prizeTill) {
        shell.gains.shift();
        if (gain.k === 'points') {
          plus.replaceChildren(el('span', '', glyph('star'), `+${gain.points} renown`));
          prizeTill = shell.uiTick + 12;
        } else {
          prize.replaceChildren(el('div', 'medal', glyph(gain.k === 'feat' ? 'trophy' : 'star')), el('div', '', el('small', '', gain.k === 'feat' ? (gain.did ? 'Achievement' : 'Achievements') : 'Renown'), el('b', '', gain.k === 'feat' ? gain.name! : `You are now ${inText(gain.name!)}`), el('small', '', gain.k === 'feat' ? [gain.did, `+${gain.points} renown`].filter(Boolean).join(' ') : `Choose a reward in Quests: +${REWARD} health, stamina or mana, for good`)));
          prize.classList.add('show');
          prizeTill = prizeShown = shell.uiTick + 70;
        }
      }
      if (prizeShown && (shell.uiTick >= prizeShown || m)) prize.classList.remove('show'), (prizeShown = 0);
      if (held) walked = true;
      stage.classList.toggle('new', !walked && shell.sim.state.tick < 400);
    },
  };
}

// The player's hound, which one of the carriers sells (traders.ts): it goes where the player goes, and
// in a fight makes for whatever is about to strike. It has a turn each tick, whether there is a fight
// or not, and is drawn from where that leaves it (render.ts asks for it; traderart.ts draws it).
// Nothing in the game goes for it, and it cannot be hurt: it is not to be worried about.
//
//   hound.name   what the player has called it

import './traders';
import { atPeace, coming, hitEnemy, hostile } from './combat';
import { moveOf } from './foes';
import { greatHands } from './greats';
import { footOf, PW } from './scene';
import type { Sim } from './sim';
import type { ActorState, HoundDef, HoundState } from './types';

const defOf = (sim: Sim): HoundDef => sim.content.frontier!.hound!;
const called = (sim: Sim): string => String(sim.state.flags['hound.name'] ?? defOf(sim).words.called);
/** A line about it, with its name put in: `%N` where the line begins. */
const about = (sim: Sim, text: string): string => { const n = called(sim); return text.replaceAll('%n', n).replaceAll('%N', n[0].toUpperCase() + n.slice(1)); };

/** How fast it goes: about its business, and at something. */
const [TROT, RUN] = [2, 3.6];
/** How long it stands off between one bite and the next. */
const REST = 44;
/** How long it stands about before it sits down. */
const SETTLES = 90;
/** What it will not go near: what is stone, or under the ice, or in the air, or on fire. */
const NOT = ['trollrock', 'pike', 'eagle', 'cinderback', 'wyrm', 'redwyrm', 'palewyrm'];
/** A bite is worth about a third of a good sword's blow; and it may spoil the blow that was coming. */
const bite = (sim: Sim): number => 6 + sim.p.level * 0.7;
/** Is one of them behind a shield, to be bitten round later? */
const shut = (sim: Sim, a: ActorState): boolean => a.ai.atk > 0 && !!moveOf(sim, a, sim.content.enemies[a.ref])?.turns;

/** Of whatever has come at the player, the one to go for: whichever has a blow on the way, and then the nearest. */
function quarry(sim: Sim, h: HoundState): ActorState | undefined {
  const far = (a: ActorState): number => Math.hypot(a.x - h.x, (a.y - h.y) * 2) - (a.ai.atk > 0 ? 400 : 0);
  return sim.rs.actors
    .filter((a) => hostile(sim, a) && !coming(a) && !(a.ai.post > 0) && a.ai.seen > 0 && !(a.ai.frozen > 0) && !(a.ai.averted > 0) && !(a.ai.alt > 0) && !atPeace(sim, a) && !shut(sim, a))
    .sort((a, b) => far(a) - far(b))[0];
}

/** Go some of the way to a spot. True once it is there. */
function goes(h: HoundState, x: number, y: number, pace: number, near = 3): boolean {
  const [dx, dy] = [x - h.x, y - h.y];
  const far = Math.hypot(dx, dy * 2);
  if (far <= near) return true;
  const v = Math.min(far, pace) / far;
  (h.x += dx * v), (h.y += dy * v);
  if (h.act !== 'walk') (h.act = 'walk'), (h.t = 0);
  if (Math.abs(dx) > 0.6) h.dir = dx > 0 ? 'right' : 'left';
  h.frame = Math.floor(++h.t / (pace > TROT ? 2 : 3)) & 3;
  return false;
}

const tickWas = greatHands.tick;
greatHands.tick = (sim) => {
  tickWas?.(sim);
  const { state, p } = sim;
  if (!(p.inv.hound > 0) || !sim.content.frontier?.hound) return void (state.hound && delete state.hound);
  // At heel: a stride behind, on the side away from whoever else might be there.
  const back = p.dir === 'left' ? 22 : p.dir === 'right' ? -22 : p.x > 160 ? -20 : 20;
  const [hx, hy] = [Math.max(12, Math.min(PW - 13, p.x + back)), Math.min(footOf() - 2, p.y + (p.dir === 'up' ? 4 : p.dir === 'down' ? -5 : -1))];
  let h = state.hound;
  if (!h || h.room !== state.room) h = state.hound = { room: state.room, x: hx, y: hy, dir: back < 0 ? 'right' : 'left', act: 'idle', frame: 0, t: 0, rest: 20 };
  if (h.rest > 0) h.rest--;
  // In the middle of a bite, it finishes it.
  if (h.act === 'swing') {
    h.frame = Math.min(3, ++h.t >> 2);
    if (h.t < 16) return;
    (h.act = 'idle'), (h.t = 0);
  }
  const a = p.dead ? undefined : quarry(sim, h);
  if (a) {
    const side = h.x < a.x ? -1 : 1;
    if (NOT.includes(a.ref) || h.rest > 0) {
      // Out of the way, on the far side of it from the player if there is room, and saying so.
      const off = a.x + (a.x > p.x ? 46 : -46);
      if (goes(h, off < 14 || off > PW - 15 ? hx : off, Math.max(sim.scene().walkTop + 6, Math.min(footOf() - 4, a.y - 7)), TROT, 6)) (h.act = 'idle'), (h.dir = a.x > h.x ? 'right' : 'left');
      if (NOT.includes(a.ref) && !state.flags[`hound.bay.${a.ref}`]) (state.flags[`hound.bay.${a.ref}`] = true), sim.sound('growl'), sim.note(about(sim, defOf(sim).words.bay));
      return;
    }
    const reach = 13 + (sim.content.enemies[a.ref].girth ?? 0) * 0.6;
    if (!goes(h, a.x + side * reach, a.y + 1, RUN, 5)) return;
    Object.assign(h, { act: 'swing', t: 0, frame: 0, rest: REST, dir: side < 0 ? 'right' : 'left' });
    const spoils = a.ai.atk > 0;
    sim.sound('snarl');
    hitEnemy(sim, a, bite(sim), 'hound', -side * 3, 0);
    if (sim.state.tick - Number(state.flags['hound.told'] ?? -999) > 260) (state.flags['hound.told'] = sim.state.tick), sim.note(about(sim, defOf(sim).words[spoils && !(a.ai.atk > 0) ? 'bites' : 'off']));
    return;
  }
  const still = Math.hypot(hx - h.x, (hy - h.y) * 2) < (h.act === 'walk' ? 4 : 26);
  if (still) {
    if (h.act === 'walk') (h.act = 'idle'), (h.t = 0);
    if (++h.t > SETTLES) h.act = 'sit';
    if (h.act === 'idle') h.dir = p.x >= h.x ? 'right' : 'left';
  } else goes(h, hx, hy, Math.hypot(hx - h.x, (hy - h.y) * 2) > 40 ? RUN : TROT);
};

greatHands.hound = (sim) => {
  const at = sim.state.hound;
  if (!at || at.room !== sim.state.room || !sim.content.frontier?.hound) return [];
  const packed = sim.p.inv.houndpack > 0;
  return [{ key: packed ? 'hound+' : 'hound', spec: defOf(sim)[packed ? 'packed' : 'spec'], at }];
};

// ---------------------------------------------------------------------------------------------
// What is said and done to it

/** One of the things there are to be said of something, by turns. */
function turn(sim: Sim, key: string): void {
  const list = defOf(sim).says[key];
  const flag = `hound.did.${key}`;
  const n = Number(sim.state.flags[flag] ?? 0);
  sim.state.flags[flag] = n + 1;
  sim.say(about(sim, list[n % list.length]));
}
function up(sim: Sim, act: HoundState['act']): void {
  const h = sim.state.hound;
  if (h) (h.act = act), (h.t = act === 'sit' ? SETTLES + 1 : 0);
}

const NAMES = /^(?:call|name|rename) (?:her|him|(?:the |my )?(?:hound|dog)) (?:to |as )?["']?([a-z][a-z' -]*?)["']?$/;
const FOOD = ['venison', 'hare', 'char'];

const lineWas = greatHands.line;
greatHands.line = (sim, line, on) => (sim.p.inv.hound > 0 && houndLine(sim, line)) || !!lineWas?.(sim, line, on);

function houndLine(sim: Sim, typed: string): boolean {
  const d = defOf(sim);
  const f = sim.state.flags;
  const p = sim.p;
  const done = (_: void): true => true;
  let l = typed.toLowerCase().replace(/[.!?]+\s*$/, '').replace(/\s+/g, ' ').trim();
  const named = NAMES.exec(l);
  if (named && !p.inv.dog) {
    const n = named[1].split(' ').filter(Boolean).slice(0, 3).map((q) => q[0].toUpperCase() + q.slice(1)).join(' ').slice(0, 18);
    if (/^(?:the )?(?:hound|dog)$/i.test(n)) return delete f['hound.name'], done(turn(sim, 'call'));
    f['hound.name'] = n;
    return done(sim.say(about(sim, d.words.named)));
  }
  const own = typeof f['hound.name'] === 'string' ? String(f['hound.name']).toLowerCase().replace(/[^a-z' -]/g, '') : '';
  if (own) l = l.replace(new RegExp(`\\b${own}\\b`, 'g'), 'hound');
  // (Another dog at heel answers to "dog" too, and was here first.)
  const IT = p.inv.dog ? '(?:the |my )?hound' : '(?:the |my )?(?:hound|dog)';
  const is = (verbs: string, tail = ''): boolean => new RegExp(`^(?:${verbs}) ${IT}${tail}$`).test(l);
  if (is('look|look at|x|examine|inspect')) return done(sim.say(about(sim, d.words.look)));
  if (is('pet|stroke|pat|scratch|hug|cuddle|tickle|rub|kiss|play with|brush')) return up(sim, 'sit'), done(turn(sim, 'pet'));
  if (/^good (?:dog|girl|hound)$/.test(l) || is('praise|thank')) return done(turn(sim, 'good'));
  // (Only "sit" is for the player to do; "hound, sit" is not.)
  const told = /^(?:hound|dog),? /.test(l);
  if (told) l = l.replace(/^(?:hound|dog),? /, '');
  if (/^tell (?:the |my )?(?:hound|dog) to sit$/.test(l) || (l === 'sit' && told)) return up(sim, 'sit'), done(turn(sim, 'sit'));
  if (/^(?:tell (?:the |my )?(?:hound|dog) to )?stay$/.test(l)) return done(turn(sim, 'stay'));
  if (/^(?:throw|toss) (?:a |the |some )?(?:stick|snowball|ball|branch)\b/.test(l) || /^(?:play )?fetch$/.test(l)) return done(turn(sim, 'fetch'));
  if (is('call|whistle for|whistle to|call for') || l === 'whistle' || l === 'heel') return done(turn(sim, 'call'));
  if (is('talk to|speak to|tell|greet|ask|say hello to', '(?: .*)?')) return done(turn(sim, 'talk'));
  if (/^(?:howl|bark|bay)(?: (?:at|to|like|with) .+)?$/.test(l)) return sim.sound('growl'), done(turn(sim, 'howl'));
  const food = /^(?:feed|give|throw|offer)\b/.test(l) && (new RegExp(`${IT}\\b`).test(l));
  if (food) {
    const have = Object.keys(p.inv).filter((id) => p.inv[id] > 0 && (sim.content.items[id]?.kind === 'food' || FOOD.includes(id)));
    const nouns = sim.parser.nounsIn(l.replace(/\b(?:hound|dog)\b/g, ' '));
    const what = have.find((id) => sim.content.items[id].nouns.some((n) => nouns.includes(n))) ?? (nouns.length ? undefined : have[0]);
    if (!what) return done(sim.say(about(sim, d.words.noFood)));
    sim.lose(what, 1);
    up(sim, 'sit');
    sim.award('hound.fed', 1);
    return done(sim.say(about(sim, d.words.fed).replace('%s', sim.named(what, 1))));
  }
  return false;
}

greatHands.runs = {
  ...greatHands.runs,
  /** She has just been bought, and has no name yet. */
  houndBought: (sim) => {
    const { words } = defOf(sim);
    sim.note(words.name);
    sim.emit({ t: 'choose', title: words.names, rows: [...defOf(sim).names.map((n) => ({ label: n, line: `call her ${n}` })), { label: words.asIs }] });
  },
  houndPet: (sim) => { up(sim, 'sit'), turn(sim, 'pet'); },
};

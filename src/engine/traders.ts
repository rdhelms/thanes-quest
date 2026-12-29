// The carriers themselves, out past the first wall. Ring the bell at one of their shelters (jobs.ts) and
// one of three comes to it, with a pony, to buy and sell; to say, for silver, where there is something
// worth going to; to take somebody there; and each with a few things nobody else has. (Who they are and
// what is said is data, in src/game/data/traders.ts; traderart.ts draws what they bring; what the things
// they sell do is in traderwares.ts and hound.ts.) In the flags:
//
//   called            the shelter that one of them is at now: until the player goes from there
//   called.less       what they have come down to on this visit: 1 a tenth off, 2 and back on again
//   met.<who>         how many times one of them has come       bought.<item>   what has been sold of what only they have
//   trade.<who>.box, .at   the silver in their purse, and as of when
//   goal.hunt.tip.<cell>   somewhere the player has been told of; tip.<cell> is what kind of thing is there

import './jobs';
import { threat } from './combat';
import { bandOf, cellOf, parseWild, roomOf, wildId } from './frontier';
import { greatAt, greatHands, greatsNear } from './greats';
import { bell, huntAt, shelterAt, sideOf, wayTo, type Shelter } from './jobs';
import { depart } from './leave';
import { zoneAt } from './marches';
import { counterRows, deal, lookAt, meant, priced, till, type Counter } from './outposts';
import { PH } from './scene';
import type { Sim } from './sim';
import type { ActorState, ChoiceRow, Chore, Content, NpcDef, PropDef, RoomDef, ThingDef, TradersDef } from './types';
import { planUnder } from './vaults';

type Cell = [number, number];
type Who = TradersDef['who'][number];
type Kind = 'way' | 'sight' | 'beast';
const KINDS: Kind[] = ['way', 'sight', 'beast'];

const defOf = (c: Content): TradersDef => c.frontier!.traders!;
const fill = (text: string, by: Record<string, string | number>): string => text.replace(/%([a-zA-Z])/g, (m, k: string) => (k in by ? String(by[k]) : m));
const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);
/** How far they will take anybody, and look for something to tell of. */
const FAR = 14;

/** Which of them comes to a shelter: always the same one, and seldom the one who comes to the next. */
export function whoComes(c: Content, [X, Y]: Cell): Who {
  const { who } = defOf(c);
  const n = who.length;
  return who[(((Math.floor((X - 2) / 6) - Math.floor((Y - 2) / 6)) % n) + n) % n];
}

// ---------------------------------------------------------------------------------------------
// Where they stand

const roomWas = greatHands.room;
greatHands.room = (c, X, Y, was) => {
  const def = roomWas?.(c, X, Y, was) ?? was;
  const s = c.frontier?.traders && shelterAt(c, X, Y);
  return s ? withTrader(c, def, s) : def;
};

function withTrader(c: Content, def: RoomDef, s: Shelter): RoomDef {
  const d = defOf(c);
  const who = whoComes(c, s.at);
  const x = sideOf(s.at);
  // On the open side of the shelter: the goods on a cloth, whoever it is by them, and the pony beyond.
  const on = (n: number): number => (x < 160 ? x + n : x - n);
  const here = [{ flag: 'called', is: s.id }];
  const open = (p: PropDef): boolean => !(['pine', 'deadtree', 'birch', 'boulder', 'heather', 'outcrop', 'crag', 'bole'].includes(p.t) && Math.abs(p.x - on(118)) < 52 && p.y > 104 && p.y < 168);
  const npc: NpcDef = { char: who.id, x: on(92), y: 138, if: here, wander: [Math.min(on(84), on(100)), 134, Math.max(on(84), on(100)), 140] };
  const things: ThingDef[] = [
    { id: 'pony', nouns: ['pony'], x: on(142), y: 134, reach: 400, look: d.words.pony, if: here },
    { id: 'wares', nouns: ['cloth'], x: on(112), y: 150, reach: 400, look: d.words.cloth, if: here },
  ];
  // (Nobody is offered the bell again with somebody there, but to be paid for a load.)
  const quiet = (t: ThingDef): ThingDef => {
    if (t.id !== 'shelter') return t;
    const [paid, ...rest] = t.tryWhen ?? [];
    return { ...t, tryWhen: [...(paid ? [paid] : []), ...rest.flatMap((e) => [{ if: [...here, ...e.if], try: e.try.filter((l) => l !== 'ring the bell') }, e]), { if: here, try: [] }] };
  };
  return {
    ...def, npcs: [...(def.npcs ?? []), npc], things: [...(def.things ?? []).map(quiet), ...things],
    scene: {
      ...def.scene, props: def.scene.props.filter(open),
      when: [...(def.scene.when ?? []), { if: here, props: [{ t: 'pony', x: on(142), y: 131, v: x < 160 ? 'left' : 'right' }, { t: 'wares', x: on(112), y: 150, v: who.id }] }],
    },
  };
}

/** Whoever is here to trade, if anybody is. */
function trading(sim: Sim): { who: Who; at: Cell; actor: ActorState } | null {
  if (sim.state.flags.called !== sim.state.room || !sim.content.frontier?.traders) return null;
  const at = parseWild(sim.state.room);
  const who = at && whoComes(sim.content, at);
  const actor = who && sim.rs.actors.find((a) => a.kind === 'npc' && a.ref === who.id);
  return who && actor ? { who, at, actor } : null;
}

bell.rung = (sim, s, paid) => {
  const d = defOf(sim.content);
  const f = sim.state.flags;
  const who = whoComes(sim.content, s.at);
  const name = who.words.name;
  const said = paid && fill(paid.less ? d.words.paidLess : d.words.paid, { t: name, n: paid.n });
  if (!paid && Number(f['haul.sulk'] ?? 0) > sim.state.tick) return sim.say(d.words.sulk);
  if (f.called === s.id) return sim.say(said || fill(d.words.here, { t: name }), said ? name : undefined), menu(sim);
  sim.passTime(100);
  f.called = s.id;
  delete f['called.less'];
  const n = Number(f[`met.${who.id}`] ?? 0);
  f[`met.${who.id}`] = n + 1;
  sim.muster();
  // (Whatever was grazing here does not stay for a pony.)
  depart(sim, sim.rs.actors.filter((a) => a.kind === 'enemy' && a.act !== 'dead'));
  // They are seen to come: in from the far side, to where they stand.
  const it = trading(sim);
  if (it) (it.actor.tx = it.actor.x), (it.actor.x = sideOf(s.at) < 160 ? 316 : 4), (it.actor.wait = 0);
  sim.say(who.comes[n ? 1 + ((n - 1) % (who.comes.length - 1)) : 0], name);
  if (said) sim.say(said, name);
  if (!n) sim.award(`met.${who.id}`, 3);
  menu(sim);
};

// ---------------------------------------------------------------------------------------------
// What there is to be had

/** What they are after today, at three times the price. */
function wanted(sim: Sim, who: Who): string {
  const { wants } = defOf(sim.content);
  return wants[(Math.floor(sim.state.tick / 9600) * 7 + who.id.length * 3) % wants.length];
}
const counterOf = (sim: Sim, who: Who, at: Cell): Counter => {
  const d = defOf(sim.content);
  return { key: `trade.${who.id}`, look: lookAt(sim.content, ...at), buys: d.buys, box: { ...d.purse, full: true }, wants: wanted(sim, who), words: d.words };
};
/** What only they have, that has not been sold yet. */
const fine = (sim: Sim, who: Who): Who['fine'] => who.fine.filter((q) => !sim.state.flags[`bought.${q.item}`] && (!q.after || sim.p.inv[q.after]));
const costs = (sim: Sim, cost: number): number => (sim.state.flags['called.less'] === 1 ? Math.round(cost * 0.9) : cost);

function menu(sim: Sim, title?: string): void {
  const it = trading(sim);
  if (!it) return;
  const d = defOf(sim.content);
  const w = d.words;
  const k = counterOf(sim, it.who, it.at);
  const want = sim.content.items[k.wants!];
  const rows: ChoiceRow[] = counterRows(sim, k);
  const has = fine(sim, it.who);
  sim.emit({
    t: 'choose', who: it.who.words.name,
    title: [title ?? w.box.replace('%t', it.who.words.name).replace('%n', String(till(sim, k))), w.wants.replace('%s', want.plural ?? `${want.name}s`)].join(' '),
    rows: [
      ...(has.length ? [{ label: w.fine, title: w.fineTitle, rows: [...has.map((q) => fineRow(sim, q)), { label: w.leave }] }] : []),
      ...rows,
      { label: w.tell, title: w.tellTitle, rows: [...KINDS.map((q) => ({ label: priced(w[q], fee(sim, it.at, q)), line: `ask the way to ${w[q].toLowerCase()}` })), { label: w.leave }] },
      { label: w.ride, line: 'ride with a carrier' },
      { label: w.leave },
    ],
  });
}
function fineRow(sim: Sim, q: Who['fine'][number]): ChoiceRow {
  const w = defOf(sim.content).words;
  const cost = costs(sim, q.cost);
  return { label: priced(cap(sim.named(q.item, 1)), cost), title: q.pitch, rows: [...(sim.p.gold >= cost ? [{ label: priced(w.take, cost), line: `buy the ${sim.content.items[q.item].name}` }] : []), { label: w.no }] };
}

function buyFine(sim: Sim, who: Who, q: Who['fine'][number]): void {
  const w = defOf(sim.content).words;
  const cost = costs(sim, q.cost);
  if (sim.p.gold < cost) return sim.say(w.noSilver);
  if (!sim.fits(q.item, 1)) return sim.say(w.noRoom);
  sim.p.gold -= cost;
  sim.state.flags[`bought.${q.item}`] = true;
  sim.give(q.item, 1);
  sim.sound('quest');
  sim.award(`bought.${q.item}`, 4);
  sim.say(q.sold, who.words.name);
  greatHands.runs?.[`${q.item}Bought`]?.(sim);
}

// ---------------------------------------------------------------------------------------------
// What they know

const tipped = (sim: Sim): { id: string; at: Cell; kind: Kind }[] => Object.keys(sim.state.flags).flatMap((k) => {
  const id = k.startsWith('goal.hunt.tip.') && sim.state.flags[k] ? k.slice(14) : '';
  const at = id && parseWild(id);
  return at ? [{ id, at, kind: sim.state.flags[`tip.${id}`] as Kind }] : [];
});
/** What somebody would call it, who has only been told of it. */
const calledIt = (sim: Sim, at: Cell, kind: Kind): string => (kind === 'sight' ? greatAt(sim.content, ...at)?.def.far : '') || defOf(sim.content).words[kind].toLowerCase();
const fee = (sim: Sim, at: Cell, kind: Kind): number => defOf(sim.content).tell[kind] * bandOf(sim.content, ...at);

/** The nearest of a kind of thing, on this side of the same walls, that the player has neither been to nor been told of. */
export function nearestNew(sim: Sim, [X, Y]: Cell, kind: Kind): Cell | null {
  const [c, f] = [sim.content, sim.state.flags];
  const fresh = (x: number, y: number): boolean => zoneAt(c, x, y) === zoneAt(c, X, Y) && !f[`seen.${wildId(x, y)}`] && !f[`goal.hunt.tip.${wildId(x, y)}`];
  if (kind === 'sight') {
    const g = greatsNear(c, X, Y, FAR).find((q) => fresh(q.X, q.Y) && !f[`far.${wildId(q.X, q.Y)}`]);
    return g ? [g.X, g.Y] : null;
  }
  const ok = (x: number, y: number): boolean => {
    if (!fresh(x, y)) return false;
    if (kind === 'way') return !!planUnder(c, x, y);
    const h = huntAt(c, x, y);
    return !!h && !h.k && !f[`hunt.${h.hunt.id}`];
  };
  for (let r = 1; r <= FAR; r++) {
    const ring: Cell[] = [];
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx += Math.abs(dy) === r ? 1 : 2 * r) if (ok(X + dx, Y + dy)) ring.push([X + dx, Y + dy]);
    if (ring.length) return ring.reduce((a, b) => (Math.hypot(b[0] - X, b[1] - Y) < Math.hypot(a[0] - X, a[1] - Y) ? b : a));
  }
  return null;
}

function tell(sim: Sim, who: Who, at: Cell, kind: Kind): void {
  const w = defOf(sim.content).words;
  const cost = fee(sim, at, kind);
  if (sim.p.gold < cost) return sim.say(w.noSilver);
  const to = nearestNew(sim, at, kind);
  if (!to) return sim.say(w.nothing);
  const id = wildId(...to);
  const f = sim.state.flags;
  sim.p.gold -= cost;
  f[`goal.hunt.tip.${id}`] = id;
  f[`tip.${id}`] = kind;
  if (kind === 'sight') f[`far.${id}`] = true;
  sim.sound('take');
  const way = wayTo(at, to);
  sim.say(fill(who.ways[kind], { w: way, W: cap(way) }), who.words.name);
}

/** Where one of them would take somebody: what the player has been told of, the other shelters that have been seen, and the player's own outposts. */
function rides(sim: Sim, at: Cell): { id: string; name: string; cost: number; ticks: number }[] {
  const [c, f] = [sim.content, sim.state.flags];
  const { base, each, pace } = defOf(c).ride;
  const far = (to: Cell): number => Math.abs(to[0] - at[0]) + Math.abs(to[1] - at[1]);
  const flagged = (head: string): Cell[] => Object.keys(f).flatMap((k) => { const to = k.startsWith(head) && f[k] ? parseWild(k.slice(head.length)) : null; return to ? [to] : []; });
  const near = (to: Cell): boolean => far(to) > 0 && far(to) <= 2 * FAR && zoneAt(c, ...to) === zoneAt(c, ...at);
  const tips = tipped(sim).filter((q) => near(q.at)).map((q) => ({ at: q.at, name: `${defOf(c).words[`${q.kind}Short`]} ${wayTo(at, q.at).replace('to the ', '')}` }));
  const others = [...flagged('pole.'), ...flagged('post.')].filter(near).map((to) => ({ at: to, name: String(f[`home.${wildId(...to)}.name`] ?? roomOf(c, wildId(...to))!.name) }));
  // (Of two that would be called the same, the nearer.)
  return [...tips, ...others].sort((a, b) => far(a.at) - far(b.at)).filter((q, i, all) => all.findIndex((o) => o.name === q.name) === i).slice(0, 7).map((q) => ({ id: wildId(...q.at), name: q.name, cost: base + each * far(q.at), ticks: pace * far(q.at) }));
}

function ride(sim: Sim, at: Cell, said: string): void {
  const w = defOf(sim.content).words;
  const tied = greatHands.tied?.(sim);
  if (tied) return sim.say(tied);
  const list = rides(sim, at);
  if (!list.length) return sim.say(w.noRide);
  const it = list.filter((q) => said.includes(q.name.toLowerCase())).sort((a, b) => b.name.length - a.name.length)[0];
  if (!it) return sim.emit({ t: 'choose', title: w.rideTitle, rows: [...list.map((q) => ({ label: priced(cap(q.name), q.cost), line: `be taken to ${q.name}` })), { label: w.leave }] });
  if (sim.p.gold < it.cost) return sim.say(w.noSilver);
  sim.p.gold -= it.cost;
  sim.passTime(it.ticks);
  const hours = Math.max(1, Math.round(it.ticks / 400));
  sim.enterRoom(it.id, 160, PH - 12, 'up', fill(w.rideTo, { n: it.cost, h: hours > 1 ? `${hours} hours` : 'an hour', s: roomOf(sim.content, it.id)!.name }));
}

// ---------------------------------------------------------------------------------------------
// What the rest of the game asks

const enterWas = greatHands.enter;
greatHands.enter = (sim) => {
  enterWas?.(sim);
  const f = sim.state.flags;
  const id = sim.state.room;
  if (f.called && f.called !== id) delete f.called, delete f['called.less'];
  // Somewhere that was only told of is no longer to be found, once it is.
  if (f[`goal.hunt.tip.${id}`]) delete f[`goal.hunt.tip.${id}`], delete f[`tip.${id}`];
};

const choresWas = greatHands.chores;
greatHands.chores = (sim): Chore[] => {
  const out = choresWas?.(sim) ?? [];
  if (!sim.content.frontier?.traders) return out;
  const w = defOf(sim.content).words;
  const at = cellOf(sim.content, sim.state.room);
  return [...out, ...tipped(sim).map((q) => ({ id: `tip.${q.id}`, name: w.toldName, at: q.id, text: fill(w.told, { s: calledIt(sim, q.at, q.kind), w: at ? wayTo(at, q.at) : '' }).replace(/, \./, '.') }))];
};

const lineWas = greatHands.line;
greatHands.line = (sim, line, on) => traderLine(sim, line, on) || !!lineWas?.(sim, line, on);

const ANY = '(?:the |a |an )?(?:trader|carrier|merchant|pedlar|peddler|seller|woman|man|her|him|them)';
/** A line said to one of them, or about what they have. True if it was answered. */
function traderLine(sim: Sim, typed: string, on: boolean): boolean {
  const it = trading(sim);
  const l = typed.toLowerCase().replace(/[.!?]+\s*$/, '').replace(/\s+/g, ' ').trim();
  if (!it) return false;
  const { who, at, actor } = it;
  const w = defOf(sim.content).words;
  const done = (_: void): true => true;
  const act = (fn: () => void): true => {
    if (sim.rs.actors.some((a) => threat(sim, a))) return done(sim.say(sim.content.frontier!.jobs!.hunt.busy));
    if (sim.within(actor.x, actor.y, 60)) return done(fn());
    return on ? (sim.approach({ x: actor.x + (sim.p.x < actor.x ? -20 : 20), y: actor.y + 4, d: 40 }, typed), true) : done(sim.say('You are not close enough.'));
  };
  const f = sim.state.flags;
  const them = `(?:${who.id}|${ANY})`;
  if (/^(?:look (?:at |under |in )?|see (?:what is )?|lift |pull back |open )(?:under )?(?:the |her |his )?(?:canvas|wares|load)$/.test(l)) return act(() => { const has = fine(sim, who); has.length ? sim.emit({ t: 'choose', title: w.fineTitle, who: who.words.name, rows: [...has.map((q) => fineRow(sim, q)), { label: w.leave }] }) : sim.say(w.fineLeft); });
  if (/^(?:pet|stroke|pat|feed|scratch|hug|greet)\b.*\bpony$/.test(l)) return act(() => sim.say(w.petPony));
  if (/^(?:look (?:at )?|x |examine )(?:the |a )?pony$/.test(l)) return done(sim.say(w.pony));
  if (/^(?:haggle|bargain|barter|negotiate)\b|\b(?:discount|cheaper|lower price|better price)\b/.test(l)) return act(() => { f['called.less'] = f['called.less'] ? 2 : 1; menu(sim, who.words[f['called.less'] === 1 ? 'haggle' : 'haggleOver']); });
  if (/^(?:trade|shop|do business|browse|buy|sell)(?: with .+)?$/.test(l)) return act(() => menu(sim));
  const m = /^(buy|purchase|sell)\s+(.+?)(?: (?:from|to) [a-z ]+)?$/.exec(l);
  if (m) return act(() => {
    const it = m[1] !== 'sell' && meant(sim, m[2], fine(sim, who).map((q) => q.item))[0];
    if (it) return buyFine(sim, who, who.fine.find((q) => q.item === it)!);
    deal(sim, counterOf(sim, who, at), m[1] === 'sell' ? 'sell' : 'buy', m[2]);
  });
  const go = new RegExp(`^(?:ride|be taken|get a ride|take a ride|travel)\\b|^(?:take|carry|bring) me\\b|^ask ${them} (?:for|about) a (?:ride|lift)`);
  if (go.test(l)) return act(() => ride(sim, at, l));
  const ask = new RegExp(`^(?:ask(?: ${them})?|tell ${them}|question ${them}|talk to ${them} about)(?: about| for| to tell me)?\\s*(.*)$`).exec(l);
  if (ask) {
    const what = ask[1];
    const kind: Kind | undefined = /\b(?:beasts?|bears?|boars?|lions?|dragons?|tracks|hunt)\b/.test(what) ? 'beast' : /\b(?:seeing|see|sights?|landmarks?|big)\b/.test(what) ? 'sight' : /\b(?:way|down|holes?|caves?|dungeons?|vaults?|ground|under)\b/.test(what) ? 'way' : undefined;
    if (kind) return act(() => tell(sim, who, at, kind));
    if (/\b(?:wares|goods|prices?|trade|silver|sale|sell|buy)\b/.test(what)) return act(() => menu(sim));
    return act(() => sim.say(/^(?:svala|botolf|torvi|carriers?|(?:her|him)self|name|news|work|pony|dogs?|knives)?$/.test(what) ? chat(sim, who) : who.words.shrug, who.words.name));
  }
  if (new RegExp(`^(?:talk|speak|chat|say hello|say hi|greet|hail|hello|hi)\\b(?: (?:to|with))?(?: ${them})?$`).test(l)) return act(() => menu(sim, chat(sim, who)));
  return false;
}
/** Something each of them says, by turns. */
function chat(sim: Sim, who: Who): string {
  const key = `met.${who.id}.said`;
  const n = Number(sim.state.flags[key] ?? 0);
  sim.state.flags[key] = n + 1;
  return who.talk[n % who.talk.length];
}

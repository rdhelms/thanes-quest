// Works to be built in the country once the story is over: a bridge, a mill, a beacon, a drove road.
//
// Each stands where something of the sort stood once, and nobody hands it out: the player takes one up
// at the place itself, whenever they like, and it is never lost. It goes by stages. A stage wants stuff,
// which is dug or felled there, carried in, sent for with silver, or sent by whoever makes it near by;
// and days' work, which the player can put in once a day, and which whoever they have helped comes and
// puts in of a morning, if the night has been fit to come after. Some of it cannot be done at every time
// of year, and some of it a bad night can undo. When it is finished it does something, for good: see up().
//
// Every stage is the player's to decide (game/data/choices.ts): one of two ways of doing it, each with
// somebody who would have it so, what it costs, and what it does for the country from then on. Nobody
// gets on with a stage until it is settled. The player also says who is to be asked, since whoever comes
// makes nothing at home that day; and what is to be done when a storm, or trouble at somebody's own
// house, comes at the same time as the work.
//
//   raise.<id>                the morning it was taken up
//   raise.<id>.at             how many stages of it are finished
//   raise.<id>.work           days' work put into this one
//   raise.<id>.<stuff>        what lies there ready: timber, stone, iron, hide, pitch
//   raise.<id>.mine / .again  the morning the player last worked at it; and worked on after that, on a draught
//   raise.<id>.w<n>           which of the two ways stage n was done, or is being
//   raise.<id>.asked          who has been asked to come: "<who>,<who>"; none, if it is whoever is near (an old save)
//   raise.<id>.storm          the morning after a storm it was settled what to do in: "<day>|<home or stay>"
//   raise.<id>.let            whoever was told to see to their own house first, or to stay: "<who>:<go or stay>,"
//   raise.<id>.rough          how many evenings it was worked on after dark, which the weather finds later
//   sour.<room>               they were kept from their own trouble for a work, and will not come to another
//   raise.<id>.crew           who is there today: "<day>|<who>,<who>"
//   raise.<id>.fed / .sent    the morning they were last fed; the morning a cart was paid for
//   raise.<id>.fast / .word   the stage that has been roped down, or had a word said over it
//   raise.<id>.new / .tell    the morning it last came on with nobody there to see; a stage finished unseen
//   raised.<room>             it is finished: which work it is
//   raise.<id>.how            which of two ways it is used (0 or 1)
//   raise.<id>.down           the morning the weather had it, until somebody puts it right
//   raise.<id>.box / .wood    silver in the box; wood stacked for burning
//   valley.size               how far the country has come back: see size()
//   valley.market             the morning of the last market

import { command } from './commands';
import { warm } from './cold';
import { fellPine, pineHere } from './matter';
import { regarded } from './goals';
import { begin, holds, mended, needOf, news, skies, turn, type Hold } from './country';
import { cellOf, parseWild, roomOf } from './frontier';
import { gainSkill, practiseOnce } from './growth';
import { mix } from './noise';
import { all } from './rules';
import './raised';
import { count, houseOf, listed, lived, nameOf, treadTo } from './settle';
import type { Sim } from './sim';
import { how as stocked, made, supplied, type Good } from './stores';
import { yearNow, type Season } from './thaw';
import type { Chore, Cond, LayerDef, NpcDef, PropDef, SkyKind, ThingDef } from './types';
import { cap } from './voice';
import { skyNow } from './weather';

const DAY = 9600;

export type Stuff = 'timber' | 'stone' | 'iron' | 'hide' | 'pitch';
const STUFFS: Stuff[] = ['timber', 'stone', 'iron', 'hide', 'pitch'];
const SPOKEN = ['veth', 'sol', 'iska', 'orun'];

export interface StageDef {
  /** What it is, as it is headed in the list. */
  name: string;
  wants: Partial<Record<Stuff, number>>;
  /** Days' work, for one pair of hands. */
  days: number;
  /** When it cannot be got on with, and why. */
  not?: Season[];
  why?: string;
  /** What a bad night does to it, half done; and to be roped down against. */
  risk?: string;
  /** As it stands while it is going on; and what is told once it is finished. */
  look: string;
  done: string;
  /** Words and spells that do two days of it at once, at any time of year. */
  words?: Record<string, string>;
}

/** One of the two ways to do a stage. All of the numbers are on top of what the stage says. */
export interface WayDef {
  /** On the row; and what it costs, or saves. */
  label: string;
  but: string;
  say: string;
  like: RegExp;
  wants?: Partial<Record<Stuff, number>>;
  days?: number;
  /** Who would have it so, in their own words. */
  for: Record<string, string>;
  /** What is to be seen of it once the whole is finished; and in place of the stage's own words while it goes on, and after. */
  look: string;
  stage?: string;
  done?: string;
  words?: Record<string, string>;
  /** What the houses within so many ridges are spared by it; and what troubles people more there. */
  spares?: [string, number][];
  frets?: number;
  /** What a day of it puts into the village's stores, or takes out: finished; and until it is. */
  stores?: [Good, number][];
  meanwhile?: [Good, number][];
  /** How well it stands up to weather, in twelfths of a chance; and what is told of a night that would have had it. */
  tough?: number;
  held?: string;
  /** A trade there is nothing left for; how many more come to live here in a summer; and silver, each autumn. */
  stops?: string;
  comers?: number;
  silver?: number;
  /** For a light: how much further it is seen; what others bring to it of a day; that nobody else does; and that it burns low. */
  reach?: number;
  wood?: number;
  alone?: true;
  slow?: true;
  /** What somebody says of it once it has been in use a while. */
  later: Record<string, string>;
}
export type Choices = Record<string, { ask: string; ways: [WayDef, WayDef] }[]>;

export interface WorkDef {
  id: string;
  room: string;
  /** In the middle of a sentence; and at the head of the list. */
  name: string;
  title: string;
  /** What is typed for it, and what it is called by, to be looked at. */
  say: string;
  label: string;
  like: RegExp;
  noun: RegExp;
  /** To be seen before anybody has touched it; what ORUN shows of what stood there; and said on taking it up. */
  hint: string;
  orun: string;
  taken: string;
  /** Another word's own business here comes first, until this. */
  after?: Cond[];
  stages: StageDef[];
  /** Finished: what is told on seeing it first, and what is seen after that. */
  first: string;
  look: string;
  /** The two ways of using it. */
  ways: { label: string; say: string; like: RegExp; did: string; look: string }[];
  /** At a time of year when it does nothing. */
  idle?: { in: Season[]; look: string };
  /** What the weather does to it. */
  down: { look: string; label: string; say: string; did: string; mend: string; told: string; by: string };
  /** What is told of it finished, and of what comes of it. */
  told: string[];
  /** Said on going over it, or into it, by name. */
  over?: { like: RegExp; say: string };
  /** The mark whoever built it the first time left on it, where they left one; and what is said of the player's own beside it. */
  mark?: { theirs: string; yours: string };
  /** Words of the place that are not so any more. */
  retell?: [string | RegExp, string][];
}

export interface RaiseDef {
  works: WorkDef[];
  /** What each thing counts as. */
  stuff: Record<Stuff, { name: [string, string]; of: Record<string, number>; from: string }>;
  /** What each trade sends. */
  sends: Record<string, Stuff>;
  trunk: { item: string; weight: number; name: string; nouns: string[]; look: string; keep: string; laid: string };
  /** What people say of a work: before it is begun, met at it, and once it is there. Each of them of the one nearest. */
  say: Record<string, { of: string; idea: string; site?: string; done: string }>;
  size: { at: number[]; up: string[]; down: string[]; look: string[] };
  /** What stuff sent up from Hollowmere costs, for each piece of it. */
  cart: number;
  /** What gets stone out of the ground, more than the one load a day that lies loose. */
  pick: string;
  words: Record<string, string>;
}

let R_: RaiseDef;
export const plan = (def: RaiseDef): void => void (R_ = def);

const low = (s: string): string => s[0].toLowerCase() + s.slice(1);
const f = (sim: Sim): Record<string, string | number | boolean> => sim.state.flags as Record<string, string | number | boolean>;
const num = (sim: Sim, k: string): number => Number(sim.state.flags[k] ?? 0);
const today = (sim: Sim): number => num(sim, 'year.day');
const tally = (s: string): number => [...s].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
const key = (w: WorkDef, k?: string): string => `raise.${w.id}${k ? `.${k}` : ''}`;
const begun = (sim: Sim, w: WorkDef): boolean => f(sim)[key(w)] !== undefined;
export const built = (sim: Sim, w: WorkDef): boolean => f(sim)[`raised.${w.room}`] !== undefined;
const open = (sim: Sim, w: WorkDef): boolean => begun(sim, w) && !built(sim, w);
const workAt = (id: string): WorkDef | undefined => R_.works.find((w) => w.room === id);
const workOf = (id: string): WorkDef => R_.works.find((w) => w.id === id)!;
const at = (w: WorkDef, c: Sim['content']): [number, number] => cellOf(c, w.room)!;
/** What there is to decide about a stage, and which way it was settled. */
const choiceAt = (sim: Sim, w: WorkDef, n: number): Choices[string][number] | undefined => sim.content.choices?.[w.id]?.[n];
const wayAt = (sim: Sim, w: WorkDef, n: number): WayDef | undefined => choiceAt(sim, w, n)?.ways[f(sim)[key(w, `w${n}`)] as number];
/** Every way that has been chosen so far, of what is finished. */
const chosen = (sim: Sim, w: WorkDef): WayDef[] => w.stages.flatMap((_, n) => (n < num(sim, key(w, 'at')) ? wayAt(sim, w, n) ?? [] : []));
/** A stage, as it is being done, or was. */
export function stageAt(sim: Sim, w: WorkDef, n: number): StageDef {
  const [st, x] = [w.stages[n], wayAt(sim, w, n)];
  if (!x) return st;
  const wants = { ...st.wants };
  for (const [s, k] of Object.entries(x.wants ?? {}) as [Stuff, number][]) wants[s] = Math.max(0, (wants[s] ?? 0) + k);
  return { ...st, wants, days: Math.max(2, st.days + (x.days ?? 0)), look: x.stage ?? st.look, done: x.done ?? st.done, words: { ...st.words, ...x.words } };
}
const stageOf = (sim: Sim, w: WorkDef): StageDef => stageAt(sim, w, num(sim, key(w, 'at')));
/** Is it still to be settled how this stage is to be done? (One that was begun before there was anything to settle goes on as it was.) */
export const unsettled = (sim: Sim, w: WorkDef): boolean => {
  const n = num(sim, key(w, 'at'));
  return open(sim, w) && !!choiceAt(sim, w, n) && f(sim)[key(w, `w${n}`)] === undefined && !num(sim, key(w, 'work'));
};
/** Whoever has seen what stood there has a day less to puzzle over. */
const daysOf = (sim: Sim, w: WorkDef): number => stageOf(sim, w).days - (f(sim)[key(w, 'orun')] ? 1 : 0);
const FOUL: SkyKind[] = ['heavy', 'blizzard'];
const foulNight = (night: SkyKind[]): boolean => night.some((k) => FOUL.includes(k)) || night.filter((k) => k === 'wind').length > 1;
const busy = (sim: Sim): boolean => !all(sim, [{ quiet: true }]);

/** What is still wanted of each thing, for this stage. */
function lacks(sim: Sim, w: WorkDef): [Stuff, number][] {
  const { wants } = stageOf(sim, w);
  return STUFFS.flatMap((s) => {
    const n = Math.ceil((wants[s] ?? 0) - num(sim, key(w, s)));
    return n > 0 ? [[s, n] as [Stuff, number]] : [];
  });
}
/** How far the work can go with what there is lying there: a day for a start, and the last day of it only with everything to hand. */
function reach(sim: Sim, w: WorkDef): number {
  const { wants } = stageOf(sim, w);
  const [all_, days] = [STUFFS.reduce((n, s) => n + (wants[s] ?? 0), 0), daysOf(sim, w)];
  const short = lacks(sim, w).reduce((n, [, k]) => n + k, 0);
  return short ? Math.max(num(sim, key(w, 'work')), Math.min(days - 1, Math.ceil((days * (all_ - short)) / all_))) : days;
}
const season = (sim: Sim): Season => yearNow(sim)!.season;
const barred = (sim: Sim, w: WorkDef): boolean => !!stageOf(sim, w).not?.includes(season(sim));

const some = (s: Stuff, n: number): string => `${count(n)} ${R_.stuff[s].name[n === 1 ? 0 : 1]}`;
const say = (sim: Sim, w: WorkDef, text: string): string =>
  cap(text.replaceAll('%p', w.name).replaceAll('%l', () => listed(lacks(sim, w).map(([s, n]) => some(s, n)))));

/** How it stands, for the list, and for whoever asks there. */
function state(sim: Sim, w: WorkDef, told?: 'ours' | 'theirs'): string {
  const st = stageOf(sim, w);
  const want = lacks(sim, w);
  if (told && unsettled(sim, w)) return R_.words.theirsAsk.replace('%s', low(st.name));
  if (told) return R_.words[`${told}${want.length ? 'Wants' : ''}`].replace('%s', low(st.name)).replace('%l', () => listed(want.map(([s, n]) => some(s, n))));
  const [done, days] = [num(sim, key(w, 'work')), daysOf(sim, w)];
  const out = [`${st.name}, ${count(num(sim, key(w, 'at')) + 1)} of ${count(w.stages.length)}.`];
  if (unsettled(sim, w)) return `${out[0]} ${R_.words.yours}`;
  if (want.length) out.push(`It still wants ${listed(want.map(([s, n]) => some(s, n)))}.`);
  out.push(done ? `${count(done)} ${done === 1 ? 'day' : 'days'} of the work done, of ${count(days)}.` : `${count(days)} days' work.`);
  if (barred(sim, w)) out.push(st.why!);
  return out.map(cap).join(' ');
}

// ---------------------------------------------------------------------------------------------
// Whoever comes to work at it

/** Do they owe the player a day: helped with something, or in a house the player put a roof on? */
function friend(sim: Sim, h: Hold): boolean {
  if (f(sim)[`sour.${h.id}`]) return false;
  return !!f(sim)[`helped.${h.id}`] || (h.settled && num(sim, `back.${h.id}.roof`) < num(sim, `back.${h.id}.come`));
}
const off = (sim: Sim, w: WorkDef, h: Hold): number => Math.hypot(h.at[0] - at(w, sim.content)[0], h.at[1] - at(w, sim.content)[1]);
/** Those who would come, the nearest first. */
const near = (sim: Sim, w: WorkDef, list = holds(sim)): Hold[] => list.filter((h) => (friend(sim, h) || (regarded(sim, 'help') && !f(sim)[`sour.${h.id}`])) && off(sim, w, h) < (regarded(sim, 'help') ? 9 : 6.5)).sort((a, b) => off(sim, w, a) - off(sim, w, b));

/** Those the player has asked, or everybody near, where nobody was ever asked by name. */
const askedTo = (sim: Sim, w: WorkDef): string[] | null => (f(sim)[key(w, 'asked')] === undefined ? null : String(f(sim)[key(w, 'asked')]).split(',').filter(Boolean));
const MOST = 3;
/** Whose way of doing this stage was taken, and whose was not. */
const pleased = (sim: Sim, w: WorkDef, who: string, n = num(sim, key(w, 'at'))): 0 | 1 | -1 => {
  const [c, k] = [choiceAt(sim, w, n), f(sim)[key(w, `w${n}`)] as number | undefined];
  return !c || k === undefined ? 0 : c.ways[k].for[who] ? 1 : c.ways[1 - k].for[who] ? -1 : 0;
};
/** Does their trade go with what this stage is made of? */
const handy = (sim: Sim, w: WorkDef, h: Hold): boolean => !!R_.sends[h.trade] && !!stageOf(sim, w).wants[R_.sends[h.trade]];
/** How many days' work somebody does in one. */
const worth = (sim: Sim, w: WorkDef, h: Hold): number => (handy(sim, w, h) || pleased(sim, w, h.who) > 0 ? 2 : 1);
/** Were they at a work yesterday, and so made nothing for anybody; or is there nothing left for them to make? */
export const idleAt = (sim: Sim, h: Hold | undefined, d: number): boolean =>
  !!h && R_.works.some((w) => (String(f(sim)[key(w, 'crew')] ?? '').startsWith(`${d - 1}|`) && String(f(sim)[key(w, 'crew')]).split('|')[1].split(',').includes(h.who)) || (up(sim, w.id) && chosen(sim, w).some((x) => x.stops === h.trade)));

/** Who is at it today, while it is light. */
function crew(sim: Sim, w: WorkDef): string[] {
  const [day, who] = String(f(sim)[key(w, 'crew')] ?? '').split('|');
  const hour = (sim.state.tick / DAY + 0.12) % 1;
  return Number(day) === today(sim) && who && hour > 0.06 && hour < 0.52 ? who.split(',') : [];
}
/** Where somebody is, if it is a work they are at, or the market. */
function awayAt(sim: Sim, who: string): string | null {
  const w = R_.works.find((x) => crew(sim, x).includes(who));
  return w ? w.room : traders(sim).includes(who) ? 'village' : null;
}
export const outWorking = (sim: Sim, who: string): boolean => awayAt(sim, who) !== null;

const SPOTS: Record<string, [number, number][]> = { bridge: [[122, 154], [222, 144], [136, 108]], mill: [[236, 142], [120, 128], [262, 156]], beacon: [[66, 136], [188, 134], [210, 152]], drove: [[60, 128], [250, 128], [196, 126]] };
export function workers(sim: Sim, id: string): NpcDef[] {
  const w = workAt(id);
  const stand = (who: string, [x, y]: [number, number]): NpcDef => ({ char: who, x, y, wander: [x - 12, y - 4, x + 12, y + 4] });
  if (id === 'village') return traders(sim).slice(0, 3).map((who, k) => stand(who, ([[206, 162], [150, 164], [292, 150]] as [number, number][])[k]));
  return w ? crew(sim, w).map((who, k) => stand(who, SPOTS[w.id][k])) : [];
}

// ---------------------------------------------------------------------------------------------
// Getting on with it

/** Days' work put in, as far as there is anything to put them into. True if that finished the stage. */
function put(sim: Sim, w: WorkDef, days: number): boolean {
  const now = num(sim, key(w, 'work'));
  f(sim)[key(w, 'work')] = Math.max(now, Math.min(reach(sim, w), now + days));
  if (num(sim, key(w, 'work')) < daysOf(sim, w)) return false;
  const st = stageOf(sim, w);
  // What was over goes on to the next.
  for (const s of STUFFS) f(sim)[key(w, s)] = Math.max(0, num(sim, key(w, s)) - (st.wants[s] ?? 0));
  const next = num(sim, key(w, 'at')) + 1;
  f(sim)[key(w, 'at')] = next;
  for (const k of ['work', 'fast', 'lost', 'word', 'storm']) delete f(sim)[key(w, k)];
  // Once people go to and fro to a place, there is a road to it.
  treadTo(sim, w.room);
  if (next < w.stages.length) return true;
  for (const s of STUFFS) delete f(sim)[key(w, s)];
  f(sim)[`raised.${w.room}`] = w.id;
  // It is given a little while to be looked at, before the weather has a go at it.
  f(sim)[key(w, 'last')] = f(sim)[key(w, 'over')] = today(sim);
  f(sim)[key(w, 'how')] = 0;
  if (w.id === 'beacon') f(sim)[key(w, 'wood')] = 5;
  for (const [who, how] of told_(sim, w)) if (how === 'stay') for (const h of holds(sim)) if (h.who === who) f(sim)[`sour.${h.id}`] = true;
  delete f(sim)[`goal.${w.id}`];
  sim.award(key(w), 20);
  return true;
}

/** What is told of a stage finished here, with the player there to see it. */
function told(sim: Sim, w: WorkDef, before = ''): void {
  const n = num(sim, key(w, 'at'));
  delete f(sim)[key(w, 'tell')];
  if (built(sim, w)) {
    f(sim)[key(w, 'seen')] = true;
    sim.sound('quest');
    return sim.say([before, stageAt(sim, w, n - 1).done, w.first].filter(Boolean).join('\n\n'));
  }
  sim.sound('take');
  sim.say([before, stageAt(sim, w, n - 1).done].filter(Boolean).join('\n\n'));
  decide(sim, w);
}

// ---------------------------------------------------------------------------------------------
// What is the player's to settle

const list = (sim: Sim, title: string, rows: [string, string, string][]): void => sim.emit({ t: 'choose', title, rows: rows.map(([a, b, line]) => ({ label: b ? `${a}: ${b}` : a, line })) });
/** Who was told to go home to their own trouble, and who to leave it. */
const told_ = (sim: Sim, w: WorkDef): [string, string][] => String(f(sim)[key(w, 'let')] ?? '').split(',').filter(Boolean).map((x) => x.split(':') as [string, string]);
/** What the night has in it, for whoever can read a sky. */
const stormy = (sim: Sim): boolean => foulNight(skies(sim, today(sim) + 1));
/** Is there a storm coming on something that is not tied down? */
const threatened = (sim: Sim, w: WorkDef): boolean =>
  open(sim, w) && !!stageOf(sim, w).risk && num(sim, key(w, 'work')) > 0 && !f(sim)[key(w, 'fast')] && !f(sim)[key(w, 'lost')] && !String(f(sim)[key(w, 'storm')] ?? '').startsWith(`${today(sim) + 1}|`) && stormy(sim);
/** Those who are to come here, as things are: asked, or near. */
const hands = (sim: Sim, w: WorkDef, list_ = holds(sim)): Hold[] => {
  const who = askedTo(sim, w);
  return near(sim, w, list_).filter((h) => (who ? who.includes(h.who) : true) && pleased(sim, w, h.who) >= 0);
};
/** Somebody who was asked to come, and has trouble at home. */
const torn = (sim: Sim, w: WorkDef): Hold | undefined => (open(sim, w) && askedTo(sim, w) ? hands(sim, w).find((h) => needOf(sim, h.id) && !told_(sim, w).some(([who]) => who === h.who)) : undefined);
const asking = (sim: Sim, w: WorkDef): boolean => open(sim, w) && !!askedTo(sim, w) && near(sim, w).some((h) => !askedTo(sim, w)!.includes(h.who) && pleased(sim, w, h.who) >= 0);
/** Is there anything at all to be settled here? */
const matter = (sim: Sim, w: WorkDef): boolean => unsettled(sim, w) || threatened(sim, w) || !!torn(sim, w);

/** Put whatever is waiting to be settled here to the player, the most pressing of it first. False if there is nothing. */
function decide(sim: Sim, w: WorkDef): boolean {
  if (unsettled(sim, w)) {
    const { ask, ways } = choiceAt(sim, w, num(sim, key(w, 'at')))!;
    const live = new Set(holds(sim).map((h) => h.who));
    const say_ = ways.flatMap((x) => Object.entries(x.for).filter(([who]) => live.has(who)).map(([, t]) => t));
    // (What comes of taking one side is explained once, the first time there are two of them.)
    const told = f(sim)['raise.eitherWay'] || !ways.every((x) => Object.keys(x.for).some((who) => live.has(who)));
    sim.say([ask, ...say_, told ? '' : R_.words.eitherWay].filter(Boolean).join('\n\n'));
    if (!told) f(sim)['raise.eitherWay'] = true;
    list(sim, stageOf(sim, w).name, ways.map((x) => [x.label, x.but, x.say]));
    return true;
  }
  if (threatened(sim, w)) {
    const [who] = hands(sim, w);
    sim.say(R_.words.storm);
    list(sim, R_.words.stormAsk, [...(raiseTest(sim, 'rope') ? [[R_.words.stormRope, R_.words.stormRopeBut, 'rope it down'] as [string, string, string]] : []), ...(who ? [[R_.words.stormStay, R_.words.stormStayBut, 'keep them at it through the storm'] as [string, string, string]] : []), [R_.words[who ? 'stormHome' : 'stormLeave'], R_.words.stormHomeBut, 'leave it to the storm']]);
    return true;
  }
  const h = torn(sim, w);
  if (!h) return false;
  const name = nameOf(sim, h.who);
  const need = needOf(sim, h.id)!;
  sim.say(R_.words.torn.replaceAll('%w', name).replace('%n', R_.words[`need.${need}`]));
  list(sim, name, [[R_.words.tornGo, R_.words.tornGoBut, `let ${name} go home`], [R_.words.tornStay, R_.words.tornStayBut, `keep ${name} here`]]);
  return true;
}
/** It is settled how this stage goes. */
function settleWay(sim: Sim, w: WorkDef, k: number): void {
  const n = num(sim, key(w, 'at'));
  f(sim)[key(w, `w${n}`)] = k;
  const [ours, theirs] = [1, -1].map((p) => holds(sim).filter((h) => pleased(sim, w, h.who) === p).map((h) => nameOf(sim, h.who)));
  sim.sound('take');
  sim.say([R_.words.settled.replace('%s', low(choiceAt(sim, w, n)!.ways[k].label)), ours.length && R_.words.settledFor.replace('%n', listed(ours)), theirs.length && R_.words.settledNot.replace('%n', listed(theirs)), state(sim, w)].filter(Boolean).join(' '));
  if (askedTo(sim, w)?.length === 0) whom(sim, w);
}
/** Whom to ask: what each would do here, and what would go without for it. */
function whom(sim: Sim, w: WorkDef): boolean {
  const who = askedTo(sim, w);
  const pals = near(sim, w);
  if (!who || !pals.length) return false;
  const rows = pals.filter((h) => !who.includes(h.who) && pleased(sim, w, h.who) >= 0).slice(0, 6).map((h): [string, string, string] => {
    const good = made(h.trade);
    return [nameOf(sim, h.who), [worth(sim, w, h) > 1 ? R_.words.double : R_.words.single, good && R_.words[`less.${good}`]].filter(Boolean).join('; '), `send for ${nameOf(sim, h.who)}`];
  });
  if (who.length < MOST && rows.length) list(sim, R_.words[who.length ? 'whoElse' : 'whoAsk'], [...rows, [R_.words.whoNone, '', 'that is enough hands']]);
  else sim.say(who.length ? R_.words.whoFull.replace('%n', listed(who.map((x) => nameOf(sim, x)))) : R_.words.whoLeft);
  return true;
}
function sendFor(sim: Sim, w: WorkDef, name: string, home = false): boolean {
  const h = near(sim, w).find((x) => nameOf(sim, x.who).toLowerCase() === name);
  const who = askedTo(sim, w) ?? [];
  if (!h) return false;
  const here = who.includes(h.who);
  if (home ? !here : here) return sim.say(R_.words[home ? 'notAsked' : 'askedAlready'].replace('%n', nameOf(sim, h.who))), true;
  if (!home && who.length >= MOST) return sim.say(R_.words.whoFull.replace('%n', listed(who.map((x) => nameOf(sim, x))))), true;
  f(sim)[key(w, 'asked')] = (home ? who.filter((x) => x !== h.who) : [...who, h.who]).join(',');
  sim.note(R_.words[home ? 'sentHome' : 'sentFor'].replace('%n', nameOf(sim, h.who)));
  if (!home && who.length + 1 < MOST) whom(sim, w);
  return true;
}
/** What is said in answer to any of it. */
function answered(sim: Sim, w: WorkDef, l: string): boolean {
  if (unsettled(sim, w)) {
    const { ways } = choiceAt(sim, w, num(sim, key(w, 'at')))!;
    const exact = ways.findIndex((x) => x.say === l || x.label.toLowerCase() === l);
    // (Something said that would do for either says nothing.)
    const like = ways.flatMap((x, k) => (x.like.test(l) ? [k] : []));
    if (exact >= 0 || (like.length === 1 && !/^(?:look|l|x|examine|inspect|ask|tell|go|walk|dig (?:for )?stones?$|fell|chop|say|cast)\b/.test(l))) return settleWay(sim, w, exact >= 0 ? exact : like[0]), true;
  }
  if (threatened(sim, w)) {
    const stay = /^(?:keep|make|ask)\b.*\b(?:at it|stay|storm|on|work(?:ing)?)\b/.test(l) && !!hands(sim, w).length;
    if (stay || /^(?:leave it to the storm|leave it|send (?:them|everybody|everyone) home|let (?:them|everybody|everyone) go(?: home)?)$/.test(l)) {
      f(sim)[key(w, 'storm')] = `${today(sim) + 1}|${stay ? 'stay' : 'home'}`;
      return sim.say(R_.words[stay ? 'stormStays' : hands(sim, w).length ? 'stormGoes' : 'stormLeft']), true;
    }
  }
  const go = /^(?:let|send|tell|keep|ask|make)\s+(\w+)\b.*?\b(home|go|here|stay)\b/.exec(l);
  const h = go && torn(sim, w);
  if (h && nameOf(sim, h.who).toLowerCase() === go[1]) {
    const stay = go[2] === 'here' || go[2] === 'stay';
    f(sim)[key(w, 'let')] = `${f(sim)[key(w, 'let')] ?? ''}${h.who}:${stay ? 'stay' : 'go'},`;
    return sim.say(R_.words[stay ? 'tornStays' : 'tornGoes'].replaceAll('%w', nameOf(sim, h.who))), true;
  }
  const on = /^(?:send for|ask for|call for|fetch|ask|get|bring)\s+(\w+)(?:\s+(?:to (?:help|come|work)|for (?:help|the work)|here)\b.*)?$/.exec(l);
  if (on && askedTo(sim, w) && sendFor(sim, w, on[1])) return true;
  const away = /^(?:send|let)\s+(\w+)\s+(?:go )?(?:home|back|away)$/.exec(l);
  if (away && askedTo(sim, w) && sendFor(sim, w, away[1], true)) return true;
  if (/^(?:ask|send|call|look) (?:for|somebody|someone|people|round|around|neighbours|for (?:help|hands))\b.*$/.test(l) && whom(sim, w)) return true;
  if (l === 'that is enough hands') return sim.note(R_.words[askedTo(sim, w)?.length ? 'whoDone' : 'whoLeft'].replace('%n', () => listed(askedTo(sim, w)!.map((x) => nameOf(sim, x))))), true;
  return false;
}

/** Is there anything against working here just now? Says what. */
function stopped(sim: Sim, w: WorkDef): boolean {
  const no = busy(sim) ? sim.content.settle!.words.busy : FOUL.includes(skyNow(sim)) ? R_.words.foul : null;
  return no ? (sim.say(no), true) : false;
}

/** The player does their day of it; or goes on after dark, and does two, not so well. */
function work(sim: Sim, w: WorkDef, late = false): void {
  if (stopped(sim, w) || (unsettled(sim, w) && decide(sim, w))) return;
  const st = stageOf(sim, w);
  if (barred(sim, w)) return sim.say(st.why!);
  if (num(sim, key(w, 'work')) >= reach(sim, w)) return sim.say(say(sim, w, R_.words.short));
  const spent = num(sim, key(w, 'mine')) === today(sim);
  const flask = spent ? bracing(sim) : undefined;
  if (spent && (!flask || num(sim, key(w, 'again')) === today(sim))) return sim.say(R_.words[flask ? 'spent' : 'tired']);
  if (flask) sim.lose(flask), (f(sim)[key(w, 'again')] = today(sim));
  else f(sim)[key(w, 'mine')] = today(sim);
  const with_ = crew(sim, w).map((who) => nameOf(sim, who));
  sim.passTime(late ? 4400 : 1600);
  warm(sim, 20);
  gainSkill(sim, 'craft', late ? 18 : 12);
  if (late) f(sim)[key(w, 'rough')] = num(sim, key(w, 'rough')) + 1;
  const said = late ? turn(sim, 'raise.late', R_.words.late.split(' | ')) : `${flask ? `${R_.words.braced} ` : ''}${turn(sim, with_.length ? 'raise.with' : 'raise.alone', R_.words[with_.length ? 'with' : 'alone'].split(' | ')).replaceAll('%n', listed(with_))}`;
  if (put(sim, w, late ? 2 : 1)) told(sim, w, said);
  else sim.sound('take'), sim.say(`${said}\n\n${state(sim, w)}`), decide(sim, w);
  sim.muster();
}
/** A draught that would put another half day into somebody. */
const bracing = (sim: Sim): string | undefined => Object.keys(sim.p.inv).find((id) => sim.p.inv[id] > 0 && /^brew:(?!.*(?:sick|chill|still))(?:.*\+)?(?:mend|warm|wind)(?:\+|$)/.test(id));

/** What is carried that would do for it, and for which want. */
function useful(sim: Sim, w: WorkDef): { item: string; s: Stuff; each: number }[] {
  return lacks(sim, w).flatMap(([s]) => Object.entries(R_.stuff[s].of).filter(([id]) => (sim.p.inv[id] ?? 0) - (sim.onPerson(id) ? 1 : 0) > 0).map(([item, each]) => ({ item, s, each }))).sort((a, b) => a.each - b.each);
}
function give(sim: Sim, w: WorkDef, only?: string[]): void {
  if (stopped(sim, w)) return;
  const got: Record<string, number> = {};
  for (const { item, s, each } of useful(sim, w)) {
    if (only && !only.includes(item)) continue;
    while (num(sim, key(w, s)) < stageOf(sim, w).wants[s]! && (sim.p.inv[item] ?? 0) - (sim.onPerson(item) ? 1 : 0) > 0) {
      sim.lose(item);
      f(sim)[key(w, s)] = num(sim, key(w, s)) + each;
      got[item] = (got[item] ?? 0) + 1;
    }
  }
  if (!Object.keys(got).length) return sim.say(say(sim, w, lacks(sim, w).length ? R_.words.nothing : R_.words.enough));
  sim.sound('take');
  sim.say(`${R_.words.put.replace('%s', listed(Object.entries(got).map(([id, n]) => sim.named(id, n, true))))} ${lacks(sim, w).length ? say(sim, w, R_.words.still) : R_.words.all}`);
}

/** A trunk felled, or stone got out of the ground. */
function dig(sim: Sim, w: WorkDef, n = 1): void {
  if (stopped(sim, w)) return;
  if (!lacks(sim, w).some(([s]) => s === 'stone')) return sim.say(R_.words.noStone);
  if (!diggable(sim, w)) return sim.say(R_.words.noPick);
  // With bare hands there is only what lies loose, and in a day no more than one of those can be shifted.
  if (!pick(sim)) f(sim)[key(w, 'loose')] = today(sim);
  sim.passTime(1000);
  warm(sim, 10);
  f(sim)[key(w, 'stone')] = num(sim, key(w, 'stone')) + n;
  sim.sound('take');
  gainSkill(sim, 'craft', 3);
  sim.say(`${turn(sim, 'raise.dig', R_.words.dig.split(' | '))} ${lacks(sim, w).length ? say(sim, w, R_.words.still) : R_.words.all}`);
  sim.muster();
}
const pick = (sim: Sim): boolean => !!sim.p.inv[R_.pick];
const diggable = (sim: Sim, w: WorkDef): boolean => pick(sim) || num(sim, key(w, 'loose')) !== today(sim);
const axe = (sim: Sim): boolean => !!sim.p.inv.hatchet;
/** Is there anywhere a trunk is wanted? */
const timber = (sim: Sim): WorkDef | undefined => {
  const here = workAt(sim.state.room);
  return [here, ...R_.works].find((w) => w && open(sim, w) && lacks(sim, w).some(([s]) => s === 'timber'));
};
/** Is there room for another trunk with what is being carried? */
const shoulders = (sim: Sim): boolean => sim.load() + R_.trunk.weight <= sim.limit();
function fell(sim: Sim): boolean {
  const w = timber(sim);
  if (!w) return false;
  if (!pineHere(sim)) return w.room === sim.state.room ? (sim.say(R_.words.noTrees), true) : false;
  if (stopped(sim, w)) return true;
  if (!axe(sim)) return sim.say(R_.words.noAxe), true;
  const here = w.room === sim.state.room;
  if (!here && !shoulders(sim)) return sim.say(R_.words.noRoom), true;
  fellPine(sim);
  sim.passTime(1000);
  warm(sim, 10);
  gainSkill(sim, 'craft', 3);
  if (here) f(sim)[key(w, 'timber')] = num(sim, key(w, 'timber')) + 1;
  else sim.give(R_.trunk.item);
  sim.sound('take');
  sim.say(`${turn(sim, 'raise.fell', R_.words.fell.split(' | '))} ${say(sim, w, here ? (lacks(sim, w).length ? R_.words.still : R_.words.all) : R_.words.haul)}`);
  sim.muster();
  return true;
}

const meals = (sim: Sim): [string, number][] => Object.entries(sim.content.country!.needs.larder.goods!).filter(([id]) => (sim.p.inv[id] ?? 0) > 0).sort((a, b) => a[1] - b[1]);
/** Something in the pot for whoever comes in the morning: they do twice as much on it. */
function feed(sim: Sim, w: WorkDef): void {
  if (stopped(sim, w)) return;
  if (num(sim, key(w, 'fed')) > today(sim)) return sim.say(R_.words.fedAlready);
  if (meals(sim).reduce((n, [id, each]) => n + each * sim.p.inv[id], 0) < 2) return sim.say(R_.words.noFood);
  const got: string[] = [];
  let n = 0;
  for (const [id, each] of meals(sim)) {
    const k = Math.min(sim.p.inv[id]!, Math.ceil((2 - n) / each));
    if (k > 0) sim.lose(id, k), (n += k * each), got.push(sim.named(id, k));
  }
  f(sim)[key(w, 'fed')] = today(sim) + 1;
  sim.sound('take');
  sim.say(R_.words.feed.replace('%s', listed(got)));
}

function rope(sim: Sim, w: WorkDef): void {
  if (stopped(sim, w)) return;
  const st = stageOf(sim, w);
  if (!st.risk) return sim.say(R_.words.noRisk);
  if (f(sim)[key(w, 'fast')]) return sim.say(R_.words.fastAlready);
  const hide = Object.keys(R_.stuff.hide.of).filter((id) => (sim.p.inv[id] ?? 0) - (sim.onPerson(id) ? 1 : 0) > 0)[0];
  if (!hide) return sim.say(R_.words.noRope);
  sim.lose(hide);
  f(sim)[key(w, 'fast')] = true;
  sim.sound('take');
  sim.say(R_.words.fast.replace('%s', sim.named(hide, 1)));
}

/** A word or a spell said over it. */
function spoken(sim: Sim, w: WorkDef, word: string): boolean {
  const st = stageOf(sim, w);
  const text = st.words?.[word];
  const spell = !SPOKEN.includes(word) && sim.content.spells[word];
  if (spell ? !sim.p.spells.includes(word) || sim.p.mp < spell.cost : !sim.p.words.includes(`word:${word}`)) return false;
  if (word === 'orun' && !f(sim)[key(w, 'orun')] && all(sim, w.after)) return showed(sim, w), true;
  if (busy(sim)) return false;
  if (unsettled(sim, w) && (text || word === 'veth')) return decide(sim, w);
  if (text && !f(sim)[key(w, 'word')]) {
    if (num(sim, key(w, 'work')) >= reach(sim, w)) return sim.say(say(sim, w, `${R_.words.wasted} ${R_.words.short}`)), true;
    if (spell) sim.p.mp -= spell.cost;
    f(sim)[key(w, 'word')] = word;
    practiseOnce(sim, `raise.${w.id}.${word}`, 'lore', 12);
    if (put(sim, w, 2)) told(sim, w, text);
    else sim.sound('take'), sim.say(`${text}\n\n${state(sim, w)}`);
    return true;
  }
  // Stone will come apart for VETH, once in a day.
  if (word === 'veth' && num(sim, key(w, 'veth')) !== today(sim) && lacks(sim, w).some(([s]) => s === 'stone')) {
    f(sim)[key(w, 'veth')] = today(sim);
    f(sim)[key(w, 'stone')] = num(sim, key(w, 'stone')) + 2;
    sim.sound('take');
    sim.say(`${R_.words.veth} ${lacks(sim, w).length ? say(sim, w, R_.words.still) : R_.words.all}`);
    return true;
  }
  return false;
}
function showed(sim: Sim, w: WorkDef): void {
  f(sim)[key(w, 'orun')] = true;
  sim.say(`${w.orun}${built(sim, w) ? '' : `\n\n${R_.words.orun}`}`);
}

function take(sim: Sim, w: WorkDef): void {
  if (sim.kept(w.room)) return sim.say(R_.words.kept);
  if (stopped(sim, w)) return;
  f(sim)[key(w)] = today(sim);
  f(sim)[`goal.${w.id}`] = w.room;
  f(sim)[key(w, 'asked')] = '';
  sim.sound('quest');
  sim.say(`${w.taken}\n\n${R_.words.who.split(' | ')[near(sim, w).length ? 0 : 1].replace('%n', listed(near(sim, w).slice(0, 3).map((h) => nameOf(sim, h.who))))}`);
  decide(sim, w);
}

/** The work a cart would go to from Hollowmere: the last taken up that wants anything a cart can bring. */
const cartFor = (sim: Sim): WorkDef | undefined => R_.works.filter((w) => open(sim, w) && !unsettled(sim, w) && lacks(sim, w).length && num(sim, key(w, 'sent')) < today(sim)).sort((a, b) => num(sim, key(b)) - num(sim, key(a)))[0];
/** What a cart would bring: of the two things most wanted, three of each at most. It is paid for by the piece. */
const cartload = (sim: Sim, w: WorkDef): [Stuff, number][] => lacks(sim, w).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([s, n]) => [s, Math.min(3, Math.ceil(n))]);
const pieces = (sim: Sim, w: WorkDef): number => cartload(sim, w).reduce((k, [, n]) => k + n, 0);
/** Why no cart goes: nobody can say what it should bring until it is settled how the thing is to be done. */
function noCart(sim: Sim): boolean {
  const going = R_.works.filter((w) => open(sim, w));
  if (!going.length) return false;
  const w = going.find((x) => unsettled(sim, x));
  return sim.say(w ? R_.words.cartWhat.replace('%s', w.name) : R_.words.noCart), true;
}
function cart(sim: Sim): boolean {
  const w = cartFor(sim);
  if (!w) return false;
  const cost = R_.cart * pieces(sim, w);
  if (sim.p.gold < cost) return sim.say(R_.words.noSilver.replace('%s', String(cost))), true;
  sim.p.gold -= cost;
  f(sim)[key(w, 'sent')] = today(sim);
  sim.sound('take');
  sim.say(say(sim, w, R_.words.cart));
  return true;
}

// ---------------------------------------------------------------------------------------------
// Finished

/** Is a work finished, whole, and at a time of year when it does anything; and used in this way (if it matters which)? */
export function up(sim: Sim, id: string, how?: number): boolean {
  const w = workOf(id);
  return built(sim, w) && !f(sim)[key(w, 'down')] && !w.idle?.in.includes(season(sim)) && (id !== 'beacon' || num(sim, 'raise.beacon.wood') > 0) && (how === undefined || num(sim, key(w, 'how')) === how);
}
const within = (sim: Sim, id: string, to: [number, number] | null, n: number): boolean => !!to && Math.max(Math.abs(to[0] - at(workOf(id), sim.content)[0]), Math.abs(to[1] - at(workOf(id), sim.content)[1])) <= n;

/** What has been chosen of a work that is finished and in use. */
const inUse = (sim: Sim, id: string): WayDef[] => (up(sim, id) ? chosen(sim, workOf(id)) : []);
/** How far off the beacon is seen. */
const seenFrom = (sim: Sim): number => 4 + chosen(sim, workOf('beacon')).reduce((n, x) => n + (x.reach ?? 0), 0);
/** How many more come to live out here in a summer, for somewhere to stop on the way; and does an open gate keep a house awake? */
export const comers = (sim: Sim): number => R_.works.flatMap((w) => inUse(sim, w.id)).reduce((n, x) => n + (x.comers ?? 0), 0);
export const fretful = (sim: Sim, h: Hold): boolean => R_.works.some((w) => inUse(sim, w.id).some((x) => x.frets && within(sim, w.id, h.at, x.frets)));

/** Is the beacon burning at this moment? */
export const alight = (sim: Sim): boolean => up(sim, 'beacon') && !(skyNow(sim) === 'fog' && chosen(sim, workOf('beacon')).some((x) => x.slow)) && (FOUL.includes(skyNow(sim)) || skyNow(sim) === 'fog' || (up(sim, 'beacon', 0) && sim.daylight() <= 0.35));
/** Nothing that walks by night comes where its light falls, unless the player has been sent there after it. */
export const litUp = (sim: Sim, room: string): boolean =>
  yearNow(sim) !== null && alight(sim) && within(sim, 'beacon', parseWild(room), 2) && !Object.entries(f(sim)).some(([k, v]) => v === room && k.startsWith('goal.'));

/** What a place is spared, because of what has been built. */
export function spared(sim: Sim, h: Hold, need: string): boolean {
  if (R_.works.some((w) => inUse(sim, w.id).some((x) => x.spares?.some(([n, far]) => n === need && within(sim, w.id, h.at, far))))) return true;
  // Whoever was sent home before a storm was there to hold the roof on.
  if (['roof', 'snow', 'chill'].includes(need) && R_.works.some((w) => f(sim)[key(w, 'storm')] === `${today(sim) + 1}|home` && hands(sim, w).some((x) => x.id === h.id))) return true;
  if (need === 'late') return up(sim, 'bridge') && h.at[1] >= 2;
  if (need === 'larder') return false;
  if (within(sim, 'beacon', h.at, seenFrom(sim)) && up(sim, 'beacon') && (need === 'dark' || (['wolves', 'nerves'].includes(need) && up(sim, 'beacon', 0)))) return true;
  return need === 'wolves' && up(sim, 'drove') && !wayAt(sim, workOf('drove'), 0) && within(sim, 'drove', h.at, 4);
}
/** Does what this place sends down get there, after a night like that? */
export const crosses = (sim: Sim, id: string): boolean => up(sim, 'bridge') && (parseWild(id)?.[1] ?? 0) >= 2;

function use(sim: Sim, w: WorkDef, how: number): void {
  if (busy(sim)) return sim.say(sim.content.settle!.words.busy);
  f(sim)[key(w, 'how')] = how;
  f(sim)[key(w, 'chose')] = true;
  sim.sound('take');
  sim.say(w.ways[how].did);
}
const fuel = (sim: Sim): string => sim.content.cold?.fuel ?? 'firewood';
function mend(sim: Sim, w: WorkDef, spell = false): void {
  if (stopped(sim, w)) return;
  if (!spell && !(sim.p.inv[fuel(sim)] ?? 0)) return sim.say(R_.words.noWood);
  if (spell) sim.p.mp -= sim.content.spells.mend.cost;
  else sim.lose(fuel(sim)), sim.passTime(1200), gainSkill(sim, 'craft', 10);
  delete f(sim)[key(w, 'down')];
  sim.sound('take');
  sim.say(spell ? w.down.mend : w.down.did);
}
function stoke(sim: Sim, w: WorkDef): void {
  const have = sim.p.inv[fuel(sim)] ?? 0;
  const room = 9 - Math.ceil(num(sim, key(w, 'wood')));
  if (!have || room < 1) return sim.say(R_.words[have ? 'stackFull' : 'noWood']);
  const n = Math.min(have, room);
  sim.lose(fuel(sim), n);
  f(sim)[key(w, 'wood')] = num(sim, key(w, 'wood')) + n;
  sim.sound('take');
  sim.say(R_.words.stack.replace('%n', count(Math.floor(num(sim, key(w, 'wood'))))));
}
function box(sim: Sim, w: WorkDef): void {
  const n = Math.floor(num(sim, key(w, 'box')));
  if (!n) return sim.say(R_.words.boxEmpty);
  f(sim)[key(w, 'box')] = 0;
  sim.p.gold += n;
  sim.sound('take');
  sim.say(R_.words.box.replace('%n', count(n)));
}

// ---------------------------------------------------------------------------------------------
// A morning

export function raiseDawn(sim: Sim, d: number, list: Hold[], night: SkyKind[], s: Season, turned: boolean): void {
  const foul = foulNight(night);
  const used = new Set<string>();
  const free = (h: Hold, w?: WorkDef): boolean => (!needOf(sim, h.id) || (!!w && told_(sim, w).some(([who, how]) => who === h.who && how === 'stay'))) && !used.has(h.who) && h.id !== sim.state.room;
  for (const w of R_.works) {
    if (!open(sim, w) || sim.kept(w.room)) continue;
    delete f(sim)[key(w, 'crew')];
    const st = stageOf(sim, w);
    const pals = near(sim, w, list);
    const come = hands(sim, w, list);
    // What was settled for the storm: they held on to it, and one of them has a roof to see to; or they were at home, to see to their own.
    if (f(sim)[key(w, 'storm')] === `${d}|stay` && foul) {
      f(sim)[key(w, 'fast')] = true;
      const h = come.find((x) => !needOf(sim, x.id));
      if (h) begin(sim, h, houseOf(sim.content, h.id) ? 'roof' : 'chill', d), news(sim, 'raise.kept', { id: w.room }, d, h.who);
    }
    // Whoever was let go has put their own house right, and is back tomorrow.
    for (const [who, how] of told_(sim, w)) {
      const h = list.find((x) => x.who === who);
      if (how !== 'go' || !h) continue;
      if (needOf(sim, h.id)) mended(sim, h, d), news(sim, 'raise.went', { id: w.room }, d, who);
      used.add(who);
    }
    if (f(sim)[key(w, 'let')]) f(sim)[key(w, 'let')] = told_(sim, w).filter(([, how]) => how === 'stay').map((x) => `${x.join(':')},`).join('');
    // What was paid for in Hollowmere comes, whatever sort of night it has been.
    if (num(sim, key(w, 'sent')) === d - 1) for (const [s2, n] of cartload(sim, w)) f(sim)[key(w, s2)] = num(sim, key(w, s2)) + n;
    // What was loose goes the once; what is left has shown that it holds.
    if (st.risk && foul && num(sim, key(w, 'work')) && !f(sim)[key(w, 'fast')] && !f(sim)[key(w, 'lost')]) {
      f(sim)[key(w, 'lost')] = true;
      f(sim)[key(w, 'work')] = Math.max(0, num(sim, key(w, 'work')) - 2);
      news(sim, `raise.${num(sim, key(w, 'at'))}.slip`, { id: w.room }, d);
    }
    if (foul || unsettled(sim, w)) continue;
    // Whoever makes anything it wants sends some, every other day.
    const asked = askedTo(sim, w);
    for (const h of pals) {
      const s2 = R_.sends[h.trade];
      // (Those who are here themselves are not at home making it.)
      if (s2 && !asked?.includes(h.who) && !needOf(sim, h.id) && (d + tally(h.id)) % 2 && lacks(sim, w).some(([x]) => x === s2)) f(sim)[key(w, s2)] = num(sim, key(w, s2)) + 1;
    }
    if (st.not?.includes(s) || w.room === sim.state.room) continue;
    const spare = reach(sim, w) - num(sim, key(w, 'work'));
    const fed = num(sim, key(w, 'fed')) === d ? 2 : 1;
    const who = (asked ? come : pals).filter((h) => free(h, w)).slice(0, Math.min(MOST, Math.ceil(spare / fed)));
    if (!who.length) continue;
    for (const h of who) used.add(h.who);
    f(sim)[key(w, 'crew')] = `${d}|${who.map((h) => h.who).join(',')}`;
    f(sim)[key(w, 'new')] = d;
    const n = num(sim, key(w, 'at'));
    if (!put(sim, w, who.reduce((k, h) => k + (asked ? worth(sim, w, h) : 1), 0) * fed)) continue;
    f(sim)[key(w, 'tell')] = n;
    news(sim, built(sim, w) ? 'raise.done' : `raise.${n}.stage`, { id: w.room }, d, who[0].who);
  }

  const some_ = (good: Good, n: number): void => supplied(sim, good, n);
  // The beasts come through in the autumn, down off the tops, and are sold, or are wintered where there is a byre.
  const nth = yearNow(sim)!.n + 1;
  if (s === 'autumn' && up(sim, 'drove') && num(sim, 'raise.drove.came') !== nth) {
    f(sim)['raise.drove.came'] = nth;
    const n = (f(sim)['raise.drove.years'] = num(sim, 'raise.drove.years') + 1);
    news(sim, 'raise.drove', { id: workOf('drove').room }, d);
    if (up(sim, 'drove', 0)) (f(sim)['raise.drove.box'] = num(sim, 'raise.drove.box') + 14 + Math.min(n, 4) + chosen(sim, workOf('drove')).reduce((k, x) => k + (x.silver ?? 0), 0)), some_('food', 3), some_('hide', 3);
  }
  for (const w of R_.works) {
    // What was decided about it, for good or ill.
    for (const x of chosen(sim, w)) for (const [good, n] of built(sim, w) ? (up(sim, w.id) && x.stores) || [] : (begun(sim, w) && x.meanwhile) || []) some_(good, n);
    if (open(sim, w)) for (const [good, n] of wayAt(sim, w, num(sim, key(w, 'at')))?.meanwhile ?? []) some_(good, n);
    if (!built(sim, w)) continue;
    const hard = chosen(sim, w).sort((a, b) => (b.tough ?? 0) - (a.tough ?? 0));
    const roll = mix(d, tally(w.id), 61) % 12;
    const at_ = 4 - Math.round(hard.reduce((n, x) => n + (x.tough ?? 0), 0) - num(sim, key(w, 'rough')) / 2);
    const down = num(sim, key(w, 'down'));
    const by = down && d - down >= 3 && !foul ? near(sim, w, list).find((h) => !needOf(sim, h.id)) : undefined;
    if (by) {
      delete f(sim)[key(w, 'down')];
      news(sim, 'raise.by', { id: w.room }, d, by.who);
    } else if (!down && foul && !w.idle?.in.includes(s) && d - num(sim, key(w, 'last')) > 9 && roll >= at_) {
      // A night that would have had it, if it had been built any other way.
      if (roll < 4 && hard[0]?.held) f(sim)[key(w, 'last')] = d, news(sim, 'raise.held', { id: w.room }, d);
    } else if (!down && foul && !w.idle?.in.includes(s) && d - num(sim, key(w, 'last')) > 9) {
      f(sim)[key(w, 'down')] = f(sim)[key(w, 'last')] = d;
      news(sim, 'raise.down', { id: w.room }, d);
    }
  }
  if (built(sim, workOf('beacon'))) {
    const ways = chosen(sim, workOf('beacon'));
    const burns = (num(sim, 'raise.beacon.how') ? (foul || night.includes('fog') ? 1 : 0) : 1) * (ways.some((x) => x.slow) ? 0.5 : 1);
    const brings = foul || ways.some((x) => x.alone) ? 0 : ways.reduce((n, x) => n + (x.wood ?? 0), 0) + list.filter((h) => ['woodcutter', 'burner'].includes(h.trade) && within(sim, 'beacon', h.at, 6)).length * 0.4;
    const was = num(sim, 'raise.beacon.wood');
    const now = Math.max(0, Math.min(9, was + brings - (f(sim)['raise.beacon.down'] ? 0 : burns)));
    f(sim)['raise.beacon.wood'] = Math.round(now * 10) / 10;
    if (now < 0.05 && was >= 0.05) f(sim)['raise.beacon.wood'] = 0, news(sim, 'raise.out', { id: workOf('beacon').room }, d);
  }
  if (up(sim, 'bridge', 0)) some_('food', 0.15), some_('hide', 0.1);
  if (up(sim, 'bridge', 1)) f(sim)['raise.bridge.box'] = Math.min(12, num(sim, 'raise.bridge.box') + 1);
  if (up(sim, 'mill', 0)) some_('food', 0.5);
  if (built(sim, workOf('mill')) && num(sim, 'raise.mill.how') === 1 && turned && s === 'winter') larders(sim, 'mill', 7);
  if (turned && s === 'winter' && up(sim, 'drove', 1)) larders(sim, 'drove', 6);

  grows(sim, d, list);
  if (num(sim, 'valley.size') > 1 && d % 5 === 0 && !foul && stocked(sim, 'food') !== 'low') {
    const come = list.filter((h) => h.settled && free(h)).sort((a, b) => mix(tally(a.id), d, 5) - mix(tally(b.id), d, 5)).slice(0, 3);
    if (come.length) f(sim)['valley.market'] = `${d}|${come.map((h) => h.who).join(',')}`;
  }
}
/** Enough put by, in each house within reach, to last them the winter. */
function larders(sim: Sim, id: string, n: number): void {
  for (const p of lived(sim)) if (within(sim, id, [p.x, p.y], n)) f(sim)[`back.${p.id}.laid.food`] = sim.content.settle!.laid.food;
}

/** Those who have come in with something to sell, on a market day, until the afternoon. */
export function traders(sim: Sim): string[] {
  const [day, who] = String(f(sim)['valley.market'] ?? '').split('|');
  const hour = (sim.state.tick / DAY + 0.12) % 1;
  return who && Number(day) === today(sim) && hour > 0.06 && hour < 0.52 ? who.split(',') : [];
}
export const marketDay = (sim: Sim): boolean => traders(sim).length > 0;

/** How far the country has come back: a house for one, a house with company in it a little more, and a work for two while it is of any use. */
function size(sim: Sim, list: Hold[]): number {
  const houses = list.filter((h) => h.settled);
  return houses.length + houses.filter((h) => num(sim, `back.${h.id}.grown`)).length * 0.25 + R_.works.filter((w) => built(sim, w) && !f(sim)[key(w, 'down')]).length * 2;
}
/** A step up or down, and only told of when it is clear of the last. */
function grows(sim: Sim, d: number, list: Hold[]): void {
  const n = size(sim, list);
  const was = num(sim, 'valley.size');
  const { at: steps } = R_.size;
  const is = n >= (steps[was] ?? Infinity) ? was + 1 : was && n < steps[was - 1] - 1 ? was - 1 : was;
  if (is === was) return;
  f(sim)['valley.size'] = is;
  news(sim, is > was ? `size.${was}.up` : `size.${is}.down`, { id: 'valley' }, d);
}
/** Every fire there is to be seen from the ledge: Hollowmere's eleven, and one for each house beyond it. */
export const smokes = (sim: Sim): number => 11 + holds(sim).length;

// ---------------------------------------------------------------------------------------------
// Telling

/** A thing that has happened to one of these, for whoever passes news on. */
export function raiseNews(sim: Sim, kind: string, id: string, who: string): string | null {
  const [, a, b] = kind.split('.');
  if (id === 'valley') return R_.size[b as 'up' | 'down'][Number(a)] ?? null;
  const w = workAt(id);
  if (!w) return null;
  const text = b === 'slip' ? w.stages[Number(a)].risk! : b === 'stage' ? R_.words.newsStage.replace('%s', w.stages[Number(a)].name.toLowerCase()) : a === 'done' ? turn(sim, `told.${w.id}`, w.told) : a === 'down' ? w.down.told : a === 'by' ? w.down.by : a === 'held' ? chosen(sim, w).sort((x, y) => (y.tough ?? 0) - (x.tough ?? 0))[0]?.held : a === 'kept' ? R_.words.newsKept : a === 'went' ? R_.words.newsWent : a === 'out' ? R_.words.newsOut : R_.words[num(sim, 'raise.drove.how') ? 'newsWinter' : 'newsDrove'];
  if (!text || (a === 'down' && !f(sim)[key(w, 'down')])) return null;
  return cap(text.replaceAll('%p', w.name).replaceAll('%w', who ? nameOf(sim, who) : ''));
}

/** What somebody has to say of the work nearest them: at it, once it is done, or that somebody ought to. */
export function speaks(sim: Sim, who: string): string | null {
  // How it has turned out, for whoever had an opinion of it, once it has been in use a day or two.
  for (const w of R_.works)
    if (up(sim, w.id))
      for (const [n, x] of chosen(sim, w).entries()) {
        const k = `later.${w.id}${n}.${who}`;
        if (x.later[who] && !f(sim)[k] && today(sim) - num(sim, key(w, 'over')) >= 2 + n) return (f(sim)[k] = true), x.later[who];
      }
  const s = R_.say[who];
  if (!s) return null;
  const w = workOf(s.of);
  const once = (k: string, text: string | undefined): string | null => (!text || f(sim)[`${k}.${who}`] ? null : ((f(sim)[`${k}.${who}`] = today(sim)), text));
  if (sim.state.room === w.room && crew(sim, w).includes(who)) return once('site', s.site);
  if (built(sim, w) && up(sim, w.id)) {
    const now = once('done', s.done);
    if (now) return now;
  }
  if (begun(sim, w) || built(sim, w) || num(sim, 'idea.day') === today(sim)) return null;
  const text = once('idea', s.idea);
  if (text) f(sim)['idea.day'] = today(sim);
  return text;
}

/** What somebody says of a work they are asked about, by name or standing at it: words of their own, if it is the one they had an eye to; or how it stands. */
export function raiseSays(sim: Sim, who: string, asked: string): string | null {
  const w = R_.works.find((x) => begun(sim, x) && (new RegExp(`\\b${x.id}\\b`).test(asked) || (sim.state.room === x.room && x.noun.test(asked))));
  if (!w) return null;
  const [own, here] = [R_.say[who]?.of === w.id ? R_.say[who] : null, crew(sim, w).includes(who) && sim.state.room === w.room];
  // What they would do, while it is there to be done.
  if (unsettled(sim, w)) return choiceAt(sim, w, num(sim, key(w, 'at')))!.ways.map((x) => x.for[who]).find(Boolean) ?? state(sim, w, 'theirs');
  if (!built(sim, w)) return (here && own?.site) || state(sim, w, here ? 'ours' : 'theirs');
  if (num(sim, key(w, 'down'))) return low(w.down.told);
  if (own && w.idle?.in.includes(season(sim)) !== true) return own.done;
  return R_.words[`is.${w.id}${w.idle?.in.includes(season(sim)) ? '.idle' : ''}`];
}

/** What is to be seen here of it. */
export function raiseLook(sim: Sim, id: string): string {
  if (!yearNow(sim)) return '';
  const w = workAt(id);
  const out: string[] = [];
  if (w && !begun(sim, w)) out.push(w.hint);
  else if (w && !built(sim, w)) {
    out.push(unsettled(sim, w) ? `${stageOf(sim, w).look} ${R_.words.yours}` : stageOf(sim, w).look);
    if (threatened(sim, w)) out.push(R_.words.storm);
    const who = crew(sim, w).map((x) => nameOf(sim, x));
    if (who.length) out.push(R_.words[who.length > 1 ? 'atMany' : 'atOne'].replace('%n', listed(who)));
  } else if (w) out.push(f(sim)[key(w, 'down')] ? w.down.look : `${[w.look, ...chosen(sim, w).map((x) => x.look)].filter(Boolean).join(' ')} ${w.idle?.in.includes(season(sim)) ? w.idle.look : w.ways[num(sim, key(w, 'how'))].look}`, ...(w.id === 'beacon' && !num(sim, key(w, 'wood')) ? [R_.words.dark] : []), ...(w.id === 'drove' && num(sim, 'raise.drove.years') ? [R_.words.strokes.replace('%n', count(num(sim, 'raise.drove.years')))] : []));
  if (id === 'village') out.push(...R_.size.look.slice(0, num(sim, 'valley.size')).filter((t, k) => t && (k !== 1 || marketDay(sim))).map((t) => t.replace('%n', count(holds(sim).length))));
  const far = glow(sim, id);
  if (far) out.push(R_.words.glow.replace('%w', far.way));
  return out.join(' ');
}
/** The beacon, seen from a few ridges off: which way it is. */
function glow(sim: Sim, id: string): { way: string; x: number } | null {
  const c = parseWild(id);
  const b = at(workOf('beacon'), sim.content);
  // It stands behind whoever has gone past it to the north, who cannot be looking at it.
  if (!c || !alight(sim) || roomOf(sim.content, id)?.scene.kind !== 'outdoor' || c[1] <= b[1] || !within(sim, 'beacon', c, seenFrom(sim))) return null;
  const dx = b[0] - c[0];
  return { way: `north${dx ? (dx > 0 ? '-east' : '-west') : ''}`, x: 160 + Math.max(-130, Math.min(130, dx * 45)) };
}
export const retell = (sim: Sim, text: string): string => {
  const w = workAt(sim.state.room);
  return w?.retell && yearNow(sim) && built(sim, w) ? w.retell.reduce((t, [a, b]) => t.replace(a, b), text) : text;
};

/** What the player has built that will be there after them, for the journal. */
export const raiseJournal = (sim: Sim): string[] => R_.works.filter((w) => built(sim, w)).map((w) => R_.words[f(sim)[key(w, 'down')] ? 'journalDown' : 'journal'].replace('%n', w.name));

export const raiseChores = (sim: Sim): Chore[] => R_.works.filter((w) => open(sim, w)).map((w) => ({ id: `raise:${w.id}`, name: w.title, text: state(sim, w), at: w.room }));

/** Coming into a place: what was finished there while nobody was looking. */
export function raiseArrived(sim: Sim): void {
  if (sim.state.room === 'village' && marketDay(sim)) f(sim)['market.seen'] = true;
  const w = workAt(sim.state.room);
  if (!w) return;
  if (built(sim, w)) return f(sim)[key(w, 'seen')] ? undefined : told(sim, w);
  if (f(sim)[key(w, 'tell')] !== undefined) {
    delete f(sim)[key(w, 'tell')];
    sim.note(`${stageAt(sim, w, num(sim, key(w, 'at')) - 1).done}${unsettled(sim, w) ? ` ${R_.words.yours}` : ''}`);
  } else if (threatened(sim, w)) sim.note(R_.words.storm);
  else if (torn(sim, w)) sim.note(R_.words.tornNote.replace('%w', nameOf(sim, torn(sim, w)!.who)));
}
/** For somebody taking the game up again: where there has been anything done since. */
export function raiseBack(sim: Sim): string {
  const now = R_.works.filter((w) => begun(sim, w) && num(sim, key(w, 'new')) === today(sim) && !f(sim)[key(w, 'seen')]);
  return now.length ? ` ${R_.words.back.replace('%p', listed(now.map((w) => w.name)))}` : '';
}
export const awayWords = (sim: Sim, who: string): string | null => {
  const to = awayAt(sim, who);
  return to && R_.words.away.replace('%w', nameOf(sim, who)).replace('%p', to === 'village' ? 'the market in Hollowmere' : workAt(to)!.name);
};

// ---------------------------------------------------------------------------------------------
// The words and the buttons for it

export function raiseLine(sim: Sim, l: string): boolean {
  if (!yearNow(sim)) return false;
  const w = workAt(sim.state.room);
  // (Which of two ways, before anything else: "cut new trunks" is one of them.)
  if (w && unsettled(sim, w) && answered(sim, w, l)) return true;
  if (/^(?:fell|cut down|chop down|chop|cut|take down)\b.*\b(?:trees?|pines?|trunks?|timber|birch(?:es)?|beams?)$/.test(l) && fell(sim)) return true;
  if (sim.state.room === 'village' && /^(?:order|send(?: for| up)?|pay for|hire|buy)\b.*\b(?:cart|cartload|timber|stone|stuff|materials)\b/.test(l)) return cart(sim) || noCart(sim);
  // A trunk in the pack is a "tree" to the rest of the game, like one that is standing.
  const trunk = (sim.p.inv[R_.trunk.item] ?? 0) > 0 && /\b(?:trunks?|timber|logs?)\b/.test(l);
  if (trunk && /^(?:look(?: at)?|l|x|examine|inspect|check)\b/.test(l)) return sim.say(R_.trunk.look), true;
  if (trunk && /^(?:drop|put|leave|lay|throw|give|add|use|set)\b/.test(l) && !(w && open(sim, w))) {
    if (timber(sim)) return sim.say(R_.trunk.keep), true;
    sim.lose(R_.trunk.item);
    return sim.say(R_.trunk.laid), true;
  }
  if (!w) return false;
  // (A spell has to be cast, or be the whole of what is said: "mend the wheel" is done by hand.)
  const word = /^(?:(?:say|speak|shout|whisper|cast|use) )?(veth|sol|iska|orun)\b(?: .*)?$/.exec(l)?.[1] ?? /^(?:cast (mend|frost|flame|light)\b.*|(mend|frost|flame|light))$/.exec(l)?.slice(1).find(Boolean);
  if (word) {
    if (word === 'orun' && !begun(sim, w) && !f(sim)[key(w, 'orun')] && all(sim, w.after) && sim.p.words.includes('word:orun')) return showed(sim, w), true;
    if (word === 'mend' && f(sim)[key(w, 'down')] && sim.p.spells.includes('mend') && sim.p.mp >= sim.content.spells.mend.cost) return mend(sim, w, true), true;
    return open(sim, w) && spoken(sim, w, word);
  }
  if (!begun(sim, w)) return w.like.test(l) || /^(?:what could (?:be built|i build|stand) here|build(?: something| here| it)?|take it up)$/.test(l) ? (take(sim, w), true) : false;
  const looks = /^(?:look(?: at)?|l|x|examine|inspect|check|read)(?: the| at the)? ([a-z ]+)$/.exec(l)?.[1];
  if (built(sim, w)) {
    if (looks && w.noun.test(looks)) return sim.say(raiseLook(sim, w.room)), true;
    // Whoever builds a thing may put their own mark on it.
    const marked = /\b(?:hand|hand ?print|mark|name|initials?|letters?)\b/;
    if (w.mark && /^(?:touch|feel|put|lay)\b.*\bhand (?:on|in|into|against|over)\b.*\b(?:hand|mark|carving)\b|^touch (?:the )?(?:hand|mark|carving)$/.test(l)) return sim.say(R_.words.handOn), true;
    if (/^(?:carve|cut|scratch|chisel|sign|put|leave|write|engrave)\b/.test(l) && marked.test(l) && !/\bbox\b/.test(l)) {
      const again = f(sim)[key(w, 'mark')];
      f(sim)[key(w, 'mark')] = true;
      if (!again) sim.sound('chisel');
      return sim.say(R_.words[again ? 'markedAlready' : 'marks'].replace('%m', w.mark ? ` ${w.mark.yours}` : '')), true;
    }
    if (looks && marked.test(looks) && (w.mark || f(sim)[key(w, 'mark')])) return sim.say([w.mark?.theirs, f(sim)[key(w, 'mark')] && R_.words.mark].filter(Boolean).join(' ')), true;
    if (w.over?.like.test(l)) return f(sim)[key(w, 'down')] || sim.note(w.over.say), command(sim, 'north', true), true;
    const way = w.ways.findIndex((x) => x.like.test(l));
    if (way >= 0) return use(sim, w, way), true;
    if (f(sim)[key(w, 'down')] && (l === w.down.say || (/^(?:mend|fix|repair|clear|free|build|put back)\b/.test(l) && (w.noun.test(l) || /\bit$/.test(l))))) return mend(sim, w), true;
    if (!f(sim)[key(w, 'down')] && (w.like.test(l) || (/^(?:work|labou?r|help|lend a hand|do a day|carry on)\b/.test(l) && (w.noun.test(l) || !/\b(?:with|the|him|her|them)\b/.test(l))))) return sim.say(R_.words.stands), true;
    if (w.id === 'beacon' && /^(?:stack|put|bring|give|add|feed|fill|stoke|carry)\b.*\b(?:wood|firewood|logs?|beacon|fire|stack)\b/.test(l)) return stoke(sim, w), true;
    if ((f(sim)[key(w, 'box')] !== undefined || (w.id === 'bridge' && num(sim, key(w, 'how')))) && /^(?:take|empty|open|collect|get|count)\b.*\b(?:toll|box|silver|money|share)\b/.test(l)) return box(sim, w), true;
    return false;
  }
  if (looks && (w.noun.test(looks) || /^(?:work|works|stage|stuff|pile|stones?|timber)$/.test(looks))) return sim.say(`${stageOf(sim, w).look} ${state(sim, w)}`), true;
  if (answered(sim, w, l)) return true;
  if (/^(?:decide|settle|choose)\b/.test(l)) return decide(sim, w) || (sim.say(`${R_.words.settledAll} ${state(sim, w)}`), true);
  if (/^(?:press on|work (?:on )?(?:into|through|after|till|until)|keep going|stay late)\b/.test(l)) return work(sim, w, true), true;
  if (/^what(?:'s|s| is| does| do)?\b.*\b(?:need|needs|want|wants|left|to be done|missing)\b/.test(l)) return sim.say(state(sim, w)), true;
  if (/^(?:give up|abandon|leave off|stop)\b.*/.test(l) && (/^(?:give up|stop)$/.test(l) || w.noun.test(l) || /\b(?:work|building|it)$/.test(l))) return sim.say(R_.words.keepsStill), true;
  if (/^(?:rope|tie|lash|make|bind|secure|peg)\b.*\b(?:down|fast|up|works?|it)\b/.test(l)) return rope(sim, w), true;
  if (/^(?:feed|cook for|put)\b.*\b(?:them|pot|crew|people|workers|everybody)\b/.test(l)) return feed(sim, w), true;
  if (/^(?:dig|gather|quarry|get|fetch|find|break|split|collect|pick up|haul|lift|take|carry)\b.*\b(?:stones?|rocks?|rubble|boulders?)\b/.test(l)) return dig(sim, w), true;
  if (/^(?:put|give|add|bring|lay|leave|drop|use|unload|hand over|set)\b/.test(l)) {
    const nouns = sim.parser.nounsIn(l);
    const meant = useful(sim, w).filter(({ item }) => sim.content.items[item]?.nouns.some((n) => nouns.includes(n))).map((x) => x.item);
    if (trunk && useful(sim, w).some((x) => x.item === R_.trunk.item)) meant.push(R_.trunk.item);
    if (meant.length) return give(sim, w, meant), true;
    if (trunk) return sim.say(R_.words.enough), true;
    return /\b(?:what (?:i|you) have|stuff|everything|materials?|to it|to the work)\b/.test(l) ? (give(sim, w), true) : false;
  }
  if (/^(?:work|build|carry on|get on|go on|labou?r|help|lend a hand|do a day)\b/.test(l) || w.like.test(l)) return work(sim, w), true;
  return false;
}

/** `raise:<what>[:<which>]`, for the buttons and for whoever else asks. */
export function raiseTest(sim: Sim, what: string, which?: string): boolean {
  if (what === 'market') return marketDay(sim);
  if (what === 'size') return num(sim, 'valley.size') >= Number(which);
  if (what === 'smokes') return smokes(sim) >= Number(which);
  if (what === 'up') return up(sim, which!);
  if (busy(sim) || FOUL.includes(skyNow(sim))) return false;
  if (what === 'cart') return sim.state.room === 'village' && !!cartFor(sim) && pieces(sim, cartFor(sim)!) === Number(which) && sim.p.gold >= R_.cart * Number(which);
  // Is there stone wanted anywhere, or timber, and nothing to get it with?
  if (what === 'axe') return !axe(sim) && !!timber(sim);
  if (what === 'pick') return !pick(sim) && R_.works.some((x) => open(sim, x) && lacks(sim, x).some(([s]) => s === 'stone'));
  const w = workAt(sim.state.room);
  if (what === 'fell') return axe(sim) && !!w && !!pineHere(sim) && open(sim, w) && !unsettled(sim, w) && lacks(sim, w).some(([s]) => s === 'timber');
  // One to carry, out where nobody is living.
  if (what === 'log') return !w && axe(sim) && !!parseWild(sim.state.room) && !!timber(sim) && !!pineHere(sim) && shoulders(sim) && !sim.p.inv[R_.trunk.item];
  if (!w) return false;
  if (what === 'take') return w.id === which && !begun(sim, w) && !sim.kept(w.room);
  if (what === 'way') return built(sim, w) && w.id === which!.slice(0, -1) && num(sim, key(w, 'how')) !== Number(which!.slice(-1)) && !f(sim)[key(w, 'chose')];
  if (what === 'mend') return w.id === which && !!f(sim)[key(w, 'down')] && (sim.p.inv[fuel(sim)] ?? 0) > 0;
  if (what === 'stoke') return w.id === 'beacon' && built(sim, w) && (sim.p.inv[fuel(sim)] ?? 0) > 0 && num(sim, key(w, 'wood')) <= 8;
  if (what === 'box') return built(sim, w) && num(sim, key(w, 'box')) >= 1;
  if (!open(sim, w)) return false;
  if (what === 'decide') return matter(sim, w);
  if (unsettled(sim, w)) return false;
  if (what === 'whom') return asking(sim, w) && askedTo(sim, w)!.length < MOST;
  const st = stageOf(sim, w);
  const room = num(sim, key(w, 'work')) < reach(sim, w) && !barred(sim, w);
  const fresh = num(sim, key(w, 'mine')) !== today(sim);
  switch (what) {
    case 'work': return room && fresh;
    case 'late': return room && fresh && reach(sim, w) - num(sim, key(w, 'work')) > 1;
    case 'again': return room && !fresh && num(sim, key(w, 'again')) !== today(sim) && !!bracing(sim);
    case 'give': return useful(sim, w).length > 0;
    case 'dig': return diggable(sim, w) && lacks(sim, w).some(([s]) => s === 'stone');
    case 'feed': return near(sim, w).length > 0 && num(sim, key(w, 'fed')) <= today(sim) && meals(sim).reduce((n, [id, each]) => n + each * sim.p.inv[id], 0) >= 2;
    case 'rope': return !!st.risk && !f(sim)[key(w, 'fast')] && Object.keys(R_.stuff.hide.of).some((id) => (sim.p.inv[id] ?? 0) - (sim.onPerson(id) ? 1 : 0) > 0);
  }
  return false;
}

export function raiseOffers(): { label: string; say: string; if: Cond[]; begun?: true }[] {
  const on = (c: string): Cond[] => [{ country: `raise:${c}` }];
  const w = R_.words;
  return [
    ...R_.works.flatMap((x) => [
      { label: x.down.label, say: x.down.say, if: on(`mend:${x.id}`), begun: true as const },
      ...x.ways.map((y, k) => ({ label: y.label, say: y.say, if: on(`way:${x.id}${k}`) })),
      { label: x.label, say: x.say, if: on(`take:${x.id}`) },
    ]),
    { label: w.bDecide, say: 'decide', if: on('decide'), begun: true },
    { label: w.bWork, say: 'work on it', if: on('work'), begun: true },
    { label: w.bLate, say: 'press on into the dark', if: on('late'), begun: true },
    { label: w.bGive, say: 'put down what you have for it', if: on('give'), begun: true },
    { label: w.bDig, say: 'dig stone', if: on('dig'), begun: true },
    { label: w.bFell, say: 'fell a tree', if: on('fell'), begun: true },
    { label: w.bLog, say: 'fell a tree', if: on('log') },
    { label: w.bAgain, say: 'work on it', if: on('again'), begun: true },
    { label: w.bFeed, say: 'put meat in the pot', if: on('feed'), begun: true },
    { label: w.bWhom, say: 'ask for hands', if: on('whom'), begun: true },
    { label: w.bRope, say: 'rope it down', if: on('rope'), begun: true },
    { label: w.bStoke, say: 'stack wood for the beacon', if: on('stoke'), begun: true },
    { label: w.bBox, say: 'empty the box', if: on('box'), begun: true },
    ...[1, 2, 3, 4, 5, 6].map((n) => ({ label: w.bCart.replace('%s', String(R_.cart * n)), say: 'send for a cart of stuff', if: on(`cart:${n}`) })),
  ];
}

// ---------------------------------------------------------------------------------------------
// The picture

/** How far on a work is, from 0 to however many stages it has, and by halves between. */
const howFar = (sim: Sim, w: WorkDef): number => (built(sim, w) ? w.stages.length : num(sim, key(w, 'at')) + (num(sim, key(w, 'work')) * 2 >= daysOf(sim, w) ? 0.5 : 0));

export function raiseKey(sim: Sim, id: string): string {
  if (!yearNow(sim)) return '';
  if (id === 'village') return `!v${num(sim, 'valley.size')}${marketDay(sim) ? 'm' : ''}`;
  const w = workAt(id);
  const far = glow(sim, id);
  const own = w && begun(sim, w) ? `!r${howFar(sim, w)}${STUFFS.map((s) => Math.min(3, Math.ceil(num(sim, key(w, s)) / 2))).join('')}${f(sim)[key(w, 'down')] ? 'd' : ''}${num(sim, key(w, 'how'))}w${drawnWays(sim, w)}${w.id === 'beacon' && built(sim, w) ? (alight(sim) ? 'l' : 'o') : ''}${w.id === 'drove' ? `${season(sim) === 'autumn' ? 'b' : ''}` : ''}` : '';
  return own + (far ? `!g${far.x}` : '');
}

/** Which way each stage was done, as a figure to each, for what draws it. */
const drawnWays = (sim: Sim, w: WorkDef): string => w.stages.map((_, k) => f(sim)[key(w, `w${k}`)] ?? '-').join('');

/** Something always here that the work has changed, or stands on. */
export function raiseDrawn(sim: Sim, id: string, p: PropDef): PropDef | null {
  const w = yearNow(sim) ? workAt(id) : undefined;
  if (!w || !begun(sim, w)) return p;
  const n = howFar(sim, w);
  const v = f(sim)[key(w, 'down')] ? 'down' : undefined;
  const ways = drawnWays(sim, w);
  if (w.id === 'bridge' && p.t === 'bridge') return { ...p, t: 'archbridge', n, v, ways };
  if (w.id === 'beacon' && p.t === 'tower') return { ...p, t: 'beacon', n, ways, v: v ?? (built(sim, w) && alight(sim) ? 'lit' : undefined) };
  // (Built up past what it was, or left low.)
  if (w.id === 'drove' && p.t === 'dyke') return { ...p, h: (p.h ?? 13) + ((p.x ?? 0) < 160 ? { 0: 7, 1: -4 }[ways[0]] ?? 0 : 0), t: 'drystone', n: (p.x ?? 0) < 160 ? Math.min(1, n) : Math.max(0, Math.min(1, n - 1)), v: v && (p.x ?? 0) < 160 ? v : undefined };
  return p;
}

const PILES: Record<string, [number, number][]> = { bridge: [[100, 154], [238, 158]], mill: [[88, 126], [270, 164]], beacon: [[56, 150], [262, 146]], drove: [[40, 138], [282, 138]] };
export function raiseParts(sim: Sim, id: string): { props?: PropDef[]; layers?: LayerDef[] }[] {
  if (!yearNow(sim)) return [];
  const props: PropDef[] = [];
  const w = workAt(id);
  if (w && begun(sim, w)) {
    const n = howFar(sim, w);
    const down = f(sim)[key(w, 'down')] ? 'down' : undefined;
    if (!built(sim, w)) {
      const [stone, wood] = PILES[w.id];
      if (num(sim, key(w, 'stone'))) props.push({ t: 'stonepile', x: stone[0], y: stone[1], n: num(sim, key(w, 'stone')) });
      if (num(sim, key(w, 'timber'))) props.push({ t: 'trunks', x: wood[0], y: wood[1], n: num(sim, key(w, 'timber')) });
    }
    if (w.id === 'mill') props.push({ t: 'mill', x: 214, y: 122, n, ways: drawnWays(sim, w), v: down ?? (season(sim) === 'winter' ? 'ice' : undefined) });
    if (w.id === 'drove' && n >= 2.5) props.push({ t: 'hurdles', x: 116, y: 128, n });
    if (w.id === 'drove' && built(sim, w) && season(sim) === 'autumn') for (const [x, y, seed] of [[118, 138, 1], [206, 132, 2], [226, 146, 3], [96, 148, 4]]) props.push({ t: 'sheep', x, y, seed });
    if (w.id === 'bridge' && built(sim, w) && num(sim, 'raise.bridge.how')) props.push({ t: 'tollbox', x: 130, y: 156 });
  }
  if (id === 'village') {
    const n = num(sim, 'valley.size');
    if (n > 0) for (const x of [142, 214]) props.push({ t: 'lamppost', x, y: x < 200 ? 128 : 126 });
    if (marketDay(sim)) props.push({ t: 'stall', x: 168, y: 168 }, { t: 'stall', x: 226, y: 168, seed: 2 });
    if (n > 2) props.push({ t: 'countstone', x: 178, y: 130, n: holds(sim).length });
  }
  if (id === 'farm' && num(sim, 'valley.size') > 3) props.push({ t: 'haystack', x: 296, y: 118, r: 11 });
  const far = glow(sim, id);
  if (far) props.push({ t: 'farfire', x: far.x, y: roomOf(sim.content, id)!.scene.horizon ?? 66 });
  return props.length ? [{ props }] : [];
}

export function raiseThings(sim: Sim, id: string): ThingDef[] {
  if (yearNow(sim) && id === 'village' && num(sim, 'valley.size') > 2)
    return [{ id: 'countstone', nouns: ['countstone', 'menhir'], x: 178, y: 130, reach: 400, look: R_.size.look[2].replace('%n', count(holds(sim).length)) }];
  const w = yearNow(sim) ? workAt(id) : undefined;
  if (!w || !begun(sim, w)) return [];
  const spot: Record<string, [number, number]> = { bridge: [160, 104], mill: [226, 124], beacon: [113, 120], drove: [78, 112] };
  const [x, y] = spot[w.id];
  // (The bridge and the tower are there to be looked at already.)
  if (w.id !== 'mill') return [];
  return [{ id: 'mill', nouns: ['mill'], x, y, reach: 400, look: built(sim, w) ? raiseLook(sim, id) : `${stageOf(sim, w).look} ${state(sim, w)}` }];
}

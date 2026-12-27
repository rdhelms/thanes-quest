// What there is to do, and what has come of doing it: the stories open to the player and the ones
// they could take up, and where each goes on; the feats done; and the renown both of them earn, each
// step of which makes the hero a little stronger, by itself. Also what of all this (and of the bag,
// the map and the character) has changed since they last looked, for the marks on the buttons that
// lead to it.

import { cellOf, homes, nameAt, parseWild, roomOf, toward, wildId } from './frontier';
import { greatHands } from './greats';
import { all, questKey } from './rules';
import { lived, settleChores } from './settle';
import { DAY_LENGTH, type Sim } from './sim';
import { wordChores } from './tidings';
import type { FeatDef, ItemDef, Looked, QuestDef, Regard } from './types';
import { countryOf } from './works';

const stageOf = (sim: Sim, q: QuestDef): number => Number(sim.state.flags[questKey(q.id)] ?? 0);

/** Has the player ever been in a room with this character? */
const met = (sim: Sim, who: string): boolean => Object.values(sim.state.rooms).some((r) => r.actors.some((a) => a.kind === 'npc' && a.ref === who));

export interface Task {
  id: string;
  name: string;
  text: string;
  main: boolean;
  /** Where it goes on, from where the player stands: "At the inn, just west." */
  where?: string;
  /** The place, by its id. */
  at?: string;
  /** Not a story: something somebody could do with a hand with. */
  small?: true;
}

/** The room somebody is to be found in, as things stand. */
export const roomOfWho = (sim: Sim, who: string): string | undefined =>
  [...Object.keys(sim.state.rooms), ...Object.keys(sim.content.rooms), ...Object.values(homes(sim.content)).map(([x, y]) => wildId(x, y))].find((id) => roomOf(sim.content, id)?.npcs?.some((n) => n.char === who && all(sim, n.if))) ?? lived(sim).find((p) => p.who === who)?.id;

/** Where a quest goes on (QuestDef.at): a room, `who:` somebody, or the flag that holds the room. */
function placeOf(sim: Sim, q: QuestDef, stage: number): string | undefined {
  const { flags } = sim.state;
  const to = stage ? (q.at?.[stage] ?? []).find((a) => all(sim, a.if))?.to : q.lead && `who:${q.lead.who}`;
  if (!to) return undefined;
  if (to.startsWith('who:')) return roomOfWho(sim, to.slice(4)) ?? (typeof flags[`goal.${to.slice(4)}`] === 'string' ? String(flags[`goal.${to.slice(4)}`]) : undefined);
  if (roomOf(sim.content, to)) return to;
  return typeof flags[to] === 'string' ? String(flags[to]) : undefined;
}

/** The way to a place from where the player stands, as a line of a list: its name, and which way it lies. */
export function wayLine(sim: Sim, id: string): string | undefined {
  const c = sim.content;
  const [from, to] = [cellOf(c, sim.state.room), cellOf(c, id)];
  if (!from || !to) return undefined;
  if (id === sim.state.room) return sim.text('whereHere');
  const name = (parseWild(id) ? nameAt(c, to[0], to[1]) : roomOf(c, id)!.name).replace(/^The /, 'the ');
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  return `${name[0].toUpperCase()}${name.slice(1)}, ${dx || dy ? toward(dx, dy) : sim.text('whereBy')}`;
}

/** What a quest is called as things stand: a wolf winter is no name for it once the winter is over. */
const nameOf = (sim: Sim, q: QuestDef): string => q.names?.find((n) => all(sim, n.if))?.name ?? q.name;

/** The stories: under way (the main one first), not yet taken up but known of, and finished. */
export function tasks(sim: Sim): { open: Task[]; leads: Task[]; done: Task[] } {
  const out = { open: [] as Task[], leads: [] as Task[], done: [] as Task[] };
  for (const q of Object.values(sim.content.quests)) {
    const stage = stageOf(sim, q);
    const over = stage >= q.done;
    if (!stage && !leadOpen(sim, q)) continue;
    const text = stage ? q.now?.find((n) => n.stage === stage && all(sim, n.if))?.text ?? q.stages[stage] ?? '' : q.lead!.text;
    const at = over ? undefined : placeOf(sim, q, stage);
    const where = at && wayLine(sim, at);
    // (Where it is comes under it, so the text need not say that the map has it.)
    out[!stage ? 'leads' : over ? 'done' : 'open'].push({ id: q.id, name: nameOf(sim, q), text: sim.fill(text), main: !!q.main, ...(where ? { at, where } : {}) });
  }
  // And whatever a neighbour is in want of that the player has heard of, or has taken on: it is as open as any story.
  for (const c of [...(countryOf(sim)?.chores(sim) ?? []), ...settleChores(sim), ...wordChores(sim), ...(greatHands.chores?.(sim) ?? [])]) {
    const where = c.at && wayLine(sim, c.at);
    out.open.push({ id: c.id, name: c.name, text: c.text, main: false, small: true, ...(where ? { at: c.at, where } : {}) });
  }
  // The main story first, then the others, then the neighbours, and among those whatever is nearest.
  const here = cellOf(sim.content, sim.state.room);
  const off = (t: Task): number => {
    const to = t.at ? cellOf(sim.content, t.at) : null;
    return to && here ? Math.max(Math.abs(to[0] - here[0]), Math.abs(to[1] - here[1])) : 99;
  };
  for (const l of [out.open, out.leads]) l.sort((a, b) => Number(b.main) - Number(a.main) || Number(!!a.small) - Number(!!b.small) || off(a) - off(b));
  return out;
}

/** Places the player has marked on the map that no quest above has sent them to: a neighbour in want of something, a thing told of. */
export function marks(sim: Sim): string[] {
  const { open } = tasks(sim);
  const { flags } = sim.state;
  const rooms = new Set(Object.keys(flags).flatMap((k) => ((k === 'goal' || k.startsWith('goal.')) && typeof flags[k] === 'string' ? [String(flags[k])] : [])));
  return [...rooms].filter((id) => id !== sim.state.room && !open.some((t) => t.at === id)).flatMap((id) => wayLine(sim, id) ?? []);
}

const leadOpen = (sim: Sim, q: QuestDef): boolean => !!q.lead && all(sim, q.lead.if) && (!!q.lead.unmet || met(sim, q.lead.who));

/** Everybody who has something to ask that the player has not yet heard. */
export const askers = (sim: Sim): Set<string> =>
  new Set(Object.values(sim.content.quests).filter((q) => stageOf(sim, q) === 0 && leadOpen(sim, q)).map((q) => q.lead!.who));

// ---------------------------------------------------------------------------------------------
// Feats

export interface Feat {
  id: string;
  name: string;
  /** What was done. */
  text: string;
  points: number;
}

/** How far along a counted feat is. */
function counted(sim: Sim, f: FeatDef): number {
  const { flags } = sim.state;
  const c = f.count!;
  if (c.flag) return Number(flags[c.flag] ?? 0);
  if (c.under) return Object.keys(flags).filter((k) => k.startsWith(c.under!) && flags[k]).length;
  if (c.of === 'words') return sim.p.words.length;
  if (c.of === 'perks') return sim.content.perks.filter((k) => (sim.p.skills[k.skill]?.lv ?? 0) >= k.lv).length;
  return Object.values(sim.content.quests).filter((q) => !q.repeats && stageOf(sim, q) >= q.done).length;
}

const done = (sim: Sim, f: FeatDef): boolean => all(sim, f.if) && (!f.count || counted(sim, f) >= f.count.n);

/** The feats done, the newest first. What others there are is not said: they are found by whoever does them. */
export const feats = (sim: Sim): Feat[] =>
  (sim.state.feats ?? []).flatMap((id) => (sim.content.feats ?? []).find((f) => f.id === id) ?? []).map((f) => ({ id: f.id, name: f.name, text: f.did, points: f.points })).reverse();

/** Feats done since last asked: told once each, and kept for good. */
export function newFeats(sim: Sim): FeatDef[] {
  const had = (sim.state.feats ??= []);
  const fresh = (sim.content.feats ?? []).filter((f) => !f.old && !had.includes(f.id) && done(sim, f));
  had.push(...fresh.map((f) => f.id));
  return fresh;
}

// ---------------------------------------------------------------------------------------------
// Renown

export interface Renown {
  points: number;
  /** How the player is known, and how they would be known next. */
  title: string;
  next?: string;
  /** The points this title began at, and the points the next begins at. */
  from: number;
  to?: number;
  /** How many steps up it is. */
  rank: number;
}

/** The one true score: everything that shows it asks here. */
export function renown(sim: Sim): Renown {
  const ranks = sim.content.renown ?? [{ at: 0, title: '' }];
  const points = sim.state.score + (sim.content.feats ?? []).reduce((n, f) => n + (sim.state.feats?.includes(f.id) ? f.points : 0), 0);
  let i = 0;
  while (ranks[i + 1] && points >= ranks[i + 1].at) i++;
  return { points, title: ranks[i].title, next: ranks[i + 1]?.title, from: ranks[i].at, to: ranks[i + 1]?.at, rank: i };
}

/** Does being this well known get the hero this? */
export function regarded(sim: Sim, what: Regard): boolean {
  const at = sim.content.renown?.find((r) => r.gives === what)?.at;
  return at !== undefined && renown(sim).points >= at;
}
/** What being known does for the hero as things stand, the latest of it last; and what the next title would. */
export function regard(sim: Sim): { now: string[]; next?: string } {
  const [ranks, { rank }] = [sim.content.renown ?? [], renown(sim)];
  return { now: ranks.slice(0, rank + 1).flatMap((r) => r.does ?? []), next: ranks[rank + 1]?.does };
}

/** A night under somebody's roof: whoever is thought well enough of is given the good bed, and wakes the readier for it. */
export function goodBed(sim: Sim): void {
  if (!regarded(sim, 'guest')) return;
  sim.state.flags.rested = Math.max(Number(sim.state.flags.rested ?? 0), sim.state.tick + Math.round(DAY_LENGTH * 0.75));
  sim.note(sim.text('goodBed'));
}

/** Once a day, on the way through the village by daylight, a child shouts about the last thing the hero did that has not been shouted about. */
function shouted(sim: Sim): void {
  const f = sim.state.flags;
  const day = Math.floor(sim.state.tick / DAY_LENGTH);
  if (sim.state.room !== sim.content.square || Number(f.shouted ?? -1) >= day || sim.daylight() < 0.6 || sim.talking || !regarded(sim, 'shout')) return;
  f.shouted = day;
  const of = [...(sim.state.feats ?? [])].reverse().flatMap((id) => sim.content.feats!.find((x) => x.id === id) ?? []).find((x) => x.shout && !f[`shout.${x.id}`]);
  if (!of) return;
  f[`shout.${of.id}`] = true;
  sim.tip(sim.text(f['hearth.lit'] ? 'shoutSquare' : 'shoutShutter', of.shout));
}

/** A title as it is said in a sentence. */
export const inText = (title: string): string => title.toLowerCase();

/** Every so often: feats done since last time are said to be done, and so is a step up in renown. */
export function goalsTick(sim: Sim): void {
  if (sim.state.tick % 10) return;
  for (const f of newFeats(sim)) sim.gain({ k: 'feat', points: f.points, name: f.name, did: f.did });
  shouted(sim);
  const r = renown(sim);
  if (r.rank <= (sim.state.rank ?? 0)) return;
  sim.state.rank = r.rank;
  const pools = reward(sim);
  sim.gain({ k: 'rank', points: r.points, name: r.title, ...(pools.length ? { did: [rewarded(sim, pools), sim.content.renown![r.rank].does].filter(Boolean).join(' '), pool: pools[pools.length - 1] } : {}) });
}

/** What each step up in renown adds to the hero, for good: there is nothing to choose, or to claim. */
export const REWARD = 5;
const POOLS = { health: ['hp', 'maxHp'], stamina: ['sp', 'maxSp'], mana: ['mp', 'maxMp'] } as const;
export type Pool = keyof typeof POOLS;
/** The steps go round the three of them in turn, health first. */
const TURN: Pool[] = ['health', 'stamina', 'mana'];

/** Give whatever the steps up so far have earned and has not been given yet: which it went to, a step at a time. */
function reward(sim: Sim): Pool[] {
  const out: Pool[] = [];
  const { rank } = renown(sim);
  for (let n = sim.state.rewards ?? 0; n < rank; n++) {
    const [now, max] = POOLS[TURN[n % TURN.length]];
    sim.p[now] += REWARD;
    sim.p[max] += REWARD;
    out.push(TURN[n % TURN.length]);
  }
  sim.state.rewards = Math.max(sim.state.rewards ?? 0, rank);
  return out;
}

/** "+5 health", "+10 health and +5 mana". */
function rewarded(sim: Sim, pools: Pool[]): string {
  const sums = TURN.map((k) => [k, pools.filter((x) => x === k).length * REWARD] as const).filter(([, n]) => n);
  return sim.text('rewarded', sums.map(([k, n]) => `+${n} ${k}`).join(' and '));
}

/** "Claim my reward": there is nothing to be claimed, and what there has been is said. */
export function rewardLine(sim: Sim, line: string): boolean {
  if (!/^\s*(?:claim|choose|collect)\s+(?:a\s+|the\s+|my\s+)?(?:rewards?|health|stamina|mana)\s*[.!]*\s*$/i.test(line)) return false;
  const n = renown(sim).rank;
  sim.say(n ? sim.text('rewardsHad', rewarded(sim, Array.from({ length: n }, (_, i) => TURN[i % TURN.length])).replace(/, for good\.$/, '')) : sim.text('noReward'));
  return true;
}

// ---------------------------------------------------------------------------------------------
// What is new since the player last looked

export type Place = keyof Looked;

/** The kinds of thing that are worth opening the bag to look at when they are new. */
const USEFUL = new Set<ItemDef['kind'] | undefined>(['weapon', 'shield', 'bow', 'armor', 'trinket', 'wrap', 'gear', 'tome', 'potion', 'key']);

/** Everything a button leads to, as it stands: whatever here was not here at the last look is new. */
function standing(sim: Sim, at: Place): string[] {
  const { flags } = sim.state;
  if (at === 'quests') {
    const { open, leads } = tasks(sim);
    return [...open, ...leads].map((t) => t.id);
  }
  if (at === 'feats') return sim.state.feats ?? [];
  // (Herbs and meat are what they were the last time: only what can be used or put on is worth a look.)
  if (at === 'bag') return Object.keys(sim.p.inv).filter((id) => sim.p.inv[id] > 0 && USEFUL.has(sim.content.items[id]?.kind));
  // (Where a quest goes on is marked with the quest, and not twice.)
  if (at === 'map') {
    const sent = new Set(tasks(sim).open.map((t) => t.at));
    return Object.keys(flags).filter((k) => (k === 'goal' || k.startsWith('goal.')) && flags[k] && !sent.has(String(flags[k]))).map((k) => `${k}:${flags[k]}`);
  }
  return sim.content.perks.filter((k) => (sim.p.skills[k.skill]?.lv ?? 0) >= k.lv).map((k) => k.id);
}

/** What is new there. */
export function fresh(sim: Sim, at: Place): string[] {
  // (A game saved when a quest was news at every step of it wrote the step after its name.)
  const seen = (sim.state.looked?.[at] ?? []).map((k) => (at === 'quests' && /:\d+$/.test(k) && !k.startsWith('want:') ? k.split(':')[0] : k));
  return standing(sim, at).filter((k) => !seen.includes(k));
}

/** The player has looked there: nothing there is new any more. */
export function look(sim: Sim, at: Place): void {
  const looked = (sim.state.looked ??= {});
  // (What was looked at once is remembered: a thing sold and bought again is no news.)
  // (But a neighbour's trouble that is over does not come again: the next is another.)
  const now = standing(sim, at);
  looked[at] = [...new Set([...(looked[at] ?? []).filter((k) => at !== 'quests' || !k.includes(':') || now.includes(k)), ...now])];
}

/** A game saved before there was any of this: feats already done are done, and nothing in it is news. */
export function adoptGoals(sim: Sim): void {
  if (!sim.state.feats) newFeats(sim);
  sim.state.rank ??= renown(sim).rank;
  // Rewards used to be chosen, and one still waiting to be is paid now.
  const late = reward(sim);
  if (late.length) sim.tip(sim.text('rewardsLate', rewarded(sim, late)), 'level');
  if (!sim.state.looked) for (const at of ['quests', 'feats', 'bag', 'map', 'character'] as const) look(sim, at);
}

/** How many of the people with something to ask are listed at once: the nearest of them. */
export const LEADS = 3;
/** And how many places marked on the map besides. */
export const MARKS = 4;

/** The whole of it as a page to be read, for a screen with no board of its own. */
export function goalsPage(sim: Sim): string[] {
  const { open, leads, done: over } = tasks(sim);
  const lines: string[] = [];
  const list = (head: string, l: Task[]): void => void (l.length && lines.push(head, '', ...l.flatMap((t) => [t.name, `  ${t.text}`, ...(t.where ? [`  ${sim.text('where', t.where)}`] : []), ''])));
  list('UNDER WAY', open);
  list('WORTH LOOKING INTO', leads.slice(0, LEADS));
  if (leads.length > LEADS) lines.push(sim.text('moreLeads', String(leads.length - LEADS)), '');
  if (!open.length && !leads.length) lines.push(sim.text(over.length ? 'questsDone' : 'noQuests'), '');
  const also = marks(sim);
  if (also.length) lines.push('ALSO ON YOUR MAP', '', ...also.slice(0, MARKS).map((m) => `  ${m}`), '');
  if (over.length) lines.push(`FINISHED: ${over.map((t) => t.name).join(', ')}.`, '');
  const r = renown(sim);
  lines.push(`${r.title}: ${r.points} renown${r.to ? `, ${r.to - r.points} more to be ${inText(r.next!)}` : ''}. ${feats(sim).length ? sim.text('featsHad', String(feats(sim).length)) : ''}`.trim());
  const { now, next } = regard(sim);
  if (now.length) lines.push('', ...now.map((t) => `  ${t}`));
  if (next) lines.push('', sim.text('regardNext', inText(r.next!)), `  ${next}`);
  return lines;
}

/** The feats as a page: those done, and nothing of the rest but that there are some. */
export function featsPage(sim: Sim): string[] {
  const l = feats(sim);
  return [...l.flatMap((f) => [f.name, `  ${f.text}`, '']), sim.text(l.length ? 'featsMore' : 'noFeats')];
}

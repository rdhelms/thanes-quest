// What there is to do, and what has come of doing it: the stories open to the player and the ones
// they could take up, the feats done and still to be done, and the renown both of them earn, which
// is paid in rewards the player chooses. Also what of all this (and of the bag, the map and the
// character) has changed since they last looked, for the marks on the buttons that lead to it.

import { all, questKey } from './rules';
import type { Sim } from './sim';
import type { FeatDef, ItemDef, Looked, QuestDef } from './types';

const stageOf = (sim: Sim, q: QuestDef): number => Number(sim.state.flags[questKey(q.id)] ?? 0);

/** Has the player ever been in a room with this character? */
const met = (sim: Sim, who: string): boolean => Object.values(sim.state.rooms).some((r) => r.actors.some((a) => a.kind === 'npc' && a.ref === who));

export interface Task {
  id: string;
  name: string;
  text: string;
  main: boolean;
  /** Is it one that comes with a place marked on the map? */
  marked: boolean;
}

/** The stories: under way (the main one first), not yet taken up but known of, and finished. */
export function tasks(sim: Sim): { open: Task[]; leads: Task[]; done: Task[] } {
  const out = { open: [] as Task[], leads: [] as Task[], done: [] as Task[] };
  for (const q of Object.values(sim.content.quests)) {
    const stage = stageOf(sim, q);
    const task = (text: string): Task => ({ id: q.id, name: q.name, text: sim.fill(text), main: !!q.main, marked: /marked on the map/.test(text) });
    if (stage > 0) out[stage >= q.done ? 'done' : 'open'].push(task(q.stages[stage] ?? ''));
    else if (leadOpen(sim, q)) out.leads.push(task(q.lead!.text));
  }
  for (const l of [out.open, out.leads]) l.sort((a, b) => Number(b.main) - Number(a.main));
  return out;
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
  /** What was done, or how it is done; for one kept secret until it is, a hint at most. */
  text: string;
  points: number;
  got: boolean;
  /** How far along, for one that is counted. */
  n?: number;
  of?: number;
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

/** All the feats there are, as they stand: but one that nothing the player does leads toward is not put before them. */
export const feats = (sim: Sim): Feat[] =>
  (sim.content.feats ?? []).filter((f) => !f.when || sim.state.feats?.includes(f.id) || all(sim, f.when)).map((f) => {
    const got = !!sim.state.feats?.includes(f.id);
    const n = f.count ? Math.min(f.count.n, counted(sim, f)) : 0;
    return { id: f.id, name: got || !f.secret ? f.name : '???', text: got ? f.did : f.secret ? sim.text('featSecret') : f.how, points: f.points, got, ...(f.count && f.count.n > 1 ? { n: got ? f.count.n : n, of: f.count.n } : {}) };
  });

/** Feats done since last asked: told once each, and kept for good. */
export function newFeats(sim: Sim): FeatDef[] {
  const had = (sim.state.feats ??= []);
  const fresh = (sim.content.feats ?? []).filter((f) => !had.includes(f.id) && done(sim, f));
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
  /** How many steps up it is, and how many rewards for them are not yet chosen. */
  rank: number;
  owed: number;
}

export function renown(sim: Sim): Renown {
  const ranks = sim.content.renown ?? [{ at: 0, title: '' }];
  const points = sim.state.score + (sim.content.feats ?? []).reduce((n, f) => n + (sim.state.feats?.includes(f.id) ? f.points : 0), 0);
  let i = 0;
  while (ranks[i + 1] && points >= ranks[i + 1].at) i++;
  return { points, title: ranks[i].title, next: ranks[i + 1]?.title, from: ranks[i].at, to: ranks[i + 1]?.at, rank: i, owed: Math.max(0, i - (sim.state.rewards ?? 0)) };
}

/** A title as it is said in a sentence. */
export const inText = (title: string): string => title[0].toLowerCase() + title.slice(1);

/** Every so often: feats done since last time are said to be done, and so is a step up in renown. */
export function goalsTick(sim: Sim): void {
  if (sim.state.tick % 10) return;
  for (const f of newFeats(sim)) sim.gain({ k: 'feat', points: f.points, name: f.name, did: f.did });
  const r = renown(sim);
  if (r.rank <= (sim.state.rank ?? 0)) return;
  sim.state.rank = r.rank;
  sim.gain({ k: 'rank', points: r.points, name: r.title });
}

/** What a reward adds to whichever of the three is chosen. */
export const REWARD = 5;
const POOLS = { health: ['hp', 'maxHp'], stamina: ['sp', 'maxSp'], mana: ['mp', 'maxMp'] } as const;

/** "Claim health": take a reward that is owed. */
export function rewardLine(sim: Sim, line: string): boolean {
  const m = /^\s*(?:claim|choose)\s+(?:a\s+|the\s+|my\s+)?(?:reward|health|stamina|mana)\b/i.test(line) ? /health|stamina|mana/i.exec(line) : null;
  if (!m) return false;
  if (!renown(sim).owed) return sim.say(sim.text('noReward')), true;
  const [now, max] = POOLS[m[0].toLowerCase() as keyof typeof POOLS];
  sim.state.rewards = (sim.state.rewards ?? 0) + 1;
  sim.p[now] = sim.p[max] += REWARD;
  sim.sound('level');
  sim.note(sim.text('rewarded', m[0].toLowerCase()).replace('%n', String(sim.p[max])));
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
  if (at === 'map') return Object.keys(flags).filter((k) => (k === 'goal' || k.startsWith('goal.')) && flags[k]).map((k) => `${k}:${flags[k]}`);
  return sim.content.perks.filter((k) => (sim.p.skills[k.skill]?.lv ?? 0) >= k.lv).map((k) => k.id);
}

/** What is new there. */
export function fresh(sim: Sim, at: Place): string[] {
  // (A game saved when a quest was news at every step of it wrote the step after its name.)
  const seen = (sim.state.looked?.[at] ?? []).map((k) => (at === 'quests' ? k.split(':')[0] : k));
  return standing(sim, at).filter((k) => !seen.includes(k));
}

/** The player has looked there: nothing there is new any more. */
export function look(sim: Sim, at: Place): void {
  const looked = (sim.state.looked ??= {});
  // (What was looked at once is remembered: a thing sold and bought again is no news.)
  looked[at] = [...new Set([...(looked[at] ?? []), ...standing(sim, at)])];
}

/** A game saved before there was any of this: feats already done are done, and nothing in it is news. */
export function adoptGoals(sim: Sim): void {
  if (!sim.state.feats) newFeats(sim);
  sim.state.rank ??= renown(sim).rank;
  if (!sim.state.looked) for (const at of ['quests', 'feats', 'bag', 'map', 'character'] as const) look(sim, at);
}

/** The whole of it as a page to be read, for a screen with no board of its own. */
export function goalsPage(sim: Sim): string[] {
  const r = renown(sim);
  const { open, leads, done: over } = tasks(sim);
  const lines = [`${r.title}: ${r.points} renown${r.to ? `, ${r.to - r.points} more to be ${r.next}` : ''}`, ''];
  if (r.owed) lines.push(sim.text('rewardOwed', String(REWARD)), '');
  const list = (head: string, l: Task[]): void => void (l.length && lines.push(head, '', ...l.flatMap((t) => [t.name, `  ${t.text}`, ''])));
  list('UNDER WAY', open);
  list('WORTH LOOKING INTO', leads);
  if (!open.length && !leads.length) lines.push(sim.text('noQuests'), '');
  list('DONE', over);
  lines.push('\f', `ACHIEVEMENTS: ${featsPage(sim)[0]}`, ...featsPage(sim).slice(1));
  return lines;
}

/** The feats as a page: those done, then those still to do. */
export function featsPage(sim: Sim): string[] {
  const l = feats(sim);
  const got = l.filter((f) => f.got);
  const line = (f: Feat): string[] => [`${f.name}${f.of && !f.got ? ` (${f.n}/${f.of})` : ''}`, `  ${f.text}`, ''];
  return [`${got.length} of ${l.length} done`, '', ...got.flatMap(line), ...(got.length < l.length ? ['STILL TO DO', '', ...l.filter((f) => !f.got).flatMap(line)] : [])];
}

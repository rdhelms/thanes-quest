// The interpreter for the small condition/effect language rooms and characters are written in.

import { full } from './pack';
import type { Sim, Spot } from './sim';
import type { Cond, Effect, Rule, Topic } from './types';
import { hostile, threat } from './combat';
import { greatHands } from './greats';
import { hasPerk } from './growth';
import { command } from './commands';
import { fireNear, flare, stage, warm, woodHere } from './cold';
import { ledOff, wouldLeave } from './leave';
import { brewable, brewKit, drinkBrew, knownOf, learn } from './brew';
import { lifeHere, wildTest } from './wildlife';
import { makeTest } from './make';
import { houseTest } from './home';
import { settleTest } from './settle';
import { newsFor } from './tidings';
import { thawAt } from './thaw';
import { awaits, sheltered, wantsFire } from './waiting';
import { skyTest } from './weather';
import { matches } from './parser';
import { pay, silver, soldFor } from './price';
import { nearestGround } from './walk';
import { countryOf } from './works';

export const questKey = (id: string): string => `quest:${id}`;

type Kind = Cond extends infer C ? (C extends unknown ? keyof C : never) : never;
/** How each kind of condition is weighed, by the word that names it. */
const TESTS: { [K in Kind]?: (sim: Sim, c: Extract<Cond, Record<K, unknown>>) => boolean } = {
  flag: (sim, c) => {
    const v = sim.state.flags[c.flag];
    if (c.is !== undefined) return (v ?? false) === c.is;
    if (c.min !== undefined) return Number(v ?? 0) >= c.min;
    return !!v;
  },
  fits: (sim, c) => sim.space(c.fits) > 0,
  brewable: (sim, c) => brewable(sim) === c.brewable,
  brewkit: (sim, c) => brewKit(sim) === c.brewkit,
  life: (sim, c) => lifeHere(sim, c.life, c.held),
  wild: (sim, c) => wildTest(sim, c.wild),
  sky: (sim, c) => skyTest(sim, c.sky),
  thaw: (sim, c) => thawAt(sim) >= c.thaw,
  make: (sim, c) => makeTest(sim, c.make),
  settle: (sim, c) => settleTest(sim, c.settle),
  house: (sim, c) => houseTest(sim, c),
  country: (sim, c) => countryOf(sim)?.test(sim, c.country) ?? false,
  tidings: (sim, c) => newsFor(sim, c.tidings),
  has: (sim, c) => {
    if (!c.has.endsWith('*')) return (sim.state.player.inv[c.has] ?? 0) >= (c.n ?? 1);
    const pre = c.has.slice(0, -1);
    return Object.entries(sim.state.player.inv).reduce((n, [id, k]) => n + (id.startsWith(pre) ? k : 0), 0) >= (c.n ?? 1);
  },
  gold: (sim, c) => sim.state.player.gold >= silver(sim, c.gold),
  // (Whoever is asleep is not there to be traded with, whatever they are lying beside.)
  near: (sim, c) => sim.isNear(c.near, c.d) && !(sim.content.chars[c.near] && sim.busy(sim.content.chars[c.near])),
  quest: (sim, c) => {
    const stage = Number(sim.state.flags[questKey(c.quest)] ?? 0);
    if (c.is !== undefined && stage !== c.is) return false;
    if (c.min !== undefined && stage < c.min) return false;
    if (c.max !== undefined && stage > c.max) return false;
    return true;
  },
  leaves: (sim, c) => c.leaves === 'fire' ? ledOff(sim) : wouldLeave(sim, c.leaves),
  awaits: (sim, c) => c.awaits === 'fire' ? wantsFire(sim) : awaits(sim, c.awaits),
  snug: (sim, c) => sheltered(sim) === c.snug,
  learnt: (sim, c) => {
    const [plant, effect] = c.learnt.split(':');
    return knownOf(sim, plant).includes(effect);
  },
  knows: (sim, c) => sim.state.player.spells.includes(c.knows) || sim.state.player.words.includes(c.knows),
  skill: (sim, c) => (sim.state.player.skills[c.skill]?.lv ?? 0) >= c.min,
  night: (sim, c) => sim.daylight() < 0.35 === c.night,
  quiet: (sim, c) => !sim.rs.actors.some((a) => hostile(sim, a)) === c.quiet,
  calm: (sim, c) => !sim.rs.actors.some((a) => threat(sim, a)) === c.calm,
  at: (sim, c) => c.at.some((id) => id === sim.state.room || (id.endsWith('*') && sim.state.room.startsWith(id.slice(0, -1)))),
  thing: (sim, c) => sim.things().some((t) => t.nouns.includes(c.thing)) || sim.rs.actors.some((a) => (a.kind === 'npc' ? sim.content.chars : sim.content.enemies)[a.ref]?.nouns.includes(c.thing)),
  afield: (sim, c) => sim.afield() === c.afield,
  hurt: (sim, c) => (sim.state.player.hp < sim.state.player.maxHp) === c.hurt,
  lit: (sim, c) => !sim.isDark() === c.lit,
  armed: (sim, c) => Object.entries(sim.p.inv).some(([id, n]) => n > 0 && sim.content.items[id]?.kind === 'weapon') === c.armed,
  kept: (sim, c) => sim.kept(c.kept),
  open: (sim, c) => (sim.room.scene.kind === 'outdoor') === c.open,
  cold: (sim, c) => stage(sim) >= c.cold,
  fire: (sim, c) => fireNear(sim) === c.fire,
  wood: (sim, c) => woodHere(sim) === c.wood,
  due: (sim, c) => Number(sim.state.flags[c.due] ?? 0) <= sim.state.tick,
  not: (sim, c) => !test(sim, c.not),
  any: (sim, c) => c.any.some((x) => test(sim, x)),
};
const KINDS = Object.keys(TESTS) as Kind[];
/** Which of them a condition is, found the first time it is asked: they are weighed hundreds of times for every picture drawn. */
const weighing = new WeakMap<Cond, (sim: Sim, c: Cond) => boolean>();

export function test(sim: Sim, c: Cond): boolean {
  let how = weighing.get(c);
  if (!how) weighing.set(c, (how = TESTS[KINDS.find((k) => k in c)!] as (sim: Sim, c: Cond) => boolean));
  return how(sim, c);
}

export const all = (sim: Sim, conds?: Cond[]): boolean => !conds || conds.every((c) => test(sim, c));

export function run(sim: Sim, effects: Effect[]): void {
  // "Task complete" comes after the telling of whatever completed it, never a box before.
  if (sim.questNews) return sim.telling(() => carry(sim, effects));
  sim.questNews = [];
  try {
    sim.telling(() => carry(sim, effects));
  } finally {
    const news = sim.questNews;
    sim.questNews = null;
    for (const line of news) sim.tip(line);
  }
}

function carry(sim: Sim, effects: Effect[]): void {
  const s = sim.state;
  const p = s.player;
  const sold: (number | string)[] = [];
  for (const e of effects) {
    if (p.dead) return;
    if ('say' in e) sim.say(e.say, undefined, e.held);
    else if ('note' in e) e.note.startsWith('Tip:') ? sim.tip(e.note) : sim.note(e.note);
    else if ('big' in e) sim.emit({ t: 'big' });
    else if ('veil' in e) sim.emit({ t: 'veil' });
    else if ('set' in e) s.flags[e.set] = e.to ?? true;
    else if ('add' in e) s.flags[e.add] = Number(s.flags[e.add] ?? 0) + e.n;
    else if ('give' in e) sim.give(e.give, e.n ?? 1, e.took);
    else if ('lose' in e) sim.lose(e.lose, e.n ?? 1);
    else if ('gold' in e) pay(sim, e.gold), sold.push(e.gold);
    else if ('score' in e) sim.award(e.id, e.score);
    else if ('quest' in e) sim.setQuest(e.quest, e.stage);
    else if ('goto' in e) {
      if (e.stay && e.goto === sim.state.room) {
        [p.x, p.y] = nearestGround(sim.scene(), e.x, e.y, 12);
        if (e.dir) p.dir = e.dir;
        p.mdx = p.mdy = 0;
        sim.emit({ t: 'placed' });
      } else sim.enterRoom(e.goto, e.x, e.y, e.dir, e.said);
    }
    else if ('die' in e) sim.die(e.die);
    else if ('teach' in e) sim.teach(e.teach);
    else if ('heal' in e) p.hp = Math.min(p.maxHp, p.hp + e.heal * (hasPerk(sim, 'vigor') ? 1.5 : 1));
    else if ('hurt' in e) sim.hurt(e.hurt, e.why);
    else if ('hide' in e) sim.setThing(e.hide, false);
    else if ('show' in e) sim.setThing(e.show, true);
    else if ('spawn' in e) sim.spawn(e.spawn, e.x, e.y, e.level);
    else if ('muster' in e) sim.muster();
    else if ('place' in e) sim.place(e.place, e.x === undefined ? undefined : { x: e.x, y: e.y ?? 0, dir: e.dir, pose: e.pose });
    else if ('sound' in e) sim.sound(e.sound);
    else if ('flare' in e) flare(sim, sim.room.things?.find((t) => t.nouns.includes(e.flare)));
    else if ('run' in e) (sim.behaviours[e.run] ?? greatHands.runs?.[e.run])?.(sim, e.arg);
    else if ('cmd' in e) command(sim, e.cmd);
    else if ('win' in e) sim.win(e.win, e.end);
    else if ('chance' in e) sim.rand() < e.chance && run(sim, e.do);
    else if ('warm' in e) warm(sim, e.warm);
    else if ('brewed' in e) drinkBrew(sim, e.brewed);
    else if ('learn' in e) learn(sim, ...(e.learn.split(':') as [string, string]));
  }
  for (const amount of sold) soldFor(sim, amount);
}

/** The rules a command could be answered by: those whose pattern it matches, in order. */
function answering(rules: Rule[] | undefined, verb: string, nouns: string[]): Rule[] {
  return (rules ?? []).filter((r) => r.on && (typeof r.on === 'string' ? [r.on] : r.on).some((pat) => matches(pat, verb, nouns)));
}

/** Run the first rule whose pattern matches the command and whose conditions hold. */
export function fire(sim: Sim, rules: Rule[] | undefined, verb: string, nouns: string[]): boolean {
  const r = answering(rules, verb, nouns).find((r) => all(sim, r.if));
  if (r && !(unpackable(sim, r.do) && refuse(sim, r.do))) run(sim, r.do);
  return !!r;
}

/**
 * Does this pay silver for something that will not fit in the pack? Nobody sells a thing to be
 * left on their floor: the sale is refused, and nothing changes hands.
 */
function unpackable(sim: Sim, effects: Effect[]): boolean {
  if (!effects.some((e) => 'gold' in e && silver(sim, e.gold) < 0)) return false;
  const buying = effects.flatMap((e) => ('give' in e ? [e] : []));
  const extra = buying.reduce((sum, e) => sum + sim.weight(e.give) * (e.n ?? 1), 0);
  if (!buying.length || extra === 0) return false;
  // Something that goes straight into the hand only puts what was in it into the pack.
  return !buying.every((e) => sim.fits(e.give, e.n ?? 1)) || (buying.length > 1 && sim.load() + extra > sim.limit());
}

/** Say why a sale cannot be made, in the seller's own words if they have some. */
function refuse(sim: Sim, effects: Effect[]): true {
  const what = effects.find((e): e is Extract<Effect, { give: string }> => 'give' in e)!;
  const seller = sim.rs.actors
    .filter((a) => a.kind === 'npc' && sim.content.chars[a.ref]?.full && sim.within(a.x, a.y, 60))
    .sort((a, b) => Math.hypot(a.x - sim.p.x, (a.y - sim.p.y) * 2) - Math.hypot(b.x - sim.p.x, (b.y - sim.p.y) * 2))
    .map((a) => sim.content.chars[a.ref])[0];
  const name = sim.named(what.give, what.n ?? 1, true);
  full(sim, what.give, what.n ?? 1, seller ? { text: seller.full!.replace('%s', name), who: seller.name } : { text: sim.text('fullBuy', name) });
  return true;
}

/**
 * Would this command be answered differently if the player stood nearer to something in the room?
 * If so, where to stand. Nothing is carried out: the rules are only weighed, once as things are
 * and once as if everything here were within reach.
 *
 * A command already being answered by something at hand is left alone, so that selling to the
 * smith one is standing beside is never turned into a walk across the square to somebody else.
 */
export function reach(sim: Sim, rules: Rule[] | undefined, verb: string, nouns: string[]): Spot | null {
  const cands = answering(rules, verb, nouns);
  if (!cands.length) return null;
  const weigh = (assume: boolean): { rule: Rule; hits: number; own?: Spot; passed?: Spot } | null => {
    let passed: Spot | undefined;
    try {
      for (const rule of cands) {
        sim.probe = { assume, hits: 0, misses: [] };
        const ok = all(sim, rule.if);
        const { hits, misses } = sim.probe;
        if (ok) return { rule, hits, own: misses[0], passed };
        passed ??= misses[0];
      }
      return null;
    } finally {
      sim.probe = null;
    }
  };
  const now = weigh(false);
  if (now?.hits) return null;
  const nearer = weigh(true);
  if (!nearer || nearer.rule === now?.rule) return null;
  return nearer.own ?? nearer.passed ?? null;
}

/** Would any of these rules answer this, as things stand? */
export const answers = (sim: Sim, rules: Rule[] | undefined, verb: string, nouns: string[]): boolean => answering(rules, verb, nouns).some((r) => all(sim, r.if));

/** Would this rule hold, if everything here were within reach? */
export function might(sim: Sim, rule: Rule): boolean {
  const was = sim.probe;
  sim.probe = { assume: true, hits: 0, misses: [] };
  try {
    return all(sim, rule.if);
  } finally {
    sim.probe = was;
  }
}

/** Say whichever branch of a topic applies. Returns false if none did, and 'brief' if it was only said in passing. */
export function speak(sim: Sim, topic: Topic, who?: string): boolean | 'brief' {
  if (typeof topic === 'string') {
    sim.say(topic, who);
    return true;
  }
  for (const branch of topic) {
    if (!all(sim, branch.if)) continue;
    // A branch that only hands the question on to another says nothing of its own.
    sim.telling(() => {
      if (branch.say) sim.say(branch.say, who);
      if (branch.do) run(sim, branch.do);
    });
    return branch.brief ? 'brief' : true;
  }
  return false;
}


// The interpreter for the small condition/effect language rooms and characters are written in.

import type { Sim, Spot } from './sim';
import type { Cond, Effect, Rule, Topic } from './types';
import { hostile, threat } from './combat';
import { hasPerk } from './growth';
import { command } from './commands';
import { fireNear, flare, stage, warm, woodHere } from './cold';
import { ledOff, wouldLeave } from './leave';
import { brewable, brewKit, drinkBrew, knownOf, learn } from './brew';
import { lifeHere, wildTest } from './wildlife';
import { makeTest } from './make';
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

export function test(sim: Sim, c: Cond): boolean {
  const s = sim.state;
  if ('flag' in c) {
    const v = s.flags[c.flag];
    if (c.is !== undefined) return (v ?? false) === c.is;
    if (c.min !== undefined) return Number(v ?? 0) >= c.min;
    return !!v;
  }
  if ('fits' in c) return sim.space(c.fits) > 0;
  if ('brewable' in c) return brewable(sim) === c.brewable;
  if ('brewkit' in c) return brewKit(sim) === c.brewkit;
  if ('life' in c) return lifeHere(sim, c.life, c.held);
  if ('wild' in c) return wildTest(sim, c.wild);
  if ('sky' in c) return skyTest(sim, c.sky);
  if ('thaw' in c) return thawAt(sim) >= c.thaw;
  if ('make' in c) return makeTest(sim, c.make);
  if ('settle' in c) return settleTest(sim, c.settle);
  if ('country' in c) return countryOf(sim)?.test(sim, c.country) ?? false;
  if ('tidings' in c) return newsFor(sim, c.tidings);
  if ('has' in c) {
    if (!c.has.endsWith('*')) return (s.player.inv[c.has] ?? 0) >= (c.n ?? 1);
    const pre = c.has.slice(0, -1);
    return Object.entries(s.player.inv).reduce((n, [id, k]) => n + (id.startsWith(pre) ? k : 0), 0) >= (c.n ?? 1);
  }
  if ('gold' in c) return s.player.gold >= silver(sim, c.gold);
  if ('near' in c) return sim.isNear(c.near, c.d);
  if ('quest' in c) {
    const stage = Number(s.flags[questKey(c.quest)] ?? 0);
    if (c.is !== undefined && stage !== c.is) return false;
    if (c.min !== undefined && stage < c.min) return false;
    if (c.max !== undefined && stage > c.max) return false;
    return true;
  }
  if ('leaves' in c) return c.leaves === 'fire' ? ledOff(sim) : wouldLeave(sim, c.leaves);
  if ('awaits' in c) return c.awaits === 'fire' ? wantsFire(sim) : awaits(sim, c.awaits);
  if ('snug' in c) return sheltered(sim) === c.snug;
  if ('learnt' in c) {
    const [plant, effect] = c.learnt.split(':');
    return knownOf(sim, plant).includes(effect);
  }
  if ('knows' in c) return s.player.spells.includes(c.knows) || s.player.words.includes(c.knows);
  if ('skill' in c) return (s.player.skills[c.skill]?.lv ?? 0) >= c.min;
  if ('night' in c) return sim.daylight() < 0.35 === c.night;
  if ('quiet' in c) return !sim.rs.actors.some((a) => hostile(sim, a)) === c.quiet;
  if ('calm' in c) return !sim.rs.actors.some((a) => threat(sim, a)) === c.calm;
  if ('at' in c) return c.at.some((id) => id === s.room || (id.endsWith('*') && s.room.startsWith(id.slice(0, -1))));
  if ('thing' in c) return sim.things().some((t) => t.nouns.includes(c.thing)) || sim.rs.actors.some((a) => (a.kind === 'npc' ? sim.content.chars : sim.content.enemies)[a.ref]?.nouns.includes(c.thing));
  if ('afield' in c) return sim.afield() === c.afield;
  if ('hurt' in c) return (s.player.hp < s.player.maxHp) === c.hurt;
  if ('lit' in c) return !sim.isDark() === c.lit;
  if ('armed' in c) return Object.entries(sim.p.inv).some(([id, n]) => n > 0 && sim.content.items[id]?.kind === 'weapon') === c.armed;
  if ('kept' in c) return sim.kept(c.kept);
  if ('open' in c) return (sim.room.scene.kind === 'outdoor') === c.open;
  if ('cold' in c) return stage(sim) >= c.cold;
  if ('fire' in c) return fireNear(sim) === c.fire;
  if ('wood' in c) return woodHere(sim) === c.wood;
  if ('due' in c) return Number(s.flags[c.due] ?? 0) <= s.tick;
  if ('not' in c) return !test(sim, c.not);
  return c.any.some((x) => test(sim, x));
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
    else if ('heal' in e) p.hp = Math.min(p.maxHp, p.hp + e.heal * (hasPerk(sim, 'hale') ? 1.5 : 1));
    else if ('hurt' in e) sim.hurt(e.hurt, e.why);
    else if ('hide' in e) sim.setThing(e.hide, false);
    else if ('show' in e) sim.setThing(e.show, true);
    else if ('spawn' in e) sim.spawn(e.spawn, e.x, e.y, e.level);
    else if ('muster' in e) sim.muster();
    else if ('place' in e) sim.place(e.place, e.x === undefined ? undefined : { x: e.x, y: e.y ?? 0, dir: e.dir, pose: e.pose });
    else if ('sound' in e) sim.sound(e.sound);
    else if ('flare' in e) flare(sim, sim.room.things?.find((t) => t.nouns.includes(e.flare)));
    else if ('run' in e) sim.behaviours[e.run]?.(sim, e.arg);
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
  if (seller) sim.say(seller.full!.replace('%s', name), seller.name);
  else sim.say(sim.text('fullBuy', name));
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


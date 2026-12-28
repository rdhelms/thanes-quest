// How foes carry themselves in a fight, and what can be done about it but strike them. Each kind has
// a few things it does (FightDef.tempers): every one shows first, in what its body is doing, and
// something different answers each of them, a guard or a step aside or only standing still. And each
// has so much nerve. Wounds take it, and blows that come to nothing, fire, noise, a light in the
// dark, and seeing the others go; when it is gone a beast runs, and a man puts down what is in his hand.
//
// What is kept for one is in its `ai`: `mv` what it is doing, `plan` what it will do next, `nv` the
// nerve it has left, `open` how long it is left open, and `bolt`, `yield` or `cow` once it has had enough.

import { byFire, coming, hitEnemy, hostile, keeping, plural } from './combat';
import { parseWild, roomOf } from './frontier';
import { regarded } from './goals';
import { gainSkill, hasPerk, perkTells, practiseOnce } from './growth';
import { ground, placed, underground } from './heard';
import { only } from './leave';
import { all, run } from './rules';
import { PH, PW, footOf } from './scene';
import type { Sim } from './sim';
import { canPay, costOf } from './spellwork';
import type { ActorState, EnemyDef, FightDef, MoveDef, Shot, TemperDef } from './types';
import { windHere, skyView } from './weather';

/** How near something after the player has to be for it to be a fight. */
const NEAR = 112;
/** What stepping aside takes, in breath, with a light pack; shouting; and swinging a torch. */
const ASIDE = 6;
const SHOUT = 4;
const TORCH = 6;
/** The load, as a part of what can be carried, over which it tells in a fight. */
const HEAVY = 0.7;
/** How much of a torch one swing of it burns, in ticks. */
const SWUNG = 400;

const words = (sim: Sim): FightDef['words'] => sim.content.fight!.words;
const defOf = (sim: Sim, a: ActorState): EnemyDef => sim.content.enemies[a.ref];
const The = (def: EnemyDef): string => plural(def.name, 1).replace(/^An? /, 'The ');
const the = (def: EnemyDef): string => The(def).replace(/^The /, 'the ');
const fill = (text: string, def: EnemyDef): string => text.replace('%a', The(def)).replace('%n', the(def));
const pick = (sim: Sim, list: string[]): string => list[Math.floor(sim.rand() * list.length)];
const isBeast = (def: EnemyDef): boolean => !!def.spec.body && def.spec.body !== 'human';
export const isMan = (def: EnemyDef): boolean => !isBeast(def) && !def.undead && def.ai !== 'boss';
const off = (sim: Sim, a: ActorState): number => Math.hypot(sim.p.x - a.x, (sim.p.y - a.y) * 2);
const until = (sim: Sim, flag: string): boolean => Number(sim.state.flags[flag] ?? 0) > sim.state.tick;
/** Said once in a game: what is learned the hard way. */
const once = (sim: Sim, flag: string, text: string | undefined): void => {
  if (!text || sim.state.flags[flag]) return;
  sim.state.flags[flag] = true;
  sim.note(text);
};

/** How a kind of foe carries itself; none for a great foe, who has a way of his own. */
export function temperOf(sim: Sim, def: EnemyDef): TemperDef | undefined {
  if (def.ai === 'boss' || def.ai === 'prey') return undefined;
  const key = def.temper ?? (def.undead ? 'dead' : def.ai === 'archer' ? 'bow' : def.ai === 'wolf' ? 'wolf' : def.spec.body === 'bear' ? 'bear' : 'blade');
  return sim.content.fight?.tempers[key];
}

/** Done with fighting: running, on its knees, or standing off. It is no longer after anybody. */
export const beaten = (a: ActorState): boolean => a.ai.bolt > 0 || a.ai.yield > 0 || a.ai.cow > 0;

/** Those who are after the player here and now, near enough to matter. */
export function fightOn(sim: Sim): ActorState[] {
  if (sim.p.dead) return [];
  return sim.rs.actors.filter((a) => hostile(sim, a) && !coming(a) && !keeping(sim, a) && !(a.ai.averted > 0) && !(a.ai.frozen > 0) && (a.ai.seen > 0 || a.ai.post > 0)
    && (a.ai.atk > 0 || a.ai.draw > 0 || a.ai.pose > 0 || off(sim, a) < NEAR));
}

/** Those here who have put up their hands. */
export const onKnees = (sim: Sim): ActorState[] => sim.rs.actors.filter((a) => a.ai.yield > 0 && !(a.ai.bolt > 0) && a.act !== 'dead');

// ---------------------------------------------------------------------------------------------
// What each does

/** What it has in it to do, hurt as it is. */
const able = (sim: Sim, a: ActorState, t: TemperDef): MoveDef[] => {
  const left = a.hp / (a.ai.max ?? defOf(sim, a).hp);
  return t.moves.filter((m) => left > (m.over ?? 0) && left <= (m.under ?? Infinity));
};

const byOdds = (sim: Sim, list: MoveDef[]): MoveDef => {
  let r = sim.rand() * list.reduce((n, m) => n + m.odds, 0);
  return list.find((m) => (r -= m.odds) < 0) ?? list[0];
};

/** What it is doing, if it has begun something. */
export const moveOf = (sim: Sim, a: ActorState, def: EnemyDef): MoveDef | undefined => temperOf(sim, def)?.moves[a.ai.mv ?? 0];

/** What it means to do next: made up its mind once, and then it looks for the room to do it in. */
export function planOf(sim: Sim, a: ActorState, def: EnemyDef): MoveDef | undefined {
  const t = temperOf(sim, def);
  if (!t) return undefined;
  if (a.ai.plan === undefined) {
    const first = t.moves.findIndex((m) => m.first);
    a.ai.plan = first >= 0 && !a.ai.began && a.hp >= (a.ai.max ?? def.hp) ? first : a.ai.sure > 0 ? t.moves.findIndex((m) => m.dash) : t.moves.indexOf(byOdds(sim, able(sim, a, t)));
    a.ai.room = 0;
  }
  return t.moves[a.ai.plan];
}

/** Near blows are always to be had: what it does instead when somebody has come too close for what it meant to do. */
const nearMove = (t: TemperDef): number => Math.max(0, t.moves.findIndex((m) => !m.from));

/** Whoever runs has settled it: no more looking for room, or making a show. It runs them down, and takes hold of what it can reach. */
export function chases(sim: Sim, a: ActorState, def: EnemyDef): void {
  const t = temperOf(sim, def);
  if (!t) return;
  a.ai.pose = 0;
  a.ai.plan = nearMove(t);
}

/** How long a foe gives ground, looking for the room for what it means to do, before it does something else. */
export const ROOM = 24;

/** Is it where it could begin what it means to do? If so, it begins. */
export function begins(sim: Sim, a: ActorState, def: EnemyDef, reach: number, dist: number, dy: number): boolean {
  const t = temperOf(sim, def)!;
  let m = planOf(sim, a, def)!;
  if (m.from) {
    if (dist > (m.to ?? 0) || Math.abs(dy) > 12) return false;
    if (dist < m.from) {
      // Too close for it. It gives ground a moment to find the room; then it does what it can from there.
      if ((a.ai.room = (a.ai.room ?? 0) + 1) < ROOM) return false;
      m = t.moves[(a.ai.plan = nearMove(t))];
      if (dist > reach) return false;
    }
  } else if (dist > reach || Math.abs(dy) > 6) return false;
  a.ai.mv = a.ai.plan;
  delete a.ai.plan;
  [a.ai.second, a.ai.next] = [a.ai.next ?? 0, 0];
  a.ai.began = 1;
  a.ai.sure = 0;
  a.ai.atk = 1;
  a.ai.t0 = sim.state.tick;
  // Whatever throws itself goes for where the player is standing now.
  [a.ai.gx, a.ai.gy, a.ai.gone_] = [sim.p.x, sim.p.y, 0];
  shows(sim, a, def, m);
  if (a.ai.second) once(sim, 'hint.again', words(sim).again);
  return true;
}

const toldOf = (sim: Sim, def: EnemyDef): boolean => !!sim.state.flags.gentle || (isBeast(def) && hasPerk(sim, 'readsbeasts'));

/** What it is about to do, said as it can be seen; and, for whoever would rather not guess, or can read beasts, what answers it. */
export function shows(sim: Sim, a: ActorState, def: EnemyDef, m: MoveDef): void {
  const how = toldOf(sim, def) ? { guard: ' (Guard.)', aside: ' (Step aside.)', stand: ' (Stand.)' }[m.answer] : '';
  a.ai.sign = sim.state.tick;
  sim.sign(fill(pick(sim, m.sign), def) + how);
}

/** How far off it wants to stand for what it means to do. */
export const standsOff = (sim: Sim, a: ActorState, def: EnemyDef, reach: number): number => {
  const m = planOf(sim, a, def);
  return m?.from ? (m.from + (m.to ?? m.from)) / 2 : reach - 7;
};

/** How long it takes over a blow: less over the second of two. */
export const windOf = (a: ActorState, m: MoveDef): number => (a.ai.second > 0 ? Math.ceil(m.wind * 0.8) : m.wind);

/** How long the opening is between the first of two blows and the second. */
export const AGAIN = 9;

/**
 * Whether something whose blow has just been answered is not done: it leaves less of an opening, and
 * comes straight on with whatever else it knows. More of the hardened ones do. Never twice running.
 */
export function comesAgain(sim: Sim, a: ActorState, m: MoveDef): boolean {
  const t = temperOf(sim, defOf(sim, a));
  if (!t?.again || m.dash || sim.state.flags.gentle || a.ai.second > 0) return false;
  if (sim.rand() >= Math.min(0.75, t.again + 0.1 * (a.ai.lv ?? 0))) return false;
  const others = able(sim, a, t).filter((o) => !o.from && !o.bluff && o !== m);
  a.ai.plan = t.moves.indexOf(others[0] ?? m);
  a.ai.next = 1;
  a.ai.cool = 0;
  return true;
}

/** It has come to nothing: left open for a moment, and less sure of itself. */
export function wasted(sim: Sim, a: ActorState, def: EnemyDef, m: MoveDef, more = 0): void {
  a.ai.atk = 0;
  const soon = m.answer === 'aside' && !more && comesAgain(sim, a, m);
  a.ai.open = a.ai.stun = Math.max(a.ai.stun ?? 0, soon ? AGAIN : m.open + more);
  if (m.answer !== 'aside') return;
  sim.note(fill(m.miss, def));
  read(sim, m);
  sim.p.cd.riposte = 40;
  gainSkill(sim, 'block', 6);
  opened(sim, def);
  shake(sim, a, 1 + more / 20);
}

/** The first time anything is left open, what that is worth. */
export const opened = (sim: Sim, def: EnemyDef): void => once(sim, 'hint.open', fill(words(sim).open, def));

/** All show, and over: whoever stood is thought better of; whoever ran is run down. */
export function shown(sim: Sim, a: ActorState, def: EnemyDef, m: MoveDef): void {
  const p = sim.p;
  a.ai.atk = 0;
  const ran = Math.hypot(p.x - a.ai.gx, (p.y - a.ai.gy) * 2) > 14 && off(sim, a) > Math.hypot(a.x - a.ai.gx, (a.y - a.ai.gy) * 2);
  if (ran) {
    a.ai.sure = temperOf(sim, def)!.moves.some((o) => o.dash) ? 1 : 0;
    a.ai.cool = 4;
    delete a.ai.plan;
    once(sim, `taught.${m.id}`, m.taught);
    return;
  }
  if (m.open) a.ai.open = a.ai.stun = m.open;
  else a.ai.cool = 34;
  sim.note(fill(m.miss, def));
  read(sim, m);
  if (m.open) opened(sim, def);
  gainSkill(sim, 'tracking', 8);
  shake(sim, a, 2);
}

/** Struck at while it was ready for just that: it comes straight out from behind its guard. */
export function answers(sim: Sim, a: ActorState, def: EnemyDef): void {
  const m = moveOf(sim, a, def);
  a.ai.atk = a.ai.cool = 0;
  a.ai.plan = nearMove(temperOf(sim, def)!);
  if (m) taught(sim, m);
}

/** What was learned by meeting it the wrong way. */
export function taught(sim: Sim, m: MoveDef): void {
  once(sim, `taught.${m.id}`, m.taught ?? (m.answer === 'guard' ? words(sim).turned : undefined));
  sim.state.flags[`taught.${m.id}`] = true;
}

/** Is the ground here such that nothing in a hurry can stop on it: ice, or what the Frost spell has made of the snow? */
export function slick(sim: Sim, x: number, y: number): boolean {
  const f = sim.state.flags;
  const [room, till] = String(f.slick ?? '').split('|');
  if (room === sim.state.room && Number(till) > sim.state.tick && Math.hypot(x - Number(f['slick.x']), (y - Number(f['slick.y'])) * 2) < 40) return true;
  return ground(sim, x, y) === 'ice';
}

/** What stands at a spot and is tall enough to stop an arrow, or somebody running. */
export function solid(sim: Sim, x: number, y: number, sc = sim.scene()): boolean {
  const [i, j] = [Math.round(x), Math.round(y)];
  // (Nothing stands on the ground under the picture.)
  if (i < 0 || i >= PW || j < sc.walkTop || j >= PH) return false;
  return sc.blocked(i, j) && sc.pri[Math.max(0, j - 14) * PW + i] >= j - 8;
}

/**
 * It throws itself at where the player stood: a stride of it each tick. True while it is still
 * going. Whoever is not there any more is gone by; and a tree does what a guard cannot.
 */
export function dashes(sim: Sim, a: ActorState, def: EnemyDef, m: MoveDef, land: () => void): boolean {
  const p = sim.p;
  const sc = sim.scene();
  if (!a.ai.gone_) {
    const [dx, dy] = [a.ai.gx - a.x, a.ai.gy - a.y];
    const d = Math.hypot(dx, dy * 2) || 1;
    [a.ai.ux, a.ai.uy] = [dx / d, dy / d];
  }
  a.dir = a.ai.ux >= 0 ? 'right' : 'left';
  const big = def.spec.size ?? 1;
  for (let k = 0; k < 3; k++) {
    const [nx, ny] = [a.x + a.ai.ux * 2.4, a.y + a.ai.uy * 2.4];
    if (Math.hypot(p.x - nx, (p.y - ny) * 2) < 12 + 3 * big && Math.abs(p.y - ny) <= 8) return land(), false;
    // (Something very big does not fit past what a wolf would slip by.)
    const [ahead, wide] = [a.ai.ux >= 0 ? def.girth ?? 0 : -(def.girth ?? 0), def.girth ? [0, -4, 4, -8, 8] : [0]];
    const met = wide.find((w) => solid(sim, nx + (w ? ahead / 2 : 0), ny + w));
    if (met !== undefined || nx < 8 || nx > PW - 9 || ny <= sc.walkTop + 1 || ny > footOf() - 3 || sc.blocked(nx, ny)) {
      const hard = met !== undefined;
      wasted(sim, a, def, m, hard ? 24 : 0);
      if (hard) {
        sim.note(fill(words(sim)[underground(sim.state.room) ? 'crashUnder' : 'crash'], def).replace('%s', standing(sim, nx + (met ? ahead / 2 : 0), ny + met!)));
        sim.impact('kill');
        sim.sound('fall', placed(sim, a.x, a.y, 200));
      }
      return false;
    }
    [a.x, a.y] = [nx, ny];
    a.ai.gone_ += 2.4;
  }
  a.t++;
  a.frame = a.t & 3;
  a.act = 'walk';
  // On ice, or past whoever it was after, it cannot stop where it would like to.
  if (slick(sim, a.x, a.y) && a.ai.gone_ > 18) {
    sim.note(fill(isBeast(def) ? words(sim).slid : words(sim).slidMan, def));
    wasted(sim, a, def, m, 18);
    return false;
  }
  if (a.ai.gone_ < m.dash!) return true;
  wasted(sim, a, def, m);
  return false;
}

/** Foes on both hands at once, and nothing at the player's back: a guard faces only one of them. */
export function between(sim: Sim): boolean {
  const p = sim.p;
  if (covered(sim)) return false;
  const near = fightOn(sim).filter((a) => Math.abs(a.y - p.y) < 26 && Math.abs(a.x - p.x) < 52);
  return near.some((a) => a.x < p.x - 6) && near.some((a) => a.x > p.x + 6);
}
/** What that does to a guard, the first time. */
export const hemmed = (sim: Sim): void => once(sim, 'hint.between', words(sim).between);
export const covered = (sim: Sim, sc = sim.scene()): boolean => solid(sim, sim.p.x - 12, sim.p.y, sc) || solid(sim, sim.p.x + 12, sim.p.y, sc);

/** The side of the player that a second wolf goes round to, while the first holds their eye; 0 if it need not. */
export function flank(sim: Sim, a: ActorState): number {
  if (defOf(sim, a).ai !== 'wolf' || a.ai.barred > 5 || covered(sim)) return 0;
  const p = sim.p;
  const first = sim.rs.actors.find((b) => b !== a && defOf(sim, b)?.ai === 'wolf' && hostile(sim, b) && b.ai.seen > 0 && !coming(b) && off(sim, b) < off(sim, a));
  return first && off(sim, first) < 70 ? (first.x < p.x ? 1 : -1) : 0;
}

/** Whoever means to have something off the player says so first, and gives them a moment to think about it. True while they wait. */
export function demands(sim: Sim, a: ActorState, def: EnemyDef, dist: number): boolean {
  const ai = a.ai;
  if (ai.pose > 0) {
    if (a.hp < (ai.max ?? def.hp) || dist < 26) return (ai.pose = 0), false;
    ai.pose--;
    return true;
  }
  if (ai.spoke || ai.warned || ai.post > 0 || !temperOf(sim, def)?.demands || a.hp < (ai.max ?? def.hp) || dist > (def.ai === 'archer' ? 150 : 84) || a.id.includes(':hold')) return false;
  for (const b of sim.rs.actors) if (hostile(sim, b) && isMan(defOf(sim, b))) [b.ai.spoke, b.ai.pose] = [1, 50];
  ai.sign = sim.state.tick;
  const f = sim.state.flags;
  const w = words(sim);
  sim.sign(fill(f['hands.struck'] ? w.demandKnown : Number(f['hands.spared'] ?? 0) >= 2 ? w.demandSpared : regarded(sim, 'nerve') ? w.demandNamed : pick(sim, w.demand), def));
  return true;
}

// ---------------------------------------------------------------------------------------------
// Nerve

/** What it takes, for this one, with these others about it, against somebody of whom this is known. */
function nerveOf(sim: Sim, a: ActorState, t: TemperDef): number {
  const with_ = sim.rs.actors.filter((b) => b !== a && hostile(sim, b) && !coming(b)).length;
  const known = t.breaks === 'yields' && Number(sim.state.flags['hands.spared'] ?? 0) >= 2 ? 1 : 0;
  const named = isMan(defOf(sim, a)) && regarded(sim, 'nerve') ? 1 : 0;
  return t.nerve! + 0.5 * (a.ai.lv ?? 0) + 0.5 * Math.min(3, with_) - Math.max(known, named);
}

/** Something has shaken it (or, less than nothing, heartened it). */
export function shake(sim: Sim, a: ActorState, n: number): void {
  const def = defOf(sim, a);
  const t = def && temperOf(sim, def);
  if (!t || t.nerve === undefined || def.firm || !hostile(sim, a)) return;
  const full = nerveOf(sim, a, t);
  a.ai.nv = Math.min(full + 1, (a.ai.nv ?? full) - n);
  if (a.ai.nv > 0) return;
  const w = words(sim);
  if (t.breaks === 'yields' && sim.state.flags['hands.struck']) {
    // They have heard what comes of putting up their hands to this one.
    a.ai.nv = 99;
    return sim.note(fill(w.never, def));
  }
  a.ai.atk = a.ai.draw = a.ai.pose = a.ai.open = a.ai.stun = 0;
  a.ai.wind = 0;
  if (def.cows) {
    a.ai.cow = 1;
    sim.note(w.cowed);
    return;
  }
  if (t.breaks === 'yields') return yields(sim, a, def);
  a.ai.bolt = 1;
  sim.note(fill(isBeast(def) ? w.bolts.beast : w.bolts.man, def));
  outOfIt(sim, a);
}

/** A wound, or a companion lost, on whoever is left. */
export function wounded(sim: Sim, a: ActorState, was: number): void {
  const full = a.ai.max ?? defOf(sim, a).hp;
  // (Hurt twice over is not of itself enough to send a wolf off, or few would ever be brought down.)
  for (const at of [0.6, 0.3]) if (was / full > at && a.hp / full <= at) shake(sim, a, sim.state.flags.gentle ? 1.5 : 1.25);
}
export function bereft(sim: Sim, a: ActorState): void {
  for (const b of [...sim.rs.actors]) if (b !== a && hostile(sim, b) && b.ai.seen > 0) shake(sim, b, isBeast(defOf(sim, b)) === isBeast(defOf(sim, a)) ? 1.5 : 0.5);
}

/** Those holding a pass between them, if this is one of them. */
const band = (sim: Sim, a: ActorState): ActorState[] => (a.id.includes(':hold') ? sim.rs.actors.filter((b) => b.id.includes(':hold') && b.act !== 'dead') : []);

function yields(sim: Sim, a: ActorState, def: EnemyDef): void {
  const w = words(sim);
  // Whoever holds a gap holds it for silver. Pushed this far, and nobody dead of it yet, they stand away from it.
  const mates = band(sim, a);
  if (mates.length && !sim.rs.dead.some((id) => id.includes(':hold')) && parseWild(sim.state.room)) {
    sim.say(w.aside);
    run(sim, [{ run: 'letBy', arg: sim.state.room }]);
    gainSkill(sim, 'speech', 12);
    return;
  }
  a.ai.yield = 1;
  // (Whatever was coming is not coming now.)
  a.ai.atk = a.ai.draw = a.ai.wind = 0;
  a.act = 'kneel';
  sim.note(fill(def.ai === 'archer' ? w.yieldsBow : w.yields, def));
  sim.sound('take');
  outOfIt(sim, a);
}

/** Out of the fight, one way or another: gone from here until it would have come back had it been killed. */
function outOfIt(sim: Sim, a: ActorState): void {
  if (!a.id.startsWith('dyn:') && !sim.rs.dead.includes(a.id)) {
    sim.rs.dead.push(a.id);
    (sim.rs.deadAt ??= {})[a.id] = sim.state.tick;
  }
  for (const b of [...sim.rs.actors]) if (b !== a && hostile(sim, b) && b.ai.seen > 0 && isBeast(defOf(sim, b)) === isBeast(defOf(sim, a))) shake(sim, b, 1);
  cleared(sim);
}

/** The last one down or gone: the room, and the game, may have something to say about that. */
export function cleared(sim: Sim): void {
  if (sim.p.dead || sim.rs.actors.some((k) => hostile(sim, k) || k.ai.cow > 0)) return;
  for (const r of [...(sim.room.rules ?? []), ...sim.content.rules]) if (r.cleared && all(sim, r.if)) run(sim, r.do);
}

/** One that has had enough, each tick: it runs, or kneels, or stands off. */
export function beatenAI(sim: Sim, a: ActorState, def: EnemyDef, go: (x: number, y: number, speed: number) => void): void {
  const p = sim.p;
  const ai = a.ai;
  ai.wind = 0;
  if (ai.flash > 0) ai.flash--;
  if (ai.bolt > 0) {
    // Away from the player, and out by whichever side that is.
    if (ai.bolt === 1) ai.bx = a.x >= p.x ? PW + 40 : -40;
    ai.bolt++;
    const pace = (def.run ?? def.speed) * 1.25;
    go(ai.bx, a.y, pace);
    if (a.x < 12 || a.x > PW - 13 || ai.bolt > 120) ai.gone = 1;
    return;
  }
  if (ai.yield > 0) {
    a.act = 'kneel';
    return;
  }
  // Standing off: she keeps the same distance, whichever way the player goes.
  const d = off(sim, a);
  if (d < 52) go(a.x + Math.sign(a.x - p.x || 1) * 40, a.y, 1);
  else {
    a.act = 'idle';
    a.dir = p.x >= a.x ? 'right' : 'left';
  }
}

/** One of those that run with others, and has been left by them. */
export function leftAlone(sim: Sim, a: ActorState, def: EnemyDef): boolean {
  if (!def.cows || a.ai.cow > 0 || sim.rs.actors.some((b) => b !== a && hostile(sim, b))) return false;
  a.ai.cow = 1;
  a.ai.atk = 0;
  sim.note(words(sim).cowed);
  return true;
}

/** Whether something keeping its ground has the wind of the player: from upwind it has them sooner, from down of it later. */
export function scent(sim: Sim, a: ActorState): number {
  if (!isBeast(defOf(sim, a)) || windHere(sim) < 0.5) return 1;
  const way = skyView(sim)?.way ?? 0;
  const dx = a.ai.px - sim.p.x;
  return Math.abs(dx) < 20 || !way ? 1 : Math.sign(dx) === way ? 1.2 : 0.75;
}

// ---------------------------------------------------------------------------------------------
// What the player can do

/** How far past easy the pack is: 0 for a load that does not tell, 1 for a full one. */
export const laden = (sim: Sim): number => Math.max(0, Math.min(1, (sim.load() / sim.limit() - HEAVY) / (1 - HEAVY)));
export const asideCost = (sim: Sim): number => Math.round(ASIDE * (1 + laden(sim)));

const clear = (sim: Sim, x: number, y: number, sc = sim.scene(), edge = 10): boolean => {
  return x >= edge && x <= PW - 1 - edge && y > sc.walkTop + 1 && y < footOf() - 3 && !sc.blocked(x, y) && !sc.blocked(x - 4, y) && !sc.blocked(x + 4, y);
};

/** Out of the way of whatever is coming: up or down the picture, or back, whichever there is room for. */
export function stepAside(sim: Sim): boolean {
  const p = sim.p;
  const foes = fightOn(sim);
  const foe = foes.filter((a) => a.ai.atk > 0 || a.ai.draw > 0).sort((a, b) => off(sim, a) - off(sim, b))[0] ?? foes.sort((a, b) => off(sim, a) - off(sim, b))[0];
  if (!foe) return false;
  const cost = asideCost(sim);
  const spent = p.sp < cost * 0.6;
  const down = laden(sim) > 0 && slick(sim, p.x, p.y);
  const n = down ? 2 : spent ? 3 : 6;
  const back = p.x >= foe.x ? 1 : -1;
  // Up or down, or a long way back; or slantwise, in from the side of the picture, round whatever is in the way of that.
  const open = (list: number[][], far: number): number[][] => list.filter(([dx, dy]) => Array.from({ length: far }, (_, k) => k + 1).every((k) => clear(sim, p.x + dx * k, p.y + dy * k, sim.scene(), Math.min(10, p.x))));
  const inward = p.x < PW / 2 ? 2 : -2;
  const ways = [open([[0, -2], [0, 2], [back * 4, 0]], n), open([[inward, -2], [inward, 2], [-inward, -2], [-inward, 2]], n), open([[0, -2], [0, 2], [inward, -2], [inward, 2]], Math.min(n, 5))].find((w) => w.length) ?? [];
  if (!ways.length) return sim.note(words(sim).noRoom), true;
  // Of two sides, the one the others are not on.
  const room = ([dx, dy]: number[]): number => Math.min(...foes.filter((a) => a !== foe).map((a) => Math.hypot(a.x - p.x - dx * n, (a.y - p.y - dy * n) * 2)), 200) + (dy ? (Math.sign(dy) === Math.sign(p.y - foe.y || 1) ? 6 : 0) : -80);
  const [dx, dy] = ways.sort((a, b) => room(b) - room(a))[0];
  p.sp = Math.max(0, p.sp - cost);
  // (Whatever blow was in hand is let go, and the one after it.)
  if (p.act === 'swing') [p.act, p.t] = ['idle', 0];
  delete p.next;
  p.slip = { dx, dy, n };
  p.blocking = false;
  p.cd.asided = 24;
  p.dir = foe.x >= p.x ? 'right' : 'left';
  sim.sound('swing');
  if (down || spent) sim.note(down ? words(sim).slips : words(sim).short);
  return true;
}

function backAway(sim: Sim): void {
  const p = sim.p;
  const foes = fightOn(sim);
  const x = foes.reduce((n, a) => n + a.x, 0) / foes.length;
  p.dir = x >= p.x ? 'right' : 'left';
  p.slip = { dx: x >= p.x ? -2 : 2, dy: 0, n: 26, back: true };
  p.cd.backed = 60;
  sim.note(words(sim).backs);
}

/** Beasts not hurt, and backed away from, let a person go. */
export function letsGo(sim: Sim, a: ActorState, def: EnemyDef, dist: number): boolean {
  if (!(sim.p.cd.backed > 0) || !isBeast(def) || a.ai.post > 0 || a.hp < (a.ai.max ?? def.hp) || dist < 74 || a.ai.atk > 0) return false;
  if ((a.ai.parted = (a.ai.parted ?? 0) + 1) < 12) return false;
  for (const b of sim.rs.actors) if (hostile(sim, b) && isBeast(defOf(sim, b)) && b.hp >= (b.ai.max ?? defOf(sim, b).hp)) [b.ai.averted, b.ai.seen, b.ai.parted, b.ai.chase] = [500, 0, 0, 0];
  sim.note(fill(words(sim).letGo, def));
  gainSkill(sim, 'tracking', 10);
  return true;
}

/** In close, under whatever is meant to reach over them. */
function closeIn(sim: Sim): void {
  const foe = fightOn(sim).sort((a, b) => off(sim, a) - off(sim, b))[0];
  sim.walk(foe.x + (sim.p.x >= foe.x ? 1 : -1) * (12 + (defOf(sim, foe).girth ?? 0) / 2), foe.y);
}

/** Ice, thrown at something with a fire in it. */
function throwIce(sim: Sim): void {
  const w = words(sim).ice;
  if (!((sim.p.inv.rimeice ?? 0) > 0)) return sim.note(w.none);
  const foe = fightOn(sim).sort((a, b) => off(sim, a) - off(sim, b))[0];
  const def = defOf(sim, foe);
  sim.lose('rimeice');
  sim.sound('break.ice');
  const hot = !!def.hot;
  sim.note(fill(hot ? w.hot : w.cold, def));
  // (It is a shock to it the first time.)
  const first = hot && !(foe.ai.iced > 0);
  hitEnemy(sim, foe, first ? 22 : hot ? 12 : 7, 'archery');
  if (first && hostile(sim, foe)) [foe.ai.atk, foe.ai.open, foe.ai.stun, foe.ai.iced] = [0, 40, 40, 1];
}

function shout(sim: Sim): void {
  const w = words(sim);
  const p = sim.p;
  p.sp = Math.max(0, p.sp - SHOUT);
  sim.sound('snarl', { k: 0.7 });
  const all_ = fightOn(sim);
  const again = all_.every((a) => a.ai.heard > 0);
  sim.note(again ? w.shoutTwice : w.shout);
  gainSkill(sim, 'speech', again ? 0.5 : 3);
  const voice = hasPerk(sim, 'levelvoice') ? 1.6 : 1;
  if (all_.some((a) => !defOf(sim, a).undead)) perkTells(sim, 'levelvoice');
  for (const a of all_) {
    const def = defOf(sim, a);
    const t = temperOf(sim, def);
    if (def.undead) {
      if (all_.every((b) => defOf(sim, b).undead)) return sim.note(w.shoutDead);
      continue;
    }
    const minds = t?.noise || a.hp < (a.ai.max ?? def.hp) * 0.6 || hasPerk(sim, 'levelvoice');
    if (!minds) {
      if (!a.ai.heard) sim.note(fill(w.shoutMan, def));
      a.ai.heard = 1;
      continue;
    }
    const n = a.ai.heard ? 0.2 : 1.25 * voice;
    a.ai.heard = 1;
    // It thinks again about whatever it had not begun.
    if (!(a.ai.atk > 0)) a.ai.cool = Math.max(a.ai.cool ?? 0, 16);
    shake(sim, a, n);
  }
}

/** Is there a torch alight in the hand, or one that could be? */
const burning = (sim: Sim): boolean => until(sim, 'torch');
const canTorch = (sim: Sim): boolean => burning(sim) || ((sim.p.inv.torch ?? 0) > 0 && !!sim.state.flags['hearth.lit']);

function torch(sim: Sim): void {
  const w = words(sim);
  const f = sim.state.flags;
  if (!canTorch(sim)) return sim.note(w.torchNone);
  if (!burning(sim)) f.torch = f.light = sim.state.tick + 2400;
  f.torch = Number(f.torch) - SWUNG;
  f.light = Math.min(Number(f.light ?? 0), Number(f.torch));
  sim.p.sp = Math.max(0, sim.p.sp - TORCH);
  sim.sound('cast.flame', { vol: 0.6 });
  const foes = fightOn(sim);
  const beasts = foes.filter((a) => isBeast(defOf(sim, a)));
  sim.note(beasts.length ? w.torch : w.torchDead);
  for (const a of beasts) {
    if (defOf(sim, a).fearless) continue;
    a.ai.atk = 0;
    a.ai.scared = Math.max(a.ai.scared ?? 0, 26);
    shake(sim, a, a.ai.brand ? 0.75 : 1.5);
    a.ai.brand = 1;
  }
  if (Number(f.torch) <= sim.state.tick) sim.note(w.torchOut);
}

const meat = (sim: Sim): string | undefined => sim.content.settle?.food.find((id) => (sim.p.inv[id] ?? 0) > 0 && !sim.content.items[id].nouns.includes('cheese'));
const hungry = (sim: Sim): ActorState | undefined => fightOn(sim).filter((a) => defOf(sim, a).leaves === 'meat').sort((a, b) => off(sim, a) - off(sim, b))[0];

function throwMeat(sim: Sim): void {
  const w = words(sim).meat;
  const id = meat(sim);
  const a = hungry(sim);
  if (!id) return sim.note(w.none);
  if (!a) return sim.note(w.man);
  sim.note(w.one.replace('%s', sim.named(id, 1, true)));
  sim.lose(id);
  sim.sound('take');
  gainSkill(sim, 'tracking', 8);
  a.ai.atk = a.ai.stun = 0;
  a.ai.bolt = 1;
  sim.note(fill(w.done, defOf(sim, a)));
  outOfIt(sim, a);
}

/** What giving in would cost: half of what is in the purse. */
const ransom = (sim: Sim): number => Math.ceil(sim.p.gold / 2);
const robbers = (sim: Sim): ActorState[] => fightOn(sim).filter((a) => isMan(defOf(sim, a)) && !defOf(sim, a).firm);

function giveIn(sim: Sim): void {
  const w = words(sim).gives;
  const p = sim.p;
  const cost = ransom(sim);
  if (!cost) return sim.note(w.none);
  p.gold -= cost;
  p.blocking = false;
  sim.sound('take');
  sim.note(w.all.replace('%d', String(cost)));
  // They keep to where they are now, and let the player go; nearer than that, it begins again.
  for (const a of sim.rs.actors) {
    if (a.kind !== 'enemy' || !hostile(sim, a) || !isMan(defOf(sim, a))) continue;
    const ai = a.ai;
    ai.atk = ai.draw = ai.pose = ai.stun = 0;
    ai.max = a.hp;
    [ai.post, ai.px, ai.py, ai.warned, ai.spoke, ai.chase] = [Math.max(10, Math.min(40, off(sim, a) * 0.75)), a.x, a.y, 1, 1, 0];
  }
}

const STANDS: Record<string, string> = {
  pine: 'tree', hungpine: 'tree', greatoak: 'tree', deadtree: 'tree', hangtree: 'tree', boulder: 'boulder', crag: 'rock', stone: 'stone', tallystone: 'stone', dolmen: 'stones', cairn: 'cairn',
  tent: 'tent', bigtent: 'tent', cart: 'cart', sledge: 'sledge', handcart: 'cart', woodpile: 'woodpile', logpile: 'woodpile', haystack: 'haystack', stonewall: 'wall', tower: 'tower', tollhouse: 'wall', pillar: 'pillar', sarcophagus: 'tomb', bookcase: 'bookcase', barrel: 'barrel', caskrack: 'casks', pitprop: 'prop',
};
/** What the thing standing at a spot is called, for somebody with their back to it. */
function standing(sim: Sim, x: number, y: number): string {
  const near = (sim.room.scene.props ?? []).filter((p) => STANDS[p.t]).map((p) => ({ p, d: Math.hypot(p.x - x, (p.y - y) * 2) })).sort((a, b) => a.d - b.d)[0];
  return near && near.d < 70 ? STANDS[near.p.t] : sim.room.scene.kind === 'outdoor' ? 'rock' : 'wall';
}

/** An arrow in a tree: said when it was the player's, or was meant for them. */
export function stopped(sim: Sim, s: Shot): void {
  if (!sim.content.fight || (s.from === 'enemy' && Math.abs(s.x - sim.p.x) > 30)) return;
  sim.note(words(sim).stopped[s.from === 'player' ? 'yours' : 'theirs'].replace('%s', standing(sim, s.x, s.y)));
}

type Cover = { x: number; y: number; what: string } | null;
/** The last answer, which holds for as long as nobody has moved: it is asked for at every picture drawn. */
const lastCover = new WeakMap<Sim, { key: string; at: Cover }>();

/** The nearest spot with something solid beside it; from a bow, the nearest with something solid in between. */
function coverSpot(sim: Sim): Cover {
  const p = sim.p;
  const bow = fightOn(sim).find((a) => defOf(sim, a).ai === 'archer');
  const [px, py] = [Math.round(p.x / 4) * 4, Math.round(p.y / 4) * 4];
  const key = `${sim.state.room} ${px} ${py} ${bow ? Math.round(bow.x / 8) : ''}`;
  const last = lastCover.get(sim);
  if (last?.key === key) return last.at;
  const sc = sim.scene();
  let best: { x: number; y: number; side: number; d: number } | null = null;
  for (let y = py - 40; y <= py + 40; y += 4)
    for (let x = px - 88; x <= px + 88; x += 4) {
      const d = Math.hypot(x - px, (y - py) * 2);
      if (best && d >= best.d) continue;
      const side = [-12, 12].find((s) => (!bow || Math.sign(bow.x - x) === Math.sign(s)) && solid(sim, x + s, y, sc));
      if (side && clear(sim, x, y, sc)) best = { x, y, d, side };
    }
  const at = best && { x: best.x, y: best.y, what: standing(sim, best.x + best.side, best.y) };
  lastCover.set(sim, { key, at });
  return at;
}
const hidden = (sim: Sim): boolean => {
  const bow = fightOn(sim).find((a) => defOf(sim, a).ai === 'archer');
  return bow ? solid(sim, sim.p.x + 12 * Math.sign(bow.x - sim.p.x || 1), sim.p.y) : covered(sim);
};

function takeCover(sim: Sim): void {
  const at = coverSpot(sim);
  if (!at) return sim.note(words(sim).coverNone);
  sim.note(words(sim).cover.replace('%s', at.what));
  sim.walk(at.x, at.y);
}

/** What is carried and could be let fall: the heavy things, and not what is worn, held, or kept for a reason. */
const dead = (sim: Sim): string[] => Object.keys(sim.p.inv).filter((id) => sim.p.inv[id] > 0 && sim.weight(id) > 0 && !sim.content.items[id].keep && sim.p.inv[id] > (sim.onPerson(id) ? 1 : 0));
function dropPack(sim: Sim): void {
  const list = dead(sim);
  if (!list.length) return sim.note(words(sim).packNone);
  for (const id of list) {
    const n = sim.p.inv[id] - (sim.onPerson(id) ? 1 : 0);
    sim.lose(id, n);
    sim.putDown(id, n, sim.p.x, sim.p.y);
  }
  sim.sound('fall', { vol: 0.6 });
  sim.note(words(sim).pack);
  sim.state.flags['pack.at'] = sim.state.room;
}

const MY_PACK = '(?:my|your) (?:own )?(?:pack|bag|load|things|stuff|gear|goods|belongings)';
const THE_LOT = '(?:it )?all(?: of (?:it|them|this|that))?|everything|(?:all )?(?:the|this|that) (?:lot|stuff)|them all';
const UP_AGAIN = '(?: (?:back|up|again|here|now|from (?:the|off the) ground|off the ground))*';
const TAKE_UP = new RegExp(`^(?:take|get|grab|collect|gather|pick|fetch|shoulder|lift|carry|put)(?: up| back| on)* (?:(?:all )?(?:of )?(${MY_PACK})|(the (?:pack|bag))|${THE_LOT})(?: (?:back )?on)?${UP_AGAIN}$`);

/** The pack put down before there is any fight for it, or taken up again with all that was in it. */
export function packLine(sim: Sim, line: string, afoot: boolean): boolean {
  const l = line.trim().toLowerCase().replace(/[?.!]+$/, '').replace(/\s+/g, ' ');
  if (!sim.content.fight) return false;
  if (/^(?:drop|throw down|throw off|put down|set down|take off|leave) (?:my|your) (?:pack|bag|load)$/.test(l)) return dropPack(sim), true;
  const up = TAKE_UP.exec(l);
  if (!up) return false;
  const lies = [...(sim.rs.ground ?? [])].filter((g) => g.n > 0);
  const at = sim.state.flags['pack.at'];
  // ("The pack" may be somebody else's, where one is to be seen.)
  if (up[2] && (at !== sim.state.room || sim.things().some((t) => t.nouns.includes('pack')))) return false;
  if (!lies.length) {
    if (!up[1]) return false;
    const there = typeof at === 'string' && at !== sim.state.room ? roomOf(sim.content, at)?.name ?? '' : '';
    return sim.say(there ? words(sim).packThere.replace('%s', there) : words(sim).packOn), true;
  }
  const far = (g: { x: number; y: number }): number => Math.hypot(g.x - sim.p.x, (g.y - sim.p.y) * 2);
  const near = lies.reduce((a, b) => (far(b) < far(a) ? b : a));
  if (!sim.within(near.x, near.y, 30)) {
    if (afoot) sim.approach({ x: near.x, y: near.y, d: 24 }, line);
    else sim.say(sim.text('notClose'));
    return true;
  }
  // The light things first, so that as much as can be comes along.
  let got = 0;
  for (const g of lies.sort((a, b) => sim.weight(a.item) - sim.weight(b.item))) got += sim.pickUp(g.item, g.n);
  const left = (sim.rs.ground ?? []).filter((g) => g.n > 0);
  if (!left.length && at === sim.state.room) delete sim.state.flags['pack.at'];
  if (got) sim.sound('take');
  const rest = left.map((g) => sim.named(g.item, g.n)).join(', ');
  sim.say(words(sim)[!got ? 'packFull' : left.length ? 'packPart' : 'packUp'].replace('%s', rest));
  return true;
}

/** A light, at night, in eyes that were used to the dark. */
export function dazzle(sim: Sim): boolean {
  if (sim.daylight() > 0.35 && sim.room.scene.kind === 'outdoor') return false;
  const foes = fightOn(sim).filter((a) => !defOf(sim, a).undead && defOf(sim, a).ai !== 'boss' && !a.ai.dazed);
  if (!foes.length) return false;
  sim.note(words(sim).dazzle);
  for (const a of foes) {
    a.ai.dazed = 1;
    a.ai.atk = a.ai.draw = 0;
    a.ai.open = a.ai.stun = 18;
    shake(sim, a, 1.5);
  }
  return true;
}

/** The Frost spell, said at the ground in a fight. */
export function ice(sim: Sim, ticks: number): void {
  const f = sim.state.flags;
  f.slick = `${sim.state.room}|${sim.state.tick + Math.round(ticks)}`;
  [f['slick.x'], f['slick.y']] = [Math.round(sim.p.x), Math.round(sim.p.y)];
  sim.note(words(sim).slick);
}

// ---------------------------------------------------------------------------------------------
// Those who have put up their hands

function spare(sim: Sim, purse: boolean): void {
  const w = words(sim);
  const f = sim.state.flags;
  for (const a of onKnees(sim)) {
    const def = defOf(sim, a);
    a.ai.yield = 0;
    a.ai.bolt = 1;
    if (purse) {
      const gold = (def.death ?? []).reduce((n, e) => n + ('gold' in e && typeof e.gold === 'number' ? e.gold : 0), 0);
      sim.p.gold += gold;
      run(sim, (def.death ?? []).filter((e) => 'set' in e && e.set === 'reaver.key'));
      sim.note(fill(gold ? w.purse : w.purseNone, def).replace('%d', String(gold)));
      sim.sound('take');
    } else {
      f['hands.spared'] = Number(f['hands.spared'] ?? 0) + 1;
      sim.note(fill(pick(sim, w.spared), def));
      gainSkill(sim, 'speech', 12);
    }
  }
}

function strikeDown(sim: Sim): void {
  const a = onKnees(sim).sort((x, y) => off(sim, x) - off(sim, y))[0];
  const def = defOf(sim, a);
  a.ai.yield = 0;
  sim.state.flags['hands.struck'] = Number(sim.state.flags['hands.struck'] ?? 0) + 1;
  sim.note(fill(words(sim).struck, def));
  hitEnemy(sim, a, 9999, 'blade');
}

/** What somebody on their knees says to whatever is said to them, and what comes of calling after one let go; nothing, if there is one of them still on their feet to answer for them. */
export function givenUp(sim: Sim, def: EnemyDef): string | null {
  if (!sim.content.fight) return null;
  const all_ = sim.rs.actors.filter((a) => a.kind === 'enemy' && a.act !== 'dead' && sim.content.enemies[a.ref]?.name === def.name);
  if (!all_.length || all_.some((a) => !beaten(a))) return null;
  if (!onKnees(sim).some((a) => all_.includes(a))) return all_.some((a) => a.ai.bolt > 0) ? fill(words(sim).gone, def) : null;
  const f = sim.state.flags;
  const lines = words(sim).given;
  f['hands.said'] = Number(f['hands.said'] ?? 0) + 1;
  return fill(lines[(Number(f['hands.said']) - 1) % lines.length], def);
}

/** Struck at with a hand up: not by accident. */
export const handsUp = (sim: Sim, a: ActorState): void => sim.note(fill(words(sim).handsUp, defOf(sim, a)));

// ---------------------------------------------------------------------------------------------
// Asked for in words, or by a button

const WHO = "(?: (?:at|to|from|for))?(?: (?:the |this |that |these |those )?(?:it|him|her|them|wol(?:f|ves)|bears?|beasts?|dogs?|bandits?|reavers?|robbers?|archers?|m[ae]n|wom[ae]n|chief|dead|walkers?))?(?: all)?(?: go)?";
const SAID: [RegExp, (sim: Sim) => void, 'fight' | 'knees'][] = [
  [new RegExp(`^(?:step|move|jump|leap|dive|get|go) (?:aside|to the side|out of (?:the|its|his|her) way|clear|sideways)$|^(?:dodge|sidestep|side-step|evade|duck|roll)${WHO}$`), (sim) => void stepAside(sim), 'fight'],
  [/^(?:stand|stay|hold|keep)(?: (?:your|my|the) ground| still| firm| fast| put)?$|^(?:wait|don't move|do nothing|breathe|catch (?:my|your) breath|get (?:my|your) breath(?: back)?)$/, (sim) => ((sim.p.cd.stood = 44), sim.note(words(sim).stands)), 'fight'],
  [new RegExp(`^(?:back|walk|step|move|edge|go) (?:away|off|back|backwards?)(?: slowly)?${WHO}$|^(?:retreat|withdraw)$`), backAway, 'fight'],
  [/^(?:get|go|step|move|run|duck|dive|stand|slip)(?: right| in| close)* (?:under|beneath|below|up to) (?:its|the|his|her|it|them)(?: \w+)?$|^(?:close in|get in close|get close|step in|move in)$/, closeIn, 'fight'],
  [/^(?:throw|toss|hurl|fling|chuck|lob) (?:the |my |a |some )?(?:blade of |lump of |piece of )?(?:rime[- ]?ice|ice|icicle)(?: .*)?$/, throwIce, 'fight'],
  [new RegExp(`^(?:shout|yell|scream|roar|bellow|growl|howl)${WHO}$|^(?:make (?:a )?(?:lot of )?noise|scare (?:it|them|him|her)(?: off| away)?|look big|wave (?:my |your )?arms)$`), shout, 'fight'],
  [/^(?:wave|swing|thrust|brandish|use|hold up|light|show|shake)(?: (?:the|a|my))? (?:burning |lit )?torch(?: .*)?$/, torch, 'fight'],
  [/^(?:throw|toss|give|feed|chuck|leave|drop|offer) (?:(?:it|them|him|the wol(?:f|ves)|the bear|wol(?:f|ves)) )?(?:the |some |a |my )?(?:strip of |haunch of )?(?:smoked )?(?:meat|venison|haunch|hare|fish|char|ptarmigan|bird|food)(?: .*)?$/, throwMeat, 'fight'],
  [/^(?:yield|surrender|give (?:up|in)|submit|give (?:them|him|her) (?:the |my |some |half my |\d+ |all my )?(?:silver|money|purse|gold)|pay (?:them|him|her|the .*)|(?:throw|put) down (?:the |my |some )?(?:silver|money|purse))$/, giveIn, 'fight'],
  [/^(?:(?:get|put|stand with) )?(?:my |your )?back (?:to|against) (?:the |a |that |something)?.*$|^(?:take cover|hide)(?: behind .*)?$|^get behind .*$/, takeCover, 'fight'],
  [/^(?:drop|throw down|throw off|let go of|put down) (?:the |my )?(?:pack|bag|load|everything)$/, dropPack, 'fight'],
  [/^(?:let|allow) (?:the \w+ |him |her |them |it |\w+ )+?(?:go|leave|live)$|^(?:spare|release|free|forgive)(?: .*)?$|^(?:go|leave|go home|be off|get out|run)$|^(?:tell|order|ask|make|let) (?:him|her|them|(?:the )?(?:bandit |robber )?\w+) (?:to )?(?:go|leave|run|get out|go home|be off|walk|find|get|work)\b.*$|^show mercy$/, (sim) => spare(sim, false), 'knees'],
  [/^(?:take|rob|empty|search|demand|get|ask for) (?:(?:the|his|her|their) )?(?:\w+'s? )?(?:purses?|silver|money|key|him|her|them)$|^rob(?: .*)?$/, (sim) => spare(sim, true), 'knees'],
  [/^(?:strike|cut) (?:(?:the )?\w+(?: \w+)?) down$|^(?:kill|finish|execute|murder|slay) (?:the )?\w+(?: \w+)?$|^put (?:the \w+|him|her|them) to the sword$/, strikeDown, 'knees'],
  // A blow too many, from somebody still in the swing of it, is not that.
  [/^(?:strike|hit|attack|swing|stab|kill|cut|punch|kick)(?: .*)?$/, (sim) => handsUp(sim, onKnees(sim)[0]), 'knees'],
];

const QUIET = /^(?:(?:step|move) (?:aside|out of (?:the|its|his|her) way)|dodge|sidestep|duck|stand (?:your|my) ground|back away|swing (?:the|my) torch)$/;

/** One of the ways of fighting that is not a blow, however it was said. True if it was done. */
export function fightLine(sim: Sim, line: string): boolean {
  if (!sim.content.fight) return false;
  const l = line.trim().toLowerCase().replace(/[?.!]+$/, '').replace(/\s+/g, ' ').replace(/^i (?:want to |will |'ll )?/, '');
  const on = fightOn(sim).length > 0;
  const knees = onKnees(sim).length > 0;
  // Said before there is any call for it, what can mean nothing else is still understood.
  if (!on && !knees) return QUIET.test(l) && !sim.rs.actors.some((a) => a.kind === 'npc') ? (sim.note(words(sim).quiet), true) : false;
  const hit = SAID.find(([re, , when]) => (when === 'fight' ? on : knees && !on) && re.test(l));
  if (!hit) return false;
  hit[1](sim);
  return true;
}

/** The same, as buttons: each says what it costs. */
export function fightOffers(sim: Sim): { label: string; line: string }[] {
  if (!sim.content.fight) return [];
  const p = sim.p;
  const foes = fightOn(sim);
  const out: { label: string; line: string }[] = [];
  if (!foes.length) {
    const down = onKnees(sim);
    if (!down.length) return [];
    const who = down.length > 1 ? 'them' : the(defOf(sim, down[0]));
    out.push({ label: `Let ${who} go`, line: 'let them go' }, { label: down.length > 1 ? 'Take their purses' : `Take ${who}'s purse`, line: 'take their purse' }, { label: `Strike ${who} down`, line: 'strike them down' });
    return out;
  }
  const cost = asideCost(sim);
  out.push({ label: p.sp < cost * 0.6 ? 'Step aside (no breath left)' : `Step aside (${cost} breath${laden(sim) > 0 ? ', heavy pack' : ''})`, line: 'step aside' });
  out.push({ label: p.sp < p.maxSp * 0.6 ? 'Stand, and get your breath' : 'Stand your ground', line: 'stand your ground' });
  out.push({ label: `Back away, facing ${foes.length > 1 || isMan(defOf(sim, foes[0])) ? 'them' : 'it'}`, line: 'back away' });
  const men = robbers(sim);
  if (men.length && p.gold > 0) out.push({ label: `Give them ${ransom(sim)} silver to stop`, line: 'yield' });
  const beast = hungry(sim);
  const m = beast && meat(sim);
  if (beast && m) out.push({ label: `Throw ${the(defOf(sim, beast)).replace('snow ', '')} ${only(sim, m)}`, line: 'throw them some meat' });
  if (foes.some((a) => isBeast(defOf(sim, a))) && canTorch(sim)) out.push({ label: `Swing the torch (${TORCH} breath)`, line: 'swing the torch' });
  if (foes.some((a) => !a.ai.heard && !defOf(sim, a).undead && (temperOf(sim, defOf(sim, a))?.noise || a.hp < (a.ai.max ?? defOf(sim, a).hp) * 0.6))) out.push({ label: `Shout (${SHOUT} breath)`, line: 'shout at them' });
  const frost = sim.content.spells.frost;
  if (frost && canPay(sim, 'frost') && sim.room.scene.kind === 'outdoor' && !slick(sim, p.x, p.y) && foes.some((a) => temperOf(sim, defOf(sim, a))?.moves.some((x) => x.dash))) out.push({ label: `Freeze the ground (${costOf(sim, frost)} mana)`, line: 'cast frost at ground' });
  if ((foes.length > 1 || foes.some((a) => defOf(sim, a).ai === 'archer')) && !hidden(sim)) {
    const at = coverSpot(sim);
    if (at) out.push({ label: `${foes.some((a) => defOf(sim, a).ai === 'archer') ? 'Get behind' : 'Back to'} the ${at.what}`, line: `back to the ${at.what}` });
  }
  if (laden(sim) > 0 && dead(sim).length) out.push({ label: 'Drop your pack', line: 'drop my pack' });
  return out;
}

/** Fire on the player's side of things: what is kept off by it thinks about going, the longer it stands there. */
export function keptOff(sim: Sim, a: ActorState): void {
  if ((a.ai.off = (a.ai.off ?? 0) + 1) % 40 === 0 && byFire(sim, sim.p.x, sim.p.y)) shake(sim, a, 0.6);
}

/**
 * Is what answers this pointed out? When it has been taught the hard way, until it has been got right
 * once: after that the sign is the player's to read. Always, for those told outright.
 */
/** Has the player met this one, and so knows by its mark what answers it? (Always, for those told outright.) */
export const met = (sim: Sim, def: EnemyDef, m: MoveDef): boolean => toldOf(sim, def) || !!sim.state.flags[`taught.${m.id}`] || !!sim.state.flags[`did.read.${m.id}`];
export const known = (sim: Sim, def: EnemyDef, m: MoveDef): boolean => toldOf(sim, def) || (!!sim.state.flags[`taught.${m.id}`] && !sim.state.flags[`did.read.${m.id}`]);

/** Read right, the first time each: what a body was saying. */
export const read = (sim: Sim, m: MoveDef): void => practiseOnce(sim, `read.${m.id}`, m.answer === 'stand' ? 'tracking' : 'block', 10);

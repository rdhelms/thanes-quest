// Real-time fighting: swings, blocking and parrying, arrows and bolts, and enemy behaviour.

import { learnUse } from './spellwork';
import { noticeIn, spelt } from './weather';
import { thawAt } from './thaw';
import { greatHands } from './greats';
import { gainSkill, hasPerk, perkTells } from './growth';
import { coldBlow, coldBreath, warm } from './cold';
import { placed, underground } from './heard';
import { auroraUp } from './rare';
import { keepStill, letGo } from './magic';
import { bandOf, fitFor, holdAt, parseWild } from './frontier';
import { all, run } from './rules';
import { depart } from './leave';
import { PW, footOf } from './scene';
import { routeTo } from './walk';
import type { Sim } from './sim';
import { countryOf } from './works';
import { beastAI } from './wildlife';
import { AGAIN, LIVE, ROOM, answers, isMan, beaten, beatenAI, begins, chases, bereft, between, cleared, comesAgain, dashes, demands, flank, handsUp, hemmed, keptOff, leftAlone, letsGo, moveOf, read, scent, shake, shown, solid, stopped, covered, standsOff, taught, temperOf, wasted, wounded, opened, shows, windOf } from './foes';
import type { ActorState, Dir, EnemyDef, Mod, MoveDef, Shot } from './types';

/** Beasts with something to eat again look up from less far off: the thaw has given them back their deer. */
const tame = (sim: Sim, a: ActorState): number => (sim.content.enemies[a.ref]?.spec.body && thawAt(sim) > 0 ? 0.6 : 1);

const alive = (a: ActorState): boolean => a.kind === 'enemy' && a.act !== 'dead';

/** Still on its way in after the player, out of sight: it cannot be struck, and strikes nothing. */
export const coming = (a: ActorState): boolean => (a.ai.lag ?? 0) > 0;

/** Alive, and meaning harm: game that only grazes and runs does not count, nor whoever has had enough. */
export const hostile = (sim: Sim, a: ActorState): boolean => alive(a) && !beaten(a) && sim.content.enemies[a.ref]?.ai !== 'prey';

/**
 * Keeping its own ground: holding a post, unhurt, with nothing wound up or drawn, and nobody yet
 * come inside the ground it answers for. It will let anybody by who goes round.
 */
export function keeping(sim: Sim, a: ActorState): boolean {
  const def = sim.content.enemies[a.ref];
  const p = sim.p;
  return !!def && alive(a) && !beaten(a) && a.ai.post > 0 && !(a.ai.atk > 0) && !(a.ai.draw > 0) && a.hp >= (a.ai.max ?? def.hp) && Math.hypot(p.x - a.ai.px, (p.y - a.ai.py) * 2) > postOf(sim, a);
}

/** Whoever is keeping ground that a walk over to something would go onto (it stops `d` short of it): a fight, that nobody asked for. */
export function inTheWay(sim: Sim, at: { x: number; y: number; d: number }): ActorState | undefined {
  const p = sim.p;
  const far = Math.hypot(at.x - p.x, at.y - p.y);
  const go = Math.max(0, far - at.d) / (far || 1);
  return sim.rs.actors.find((a) => {
    if (!hostile(sim, a) || !keeping(sim, a) || atPeace(sim, a)) return false;
    const ground = postOf(sim, a);
    for (let i = 1; i <= 8; i++) if (Math.hypot(p.x + (at.x - p.x) * go * (i / 8) - a.ai.px, (p.y + (at.y - p.y) * go * (i / 8) - a.ai.py) * 2) <= ground) return true;
    return false;
  });
}

/** A berth round a point. Whoever is already within it may go round it or away, never nearer. */
export function berth(p: { x: number; y: number }, cx: number, cy: number, r: number): (x: number, y: number) => boolean {
  const now = Math.hypot(p.x - cx, (p.y - cy) * 2);
  const keep = now < r ? now - 1 : r;
  return (x, y) => Math.hypot(x - cx, (y - cy) * 2) < keep;
}
/** How wide of somebody keeping ground a walk goes. (A beast answers for more of it once the wind brings it the player, and that may be halfway round.) */
export const aside = (sim: Sim, a: ActorState): number => Math.max(postOf(sim, a) + 10, isMan(sim.content.enemies[a.ref]) ? 0 : a.ai.post * 1.2 + 4);
/** The ground that is being kept here, by whom, with a berth round it: a walk goes round that. */
export const grounds = (sim: Sim): { foe: ActorState; has: (x: number, y: number) => boolean }[] =>
  sim.rs.actors.filter((a) => a.kind === 'enemy' && hostile(sim, a) && !((a.ai.lag ?? 0) > 0) && sim.content.enemies[a.ref]?.ai !== 'boss' && keeping(sim, a) && !atPeace(sim, a))
    .map((foe) => ({ foe, has: berth(sim.p, foe.ai.px, foe.ai.py, aside(sim, foe)) }));

/** How near the side of the picture somebody with a bow will back. */
const EDGE = 34;

/** Going quietly (a `hush` drunk), nothing hears the player coming until they are much nearer. */
export const hushed = (sim: Sim): boolean => Number(sim.state.flags.hush ?? 0) > sim.state.tick;

/** Wearing the skins of its own kind, or something that passes for the ground (`*`), the player is not made out until they are close. */
export const passing = (sim: Sim, a: ActorState): boolean => sim.wearing().some((id) => [a.ref, sim.content.enemies[a.ref]?.kin, '*'].includes(sim.content.items[id]?.passes ?? ''));

/**
 * How much ground something keeping a post answers for, against the player as they are: less for
 * somebody going quietly. Whoever holds a pass holds the whole gap, quiet or not.
 */
export function postOf(sim: Sim, a: ActorState): number {
  if (atPeace(sim, a)) return -1;
  // Somebody carrying a light at night is seen from further off; and a fire laid low by the Frost spell shows its keepers less.
  const glow = sim.daylight() < 0.35 && Number(sim.state.flags.glow ?? 0) > sim.state.tick ? 1.25 : 1;
  const gloom = sim.daylight() < 0.35 && spelt(sim, 'fire.low') ? 0.65 : 1;
  const kin = sim.content.enemies[a.ref]?.spec.body === 'wolf' && Number(sim.state.flags.pack ?? 0) > sim.state.tick ? 0.6 : 1;
  const light = (hasPerk(sim, 'lightfoot') ? 0.8 : 1) * glow * gloom * kin * scent(sim, a);
  return a.ai.post > 0 && (hushed(sim) || passing(sim, a)) && !a.id.includes(':hold') ? a.ai.post * 0.6 * light : a.ai.post * (a.id.includes(':hold') ? 1 : light);
}

/** Talked with, and not one of them struck: the player may come right up to them. */
export function atPeace(sim: Sim, a: ActorState): boolean {
  const truce = sim.content.enemies[a.ref]?.truce;
  return !!truce && all(sim, truce) && !sim.rs.actors.some((b) => b.kind === 'enemy' && sim.content.enemies[b.ref]?.truce && (b.act === 'dead' || b.hp < (b.ai.max ?? sim.content.enemies[b.ref]!.hp)));
}

/** How many may have a blow under way at once: two can be read, and answered, and a third is only noise. The rest wait for one of them to be done. */
const AT_ONCE = 2;
const crowded = (sim: Sim, a: ActorState): boolean => sim.rs.actors.filter((b) => b !== a && b.ai.atk > 0 && hostile(sim, b)).length >= AT_ONCE;

/** Near enough to whoever is making a run for it to have them by the cloak, and in any state to. */
export const inReach = (sim: Sim, a: ActorState): boolean => Math.hypot(a.x - sim.p.x, (a.y - sim.p.y) * 2) < 46 && !(a.ai.stun > 0 || a.ai.averted > 0) && !beaten(a);

/** Hostile, and out to hurt the player now: not merely keeping its own ground. */
export const threat = (sim: Sim, a: ActorState): boolean => hostile(sim, a) && !keeping(sim, a);

/** Somebody nearby who can feel a blow land, as well as see it and hear it. */
const felt = (sim: Sim, k: 'hit' | 'kill' | 'hurt' | 'block' | 'parry'): void => sim.impact(k);

/** What everything worn adds, by kind, and what is in hand. */
export const worn = (sim: Sim, key: Mod): number =>
  [...sim.wearing(), sim.p.weapon, sim.p.shield].reduce((n, id) => n + ((id && sim.content.items[id]?.mods?.[key]) || 0), 0);

/** What a smith's tempering (and anything worn) adds to a weapon: an eighth again for each step. */
export const edge = (sim: Sim): number =>
  (1 + 0.125 * (sim.p.temper?.weapon ?? 0)) * (1 + worn(sim, 'dmg') / 100) * (Number(sim.state.flags.might ?? 0) > sim.state.tick ? 1.25 : 1) * coldBlow(sim);

/** Percent of a blow the player's armour turns: the armour's own worth, plus four for each tempering, to seventy at most. */
export function armourOf(sim: Sim): number {
  const p = sim.p;
  const base = p.armor ? sim.content.items[p.armor]?.power ?? 0 : 0;
  return Math.min(75, (base ? Math.min(70, base + 4 * (p.temper?.armor ?? 0)) : 0) + worn(sim, 'armor'));
}

/** How much tougher a foe is than the ordinary run of its kind. */
const might = (a: ActorState): number => 1 + 0.25 * (a.ai.lv ?? 0);

/**
 * How tough a foe out in the open country is: as its place makes it, and never so soft that somebody
 * well armed and well hardened has nothing to fear from it. Only the wary and the desperate still
 * come at a mail coat. Near home that only goes so far: there, somebody who has grown strong is meant to feel it.
 * And whoever is up to the next country out, and comes back, finds this one easier: half of that is gone,
 * and all of it for somebody up to the one after. A fort goes by the ground it stands on.
 * The fights set by hand are what they are, and so is everything when fights are gentle.
 */
export function keepsUp(sim: Sim, def: EnemyDef, level: number): number {
  if (sim.state.flags.gentle || def.ai === 'prey' || (def.alone && !def.firm) || sim.content.rooms[sim.state.room]) return level;
  const p = sim.p;
  const arms = Math.max(0, ...Object.keys(p.inv).map((id) => (sim.content.items[id]?.kind === 'weapon' ? sim.content.items[id].power ?? 0 : 0)));
  const fort = /^keep_(-?\d+)_(-?\d+)_/.exec(sim.state.room);
  const at = parseWild(sim.state.room) ?? (fort && ([Number(fort[1]), Number(fort[2])] as [number, number]));
  const most = at ? Math.min(6, 2 + 2 * bandOf(sim.content, ...at)) : 6;
  const kit = Math.min(most, Math.floor((p.maxHp - 40) / 25 + armourOf(sim) / 25 + Math.max(0, arms - 7) / 4));
  const past = at && bandOf(sim.content, ...at) > 0 ? [1, 2].filter((n) => fitFor(sim.content, ...at, n) > fitFor(sim.content, ...at) && p.level >= fitFor(sim.content, ...at, n)).length : 0;
  return level + Math.max(0, Math.ceil((kit - level) * (1 - past / 2)));
}

function knock(sim: Sim, a: ActorState, dx: number, dy: number): void {
  const sc = sim.scene();
  const nx = Math.max(8, Math.min(PW - 9, a.x + dx));
  const ny = Math.max(sc.walkTop + 1, Math.min(footOf() - 3, a.y + dy));
  if (!sc.blocked(nx, ny)) {
    a.x = nx;
    a.y = ny;
  }
}

/** How long something struck out of the freezing word's hold takes to come to itself. */
const LOOSED = 10;

/** One of the dead, off out of the picture: north if there is a way there, or else by the side nearer to it that has one. */
function onAlong(sim: Sim, a: ActorState): void {
  const { n, e, w } = sim.room.exits ?? {};
  const east = !w || (!!e && a.x > PW / 2);
  depart(sim, [a], () => (n ? { x: a.x, y: sim.scene().walkTop - 8 } : { x: east ? PW + 30 : -30, y: a.y }));
}

/**
 * Those who hold a pass between them, once one of them is struck: it is a matter for the whole band,
 * at once. (Not where the pass was made by hand, nor in fights set to gentle: there, one at a time.)
 */
function rouses(sim: Sim, a: ActorState): void {
  const at = a.id.includes(':hold') && !sim.state.flags.gentle ? parseWild(sim.state.room) : null;
  if (!at || holdAt(sim.content, ...at)?.cross) return;
  for (const b of sim.rs.actors) if (b.id.includes(':hold') && b.ai.post > 0 && hostile(sim, b)) [b.ai.post, b.ai.seen] = [0, 1];
}

/** How far off one of a company sees what is done to another. (Within four walls, there is no missing it.) */
const SIGHT = 130;
/**
 * The same of any others who keep a place together, out in the wild or under it, of whatever sort they
 * are: nobody stands and watches while the one beside them is struck down.
 */
function noticed(sim: Sim, a: ActorState): void {
  if (sim.state.flags.gentle || a.id.includes(':hold') || sim.content.enemies[a.ref].ai === 'prey' || !!sim.content.rooms[sim.state.room]) return;
  const sort = (b: ActorState): string => { const d = sim.content.enemies[b.ref]; return d.undead ? 'dead' : isMan(d) ? 'man' : 'beast'; };
  const mates = sim.rs.actors.filter((b) => b.ai.post > 0 && hostile(sim, b) && !atPeace(sim, b) && (b === a || (sort(b) === sort(a) && Math.hypot(b.x - a.x, (b.y - a.y) * 2) < (sim.state.room.startsWith('keep_') ? 400 : SIGHT))));
  for (const b of mates) [b.ai.post, b.ai.seen, b.ai.spoke, b.ai.pose] = [0, 1, 1, 0];
  if (mates.some((b) => b !== a)) sim.note(sim.content.fight!.words.roused[sort(a)]);
}

export function hitEnemy(sim: Sim, a: ActorState, dmg: number, skill: string, kx = 0, ky = 0): void {
  const def = sim.content.enemies[a.ref];
  if (!def || !alive(a)) return;
  if (def.ai !== 'prey') dmg *= measure(sim).dealt;
  dmg = greatHands.gets?.(sim, a, def, dmg, skill) ?? dmg;
  if (!dmg) return;
  // Behind a shield, say: whoever strikes at it now is wasting their breath, and is struck back at.
  const behind = a.ai.atk > 0 && !(a.ai.frozen! > 0) && skill !== 'lore' ? moveOf(sim, a, def) : undefined;
  if (behind?.turns) {
    sim.sound('parry');
    felt(sim, 'block');
    sim.note(behind.turns);
    return answers(sim, a, def);
  }
  const was = a.hp;
  const fought = hostile(sim, a);
  a.hp -= dmg;
  a.ai.flash = 6;
  a.ai.averted = 0;
  // Struck while it was looking for room to do something larger, it does what it can from where it is.
  if (!sim.state.flags.gentle) a.ai.room = ROOM;
  // A thing held by the freezing word is held for as long as it is let be: struck, it comes loose,
  // a breath later. The rest of them stay as they are.
  const loosed = (a.ai.frozen ?? 0) > 0;
  if (loosed) {
    a.ai.frozen = 0;
    a.ai.stun = Math.max(a.ai.stun ?? 0, LOOSED);
  }
  // Struck, it leaves its post to come at whoever struck it. A bowman, who fights from where he
  // stands, keeps his.
  if (def.ai !== 'archer') a.ai.post = 0;
  rouses(sim, a);
  noticed(sim, a);
  // The living stagger and lose their swing, but not twice running: having just recovered, a foe
  // keeps its feet for a moment. The dead barely notice blows, and a great foe not at all.
  if (def.ai === 'wight') {
    a.ai.stun = Math.max(a.ai.stun ?? 0, 2);
    knock(sim, a, kx * 0.4, ky * 0.4);
  } else if (def.ai !== 'boss') {
    // Some blows, once begun, are not to be stopped by a cut: it comes on through it.
    const through = a.ai.atk > 0 && moveOf(sim, a, def)?.through;
    if (!(a.ai.poise > 0) && !through) {
      a.ai.stun = Math.max(a.ai.stun ?? 0, 6);
      a.ai.atk = 0;
      a.ai.poise = 26 + measure(sim).steady * (a.ai.lv ?? 0);
      knock(sim, a, kx, ky);
    } else knock(sim, a, kx * 0.3, ky * 0.3);
  }
  sim.sound(`hit.${def.undead ? 'bone' : def.spec.body && def.spec.body !== 'human' ? 'hide' : 'cloth'}`, placed(sim, a.x, a.y, 200));
  felt(sim, a.hp > 0 ? 'hit' : 'kill');
  // What a blow teaches depends on what it was struck at, not on how hard it landed: there is
  // more to learn from something dangerous.
  gainSkill(sim, skill, 3 + Math.min(4, dmg * 0.3) + (a.ai.lv ?? 0) * 0.5);
  if (a.hp > 0) {
    if (loosed && skill !== 'lore' && def.ai !== 'prey') sim.note(sim.text('loosed', plural(def.name, 1).replace(/^An? /, 'The ')));
    lowered(sim, a, def);
    return wounded(sim, a, was);
  }
  a.act = 'dead';
  a.t = 0;
  sim.sound('fall', { ...placed(sim, a.x, a.y, 200), k: 1 / Math.sqrt(def.spec.size ?? 1) });
  // Brought down out of the air, it comes down.
  a.ai.alt = 0;
  sim.state.flags.kills = Number(sim.state.flags.kills ?? 0) + 1;
  if (!a.id.startsWith('dyn:')) {
    if (!sim.rs.dead.includes(a.id)) sim.rs.dead.push(a.id);
    (sim.rs.deadAt ??= {})[a.id] = sim.state.tick;
  }
  // Said, as it is seen: a fight is not over until somebody says so. Game has words of its own,
  // and the last of a fight that the place itself has words for is left to those.
  const others = sim.rs.actors.some((k) => k !== a && hostile(sim, k));
  const fell = def.fell ?? sim.text('foeFell', plural(def.name, 1).replace(/^An? /, 'The '));
  if (fell && def.ai !== 'prey' && (others || !(sim.room.rules ?? []).concat(sim.content.rules).some((r) => r.cleared && all(sim, r.if)))) sim.note(fell);
  // Whatever it was carrying. If nothing else remarks on it, the silver at least is counted aloud.
  const [silver, said] = [sim.p.gold, sim.notes];
  // What will not fit in the pack stays where it fell.
  sim.dropAt = { x: a.x, y: a.y };
  try {
    if (def.death) run(sim, def.death);
    // A hunter wastes nothing: one more of whatever a beast gives.
    const gave = def.spec.body ? (def.death ?? []).find((e) => 'give' in e) : undefined;
    if (gave && 'give' in gave && hasPerk(sim, 'nothingwasted')) sim.give(gave.give), perkTells(sim, 'nothingwasted');
  } finally {
    sim.dropAt = null;
  }
  if (sim.p.gold > silver && sim.notes === said) sim.note(sim.text('foundSilver', String(sim.p.gold - silver)));
  if (def.ai === 'prey') countryOf(sim)?.felled(sim, a);
  if (def.ai === 'prey' || !fought) return;
  sim.state.flags['foes.beaten'] = Number(sim.state.flags['foes.beaten'] ?? 0) + 1;
  bereft(sim, a);
  cleared(sim);
}

/** The skill it takes to drive an arrow or a bolt into scales at all, and as far in as it will go. */
const DRIVEN = [16, 40];
/** How much of a shot gets through the hide of something: with scales on it, that is a matter of who loosed it. */
export function pierces(sim: Sim, def: EnemyDef, spell: boolean): number {
  const most = spell ? 1 : def.scales ?? 1;
  if (def.scales === undefined || sim.state.flags.gentle) return most;
  const { lv } = sim.p.skills[spell ? 'sorcery' : 'archery'];
  return lv < DRIVEN[0] ? 0 : most * Math.min(1, lv / DRIVEN[1]) ** 2;
}

/** Brought low enough for something to come of it (EnemyDef.phases). */
function lowered(sim: Sim, a: ActorState, def: EnemyDef): void {
  for (const [k, ph] of (def.phases ?? []).entries()) {
    if (k < (a.ai.phase ?? 0) || a.hp > (a.ai.max ?? def.hp) * ph.at) continue;
    a.ai.phase = k + 1;
    run(sim, ph.do.map((e) => ('spawn' in e ? { level: a.ai.lv ?? 0, ...e } : e)));
  }
}

/** What a blow counts for on something left open. */
const OPEN = 1.5;

const swingReach = (sim: Sim): number => (hasPerk(sim, 'reach') ? 34 : 28);

/** Whether something this far from the player is in the arc of a swing made facing `dir`. */
function inArc(dir: Dir, dx: number, dy: number, reach: number): boolean {
  return dir === 'right' ? dx > -4 && dx < reach && Math.abs(dy) <= 8
    : dir === 'left' ? dx < 4 && dx > -reach && Math.abs(dy) <= 8
    : dir === 'down' ? dy > -3 && dy < reach / 2 && Math.abs(dx) <= 15
    : dy < 3 && dy > -reach / 2 && Math.abs(dx) <= 15;
}

/** Whether a swing made facing `dir` gets to somebody: to the hide of them, if there is a great deal of them. */
function within(sim: Sim, dir: Dir, a: ActorState, reach: number): boolean {
  const g = sim.content.enemies[a.ref]?.girth ?? 0;
  const [dx, dy] = [a.x - sim.p.x, a.y - sim.p.y];
  return inArc(dir, dx, dy, reach) || (g > 0 && inArc(dir, Math.sign(dx) * Math.max(0, Math.abs(dx) - g), Math.sign(dy) * Math.max(0, Math.abs(dy) - g / 8), reach));
}

/** Something very big keeps far enough in from the sides, in a fight, that there is most of it to be seen. */
const roomFor = (def: EnemyDef, x: number): number => { const g = def.girth ? def.girth + 40 : 0; return Math.max(g, Math.min(PW - g, x)); };

/** The way to face something this far off: across, unless it is nearly straight above or below. */
const towards = (dx: number, dy: number): Dir => (Math.abs(dx) >= Math.abs(dy) * 1.5 ? (dx >= 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');

const apart = (sim: Sim, a: ActorState): number => Math.hypot(a.x - sim.p.x, (a.y - sim.p.y) * 2);
/** How far apart two of them stand, side by side, for there to be all of each to be seen. */
const beside = (sim: Sim, a: ActorState, b: ActorState): number => [a, b].reduce((n, x) => { const { spec, girth } = sim.content.enemies[x.ref]; return n + (girth ?? (spec.body && spec.body !== 'human' ? 11 : 8) * Math.min(1.5, spec.size ?? 1)); }, 0);

/** How long one of them waits behind another before going round to the player's other side. */
const WAITS = 40;
/**
 * Where there is somebody between it and the player already, on the same side, it does not stand inside
 * them: it waits behind, out of reach, and goes round if there is a way round and nobody there.
 * Where it would rather be, or nothing if there is nobody in its way.
 */
function behind(sim: Sim, a: ActorState, stand: number): { x: number; round: boolean } | null {
  const p = sim.p;
  const side = Math.sign(a.x - p.x) || 1;
  const others = sim.rs.actors.filter((b) => b !== a && hostile(sim, b) && !coming(b) && b.ai.seen > 0 && !(b.ai.post > 0) && !sim.content.enemies[b.ref]?.habit);
  const before = others.filter((b) => (Math.sign(b.x - p.x) || 1) === side && Math.abs(b.y - a.y) < 14 && (apart(sim, b) < apart(sim, a) || (apart(sim, b) === apart(sim, a) && b.id < a.id)));
  const next = before.sort((b, c) => apart(sim, c) - apart(sim, b))[0];
  if (!next || Math.abs(next.x - p.x) + beside(sim, a, next) <= stand + 2) return (a.ai.held = 0), null;
  a.ai.held = (a.ai.held ?? 0) + 1;
  const round = a.ai.held > WAITS && !(a.ai.barred > 5) && !covered(sim) && !sim.state.flags.gentle && !others.some((b) => Math.sign(b.x - p.x) === -side && apart(sim, b) < 70);
  return { x: p.x + side * (Math.abs(next.x - p.x) + beside(sim, a, next) + 1), round };
}

const nearest = <T extends { x: number; y: number }>(sim: Sim, list: T[]): T | undefined => {
  const p = sim.p;
  let best: T | undefined;
  let d = Infinity;
  for (const a of list) {
    const k = Math.hypot(a.x - p.x, (a.y - p.y) * 2);
    if (k < d) [best, d] = [a, k];
  }
  return best;
};

/**
 * A swing, a shot or a guard is made at whatever is there to be fought. Facing it already, or
 * with nothing about, the player stays as they are; otherwise they turn to it first, so that a
 * blow is never wasted on empty air with a foe at the player's back.
 */
function turnToFoe(sim: Sim, how: 'swing' | 'guard'): void {
  const p = sim.p;
  const foes = sim.rs.actors.filter((a) => hostile(sim, a) && !coming(a));
  if (!foes.length) return;
  if (how === 'swing') {
    const reach = swingReach(sim);
    const can = foes.filter((a) => (['left', 'right', 'up', 'down'] as const).some((d) => within(sim, d, a, reach)));
    // (Whatever has been left open is what a blow is for, whoever else is nearer.)
    const wide = can.filter((a) => a.ai.open > 0);
    if ((wide.length ? wide : foes).some((a) => within(sim, p.dir, a, reach))) return;
    const near = nearest(sim, wide.length ? wide : can);
    if (near) p.dir = towards(near.x - p.x, near.y - p.y);
    return;
  }
  // A guard goes up against whatever is about to land: a blow being wound up, then anything
  // flying in, then simply the nearest foe.
  const shots = sim.rs.shots.filter((s) => s.from === 'enemy' && Math.sign(p.x - s.x) === Math.sign(s.dx) && Math.abs(s.y - p.y) <= 8);
  const threat = nearest(sim, foes.filter((a) => a.ai.wind > 0 || a.ai.atk > 0)) ?? nearest(sim, shots) ?? nearest(sim, foes.filter((a) => Math.hypot(a.x - p.x, (a.y - p.y) * 2) < 60));
  if (threat) p.dir = towards(threat.x - p.x, threat.y - p.y);
}

/** Raise the guard, turned to meet whatever is coming. */
export function raiseGuard(sim: Sim): void {
  turnToFoe(sim, 'guard');
}

/** The moment a swing connects: everything in the arc in front of the player is struck. */
export function swingHit(sim: Sim): void {
  const p = sim.p;
  const w = p.weapon ? sim.content.items[p.weapon] : null;
  const power = (w?.kind === 'weapon' ? w.power ?? 3 : 1.5) * edge(sim);
  const tired = p.sp < 5;
  p.sp = Math.max(0, p.sp - 5 * (1 + worn(sim, 'breath') / 100));
  // Swinging on no breath does little; say so, now and then, so it is not a mystery.
  if (tired && !(p.cd.winded > 0)) {
    p.cd.winded = 240;
    sim.note(sim.text('winded'));
  }
  const reach = swingReach(sim);
  // A blow struck just after a parry lands twice as hard, for those who have learned how.
  const riposte = (p.cd.riposte ?? 0) > 0 && hasPerk(sim, 'riposte');
  let landed = false;
  for (const a of sim.rs.actors) {
    if (!alive(a) || coming(a)) continue;
    if (!within(sim, p.dir, a, reach)) continue;
    // Nobody with both hands up is struck by accident.
    if (a.ai.yield > 0 || a.ai.bolt > 0) {
      if (a.ai.yield > 0 && !landed) handsUp(sim, a), (landed = true);
      continue;
    }
    landed = true;
    const dmg = power * (1 + p.skills.blade.lv / 40) * (0.85 + sim.rand() * 0.3) * (tired ? 0.5 : 1) * (riposte ? 2 : 1) * (a.ai.open > 0 ? OPEN + worn(sim, 'open') / 100 : 1)
      * (sim.content.enemies[a.ref]?.undead ? 1 + worn(sim, 'dead') / 100 : 1);
    const k = p.dir === 'right' ? [8, 0] : p.dir === 'left' ? [-8, 0] : p.dir === 'down' ? [0, 4] : [0, -4];
    hitEnemy(sim, a, dmg, 'blade', k[0], k[1]);
    // An edge with rime worked into it slows whatever it cuts, as the cold would.
    if ((p.temper?.rime || Number(sim.state.flags.rimed ?? 0) > sim.state.tick) && w?.kind === 'weapon' && alive(a)) {
      if (!(a.ai.slow > 0)) sim.note(sim.text('frosted', (sim.content.enemies[a.ref]?.name ?? 'foe').replace(/^the /, '')));
      a.ai.slow = Math.max(a.ai.slow ?? 0, 60);
    }
    if (riposte) {
      perkTells(sim, 'riposte');
      p.cd.riposte = 0;
      sim.note('Riposte!');
    }
  }
  // A blow at nothing, with something to be fought about, is said to have missed, now and then, and why.
  if (!landed && sim.rs.actors.some((a) => alive(a) && hostile(sim, a) && Math.hypot(a.x - p.x, (a.y - p.y) * 2) < 90) && sim.state.tick - Number(sim.state.flags['told.miss'] ?? -999) > 200) {
    sim.state.flags['told.miss'] = sim.state.tick;
    sim.note(sim.text('missed'));
  }
}

/** The attack key: a swing, or a loosed arrow if a bow is in hand. */
export function playerAttack(sim: Sim, at?: string): void {
  const p = sim.p;
  if (p.dead) return;
  if (p.act === 'swing') return void (p.next = { at });
  delete p.next;
  const w = p.weapon ? sim.content.items[p.weapon] : null;
  if (w?.kind === 'bow') {
    if ((p.cd.bow ?? 0) > 0) return void (p.next = { at });
    letGo(sim);
    p.cd.bow = hasPerk(sim, 'quickdraw') ? 8 : 14;
    p.sp = Math.max(0, p.sp - 3);
    const dmg = (w.power ?? 4) * edge(sim) * (1 + p.skills.archery.lv / 40) * (hasPerk(sim, 'heavyshot') ? 1.25 : 1);
    // An arrow is loosed at whatever is there to be fought, wherever it stands, the player
    // turning to it, as a spell is. With nothing hostile about, it goes at game standing ahead,
    // or straight on the way the player faces.
    const target = sim.rs.actors.find((a) => a.id === at && alive(a) && !coming(a)) ?? nearest(sim, sim.rs.actors.filter((a) => hostile(sim, a) && !coming(a))) ?? nearest(sim, sim.rs.actors.filter((a) => alive(a) && !coming(a) && ahead(p.dir, a.x - p.x, a.y - p.y)));
    // The arrows readied are spent one to a shot, and only on a foe; the plain ones never run out.
    // One lit with the Flame spell goes first, and is not one of those.
    const lit = target && hostile(sim, target) && Number(sim.state.flags['arrow.lit'] ?? 0) > sim.state.tick ? Object.values(sim.content.items).find((it) => it.arrow?.burns) : undefined;
    const tip = !lit && target && hostile(sim, target) && p.nock && (p.inv[p.nock] ?? 0) > 0 ? p.nock : undefined;
    if (target && lit) {
      sim.state.flags['arrow.lit'] = 0;
      aimAt(sim, target, 'arrow', dmg * (lit.arrow?.power ?? 1), lit.id);
    } else if (target && tip) {
      aimAt(sim, target, 'arrow', dmg * (sim.content.items[tip].arrow?.power ?? 1), tip);
      const name = sim.content.items[tip].name;
      sim.lose(tip);
      if (!p.nock) sim.note(sim.content.make?.words.nockLast.replace('%s', name) ?? '');
    } else if (target) aimAt(sim, target, 'arrow', dmg);
    else shoot(sim, 'arrow', dmg);
    sim.sound('loose');
    return;
  }
  turnToFoe(sim, 'swing');
  p.act = 'swing';
  p.t = 0;
  p.frame = 0;
  sim.sound('swing');
}

/**
 * A spell is sent at whatever is there to be fought: the nearest foe, wherever it stands, the
 * player turning to it. With nothing about it goes the way they face, as an arrow does. One that has
 * its mind on something else (the light off a stone, the sun's name) is not what anybody means by it.
 */
export function castAt(sim: Sim, kind: Shot['kind'], dmg: number, at?: ActorState): void {
  letGo(sim);
  const about = sim.rs.actors.filter((a) => hostile(sim, a) && !coming(a) && !((a.ai.averted ?? 0) > 0 || (sim.content.enemies[a.ref]?.drift && warded(sim, a) && a.hp >= (a.ai.max ?? sim.content.enemies[a.ref].hp))));
  const near = at ?? nearest(sim, about);
  if (!near) return shoot(sim, kind, dmg);
  aimAt(sim, near, kind, dmg);
}

/** Whether something this far off stands ahead of somebody facing `dir`: within a wide wedge that way. */
const ahead = (dir: Dir, dx: number, dy: number): boolean =>
  dir === 'right' ? dx > 0 && Math.abs(dy) * 2 <= dx : dir === 'left' ? dx < 0 && Math.abs(dy) * 2 <= -dx : dir === 'down' ? dy > 0 && Math.abs(dx) <= dy * 2 : dy < 0 && Math.abs(dx) <= -dy * 2;

/** Loose something from the player at one actor, turning to it. */
function aimAt(sim: Sim, a: ActorState, kind: Shot['kind'], dmg: number, tip?: string): void {
  const p = sim.p;
  const dx = a.x - p.x;
  const dy = a.y - p.y;
  p.dir = towards(dx, dy);
  // The same pace as any other bolt: six across a tick, or three up or down the picture.
  const v = 6 / (Math.hypot(dx, dy * 2) || 1);
  sim.rs.shots.push({ x: p.x + dx * v * 2, y: p.y + dy * v, dx: dx * v, dy: dy * v, from: 'player', kind, dmg, life: 60, aim: a.id, ...(tip ? { tip } : {}) });
}

/** Send a missile from the player in the direction they face. */
export function shoot(sim: Sim, kind: Shot['kind'], dmg: number): void {
  const p = sim.p;
  const [dx, dy] = p.dir === 'right' ? [6, 0] : p.dir === 'left' ? [-6, 0] : p.dir === 'down' ? [0, 3] : [0, -3];
  sim.rs.shots.push({ x: p.x + dx * 2, y: p.y + dy, dx, dy, from: 'player', kind, dmg, life: 60 });
}

/**
 * A blow is parried, not merely blocked, when the guard went up in answer to it: after the
 * attacker began to wind up. For arrows, which have no wind-up to read, it is a guard raised
 * within this many ticks of the arrow landing.
 */
const PARRY_WINDOW = 8;

const NUMBERS = ['', 'a', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
/** A foe, or a pack of them, as a sentence would begin with them: "A wolf", "Three wolves", "The Greyback". */
/** One word made many: a wolf, two wolves; a fox, two foxes; a deer, two deer. */
function pluralWord(w: string): string {
  if (/(deer|elk|ptarmigan|sheep)$/.test(w)) return w;
  if (/\box$/.test(w)) return w + 'en';
  if (/man$/.test(w)) return w.slice(0, -2) + 'en';
  if (/[^e]f$/.test(w)) return w.slice(0, -1) + 'ves';
  if (/(x|s|ch|sh)$/.test(w)) return w + 'es';
  return w + 's';
}

export function plural(name: string, n: number): string {
  const bare = name.replace(/^the /, '');
  const many = n > 1 ? `${NUMBERS[n] ?? n} ${pluralWord(bare)}` : name.startsWith('the ') ? `the ${bare}` : `${/^[aeiou]/.test(bare) ? 'an' : 'a'} ${bare}`;
  return many[0].toUpperCase() + many.slice(1);
}

/** What the gentle setting does: to the blows the player takes, and to the ones they strike. */
export const GENTLE = { taken: 0.35, dealt: 1.5, steady: 0 };
/**
 * And what a fight counts for otherwise: a mistake is felt, and nothing worth fighting falls to two
 * blows. The tougher a foe, the longer it keeps its feet (in ticks) once a blow has staggered it.
 */
export const FAIR = { taken: 1.3, dealt: 0.8, steady: 8 };
const measure = (sim: Sim): typeof FAIR => (sim.state.flags.gentle ? GENTLE : FAIR);

/**
 * `by` is whoever struck the blow, if it was struck by hand; `from`, the kind of whatever loosed it
 * from afar; and `move`, what sort of blow it was: some go through a guard.
 */
export function hurtPlayer(sim: Sim, dmg: number, fromX: number, fromY: number, why: string, by?: ActorState, from?: string, move?: MoveDef): void {
  const p = sim.p;
  if (p.hurtT > 0 || p.dead) return;
  const dx = fromX - p.x;
  const dy = fromY - p.y;
  const facing =
    p.dir === 'right' ? dx > 0 : p.dir === 'left' ? dx < 0 : p.dir === 'down' ? dy >= 0 : dy <= 0;
  // Through a guard, or round it: what a shield does for somebody who has read the blow wrongly.
  const broken = p.blocking && p.sp > 0 && facing && !!move?.breaks;
  if (broken) {
    const firm = hasPerk(sim, 'steady');
    dmg *= firm ? 0.4 : 0.8;
    p.sp = Math.max(0, p.sp - (firm ? 5 : 12));
    if (!firm) p.blocking = false;
    else perkTells(sim, 'steady');
    sim.sound('block');
    felt(sim, 'hurt');
  } else if (p.blocking && p.sp > 0 && facing) {
    const since = by?.ai.t0 ?? sim.state.tick - PARRY_WINDOW;
    if ((p.guardT ?? -99) >= since - worn(sim, 'parry')) {
      // A guard raised at the last moment: the blow slides off and the attacker is left open.
      if (by) {
        by.ai.stun = Math.round((sim.content.enemies[by.ref]?.ai === 'boss' ? 12 : 26) * (hasPerk(sim, 'ironarm') ? 1.5 : 1));
        by.ai.atk = 0;
        by.ai.poise = 0;
        if (move && comesAgain(sim, by, move)) by.ai.stun = AGAIN;
        by.ai.open = by.ai.stun;
      }
      p.cd.riposte = 40;
      gainSkill(sim, 'block', 9);
      sim.sound('parry');
      felt(sim, 'parry');
      sim.note('Parried!');
      if (by) {
        opened(sim, sim.content.enemies[by.ref]);
        if (move) read(sim, move);
        shake(sim, by, 1);
      }
      return;
    }
    const shield = (p.shield ? (sim.content.items[p.shield]?.power ?? 15) / 100 : 0) - (between(sim) ? 0.35 : 0);
    if (between(sim)) hemmed(sim);
    const bulwark = hasPerk(sim, 'steady');
    dmg *= 1 - Math.min(0.92, 0.6 + p.skills.block.lv * 0.003 + shield + (bulwark ? 0.1 : 0));
    p.sp = Math.max(0, p.sp - (bulwark ? 2 : 5));
    gainSkill(sim, 'block', 4);
    sim.sound('block');
    felt(sim, 'block');
  } else (sim.sound('hurt'), felt(sim, 'hurt'));
  // Whoever is hurt is told what by, now and then: often enough to know, not so often as to drown the rest.
  const foe = by ? sim.content.enemies[by.ref] : from ? sim.content.enemies[from] : undefined;
  if (foe && sim.state.tick - Number(sim.state.flags['told.hurt'] ?? -999) > (move ? 24 : 60)) {
    sim.state.flags['told.hurt'] = sim.state.tick;
    sim.note(move?.hits ?? foe.strikes ?? sim.text('foeStrikes', plural(foe.name, 1).replace(/^An? /, 'The ')));
  }
  if (by) shake(sim, by, -0.5);
  if (move && (move.answer !== 'guard' || p.cd.asided > 0)) taught(sim, move);
  if (Number(sim.state.flags.ward ?? 0) > sim.state.tick) dmg *= 0.5;
  // For those who came for the adventure rather than the fighting: a blow that would have hurt now
  // only stings, and what the player strikes goes down sooner.
  dmg *= measure(sim).taken;
  const armour = armourOf(sim);
  dmg *= 1 - armour / 100;
  p.hurtT = 10;
  sim.hurt(dmg, why);
  greatHands.struck?.(sim);
  // The first time a fight goes badly, say that it need not be like this.
  if (!p.dead && !sim.state.flags.gentle && !sim.state.flags['hint.gentle'] && p.hp < p.maxHp * 0.4) {
    sim.state.flags['hint.gentle'] = true;
    sim.note(sim.text('gentleHint'));
  }
}

// ---------------------------------------------------------------------------------------------
// Enemies

/** How long anything just come into sight waits before it can strike or loose, in ticks. */
export const ARRIVE_CALM = 10;
/** How long everything in a picture waits when the player has just walked into it, in ticks (two seconds, and more when fights are gentle). */
export const ENTER_CALM = 40;

/** Within the light of a fire that is burning (not one a word has pressed flat). */
export function byFire(sim: Sim, x: number, y: number): boolean {
  return sim.scene().flames.some((f) => (f.flat ?? 0) < 0.5 && Math.hypot(x - f.x, (y - f.y) * 2) < 34 + f.size * 2);
}

const AI = {
  // Wind-ups are long enough for a person to see and answer: a wolf's lunge is under half a
  // second, a wight's swing most of one.
  prey: { reach: 0, windup: 0, rest: 0 },
  wolf: { reach: 20, windup: 9, rest: 23 },
  melee: { reach: 22, windup: 12, rest: 20 },
  wight: { reach: 24, windup: 16, rest: 28 },
  boss: { reach: 26, windup: 12, rest: 22 },
  archer: { reach: 0, windup: 12, rest: 50 },
};

/** Ground the dead will not set foot on, if this room has any and it holds now. */
export function warded(sim: Sim, a: ActorState): { x: number; y: number; r: number; edge?: string } | null {
  const w = sim.room.ward;
  return w && sim.content.enemies[a.ref]?.undead && all(sim, w.if) ? w : null;
}

/** Is a point on a ward's ground? */
export const onWard = (w: { x: number; y: number; r: number }, x: number, y: number): boolean => Math.hypot(x - w.x, (y - w.y) * 2) < w.r;

export function moveToward(sim: Sim, a: ActorState, tx: number, ty: number, speed: number, beast: boolean): void {
  const sc = sim.scene();
  // Something holding its ground goes no further from its post than it will answer for.
  const post = a.ai.post ?? 0;
  if (post > 0) {
    const far = Math.hypot(tx - a.ai.px, (ty - a.ai.py) * 2);
    if (far > post) [tx, ty] = [a.ai.px + ((tx - a.ai.px) * post) / far, a.ai.py + ((ty - a.ai.py) * post) / far];
  }
  // The dead come to the edge of warded ground and stop there.
  const w = warded(sim, a);
  if (w && onWard(w, tx, ty)) {
    const [ux, uy] = [tx - w.x, (ty - w.y) * 2];
    const d = Math.hypot(ux, uy) || 1;
    [tx, ty] = [w.x + (ux / d) * (w.r + 2), w.y + (uy / d) * (w.r + 2) / 2];
    if (!onWard(w, a.x, a.y) && Math.hypot(a.x - tx, (a.y - ty) * 2) < 6 && w.edge && !sim.state.flags[`told.ward.${sim.state.room}`]) {
      sim.state.flags[`told.ward.${sim.state.room}`] = true;
      sim.note(w.edge);
    }
  }
  const dx = tx - a.x;
  const dy = ty - a.y;
  const sx = Math.max(-speed, Math.min(speed, dx));
  const sy = Math.max(-speed * 0.5, Math.min(speed * 0.5, dy));
  const free = (x: number, y: number): boolean =>
    x > 6 && x < PW - 7 && y > sc.walkTop && y < footOf() - 2 && !sc.blocked(x, y) && !sc.blocked(x - 4, y) && !sc.blocked(x + 4, y);
  let moved = false;
  // Caught fast in something (pressed into it while edging round): out the way it was going.
  a.ai.fast = free(a.x, a.y) ? 0 : (a.ai.fast ?? 0) + 1;
  if (a.ai.fast > 20) {
    a.x += sx;
    a.y += sy;
    a.act = 'walk';
    a.t++;
    a.frame = Math.floor(a.t / (beast ? 2 : 4)) & 3;
    return;
  }
  // Blocked going up or down, with next to nothing to make up across: step round it, and keep on
  // round it until the way is clear, rather than straight back into it.
  // (All the way along it, where it is a long one: a table with the player on the other side.)
  a.ai.round = Math.max(0, (a.ai.round ?? 0) - 1);
  if ((a.ai.round || (Math.abs(dx) < 4 && !free(a.x + sx, a.y + sy))) && Math.abs(sy) > 0.05) {
    if (free(a.x, a.y + sy)) {
      a.y += sy;
      if (a.ai.round && !free(a.x + sx, a.y)) a.ai.round = 12;
    } else {
      a.ai.round = 12;
      const slide = a.ai.slide || (sim.rand() < 0.5 ? 1 : -1);
      const nx = a.x + slide * speed;
      // Only the side it is stepping toward has to be clear: it may be wedged against the other.
      if (nx > 6 && nx < PW - 7 && !sc.blocked(nx, a.y) && !sc.blocked(nx + slide * 4, a.y)) {
        a.x = nx;
        a.ai.slide = slide;
      } else a.ai.slide = -slide;
    }
    a.act = 'walk';
    a.t++;
    a.frame = Math.floor(a.t / (beast ? 2 : 4)) & 3;
    return;
  }
  if (Math.abs(sx) > 0.05 && free(a.x + sx, a.y)) {
    a.x += sx;
    moved = true;
  }
  if (Math.abs(sy) > 0.05 && free(a.x, a.y + sy)) {
    a.y += sy;
    moved = true;
  } else if (!moved && Math.abs(sx) > 0.05) {
    // Blocked head-on: slide along the obstacle.
    const slide = a.ai.slide || (sim.rand() < 0.5 ? 1 : -1);
    a.ai.slide = slide;
    if (free(a.x, a.y + slide)) {
      a.y += slide;
      moved = true;
    } else a.ai.slide = -slide;
  }
  if (beast || Math.abs(dx) > Math.abs(dy) * 2) {
    if (Math.abs(dx) > Math.max(1, (sim.content.enemies[a.ref]?.girth ?? 0) / 2)) a.dir = dx > 0 ? 'right' : 'left';
  } else a.dir = dy > 0 ? 'down' : 'up';
  a.act = moved ? 'walk' : 'idle';
  if (moved) a.t++;
  a.frame = Math.floor(a.t / (beast ? 2 : 4)) & 3;
}

function enemyAI(sim: Sim, a: ActorState, def: EnemyDef): void {
  const p = sim.p;
  const ai = a.ai;
  const k = AI[def.ai];
  const beast = !!def.spec.body && def.spec.body !== 'human';
  const reach = def.reach ?? k.reach;
  if (coming(a)) {
    ai.lag--;
    // A word said while it was still on its way holds it as it comes.
    if ((ai.frozen ?? 0) > 0) ai.frozen--;
    // In sight at last: a moment before it can do anything about it.
    if (!(ai.lag > 0)) ai.calm = Math.max(ai.calm ?? 0, ARRIVE_CALM);
    a.act = 'idle';
    return;
  }
  if (beaten(a)) return beatenAI(sim, a, def, (x, y, pace) => moveToward(sim, a, x, y, pace, beast));
  // Just come upon (the player new in the picture, or it new in the player's): a moment's grace
  // before it notices anybody, or strikes, or looses anything. Nobody should be bitten before they
  // have seen what by.
  const calm = (ai.calm ?? 0) > 0;
  if (calm) ai.calm--;
  // Thrown by a word: carried on across the snow, slowing, until it stops or something stops it.
  if ((ai.shove ?? 0) > 0) {
    ai.shove--;
    const sc = sim.scene();
    const [nx, ny] = [a.x + ai.shx, a.y + ai.shy];
    if (nx > 8 && nx < PW - 9 && ny > sc.walkTop && ny < footOf() - 3 && !sc.blocked(nx, ny)) [a.x, a.y] = [nx, ny];
    else ai.shove = 0;
    ai.shx *= 0.82;
    ai.shy *= 0.82;
    a.act = 'idle';
  }
  if (ai.flash > 0) ai.flash--;
  if (ai.poise > 0) ai.poise--;
  if (ai.open > 0) ai.open--;
  ai.wind = 0;
  if ((ai.frozen ?? 0) > 0) {
    ai.frozen--;
    a.act = 'idle';
    return;
  }
  if ((ai.stun ?? 0) > 0) {
    ai.stun--;
    return;
  }
  let speed = def.speed;
  if ((ai.slow ?? 0) > 0) {
    ai.slow--;
    speed *= 0.5;
  }
  if (ai.cool > 0) ai.cool--;
  const dx = p.x - a.x;
  const dy = p.y - a.y;
  const dist = Math.hypot(dx, dy * 2);
  // Whether the player is running from it: moving away from it, and toward nothing else that is
  // after them. Somebody crossing a fight to get at another foe is fighting, not running.
  const fled = !!(p.mdx || p.mdy) && p.mdx * dx + p.mdy * dy > 0 &&
    !sim.rs.actors.some((b) => b !== a && b.kind === 'enemy' && b.act !== 'dead' && b.ai.seen && !(b.ai.lag > 0) && p.mdx * (b.x - p.x) + p.mdy * (b.y - p.y) > 0 && Math.hypot(b.x - p.x, (b.y - p.y) * 2) < 140);
  const face = (): void => {
    // (Something very big does not turn end for end for somebody who is under the middle of it.)
    if (Math.abs(dx) < (def.girth ?? 0) / 2) return;
    a.dir = beast || Math.abs(dx) > Math.abs(dy) * 2 ? (dx >= 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
  };

  // A creature has not seen anybody until somebody comes near it, or hurts it, and then it does
  // not stop: others of its kind with it come too. Until then it keeps to its own business, and can be
  // gone round. Whatever follows the player in from another screen has seen them already.
  // The dead that have had the sun's name said at them pay nobody any mind for a while.
  if (ai.averted > 0) {
    ai.averted--;
    ai.seen = 0;
    // (After a noise somewhere else, and then all round where it came from.)
    if (ai.hx && Math.hypot(ai.hx - a.x, (ai.hy - a.y) * 2) > 22) return void moveToward(sim, a, ai.hx, ai.hy, speed, beast);
  } else if (ai.hx) ai.hx = 0;
  if (def.ai !== 'prey' && def.ai !== 'boss' && !ai.seen) {
    // The dead on their way north turn only for somebody who comes close, and each for itself.
    // In a fog or a storm, nothing sees further than anybody can.
    const notice = noticeIn(sim, (def.ai === 'archer' ? 170 : def.drift ? 72 : 120) * (hushed(sim) || passing(sim, a) ? 0.5 : 1) * tame(sim, a));
    // The dead before warded ground have eyes for nothing else, until somebody lays a hand on them.
    const rapt = !!def.drift && !!warded(sim, a);
    // The dead on their road turn for somebody coming at them, or brushing past them: not for
    // somebody standing still, or going the other way or round them, to let them by.
    const toward = !def.drift || dist < 28 || (!!(p.mdx || p.mdy) && p.mdx * dx + 4 * p.mdy * dy < -0.7 * Math.hypot(p.mdx, p.mdy * 2) * dist);
    if (!(ai.averted > 0) && ((dist < notice && !calm && !rapt && toward) || ai.flash > 0 || a.hp < (ai.max ?? def.hp) || (ai.chase ?? 0) > 0 || (ai.post ?? 0) > 0)) {
      let pack = 0;
      // One of its kind that comes with it is what is worth telling of, whichever of them saw the player first.
      let tells = def.notice;
      for (const b of sim.rs.actors)
        if (b === a || ((b.ref === a.ref || (def.ai === 'wolf' && sim.content.enemies[b.ref]?.ai === 'wolf' && !beaten(b))) && b.hp > 0 && Math.hypot(b.x - a.x, (b.y - a.y) * 2) < (def.drift ? 60 : 140))) {
          b.ai.seen = 1;
          // (It leaves off whatever it was standing about for.)
          b.ai.cool = 0;
          if (b.ref === a.ref) pack++;
          if (sim.content.enemies[b.ref]?.alone) tells = sim.content.enemies[b.ref].notice ?? tells;
        }
      // Said in words, once: what has seen the player. One that holds a post says its own piece when it is come near.
      if (!(ai.post > 0) && !(ai.chase ?? 0)) (ai.sign = sim.state.tick), sim.sign(pack > 1 ? sim.text('foesSeen', plural(def.name, pack)) : tells ?? sim.text('foeSeen', plural(def.name, 1)));
    } else if (rapt) {
      // Up to the edge of it, and there they stand, with their faces to it.
      const w = warded(sim, a)!;
      if (Math.hypot(a.x - w.x, (a.y - w.y) * 2) > w.r + 5) moveToward(sim, a, w.x, w.y, Math.min(0.35, speed * 0.45), beast);
      else {
        a.act = 'idle';
        a.dir = Math.abs(w.x - a.x) > Math.abs(w.y - a.y) * 2 ? (w.x > a.x ? 'right' : 'left') : w.y > a.y ? 'down' : 'up';
      }
      return;
    } else if (def.drift && !def.alone && !(ai.post > 0)) {
      // On its way north, at the pace of somebody who has been going there a long time. Out in
      // the wild it walks on out of the picture; where there is no way on north, or in a place
      // made by hand, it stands at the back of it, facing the way it was going.
      // Each at its own pace, on its own line and stopping at its own place, so that they go
      // strung out and spread apart, not in a rank.
      const own = (sim.rs.actors.indexOf(a) * 3) % 5;
      const top = sim.scene().walkTop + 3 + own * 6;
      // Somebody standing in the way ahead is gone round, not through.
      const aside = Math.abs(p.x - a.x) < 44 && p.y < a.y + 14 && a.y - p.y < 60 ? (a.x >= p.x ? 40 : -40) : (own - 2) * 14;
      const pace = Math.min(0.35, speed * 0.45) * (0.6 + own * 0.1);
      // (Caught where there is no way round at all, it goes on regardless: they never stop.)
      if ((ai.late = (ai.late ?? 0) + 1) > 1800 && parseWild(sim.state.room) && !sim.sentTo()) return onAlong(sim, a);
      // Caught on something (a tent, a trunk), it finds its way round, and then on north.
      if (a.y < (ai.by ?? Infinity) - 0.01) [ai.by, ai.stall] = [a.y, 0];
      else ai.stall = (ai.stall ?? 0) + 1;
      if (ai.stall > 60 && a.y > top + 1) [ai.wt, ai.stall, ai.wx] = [240, 0, a.x + aside];
      if (ai.wt > 0) {
        // Step by step along a way found round it, at its own pace.
        ai.wt--;
        ai.wp = (ai.wp ?? 0) + pace;
        if (ai.wp >= 1) {
          ai.wp -= 1;
          const step = routeTo(sim.scene(), a.x, a.y, ai.wx, top)[0];
          if (step) {
            [a.x, a.y] = [step.x, step.y];
            a.dir = step.dx > 0 ? 'right' : step.dx < 0 ? 'left' : step.dy > 0 ? 'down' : 'up';
          } else ai.wt = 0;
        }
        a.act = 'walk';
        a.t++;
        a.frame = Math.floor(a.t / (beast ? 2 : 4)) & 3;
      } else if (a.y > top + 1) moveToward(sim, a, a.x + aside, top, pace, beast);
      // Somebody sent to deal with them finds them still there, however long they stand and watch first.
      else if (parseWild(sim.state.room) && sim.room.exits?.n && !sim.sentTo()) ai.gone = 1;
      // With a wall across the north of it they turn along the foot of that, and go on.
      else if (parseWild(sim.state.room) && !sim.sentTo()) onAlong(sim, a);
      else {
        a.act = 'idle';
        a.dir = 'up';
      }
      return;
    } else {
      // Nosing about, a few steps at a time.
      if (!(ai.walk > 0)) {
        if (ai.cool > 0) {
          a.act = 'idle';
          return;
        }
        ai.walk = 10 + Math.floor(sim.rand() * 20);
        ai.tx = a.x + (sim.rand() - 0.5) * 40;
      }
      moveToward(sim, a, ai.tx, a.y, 0.4, beast);
      if (--ai.walk <= 0) ai.cool = 60 + Math.floor(sim.rand() * 90);
      return;
    }
  }

  // An animal living its own life: see wildlife.ts.
  if (def.habit) return beastAI(sim, a, def);
  // Game: it grazes until somebody comes too near or draws blood, and then it is gone.
  if (def.ai === 'prey') {
    if (dist < (hushed(sim) ? 30 : 78) || ai.flash > 0) ai.flee = 50;
    if (ai.flee > 0) {
      ai.flee--;
      moveToward(sim, a, a.x - Math.sign(dx || 1) * 60, a.y - Math.sign(dy) * 6, speed, true);
      // Off the edge of the picture and away.
      if (a.x < 14 || a.x > PW - 15) ai.gone = 1;
    } else if (ai.cool > 0) a.act = 'idle';
    else {
      // A few steps, then stand and graze a while.
      if (!(ai.walk > 0)) {
        ai.walk = 12 + Math.floor(sim.rand() * 20);
        ai.tx = a.x + (sim.rand() - 0.5) * 50;
      }
      moveToward(sim, a, ai.tx, a.y, 0.5, true);
      if (--ai.walk <= 0) ai.cool = 60 + Math.floor(sim.rand() * 80);
    }
    return;
  }

  if (leftAlone(sim, a, def) || letsGo(sim, a, def, dist)) return;
  if (fled && !(ai.atk > 0)) chases(sim, a, def);
  // Whoever wants something says what, before taking it.
  if (!calm && demands(sim, a, def, dist)) {
    a.act = 'idle';
    face();
    return;
  }

  // Drawing back to loose or hurl something takes a moment, and shows.
  if (ai.draw > 0) {
    ai.draw--;
    ai.wind = 1;
    a.act = 'swing';
    a.frame = 0;
    if (ai.draw === 0) {
      a.frame = 1;
      ai.cool = def.ai === 'archer' ? k.rest : 30;
      const d = a.dir === 'left' ? -5 : 5;
      const kind = def.throws ?? 'arrow';
      const slant = ai.barred > 30 ? Math.max(-2, Math.min(2, (dy * 5) / (Math.abs(dx) || 1))) : 0;
      sim.rs.shots.push({ x: a.x + d * 2, y: a.y, dx: d, dy: slant, from: 'enemy', kind, dmg: def.dmg * might(a) * (def.ai === 'archer' ? 1 : 0.7), life: 70, by: a.ref });
      sim.sound(kind === 'arrow' ? 'loose' : `cast.${kind}`, placed(sim, a.x, a.y, 200));
    }
    return;
  }
  // Things that can throw do so at anyone who stands off from them.
  if (def.throws && !calm && def.ai !== 'archer' && dist > 64 && Math.abs(dy) <= 4 && !(ai.cool > 0) && !(ai.atk > 0)) {
    a.dir = dx >= 0 ? 'right' : 'left';
    ai.draw = 14;
    return;
  }

  // Holding its ground: it stays at its post, facing whoever is about, until they come near it.
  // Somebody coming close is told so first, in so many words.
  const fromPost = ai.post > 0 ? Math.hypot(p.x - ai.px, (p.y - ai.py) * 2) : 0;
  const own = ai.post > 0 ? (sim.room.spawns ?? []).find((sp) => sp.id === a.id) : undefined;
  const warn = ai.post > 0 ? own?.warn ?? def.warn : undefined;
  const ground = postOf(sim, a);
  // (At peace, there is nothing to warn anybody off.)
  if (ai.post > 0 && !ai.warned && ground >= 0 && (warn ? fromPost < ground + 90 : fromPost <= ground)) {
    // One word for the pack: those keeping the same ground with it have had their say too. A
    // warning in so many words speaks for everybody keeping that ground, of whatever kind.
    let pack = 0;
    for (const b of sim.rs.actors) if ((b.ref === a.ref || warn) && b.act !== 'dead' && b.ai.post > 0 && Math.hypot(b.ai.px - ai.px, b.ai.py - ai.py) < 80) (b.ai.warned = 1), pack++;
    sim.note(warn ?? (pack > 1 ? sim.text('foesSeen', plural(def.name, pack)) : def.notice ?? sim.text('foeSeen', plural(def.name, 1))));
    sim.emit({ t: 'warned' });
  }
  if (ai.post > 0 && fromPost > ground) {
    if (Math.hypot(a.x - ai.px, a.y - ai.py) > 2) moveToward(sim, a, ai.px, ai.py, speed, beast);
    else if (own?.lies) a.act = 'sit';
    else if (def.sits && all(sim, def.sits)) face(), (a.act = 'sit');
    else {
      a.act = 'idle';
      face();
    }
    return;
  }

  if (def.ai === 'archer') {
    // Never so far as the edge of the picture: with that at their back they have come to the end of giving ground.
    // (Of two on the same side, one stands nearer, so that both are to be seen.)
    const ahead_ = sim.rs.actors.filter((b) => b.id < a.id && alive(b) && !beaten(b) && sim.content.enemies[b.ref]?.ai === 'archer' && b.x >= p.x === a.x >= p.x).length;
    const stand = Math.max(EDGE, Math.min(PW - EDGE, p.x + (a.x >= p.x ? 1 : -1) * 96)) - (a.x >= p.x ? 1 : -1) * 18 * Math.min(2, ahead_);
    // (Something in the way of getting level with whoever it is: it looses from where it is, up or down the picture.)
    if (!calm && Math.abs(dy) <= 3 || !(dist > 44)) ai.barred = 0;
    if (!calm && (Math.abs(dy) <= 3 || ai.barred > 30) && dist > 44 && !(ai.cool > 0)) {
      a.dir = dx >= 0 ? 'right' : 'left';
      ai.draw = sim.live ? Math.round(k.windup * LIVE.longer) : k.windup;
      [ai.wind, a.act, a.frame] = [1, 'swing', 0];
      ai.mv = 0;
      const m = moveOf(sim, a, def);
      if (m) shows(sim, a, def, m);
    } else if (ai.cool > k.rest - 6) a.act = 'swing';
    else {
      // A bowman keeps their distance, but gives ground walking backwards, watching, slower than
      // anybody coming on; and once closed with, has no room left to draw, and only gives ground
      // a step at a time.
      const back = Math.abs(stand - a.x) > 2 && Math.sign(stand - a.x) !== Math.sign(dx || 1);
      const y = a.y;
      moveToward(sim, a, stand, p.y, back ? speed * (dist < 48 ? 0.3 : 0.6) : speed, false);
      a.dir = dx >= 0 ? 'right' : 'left';
      if (Math.abs(dy) > 3 && Math.abs(a.y - y) < 0.05) ai.barred = (ai.barred ?? 0) + 1;
    }
    return;
  }

  // A beast will not come into the firelight after anybody, whatever it wants: it keeps off, at
  // the edge of the light, and waits. Struck by a bolt of fire, it bolts.
  if (beast && !def.fearless && ((ai.scared ?? 0) > 0 || byFire(sim, p.x, p.y))) {
    if ((ai.scared ?? 0) > 0) ai.scared--;
    else if (!(ai.toldFire > 0)) (ai.toldFire = 1), sim.note(sim.text('fireKept', def.name.replace(/^the /, '')));
    ai.atk = 0;
    keptOff(sim, a);
    if (beaten(a)) return;
    const away = Math.sign(-dx || 1);
    moveToward(sim, a, a.x + away * 40, a.y + (ai.slide || 1) * 4, (ai.scared ?? 0) > 0 && def.run ? def.run : speed, beast);
    return;
  }
  // Mid-attack: wind up (plainly, so it can be answered), strike, recover. Somebody who has
  // turned their back and run is followed through the wind-up: stepping back from a blow, facing
  // it, still takes a body out of reach; running from it does not.
  const move = temperOf(sim, def) && ai.atk > 0 ? moveOf(sim, a, def) : undefined;
  if (ai.atk > 0) {
    ai.atk++;
    const windup = move ? windOf(sim, a, move) : k.windup;
    if (fled && ai.atk < windup && !move?.dash && !move?.bluff) moveToward(sim, a, p.x - Math.sign(dx || 1) * (reach - 7), p.y, speed * (def.run ? def.run / def.speed : 1), beast);
    a.act = 'swing';
    a.frame = (move?.pose ?? 0) * 3 + (ai.atk < windup ? 0 : move?.hold ? 1 + ((ai.atk >> 1) & 1) : ai.atk < windup + 2 ? 1 : 2);
    if (ai.atk < windup) {
      ai.wind = 1;
      if (move?.back && dist < (move.gap ?? 0) + 16 && a.x === roomFor(def, a.x)) {
        const was = [a.dir, a.frame] as const;
        moveToward(sim, a, a.x - (a.dir === 'right' ? 40 : -40), a.y, speed * 1.8, beast);
        [a.dir, a.frame, a.act] = [...was, 'swing'];
      }
      return;
    }
    const strike = (): void => {
      hurtPlayer(sim, def.dmg * might(a) * (move?.dmg ?? 1) * (0.85 + sim.rand() * 0.3), a.x, a.y, def.kills, a, undefined, move);
      if (move?.toss && !p.dead) p.slip = { dx: dx >= 0 ? 4 : -4, dy: 0, n: 7 };
      if (move?.chill && !p.dead) warm(sim, -move.chill), (p.sp = Math.max(0, p.sp - 6));
    };
    if (move?.bluff) return shown(sim, a, def, move);
    if (move?.dash) {
      if (dashes(sim, a, def, move, () => {
        strike();
        ai.atk = 0;
        ai.cool = k.rest;
      })) return;
      delete ai.plan;
      return;
    }
    if (move?.sound && ai.atk === windup) sim.sound(move.sound, placed(sim, a.x, a.y, 200));
    if (move?.hold) {
      // It goes on a while: whoever is in front of it for any of that has it, once.
      if (!(ai.had > 0) && dx >= 0 === (a.dir === 'right') && dist <= (move.to ?? reach + 6) && dist >= (move.gap ?? 0) && Math.abs(dy) <= 9) (ai.had = 1), strike();
      if (ai.atk < windup + move.hold) return;
      const had = ai.had > 0;
      ai.had = 0;
      if (!had) return wasted(sim, a, def, move);
      [ai.atk, ai.cool, a.act] = [0, k.rest, 'idle'];
      return;
    }
    if (ai.atk === windup) {
      // A quick blow turns with whoever it is meant for; a heavy one comes down where they were.
      const quick = move && move.answer === 'guard';
      // (And one of something very big only in front of it: whoever is round behind is well out of that.)
      const before = quick || !def.girth || Math.abs(dx) < def.girth / 2 || dx >= 0 === (a.dir === 'right');
      if (before && dist <= reach + (quick ? 14 : 6) && Math.abs(dy) <= (quick ? 13 : 9)) strike();
      else if (move) return wasted(sim, a, def, move);
    }
    if (ai.atk >= windup + 5) {
      ai.atk = 0;
      ai.cool = k.rest;
      a.act = 'idle';
    }
    return;
  }
  const sheltered = (w: ReturnType<typeof warded>): boolean => !!w && onWard(w, p.x, p.y);
  if (!calm && !(ai.cool > 0) && !sheltered(warded(sim, a))) {
    if (temperOf(sim, def)) {
      if (!crowded(sim, a) && begins(sim, a, def, reach, dist, dy)) return face();
    } else if (dist <= reach && Math.abs(dy) <= 6) {
      face();
      ai.atk = 1;
      ai.t0 = sim.state.tick;
      return;
    }
  }
  // Wolves dart back after a bite from anyone facing them; anyone running, they stay on. Everything else presses in,
  // as near as it wants to be for what it means to do next.
  const stand = standsOff(sim, a, def, reach);
  const queue = beast && def.ai !== 'wolf' ? null : behind(sim, a, stand);
  const round = flank(sim, a) || (queue?.round ? -Math.sign(a.x - p.x) || 1 : 0);
  if (def.ai === 'wolf' && ai.cool > 8 && !fled) moveToward(sim, a, a.x - Math.sign(dx || 1) * 30, a.y + (ai.slide || 1) * 6, speed, true);
  // One holds the player's eye, and the other goes round behind.
  else if (round && Math.sign(a.x - p.x) !== round && !fled) {
    const x = a.x;
    moveToward(sim, a, p.x + round * stand, p.y + (a.y >= p.y ? 20 : -20), def.run ?? speed, beast);
    // Something in the way of that: it comes straight on instead.
    if (Math.abs(a.x - x) < 0.3) ai.barred = (ai.barred ?? 0) + 1;
  }
  // Somebody is there before it.
  else if (queue && !fled) moveToward(sim, a, queue.x, p.y, Math.abs(queue.x - a.x) > 30 ? def.run ?? speed : speed, beast), face();
  // At a distance it comes on as fast as it can; close to, it fights at its own pace.
  else moveToward(sim, a, roomFor(def, p.x - Math.sign(dx || 1) * stand), p.y, def.run && (fled || (dist > reach + 30 && dist > stand + 12)) ? speed * (def.run / def.speed) : speed, beast);

  // Something very big gives ground without turning its back.
  if (def.girth) face();

  // A great foe calls the dead as he weakens.
  if (def.ai === 'boss') {
    const full = ai.max ?? def.hp;
    const stage = a.hp < full * 0.33 ? 2 : a.hp < full * 0.66 ? 1 : 0;
    if (stage > (ai.stage ?? 0)) {
      ai.stage = stage;
      sim.behaviours.bossPhase?.(sim, stage);
    }
  }
}

/**
 * A shot of the player's that has flown on past whatever it was loosed at: said, now and then, so
 * that a miss is not a mystery. It went where the foe was when it was loosed.
 */
function missed(sim: Sim, s: Shot): void {
  const foe = s.from === 'player' && s.aim ? sim.rs.actors.find((a) => a.id === s.aim) : undefined;
  if (!foe || !alive(foe) || sim.state.tick - Number(sim.state.flags['told.miss'] ?? -999) <= 200) return;
  sim.state.flags['told.miss'] = sim.state.tick;
  const name = sim.content.enemies[foe.ref]?.name ?? 'foe';
  sim.note(sim.text(s.kind === 'arrow' ? 'shotMissed' : 'boltMissed', name.replace(/^the /, '')));
}

function updateShots(sim: Sim): void {
  const rs = sim.rs;
  const p = sim.p;
  rs.shots = rs.shots.filter((s) => {
    // Held by a word, it hangs where it is; let go, it falls into the snow, spent.
    if ((s.held ?? 0) > 0) {
      if (--s.held! === 0) s.drop = 0;
      return true;
    }
    if (s.drop !== undefined) return ++s.drop < 8;
    s.x += s.dx;
    s.y += s.dy;
    if (--s.life <= 0 || s.x < 0 || s.x >= PW || s.y < sim.scene().walkTop - 6 || s.y >= footOf()) {
      missed(sim, s);
      return false;
    }
    // A tree stops an arrow, whoever loosed it.
    if (solid(sim, s.x, s.y)) {
      s.drop = 0;
      const mark = s.aim ? rs.actors.find((a) => a.id === s.aim) : undefined;
      if (mark && (mark.x - s.x) * s.dx < 0) missed(sim, s);
      else stopped(sim, s);
      return true;
    }
    if (s.from === 'player') {
      const hit = rs.actors.find((a) => alive(a) && !coming(a) && Math.abs(a.x - s.x) < 9 + (sim.content.enemies[a.ref]?.girth ?? 0) * 0.7 && Math.abs(a.y - s.y) < 6);
      if (!hit) return true;
      const spell = s.kind !== 'arrow';
      // With the right learning a bolt bursts, catching everything near where it lands.
      const caught = spell && hasPerk(sim, 'wildfire') ? rs.actors.filter((a) => alive(a) && !coming(a) && Math.hypot(a.x - hit.x, (a.y - hit.y) * 2) < 30) : [hit];
      if (caught.length > 1) perkTells(sim, 'wildfire');
      if (!spell) perkTells(sim, 'heavyshot');
      for (const a of caught) {
        const def = sim.content.enemies[a.ref];
        const what = (def?.name ?? 'foe').replace(/^the /, '');
        const bites = def ? pierces(sim, def, spell) : 1;
        // One that skids off does nothing, and teaches nothing, but whatever it struck knows about it.
        if (!bites) {
          a.ai.post = 0;
          sim.sound('parry', placed(sim, a.x, a.y, 200));
          if (def?.glances) sim.note(def.glances[spell ? 1 : 0]);
          continue;
        }
        // What a spell did is said, the first time each foe feels it: a bolt that does nothing visible might as well not have been cast.
        if (s.kind === 'frost') {
          if (!(a.ai.slow > 0) && a === hit) sim.note(sim.text('frosted', what));
          a.ai.slow = 100;
          learnUse(sim, 'frost.slow');
        }
        // Fire, a beast will not stand: it bolts, and comes back when it has thought better of it.
        const burns = s.kind === 'flame' || (!!s.tip && !!sim.content.items[s.tip]?.arrow?.burns);
        if (burns && def?.spec.body && !def.fearless && def.spec.body !== 'human' && def.ai !== 'prey' && a.hp - s.dmg > 0) {
          if (!(a.ai.scared > 0) && a === hit) sim.note(sim.text('scorched', what));
          a.ai.scared = 50;
          a.ai.atk = 0;
          if (s.kind === 'flame') learnUse(sim, 'flame.beast');
        }
        const push = !spell && hasPerk(sim, 'heavyshot') ? 14 : 4;
        hitEnemy(sim, a, s.dmg * (a === hit ? 1 : 0.6) * bites, spell ? 'sorcery' : 'archery', Math.sign(s.dx) * push, 0);
      }
      return false;
    }
    if (Math.abs(p.x - s.x) < 7 && Math.abs(p.y - s.y) < 5) {
      hurtPlayer(sim, s.dmg, s.x - s.dx, s.y, s.kind === 'arrow' ? 'An arrow finds the one gap in your attention. It was not a small gap.' : 'It takes you full in the chest. You have time to notice how cold it is, and no time for anything else.', undefined, s.by);
      return false;
    }
    return true;
  });
}

/**
 * What comes back to the player over `ticks` of time: mana always, health out of a fight (or in
 * one, with the perk for it), and a little more from whatever is worn.
 */
export function mend(sim: Sim, ticks: number, fighting = false): void {
  const p = sim.p;
  p.mp = Math.min(p.maxMp, p.mp + ticks * 0.04 * (hasPerk(sim, 'wildfire') ? 1.5 : 1) * (Number(sim.state.flags.clearhead ?? 0) > sim.state.tick || auroraUp(sim) ? 2 : 1) * (1 + worn(sim, 'mana') / 100));
  if (!fighting) p.hp = Math.min(p.maxHp, p.hp + ticks * 0.02);
  else if (hasPerk(sim, 'vigor')) {
    if (p.hp < p.maxHp * 0.6) perkTells(sim, 'vigor');
    p.hp = Math.min(p.maxHp, p.hp + ticks * 0.012);
  }
  // Health per hundred seconds, from whatever is worn.
  p.hp = Math.min(p.maxHp, p.hp + ticks * worn(sim, 'regen') / 2000);
}

/** Everything about a fight that happens each tick. */
export function updateCombat(sim: Sim): void {
  const p = sim.p;
  const rs = sim.rs;
  if (p.hurtT > 0) p.hurtT--;
  for (const key of Object.keys(p.cd)) if (p.cd[key] > 0) p.cd[key]--;

  keepStill(sim);
  const fighting = rs.actors.some((a) => hostile(sim, a));
  // A deep wind (a `wind` drunk) brings breath back twice as fast.
  const wind = Number(sim.state.flags.wind ?? 0) > sim.state.tick ? 2 : 1;
  // (Standing still to get it back, it comes back faster.)
  if (p.act !== 'swing' && !p.blocking) p.sp = Math.min(p.maxSp, p.sp + (p.cd.stood > 0 && !p.mdx && !p.mdy && !p.slip ? 0.75 : 0.3) * (1 + worn(sim, 'stamina') / 100) * coldBreath(sim) * wind);
  mend(sim, 1, fighting);

  for (const a of rs.actors) {
    if (a.kind !== 'enemy') continue;
    if (a.act === 'dead') {
      if (a.ai.flash > 0) a.ai.flash--;
      a.t++;
      continue;
    }
    const def = sim.content.enemies[a.ref];
    if (def && greatHands.own) greatHands.own(sim, a, def, () => enemyAI(sim, a, def));
    else if (def) enemyAI(sim, a, def);
    if (p.dead) return;
  }
  // Keep attackers from standing inside one another: whichever is further from the player gives way, outward,
  // so that each can be seen, and what each is about to do.
  const pack = rs.actors.filter((a) => alive(a) && !coming(a) && !(a.ai.bolt > 0) && !sim.content.enemies[a.ref]?.habit).sort((a, b) => apart(sim, a) - apart(sim, b) || (a.id < b.id ? -1 : 1));
  const sc = sim.scene();
  const free = (x: number, y: number): boolean => x > 8 && x < PW - 9 && y > sc.walkTop + 1 && y < footOf() - 3 && !sc.blocked(x, y);
  pack.forEach((b, i) => {
    for (const a of pack.slice(0, i)) {
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      // One standing its ground at a post is gone by, not shouldered aside, nor shouldering; and one in the middle of something is let finish.
      if (Math.abs(dx) > beside(sim, a, b) || Math.abs(dy) > 9 || a.ai.post > 0 || b.ai.post > 0 || b.ai.atk > 0) continue;
      const out = b.x + (Math.sign(b.x - p.x) || Math.sign(dx) || 1);
      if (free(out, b.y)) b.x = out;
      else if (free(b.x, b.y + (dy >= 0 ? 0.7 : -0.7))) b.y += dy >= 0 ? 0.7 : -0.7;
    }
  });
  rs.actors = rs.actors.filter((a) => !(a.kind === 'enemy' && ((a.act === 'dead' && a.t > 100) || a.ai.gone)));
  updateShots(sim);
}

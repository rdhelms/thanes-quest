// What lives in each of the far countries and nowhere else (NativesDef; nativeart.ts draws it), in the
// place of some of the wolves, bears and dead. Each comes at somebody in the common way (combat.ts), but
// for one thing about it, which is what this is: a troll is a rock by day, a pike is under the ice until it
// comes up through it, an eagle is out of reach until it comes down, and a cinderback's hide turns a blade
// until it has spat out its fire.
//
// Kept for one in its `ai`: `cold`, how long a cinderback's fire will be out; `an`, how far round an eagle
// has gone; `wet`, that a pike has been put in the water.

import { coming, hitEnemy } from './combat';
import { bandOf, countryAt, depthOf, edgeOf, kindAt, onDeadRoad, onlyCountry, parseWild, wildId } from './frontier';
import { greatAt, greatHands } from './greats';
import { ground } from './heard';
import { huntAt, shelterAt } from './jobs';
import { hash2, mix } from './noise';
import { PW, footOf } from './scene';
import type { Sim } from './sim';
import { legAt } from './trails';
import type { ActorState, Cond, Content, Effect, EnemyDef, NativesDef, RoomDef, SpawnDef } from './types';

const SIDES = ['n', 's', 'e', 'w'] as const;
const words = (sim: Sim): NativesDef['words'] => sim.content.frontier!.natives!.words;
const dark = (sim: Sim): boolean => sim.daylight() <= 0.35 && !(Number(sim.state.flags['sol.noon'] ?? 0) > sim.state.tick);
/** Said, but not over and over. */
const tell = (sim: Sim, key: string, text: string, every = 160): void => {
  const f = sim.state.flags;
  if (sim.state.tick - Number(f[`told.${key}`] ?? -9999) < every) return;
  f[`told.${key}`] = sim.state.tick;
  sim.note(text);
};

// ---------------------------------------------------------------------------------------------
// Where they are

const beastly = (c: Content, s: SpawnDef): boolean => { const e = c.enemies[s.kind]; return !!e && !e.undead && e.ai !== 'prey' && !!e.spec.body && e.spec.body !== 'human'; };
const walking = (c: Content, s: SpawnDef): boolean => !!c.enemies[s.kind]?.undead && !s.when;

/** Is this only country, with nothing about it that somebody has to find as it is? */
function plain(c: Content, X: number, Y: number): boolean {
  return bandOf(c, X, Y) > 0 && onlyCountry(c, X, Y) && !onDeadRoad(c, X, Y) && !greatAt(c, X, Y) && legAt(c, X, Y)?.to !== null && !huntAt(c, X, Y) && !shelterAt(c, X, Y) && SIDES.every((s) => edgeOf(c, X, Y, s) === 'open');
}

/** Which of them has a place, given what would have it otherwise. */
export function nativeIn(c: Content, X: number, Y: number, def: RoomDef): string | null {
  const n = c.frontier?.natives;
  const land = countryAt(c, X, Y);
  if (!n || !land || !plain(c, X, Y)) return null;
  const kind = Object.keys(n.kinds).find((k) => n.kinds[k].land === land.look && n.kinds[k].in.includes(kindAt(c, X, Y)!));
  const had = def.spawns ?? [];
  const odds = had.some((s) => beastly(c, s)) ? n.odds.beasts : had.some((s) => walking(c, s)) ? n.odds.dead : kind ? n.kinds[kind].none : 0;
  return kind && toss(c, X, Y) < odds ? kind : null;
}

/** Has whatever kept this ground had to give it up, to one of them or for want of game? (Frontier's keptAt asks.) */
greatHands.ousted = (c, X, Y) => {
  const n = c.frontier?.natives;
  const land = countryAt(c, X, Y);
  if (!n || !land || !plain(c, X, Y)) return false;
  return Object.values(n.kinds).some((k) => k.land === land.look && k.in.includes(kindAt(c, X, Y)!)) && toss(c, X, Y) < n.odds.beasts || thinned(c, X, Y) < n.fewer;
};
const toss = (c: Content, X: number, Y: number): number => (mix(X, Y, c.frontier!.seed, 8101) % 1000) / 1000;
const thinned = (c: Content, X: number, Y: number): number => (mix(X, Y, c.frontier!.seed, 8123) % 1000) / 1000;

/** A place without what was hunting in it, and what that had there. A kill can stay (`kill`), for something else to be found at. */
function emptied(c: Content, def: RoomDef, kill = false): RoomDef {
  const gone = (t: string): boolean => t === 'remains' || (t === 'kill' && !kill);
  return {
    ...def,
    spawns: (def.spawns ?? []).filter((s) => !beastly(c, s) && !c.enemies[s.kind]?.undead),
    things: (def.things ?? []).filter((t) => !gone(t.id)),
    rules: (def.rules ?? []).filter((r) => !JSON.stringify(r.if ?? []).includes(`"den.${def.id}"`) && (kill || !JSON.stringify(r).includes(`"meat.${def.id}"`))),
  };
}

function settled(c: Content, X: number, Y: number, was: RoomDef, kind: string): RoomDef {
  const def = emptied(c, was, kind === 'eagle');
  const id = wildId(X, Y);
  const roll = (k: number): number => hash2(X * 3 + k, Y * 5 - k, 8111);
  const at = def.things?.find((t) => t.id === 'kill') ?? was.spawns?.find((s) => beastly(c, s) || walking(c, s)) ?? { x: 110 + Math.round(roll(1) * 100), y: 134 + Math.round(roll(2) * 14) };
  const one: SpawnDef = { id: `${id}:n0`, kind, x: Math.max(70, Math.min(250, at.x)), y: Math.min(158, at.y + (kind === 'eagle' ? 2 : 0)), level: Math.max(0, Math.min(6, depthOf(c, X, Y) - 6)), respawn: c.frontier!.respawn };
  if (kind === 'pike') return { ...def, spawns: [...def.spawns!, one] };
  if (kind !== 'troll') return { ...def, spawns: [...def.spawns!, roll(3) < 0.4 ? one : { ...one, post: 44 }] };
  // By its heap, where it sits all day, and comes back to.
  const { heaps } = c.frontier!.natives!;
  const n = heaps[(((X + 3 * Y) % heaps.length) + heaps.length) % heaps.length];
  const x = one.x < 160 ? one.x + 46 : one.x - 46;
  const [alive, had] = [{ not: { flag: `troll.${id}` } }, { flag: `heap.${id}` }];
  const silver = 24 + 8 * one.level! + Math.round(roll(4) * 12);
  // (A heap, or a hoard, is a word for other things elsewhere. To search a thing is to look at it: so the first look is only that, and the next goes through it.)
  const say = (verbs: string[]): string[] => ['trollheap', 'wishes', 'treasure'].flatMap((w) => verbs.map((v) => `${v} ${w}`));
  const looked = { flag: `heap.seen.${id}` };
  const close: Cond[] = [{ near: 'trollheap', d: 44 }, { calm: true }];
  const take: Effect[] = [{ set: `heap.${id}` }, { gold: silver }, { sound: 'take' }, { score: 3, id: `heap.${id}` }, { say: n.had.replace('{n}', String(silver)) }, { chance: 0.6, do: [{ give: 'potion', took: 'And a red draught, at the bottom of it.' }] }, { run: 'nativeRobbed' }];
  delete one.respawn;
  return {
    ...def,
    spawns: [...def.spawns!, { ...one, kind: 'trollrock', if: [alive] }],
    things: [...def.things!, { id: 'trollheap', nouns: ['trollheap', 'wishes', 'treasure'], x, y: one.y + 6, reach: 40, icon: 'bones', look: n.look, lookWhen: [{ if: [had], look: n.left }], try: ['search the heap'], tryWhen: [{ if: [had], try: [] }] }],
    rules: [
      { on: say(['look', 'take', 'open']), if: [had], do: [{ say: n.left }] },
      { on: say(['look']), if: [{ not: looked }], do: [{ set: `heap.seen.${id}` }, { say: n.look }] },
      { on: say(['look', 'take', 'open']), if: close, do: take },
      ...def.rules!,
    ],
    scene: { ...def.scene, when: [...(def.scene.when ?? []), { if: [{ not: had }], props: [{ t: 'trollheap', x, y: one.y + 6 }] }, { if: [had], props: [{ t: 'trollheap', x, y: one.y + 6, v: 'had' }] }] },
  };
}

const roomWas = greatHands.room;
greatHands.room = (c, X, Y, was) => {
  const def = roomWas?.(c, X, Y, was) ?? was;
  const n = c.frontier?.natives;
  if (!n) return def;
  const kind = nativeIn(c, X, Y, def);
  if (kind) return settled(c, X, Y, def, kind);
  // And of the rest that hunt out there, some are gone too: there is more to meet, and no more of it.
  const thin = def.spawns?.some((s) => beastly(c, s)) && countryAt(c, X, Y) && plain(c, X, Y) && thinned(c, X, Y) < n.fewer;
  return thin ? emptied(c, def) : def;
};

// ---------------------------------------------------------------------------------------------
// What each does that nothing else does

/** Drawn as what is left open is. */
const spent = (sim: Sim, a: ActorState): void => {
  const { ai } = a;
  // A blow that has gone wide is still seen to land, for as long as it takes to see it.
  if (ai.was > 0) (ai.was = 0), (ai.up = 7);
  if (ai.up > 0) ai.up--, ([a.act, a.frame] = ['swing', 1]);
  else (a.act = 'kneel'), (a.frame = (sim.state.tick >> 2) & 3);
};
/** Left open, for so long. */
const lay = (a: ActorState, n: number): void => { a.ai.atk = a.ai.was = 0; a.ai.open = a.ai.stun = Math.max(a.ai.stun ?? 0, n); };

type Own = (sim: Sim, a: ActorState, def: EnemyDef, go: () => void) => void;
const OWN: Record<string, Own> = {
  troll(sim, a, _def, go) {
    if (coming(a)) return go();
    if (!dark(sim)) {
      // Caught out in the light.
      sim.note(words(sim).light);
      sim.state.flags['troll.lit'] = true;
      return hitEnemy(sim, a, 1e5, 'lore');
    }
    go();
    if (a.ai.open > 0 && a.act !== 'dead') spent(sim, a);
  },

  trollrock(sim, a) {
    if (!dark(sim)) return void ([a.act, a.frame, a.dir, a.ai.sat] = ['sit', 0, a.x < 160 ? 'right' : 'left', 1]);
    const def = sim.content.enemies.troll;
    a.ref = 'troll';
    a.hp = a.ai.max = Math.round(def.hp * (1 + 0.25 * (a.ai.lv ?? 0)));
    a.act = 'idle';
    if (!a.ai.sat) return;
    // It was sitting there when the light went.
    a.ai.calm = 50;
    sim.sign(words(sim).wakes);
    sim.sound('fall');
  },

  pike(sim, a, def, go) {
    const p = sim.p;
    const ai = a.ai;
    const ice = (x: number, y: number): boolean => ground(sim, x, y) === 'ice';
    // Held, or flung out of the water by a word, it is wherever that has it.
    if (ai.frozen > 0 || ai.shove > 0 || (ai.open > 0 && !ice(a.x, a.y))) {
      if (ai.shove > 0 && !(ai.open > 0)) lay(a, 55), sim.note(words(sim).flung);
      go();
      if (ai.open > 0) spent(sim, a);
      return;
    }
    if (!ai.wet) {
      // Wherever it was put, it is in the longest reach of water there is; and where there is none to speak of, there is no pike.
      ai.wet = 1;
      ai.lo = ai.hi = 0;
      for (let y = Math.max(sim.scene().walkTop + 6, 100); y < footOf() - 5; y += 3) for (let x = 8, from = -1, last = -1; x < PW - 4; x += 4) {
        if (!ice(x, y)) { if (last >= 0 && x - last > 14) from = last = -1; continue; }
        if (from < 0) from = x;
        last = x;
        if (last - from > ai.hi - ai.lo) [ai.lo, ai.hi, ai.lane] = [from, last, y];
      }
      if (ai.hi - ai.lo < 120) return void (ai.gone = 1);
      [a.x, a.y] = [Math.max(ai.lo + 50, Math.min(ai.hi - 50, a.x)), ai.lane];
    }
    const out = ai.open > 0;
    ai.dry = ice(p.x, p.y) ? 0 : (ai.dry ?? 20) + 1;
    if (!out && !(ai.atk > 0) && !(ai.frozen > 0) && ai.dry > 14) {
      // Nobody to be had: it goes up and down as near to them as there is water.
      if (ai.seen > 0) (ai.seen = 0), tell(sim, 'ashore', words(sim).ashore, 1200);
      [ai.post, ai.px, ai.py, ai.warned] = [1, a.x, a.y, 1];
      if (ai.calm > 0) ai.calm--;
      if (ai.flash > 0) ai.flash--;
      const to = Math.abs(p.x - a.x) > 80 ? Math.sign(p.x - a.x) : a.dir === 'left' ? -1 : 1;
      a.dir = to > 0 ? 'right' : 'left';
      if (a.x + to < ai.lo + 44 || a.x + to > ai.hi - 44) a.dir = Math.abs(p.x - a.x) > 80 ? a.dir : to > 0 ? 'left' : 'right';
      else a.x += to * 1.1;
      a.y += Math.max(-0.5, Math.min(0.5, ai.lane - a.y));
      a.t++;
      [a.act, a.frame] = ['walk', (a.t >> 3) & 3];
      return;
    }
    ai.post = 0;
    if (!ai.seen && !(ai.calm > 0)) (ai.seen = 1), tell(sim, 'under it', def.notice!, 1200);
    const [y, bit] = [a.y, ai.atk > 0 && a.act === 'swing' && a.frame > 0];
    go();
    if (a.act === 'dead') return;
    // Come up, it is some time getting down again, whether or not it has had anything for it.
    if (bit && !(ai.atk > 0) && !(ai.open > 0)) lay(a, 34);
    // It goes under a drift that is lying on the ice; but the shore is the shore.
    if (Math.abs(a.y - ai.lane) > 3 && !ice(a.x, a.y)) {
      if (ice(a.x, y)) a.y = y;
      else a.y += Math.sign(ai.lane - a.y);
    }
    if (!(ai.open > 0)) a.x += Math.max(-3, Math.min(3, Math.max(ai.lo + 30, Math.min(ai.hi - 30, a.x)) - a.x));
    if (ai.open > 0) spent(sim, a);
    else if (out) (a.act = 'idle'), (ai.cool = Math.max(ai.cool ?? 0, 30));
  },

  eagle(sim, a, _def, go) {
    const { ai } = a;
    const p = sim.p;
    if (ai.frozen > 0) {
      // Held, it cannot stay up there; and it is a moment on the ground after it has been let go.
      if (!ai.held && !(ai.post > 0)) (ai.atk = 0), sim.note(words(sim).falls);
      ai.held = 1;
      go();
      a.act = 'kneel';
      a.frame = 0;
      return;
    }
    if (ai.held) (ai.held = 0), lay(a, 36);
    const down = ai.open > 0;
    if (coming(a) || ai.calm > 0 || ai.post > 0 || ai.shove > 0 || ai.stun > 0 || ai.atk > 0 || !ai.seen) {
      const came = ai.atk > 0 && !ai.wind;
      go();
      if ((a.act as string) === 'dead') return;
      if (came && !(ai.atk > 0) && !(ai.open > 0)) lay(a, 36);
      if (ai.open > 0) spent(sim, a);
      else if (ai.post > 0) a.act = 'sit';
      else if (ai.atk > 0) [a.act, a.frame] = ['swing', ai.wind ? 0 : 1];
      else if (down) (a.act = 'idle'), (ai.cool = 46);
      return;
    }
    // Round and round, out of reach, until it has them where it wants them.
    for (const k of ['cool', 'flash', 'poise', 'slow'] as const) if (ai[k] > 0) ai[k]--;
    ai.an = (ai.an ?? (a.x > p.x ? 0 : Math.PI)) + 0.055;
    const sc = sim.scene();
    const to = [Math.max(46, Math.min(PW - 46, p.x + Math.cos(ai.an) * 88)), Math.max(sc.walkTop + 6, Math.min(footOf() - 8, p.y + Math.sin(ai.an) * 15))];
    const dx = Math.max(-3.6, Math.min(3.6, to[0] - a.x));
    a.x += dx;
    a.y += Math.max(-1.2, Math.min(1.2, to[1] - a.y));
    if (Math.abs(dx) > 0.4) a.dir = dx > 0 ? 'right' : 'left';
    a.t++;
    [a.act, a.frame] = ['walk', (a.t >> 2) & 3];
    const far = Math.abs(p.x - a.x);
    if (!(ai.cool > 0) && far > 50 && far < 118 && Math.abs(p.y - a.y) < 9 && !sc.blocked(a.x, a.y)) go();
  },

  cinderback(sim, a, _def, go) {
    const { ai } = a;
    const spat = ai.atk > 0 && ai.mv === 1;
    const chilled = ai.slow > 0 || ai.frozen > 0;
    if (chilled && !(ai.cold > 0)) (ai.cold = 90), lay(a, 40), sim.note(words(sim).cooled);
    go();
    if (a.act === 'dead' || coming(a)) return;
    if (spat && !(ai.atk > 0) && !(ai.cold > 0)) (ai.cold = 60), lay(a, 60), sim.note(words(sim).spent);
    if (ai.cold > 0) {
      if (--ai.cold === 0) tell(sim, 'relit', words(sim).relit, 60), (ai.cool = 12);
      if (!(ai.atk > 0)) spent(sim, a);
    } else if (ai.post > 0 && a.act === 'idle') a.act = 'sit';
  },
};

greatHands.own = (sim, a, def, go) => {
  if (!sim.content.frontier?.natives || !OWN[a.ref]) return go();
  OWN[a.ref](sim, a, def, go);
  a.ai.was = a.ai.atk > 0 ? 1 : 0;
};

/** What of a blow gets to one of them, as things stand. */
greatHands.gets = (sim, a, _def, dmg, skill) => {
  if (!sim.content.frontier?.natives || skill === 'lore') return dmg;
  const w = words(sim);
  if (a.ref === 'trollrock') return tell(sim, 'rock', w.rock), sim.sound('parry'), 0;
  if (a.ref === 'pike' && !(a.ai.open > 0) && !(a.act === 'swing' && a.frame > 0)) return tell(sim, 'under', w.under), 0;
  if (a.ref === 'eagle' && skill === 'blade' && !(a.ai.open > 0) && !(a.ai.frozen > 0) && !(a.ai.post > 0) && !(a.act === 'swing' && a.frame > 0)) return tell(sim, 'aloft', w.aloft), 0;
  if (a.ref === 'cinderback' && !(a.ai.cold > 0)) {
    // (What has just had the cold put on it is on its way to going dark.)
    if (skill === 'sorcery') return a.ai.slow > 0 ? dmg : (tell(sim, 'fed', w.fed), 0);
    return tell(sim, 'hot', w.hot), sim.sound('parry'), dmg * 0.3;
  }
  return dmg;
};

// ---------------------------------------------------------------------------------------------
// And what comes of them

/** One of them is dead. A troll goes on standing where it was. */
function fell(sim: Sim, kind?: unknown): void {
  const a = sim.rs.actors.find((o) => o.ref === kind && o.act === 'dead' && !(o.ai.told > 0));
  const f = sim.state.flags;
  f[`beat.${String(kind)}`] = true;
  if (!a) return;
  a.ai.told = 1;
  if (kind !== 'troll') return;
  a.t = STONE;
  // (One that has come after somebody is stone where it caught them.)
  f[`troll.${sim.state.room}`] = `${Math.round(a.x)}|${Math.round(a.y)}|${a.dir === 'right' ? 'right' : 'left'}`;
  const home = f['troll.out'];
  if (home && a.id.startsWith('dyn:')) (f[`troll.${home}`] = 'gone'), delete f['troll.out'];
}
/** The dead are cleared away when they have lain so long: what is stone is not. */
const STONE = -1e9;

/** It has been robbed, and will want to know by whom. */
function robbed(sim: Sim): void {
  if (typeof sim.state.flags[`troll.${sim.state.room}`] !== 'string') sim.state.flags['troll.out'] = sim.state.room;
}

const enterWas = greatHands.enter;
greatHands.enter = (sim) => {
  enterWas?.(sim);
  const c = sim.content;
  const at = parseWild(sim.state.room);
  if (!at || !c.frontier?.natives) return;
  const f = sim.state.flags;
  const stone = /^(\d+)\|(\d+)\|(left|right)$/.exec(String(f[`troll.${sim.state.room}`] ?? ''));
  if (stone) {
    const a = sim.placeSpawn({ id: `${sim.state.room}:stone`, kind: 'troll', x: +stone[1], y: +stone[2] }, +stone[1], +stone[2]);
    if (a) (a.act = 'dead'), (a.hp = 0), (a.t = STONE), (a.dir = stone[3] as 'left' | 'right'), (a.ai.told = 1);
  }
  const home = parseWild(String(f['troll.out'] ?? ''));
  if (!home || !dark(sim) || f.gentle || sim.room.haven || greatHands.calm?.(sim)) return;
  const far = Math.max(Math.abs(home[0] - at[0]), Math.abs(home[1] - at[1]));
  if (!far || far > 6 || !plain(c, ...at) || sim.rs.actors.some((a) => a.kind === 'enemy' && c.enemies[a.ref]?.ai !== 'prey')) return;
  sim.spawn('troll', sim.p.x < 160 ? 270 : 50, 138, Math.max(0, Math.min(6, depthOf(c, ...home) - 6)));
  const a = sim.rs.actors[sim.rs.actors.length - 1];
  if (a?.ref !== 'troll') return;
  a.ai.seen = a.ai.chase = 1;
  a.ai.calm = 50;
  sim.sign(words(sim).robbed);
};

greatHands.runs = { ...greatHands.runs, nativeFell: fell, nativeRobbed: robbed };

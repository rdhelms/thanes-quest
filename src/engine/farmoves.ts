// The hero's own ways of fighting, past a plain blow (game/data/moves.ts). Nobody teaches them, and
// nothing is chosen: each is some foe's own way of striking, and whoever has met it rightly often enough
// (with a guard, a step aside, or by only standing there) has seen how it is done. So a country is worth
// going to for what is fought with there; and somebody who has been about does not fight as they
// did when they set out.
//
// What is kept of it, in the game's flags: `move.saw.<id>` how often one has been met, `move.have.<id>`
// that it is known, `move.order` the ones that have a button, the last to be learned first, and
// `move.new` one to be told of once there is a quiet moment for it.

import { atPeace, coming, edge, hitEnemy, hostile, plural, threat, worn } from './combat';
import { trail } from './farmoveart';
import { beaten, fightOn, moveOf, shake, temperOf } from './foes';
import { bandOf, cellOf, fitFor } from './frontier';
import { greatHands } from './greats';
import { gainSkill } from './growth';
import { PW, footOf } from './scene';
import type { Sim } from './sim';
import type { ActorState, HeroMove, MovesDef } from './types';

const defOf = (sim: Sim): MovesDef | undefined => sim.content.fight?.moves;
const knows = (sim: Sim, m: HeroMove): boolean => !!sim.state.flags[`move.have.${m.id}`];
const off = (sim: Sim, a: { x: number; y: number }): number => Math.hypot(a.x - sim.p.x, (a.y - sim.p.y) * 2);
const named = (text: string, sim: Sim, a: ActorState): string => {
  const The = plural(sim.content.enemies[a.ref].name, 1).replace(/^An? /, 'The ');
  return text.replace('%a', The).replace('%n', The.replace(/^The /, 'the '));
};

/** One under way: how far on it is, where it began, and who it is for; and, on the way over to them first, for how long (`up`). */
interface Doing { m: HeroMove; t: number; x: number; y: number; to?: [number, number]; at?: string; side: 1 | -1; had: Set<string>; end?: number; up?: number; room: string }
const doing = new WeakMap<Sim, Doing>();

// ---------------------------------------------------------------------------------------------
// Learning them

/** How often each has been met rightly. Whoever had met it before anybody was counting has met it once. */
function saw(sim: Sim, m: HeroMove): number {
  const f = sim.state.flags;
  return Number(f[`move.saw.${m.id}`] ?? (m.of.some((id) => f[`did.read.${id}`]) ? 1 : 0));
}

/** Met rightly, for the `n`th time. */
function learns(sim: Sim, m: HeroMove, n: number): void {
  const d = defOf(sim)!;
  const f = sim.state.flags;
  f[`move.saw.${m.id}`] = n;
  if (n < d.times) return void (n === d.times - 1 && (f['move.seen'] = m.id));
  f[`move.have.${m.id}`] = true;
  f['move.order'] = [m.id, ...order(sim)].join(' ');
  f['move.new'] = m.id;
  delete f['move.seen'];
  sim.note(d.words.learned.replace('%s', m.name));
  sim.sound('take');
}

const ownWas = greatHands.own;
greatHands.own = (sim, a, def, go) => {
  const was = a.ai.atk > 0 ? moveOf(sim, a, def) : undefined;
  const cd = sim.p.cd;
  const before = cd.riposte;
  const m = was && defOf(sim)?.list.find((q) => q.of.includes(was.id) && !knows(sim, q));
  const n = m ? saw(sim, m) + 1 : 0;
  if (ownWas) ownWas(sim, a, def, go);
  else go();
  if (!m || a.ai.atk > 0 || sim.p.dead) return;
  // A blow turned, or that came down where nobody was, leaves the player the moment to answer it; and a show stood up to is over.
  if (was!.bluff ? a.ai.open > 0 || a.ai.cool === 34 : cd.riposte === 40 && before !== 40) learns(sim, m, n);
};

// ---------------------------------------------------------------------------------------------
// Doing them

/** Whoever could be struck at: anybody meaning harm, on their feet, in sight. */
const foes = (sim: Sim): ActorState[] => sim.rs.actors.filter((a) => hostile(sim, a) && !coming(a) && !atPeace(sim, a)).sort((a, b) => off(sim, a) - off(sim, b));
const armed = (sim: Sim): boolean => sim.content.items[sim.p.weapon ?? '']?.kind === 'weapon';
/** Is it one there is what is wanted for, in hand? */
const fits = (sim: Sim, m: HeroMove): boolean => (!m.blade || armed(sim)) && (!m.shield || !!sim.p.shield);
const girth = (sim: Sim, a: ActorState): number => sim.content.enemies[a.ref].girth ?? 0;
/** One of the great ones: whoever a story ends with, and whatever is a good deal bigger than a man. What puts those off their guard is their own affair. */
const big = (sim: Sim, a: ActorState): boolean => sim.content.enemies[a.ref].ai === 'boss' || girth(sim, a) > 0;

/** Off their guard for a while: never one of the great ones. */
function stagger(sim: Sim, a: ActorState, n: number): void {
  if (big(sim, a) || a.act === 'dead' || beaten(a)) return;
  a.ai.atk = a.ai.draw = 0;
  a.ai.open = a.ai.stun = Math.max(a.ai.stun ?? 0, n);
}
/** Thrown back across the snow. */
function thrown(sim: Sim, a: ActorState, dir: number, far: number): void {
  if (big(sim, a) || a.act === 'dead') return;
  [a.ai.shove, a.ai.shx, a.ai.shy] = [8, dir * far, 0];
}

/** So many times as hard as a plain blow; with a shield, or both boots, it is as if with a middling blade. */
function strike(sim: Sim, a: ActorState, m: HeroMove, times: number, skill = 'blade'): void {
  const p = sim.p;
  const def = sim.content.enemies[a.ref];
  const power = armed(sim) ? sim.content.items[p.weapon!].power ?? 3 : 3;
  const was = a.act;
  // Nothing done with a whole body's weight behind it is stopped by what somebody is holding up.
  if (a.ai.atk > 0 && moveOf(sim, a, def)?.turns) (a.ai.atk = 0), sim.note(defOf(sim)!.words.split);
  const opened = a.ai.open > 0 ? 1.5 + worn(sim, 'open') / 100 : 1;
  hitEnemy(sim, a, power * edge(sim) * (1 + p.skills[skill].lv / 40) * (0.85 + sim.rand() * 0.3) * times * opened * (def.undead ? 1 + worn(sim, 'dead') / 100 : 1), skill, Math.sign(a.x - p.x) * 6, 0);
  if (was !== 'dead' && a.act === 'dead' && temperOf(sim, def)?.moves.some((q) => m.of.includes(q.id))) sim.state.flags['move.back'] = true;
}

/** May the hero stand here? */
const clear = (sim: Sim, x: number, y: number): boolean => {
  const sc = sim.scene();
  return x > 12 && x < PW - 13 && y > sc.walkTop + 2 && y < footOf() - 3 && ![0, -4, 4].some((d) => sc.blocked(Math.round(x + d), Math.round(y)));
};
function step(sim: Sim, dx: number, dy: number): boolean {
  const p = sim.p;
  if (clear(sim, p.x + dx, p.y + dy)) return (p.x += dx), (p.y += dy), true;
  if (dy && clear(sim, p.x, p.y + dy)) p.y += dy;
  return false;
}
/** A step or two nearer to whoever it is for, as it is drawn back. */
function closes(sim: Sim, d: Doing, a: ActorState | undefined, stand: number, pace: number, dy = 3): void {
  if (!a) return;
  const p = sim.p;
  const dx = a.x - p.x;
  const far = Math.abs(dx) - stand - girth(sim, a) * 0.5;
  step(sim, far > 0 ? Math.sign(dx) * Math.min(pace, far) : 0, Math.max(-dy, Math.min(dy, a.y - p.y)));
  d.side = dx < 0 ? -1 : 1;
}

/** What each is, tick by tick. True once it is over. */
const DOES: Record<string, (sim: Sim, d: Doing, a: ActorState | undefined) => boolean> = {
  heavy(sim, d, a) {
    const { p } = sim;
    if (d.t < 7) return closes(sim, d, a, 18, 3), (p.frame = 0), false;
    p.frame = d.t < 9 ? 1 : 2;
    if (d.t === 7) {
      sim.sound('swing', { k: 0.7 });
      trail(sim, 'fxarc', p.x, p.y, p.dir, 6);
      const hit = foes(sim).filter((b) => (b.x - p.x) * d.side > -8 && Math.abs(b.x - p.x) < 38 + girth(sim, b) && Math.abs(b.y - p.y) <= 11 + girth(sim, b) / 8).sort((b, c) => Number(c.id === d.at) - Number(b.id === d.at))[0];
      if (!hit) sim.note(defOf(sim)!.words.missed);
      else strike(sim, hit, d.m, 2.4), stagger(sim, hit, 24), sim.impact('kill');
    }
    return d.t >= 13;
  },
  round(sim, d, a) {
    const { p } = sim;
    if (d.t < 4) return closes(sim, d, a, 22, 3), (p.frame = 0), false;
    // Right round: every way he can be facing, one after another.
    p.dir = (['right', 'down', 'left', 'up'] as const)[(d.t + (d.side < 0 ? 4 : 0)) >> 1 & 3];
    p.frame = 1;
    if (d.t === 5) sim.sound('swing', { k: 0.8 }), trail(sim, 'fxring', p.x, p.y, 'right', 8);
    if (d.t === 7) {
      const near = foes(sim).filter((b) => off(sim, b) < 48 + girth(sim, b));
      for (const b of near) strike(sim, b, d.m, 1.7), stagger(sim, b, 12), thrown(sim, b, Math.sign(b.x - p.x) || 1, 5);
      if (near.length) sim.impact('kill');
      else sim.note(defOf(sim)!.words.missed);
    }
    return d.t >= 13;
  },
  thrust(sim, d, a) {
    const { p } = sim;
    if (d.t < 5) return closes(sim, d, a, 52, 2, 4), (p.frame = 3), false;
    p.frame = d.t < 9 ? 4 : 5;
    if (d.t < 8) step(sim, d.side * 4, 0);
    if (d.t === 6) sim.sound('swing', { k: 1.25 }), trail(sim, 'fxline', p.x, p.y, p.dir, 5);
    if (d.t === 7) {
      const line = foes(sim).filter((b) => (b.x - p.x) * d.side > -6 && Math.abs(b.x - p.x) < 66 + girth(sim, b) && Math.abs(b.y - p.y) <= 10 + girth(sim, b) / 8);
      for (const b of line) {
        // On their way here, whatever they were going to do when they arrived.
        const ran = b.ai.atk > 0 && !!moveOf(sim, b, sim.content.enemies[b.ref])?.dash;
        strike(sim, b, d.m, ran ? 2.6 : 2);
        if (ran) stagger(sim, b, 32), sim.note(named(defOf(sim)!.words.halts, sim, b));
      }
      if (line.length) sim.impact('hit');
      else sim.note(defOf(sim)!.words.missed);
    }
    return d.t >= 13;
  },
  leap(sim, d, a) {
    const { p } = sim;
    if (d.t < 3) return (p.act = 'kneel'), (p.frame = 0), false;
    if (!d.to) {
      // Down beside them, on this side or the other; or as far along the way as there is anywhere to come down.
      const to = a ?? { x: p.x + d.side * 70, y: p.y };
      const by = 17 + (a ? girth(sim, a) * 0.6 : 0);
// (Somebody right in front is gone over the head of, and come down on from behind.)
      const over = a && off(sim, a) < 34 ? -1 : 1;
      const spots: [number, number][] = [[to.x - d.side * by * over, to.y + 1], [to.x + d.side * by * over, to.y + 1]];
      for (let k = 0.9; k > 0; k -= 0.1) spots.push([d.x + (to.x - d.x) * k, d.y + (to.y - d.y) * k]);
      d.to = spots.find(([x, y]) => clear(sim, x, y)) ?? [p.x, p.y];
      sim.sound('swing', { k: 0.6 });
    }
    const [from, long] = [3, 9];
    const k = Math.min(1, (d.t - from + 1) / long);
    [p.x, p.y] = [d.x + (d.to[0] - d.x) * k, d.y + (d.to[1] - d.y) * k];
    p.ai = { alt: Math.sin(Math.PI * k) * 26 };
    p.hurtT = Math.max(p.hurtT, 2);
    p.frame = k < 0.75 ? 0 : 1;
    if (d.t % 3 === 0) trail(sim, 'ghost', p.x, p.y, p.dir, 4, p.ai.alt);
    if (k < 1) return false;
    delete p.ai;
    if (d.end === undefined) {
      d.end = d.t + 4;
      const near = foes(sim).filter((b) => off(sim, b) < 32 + girth(sim, b));
      for (const b of near) strike(sim, b, d.m, b.id === d.at ? 1.6 : 0.8), stagger(sim, b, b.id === d.at ? 20 : 10);
      trail(sim, 'fxspray', p.x, p.y, p.dir, 5);
      sim.impact(near.length ? 'kill' : 'hit');
      sim.sound('fall', { vol: 0.5 });
      if (a && a.act !== 'dead') p.dir = a.x < p.x ? 'left' : 'right';
    }
    return d.t >= d.end;
  },
  run(sim, d, a) {
    const { p } = sim;
    if (d.t < 4) return (p.act = 'block'), false;
    const w = d.end !== undefined;
    if (w) return (p.act = 'block'), d.t >= d.end!;
    p.act = 'walk';
    p.frame = (d.t >> 1) & 3;
    p.hurtT = Math.max(p.hurtT, 2);
    const gone = !step(sim, d.side * 6, a && !d.had.has(a.id) ? Math.max(-1.5, Math.min(1.5, a.y - p.y)) : 0);
    if (d.t % 3 === 0) trail(sim, 'ghost', p.x, p.y, p.dir, 4);
    if (d.t % 5 === 4) trail(sim, 'fxspray', p.x, p.y, d.side < 0 ? 'right' : 'left', 5);
    trail(sim, 'fxshield', p.x + d.side * 9, p.y, p.dir, 1);
    let stop = gone || Math.abs(p.x - d.x) > 150;
    for (const b of foes(sim)) {
      if (d.had.has(b.id) || Math.abs(b.x - p.x) > 16 + girth(sim, b) || Math.abs(b.y - p.y) > 11 + girth(sim, b) / 8) continue;
      d.had.add(b.id);
      strike(sim, b, d.m, 1.1, 'block');
      stagger(sim, b, 30);
      thrown(sim, b, d.side, 7);
      sim.sound('parry');
      sim.impact('kill');
      // Something that size is where it stops.
      if (big(sim, b)) stop = true;
    }
    // (A few strides on past the last of them, and no more.)
    if (!stop && d.had.size && !foes(sim).some((b) => !d.had.has(b.id) && (b.x - p.x) * d.side > 0 && Math.abs(b.y - p.y) < 14)) stop = Math.abs(p.x - d.x) > 40;
    if (stop) (d.end = d.t + 4), trail(sim, 'fxspray', p.x, p.y, p.dir, 5);
    return false;
  },
  kick(sim, d) {
    const { p } = sim;
    p.frame = d.t < 4 ? 3 : 5;
    if (d.t === 4) {
      const w = defOf(sim)!.words;
      sim.sound('swing', { k: 1.4 });
      trail(sim, 'fxspray', p.x + d.side * 14, p.y, p.dir, 7);
      const before = foes(sim).filter((b) => (b.x - p.x) * d.side > -6 && off(sim, b) < 78 && Math.abs(b.y - p.y) < 30);
      const [see, not] = [before.filter((b) => !sim.content.enemies[b.ref].undead && !big(sim, b)), before.filter((b) => sim.content.enemies[b.ref].undead || big(sim, b))];
      for (const b of see) {
        // (They are readier for it each time.)
        b.ai.dust = (b.ai.dust ?? 0) + 1;
        stagger(sim, b, Math.round(34 / b.ai.dust));
        b.ai.post = 0;
        b.ai.seen = 1;
        shake(sim, b, 0.5);
      }
      if (see.length) sim.note(named(w.eyes, sim, see[0])), gainSkill(sim, 'block', 4);
      else sim.note(!not.length ? w.missed : big(sim, not[0]) ? w.great : w.noEyes);
    }
    return d.t >= 9;
  },
  roar(sim, d) {
    const { p } = sim;
    p.frame = 0;
    if (d.t === 4) {
      const w = defOf(sim)!.words;
      const all_ = foes(sim).filter((b) => off(sim, b) < 190);
      const live = all_.filter((b) => !sim.content.enemies[b.ref].undead && !big(sim, b));
      const fresh = live.filter((b) => !b.ai.roared);
      sim.sound('snarl', { k: 0.5 });
      sim.impact('kill');
      trail(sim, 'fxroar', p.x, p.y, 'right', 10);
      sim.note(fresh.length ? w.roars : live.length ? w.roarOld : all_.some((b) => big(sim, b)) ? w.great : w.roarDead);
      gainSkill(sim, 'speech', fresh.length ? 5 : 0.5);
      for (const b of fresh) {
        b.ai.roared = 1;
        b.ai.post = 0;
        stagger(sim, b, 14);
        shake(sim, b, 2.5);
      }
    }
    return d.t >= 11;
  },
};

/** One that everybody here has had already, and which does nothing a second time. */
const stale = (sim: Sim, m: HeroMove): boolean => {
  const near = m.id === 'roar' ? foes(sim).filter((b) => off(sim, b) < 190) : [];
  return near.length > 0 && near.every((b) => b.ai.roared);
};

/** The last one used. Once the fight is over it has a button of its own, if it had not: while one is on, nothing moves from under a thumb. */
const recent = new WeakMap<Sim, string>();
function buttoned(sim: Sim, d: MovesDef): void {
  const id = recent.get(sim);
  if (!id || fightOn(sim).length) return;
  recent.delete(sim);
  const o = order(sim);
  if (o.indexOf(id) < d.shown) return;
  o.splice(o.indexOf(id), 1);
  o.splice(d.shown - 1, 0, id);
  sim.state.flags['move.order'] = o.join(' ');
}

/** Begin one. What stands in the way of that is said. */
function begin(sim: Sim, m: HeroMove): void {
  const p = sim.p;
  const w = defOf(sim)!.words;
  const list = foes(sim);
  if (doing.has(sim)) return;
  if (m.blade && !armed(sim)) return sim.note(w.blade);
  if (m.shield && !p.shield) return sim.note(w.shield);
  // Whoever is off their guard is what a blow is for, if there is anybody in reach; or else the nearest.
  const a = list.filter((b) => off(sim, b) <= m.near + girth(sim, b)).sort((b, c) => Number(c.ai.open > 0) - Number(b.ai.open > 0))[0] ?? list[0];
  if (!a) return sim.note(w.nobody);
  // (A roar everybody has heard is only a noise, and takes no breath worth counting.)
  if (stale(sim, m)) return sim.note(w.roarOld);
  if (p.sp < m.cost) return sim.note(w.breath);
  delete p.next;
  delete p.slip;
  p.blocking = false;
  p.mdx = p.mdy = 0;
  const side = a.x < p.x ? -1 : 1;
  p.dir = side < 0 ? 'left' : 'right';
  doing.set(sim, { m, t: -1, x: p.x, y: p.y, at: a.id, side, had: new Set(), up: 0, room: sim.state.room });
  recent.set(sim, m.id);
}

/** The way over to whoever it is for, at a run, if they are not in reach of it already. True once they are; and it is called off if they get away, or the player thinks better of it. */
function goesOver(sim: Sim, d: Doing): boolean {
  const p = sim.p;
  const a = sim.rs.actors.find((b) => b.id === d.at && b.act !== 'dead' && !beaten(b));
  const off_ = (): boolean => (doing.delete(sim), delete p.slip, (p.act = 'idle'), (p.t = p.frame = 0), false);
  if (!a || p.dead || p.mdx || p.mdy || p.blocking || p.sp < d.m.cost) return off_();
  const [dx, dy] = [a.x - p.x, a.y - p.y];
  d.side = dx < 0 ? -1 : 1;
  p.dir = d.side < 0 ? 'left' : 'right';
  if (off(sim, a) <= d.m.near + girth(sim, a) && Math.abs(dy) < 30) {
    delete d.up;
    p.sp -= d.m.cost;
    return true;
  }
  if (++d.up! > RUN_UP) return sim.note(defOf(sim)!.words.far), off_();
  step(sim, Math.sign(dx) * Math.min(4, Math.abs(dx)), Math.max(-2, Math.min(2, dy)));
  p.act = 'walk';
  p.frame = (d.up! >> 1) & 3;
  p.slip = { dx: 0, dy: 0, n: 9 };
  return false;
}
/** For how many ticks somebody is run after before it is given up. */
const RUN_UP = 45;

/** How far past what this country asks somebody has to be to be told so. */
const WELL_PAST = 6;

const tickWas = greatHands.tick;
greatHands.tick = (sim) => {
  tickWas?.(sim);
  const d = defOf(sim);
  const p = sim.p;
  if (!d) return;
  const it = doing.get(sim);
  // (Whoever is somewhere else by now is not still doing it.)
  if (it && it.room !== sim.state.room) doing.delete(sim), delete p.slip, delete p.ai;
  else if (it) {
    if (it.up !== undefined && !goesOver(sim, it)) return;
    if (it.t < 0) it.x = p.x, it.y = p.y;
    it.t++;
    // (The common way of taking a step sees a blow all but over, and leaves the rest of it to this.)
    p.act = 'swing';
    const over = p.dead || DOES[it.m.id](sim, it, sim.rs.actors.find((a) => a.id === it.at && a.act !== 'dead'));
    if (['walk', 'block', 'kneel'].includes(p.act as string)) p.slip = { dx: 0, dy: 0, n: 9 };
    else delete p.slip;
    p.t = 20;
    if (over) {
      doing.delete(sim);
      delete p.slip;
      delete p.ai;
      if (!p.dead) p.act = 'idle';
      p.t = p.frame = 0;
    }
    return;
  }
  // (A game saved in the middle of a leap comes back with both feet on the ground.)
  if (p.ai) delete p.ai;
  if (sim.state.tick % 10 || p.dead) return;
  const f = sim.state.flags;
  if ((f['move.new'] || f['move.seen']) && !sim.rs.actors.some((a) => threat(sim, a))) {
    const m = d.list.find((q) => q.id === (f['move.new'] || f['move.seen']))!;
    if (f['move.new']) sim.say(`${m.got}\n\n${d.words.how.replace('%n', m.name.toUpperCase()).replace('%t', m.text).replace('%d', String(m.cost))}`);
    else sim.tip(m.seen);
    delete f['move.seen'];
    delete f['move.new'];
  }
  buttoned(sim, d);
  abroad(sim, d);
};

/** That somebody has come on far enough for the next country out, or a good way past what this one asks, is worth a word: once each. */
function abroad(sim: Sim, d: MovesDef): void {
  const f = sim.state.flags;
  const at = cellOf(sim.content, sim.state.room);
  const fit = sim.content.frontier?.marches?.fit;
  if (!at || !fit || f.gentle) return;
  const up = fit.filter((n) => n <= sim.p.level + 1).length - 1;
  if (f['move.up'] === undefined || Number(f['move.up']) > up) f['move.up'] = up;
  else if (up > Number(f['move.up'])) {
    const band = bandOf(sim.content, ...at);
    f['move.up'] = up;
    if (up > band) sim.tip(d.words.ready.replace('%s', d.words.nth[up === band + 1 ? 0 : up] ?? d.words.nth[0]), 'level');
  }
  const band = bandOf(sim.content, ...at);
  if (band > 0 && !f[`move.grown.${band}`] && sim.p.level >= fitFor(sim.content, ...at) + WELL_PAST && sim.rs.actors.filter((a) => hostile(sim, a) && !big(sim, a)).length > 1) (f[`move.grown.${band}`] = true), sim.tip(d.words.grown);
}

// ---------------------------------------------------------------------------------------------
// Asking for them

const order = (sim: Sim): string[] => String(sim.state.flags['move.order'] ?? '').split(' ').filter(Boolean);

const thrownWas = greatHands.thrown;
greatHands.thrown = (sim) => {
  const d = defOf(sim);
  const rest = thrownWas?.(sim) ?? [];
  if (!d) return rest;
  const mine = order(sim).map((id) => d.list.find((m) => m.id === id)).filter((m): m is HeroMove => !!m && fits(sim, m));
  const out = mine.slice(0, d.shown).map((m) => ({ label: `${m.name} (${stale(sim, m) ? d.words.stale : sim.p.sp < m.cost ? d.words.short : `${m.cost} breath`})`, line: m.line }));
  if (mine.length > d.shown) out.push({ label: d.words.more, line: 'another move' });
  return [...out, ...rest];
};

const moveWas = greatHands.move;
greatHands.move = (sim, typed) => {
  const d = defOf(sim);
  const l = typed.trim().toLowerCase().replace(/[.!]+$/, '').replace(/\s+/g, ' ').replace(/^i (?:want to |will |'ll )?/, '');
  const m = d?.list.find((q) => q.line === l || q.name.toLowerCase() === l || new RegExp(q.said).test(l));
  if (!d || (!m && l !== 'another move')) return !!moveWas?.(sim, typed);
  // Out of a fight those are other things: a leap over a stream, say.
  const own = !!m && (l === m.line || l === m.name.toLowerCase());
  if (!fightOn(sim).length && !(m && knows(sim, m) && foes(sim).some((a) => own || off(sim, a) < m.near))) {
    if (moveWas?.(sim, typed)) return true;
    // (But by its own name it is itself: pressed a moment too late, or tried out on nobody.)
    if (!m || m.id === 'roar' || !own) return l === 'another move';
    sim.note(knows(sim, m) ? d.words.nobody : d.words.untaught);
    return true;
  }
  if (!m) {
    const rows = order(sim).slice(d.shown).map((id) => d.list.find((q) => q.id === id)!).filter((q) => fits(sim, q));
    sim.emit({ t: 'choose', title: d.words.pick, rows: [...rows.map((q) => ({ label: `${q.name} (${q.cost} breath)`, line: q.line })), { label: d.words.back }] });
    return true;
  }
  if (!knows(sim, m)) {
    // (A plain way of saying something else, where it is not known: "roar" is only shouting.)
    if (m.id === 'roar') return false;
    sim.note(d.words.untaught);
    return true;
  }
  begin(sim, m);
  return true;
};

greatHands.sheet = (sim) => {
  const d = defOf(sim);
  if (!d) return [];
  const have = d.list.filter((m) => knows(sim, m));
  const part = d.list.filter((m) => !knows(sim, m) && saw(sim, m) > 0);
  if (!have.length && !part.length) return [d.words.head, d.words.none];
  return [d.words.head, ...have.map((m) => `  ${m.name}: ${m.text}`), ...part.map((m) => `  ${(saw(sim, m) > 1 ? d.words.part : d.words.half).replace('%s', m.name)}`)];
};

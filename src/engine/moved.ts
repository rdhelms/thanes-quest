// Games saved while the walls of the marches ran as straight as a ruler (2026-12-27 and before). The
// valley and all inside the first wall is where it was; but further out the passes have shifted,
// and a camp somebody had made an outpost of may have a wall through it. What the player had done
// out there comes with them: a pass they opened is open where it is now, and an outpost they built
// is at the nearest camp that will do. The same again for games saved while there were camps next door
// to camps (before 2026-12-29), but the passes, which have stayed where they were. (flags: `lie`, once
// it has been seen to: 1 the first time, 2 both.)

import { bandOf, parseWild, wildId } from './frontier';
import { greatAt, greatHands } from './greats';
import { huntAt, shelterAt } from './jobs';
import { passesMoved } from './marches';
import { siteAt } from './outposts';
import type { Sim } from './sim';
import { planUnder, towerPlan } from './vaults';

type Cell = [number, number];
/** The nearest cell to one that will do, in the country it is in if there is one there. */
function nearest(sim: Sim, [X, Y]: Cell, ok: (x: number, y: number) => boolean): Cell | null {
  const band = bandOf(sim.content, X, Y);
  let best: Cell | null = null;
  let cost = Infinity;
  for (let y = Y - 14; y <= Y + 14; y++)
    for (let x = X - 14; x <= X + 14; x++) {
      const d = Math.hypot(x - X, y - Y) + (bandOf(sim.content, x, y) === band ? 0 : 6);
      if (d < cost && ok(x, y)) [best, cost] = [[x, y], d];
    }
  return best;
}

/** What is known of a place and not of what the player made of it: that stays where it is. */
const OF_THE_PLACE = /^(?:seen|spy|far|great|told|hunt|haul)\./;

/** All that the flags have about each of these places, had about the one it has gone to; and where the player has been sent, if it was there. */
function carry(sim: Sim, to: Map<string, string>, ours: (flag: string) => boolean): void {
  const f = sim.state.flags;
  const put: [string, (typeof f)[string]][] = [];
  for (const [k, v] of Object.entries(f)) {
    const id = /\b(wild_-?\d+_-?\d+)(?=\.|$)/.exec(k)?.[1];
    const next = id && to.get(id);
    if (!id && typeof v === 'string' && to.has(v) && /^(?:goal|goal\..*|home\.at)$/.test(k)) f[k] = to.get(v)!;
    if (!next || !ours(k)) continue;
    delete f[k];
    put.push([k.replace(id, next), v]);
  }
  for (const [k, v] of put) f[k] = v;
}

/**
 * Under the towers of the four far countries there was once the same undercroft as under any other
 * (before 2026-12-28). Whatever was done in one of those was done somewhere that is not there now:
 * what is under them is all still to be found. (flags: `under`, once it has been seen to.)
 */
function dugAnew(sim: Sim): void {
  const { flags: f, rooms } = sim.state;
  if (f.under) return;
  f.under = 1;
  const anew = (id: string): boolean => {
    const at = /^vault_(-?\d+)_(-?\d+)(?=[._]|$)/.exec(id);
    return !!at && !!planUnder(sim.content, Number(at[1]), Number(at[2]))?.def.land;
  };
  for (const k of Object.keys(f)) if (anew(k)) delete f[k];
  for (const id of Object.keys(rooms)) if (id !== sim.state.room && anew(id)) delete rooms[id];
}

/**
 * And over those there stood a tower, with a vault of coffins under it (until later that day), where there
 * is now a way down of the country's own: what is in the first room of it is still to be found. What the
 * player put down there is there. (flags: `mouth`, once it has been seen to.)
 */
function mouthed(sim: Sim): void {
  const { flags: f, rooms, room } = sim.state;
  if (f.mouth) return;
  f.mouth = 1;
  const anew = (id: string): boolean => {
    const at = /\bcrypt_(-?\d+)_(-?\d+)(?=[.]|$)/.exec(id);
    return !!at && !!towerPlan(sim.content, Number(at[1]), Number(at[2]))?.def.land;
  };
  for (const k of Object.keys(f)) if (anew(k)) delete f[k];
  for (const id of Object.keys(rooms)) {
    if (!anew(id)) continue;
    const { ground } = rooms[id];
    delete rooms[id];
    if (ground?.length) sim.roomState(id).ground = ground;
  }
  // Somebody who was standing in one of them has just come in.
  if (anew(room)) sim.enterRoom(room, 160, 146);
}

greatHands.moved = (sim) => {
  const { flags: f, rooms } = sim.state;
  dugAnew(sim);
  mouthed(sim);
  if (f.lie === 2) return;
  const straight = !f.lie;
  f.lie = 2;
  const c = sim.content;
  if (!c.frontier?.marches) return;
  let told = false;

  // The passes: open is open.
  const passes = new Map((straight ? passesMoved(c) : []).filter(([a, b]) => String(a) !== String(b)).map(([a, b]) => [wildId(...a), wildId(...b)]));
  told ||= [...passes.keys()].some((id) => f[`pass.${id}`]);
  carry(sim, passes, (k) => /^(?:pass|fell|toll)\./.test(k));

  // The outposts. A fort that is a fort no longer had walls to it, and has them where it goes.
  const posts = new Map<string, string>();
  const held = new Set(Object.keys(f).flatMap((k) => /^post\.(wild_[^.]+)$/.exec(k)?.[1] ?? []));
  for (const id of held) {
    const at = parseWild(id)!;
    const wasFort = !!f[`fort.${id}`];
    if (siteAt(c, ...at) && (!wasFort || greatAt(c, ...at)?.def.held)) continue;
    const to = nearest(sim, at, (x, y) => siteAt(c, x, y) && !greatAt(c, x, y) && !held.has(wildId(x, y)) && ![...posts.values()].includes(wildId(x, y)));
    if (!to) continue;
    posts.set(id, wildId(...to));
    delete f[`fort.${id}`];
    if (wasFort) f[`post.${id}.wall`] = 2;
  }
  told ||= posts.size > 0;
  carry(sim, posts, (k) => !OF_THE_PLACE.test(k));
  for (const [a, b] of posts) {
    f[`seen.${b}`] = true;
    // What was put down in the yard, or in the house, is there too.
    for (const id of Object.keys(rooms)) {
      if (!id.endsWith(a.slice(4)) || !rooms[id].ground?.length) continue;
      const over = sim.roomState(id.slice(0, -a.slice(4).length) + b.slice(4));
      over.ground = [...(over.ground ?? []), ...rooms[id].ground!.splice(0)];
    }
  }

  // A load that was out is for the shelter that stands nearest to where it was going.
  for (const k of ['haul.from', 'haul.to']) {
    const at = typeof f[k] === 'string' ? parseWild(String(f[k])) : null;
    if (!at || shelterAt(c, ...at)) continue;
    const to = nearest(sim, at, (x, y) => !!shelterAt(c, x, y) && wildId(x, y) !== f['haul.from'] && wildId(x, y) !== f['haul.to']);
    if (to) f[k] = wildId(...to);
  }
  if (f['haul.to'] && f['goal.haul']) f['goal.haul'] = f['haul.to'];
  // And a beast whose tracks were being followed has gone, if it has no den there now.
  for (const k of Object.keys(f)) {
    const id = /^hunt\.(wild_[^.]+)$/.exec(k)?.[1];
    if (!id || f[k] === 3 || huntAt(c, ...parseWild(id)!)?.hunt.id === id) continue;
    for (const q of Object.keys(f)) if (q === k || q.startsWith(`${k}.`) || q === `goal.${k}`) delete f[q];
    if (f.tracking === id) f.tracking = false;
  }
  if (told) sim.note(c.frontier!.posts!.words.moved);
};

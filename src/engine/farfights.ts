// The far countries' own robbers and wolves (game/data/marauders.ts): who they are, how each comes at
// somebody. Wherever a common one would stand past the first wall, one of the country's own stands in
// its place; and of two things about them that are not only a matter of their blows, this has the doing.

import { beaten, moveOf } from './foes';
import { ofLand } from './farkind';
import { greatHands } from './greats';
import type { Sim } from './sim';
import type { ActorState, EnemyDef } from './types';

const roomWas = greatHands.room;
greatHands.room = (c, X, Y, was) => {
  const def = roomWas?.(c, X, Y, was) ?? was;
  if (!def.spawns?.some((s) => ofLand(c, X, Y, s.kind) !== s.kind)) return def;
  const spawns = def.spawns.map((s) => ({ ...s, kind: ofLand(c, X, Y, s.kind) }));
  // Timber wolves take turns, and it takes three to do it properly.
  const pack = spawns.filter((s) => s.kind === 'tallwolf');
  if (pack.length === 2) spawns.push({ ...pack[1], id: `${pack[1].id}+`, x: Math.max(30, Math.min(290, pack[0].x + (pack[0].x - pack[1].x) * 1.2)), y: pack[1].y });
  return { ...def, spawns };
};

// ---------------------------------------------------------------------------------------------
// What is odd about them

/** A timber wolf's leap is over, however it went: the next of them is already gathering itself. Two, one after the other, and then there is time to breathe. */
function nextLeaps(sim: Sim, a: ActorState): void {
  if (a.ai.turn > 0) return void (a.ai.turn = 0);
  const mate = sim.rs.actors.find((b) => b !== a && b.ref === a.ref && b.act !== 'dead' && !beaten(b) && b.ai.seen > 0 && !(b.ai.atk > 0) && !(b.ai.stun > 0) && !(b.ai.frozen > 0) && !(b.ai.post > 0));
  if (!mate) return;
  mate.ai.plan = sim.content.fight!.tempers.timberwolf.moves.findIndex((m) => m.id === 'leap');
  // (It had half made up its mind already: it is quicker about it than the first was.)
  [mate.ai.turn, mate.ai.next, mate.ai.cool, mate.ai.room] = [1, 1, 0, 0];
}

const ownWas = greatHands.own;
greatHands.own = (sim, a, def: EnemyDef, go) => {
  if (!def.kin) return ownWas ? ownWas(sim, a, def, go) : go();
  const leaping = def.temper === 'timberwolf' && a.ai.atk > 0 && moveOf(sim, a, def)?.id === 'leap';
  go();
  if (leaping && !(a.ai.atk > 0)) nextLeaps(sim, a);
  // A bow out here is quicker on the string.
  if (def.ai === 'archer' && a.ai.cool > 0 && sim.state.tick % 3 === 0) a.ai.cool--;
};

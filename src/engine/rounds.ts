// A place in the far country that is shut on one side, and what is said of the way round it: which of the
// ways across it do come, before long, to what is on the far side; and where there is none close by,
// which way the nearest way through the wall lies. (Fetched with what is under the ground: until it has
// come, frontier.ts goes by what is next door.)

import { alongTo, bearing, cellOf, edgeOf, handAt, parseWild, roomOf, STEP, waysThrough, wildId } from './frontier';
import { greatHands } from './greats';

/** How many screens round is still "round", and not a journey. */
const ROUND = 7;

/**
 * (Not whichever ways only seem to go round: a wall that turns a corner has a place on the inside of it
 * which is open to neither, and to go by what is next door sends whoever asks from one side of the
 * corner to the other and back.)
 */
greatHands.round = (c, room, side, across) => {
  const at = cellOf(c, room);
  // (Indoors, and wherever else is on no grid.)
  if (!at) return null;
  const exits = roomOf(c, room)!.exits!;
  const [ox, oy] = [at[0] + STEP[side][0], at[1] + STEP[side][1]];
  const over = handAt(c, ox, oy) ?? wildId(ox, oy);
  return across.filter((s) => {
    const seen = new Set([room, exits[s]!]);
    let edge = [exits[s]!];
    for (let n = 1; n < ROUND && edge.length; n++) {
      const next: string[] = [];
      for (const id of edge)
        for (const to of Object.values(roomOf(c, id)?.exits ?? {})) {
          if (to === over) return true;
          if (to && !seen.has(to)) seen.add(to), next.push(to);
        }
      edge = next;
    }
    return false;
  });
};

greatHands.through = (c, room, side) => {
  const at = parseWild(room);
  if (!at || edgeOf(c, at[0], at[1], side) === 'open') return null;
  const t = waysThrough(c, at[0], at[1], side)[0];
  const [dx, dy] = t ? [t.at[0] - at[0], t.at[1] - at[1]] : [0, 0];
  return t && (dx || dy) ? alongTo(t.far, bearing(dx, dy)) : null;
};

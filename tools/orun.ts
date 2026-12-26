// QA: what ORUN shows at a place where people have been. The word lays open how a thing was made and
// who has gone by, and it is learned at the far end of the story; so everywhere that was built, or
// lived in, or marked with a stone, has something true to give it, and never the stock line.
//
//   npm run qa -- orun      (VERBOSE=1 prints what each place shows)

import { command } from '../src/engine/commands';
import { cellOf, kindAt, parseWild, roomOf, wildId } from '../src/engine/frontier';
import type { Scene } from '../src/engine/scene';
import { Sim } from '../src/engine/sim';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';

const scenes = new Map<string, Scene>();
const BARE = content.words.orun.bare!;
/** What somebody made, drawn in a picture. */
const MADE = /^(?:cairn|menhir|stone|dolmen|tower|ruin|wall|hut|house|cabin|turfhouse|steading|barn|tent|post|signpost|fence|bridge|shrine|arch|pillar|ruinwall|campfire|longhouse|well|gate|mound|barrow)/;

/** What is said to ORUN in a room, with the winter on or over. */
export function orunAt(id: string, flags: Record<string, unknown> = {}): string {
  const sim = new Sim(content, { behaviours, scenes });
  Object.assign(sim.state.flags, { 'hearth.lit': true }, flags);
  sim.teach('word:orun');
  sim.state.tick = 9600 * 20 + 3000;
  sim.enterRoom(id, 160, 145);
  sim.drain();
  // (Whoever is about is somebody else's business.)
  sim.rs.actors = sim.rs.actors.filter((a) => a.kind === 'npc');
  command(sim, 'orun');
  return sim.drain().flatMap((e) => (e.t === 'say' ? [e.text] : [])).join(' ');
}

/** Every place with something made in it that has only the stock line for ORUN. */
export function orunCheck(reach = 11): { places: number; bare: string[]; said: Map<string, string> } {
  const said = new Map<string, string>();
  const places = Object.keys(content.rooms);
  for (let y = -9; y <= reach; y++) for (let x = -reach; x <= reach; x++) {
    const id = wildId(x, y);
    const room = roomOf(content, id);
    if (!room || !room.scene.props?.some((p) => MADE.test(p.t))) continue;
    places.push(id);
  }
  for (const id of places) said.set(id, orunAt(id));
  const bare = [...said].filter(([, t]) => !t || t.includes(BARE)).map(([id]) => {
    const at = parseWild(id) && cellOf(content, id);
    const room = roomOf(content, id)!;
    return `${id} ${room.name}${at ? ` (${kindAt(content, at[0], at[1])}: ${[...new Set(room.scene.props!.filter((p) => MADE.test(p.t)).map((p) => p.t))].join(', ')})` : ''}`;
  });
  return { places: places.length, bare, said };
}

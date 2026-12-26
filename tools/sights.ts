// Every far sight, walked toward. Whatever is drawn or told of on the skyline is a promise: that it can
// be got to by a way the game shows, or, where it cannot, that whoever tries is told why.
//
//   npm run qa -- sights
//
// From every place a landmark or a town can be seen from, GO TO it is typed, as often as it takes: it
// has to be reached, and nobody is to be turned back without a reason. A side of a place out of doors
// that has no way out of it has to say why, too, to whoever walks at it.

import { parseWild, roomOf } from '../src/engine/frontier';
import { Sim } from '../src/engine/sim';
import type { ThingDef } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { Player } from './player';

type Side = 'n' | 's' | 'e' | 'w';
const SIDES: Side[] = ['n', 's', 'e', 'w'];
const WORD: Record<Side, string> = { n: 'north', s: 'south', e: 'east', w: 'west' };

/** The country as somebody has it who has nothing left to stop them: the gate open and the winter over. */
const OPEN = { 'hearth.lit': true, 'quest:hearth': 5, 'quest:north': 9, 'gate.open': true, 'gate.relieved': true, 'winter.broken': true, 'winter.tick': -90000, 'hollow.left': true, 'home.walked': true, 'thaw.home': true, 'home.done': true, gentle: true };

/** Every place out of doors that can be walked to from Hollowmere, and how far each is from the one asked for. */
function steps(to: string): Map<string, number> {
  const far = new Map([[to, 0]]);
  for (const id of far.keys()) {
    if (far.get(id)! > 40) break;
    for (const next of Object.values(roomOf(content, id)?.exits ?? {})) if (next && !far.has(next) && roomOf(content, next)?.exits && Object.values(roomOf(content, next)!.exits!).includes(id)) far.set(next, far.get(id)! + 1);
  }
  return far;
}

/** `most`: as many walks as this, and no more, for a test that has not all day. */
export function sightsCheck(out: (line: string) => void = () => {}, most = Infinity): { seen: number; shut: number; bad: string[] } {
  const bad: string[] = [];
  const ways = new Map<string, Map<string, number>>();
  const reached = steps('village');
  const places = [...reached.keys()].filter((id) => roomOf(content, id)!.scene.kind === 'outdoor' && Math.max(...(parseWild(id) ?? content.frontier!.grid[id] ?? [0, 0]).map(Math.abs)) <= 16);
  const sim = new Sim(content, { behaviours });
  Object.assign(sim.state.flags, OPEN);
  let seen = 0;
  let shut = 0;
  for (const id of places) {
    const r = roomOf(content, id)!;
    for (const side of SIDES) {
      if (r.exits?.[side]) continue;
      shut++;
      for (const held of [true, false]) {
        Object.assign(sim.state.flags, { 'winter.broken': !held });
        sim.state.room = id;
        if (sim.noWay(side).startsWith(content.text.noWay.replace('%s', WORD[side]))  && !sim.noWay(side).startsWith(content.text.noWayRock.replace('%s', WORD[side]))) {
          bad.push(`${id}: walking ${WORD[side]}${held ? ' in the winter' : ''} is refused, and no reason given: ${sim.noWay(side)}`);
          break;
        }
      }
    }
    // What is drawn far off has to answer to a name, and lead somewhere.
    const props = [...r.scene.props, ...(r.scene.when ?? []).flatMap((w) => w.props ?? [])].filter((p) => p.t === 'far' || p.t === 'town');
    const sights = (r.things ?? []).filter((t): t is ThingDef & { sight: string } => !!t.sight);
    // (Smoke from a roof close by is what is meant by "the smoke", and Hollowmere has a name of its own.)
    const near = props.every((p) => p.v?.startsWith('smoke')) && r.things?.some((t) => t.nouns.includes('smoke'));
    if (props.length && !sights.length && !near) bad.push(`${id}: ${props.map((p) => p.v ?? p.t).join(', ')} on the skyline, and nothing to call it by`);
    for (const t of sights) {
      seen++;
      if (!ways.has(t.sight)) ways.set(t.sight, steps(t.sight));
      const n = ways.get(t.sight)!.get(id);
      if (n === undefined) bad.push(`${id}: there is no way to ${t.sight}, which can be seen from there`);
    }
  }
  // And on foot, by the words a player would use, from one place of each distance.
  const tried = new Set<string>();
  for (const id of places) {
    const r = roomOf(content, id)!;
    for (const t of (r.things ?? []).filter((x) => x.sight)) {
      const n = ways.get(t.sight!)?.get(id);
      if (n === undefined || tried.size >= most || tried.has(`${t.sight} ${n}`)) continue;
      tried.add(`${t.sight} ${n}`);
      const p = new Player();
      const from = new Sim(content, { behaviours });
      Object.assign(from.state.flags, OPEN);
      p.load(from.state);
      p.sim.enterRoom(id, 160, 150);
      p.shell.modals = [];
      let last = '';
      const word = t.nouns[0] === 'deadtree' ? 'dead tree' : t.nouns[0] === 'lastwall' ? 'last wall' : t.nouns[0] === 'village' ? 'town' : t.nouns[0];
      for (let k = 0; k < 2 * n + 6 && p.sim.state.room !== t.sight; k++) {
        p.sim.p.hp = p.sim.p.maxHp;
        p.sim.rs.actors = p.sim.rs.actors.filter((a) => a.kind !== 'enemy');
        last = p.do(`go to the ${word}`).said.join(' / ') || last;
        if (p.shell.modal) p.shell.modals = [];
      }
      if (p.sim.state.room !== t.sight) bad.push(`${id}: GO TO THE ${word.toUpperCase()} (${t.sight}, ${n} off) ends at ${p.sim.state.room}: ${last.slice(0, 160)}`);
    }
  }
  out(`${places.length} places out of doors: ${seen} far sights, ${tried.size} walked to, and ${shut} shut sides tried; ${bad.length} wrong.`);
  for (const b of bad) out(b);
  return { seen, shut, bad };
}

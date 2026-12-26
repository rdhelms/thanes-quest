// What is not to be seen every day out in the country: the green light of a hard clear night, a
// great herd going by, and the land coming back out of a storm. Each keeps to its own weather, hour
// and ground, and is there for anybody who happens to be, whether or not they are playing with the
// picture: the picture (render.ts), LOOK and a note in passing all ask here.

import { kindAt } from './frontier';
import { practiseOnce } from './growth';
import { heightAt, inLand } from './land';
import { mix } from './noise';
import { sightline } from './outlook';
import { DAY_LENGTH, type Sim } from './sim';
import { thawAt } from './thaw';
import { skyHere, skylineLost } from './weather';

/** Is this one of the nights when the sky is lit? About one in five. */
export const auroraNight = (day: number): boolean => mix(day, 190) / 4294967296 < 0.21;
export const dayOf = (tick: number): number => Math.floor((tick + DAY_LENGTH * 0.12) / DAY_LENGTH);

/** Is the light up over this place now: a clear night, and one of those nights? */
export function auroraUp(sim: Sim): boolean {
  if (sim.room.scene.kind !== 'outdoor' || !auroraNight(dayOf(sim.state.tick)) || sim.daylight() > 0.25 || !sim.content.land) return false;
  const sky = skyHere(sim);
  return !sky || !sim.content.weather?.kinds[sky].cloud;
}

/** How long a great herd takes to go by, how many there are in it, and how far apart they walk in the picture. */
const PASSING = 1600;
export const HERD = 44;
export const GAP = 7;

/** Where the head of a great herd going by to the north is, across the picture, and which way it goes; nothing where there is none. */
export function herdPassing(sim: Sim): { x: number; way: 1 | -1 } | null {
  const c = sim.content;
  const at = inLand(c, sim.state.room);
  if (!at || sim.daylight() < 0.9 || skylineLost(sim)) return null;
  const [X, Y] = at;
  const slot = Math.floor(sim.state.tick / PASSING);
  if (mix(slot, X, Y, 6203) % 100 >= 6) return null;
  // Over open ground next to this, that can be seen.
  if (!['open', 'mere', 'deadwood'].includes(kindAt(c, X, Y - 1) ?? '') || !sightline(c, X, Y, 'n').seen.includes(1) || heightAt(c, X, Y - 1) < heightAt(c, X, Y) - 1) return null;
  const way = mix(slot, X, Y, 6211) % 2 ? 1 : -1;
  const gone = ((sim.state.tick % PASSING) / PASSING) * (320 + HERD * GAP);
  return { x: way > 0 ? gone : 320 - gone, way };
}
/** Is any of it in the picture yet, or still? */
function herdSeen(sim: Sim): boolean {
  const h = herdPassing(sim);
  if (!h) return false;
  const head = h.way > 0 ? h.x : 320 - h.x;
  return head > 30 && head - HERD * GAP < 290;
}

/** LOOK's part for any of it. */
export function rareAbout(sim: Sim): string {
  const w = sim.content.land?.words.say;
  if (!w || !inLand(sim.content, sim.state.room)) return '';
  return [auroraUp(sim) ? (thawAt(sim) ? w.auroraThaw : w.aurora) : '', herdSeen(sim) ? w.herd : ''].filter(Boolean).join(' ');
}

/** What is typed about a herd going by a ridge off, where there is no deer nearer to be meant by it. */
export function rareLine(sim: Sim, line: string): string | null {
  const w = sim.content.land?.words.say;
  if (w && auroraUp(sim) && /^(?:look|watch|see|gaze|stare|x|examine|admire)\b.*\b(?:lights?|aurora)$/i.test(line.trim()) && !/\b(?:my|torch|lamp|fire)\b/i.test(line)) return sim.say(rareAbout(sim)), null;
  const said = /^(\w+)\b.*\b(?:herd|deer|stags?|hinds?|reindeer)\b/i.exec(line.trim());
  if (!w || !said || !herdSeen(sim) || sim.rs.actors.some((a) => a.ref === 'deer')) return line;
  if (/^(?:look|watch|see|gaze|stare|x|examine|study|count|listen|admire)$/i.test(said[1])) sim.say(w.herdLook);
  else if (/^(?:follow|chase|go|walk|run|shoot|hunt|kill|attack|catch|track|stalk|approach|fire|aim)$/i.test(said[1])) sim.say(w.herdFar);
  else return line;
  return null;
}

/** Each tick, out in the country: the first sight of any of it is said in passing. */
export function rareTick(sim: Sim): void {
  if (sim.state.tick % 10 || !sim.content.land) return;
  const at = inLand(sim.content, sim.state.room);
  if (!at) return;
  const w = sim.content.land.words.say;
  const f = sim.state.flags;
  const day = dayOf(sim.state.tick);
  if (auroraUp(sim) && f['aurora.day'] !== day) {
    sim.note(f['aurora.day'] === undefined ? w.auroraFirst : thawAt(sim) ? w.auroraThaw : w.aurora);
    f['aurora.day'] = day;
    practiseOnce(sim, 'sight.aurora', 'lore', 15);
  }
  const slot = Math.floor(sim.state.tick / PASSING);
  if (herdSeen(sim) && f['herd.slot'] !== slot) {
    sim.note(f['herd.slot'] === undefined ? w.herdFirst : w.herd);
    f['herd.slot'] = slot;
    practiseOnce(sim, 'sight.herd', 'tracking', 15);
  }
}

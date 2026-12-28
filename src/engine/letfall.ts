// What is carried, let fall or let fly: the pack put down before there is any fight for it, or taken up
// again whole, in one go (let fall in the middle of a fight, it is foes.ts); and ice, thrown. Fetched with what is under the ground (src/game/under.ts).

import { hitEnemy, hostile } from './combat';
import { dropPack, fightOn, fill, off, words } from './foes';
import { roomOf } from './frontier';
import { greatHands } from './greats';
import type { Sim } from './sim';

/** Ice, thrown at something with a fire in it. */
function throwIce(sim: Sim): void {
  const w = words(sim).ice;
  if (!((sim.p.inv.rimeice ?? 0) > 0)) return sim.note(w.none);
  const foe = fightOn(sim).sort((a, b) => off(sim, a) - off(sim, b))[0];
  const def = sim.content.enemies[foe.ref];
  sim.lose('rimeice');
  sim.sound('break.ice');
  const hot = !!def.hot;
  sim.note(fill(hot ? w.hot : w.cold, def));
  // (It is a shock to it the first time.)
  const first = hot && !(foe.ai.iced > 0);
  hitEnemy(sim, foe, first ? 22 : hot ? 12 : 7, 'archery');
  if (first && hostile(sim, foe)) [foe.ai.atk, foe.ai.open, foe.ai.stun, foe.ai.iced] = [0, 40, 40, 1];
}

const ICE = /^(?:throw|toss|hurl|fling|chuck|lob) (?:the |my |a |some )?(?:blade of |lump of |piece of )?(?:rime[- ]?ice|ice|icicle)(?: .*)?$/;

const MY_PACK = '(?:my|your) (?:own )?(?:pack|bag|load|things|stuff|gear|goods|belongings)';
const THE_LOT = '(?:it )?all(?: of (?:it|them|this|that))?|everything|(?:all )?(?:the|this|that) (?:lot|stuff)|them all';
const UP_AGAIN = '(?: (?:back|up|again|here|now|from (?:the|off the) ground|off the ground))*';
const TAKE_UP = new RegExp(`^(?:take|get|grab|collect|gather|pick|fetch|shoulder|lift|carry|put)(?: up| back| on)* (?:(?:all )?(?:of )?(${MY_PACK})|((?:the )?(?:pack|bag))|${THE_LOT})(?: (?:back )?on)?${UP_AGAIN}$`);

/** The pack put down before there is any fight for it, or taken up again with all that was in it. */
function packLine(sim: Sim, line: string, afoot: boolean): boolean {
  const l = line.trim().toLowerCase().replace(/[?.!]+$/, '').replace(/\s+/g, ' ');
  // (One that has a name of its own, and is carried, is what "the pack" means, and has its own answer.)
  const named = Object.keys(sim.p.inv).some((id) => sim.p.inv[id] > 0 && sim.content.items[id]?.nouns.includes('pack'));
  const down = /^(?:drop|throw down|throw off|put down|set down|take off|leave|lose|dump) (?:(my|your)|the )? ?(?:pack|bag|load)$/.exec(l);
  if (down && (down[1] || !named)) return dropPack(sim), true;
  if (ICE.test(l) && fightOn(sim).length) return throwIce(sim), true;
  const up = TAKE_UP.exec(l);
  if (!up) return false;
  const lies = [...(sim.rs.ground ?? [])].filter((g) => g.n > 0);
  const at = sim.state.flags['pack.at'];
  // ("The pack" is the player's own wherever that lies, and may otherwise be somebody else's, if one is to be seen.)
  if (up[2] && at !== sim.state.room && sim.things().some((t) => t.nouns.includes('pack'))) return false;
  if (!lies.length) {
    if (!up[1] && !up[2]) return false;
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

greatHands.pack = packLine;

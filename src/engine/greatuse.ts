// What is done about the great landmarks and the countries they stand in: seeing one from a long way
// off, going up to it, and having whatever is to be had there. (greats.ts says where they stand, and
// greatart.ts draws them. This comes with the rest of what is only wanted out past the wall.)

import { practiseOnce } from './growth';
import { threat } from './combat';
import { warm } from './cold';
import { bandOf, countryAt, parseWild, roomOf, toward, wildId } from './frontier';
import { greatAt, greatHands, greatSpot, greatsNear, type Great } from './greats';
import { isTop } from './land';
import { overlook } from './outlook';
import { mix } from './noise';
import { all } from './rules';
import type { Sim } from './sim';
import { thawAt } from './thaw';
import { skylineLost } from './weather';

/** From how far off one is made out by somebody walking by; and by somebody up another, or up a hill. */
const [BY, UP] = [3, 14];

const known = (sim: Sim, g: Great): boolean => !!sim.state.flags[`seen.${wildId(g.X, g.Y)}`];
const the = (name: string): string => name.replace(/^The /, 'the ');
/** "to the north-east", "a long way south". */
const way = (g: Great, X: number, Y: number): string => toward(g.X - X, g.Y - Y).replace(/^just /, 'just to the ').replace(/^(?=north|south|east|west)/, 'to the ');
/** By its name to somebody who has been to it, and otherwise by the look of it. */
const called = (sim: Sim, g: Great): string => (known(sim, g) ? the(g.name) : g.def.far);
const capital = (s: string): string => s[0].toUpperCase() + s.slice(1);

/** The landmarks to be made out from a cell: near by, or from high up. */
function madeOut(sim: Sim, X: number, Y: number, reach: number): Great[] {
  if (skylineLost(sim) || sim.daylight() < 0.35) return [];
  return greatsNear(sim.content, X, Y, reach).filter((g) => (g.X !== X || g.Y !== Y) && Math.abs(bandOf(sim.content, g.X, g.Y) - bandOf(sim.content, X, Y)) <= (reach > BY ? 1 : 0));
}

/** On coming into a place: a country new to the hero is named, and a landmark not seen before is seen. */
greatHands.enter = (sim) => {
  const at = parseWild(sim.state.room);
  if (!at) return;
  const f = sim.state.flags;
  const land = countryAt(sim.content, ...at);
  if (land && !f[`land.${land.look}`]) (f[`land.${land.look}`] = true), sim.note(land.into);
  const next = madeOut(sim, ...at, BY).find((g) => !f[`far.${wildId(g.X, g.Y)}`] && !known(sim, g));
  if (!next) return;
  f[`far.${wildId(next.X, next.Y)}`] = true;
  sim.note(`${capital(way(next, ...at))} you can see ${next.def.far}.`);
};

/** LOOK's mention of the nearest of them, if one is near enough to walk to. */
greatHands.about = (sim) => {
  const at = parseWild(sim.state.room);
  const g = at && madeOut(sim, ...at, BY)[0];
  return g ? `${capital(way(g, ...at))} ${known(sim, g) ? `is ${the(g.name)}` : `you can see ${g.def.far}`}.` : '';
};

/** What of them is seen from high up, and put on the map. */
greatHands.spy = (sim, X, Y) => {
  const seen = madeOut(sim, X, Y, UP);
  for (const g of seen) sim.state.flags[`far.${wildId(g.X, g.Y)}`] = true;
  const told = seen.slice(0, 3).map((g) => `${way(g, X, Y)}, ${called(sim, g)}`);
  return told.length ? `And further off: ${told.join('; ')}.` : '';
};

/** Something said to the landmark here, or done about it. True if it was answered. */
greatHands.line = (sim, line, afoot) => {
  const at = parseWild(sim.state.room);
  const g = at && greatAt(sim.content, ...at);
  if (!g) return false;
  const said = line.toLowerCase().replace(/[.!?]+\s*$/, '').trim();
  const use = g.def.use;
  if (!new RegExp(use.on).test(said)) {
    // (Where it stands on a height, the top of the hill is another matter.)
    const more = isTop(sim.content, ...at) && /\b(?:top|hill|summit|ridge)\b/.test(said) ? undefined : g.def.more?.find((m) => new RegExp(m.on).test(said));
    return !!more && (sim.say(more.say), true);
  }
  const [x, y] = greatSpot(g);
  if (sim.rs.actors.some((a) => threat(sim, a)) || (g.def.held && !sim.state.flags[`fort.${sim.state.room}`])) return sim.say(sim.content.land!.words.say.foes), true;
  if (!sim.within(x, y + 10, use.d ?? 56)) {
    if (!afoot) return sim.say('You are not close enough.'), true;
    return sim.approach({ x: x < 160 ? x + 14 : x - 14, y: y + 12, d: (use.d ?? 56) - 12 }, line), true;
  }
  have(sim, g);
  return true;
};

/** Have whatever is to be had here: or, of a fort, in the strongroom of it (forts.ts), where it is told in other words, and there may be no silver. */
export function have(sim: Sim, g: Great, id = sim.state.room, say?: string, silvered = true): void {
  const c = sim.content;
  const { use } = g.def;
  const f = sim.state.flags;
  const p = sim.p;
  const key = `great.${id}`;
  if (use.view) {
    if (skylineLost(sim)) return sim.say(c.land!.words.say.fog);
    if (sim.daylight() < 0.35) return sim.say(use.after!);
  }
  if (use.every ? Number(f[key] ?? 0) > sim.state.tick : !use.view && f[key]) return sim.say(use.after!);
  if (use.time) sim.passTime(use.time);
  const first = f[key] === undefined;
  f[key] = use.every ? sim.state.tick + use.every : true;
  const out = [say ?? use.say];
  if (use.view) {
    f[`spy.${id}`] = use.view;
    out.push(greatHands.spy!(sim, g.X, g.Y), sim.content.land!.words.say.marked);
  }
  if (use.mends) (p.hp = p.maxHp), (p.mp = p.maxMp);
  if (use.warms) warm(sim, use.warms);
  // (What has been drunk or bathed in lasts as long as the longest of it.)
  if (use.boon) f[use.boon[0]] = Math.max(Number(f[use.boon[0]] ?? 0), sim.state.tick + use.boon[1]);
  const silver = use.silver && silvered ? use.silver * (1 + bandOf(c, g.X, g.Y)) : 0;
  const kit = use.kit?.find((it) => !p.inv[it]);
  const lots = c.frontier!.farther?.greats[g.id];
  const got = [...(lots?.[mix(g.X, g.Y, c.frontier!.seed, 4551) % lots.length] ?? use.gives ?? []), ...(kit ? [[kit, 1] as [string, number]] : [])];
  sim.say(out.filter(Boolean).join(' '));
  if (silver) sim.p.gold += silver;
  for (const [it, n] of got) sim.give(it, n);
  const list = [...(silver ? [`${silver} silver`] : []), ...got.map(([it, n]) => sim.named(it, n))];
  if (list.length) sim.sound('take'), sim.note(`${capital(list.length < 2 ? list[0] : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`)}.`);
  if (use.note) sim.note(use.note);
  if (first) sim.award(key, 5);
  practiseOnce(sim, key, use.view ? 'tracking' : 'lore', 12);
}

/** Every cell seen from a landmark that has been climbed. */
greatHands.seen = (c, X, Y, reach) => overlook(c, X, Y, reach, 5);

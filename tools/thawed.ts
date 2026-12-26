// The thaw, read through: every place there is, as it is once the winter has broken (`begun`) and as
// it is when the thaw is well on, looked at, with everything in it looked at, everybody in it asked
// about what the winter did, and everything the buttons offer there tried. Listed is whatever is
// still told in the winter's words, where the ground is supposed to be bare: each sentence once, with
// a place it is told in. A sentence that is true for all that (old snow in a hollow, the white hills,
// what somebody says the winter was) is let by, below.
//
// And so on round the year, once the story is over: with SEASON=summer, autumn or winter (the one that
// comes round again), whatever is still told in the words of another season.
//
//   npm run qa -- thaw [rings]     (SEASON=<season>; STATES=<dir> as after `STATES=<dir> npm test`; PART=1/4 a quarter of the places; ONLY=<rooms>; ALL=1 lists what is let by, too)

import { readFileSync } from 'node:fs';
import { depthOf, roomOf, wildId } from '../src/engine/frontier';
import { DAY_LENGTH, Sim } from '../src/engine/sim';
import { moveIn, places as settleable } from '../src/engine/settle';
import { Shell } from '../src/engine/shell';
import { thawAt } from '../src/engine/thaw';
import type { SimEvent } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';

/** Winter's own words. */
const COLD = /\b(snow\w*|froze\w*|frost\w*|ice|icy|icicles?|freez\w*|drift(s|ed)?|rime|sleet|blizzard|winter('s)?)\b/i;
/** What is still so, or is told of the time before. */
const STILL: RegExp[] = [
  // Standing water keeps its ice, and it still bears.
  /^(?!.*\b(snow|frost|drifts?|winter)\b).*\b(ice|frostcaps?)\b/i,
  // What is true of any winter, or of the thaw itself.
  /a winter at least|before the frost|which\w* way the snow left it|has melted|frost has split|into slush|weeping|frozen into the surface|LESS SNOW|here this winter|pocked with drips|first snow|snow has lasted|expecting a long winter|not worried about winter/,
  /\b(old|last|wet|soft|melting|grey|sinking|rotten|dirty|patch\w*|heaps?|what is left|remains?|sliding|slid|letting go|lets go|gone|going|goes|came|coming up|out of|no|without|from under|was|were|had|used to|white mountains|far|high|hills?|heights|summits?|peaks?|mountains?)\b/i,
];
/** The words that belong to another season than the one it is. */
const WRONG: Record<string, RegExp> = {
  summer: /\b(snow\w*|froze\w*|frost\w*|ice|icy|icicles?|freez\w*|drift(s|ed)?|rime|sleet|blizzard|slush|thaw\w*|melt\w*|dripp?\w*|muddy|mud|puddles?|winter('s)?|cold|spring)\b/i,
  autumn: /\b(snow\w*|froze\w*|frost\w*|ice|icy|icicles?|freez\w*|drift(s|ed)?|rime|sleet|blizzard|slush|thaw\w*|melt\w*|winter('s)?|spring|green|summer)\b/i,
  winter: /\b(slush|drip\w*|thaw\w*|melt\w*|mud|muddy|puddles?|spring|summer|green|grass|it's over)\b/i,
};
/** What is so all the year round, or is told of another time. */
const EVER: Record<string, RegExp[]> = {
  summer: [/white mountains|snow bear|frostcap|snowshoe|ice-?axe|mud wall|dried mud|Mud's a page/i, /too cold to keep|so cold that it makes|^Wolves, cold|(going|Mail's|came down|from somewhere) cold|cold (enough to be|as ever)|spring hare|spring and autumn/i],
  autumn: [/white mountains|snow bear|frostcap|snowshoe|ice-?axe/i, /Pines, green|drift of leaves|in the summer|spring hare|spring and autumn|ahead of the snow|green sticks/i],
  winter: [/green sticks|spring hare|spring and autumn|end of this one|trampled slush|the grass is under/i],
};
/** True in any season: what the words do for a moment, names, what winters did once, and what is only good advice in one. */
const TRUE = [
  /snow to (?:make one of|take up)|smell of the summer they were cut in|nods at the winter|where the cold would be|Dust's only mud/,
  /runs out (over|across|from)|ice goes away|too busy to freeze|skins over with ice|icicle|Then it is winter|sun on the snow/i,
  /drift of weed|green (shine|sea|shoulder)|gone green|grey-green|roped together|thinking about winter|mud (of the bottom|much further)/i,
  /Cold Steading|Winter Firs|Cold Camp|Frost-Bit|Frost twenty|Flame, Frost|rime-ice|frozen shut/,
  /one winter|this winter|a winter\b|long winter|some winter|the winter (left|broke)|every winter|snow went off|milk froze|off the ice|before the snow|if I have the snow right|the cold (came|last|takes)|for the cold|snow up there|week it snows|have no frost/i,
  /snow in it that lands|snow will rot|Snow's a page|sit in the snow|snow off|snow like a page|under the snow, in the lee|out on the ice|Wet's cold|put a cold in you|cold work|whoever's cold|not had a drip|given up\.|meltwater has run|"Cold\?|out of the cold/,
];
/** Out past the gate it goes on snowing: that is what the breaking of this winter was. */
const NORTHERN = /snow|frozen/i;
/** The things everybody is asked about. */
const ASK = ['winter', 'the dead', 'the weather', 'the cold', 'the snow', 'the tree', 'the road', 'the fire'];

/** What is typed anywhere, round the year. */
const TRY = ['veth', 'iska', 'orun', 'sol', 'swim', 'fish', 'dig', 'listen', 'smell', 'look at the ground', 'look at the sky', 'look at the snow', 'look at the grass', 'look at the trees', 'look at the water', 'drink the water', 'make a snowball', 'wait', 'jump', 'dance', 'sit down', 'warm my hands', 'look at the tracks', 'pick flowers'];

const said = (ev: SimEvent[]): string[] => ev.flatMap((e) => (e.t === 'say' || e.t === 'note' ? [e.text] : e.t === 'page' ? e.lines : []));
const sentences = (t: string): string[] => t.replace(/\s+/g, ' ').split(/(?<=[.!?]["']?)\s+/).filter(Boolean);

export function thawReport(rings: number, part = '1/1'): number {
  const [nth, of] = part.split('/').map(Number);
  const only = process.env.ONLY?.split(',');
  // Kept by `STATES=<dir> npm test`: the winter just broken, and the end of the story. Without them the
  // north, where everything hangs on what was done there, is left out.
  const dir = process.env.STATES;
  const states = dir ? ['m-thaw-home', 'o-end'].map((f) => readFileSync(`${dir}/${f}.json`, 'utf8')) : [];
  const NORTH = ['northgate', 'oldroad', 'windend', 'hanging', 'hollow', 'farroad', 'fartown'];
  const rooms = Object.keys(content.rooms).filter((r) => dir || !NORTH.includes(r));
  for (let y = -rings; y <= rings; y++) for (let x = -rings; x <= rings; x++) if (depthOf(content, x, y) > 0 && roomOf(content, wildId(x, y))) rooms.push(wildId(x, y));
  const year = process.env.SEASON ?? '';
  const nth_ = ['spring', 'summer', 'autumn', 'winter'].indexOf(year);
  const found = new Map<string, { n: number; where: string }>();
  let places = 0;
  let read = 0;
  const seen = new Set<string>();
  rooms.forEach((room, k) => {
    if (only ? !only.includes(room) : k % of !== nth - 1) return;
    places++;
    for (const well of year ? [true] : [false, true]) {
      const mem = new Map<string, string>();
      const shell = new Shell(content, { get: (q) => mem.get(q) ?? null, set: (q, v) => void mem.set(q, v) }, false, behaviours);
      const base = shell.sim;
      const from = states[well ? 1 : 0];
      if (from) base.state.flags = { ...JSON.parse(from).flags };
      Object.assign(base.state.flags, { 'hearth.lit': true, 'winter.broken': true, 'winter.tick': DAY_LENGTH * 10, 'sky.is': 'overcast', gentle: true, ...(well ? { 'thaw.home': true, 'home.cup': true } : {}) });
      base.state.tick = Math.round(DAY_LENGTH * (well ? 14.2 : 10.2));
      if (year) Object.assign(base.state.flags, { 'home.done': true, 'marta.thaw': true, 'hall.thaw': false, 'year.tick': base.state.tick - (nth_ * content.year!.days + 2) * DAY_LENGTH });
      // With some of the country lived in, and one of each trade in it.
      if (year) for (const p of settleable(base).slice(0, 10)) moveIn(base, p.id);
      base.enterRoom(room, 160, 150);
      const stage = thawAt(base);
      if (!stage && year !== 'winter') continue;
      if (year && NORTH.includes(room)) continue;
      const arrived = said(base.drain());
      if (year) base.p.words.push(...['veth', 'iska', 'orun', 'sol'].map((w) => `word:${w}`).filter((w) => !base.p.words.includes(w)));
      const frozen = JSON.stringify(base.state);
      const lines = new Set(['look', ...(year ? TRY : [])]);
      for (const t of base.things()) for (const n of t.nouns ?? []) lines.add(`look ${n}`);
      shell.modals = [];
      for (const o of shell.suggest()) if (!/^(save|restore|map|journal|bag|inventory)/.test(o.line)) lines.add(o.line);
      for (const a of base.rs.actors) {
        const def = a.kind === 'npc' ? content.chars[a.ref] : content.enemies[a.ref];
        if (!def?.nouns?.length || (a.kind === 'enemy' && content.enemies[a.ref].spec.body)) continue;
        lines.add(`talk to ${def.nouns[0]}`);
        // (What is first said by somebody can hide what they say the rest of the year.)
        if (year) for (let i = 1; i < 5; i++) lines.add(`talk to ${def.nouns[0]}${' '.repeat(i)}`);
        for (const w of year ? [...ASK, ...Object.keys(def.topics ?? {})] : ASK) lines.add(`ask ${def.nouns[0]} about ${w}`);
      }
      const tell = (line: string, texts: string[]): void => {
        for (const text of texts)
          for (const s of sentences(text)) {
            if (seen.has(`${stage}|${s}`) && !found.has(s)) continue;
            seen.add(`${stage}|${s}`);
            read++;
            if (year) {
              if (!WRONG[year].test(s) || (!process.env.ALL && [...EVER[year], ...TRUE].some((r) => r.test(s)))) continue;
              found.set(s, { n: (found.get(s)?.n ?? 0) + 1, where: found.get(s)?.where ?? `${room}: ${line}` });
              continue;
            }
            if (!COLD.test(s.replace(/snow bears?|frostcaps?|snowshoes?/gi, ''))) continue;
            if (!process.env.ALL && ([...STILL, ...TRUE].some((r) => r.test(s)) || (NORTH.includes(room) && NORTHERN.test(s)))) continue;
            const had = found.get(s);
            if (had) had.n++;
            else found.set(s, { n: 1, where: `${room} (${stage === 1 ? 'begun' : 'well on'}): ${line}` });
          }
      };
      tell('(arriving)', arrived);
      for (const line of lines) {
        const sim = new Sim(content, { saved: JSON.parse(frozen), behaviours });
        // Close enough to whatever it is.
        const t = sim.things().find((q) => q.nouns?.some((n) => line.endsWith(` ${n}`)));
        if (t && t.reach < 400) [sim.p.x, sim.p.y] = [t.x, Math.min(190, t.y + 6)];
        const who = line.match(/^(?:talk to|ask) (\S+)/)?.[1];
        const by = who && sim.rs.actors.find((a) => (a.kind === 'npc' ? content.chars[a.ref] : content.enemies[a.ref])?.nouns?.[0] === who);
        if (by) [sim.p.x, sim.p.y] = [by.x + 10, by.y + 3];
        sim.drain();
        for (let i = line.length - line.trimEnd().length; i > 0; i--) sim.step([{ t: 'say', line: line.trim() }]), sim.drain();
        sim.step([{ t: 'say', line: line.trim() }]);
        tell(line, said(sim.drain()));
      }
    }
  });
  const list = [...found].sort((a, b) => b[1].n - a[1].n);
  for (const [s, { n, where }] of list) console.log(`${String(n).padStart(4)}  ${s.slice(0, 260)}\n        ${where}`);
  console.log(`thaw: ${places} places${of > 1 ? ` (part ${part})` : ''}, ${read} sentences; ${list.length} told as if it were ${year ? 'another season' : 'still winter'}.`);
  return list.length;
}

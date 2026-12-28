// Times: nothing is said of this morning, last night or tomorrow that could be said before there has
// been one. Every line in the game that names such a time has to wait for something that makes it so
// (`since`, in days.ts: a morning has broken since; or the one night it is told of), or be on the
// list below, with why it is true whenever it is heard.
//
//   npm run qa -- times

import type { Content } from '../src/engine/types';

const WHEN = /\b(?:this (?:morning|afternoon|evening)|last night|yesterday|tonight|tomorrow|(?:at|by|before) (?:first light|dawn)|(?:the|next) morning (?:after|they|we|you)|(?:the )?(?:next|other) (?:day|night|morning)|in the morning|overnight)\b/i;

/** What makes a time true: something slept on, the night the hearth was lit, the hour itself, or a night just told. */
const TIED = /dawned\.|"hall\.feast"\}|"night":|"sky":/;

/**
 * What is told of something that was promised, by the flag that says it has happened (`promised`, in
 * days.ts and ragna.ts). Nobody's word is taken for these: the line itself has to wait for the flag.
 * (Marta once paid for a burial with "They were at the ford at first light", the evening before it.)
 */
const KEPT: [string, string][] = [
  ['stood at my ford at first light', 'bier.buried'],
];

/** A few words of each line that names a time and can be said at any, with why. */
const FINE: [string, string][] = [
  ['Same as yesterday', 'the price of a bed never changes'],
  ["yesterday's bread", 'there is always some'],
  ['burning in the morning', 'the feast'],
  ['I drew a bucket this morning', 'the thaw came while the Thane was on the road'],
  ['Twenty loaves, this morning', 'she bakes before it is light'],
  ['We took them up to the barrow the next m', 'the coal came home days before the Thane did'],
  ['There\'ll be work tomorrow', 'there will'],
  ['We\'ll take him up to the barrow in the morning', 'until it is morning; and the thaw is there by then'],
  ['The ford, at first light', 'said of the next one, until she is at the ford'],
  ['Tell him the ford, at first light', 'the same'],
  ['bring her to the ford at first light', 'the same'],
  ['The Elder will be at the ford at first light', 'the same'],
  ['to be buried in Hollowmere at first light', 'the same'],
  ['the ford at first light, the spears left on the far side', 'the same'],
  ['people at the door this morning', 'once three houses are lived in'],
  ['She was down here this morning', 'a day and a night after the hearth was lit'],
  ['two customers to her already this morning', 'the same'],
  ['a drip off the eaves this morning', 'the thaw came while the Thane was on the road'],
  ['and poured it back in the cask in the morning', 'every night of a long road'],
  ['turn a man away last night', 'once six houses are lived in'],
  ['I stood in my doorway this morning', 'the wind changed days ago'],
  ['heard a thrush this morning', 'the thaw came while the Thane was on the road'],
  ['by moonlight last night', 'the dead stopped days ago'],
  ['come back in the morning', 'a snare wants a night'],
  ['They bite in the morning', 'fish do'],
  ['There were deer here this morning', 'there are most'],
  ['up the road the other day', 'he did'],
  ['Tonight you eat like a jarl', 'or whenever it is'],
  ['as if it had been made this morning', 'a likeness'],
  ['as if they had been made this morning', 'a likeness'],
  ['as clean as if they were made this morning', 'a likeness'],
  ['not going anywhere in the morning', 'the dead'],
  ['a proper stew tonight', 'the next one there is'],
  ['In the morning you are whole again', 'slept through, as it is told'],
  ['In the morning you are whole, and warm through', 'the same'],
  ['In the morning the fire is ash', 'the same'],
  ['put it out carefully in the morning', 'some morning, long ago'],
  ['for a crossing in the morning', 'one that never came'],
  ['where your feet go in the morning', 'any'],
  ['not have to go on tonight', 'whatever is burned, it burns in the next dark'],
  ['sit up with the fire tonight', 'the next one'],
  ['keep watch by their fire tonight', 'the next one'],
  ['At first light the woman wakes', 'watched through, as it is told'],
  ['not before tomorrow', 'led off for a day'],
  ['go tomorrow, if there was a roof', 'whenever there is'],
  ['I go at first light', 'the next'],
  ['out of the water this morning', 'a fisher\'s catch'],
  ['I carried the lantern up to the barrow, in the morning', 'the coal came home days before the Thane did'],
  ['the morning after a wind', 'any'],
  ['Sit up with the fire tonight', 'the next one'],
  ['"In the morning," says Marta', 'until it is'],
  ['wants them yesterday', 'a way of saying soon'],
  ["I'll have that about four in the morning", 'the next one: he does not sleep'],
  ['It was four in the morning, and I was hungry', 'a tale he tells against himself'],
];

export interface Told { path: string; text: string; conds: string }

/** Every line of the content, and of the source of the game's behaviours, that names a time and is neither tied to one nor on the list. */
export function untimely(content: Content, behaviours: string): { loose: Told[]; unused: string[] } {
  const used = new Set<string>();
  const loose: Told[] = [];
  const seen = new Set<unknown>();
  const walk = (o: unknown, path: string, conds: string): void => {
    if (typeof o === 'string') {
      // The words of a list the parser reads are not said.
      if (!WHEN.test(o) || !/\s/.test(o)) return;
      const at = FINE.filter(([bit]) => o.includes(bit));
      const kept = KEPT.find(([bit, flag]) => o.includes(bit) && conds.includes(`{"flag":"${flag}"}`));
      for (const [bit] of kept ? [...at, kept] : at) used.add(bit);
      if (kept) return;
      if (!at.length && !TIED.test(conds)) loose.push({ path, text: o, conds });
      return;
    }
    if (!o || typeof o !== 'object' || seen.has(o)) return;
    seen.add(o);
    const held = (o as { if?: unknown }).if;
    const now = held ? `${conds} ${JSON.stringify(held)}` : conds;
    for (const [k, v] of Object.entries(o)) if (k !== 'if' && k !== 'on' && k !== 'words') walk(v, `${path}.${k}`, now);
  };
  for (const [k, v] of Object.entries(content)) if (k !== 'vocab') walk(v, k, '');
  // What is said by the game's own behaviours is in no list of lines.
  for (const m of behaviours.matchAll(/(['`"])((?:\\.|(?!\1)[^\\\n])*)\1/g)) walk(m[2], 'behaviours', '');
  return { loose, unused: [...FINE, ...KEPT].map(([bit]) => bit).filter((bit) => !used.has(bit)) };
}

export function timesReport(content: Content, behaviours: string): number {
  const { loose, unused } = untimely(content, behaviours);
  for (const t of loose) console.log(`${t.path}  ${t.conds}\n      ${t.text.replace(/\s+/g, ' ').slice(0, 300)}`);
  for (const u of unused) console.log(`no longer said, and still let by: ${u}`);
  console.log(`times: ${loose.length} lines name a time that nothing makes true.`);
  return loose.length + unused.length;
}

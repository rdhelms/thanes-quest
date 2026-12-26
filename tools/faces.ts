// Faces held to the words: everybody there is to talk to, at every point of the story and in every
// season after it, is talked to until they have nothing new to say and asked what they can be asked,
// and the face that comes up with each box is held against what the box says, and against what a look
// at them says. Nobody smiles over a grave or while the telling has them weeping; nobody weeps whom it
// does not; whoever laughs in the telling laughs in the picture; no frost in anybody's face in the
// summer; and a beard, a hood, a bald head, three shawls or straw in the hair is there if it is told
// of. And the ten a player sees most of can be told from one another without a name.
//
//   npm run qa -- faces <dir>     (<dir>: states kept by STATES=<dir> npm test; PART=1/4; VERBOSE=1 prints every box with its face)

import type { FaceSpec } from '../src/engine/face';
import { facesHere } from '../src/engine/looks';
import { all } from '../src/engine/rules';
import { Shell } from '../src/engine/shell';
import { Sim } from '../src/engine/sim';
import { SEASONS, yearNow } from '../src/engine/thaw';
import type { GameState, Look } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';
import { inSeasonOf, type Sweep } from './drawn';

/** Those a player spends most time with, by the talking done in the walkthrough and the testers' logs. */
export const TEN = ['marta', 'odd', 'halla', 'fenn', 'toke', 'tova', 'runa', 'sigga', 'gorm', 'brekka'];

/** What is not said, or heard, with a smile. */
const SAD = /\b(?:dead|died|buried|grave|killed|drowned|mourning|grief|never came (?:home|back))\b/i;
const has = (m: string) => (s: FaceSpec): boolean => !!s.marks?.includes(m as never);
/** What a look at somebody says of their head and face, and how that is painted. */
const TOLD: [string, RegExp, (s: FaceSpec) => boolean][] = [
  ['a hood', /\bin a (?:\w+ )?hood\b|\bhood up\b|^\W*(?:A|An) [\w ]*hooded/i, (s) => !!s.hood],
  ['a beard', /\b(?:his|a|with a) (?:\w+ ){0,3}beard\b|\bbearded\b/i, (s) => !!s.beard],
  ['a bald head', /\bbald\b/i, (s) => s.style === 'bald'],
  ['three shawls', /\bthree shawls\b/i, (s) => (s.shawls ?? 0) >= 3],
  ['straw in the hair', /\bstraw in (?:his|her|their) (?:hair|beard)\b/i, has('straw')],
  ['red eyes', /\b(?:red eyes|eyes are red|red-eyed|red round the eyes)\b/i, has('red-eyed')],
  ['freckles', /\bfreckle/i, has('freckles')],
  ['plaits', /\b(?:plaits?|braids?)\b/i, (s) => s.style === 'plaits' || s.style === 'crown'],
  ['white hair', /\bwhite hair\b|\bhair (?:is|has gone) white\b/i, (s) => s.hair === 'white' || s.hair === 'grey'],
  ['grey hair', /\bgrey hair\b|\bgrey-haired\b|\bgrey at the temples\b/i, (s) => s.hair === 'grey' || s.hair === 'white' || !!s.marks?.includes('grey')],
  ['a scar', /\bscar (?:down|across|on|through)\b|\bscarred face\b/i, has('scar')],
];
const smiling = (l: Look): boolean => l.mood === 'warm' || l.mood === 'glad';

/** What is wrong with a face, as it comes up over these words. */
export function faceWrong(l: Look, text: string, season: string): string[] {
  const out: string[] = [];
  const telling = text.replace(/"[^"]*(?:"|$)/g, ' ~ ');
  // (Only what is said of the one whose face it is.)
  const first = l.name.split(' ').find((w) => /^[A-Z]/.test(w) && !/^(?:The|Old|Elder|An?)$/.test(w)) ?? l.name;
  const theirs = telling.split(/(?<=[.!?;:~])\s+/).filter((s) => new RegExp(`^(?:says )?(?:The |Old |Elder )*(?:He|She|They|${first})\\b`).test(s));
  const does = (re: RegExp): boolean => theirs.some((s) => re.test(s) && !/\b(?:not|without|never|almost|nearly|no longer|as if|stops?|might|nobody|neither|than)\b/.test(s.slice(0, s.search(re)))) ;
  const empty = theirs.some((s) => /\b(?:laughs?|smiles?)\b.*\bwithout (?:much |any )?(?:pleasure|mirth|joy|warmth)\b/.test(s));
  const laughs = !empty && does(/\b(?:laughs|grins|beams|smiles)\b/);
  const weeps = does(/\b(?:weeps|weeping|cries|crying|sobs)\b/);
  if (l.mood !== 'asleep') {
    if (weeps && smiling(l)) out.push('smiles, and is told weeping');
    if (!laughs && smiling(l) && SAD.test(text)) out.push('smiles over the dead');
    if (laughs && !weeps && !smiling(l)) out.push(`is told smiling, and looks ${l.mood}`);
    if (theirs.some((s) => /\b(?:does not|doesn't|without) (?:smil|laugh)/.test(s)) && smiling(l)) out.push('is told not to smile, and smiles');
  }
  if (empty && smiling(l)) out.push('is told to laugh without pleasure, and smiles');
  if (l.spec.marks?.includes('tear') && !weeps) out.push('weeps, and is not told to');
  if (/summer|autumn/.test(season) && l.spec.marks?.some((m) => m === 'chapped' || m === 'rime')) out.push(`has the winter in the face, in the ${season}`);
  return out;
}

export function facesCheck(states: [string, GameState][], { part = '1/1', aloud }: Sweep = {}, out: (line: string) => void = console.log): { boxes: number; people: number; bad: string[] } {
  const [nth, of] = part.split('/').map(Number);
  const end = states.at(-1)![1];
  const runs: [string, GameState][] = [...states, ...SEASONS.map((s): [string, GameState] => [`the ${s} after`, inSeasonOf(end, s)])];
  const bad = new Map<string, number>();
  const people = new Set<string>();
  const moods = new Map<string, Set<string>>();
  let boxes = 0;
  const wrong = (s: string): void => void bad.set(s, (bad.get(s) ?? 0) + 1);
  let k = 0;
  for (const [name, state] of runs)
    for (const room of Object.keys(content.rooms)) {
      if (k++ % of !== nth - 1) continue;
      const file = JSON.stringify({ v: 1, content: content.saveVersion, label: '', state });
      const open = (): Shell => {
        const shell = new Shell(content, { get: (q) => (q.endsWith(':auto') ? file : null), set: () => {} }, false, behaviours);
        shell.restore('auto');
        shell.sim.state.flags.gentle = true;
        shell.sim.enterRoom(room, 160, 150);
        shell.modals = [];
        shell.sim.drain();
        return shell;
      };
      const here = open().sim.rs.actors.filter((a) => a.kind === 'npc').map((a) => a.ref);
      for (const id of here) {
        const def = content.chars[id];
        if (def.spec.body && def.spec.body !== 'human') continue;
        const noun = def.nouns[0];
        const shell = open();
        const { sim } = shell;
        const season = yearNow(sim)?.season ?? (sim.state.flags['winter.broken'] ? 'spring' : 'winter');
        const seen = (text: string, l: Look): void => {
          boxes++;
          people.add(l.who);
          (moods.get(l.who) ?? moods.set(l.who, new Set()).get(l.who)!).add(l.mood);
          if (aloud) out(`  ${name}, ${room}: ${l.who} [${l.mood}; ${(l.spec.marks ?? []).join(' ')}] ${text.replace(/\s+/g, ' ').slice(0, 160)}`);
          for (const w of faceWrong(l, text, season)) wrong(`${l.who} ${w}: ${text.replace(/\s+/g, ' ').slice(0, 170)}  (${name}, ${room})`);
        };
        const say = (line: string): void => {
          const a = sim.rs.actors.find((b) => b.ref === id);
          if (!a || sim.state.room !== room) return;
          [sim.p.x, sim.p.y] = [a.x + 12, a.y + 3];
          shell.submit(line, 'offered');
          for (let i = 0; i < 30; i++) {
            const m = shell.modal;
            if (!m) { shell.tick(); if (!shell.modal) break; continue; }
            if ('face' in m && m.face && m.k === 'msg') seen(m.text, m.face);
            if (m.k === 'msg' || m.k === 'page') shell.keyDown('Enter');
            else shell.modals = [], shell.tick();
          }
          shell.modals = [];
        };
        // A look at them, and the face they have as they stand there with nothing said.
        const at = facesHere()?.of(sim, def.name, '');
        const look = (def.lookWhen?.find((w) => all(sim, w.if))?.look ?? def.look ?? '').replace(/"[^"]*"?/g, ' ');
        if (at) for (const [what, re, shown] of TOLD) if (re.test(look) && !/\b(?:no|without)\b/.test(look.slice(Math.max(0, look.search(re) - 12), look.search(re))) && !shown(at.spec)) wrong(`${id} is told with ${what}, and has not: ${look.slice(0, 170)}  (${name}, ${room})`);
        for (let i = 0; i < 4; i++) say(`talk to ${noun}`);
        for (const t of Object.keys(def.topics ?? {})) say(`ask ${noun} about ${t}`);
      }
    }
  // Ten people, told apart by nothing but their faces.
  if (nth === 1) {
    const sim = new Sim(content, { saved: JSON.parse(JSON.stringify(end)), behaviours });
    const f = facesHere()!;
    const plain = TEN.map((id) => ({ id, cells: f.draw({ ...f.of(sim, content.chars[id].name, '')!, mood: 'plain', behind: 'room', seed: 1 }) }));
    plain.forEach((a, i) => plain.slice(i + 1).forEach((b) => {
      const same = a.cells.reduce((n, c, j) => n + Number(c === b.cells[j]), 0) / a.cells.length;
      if (same > 0.7) wrong(`${a.id} and ${b.id} are ${(same * 100).toFixed(0)}% the same face`);
    }));
  }
  for (const [b, n] of bad) out(`${String(n).padStart(4)}  ${b}`);
  if (aloud) for (const [w, m] of moods) out(`  ${w}: ${[...m].join(', ')}`);
  out(`faces: ${boxes} boxes read with the faces of ${people.size} people in ${runs.length} states and seasons; ${bad.size} not as told.`);
  return { boxes, people: people.size, bad: [...bad.keys()] };
}

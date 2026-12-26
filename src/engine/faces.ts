// Who is speaking, and how they look as they say it: which face goes with a box of words. The faces
// themselves are painted by face.ts, and whose is whose is the game's (src/game/data/faces.ts). It all
// comes in a part of its own (src/game/faces.ts), and until it has come nobody has a face.

import { FH, FW, portrait } from './face';
import type { Behind, FaceSpec, Mark, Mood } from './face';
import { all } from './rules';
import { thawAt, yearNow } from './thaw';
import type { Sim } from './sim';
import type { CharSpec, Cond, Faces, Look } from './types';

/** Somebody's face, and what is different about it while something holds (every one that does, in order). */
export interface FaceDef {
  face: Partial<FaceSpec>;
  now?: { if: Cond[]; mood?: Mood; marks?: Mark[]; without?: Mark[]; face?: Partial<FaceSpec> }[];
}

/** How many seasons go by before it shows in a face, and again. (A child who is seven is seven for as long as the words say so.) */
const AGES = [8, 16];

const tally = (s: string): number => [...s].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);

/** A face made out of a figure: what the figure is seen in, and for the rest, something of its own that is the same every time. */
export function madeOf(id: string, c: CharSpec): FaceSpec {
  const n = tally(id);
  const roll = (k: number, of: number): number => ((n >>> (k * 3)) ^ (n >>> (k + 9))) % of;
  const small = (c.size ?? 1) < 0.8;
  const cold = c.skin === 'ice' || c.skin === 'wight';
  const hood = c.hairStyle === 'hood';
  const old = c.hair === 'white' || c.hair === 'grey';
  // (A muffler is wound high: it is not a collar.)
  const muffled = c.scarf ?? (c.collar === 'purple' ? c.collar : undefined);
  return {
    wide: 10.2 + roll(0, 5) * 0.5 + (c.size && c.size > 1.05 ? 0.8 : 0),
    jaw: 7.4 + roll(1, 5) * 0.6 + (c.beard ? 1 : 0),
    long: small ? 26 : 28 + roll(2, 5),
    chin: 0.3 + roll(3, 4) * 0.2,
    skin: c.skin === 'skin' ? 'flesh' : c.skin === 'cream' ? 'wan' : c.skin,
    tone: cold ? -1 : roll(4, 5) * 0.25 - 0.5,
    hair: c.hair,
    style: hood ? 'short' : c.hairStyle === 'long' ? (['long', 'loose', 'plaits', 'knot'] as const)[roll(5, 4)] : c.hairStyle === 'short' ? (['short', 'crop', 'mop'] as const)[roll(5, 3)] : (c.hairStyle as 'bald' | 'crown'),
    beard: c.beard ? (['short', 'full', 'whiskers'] as const)[roll(6, 3)] : undefined,
    brow: 1 + roll(7, 2) + (c.beard ? 0.5 : 0),
    eyes: c.eyes ?? (['blue', 'brown', 'green', 'brown'] as const)[roll(4, 4)],
    blind: c.eyes === 'white' || c.eyes === 'glow',
    eyeSize: small ? 2 : 1,
    nose: (['plain', 'broad', 'long', 'button', 'hook'] as const)[roll(6, 5)],
    age: old ? 2 : 0,
    gaunt: cold ? 1.2 : roll(2, 3) * 0.3,
    small: small ? 1 : 0,
    big: c.size && c.size > 1.05 ? 1 : 0,
    tunic: c.tunic, cloak: c.cloak, apron: c.apron, dress: c.dress, mantle: c.mantle,
    collar: muffled ? undefined : c.collar,
    scarf: muffled,
    hood: hood ? (c.cloak ?? c.tunic) : c.hood,
    marks: c.eyes === 'glow' ? ['frost'] : [],
  };
}

/** Everything but what is said aloud. */
const unsaid = (text: string): string => text.replace(/"[^"]*(?:"|$)/g, ' ~ ');

/** What the telling says a face does as the words are spoken: nothing here is guessed, only what it says in so many words. */
const CUES: [RegExp, Mood, Mark?][] = [
  [/\b(?:grins|laughs|beams)\b/, 'glad'],
  [/\b(?:smiles|smiling)\b/, 'warm'],
  [/\b(?:weeps|cries|crying|weeping|sobs)\b/, 'grief', 'tear'],
  [/\b(?:scowls|frowns|glares)\b/, 'stern'],
];
const NOT = /\b(?:almost|nearly|not|without|never|nobody|no longer|stops?|might|as if|neither|than)\b/;
/** A laugh with nothing in it. */
const JOYLESS = /\bwithout (?:much |any )?(?:pleasure|mirth|joy|warmth)\b/;

/** Words nobody says with a smile on them, whoever they are and however well things stand with them. */
const GRAVE = /\b(?:dead|died|dies|dying|death|bur(?:y|ied)|graves?|killed|drowned|froze|mourn\w*|grie(?:f|ve\w*)|funeral|sorry|never c[ao]me (?:home|back|down|in)|did(?:n't| not) come (?:home|back|down))\b/i;

/** What the telling between somebody's words says of their face: a mood, or that they are not smiling. */
export function told(text: string, name: string): { mood?: Mood; marks: Mark[]; sober?: true } {
  const out: { mood?: Mood; marks: Mark[]; sober?: true } = { marks: [] };
  for (const s of unsaid(text).split(/(?<=[.!?;:~])\s+/)) {
    const whose = new RegExp(`^(?:says )?(?:The |Old |Elder )*(?:He|She|They|${name})\\b|\\bsays (?:${name})\\b`).test(s);
    if (!whose) continue;
    if (/\b(?:goes|gone|going) red\b/.test(s)) out.marks.push('flush');
    for (const [re, mood, mark] of CUES) {
      const m = re.exec(s);
      if (/\b(?:smiles?|laughs?)\b/.test(s) && (NOT.test(s) || JOYLESS.test(s))) out.sober = true;
      if (!m || NOT.test(s.slice(0, m.index)) || JOYLESS.test(s.slice(m.index))) continue;
      out.mood = mood;
      if (mark) out.marks.push(mark);
    }
  }
  return out;
}

/** The last word of a name that is a name, as it is used of somebody in passing: "Odd the smith" is Odd, and "Elder Marta" is Marta. */
const called = (name: string): string => name.split(' ').find((w) => /^[A-Z]/.test(w) && !/^(?:The|Old|Elder|An?)$/.test(w)) ?? name.replace(/^The /, '');

/** One who might be speaking. */
interface Who { id: string; name: string; spec: CharSpec; foe: boolean }

/** Whoever is meant by a name over a box, or, with none, whoever is quoted in the telling: only somebody who is there, and only if it can be no one else. */
export function speaker(sim: Sim, who: string | undefined, text: string): Who | null {
  const c = sim.content;
  const here: Who[] = (sim.rs?.actors ?? []).filter((a) => a.act !== 'dead').flatMap((a) => {
    const foe = a.kind !== 'npc';
    const def = foe ? c.enemies[a.ref] : c.chars[a.ref];
    if (!def?.spec) return [];
    const when = def.specWhen?.find((w) => all(sim, w.if));
    return [{ id: a.ref, name: def.name, spec: { ...def.spec, ...when?.spec }, foe }];
  });
  const people = here.filter((w) => !w.spec.body || w.spec.body === 'human');
  if (who) {
    const named = people.find((w) => w.name === who) ?? people.find((w) => w.name.toLowerCase() === who.toLowerCase());
    if (named) return named;
    // (Heard, and not in sight; or a voice that is nobody's.)
    const def = Object.values(c.chars).find((d) => d.name === who);
    return def && (!def.spec.body || def.spec.body === 'human') ? { id: def.id, name: def.name, spec: { ...def.spec, ...def.specWhen?.find((w) => all(sim, w.if))?.spec }, foe: false } : null;
  }
  if (!text.includes('"')) return null;
  const rest = unsaid(text);
  // What the player says is not said by anybody else.
  if (/\bYou (?:say|tell|call|shout|whisper|ask|answer|try)\b[^~.]*~/.test(rest)) return null;
  const meant = people.filter((w) => !w.foe && new RegExp(`\\b${called(w.name)}\\b`).test(rest));
  const one = new Map(meant.map((w) => [w.id, w]));
  return one.size === 1 ? meant[0] : null;
}

/** Is there a fire to be seen by, in here? */
const glows = (sim: Sim): boolean => {
  const { scene } = sim.room;
  return [...(scene.lights ?? []), ...(scene.when ?? []).filter((w) => all(sim, w.if)).flatMap((w) => w.lights ?? [])].some((l) => l.kind === 'warm' && l.r > 40);
};

export function facesOf(people: Record<string, FaceDef>, foe: Partial<FaceSpec>): Faces {
  const drawn = new Map<string, Uint8Array>();
  return {
    w: FW,
    h: FH,
    of(sim, who, text) {
      const w = speaker(sim, who, text);
      if (!w) return null;
      const room = sim.room;
      const def = people[w.id];
      const spec: FaceSpec = { ...madeOf(w.id, w.spec), ...(w.foe && !def ? foe : {}) };
      const own = { ...def?.face };
      const marks = new Set<Mark>([...(spec.marks ?? []), ...(own.marks ?? [])]);
      Object.assign(spec, own);
      let mood: Mood = w.foe ? 'stern' : 'plain';
      for (const n of def?.now ?? []) {
        if (!all(sim, n.if)) continue;
        if (n.mood) mood = n.mood;
        n.marks?.forEach((m) => marks.add(m));
        n.without?.forEach((m) => marks.delete(m));
        Object.assign(spec, n.face);
      }
      const out = room.scene.kind === 'outdoor';
      if (!w.foe) {
        // The years.
        const n = yearNow(sim)?.n ?? 0;
        const older = spec.small ? 0 : AGES.filter((a) => n >= a).length;
        if (older) {
          spec.age = Math.min(3, (spec.age ?? 0) + older);
          if (spec.hair !== 'white' && spec.hair !== 'grey') marks.add('grey');
        }
        // What is the matter with them, if something is (country.ts).
        const need = sim.state.flags[`need.${room.id}`];
        const sick = need === 'ill' || need === 'chill' || need === 'cut' || need === 'nerves' || need === 'breath';
        if (sick && !sim.content.country?.town.some((t) => t.id === room.id)) {
          mood = 'worn';
          if (need === 'ill') marks.add('red-eyed');
        }
        // The cold gets into a face, out in it.
        if (out && !thawAt(sim) && spec.skin === 'flesh' && !marks.has('black') && !marks.has('dust')) marks.add('chapped'), marks.delete('flush');
      }
      // The words of the box itself have the last of it.
      const cue = told(text, called(w.name));
      if ((cue.sober || GRAVE.test(text)) && (mood === 'warm' || mood === 'glad')) mood = 'plain';
      if (cue.mood) mood = cue.mood;
      cue.marks.forEach((m) => marks.add(m));
      if (sim.asleep(w.id)) mood = 'asleep';
      spec.marks = [...marks];
      const behind: Behind = out ? (sim.daylight() > 0.35 ? 'day' : 'night') : (room.scene.ambient ?? 1) < 0.35 ? 'dark' : glows(sim) ? 'fire' : 'room';
      const look: Look = { who: w.id, name: w.name, mood, behind, spec, seed: tally(w.id) % 997 };
      return look;
    },
    draw(look) {
      const key = JSON.stringify(look);
      let cells = drawn.get(key);
      if (!cells) {
        if (drawn.size > 40) drawn.clear();
        drawn.set(key, (cells = portrait(look.spec, look.mood, look.behind, look.seed)));
      }
      return cells;
    },
  };
}

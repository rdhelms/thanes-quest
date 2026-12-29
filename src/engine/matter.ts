// What things are made of. Anything named or drawn that has no answer of its own to a line is
// answered by the kind of thing it is (Content.matter): a tree as wood, a stone as stone, a drift
// as snow. What it does as well as says is the same everywhere: dead wood can be taken and burnt,
// and what nobody owns can be broken up.

import { full } from './pack';
import { deadwood, flare, gather, hotHere, treesHere } from './cold';
import { fitted } from './fitting';
import { hostile, keeping } from './combat';
import { parseWild, roomOf } from './frontier';
import { parseHome } from './home';
import { all, run, test } from './rules';
import { settled } from './settle';
import type { Sim } from './sim';
import type { MatterKind, MatterLine, PropDef, ThingDef } from './types';
import { parseVaultRoom } from './vaults';
import { nearestGround } from './walk';

/** Something a line was said to: as typed, and whatever there is of it here. */
export interface Subject {
  /** As typed, without "the": "dead tree". */
  word: string;
  /** The game's own noun for it, if it has one. */
  noun?: string;
  /** The thing here that answers to it, if it is more than spoken of. */
  def?: ThingDef;
  /** An animal here that answers to it. */
  alive?: boolean;
  /** One that means harm. */
  foe?: boolean;
  /** Something somebody here has on them. */
  theirs?: boolean;
  /** The kind of creature it was, if it lies dead here. */
  body?: string;
  /** One of the dead who lie here, by a name that is cut here or for what they are. */
  laid?: boolean | 'under';
  /** Spoken of here by name, or a name that is cut here, and no more of them than that. */
  absent?: boolean;
}

/** Plural as spoken of: "the boughs", "the people", but not "the moss" or "the grass". */
const many = (word: string): boolean => /[^s]s$/.test(word) || /^(people|men|women|children|sheep|feet|teeth|deer|char)$/.test(word.split(' ').pop()!);

function wordsOf(sim: Sim): Map<string, string> {
  let map = cache.get(sim.content);
  if (map) return map;
  map = new Map();
  for (const [id, k] of Object.entries(sim.content.matter!.kinds)) for (const w of k.words) if (!map.has(w)) map.set(w, id);
  cache.set(sim.content, map);
  return map;
}
const cache = new WeakMap<object, Map<string, string>>();

/** The kind of thing this is: by what it is called first, for "wall" and "writing" may be the one noun to the parser. */
export function kindOf(sim: Sim, s: Subject): string {
  const m = sim.content.matter!;
  const words = wordsOf(sim);
  const by = (w: string): string | undefined => words.get(w) ?? words.get(w.replace(/s$/, '')) ?? words.get(w.replace(/es$/, ''));
  if (s.laid) return s.laid === 'under' ? 'under' : 'laid';
  if (s.absent) return 'absent';
  if (s.def?.of) return s.def.of;
  if (s.foe && m.kinds.foe) return 'foe';
  if (s.body) return ['human', undefined].includes(sim.content.enemies[s.body].spec.body) ? 'dead' : 'flesh';
  const parts = s.word.split(' ');
  // "Stone table", "last wall": a name the game has for one thing is that thing, whatever its last word is.
  if (parts.length > 1 && s.noun && m.nouns[s.noun]) return m.nouns[s.noun];
  const said = by(s.word) ?? by(parts[parts.length - 1]);
  if (said) return said;
  for (const n of [s.noun, ...(s.def?.nouns ?? [])]) if (n && (m.nouns[n] ?? by(n))) return m.nouns[n] ?? by(n)!;
  return 'thing';
}

/** Is a fire burning at this? If it is only spoken of, at anything here. */
function lit(sim: Sim, s: Subject): boolean {
  const d = s.def;
  return (!d && !!hotHere(sim)) || sim.scene().flames.some((f) => !d || Math.hypot(f.x - d.x, (f.y - d.y) * 2) <= 60);
}

function fillIn(text: string, word: string): string {
  const them = many(word) ? 'them' : 'it';
  const cap = (t: string): string => t[0].toUpperCase() + t.slice(1);
  word = word.replace(/^the /, '');
  const out = text.replace(/%s/g, `the ${word}`).replace(/%S/g, `The ${word}`).replace(/%i/g, them).replace(/%I/g, cap(them === 'it' ? 'it' : 'they'));
  return (many(word) ? agree(out, word) : out).replace(/\bthe (\w+) of the \1\b/g, 'the $1');
}

/** "The boughs jumps" is put right: the verb after a plural loses its s. */
function agree(text: string, word: string): string {
  const irregular: Record<string, string> = { is: 'are', was: 'were', has: 'have', does: 'do', goes: 'go', flies: 'fly', flashes: 'flash' };
  const plural = (v: string): string => irregular[v] ?? (/^(always|perhaps|across|this|its|as|of|us|less)$/.test(v) ? v : v.replace(/([^s])s$/, '$1'));
  // Only the word straight after it, where the thing is what the clause is about.
  return text.replace(new RegExp(`((?:^|[.,:;?!] |\\b(?:and|then|but|breath|moment|even|if|until) )[Tt]he ${word} )([a-z]+)\\b`, 'g'), (_, head: string, v: string) => head + plural(v));
}

/** The line a kind has for a verb or a word, looking to what it is `of` where it has none that holds; what was done, if it does something. */
export function matter(sim: Sim, verb: string, s: Subject, enter?: (noun?: string) => boolean): boolean {
  const m = sim.content.matter;
  if (!m) return false;
  const has = (v: string): boolean => {
    for (let k: string | undefined = kindOf(sim, s); k; k = m.kinds[k].of) if (m.kinds[k].says[v]) return true;
    return false;
  };
  const v = has(verb) ? verb : m.kin[verb];
  if (!v || !has(v)) return false;
  if (m.breakers.includes(v) && breakUp(sim, s, v)) return true;
  // Where somebody lives, what can be carried is theirs: said in the place's own words, if it has some.
  if (['take', 'open', 'drink', 'eat'].includes(v) && s.def && m.owned.kinds.includes(kindOf(sim, s)) && lived(sim)) {
    if (sim.room.asides?.length) return false;
    return sim.say(fillIn(v === 'take' ? m.owned.say : m.owned.other, s.word)), true;
  }
  for (let id: string | undefined = kindOf(sim, s); id; id = m.kinds[id].of) {
    const kind: MatterKind = m.kinds[id];
    const said = kind.says[v];
    if (!said) continue;
    const lines: MatterLine[] = typeof said === 'string' ? [{ say: said }] : said;
    for (const l of lines) {
      if (l.lit !== undefined && lit(sim, s) !== l.lit) continue;
      if (l.here && !s.def && !s.alive) continue;
      if (l.snug && !(sim.room.scene.kind !== 'outdoor' && sim.scene().flames.length)) continue;
      if (!all(sim, l.if)) continue;
      // Nothing is burnt with nothing to burn it with, whatever it is.
      if (v === 'light' && !l.lit && !test(sim, m.spark)) return sim.say(m.noSpark), true;
      if (l.act && !act(sim, l.act, s, enter)) continue;
      if (l.flare) flare(sim, s.def);
      if (l.say) sim.say(fillIn(fitted(sim, l.say), s.word));
      if (l.warm) run(sim, [{ warm: l.warm }]);
      return true;
    }
  }
  return false;
}

/** Has nobody a claim on what is here: out in the wild, or under it, with none about whose it might be? */
export function unowned(sim: Sim): boolean {
  const id = sim.state.room;
  if (!sim.afield() || sim.content.rooms[id] || sim.room.haven || parseHome(id)) return false;
  return (!!parseWild(id) || !!parseVaultRoom(id)) && !settled(sim, id) && !sim.rs.actors.some((a) => a.kind === 'npc');
}

/** Is this somebody's house or yard, with them in it? */
const lived = (sim: Sim): boolean => sim.rs.actors.some((a) => a.kind === 'npc') || (!!sim.content.rooms[sim.state.room] && sim.room.scene.kind !== 'outdoor');

function act(sim: Sim, what: NonNullable<MatterLine['act']>, s: Subject, enter?: (noun?: string) => boolean): boolean {
  const c = sim.content.cold;
  if (what === 'enter') return !!enter?.(s.noun);
  // Whoever of them lies nearest, under the ground and out of the picture.
  if (what === 'bury') {
    const lie = sim.rs.actors.filter((a) => a.ref === s.body && a.act === 'dead').sort((a, b) => Math.hypot(a.x - sim.p.x, a.y - sim.p.y) - Math.hypot(b.x - sim.p.x, b.y - sim.p.y))[0];
    if (!lie) return false;
    sim.rs.actors = sim.rs.actors.filter((a) => a !== lie);
    return true;
  }
  if (!c) return false;
  if (what === 'kindle') {
    if (!sim.afield() || sim.room.scene.kind !== 'outdoor') return false;
    run(sim, [{ run: 'kindle' }]);
    return true;
  }
  const pile = !!s.def && s.def.id !== 'deadfall' && s.def.nouns.includes('woodpile');
  const bits = !!s.def?.id.startsWith('broken.');
  // An armful tied up and put down here already is the first to be picked up; and it is all there is in what is left of something broken up.
  if (!pile && sim.lying().some((t) => t.take === c.fuel)) {
    if (!sim.fits(c.fuel)) return full(sim, c.fuel), true;
    sim.pickUp(c.fuel, 1);
    sim.sound('take');
    return sim.say(sim.text('taken', sim.named(c.fuel, 1))), true;
  }
  if (bits) return sim.say(sim.content.matter!.gatherBits), true;
  if (sim.room.scene.kind !== 'outdoor') return false;
  // A stack that is nobody's is taken once. What has been put by for whoever comes is left there.
  if (pile && s.def!.id === 'woodpile' && pileHere(sim)) {
    if (!sim.fits(c.fuel)) return full(sim, c.fuel), true;
    takePile(sim);
    sim.give(c.fuel);
    sim.sound('take');
    return sim.say(c.words.gatherPile), true;
  }
  if (pile && (/pile|stack/.test(s.word) || !deadwood(sim))) return s.def!.id === 'putby' || s.def!.id === 'annexpile' ? (sim.say(sim.content.settle!.words.leaveIt), true) : false;
  if (!treesHere(sim)) return false;
  gather(sim);
  return true;
}

/** The stack of split logs somebody left at an empty house, if it is still there and there is nobody whose it is. */
export function pileHere(sim: Sim): PropDef | null {
  return unowned(sim) ? pileAt(sim, sim.state.room) : null;
}
/** The same of any place, whoever may be there. */
export function pileAt(sim: Sim, id: string): PropDef | null {
  const p = roomOf(sim.content, id)?.scene.props.find((q) => q.t === 'woodpile');
  return p && !sim.state.rooms[id]?.broken?.some((k) => k.replace('*', '') === key(p)) ? p : null;
}
/** It is an armful, and then it is gone, from the picture as well. */
export function takePile(sim: Sim): void {
  const p = pileHere(sim);
  if (!p) return;
  (sim.rs.broken ??= []).push(`${key(p)}*`);
  sim.rs.gone.push('woodpile');
}

/** Fell a pine: a stump is left of it. False if there is none left here that is tall enough. */
export function fellPine(sim: Sim): boolean {
  const p = pineHere(sim);
  if (p) (sim.rs.broken ??= []).push(`${key(p)}*`);
  return !!p;
}
/** The nearest pine here that would make a trunk. */
export const pineHere = (sim: Sim): PropDef | undefined =>
  unbroken(sim, sim.state.room, sim.room.scene.props).filter((p) => p.t === 'pine').sort((a, b) => Math.hypot(a.x - sim.p.x, (a.y - sim.p.y) * 2) - Math.hypot(b.x - sim.p.x, (b.y - sim.p.y) * 2))[0];

// ---------------------------------------------------------------------------------------------
// Breaking things up

const key = (p: PropDef): string => `${p.t}:${p.x},${p.y}`;

/** The room's props as they stand, with whatever has been broken up lying where it was. */
export function unbroken(sim: Sim, id: string, props: PropDef[]): PropDef[] {
  const broken = sim.state.rooms[id]?.broken;
  const m = sim.content.matter;
  if (!broken?.length || !m) return props;
  // What was burnt or carried off has left nothing to draw; and a tree, a stump.
  return props.filter((p) => p.t === 'pine' || !broken.includes(`${key(p)}*`)).map((p) => (broken.includes(`${key(p)}*`) ? { t: 'stump', x: p.x, y: p.y, seed: p.seed } : p)).map((p) => (broken.includes(key(p)) && m.breaks[p.t] ? { t: m.breaks[p.t].into, x: p.x1 !== undefined ? Math.round((p.x + p.x1) / 2) : p.x, y: p.y1 !== undefined ? Math.round((p.y + p.y1) / 2) : p.y } : p));
}

/** Marks the picture of a room with what has been broken in it. */
export function brokenKey(sim: Sim, id: string): string {
  const b = sim.state.rooms[id]?.broken;
  return b?.length ? `!${b.join('!')}` : '';
}

/** What is left of things broken here, to be looked at and taken hold of. */
export function brokenThings(sim: Sim): ThingDef[] {
  const m = sim.content.matter;
  const b = sim.rs.broken;
  if (!m || !b?.length) return [];
  return unbroken(sim, sim.state.room, sim.room.scene.props).filter((p) => m.broken[p.t]).map((p) => ({ id: `broken.${p.t}`, nouns: m.broken[p.t].nouns, x: p.x, y: p.y, reach: 400, look: m.broken[p.t].look, of: m.broken[p.t].kind }));
}

/** What is left of whatever was broken here, for the look of the place. */
export function brokenAbout(sim: Sim): string {
  const names = [...new Set((sim.rs.broken ?? []).filter((k) => !k.endsWith('*')).map((k) => sim.content.drawn?.[k.split(/[^a-z]/)[0]]?.nouns[0]).filter((n): n is string => !!n))];
  return names.length ? sim.content.matter!.brokenAbout.replace('%s', names.length < 2 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`) : '';
}

/** What is drawn where this thing is, if it can be broken up and has not been: only what is really there, and not something of the same name across the picture. */
function breakable(sim: Sim, d: ThingDef): PropDef | null {
  const m = sim.content.matter!;
  const drawn = sim.content.drawn ?? {};
  const b = sim.rs.broken;
  const p = sim.room.scene.props
    .filter((q) => m.breaks[q.t] && !b?.includes(key(q)) && !b?.includes(`${key(q)}*`) && drawn[q.t]?.nouns.some((n) => d.nouns.includes(n)))
    .sort((a, c) => Math.hypot(a.x - d.x, a.y - d.y) - Math.hypot(c.x - d.x, c.y - d.y))[0];
  return p && Math.hypot(p.x - d.x, p.y - d.y) <= 40 ? p : null;
}

/** Can this be burnt where it stands: dry wood, drawn here, and nobody's? */
export const burnable = (sim: Sim, d: ThingDef): boolean => unowned(sim) && !!sim.content.matter?.breaks[breakable(sim, d)?.t ?? '']?.give;

/** Burn it up: gone from the picture, and where it stood. */
export function burnUp(sim: Sim, d: ThingDef): { x: number; y: number } {
  const p = breakable(sim, d)!;
  (sim.rs.broken ??= []).push(`${key(p)}*`);
  if ((sim.room.things ?? []).some((t) => t.id === d.id)) sim.rs.gone.push(d.id);
  return { x: p.x1 !== undefined ? Math.round((p.x + p.x1) / 2) : p.x, y: p.y1 !== undefined ? Math.round((p.y + p.y1) / 2) : p.y };
}

/** What has been broken here and could be put together again: its name, where it lies, and whether it wants its wood back. */
export function wrecks(sim: Sim): { word: string; nouns: string[]; x: number; y: number; wood: boolean; key: string }[] {
  const m = sim.content.matter;
  if (!m) return [];
  return (sim.rs.broken ?? []).filter((k) => !k.endsWith('*')).flatMap((k) => {
    const p = sim.room.scene.props.find((q) => key(q) === k);
    const d = p && sim.content.drawn?.[p.t];
    return p && d && m.breaks[p.t] ? [{ word: d.nouns[0], nouns: [...d.nouns, ...m.broken[m.breaks[p.t].into].nouns], x: p.x, y: p.y, wood: !!m.breaks[p.t].give, key: k }] : [];
  });
}

/** Put it back as it was. */
export function mendWreck(sim: Sim, w: { key: string; nouns: string[]; x: number; y: number }): void {
  const rs = sim.rs;
  rs.broken = rs.broken!.filter((k) => k !== w.key);
  const own = (sim.room.things ?? []).filter((t) => rs.gone.includes(t.id) && t.nouns.some((n) => w.nouns.includes(n)) && Math.hypot(t.x - w.x, t.y - w.y) <= 40).map((t) => t.id);
  rs.gone = rs.gone.filter((id) => !own.includes(id));
}

function breakUp(sim: Sim, s: Subject, verb: string): boolean {
  const m = sim.content.matter!;
  const d = s.def;
  if (!d || !unowned(sim) || sim.rs.actors.some((a) => hostile(sim, a) && !keeping(sim, a) && sim.within(a.x, a.y, 50))) return false;
  const rs = sim.rs;
  const p = breakable(sim, d);
  if (!p) return false;
  const how = m.breaks[p.t];
  (rs.broken ??= []).push(key(p));
  if ((sim.room.things ?? []).some((t) => t.id === d.id)) rs.gone.push(d.id);
  sim.sound('break');
  sim.say(`${verb === 'attack' ? '' : `${verb.toUpperCase()}. `}${fillIn(verb === 'attack' ? how.say : how.word, s.word)}`);
  if (how.give) {
    const [x, y] = nearestGround(sim.scene(), p.x, p.y + 6, 12);
    sim.putDown(how.give, 1, x, y);
  }
  return true;
}

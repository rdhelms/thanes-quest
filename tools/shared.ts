// What different people say word for word alike. Everybody who can be spoken to is stood in a room and
// told, asked and thanked the things anybody might be: goodbye, sorry, a piece of news of each sort, the
// same again, how it really was, something that is no news, something nobody has a word for, word from
// somebody, what is wanted out in the country, and (those who live out there) their house, their
// neighbours, their wood and food, the season. Names, places, numbers and the news itself are left out
// of what they say to it; and what is left is compared between them.
//
// Used by `npm run qa -- repeats` (VERBOSE=1 prints what is shared, and by whom) and tests/voices.test.ts.

import { command } from '../src/engine/commands';
import { all } from '../src/engine/rules';
import { roomOf, wildId } from '../src/engine/frontier';
import type { Scene } from '../src/engine/scene';
import { Sim } from '../src/engine/sim';
import type { ActorState, CharDef, EnemyDef, Tiding } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';

const DAY = 9600;
const scenes = new Map<string, Scene>();
const stood = new WeakMap<Sim, ActorState>();
/** Whoever it is stays put, whatever the room has to say about who is in it. */
const stay = (s: Sim): void => void (s.rs.actors = [structuredClone(stood.get(s)!)]);
const facts = content.tidings!.facts;
const sites = Object.entries(content.settle!.sites).map(([k, s]) => ({ id: wildId(...(k.split(',').map(Number) as [number, number])), ...s }));
const HOME = 'wild_-3_7';
/** Where each of those who have come to live out there lives. */
const lives = new Map<string, string>([...sites.flatMap((s): [string, string][] => [[s.kin, s.id], [s.who, s.id]]), [content.settle!.home.who, HOME]]);

/** Everybody who has something to say to anything: the people, and whoever keeps a place and can be talked to. */
export function speakers(): { id: string; def: CharDef | EnemyDef; kind: 'npc' | 'enemy' }[] {
  const people = Object.values(content.chars).filter((c) => !c.nouns.includes('dog') && c.id !== 'kneeler' && c.talk);
  const keepers = Object.values(content.enemies).filter((e) => e.nouns?.length && (e.hail || e.leaves === 'silver') && !e.undead);
  return [...people.map((def) => ({ id: def.id, def, kind: 'npc' as const })), ...keepers.map((def) => ({ id: def.id, def, kind: 'enemy' as const }))];
}

/** Somebody, stood by the hero with nobody else about, once it is all over and the country is lived in. */
function beside(who: { id: string; kind: 'npc' | 'enemy' }, flags: Record<string, string | number | boolean> = {}): Sim {
  const s = new Sim(content, { behaviours, scenes });
  const f = s.state.flags;
  s.state.tick = 40 * DAY + 2400;
  Object.assign(f, { 'hearth.lit': true, 'winter.broken': true, 'thaw.home': true, 'gate.open': true, 'home.at': HOME });
  for (const [n, id] of [...sites.map((x) => x.id), HOME].entries()) {
    for (const k of ['roof', 'lit', 'come']) f[`back.${id}.${k}`] = s.state.tick - 4 * DAY + n;
    Object.assign(f, { [`back.${id}.wood`]: 2, [`back.${id}.food`]: 1, [`road.${id}`]: 'ns' });
  }
  f['back.n'] = sites.length + 1;
  for (const id of Object.keys(content.chars)) f[`met.${id}`] = true;
  for (const t of facts) f[`word.f.${t.id}`] = 1;
  Object.assign(f, flags);
  s.enterRoom(lives.get(who.id) ?? 'village', 160, 140);
  const a: ActorState = { id: `${who.kind}:${who.id}`, kind: who.kind, ref: who.id, x: 168, y: 142, dir: 'down', act: 'idle', frame: 0, t: 0, wait: 9999, tx: 168, ty: 142, hp: who.kind === 'enemy' ? content.enemies[who.id].hp : 20, ai: who.kind === 'enemy' ? { post: 1, px: 168, py: 142 } : {} };
  stood.set(s, a);
  stay(s);
  [s.p.x, s.p.y] = [160, 144];
  if (who.kind === 'npc') s.talking = who.id;
  s.drain();
  return s;
}

const put = (s: Sim, line: string): string => (stay(s), (s.typed = line), (s.stated = ''), command(s, line), s.drain().flatMap((e) => (e.t === 'say' ? [e.text] : [])).join(' ').replace(/\s+/g, ' ').trim());

const escaped = (w: string): string => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NAMES = (() => {
  const of = [...Object.values(content.chars).flatMap((c) => [c.name, c.name.replace(/ the .*$/, ''), c.name.replace(/^(The|An?) /, (w) => w.toLowerCase())]), ...Object.values(content.enemies).filter((e) => e.nouns?.length && e.hail).map((e) => `the ${e.name.replace(/^the /i, '').toLowerCase()}`), ...sites.map((s) => roomOf(content, s.id)!.name.replace(/^The /, 'the '))];
  return new RegExp(`\\b(?:${[...new Set(of)].sort((a, b) => b.length - a.length).map(escaped).join('|')})\\b`, 'gi');
})();
/** What is told of the country, whatever the place and whoever lives there; and what the game says of a present. */
const COUNTRY = [...Object.values(content.country!.needs).flatMap((n) => n.told), ...Object.values(content.country!.news).flat(), content.tidings!.text.gift, content.country!.words.gift]
  .map((t) => new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%[a-z]/g, '[^."]+?'), 'gi'));
const NEWS = [...facts.flatMap((t) => [t.is, t.bent ?? '', t.row, t.whose?.we ?? '', t.whose?.you ?? '']), ...content.common!.facts.map((f) => f.says.replace(/^%sky, |, or so.*$/g, '').replace(/^.*%way of here, |\{.*$/g, '')), ...Object.values(content.common!.where)].filter(Boolean).sort((a, b) => b.length - a.length);

/** What is left of a reply without the news in it, or anybody's name. */
export function bare(text: string): string {
  let t = text.replace(/^You (?:start to )?tell [^"]*?(?:\.|who was there\.) /, '').replace(/^You (?:stack|put|unload|count)[^."]*\. /, '');
  for (const n of NEWS) t = t.replace(new RegExp(escaped(n), 'gi'), '~');
  for (const re of COUNTRY) t = t.replace(re, '~');
  return t.replace(NAMES, '~').replace(/\b(?:one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen)\b/gi, '~').replace(/\b(?:north|south|east|west)(?:-(?:east|west))?\b/gi, '~').replace(/(?:\b(?:at|in|on|out|for) )*~(?:[ ,]+(?:~|ridges?|and|of here|back in the valley)(?![\w']))*/g, '~').replace(/\s+/g, ' ').trim();
}
/** Its sentences, as they are heard, of those with enough in them to be known again. */
const sentences = (t: string): string[] =>
  t.replace(/["“”]/g, '').replace(/,? (?:says?|said|asks?) ~(?: [a-z]+ly)?(?=[.,])/g, '').split(/(?<=[.!?])\s+/).map((x) => x.toLowerCase().replace(/[^a-z~' ]+/g, '').trim()).filter((x) => x.split(' ').filter((w) => w !== '~').length >= 5);

/** Those of one camp who are answered for by whoever speaks up in it: "one of them", or the big man. */
const CAMP: Record<string, string> = { bandit: 'a camp', archer: 'a camp', chief: 'a camp', treechief: 'the hanging tree', treebandit: 'the hanging tree', treearcher: 'the hanging tree' };

/** Everything the check has anybody say, by what was said to them. */
export function heardFrom(who: { id: string; def: CharDef | EnemyDef; kind: 'npc' | 'enemy' }): { to: string; text: string }[] {
  const out: { to: string; text: string }[] = [];
  const n = who.def.nouns![0];
  const ask = (to: string, s: Sim, line: string): void => {
    const text = put(s, line);
    if (text) out.push({ to, text });
  };
  let s = beside(who);
  for (let i = 0; i < 3; i++) ask('goodbye', s, 'goodbye');
  for (let i = 0; i < 2; i++) ask('sorry', s, `say sorry to ${n}`);
  for (const t of ['my feet are cold', 'the soup was thin']) ask('no news', beside(who), `tell ${n} ${t}`);
  // A piece of news of each sort, told and told again; those that they have words of their own for are theirs already.
  const told = (t: Tiding): boolean => !(t.over && all(s, t.over));
  for (const t of facts.filter(told)) {
    s = beside(who);
    ask('news', s, `tell ${n} that ${t.is}`);
    if (['good', 'sad'].includes(t.feel)) ask('told again', s, `tell ${n} that ${t.is}`);
  }
  if (who.kind === 'enemy') return out;
  s = beside(who);
  for (let i = 0; i < 6; i++) ask('talked to again', s, `talk to ${n}`);
  for (let d = 1; d < 4; d++) {
    s.state.tick += DAY;
    for (let i = 0; i < 2; i++) ask('talked to another day', s, `talk to ${n}`);
  }
  const other = who.id === 'halla' ? 'marta' : 'halla';
  ask('word from somebody', beside(who, { [`word.m.${other}|${who.id}`]: 1 }), `give ${n} ${other}'s regards`);
  ask('word given', beside(who, { [`word.m.${who.id}|${other}`]: 2 }), `talk to ${n}`);
  for (const w of ['zither', 'taxes']) (s = beside(who)), ask('no idea', s, `ask ${n} about the ${w}`);
  // What anybody knows, and where anybody is, and a place they have never been.
  s = beside(who);
  for (const w of new Set(content.common!.facts.map((x) => x.words.split(' ')[0]))) ask('what anybody knows', s, `ask ${n} about the ${w}`);
  for (const w of ['toke', 'runa', 'brekka', 'odd', 'sigga', 'gorm'].filter((x) => x !== who.id)) ask('where somebody is', s, `ask ${n} about ${w}`);
  s.state.flags['goal.wild_4_4'] = 'wild_4_4';
  ask('a place they have not been', s, `ask ${n} about ${roomOf(content, 'wild_4_4')!.name}`);
  // Out in the country, with the year going round.
  const year = { 'year.tick': 38 * DAY, 'year.day': 40, 'need.farm': 'roof', 'need.farm.from': 38, 'need.farm.near': true };
  ask('what is wanted', beside(who, year), `talk to ${n}`);
  ask('what has happened', beside(who, { 'year.tick': 38 * DAY, 'year.day': 40, 'country.news': `grown|${sites[who.id === sites[0].who ? 1 : 0].id}|39|` }), `talk to ${n}`);
  const at = lives.get(who.id) ?? ({ runa: 'wild_0_5', brekka: 'wild_0_-3', ivar: 'wild_-3_-2', eyvind: 'farm' } as Record<string, string>)[who.id];
  if (!at) return out;
  if (sites.some((x) => x.who === who.id)) for (const need of ['roof', 'hay', 'stack', 'wolves', 'ill', 'stray']) ask('their own trouble', beside(who, { 'year.tick': 38 * DAY, 'year.day': 40, [`need.${at}`]: need, [`need.${at}.from`]: 40, [`need.${at}.near`]: true }), `talk to ${n}`);
  if (sites.some((x) => x.who === who.id)) for (let i = 0; i < 2; i++) ask('thanks for help', beside(who, { 'year.tick': 38 * DAY, 'year.day': 40, [`owed.${at}`]: true, [`way.thanks.${who.id}`]: i }), `talk to ${n}`);
  if (!lives.has(who.id)) return out;
  for (const w of ['roof', 'wood', 'food', 'neighbours', 'family', 'thane', 'night', 'ground', 'winter', 'weather', 'road', 'tracks', 'gift', 'village', 'toll']) ask(`asked about the ${w}`, beside(who), `ask ${n} about the ${w}`);
  for (const [k, laid] of [['short', 0], ['well', 3]] as const) ask(`how they do (${k})`, beside(who, laid ? { [`back.${at}.laid.wood`]: 3, [`back.${at}.laid.food`]: 2 } : {}), `ask ${n} how they are settling`);
  ask('thank you', beside(who), `thank ${n}`);
  return out;
}

/** How much of all that is somebody else's too: whole replies, and single sentences of five words and more. */
export function shared(): { people: number; replies: number; whole: string[]; sentences: number; same: string[]; by: Map<string, { to: string; text: string }[]> } {
  const by = new Map<string, { to: string; text: string }[]>();
  for (const w of speakers()) by.set(w.id, [...(by.get(w.id) ?? []), ...heardFrom(w)]);
  const [whole, parts] = [new Map<string, Set<string>>(), new Map<string, Set<string>>()];
  const add = (m: Map<string, Set<string>>, t: string, id: string): void => void (m.get(t) ?? m.set(t, new Set()).get(t)!).add(CAMP[id] ?? id);
  const to = new Map<string, string>();
  for (const [id, rows] of by)
    for (const r of rows) {
      const b = bare(r.text);
      if (b.length < 12) continue;
      add(whole, b, id), to.set(b, r.to);
      for (const x of sentences(b)) add(parts, x, id), to.set(x, r.to);
    }
  const rows = (m: Map<string, Set<string>>): string[] => [...m].filter(([, w]) => w.size > 1).sort((a, b) => b[1].size - a[1].size).map(([t, w]) => `${to.get(t)}: ${[...w].join(' ')}: ${t}`);
  const [a, b] = [rows(whole), rows(parts)];
  return { people: by.size, replies: whole.size, whole: a, sentences: parts.size, same: b, by };
}

/** Lines in which somebody says what their voice never would, and voices with less to say than others of their kind have. */
export function outOfVoice(): string[] {
  const out: string[] = [];
  const spoken = (t: string): string => (t.match(/["“][^"”]*["”]/g) ?? []).join(' ');
  const settled = new Set([...sites.flatMap((s) => [s.who, s.kin]), content.settle!.home.who]);
  // Whatever most of their kind have an answer for, all of them have (what only some places can come to is left out).
  const of = (group: string[]): string[] => {
    const n = new Map<string, number>();
    for (const id of group) for (const k of Object.keys(content.voices![id]?.says ?? {})) n.set(k, (n.get(k) ?? 0) + 1);
    return [...n].filter(([, c]) => c * 2 > group.length).map(([k]) => k);
  };
  const ids = [...new Set(speakers().map((w) => CAMP[w.id] === undefined || w.id === 'chief' || w.id === 'treechief' || content.voices![w.id] ? w.id : ''))].filter(Boolean);
  // (Only those of the valley are asked what anybody in it knows.)
  const valley = (id: string): boolean => settled.has(id) || !!content.common!.passing[id];
  const plain = ['plain', 'where', 'there', 'unbeen'];
  for (const group of [ids.filter((id) => settled.has(id)), ids.filter((id) => !settled.has(id))])
    for (const k of new Set([...of(group), ...plain])) for (const id of group) if (!(plain.includes(k) && (!valley(id) || content.common!.strangers.includes(id))) && !content.voices![id]?.says[k]?.length) out.push(`${id}: has no words for "${k}"`);
  for (const [id, v] of Object.entries(content.voices!)) for (const [k, ways] of Object.entries(v.says)) for (const w of ways) if (v.never?.test(v.never.source === '"' ? w : spoken(w))) out.push(`${id}, ${k}: ${w}`);
  return out;
}

// Drawn as told: every place, in every season and in every state the story leaves it in, with what is
// said of it held against its picture. LOOK is read, and what a look at each thing there says, sentence
// by sentence; wherever a sentence says something that a picture can bear out (snow or grass, ice or
// open water, a door open or shut or sealed, smoke at a roof, a fire lit or dead, a track, how many
// sheep), the picture as it is painted is asked. The other way about, whatever a picture has that only
// belongs to one season is asked for its season, and whatever is told differently once something has
// happened has to be drawn differently too, or be listed below as nothing that could be seen.
//
//   npm run qa -- drawn <dir>     (<dir>: states kept by STATES=<dir> npm test; RINGS=3; PART=1/4; ONLY=<rooms>; VERBOSE=1 prints every claim)

import { depthOf, roomOf, wildId } from '../src/engine/frontier';
import { LAYERS } from '../src/engine/layers';
import { R } from '../src/engine/palette';
import { PROPS } from '../src/engine/props';
import { PH, PW, type Scene } from '../src/engine/scene';
import { DAY_LENGTH, Sim } from '../src/engine/sim';
import { SEASONS, yearNow } from '../src/engine/thaw';
import type { GameState, PropDef, RoomDef } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { raise } from '../src/game/data/raise';
import '../src/game/all';

/** What there is to be seen in a picture. */
interface Picture {
  sc: Scene;
  /** Everything put into it, by kind and look (`hall`, and `hall:cold`), and how many of each. */
  has: Map<string, number>;
  indoors: boolean;
  season: string;
  /** How much of the ground that can be walked on is this, of 1. */
  ground: (...ramps: number[]) => number;
  /** How much of everything that stands in it is this. */
  standing: (...ramps: number[]) => number;
}
type Test = (p: Picture) => boolean;
const any = (...kinds: string[]): Test => (p) => kinds.some((k) => p.has.has(k));
const none = (...kinds: string[]): Test => (p) => !kinds.some((k) => p.has.has(k));
const both = (...ts: Test[]): Test => (p) => ts.every((t) => t(p));
const count = (kind: string, n: number): Test => (p) => (p.has.get(kind) ?? 0) === n;
const SMOKING = ['hall', 'hall:thaw', 'hall:dry', 'hall:smoke', 'roofsmoke', 'threads:all', 'threads:bent'];
const snowy: Test = (p) => p.ground(R.snow) > 0.35;
const bare: Test = (p) => p.ground(R.snow) < 0.01;
const some: Test = (p) => p.ground(R.snow) > 0.02 && p.ground(R.earth, R.thatch, R.green, R.water, R.stoneW) > 0.1;
const wet: Test = (p) => p.ground(R.ice) < 0.01;

/**
 * What a sentence says, what it is not said in spite of, and how that is drawn. Only what is outside
 * quotation marks is read; `of` keeps a claim to a look at things of those names.
 */
interface Claim { name: string; says: RegExp; but?: RegExp; of?: RegExp; at?: RegExp; shown: Test }
const CLAIMS: Claim[] = [
  // --- The ground
  { name: 'snow lies', says: /^(?:Snow\. |Clean snow|Deep, clean|Snow, |The snow on the bank|Fresh snow|New snow)|under a yard of snow|under snow that nobody|knee-deep in snow/, but: /soft|slush|wet|rot/i, shown: snowy },
  { name: 'the snow is going', says: /\b(?:slush|trodden to mud|left the square brown|what is left of the snow|old snow (?:in|lying))\b/i, shown: some },
  { name: 'there is no snow', says: /^There is none(?: yet)?\.|\b(?:green as far as it goes|grass, up to the shin|short grass|long grass|the grass gone|gone pale and long|dusty and hard|beaten earth)\b/i, but: /floor|swept/i, shown: (p) => p.indoors || bare(p) },
  { name: 'boughs bent with snow', says: /(?:heavy|bent low) with snow|under caps? of snow|hat of snow|line of snow along/, shown: (p) => p.standing(R.snow) > 0.015 },
  { name: 'nothing has snow on it', says: /with new growth on the end|with lichen on them in rings|warm (?:to the hand|on the side the sun)/, shown: (p) => p.standing(R.snow) < 0.004 },
  { name: 'birches', says: /\bbirches\b/i, but: /^(?:"|No\b)|\bno birches|birch-?bark/, at: /^village$/, shown: any('pine:birch') },
  { name: 'yellow leaves', says: /birches are yellow|Birches, gone yellow/i, shown: (p) => p.sc.twigs.some((i) => p.sc.ramp[i] === R.gold) },
  // --- Water
  { name: 'ice', says: /\b(?:frozen (?:grey|grey-green|over|solid|tarn)|the ice (?:goes|on it|of it|booms)|out on the ice|Black ice|Grey ice)\b/i, but: /was frozen|had frozen|frozen (?:in|to)\b|thought|wind|track runs/, of: /^(?:|ice|lake|water|tarn|mere|pond)$/, shown: (p) => p.sc.ramp.includes(R.ice) },
  { name: 'open water', says: /\b(?:clear and shallow|grey and shallow|clear to the bottom|clear brown water|dark water|brown water|no deeper than your knee|low and clear)\b/i, but: /under it|on the ice/, shown: both(wet, (p) => p.sc.ramp.includes(R.water)) },
  { name: 'water on the ice', says: /\bwater (?:goes by on|standing on|lying on|on) (?:the |its )?ice\b/i, of: /^(?:|ice|lake|water|tarn|mere|pond|river)$/, shown: (p) => p.sc.ramp.includes(R.ice) && p.sc.ramp.includes(R.water) },
  { name: 'stones in the river', says: /low and clear between green banks, with stones showing/, shown: any('onriver:low') },
  { name: 'leaves on the river', says: /full between its banks, with leaves going down/, shown: any('onriver:leaves') },
  // --- Houses, doors and smoke
  { name: 'doors open', says: /\b(?:every door standing open|the doors open at both ends)\b/, but: /at night/, shown: any('house:summer') },
  { name: 'door ajar', says: /door standing a hand open/, shown: any('hall:ajar', 'hall:open') },
  { name: 'door sealed', says: /skin of ice runs right round it/, shown: any('hall:drifted') },
  { name: 'door stuck, and no ice', says: /has swollen into its frame/, shown: any('hall:shut') },
  { name: 'grass on the thatch', says: /grass on the thatch|martins building/, shown: any('house:summer') },
  { name: 'onions', says: /onions hung at every door|new thatch at one end/, shown: any('house:autumn') },
  { name: 'no smoke', says: /\bno smoke at (?:all|its roof)|chimney is cold|no smoke over (?:any|one)/i, shown: any('hall:cold', 'hall:drifted', 'hall:ajar', 'hall:shut', 'hall:open', 'town', 'town:thaw', 'cot:cold', 'cot') },
  { name: 'smoke from one roof', says: /one thread of smoke|One grey thread over/, shown: any('threads:one', 'far:smoke') },
  { name: 'smoke from every roof, far off', says: /smoke of eleven roofs|from a good many roofs|from every roof in Hollowmere/, shown: any('threads:all', 'threads:bent', 'far:smokes') },
  { name: 'smoke at every roof', says: /smoke (?:at|standing straight up from|from) every roof|smoke at the roof again/i, shown: both(any(...SMOKING), (p) => !p.has.has('hall:cold') || p.has.has('hall:smoke')) },
  { name: 'smoke bends', says: /\bbending\b/, of: /^smoke$/, shown: (p) => p.has.has('threads:bent') || p.has.has('hall:thaw') || p.has.has('hall:dry') },
  // --- Fire
  { name: 'a fire burning', says: /\b(?:their fire is burning|fire is burning well|forge is roaring|A fire is burning)\b/, shown: (p) => p.sc.flames.length > 0 },
  { name: 'a dead fire', says: /\b(?:hearth is (?:dead|cold)|dead fire|There is no fire on it)\b/, shown: (p) => p.sc.flames.length === 0 },
  // --- Beasts, crops and what else there is to count
  { name: 'three ewes', says: /^Three ewes/, shown: (p) => (p.has.get('sheep') ?? 0) + (p.has.get('sheep:shorn') ?? 0) === 3 },
  { name: 'four ewes', says: /^Four ewes/, shown: (p) => (p.has.get('sheep') ?? 0) + (p.has.get('sheep:shorn') ?? 0) === 4 },
  { name: 'shorn', says: /with their wool off/, shown: both(any('sheep:shorn'), none('sheep')) },
  { name: 'two haystacks', says: /two (?:new )?haystacks/i, shown: count('haystack', 2) },
  { name: 'barley up', says: /barley stands to the thigh/, shown: any('barley') },
  { name: 'barley cut', says: /all stubble, with geese/, shown: both(any('barley:stubble'), any('fowls:geese')) },
  { name: 'hens', says: /\bhens in the square/, shown: any('fowls') },
  { name: 'got under cover', says: /has to be got under cover/, shown: any('harvest') },
  { name: 'a man of snow', says: /figure (?:made|built) (?:out )?of (?:the last good )?snow|^A man of snow\b|building something out of the last good snow/, but: /clear and hard/, shown: any('snowman') },
  { name: 'a man of ice', says: /frozen as clear and hard as a bottle/, shown: any('snowman:ice') },
  { name: 'what is left of him', says: /^Two stones and a (?:scrap|strip) of/, shown: any('remains') },
  { name: 'built of sticks', says: /building something out of sticks/, shown: any('sticks') },
  { name: 'wood being stacked', says: /children are stacking wood/, shown: any('sticks:stack') },
  { name: 'a sledge', says: /^A (?:loaded )?sledge\b|stand by a sledge/, shown: (p) => [...p.has.keys()].some((k) => /^(?:sledge|load|timbers)/.test(k)) },
  { name: 'a stall', says: /a stall with a striped awning/, shown: any('stall') },
  // --- Ways
  { name: 'a trodden path', says: /^A (?:trodden )?path\b(?! of boot prints)|^Paths of|path forks|one going north that nobody/, shown: any('path') },
  { name: 'the road is under snow', says: /old road runs on north, straight, under snow/, shown: both(any('oldroad'), none('oldroad:flags')) },
  { name: 'the road shows', says: /flags? (?:of the old road|showing)|old flags/i, at: /^(?:oldroad|farroad|northgate)$/, shown: any('oldroad:flags') },
  { name: 'a wall of snow, hanging', says: /there is a wall of them|a whole sky of snow, stopped/, shown: any('hangsnow', 'hangsnow:wall') },
  { name: 'prints', says: /^The footprints go on/, shown: any('prints:boots') },
];

/** What only one time of year has, whatever is said: what is in the picture, and when it may be. */
const ONLY: [string, RegExp][] = [
  ['barley', /summer/], ['barley:stubble', /autumn/], ['fowls', /summer/], ['fowls:geese', /autumn/], ['house:summer', /summer/], ['house:autumn', /autumn/], ['sheep:shorn', /summer/],
  ['remains', /summer|autumn/], ['harvest', /autumn/], ['onriver:low', /summer/], ['onriver:leaves', /autumn/], ['hall:drifted', /winter|spring/], ['threshold', /winter/], ['rime', /winter/],
];

/** What each thing that can be raised is, once it stands. */
const WORKS: Record<string, string[]> = { bridge: ['archbridge'], mill: ['mill'], beacon: ['beacon', 'beacon:lit'], drove: ['drystone'], hall: ['lamppost'] };

/** Told differently once something has happened, and nothing to be seen in a picture of the place. */
const UNSEEN: Record<string, string> = {
  'farm.sheep': 'how they hold their heads',
  'tower.cache': 'what is in the chest, which is shut',
  'hall.cup': 'whose place it is: the cup stands on the table',
  'hall.seat': 'whose place it is',
  'hollow.ROOM': 'the hero kneels, who is drawn over the picture',
  'bier.thing': 'nothing on the sledge is touched',
};

/** Everything that is painted, noted down as it is. */
let noted: string[] = [];
let listening = false;
function listen(): void {
  if (listening) return;
  listening = true;
  const lookOf = (d: unknown): string => ((d as PropDef)?.v ? `:${(d as PropDef).v}` : '');
  for (const [k, impl] of Object.entries(PROPS)) {
    const draw = impl.draw;
    impl.draw = (sc, p, def) => (noted.push(k + lookOf(p)), draw(sc, p, def));
  }
  for (const [k, draw] of Object.entries(LAYERS)) LAYERS[k] = (sc, l, def) => (noted.push(k), draw(sc, l, def));
}

function picture(sim: Sim, id: string): Picture {
  listen();
  noted = [];
  // (Painted anew each time, whatever is kept: what is painted is what is counted.)
  let sc: Scene | null = null;
  const painting = sim['draws'](id, 'drawn');
  for (;;) {
    const step = painting.next();
    if (step.done) { sc = step.value; break; }
  }
  const has = new Map<string, number>();
  for (const k of noted) has.set(k, (has.get(k) ?? 0) + 1);
  const share = (of: (i: number) => boolean) => (...ramps: number[]): number => {
    let n = 0;
    let all = 0;
    for (let i = 0; i < PW * PH; i++) if (of(i)) all++, ramps.includes(sc!.ramp[i]) && n++;
    return all ? n / all : 0;
  };
  const def = roomOf(content, id)!.scene;
  return { sc: sc!, has, indoors: def.kind === 'indoor', season: seasonOf(sim), ground: share((i) => !sc!.pri[i] && i >= def.walkTop * PW), standing: share((i) => sc!.pri[i] > 60) };
}

const seasonOf = (sim: Sim): string => yearNow(sim)?.season ?? (sim.state.flags['winter.broken'] ? 'spring' : 'winter');
const sentences = (t: string): string[] => t.replace(/"[^"]*"?/g, ' ').replace(/⟦[^¦]*¦([^¦]*)¦[^⟧]*⟧/g, '$1').replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+/).filter(Boolean);

/** What is wrong with one place, as it is now. */
export function drawnWrong(sim: Sim, where: string, note: (name: string, text: string, ok: boolean) => void = () => {}): string[] {
  const id = sim.state.room;
  const bad: string[] = [];
  const p = picture(sim, id);
  const read: [string, string[]][] = [];
  sim.drain();
  const ask = (line: string): string => (sim.step([{ t: 'say', line }]), sim.drain().flatMap((e) => (e.t === 'say' ? [e.text] : [])).join(' '));
  read.push(['', sentences(ask('look'))]);
  for (const t of sim.things()) if (t.nouns?.length) read.push([t.nouns[0], sentences(ask(`look ${t.nouns[0]}`))]);
  const told = new Set<string>();
  for (const [noun, lines] of read)
    for (const s of lines)
      for (const c of CLAIMS) {
        if (told.has(`${c.name}|${s}`) || !c.says.test(s) || c.but?.test(s) || (c.of && !c.of.test(noun)) || (c.at && !c.at.test(id))) continue;
        told.add(`${c.name}|${s}`);
        const ok = c.shown(p);
        note(c.name, s, ok);
        if (!ok) bad.push(`${where}: told "${s.slice(0, 160)}" (${c.name}), and drawn otherwise`);
      }
  for (const [kind, when] of ONLY) if (p.has.has(kind) && !when.test(p.season)) bad.push(`${where}: ${kind} is drawn in the ${p.season}`);
  // Snow on the ground, or none, for the time of year; the far north has its own words.
  if (!p.indoors && !content.thaw!.told.includes(id)) {
    const snow = p.ground(R.snow);
    if (/summer|autumn/.test(p.season) && snow > 0.01) bad.push(`${where}: snow on ${(snow * 100).toFixed(0)}% of the ground in the ${p.season}`);
  }
  return bad;
}

/** Every flag that the words of a place hang on, that its picture does not. */
export function toldOnly(): string[] {
  const flags = (o: unknown): string[] => {
    if (!o || typeof o !== 'object') return [];
    const c = o as Record<string, unknown>;
    return [...(typeof c.flag === 'string' ? [c.flag] : []), ...Object.values(c).flatMap(flags)];
  };
  const out: string[] = [];
  const go = (id: string, words: { id: string; of: object }[], drawn: unknown): void => {
    const shown = new Set(flags(drawn));
    for (const w of words)
      for (const row of [...((w.of as RoomDef).lookWhen ?? []), ...((w.of as RoomDef).lookParts ?? [])]) {
        const on = flags(row.if);
        if (on.length && !on.some((f) => shown.has(f)) && !UNSEEN[`${id}.${w.id}`]) out.push(`${id}.${w.id}: told by ${on.join(', ')}, which the picture never asks: ${String(row.look).slice(0, 140)}`);
      }
  };
  for (const [id, r] of Object.entries(content.rooms)) go(id, [{ id: 'ROOM', of: r }, ...(r.things ?? []).map((t) => ({ id: t.id, of: t }))], [r.scene.when, r.npcs, r.spawns, r.things?.map((t) => t.if)]);
  for (const s of content.frontier?.sights ?? []) go(s.id, s.thing ? [{ id: 'thing', of: s.thing }] : [], [s.when, (s as { life?: unknown }).life]);
  return out;
}

/** A state of the game, put on to a season after the end. */
export function inSeasonOf(state: GameState, season: (typeof SEASONS)[number]): GameState {
  const s: GameState = JSON.parse(JSON.stringify(state));
  const k = SEASONS.indexOf(season);
  s.tick = Math.round(DAY_LENGTH * (Math.max(40, Math.ceil(s.tick / DAY_LENGTH)) + 0.3));
  Object.assign(s.flags, { 'home.done': true, 'hall.thaw': false, 'marta.thaw': true, 'year.tick': s.tick - (k * content.year!.days + 2) * DAY_LENGTH });
  return s;
}

/** How much of it: which part of so many, only these places, how far out into the wild, and whether every claim is printed. */
export interface Sweep { part?: string; only?: string[]; rings?: number; aloud?: boolean }

export function drawnCheck(states: [string, GameState][], { part = '1/1', only, rings = 3, aloud }: Sweep = {}, out: (line: string) => void = console.log): { places: number; claims: number; bad: string[] } {
  const [nth, of] = part.split('/').map(Number);
  const end = states.at(-1)![1];
  const runs: [string, GameState, boolean][] = [...states.map(([n, s]): [string, GameState, boolean] => [n, s, n === states[0][0]]), ...SEASONS.map((s): [string, GameState, boolean] => [`the ${s} after`, inSeasonOf(end, s), true])];
  const wild: string[] = [];
  for (let y = -rings; y <= rings; y++) for (let x = -rings; x <= rings; x++) if (depthOf(content, x, y) > 0 && roomOf(content, wildId(x, y))) wild.push(wildId(x, y));
  // Each kind of sight, wherever the nearest of it is, once it has been seen to.
  const bad = new Map<string, number>();
  let places = 0;
  let claims = 0;
  const tell = (list: string[]): void => { for (const b of list) bad.set(b, (bad.get(b) ?? 0) + 1); };
  let k = 0;
  for (const [name, state, far] of runs)
    for (const id of [...Object.keys(content.rooms), ...(far ? wild : [])]) {
      if (only ? !only.includes(id) : k++ % of !== nth - 1) continue;
      const seen = roomOf(content, id)!.things?.flatMap((t) => (['shuthouse', 'watcher', 'lamp'].includes(t.id) ? [t.id] : [])) ?? [];
      for (const after of seen.length ? [false, true] : [false]) {
        const sim = new Sim(content, { saved: JSON.parse(JSON.stringify(state)), behaviours });
        sim.state.flags['sky.is'] = 'overcast';
        sim.state.flags.gentle = true;
        if (after) Object.assign(sim.state.flags, { 'sight.shuthouse': true, 'watcher.hard': true, 'sight.lamp': true });
        sim.enterRoom(id, 160, 150);
        if (sim.state.room !== id) continue;
        places++;
        tell(drawnWrong(sim, `${id}, ${name}${after ? ', seen to' : ''}`, (c, text, ok) => {
          claims++;
          if (aloud) out(`${ok ? '  ' : '! '}${id}, ${name}: [${c}] ${text.slice(0, 140)}`);
        }));
      }
    }
  // What the player has had built is there once it is, and not before.
  if (nth === 1) for (const w of raise.works) {
    for (const up of [false, true]) {
      const sim = new Sim(content, { saved: inSeasonOf(end, 'summer'), behaviours });
      if (up) Object.assign(sim.state.flags, { [`raise.${w.id}`]: 1, [`raise.${w.id}.at`]: w.stages.length, [`raised.${w.room}`]: w.id });
      sim.enterRoom(w.room, 160, 150);
      places++;
      if (any(...WORKS[w.id])(picture(sim, w.room)) !== up) tell([`${w.room}: ${w.name} is ${up ? 'built, and not drawn' : 'drawn, and not built'}`]);
    }
  }
  if (nth === 1) tell(toldOnly());
  for (const b of bad.keys()) out(b);
  out(`drawn: ${places} pictures in ${runs.length} states and seasons, ${claims} things said that a picture can bear out; ${bad.size} drawn otherwise.`);
  return { places, claims, bad: [...bad.keys()] };
}

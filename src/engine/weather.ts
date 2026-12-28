// The weather out in the country (Content.weather). It changes on its own, a spell at a time, the
// same in every game: clear, overcast, light snow, heavy snow, a hard wind, a blizzard, freezing fog.
// Everything out there answers to it by rules a player can learn: the cold bites harder in the
// wind and less under cloud; new snow fills prints and wind scours them; animals get under cover
// before a storm; fog and snow shorten how far anybody can see, either way; a spark will not take
// in a wind with nothing to break it, and smoke leans; some things grow only to be seen in some
// weather. It is shown in the picture, named by LOOK, and foretold by signs and by people.
//
// None of it out in the valley, which keeps its own calm; none in the places where a story is told
// in the weather it was written with; and on gentle, it is only to be looked at.

import { all } from './rules';
import { cellOf, countryAt, depthOf, kindAt, parseWild } from './frontier';
import { hasPerk } from './growth';
import { mix } from './noise';
import { windowNear } from './settle';
import { DAY_LENGTH, type Sim } from './sim';
import { thawAt, thawedSince, thawing, yearNow, type Season } from './thaw';
import type { Content, Cond, LayerDef, RoomDef, Rule, SkyDef, SkyKind, SpawnDef, ThingDef, WeatherDef } from './types';

// ---------------------------------------------------------------------------------------------
// What the weather is, when

const seqs = new WeakMap<object, SkyKind[]>();

type Table = Pick<WeatherDef, 'first' | 'next'>;

/** The weather in the country in a given spell, counted from the start of the game; or, with a table of its own, from the end of the winter, or from the start of a season. */
function spell(c: Content, k: number, w: Table = c.weather!): SkyKind {
  let seq = seqs.get(w);
  if (!seq) seqs.set(w, (seq = []));
  while (seq.length <= k) {
    const i = seq.length;
    if (i < w.first.length) {
      seq.push(w.first[i]);
      continue;
    }
    const prev = seq[i - 1];
    const opts = w.next[prev]!;
    const total = opts.reduce((n, [, p]) => n + p, 0);
    let roll = (mix(i, c.frontier?.seed ?? 1, 6007) / 4294967296) * total;
    let kind = opts[opts.length - 1][0];
    for (const [k2, p] of opts) if ((roll -= p) < 0) {
      kind = k2;
      break;
    }
    // A storm blows itself out: never more than two spells of it running.
    if (kind === 'blizzard' && seq[i - 1] === 'blizzard' && seq[i - 2] === 'blizzard') kind = 'heavy';
    seq.push(kind);
  }
  return seq[k];
}

/**
 * What the weather of the whole country comes out as where the player is: the countries beyond the
 * first wall each make something of their own of it (RegionDef.sky), a spell at a time.
 */
function madeOf(sim: Sim, k: SkyKind, slot: number): SkyKind {
  const at = parseWild(sim.state.room);
  const turn = at && countryAt(sim.content, ...at)?.sky?.[k];
  return turn && mix(slot, 17, sim.content.frontier!.seed, 6011) % 100 < turn[1] ? turn[0] : k;
}

/** The weather out where the player is, at a tick: forced, for a test or a look, by the flag `sky.is`. */
export function skyAt(sim: Sim, tick = sim.state.tick): SkyKind {
  const forced = sim.state.flags['sky.is'];
  if (typeof forced === 'string' && sim.content.weather?.kinds[forced as SkyKind]) return forced as SkyKind;
  // Somebody has blown a horn at it (deepuse.ts).
  if (Number(sim.state.flags['sky.calm'] ?? 0) > tick) return 'clear';
  return madeOf(sim, skyOver(sim, tick), Math.floor(Math.max(0, tick) / sim.content.weather!.slot));
}

/** The weather of the country as a whole. */
function skyOver(sim: Sim, tick: number): SkyKind {
  const slot = sim.content.weather!.slot;
  const now = Math.floor(Math.max(0, tick) / slot);
  if (!thawing(sim)) return spell(sim.content, now);
  // Above the snow line, the thaw's rain falls as snow.
  const y = yearNow(sim, tick);
  if (y && y.season !== 'spring') return spell(sim.content, Math.floor(y.into / slot), yearly(sim, y.season, y.n));
  const k = y?.n ? spell(sim.content, Math.floor(y.into / slot), yearly(sim, 'spring', y.n)) : spell(sim.content, Math.max(0, now - Math.floor(thawedSince(sim) / slot)), sim.content.weather!.thaw!);
  return k === 'rain' && !thawAt(sim) ? 'snow' : k;
}

const tables = new WeakMap<object, Map<number, Table>>();
/** The weather of one season of one year: each begins in its own way, and no two years go on the same. */
function yearly(sim: Sim, season: Season, n: number): Table {
  const w = sim.content.weather!;
  const own = season === 'spring' ? w.thaw! : sim.content.year!.weather[season];
  let all_ = tables.get(own);
  if (!all_) tables.set(own, (all_ = new Map()));
  let t = all_.get(n);
  // (A year of its own is told by where in its first spells it starts.)
  const skip = (n >> 2) % Math.max(1, own.first.length - 2);
  if (!t) all_.set(n, (t = { first: own.first.slice(skip), next: own.next ?? w.next }));
  return t;
}

/** The weather out in the country just now, wherever the player is. */
export const skyNow = (sim: Sim): SkyKind => skyAt(sim);

/** A kind of weather as it is here: the winter's, or the thaw's where that has got to. */
function defOf(sim: Sim, k: SkyKind): SkyDef {
  const w = sim.content.weather!;
  const mild = thawAt(sim) ? w.thaw?.kinds[k] : undefined;
  const y = yearNow(sim);
  const own = y && y.season !== 'spring' ? sim.content.year!.weather[y.season].kinds?.[k] : undefined;
  return mild || own ? { ...w.kinds[k], ...mild, ...own } : w.kinds[k];
}

/** Is there weather out in the country at all: a game with it, and either the winter still on or a thaw with weather of its own. */
export function weatherOn(sim: Sim): boolean {
  const c = sim.content;
  return !!c.weather && (!!c.weather.thaw || !(c.calm && all(sim, c.calm)));
}

/** Is the weather here, where the player stands: out of doors beyond the valley, not where a story keeps its own. */
export function skyOn(sim: Sim, id = sim.state.room): boolean {
  if (!weatherOn(sim)) return false;
  const c = sim.content;
  const at = cellOf(c, id);
  if (!at || depthOf(c, at[0], at[1]) <= 0) return false;
  const room = id === sim.state.room ? sim.room : null;
  if (!room || room.scene.kind !== 'outdoor' || room.hung) return false;
  if (c.weather!.keep.includes(id)) return false;
  const spare = c.cold?.spare;
  return !(spare && all(sim, spare));
}

/** Does the weather here do anything but look: on gentle, it is only to be looked at. */
export function skyBites(sim: Sim): boolean {
  return skyOn(sim) && !sim.state.flags.gentle;
}

/** Out beyond the valley, under a roof or under the ground: the weather goes on outside. Not on gentle. */
function outThere(sim: Sim): boolean {
  return weatherOn(sim) && sim.afield() && !sim.state.flags.gentle && !(sim.content.cold?.spare && all(sim, sim.content.cold.spare));
}

/** The weather here, if there is any; or null. */
export function skyHere(sim: Sim): SkyKind | null {
  return skyOn(sim) ? skyNow(sim) : null;
}

/** For a moment, said SOL: the cloud broken, or the fog lifted. Said VETH in a fog: torn open. */
const broken = (sim: Sim): boolean => Number(sim.state.flags['sky.sol'] ?? 0) > sim.state.tick;
const gusted = (sim: Sim): boolean => Number(sim.state.flags['sky.gust'] ?? 0) > sim.state.tick;
export const stilled = (sim: Sim): boolean => Number(sim.state.flags.stilled ?? 0) > sim.state.tick;

/** Is something a spell did to this place (a flag holding the room and the tick it wears off) still so? */
export function spelt(sim: Sim, flag: string, room = sim.state.room): boolean {
  const [at, until] = String(sim.state.flags[flag] ?? '').split('|');
  return at === room && Number(until) > sim.state.tick;
}

/** Are the player's eyes made clear, by a draught or the Light spell: a fog thinner, and prints plainer? */
export const sharpEyed = (sim: Sim): boolean => Number(sim.state.flags.clear ?? 0) > sim.state.tick;

/** Is the air held still round the player by the Ward spell? */
export const airStill = (sim: Sim): boolean => Number(sim.state.flags.ward ?? 0) > sim.state.tick;

/** How open a place is to the wind: more the further out from home. */
function exposure(sim: Sim): number {
  const at = cellOf(sim.content, sim.state.room);
  const d = at ? depthOf(sim.content, at[0], at[1]) : 0;
  return Math.max(0.55, Math.min(1.5, 0.55 + 0.15 * (d - 1)));
}

/** How hard the wind blows here, 0 to about 3: none at home or while ISKA holds the air. */
export function windHere(sim: Sim): number {
  if (!weatherOn(sim) || stilled(sim)) return 0;
  const at = cellOf(sim.content, sim.state.room);
  if (!at || depthOf(sim.content, at[0], at[1]) <= 0) return 0;
  // Where a place keeps its own weather, it is a clear day's wind there.
  const k = skyOn(sim) ? skyNow(sim) : 'clear';
  return Math.min(3, defOf(sim, k).wind * exposure(sim));
}

/** The wind over a roof out beyond the valley, as it blows on whoever is not under it; none over a roof at home. */
export const windOver = (sim: Sim): number => (outThere(sim) && !stilled(sim) ? Math.min(3, defOf(sim, skyNow(sim)).wind * exposure(sim)) : 0);

/** The cold's bite here, against a clear day, by day and by night: cloud keeps the night's cold in. */
export function skyBite(sim: Sim): { bite: number; night: number } {
  if (!skyOn(sim)) return { bite: 1, night: 1 };
  const d = defOf(sim, skyNow(sim));
  return broken(sim) ? { bite: d.bite, night: 1 } : { bite: d.bite, night: d.night };
}

/** Is the country's own kind here open to the wind, with nothing to break it? */
export function exposed(sim: Sim, id = sim.state.room): boolean {
  const at = parseWild(id) ?? cellOf(sim.content, id);
  const kind = at ? kindAt(sim.content, at[0], at[1]) : null;
  return !!kind && sim.content.weather!.exposed.includes(kind);
}

/**
 * How far can be seen from where the player stands, as the fight measures it (depth counting
 * double); 0 for as far as the picture goes. SOL lifts it for a moment, and so does VETH in a fog.
 */
export function sightHere(sim: Sim): number {
  const k = skyHere(sim);
  if (!k) return 0;
  const d = defOf(sim, k);
  if (!d.sight) return 0;
  // A lit window shows through whatever there is between.
  if (windowNear(sim)) return k === 'fog' ? 0 : d.sight * 2;
  // Eyes made clear by a draught see twice as far through a storm, and through a fog as if it were not there.
  if (Number(sim.state.flags.clear ?? 0) > sim.state.tick) return k === 'fog' ? 0 : d.sight * 2;
  if (broken(sim) || (gusted(sim) && k === 'fog')) return k === 'blizzard' ? d.sight * 2 : 0;
  return d.sight;
}

/**
 * How far off something is, to be seen in a fog: what is further back counts double, as the fight
 * measures it, and what is between the player and whoever is looking on (lower in the picture)
 * counts for less, as does what is off to the side.
 */
export function sightDist(dx: number, dy: number): number {
  return Math.hypot(dx * 0.7, dy < 0 ? dy * 2 : dy * 0.6);
}
/** The two parts of that, squared: they add up to it, squared. */
export const squareAcross = (dx: number): number => (dx * 0.7) ** 2;
export const squareAlong = (dy: number): number => (dy < 0 ? dy * 2 : dy * 0.6) ** 2;

/** Can something at this spot be made out from where the player stands? */
export function seenFrom(sim: Sim, x: number, y: number): boolean {
  const r = sightHere(sim);
  return !r || sightDist(x - sim.p.x, y - sim.p.y) <= r + 30;
}

/** Is the skyline lost: whatever stands far off on it cannot be made out. */
export function skylineLost(sim: Sim): boolean {
  const r = sightHere(sim);
  return r > 0 && r < 200;
}

/** What something living keeps to its own ground notices from no further off than can be seen. */
export function noticeIn(sim: Sim, d: number): number {
  if (!skyBites(sim)) return d;
  const r = sightHere(sim);
  return r ? Math.min(d, r + 10) : d;
}

// ---------------------------------------------------------------------------------------------
// What is coming

/** The spells to come, from the one after this. */
function coming(sim: Sim, n: number): SkyKind[] {
  const slot = sim.content.weather!.slot;
  const t = sim.state.tick;
  return Array.from({ length: n }, (_, k) => skyAt(sim, t + slot * (k + 1)));
}

export const STORMY: SkyKind[] = ['heavy', 'blizzard'];
const FALLING: SkyKind[] = ['snow', 'heavy', 'blizzard'];
const WET: SkyKind[] = [...FALLING, 'rain'];

/** What the weather is going to do over the next half day or so, as anybody who knows the signs would put it. */
export function ahead(sim: Sim): 'storm' | 'snow' | 'rain' | 'wind' | 'fog' | 'clearing' | 'fair' {
  const now = skyNow(sim);
  const next = coming(sim, 3);
  if (STORMY.includes(now)) return STORMY.includes(next[0]) ? 'storm' : 'clearing';
  if (next.includes('blizzard')) return 'storm';
  if (next.slice(0, 2).includes('rain')) return now === 'rain' ? 'fair' : 'rain';
  if (next.slice(0, 2).some((k) => FALLING.includes(k))) return now === 'snow' && !next.slice(0, 2).some((k) => STORMY.includes(k)) ? 'fair' : 'snow';
  if (next.slice(0, 2).includes('wind')) return now === 'wind' ? 'fair' : 'wind';
  if (next.slice(0, 2).includes('fog')) return now === 'fog' ? 'fair' : 'fog';
  if (now === 'fog' || now === 'snow' || now === 'rain') return 'clearing';
  return 'fair';
}

/** Is a storm on, or close enough that anything with sense is already under cover? */
export function stormNear(sim: Sim): boolean {
  if (!weatherOn(sim) || sim.state.flags.gentle) return false;
  const now = skyNow(sim);
  if (now === 'blizzard') return true;
  return skyAt(sim, sim.state.tick + Math.round(sim.content.weather!.slot / 2)) === 'blizzard';
}

/** The signs of what is coming that can be read here, as LOOK says them. */
export function signs(sim: Sim, ravens: boolean): string[] {
  const k = skyHere(sim);
  if (!k) return [];
  const w = sim.content.weather!.words;
  const a = ahead(sim);
  const night = sim.daylight() < 0.35;
  const clear = !defOf(sim, k).cloud;
  const out: string[] = [];
  // What is coming shows before it comes, not while it is here.
  const before = !STORMY.includes(k);
  if ((a === 'storm' || a === 'snow' || a === 'rain') && night && clear) out.push(String(w.ring));
  if (a === 'storm' && !night && before) out.push(String(w.backing));
  if ((a === 'snow' || a === 'rain') && !night && !WET.includes(k)) out.push(String(w.tops));
  if (a === 'storm' && ravens && before) out.push(String(w.ravensLow));
  if (a === 'fog') out.push(String(w.fogComing));
  if (a === 'clearing') out.push(String(w.clearing));
  return out;
}

/** Ravens fly low before a storm. */
export const flyLow = (sim: Sim): boolean => weatherOn(sim) && ahead(sim) === 'storm' && !STORMY.includes(skyNow(sim));

/** Is the ring round the moon to be drawn: a clear night with snow coming. */
export function moonRing(sim: Sim): boolean {
  const k = skyHere(sim);
  if (!k || defOf(sim, k).cloud || sim.daylight() >= 0.35) return false;
  const a = ahead(sim);
  return a === 'storm' || a === 'snow' || a === 'rain';
}

// ---------------------------------------------------------------------------------------------
// Prints, and what grows

/**
 * Are the prints here filled by new snow, or scoured off by the wind? Heavy snow fills them, and
 * light snow in time; for a while after it stops, until something walks again, they stay filled.
 * A wind scours them off open country while it blows. VETH sweeps the new snow off for a while.
 * In a thaw it is the rain that takes them, and a wind does nothing to mud.
 */
export function filled(sim: Sim): false | 'snow' | 'wind' | 'rain' {
  const by = snowed(sim);
  // The Light spell, held low, shows the edges of prints through new snow; it cannot put back what a wind took.
  return by === 'snow' && spelt(sim, 'sky.lit') ? false : by;
}

/** Is the ground here under new snow, or scoured by the wind, or washed by the rain, whatever can be made out through it? */
export function snowed(sim: Sim): false | 'snow' | 'wind' | 'rain' {
  if (!skyBites(sim) || hasPerk(sim, 'readsbeasts')) return false;
  const sw = String(sim.state.flags['sky.swept'] ?? '').split('|');
  if (sw[0] === sim.state.room && Number(sw[1]) > sim.state.tick) return false;
  const slot = sim.content.weather!.slot;
  const t = sim.state.tick;
  const forced = typeof sim.state.flags['sky.is'] === 'string';
  const into = forced ? slot : t % slot;
  const [now, was] = [skyAt(sim, t), skyAt(sim, t - slot)];
  if (now === 'rain') return into > slot / 5 || was === 'rain' ? 'rain' : false;
  if (was === 'rain' && into < slot / 2 && !forced) return 'rain';
  if (thawAt(sim)) return false;
  if ((now === 'wind' || now === 'blizzard') && exposed(sim)) return 'wind';
  if (STORMY.includes(now) && into > slot / 5) return 'snow';
  if (now === 'snow' && FALLING.includes(was)) return 'snow';
  if (STORMY.includes(was) && into < slot / 2 && !forced) return 'snow';
  return false;
}

/** Has a wind or a storm been over the country in the last quarter of a day, or is one now: what it has scoured or thrown up is lying there. */
function blown(sim: Sim): boolean {
  const slot = sim.content.weather!.slot;
  return [0, 1, 2].some((k) => sim.state.tick - k * slot >= 0 && ['wind', 'blizzard'].includes(skyAt(sim, sim.state.tick - k * slot)));
}

/** Does a plant that grows here show in this weather: some only under a clear sky, some only where no new snow lies. */
export function plantShows(sim: Sim, item: string): boolean {
  const need = sim.content.weather?.plants[item];
  if (sim.content.weather?.thaw?.gone.includes(item) && thawAt(sim) > 1) return false;
  if (!need || !skyBites(sim)) return true;
  if (need === 'clear') return !defOf(sim, skyNow(sim)).cloud || broken(sim);
  if (need === 'blown') return blown(sim);
  // New snow melted off with the Flame spell shows what it had covered; the Light spell only shows prints.
  return spelt(sim, 'sky.melt') || snowed(sim) !== 'snow';
}

/**
 * Prints in a place are drawn only while no new snow lies on them; whatever reads them, and
 * following them, answers to the snow too. Laid over a place once it is made, as the animals are.
 */
export function weatherPass(c: Content, def: RoomDef): RoomDef {
  const w = c.weather;
  if (!w) return def;
  const FILLED: Cond = { sky: 'filled' };
  const CLEAN: Cond = { not: FILLED };
  const isPrints = (l: LayerDef): boolean => l.t === 'prints';
  const layers = def.scene.layers.filter((l) => !isPrints(l));
  const own = def.scene.layers.filter(isPrints);
  const when = (def.scene.when ?? []).map((e) => (e.layers?.length && e.layers.every(isPrints) && !e.props?.length ? { ...e, if: [...e.if, CLEAN] } : e));
  if (own.length) when.unshift({ if: [CLEAN], layers: own });
  const tracks = (def.things ?? []).some((t) => t.nouns.includes('tracks') && ['trail', 'prints', 'herdway'].includes(t.id));
  if (!own.length && !tracks) return def;
  const words = w.words;
  const snowLook = String(words.filledTracks);
  const windLook = String(words.scouredTracks);
  const rainLook = String(words.rainedTracks);
  const WIND: Cond = { sky: 'filled:wind' };
  const RAIN: Cond = { sky: 'filled:rain' };
  const things: ThingDef[] = (def.things ?? []).map((t) =>
    t.nouns.includes('tracks') && ['trail', 'prints', 'herdway'].includes(t.id)
      ? { ...t, lookWhen: [{ if: [RAIN], look: rainLook }, { if: [WIND], look: windLook }, { if: [FILLED], look: snowLook }, ...(t.lookWhen ?? [])], tryWhen: [{ if: [FILLED], try: [] }, ...(t.tryWhen ?? [])] }
      : t,
  );
  const TRACKING: Cond = { flag: 'tracking' };
  const rules: Rule[] = (def.rules ?? []).map((r) => (r.enter && r.if?.some((x) => 'flag' in x && x.flag === 'tracking') ? { ...r, if: [...r.if, CLEAN] } : r));
  const FOLLOW = ['follow', 'follow tracks', 'follow wolf', 'follow bear', 'follow bandit', 'follow person', 'follow sledge', 'follow stag', 'follow tracks stag', 'backtrack', 'backtrack tracks', 'age tracks', 'age'];
  rules.unshift(
    { on: FOLLOW, if: [RAIN], do: [{ say: String(words.rainedFollow) }] },
    { on: FOLLOW, if: [WIND], do: [{ say: String(words.scouredFollow) }] },
    { on: FOLLOW, if: [FILLED], do: [{ say: String(words.filledFollow) }] },
    { enter: true, if: [TRACKING, RAIN], do: [{ note: String(words.rainedTrail) }, { set: 'tracking', to: false }] },
    { enter: true, if: [TRACKING, FILLED], do: [{ note: String(words.lostTrail) }, { set: 'tracking', to: false }] },
  );
  // VETH sweeps the new snow off, after anything else here that VETH is for (a box in the ice, a
  // hole), and before what the country says to it otherwise.
  const sweep: Rule = { on: 'veth', if: [FILLED, { not: RAIN }, { quiet: true }], do: [{ run: 'skySweep' }] };
  const at = rules.findIndex((r) => r.on === 'veth' && r.if?.length === 1 && 'quiet' in r.if[0]);
  if (at >= 0) rules.splice(at, 0, sweep);
  else rules.push(sweep);
  return { ...def, things, rules, scene: { ...def.scene, layers, when } };
}

/** VETH where new snow lies: swept off, for a while. */
export function sweep(sim: Sim): void {
  sim.state.flags['sky.swept'] = `${sim.state.room}|${sim.state.tick + 900}`;
  sim.say(String(sim.content.weather!.words.sweep));
}

// ---------------------------------------------------------------------------------------------
// The animals

/** Is a spawn under cover from the weather just now: the herds lie up in the trees before a storm, the small things sit tight through it, and the ravens do not fly in it. */
export function sheltering(sim: Sim, s: SpawnDef): boolean {
  if (!wildWeather(sim) || !sim.content.enemies[s.kind]?.habit) return false;
  const now = skyNow(sim);
  const life = sim.content.wildlife;
  if (!life) return false;
  if (s.kind === life.ravens.kind) return STORMY.includes(now) || now === 'fog';
  if (s.herd) {
    // Feeding out in the open: gone into the trees before it comes. Lying up in the trees: there, whatever the hour.
    if (/:herd\d+$/.test(s.id)) return stormNear(sim) || now === 'heavy';
    return false;
  }
  return now === 'blizzard';
}

/** Is a herd lying up in the trees out of a storm, though it is not their hour? */
export function lyingUp(sim: Sim, s: SpawnDef): boolean {
  return !!s.herd && /:lie[nsew]\d+$/.test(s.id) && wildWeather(sim) && (stormNear(sim) || skyNow(sim) === 'heavy');
}

/** Only what lives wild answers to the weather, and only out in the country where it blows (not on gentle). */
function wildWeather(sim: Sim): boolean {
  return weatherOn(sim) && !sim.state.flags.gentle && sim.afield() && !sim.content.weather!.keep.includes(sim.state.room);
}

/** In a fog, the animals let somebody come nearer before they see them. */
export function shyIn(sim: Sim): number {
  return skyBites(sim) && skyNow(sim) === 'fog' && !gusted(sim) && !broken(sim) ? 0.6 : 1;
}

// ---------------------------------------------------------------------------------------------
// Walking, fires and journeys

/** In a blizzard, nobody steps out; on open ground with nothing to break it, every third step does not come. */
export function stormy(sim: Sim): boolean {
  return skyBites(sim) && skyNow(sim) === 'blizzard' && !stilled(sim);
}

export function stormStep(sim: Sim): boolean {
  return stormy(sim) && exposed(sim) && sim.state.tick % 3 === 0 && !sim.keeps('drifts') && !hasPerk(sim, 'headdown') && !windowNear(sim) && !airStill(sim) && !spelt(sim, 'firm');
}

/** Why a fire will not take here in this wind, if it will not: no spark in a wind, nothing at all in a storm, where nothing breaks it. */
export function noFireHere(sim: Sim, how: string, trees: boolean): string | null {
  if (!skyBites(sim) || trees || !exposed(sim) || stilled(sim) || airStill(sim)) return null;
  const k = skyNow(sim);
  const w = sim.content.weather!.words;
  if (k === 'blizzard') return String(w.noFire);
  if (k === 'rain') return String(w.noFireRain);
  if (k === 'wind' && how !== 'flame') return String(w.noSpark);
  return null;
}

/** A walk by the way already known takes half as long again through a storm. */
export function journeyPace(sim: Sim): number {
  return outThere(sim) && STORMY.includes(skyNow(sim)) ? 1.5 : 1;
}

/** Is a storm blowing out here, to be waited out: heavy snow or a blizzard, beyond the valley. */
export function stormOut(sim: Sim): boolean {
  return outThere(sim) && STORMY.includes(skyNow(sim));
}

/** Ticks until the storm blows itself out (heavy snow and blizzard both), at most a day. */
export function stormLeft(sim: Sim): number {
  const slot = sim.content.weather!.slot;
  const t = sim.state.tick;
  if (typeof sim.state.flags['sky.is'] === 'string') return slot;
  let end = (Math.floor(t / slot) + 1) * slot;
  while (STORMY.includes(skyAt(sim, end)) && end - t < DAY_LENGTH) end += slot;
  return end - t;
}

// ---------------------------------------------------------------------------------------------
// Words: LOOK, the sky, the hour, and the weather setting in

const pick = (list: string[], sim: Sim): string => {
  const at = parseWild(sim.state.room) ?? [...sim.state.room].map((ch) => ch.charCodeAt(0));
  return list[mix(...at, Math.floor(sim.state.tick / (sim.content.weather!.slot)), 31) % list.length];
};

/**
 * LOOK's sentence for the weather here, and the signs of what is coming. It is one sky over the whole
 * country: what has been told of it once is not told again from the next place along, until it changes.
 */
export function skyLook(sim: Sim, ravens: boolean): string {
  const k = skyHere(sim);
  if (!k) return '';
  const d = defOf(sim, k);
  const night = sim.daylight() < 0.35;
  const way = d.sight && !broken(sim) ? windowNear(sim) : null;
  const f = sim.state.flags;
  const sky = [k, night, broken(sim), stilled(sim), way, ...signs(sim, ravens)].join();
  if (f['sky.told'] === sky && f['sky.at'] !== sim.state.room) return '';
  f['sky.told'] = sky;
  f['sky.at'] = sim.state.room;
  const w = sim.content.weather!.words;
  const now = broken(sim) && (d.cloud || d.sight) ? String(k === 'fog' ? w.solFogLook : night ? w.solNightLook : w.solLook) : stilled(sim) && d.fall ? String(w.stillLook) : pick(night && d.lookNight ? d.lookNight : d.look, sim);
  const window = way ? [way === 'here' ? String(w.windowHere) : String(w.window).replace('%s', way)] : [];
  return [now, ...window, ...signs(sim, ravens)].join(' ');
}

/** LOOK at the sky, or reading it: what it is doing, and what it says is coming. */
export function skyRead(sim: Sim): string | null {
  const k = skyHere(sim);
  if (!k) return null;
  const d = defOf(sim, k);
  const night = sim.daylight() < 0.35;
  // A clear night's sky is the game's own night sky.
  const said = night && !d.cloud && sim.content.text.nightSky ? sim.text('nightSky') : night && d.skyNight ? d.skyNight : d.sky;
  const s = signs(sim, false);
  return [said, ...(s.length ? s : [String(sim.content.weather!.words.noSigns)])].join(' ');
}

/** TIME's word on the weather, out in it. */
export function skyTime(sim: Sim): string {
  const k = skyHere(sim);
  return k ? defOf(sim, k).time : '';
}

/** Weather that changes what can be seen, or done, or lived through: the rest is in the picture, and in LOOK. */
const matters = (k: SkyKind): boolean => k !== 'clear' && k !== 'overcast' && k !== 'snow';

/** Each tick: a change in the weather that matters is said, out in it, and in other words than the last. */
export function weatherTick(sim: Sim): void {
  const w = sim.content.weather;
  if (!w || sim.state.tick % w.slot || !skyOn(sim)) return;
  const [was, now] = [skyAt(sim, sim.state.tick - 1), skyAt(sim, sim.state.tick)];
  if (was === now || !(matters(was) || matters(now))) return;
  // Prints on the ground are the first thing it takes: said while they can still be followed.
  const prints = (STORMY.includes(now) || now === 'rain') && skyBites(sim) && !filled(sim) && (sim.room.things ?? []).some((t) => t.nouns.includes('tracks'));
  const [f, comes] = [sim.state.flags, defOf(sim, now).comes];
  const turn = (f[`sky.came.${now}`] = Number(f[`sky.came.${now}`] ?? -1) + 1);
  sim.note(comes[turn % comes.length] + (prints ? ` ${w.words.filling}` : ''));
}

/** A runeword said out in the weather: SOL breaks the cloud for a moment, VETH tears a fog, ISKA holds the falling snow and the wind. */
export function wordOnSky(sim: Sim, kind: string, long: number): void {
  const k = skyHere(sim);
  if (!k) return;
  const d = defOf(sim, k);
  const w = sim.content.weather!.words;
  const t = sim.state.tick;
  if (kind === 'smite' && (d.cloud || d.sight)) {
    sim.state.flags['sky.sol'] = t + Math.round(400 * long);
    sim.note(String(k === 'fog' ? w.solFog : k === 'blizzard' ? w.solStorm : sim.daylight() < 0.35 ? w.solNight : w.solBreak));
  } else if (kind === 'push' && k === 'fog') {
    sim.state.flags['sky.gust'] = t + Math.round(300 * long);
    sim.note(String(w.vethFog));
  } else if (kind === 'freeze' && (d.fall || d.wind >= 2)) sim.note(String(w.iskaSnow));
}

/** The weather's own questions, for Cond { sky } (see types.ts). */
export function skyTest(sim: Sim, q: string): boolean {
  if (!sim.content.weather) return false;
  if (q === 'on') return skyOn(sim);
  if (q === 'filled') return !!filled(sim);
  if (q === 'filled:wind') return filled(sim) === 'wind';
  if (q === 'filled:rain') return filled(sim) === 'rain';
  if (q === 'veiled') return sightHere(sim) > 0;
  if (q === 'storm') return stormOut(sim);
  if (q.startsWith('now:')) return weatherOn(sim) && skyNow(sim) === q.slice(4);
  if (q.startsWith('ahead:')) return weatherOn(sim) && ahead(sim) === q.slice(6);
  return false;
}

/** What the picture needs to know: the weather as it looks here, just now. */
export interface SkyView {
  kind: SkyKind;
  cloud: boolean;
  fall: number;
  wind: number;
  sight: number;
  ring: boolean;
  /** The thaw has got here: there is no dry snow for a wind to lift. */
  wet: boolean;
  /** Which way the wind blows: 1 to the right (east), -1 to the left. */
  way: number;
}

export function skyView(sim: Sim): SkyView | null {
  const k = skyHere(sim);
  if (!k) return null;
  const d = defOf(sim, k);
  // The wind comes mostly one way, driving the snow to the left; on some days it backs round the other way.
  const way = mix(Math.floor(sim.state.tick / sim.content.weather!.slot), 41) % 5 === 0 ? 1 : -1;
  return { kind: k, cloud: d.cloud && !broken(sim), fall: d.fall, wind: windHere(sim), sight: sightHere(sim), ring: moonRing(sim), wet: thawAt(sim) > 0, way };
}

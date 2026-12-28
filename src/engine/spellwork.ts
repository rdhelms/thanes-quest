// What spells do to things, and to the weather (Content.spellwork). A spell goes at whatever is
// named, and at nothing else: a place's own rules for it answer first (Rule.aim), then the uses
// here, which hold anywhere, and then what the thing is made of (matter.ts). Each has a limit:
//
//   Flame  is heat. It melts, dries, cooks and burns, and wants something to do it to.
//   Frost  takes heat away. It holds water and snow, and lays a fire low for a while.
//   Light  shows what is there: dark places, prints under new snow, the way in a fog. It is seen, too.
//   Mend   puts back what is broken, out of its own pieces. It cannot make what is gone.
//   Ward   holds the air still, round the player or over one thing, for a short while.
//
// It costs nothing to say one at something too far off, or at nothing. Practice draws out how far
// a spell reaches and how long it lasts. What has been found out about each is kept (`uses`).

import { camp, coldOn, couldKindle, feed, fireLow, fireNear, kindle, stage, warm, warmth } from './cold';
import { hostile, keeping, threat } from './combat';
import { dazzle, fightOn, ice, slick } from './foes';
import { gainSkill, hasPerk, practiseOnce } from './growth';
import { houseFlag, houseLit, houseRoofed, owned, yardOf } from './home';
import { burnable, burnUp, kindOf, mendWreck, unowned, wrecks, type Subject } from './matter';
import { answers, might, run, test } from './rules';
import { mendable, settleDo } from './settle';
import type { Sim, Spot } from './sim';
import { thawAt } from './thaw';
import type { ChoiceRow, Rule, SpellDef } from './types';
import { exposed, noFireHere, plantShows, sightHere, skyHere, snowed, stormy } from './weather';
import { brewKit } from './brew';
import { LIGHTS, plainAim } from './knots';
import { cook, cutHole, snareState, wildTest } from './wildlife';

/** One thing a spell would do here, just now. */
export interface Aim {
  /** Which of its uses it is, without the spell: "thaw". */
  use: string;
  /** What it does, as a button has it: "melt the ice". */
  label: string;
  /** What the line names it by: "ice". */
  word: string;
  /** Every noun it answers to. */
  nouns: string[];
  /** Kinds of thing (matter.ts) it answers to as well. */
  kinds?: string[];
  at?: Spot;
  /** Worth a button: something the player would want done now. */
  offer: boolean;
  /** It is this place that has this for the spell, and nowhere else: a button does not say so unasked (see knots.ts). */
  here?: true;
  /** How many times over the spell is paid for (0: whatever it leads to is what is paid for). */
  cost?: number;
  do: () => void;
}

/** How far practice has drawn a spell out: 1 to begin with. */
export const drawn = (sim: Sim, id: string): number => 1 + (sim.p.skills[school(sim, id)]?.lv ?? 0) / 40;
const school = (sim: Sim, id: string): string => (['heal', 'ward'].includes(sim.content.spells[id]?.kind) ? 'mending' : 'sorcery');
/** How far off a spell can be said at a thing. */
export const reachOf = (sim: Sim, id: string): number => Math.round(110 * Math.min(1.5, drawn(sim, id)));

export const costOf = (sim: Sim, spell: SpellDef, times = 1): number => spell.cost * times * (hasPerk(sim, 'wildfire') ? 0.75 : 1);
export const canPay = (sim: Sim, id: string, times = 1): boolean => sim.p.spells.includes(id) && sim.p.mp >= costOf(sim, sim.content.spells[id], times);

/** Pay for a spell and sound it; false, having said why, if there is not the strength for it. */
export function pay(sim: Sim, id: string, times = 1): boolean {
  const spell = sim.content.spells[id];
  if (!canPay(sim, id, times)) return sim.say(sim.text('noMana')), false;
  sim.p.mp -= costOf(sim, spell, times);
  sim.sound(`cast.${spell.kind === 'bolt' ? spell.shot ?? 'flame' : spell.kind}`);
  gainSkill(sim, school(sim, id), spell.kind === 'bolt' ? 2 : 4);
  return true;
}

/** What a use says as it is done. */
const words = (sim: Sim, use: string): string => sim.content.spellwork?.uses[use]?.say ?? '';

/** Found out: said the first time, kept in the list of what a spell does, and practice at it. */
export function learnUse(sim: Sim, use: string): void {
  const def = sim.content.spellwork?.uses[use];
  if (!def || sim.state.flags[`cast.${use}`]) return;
  const first = !Object.keys(sim.content.spellwork!.uses).some((k) => sim.state.flags[`cast.${k}`]);
  sim.state.flags[`cast.${use}`] = true;
  const spell = use.split('.')[0];
  practiseOnce(sim, `cast.${use}`, school(sim, spell), 10);
  sim.tip(sim.content.spellwork!.words.learned.replace('%s', sim.content.spells[spell]?.name ?? spell).replace('%d', def.does));
  if (first) sim.tip(sim.content.spellwork!.words.first);
}

/** What is known of what a spell does, and how much more there is to find. */
export function usesOf(sim: Sim, id: string): { known: string[]; left: number } {
  const all = Object.entries(sim.content.spellwork?.uses ?? {}).filter(([k]) => k.startsWith(`${id}.`));
  const known = all.filter(([k]) => sim.state.flags[`cast.${k}`]).map(([, u]) => u.does);
  return { known, left: all.length - known.length };
}

/** A flag that holds this place and the tick something done to it wears off. */
const here = (sim: Sim, flag: string, ticks: number): void => void (sim.state.flags[flag] = `${sim.state.room}|${sim.state.tick + Math.round(ticks)}`);
const until = (sim: Sim, flag: string): boolean => Number(sim.state.flags[flag] ?? 0) > sim.state.tick;

// ---------------------------------------------------------------------------------------------
// What each will do here

function flameAims(sim: Sim): Aim[] {
  const out: Aim[] = [];
  const p = sim.p;
  const w = sim.content.wildlife;
  const far = reachOf(sim, 'flame');
  const things = sim.things();
  const outside = sim.room.scene.kind === 'outdoor';
  const warmBy = fireNear(sim);
  // Ice over deep water, melted through to fish by.
  const hole = (sim.room.things ?? []).find((t) => t.id === 'hole');
  if (hole && w && thawAt(sim) < 3 && !wildTest(sim, 'hole'))
    out.push({ use: 'hole', label: 'melt a hole in the ice', word: 'ice', nouns: ['tarn', 'hole'], at: { x: hole.x, y: hole.y, d: far }, offer: (p.inv[w.fish.line] ?? 0) > 0, do: () => void cutHole(sim, 'flame') });
  // New snow, melted off whatever grows under it.
  if (outside && snowed(sim) === 'snow' && !test(sim, { sky: 'filled:wind' })) {
    const under = (sim.room.things ?? []).filter((t) => t.take && sim.content.brew?.plants[t.take] && !sim.rs.gone.includes(t.id) && !plantShows(sim, t.take) && (!t.when || (t.when === 'night') === sim.daylight() <= 0.35));
    out.push({
      use: 'snow', label: 'melt the new snow', word: 'snow', nouns: ['snow'], kinds: ['snow'], offer: under.length > 0,
      do: () => {
        here(sim, 'sky.melt', 900);
        const names = [...new Set(under.filter((t) => plantShows(sim, t.take!)).map((t) => sim.content.items[t.take!].name))];
        sim.say(words(sim, 'flame.snow') + ' ' + (names.length ? sim.content.spellwork!.words.under.replace('%s', names.join(' and ')) : sim.content.spellwork!.words.underNone));
      },
    });
  }
  // Dry wood that is nobody's, burnt where it stands: a fire where there are no trees.
  if (outside && sim.afield() && !warmBy && !noFireHere(sim, 'flame', false) && !sim.rs.actors.some((a) => threat(sim, a)))
    for (const t of things.filter((t) => burnable(sim, t)).slice(0, 3))
      out.push({
        use: 'burn', label: `burn the ${t.nouns[0]}`, word: t.nouns[0], nouns: t.nouns, at: { x: t.x, y: t.y, d: far }, offer: !couldKindle(sim) && (stage(sim) > 0 || sim.daylight() < 0.35 || brewKit(sim)),
        do: () => {
          const at = burnUp(sim, t);
          kindle(sim, at.x, at.y);
          sim.say(words(sim, 'flame.burn').replace('%s', t.nouns[0]));
        },
      });
  // Dead wood lying about, or carried: a camp fire.
  if (couldKindle(sim)) out.push({ use: 'fire', label: 'light a fire', word: 'wood', nouns: ['woodpile', 'camp', 'hearth', 'ashes', 'tree', 'deadtree'], kinds: ['firewood', 'tree', 'ash', 'fire'], offer: stage(sim) > 0 || sim.daylight() < 0.35 || brewKit(sim), do: () => run(sim, [{ run: 'kindle', arg: 'flame' }]) });
  // The hearth at home, and the first fire under a roof somebody is coming back to.
  const house = yardOf(sim.state.room);
  if (house && !test(sim, { settle: 'want' }) && !houseLit(sim, house) && ((p.inv.firewood ?? 0) > 0 || Number(houseFlag(sim.state.flags, house, 'wood') ?? 0) > 0))
    out.push({ use: 'hearth', label: 'light the hearth', word: 'hearth', nouns: ['hearth', 'woodpile'], kinds: ['fire', 'firewood'], offer: true, cost: 0, do: () => run(sim, [{ run: 'house', arg: 'fire:flame' }]) });
  if (test(sim, { settle: 'do:fire' })) out.push({ use: 'hearth', label: 'light the hearth inside', word: 'hearth', nouns: ['hearth', 'newhut', 'hut', 'hall'], kinds: ['fire', 'house'], offer: true, cost: 0, do: () => settleDo(sim, 'fire', 'flame') });
  // Meat, cooked with no fire.
  if (w && !sim.rs.actors.some((a) => threat(sim, a)))
    for (const id of Object.keys(p.inv).filter((k) => p.inv[k] > 0 && sim.content.items[k]?.kind === 'food' && w.words[`cook.${k}`])) {
      const it = sim.content.items[id];
      out.push({ use: 'cook', label: `cook the ${it.nouns[0]}`, word: it.nouns[0], nouns: [...it.nouns, 'food'], offer: !warmBy && (p.hp < p.maxHp * 0.8 || stage(sim) > 0), do: () => void cook(sim, w, id, words(sim, 'flame.cook').replace('%s', it.nouns[0])) });
    }
  // The pot, brought to the boil with nothing under it: what is brewed is chosen, and paid for as it is.
  if (brewKit(sim) && !warmBy) out.push({ use: 'pot', label: 'brew something', word: 'pot', nouns: ['pot'], offer: true, cost: 0, do: () => run(sim, [{ cmd: 'brew' }]) });
  // An arrow, for whatever is about.
  if (sim.content.items[p.weapon ?? '']?.kind === 'bow' && !until(sim, 'arrow.lit'))
    out.push({
      use: 'arrow', label: 'light an arrow', word: 'arrow', nouns: ['arrows', 'arrow', 'bow', 'firearrows'], offer: sim.rs.actors.some((a) => hostile(sim, a)),
      do: () => {
        sim.state.flags['arrow.lit'] = sim.state.tick + Math.round(400 * drawn(sim, 'flame'));
        sim.note(words(sim, 'flame.arrow'));
      },
    });
  // Clothes, dried on the back; not again until they have had time to get wet.
  if (coldOn(sim) && !warmBy)
    out.push({
      use: 'dry', label: 'dry your clothes', word: 'myself', nouns: ['self', 'cloak', 'boots', 'mittens', 'hood'], offer: warmth(sim) < 60 && !until(sim, 'dried'), cost: until(sim, 'dried') ? 0 : 1,
      do: () => {
        if (until(sim, 'dried')) return sim.say(sim.content.spellwork!.words.dried);
        sim.state.flags.dried = sim.state.tick + 2400;
        warm(sim, Math.round(14 * drawn(sim, 'flame')));
        sim.say(words(sim, 'flame.dry'));
      },
    });
  return out;
}

const outdoorsHere = (sim: Sim): boolean => sim.room.scene.kind === 'outdoor';

function frostAims(sim: Sim): Aim[] {
  const out: Aim[] = [];
  const far = reachOf(sim, 'frost');
  const s = drawn(sim, 'frost');
  const p = sim.p;
  const foes = sim.rs.actors.filter((a) => hostile(sim, a));
  // A fire laid low: at night, whoever keeps by it sees less.
  const fires = sim.scene().flames.filter((f) => !f.flat).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
  if (fires.length && !fireLow(sim) && (unowned(sim) || camp(sim)?.room === sim.state.room))
    out.push({
      use: 'fire', label: 'lay the fire low', word: 'fire', nouns: ['hearth', 'camp', 'fire'], kinds: ['fire'], at: { x: fires[0].x, y: fires[0].y, d: far + 30 }, offer: sim.daylight() < 0.35 && foes.some((a) => keeping(sim, a)),
      do: () => {
        here(sim, 'fire.low', 600 * s);
        sim.say(words(sim, 'frost.fire'));
      },
    });
  // The ground itself, in a fight: what comes at the player in a hurry goes on past.
  if (fightOn(sim).length)
    out.push({
      use: 'ground', label: 'freeze the ground', word: 'ground', nouns: ['ground', 'snow', 'feet', 'path', 'self'], kinds: ['snow', 'ground'], offer: !slick(sim, p.x, p.y),
      do: () => ice(sim, 300 * s),
    });
  // A hole in the ice, closed over.
  const hole = (sim.room.things ?? []).find((t) => t.id === 'hole');
  if (hole && wildTest(sim, 'hole'))
    out.push({
      use: 'water', label: 'freeze the hole over', word: 'water', nouns: ['hole', 'tarn', 'water'], kinds: ['water', 'ice', 'hole'], at: { x: hole.x, y: hole.y, d: far }, offer: false,
      do: () => {
        sim.state.flags[`hole.${sim.state.room}`] = 1;
        sim.say(words(sim, 'frost.water'));
      },
    });
  // Snow, set hard enough to walk on top of in a storm.
  if (sim.room.scene.kind === 'outdoor' && sim.afield() && !test(sim, { flag: 'winter.broken' }))
    out.push({
      use: 'snow', label: 'set the snow hard', word: 'snow', nouns: ['snow', 'ground', 'path'], kinds: ['snow', 'ground'], offer: stormy(sim) && exposed(sim) && !test(sim, { flag: 'gentle' }),
      do: () => {
        here(sim, 'firm', 1200 * s);
        sim.say(words(sim, 'frost.snow'));
      },
    });
  // A blade, rimed for the length of a fight.
  const blade = sim.content.items[p.weapon ?? ''];
  if (blade?.kind === 'weapon' && !p.temper?.rime)
    out.push({
      use: 'blade', label: `rime the ${blade.nouns[0]}`, word: blade.nouns[0], nouns: [...blade.nouns, 'weapon', 'sword'], offer: foes.length > 0 && !until(sim, 'rimed'),
      do: () => {
        sim.state.flags.rimed = sim.state.tick + Math.round(500 * s);
        sim.note(words(sim, 'frost.blade').replace('%s', blade.nouns[0]));
      },
    });
  return out;
}

function lightAims(sim: Sim): Aim[] {
  const out: Aim[] = [];
  const bare = (): void => glow(sim);
  // In the eyes of whatever has come at somebody in the dark.
  if (sim.daylight() < 0.35 && fightOn(sim).some((a) => !sim.content.enemies[a.ref].undead && !a.ai.dazed))
    out.push({ use: 'eyes', label: 'dazzle them', word: 'eyes', nouns: ['wolf', 'bear', 'bandit', 'eyes', 'foe'], offer: true, do: () => glow(sim, true) });
  if (sim.isDark()) out.push({ use: 'dark', label: 'see in the dark', word: 'dark', nouns: ['ground', 'dark', 'cave', 'night', 'air'], offer: true, do: bare });
  if (snowed(sim) === 'snow' && (sim.room.things ?? []).some((t) => t.nouns.includes('tracks')) && test(sim, { sky: 'filled' }))
    out.push({ use: 'tracks', label: 'show the tracks', word: 'tracks', nouns: ['tracks', 'snow', 'ground', 'path'], kinds: ['tracks', 'snow', 'ground'], offer: true, do: bare });
  if (sightHere(sim) > 0 && !until(sim, 'clear')) out.push({ use: 'fog', label: skyHere(sim) === 'fog' ? 'see through the fog' : 'see through the snow', word: skyHere(sim) === 'fog' ? 'fog' : 'storm', nouns: ['fog', 'storm', 'weather', 'wind', 'air', 'sky'], kinds: ['air', 'sky'], offer: true, do: bare });
  const hole = (sim.room.things ?? []).find((t) => t.id === 'hole');
  if (hole && wildTest(sim, 'hole'))
    out.push({
      use: 'fish', label: 'light the hole', word: 'hole', nouns: ['hole', 'tarn', 'water'], kinds: ['water', 'ice'], at: { x: hole.x, y: hole.y, d: reachOf(sim, 'light') }, offer: sim.daylight() < 0.5 && wildTest(sim, 'canFish'),
      do: () => {
        here(sim, 'hole.lit', 1800 * drawn(sim, 'light'));
        glow(sim, true);
        sim.say(words(sim, 'light.fish'));
      },
    });
  return out;
}

function mendAims(sim: Sim): Aim[] {
  const out: Aim[] = [];
  const far = reachOf(sim, 'mend');
  const fuel = sim.content.cold?.fuel ?? 'firewood';
  for (const w of wrecks(sim)) {
    const lies = sim.rs.ground?.find((g) => g.item === fuel && g.n > 0 && Math.hypot(g.x - w.x, g.y - w.y) < 40);
    const has = !w.wood || !!lies || (sim.p.inv[fuel] ?? 0) > 0;
    out.push({
      use: 'broken', label: `put the ${w.word} together`, word: w.word, nouns: w.nouns, at: { x: w.x, y: w.y, d: far }, offer: has && !sim.rs.actors.some((a) => hostile(sim, a)), cost: has ? 1 : 0,
      do: () => {
        // It is made of its own pieces: with the wood of it burnt or gone, there is nothing to put back.
        if (!has) return sim.say(sim.content.spellwork!.words.pieces.replace('%s', w.word));
        if (w.wood) lies ? lies.n-- : sim.lose(fuel);
        if (sim.rs.ground) sim.rs.ground = sim.rs.ground.filter((g) => g.n > 0);
        mendWreck(sim, w);
        sim.say(words(sim, 'mend.broken').replace('%s', w.word));
      },
    });
  }
  // A roof that is there to be mended, and has not to be built.
  if (test(sim, { settle: 'want' }) && !test(sim, { settle: 'begun' }) && (test(sim, { settle: 'kind:hut' }) || test(sim, { settle: 'kind:stone' }))) {
    const ready = mendable(sim);
    out.push({ use: 'roof', label: 'mend the roof', word: 'roof', nouns: ['roof', 'hut', 'newhut', 'hall', 'door'], kinds: ['house'], offer: ready, cost: ready ? 2 : 0, do: () => void settleDo(sim, 'roof', 'mend') });
  }
  const house = yardOf(sim.state.room);
  if (house && owned(sim.state.flags, house) && !houseRoofed(sim.state.flags, house))
    out.push({
      use: 'roof', label: 'mend the roof', word: 'roof', nouns: ['roof'], kinds: ['house'], offer: true, cost: 2,
      do: () => {
        run(sim, [{ run: 'house', arg: 'did:roof' }]);
        sim.say(words(sim, 'mend.roof'));
      },
    });
  return out;
}

function wardAims(sim: Sim): Aim[] {
  const out: Aim[] = [];
  const far = reachOf(sim, 'ward');
  const c = camp(sim);
  if (c?.room === sim.state.room && sim.state.flags['camp.ward'] !== c.out)
    out.push({
      use: 'fire', label: 'shelter the fire', word: 'fire', nouns: ['hearth', 'camp', 'fire'], kinds: ['fire'], at: { x: c.x, y: c.y, d: far }, offer: sim.daylight() < 0.35 || stage(sim) > 0,
      do: () => {
        feed(sim, c.out + Math.round((c.out - sim.state.tick) * 0.5));
        sim.state.flags['camp.ward'] = camp(sim)!.out;
        sim.say(words(sim, 'ward.fire'));
      },
    });
  const snare = (sim.room.things ?? []).find((t) => t.id === 'snare');
  if (snare && snareState(sim) === 'wait' && !sim.state.flags[`snare.${sim.state.room}.ward`])
    out.push({
      use: 'snare', label: 'guard the snare', word: 'snare', nouns: ['trap', 'snare'], at: { x: snare.x, y: snare.y, d: far }, offer: true,
      do: () => {
        sim.state.flags[`snare.${sim.state.room}.ward`] = true;
        sim.say(words(sim, 'ward.snare'));
      },
    });
  // The air round the player: worth a button in a storm on open ground, which it takes the wind out of.
  if (skyHere(sim) && !until(sim, 'ward')) out.push({ use: 'wind', label: 'still the wind', word: 'wind', nouns: ['weather', 'storm', 'wind', 'air', 'sky'], kinds: ['air', 'sky'], offer: false, do: () => harden(sim) });
  return out;
}

const AIMS: Record<string, (sim: Sim) => Aim[]> = { flame: flameAims, frost: frostAims, light: lightAims, mend: mendAims, ward: wardAims };

/** The Light spell, lit: dark places, prints under new snow and a fog are all shown by the one light. At night it is seen from further off. */
export function glow(sim: Sim, quiet = false): void {
  const f = sim.state.flags;
  const t = sim.state.tick;
  const long = sim.content.spells.light.power * drawn(sim, 'light');
  const [dark, fog, prints] = [sim.isDark(), sightHere(sim) > 0 && !until(sim, 'clear'), test(sim, { sky: 'filled' }) && snowed(sim) === 'snow' && (sim.room.things ?? []).some((x) => x.nouns.includes('tracks'))];
  f.light = Math.max(Number(f.light ?? 0), t + Math.round(long));
  f.glow = t + Math.round(long);
  f.clear = Math.max(Number(f.clear ?? 0), t + Math.round(long / 2));
  here(sim, 'sky.lit', long / 2);
  if (dazzle(sim)) return learnUse(sim, 'light.eyes');
  if (quiet) return;
  const did = [prints ? 'light.tracks' : '', fog ? 'light.fog' : ''].filter(Boolean);
  if (did.length) sim.say(did.map((u) => words(sim, u)).join(' '));
  else sim.note(words(sim, 'light.dark'));
  for (const u of dark ? ['light.dark', ...did] : did) learnUse(sim, u);
}

/** The Ward spell, round whoever said it. */
export function harden(sim: Sim): void {
  sim.state.flags.ward = sim.state.tick + Math.round(sim.content.spells.ward.power * drawn(sim, 'ward'));
  const wind = !!skyHere(sim) && (stormy(sim) || test(sim, { sky: 'now:wind' }));
  sim.note(words(sim, wind ? 'ward.wind' : 'ward.self'));
  learnUse(sim, wind ? 'ward.wind' : 'ward.self');
}

// ---------------------------------------------------------------------------------------------
// Saying one at something

const spellRules = (sim: Sim, id: string): Rule[] => (sim.room.rules ?? []).filter((r) => (typeof r.on === 'string' ? [r.on] : r.on ?? []).includes(`cast ${id}`));

/** The nouns of whatever a rule wants the player beside, and of what it says it does. */
function nounsOf(sim: Sim, r: Rule): string[] {
  const things = sim.room.things ?? [];
  const by = (r.if ?? []).flatMap((c) => ('near' in c ? things.find((t) => t.id === c.near)?.nouns ?? [] : []));
  return [...(r.aim ? [...sim.parser.nounsIn(r.aim.at), ...(r.aim.nouns ?? [])] : []), ...by];
}

/** Is this rule for the thing named? */
const meant = (sim: Sim, r: Rule, s: Subject): boolean => {
  const nouns = nounsOf(sim, r);
  return [s.noun, ...(s.def?.nouns ?? [])].some((n) => !!n && nouns.includes(n)) || (r.aim?.at.split(' ').includes(s.word) ?? false);
};

/** Everything a spell would do here: what the place has for it, and what it does anywhere. */
export function aimsOf(sim: Sim, id: string): Aim[] {
  const rules = spellRules(sim, id);
  const own = rules.flatMap((r): Aim[] => {
    // The first that would answer, and only if it is one that does something.
    if (!r.aim || rules.find((x) => might(sim, x) && nounsOf(sim, x).some((n) => nounsOf(sim, r).includes(n))) !== r) return [];
    const nouns = nounsOf(sim, r);
    return [{ use: r.aim.use, label: r.aim.at, word: r.aim.at.split(' ').pop()!, nouns, offer: !r.aim.quiet, ...(r.aim.knot || !LIGHTS.includes(r.aim.use) ? { here: true as const } : {}), do: () => run(sim, r.do) }];
  });
  return [...own, ...(AIMS[id]?.(sim) ?? []).filter((a) => !own.some((o) => o.label === a.label))];
}

/**
 * The button for a spell: what it would do here, if there is one thing worth doing; a list of them
 * to choose from, if there are several; or only the spell, where there is nothing, or a fight on.
 */
export function offerOf(sim: Sim, id: string, busy: boolean): { label: string; line: string } {
  const name = sim.content.spells[id]?.name ?? id;
  const plain = { label: `Cast ${name}`, line: `cast ${id}` };
  if (busy || !sim.content.spellwork) return plain;
  const aims = aimsOf(sim, id).filter((a) => a.offer && plainAim(sim, id, a));
  if (!aims.length) return plain;
  if (aims.length > 1 || (id === 'mend' && sim.p.hp < sim.p.maxHp * 0.9)) return { label: `Cast ${name}...`, line: `cast ${id} at` };
  return { label: `${name}: ${aims[0].label}`, line: `cast ${id} at ${aims[0].word}` };
}

/** How many spells with nothing to do here have buttons to themselves. */
const IDLE = 2;

/**
 * The buttons for every spell known. In a fight each has its own, to be got at in a hurry; at
 * other times, more than a couple with nothing in particular to do here share one between them.
 * `at`: which spell, by its place in the list, each stands for.
 */
export function spellOffers(sim: Sim, busy: boolean): { label: string; line: string; at: number }[] {
  const all = sim.p.spells.map((id, at) => ({ id, at, ...offerOf(sim, id, busy) }));
  const idle = all.filter((o) => o.line === `cast ${o.id}` && !(o.id === 'mend' && sim.p.hp < sim.p.maxHp));
  const kept = busy || idle.length <= IDLE || !sim.content.spellwork ? all : all.filter((o) => !idle.includes(o));
  const out = kept.map(({ label, line, at }) => ({ label, line, at }));
  return kept === all ? out : [...out, { label: sim.content.spellwork!.words.any, line: 'cast', at: idle[0].at }];
}

/** "Cast": cast which? A row for each spell known, said as its button would say it. */
export function chooseSpell(sim: Sim): void {
  const w = sim.content.spellwork!.words;
  const rows: ChoiceRow[] = sim.p.spells.map((id) => offerOf(sim, id, false)).map(({ label, line }) => ({ label, line }));
  sim.emit({ t: 'choose', title: w.which, rows: [...rows, { label: w.page, line: 'spells' }] });
}

/** "Cast flame at": what at? */
export function chooseAim(sim: Sim, id: string): void {
  const w = sim.content.spellwork!.words;
  const spell = sim.content.spells[id];
  const cap = (t: string): string => t[0].toUpperCase() + t.slice(1);
  const rows: ChoiceRow[] = aimsOf(sim, id).filter((a) => a.offer && plainAim(sim, id, a)).map((a) => ({ label: cap(a.label), line: `cast ${id} at ${a.word}` }));
  rows.push({ label: w[`bare.${id}`] ?? w.bare, line: `cast ${id}` });
  rows.push({ label: w.page, line: 'spells' });
  sim.emit({ t: 'choose', title: w.pick.replace('%s', spell.name), rows });
}

/**
 * Say a spell at a thing. True if that is the line answered: done, walked over to first (`line`,
 * if the player may be walked), or told it is too far. False, and nothing spent, if it has no use there.
 */
export function castAtThing(sim: Sim, id: string, s: Subject, line: string | null): boolean {
  const w = sim.content.spellwork;
  if (!w) return false;
  const tooFar = (at?: Spot): true => (at && line ? sim.approach(at, line) : sim.say(w.words.tooFar), true);
  // What this place has for it, if it is this that it is for.
  const rules = spellRules(sim, id).filter((r) => meant(sim, r, s));
  if (answers(sim, rules, 'cast', [id])) {
    if (!pay(sim, id)) return true;
    if (id === 'light') glow(sim, true);
    const r = rules.find((x) => answers(sim, [x], 'cast', [id]))!;
    run(sim, r.do);
    if (r.aim) learnUse(sim, `${id}.${r.aim.use}`);
    return true;
  }
  const far = rules.find((r) => might(sim, r));
  if (far) {
    const near = (far.if ?? []).find((c) => 'near' in c) as { near: string; d?: number } | undefined;
    const t = near && (sim.room.things ?? []).find((x) => x.id === near.near);
    return tooFar(t ? { x: t.x, y: t.y, d: Math.min(near!.d ?? 60, 100) - 8 } : undefined);
  }
  const kind = kindOf(sim, s);
  const aims = (AIMS[id]?.(sim) ?? []).filter((a) => (s.noun && a.nouns.includes(s.noun)) || a.nouns.includes(s.word) || a.word === s.word || a.kinds?.includes(kind));
  const aim = aims.find((a) => s.noun && a.word === s.word) ?? aims[0];
  if (!aim) return false;
  if (aim.at && !sim.within(aim.at.x, aim.at.y, aim.at.d)) return tooFar({ ...aim.at, d: aim.at.d - 12 });
  if (aim.cost !== 0 && !pay(sim, id, aim.cost)) return true;
  aim.do();
  if (aim.cost !== 0 || ['hearth', 'pot'].includes(aim.use)) learnUse(sim, `${id}.${aim.use}`);
  return true;
}

// ---------------------------------------------------------------------------------------------
// In the player's own words

/** Other names for the spells, after "cast". */
const BY_NAME: Record<string, string> = { fire: 'flame', ice: 'frost', cold: 'frost', freeze: 'frost', shield: 'ward', protection: 'ward', repair: 'mend', mending: 'mend' };
/** What would be the player's own, said of a spell: it is themselves that is meant. */
const OWN = /^(?:me|myself|my (?:own )?body|(?:my |own )*(?:skin|hands?|feet|boots?|cloak|clothes|clothing|coat|mail|armou?r|gear|wounds?|cuts?|hurts?|injur(?:y|ies)|bruises?))$/i;
/** How a thing is, said of it by somebody about to put that right: it is the thing that is meant. */
const STATE = /^(?:the\s+)?(?:frozen|icy|iced|wet|damp|broken|smashed|burst|ruined|snowy|dark)\s+(?=\w)/i;
/** Words that mean nothing else than the spell, to whoever has it. */
const ONLY: Record<string, string[]> = { flame: ['melt', 'thaw', 'scorch'], frost: ['freeze', 'chill', 'rime'], light: ['light up', 'illuminate', 'shine on', 'shine a light on'], mend: [], ward: ['ward', 'shield'] };
/** What a spell is, when what it does is what is typed: "melt the ice", "freeze the pond". */
const BY_DOING: Record<string, string[]> = {
  flame: ['flame', 'melt', 'thaw', 'burn', 'torch', 'scorch', 'heat', 'dry', 'boil', 'cook', 'roast'],
  frost: ['frost', 'freeze', 'chill', 'ice', 'rime'],
  light: ['light', 'light up', 'illuminate', 'shine on', 'shine a light on'],
  mend: ['mend', 'repair', 'fix', 'restore', 'put together'],
  ward: ['ward', 'shield', 'guard', 'protect', 'shelter'],
};

/**
 * A line that is a spell in all but name, put as one. A word that is the spell's own ("frost the
 * river") always is; one that means other things as well ("fix the roof", "burn the boards") is
 * only where the spell has a use here, so that nobody is charged for a spell they did not mean.
 */
export function spellLine(sim: Sim, line: string): string {
  if (!sim.content.spellwork) return line;
  // "Cast fire at the box", "cast mend on my wounds".
  const cast = /^\s*cast\s+(?:a\s+|the\s+)?(\w+)(?:\s+spell)?(?:\s+(?:at|on|over|to|upon|into|onto)\s+(.+?))?[.!]*\s*$/i.exec(line);
  if (cast) {
    const id = BY_NAME[cast[1].toLowerCase()] ?? cast[1].toLowerCase();
    if (!sim.p.spells.includes(id)) return line;
    return cast[2] ? `cast ${id} at ${OWN.test(cast[2]) ? 'myself' : cast[2].replace(/^(?:my|your)\s+/i, '').replace(STATE, '')}` : id === cast[1].toLowerCase() ? line : `cast ${id}`;
  }
  const said = /^\s*(?:please\s+|try to\s+|i\s+)?([a-z ]+?)\s+(?:the|a|an|my|this|that|some|up the)\s+(.+?)[.!]*\s*$/i.exec(line) ?? /^\s*(\w+)\s+(.+?)[.!]*\s*$/i.exec(line);
  if (!said) return line;
  const verb = said[1].toLowerCase();
  const by = /^(.*?)\s+(?:with|using|by)\s+(?:the\s+|my\s+)?(\w+)(?:\s+spell)?$/i.exec(said[2]);
  const plain = (by ? by[1] : said[2]).replace(STATE, '');
  const what = OWN.test(plain) ? 'myself' : plain;
  for (const [id, verbs] of Object.entries(BY_DOING)) {
    if (!sim.p.spells.includes(id)) continue;
    // "Melt the ice with flame" says which.
    if (by && by[2].toLowerCase() === id) return `cast ${id} at ${what}`;
    if (by || !verbs.includes(verb)) continue;
    if ((verb === id && id !== 'light') || ONLY[id].includes(verb)) return `cast ${id} at ${what}`;
    const nouns = sim.parser.nounsIn(what);
    const word = what.toLowerCase().split(' ').pop()!;
    // Fire is already lit, and food cooked, by saying so, where there is a fire to do it at.
    const aims = aimsOf(sim, id).filter((a) => a.use !== 'fire' && a.use !== 'hearth' && !(id === 'light' && a.use === 'dark' && !nouns.length));
    if (aims.some((a) => a.word === word || nouns.some((n) => a.nouns.includes(n)))) return `cast ${id} at ${what}`;
    if (id === 'light' && /^(?:dark|darkness|way|room|cave|passage|place|cellar|tracks|prints|writing|letters|inscription|floor|water|fog|ice|snow|walls?)$/.test(word)) return /^(?:dark|darkness|way|room|cave|passage|place|cellar)$/.test(word) ? 'cast light' : `cast light at ${what}`;
  }
  return line;
}

/** What the player has found out their spells do, for SPELLS and the skills sheet. */
export function spellPage(sim: Sim): string {
  return spellNotes(sim).join('\n\n');
}

/** The same, a spell to a line. */
export function spellNotes(sim: Sim): string[] {
  const w = sim.content.spellwork!.words;
  return sim.p.spells.map((id) => {
    const s = sim.content.spells[id];
    const { known, left } = usesOf(sim, id);
    const more = left ? w.left.replace('%n', String(left)) : '';
    return `${s.name} (${Math.round(costOf(sim, s) * 10) / 10} mana): ${[known.join('; ') || w.none, more].filter(Boolean).join('; ')}.`;
  });
}

// How the hero grows: by doing. Whatever is done in the country, and not only fighting, is practice
// at something: following prints, sitting out the cold, brewing, making, talking. Practice raises a
// skill, skills earn perks, and enough of it all tells in the body: health, mana or stamina, by
// what has been done most. It is told in a line in passing, and never stops anything to be chosen.

import type { Sim } from './sim';
import type { PlayerState } from './types';

/** What practice at each builds up in the end. */
const BUILDS = {
  blade: 'hp', block: 'hp', archery: 'sp', sorcery: 'mp', mending: 'hp', lore: 'mp',
  tracking: 'sp', hardiness: 'hp', brewing: 'mp', craft: 'sp', speech: 'mp',
} as const;
type Pool = 'hp' | 'mp' | 'sp';
/** Every skill starts here. */
const FIRST = 5;
/** What a step up in the body adds to what has been practised most; and to health, when that was not it. */
const STEP = 10;
const BESIDES = 4;

export const freshSkills = (): PlayerState['skills'] => Object.fromEntries(Object.keys(BUILDS).map((s) => [s, { lv: FIRST, xp: 0 }]));

/** Practice needed for the next skill level: gentle at first, steep for a master. */
const skillNeed = (lv: number): number => 8 + lv * 2 + Math.floor(Math.max(0, lv - 10) ** 2 * 0.06);
/** And, of skill levels, for the next level of the hero: the one number that says how far they have come. */
export const levelNeed = (level: number): number => 6 + level * 4;

/** The steps at which somebody notices that they have come on at a thing, where there is no perk to say so. */
const TOLD = [7, 30, 50, 70, 90];

/** Has the player earned a perk? Perks are data; what each one does lives where it applies. */
export function hasPerk(sim: Sim, id: string): boolean {
  const perk = sim.content.perks.find((k) => k.id === id);
  return !!perk && (sim.p.skills[perk.skill]?.lv ?? 0) >= perk.lv;
}

/** A perk has just told: the first time each does, what it did is said, so that it is known to be there. */
export function perkTells(sim: Sim, id: string): void {
  const said = `perk.${id}`;
  if (sim.state.flags[said] || !hasPerk(sim, id)) return;
  sim.state.flags[said] = true;
  const perk = sim.content.perks.find((k) => k.id === id)!;
  if (perk.first) sim.tip(`${perk.first} (${perk.name}.)`);
}

/** Practise a skill: it rises, in time, and earns its perks; and enough of it makes the hero stronger. */
export function gainSkill(sim: Sim, id: string, amount: number): void {
  const p = sim.p;
  const s = p.skills[id];
  if (!s || s.lv >= 100) return;
  // Well rested, there is more in everything done.
  s.xp += amount * (Number(sim.state.flags.rested ?? 0) > sim.state.tick ? 1.25 : 1);
  while (s.xp >= skillNeed(s.lv) && s.lv < 100) {
    s.xp -= skillNeed(s.lv);
    s.lv++;
    p.xp += 1 + s.lv * 0.2;
    const pool = BUILDS[id as keyof typeof BUILDS];
    p.bent = { hp: 0, mp: 0, sp: 0, ...p.bent };
    p.bent[pool]++;
    const perk = sim.content.perks.find((k) => k.skill === id && k.lv === s.lv);
    // What it comes to is told, and not how much of it there is: that is on the character sheet.
    if (perk) sim.tip(sim.text('perkNew', perk.name).replace('%t', perk.text), 'level');
    // The first time anything goes up at all, that this is what happens is worth a word.
    else if (!sim.state.flags['hint.grown']) sim.tip(sim.text('grown.first', id[0].toUpperCase() + id.slice(1)).replace('%n', String(s.lv)));
    else if (TOLD.includes(s.lv)) sim.tip(sim.text(`grown.${id}`));
    sim.state.flags['hint.grown'] = true;
  }
  while (p.xp >= levelNeed(p.level)) {
    p.xp -= levelNeed(p.level);
    p.level++;
    toughen(sim, undefined, sim.text('levelUp', String(p.level)));
  }
}

/** A step up in the body, into whatever has been practised most of late (or the pool named); and what is said before what it did. */
export function toughen(sim: Sim, pool?: Pool, first = ''): void {
  const p = sim.p;
  const bent = (p.bent = { hp: 0, mp: 0, sp: 0, ...p.bent });
  const into = pool ?? (['hp', 'sp', 'mp'] as const).reduce((a, b) => (bent[b] > bent[a] ? b : a));
  // What went into this step counts for half in the next, so that all that is practised tells in its turn.
  bent[into] /= 2;
  const could = sim.limit();
  if (into === 'hp') p.hp = p.maxHp += STEP;
  else {
    p.maxHp += BESIDES;
    p.hp += BESIDES;
    if (into === 'mp') p.mp = p.maxMp += STEP;
    else p.sp = p.maxSp += STEP;
  }
  sim.tip(`${first} ${sim.text(`stronger.${into}`)}`.trim(), 'level');
  // A deeper wind makes a broader back.
  if (sim.limit() > could) sim.tip(sim.text('strongerBack'));
}

/** A game saved before a skill was there to practise starts it now; a level it was still owed is paid. */
export function adoptGrowth(sim: Sim): void {
  const p = sim.p as PlayerState & { pendingLevels?: number };
  p.skills = { ...freshSkills(), ...p.skills };
  for (let n = p.pendingLevels ?? 0; n > 0; n--) toughen(sim, 'hp');
  delete p.pendingLevels;
}

/** How many armfuls of wood a piece of building takes that takes this many: one less to a sparing hand, and never none. */
export const sparing = (sim: Sim, n: number): number => (n > 1 && hasPerk(sim, 'sparing') ? n - 1 : n);

/** Practice there is only so much of in one place, or in one thing: had once for each `key`. */
export function practiseOnce(sim: Sim, key: string, skill: string, amount: number): void {
  if (sim.state.flags[`did.${key}`]) return;
  sim.state.flags[`did.${key}`] = true;
  gainSkill(sim, skill, amount);
}

/** How often, in ticks, being out in the weather is practice at it. */
const HARDENS = 200;

/** Each tick: a while out in the open beyond home hardens whoever is out in it, the more the worse the weather. */
export function growthTick(sim: Sim, harsh: number): void {
  if (sim.state.tick % HARDENS === 0 && harsh > 0) gainSkill(sim, 'hardiness', harsh);
}

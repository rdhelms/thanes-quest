// Spells (learned from tomes, cast with mana) and runewords (found in the world, spoken by
// typing the word itself, limited by a cooldown).

import { warm } from './cold';
import { castAt, hitEnemy, worn } from './combat';
import { gainSkill, hasPerk } from './growth';
import { inWords } from './price';
import type { Sim } from './sim';
import { drawn, glow, harden, learnUse, pay } from './spellwork';
import type { ActorState, WordDef } from './types';
import { wordOnSky } from './weather';

/**
 * Cast a spell at nothing in particular, or (`at`) a bolt at one creature. Returns false (having
 * said why) if it could not be cast. What it does to a thing that is named is in spellwork.ts.
 */
export function cast(sim: Sim, noun: string | undefined, at?: ActorState): boolean {
  const p = sim.p;
  if (!noun) return sim.say(sim.text('castWhat')), false;
  const spell = sim.content.spells[noun];
  if (!spell || !p.spells.includes(spell.id)) return sim.say(sim.text('noSpell')), false;
  if (!pay(sim, spell.id)) return false;
  if (spell.kind === 'bolt') castAt(sim, spell.shot ?? 'flame', spell.power * drawn(sim, spell.id), at);
  else if (spell.kind === 'heal') {
    p.hp = Math.min(p.maxHp, p.hp + spell.power * drawn(sim, spell.id) * (hasPerk(sim, 'hale') ? 1.5 : 1));
    if (hasPerk(sim, 'secondwind')) p.sp = p.maxSp;
    // As it says: it is warmth, and some of it stays.
    warm(sim, 15);
    sim.note('Warmth knits you back together.');
    learnUse(sim, `${spell.id}.self`);
  } else if (spell.kind === 'light') glow(sim);
  else harden(sim);
  return true;
}

/** How many creatures the last word spoken held, threw or struck. */
export let touched = 0;

/** Speak a runeword. Returns false (having explained why) if nothing happened. */
export function invoke(sim: Sim, word: WordDef): boolean {
  touched = 0;
  const p = sim.p;
  if (!p.words.includes(word.id)) {
    sim.say(sim.text('wordUnknown'));
    return false;
  }
  if ((p.cd[word.id] ?? 0) > 0) {
    // A breath is three seconds, near enough.
    const breaths = Math.ceil(p.cd[word.id] / 60);
    sim.say(sim.text('wordTired', breaths < 3 ? sim.text('wordSoon') : sim.text('wordLater', inWords(breaths))));
    return false;
  }
  // Lore shortens the wait.
  p.cd[word.id] = Math.round(word.cooldown * (1 - Math.min(0.5, p.skills.lore.lv * 0.005)) * (hasPerk(sim, 'oldtongue') ? 0.6 : 1) * (1 - worn(sim, 'words') / 100));
  sim.sound(`word.${word.kind}`);
  gainSkill(sim, 'lore', 8);
  sim.state.flags.spoke = sim.state.tick;
  if (hasPerk(sim, 'echo')) p.mp = Math.min(p.maxMp, p.mp + 8);
  // A voice made long by a perk, and held steady by something drunk (`still`), says a word for longer.
  const long = (hasPerk(sim, 'longvoice') ? 1.5 : 1) * (Number(sim.state.flags.still ?? 0) > sim.state.tick ? 1.4 : 1);
  const foes = sim.rs.actors.filter((a) => a.kind === 'enemy' && a.act !== 'dead' && !((a.ai.lag ?? 0) > 0));
  if (word.kind === 'push') {
    for (const a of foes) {
      const dx = a.x - p.x;
      const dy = a.y - p.y;
      const d = Math.hypot(dx, dy * 2) || 1;
      if (d > 90 * long) continue;
      touched++;
      a.ai.stun = Math.round(34 * long);
      a.ai.poise = 0;
      // One held by the freezing word is thrown as it stands, and is held still where it stops.
      const held = a.ai.frozen ?? 0;
      a.ai.frozen = 0;
      hitEnemy(sim, a, 3, 'lore');
      a.ai.frozen = held;
      // Thrown, and seen to be: carried back across the snow over a moment, until something stops it.
      const def = sim.content.enemies[a.ref];
      const heft = def?.ai === 'boss' ? 0.25 : def?.undead ? 0.7 : (def?.spec.size ?? 1) > 1.3 ? 0.8 : 1;
      a.ai.shove = 10;
      a.ai.shx = (dx / d) * 9 * heft * long;
      a.ai.shy = ((dy * 2) / d) * 2.8 * heft * long;
      a.ai.atk = 0;
      a.ai.draw = 0;
    }
  } else if (word.kind === 'freeze') {
    // Everything: what is in the picture, and whatever is still on its way into it after the
    // player, of whatever kind, for as long as the word lasts. A blow being wound up, or a bow
    // being drawn, stops with the rest, and is begun again from nothing once the word lets go.
    const held = sim.rs.actors.filter((x) => x.kind === 'enemy' && x.act !== 'dead');
    const hold = holdFor(sim, held, long);
    touched = held.length;
    for (const a of held) {
      a.ai.frozen = hold;
      a.ai.atk = 0;
      a.ai.draw = 0;
      a.ai.wind = 0;
    }
    // Whatever is in the air stops in the air, as the snow does, and hangs there until the word
    // ends; then it falls.
    for (const s of sim.rs.shots) if (s.drop === undefined) s.held = hold;
    // And the weather: the falling snow stops in the air, and any fire near lies down flat, until the word lets go.
    sim.state.flags.stilled = sim.state.tick + hold;
    // The going taken out of things has to be put somewhere: the warmth goes out of whoever said it.
    // A fire lies down flat with everything else (see `stilled`), and gets up again when the word lets go.
    warm(sim, -10);
    // Said and kept: for as long as whoever said it stands where they said it, the word goes on
    // being said, and what it holds stays held (see keepStill). Not for ever.
    if (held.length) sim.state.flags['iska.keep'] = `${sim.state.room}|${Math.round(p.x)}|${Math.round(p.y)}|${sim.state.tick + Math.round(KEEP_MOST * long)}`;
  } else if (word.kind === 'smite') {
    // A moment of daylight: the dead are struck and staggered by it, and the dark gives way.
    // The dead on their way north turn their faces from it and go on their way, as though nobody
    // were there, until somebody lays a hand on one of them.
    for (const a of foes) {
      const def = sim.content.enemies[a.ref];
      if (!def?.undead || Math.hypot(a.x - p.x, (a.y - p.y) * 2) > 120 * long) continue;
      touched++;
      a.ai.stun = Math.round(24 * long);
      a.ai.poise = 0;
      hitEnemy(sim, a, 16 + p.skills.lore.lv * 0.6, 'lore');
      if (def.drift && a.hp > 0) {
        a.ai.averted = Math.round(600 * long);
        a.ai.seen = 0;
        a.ai.chase = 0;
        a.ai.flash = 0;
        a.ai.post = 0;
        a.ai.atk = 0;
      }
    }
    sim.state.flags.light = Math.max(Number(sim.state.flags.light ?? 0), sim.state.tick + 500);
    // And seen to be: the picture is lit as at noon for a couple of seconds.
    sim.state.flags['sol.noon'] = sim.state.tick + 45;
    // For a moment it is noon, whatever the hour: and noon is warm, for a moment.
    warm(sim, 25);
  } else {
    sim.state.flags.light = Math.max(Number(sim.state.flags.light ?? 0), sim.state.tick + 240);
  }
  // And the weather, out in it: the sun's word breaks the cloud, the throwing word tears a fog, the freezing word holds the snow.
  wordOnSky(sim, word.kind, long);
  return true;
}

/** The least the freezing word holds anything for: five and a half seconds. */
export const HOLD = 110;
/** And the most, however far off what it holds: ten seconds. Not long enough to be clever. */
export const HOLD_MOST = 200;

/** The longest that ISKA can be kept, by standing still where it was said: thirty seconds. */
export const KEEP_MOST = 600;

/** An arrow or a spell sent at something, and the freezing word is no longer kept. */
export function letGo(sim: Sim): void {
  delete sim.state.flags['iska.keep'];
}

/**
 * Every tick: while whoever said ISKA stands where they said it, strikes and looses nothing, and has
 * not kept it past KEEP_MOST, whatever it holds stays held, and so does everything in the air, and
 * the fires. A step, a blow, an arrow (see letGo), or leaving the place, and the word runs down as
 * it would have. What is struck comes loose at once (see hitEnemy).
 */
export function keepStill(sim: Sim): void {
  const k = sim.state.flags['iska.keep'];
  if (typeof k !== 'string') return;
  const [room, x, y, until] = k.split('|');
  const p = sim.p;
  const held = sim.rs.actors.filter((a) => a.kind === 'enemy' && a.act !== 'dead' && (a.ai.frozen ?? 0) > 0);
  if (room !== sim.state.room || Math.hypot(p.x - Number(x), p.y - Number(y)) > 4 || sim.state.tick >= Number(until) || p.act === 'swing' || p.dead || !held.length) {
    delete sim.state.flags['iska.keep'];
    return;
  }
  // Put back the tick each will lose this turn: they stand as they stood.
  for (const a of held) a.ai.frozen! += 1;
  for (const s of sim.rs.shots) if ((s.held ?? 0) > 0) s.held! += 1;
  sim.state.flags.stilled = Math.max(Number(sim.state.flags.stilled ?? 0), sim.state.tick + Math.max(...held.map((a) => a.ai.frozen ?? 0)));
}

/**
 * How long ISKA holds what it holds: long enough to walk past it. However far across the picture
 * the furthest of them stands, the word lasts while the one who said it walks there at an
 * ordinary pace (two paces a tick, depth counting double) and a good stride beyond, and a breath
 * more to set off in. Never less than HOLD; the Long Voice draws it out by half again.
 */
export function holdFor(sim: Sim, held: { x: number; y: number }[], long = 1): number {
  const p = sim.p;
  const far = held.reduce((m, a) => Math.max(m, Math.hypot(a.x - p.x, (a.y - p.y) * 2)), 0);
  return Math.round(Math.min(HOLD_MOST, Math.max(HOLD, (far + 48) / 2 + 30)) * long);
}

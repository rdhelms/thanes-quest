// The weather out in the country: it changes on its own, and everything out there answers to it
// by rules a player can learn, says it truly, and can read before it comes. Never fatal, never in
// the valley, never in a place whose story is told in the weather it was written with, and on
// gentle only to be looked at.

import { describe, expect, it } from 'vitest';
import { bite, fireNear } from '../src/engine/cold';
import { depthOf, homes, kindAt, roomOf, wildId } from '../src/engine/frontier';
import { DAY_LENGTH, type Sim } from '../src/engine/sim';
import type { SkyKind } from '../src/engine/types';
import { ahead, filled, noticeIn, plantShows, sightHere, skyAt, skyOn, skyView, windHere } from '../src/engine/weather';
import { content } from '../src/game/content';
import { forecastTopics } from '../src/game/data/weather';
import { game, offered, type } from './helpers';

const W = content.weather!;
const KINDS = Object.keys(W.kinds) as SkyKind[];
const DAY = DAY_LENGTH * 3 + 0.12 * DAY_LENGTH;
const NIGHT = DAY_LENGTH * 3 + 0.66 * DAY_LENGTH;

/** Out in a screen, at an hour, in a weather (or the weather as it falls, for none). */
function out(room: string, sky?: SkyKind, when = DAY): Sim {
  const sim = game();
  sim.state.tick = when;
  if (sky) sim.state.flags['sky.is'] = sky;
  sim.give('flint');
  sim.enterRoom(room, 160, 150);
  sim.step();
  sim.drain();
  return sim;
}
const quiet = (sim: Sim): Sim => ((sim.rs.actors = []), sim);
const words = (k: string): string => String(W.words[k]);

/** The nearest screens that answer a test. */
function find(test: (id: string, x: number, y: number) => boolean, min = 1): string {
  for (let r = min; r < 9; r++)
    for (let x = -r; x <= r; x++)
      for (let y = -r; y <= r; y++) {
        if (Math.max(Math.abs(x), Math.abs(y)) !== r || depthOf(content, x, y) < 1) continue;
        const id = wildId(x, y);
        if (roomOf(content, id) && test(id, x, y)) return id;
      }
  throw new Error('no such screen');
}
const def = (id: string) => roomOf(content, id)!;
const trees = (id: string) => def(id).scene.props.some((p) => content.cold!.wood.includes(p.t));
const tracked = (id: string) => (def(id).things ?? []).some((t) => t.id === 'trail' && t.nouns.includes('tracks'));
const OPEN_TRAIL = find((id, x, y) => tracked(id) && W.exposed.includes(kindAt(content, x, y)!));
const WOOD_TRAIL = find((id, x, y) => tracked(id) && kindAt(content, x, y) === 'pines');
const OPEN = find((id, x, y) => kindAt(content, x, y) === 'open' && !trees(id) && !(def(id).spawns ?? []).some((s) => s.post));
const PINES = find((id, x, y) => kindAt(content, x, y) === 'pines' && trees(id));
const FEED = find((id) => (def(id).spawns ?? []).some((s) => /:herd\d+$/.test(s.id)));
const STARWORT = find((id) => (def(id).things ?? []).some((t) => t.take === 'starwort'));
const AFAR = find((id) => !!def(id).afar);
const KEEPER = find((id) => (def(id).spawns ?? []).some((s) => s.post));

/** Standing by somebody, at an hour: Halla at the inn, the others where they live. */
function meet(who: string, tick: number): Sim {
  const sim = game();
  sim.state.tick = tick;
  sim.state.flags[`${who}.met`] = true;
  if (who === 'halla') sim.enterRoom('inn', 160, 150);
  else sim.enterRoom(wildId(...homes(content)[who]), 160, 140);
  sim.rs.actors = sim.rs.actors.filter((a) => a.kind === 'npc');
  const a = sim.rs.actors.find((k) => k.ref === who)!;
  sim.p.x = a.x - 20;
  sim.p.y = a.y + 8;
  sim.drain();
  return sim;
}

describe('the weather', () => {
  it('changes on its own, a spell at a time, the same in every game, through every kind', () => {
    const a = game();
    const b = game();
    const seq = Array.from({ length: 400 }, (_, i) => skyAt(a, i * W.slot));
    expect(seq).toEqual(Array.from({ length: 400 }, (_, i) => skyAt(b, i * W.slot)));
    // The first day is mild, whatever comes after.
    expect(seq.slice(0, W.first.length)).toEqual(W.first);
    expect(seq.slice(0, 8)).not.toContain('blizzard');
    // Rain is for once the winter has broken, and never falls before.
    for (const k of KINDS.filter((k) => k !== 'rain')) expect(seq, k).toContain(k);
    expect(seq).not.toContain('rain');
    const changes = seq.filter((k, i) => i && k !== seq[i - 1]).length;
    expect(changes).toBeGreaterThan(120);
    // A storm blows itself out: never three spells of blizzard running.
    for (let i = 2; i < seq.length; i++) expect(seq.slice(i - 2, i + 1).every((k) => k === 'blizzard')).toBe(false);
    // Mostly fair or grey: storms are weather, not the weather.
    const share = (k: SkyKind) => seq.filter((s) => s === k).length / seq.length;
    expect(share('blizzard')).toBeLessThan(0.15);
    expect(share('clear') + share('overcast')).toBeGreaterThan(0.3);
  });

  it('stays out of the valley, indoors, and the places that keep their own', () => {
    for (const room of ['village', 'inn', ...W.keep]) {
      const sim = out(room, 'blizzard');
      expect(skyOn(sim), room).toBe(false);
      expect(skyView(sim), room).toBeNull();
      expect(type(sim, 'look').join(' '), room).not.toContain('blizzard');
    }
    expect(windHere(out('village', 'blizzard'))).toBe(0);
    expect(skyOn(out(PINES, 'blizzard'))).toBe(true);
  });

  it('is named by LOOK and by TIME, out in it', () => {
    for (const k of KINDS) {
      const sim = quiet(out(PINES, k));
      const look = type(sim, 'look').join(' ');
      expect(W.kinds[k].look.some((l) => look.includes(l)), `${k}: ${look}`).toBe(true);
      expect(type(sim, 'time').join(' '), k).toContain(W.kinds[k].time);
    }
  });

  it('makes the cold bite harder in a wind and a storm, and cloud keeps a night\'s cold in', () => {
    expect(bite(quiet(out(OPEN, 'wind')))).toBeGreaterThan(bite(quiet(out(OPEN, 'clear'))));
    expect(bite(quiet(out(OPEN, 'blizzard')))).toBeGreaterThan(bite(quiet(out(OPEN, 'wind'))));
    expect(bite(quiet(out(OPEN, 'overcast', NIGHT)))).toBeLessThan(bite(quiet(out(OPEN, 'clear', NIGHT))));
    // And a wood still breaks it.
    expect(bite(quiet(out(PINES, 'blizzard')))).toBeLessThan(bite(quiet(out(OPEN, 'blizzard'))));
  });

  it('fills prints with new snow, scours them off open ground in a wind, and VETH sweeps them clean', () => {
    const snowed = quiet(out(WOOD_TRAIL, 'heavy'));
    expect(filled(snowed)).toBe('snow');
    expect(type(snowed, 'look at tracks')[0]).toBe(words('filledTracks'));
    expect(type(snowed, 'follow tracks')[0]).toBe(words('filledFollow'));
    // A wood keeps the wind off them; open ground does not.
    expect(filled(quiet(out(WOOD_TRAIL, 'wind')))).toBe(false);
    const scoured = quiet(out(OPEN_TRAIL, 'wind'));
    expect(filled(scoured)).toBe('wind');
    expect(type(scoured, 'follow tracks')[0]).toBe(words('scouredFollow'));
    // VETH sweeps the new snow off for a while, and the prints can be read again.
    snowed.teach('word:veth');
    expect(type(snowed, 'veth').join(' ')).toContain(words('sweep'));
    expect(filled(snowed)).toBe(false);
    expect(type(snowed, 'look at tracks')[0]).not.toBe(words('filledTracks'));
    // In clear weather they are just tracks.
    expect(filled(quiet(out(WOOD_TRAIL, 'clear')))).toBe(false);
  });

  it('sends the herds into the trees before a storm, and the ravens down out of a fog', () => {
    const herd = (sim: Sim) => sim.rs.actors.filter((a) => /:herd\d+$/.test(a.id) && !a.ai.gone);
    expect(herd(out(FEED, 'clear')).length).toBeGreaterThan(0);
    const storm = out(FEED, 'blizzard');
    for (let i = 0; i < 900 && herd(storm).length; i++) storm.step();
    expect(herd(storm)).toEqual([]);
    // On gentle the weather only looks: they feed as they would.
    const gentle = game();
    gentle.state.tick = DAY;
    gentle.state.flags.gentle = true;
    gentle.state.flags['sky.is'] = 'blizzard';
    gentle.enterRoom(FEED, 160, 150);
    expect(herd(gentle).length).toBeGreaterThan(0);
  });

  it('shortens sight in fog and snow, both ways: the far skyline goes, and keepers notice later', () => {
    const clear = quiet(out(AFAR, 'clear'));
    const fog = quiet(out(AFAR, 'fog'));
    expect(type(clear, 'look').join(' ')).toContain(def(AFAR).afar!.trim());
    expect(type(fog, 'look').join(' ')).not.toContain(def(AFAR).afar!.trim());
    expect(sightHere(fog)).toBeGreaterThan(0);
    expect(sightHere(clear)).toBe(0);
    const k = out(KEEPER, 'fog');
    expect(noticeIn(k, 200)).toBeLessThan(200);
    expect(noticeIn(out(KEEPER, 'clear'), 200)).toBe(200);
    // SOL lifts the fog for a moment, and VETH tears it.
    for (const w of ['sol', 'veth']) {
      const sim = quiet(out(PINES, 'fog'));
      sim.teach(`word:${w}`);
      type(sim, w);
      expect(sightHere(sim), w).toBe(0);
    }
  });

  it('will not let a spark take in a wind on open ground, nor anything in a blizzard; a wood or the Flame will do', () => {
    const windy = quiet(out(OPEN, 'wind'));
    windy.give('firewood');
    expect(type(windy, 'make a fire')[0]).toBe(words('noSpark'));
    expect(fireNear(windy)).toBe(false);
    windy.teach('flame');
    type(windy, 'cast flame');
    expect(fireNear(windy)).toBe(true);
    const storm = quiet(out(OPEN, 'blizzard'));
    storm.give('firewood');
    expect(type(storm, 'make a fire')[0]).toBe(words('noFire'));
    // ISKA holds the air still long enough.
    storm.teach('word:iska');
    type(storm, 'iska');
    type(storm, 'make a fire');
    expect(fireNear(storm) || !!storm.state.flags.stilled).toBe(true);
    const wood = quiet(out(PINES, 'blizzard'));
    type(wood, 'make a fire');
    expect(fireNear(wood)).toBe(true);
    // On gentle, any weather takes a spark.
    const gentle = quiet(out(OPEN, 'blizzard'));
    gentle.state.flags.gentle = true;
    gentle.give('firewood');
    type(gentle, 'make a fire');
    expect(fireNear(gentle)).toBe(true);
  });

  it('shows some plants only in some weather', () => {
    const t = DAY_LENGTH * 3 + 0.7 * DAY_LENGTH;
    const shows = (sky: SkyKind) => out(STARWORT, sky, t).things().some((x) => x.take === 'starwort');
    const night = out(STARWORT, 'clear', t);
    expect(plantShows(night, 'starwort')).toBe(true);
    expect(plantShows(out(STARWORT, 'overcast', t), 'starwort')).toBe(false);
    expect(shows('overcast')).toBe(false);
    expect(shows('clear') || night.daylight() > 0.35).toBe(true);
  });

  it('slows a walk through a blizzard on open ground, but never stops it', () => {
    const far = (sky: SkyKind) => {
      const sim = quiet(out(OPEN, sky));
      // (Clear of whatever is about lower down the picture.)
      [sim.p.x, sim.p.y] = [120, 136];
      sim.step([{ t: 'move', dx: 1, dy: 0 }]);
      for (let i = 0; i < 36; i++) sim.step();
      expect(sim.state.room).toBe(OPEN);
      return sim.p.x - 120;
    };
    // No striding out in it, and on open ground every third step does not come: slow, not stopped.
    expect(far('blizzard')).toBeLessThan(far('clear') * 0.7);
    expect(far('blizzard')).toBeGreaterThan(far('clear') * 0.3);
  });

  it('can be waited out by a fire or under a roof, and not in the valley', () => {
    const sim = quiet(out(PINES, 'blizzard'));
    type(sim, 'make a fire');
    expect(offered(sim)).toContain('wait out the storm');
    const t = sim.state.tick;
    expect(type(sim, 'wait out the storm').join(' ')).toContain(words('waitFire'));
    expect(sim.state.tick - t).toBeGreaterThanOrEqual(W.slot - 5);
    expect(type(out('village', 'blizzard'), 'wait out the storm')[0]).toBe(words('valley'));
    expect(type(quiet(out(PINES, 'clear')), 'wait out the storm')[0]).toBe(words('notStorm'));
  });

  it('is foretold by the people who know it, in their own words, and truly', () => {
    for (const who of ['halla', 'ivar', 'brekka']) {
      const seen = new Set<string>();
      for (let s = 0; s < 60 && seen.size < 3; s++) {
        const sim = meet(who, s * W.slot + 10);
        const a = ahead(sim);
        const line = forecastTopics[who].find((l) => l.if?.some((c) => 'sky' in c && c.sky === `ahead:${a}`)) ?? forecastTopics[who].find((l) => !l.if)!;
        const said = type(sim, `ask ${who} about forecast`).join(' ');
        expect(said, `${who} ${a}`).toContain(line.say.slice(1, 30));
        seen.add(a);
      }
      expect(seen.size, who).toBeGreaterThan(2);
    }
    // And typed as a question.
    for (const line of ['will it snow?', 'how long will the storm last?', 'will the wind drop', 'when will it stop snowing']) {
      const sim = quiet(out(PINES, 'heavy'));
      const said = type(sim, line).join(' ');
      expect(said, line).toContain(W.kinds.heavy.sky);
    }
  });

  it('shows its signs before it comes: a ring round the moon on a clear night, the wind backing', () => {
    let ring = false;
    let backing = false;
    for (let t = DAY_LENGTH; t < DAY_LENGTH * 40 && !(ring && backing); t += 200) {
      const sim = game();
      sim.state.tick = t;
      sim.enterRoom(PINES, 160, 150);
      sim.drain();
      quiet(sim);
      const a = ahead(sim);
      const k = skyAt(sim);
      const look = type(sim, 'look').join(' ');
      if (look.includes(words('ring'))) {
        ring = true;
        expect(['storm', 'snow']).toContain(a);
        expect(W.kinds[k].cloud).toBe(false);
      }
      if (look.includes(words('backing'))) {
        backing = true;
        expect(a).toBe('storm');
      }
    }
    expect(ring).toBe(true);
    expect(backing).toBe(true);
  });
});

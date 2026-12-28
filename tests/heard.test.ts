// What can be heard: it answers to the world as it stands, it tells the truth about what is out
// there, it changes nothing by being listened to, and every sound the game asks for can be made.

import { describe, expect, it } from 'vitest';
import { bearing, Ear, ground, heard, wolvesAbout, type Cue } from '../src/engine/heard';
import { keptAt, parseWild, roomOf, wildId } from '../src/engine/frontier';
import { DAY_LENGTH, type Sim } from '../src/engine/sim';
import { content } from '../src/game/content';
import { loop, LOOPS, render, variants, VOICES, voiceNamed } from '../src/voices';
import { game, says, type, walk } from './helpers';

/** Every line of the game, by file. */
const SOURCE = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

const DAY = DAY_LENGTH * 3 + 0.12 * DAY_LENGTH;
const NIGHT = DAY_LENGTH * 3 + 0.66 * DAY_LENGTH;

function out(room: string, sky = 'clear', when = DAY): Sim {
  const sim = game();
  sim.state.tick = when;
  sim.state.flags['sky.is'] = sky;
  sim.enterRoom(room, 160, 150);
  sim.rs.actors = [];
  sim.drain();
  return sim;
}

/** Go on for a while, and give back everything that was heard. */
function listenFor(sim: Sim, ticks: number, ear = new Ear()): Cue[] {
  const cues: Cue[] = ear.listen(sim);
  for (let i = 0; i < ticks; i++) sim.step(), cues.push(...ear.listen(sim));
  return cues;
}

describe('what goes on all the while', () => {
  it('has the wind blow as the weather does, and snow heard as it falls', () => {
    const [clear, wind, storm] = ['clear', 'wind', 'blizzard'].map((k) => heard(out('wild_3_3', k)));
    expect(clear.wind).toBeLessThan(wind.wind);
    expect(wind.wind).toBeLessThan(storm.wind);
    expect([clear.snow, wind.snow]).toEqual([0, 0]);
    expect(storm.snow).toBe(1);
    // Harder, the further out.
    expect(heard(out('wild_10_3', 'wind')).wind).toBeGreaterThan(wind.wind);
    // At home there is hardly any, whatever it does out there.
    expect(heard(out('village', 'blizzard')).wind).toBeLessThan(0.5);
  });

  it('has a fire louder the nearer it is, and from its own side', () => {
    const sim = out('wild_3_3');
    Object.assign(sim.state.flags, { 'camp.room': 'wild_3_3', 'camp.x': 160, 'camp.y': 140, 'camp.out': sim.state.tick + 5000 });
    const from = (x: number): { vol: number; pan: number } => ((sim.p.x = x), (sim.p.y = 142), heard(sim).fire);
    expect(from(150).vol).toBeGreaterThan(2 * from(60).vol);
    expect(from(60).pan).toBeGreaterThan(0);
    expect(from(260).pan).toBeLessThan(0);
  });

  it('has nothing at all to be heard while ISKA holds the air, nor where the snow hangs in it, until the winter breaks', () => {
    const sim = out('wild_3_3', 'blizzard');
    expect(heard(sim).held).toBe(false);
    sim.teach('word:iska');
    type(sim, 'iska');
    expect(heard(sim)).toMatchObject({ held: true, wind: 0, snow: 0, fire: { vol: 0 } });
    const north = game('windend');
    expect(heard(north).held).toBe(true);
    north.state.flags['winter.broken'] = true;
    expect(heard(north).held).toBe(false);
    expect(heard(north).wind).toBeGreaterThan(0);
  });

  it('has water running under everything once it thaws', () => {
    const sim = out('village');
    expect(heard(sim).water.vol).toBe(0);
    Object.assign(sim.state.flags, { 'hearth.lit': true, 'winter.broken': true, 'winter.tick': 1, 'thaw.home': true });
    expect(heard(sim).water.vol).toBeGreaterThan(0);
  });
});

describe('an ear', () => {
  it('changes nothing by listening', () => {
    const run = (ear?: Ear): string => {
      const sim = out('wild_3_3', 'clear', NIGHT);
      sim.spawn('wolf', 250, 140);
      sim.spawn('deer', 60, 140);
      for (let i = 0; i < 300; i++) sim.step(i === 5 ? [{ t: 'move', dx: 1, dy: 0 }] : i % 30 === 9 ? [{ t: 'attack' }] : []), ear?.listen(sim);
      return JSON.stringify(sim.state);
    };
    expect(run(new Ear())).toBe(run());
  });

  it('hears each foot come down on what is under it', () => {
    const sim = out('wild_5_2');
    const ear = new Ear();
    ear.listen(sim);
    const cues: Cue[] = [];
    sim.step([{ t: 'move', dx: 1, dy: 0 }]);
    for (let i = 0; i < 30; i++) cues.push(...ear.listen(sim)), sim.step();
    const feet = cues.filter((c) => c.s.startsWith('step.') && c.vol > 0.3);
    expect(feet.length).toBeGreaterThanOrEqual(4);
    expect(feet.length).toBeLessThanOrEqual(6);
    expect(new Set(feet.map((c) => c.s))).toEqual(new Set(['step.snow']));
    // Standing still, none.
    sim.step([{ t: 'move', dx: 0, dy: 0 }]);
    expect(listenFor(sim, 60, ear).filter((c) => c.s.startsWith('step.') && c.vol > 0.3)).toEqual([]);
  });

  it('knows snow from ice, boards, earth, stone and wet snow', () => {
    const under = (room: string, x: number, y: number, flags = {}): string => {
      const sim = game(room);
      Object.assign(sim.state.flags, flags);
      return ground(sim, x, y);
    };
    expect(under('hall', 160, 150)).toBe('boards');
    expect(under('inn', 160, 150)).toBe('boards');
    expect(under('hut', 200, 150)).toBe('earth');
    expect(under('hollow', 160, 150)).toBe('snow');
    expect(under('hollow', 160, 150, { 'hearth.lit': true, 'winter.broken': true, 'winter.tick': 1 })).toMatch(/snow|slush/);
    const vault = find((x, y) => !!roomOf(content, `vault_${x}_${y}_1`)?.scene.layers.some((l) => l.t === 'minewall'));
    expect(under(`vault_${vault.join('_')}_1`, 160, 150)).toBe('stone');
    const seen = new Set<string>();
    for (let x = 20; x < 300; x += 8) for (let y = 110; y < 164; y += 6) seen.add(under0(x, y));
    expect([...seen]).toEqual(expect.arrayContaining(['snow', 'boards', 'earth']));
  });

  it('hears a blow coming before it lands', () => {
    const sim = out('wild_3_3');
    sim.spawn('wolf', 190, 150);
    const ear = new Ear();
    let warned = -1;
    let struck = -1;
    for (let i = 0; i < 200 && struck < 0; i++) {
      if (ear.listen(sim).some((c) => c.s === 'snarl') && warned < 0) warned = i;
      sim.step();
      if (sim.drain().some((e) => e.t === 'sound' && e.id === 'hurt')) struck = i;
    }
    expect(warned).toBeGreaterThan(-1);
    expect(struck).toBeGreaterThan(warned);
  });

  it('hears the smith at his anvil by day, once he has a fire, and never before or at night', () => {
    const blows = (flags: object, when: number): number => {
      const sim = game();
      Object.assign(sim.state.flags, flags);
      sim.state.tick = when;
      sim.enterRoom('village', 160, 150);
      return listenFor(sim, 900).filter((c) => c.s === 'anvil').length;
    };
    expect(blows({}, DAY)).toBe(0);
    expect(blows({ 'hearth.lit': true }, DAY)).toBeGreaterThan(2);
    expect(blows({ 'hearth.lit': true }, NIGHT)).toBe(0);
  });

  it('hears only the word where the snow hangs, and then nothing', () => {
    const sim = game('hollow');
    expect(new Set(listenFor(sim, 200).map((c) => c.s))).toEqual(new Set(['whisper']));
    sim.state.flags['hollow.joined'] = true;
    expect(listenFor(sim, 200)).toEqual([]);
  });
});

/** What is underfoot at the ford, which has a bit of everything. */
const ford = game('ford');
const under0 = (x: number, y: number): string => (ford.scene().blocked(x, y) ? 'snow' : ground(ford, x, y));

function find(want: (x: number, y: number) => boolean): [number, number] {
  for (let r = 2; r < 14; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.max(Math.abs(x), Math.abs(y)) === r && want(x, y)) return [x, y];
  throw new Error('nowhere like that');
}

describe('wolves, a long way off', () => {
  it('says only what is so: where wolves are said to be, wolves are', () => {
    let n = 0;
    for (let x = -9; x <= 9; x++)
      for (let y = -9; y <= 9; y++) {
        if (keptAt(content, x, y) !== 'wolf') continue;
        const id = wildId(x, y);
        if (!parseWild(id) || Object.values(content.frontier!.grid).some(([a, b]) => a === x && b === y)) continue;
        n++;
        expect(roomOf(content, id)!.spawns!.some((s) => (content.enemies[s.kind].kin ?? s.kind) === 'wolf' && s.post), id).toBe(true);
      }
    expect(n).toBeGreaterThan(5);
  });

  /** Everything howled in a night, somewhere wolves are within reach of. */
  const night = (sim: Sim, ticks: number): { pan?: number; id: string }[] => {
    const all: { pan?: number; id: string }[] = [];
    for (let i = 0; i < ticks; i++) {
      sim.p.hp = sim.p.maxHp;
      sim.step();
      sim.rs.actors = [];
      for (const e of sim.drain()) if (e.t === 'sound' && e.id.startsWith('howl')) all.push(e);
    }
    return all;
  };
  const [X, Y] = find((x, y) => {
    const s = out(wildId(x, y));
    if (!s.afield()) return false;
    const [w] = parseWild(s.state.room) ? wolvesAbout(s, 4) : [];
    return !!w && Math.abs(w[0]) > 0 && keptAt(content, x, y) !== 'wolf' && !!roomOf(content, wildId(x, y));
  });

  it('lets them be heard at night from where they are, and never by day', () => {
    const sim = out(wildId(X, Y), 'clear', DAY_LENGTH * 3 + 0.58 * DAY_LENGTH);
    const [[dx, dy]] = wolvesAbout(sim, 4);
    const heardThem = night(sim, 2600);
    expect(heardThem.length).toBeGreaterThan(0);
    expect(Math.sign(heardThem[0].pan!)).toBe(Math.sign(dx));
    expect(String(sim.state.flags['howl.at']).split('|')[1]).toBe(bearing(dx, dy));
    expect(night(out(wildId(X, Y), 'clear', DAY), 2600)).toEqual([]);
  });

  it('lets none be heard from a place once there are none there', () => {
    const sim = out(wildId(X, Y), 'clear', NIGHT);
    for (const [dx, dy] of wolvesAbout(sim, 5)) {
      const id = wildId(X + dx, Y + dy);
      sim.state.flags[`road.${id}`] = true;
    }
    expect(wolvesAbout(sim, 5).filter(([dx, dy]) => keptAt(content, X + dx, Y + dy) === 'wolf')).toEqual([]);
  });

  it('says it in words too, once in a night', () => {
    const sim = out(wildId(X, Y), 'clear', DAY_LENGTH * 3 + 0.58 * DAY_LENGTH);
    const notes: string[] = [];
    for (let i = 0; i < 2600; i++) {
      sim.step();
      sim.rs.actors = [];
      for (const e of sim.drain()) if (e.t === 'note' && /howls/.test(e.text)) notes.push(e.text);
    }
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatch(/north|south|east|west/);
  });
});

describe('LISTEN', () => {
  it('answers with what there is to hear', () => {
    expect(type(out('wild_3_3', 'blizzard'), 'listen').join(' ')).toMatch(/does not stop|leaning/);
    expect(type(out('wild_3_3', 'fog'), 'listen').join(' ')).toContain('closer than it is');
    const sim = out('wild_3_3');
    Object.assign(sim.state.flags, { 'camp.room': 'wild_3_3', 'camp.x': 170, 'camp.y': 150, 'camp.out': sim.state.tick + 5000 });
    expect(type(sim, 'listen').join(' ')).toContain('A fire');
  });

  it('hears what keeps the place next door, and which way it is, unless the wind has it', () => {
    // A place with wolves to the west of it.
    const [x, y] = find((a, b) => keptAt(content, a - 1, b) === 'wolf' && roomOf(content, wildId(a, b))?.exits?.w === wildId(a - 1, b) && !keptAt(content, a, b));
    const sim = out(wildId(x, y));
    expect(type(sim, 'listen').join(' ')).toContain('To the west, wolves');
    sim.state.flags[`road.${wildId(x - 1, y)}`] = true;
    expect(type(sim, 'listen').join(' ')).not.toContain('To the west, wolves');
  });

  it('is quiet where the country is held', () => {
    expect(says(game('oldroad').drain())).toEqual([]);
    expect(type(game('windend'), 'listen').join(' ')).toContain('eyelids');
  });
});

describe('the sounds', () => {
  it('has one for everything the game asks to be heard', () => {
    const asked = new Set<string>();
    const text = Object.entries(SOURCE).filter(([f]) => !f.endsWith('voices.ts')).map(([, s]) => s).join('\n');
    for (const m of text.matchAll(/(?:sim|this)\.sound\('([^']+)'|\bsay\('([^']+)', [\d(f]|\{ sound: '([^']+)' \}|\bs: '([^']+)', (?:every|x:)/g)) asked.add(m[1] ?? m[2] ?? m[3] ?? m[4]);
    for (const w of Object.values(content.words)) asked.add(`word.${w.kind}`);
    for (const s of Object.values(content.spells)) asked.add(`cast.${s.kind === 'bolt' ? s.shot : s.kind}`);
    for (const g of ['snow', 'slush', 'ice', 'boards', 'stone', 'earth', 'water', 'hoof']) asked.add(`step.${g}`);
    expect(asked.size).toBeGreaterThan(40);
    expect([...asked].filter((id) => !voiceNamed(id))).toEqual([]);
    // Anything of a kind that has its own is given it, not the plain one.
    expect([...asked].filter((id) => /^(step|word|cast|howl)\./.test(id) && voiceNamed(id) !== id)).toEqual([]);
    // And there are none that nothing asks for.
    const kinds = (id: string): boolean => asked.has(id) || text.includes(`'${id}'`) || (id.startsWith('hit.') && text.includes(`'${id.slice(4)}'`));
    expect(Object.keys(VOICES).filter((id) => !kinds(id) && !Object.keys(VOICES).some((v) => v.startsWith(`${id}.`)))).toEqual([]);
  });

  it('makes each no louder than it should be, and lets it end at nothing', () => {
    for (const id of Object.keys(VOICES))
      for (let k = 0; k < variants(id); k++) {
        const d = render(id, k);
        const top = d.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
        expect(top, id).toBeGreaterThan(VOICES[id].peak * 0.8);
        expect(top, id).toBeLessThanOrEqual(0.6);
        expect(Math.abs(d[d.length - 1]), id).toBeLessThan(0.001);
        expect(Math.abs(d[0]), id).toBeLessThan(0.2 * VOICES[id].peak + 0.001);
      }
  });

  it('makes loops that can be gone round without a click', () => {
    for (const id of Object.keys(LOOPS)) {
      const d = loop(id);
      const rms = Math.sqrt(d.reduce((s, x) => s + x * x, 0) / d.length);
      expect(rms, id).toBeGreaterThan(0.06);
      // No more of a step from the end to the beginning than there is anywhere in it.
      let most = 0;
      for (let i = 1; i < d.length; i++) most = Math.max(most, Math.abs(d[i] - d[i - 1]));
      expect(Math.abs(d[0] - d[d.length - 1]), id).toBeLessThanOrEqual(most);
    }
  });
});

// The half of tools/listen.ts that runs in the browser: plays short pieces of the game without
// showing them, and renders what would have been heard, faster than it would take to hear it.

import { Ear, heard, type Cue } from '../src/engine/heard';
import { roomOf, wildId } from '../src/engine/frontier';
import { DAY_LENGTH, Sim } from '../src/engine/sim';
import type { GameState, Intent } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';
import { parse, rig, scheduleBar } from '../src/music';
import { Soundscape } from '../src/soundscape';

const TICKS = 20;
const at = (day: number, hour: number): number => Math.round((day + hour / 24 - 0.12) * DAY_LENGTH);

function game(room: string, x: number, y: number, tick: number, flags: GameState['flags'] = {}): Sim {
  const sim = new Sim(content, { behaviours });
  Object.assign(sim.state.flags, { 'hint.night': true }, flags);
  sim.state.tick = tick;
  Object.assign(sim.p, { hp: 1e6, maxHp: 1e6, sp: 1e6, maxSp: 1e6, mp: 1e6, maxMp: 1e6, weapon: 'sword', words: Object.values(content.words).map((w) => w.id), spells: Object.keys(content.spells) });
  sim.p.inv.sword = 1;
  sim.enterRoom(room, x, y);
  sim.step();
  sim.drain();
  return sim;
}
const LIT = { 'hearth.lit': true };
const THAWED = { ...LIT, 'winter.broken': true, 'winter.tick': 1, 'thaw.home': true };
const camped = (sim: Sim, dx = 30): Sim => (Object.assign(sim.state.flags, { 'camp.room': sim.state.room, 'camp.x': sim.p.x + dx, 'camp.y': sim.p.y, 'camp.out': sim.state.tick + DAY_LENGTH }), sim);
const find = (want: (x: number, y: number) => boolean): [number, number] => {
  for (let r = 2; r < 14; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.max(Math.abs(x), Math.abs(y)) === r && want(x, y)) return [x, y];
  throw new Error('nowhere like that');
};
const alone = (sim: Sim): Sim => ((sim.rs.actors = sim.rs.actors.filter((a) => a.kind === 'npc')), sim);
/** A place out beyond the valley with nothing of its own about it. */
const open = (sky: string, tick = at(3, 11)): Sim => alone(game('wild_3_3', 150, 140, tick, { ...LIT, 'sky.is': sky }));

interface Piece {
  seconds: number;
  sim: () => Sim;
  /** What the player does, by the second. */
  does?: [number, Intent[]][];
  tune?: string;
}
const walk = (dx: number, dy = 0): Intent[] => [{ t: 'move', dx, dy }];
const say = (line: string): Intent[] => [{ t: 'say', line }];
const strike: Intent[] = [{ t: 'attack' } as Intent];

export const PIECES: Record<string, Piece> = {
  'village-cold': { seconds: 20, sim: () => game('village', 120, 146, at(1, 11)), does: [[2, walk(1)], [6, walk(0)]] },
  'village-thawed': { seconds: 24, sim: () => game('village', 180, 156, at(9, 13), THAWED), does: [[2, walk(-1)], [5, walk(0)], [16, walk(1)], [18, walk(0)]] },
  'village-music': { seconds: 24, sim: () => game('village', 180, 156, at(9, 13), THAWED), tune: 'village', does: [[2, walk(-1)], [5, walk(0)]] },
  river: { seconds: 14, sim: () => game('ford', 160, 160, at(1, 11)), does: [[1, walk(0, -1)], [4, walk(0)]] },
  clear: { seconds: 20, sim: () => open('clear'), does: [[2, walk(1)], [6, walk(0)]] },
  wind: { seconds: 20, sim: () => open('wind') },
  blizzard: { seconds: 26, sim: () => open('blizzard'), does: [[3, walk(1)], [6, walk(0)]] },
  'blizzard-far': { seconds: 20, sim: () => alone(game('wild_10_3', 150, 140, at(3, 11), { ...LIT, 'sky.is': 'blizzard' })) },
  calm: { seconds: 16, sim: () => open('clear') },
  fog: { seconds: 16, sim: () => open('fog') },
  rain: { seconds: 16, sim: () => alone(game('wild_1_4', 150, 140, at(12, 11), { ...THAWED, 'sky.is': 'rain' })) },
  'fire-at-night': { seconds: 30, sim: () => camped(open('clear', at(3, 23)), 60), does: [[2, walk(1)], [3.4, walk(0)]] },
  vault: { seconds: 26, sim: () => { const [x, y] = find((X, Y) => !!roomOf(content, `vault_${X}_${Y}_1`)?.scene.props.some((p) => p.t === 'drip')); return alone(game(`vault_${x}_${y}_1`, 120, 150, at(3, 11), { ...LIT, light: at(30, 0) })); }, does: [[2, walk(1)], [6, walk(0)], [14, walk(-1)], [17, walk(0)]] },
  'inn-fire': { seconds: 16, sim: () => game('inn', 220, 152, at(3, 20), LIT), does: [[2, walk(-1)], [6, walk(0)]] },
  'hall-cold': { seconds: 14, sim: () => game('hall', 160, 140, at(1, 11)) },
  'held-country': { seconds: 14, sim: () => game('hanging', 160, 140, at(5, 11), { ...LIT, 'gate.open': true }), does: [[2, walk(0, 1)], [4, walk(0)], [6, walk(1)], [8, walk(0)]] },
  'hollow-word': { seconds: 14, sim: () => game('hollow', 160, 150, at(5, 11), { ...LIT, 'gate.open': true, 'still.path1': true, 'still.path2': true }) },
  iska: { seconds: 18, sim: () => camped(open('wind', at(3, 23)), 24), does: [[4, say('iska')], [12, walk(1)], [13, walk(0)]] },
  words: { seconds: 24, sim: () => open('clear'), does: [[1, say('veth')], [7, say('sol')], [14, say('orun')]] },
  spells: { seconds: 18, sim: () => open('clear'), does: [[1, say('cast flame')], [4, say('cast frost')], [7, say('cast mend')], [11, say('cast light')], [14, say('cast ward')]] },
  wolves: { seconds: 22, sim: () => { const s = open('clear', at(3, 22)); s.spawn('wolf', 260, 140); s.spawn('wolf', 40, 150); return s; }, does: Array.from({ length: 24 }, (_, k): [number, Intent[]] => [2 + k * 0.7, strike]) },
  'wolves-music': { seconds: 22, tune: 'battle', sim: () => { const s = open('clear', at(3, 22)); s.spawn('wolf', 260, 140); s.spawn('wolf', 40, 150); return s; }, does: Array.from({ length: 24 }, (_, k): [number, Intent[]] => [2 + k * 0.7, strike]) },
  music: { seconds: 24, sim: () => game('hanging', 160, 140, at(5, 11), { ...LIT, 'gate.open': true }), tune: 'valley' },
};
/** Single sounds worth hearing for themselves. */
const ONES: Record<string, [string, number]> = { howl: ['howl', 0.6], 'howl-far': ['howl.far', 0.3], bell: ['bell', 1], 'winter-breaks': ['snowfall', 1], raven: ['raven', 0.42], step: ['step.snow', 0.42], parry: ['parry', 1], hit: ['hit.hide', 1], hurt: ['hurt', 1], door: ['door', 1] };

async function render(name: string, rate: number): Promise<{ pcm: string; seconds: number; took: number; cues: string[] }> {
  const one = ONES[name];
  const piece = PIECES[name];
  const seconds = one ? 7 : piece.seconds;
  const ctx = new OfflineAudioContext(2, Math.floor(rate * seconds), rate);
  const scape = new Soundscape(ctx);
  const cues: string[] = [];
  if (one) scape.play({ s: one[0], vol: one[1], pan: 0, k: 1 }, 0.1);
  else {
    const sim = piece.sim();
    const ear = new Ear();
    ear.listen(sim);
    const does = [...(piece.does ?? [])];
    // The music alone, to weigh the rest against.
    const bare = name === 'music';
    for (let k = 0; k < seconds * TICKS; k++) {
      const t = k / TICKS;
      const now: Intent[] = [];
      while (does.length && does[0][0] <= t) now.push(...does.shift()![1]);
      sim.step(now);
      const heardNow: Cue[] = sim.drain().flatMap((e) => (e.t === 'sound' ? [{ s: e.id, vol: e.vol ?? 1, pan: e.pan ?? 0, k: e.k ?? 1 }] : []));
      heardNow.push(...ear.listen(sim));
      if (bare) continue;
      for (const c of heardNow) scape.play(c, t), cues.push(`${t.toFixed(1)} ${c.s} ${c.vol.toFixed(2)}`);
      if (k % 4 === 0) scape.update(heard(sim), t);
    }
    if (piece.tune) {
      const tune = content.music[piece.tune];
      const out = ctx.createGain();
      out.gain.value = 0.5;
      out.connect(scape.music);
      const r = rig(ctx, out);
      const p = parse(tune);
      for (let bar = 0, t = 0.1; t < seconds; bar++, t += (60 / tune.bpm) * tune.beats) scheduleBar(r, p, bar % tune.bars, t);
    }
  }
  const from = performance.now();
  const buf = await ctx.startRendering();
  const took = performance.now() - from;
  const [l, r] = [buf.getChannelData(0), buf.getChannelData(1)];
  const both = new Float32Array(l.length * 2);
  for (let i = 0; i < l.length; i++) (both[2 * i] = l[i]), (both[2 * i + 1] = r[i]);
  const bytes = new Uint8Array(both.buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return { pcm: btoa(s), seconds, took, cues };
}

Object.assign(window, { listen: render, pieces: [...Object.keys(PIECES), ...Object.keys(ONES)], wildId });

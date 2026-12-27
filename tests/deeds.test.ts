import { describe, expect, it } from 'vitest';
import type { Cond, Effect } from '../src/engine/types';
import { content } from '../src/game/content';
import { game, type } from './helpers';

const deeds = content.deeds!;
/** Every flag a condition speaks of. */
const flags = (cs: Cond[] = []): string[] => cs.flatMap((c) => ('flag' in c ? [c.flag] : 'not' in c ? flags([c.not]) : 'any' in c ? flags(c.any) : []));
const sung = new Set(deeds.flatMap((d) => flags(d.if)));
/** The effects of every rule, however it is reached. */
const effects = JSON.stringify(content);
/** Kept by the engine or a behaviour, and not by any rule. */
const COUNTED = ['kills', 'tonic', 'bier.gone', 'bounty.n', 'bounty.last', 'bier.told', 'back.n', 'neighbours', 'hands.spared', 'hands.struck', 'home.at', 'slept.out', 'fire.made', 'thieves.farm', 'wild.known.whitehart', 'let.wild_-2_6', 'slain.howeking', 'slain.whitedam', 'slain.cellarer', 'slain.watchcaptain'];

/**
 * What is done out at the sights, and is not sung of: looking and reading, what a story of its own
 * already tells, and what came to nothing.
 */
const LEFT = ['sight.roadstone', 'sight.fingerpost', 'sight.fishhole', 'sight.ferry', 'sight.wishes', 'sight.sleeper', 'sight.stray', 'sight.sledge', 'sight.pedlar'];

const read = (sim: ReturnType<typeof game>): string => {
  sim.drain();
  sim.step([{ t: 'say', line: 'deeds' }]);
  return sim.drain().flatMap((e) => (e.t === 'page' ? e.lines : [])).join('\n');
};

describe('the saga', () => {
  it('sings of nothing that cannot be done', () => {
    const never = [...sung].filter((f) => !COUNTED.includes(f) && !effects.includes(`"set":"${f}"`) && !effects.includes(`"add":"${f}"`));
    expect(never).toEqual([]);
  });

  it('remembers every story that was finished', () => {
    const missing = Object.values(content.quests).filter((q) => {
      const named = deeds.some((d) => d.if?.some((c) => 'quest' in c && c.quest === q.id));
      const sings: Record<string, string> = { hearth: 'hearth.lit', bounty: 'bounty.n', north: 'coal.given' };
      return !named && !sung.has(sings[q.id]);
    });
    expect(missing.map((q) => q.id)).toEqual([]);
  });

  it('remembers what was done at every sight, and every gap somebody was talked or worked through', () => {
    const at = [...new Set([...JSON.stringify(content.frontier!.sights).matchAll(/"set":"(sight\.\w+)"/g)].map((m) => m[1]))];
    expect(at.length).toBeGreaterThan(12);
    expect(at.filter((f) => !sung.has(f) && !LEFT.includes(f))).toEqual([]);
    const lets = Object.entries(content.frontier!.marches!.crossings!).flatMap(([cell, x]) =>
      [...(x.rules ?? []).map((r) => r.do), ...(x.toll ? [x.toll.brokeDo ?? []] : [])]
        .filter((d) => d.some((e: Effect) => 'run' in e && e.run === 'letBy'))
        .map((d) => ({ cell, by: [`let.wild_${cell.replace(',', '_')}`, ...d.flatMap((e: Effect) => ('set' in e ? [e.set] : []))] })));
    expect(lets.length).toBeGreaterThan(3);
    // (At Tally Gap whoever has nothing is only written down.)
    expect(lets.filter((l) => l.cell !== '-6,-5' && !l.by.some((f) => sung.has(f)))).toEqual([]);
  });

  it('names the work the Elder gave, and not the job that has a line of its own', () => {
    const sim = game('hall');
    Object.assign(sim.state.flags, { 'hearth.lit': true, 'bounty.name': 'Ash Camp', 'bounty.way': 'two ridges west', 'bounty.what': content.text['bounty.what.camp'], 'bounty.room': 'wild_-3_0', 'bounty.done': true, 'quest:bounty': 2 });
    sim.behaviours.bountyPay(sim, 'marta');
    expect(read(sim)).toContain('Went out two ridges west at a word from the Elder, and had the reavers driven out of Ash Camp.');
    const other = game('hall');
    Object.assign(other.state.flags, { 'hearth.lit': true, 'bier.told': true, 'bier.gone': true, 'bier.buried': true, 'bier.seen': true, 'bounty.name': 'Thorn Dell', 'bounty.what': content.text['bounty.what.bier'], 'bounty.room': 'wild_-2_-3', 'bounty.done': true, 'quest:bounty': 2 });
    other.behaviours.bountyPay(other, 'marta');
    expect(read(other)).toContain('Ragna Toft came home');
    expect(read(other)).not.toMatch(/the Elder asked|word from the Elder/);
  });

  it('sings of what was done for nobody, when it was done', () => {
    const spring = game();
    spring.state.flags['hearth.lit'] = true;
    spring.enterRoom('wild_-3_-6', 80, 156);
    expect(read(spring)).not.toContain('stag');
    type(spring, 'break the ice');
    expect(read(spring)).toContain('Broke a red stag out of the ice');
  });
});

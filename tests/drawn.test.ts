import { describe, expect, it } from 'vitest';
import { facesHere } from '../src/engine/looks';
import { depart } from '../src/engine/leave';
import { R } from '../src/engine/palette';
import { DAY_LENGTH, Sim } from '../src/engine/sim';
import { SEASONS } from '../src/engine/thaw';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';
import { drawnWrong, toldOnly } from '../tools/drawn';
import { TEN, faceWrong } from '../tools/faces';
import { finished } from '../tools/finished';

/** The morning after everything, so many seasons on. */
function after(season: (typeof SEASONS)[number], years = 0): Sim {
  const { sim } = finished(0);
  sim.state.flags['year.tick'] = sim.state.tick - ((SEASONS.indexOf(season) + years * 4) * content.year!.days + 2) * DAY_LENGTH;
  sim.state.flags['sky.is'] = 'overcast';
  return sim;
}

describe('the picture and the time of year', () => {
  for (const season of SEASONS)
    it(`draws the valley as it is told in the ${season}`, () => {
      const sim = after(season);
      for (const room of ['ford', 'village', 'pinewood', 'farm', 'tower', 'ridge', 'barrow', 'tarn', 'inn', 'hall']) {
        sim.enterRoom(room, 160, 150);
        expect(drawnWrong(sim, room)).toEqual([]);
      }
    });

  it('has snow on the ground in the winter, and none in the summer', () => {
    const snow = (sim: Sim): number => {
      sim.enterRoom('village', 160, 150);
      const sc = sim.scene();
      return sc.ramp.reduce((n, r, i) => n + Number(r === R.snow && !sc.pri[i] && i > 130 * 320), 0);
    };
    expect(snow(after('summer'))).toBe(0);
    expect(snow(after('winter'))).toBeGreaterThan(2000);
  });

  it('draws whatever is told differently once something has happened', () => {
    expect(toldOnly()).toEqual([]);
  });
});

describe('leaving', () => {
  it('is seen: whoever goes walks out of the picture, and is no part of the place while they do', () => {
    const sim = new Sim(content, { behaviours });
    sim.enterRoom('pinewood', 160, 150);
    const wolves = sim.rs.actors.filter((a) => a.ref === 'wolf');
    expect(wolves.length).toBeGreaterThan(0);
    depart(sim, wolves);
    expect(sim.rs.actors.some((a) => a.ref === 'wolf')).toBe(false);
    const xs: number[] = [];
    for (let i = 0; i < 400 && sim.leaving.length; i++) xs.push(sim.leaving[0].a.x), sim.step();
    expect(xs.length).toBeGreaterThan(20);
    expect(sim.leaving).toEqual([]);
    expect(xs.at(-1)! < 0 || xs.at(-1)! > 320).toBe(true);
    // Nothing of it is kept.
    depart(sim, [{ ...wolves[0], x: 160 }]);
    expect(JSON.stringify(sim.state)).not.toContain('leaving');
    sim.enterRoom('village', 160, 150);
    expect(sim.leaving).toEqual([]);
  });
});

describe('faces', () => {
  const face = (sim: Sim, id: string, text = '') => facesHere()!.of(sim, content.chars[id].name, text)!;

  it('has one for everybody, and the same one every time', () => {
    const sim = new Sim(content, { behaviours });
    for (const c of Object.values(content.chars)) {
      if (c.spec.body && c.spec.body !== 'human') continue;
      const l = face(sim, c.id);
      expect(facesHere()!.draw(l)).toEqual(facesHere()!.draw(face(sim, c.id)));
    }
  });

  it('smiles over nobody\'s grave, and weeps only where it is told', () => {
    const sim = after('summer');
    sim.enterRoom('hall', 160, 150);
    expect(face(sim, 'marta', '"The barley is in."').mood).toBe('warm');
    expect(face(sim, 'marta', '"He is dead," says Marta.').mood).toBe('plain');
    expect(faceWrong({ ...face(sim, 'marta'), mood: 'warm' }, '"He is dead."', 'summer')).toHaveLength(1);
    expect(face(sim, 'marta', 'She laughs once, without much pleasure in it.').mood).toBe('plain');
    for (const id of TEN) expect(face(sim, id, 'She does not smile.').spec.marks ?? []).not.toContain('tear');
  });

  it('is older once the years have gone by', () => {
    const [now, then] = [after('spring'), after('spring', 4)];
    for (const sim of [now, then]) sim.enterRoom('inn', 160, 150);
    expect(face(then, 'halla').spec.age!).toBeGreaterThan(face(now, 'halla').spec.age ?? 0);
    // A child who is seven stays seven, as she says she is.
    expect(face(then, 'tova').spec.age ?? 0).toBe(face(now, 'tova').spec.age ?? 0);
  });
});

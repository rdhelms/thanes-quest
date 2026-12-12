import { describe, expect, it } from 'vitest';
import { isPass, roomOf, wildId } from '../src/engine/frontier';
import { content } from '../src/game/content';
import { game, offered, says, type } from './helpers';

/**
 * The second story, and the road it takes, say what is so: what is told and what happens agree.
 */

/** A Thane, the morning after the first story, standing in `room`. */
function thane(room: string, x = 160, y = 140) {
  const sim = game();
  Object.assign(sim.state.flags, { 'hearth.lit': true, 'marta.met': true, 'quest:hearth': 5 });
  sim.give('ring');
  sim.give('ember');
  sim.enterRoom(room, x, y);
  sim.drain();
  return sim;
}

describe('time passing', () => {
  it('mends wounds as standing still that long would', () => {
    const sim = thane('village');
    sim.p.hp = 10;
    sim.p.sp = 0;
    expect(type(sim, 'wait')[0]).toContain('Time passes');
    expect(sim.p.hp).toBeGreaterThan(10);
    expect(sim.p.sp).toBe(sim.p.maxSp);
  });

  it('heals a Thane who walks fourteen days home', () => {
    const sim = thane('hollow', 160, 164);
    sim.state.flags['quest:north'] = 6;
    for (const w of ['iska', 'sol']) sim.teach(`word:${w}`);
    sim.enterRoom('hollow', 160, 164);
    type(sim, 'sol');
    sim.p.cd = {};
    type(sim, 'sol');
    sim.p.hp = 5;
    sim.enterRoom('hanging', 160, 120);
    sim.drain();
    expect(sim.state.room).toBe('village');
    expect(sim.p.hp).toBe(sim.p.maxHp);
  });
});

describe('a pass', () => {
  const passes: string[] = [];
  for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) if (isPass(content, x, y)) passes.push(wildId(x, y));

  it('looks held while it is, and beaten once it is', () => {
    expect(passes.length).toBeGreaterThan(4);
    for (const id of passes) {
      const sim = thane(id);
      const held = type(sim, 'look')[0];
      expect(held, id).toMatch(/hold it|made its den/);
      sim.state.flags[`pass.${id}`] = true;
      const beaten = type(sim, 'look')[0];
      expect(beaten, id).not.toMatch(/hold it|made its den/);
      expect(type(sim, 'look at the gap')[0], id).not.toMatch(/hold it|made its den/);
    }
  });

  it('draws what it says: a fire for reavers, bones for a den', () => {
    for (const id of passes) {
      const room = roomOf(content, id)!;
      const reavers = /reavers hold it/.test(room.look);
      if (reavers) expect(room.scene.props?.some((p) => p.t === 'campfire'), id).toBe(true);
      else expect(room.things?.some((t) => t.icon === 'bones'), id).toBe(true);
    }
  });
});

describe('the second story', () => {
  it('has the Elder say what she would to a Thane with somewhere to go', () => {
    const sim = thane('hall', 210, 124);
    sim.state.flags['quest:north'] = 2;
    const sum = type(sim, 'talk to elder').join(' ');
    expect(sum).toContain("Go when you're fit to");
    expect(sum).not.toContain('idle hands');
    sim.state.flags['quest:north'] = 3;
    expect(type(sim, 'talk to elder').join(' ')).toContain('North, then');
  });

  it('has the coal speak first when it brings the Thane home, and the hall after', () => {
    const sim = thane('dolmen');
    sim.teach('word:sol');
    sim.state.flags['quest:north'] = 3;
    const said = type(sim, 'use ember').join('\n');
    expect(sim.state.room).toBe('hall');
    expect(said.indexOf('You breathe on the coal')).toBeLessThan(said.indexOf('Wipe your feet'));
  });

  it('does not offer what is already done: a hearth that burns, ropes cut, a rune read', () => {
    const sim = thane('hall', 160, 124);
    expect(offered(sim)).not.toContain('light fire');
    const tree = thane('hangtree', 174, 132);
    tree.state.flags['tree.cut'] = true;
    expect(offered(tree)).not.toContain('cut rope');
    const table = thane('dolmen', 160, 136);
    expect(offered(table)).toContain('wait');
    table.teach('word:sol');
    expect(offered(table)).not.toContain('wait');
    expect(offered(table)).not.toContain('read rune');
  });

  it('knows the way to a place the journal names', () => {
    const sim = thane('village');
    sim.state.flags['quest:north'] = 3;
    expect(type(sim, 'where is the hanging tree')[0]).toContain('The Hanging Tree lies');
  });

  it('tells what reading the sun\'s name costs before what it taught', () => {
    const sim = thane('dolmen');
    sim.state.flags['quest:north'] = 2;
    sim.p.skills.lore.lv = 9;
    sim.p.skills.lore.xp = 1e6;
    sim.state.tick += 3000;
    while (!sim.isDark() && sim.daylight() > 0.2) sim.state.tick += 100;
    sim.p.x = 160;
    sim.p.y = 140;
    sim.step([{ t: 'say', line: 'read rune' }]);
    const said = says(sim.drain()).join('\n');
    expect(said).toContain('The word is SOL');
    const perk = content.perks.find((p) => p.skill === 'lore')!;
    if (said.includes(perk.text)) expect(said.indexOf('The word is SOL')).toBeLessThan(said.indexOf(perk.text));
  });
});

describe('the sun\'s name, said in the hollow', () => {
  function hollow() {
    const sim = thane('hollow', 160, 145);
    sim.state.flags['quest:north'] = 6;
    sim.state.flags['hollow.seen'] = true;
    for (const w of ['iska', 'sol', 'veth', 'orun']) sim.teach(`word:${w}`);
    // The coal carried the Thane home from the Table not long since.
    sim.state.flags['ember.ready'] = sim.state.tick + 100000;
    sim.enterRoom('hollow', 160, 145);
    sim.drain();
    type(sim, 'sol');
    sim.p.cd = {};
    expect(type(sim, 'sol').join(' ')).toContain('the horn box has gone warm');
    return sim;
  }

  it('leaves a coal that is as warm as it is said to be, and a boy who can be lifted by a tap', () => {
    const sim = hollow();
    expect(offered(sim)).toContain('use ember');
    expect(offered(sim)).toContain('take the boy');
    // Breathed on beside him, the coal reminds whoever holds it what it can carry.
    expect(type(sim, 'breathe on the coal').join(' ')).toContain('You look at the boy');
    expect(sim.state.room).toBe('hollow');
    expect(type(sim, 'lift the boy').join(' ')).toContain('He can have my blanket');
    expect(sim.state.room).toBe('hall');
    expect(sim.state.flags['boy.home']).toBe(true);
  });

  it('carries the Thane home alone, if the boy is left', () => {
    const sim = hollow();
    sim.p.y = 164;
    sim.p.x = 60;
    type(sim, 'breathe on the coal');
    expect(sim.state.room).toBe('hall');
    expect(sim.state.flags['boy.home']).toBeUndefined();
  });
});

describe('a gate guard', () => {
  it('is not measured against others of its kind near the valley, where there are none', () => {
    const sim = thane('northgate', 160, 160);
    const said = type(sim, 'look at guard')[0];
    expect(said).toContain('frost to the bone');
    expect(said).not.toContain('near the valley');
  });
});

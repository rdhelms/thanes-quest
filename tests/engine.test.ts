import { describe, expect, it } from 'vitest';
import * as combat from '../src/engine/combat';
import { FAIR, GENTLE, hurtPlayer } from '../src/engine/combat';
import { homes, kindAt, roomOf, sights, wildId, withArticle } from '../src/engine/frontier';
import { gainSkill, hasPerk, levelNeed } from '../src/engine/growth';
import { Parser, matches } from '../src/engine/parser';
import { all } from '../src/engine/rules';
import { Shell } from '../src/engine/shell';
import { DAY_LENGTH, Sim } from '../src/engine/sim';
import { thawDrawn } from '../src/engine/thaw';
import type { ActorState, Intent } from '../src/engine/types';
import { validate } from '../src/engine/validate';
import { mainGround } from '../src/engine/walk';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { tellings } from '../src/engine/glimpse';
import { greatHears } from '../src/engine/greats';
import { landHears } from '../src/engine/outlook';
import { game, offered, says, thought, type, walk } from './helpers';

function memoryStore(): { get(k: string): string | null; set(k: string, v: string): void } {
  const m = new Map<string, string>();
  return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v) };
}

/** The nearest ruined tower with a vault under it, and the vault: the only dark rooms in the country. */
function nearestVault(guarded = true): { above: string; vault: string } {
  for (let r = 2; r < 12; r++)
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++) {
        if (Math.max(Math.abs(x), Math.abs(y)) !== r || kindAt(content, x, y) !== 'ruin') continue;
        const door = roomOf(content, wildId(x, y))?.doors?.[0];
        const under = door && roomOf(content, door.to);
        if (under && (!guarded || under.spawns?.some((sp) => content.enemies[sp.kind].undead))) return { above: wildId(x, y), vault: under.id };
      }
  throw new Error('no vault found');
}

/** A new game in which the Elder's hearth has been lit and everybody has gone home: the stranger is Thane. */
function thane(room: string, x = 160, y = 140): Sim {
  const sim = game();
  Object.assign(sim.state.flags, { 'hearth.lit': true, 'marta.met': true, 'quest:hearth': 5 });
  sim.give('ring');
  sim.give('ember');
  sim.enterRoom(room, x, y);
  sim.drain();
  return sim;
}

/** Stand beside somebody in the room. */
function stand(sim: Sim, who: string, dx = 12): ActorState {
  const a = sim.rs.actors.find((k) => k.ref === who);
  if (!a) throw new Error(`${who} is not in ${sim.state.room}`);
  sim.p.x = a.x + dx;
  sim.p.y = a.y;
  return a;
}

describe('content', () => {
  it('passes validation', () => {
    expect(validate(content)).toEqual([]);
  });

  it('is rejected when broken', () => {
    const bad = structuredClone(content);
    bad.rooms.village.things!.push({ id: 'ghost', nouns: ['phantasm'], x: 10, y: 10, look: '' });
    bad.rooms.village.exits = { w: 'nowhere' };
    bad.rooms.ford.scene.props.push({ t: 'gazebo', x: 1, y: 1 });
    const errs = validate(bad).join('\n');
    expect(errs).toContain('"phantasm" is not in the vocabulary');
    expect(errs).toContain('unknown room "nowhere"');
    expect(errs).toContain('thing "ghost" cannot be reached');
    expect(errs).toContain('unknown prop "gazebo"');
  });
});

describe('parser', () => {
  const p = new Parser(content.vocab);

  it('reduces synonyms and drops filler words', () => {
    expect(p.parse('Examine the WELL, please')).toEqual({ ok: true, verb: 'look', nouns: ['well'] });
    expect(p.parse('pick up the firewood')).toEqual({ ok: true, verb: 'take', nouns: ['woodpile'] });
    expect(p.parse('ask the woman about the elder')).toEqual({ ok: true, verb: 'ask', nouns: ['woman', 'elder'] });
    expect(p.parse('read the standing stone')).toEqual({ ok: true, verb: 'read', nouns: ['menhir'] });
  });

  it('reports unknown words and missing verbs', () => {
    expect(p.parse('defenestrate well')).toEqual({ ok: false, why: 'unknown', word: 'defenestrate' });
    expect(p.parse('the well')).toEqual({ ok: false, why: 'noverb', nouns: ['well'] });
    expect(p.parse('   ')).toEqual({ ok: false, why: 'empty' });
  });

  it('matches patterns', () => {
    expect(matches('open door', 'open', ['door'])).toBe(true);
    expect(matches('open door', 'open', [])).toBe(false);
    expect(matches('take log|woodpile', 'take', ['woodpile'])).toBe(true);
    expect(matches('ask sigga *', 'ask', ['sigga', 'elder'])).toBe(true);
    expect(matches('dance', 'dance', ['well'])).toBe(false);
  });
});

describe('simulation', () => {
  it('describes the room and the things in it', () => {
    const sim = game();
    expect(type(sim, 'look')).toEqual([content.rooms.ford.look]);
    expect(type(sim, 'look at the bridge')[0]).toContain('handrails');
    expect(type(sim, 'look well')).toEqual([content.text.notHere]);
  });

  it('requires being close to take things, and scores once', () => {
    const sim = game('village', 160, 160);
    expect(type(sim, 'take wood')).toEqual(['You are not close enough.']);
    sim.p.x = 146;
    sim.p.y = 124;
    const score = sim.state.score;
    expect(type(sim, 'take wood')[0]).toContain('a log that is dry all through');
    expect(sim.p.inv.log).toBe(1);
    expect(sim.state.score).toBe(score + 1);
    expect(type(sim, 'take wood')[0]).toContain('It is enough to lay a fire with');
    expect(sim.state.score).toBe(score + 1);
  });

  it('holds a conversation', () => {
    const sim = game('village', 160, 160);
    const who = sim.rs.actors.find((a) => a.ref === 'sigga')!;
    sim.p.x = who.x - 20;
    sim.p.y = who.y;
    expect(type(sim, 'talk to woman')[0]).toContain('I make it every morning');
    expect(type(sim, 'talk to woman')[0]).toContain('Still out here?');
    expect(type(sim, 'ask sigga about the barrow')[0]).toContain('the mound up north');
    expect(type(sim, 'ask sigga about snow')[0]).toContain('Every winter\'s colder');
    // (What nobody has a word for; the shield on the wall of the hall she sees every day.)
    expect(type(sim, 'ask sigga about shield')[0]).toContain('red and white');
    expect(type(sim, 'ask sigga about the arch')[0]).toContain('Nobody\'s said a word about that');
  });

  it('cannot cross the river except by the bridge', () => {
    const sim = game();
    sim.p.x = 80;
    // Held straight at the water, the hero follows the bank round to the bridge, and goes over that.
    sim.step([{ t: 'move', dx: 0, dy: -1 }]);
    for (let i = 0; i < 300 && sim.state.room === 'ford'; i++) {
      sim.step();
      if (sim.state.room === 'ford' && sim.p.y < 125) expect(Math.abs(sim.p.x - 160)).toBeLessThan(14);
    }
    // Over the bridge and onto the road north to Hollowmere.
    expect(sim.state.room).toBe('wild_0_1');
    expect(sim.p.y).toBeGreaterThan(150);
  });

  it('goes through doors and comes back out where it went in', () => {
    const sim = game('village', 69, 130);
    // (Not for the first time: then, the player sits down at the end of the bench.)
    sim.state.flags['hall.sat'] = true;
    walk(sim, 0, -1, 30);
    // Still holding "up" on arrival must not carry the player back out.
    expect(sim.state.room).toBe('hall');
    expect(sim.p.y).toBe(112);
    walk(sim, 0, -1, 30);
    expect(sim.state.room).toBe('village');
    expect(Math.abs(sim.p.x - 69)).toBeLessThan(6);
  });

  it('keeps a held way held until the right word is spoken', () => {
    // The gate in the north wall: its guards stand in the gap, and nothing gets by them but the sun's name from a Thane.
    const sim = game('northgate', 160, 150);
    sim.drain();
    // A Thane who can stand a few blows while the words are tried.
    sim.p.maxHp = sim.p.hp = 9999;
    walk(sim, 0, -1, 60);
    expect(sim.state.room).toBe('northgate');
    expect(sim.drain().some((e) => e.t === 'note' && e.text === content.rooms.northgate.holds!.n)).toBe(true);
    expect(type(sim, 'sol')).toEqual([content.text.wordUnknown]);
    expect(sim.state.flags['gate.open']).toBeUndefined();
    // The word alone turns them, and they turn back: it is the ring they stand aside for.
    sim.teach('word:sol');
    expect(type(sim, 'sol').join(' ')).toContain('they turn them back');
    expect(sim.state.flags['gate.open']).toBeUndefined();
    walk(sim, 0, -1, 60);
    expect(sim.state.room).toBe('northgate');
    sim.give('ring');
    sim.p.cd = {};
    expect(type(sim, 'sol').join(' ')).toContain('comes the same word back: all of it');
    expect(sim.state.flags['gate.open']).toBe(true);
    walk(sim, 0, -1, 60);
    expect(sim.state.room).toBe('oldroad');
  });

  it('keeps the barrow shut to anybody who comes alone, whatever they say to it', () => {
    const sim = game('barrow', 160, 130);
    walk(sim, 0, -1, 30);
    expect(sim.state.room).toBe('barrow');
    expect(content.rooms.barrow.doors ?? []).toEqual([]);
    sim.teach('word:veth');
    expect(type(sim, 'veth')[0]).toContain('settles back');
    expect(type(sim, 'open the door')[0]).toContain('not for one person with cold hands');
    walk(sim, 0, -1, 30);
    expect(sim.state.room).toBe('barrow');
  });

  it('has puzzles that can kill', () => {
    const sim = game('tarn', 124, 160);
    sim.step([{ t: 'move', dx: 0, dy: -1 }]);
    let died = '';
    for (let i = 0; i < 60 && !died; i++) {
      sim.step();
      for (const e of sim.drain()) if (e.t === 'died') died = e.text;
    }
    expect(died).toContain('CRACK');
    const tick = sim.state.tick;
    walk(sim, 1, 0, 10);
    expect(sim.state.tick).toBe(tick);

    const safe = game('tarn', 124, 160);
    safe.teach('word:iska');
    expect(type(safe, 'iska')[0]).toContain('thickens');
    walk(safe, 0, -1, 24);
    expect(safe.p.dead).toBe(false);
    expect(type(safe, 'take amulet')[0]).toContain('chip the amulet free');
  });

  it('is deterministic and survives a save and restore', () => {
    const script: Intent[][] = [];
    for (let i = 0; i < 900; i++) {
      const it: Intent[] = [];
      if (i === 5) it.push({ t: 'move', dx: 0, dy: -1 });
      if (i === 120) it.push({ t: 'move', dx: -1, dy: 0 });
      if (i === 90) it.push({ t: 'say', line: 'dance' }, { t: 'attack' });
      if (i === 300) it.push({ t: 'say', line: 'flibber' });
      script.push(it);
    }
    const a = new Sim(content, { seed: 7, behaviours });
    const b = new Sim(content, { seed: 7, behaviours });
    script.forEach((it) => a.step(it));
    script.slice(0, 250).forEach((it) => b.step(it));
    // Save b mid-run, restore into a third simulation, and finish the script there.
    const c = new Sim(content, { saved: JSON.parse(JSON.stringify(b.state)), behaviours });
    script.slice(250).forEach((it) => c.step(it));
    expect(c.state).toEqual(a.state);
    // The script walks north into the village, then west through the wolves and out past the
    // edge of the hand-made map, so fighting and generated country are both covered.
    expect(a.state.room).toMatch(/^wild_/);
  });
});

describe('shell', () => {
  it('pauses for messages, takes typed commands, and saves', () => {
    const store = memoryStore();
    const shell = new Shell(content, store, false, behaviours);
    expect(shell.modal?.k).toBe('msg');
    const before = shell.sim.state.tick;
    shell.tick();
    expect(shell.sim.state.tick).toBe(before);
    shell.keyDown('Enter');
    expect(shell.modal).toBeUndefined();

    for (const ch of 'look') shell.keyDown(ch);
    expect(shell.input).toBe('look');
    shell.keyDown('Enter');
    shell.tick();
    expect(shell.modal).toMatchObject({ k: 'msg', text: content.rooms.ford.look });
    shell.keyDown('Enter');

    shell.keyDown('ArrowLeft');
    for (let i = 0; i < 10; i++) shell.tick();
    shell.keyUp('ArrowLeft');
    const x = shell.sim.p.x;
    expect(x).toBeLessThan(content.start.x);

    shell.save('Slot 1', true);
    shell.restart();
    expect(shell.sim.p.x).toBe(content.start.x);
    expect(shell.restore('Slot 1')).toBe(true);
    expect(shell.sim.p.x).toBe(x);
    expect(shell.restore('Slot 3')).toBe(false);
  });

  it('says what practice has come to in passing, and never stops anything to have it chosen', () => {
    const shell = new Shell(content, memoryStore(), false, behaviours);
    shell.keyDown('Enter');
    gainSkill(shell.sim, 'blade', 400);
    shell.sim.say('Somebody is telling you something.');
    for (let i = 0; i < 100; i++) shell.tick();
    expect(shell.modal).toMatchObject({ k: 'msg', text: 'Somebody is telling you something.' });
    shell.keyDown('Enter');
    for (let i = 0; i < 400; i++) {
      shell.tick();
      expect(shell.modal).toBeUndefined();
    }
    expect(shell.sim.p.maxHp).toBeGreaterThan(40);
  });
});

/** A fresh game in the pinewood with one stunned wolf in front of the player. */
function arena(): { sim: Sim; foe: ActorState } {
  const sim = game('pinewood', 200, 132);
  sim.p.dir = 'right';
  const foe = sim.rs.actors.find((a) => a.id === 'wolf1')!;
  sim.rs.actors = [foe];
  foe.x = sim.p.x + 16;
  foe.y = sim.p.y;
  foe.ai.stun = 1000;
  return { sim, foe };
}

describe('combat', () => {
  it('lands a swing on what is in front of the player, and only that', () => {
    const { sim, foe } = arena();
    sim.give('sword');
    type(sim, 'equip sword');
    const hp = foe.hp;
    sim.step([{ t: 'attack' }]);
    for (let i = 0; i < 8; i++) sim.step();
    expect(foe.hp).toBeLessThan(hp);
    expect(sim.p.skills.blade.xp + sim.p.skills.blade.lv).toBeGreaterThan(5);

    // Out of reach, a swing is a swing at the air, and nobody turns for it.
    const after = foe.hp;
    sim.p.dir = 'left';
    foe.x = sim.p.x + 60;
    sim.step([{ t: 'attack' }]);
    for (let i = 0; i < 8; i++) sim.step();
    expect(foe.hp).toBe(after);
    expect(sim.p.dir).toBe('left');
  });

  it('turns a swing on a foe within reach behind, rather than strike the air', () => {
    const { sim, foe } = arena();
    sim.give('sword');
    type(sim, 'equip sword');
    sim.p.dir = 'left';
    foe.x = sim.p.x + 16;
    foe.y = sim.p.y;
    const hp = foe.hp;
    sim.step([{ t: 'attack' }]);
    for (let i = 0; i < 8; i++) sim.step();
    expect(sim.p.dir).toBe('right');
    expect(foe.hp).toBeLessThan(hp);
  });

  it('kills, and the kill is remembered when the room is re-entered', () => {
    const { sim, foe } = arena();
    sim.give('sword');
    type(sim, 'equip sword');
    for (let i = 0; i < 400 && foe.act !== 'dead'; i++) {
      foe.x = sim.p.x + 16;
      foe.y = sim.p.y;
      sim.step(i % 10 === 0 ? [{ t: 'attack' }] : []);
    }
    expect(foe.act).toBe('dead');
    expect(sim.state.flags['wolves.killed']).toBe(1);
    sim.enterRoom('pinewood', 200, 132);
    expect(sim.rs.actors.filter((a) => a.kind === 'enemy').map((a) => a.id)).not.toContain('wolf1');
  });

  it('is deadly to stand around in', () => {
    const sim = game('pinewood', 200, 132);
    let died = '';
    for (let i = 0; i < 3000 && !died; i++) {
      sim.step();
      for (const e of sim.drain()) if (e.t === 'died') died = e.text;
    }
    // A wolf, or Toke's dog, who runs with it and does not know anybody now.
    expect(died).toMatch(/wolf|grey dog/);
  });

  it('blocks blows from the front', () => {
    const { sim } = arena();
    hurtPlayer(sim, 10, sim.p.x + 10, sim.p.y, 'x');
    const open = 40 - sim.p.hp;
    sim.p.hp = 40;
    sim.p.hurtT = 0;
    sim.p.blocking = true;
    hurtPlayer(sim, 10, sim.p.x + 10, sim.p.y, 'x');
    expect(40 - sim.p.hp).toBeLessThan(open / 2);
    expect(sim.p.skills.block.xp).toBeGreaterThan(0);
    // From behind, the guard does nothing.
    sim.p.hp = 40;
    sim.p.hurtT = 0;
    hurtPlayer(sim, 10, sim.p.x - 10, sim.p.y, 'x');
    expect(40 - sim.p.hp).toBe(open);
  });

  it('turns practice into skill and skill into levels', () => {
    const sim = game();
    gainSkill(sim, 'blade', 18);
    expect(sim.p.skills.blade.lv).toBe(6);
    gainSkill(sim, 'blade', 400);
    expect(sim.p.level).toBeGreaterThan(1);
    expect(sim.p.xp).toBeLessThan(levelNeed(sim.p.level));
    // Every step up goes into what has been practised most: a blade makes for health.
    expect(sim.p.maxHp).toBe(40 + 10 * (sim.p.level - 1));
    expect([sim.p.maxMp, sim.p.maxSp]).toEqual([20, 30]);
  });
});

describe('magic', () => {
  it('learns a spell from a tome and casts it', () => {
    const { sim, foe } = arena();
    expect(type(sim, 'cast flame')).toEqual([content.text.noSpell]);
    sim.give('tomeFlame');
    expect(type(sim, 'read the book')[0]).toContain('how fire is spoken to');
    expect(sim.p.spells).toEqual(['flame']);
    expect(sim.p.skills.lore.lv).toBeGreaterThan(5);
    foe.x = sim.p.x + 60;
    const hp = foe.hp;
    type(sim, 'cast flame');
    expect(sim.p.mp).toBeLessThan(20);
    expect(sim.rs.shots.length).toBe(1);
    for (let i = 0; i < 20; i++) sim.step();
    expect(foe.hp).toBeLessThan(hp);
    expect(sim.rs.shots.length).toBe(0);
    sim.p.mp = 0;
    expect(type(sim, 'cast flame')).toEqual([content.text.noMana]);
  });

  it('speaks runewords only once learned, and then only so often', () => {
    const { sim, foe } = arena();
    expect(type(sim, 'veth')).toEqual([content.text.wordUnknown]);
    sim.teach('word:veth');
    const x = foe.x;
    expect(type(sim, 'Veth!')).toEqual([]);
    // Thrown, over a moment, and seen to go.
    for (let i = 0; i < 12; i++) sim.step();
    expect(foe.x).toBeGreaterThan(x + 30);
    expect(sim.p.cd['word:veth']).toBeGreaterThan(200);
    expect(type(sim, 'veth')[0]).toMatch(/^A word once said is gone from you for a while\. This one will come back in (a breath or two|about \w+ breaths)\.$/);
  });

  it('needs light in dark places', () => {
    // The only dark places left in the country are the vaults under the old towers.
    const { vault } = nearestVault();
    const sim = game(vault, 60, 126);
    sim.rs.actors = [];
    expect(sim.isDark()).toBe(true);
    expect(type(sim, 'look')).toEqual([content.text.dark]);
    sim.teach('light');
    type(sim, 'cast light');
    expect(sim.isDark()).toBe(false);
    expect(type(sim, 'look')).toEqual([roomOf(content, vault)!.look]);
  });
});

describe("the cup at the end of the Elder's table", () => {
  /** The Elder's hall, standing by the cup, with the story told as far as `flags` say. */
  const hall = (...flags: string[]): Sim => {
    const sim = game();
    for (const f of flags) sim.state.flags[f] = true;
    sim.state.flags['quest:north'] = flags.includes('winter.broken') ? 7 : 0;
    sim.enterRoom('hall', 84, 150);
    sim.drain();
    return sim;
  };
  const LIT = ['hearth.lit'];
  /** The feast for the thaw, with the Thane come home the long way after giving the coal away. */
  const FEAST = [...LIT, 'winter.broken', 'coal.given', 'thaw.home', 'hall.thaw'];
  const DRUNK = [...FEAST, 'home.sat', 'home.cup', 'home.done', 'marta.thaw'];
  const STORY = [[], LIT, FEAST, DRUNK];

  it('is a thing on the table, and what it means changes as the story is told', () => {
    const looks = STORY.map((f) => type(hall(...f), 'look at the cup')[0]);
    expect(looks[0]).toContain('its ale frozen solid in it');
    expect(looks[1]).toContain('filled to the brim and not touched');
    expect(looks[2]).toContain('The cup that nobody drinks');
    expect(looks[3]).toContain('Nobody moves it out of your way now');
    expect(new Set(looks).size).toBe(4);
    // Nobody drinks from it, or sits in front of it, and what Marta says about that is the last thing to change.
    expect(type(hall(), 'drink from the cup')[0]).toContain("It's not for anybody");
    expect(type(hall(...LIT), 'take the mug')[0]).toContain("for whoever it's for");
    for (const f of [[], LIT]) expect(type(hall(...f), 'sit on the bench')[0]).toContain('"Not there," says Marta.');
    expect(type(hall(...DRUNK), 'drink the cup')[0]).toContain('somebody has filled it');
    expect(type(hall(...DRUNK), 'look at the bench')[0]).toContain('It is your place');
  });

  it('is drunk once, by whoever sits down tired at the end of the bench nearest the door', () => {
    const sim = hall(...FEAST);
    expect(sim.rs.actors.filter((a) => a.kind === 'npc').length).toBe(8);
    const gold = sim.p.gold;
    // Sitting down comes first, and is where Marta says what she has to say.
    const sat = type(sim, 'sit down').join(' ');
    expect(sat).toContain('"Leave it," says Marta.');
    expect(sat).toContain('It came back without you');
    expect(sim.p.inv.ember).toBe(1);
    expect(sim.p.gold).toBe(gold + 80);
    expect(sim.state.flags['home.cup']).toBeUndefined();
    sim.drain();
    sim.step([{ t: 'say', line: 'drink the cup' }]);
    const won = sim.drain().find((e) => e.t === 'won');
    expect(won && won.t === 'won' && won.text).toContain('Then Halla fills it again.');
    expect(sim.state.flags['home.cup']).toBe(true);
    expect(sim.state.flags['quest:north']).toBe(content.quests.north.done);
    expect(sim.p.gold).toBe(gold + 80);
    // The feast ends when the Thane makes for the door; and the cup stays theirs.
    [sim.p.x, sim.p.y] = [60, 122];
    walk(sim, 0, -1, 9);
    expect(sim.state.flags['hall.thaw']).toBe(false);
    sim.enterRoom('hall', 160, 130);
    expect(sim.rs.actors.map((a) => a.ref).sort()).toEqual(['marta', 'tova']);
    stand(sim, 'marta');
    expect(type(sim, 'ask the elder about the cup')[0]).toContain('Yours');
  });

  it('is moved out of the way, as it always is, of a Thane who ended the winter the other way', () => {
    const sim = hall(...LIT, 'winter.broken', 'sol.said', 'thaw.home', 'hall.thaw');
    sim.drain();
    sim.step([{ t: 'say', line: 'sit down' }]);
    const told = sim.drain();
    expect(says(told).join(' ')).toContain('moves it out of your way');
    expect(told.some((e) => e.t === 'won')).toBe(true);
    expect(sim.state.flags['quest:north']).toBe(content.quests.north.done);
    expect(sim.state.flags['home.cup']).toBeUndefined();
    expect(type(sim, 'drink the cup')[0]).toContain('"Not that one," says Marta');
    sim.state.flags['hall.thaw'] = false;
    expect(type(sim, 'sit down')[0]).toContain("a hand's breadth out of your reach");
  });

  it('shows ORUN where it has always stood', () => {
    const sim = hall();
    sim.teach('word:orun');
    expect(type(sim, 'orun')[0]).toContain('at the end nearest the door');
  });

  it('can be asked about of everybody in Hollowmere, and everybody says a different thing', () => {
    // Where each of them is to be found once the fires are lit, and the two who are only out after the thaw.
    const at: Record<string, string> = { sigga: 'village', odd: 'village', elder: 'hall', tova: 'hall', halla: 'inn', fenn: 'tarn', toke: 'pinewood', gorm: 'farm', girl: 'village' };
    const answers = new Set<string>();
    for (const [who, room] of Object.entries(at)) {
      const sim = thane('ford');
      if (who === 'girl') sim.state.flags['thaw.home'] = true;
      sim.enterRoom(room, 160, 150);
      sim.rs.actors = sim.rs.actors.filter((a) => a.kind === 'npc');
      stand(sim, who === 'elder' ? 'marta' : who);
      const said = type(sim, `ask ${who} about the cup`)[0] ?? '';
      const shrugs = [content.chars[who === 'elder' ? 'marta' : who].shrug ?? []].flat().map((t) => (typeof t === 'string' ? t : t.say));
      expect(said, who).not.toBe('');
      expect(shrugs, `${who} on the cup`).not.toContain(said);
      expect(said, who).not.toContain('does not know the word');
      answers.add(said);
    }
    expect(answers.size).toBe(Object.keys(at).length);
    // Fenn's wife has a name, and the gate in the north is a place.
    const sim = thane('tarn');
    stand(sim, 'fenn');
    expect(type(sim, 'ask fenn about asa')[0]).toContain('She laughed');
    expect(type(sim, 'ask fenn about the gate')[0]).toContain('a row of dead men');
  });
});

describe('things found in QA', () => {
  it('splits long messages across boxes that each fit', () => {
    const shell = new Shell(content, memoryStore(), false, behaviours);
    shell.modals = [];
    // One of the longest things anybody is told at once: what Marta says at the hall door, the night the hearth is lit.
    const end = content.rooms.hall.rules!.find((r) => r.zone === 'leaving' && r.do.some((e) => 'give' in e && e.give === 'ember'))!.do.find((e) => 'say' in e) as { say: string };
    shell.message(end.say);
    expect(shell.modals.length).toBeGreaterThan(1);
    for (const m of shell.modals) {
      if (m.k !== 'msg') throw new Error('expected a message');
      expect(m.text.split('\n').length).toBeLessThanOrEqual(14);
    }
    const boxes = shell.modals.flatMap((m) => (m.k === 'msg' ? [m] : []));
    expect(boxes[0].more).toBe(true);
    expect(boxes[boxes.length - 1].more).toBe(false);
    expect(boxes.map((m) => m.text).join(' ').replace(/\s+/g, ' ')).toContain('showed me a place in it that was swept clean');
  });

  it('says so when the person you name is somewhere else', () => {
    const sim = game('village', 160, 160);
    expect(type(sim, 'talk to elder')).toEqual(['Elder Marta is not here.']);
    // Asking whoever is nearby about her is a different thing.
    const who = sim.rs.actors.find((a) => a.ref === 'sigga')!;
    sim.p.x = who.x - 20;
    sim.p.y = who.y;
    expect(type(sim, 'ask about the elder')[0]).toContain('Marta Coldhand');
    sim.drain();
    sim.step([{ t: 'say', line: 'talk to the woman' }]);
    expect(sim.drain().find((e) => e.t === 'say')).toMatchObject({ who: 'Sigga' });
  });

  it('lets a runeword be spoken as well as typed bare', () => {
    for (const line of ['say veth', 'shout VETH!', 'speak veth']) {
      const sim = game('barrow', 160, 126);
      sim.teach('word:veth');
      expect(type(sim, line)[0], line).toContain('VETH. The great stone rocks');
    }
  });

  it('answers compass words and lists exits', () => {
    const sim = game();
    // Between the ford and its neighbours lie the valley's roads.
    const road = (id: string): string => roomOf(content, id)!.name;
    expect(type(sim, 'look north')[0]).toContain(road('wild_0_1'));
    expect(type(sim, 'look south')[0]).toContain('To the south lies');
    // A compass word, bare or gone, is a walk off that edge, which the player's side carries out.
    for (const line of ['north', 'go west', 's', 'walk east']) {
      sim.step([{ t: 'say', line }]);
      const walk = sim.drain().find((e) => e.t === 'walk');
      expect(walk, line).toMatchObject({ side: { north: 'n', 'go west': 'w', s: 's', 'walk east': 'e' }[line] });
    }
    // Shut on one side, a place says which way goes round.
    expect(type(game('barrow', 160, 130), 'n')).toEqual([`${content.rooms.barrow.shut!.n} You can get round by the west or the east.`]);
    const exits = type(sim, 'exits')[0];
    expect(exits).toContain(`North: ${road('wild_0_1')}, the road to Hollowmere.`);
    expect(exits).toContain(`West: ${road('wild_-1_2')}, the road to the hollow.`);
    // South is out of the valley: no road of Hollowmere's, and nothing said of where it leads.
    expect(exits).toContain(`South: ${road('wild_0_3')}.`);
    // Outside, leaving is a matter of which way; under a roof, it is the door.
    expect(type(game('ford'), 'leave')[0]).toContain('North:');
    const hall = game('hall', 160, 130);
    hall.step([{ t: 'say', line: 'leave' }]);
    expect(hall.drain().find((e) => e.t === 'walk')).toMatchObject({ door: 0 });
  });

  it('reminds the player what to do next', () => {
    const sim = game();
    // Before anybody has asked anything, there is still the smoke to go by.
    expect(type(sim, 'think')).toEqual(['Only one house in the village has a fire going. Whoever is keeping it will know what has happened here.']);
    sim.setQuest('hearth', 1);
    sim.drain();
    expect(type(sim, 'hint')[0]).toContain('The Cold Hearth: Marta Coldhand, the Elder, wants you up at her hall');
    // A game with nothing to suggest says so.
    const bare = structuredClone(content);
    bare.hints = [];
    expect(type(new Sim(bare, { behaviours }), 'think')).toEqual([content.text.noHint]);
  });

  it('understands the phrasings players actually try', () => {
    const lines: [string, string, string, string?][] = [
      ['ridge', 'touch the standing stone', 'You are not close enough.'],
      ['barrow', 'push the door', 'not for one person with cold hands'],
      ['inn', 'buy healing potion', 'six silver', 'halla'],
      ['inn', 'rent room', 'Four silver', 'halla'],
      ['inn', 'ask fenn about magic', 'two kinds', 'fenn'],
      ['village', 'unequip', 'already empty', 'sigga'],
      ['village', 'sell hatchet', 'Nobody here is buying', 'sigga'],
      ['tarn', 'freeze lake', 'With what?'],
    ];
    for (const [room, line, expected, who] of lines) {
      const sim = game(room, 160, 160);
      sim.rs.actors = sim.rs.actors.filter((a) => a.kind === 'npc');
      if (who) stand(sim, who, -16);
      expect(type(sim, line).join(' '), `${room}: ${line}`).toContain(expected);
    }
  });

  it('uses Space to attack only when nothing is being typed', () => {
    const shell = new Shell(content, memoryStore(), false, behaviours);
    shell.modals = [];
    shell.keyDown(' ');
    shell.tick();
    expect(shell.sim.p.act).toBe('swing');
    expect(shell.input).toBe('');
    for (const ch of 'look at') shell.keyDown(ch);
    expect(shell.input).toBe('look at');
  });

  it('ignores saved games from an incompatible build', () => {
    const store = memoryStore();
    const shell = new Shell(content, store, false, behaviours);
    shell.save('Slot 1', true);
    expect(shell.restore('Slot 1')).toBe(true);
    const file = JSON.parse(store.get('thanes-quest:save:Slot 1')!);
    store.set('thanes-quest:save:Slot 1', JSON.stringify({ ...file, content: 0 }));
    expect(shell.restore('Slot 1')).toBe(false);
    // (A place that is no more is no reason to turn one away: see saves.test.ts.)
    store.set('thanes-quest:save:Slot 1', JSON.stringify({ ...file, state: { ...file.state, room: 'atlantis' } }));
    expect(shell.restore('Slot 1')).toBe(true);
    expect(shell.sim.state.room).toBe(content.start.room);
  });
});

describe('conversation, hints and first run', () => {
  it('offers only a new game to someone who has never played', () => {
    const store = memoryStore();
    const fresh = new Shell(content, store, false, behaviours);
    fresh.showTitle();
    const title = fresh.modal;
    if (title?.k !== 'list') throw new Error('expected the title menu');
    expect(title.items).toEqual(['Begin a new saga']);

    // Play into the next room, which autosaves; a later visit may continue from there.
    fresh.modals = [];
    fresh.sim.enterRoom('village', 160, 160);
    fresh.sim.step();
    fresh.tick();
    const back = new Shell(content, store, false, behaviours);
    back.showTitle();
    const again = back.modal;
    if (again?.k !== 'list') throw new Error('expected the title menu');
    expect(again.items).toEqual(['Begin a new saga', 'Continue: Hollowmere, 1 renown']);
    // Simply opening the game again must not have replaced that save with a fresh start.
    back.keyDown('Enter');
    expect(back.sim.state.room).toBe('village');
  });

  it('runs a conversation as a menu of things to say', () => {
    const shell = new Shell(content, memoryStore(), false, behaviours);
    shell.modals = [];
    // Odd is on the step of the hall, as near his daughter as he is let.
    shell.sim.enterRoom('village', 104, 130);
    shell.sim.drain();
    shell.submit('talk to smith');
    shell.tick();
    const first = shell.modal;
    if (first?.k !== 'msg') throw new Error('expected speech');
    expect(first.who).toBe('Odd the smith');
    expect(first.text).toContain('My forge is cold');
    // What he says runs to more than one box.
    for (let i = 0; i < 9 && (shell.modal as { k: string } | undefined)?.k === 'msg'; i++) shell.keyDown('Enter');
    shell.tick();
    const menu = shell.modal;
    if (menu?.k !== 'list') throw new Error('expected the conversation menu');
    expect(menu.title).toBe('Odd the smith');
    // While his girl lies in the hall, he talks of her before he sells anything.
    expect(menu.items).toEqual(['His girl', 'The cold forge', 'Buying and selling...', 'Farewell']);
    // What he sells is under one row, and that row goes back.
    menu.sel = 2;
    shell.keyDown('Enter');
    shell.tick();
    expect((shell.modal as { items: string[] }).items.slice(0, 3)).toEqual(['Buy the iron sword (25 silver)', 'Buy the round shield (15 silver)', 'Buy the mail shirt (45 silver)']);

    // Buying from the menu works, and the bought thing leaves the menu.
    shell.sim.p.gold = 30;
    (shell.modal as { sel: number }).sel = 0;
    shell.keyDown('Enter');
    shell.tick();
    expect(shell.sim.p.inv.sword).toBe(1);
    expect(shell.sim.p.weapon).toBe('sword');
    while (shell.modal?.k === 'msg') shell.keyDown('Enter');
    shell.tick();
    const after = shell.modal;
    if (after?.k !== 'list') throw new Error('expected the menu again');
    expect(after.items).toContain('Buy the round shield (15 silver)');
    expect(after.items).not.toContain('Buy the iron sword (25 silver)');
    for (let i = 0; i < 3 && shell.modal; i++) (shell.keyDown('Escape'), shell.tick());
    expect(shell.modal).toBeUndefined();
  });

  // GAME: src/game/data/cast.ts, Runa's `elder` topic (the line said before the hearth is lit) ends
  // with her telling the player what to type: "Ask me about the winter Fenn taught us our letters."
  // Nobody in the game is supposed to know they are in one (see the header of cast.ts); the menu row
  // 'The winter Fenn taught her letters' already offers the topic. The line wants rewording there.
  it('keeps instructions out of mouths', () => {
    const spoken: string[] = [];
    const collect = (t: unknown): void => {
      if (typeof t === 'string') spoken.push(t);
      else if (Array.isArray(t)) t.forEach((b) => spoken.push((b as { say: string }).say));
    };
    for (const ch of Object.values(content.chars)) {
      collect(ch.talk);
      Object.values(ch.topics ?? {}).forEach(collect);
      if (ch.shrug) collect(ch.shrug);
    }
    // What the Elder and the people of the steadings say through the game's text counts too.
    for (const [key, line] of Object.entries(content.text)) if (key.startsWith('bounty.') || key.startsWith('rumour.')) spoken.push(line);
    // Command words in capitals, key names, and "type"/"ask me about" are the tell-tales.
    const manual = /\b(TYPE|EQUIP|READ|CAST|BUY|GIVE|SLEEP|LIGHT|TALK|ASK|LOOK|TAKE|Shift|Ctrl|Tab|Enter)\b|[Aa]sk me about|\(Type/;
    expect(spoken.filter((s) => manual.test(s))).toEqual([]);
    expect(spoken.length).toBeGreaterThan(80);
  });

  it('readies a first or better weapon without being told', () => {
    const sim = game('village', 160, 160);
    sim.give('hatchet');
    expect(sim.p.weapon).toBe('hatchet');
    sim.give('sword');
    expect(sim.p.weapon).toBe('sword');
    sim.give('bow');
    expect(sim.p.weapon).toBe('sword');
    sim.give('shield');
    expect(sim.p.shield).toBe('shield');
  });

  it('suggests what can be done where the player stands', () => {
    const shell = new Shell(content, memoryStore(), false, behaviours);
    shell.modals = [];
    shell.sim.enterRoom('village', 172, 126);
    shell.sim.drain();
    shell.modals = [];
    const lines = shell.suggest().map((s) => s.line);
    expect(lines).toContain('take hatchet');
    expect(lines).toContain('look');
    shell.sim.p.x = 220;
    shell.sim.p.y = 156;
    // Looking about and the map stand first, always; then whoever is here to talk to.
    expect(shell.suggest().slice(0, 3)).toMatchObject([{ line: 'look' }, { line: 'map' }, { label: 'Talk to Sigga', line: 'talk to sigga' }]);
    shell.sim.teach('flame');
    shell.sim.teach('word:veth');
    expect(shell.suggest().map((s) => s.label)).toEqual(expect.arrayContaining(['Cast Flame', 'VETH']));
  });
});

describe('the frontier', () => {
  it('generates country beyond the map that is sound and always the same', async () => {
    const { roomOf, wildId } = await import('../src/engine/frontier');
    const { buildScene } = await import('../src/engine/build');
    const { blockedEdges, canReach, reachable } = await import('../src/engine/walk');
    const parser = new Parser(content.vocab);
    const back = { n: 's', s: 'n', e: 'w', w: 'e' } as const;
    const names = new Set<string>();
    for (const [x, y] of [[0, 3], [-3, 0], [2, 1], [1, -2], [-1, -1], [-3, -3], [3, 3], [0, 5], [-7, 2], [12, -9], [40, 40]]) {
      const id = wildId(x, y);
      const r = roomOf(content, id)!;
      expect(r, id).toBeDefined();
      names.add(r.name);
      // Every way out leads somewhere that leads back.
      for (const [side, to] of Object.entries(r.exits ?? {}) as ['n' | 's' | 'e' | 'w', string][])
        expect(roomOf(content, to)?.exits?.[back[side]], `${id} ${side} -> ${to}`).toBe(id);
      // It can be walked across, and everything in it can be reached.
      const seen = reachable(buildScene(r.scene), 160, 137);
      expect(blockedEdges(seen, r.scene.walkTop, Object.keys(r.exits ?? {}).join('')), id).toEqual([]);
      for (const t of r.things ?? []) {
        expect(canReach(seen, t.x, t.y, t.reach ?? 30), `${id} ${t.id}`).toBe(true);
        for (const n of t.nouns) expect(parser.hasNoun(n), `${id} noun ${n}`).toBe(true);
        for (const line of t.try ?? []) expect(parser.parse(line).ok || landHears(line) || greatHears(content, line), line).toBe(true);
      }
      for (const s of r.spawns ?? []) expect(content.enemies[s.kind], s.kind).toBeDefined();
      // A different copy of the content generates the identical room.
      expect(roomOf(structuredClone(content), id)).toEqual(r);
    }
    expect(names.size).toBeGreaterThan(6);
    // Further out is harder.
    const near = [0, 1, -1, 2, -2, 3, -3].flatMap((x) => roomOf(content, wildId(x, 3))?.spawns ?? []).find((sp) => sp.level !== undefined);
    expect(near?.level).toBe(0);
    const far = [9, 10, 11, 12].flatMap((y) => roomOf(content, wildId(1, y))?.spawns ?? []).find((sp) => sp.level !== undefined && !sp.id.endsWith(':n0'));
    expect(far?.level).toBeGreaterThan(4);
    // Cells that hold a hand-made room are not generated over.
    expect(roomOf(content, wildId(0, 0))).toBeUndefined();
  });

  it('joins the hand-made map at its open edges', () => {
    const sim = game();
    expect(type(sim, 'exits')[0]).toContain('South:');
    sim.step([{ t: 'move', dx: 0, dy: 1 }]);
    for (let i = 0; i < 40 && sim.state.room === 'ford'; i++) sim.step();
    expect(sim.state.room).toBe('wild_0_3');
    const score = sim.state.score;
    expect(score).toBeGreaterThan(0);
    // ...and back again, to the same place.
    sim.rs.actors = [];
    sim.step([{ t: 'move', dx: 0, dy: -1 }]);
    for (let i = 0; i < 200 && sim.state.room !== 'ford'; i++) sim.step();
    expect(sim.state.room).toBe('ford');
    expect(sim.p.y).toBeGreaterThan(150);
  });

  it('brings fallen enemies back after a while, where they are meant to return', () => {
    const sim = game('pinewood', 200, 132);
    const wolf = sim.rs.actors.find((a) => a.id === 'wolf1')!;
    wolf.hp = 0.1;
    wolf.x = sim.p.x + 16;
    wolf.y = sim.p.y;
    wolf.ai.stun = 100;
    sim.p.dir = 'right';
    sim.step([{ t: 'attack' }]);
    for (let i = 0; i < 8; i++) sim.step();
    expect(sim.rs.dead).toContain('wolf1');
    sim.enterRoom('pinewood', 200, 132);
    expect(sim.rs.actors.some((a) => a.id === 'wolf1')).toBe(false);
    sim.state.tick += 2400;
    sim.enterRoom('pinewood', 200, 132);
    expect(sim.rs.actors.some((a) => a.id === 'wolf1')).toBe(true);
  });
});

describe('fighting with some skill', () => {
  it('turns a blow aside entirely if the guard goes up at the last moment', () => {
    const sim = game('pinewood', 200, 132);
    sim.p.dir = 'right';
    const foe = sim.rs.actors.find((a) => a.id === 'wolf1')!;
    sim.rs.actors = [foe];
    foe.x = 240;
    sim.step([{ t: 'block', on: true }]);
    hurtPlayer(sim, 10, sim.p.x + 10, sim.p.y, 'x', foe);
    expect(sim.p.hp).toBe(40);
    expect(foe.ai.stun).toBeGreaterThan(20);
    // A guard held for a while only softens the blow.
    sim.p.hurtT = 0;
    sim.state.tick += 30;
    hurtPlayer(sim, 10, sim.p.x + 10, sim.p.y, 'x', foe);
    expect(sim.p.hp).toBeLessThan(40);
    expect(sim.p.hp).toBeGreaterThan(34);
  });

  it('does not let one foe be staggered again and again', () => {
    const sim = game('pinewood', 200, 132);
    const foe = sim.rs.actors.find((a) => a.id === 'wolf1')!;
    sim.rs.actors = [foe];
    foe.hp = 1000;
    const { hitEnemy } = combat;
    hitEnemy(sim, foe, 1, 'blade');
    expect(foe.ai.stun).toBe(6);
    foe.ai.stun = 0;
    hitEnemy(sim, foe, 1, 'blade');
    expect(foe.ai.stun).toBe(0);
  });

  it('grants perks as skills rise, and they do something', () => {
    const sim = game('pinewood', 200, 132);
    expect(hasPerk(sim, 'wildfire')).toBe(false);
    sim.p.skills.sorcery.lv = 9;
    sim.p.skills.sorcery.xp = 0;
    sim.drain();
    gainSkill(sim, 'sorcery', 30);
    expect(hasPerk(sim, 'wildfire')).toBe(true);
    expect(sim.drain().some((e) => e.t === 'note' && e.text.startsWith('New perk, Wildfire: '))).toBe(true);
    sim.teach('flame');
    sim.p.mp = 20;
    type(sim, 'cast flame');
    expect(sim.p.mp).toBeCloseTo(20 - 6 * 0.75 + 0.04, 1);
  });

  it('sends a spell at the foe, wherever it stands', () => {
    const { sim, foe } = arena();
    sim.teach('flame');
    sim.p.dir = 'right';
    foe.x = sim.p.x - 50;
    foe.y = sim.p.y + 20;
    const hp = foe.hp;
    type(sim, 'cast flame');
    expect(sim.p.dir).toBe('left');
    for (let i = 0; i < 20; i++) sim.step();
    expect(foe.hp).toBeLessThan(hp);
  });

  it('wears armour', () => {
    const sim = game();
    hurtPlayer(sim, 10, sim.p.x, sim.p.y + 5, 'x');
    const bare = 40 - sim.p.hp;
    sim.p.hp = 40;
    sim.p.hurtT = 0;
    sim.give('mail');
    expect(sim.p.armor).toBe('mail');
    hurtPlayer(sim, 10, sim.p.x, sim.p.y + 5, 'x');
    expect(40 - sim.p.hp).toBeCloseTo(bare * 0.75, 5);
  });
});

describe('music', () => {
  it('is well formed: every bar adds up and every part fills its tune', async () => {
    const { validateTune, pitch, parsePart } = await import('../src/engine/tune');
    for (const t of Object.values(content.music)) expect(validateTune(t), t.id).toEqual([]);
    expect(pitch('A4')).toBe(440);
    expect(pitch('C4')).toBeCloseTo(261.63, 1);
    expect(pitch('H9')).toBe(0);
    expect(parsePart('C4:1 [E4 G4]:2 -:1 k:.5', 4).map((e) => [e.at, e.len, e.freqs.length, e.drum])).toEqual([[0, 1, 1, undefined], [1, 2, 2, undefined], [4, 0.5, 0, 'k']]);
    expect(validateTune({ id: 'bad', bpm: 60, beats: 4, bars: 1, parts: [{ inst: 'harp', vol: 1, notes: 'C4:3 |' }] })[0]).toContain('3 beats');
  });

  it('follows the player: a tune for each place, and another for a fight', () => {
    const shell = new Shell(content, memoryStore(), false, behaviours);
    shell.showTitle();
    expect(shell.musicCue()).toBe('valley');
    shell.modals = [];
    shell.sim.enterRoom('inn', 160, 130);
    expect(shell.musicCue()).toBe('hearth');
    shell.sim.enterRoom('pinewood', 200, 132);
    shell.sim.rs.actors.find((a) => a.kind === 'enemy')!.x = 230;
    expect(shell.musicCue()).toBe('battle');
    shell.sim.rs.actors = [];
    expect(shell.musicCue()).toBe('battle');
    shell.uiTick += 100;
    expect(shell.musicCue()).toBe('wild');
  });
});

describe('the turning day', () => {
  it('runs from day through dusk to night and back', async () => {
    const { DAY_LENGTH } = await import('../src/engine/sim');
    const sim = game();
    expect(sim.daylight()).toBe(1);
    const seen: number[] = [];
    for (let t = 0; t < DAY_LENGTH; t += DAY_LENGTH / 48) {
      sim.state.tick = t;
      seen.push(sim.daylight());
    }
    expect(Math.min(...seen)).toBe(0);
    expect(Math.max(...seen)).toBe(1);
    expect(seen.filter((v) => v > 0 && v < 1).length).toBeGreaterThan(4);
    sim.state.tick = DAY_LENGTH;
    expect(sim.daylight()).toBe(1);
  });
});

describe('reading a fight', () => {
  it('shows a blow coming before it lands', () => {
    const sim = game('pinewood', 200, 132);
    const foe = sim.rs.actors.find((a) => a.id === 'wolf1')!;
    sim.rs.actors = [foe];
    foe.ai.calm = 0;
    foe.x = sim.p.x + 16;
    foe.y = sim.p.y;
    let warned = 0;
    let struckAt = -1;
    for (let i = 0; i < 40 && struckAt < 0; i++) {
      sim.step();
      if (foe.ai.wind > 0) warned++;
      if (sim.p.hp < 40) struckAt = i;
    }
    expect(struckAt).toBeGreaterThan(0);
    // Several ticks of warning: long enough to raise a guard.
    expect(warned).toBeGreaterThanOrEqual(4);
  });
});

describe('answering a blow', () => {
  const duel = (): { sim: Sim; foe: ActorState } => {
    const sim = game('camp', 200, 150);
    const foe = sim.rs.actors.find((a) => a.id === 'bandit1')!;
    // The big man below the pinewood keeps to his fire; here he is let off it, to come and fight,
    // already past the moment's grace anything has when the player has just walked in.
    foe.ai.post = 0;
    foe.ai.calm = 0;
    sim.rs.actors = [foe];
    foe.x = sim.p.x + 16;
    foe.y = sim.p.y;
    sim.p.dir = 'right';
    return { sim, foe };
  };

  it('parries when the guard goes up after the wind-up has begun, however early', () => {
    const { sim, foe } = duel();
    while (!(foe.ai.wind > 0)) sim.step();
    // Straight away, with most of the wind-up still to come.
    sim.step([{ t: 'block', on: true }]);
    for (let i = 0; i < 20 && !(foe.ai.stun > 0); i++) sim.step();
    expect(sim.p.hp).toBe(40);
    expect(foe.ai.stun).toBeGreaterThan(10);
  });

  it('only blocks when the guard was already up before the wind-up', () => {
    const { sim, foe } = duel();
    foe.ai.cool = 12;
    sim.step([{ t: 'block', on: true }]);
    for (let i = 0; i < 60 && sim.p.hp === 40; i++) sim.step();
    expect(sim.p.hp).toBeLessThan(40);
    expect(sim.p.hp).toBeGreaterThan(36);
    expect(foe.ai.stun ?? 0).toBe(0);
  });

  it('lets a guard be turned to face a new threat', () => {
    const { sim } = duel();
    sim.rs.actors = [];
    sim.step([{ t: 'block', on: true }, { t: 'move', dx: -1, dy: 0 }]);
    const x = sim.p.x;
    sim.step();
    expect(sim.p.dir).toBe('left');
    expect(sim.p.x).toBe(x);
  });

  it('raises a guard toward a blow coming from behind', () => {
    const { sim, foe } = duel();
    sim.p.dir = 'left';
    while (!(foe.ai.wind > 0)) sim.step();
    sim.step([{ t: 'block', on: true }]);
    expect(sim.p.dir).toBe('right');
    for (let i = 0; i < 20 && !(foe.ai.stun > 0); i++) sim.step();
    expect(sim.p.hp).toBe(40);
    expect(foe.ai.stun).toBeGreaterThan(10);
  });

  it('shows in words what is coming, each time anything begins', () => {
    const { sim, foe } = duel();
    sim.drain();
    while (!(foe.ai.wind > 0)) sim.step();
    expect(sim.drain().some((e) => e.t === 'note' && e.sign)).toBe(true);
  });
});

describe('the map', () => {
  it('charts where the player has been and where that leads', async () => {
    const { chart, cellOf } = await import('../src/engine/frontier');
    const sim = game();
    let cells = chart(content, sim.state.flags, sim.state.room);
    expect(cells.filter((c) => c.mark).map((c) => c.name)).toEqual(['The River Ford']);
    expect(cells.find((c) => c.here)?.name).toBe('The River Ford');
    // The ways on from the ford are known of, but not yet known.
    expect(cells.filter((c) => !c.mark).length).toBe(4);
    sim.enterRoom('village', 160, 150);
    sim.enterRoom('inn', 160, 130);
    cells = chart(content, sim.state.flags, sim.state.room);
    // Indoors, you are shown where the door leads out.
    expect(cells.find((c) => c.here)?.name).toBe('Hollowmere');
    expect(cellOf(content, 'hut')).toEqual([2, -2]);
    sim.enterRoom('wild_2_1', 20, 140);
    cells = chart(content, sim.state.flags, sim.state.room);
    expect(cells.find((c) => c.here)).toMatchObject({ x: 2, y: 1 });
  });

  it('opens from a typed command and closes on a key', () => {
    const shell = new Shell(content, memoryStore(), false, behaviours);
    shell.modals = [];
    shell.submit('map');
    shell.tick();
    expect(shell.modal?.k).toBe('map');
    shell.keyDown('Enter');
    expect(shell.modal).toBeUndefined();
  });
});

describe('words the scenery uses', () => {
  it('are answered as scenery, not as nonsense', () => {
    const sim = game();
    // Looked at, a thing the place's words name is answered with the words that name it.
    expect(type(sim, 'look at the handrails')[0]).toBe('Whoever built it did not trust it either: there are handrails.');
    expect(type(sim, 'take plates')[0]).toContain('You pick up the plates');
    expect(type(sim, 'look at the gazebo')[0]).toContain('does not know the word');
  });

  it('answer whatever the picture draws, and whatever is seen far off', () => {
    // A boulder drawn in the square, and no word of it in what the square says.
    const sim = game('village');
    expect(type(sim, 'look at the boulder')[0]).toContain('boulder');
    // The dead tree on the northern skyline, and the smoke over Hollowmere, from a road north of it.
    const north = game('wild_0_-3');
    expect(type(north, 'look at the dead tree')[0]).toContain('bigger than any tree');
    const south = game('wild_0_3');
    expect(type(south, 'look at the smoke')[0]).toContain('One roof, out of eleven');
    south.state.flags['hearth.lit'] = true;
    expect(type(south, 'look at the smoke')[0]).toContain('from every roof');
  });

  it('keeps hints short enough to show', () => {
    const bad = structuredClone(content);
    bad.rules.push({ on: 'wait', do: [{ note: 'x'.repeat(81) }] });
    expect(validate(bad).join()).toContain('over 80 characters');
  });
});

describe('what the wild holds', () => {
  /** The first cell of a kind, searching outward from the map. */
  const cellOfKind = async (kind: string, also: (id: string) => boolean = () => true): Promise<string> => {
    const { kindAt, roomOf } = await import('../src/engine/frontier');
    for (let r = 2; r < 12; r++)
      for (let y = -r; y <= r; y++)
        for (let x = -r; x <= r; x++)
          if (Math.max(Math.abs(x), Math.abs(y)) === r && kindAt(content, x, y) === kind && roomOf(content, `wild_${x}_${y}`) && also(`wild_${x}_${y}`)) return `wild_${x}_${y}`;
    throw new Error(`no ${kind} country found`);
  };

  it('comes in every kind the game describes', async () => {
    const { kindAt } = await import('../src/engine/frontier');
    const seen = new Set<string>();
    for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) seen.add(kindAt(content, x, y) ?? 'map');
    for (const kind of Object.keys(content.frontier!.odds)) expect(seen.has(kind), kind).toBe(true);
    // No one kind crowds out the rest.
    expect(kindAt(content, 0, 0)).toBeNull();
  });

  it('has shrines that mend whoever asks, once a day', async () => {
    const id = await cellOfKind('shrine');
    const sim = game(id, 160, 140);
    // Nothing there is anybody's foe, though a hare may live there.
    expect(sim.rs.actors.filter((a) => a.kind === 'enemy' && !content.enemies[a.ref].habit)).toEqual([]);
    const shrine = sim.room.things!.find((t) => t.id === 'shrine')!;
    sim.p.hp = 5;
    expect(type(sim, 'pray')[0]).toContain('do not seem to hear');
    sim.p.x = shrine.x;
    sim.p.y = shrine.y + 6;
    expect(type(sim, 'pray')[0]).toContain('You kneel in the snow');
    expect(sim.p.hp).toBe(sim.p.maxHp);
    // Which boon depends on the shrine; there is always one.
    expect(['ward', 'might', 'light'].some((k) => Number(sim.state.flags[k] ?? 0) > sim.state.tick)).toBe(true);
    sim.p.hp = 5;
    expect(type(sim, 'pray at the shrine')[0]).toContain('given for today');
    expect(sim.p.hp).toBeLessThan(6);
  });

  it('has steadings where somebody will trade and say what lies nearby', async () => {
    const { roomOf } = await import('../src/engine/frontier');
    const id = await cellOfKind('steading', (r) => (roomOf(content, r)!.npcs ?? []).length > 0);
    const sim = game(id, 160, 140);
    const who = sim.rs.actors.find((a) => a.kind === 'npc')!;
    sim.p.x = who.x + 10;
    sim.p.y = who.y;
    sim.p.gold = 7;
    sim.give('pelt');
    sim.give('bearskin');
    expect(type(sim, 'sell pelt')[0]).toContain('Four silver');
    expect(type(sim, 'sell bearskin')[0]).toContain('ten silver');
    expect(sim.p.gold).toBe(21);
    expect(type(sim, 'buy draught')[0]).toContain('red draught');
    expect(sim.p.inv.potion).toBe(1);
    const said = type(sim, `ask ${content.chars[who.ref].nouns[0]} about news`);
    expect(said.length).toBe(2);
    expect(said[1]).toMatch(/(north|south|east|west)\b|every direction/);
  });

  it('marks the way home', async () => {
    const { roomOf } = await import('../src/engine/frontier');
    const id = await cellOfKind('open', (r) => (roomOf(content, r)!.things ?? []).some((t) => t.id === 'waymark'));
    const [, x, y] = /wild_(-?\d+)_(-?\d+)/.exec(id)!.map(Number);
    const look = roomOf(content, id)!.things!.find((t) => t.id === 'waymark')!.look;
    if (x > 0) expect(look).toContain('west');
    if (x < 0) expect(look).toContain('east');
    if (y > 0) expect(look).toContain('north');
    if (y < 0) expect(look).toContain('south');
  });

  it('has things to gather, and remains to search', async () => {
    const { roomOf } = await import('../src/engine/frontier');
    const herbs = await cellOfKind('pines', (r) => (roomOf(content, r)!.things ?? []).some((t) => t.id === 'herb'));
    let sim = game(herbs, 160, 140);
    sim.rs.actors = [];
    const herb = sim.room.things!.find((t) => t.id === 'herb')!;
    sim.p.x = herb.x;
    sim.p.y = herb.y + 4;
    expect(type(sim, 'pick the mushrooms')[0]).toContain('frostcaps');
    sim.p.hp = 10;
    type(sim, 'eat frostcap');
    expect(sim.p.hp).toBeGreaterThan(17);
    expect(sim.p.inv.herb).toBeUndefined();

    const bones = await cellOfKind('open', (r) => (roomOf(content, r)!.things ?? []).some((t) => t.id === 'bones'));
    sim = game(bones, 160, 140);
    sim.rs.actors = [];
    const b = sim.room.things!.find((t) => t.id === 'bones')!;
    sim.p.x = b.x;
    sim.p.y = b.y + 4;
    expect(type(sim, 'search the bones')[0]).toContain('silver');
    expect(sim.p.gold).toBeGreaterThan(0);
    expect(type(sim, 'search the bones')[0]).toContain('Let them rest');
  });

  it('breeds bigger things further out', async () => {
    const { roomOf } = await import('../src/engine/frontier');
    const kinds = new Set<string>();
    for (let x = 11; x < 15; x++) for (let y = -4; y <= 4; y++) for (const s of roomOf(content, `wild_${x}_${y}`)?.spawns ?? []) kinds.add(content.enemies[s.kind].kin ?? s.kind);
    expect([...kinds]).toEqual(expect.arrayContaining(['bear', 'rimewalker', 'chief']));
    const sim = game('farm', 100, 150);
    sim.spawn('bear', 130, 150);
    const bear = sim.rs.actors[sim.rs.actors.length - 1];
    combat.hitEnemy(sim, bear, 999, 'blade');
    expect(sim.p.inv.bearskin).toBe(1);
  });

  it('keeps the camp chest shut while its own robbers live, whoever else has died', () => {
    const sim = game('camp', 56, 162);
    sim.state.flags['bandits.killed'] = 9;
    expect(type(sim, 'open chest')[0]).toContain('still very much here');
    sim.rs.actors = [];
    expect(type(sim, 'open chest')[0]).toContain("Gorm's sack");
  });
});

describe('once the hearth is lit', () => {
  it('lets the smith temper a blade and mail, for more each time', () => {
    const sim = thane('village', 124, 158);
    const odd = sim.rs.actors.find((a) => a.ref === 'odd')!;
    sim.p.x = odd.x + 8;
    sim.p.y = odd.y;
    sim.give('sword');
    sim.p.gold = 200;
    expect(combat.edge(sim)).toBe(1);
    expect(type(sim, 'sharpen my sword')[0]).toContain('Better');
    expect(sim.p.gold).toBe(160);
    expect(combat.edge(sim)).toBeCloseTo(1.125);
    type(sim, 'temper sword');
    expect(sim.p.gold).toBe(90);
    expect(sim.state.flags['temper.weaponCost']).toBe(100);
    expect(type(sim, 'temper sword')[0]).toContain("you're short of it");
    expect(type(sim, 'temper mail')[0]).toContain('wool');
    sim.give('mail');
    expect(combat.armourOf(sim)).toBe(25);
    type(sim, 'temper mail');
    expect(combat.armourOf(sim)).toBe(29);
    const shell = new Shell(content, memoryStore(), false, behaviours);
    expect(shell.sim.fill('{temper.weaponCost} silver')).toBe('40 silver');
  });

  it('keeps the forge cold until the hearth is lit', () => {
    const sim = game('village', 124, 158);
    const odd = sim.rs.actors.find((a) => a.ref === 'odd')!;
    sim.p.x = odd.x + 8;
    sim.p.y = odd.y;
    sim.give('sword');
    sim.p.gold = 200;
    expect(type(sim, 'temper sword')[0]).toContain('With what fire');
    expect(sim.p.gold).toBe(200);
  });

  it('has the Elder send the Thane further and further out, and pay for it', () => {
    const sim = thane('hall', 200, 124);
    const marta = sim.rs.actors.find((a) => a.ref === 'marta')!;
    const stand = (): void => {
      sim.p.x = marta.x - 10;
      sim.p.y = marta.y;
    };
    stand();
    // The first thing she has to say, the morning after, is not about work.
    expect(type(sim, 'talk to elder')[0]).toContain("He'll be half right");
    expect(sim.state.flags['bounty.room']).toBeUndefined();
    // She says there is other work, and gives it only to whoever asks for it.
    expect(type(sim, 'talk to elder')[0]).toContain("I've other work for a Thane");
    expect(sim.state.flags['bounty.room']).toBeUndefined();
    sim.drain();
    sim.step([{ t: 'say', line: 'ask elder about work' }]);
    const heard = sim.drain();
    const offer = says(heard);
    // She names the place, and leaves the way there to the map.
    expect(offer.join(' ')).toContain(roomOf(content, String(sim.state.flags['bounty.room']))!.name);
    expect(offer.join(' ')).not.toMatch(/\bridges? (north|south|east|west)/);
    // The task's name is a note under the picture, and not another box over what she says.
    expect(heard.some((e) => e.t === 'note' && e.text.includes("New quest: The Elder's Work"))).toBe(true);
    const first = String(sim.state.flags['bounty.room']);
    expect(first).toMatch(/^wild_/);
    expect(sim.state.flags.goal).toBe(first);
    expect(type(sim, 'journal')).toEqual([]);
    expect(type(sim, 'think')[0]).toContain(String(sim.state.flags['bounty.name']));
    // Asked again, she only repeats herself.
    expect(type(sim, 'ask elder about work').join(' ')).toContain("won't see to itself");

    // Go there and deal with it.
    sim.enterRoom(first, 160, 140);
    const foes = sim.rs.actors.filter((a) => a.kind === 'enemy');
    expect(foes.length).toBeGreaterThan(0);
    for (const f of foes) combat.hitEnemy(sim, f, 9999, 'blade');
    expect(sim.state.flags['bounty.done']).toBe(true);
    expect(sim.state.flags['quest:bounty']).toBe(2);

    sim.enterRoom('hall', 200, 124);
    stand();
    const gold = sim.p.gold;
    const score = sim.state.score;
    expect(type(sim, 'talk to elder').join(' ')).toContain('25 silver');
    expect(sim.p.gold).toBe(gold + 25);
    expect(sim.state.score).toBe(score + 5);
    expect(sim.state.flags.goal).toBeUndefined();

    // The next lies further off and pays more.
    type(sim, 'ask elder about work');
    const second = String(sim.state.flags['bounty.room']);
    expect(second).not.toBe(first);
    expect(sim.state.flags['bounty.pay']).toBe(40);
    const far = (id: string): number => Math.max(...id.split('_').slice(1).map((n) => Math.abs(Number(n))));
    expect(far(second)).toBeGreaterThanOrEqual(3);
  });

  it('shows where the Thane has been sent on the map', async () => {
    const { chart } = await import('../src/engine/frontier');
    const sim = game();
    sim.state.flags.goal = 'wild_4_-2';
    const cell = chart(content, sim.state.flags, sim.state.room).find((c) => c.goal);
    expect(cell).toMatchObject({ x: 4, y: -2, mark: '' });
  });
});

describe('housekeeping', () => {
  it('keeps every standing hint short enough to show whole', () => {
    for (const key of ['shieldHint', 'tomeHint']) expect(content.text[key].length, key).toBeLessThanOrEqual(80);
  });

  it('forgets who was in a room once it is left, so saves stay small', () => {
    const sim = game('pinewood', 200, 132);
    expect(sim.state.rooms.pinewood.actors.length).toBeGreaterThan(0);
    sim.enterRoom('village', 160, 150);
    expect(sim.state.rooms.pinewood.actors).toEqual([]);
    sim.enterRoom('pinewood', 200, 132);
    expect(sim.state.rooms.pinewood.actors.length).toBeGreaterThan(0);
  });

  it('keeps count of deeds', () => {
    const sim = game('pinewood', 200, 132);
    const wolf = sim.rs.actors.find((a) => a.kind === 'enemy')!;
    combat.hitEnemy(sim, wolf, 999, 'blade');
    sim.drain();
    sim.step([{ t: 'say', line: 'skills' }]);
    const page = sim.drain().find((e) => e.t === 'page');
    expect(page && page.t === 'page' && page.lines.join(' ')).toMatch(/Foes felled +1\b/);
  });
});

describe('under the old towers', () => {
  const towerCell = async (): Promise<string> => {
    const { kindAt, roomOf } = await import('../src/engine/frontier');
    for (let r = 2; r < 12; r++)
      for (let y = -r; y <= r; y++)
        for (let x = -r; x <= r; x++)
          if (Math.max(Math.abs(x), Math.abs(y)) === r && kindAt(content, x, y) === 'ruin' && roomOf(content, `wild_${x}_${y}`)!.doors?.length) return `wild_${x}_${y}`;
    throw new Error('no tower found');
  };

  it('has a vault that is dark, guarded, reachable and worth it', async () => {
    const { roomOf, cellOf } = await import('../src/engine/frontier');
    const { buildScene } = await import('../src/engine/build');
    const { reachable, canReach } = await import('../src/engine/walk');
    const above = await towerCell();
    const door = roomOf(content, above)!.doors![0];
    const vault = roomOf(content, door.to)!;
    expect(vault.dark).toBe(true);
    expect(vault.spawns!.length).toBeGreaterThan(0);
    expect(cellOf(content, vault.id)).toEqual(above.split('_').slice(1).map(Number));
    // Everything in it can be walked to from the foot of the stair.
    const seen = reachable(buildScene(vault.scene), door.x, door.y);
    for (const t of vault.things!) expect(canReach(seen, t.x, t.y, t.reach ?? 30), t.id).toBe(true);
    for (const s of vault.spawns!) expect(canReach(seen, s.x, s.y, 4), s.id).toBe(true);
    // The same vault every time.
    expect(roomOf(content, door.to)).toBe(vault);
  });

  it('is entered by the tower door and left by the stair, back to the same spot', async () => {
    const { roomOf } = await import('../src/engine/frontier');
    const above = await towerCell();
    const door = roomOf(content, above)!.doors![0];
    const sim = game(above, 160, 140);
    sim.rs.actors = [];
    sim.p.x = Math.round((door.x0 + door.x1) / 2);
    sim.p.y = door.y1 + 6;
    walk(sim, 0, -1, 12);
    expect(sim.state.room).toBe(door.to);
    expect(sim.isDark()).toBe(true);
    expect(type(sim, 'look')[0]).toContain('pitch dark');
    sim.give('torch');
    type(sim, 'light torch');
    expect(sim.isDark()).toBe(false);
    sim.rs.actors = [];
    const hoard = sim.room.things!.find((t) => t.id === 'hoard')!;
    sim.p.x = hoard.x - 20;
    sim.p.y = hoard.y;
    expect(type(sim, 'take the treasure')[0]).toContain('silver');
    expect(sim.p.gold).toBeGreaterThan(20);
    expect(type(sim, 'take the treasure')[0]).toContain('best of it');
    const rune = sim.room.things!.find((t) => t.id === 'rune')!;
    sim.p.x = rune.x;
    sim.p.y = rune.y + 4;
    const lore = sim.p.skills.lore.lv * 100 + sim.p.skills.lore.xp;
    expect(type(sim, 'read the rune')[0]).toContain('old tongue');
    expect(sim.p.skills.lore.lv * 100 + sim.p.skills.lore.xp).toBeGreaterThan(lore);
    // Out by the stair.
    sim.p.x = 60;
    sim.p.y = 112;
    walk(sim, -1, 0, 4);
    walk(sim, 0, -1, 8);
    expect(sim.state.room).toBe(above);
    expect(Math.abs(sim.p.x - (door.x0 + door.x1) / 2)).toBeLessThan(8);
  });
});

describe('the menu', () => {
  it('keeps settings on a page of their own, and flips them in place', () => {
    const shell = new Shell(content, memoryStore(), false, behaviours);
    shell.modals = [];
    shell.keyDown('Escape');
    const menu = shell.modal;
    if (menu?.k !== 'list') throw new Error('expected the menu');
    expect(menu.items).toContain('Map');
    // Short enough to take in at a glance (and to fit the box in the picture without scrolling, with a keyboard).
    expect(menu.items.length).toBeLessThanOrEqual(12);
    menu.sel = menu.items.indexOf('Settings');
    shell.keyDown('Enter');
    const settings = shell.modal;
    if (settings?.k !== 'list') throw new Error('expected the settings');
    expect(settings.items[0]).toBe('Music: on');
    shell.keyDown('Enter');
    const again = shell.modal;
    if (again?.k !== 'list') throw new Error('expected the settings again');
    expect(again.items[0]).toBe('Music: off');
    expect(again.sel).toBe(0);
    expect(shell.settings.music).toBe(false);
    // Esc goes back up a level, not straight out.
    shell.keyDown('Escape');
    expect(shell.modal?.k === 'list' && shell.modal.items[0]).toBe('Resume');
  });
});

describe('the people of the steadings', () => {
  it('live in one place each, the same place every time', async () => {
    const { homes, kindAt, roomOf } = await import('../src/engine/frontier');
    const at = homes(content);
    expect(Object.keys(at).sort()).toEqual(['brekka', 'ivar', 'runa']);
    const lived: Record<string, number> = {};
    for (let y = -10; y <= 10; y++)
      for (let x = -10; x <= 10; x++)
        if (kindAt(content, x, y) === 'steading') for (const n of (roomOf(content, `wild_${x}_${y}`)!.npcs ?? []).filter((p) => !p.if?.some((i) => 'flag' in i && i.flag.startsWith('back.')) && p.char !== 'snorri')) lived[n.char] = (lived[n.char] ?? 0) + 1;
    expect(lived).toEqual({ brekka: 1, ivar: 1, runa: 1 });
    for (const [who, [x, y]] of Object.entries(at)) expect(roomOf(content, `wild_${x}_${y}`)!.npcs![0].char).toBe(who);
  });

  const visit = async (who: string): Promise<Sim> => {
    const { homes } = await import('../src/engine/frontier');
    const [x, y] = homes(content)[who];
    const sim = game(`wild_${x}_${y}`, 160, 140);
    const a = sim.rs.actors.find((k) => k.ref === who)!;
    sim.p.x = a.x + 10;
    sim.p.y = a.y;
    return sim;
  };

  it('carries a message between two people too stubborn to send it themselves', async () => {
    const sim = await visit('ivar');
    type(sim, 'talk to ivar');
    expect(type(sim, 'ask ivar about marta').join(' ')).toContain('not dead yet');
    expect(sim.state.flags['quest:message']).toBe(1);
    // While she is holding the child she has no time for it: the errand comes first, and her mind is on that.
    sim.state.flags['marta.met'] = true;
    sim.enterRoom('hall', 200, 124);
    stand(sim, 'marta', -10);
    expect(type(sim, 'talk to elder').join(' ')).not.toContain('grey glove');
    expect(sim.p.inv.glove).toBeUndefined();
    // Once the hearth is lit, the message is the first thing she hears.
    Object.assign(sim.state.flags, { 'hearth.lit': true, 'quest:hearth': 5 });
    sim.enterRoom('hall', 200, 124);
    stand(sim, 'marta', -10);
    expect(type(sim, 'talk to elder')[0]).toContain('one grey glove');
    expect(sim.p.inv.glove).toBe(1);
    expect(String(sim.state.flags['goal.ivar'])).toMatch(/^wild_/);
    expect(type(sim, 'journal')).toEqual([]);
    sim.enterRoom(String(sim.state.flags['goal.ivar']), 160, 140);
    const ivar = sim.rs.actors.find((a) => a.ref === 'ivar')!;
    sim.p.x = ivar.x + 10;
    sim.p.y = ivar.y;
    expect(type(sim, 'talk to ivar').join(' ')).toContain('boar-spear');
    expect(sim.p.weapon).toBe('spear');
    expect(sim.p.inv.glove).toBeUndefined();
    expect(sim.state.flags['goal.ivar']).toBe(false);
  });

  it('sends the player after a bear that is only there once it has been asked about', async () => {
    const { lair, roomOf } = await import('../src/engine/frontier');
    const den = lair(content, 'greyback')!;
    const denId = `wild_${den[0]}_${den[1]}`;
    expect(roomOf(content, denId)!.mark).toBe('crag');
    let sim = game(denId, 160, 150);
    expect(sim.rs.actors.some((a) => a.ref === 'greyback')).toBe(false);

    sim = await visit('brekka');
    type(sim, 'talk to brekka');
    expect(type(sim, 'ask brekka about bears').join(' ')).toContain('Greyback');
    expect(sim.state.flags['goal.greyback']).toBe(denId);
    expect(String(sim.state.flags['greyback.way'])).toMatch(/ridge|right here/);
    sim.enterRoom(denId, 160, 150);
    const bear = sim.rs.actors.find((a) => a.ref === 'greyback')!;
    expect(bear).toBeTruthy();
    combat.hitEnemy(sim, bear, 9999, 'blade');
    expect(sim.state.flags['quest:greyback']).toBe(2);
    expect(sim.state.flags['goal.greyback']).toBe(false);
    sim.enterRoom(String(sim.state.flags['goal.brekka']), 160, 140);
    const brekka = sim.rs.actors.find((a) => a.ref === 'brekka')!;
    sim.p.x = brekka.x + 10;
    sim.p.y = brekka.y;
    expect(type(sim, 'talk to brekka').join(' ')).toContain('keep you warm');
    expect(sim.p.armor).toBe('bearcloak');
    expect(combat.armourOf(sim)).toBe(35);
  });

  it('trades frostcaps for a tonic that strengthens for good', async () => {
    const sim = await visit('runa');
    sim.give('herb', 2);
    expect(type(sim, 'buy tonic')[0]).toContain('Not two');
    sim.give('herb');
    expect(type(sim, 'trade for a tonic')[0]).toContain('mortar');
    expect(sim.p.inv.herb).toBeUndefined();
    expect(type(sim, "drink runa's tonic")[0]).toContain('bottom of a well');
    expect(sim.p.maxHp).toBe(45);
  });
});

describe('ways back', () => {
  it('keeps a save from the last place nothing was hunting the player', () => {
    const store = memoryStore();
    const shell = new Shell(content, store, false, behaviours);
    shell.modals = [];
    shell.tick();
    shell.sim.enterRoom('village', 160, 150);
    shell.tick();
    shell.sim.enterRoom('pinewood', 300, 140);
    shell.tick();
    const read = (slot: string): string => JSON.parse(store.get(`thanes-quest:save:${slot}`)!).state.room;
    expect(read('auto')).toBe('pinewood');
    expect(read('safe')).toBe('village');
  });

  it('carries a Thane home by the hearth-ember, but not out of a fight, and not too often', () => {
    const sim = thane('wild_3_1');
    expect(sim.rs.actors.some((a) => combat.hostile(sim, a))).toBe(true);
    expect(type(sim, 'use ember')[0]).toContain('trying to kill you');
    sim.rs.actors = [];
    // A coal knows its own hearth: it is the Elder's hearthstone it brings its carrier back to.
    expect(type(sim, 'breathe on the ember').join(' ')).toContain("standing on the Elder's hearthstone");
    expect(sim.state.room).toBe('hall');
    sim.enterRoom('wild_3_1', 160, 140);
    sim.rs.actors = [];
    expect(type(sim, 'use ember')[0]).toContain('gone grey');
    expect(sim.state.room).toBe('wild_3_1');
    sim.state.tick += 9600;
    type(sim, 'use ember');
    expect(sim.state.room).toBe('hall');
    for (const room of ['hall', 'village', 'inn']) {
      sim.enterRoom(room, 160, 130);
      expect(type(sim, 'use ember')[0], room).toContain('already where it wants to be');
    }
  });

  it('will not wake the coal where nothing burns, until the word that is being said there has ended', () => {
    const sim = thane('windend');
    expect(type(sim, 'breathe on the coal')[0]).toContain('dull as an old eye');
    expect(sim.state.room).toBe('windend');
    expect(sim.p.inv.ember).toBe(1);
    sim.state.flags['winter.broken'] = true;
    type(sim, 'breathe on the coal');
    expect(sim.state.room).toBe('hall');
  });

  it('says so the first time the player walks off the map', () => {
    const sim = game('farm', 300, 140);
    sim.rs.actors = [];
    sim.drain();
    walk(sim, 1, 0, 12);
    // Off the edge of the valley, that is: its own roads are on everybody's map.
    expect(sim.state.room).toBe('wild_3_0');
    expect(sim.drain().some((e) => e.t === 'note' && e.text.includes('off the edge of every map'))).toBe(true);
    // Once is enough.
    walk(sim, 1, 0, 200);
    expect(sim.state.room).toBe('wild_4_0');
    expect(sim.drain().some((e) => e.t === 'note' && e.text.includes('off the edge of every map'))).toBe(false);
  });
});

describe('a world that notices', () => {
  it('describes the village differently once the hearth is lit', () => {
    const sim = game('village', 104, 158);
    expect(type(sim, 'look')[0]).toContain('Eleven roofs round a square, and smoke from only one');
    expect(type(sim, 'look at the forge')[0]).toContain('quenching barrel beside it frozen solid');
    expect(type(sim, 'look at smith')[0]).toContain('on the step of the hall');
    expect(type(sim, 'look at the dough')[0]).toContain('One is a good deal smaller than the rest');
    sim.state.flags['hearth.lit'] = true;
    sim.enterRoom('village', 104, 158);
    expect(type(sim, 'look')[0]).toContain('smoke standing straight up');
    expect(type(sim, 'look at the forge')[0]).toContain('ringing');
    expect(type(sim, 'look at smith')[0]).toContain('forge-light');
    expect(type(sim, 'look at the dough')).toEqual([content.text.notHere]);
  });

  it('keeps the whole village in the one room with a fire until the hearth is lit, and then sends everybody home', () => {
    const folk = (sim: Sim, room: string): string[] => {
      sim.enterRoom(room, 160, 150);
      return sim.rs.actors.filter((a) => a.kind === 'npc').map((a) => a.ref).sort();
    };
    const cold = game();
    expect(folk(cold, 'inn')).toEqual(['fenn', 'gorm', 'halla', 'toke']);
    expect(folk(cold, 'hall')).toEqual(['marta']);
    expect(folk(cold, 'village')).toEqual(['odd', 'sigga']);
    for (const room of ['pinewood', 'farm', 'tarn', 'hut']) expect(folk(cold, room), room).toEqual([]);
    expect(type(cold, 'look')[0]).toContain('gone where there is a fire');

    const lit = thane('ford');
    // And two of the three with no home to be sent to (data/settle.ts): the first is out in the square, asking.
    expect(folk(lit, 'inn')).toEqual(['dagny', 'halla', 'torunn']);
    expect(folk(lit, 'hall')).toEqual(['marta', 'tova']);
    expect(folk(lit, 'village')).toEqual(['hild', 'odd', 'sigga']);
    expect(folk(lit, 'pinewood')).toEqual(['toke']);
    expect(folk(lit, 'farm')).toEqual(['gorm']);
    // Fenn is down on the shore every morning, until he has back what he goes there to look at.
    expect(folk(lit, 'tarn')).toEqual(['fenn']);
    expect(folk(lit, 'hut')).toEqual([]);
    lit.state.flags['quest:errand'] = 2;
    expect(folk(lit, 'tarn')).toEqual([]);
    expect(folk(lit, 'hut')).toEqual(['fenn']);
  });

  it('will not let a fire take anywhere in the valley until the hearth is lit, and lets one take anywhere beyond it', () => {
    const sim = game('village', 160, 150);
    for (const item of ['flint', 'torch', 'coals']) sim.give(item);
    expect(sim.afield()).toBe(false);
    expect(type(sim, 'light')[0]).toContain('lies down flat');
    expect(type(sim, 'light the snow')[0]).toContain('hisses');
    expect(type(sim, 'light torch')[0]).toContain('Nothing burns in this valley just now');
    expect(sim.state.flags.light ?? 0).toBe(0);
    // Indoors counts as wherever the door leads out; and three coals from Halla's fire keep as far as the square.
    for (const room of ['inn', 'hall', 'village']) {
      sim.enterRoom(room, 160, 130);
      expect(sim.afield(), room).toBe(false);
      expect(sim.p.inv.coals, room).toBe(1);
    }
    // They are dead before the bridge, as she said they would be.
    sim.drain();
    sim.enterRoom('wild_0_1', 160, 150);
    expect(says(sim.drain()).join(' ')).toContain('black and cold, all three');
    expect(sim.p.inv.coals).toBeUndefined();
    expect(sim.afield()).toBe(false);
    sim.rs.actors = [];
    expect(type(sim, 'light')[0]).toContain('lies down flat');
    // Past the valley's mouth a fire lights, and so does a torch.
    sim.enterRoom('tower', 126, 152);
    sim.rs.actors = [];
    expect(sim.afield()).toBe(true);
    expect(type(sim, 'light a fire')[0]).toContain('waiting all its life');
    expect(type(sim, 'light torch')[0]).toContain('the torch flares');
    // And ISKA, said over it, shows what the word does to a fire.
    sim.teach('word:iska');
    expect(type(sim, 'iska').join(' ')).toContain('Your fire lies down flat');
    expect(sim.state.flags['tower.fire']).toBe(false);
    // Once the hearth is lit, the valley is like anywhere else.
    const lit = thane('village');
    lit.give('torch');
    expect(type(lit, 'light torch')[0]).toContain('the torch flares');
  });

  // GAME: asked in so many words to light a fire, the valley gives the wrong answer. The rule meant
  // for it (src/game/content.ts, `rules`, under "Fire, anywhere nothing in particular is waiting to
  // be lit": the flame "lies down flat... and it goes out, without smoking") is never reached by
  // LIGHT A FIRE, LIGHT THE FORGE or USE FLINT (the flint's own `use` is `{ cmd: 'light hearth' }`),
  // because an older rule above it, `{ on: ['light camp', 'light hearth', 'sleep camp'], ... }`,
  // answers first: "You have no dry wood, and a fire out here would be a lamp in the window for
  // everything with teeth. Better to keep moving, or find a roof." That is said in the square at
  // Hollowmere, beside the woodpile, with Halla's flint in hand, in a valley nothing follows
  // anybody into; only a bare LIGHT gets the flame that lies down. The same older rule also hides
  // the second fire rule ("You strike a spark, and out here it would take") everywhere beyond the valley.
  it('lays a flame flat for anybody who tries to light a fire in the valley, however they put it', () => {
    for (const room of ['village', 'farm', 'ford']) {
      const sim = game(room, 160, 150);
      sim.rs.actors = sim.rs.actors.filter((a) => a.kind === 'npc');
      sim.give('flint');
      for (const line of ['light a fire', 'use the flint']) expect.soft(type(sim, line)[0], `${room}: ${line}`).toContain('lies down flat');
    }
  });

  it('knows the time, the night sky and the way home', async () => {
    const { DAY_LENGTH } = await import('../src/engine/sim');
    const sim = game('wild_3_-2', 160, 140);
    sim.rs.actors = [];
    expect(type(sim, 'what time is it')[0]).toContain('It is day');
    expect(type(sim, 'which way is home')[0]).toContain('Hollowmere lies to the south-west');
    sim.state.tick = Math.round(DAY_LENGTH * 0.7);
    expect(type(sim, 'time')[0]).toContain('It is night');
    expect(type(sim, 'look at the stars')[0]).toContain('More stars');
  });

  it('answers the things people ask shopkeepers', () => {
    const sim = game('inn', 160, 130);
    stand(sim, 'halla', 16);
    expect(type(sim, 'how much is the ale')[0]).toContain('Ale is a silver');
    expect(type(sim, 'warm my hands')[0]).toContain('it would be taking it from the fire');
    expect(type(sim, 'heal me')[0]).toContain('red draught');
    const lit = thane('inn', 160, 130);
    stand(lit, 'halla', 16);
    expect(type(lit, 'how much is the ale')[0]).toContain('Ale is a silver');
    expect(type(lit, 'warm my hands')[0]).toContain('feeling comes back');
  });
});

describe('generated rooms as content', () => {
  it('pass the same checks as hand-made rooms: every word known, every item real, everything reachable', async () => {
    const { roomOf } = await import('../src/engine/frontier');
    const grown = structuredClone(content);
    let added = 0;
    for (let y = -7; y <= 7; y++)
      for (let x = -7; x <= 7; x++) {
        const def = roomOf(content, `wild_${x}_${y}`);
        if (!def) continue;
        grown.rooms[def.id] = def;
        added++;
        for (const d of def.doors ?? []) {
          const under = roomOf(content, d.to);
          if (under) grown.rooms[under.id] = under;
        }
      }
    expect(added).toBeGreaterThan(200);
    expect(validate(grown)).toEqual([]);
  }, 120_000);
});

describe('where the wind stops', () => {
  /** A Thane with every word, set down somewhere on the road north. */
  const north = (room: string, x = 160, y = 150, stage = 3): Sim => {
    const sim = thane('ford');
    sim.state.flags['quest:north'] = stage;
    for (const w of ['veth', 'iska', 'sol']) sim.teach(`word:${w}`);
    sim.drain();
    // What is said on arriving is left to be read.
    sim.enterRoom(room, x, y);
    return sim;
  };
  const notes = (sim: Sim): string => sim.drain().flatMap((e) => (e.t === 'note' || e.t === 'say' ? [e.text] : [])).join(' ');

  it('begins the morning after, when the Elder has counted, and Fenn has set his sum', () => {
    const sim = thane('hall', 200, 124);
    stand(sim, 'marta', -10);
    expect(type(sim, 'talk to elder')[0]).toContain('One hearth doesn\'t mend that');
    expect(sim.state.flags['quest:north']).toBe(1);
    // Fenn is on his knees on the shore, and gets up to say it.
    sim.enterRoom('tarn', 220, 150);
    stand(sim, 'fenn');
    const sum = type(sim, 'talk to fenn').join(' ');
    expect(sum).toContain('Do the sum');
    expect(sum).toContain('getting up slowly');
    expect(sim.state.flags['quest:north']).toBe(2);
    expect(sim.state.flags['goal.dolmen']).toBe('dolmen');
    expect(type(sim, 'think')[0]).toContain("Giant's Table");
    // With his amulet back he is at home, and says the same sum from his chair.
    const home = thane('ford');
    Object.assign(home.state.flags, { 'quest:north': 1, 'quest:errand': 2 });
    home.enterRoom('hut', 190, 130);
    stand(home, 'fenn');
    const indoors = type(home, 'talk to fenn').join(' ');
    expect(indoors).toContain('Do the sum');
    expect(indoors).toContain('the amulet on its nail by the window');
    expect(home.state.flags['quest:north']).toBe(2);
  });

  it('has guards at the gate who get up again however often they are knocked down, and go when they are told', () => {
    const sim = north('northgate');
    sim.p.maxHp = sim.p.hp = 9999;
    const guards = sim.rs.actors.filter((a) => a.ref === 'gateguard');
    expect(guards.length).toBe(4);
    expect(notes(sim)).toContain('lift what is left of their spears');
    const one = guards[0];
    const hp = one.hp;
    combat.hitEnemy(sim, one, 99999, 'blade');
    expect(notes(sim)).toContain('without hurry, he gets up again');
    expect(one.act).not.toBe('dead');
    expect(one.hp).toBeGreaterThan(hp);
    expect(sim.rs.dead).toEqual([]);
    // Knocking one down is no deed, and does not clear the gap.
    expect(sim.state.flags.kills ?? 0).toBe(0);
    walk(sim, 0, -1, 60);
    expect(sim.state.room).toBe('northgate');
    // The other words are no news to them.
    expect(type(sim, 'iska')[0]).toContain('When the word lets go of them they are exactly as they were');
    expect(type(sim, 'veth')[0]).toContain('walk back to their places in the row');
    expect(sim.rs.actors.filter((a) => a.ref === 'gateguard').length).toBe(4);
    const score = sim.state.score;
    // Held up to them, the ring gets a man waiting for a word; and the two together are what he was waiting for.
    expect(type(sim, 'show ring to guards').join(' ')).toContain('then at your mouth, and waits');
    expect(type(sim, 'sol').join(' ')).toContain('comes the same word back: all of it');
    expect(sim.rs.actors).toEqual([]);
    expect(sim.state.score).toBe(score + 10);
    expect(sim.state.flags['quest:north']).toBe(4);
    expect(type(sim, 'look')[0]).toContain('the road between them is open');
    expect(sim.state.flags['gate.relieved']).toBe(true);
    expect(type(sim, 'look at the guards')[0]).toContain('sitting in a row along the wall');
    expect(type(sim, 'look at the spears')[0]).toContain('spears');
    // One that was opened before the guards knew the word for what it was can still be stood down.
    delete sim.state.flags['gate.relieved'];
    expect(type(sim, 'look at the guards')[0]).toContain('where the word sent them');
    expect(type(sim, 'tell them they are relieved').join(' ')).toContain('all of it');
    expect(sim.state.flags['gate.relieved']).toBe(true);
    // They stay gone.
    sim.enterRoom('northgate', 160, 150);
    expect(sim.rs.actors).toEqual([]);
    walk(sim, 0, -1, 60);
    expect(sim.state.room).toBe('oldroad');
  });

  it('keeps a stone beyond the gate that nobody living has read, and shows who went up the road', () => {
    const sim = north('oldroad', 214, 140, 4);
    expect(type(sim, 'look at the tracks')[0]).toContain('There are no prints on the road but yours');
    expect(type(sim, 'read the rune')[0]).toContain('The word is ORUN');
    expect(sim.p.words).toContain('word:orun');
    expect(type(sim, 'orun').join(' ')).toContain("A woman's, long-strided, and beside them, wandering from side to side, a child's");
    expect(sim.state.flags['quest:north']).toBe(5);
    expect(type(sim, 'look at the tracks')[0]).toContain('go on north');
    sim.p.cd = {};
    expect(type(sim, 'orun')[0]).toContain('The footprints are as they were');
  });

  it('hangs the snow across the way, which only the word that pushes will move, and that not twice running', () => {
    const sim = north('windend', 160, 150, 5);
    expect(notes(sim)).toContain('because the wind stops');
    walk(sim, 0, -1, 80);
    expect(sim.state.room).toBe('windend');
    expect(notes(sim)).toContain('Each flake is as fixed as a nail');
    // Nothing burns here, and the other words change nothing.
    sim.give('flint');
    expect(type(sim, 'light a fire')[0]).toContain('little red seeds');
    expect(type(sim, 'iska')[0]).toContain('like pouring a cup of water into a lake');
    expect(type(sim, 'sol')[0]).toContain('nothing has moved');
    const before = sim.sceneKey();
    expect(type(sim, 'veth')[0]).toContain('pushes a path open');
    expect(sim.sceneKey()).not.toBe(before);
    walk(sim, 0, -1, 80);
    expect(sim.state.room).toBe('hanging');
    expect(notes(sim)).toContain('the small ones stop');
    // The path ends in more of it, and the word will not come again so soon.
    walk(sim, 0, -1, 80);
    expect(sim.state.room).toBe('hanging');
    expect(notes(sim)).toContain('you will have to say it again');
    expect(type(sim, 'veth')[0]).toMatch(/^A word once said is gone from you for a while\. This one will come back in (a breath or two|about \w+ breaths)\.$/);
    sim.p.cd = {};
    expect(type(sim, 'veth')[0]).toContain('a small dry sound');
    walk(sim, 0, -1, 80);
    expect(sim.state.room).toBe('hollow');
    expect(sim.state.flags['quest:north']).toBe(6);
  });

  it('is still country only while the word lasts: afterward there is weather, and a fire lights', () => {
    const sim = north('windend', 160, 150, 7);
    sim.state.flags['winter.broken'] = true;
    // Back up here after the walk home, which is told the first time the hollow is left.
    sim.state.flags['hollow.left'] = true;
    sim.give('flint');
    sim.enterRoom('windend', 160, 150);
    expect(notes(sim)).toContain('out of the wind into a thin rain');
    expect(type(sim, 'look')[0]).toContain('big and wet and slow');
    // A fire made up here takes, and keeps burning: lit again, it is fed.
    expect(type(sim, 'light a fire')[0]).toContain('the spark takes');
    // (There is the one dead tree up here, and an armful under it: more has to be carried up.)
    expect(type(sim, 'light')[0]).toContain('burning here already');
    sim.give('firewood');
    expect(type(sim, 'light')[0]).toContain('It will burn a good while yet');
    walk(sim, 0, -1, 80);
    expect(sim.state.room).toBe('hanging');
    expect(type(sim, 'look at the raven')[0]).toContain('Gone');
  });
});

describe('the walk home', () => {
  it('is told, not walked, the first time the hollow is left after the sun is named; and the thaw is home first', () => {
    const sim = thane('hollow', 160, 164);
    sim.state.flags['quest:north'] = 6;
    for (const w of ['iska', 'sol']) sim.teach(`word:${w}`);
    sim.enterRoom('hollow', 160, 164);
    type(sim, 'sol');
    sim.p.cd = {};
    expect(type(sim, 'sol').join(' ')).toContain('She cannot bear it');
    // Standing at the foot of the picture already, the player walks straight off it.
    walk(sim, 0, 1, 40);
    expect(sim.state.room).toBe('village');
    expect(sim.state.flags['hall.thaw']).toBe(true);
    // Walking back up later, the hollow is only a hollow: nothing is told twice.
    sim.enterRoom('hollow', 160, 150);
    sim.drain();
    walk(sim, 0, 1, 40);
    expect(sim.state.room).toBe('hanging');
  });
});

describe('growing stronger over a long game', () => {
  it('wears one trinket, and it does what it says', () => {
    const sim = game();
    sim.give('sword');
    const bare = combat.edge(sim);
    sim.give('token');
    expect(sim.p.trinket).toBe('token');
    expect(combat.edge(sim)).toBeCloseTo(bare * 1.12);
    sim.give('torc');
    expect(sim.p.trinket).toBe('token');
    expect(type(sim, 'wear the torc')[0]).toContain('iron torc');
    expect(combat.edge(sim)).toBe(bare);
    expect(combat.armourOf(sim)).toBe(8);
    sim.give('mail');
    expect(combat.armourOf(sim)).toBe(33);
    type(sim, 'put on the hearthstone');
    expect(sim.p.trinket).toBe('torc');
    sim.give('hearthstone');
    type(sim, 'wear hearthstone');
    sim.p.hp = 10;
    sim.step();
    expect(sim.p.hp).toBeGreaterThan(10.02);
  });

  it('turns up trinkets among the grave-goods of some vaults, a different one in different places', async () => {
    const { kindAt, roomOf } = await import('../src/engine/frontier');
    const found = new Set<string>();
    let vaults = 0;
    for (let y = -10; y <= 10; y++)
      for (let x = -10; x <= 10; x++) {
        if (kindAt(content, x, y) !== 'ruin') continue;
        const vault = roomOf(content, `crypt_${x}_${y}`);
        if (!vault) continue;
        vaults++;
        for (const r of vault.rules ?? []) for (const e of r.do) if ('give' in e && content.items[e.give].kind === 'trinket') found.add(e.give);
      }
    expect(vaults).toBeGreaterThan(8);
    expect(found.size).toBeGreaterThanOrEqual(3);
  });

  it('goes on granting perks well past the early levels', () => {
    const sim = game('pinewood', 200, 132);
    const wolf = sim.rs.actors.find((a) => a.kind === 'enemy')!;
    sim.rs.actors = [wolf];
    expect(content.perks.filter((k) => k.lv >= 25).length).toBe(6);
    sim.p.skills.lore.lv = 40;
    sim.teach('word:veth');
    type(sim, 'veth');
    const quick = sim.p.cd['word:veth'];
    sim.p.skills.lore.lv = 29;
    sim.p.cd['word:veth'] = 0;
    type(sim, 'veth');
    expect(quick).toBeLessThan(sim.p.cd['word:veth'] * 0.7);
    sim.p.skills.mending.lv = 35;
    sim.give('potion');
    sim.p.hp = 1;
    type(sim, 'drink potion');
    expect(sim.p.hp).toBeGreaterThan(38);
  });
});

describe('a world with time in it', () => {
  it('sends something extra abroad in the wild after dark, and only then', async () => {
    const { DAY_LENGTH } = await import('../src/engine/sim');
    const { roomOf } = await import('../src/engine/frontier');
    const id = 'wild_3_1';
    const night = roomOf(content, id)!.spawns!.filter((s) => s.when === 'night');
    expect(night.length).toBe(1);
    const sim = game(id, 160, 140);
    expect(sim.rs.actors.some((a) => a.id.endsWith(':night'))).toBe(false);
    sim.state.tick = Math.round(DAY_LENGTH * 0.7);
    sim.enterRoom(id, 160, 140);
    expect(sim.rs.actors.some((a) => a.id.endsWith(':night'))).toBe(true);
  });

  it('remarks on dusk and dawn out of doors, with a warning the first time', async () => {
    const { DAY_LENGTH } = await import('../src/engine/sim');
    const sim = game('farm', 100, 150);
    sim.state.tick = Math.round(DAY_LENGTH * 0.48) - 2;
    sim.drain();
    for (let i = 0; i < 6; i++) sim.step();
    expect(sim.drain().some((e) => e.t === 'note' && e.text.includes('the dead walk further'))).toBe(true);
    sim.state.tick += DAY_LENGTH - 6;
    for (let i = 0; i < 6; i++) sim.step();
    expect(sim.drain().some((e) => e.t === 'note' && e.text === content.text.dusk)).toBe(true);
  });

  it('keeps a list of deeds that only ever shows what has been done', () => {
    const sim = game();
    const read = (): string[] => {
      sim.drain();
      sim.step([{ t: 'say', line: 'deeds' }]);
      const page = sim.drain().find((e) => e.t === 'page');
      return page && page.t === 'page' ? page.lines : [];
    };
    expect(read()).toEqual(['Came north on foot with nothing, and went down toward the one roof with smoke at it.']);
    sim.state.flags['hearth.lit'] = true;
    sim.state.flags['bounty.n'] = 3;
    const lines = read().join(' ');
    expect(lines).toContain('named Thane');
    expect(lines).toContain('a job at a time: 3 of them.');
    expect(lines).not.toContain("sun's name");
    expect(read().length).toBe(3);
    // The winter can be ended in two ways, and a skald sings whichever it was; and of the cup only if it was drunk.
    sim.teach('word:sol');
    sim.state.flags['gate.open'] = true;
    sim.state.flags['coal.given'] = true;
    const coal = read().join(' ');
    expect(coal).toContain('gave away the way home');
    expect(coal).toContain("Said the sun's name at the north gate");
    expect(coal).not.toContain("Said the sun's name in the hollow");
    expect(coal).not.toContain('the cup that nobody drinks');
    sim.state.flags['home.cup'] = true;
    expect(read().join(' ')).toContain('Drank the cup that nobody drinks.');
    // Every deed the game can sing of is tied to something that can happen in it.
    for (const d of content.deeds ?? [])
      for (const c of d.if ?? []) {
        if ('knows' in c) expect(Object.values(content.words).map((w) => w.id), d.text).toContain(c.knows);
        if ('quest' in c) expect(content.quests[c.quest], d.text).toBeDefined();
        if ('has' in c) expect(content.items[c.has], d.text).toBeDefined();
      }
  });
});

describe('game to hunt', () => {
  const deerCell = async (): Promise<string> => {
    const { roomOf } = await import('../src/engine/frontier');
    for (let r = 2; r < 10; r++)
      for (let y = -r; y <= r; y++)
        for (let x = -r; x <= r; x++)
          if (Math.max(Math.abs(x), Math.abs(y)) === r && (roomOf(content, `wild_${x}_${y}`)?.spawns ?? []).some((s) => s.kind === 'deer')) return `wild_${x}_${y}`;
    throw new Error('no deer anywhere');
  };

  it('grazes by day, is not there at night, and does not count as a foe', async () => {
    const { DAY_LENGTH } = await import('../src/engine/sim');
    const id = await deerCell();
    const sim = game(id, 160, 140);
    const deer = sim.rs.actors.find((a) => a.ref === 'deer')!;
    expect(deer).toBeTruthy();
    expect(combat.hostile(sim, deer)).toBe(false);
    sim.rs.actors = [deer];
    // With nothing but a deer about, the place is quiet, and a hearth-ember will work.
    const { test } = await import('../src/engine/rules');
    expect(test(sim, { quiet: true })).toBe(true);
    sim.state.tick = Math.round(DAY_LENGTH * 0.7);
    sim.enterRoom(id, 160, 140);
    expect(sim.rs.actors.some((a) => a.ref === 'deer')).toBe(false);
  });

  it('bolts from anyone who walks up, but falls to an arrow from a distance', async () => {
    const id = await deerCell();
    let sim = game(id, 160, 140);
    let deer = sim.rs.actors.find((a) => a.ref === 'deer')!;
    sim.rs.actors = [deer];
    sim.p.x = deer.x > 160 ? deer.x - 90 : deer.x + 90;
    sim.p.y = deer.y;
    // Walking up on it: a deer minds somebody walking a good deal more than somebody standing still.
    const toward = deer.x > sim.p.x ? 1 : -1;
    for (let i = 0; i < 30; i++) sim.step([{ t: 'move', dx: toward, dy: 0 }]);
    sim.step([{ t: 'move', dx: 0, dy: 0 }]);
    for (let i = 0; i < 200 && !deer.ai.gone; i++) sim.step();
    expect(deer.ai.gone).toBeTruthy();
    expect(sim.p.inv.venison).toBeUndefined();

    sim = game(id, 160, 140);
    deer = sim.rs.actors.find((a) => a.ref === 'deer')!;
    sim.rs.actors = [deer];
    sim.give('bow');
    type(sim, 'equip bow');
    sim.p.x = deer.x > 160 ? deer.x - 110 : deer.x + 110;
    sim.p.y = deer.y;
    sim.p.dir = deer.x > sim.p.x ? 'right' : 'left';
    sim.step([{ t: 'attack' }]);
    for (let i = 0; i < 60 && !sim.p.inv.venison; i++) sim.step();
    expect(sim.p.inv.venison).toBe(1);
    sim.p.hp = 10;
    type(sim, 'eat venison');
    expect(sim.p.hp).toBeGreaterThan(25);
  });
});

describe('a Thane at home', () => {
  it('has a bed by the hearth he lit, and neighbours who have noticed', () => {
    const sim = game('hall', 160, 120);
    sim.p.hp = 3;
    expect(type(sim, 'sleep')[0]).toContain('Lie down in this hall and you would not get up');
    expect(sim.p.hp).toBeLessThan(4);
    // (The only bed there is Tova's.)
    expect(type(sim, 'look at the bed')[0]).toContain('girl of about seven');
    sim.state.flags['hearth.lit'] = true;
    sim.enterRoom('hall', 160, 120);
    expect(type(sim, 'look at the bed')[0]).toContain("A bed made up for you beside the Elder's hearth");
    // (The first night in it is told where the first part of the story ends, at the door.)
    // A night in it mends you, and you wake in the morning.
    sim.p.hp = 3;
    sim.state.tick += 6000;
    expect(sim.daylight()).toBe(0);
    expect(type(sim, 'sleep')[0]).toContain('somebody small is already awake');
    expect(sim.p.hp).toBe(sim.p.maxHp);
    expect(sim.daylight()).toBe(1);
    stand(sim, 'tova');
    expect(type(sim, 'talk to tova')[0]).toContain("you're Biscuit");
    expect(type(sim, 'talk to tova')[0]).toContain("You're Door");
    // And after the thaw the neighbours have something new to say.
    sim.state.flags['thaw.home'] = true;
    sim.state.flags['quest:stores'] = 2;
    sim.enterRoom('farm', 160, 146);
    stand(sim, 'gorm', 8);
    expect(type(sim, 'talk to gorm')[0]).toContain('gone soft');
  });

  it('is offered the way home on a touch screen, when there is one', () => {
    const shell = new Shell(content, memoryStore(), false, behaviours);
    shell.modals = [];
    shell.sim.give('ember');
    shell.sim.enterRoom('wild_3_1', 160, 140);
    shell.sim.rs.actors = [];
    expect(shell.suggest().map((s) => s.line)).toContain('use ember');
    shell.sim.enterRoom('village', 160, 150);
    expect(shell.suggest().map((s) => s.line)).not.toContain('use ember');
  });
});

describe('places with names of their own', () => {
  it('has a bell in thin ice that kills the careless and rewards the patient', () => {
    let sim = game('bellmere', 160, 158);
    sim.rs.actors = [];
    let died = '';
    sim.step([{ t: 'move', dx: 0, dy: -1 }]);
    for (let i = 0; i < 30 && !died; i++) {
      sim.step();
      for (const e of sim.drain()) if (e.t === 'died') died = e.text;
    }
    expect(died).toContain('the ice speaks');

    sim = game('bellmere', 160, 158);
    sim.rs.actors = [];
    sim.teach('word:iska');
    expect(type(sim, 'ring the bell')[0]).toContain('It is thin all round the bell');
    type(sim, 'iska');
    walk(sim, 0, -1, 14);
    expect(sim.p.dead).toBe(false);
    expect(type(sim, 'read the bell')[0]).toContain('I WAS NOT ANSWERED');
    const mana = sim.p.maxMp;
    expect(type(sim, 'hit the bell').join(' ')).toContain('one note');
    expect(sim.p.maxMp).toBe(mana + 10);
    expect(type(sim, 'ring bell')[0]).toContain('said what it had to say');
  });

  it('has a tree it is unwise to climb', () => {
    const sim = game('hangtree', 160, 160);
    sim.drain();
    sim.step([{ t: 'say', line: 'climb the tree' }]);
    expect(sim.p.dead).toBe(true);
  });

  it('is told of by the people of the steadings, and marked on the map', async () => {
    const { homes } = await import('../src/engine/frontier');
    const at = homes(content).runa;
    const sim = game(`wild_${at[0]}_${at[1]}`, 160, 140);
    const runa = sim.rs.actors.find((a) => a.ref === 'runa')!;
    sim.p.x = runa.x + 8;
    sim.p.y = runa.y;
    type(sim, 'talk to runa');
    const said = type(sim, 'ask runa about news').join(' ');
    expect(said).toMatch(/bell|dead oak|gate|stone/);
    expect(Object.keys(sim.state.flags).some((k) => k.startsWith('goal.'))).toBe(true);
  });
});

describe('vaults that differ', () => {
  it('come with guards up, or guards that wake with the hoard, and some with a flagstone to regret', async () => {
    const { kindAt, roomOf } = await import('../src/engine/frontier');
    let guarded = 0;
    let ambush = '';
    let trapped = '';
    for (let y = -12; y <= 12; y++)
      for (let x = -12; x <= 12; x++) {
        if (kindAt(content, x, y) !== 'ruin') continue;
        const v = roomOf(content, `crypt_${x}_${y}`);
        if (!v) continue;
        if (v.spawns!.length) guarded++;
        else if (!ambush) ambush = v.id;
        if (v.zones?.length && !trapped) trapped = v.id;
      }
    expect(guarded).toBeGreaterThan(3);
    expect(ambush).not.toBe('');
    expect(trapped).not.toBe('');

    // The quiet kind: nothing stirs until the treasure is lifted.
    let sim = game(ambush, 60, 126);
    sim.state.flags.light = 1e9;
    expect(sim.rs.actors.filter((a) => a.kind === 'enemy').length).toBe(0);
    const hoard = sim.room.things!.find((t) => t.id === 'hoard')!;
    sim.p.x = hoard.x - 20;
    sim.p.y = hoard.y;
    expect(type(sim, 'take treasure').join(' ')).toContain('The lids are moving');
    expect(sim.rs.actors.filter((a) => a.kind === 'enemy').length).toBeGreaterThan(0);

    // The other kind: a stone that gives.
    sim = game(trapped, 60, 126);
    sim.rs.actors = [];
    const plate = sim.room.zones![0];
    sim.p.x = plate.x0 - 6;
    sim.p.y = (plate.y0 + plate.y1) >> 1;
    const hp = sim.p.hp;
    walk(sim, 1, 0, 8);
    expect(sim.p.hp).toBeLessThan(hp);
    const after = sim.p.hp;
    walk(sim, -1, 0, 10);
    walk(sim, 1, 0, 10);
    expect(sim.p.hp).toBeGreaterThanOrEqual(after);
  });
});

describe('finding the way', () => {
  it('lets the map be looked about with the arrow keys', () => {
    const shell = new Shell(content, memoryStore(), false, behaviours);
    shell.modals = [];
    shell.submit('map');
    shell.tick();
    const m = shell.modal;
    if (m?.k !== 'map') throw new Error('expected the map');
    shell.keyDown('ArrowUp');
    shell.keyDown('ArrowRight');
    expect([m.dx, m.dy]).toEqual([1, -1]);
    // No further than a step beyond the country known so far: from the ford, one place each way.
    for (let i = 0; i < 20; i++) shell.keyDown('ArrowLeft');
    expect(m.dx).toBe(-2);
    shell.keyDown('Escape');
    expect(shell.modal).toBeUndefined();
  });

  it('gives generated places names varied enough to tell apart', async () => {
    const { roomOf } = await import('../src/engine/frontier');
    const names = new Map<string, number>();
    let cells = 0;
    for (let y = -4; y <= 4; y++)
      for (let x = -4; x <= 4; x++) {
        const def = roomOf(content, `wild_${x}_${y}`);
        if (!def) continue;
        cells++;
        names.set(def.name, (names.get(def.name) ?? 0) + 1);
      }
    // Nearly every place within four screens of home has a name to itself.
    expect(names.size).toBeGreaterThan(cells * 0.85);
  });
});

describe('arriving', () => {
  it('never leaves the player in a pocket cut off from the rest of a room, wherever they walk in', async () => {
    const { roomOf } = await import('../src/engine/frontier');
    const { mainGround } = await import('../src/engine/walk');
    const sim = game();
    let tried = 0;
    for (let cy = -7; cy <= 7; cy++)
      for (let cx = -7; cx <= 7; cx++) {
        const id = `wild_${cx}_${cy}`;
        if (!roomOf(content, id)) continue;
        const sc = sim.scene(id);
        const ground = mainGround(sc);
        // Every height at which the west and east edges can be crossed, and a sweep of the north and south.
        const spots: [number, number][] = [];
        for (let y = sc.walkTop + 2; y < 166; y += 3) spots.push([7, y], [312, y]);
        for (let x = 10; x < 312; x += 12) spots.push([x, sc.walkTop + 2], [x, 164]);
        for (const [x, y] of spots) {
          sim.enterRoom(id, x, y);
          tried++;
          if (!ground[Math.round(sim.p.y) * 320 + Math.round(sim.p.x)]) throw new Error(`${id}: arriving at ${x},${y} puts the player at ${sim.p.x},${sim.p.y}, which is cut off`);
          // And from there, at least one step can be taken that is not straight back out.
          const { x: px, y: py } = sim.p;
          const open = [[2, 0], [-2, 0], [0, 1], [0, -1]].some(([dx, dy]) => ground[(py + dy) * 320 + px + dx]);
          if (!open) throw new Error(`${id}: arriving at ${x},${y} leaves the player unable to move at ${px},${py}`);
        }
      }
    expect(tried).toBeGreaterThan(10000);
  }, 120_000);
});

describe('nobody stuck in the furniture', () => {
  it('puts every creature in every room on ground it can walk on, however it got there', async () => {
    const { roomOf } = await import('../src/engine/frontier');
    const { mainGround } = await import('../src/engine/walk');
    const sim = game();
    sim.state.flags.light = 1e9;
    const ids = [...Object.keys(content.rooms)];
    // Seven screens out each way: far enough to take in the first wall and the passes through it.
    for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) if (roomOf(content, `wild_${x}_${y}`)) ids.push(`wild_${x}_${y}`);
    let seen = 0;
    for (const night of [false, true]) {
      sim.state.tick = night ? 6720 : 100;
      for (const id of ids) {
        sim.enterRoom(id, 160, 140);
        const ground = mainGround(sim.scene());
        for (const a of sim.rs.actors) {
          if (a.kind !== 'enemy') continue;
          seen++;
          if (!ground[Math.round(a.y) * 320 + Math.round(a.x)]) throw new Error(`${id}: ${a.ref} at ${a.x},${a.y} is inside something`);
        }
      }
    }
    // (Nothing lives along the foot of the first wall, so fewer than there were.)
    expect(seen).toBeGreaterThan(300);
  }, 120_000);

  // GAME: the Elder's hall changes round whoever lights its hearth, and can shut them into the
  // furniture for good. Between Marta stopping and the spark, making for the door turns the player
  // round and sets them down at (120, 126) (src/game/data/rooms/inside.ts, the first `zone: 'leaving'`
  // rule: `{ goto: 'hall', x: 120, y: 126 }`). Strike the flint from there, which needs no walking,
  // and the lit hall draws Tova's bed at (118, 127) (`hall.scene.when`, `if: [LIT]`), on top of them.
  // They cannot take a step in any direction, cannot reach the door where the night ends, and have
  // no coal yet to leave by: the game cannot be played on from there. Either the turning-round wants
  // another spot, or the sim wants to settle the player when a room's picture changes under them.
  it('never shuts the Thane into furniture that arrives where they are standing', () => {
    const sim = game('hall', 160, 130);
    Object.assign(sim.state.flags, { 'marta.met': true, 'quest:hearth': 3, 'hall.laid': true });
    sim.teach('word:iska');
    for (const item of ['flint', 'bottle']) sim.give(item);
    stand(sim, 'marta', -12);
    type(sim, 'give flint to elder');
    expect(sim.state.flags['marta.stopped']).toBe(true);
    // Make for the door, and be turned round.
    [sim.p.x, sim.p.y] = [60, 125];
    walk(sim, 0, -1, 20);
    expect(sim.state.room).toBe('hall');
    type(sim, 'strike the flint');
    expect(sim.state.flags['hearth.lit']).toBe(true);
    const ground = mainGround(sim.scene());
    expect(ground[Math.round(sim.p.y) * 320 + Math.round(sim.p.x)], `standing at ${sim.p.x},${sim.p.y} in the lit hall`).toBe(1);
    const { x, y } = sim.p;
    walk(sim, 1, 0, 10);
    walk(sim, 0, 1, 10);
    expect([sim.p.x, sim.p.y]).not.toEqual([x, y]);
  });

  it('sets the player down on real ground at every edge and door of every hand-made room', async () => {
    const { roomOf } = await import('../src/engine/frontier');
    const { mainGround } = await import('../src/engine/walk');
    const sim = game();
    for (const id of Object.keys(content.rooms)) {
      const def = roomOf(content, id)!;
      const sc = sim.scene(id);
      const ground = mainGround(sc);
      const spots: [number, number][] = [];
      if (def.exits?.w) for (let y = sc.walkTop + 2; y < 166; y += 3) spots.push([312, y]);
      if (def.exits?.e) for (let y = sc.walkTop + 2; y < 166; y += 3) spots.push([7, y]);
      if (def.exits?.n || def.exits?.s) for (let x = 10; x < 312; x += 8) spots.push([x, sc.walkTop + 2], [x, 164]);
      for (const other of Object.values(content.rooms)) for (const d of other.doors ?? []) if (d.to === id) spots.push([d.x, d.y]);
      for (const [x, y] of spots) {
        sim.enterRoom(id, x, y);
        if (!ground[Math.round(sim.p.y) * 320 + Math.round(sim.p.x)]) throw new Error(`${id}: arriving at ${x},${y} puts the player at ${sim.p.x},${sim.p.y}`);
      }
    }
  });
});

describe('the fourth word', () => {
  it('can be waited for, under the capstone, as the place says', () => {
    const sim = game('dolmen', 160, 136);
    expect(sim.daylight()).toBe(1);
    expect(thought(sim)).toContain('wait until night');
    expect(type(sim, 'wait until night').join(' ')).toContain('something has begun to glow');
    expect(sim.daylight()).toBeLessThan(0.35);
    expect(type(sim, 'look')[0]).toContain('a rune has lit');
    // Once it is dark, waiting does not skip a night and a day.
    const now = sim.state.tick;
    expect(type(sim, 'wait')[0]).toContain('worn where they sat');
    expect(sim.state.tick - now).toBeLessThan(10);
    expect(type(sim, 'read rune').join(' ')).toContain('The word is SOL');
  });

  it('passes time anywhere, when nothing is about', () => {
    const sim = game('village');
    const now = sim.state.tick;
    type(sim, 'wait');
    expect(sim.state.tick - now).toBeGreaterThan(300);
  });

  it('is only to be read after dark', async () => {
    const { DAY_LENGTH } = await import('../src/engine/sim');
    const sim = game('dolmen', 160, 136);
    expect(type(sim, 'read rune')[0]).toContain('Bare rock');
    expect(type(sim, 'look at the rune')[0]).toContain('WHEN THE SUN IS GONE');
    expect(sim.p.words).not.toContain('word:sol');
    const byDay = sim.sceneKey();
    sim.state.tick = Math.round(DAY_LENGTH * 0.7);
    expect(type(sim, 'look')[0]).toContain('a rune has lit');
    expect(type(sim, 'look at the rune')[0]).toContain('A rune, alight');
    const byNight = sim.sceneKey();
    expect(byNight).not.toBe(byDay);
    expect(type(sim, 'read rune').join(' ')).toContain('The word is SOL');
    expect(sim.p.words).toContain('word:sol');
    // Reading it is what the Thane was sent south for, and the gate in the north is where it is wanted.
    expect(sim.state.flags['quest:north']).toBe(3);
    expect(sim.state.flags['goal.gate']).toBe('northgate');
    // Once read it burns on, whether the sun is up or not.
    sim.state.tick = 100;
    expect(sim.sceneKey()).toBe(byNight);
    expect(type(sim, 'read rune')[0]).toContain('It has given you what it had');
  });

  it('strikes the dead, spares the living, and lights the dark', () => {
    const sim = game(nearestVault().vault, 160, 130);
    sim.teach('word:sol');
    expect(sim.isDark()).toBe(true);
    const wight = sim.rs.actors.find((a) => a.ref === 'wight')!;
    wight.x = sim.p.x + 30;
    wight.y = sim.p.y;
    const hp = wight.hp;
    sim.spawn('wolf', sim.p.x - 30, sim.p.y);
    const wolf = sim.rs.actors[sim.rs.actors.length - 1];
    const wolfHp = wolf.hp;
    type(sim, 'sol');
    expect(wight.hp).toBeLessThan(hp - 15);
    expect(wight.ai.stun).toBeGreaterThan(10);
    expect(wolf.hp).toBe(wolfHp);
    expect(sim.isDark()).toBe(false);
  });
});

describe('shrines of different kinds', () => {
  it('give one of three boons, the same shrine always the same one, and might makes blows land harder', async () => {
    const { kindAt } = await import('../src/engine/frontier');
    const boons = new Set<string>();
    for (let y = -12; y <= 12 && boons.size < 3; y++)
      for (let x = -12; x <= 12 && boons.size < 3; x++) {
        if (kindAt(content, x, y) !== 'shrine') continue;
        const sim = game(`wild_${x}_${y}`, 160, 140);
        const shrine = sim.room.things!.find((t) => t.id === 'shrine')!;
        sim.p.x = shrine.x;
        sim.p.y = shrine.y + 6;
        type(sim, 'pray');
        for (const k of ['ward', 'might', 'light']) if (Number(sim.state.flags[k] ?? 0) > sim.state.tick) boons.add(k);
        if (sim.state.flags.might) expect(combat.edge(sim)).toBeCloseTo(1.25);
      }
    expect([...boons].sort()).toEqual(['light', 'might', 'ward']);
  });
});

describe('fighting from the keyboard', () => {
  it('parries when Shift goes down as the warning shows, all the way through the key handling', () => {
    const shell = new Shell(content, memoryStore(), false, behaviours);
    // (With fights set not to wait.)
    shell.settings.waits = false;
    shell.modals = [];
    const sim = shell.sim;
    sim.enterRoom('camp', 200, 150);
    const foe = sim.rs.actors.find((a) => a.id === 'bandit1')!;
    // The big man below the pinewood keeps to his fire; here he is let off it, to come and fight,
    // already past the moment's grace anything has when the player has just walked in.
    foe.ai.post = 0;
    foe.ai.calm = 0;
    sim.rs.actors = [foe];
    foe.x = sim.p.x + 16;
    foe.y = sim.p.y;
    shell.keyDown('ArrowRight');
    shell.tick();
    shell.keyUp('ArrowRight');
    shell.modals = [];
    let parried = false;
    for (let i = 0; i < 80 && !parried; i++) {
      // A quick cut, which a guard turns.
      if (!(foe.ai.atk > 0)) foe.ai.plan = 0;
      // The moment a player would see the "!" and react.
      if (foe.ai.wind > 0 && !sim.p.blocking) shell.keyDown('Shift');
      shell.tick();
      shell.modals = [];
      parried = (foe.ai.stun ?? 0) > 10;
    }
    expect(parried).toBe(true);
    expect(sim.p.hp).toBe(40);
    shell.keyUp('Shift');
    shell.tick();
    expect(sim.p.blocking).toBe(false);
    // And the opening is real: a swing now lands.
    const hp = foe.hp;
    shell.keyDown('Control');
    for (let i = 0; i < 8; i++) shell.tick();
    expect(foe.hp).toBeLessThan(hp);
  });
});

describe('fair warning', () => {
  it('says so when a creature has grown tougher than its kind', () => {
    const sim = game('farm', 100, 150);
    sim.spawn('wolf', 140, 150);
    expect(type(sim, 'look at the wolf')[0]).not.toContain('bigger than any of its kind');
    sim.rs.actors = sim.rs.actors.filter((a) => a.kind !== 'enemy');
    sim.spawn('wolf', 140, 150, 2);
    expect(type(sim, 'look at the wolf')[0]).toContain('bigger than any of its kind');
    sim.rs.actors = sim.rs.actors.filter((a) => a.kind !== 'enemy');
    sim.spawn('wolf', 140, 150, 10);
    expect(type(sim, 'look at the wolf')[0]).toContain('never seen one like it');
  });
});

describe('thinking it over', () => {
  it('mentions what is within reach, as things that could be typed', () => {
    const sim = game('village', 172, 126);
    const said = type(sim, 'think')[0];
    expect(said).toContain('Within reach, you could:');
    expect(said).toContain('TAKE HATCHET');
    sim.enterRoom('ford', 160, 160);
    expect(type(sim, 'think')[0]).not.toContain('Within reach');
  });
});

describe('marks on the map', () => {
  it('drops the mark from a place that was only pointed out, once it has been found', async () => {
    const { chart } = await import('../src/engine/frontier');
    const sim = game();
    sim.state.flags['goal.bellmere'] = 'bellmere';
    expect(chart(content, sim.state.flags, sim.state.room).some((c) => c.goal)).toBe(true);
    sim.drain();
    sim.enterRoom('bellmere', 60, 156);
    expect(sim.drain().some((e) => e.t === 'note' && e.text.includes('the place marked on your map'))).toBe(true);
    expect(chart(content, sim.state.flags, sim.state.room).some((c) => c.goal)).toBe(false);
    // A task's mark stays until the task is done.
    sim.state.flags['goal.gate'] = 'northgate';
    sim.enterRoom('northgate', 160, 150);
    expect(sim.state.flags['goal.gate']).toBe('northgate');
  });
});

describe('doing things out of order', () => {
  it('lets a Thane go north who was never sent, and has everybody take it from there', async () => {
    const { DAY_LENGTH } = await import('../src/engine/sim');
    // Thane, with the hearth lit, who walked south and found the Giant's Table without a word from Marta or Fenn.
    const sim = thane('dolmen', 160, 136);
    for (const w of ['veth', 'iska']) sim.teach(`word:${w}`);
    sim.state.tick = Math.round(DAY_LENGTH * 0.7);
    expect(sim.state.flags['quest:north'] ?? 0).toBe(0);
    type(sim, 'read rune');
    expect(sim.state.flags['quest:north']).toBe(3);
    expect(type(sim, 'think')[0]).toContain("You have the sun's name. The gate is north");
    // Fenn knows what they are carrying, and does not set a sum that has been done already.
    sim.state.tick = 100;
    sim.enterRoom('tarn', 220, 150);
    stand(sim, 'fenn');
    expect(type(sim, 'talk to fenn')[0]).toContain('like a man carrying a full cup');
    // Marta does not send them to ask why, and the task does not start over.
    sim.enterRoom('hall', 200, 124);
    stand(sim, 'marta', -10);
    expect(type(sim, 'talk to elder').join(' ')).not.toContain("He'll be half right");
    expect(sim.state.flags['quest:north']).toBe(3);
    // Nor does the gate, or the stone beyond it: each moves the story on from wherever it stood.
    sim.enterRoom('northgate', 160, 150);
    sim.p.cd = {};
    type(sim, 'sol');
    expect(sim.state.flags['quest:north']).toBe(4);
    const unsent = game('oldroad', 214, 140);
    unsent.teach('word:orun');
    type(unsent, 'orun');
    expect(unsent.state.flags['quest:north']).toBe(5);
    expect(type(unsent, 'journal')).toEqual([]);
  });

  it('does not let the winter be ended round a hearth that is still cold: the gate stands aside only for the ring', () => {
    // A stranger with every word and no ring: the sun's name turns the guards, and they turn back.
    const sim = game();
    for (const w of ['veth', 'iska', 'orun', 'sol']) sim.teach(`word:${w}`);
    sim.enterRoom('northgate', 160, 150);
    sim.drain();
    expect(sim.p.inv.ring).toBeUndefined();
    const said = type(sim, 'sol').join(' ');
    expect(said).toContain('they turn them back');
    expect(said).toContain('There is nothing on it');
    expect(sim.state.flags['gate.open']).toBeUndefined();
    expect(sim.rs.actors.filter((a) => a.ref === 'gateguard').length).toBe(4);
    // And nobody walks through them.
    [sim.p.x, sim.p.y] = [160, sim.scene().walkTop + 6];
    walk(sim, 0, -1, 40);
    expect(sim.state.room).toBe('northgate');
    // Nor is there any other way to what lies beyond: each place north of the gate opens only onto the next.
    const north = ['oldroad', 'windend', 'hanging', 'hollow', 'farroad', 'fartown'];
    for (const id of north) expect(Object.values(roomOf(content, id)!.exits ?? {}).every((to) => to === 'northgate' || north.includes(to)), id).toBe(true);
    for (const room of Object.values(content.rooms)) if (room.id !== 'northgate' && !north.includes(room.id)) expect(Object.values(room.exits ?? {}).some((to) => north.includes(to)), room.id).toBe(false);
    // The same word from somebody wearing the ring, and they go.
    sim.give('ring');
    sim.p.cd = {};
    expect(type(sim, 'sol').join(' ')).toContain('comes the same word back: all of it');
    expect(sim.state.flags['gate.open']).toBe(true);
    expect(sim.rs.actors.filter((a) => a.ref === 'gateguard').length).toBe(0);
  });

  it('keeps the Greyback out of his lair until somebody has cause to hunt him, and after he is dead', async () => {
    const { lair } = await import('../src/engine/frontier');
    const at = lair(content, 'greyback')!;
    const id = `wild_${at[0]}_${at[1]}`;
    const sim = game(id, 160, 150);
    expect(sim.rs.actors.some((a) => a.ref === 'greyback')).toBe(false);
    sim.state.flags['quest:greyback'] = 1;
    sim.enterRoom(id, 160, 150);
    const bear = sim.rs.actors.find((a) => a.ref === 'greyback')!;
    combat.hitEnemy(sim, bear, 99999, 'blade');
    sim.enterRoom(id, 160, 150);
    expect(sim.rs.actors.some((a) => a.ref === 'greyback')).toBe(false);
  });
});

describe('night music', () => {
  it('plays out of doors after dark, but not indoors, and not over a fight', async () => {
    const { DAY_LENGTH } = await import('../src/engine/sim');
    const shell = new Shell(content, memoryStore(), false, behaviours);
    shell.modals = [];
    shell.sim.enterRoom('village', 160, 150);
    expect(shell.musicCue()).toBe('village');
    shell.sim.state.tick = Math.round(DAY_LENGTH * 0.7);
    expect(shell.musicCue()).toBe('night');
    shell.sim.enterRoom('inn', 160, 130);
    expect(shell.musicCue()).toBe('hearth');
    shell.sim.enterRoom('pinewood', 200, 132);
    shell.sim.rs.actors.find((a) => a.kind === 'enemy')!.x = 230;
    expect(shell.musicCue()).toBe('battle');
  });
});

describe('a great foe', () => {
  // The story has no foe of the boss kind any more, but the engine still knows the kind: one is
  // made up here, so that what the engine does for it stays tested.
  const withJarl = (): typeof content => {
    const grown = structuredClone(content);
    grown.enemies.jarl = { ...structuredClone(content.enemies.chief), id: 'jarl', name: 'reaver jarl', ai: 'boss', hp: 200 };
    return grown;
  };

  it('has music of its own, which takes over from the battle tune while it is in the fight', () => {
    const shell = new Shell(withJarl(), memoryStore(), false, behaviours);
    shell.modals = [];
    shell.sim.enterRoom('farm', 100, 150);
    expect(shell.musicCue()).toBe('valley');
    shell.sim.spawn('jarl', 130, 150);
    expect(shell.musicCue()).toBe('doom');
    shell.sim.rs.actors = [];
    shell.uiTick += 100;
    expect(shell.musicCue()).toBe('valley');
    // An ordinary fight still gets the ordinary tune.
    shell.sim.spawn('wolf', 130, 150);
    expect(shell.musicCue()).toBe('battle');
  });

  it('tells the game when it is a third beaten, and two thirds, once each', () => {
    const stages: number[] = [];
    const sim = new Sim(withJarl(), { behaviours: { ...behaviours, bossPhase: (_, stage) => void stages.push(Number(stage)) } });
    sim.enterRoom('farm', 100, 150);
    sim.spawn('jarl', 200, 150);
    const jarl = sim.rs.actors[sim.rs.actors.length - 1];
    const full = jarl.ai.max ?? jarl.hp;
    sim.step();
    expect(stages).toEqual([]);
    jarl.hp = Math.floor(full * 0.6);
    for (let i = 0; i < 3; i++) sim.step();
    expect(stages).toEqual([1]);
    jarl.hp = Math.floor(full * 0.3);
    for (let i = 0; i < 3; i++) sim.step();
    expect(stages).toEqual([1, 2]);
  });
});

describe('lettering', () => {
  // GAME: src/game/data/rooms/inside.ts, the hall's STRIKE rule for a fire laid while Marta is still
  // holding the child (`{ set: 'hall.tried' }`): Marta's line is `"It won't take," says Marta, "while
  // I—" and does not finish.` The font (src/engine/font.ts) has no glyph for the long dash, and draws
  // what it cannot draw as a question mark: on screen she says "while I?". It is the one place in
  // the game's text that uses the character; the line wants a mark the font has (or the font the dash).
  it('can draw every character the game ever shows', async () => {
    const { hasGlyph } = await import('../src/engine/font');
    const { roomOf } = await import('../src/engine/frontier');
    const missing = new Map<string, string>();
    const visit = (v: unknown, where: string): void => {
      if (typeof v === 'string') {
        for (const ch of tellings(v).join('')) if (ch !== '\n' && !hasGlyph(ch) && !missing.has(ch)) missing.set(ch, `${where}: ${v.slice(0, 40)}`);
      } else if (Array.isArray(v)) v.forEach((x) => visit(x, where));
      else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (k !== 'notes' && k !== 'scene') visit(x, where);
    };
    visit({ ...content, music: undefined, vocab: undefined }, 'content');
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) visit(roomOf(content, `wild_${x}_${y}`), `wild_${x}_${y}`);
    expect([...missing]).toEqual([]);
  });
});

describe('gentle fights', () => {
  it('is a setting that softens every blow and is saved with the game', () => {
    const store = memoryStore();
    const shell = new Shell(content, store, false, behaviours);
    shell.modals = [];
    shell.tick();
    hurtPlayer(shell.sim, 10, shell.sim.p.x + 10, shell.sim.p.y, 'x');
    const fair = 40 - shell.sim.p.hp;
    shell.keyDown('Escape');
    const menu = shell.modal;
    if (menu?.k !== 'list') throw new Error('expected the menu');
    menu.sel = menu.items.indexOf('Settings');
    shell.keyDown('Enter');
    const settings = shell.modal;
    if (settings?.k !== 'list') throw new Error('expected the settings');
    settings.sel = settings.items.indexOf('Fights and cold: fair');
    expect(settings.sel).toBeGreaterThan(0);
    shell.keyDown('Enter');
    expect(shell.modal?.k === 'list' && shell.modal.items).toContain('Fights and cold: gentle');
    shell.modals = [];
    shell.tick();
    shell.sim.p.hp = 40;
    shell.sim.p.hurtT = 0;
    hurtPlayer(shell.sim, 10, shell.sim.p.x + 10, shell.sim.p.y, 'x');
    expect(40 - shell.sim.p.hp).toBeCloseTo((fair / FAIR.taken) * GENTLE.taken, 5);
    shell.save('Slot 1', true);
    expect(JSON.parse(store.get('thanes-quest:save:Slot 1')!).state.flags.gentle).toBe(true);
  });
});

describe('a room from anywhere', () => {
  it('is accepted or rejected on its own, as plain data', async () => {
    const { roomOf } = await import('../src/engine/frontier');
    // What a room is, in full: it survives being turned to text and back.
    const room = JSON.parse(JSON.stringify(roomOf(content, 'wild_3_1')));
    expect(validate(content, room)).toEqual([]);
    room.scene.props.push({ t: 'gazebo', x: 10, y: 10 });
    room.things.push({ id: 'ghost', nouns: ['phantasm'], x: 160, y: 20, look: 'x' });
    room.spawns.push({ id: 'x', kind: 'dragon', x: 1, y: 1 });
    room.rules.push({ on: 'defenestrate chest', do: [{ give: 'unobtainium' }] });
    const errs = validate(content, room).join('\n');
    expect(errs).toContain('unknown prop "gazebo"');
    expect(errs).toContain('"phantasm" is not in the vocabulary');
    expect(errs).toContain('unknown enemy "dragon"');
    expect(errs).toContain('verb "defenestrate" is not in the vocabulary');
    expect(errs).toContain('unknown item "unobtainium"');
    expect(errs).toContain('thing "ghost" cannot be reached');
  });
});

describe('the white hart', () => {
  it('is out there, rarely and far from home, and worth the arrows', async () => {
    const { roomOf } = await import('../src/engine/frontier');
    let near = 0;
    let far = 0;
    for (let y = -10; y <= 10; y++)
      for (let x = -10; x <= 10; x++) {
        const n = (roomOf(content, `wild_${x}_${y}`)?.spawns ?? []).filter((s) => s.kind === 'whitehart').length;
        if (Math.max(Math.abs(x), Math.abs(y)) < 4) near += n;
        else far += n;
      }
    expect(near).toBe(0);
    expect(far).toBeGreaterThan(1);
    expect(far).toBeLessThan(30);
    const sim = game('farm', 100, 150);
    sim.spawn('whitehart', 200, 150);
    const hart = sim.rs.actors[sim.rs.actors.length - 1];
    expect(combat.hostile(sim, hart)).toBe(false);
    combat.hitEnemy(sim, hart, 99, 'archery');
    expect(sim.p.trinket).toBe('antlers');
    expect(sim.p.inv.venison).toBe(2);
  }, 120_000);
});

describe('giving things to people who could use them', () => {
  const beside = (sim: Sim, who: string): void => {
    const a = sim.rs.actors.find((k) => k.ref === who)!;
    sim.p.x = a.x + 8;
    sim.p.y = a.y;
  };

  it('mends the hunter, who repays it in teaching', () => {
    // Toke is back in his wood once the fires are lit.
    const sim = thane('pinewood', 276, 144);
    sim.rs.actors = sim.rs.actors.filter((a) => a.kind === 'npc');
    beside(sim, 'toke');
    sim.give('potion', 2);
    const archery = sim.p.skills.archery.lv;
    expect(type(sim, 'give the draught to toke')[0]).toContain('draw with your back');
    expect(sim.p.skills.archery.lv).toBeGreaterThan(archery + 2);
    expect(sim.p.inv.potion).toBe(1);
    // Once is enough: after that a draught offered is just a draught kept.
    expect(type(sim, 'give potion to toke')[0]).not.toContain('draw with your back');
    expect(sim.p.inv.potion).toBe(1);
  });

  it('mends the hunter at the inn too, while the fires are out: he will not ask, but he will take it', () => {
    const sim = game('inn', 160, 140);
    beside(sim, 'toke');
    sim.give('potion');
    expect(type(sim, 'ask toke about draught')[0]).toContain("I'll not ask anybody for it");
    expect(type(sim, 'give potion to toke')[0]).toContain('draw with your back');
    expect(type(sim, 'look at toke')[0]).toContain('watching the door');
    expect(type(sim, 'ask toke about draught')[0]).toContain("I'd not have asked for it");
  });

  it('gets mittens for a pelt, silver for a rug, and a surprise from a ewe', () => {
    let sim = game('village', 236, 156);
    beside(sim, 'sigga');
    sim.give('pelt');
    const sp = sim.p.maxSp;
    expect(type(sim, 'give pelt to sigga')[0]).toContain('mittens');
    expect(sim.p.maxSp).toBe(sp + 8);

    // Marta has no eyes for a rug while she is holding the child; afterward she has.
    sim = game('hall', 200, 124);
    sim.give('bearskin');
    expect(type(sim, 'give the bearskin to the elder')[0]).not.toContain('Twenty silver');
    expect(sim.p.inv.bearskin).toBe(1);
    sim = thane('hall', 200, 124);
    sim.give('bearskin');
    expect(type(sim, 'give the bearskin to the elder')[0]).toContain('Twenty silver');
    expect(sim.p.gold).toBe(20);
    expect(sim.p.inv.bearskin).toBeUndefined();

    sim = game('farm', 100, 146);
    sim.give('herb');
    expect(type(sim, 'give frostcaps to the sheep')[0]).toContain('six silver');
    expect(sim.p.gold).toBe(6);
    expect(sim.p.inv.herb).toBeUndefined();
  });
});

describe('spare things', () => {
  it('lets one worn thing be taken off by name, and a spare trinket be sold to the smith', () => {
    const sim = game('village', 124, 156);
    const odd = sim.rs.actors.find((a) => a.ref === 'odd')!;
    sim.p.x = odd.x + 8;
    sim.p.y = odd.y;
    sim.give('sword');
    sim.give('torc');
    expect(type(sim, 'sell torc')[0]).toContain('Take it off first');
    sim.give('token');
    expect(type(sim, 'sell trinket')[0]).toContain('Twelve silver');
    expect(sim.p.inv.token).toBeUndefined();
    expect(sim.p.trinket).toBe('torc');
    expect(type(sim, 'take off the torc')[0]).toBe('You take off the iron torc.');
    expect(sim.p.trinket).toBeNull();
    expect(sim.p.weapon).toBe('sword');
    type(sim, 'sell torc');
    expect(sim.p.gold).toBe(24);
  });
});

describe('the word of uncovering, tried everywhere', () => {
  it('has something to show in every outdoor screen of the valley, and in every hand-made place beyond it', () => {
    const outdoors = Object.values(content.rooms).filter((r) => r.scene.kind === 'outdoor' && Math.max(...content.frontier!.grid[r.id].map(Math.abs)) <= content.frontier!.valley!.reach);
    expect(outdoors.length).toBe(8);
    // And at the old watchtower, a morning beyond the valley's mouth.
    for (const room of [...outdoors, content.rooms.tower]) {
      const sim = game(room.id, 160, 150);
      sim.rs.actors = sim.rs.actors.filter((a) => a.kind === 'npc');
      sim.teach('word:orun');
      const said = type(sim, 'orun');
      expect(said.length, room.id).toBeGreaterThan(0);
      expect(said[0], room.id).toContain('ORUN');
    }
    // The far places, and the still country past the gate, where the word is read at the roadside.
    for (const id of ['bellmere', 'hangtree', 'oldroad', 'windend', 'hanging', 'hollow']) {
      const sim = game(id, 160, 150);
      sim.rs.actors = sim.rs.actors.filter((a) => a.kind === 'npc');
      sim.teach('word:orun');
      const said = type(sim, 'orun').join(' ');
      expect(content.fallbacks.some((f) => said.includes(f)), id).toBe(false);
      expect(said, id).toMatch(/ORUN|You say it at the road/);
    }
  });

  it('pays once at the ford, and not again', () => {
    const sim = game();
    sim.teach('word:orun');
    type(sim, 'orun');
    expect(sim.p.gold).toBe(8);
    sim.p.cd['word:orun'] = 0;
    expect(type(sim, 'orun')[0]).toContain('never was');
    expect(sim.p.gold).toBe(8);
  });
});

describe('function keys', () => {
  it('give help, quiet, the last line back, and the map', () => {
    const shell = new Shell(content, memoryStore(), false, behaviours);
    shell.modals = [];
    shell.keyDown('F1');
    expect(shell.modal?.k).toBe('page');
    shell.modals = [];
    shell.keyDown('F2');
    expect([shell.settings.music, shell.settings.sound]).toEqual([false, false]);
    shell.keyDown('F2');
    expect([shell.settings.music, shell.settings.sound]).toEqual([true, true]);
    shell.submit('look at the bridge');
    shell.tick();
    shell.modals = [];
    shell.keyDown('F3');
    expect(shell.input).toBe('look at the bridge');
    shell.input = '';
    shell.keyDown('F4');
    shell.tick();
    expect(shell.modal?.k).toBe('map');
  });
});

describe('being told what is going wrong', () => {
  it('says so when a swing is thrown on no breath, but not every time', () => {
    const sim = game('farm', 100, 150);
    sim.p.sp = 0;
    sim.drain();
    const swing = (): boolean => {
      sim.p.sp = 0;
      sim.step([{ t: 'attack' }]);
      for (let i = 0; i < 9; i++) sim.step();
      return sim.drain().some((e) => e.t === 'note' && e.text.includes('winded'));
    };
    expect(swing()).toBe(true);
    expect(swing()).toBe(false);
  });
});

describe('swapping weapons', () => {
  it('goes from blade to bow and back without either being named', () => {
    const sim = game();
    expect(type(sim, 'swap')[0]).toBe(content.text.noSwap);
    sim.give('sword');
    sim.give('bow');
    expect(sim.p.weapon).toBe('sword');
    type(sim, 'swap');
    expect(sim.p.weapon).toBe('bow');
    type(sim, 'switch weapon');
    expect(sim.p.weapon).toBe('sword');
    type(sim, 'equip bow');
    type(sim, 'q');
    expect(sim.p.weapon).toBe('sword');
  });
});

describe('looking away', () => {
  it('pauses the world until the player comes back', () => {
    const shell = new Shell(content, memoryStore(), false, behaviours);
    shell.modals = [];
    shell.pause();
    expect(shell.modal).toBeUndefined();
    shell.tick();
    shell.pause();
    expect(shell.modal?.k === 'msg' && shell.modal.text).toContain('Paused');
    const tick = shell.sim.state.tick;
    for (let i = 0; i < 10; i++) shell.tick();
    expect(shell.sim.state.tick).toBe(tick);
    shell.pause();
    expect(shell.modals.length).toBe(1);
    // Any key at all brings the world back.
    shell.keyDown('ArrowLeft');
    expect(shell.modal).toBeUndefined();
    shell.tick();
    expect(shell.sim.state.tick).toBe(tick + 1);
  });
});

describe('pointing at the picture', () => {
  const fresh = (room: string, x: number, y: number): Shell => {
    const shell = new Shell(content, memoryStore(), false, behaviours);
    shell.modals = [];
    shell.sim.enterRoom(room, x, y);
    shell.tick();
    shell.modals = [];
    return shell;
  };

  it('finds the way round whatever stands between', () => {
    // From the ford's south bank up into the village and round the well, in every room: point
    // at ground the far side of something, and get there.
    let walked = 0;
    for (const [room, sx, sy] of [['village', 160, 160], ['farm', 130, 164], ['pinewood', 160, 150], ['camp', 160, 160], ['wild_2_1', 160, 150], ['wild_0_3', 160, 150]] as const) {
      const shell = fresh(room, sx, sy);
      // Nothing with teeth, for once.
      shell.sim.rs.actors = shell.sim.rs.actors.filter((a) => a.kind === 'npc');
      const sc = shell.sim.scene();
      const ground = mainGround(sc);
      const zones = [...(shell.sim.room.zones ?? []), ...(shell.sim.room.doors ?? [])];
      for (let ty = sc.walkTop + 4; ty < 158; ty += 9)
        for (let tx = 16; tx < 304; tx += 23) {
          if (!ground[ty * 320 + tx] || zones.some((z) => tx >= z.x0 - 8 && tx <= z.x1 + 8 && ty >= z.y0 - 40 && ty <= z.y1 + 8)) continue;
          shell.walkTo(tx, ty);
          for (let i = 0; i < 500 && (shell.sim.p.act !== 'idle' || i < 2); i++) {
            shell.tick();
            shell.modals = [];
            if (shell.sim.state.room !== room) throw new Error(`${room}: walking to ${tx},${ty} left the room`);
            if (shell.sim.p.inside.length) throw new Error(`${room}: walking to ${tx},${ty} stepped into ${shell.sim.p.inside}`);
          }
          if (Math.abs(shell.sim.p.x - tx) > 2 || Math.abs(shell.sim.p.y - ty) > 1) throw new Error(`${room}: pointed at ${tx},${ty}, ended at ${shell.sim.p.x},${shell.sim.p.y}`);
          walked++;
        }
    }
    expect(walked).toBeGreaterThan(200);
    // Six rooms of it take about six seconds, more on a busy machine.
  }, 120_000);

  it('goes through a door only when the door is what was pointed at', () => {
    const shell = fresh('village', 160, 160);
    // Past the hall door, to the far side of it: round, not through.
    shell.walkTo(30, 124);
    for (let i = 0; i < 300; i++) shell.tick();
    expect(shell.sim.state.room).toBe('village');
    // At the door itself, well up the picture of it: in.
    shell.walkTo(69, 100);
    for (let i = 0; i < 300 && shell.sim.state.room === 'village'; i++) shell.tick();
    expect(shell.sim.state.room).toBe('hall');
  });

  it('keeps off thin ice unless sent onto it', () => {
    const shell = fresh('tarn', 60, 150);
    shell.walkTo(200, 150);
    for (let i = 0; i < 300; i++) {
      shell.tick();
      expect(shell.sim.p.inside).toEqual([]);
    }
    shell.walkTo(190, 122);
    for (let i = 0; i < 300; i++) {
      shell.tick();
      expect(shell.sim.p.inside).toEqual([]);
    }
    expect(shell.sim.p.dead).toBe(false);
    // Pointing at the ice is asking for it.
    shell.walkTo(124, 136);
    for (let i = 0; i < 300 && !shell.modal; i++) shell.tick();
    expect(shell.sim.p.inside.includes('zone:thin') || shell.sim.p.dead).toBe(true);
  });

  it('walks off the edge of the picture when the edge is pointed at', () => {
    const shell = fresh('ford', 160, 150);
    shell.walkTo(318, 150);
    for (let i = 0; i < 300 && shell.sim.state.room === 'ford'; i++) shell.tick();
    expect(shell.sim.state.room).not.toBe('ford');
    const south = fresh('ford', 160, 150);
    south.walkTo(160, 166);
    for (let i = 0; i < 300 && south.sim.state.room === 'ford'; i++) south.tick();
    expect(south.sim.state.room).toBe('wild_0_3');
  });

  it('says what a click would do, on somebody, on a thing, on a foe, and does it', () => {
    const shell = fresh('village', 160, 160);
    const sigga = shell.sim.rs.actors.find((a) => a.ref === 'sigga')!;
    // Standing still, for the length of this: she wanders.
    sigga.ai = { ...sigga.ai, still: 1e9 };
    const [sx, sy] = [Math.round(sigga.x), Math.round(sigga.y)];
    expect(shell.aim(sx, sy - 10)).toBe('Talk to Sigga');
    expect(shell.aim(172, 120)).toBe('Take the hatchet');
    expect(shell.aim(196, 150)).toBe('Look at the well');
    // Bare ground is nothing to click on; a door is.
    expect(shell.aim(30, 160)).toBeNull();
    expect(shell.aim(69, 110)).toBe('Go through the door');
    // Take the thing pointed at, walking over first.
    shell.point(172, 120);
    for (let i = 0; i < 300 && !shell.sim.p.inv.hatchet; i++) shell.modal ? shell.keyDown('Enter') : shell.tick();
    expect(shell.sim.p.inv.hatchet).toBe(1);
    while (shell.modal) shell.keyDown('Enter');
    // Talk to whoever is pointed at.
    const at = shell.sim.rs.actors.find((a) => a.ref === 'sigga')!;
    shell.point(Math.round(at.x), Math.round(at.y) - 10);
    for (let i = 0; i < 400 && !shell.modal; i++) shell.tick();
    expect((shell.modal as { who?: string } | undefined)?.who).toBe('Sigga');
    // While a box is up, a click is for the box.
    expect(shell.aim(196, 150)).toBeNull();
    // Something that means harm is to be fought: a click on it closes with it, and then strikes.
    const wood = fresh('pinewood', 200, 132);
    const wolf = wood.sim.rs.actors.find((a) => a.id === 'wolf1')!;
    wood.sim.rs.actors = [wolf];
    wolf.ai.stun = 1e9;
    [wolf.x, wolf.y] = [240, 132];
    expect(wood.aim(240, 126)).toBe('Fight the wolf');
    const hp = wolf.hp;
    for (let i = 0; i < 200 && wolf.hp === hp; i++) {
      if (i % 12 === 0) wood.point(Math.round(wolf.x), Math.round(wolf.y) - 6);
      wood.tick();
      wood.modals = [];
    }
    expect(wolf.hp).toBeLessThan(hp);
  });

  it('takes a number pressed on an empty line as the offer of that number, and anywhere else as a digit', () => {
    const shell = fresh('village', 172, 126);
    const offers = shell.suggest();
    const n = offers.findIndex((o) => o.line === 'take hatchet');
    expect(n).toBeGreaterThanOrEqual(0);
    shell.keyDown(String(n + 1));
    expect(shell.input).toBe('');
    for (let i = 0; i < 20 && !shell.sim.p.inv.hatchet; i++) shell.modal ? shell.keyDown('Enter') : shell.tick();
    expect(shell.sim.p.inv.hatchet).toBe(1);
    shell.modals = [];
    // A number with no offer to it does nothing at all.
    shell.keyDown('0');
    expect(shell.input).toBe('');
    expect(shell.modal).toBeUndefined();
    // Further along a line, a digit is only a digit.
    for (const ch of 'drop 2') shell.keyDown(ch);
    expect(shell.input).toBe('drop 2');
    shell.input = '';
    // And where the numbered buttons are not shown (a touch screen), numbers are typed like anything else.
    shell.digits = false;
    shell.keyDown('1');
    expect(shell.input).toBe('1');
  });

  it('walks there, stops on arrival, and gives up against something solid', () => {
    const shell = new Shell(content, memoryStore(), false, behaviours);
    shell.modals = [];
    shell.sim.enterRoom('farm', 130, 164);
    shell.tick();
    shell.modals = [];
    shell.walkTo(200, 158);
    for (let i = 0; i < 120; i++) shell.tick();
    expect(Math.abs(shell.sim.p.x - 200)).toBeLessThanOrEqual(2);
    expect(Math.abs(shell.sim.p.y - 158)).toBeLessThanOrEqual(1);
    expect(shell.sim.p.act).toBe('idle');
    // At somewhere there is no ground (the middle of the farmhouse wall): as near as the ground comes.
    const ground = mainGround(shell.sim.scene());
    const wall = [240, 110];
    expect(ground[wall[1] * 320 + wall[0]]).toBe(0);
    shell.walkTo(wall[0], wall[1]);
    for (let i = 0; i < 300; i++) shell.tick();
    expect(shell.sim.p.act).toBe('idle');
    expect(ground[shell.sim.p.y * 320 + shell.sim.p.x]).toBe(1);
    expect(Math.hypot(shell.sim.p.x - wall[0], shell.sim.p.y - wall[1])).toBeLessThan(40);
    // A key takes over at once.
    shell.walkTo(20, 150);
    shell.tick();
    shell.keyDown('ArrowRight');
    const x = shell.sim.p.x;
    for (let i = 0; i < 5; i++) shell.tick();
    expect(shell.sim.p.x).toBeGreaterThan(x);
  });
});

describe('what to do next, as the story goes', () => {
  const think = (sim: Sim): string => type(sim, 'think')[0].split('\n\n')[0];

  it('always has something to say, and what it says keeps up with the story', () => {
    const sim = game();
    const seen: string[] = [];
    const next = (want: string, flags: Record<string, boolean | number> = {}): void => {
      Object.assign(sim.state.flags, flags);
      const said = think(sim);
      expect(said, want).toContain(want);
      expect(said).not.toMatch(/\{|undefined/);
      expect(said).not.toBe(content.text.noHint);
      seen.push(said);
    };
    next('has a fire going');
    next('wants you up at her hall', { 'marta.met': true, 'quest:hearth': 1 });
    // Runa's steading is named by where it really lies.
    sim.behaviours.home(sim, 'runa');
    next('out past the old watchtower', { 'quest:hearth': 2 });
    expect(seen[2]).toContain(`${sim.state.flags['runa.way']} of Hollowmere`);
    next("is for the girl in the Elder's hall", { 'quest:hearth': 3 });
    next('no fire in the hall to breathe in by', { 'quest:hearth': 4, 'marta.stopped': true });
    next('The Elder had something more to say', { 'quest:hearth': 5, 'hearth.lit': true });
    next('ask Fenn why', { 'quest:north': 1 });
    next("under the Giant's Table", { 'quest:north': 2 });
    next('The gate is north', { 'quest:north': 3 });
    next('The road north is open', { 'quest:north': 4 });
    next('They go north. So do you.', { 'quest:north': 5 });
    next('She kneels in a hollow in the snow', { 'quest:north': 6 });
    next('They will be waiting for you in Hollowmere', { 'quest:north': 7, 'winter.broken': true, 'sol.said': true });
    next('The winter has broken. The Elder always has work', { 'quest:north': 8, 'marta.thaw': true });
    next('a place for you at the end of the bench nearest the door', { 'home.cup': true });
    expect(new Set(seen).size).toBe(seen.length);
  });

  it('says where the Elder really sent the stranger, in the journal as in her own mouth', () => {
    const sim = game('hall', 200, 124);
    stand(sim, 'marta', -10);
    type(sim, 'talk to elder');
    expect(sim.state.flags['quest:hearth']).toBe(2);
    const [x, y] = homes(content).runa;
    expect(sim.state.flags['goal.runa']).toBe(wildId(x, y));
    // Out past the old watchtower: the next place down the south road from it.
    expect([x, y]).toEqual([content.frontier!.grid.tower[0], content.frontier!.grid.tower[1] + 1]);
    expect(think(sim)).toContain(`Runa's steading is ${sim.state.flags['runa.way']} of Hollowmere, out past the old watchtower`);
  });
});

/** A game past its opening words, optionally set down in a room, as the player's side sees it. */
function playing(room?: string, x = 160, y = 140): Shell {
  const shell = new Shell(content, memoryStore(), false, behaviours);
  shell.modals = [];
  if (room) shell.sim.enterRoom(room, x, y);
  shell.tick();
  shell.modals = [];
  return shell;
}

/** Type a line as a player would, and read every box it leads to, walking included. A menu is left open. */
function typed(shell: Shell, line: string): string[] {
  const said: string[] = [];
  shell.submit(line);
  for (let quiet = 0, i = 0; quiet < 3 && i < 900; i++) {
    const m = shell.modal;
    if (m?.k === 'list') break;
    if (m) {
      // A long message comes as several boxes, each already wrapped to fit: read it as running text.
      if (m.k === 'msg') said.push(m.text.replace(/\s+/g, ' '));
      shell.keyDown('Enter');
      quiet = 0;
    } else {
      shell.tick();
      quiet = shell.busy ? 0 : quiet + 1;
    }
  }
  return said;
}

describe('notes and what is said', () => {
  it('keeps a note that comes with something said until the whole of it has been read', () => {
    const shell = playing('tower', 110, 140);
    shell.submit('read the rune');
    // (Long enough for all that the word itself has earned to be remarked on, a thing at a time, and gone.)
    for (let i = 0; i < 1200; i++) {
      shell.tick();
      if (shell.modal) shell.keyDown('Enter');
    }
    shell.submit('iska');
    let pages = 0;
    for (let i = 0; i < 40 && pages < 10; i++) {
      shell.tick();
      if (shell.modal?.k === 'msg') {
        expect((shell as unknown as { noteText: string; noteUntil: number; uiTick: number }).noteUntil).toBeLessThan((shell as unknown as { uiTick: number }).uiTick + 1);
        pages++;
        shell.keyDown('Enter');
      }
    }
    expect(pages).toBeGreaterThan(1);
  });
});

describe('typed lines and walking', () => {
  it('goes where it is told: off an edge, in at a door, and out again', () => {
    const shell = playing('village', 160, 160);
    const room = (): string => shell.sim.state.room;
    typed(shell, 'go to the hall');
    expect(room()).toBe('hall');
    typed(shell, 'leave');
    expect(room()).toBe('village');
    typed(shell, 'enter the inn');
    expect(room()).toBe('inn');
    typed(shell, 'go out');
    expect(room()).toBe('village');
    // From inside one house, going to the other starts with the way out of this one.
    typed(shell, 'enter the inn');
    typed(shell, 'go to the hall');
    expect(room()).toBe('village');
    typed(shell, 'go to the hall');
    expect(room()).toBe('hall');
    typed(shell, 'leave');
    typed(shell, 'n');
    expect(room()).toBe('wild_0_-1');
    typed(shell, 'go south');
    expect(room()).toBe('village');
    for (const line of ['east', 'w', 'walk west', 'go north']) {
      const from = room();
      typed(shell, line);
      expect(room(), `${line} from ${from}`).not.toBe(from);
    }
    // Walking over to something is not climbing into it.
    const at = playing('village', 100, 160);
    typed(at, 'walk to the well');
    expect(at.sim.p.dead).toBe(false);
    expect(at.sim.within(196, 154, 30)).toBe(true);
    typed(at, 'go to sigga');
    expect(at.sim.within(236, 154, 30)).toBe(true);
  });

  it('goes through a door that opens while it is being stood in', () => {
    // No door in the story is shut until something is done any more (the barrow's stone does not
    // open at all), but the engine still has such doors: one is made up here, in the barrow's
    // mound, that opens to the word that opens.
    const grown = structuredClone(content);
    grown.rooms.barrow.doors = [{ x0: 152, y0: 119, x1: 168, y1: 121, to: 'hut', x: 262, y: 112, dir: 'down', if: [{ flag: 'slab.open' }], locked: 'The slab is one piece of stone, and it is shut.' }];
    grown.rooms.barrow.rules!.unshift({ on: 'veth', if: [{ not: { flag: 'slab.open' } }], do: [{ set: 'slab.open' }, { say: 'VETH. The slab slides down into the earth.' }] });
    expect(validate(grown)).toEqual([]);
    const onThreshold = (): Shell => {
      const shell = new Shell(grown, memoryStore(), false, behaviours);
      shell.modals = [];
      shell.sim.enterRoom('barrow', 160, 130);
      shell.tick();
      shell.modals = [];
      shell.sim.teach('word:veth');
      shell.keyDown('ArrowUp');
      for (let i = 0; i < 200 && !shell.modal; i++) shell.tick();
      shell.keyUp('ArrowUp');
      return shell;
    };
    // Standing on the threshold, told it is shut, the door is opened with its word.
    const shell = onThreshold();
    expect(shell.modal?.k === 'msg' && shell.modal.text).toContain('The slab is one piece of stone');
    shell.keyDown('Enter');
    expect(typed(shell, 'veth').join(' ')).toContain('slides down');
    expect(shell.sim.state.room).toBe('barrow');
    // Pressing on into it is enough, without stepping back off the threshold first.
    shell.keyDown('ArrowUp');
    for (let i = 0; i < 10 && shell.sim.state.room === 'barrow'; i++) shell.tick();
    shell.keyUp('ArrowUp');
    expect(shell.sim.state.room).toBe('hut');
    // And typing it, from where one stands, goes in as well.
    const again = onThreshold();
    again.keyDown('Enter');
    typed(again, 'veth');
    typed(again, 'go in');
    expect(again.sim.state.room).toBe('hut');
  });

  it('walks over to what a line names, and then does it', () => {
    const shell = playing();
    const from = shell.sim.p.x;
    expect(typed(shell, 'read sign').join(' ')).toContain('HOLLOWMERE, north');
    expect(shell.sim.p.x).not.toBe(from);
    expect(shell.busy).toBe(false);
  });

  it('walks over to somebody to talk, to take, and to buy', () => {
    const shell = playing('village', 160, 160);
    expect(typed(shell, 'talk to sigga').join(' ')).toContain('I make it every morning');
    shell.keyDown('Escape');
    expect(typed(shell, 'take hatchet').join(' ')).toContain('It is yours now');
    expect(typed(shell, 'buy sword').join(' ')).toContain("you don't have twenty-five silver");
    // Over to the hall step, where the smith is sitting.
    expect(shell.sim.isNear('odd')).toBe(true);
  });

  it('looks from where it stands', () => {
    const shell = playing('farm', 20, 150);
    const { x, y } = shell.sim.p;
    expect(typed(shell, 'look at haystack')[0]).toContain('Two haystacks');
    expect([shell.sim.p.x, shell.sim.p.y]).toEqual([x, y]);
    expect(shell.sim.state.flags['farm.hay']).toBeUndefined();
    // Reaching into it is another matter.
    typed(shell, 'take haystack');
    expect(shell.sim.state.flags['farm.hay']).toBe(true);
  });

  it('never walks the player onto ground that would kill them', () => {
    const shell = playing('tarn', 238, 116);
    // The walk would stop at the thin ice; the tarn says so before setting out.
    expect(typed(shell, 'take amulet').join(' ')).toContain('nearly as thin');
    expect(shell.sim.p.dead).toBe(false);
    expect(shell.sim.p.inv.amulet).toBeUndefined();
    // With the ice hardened, the same line walks out and fetches it.
    shell.sim.state.flags['tarn.frozen'] = true;
    typed(shell, 'take amulet');
    expect(shell.sim.p.inv.amulet).toBe(1);
  });

  it('leaves a line alone that somebody at hand already answers', () => {
    const shell = playing('village', 160, 160);
    const odd = shell.sim.rs.actors.find((a) => a.ref === 'odd')!;
    shell.sim.p.x = odd.x + 14;
    shell.sim.p.y = odd.y;
    shell.sim.p.inv.pelt = 1;
    const { x } = shell.sim.p;
    expect(typed(shell, 'give pelt').join(' ')).toContain('Bellows leather');
    expect(shell.sim.p.x).toBe(x);
  });

  it('gives the walk up when a key is pressed, and the line with it', () => {
    const shell = playing();
    shell.submit('read sign');
    for (let i = 0; i < 4; i++) shell.tick();
    expect(shell.busy).toBe(true);
    shell.keyDown('ArrowLeft');
    shell.tick();
    shell.keyUp('ArrowLeft');
    for (let i = 0; i < 200; i++) shell.tick();
    expect(shell.busy).toBe(false);
    expect(shell.modal).toBeUndefined();
  });

  it('still answers plainly when nobody is walking the player about', () => {
    const sim = game();
    expect(type(sim, 'read sign')[0]).toContain('cannot make it out');
  });
});

describe('saving in mid-stride', () => {
  it('does not walk on by itself when the game is taken up again', () => {
    const store = memoryStore();
    const shell = new Shell(content, store, false, behaviours);
    shell.modals = [];
    // Up the bridge and into the village with the key held down: the room is saved on entering it.
    shell.sim.p.x = 160;
    shell.keyDown('ArrowUp');
    for (let i = 0; i < 400 && shell.sim.state.room !== 'village'; i++) shell.tick();
    expect(shell.sim.state.room).toBe('village');
    shell.keyUp('ArrowUp');
    expect(JSON.parse(store.get('thanes-quest:save:auto')!).state.player.mdy).toBe(-1);

    expect(shell.restore('auto')).toBe(true);
    const { x, y } = shell.sim.p;
    for (let i = 0; i < 40; i++) shell.tick();
    expect([shell.sim.p.x, shell.sim.p.y]).toEqual([x, y]);
  });
});

describe('the conversation menu', () => {
  const menu = (shell: Shell): { items: string[]; sel: number } => {
    for (let i = 0; i < 6 && shell.modal?.k !== 'list'; i++) shell.modal ? shell.keyDown('Enter') : shell.tick();
    const m = shell.modal;
    if (m?.k !== 'list') throw new Error('expected a menu');
    return m;
  };
  const choose = (shell: Shell, label: string): void => {
    const m = menu(shell);
    const want = m.items.findIndex((it) => it.startsWith(label));
    if (want < 0) throw new Error(`no "${label}" among: ${m.items.join(' / ')}`);
    for (let i = 0; i <= m.items.length && m.sel !== want; i++) shell.keyDown('ArrowDown');
    if (m.sel !== want) throw new Error(`the cursor never reached "${label}": it stands on "${m.items[m.sel]}"`);
    shell.keyDown('Enter');
    shell.tick();
  };

  it('waits on the row just asked, and starts each new conversation at the top', () => {
    const shell = playing('village', 160, 160);
    typed(shell, 'talk to sigga');
    choose(shell, 'The dough');
    expect(menu(shell).items[menu(shell).sel]).toBe('The dough');
    // A row that is not there is said to be missing, not looked for for ever.
    expect(() => choose(shell, 'The wolves')).toThrow('no "The wolves"');
    choose(shell, 'Farewell');
    typed(shell, 'talk to odd');
    expect(menu(shell).sel).toBe(0);
    choose(shell, 'Farewell');
    typed(shell, 'talk to sigga');
    expect(menu(shell).sel).toBe(0);
  });

  it('never leaves the cursor on a purchase that slid up into a bought row', () => {
    const shell = playing('village', 160, 160);
    shell.sim.p.gold = 200;
    typed(shell, 'talk to odd');
    choose(shell, 'Buying and selling');
    choose(shell, 'Buy the iron sword');
    expect(shell.sim.p.inv.sword).toBe(1);
    const m = menu(shell);
    expect(m.items[m.sel]).toBe('Back');
  });
});

describe('the end of the story', () => {
  const LIT = { 'hearth.lit': true, 'quest:hearth': 5 };
  /** Read every box up to the next menu, pressing Enter as a player in a hurry would. */
  const through = (shell: Shell): { said: string[]; pages: string[] } => {
    const said: string[] = [];
    const pages: string[] = [];
    for (let i = 0; i < 600; i++) {
      const m = shell.modal;
      if (m?.k === 'list') break;
      if (m?.k === 'msg') said.push(m.text.replace(/\s+/g, ' '));
      if (m?.k === 'page') pages.push(m.title, ...m.lines);
      m ? shell.keyDown('Enter') : shell.tick();
    }
    return { said, pages };
  };

  it('sings the deeds done, then says it is the end, and the game goes on if the player stays', () => {
    const shell = playing();
    Object.assign(shell.sim.state.flags, LIT, { 'winter.broken': true, 'coal.given': true, 'thaw.home': true, 'hall.thaw': true, kills: 12 });
    shell.sim.enterRoom('hall', 64, 150);
    shell.tick();
    shell.modals = [];
    through(shell);
    shell.submit('sit down');
    expect(through(shell).said.join(' ')).toContain('Don\'t do that again');
    expect(shell.modal).toBeUndefined();
    shell.submit('drink from the cup');
    const { said, pages } = through(shell);
    expect(said.join(' ')).toContain('Then Halla fills it again.');
    // The deeds of this saga, and none that were not done, with the end of the story last.
    expect(pages[0]).toBe('Thane of Hollowmere');
    const sung = pages.join(' ');
    expect(sung).toContain('Felled 12 foes');
    expect(sung).not.toContain('white hart');
    expect(pages.filter((l) => l && l !== 'Thane of Hollowmere').at(-1)).toBe('Drank the cup that nobody drinks.');
    const card = shell.modal;
    expect(card?.k === 'list' && card.title).toBe('The end.');
    expect(card?.k === 'list' && card.banner).toBe("THANE'S QUEST");
    // An Enter pressed as it comes up, one more than there were boxes, does not put it away.
    shell.keyDown('Enter');
    expect(shell.modal).toBe(card);
    for (let i = 0; i < 40; i++) shell.tick();
    shell.keyDown('Enter');
    expect(shell.modal).toBeUndefined();
    expect(shell.sim.state.room).toBe('hall');
    expect(shell.sim.state.flags['home.cup']).toBe(true);
  });

  it('asks, quietly and last, what the player thought, and comes back once it is answered', () => {
    const shell = playing();
    Object.assign(shell.sim.state.flags, LIT, { 'winter.broken': true, 'coal.given': true, 'thaw.home': true, 'hall.thaw': true });
    shell.sim.enterRoom('hall', 64, 150);
    shell.tick();
    shell.modals = [];
    through(shell);
    shell.submit('sit down');
    through(shell);
    shell.submit('drink from the cup');
    through(shell);
    const card = shell.modal;
    if (card?.k !== 'list') throw new Error('no end card');
    expect(card.items).toEqual(['Stay at the feast', 'Start again', 'What did you think?']);
    expect(card.quiet).toEqual([2]);
    // Keys pressed as it comes up (an arrow still held from walking, an Enter in a hurry) neither
    // move the cursor onto it nor choose anything.
    shell.keyDown('ArrowUp');
    shell.keyDown('Enter');
    expect(shell.modal).toBe(card);
    expect(card.sel).toBe(0);
    for (let i = 0; i < 40; i++) shell.tick();
    shell.keyDown('ArrowUp');
    expect(card.items[card.sel]).toBe('What did you think?');
    shell.keyDown('Enter');
    expect(shell.modal?.k).toBe('feedback');
    shell.closeFeedback(true);
    expect(shell.modal?.k === 'msg' && shell.modal.text).toContain('Thank you');
    shell.keyDown('Enter');
    const again = shell.modal;
    expect(again?.k === 'list' && again.title).toBe('The end.');
    expect(again?.k === 'list' && again.sel).toBe(0);
  });

  it('does not come after the first story, which the game goes on from', () => {
    const shell = playing();
    Object.assign(shell.sim.state.flags, { 'marta.met': true, 'hall.sat': true, 'halla.flint': true, 'quest:hearth': 3 });
    shell.sim.teach('word:iska');
    for (const item of ['log', 'flint', 'bottle']) shell.sim.give(item);
    shell.sim.enterRoom('hall', 120, 150);
    shell.tick();
    shell.modals = [];
    for (const line of ['lay the log on the hearth', 'hold out the flint to the elder', 'strike the flint']) {
      shell.submit(line);
      const { pages } = through(shell);
      expect(pages).toEqual([]);
      expect(shell.modal).toBeUndefined();
    }
    expect(shell.sim.state.won).toBe(true);
  });
});

describe('the night the hearth is lit', () => {
  /** In the hall with the bottle, a dry log, Halla's flint, and the word Marta is saying: everything but the asking. */
  const ready = (): Shell => {
    const shell = playing();
    Object.assign(shell.sim.state.flags, { 'marta.met': true, 'hall.sat': true, 'halla.flint': true, 'quest:hearth': 3 });
    shell.sim.teach('word:iska');
    for (const item of ['log', 'flint', 'bottle']) shell.sim.give(item);
    shell.sim.enterRoom('hall', 120, 150);
    shell.tick();
    shell.modals = [];
    return shell;
  };
  /** The same, with the fire laid and Marta asked, and standing at the hearth: everything but the spark. */
  const stopped = (): Shell => {
    const shell = ready();
    typed(shell, 'lay the log on the hearth');
    typed(shell, 'hold out the flint to the elder');
    return shell;
  };
  const folk = (shell: Shell): string[] => shell.sim.rs.actors.filter((a) => a.kind === 'npc').map((a) => a.ref).sort();
  /** Point at the hall door, as a player would, and read whatever is said on the way to it. */
  const makeForTheDoor = (shell: Shell): string => {
    const said: string[] = [];
    shell.walkTo(60, 100);
    for (let i = 0; i < 400 && shell.sim.state.room === 'hall'; i++) {
      const m = shell.modal;
      if (m?.k === 'msg') said.push(m.text.replace(/\s+/g, ' '));
      m ? shell.keyDown('Enter') : shell.tick();
    }
    return said.join(' ');
  };

  it('will not take a fire while she is holding the child, whatever is tried, until she is asked to stop', () => {
    const shell = ready();
    expect(typed(shell, 'light hearth').join(' ')).toMatch(/wants? laying/);
    expect(typed(shell, 'hold out the flint to the elder').join(' ')).toContain('says nothing at all');
    expect(typed(shell, 'lay the log on the hearth').join(' ')).toContain('"It won\'t take," she says.');
    expect(shell.sim.p.inv.log).toBeUndefined();
    expect(typed(shell, 'light the fire').join(' ')).toContain('lies down flat');
    expect(shell.sim.state.flags['hearth.lit']).toBeUndefined();
    expect(typed(shell, 'give the bottle to the girl').join(' ')).toContain("She can't swallow");
    expect(shell.sim.p.inv.bottle).toBe(1);
    // Her word, said back at her, is the only thing she asks anybody not to do.
    shell.sim.p.cd = {};
    expect(typed(shell, 'iska').join(' ')).toContain('"Don\'t," says Marta.');
    // Without the word, or without the bottle, holding out the flint is not yet asking what it asks.
    const unread = ready();
    unread.sim.p.words = [];
    typed(unread, 'lay the log on the hearth');
    expect(typed(unread, 'give the flint to the elder').join(' ')).toContain('If you knew what they were saying');
    expect(unread.sim.state.flags['marta.stopped']).toBeUndefined();
    const empty = ready();
    empty.sim.lose('bottle');
    empty.sim.state.flags['quest:hearth'] = 2;
    typed(empty, 'lay the log on the hearth');
    expect(typed(empty, 'give the flint to the elder').join(' ')).toContain('Bring me the bottle');
    expect(empty.sim.state.flags['marta.stopped']).toBeUndefined();
    // With both: she stops, and nobody walks out between that and the spark.
    const asked = typed(shell, 'hold out the flint to the elder').join(' ');
    expect(asked).toContain('"When I stop," she says. "Not before." She stops.');
    expect(shell.sim.state.flags['quest:hearth']).toBe(4);
    expect(folk(shell)).toEqual(['marta']);
    expect(typed(shell, 'look')[0]).toContain('The cold has gone out of the hall');
    expect(makeForTheDoor(shell)).toContain('You turn round');
    expect(shell.sim.state.room).toBe('hall');
    expect(shell.sim.state.won).toBe(false);
  });

  it('fills the hall with the village, who each have a word for the Thane and nothing to sell', () => {
    const shell = stopped();
    expect(folk(shell)).toEqual(['marta']);
    const said = typed(shell, 'strike the flint').join(' ');
    expect(said).toContain('"Thane of Hollowmere," she says.');
    expect(said).toContain('crowded inside the door to see whether it would take. It roars.');
    expect(shell.sim.state.won).toBe(true);
    expect(shell.sim.p.inv.ring).toBe(1);
    expect(shell.sim.p.inv.bottle).toBeUndefined();
    // (Tova is there too, asleep under the furs by the hearth.)
    expect(folk(shell)).toEqual(['fenn', 'gorm', 'halla', 'marta', 'odd', 'sigga', 'toke']);
    expect(typed(shell, 'look')[0]).toContain('The hall is full, and warm, and loud');

    for (const [who, word] of [['odd', 'nothing to say about iron'], ['halla', 'asleep on her feet'], ['sigga', 'Take both'], ['gorm', 'That will do'], ['toke', "Don't give them one"], ['elder', 'Let them shout'], ['tova', 'properly asleep']]) {
      expect(typed(shell, `talk to ${who}`).join(' '), who).toContain(word);
      // Said in passing: no menu opens, on a night when nobody is selling anything.
      for (let i = 0; i < 5; i++) shell.tick();
      expect(shell.modal, who).toBeUndefined();
    }
    expect(typed(shell, 'sleep')[0]).toContain('They would only watch');
    expect(typed(shell, 'look at table')[0]).toContain('even tonight');
    expect(typed(shell, 'light the fire')[0]).toContain('It is burning beautifully');
  });

  it('ends at the door, where Marta hands over a coal from the hearth, and keeps the broom', () => {
    const shell = stopped();
    typed(shell, 'strike the flint');
    expect(shell.sim.p.inv.ember).toBeUndefined();

    const farewell = makeForTheDoor(shell);
    expect(farewell).toContain('A coal knows its own hearth');
    expect(farewell).toContain('showed me a place in it that was swept clean with nobody in it');
    expect(farewell).toContain('"You can have the ring," says Marta. "I\'ll keep the broom."');
    expect(shell.sim.p.inv.ember).toBe(1);
    expect(shell.sim.state.flags['hall.feast']).toBe(false);

    // The night ends by the fire, not out in the square. Everybody has gone home: the hall has only its Elder and the girl.
    expect(shell.sim.state.room).toBe('hall');
    expect(folk(shell)).toEqual(['marta', 'tova']);
    // And sleeps a day and a night, as Halla and the Elder do, till the morning everybody will talk about.
    expect(farewell).toContain('There is smoke from every roof');
    expect(shell.sim.daylight()).toBe(1);
    expect(typed(shell, 'sleep')[0]).toContain('somebody small is already awake');
    expect(typed(shell, 'talk to elder').join(' ')).toContain("He'll be half right");
    shell.keyDown('Escape');
    typed(shell, 'leave');
    expect(shell.sim.state.room).toBe('village');
    // And Hild, who has been waiting for somebody to ask.
    expect(folk(shell)).toEqual(['hild', 'odd', 'sigga']);
  });
});

describe('walking over for a typed line, everywhere', () => {
  it('reaches whatever a room offers, or says why not, and never hangs or kills the player on the way', () => {
    const missed: string[] = [];
    for (const room of Object.values(content.rooms)) {
      const things = (room.things ?? []).filter((t) => !t.hidden && (t.take || t.try?.length) && (t.reach ?? 30) <= 100);
      for (const thing of things) {
        // Each from the middle of the room, in daylight, with nothing about that bites.
        const shell = playing(room.id, 160, 150);
        shell.sim.state.flags.light = 1e9;
        shell.sim.rs.actors = shell.sim.rs.actors.filter((a) => a.kind === 'npc');
        const line = thing.take ? `take ${thing.nouns[0]}` : thing.try![0];
        const said = typed(shell, line);
        const where = `${room.id}: ${line}`;
        expect(shell.busy, where).toBe(false);
        expect(shell.sim.p.dead, where).toBe(false);
        expect(shell.sim.state.room, where).toBe(room.id);
        // Nothing offered should be out of reach of a walk. (Across ground that would kill, the
        // room itself says why: the amulet on the tarn's thin ice.)
        if (said.includes(content.text.notClose)) missed.push(where);
      }
    }
    expect(missed).toEqual([]);
  }, 120_000);
});

describe('news of the hero', () => {
  it('is a word in passing, in a fight or out of one, and never a box', () => {
    const shell = playing('pinewood', 200, 132);
    const sim = shell.sim;
    const wolf = sim.rs.actors.find((a) => a.kind === 'enemy')!;
    sim.rs.actors = [wolf];
    wolf.x = sim.p.x + 60;
    wolf.y = sim.p.y;
    wolf.ai.stun = 100000;
    sim.p.skills.blade.lv = 11;
    sim.p.skills.blade.xp = 0;
    const at = sim.mark();
    gainSkill(sim, 'blade', 400);
    const told = sim.since(at);
    expect(told.some((e) => e.t === 'note' && e.text.startsWith('New perk, Riposte: '))).toBe(true);
    expect(told.some((e) => e.t === 'say')).toBe(false);
    for (let i = 0; i < 200; i++) shell.tick();
    expect(shell.modal).toBeUndefined();
  });
});

describe('small things found by playing', () => {
  it('lets the grain be handed over as well as talked over, and the cheese is a cheese', () => {
    // At his farm, where he is once the fires are lit.
    const shell = playing();
    Object.assign(shell.sim.state.flags, { 'hearth.lit': true, 'marta.met': true, 'quest:hearth': 5, 'gorm.met': true, 'quest:stores': 1 });
    shell.sim.enterRoom('farm', 30, 150);
    shell.tick();
    shell.modals = [];
    shell.sim.give('grain');
    const gold = shell.sim.p.gold;
    expect(typed(shell, 'give grain to gorm').join(' ')).toContain('adds a cheese');
    shell.keyDown('Escape');
    expect(shell.sim.p.gold).toBe(gold + 25);
    expect(shell.sim.p.inv.cheese).toBe(1);
    expect(typed(shell, 'eat cheese')[0]).toContain('best cheese you have ever eaten');
    expect(shell.sim.p.inv.cheese).toBeUndefined();
  });

  // GAME: while the fires are out Gorm is at the inn, which is where his grain is most likely to be
  // brought back to him (the walkthrough does). Talking to him there works. Handing the sack over
  // does not: GIVE GRAIN TO GORM, standing beside him, answers "Nobody here wants it." The rules that
  // make handing over the same as talking are the farm's alone (src/game/data/rooms/world.ts,
  // `farm.rules`: `on: ['give grain', ...]`, and `['give sheep', ...]` for the stray ewe); the inn
  // (rooms/inside.ts, `inn.rules`) has none, so the line falls through to the game's last `give *`
  // rule (src/game/content.ts). Fenn's rules were moved to wherever he is (`fennRules`); Gorm's, and
  // Toke's for the red draught (`pinewood.rules`: `on: ['give potion toke', ...]`), were not.
  it('lets the grain be handed over wherever Gorm is, which until the hearth is lit is the inn', () => {
    const sim = game('inn', 160, 130);
    Object.assign(sim.state.flags, { 'gorm.met': true, 'quest:stores': 1 });
    sim.give('grain');
    stand(sim, 'gorm');
    const gold = sim.p.gold;
    expect(type(sim, 'give grain to gorm').join(' ')).toContain('adds a cheese');
    expect(sim.p.gold).toBe(gold + 25);
    expect(sim.state.flags['quest:stores']).toBe(2);
  });

  it('answers a ring or an amulet being tried on', () => {
    const sim = game('village');
    sim.give('ring');
    sim.give('amulet');
    sim.give('hatchet');
    expect(type(sim, 'wear ring')[0]).toContain('where Marta put it');
    expect(sim.p.inv.ring).toBe(1);
    expect(type(sim, 'wear amulet')[0]).toContain('only carrying it home');
    expect(type(sim, 'wear hatchet')[0]).not.toContain('ridiculous');
  });

  it('lets Fenn stop looking at the ice once he has the amulet back', () => {
    // Once the fires are lit he is down on the shore every morning, as he has been for forty years.
    const sim = thane('tarn', 220, 150);
    Object.assign(sim.state.flags, { 'fenn.met': true, 'quest:errand': 1 });
    sim.give('amulet');
    stand(sim, 'fenn');
    expect(type(sim, 'look at fenn')[0]).toContain('on his knees on the shore');
    expect(type(sim, 'ask fenn about the amulet')[0]).toContain('Please');
    expect(type(sim, 'give amulet to fenn')[0]).toContain('forgotten it was so small');
    // He does not stay to look at ice with nothing in it.
    expect(sim.rs.actors.some((a) => a.ref === 'fenn')).toBe(false);
    expect(type(sim, 'look')[0]).toContain('the print of two knees in the snow at the edge of the ice, and nobody in it');
    sim.enterRoom('hut', 190, 126);
    stand(sim, 'fenn');
    expect(type(sim, 'look')[0]).toContain('hangs a moonstone on a silver chain');
    expect(type(sim, 'ask fenn about the tarn')[0]).toContain("It's only ice now");
    expect(type(sim, 'ask fenn about the amulet')[0]).toContain('On the nail by the window');
  });

  it('says "an iron torc"', () => {
    expect(withArticle('iron torc')).toBe('an iron torc');
    expect(withArticle('bone token')).toBe('a bone token');
  });
});

describe('found by playing on past the cold hearth', () => {
  it('lets a menu row walk the last step, when talking distance is not trading distance', () => {
    const shell = playing('village', 160, 160);
    shell.sim.state.flags['odd.met'] = true;
    shell.sim.p.inv.pelt = 1;
    const odd = shell.sim.rs.actors.find((a) => a.ref === 'odd')!;
    // Near enough to be talking (48), not near enough for a rule that wants him at hand (44).
    shell.sim.p.x = odd.x + 46;
    shell.sim.p.y = odd.y;
    typed(shell, 'talk to odd');
    const all = shell.modal;
    if (all?.k !== 'list') throw new Error('expected a menu');
    all.sel = all.items.indexOf('Buying and selling...');
    shell.keyDown('Enter');
    shell.tick();
    const m = shell.modal;
    if (m?.k !== 'list') throw new Error('expected what he trades in');
    for (let i = 0; i <= m.items.length && !m.items[m.sel].startsWith('Sell a wolf pelt'); i++) shell.keyDown('ArrowDown');
    expect(m.items[m.sel]).toContain('Sell a wolf pelt');
    shell.keyDown('Enter');
    const said: string[] = [];
    for (let i = 0; i < 200 && shell.sim.p.inv.pelt; i++) {
      const box = shell.modal;
      if (box?.k === 'msg') said.push(box.text);
      box && box.k !== 'list' ? shell.keyDown('Enter') : shell.tick();
    }
    expect(shell.sim.p.inv.pelt).toBeUndefined();
    expect(shell.sim.p.gold).toBe(3);
  });

  it('knows a plain plural, and does not mistake other words for one', () => {
    const p = new Parser(content.vocab);
    expect(p.parse('look at the rings')).toEqual({ ok: true, verb: 'look', nouns: ['ring'] });
    expect(p.parse('look at the ravens')).toEqual({ ok: true, verb: 'look', nouns: ['raven'] });
    expect(p.parse('look at the cutlass')).toMatchObject({ ok: false });
  });

  it('lets the dead of the gate be named, looked at and spoken to, and answers for the woman in the hollow', () => {
    const sim = game('northgate', 160, 150);
    expect(type(sim, 'look at the guard')[0]).toContain('frost to the bone, still at his post');
    expect(type(sim, 'look at the spearmen')[0]).toContain('a man waiting to be relieved');
    expect(type(sim, 'talk to the guards')[0]).toContain('the way a door looks at you');
    expect(type(sim, 'look at the towers')[0]).toContain('Whoever built them built to last');
    // "The woman" is the baker in the square; in the hollow it can only be one person.
    const home = game('village', 220, 156);
    expect(type(home, 'look at the woman')[0]).toContain('three shawls');
    const hollow = game('hollow', 160, 140);
    expect(type(hollow, 'look at the woman')[0]).toContain('Frost has grown over her shoulders like a fur');
    expect(type(hollow, 'talk to the woman')[0]).toContain('She does not answer, or turn her head');
    expect(type(hollow, 'push the woman')).toEqual(['No.']);
    expect(type(hollow, 'look at the ring')[0]).toContain('You look at your own hand');
    // In the square, the smith is still Odd.
    expect(type(home, 'look at the smith')[0]).toContain('leather apron');
  });

  it('greets a Thane it has not met as a Thane, not as it would have nine days before', () => {
    const first = (who: string, room: string): { sim: Sim; said: string } => {
      const sim = thane(room, 160, 150);
      sim.rs.actors = sim.rs.actors.filter((a) => a.kind === 'npc');
      stand(sim, who);
      return { sim, said: type(sim, `talk to ${who}`).join(' ') };
    };
    const sigga = first('sigga', 'village');
    expect(sigga.said).toContain('"Thane." She tries the word for size');
    expect(sigga.said).not.toContain('Kettle and Helm');
    // Odd counts the price of a sword back into the hand that lit his forge.
    const odd = first('odd', 'village');
    expect(odd.said).toContain('My forge is lit');
    expect(odd.said).not.toContain('My forge is cold');
    expect(odd.sim.p.gold).toBe(25);
    expect(type(odd.sim, 'talk to odd').join(' ')).not.toContain('twenty-five silver into your hand');
    expect(odd.sim.p.gold).toBe(25);
    const halla = first('halla', 'inn');
    expect(halla.said).toContain('In, in, and shut the door behind you');
    expect(halla.said).not.toContain("Don't stand in its light");
  });

  // GAME: three people who can be met for the first time after the hearth is lit still say what they
  // would have said in the inn nine days into the cold. None of them has to be spoken to before the
  // hearth is lit (only Halla has, for the flint), so each of these can be the first thing they say:
  //  - Toke, in the pinewood (src/game/data/cast.ts, `toke.talk`, the `{ quest: 'wolves', is: 0 }`
  //    line): "Keep your voice down. She's counting sticks." He nods at the woman by the fire.
  //  - Fenn, on his knees on the shore of the tarn (`fenn.talk`, the last `{ not: { flag: 'fenn.met' } }`
  //    line, written for his hut): "Shut the door, you're letting the weather in."
  //  - Gorm, at his farm with smoke at its roof (`gorm.talk`, `{ quest: 'stores', is: 0 }`): he "does
  //    not lift his head far out of his hands", and says "One chimney smoking in a whole valley".
  // Each wants a version for after, as Sigga, Odd and Halla have.
  it('greets a Thane it has not met where it now is, not where it was sitting in the inn', () => {
    const first = (who: string, room: string): string => {
      const sim = thane(room, 160, 150);
      sim.rs.actors = sim.rs.actors.filter((a) => a.kind === 'npc');
      stand(sim, who);
      return type(sim, `talk to ${who}`).join(' ');
    };
    expect.soft(first('toke', 'pinewood'), 'Toke, in the pinewood').not.toContain('the woman by the fire');
    expect.soft(first('fenn', 'tarn'), 'Fenn, out on the shore').not.toContain('Shut the door');
    expect.soft(first('gorm', 'farm'), "Gorm, at his farm with smoke at its roof").not.toContain('One chimney smoking');
  });

  it('has Halla say who is to be found out in the wild, truthfully, once there is a fire to gossip by', () => {
    const sim = game('inn', 160, 130);
    sim.state.flags['halla.met'] = true;
    stand(sim, 'halla', 14);
    expect(type(sim, 'ask halla about work')[0]).toContain('She found you, then');
    expect(Object.keys(sim.state.flags).filter((k) => k.startsWith('goal.'))).toEqual([]);
    const lit = thane('inn', 160, 130);
    lit.state.flags['halla.met'] = true;
    stand(lit, 'halla', 14);
    const said = type(lit, 'ask halla about work')[0];
    expect(said).toContain('Brekka the trapper. Old Ivar One-Glove');
    for (const who of ['brekka', 'ivar']) expect(lit.state.flags[`goal.${who}`], who).toBe(wildId(...homes(content)[who]));
    // What is said in the valley of where Runa lives ("out past the old watchtower", "the next place
    // down the south road") has to stay true of where the country puts her.
    const at = homes(content);
    const tower = content.frontier!.grid.tower;
    expect(at.runa).toEqual([tower[0], tower[1] + 1]);
    expect(Object.keys(at).sort()).toEqual(['brekka', 'ivar', 'runa']);
  });

  it('lets Marta be asked about Ivar, before and after', () => {
    const sim = game();
    sim.state.flags['hall.sat'] = sim.state.flags['marta.met'] = true;
    sim.enterRoom('hall', 200, 122);
    sim.drain();
    expect(type(sim, 'ask elder about ivar')[0]).toContain('a bear had him');
    expect(type(sim, 'ask elder about sheep')[0]).toContain('a child to keep');
    sim.state.flags['quest:message'] = 3;
    expect(type(sim, 'ask elder about ivar')[0]).toContain("there's a chair by this hearth");
    sim.state.flags['hearth.lit'] = true;
    expect(type(sim, 'ask elder about sheep')[0]).toContain('I count them');
    expect(type(sim, 'ask elder about snow')[0]).toContain('colder every day');
    expect(type(sim, 'ask elder about shield')[0]).toContain('I would sooner that than have it down');
    expect(type(sim, 'ask elder about the arch')[0]).toContain('wish you had not asked');
    // Ivar says she sang once. She says otherwise.
    expect(type(sim, 'ask elder about the rhyme')[0]).toContain("I don't sing");
  });

  it('shows what is under the ice at the Sunken Bell to whoever asks with the right word', () => {
    const sim = game('bellmere', 160, 160);
    sim.teach('word:orun');
    expect(type(sim, 'orun')[0]).toContain('roped together');
  });

  it('never names a place twice over', () => {
    for (let x = -6; x <= 6; x++)
      for (let y = -6; y <= 6; y++) {
        const name = roomOf(content, wildId(x, y))?.name ?? '';
        const [first, ...rest] = name.split(' ');
        expect(rest.some((w) => w.length > 3 && first.toLowerCase().includes(w.toLowerCase())), name).toBe(false);
      }
  }, 120_000);
});

describe('the thaw, where it can be seen', () => {
  const shown = (sim: Sim, room: string): string[] => {
    const sc = content.rooms[room].scene;
    return [...sc.props, ...(sc.when ?? []).filter((w) => all(sim, w.if)).flatMap((w) => w.props ?? [])].map((p) => `${p.t}${p.v ? ':' + p.v : ''}`);
  };

  it('keeps a cold roof cold, lights it with the hearth, and thaws it with the winter', () => {
    const sim = game('village');
    expect(shown(sim, 'village')).toContain('hall:cold');
    expect(shown(sim, 'village')).not.toContain('hall:smoke');
    expect(shown(sim, 'farm')).not.toContain('hall:smoke');
    sim.state.flags['hearth.lit'] = true;
    expect(shown(sim, 'village')).toContain('hall');
    expect(shown(sim, 'village')).not.toContain('hall:cold');
    expect(shown(sim, 'farm')).toContain('hall:smoke');
    const gone = (id: string): number => thawDrawn(sim, id);
    expect(gone('village')).toBe(0);
    // The winter breaking far to the north changes nothing here until the thaw has come south.
    sim.state.flags['winter.broken'] = true;
    expect(gone('village')).toBe(0);
    sim.state.flags['thaw.home'] = true;
    for (const room of ['village', 'farm']) {
      expect(shown(sim, room), room).toContain('hall:thaw');
    }
    // The square is brown and wet; the fields are only going soft, as they are said to be.
    expect([gone('village'), gone('farm')]).toEqual([2, 1]);
    // A thawed picture is a different picture, and can still be walked about in.
    const before = game('village').scene('village');
    const after = sim.scene('village');
    let changed = 0;
    for (let i = 0; i < after.ramp.length; i++) if (after.ramp[i] !== before.ramp[i]) changed++;
    expect(changed).toBeGreaterThan(2000);
    sim.enterRoom('village', 160, 150);
    expect(type(sim, 'look')[0]).toContain('brown and wet');
  });

  it('lets the children out, who are busy, and have built the Elder', () => {
    const winter = game('village', 160, 150);
    expect(winter.rs.actors.map((a) => a.ref).sort()).toEqual(['odd', 'sigga']);
    expect(type(winter, 'look at snowman')[0]).toBe(content.text.notHere);

    // Lit hearths are not enough to let them out: it is still the coldest winter anyone can remember.
    expect(thane('village').rs.actors.map((a) => a.ref).sort()).toEqual(['hild', 'odd', 'sigga']);

    const sim = thane('ford');
    Object.assign(sim.state.flags, { 'winter.broken': true, 'thaw.home': true });
    sim.enterRoom('village', 250, 160);
    sim.drain();
    expect(sim.rs.actors.map((a) => a.ref).sort()).toEqual(['boy', 'girl', 'hild', 'odd', 'sigga']);
    sim.step([{ t: 'say', line: 'talk to the girl' }]);
    const ev = sim.drain();
    expect(says(ev)[0]).toContain("It's the Elder");
    // Said in passing: children do not hold conversations with menus.
    expect(ev.some((e) => e.t === 'talk')).toBe(false);
    expect(type(sim, 'talk to boy')[0]).toContain('Are you the Thane');
    expect(type(sim, 'look at the snowman')[0]).toContain('a very straight back, and a scrap of purple wool at its neck');
    expect(type(sim, 'kick the snowman')[0]).toContain('you cannot');
    expect(type(sim, 'ask girl about elder')[0]).toContain('Tova gave us the wool');
  });

  it('empties the square for the feast, and fills it again afterward', () => {
    const sim = thane('ford');
    Object.assign(sim.state.flags, { 'winter.broken': true, 'coal.given': true, 'thaw.home': true, 'hall.thaw': true });
    sim.enterRoom('village', 160, 150);
    expect(sim.rs.actors.filter((a) => a.kind === 'npc')).toEqual([]);
    expect(type(sim, 'look')[0]).toContain('There is nobody about');
    for (const room of ['inn', 'pinewood', 'farm']) {
      sim.enterRoom(room, 160, 150);
      expect(sim.rs.actors.filter((a) => a.kind === 'npc'), room).toEqual([]);
    }
    sim.enterRoom('hall', 160, 130);
    expect(sim.rs.actors.map((a) => a.ref).sort()).toEqual(['fenn', 'gorm', 'halla', 'marta', 'odd', 'sigga', 'toke', 'tova']);
    sim.state.flags['hall.thaw'] = false;
    sim.enterRoom('village', 160, 150);
    expect(sim.rs.actors.map((a) => a.ref).sort()).toEqual(['boy', 'girl', 'hild', 'odd', 'sigga']);
  });

  it('comes south behind whoever ended the winter: at once if they walk, half a day late if a coal carried them', async () => {
    const { DAY_LENGTH } = await import('../src/engine/sim');
    // The coal given away: there is nothing to do but walk, and the thaw is home long before the Thane.
    const walked = thane('ford');
    Object.assign(walked.state.flags, { 'winter.broken': true, 'coal.given': true, 'winter.tick': walked.state.tick });
    walked.enterRoom('hanging', 160, 150);
    expect(walked.state.flags['thaw.home']).toBe(true);
    expect(walked.state.flags['hall.thaw']).toBe(true);
    // The sun's name said, and the coal kept: breathed on, it has the Thane home before the weather.
    const carried = thane('hollow');
    Object.assign(carried.state.flags, { 'winter.broken': true, 'sol.said': true, 'winter.tick': carried.state.tick });
    expect(type(carried, 'breathe on the coal').join(' ')).toContain('frost on the inside of the shutters, as there was when you left');
    expect(carried.state.room).toBe('hall');
    expect(carried.state.flags['thaw.home']).toBeUndefined();
    carried.enterRoom('ford', 160, 150);
    expect(type(carried, 'look')[0]).not.toContain('rotten ice');
    carried.state.tick += DAY_LENGTH / 2;
    carried.enterRoom('ford', 160, 150);
    expect(carried.state.flags['thaw.home']).toBe(true);
    expect(type(carried, 'look')[0]).toContain('rotten ice');
  });

  // GAME: when the thaw arrives it does not move anybody. `thawComes` (src/game/behaviours.ts) sets
  // `thaw.home` and `hall.thaw` from the game's rule for arriving anywhere (src/game/content.ts,
  // `{ enter: true, if: [{ flag: 'winter.broken' }, ...], do: [{ run: 'thawComes' }] }`), which runs
  // after the room's people have been set out, and it does not muster them again. For a Thane who
  // said the sun's name and came home by the coal, the thaw is half a day behind: it arrives on
  // whichever screen they next walk into after that, and if that screen is one of Hollowmere's it is
  // wrong until they leave it and come back. In the square the description says "There is nobody
  // about", with Sigga and Odd standing there; Sigga, spoken to, "is cutting bread at the long table".
  // In the hall it says everybody in Hollowmere is at the long table, and only Marta and Tova are in
  // the room. (`thawComes` wants a muster, or the rule wants to run before the room is peopled.)
  it('finds everybody where the story says they are on the very screen the thaw arrives in', async () => {
    const { DAY_LENGTH } = await import('../src/engine/sim');
    for (const room of ['village', 'hall']) {
      const sim = thane('hall');
      Object.assign(sim.state.flags, { 'winter.broken': true, 'sol.said': true, 'quest:north': 7, 'winter.tick': sim.state.tick });
      sim.state.tick += DAY_LENGTH / 2;
      sim.enterRoom(room, 160, 140);
      expect(sim.state.flags['hall.thaw']).toBe(true);
      const here = sim.rs.actors.filter((a) => a.kind === 'npc').map((a) => a.ref).sort();
      expect.soft(here, `in the ${room}, as the thaw comes`).toEqual(room === 'village' ? [] : ['fenn', 'gorm', 'halla', 'marta', 'odd', 'sigga', 'toke', 'tova']);
    }
  });

  it('stills the air once the winter has broken', () => {
    const sim = game();
    expect(all(sim, content.calm)).toBe(false);
    sim.state.flags['hearth.lit'] = true;
    expect(all(sim, content.calm)).toBe(false);
    sim.state.flags['winter.broken'] = true;
    expect(all(sim, content.calm)).toBe(true);
  });

  it('hangs the snow in the air where the wind stops, and lets it fall once the word has ended', () => {
    // How many flakes hang, fixed, in each of the still places: none of them anywhere else.
    const hung = Object.values(content.rooms).filter((r) => r.hung).map((r) => r.id).sort();
    expect(hung).toEqual(['hanging', 'hollow', 'windend']);
    expect(content.rooms.windend.hung!).toBeLessThan(content.rooms.hanging.hung!);
    // The curtain of it across the way is part of the picture only while the word is being said.
    const sim = game('hanging');
    const curtains = (): number => [...(content.rooms.hanging.scene.when ?? [])].filter((w) => all(sim, w.if)).flatMap((w) => w.props ?? []).filter((p) => p.t === 'hangsnow').length;
    expect(curtains()).toBeGreaterThan(0);
    sim.state.flags['winter.broken'] = true;
    expect(curtains()).toBe(0);
  });
});

describe('things written by hand, out in the generated country', () => {
  const placed = [...sights(content)];
  /** A game standing beside a sight, in daylight, with nothing about that bites, and every word known. */
  const beside = (id: string): { sim: Sim; room: string } => {
    const [room] = placed.find(([, s]) => s.id === id)!;
    const sim = game();
    sim.enterRoom(room, 160, 150);
    const thing = sim.things().find((t) => t.id === id)!;
    sim.p.x = thing.x + (thing.x > 160 ? -16 : 16);
    sim.p.y = Math.min(165, thing.y + 2);
    sim.rs.actors = [];
    sim.teach('word:orun');
    sim.drain();
    return { sim, room };
  };

  it('each stands once, in country of a kind that suits it, far enough out', () => {
    const all9 = content.frontier!.sights!;
    expect(placed.map(([, s]) => s.id).sort()).toEqual(all9.map((s) => s.id).sort());
    expect(new Set(placed.map(([cell]) => cell)).size).toBe(all9.length);
    const lived = Object.values(homes(content)).map(([x, y]) => wildId(x, y));
    for (const [cell, s] of placed) {
      const [x, y] = cell.split('_').slice(1).map(Number);
      expect(s.biomes, s.id).toContain(kindAt(content, x, y));
      expect(Math.max(Math.abs(x), Math.abs(y)) - 1, s.id).toBeGreaterThanOrEqual(s.minDepth ?? 1);
      expect(lived, s.id).not.toContain(cell);
      // And the place is known by its name, and says in its description that something is there.
      const room = roomOf(content, cell)!;
      expect(room.name).toBe(s.name);
      expect(room.look).toContain(s.seen);
    }
    // The stone on the old road stands north of the valley, the way the footprints go; and the ferry post east, toward the Sunken Bell.
    expect(Number(placed.find(([, s]) => s.id === 'roadstone')![0].split('_')[2])).toBeLessThan(0);
    expect(Number(placed.find(([, s]) => s.id === 'ferry')![0].split('_')[1])).toBeGreaterThan(0);
  });

  it('each answers what it offers, and shows something more to ORUN', () => {
    for (const s of content.frontier!.sights!) {
      const { sim } = beside(s.id);
      expect(type(sim, `look at ${s.thing.nouns[0] === 'inn' ? 'kettle' : s.thing.nouns[0]}`)[0], s.id).toBeTruthy();
      for (const line of s.thing.try ?? []) {
        const said = type(sim, line);
        expect(said.length, `${s.id}: ${line}`).toBeGreaterThan(0);
        expect(content.fallbacks, `${s.id}: ${line}`).not.toContain(said[0]);
      }
      sim.p.cd = {};
      expect(type(beside(s.id).sim, 'orun')[0], s.id).toMatch(/^ORUN\./);
    }
  });

  it('can each be come upon and tried by somebody who only types, from across the picture', () => {
    for (const [room, s] of placed) {
      const shell = playing(room, 160, 140);
      shell.sim.rs.actors = [];
      const said = typed(shell, s.thing.try![0]);
      expect(said.length, s.id).toBeGreaterThan(0);
      expect(said, s.id).not.toContain(content.text.notClose);
      expect(shell.sim.p.dead, s.id).toBe(false);
    }
  });

  it('boils a kettle for whoever lights the fire under it', () => {
    const { sim, room } = beside('kettle');
    sim.p.hp = 10;
    expect(type(sim, 'drink from the kettle')[0]).toContain('It wants a fire');
    expect(type(sim, 'light the fire')[0]).toContain('begins to tick, and then to sing');
    expect(sim.p.hp).toBeCloseTo(30, 0);
    expect(type(sim, 'light the fire')[0]).toContain('Let it burn down');
    const sc = roomOf(content, room)!.scene;
    expect((sc.when ?? []).filter((w) => all(sim, w.if)).flatMap((w) => w.props ?? []).filter((p) => p.t !== 'far').map((p) => p.v)).toEqual(['kettle']);
  });

  it('warms whoever lights the old oven, and hangs a light out for somebody else', () => {
    // Not counting what is seen far off on the horizon (Hollowmere's smoke, say).
    const lit = (room: string, sim: Sim): string[] => (roomOf(content, room)!.scene.when ?? []).filter((w) => all(sim, w.if)).flatMap((w) => w.props ?? []).filter((p) => p.t !== 'far').map((p) => p.v!);
    const oven = beside('oven');
    oven.sim.p.hp = 10;
    expect(type(oven.sim, 'eat the loaf')[0]).toContain('different teeth');
    expect(lit(oven.room, oven.sim)).toEqual([]);
    expect(type(oven.sim, 'light the fire')[0]).toContain('like a slow breath');
    expect(oven.sim.p.hp).toBeCloseTo(25, 0);
    expect(type(oven.sim, 'light the oven')[0]).toContain('Stand by it a while');
    expect(oven.sim.p.hp).toBeCloseTo(25, 0);
    expect(lit(oven.room, oven.sim)).toEqual(['lit']);
    const lamp = beside('lamp');
    expect(type(lamp.sim, 'light the lantern')[0]).toContain('never meant for you');
    expect(type(lamp.sim, 'look at the lantern')[0]).toContain('is burning');
    expect(lit(lamp.room, lamp.sim)).toEqual(['lamplit']);
  });

  it('answers a wish, and a climb, according to how the winter stands', () => {
    const before = beside('wishes').sim;
    expect(type(before, 'make a wish')[0]).toContain('add your voice');
    expect(type(before, 'make a wish')[0]).toContain('One stone each');
    const after = beside('wishes').sim;
    after.state.flags['winter.broken'] = true;
    expect(type(after, 'make a wish')[0]).toContain('THANK YOU');
    const cold = beside('lookout').sim;
    expect(type(cold, 'climb the pegs')[0]).toContain('one thread of smoke');
    cold.state.flags['hearth.lit'] = true;
    expect(type(cold, 'climb the ladder')[0]).toContain('all eleven of its roofs');
    cold.state.flags['winter.broken'] = true;
    expect(type(cold, 'climb the pegs')[0]).toContain('bending now, because there is a wind');
    // And the stone on the old road shows the same footprints that lie beyond the gate.
    const road = beside('roadstone').sim;
    expect(type(road, 'orun')[0]).toContain('Here the small ones are still keeping up, and still going straight');
    road.state.flags['winter.broken'] = true;
    road.p.cd = {};
    expect(type(road, 'orun')[0]).toContain('You know where they stop');
  });

  it('lets a door with no house be knocked at and gone through', () => {
    const { sim } = beside('door');
    expect(type(sim, 'knock on the door')[0]).toContain('Nobody answers');
    expect(type(sim, 'open the door')[0]).toContain('wipe your boots');
    expect(type(sim, 'go through the door')[0]).toContain('same snow on both sides');
    expect(type(sim, 'read the notches')[0]).toContain('LITTLE ODA');
  });

  it('lets a sleeping bear lie, or does not', () => {
    const { sim } = beside('sleeper');
    expect(type(sim, 'pet the hump')[0]).toContain('patted a sleeping bear and lived');
    expect(sim.rs.actors.length).toBe(0);
    expect(type(sim, 'dig into the hump')[0]).toContain('goes on standing up');
    expect(sim.rs.actors.map((a) => a.ref)).toEqual(['bear']);
    expect(type(sim, 'look at the hump')[0]).toContain('trampled hollow');
  });

  it('sends a stray ewe home to Gorm, and a carved horse to somebody the right size for it', () => {
    const { sim } = beside('stray');
    expect(type(sim, 'look at the sheep')[0]).toContain('a G in a ring');
    expect(type(sim, 'pet the sheep')[0]).toContain('you now have a sheep');
    expect(sim.p.inv.ewe).toBe(1);
    // Gorm is at his farm once the fires are lit.
    Object.assign(sim.state.flags, { 'gorm.met': true, 'hearth.lit': true, 'quest:hearth': 5 });
    sim.enterRoom('farm', 160, 140);
    const gorm = sim.rs.actors.find((a) => a.ref === 'gorm')!;
    sim.p.x = gorm.x - 12;
    sim.p.y = gorm.y;
    const gold = sim.p.gold;
    expect(type(sim, 'give the ewe to gorm').join(' ')).toContain('I can count to four again');
    expect(sim.p.inv.ewe).toBeUndefined();
    expect(sim.p.gold).toBe(gold + 9);
    expect(type(sim, 'look at the sheep')[0]).toContain('Four ewes');
    const farm = content.rooms.farm.scene;
    expect((farm.when ?? []).filter((w) => all(sim, w.if)).flatMap((w) => w.props ?? []).filter((p) => p.t === 'sheep').length).toBe(1);

    const sled = beside('sledge').sim;
    expect(type(sled, 'open the sledge')[0]).toContain('a horse the length of your hand');
    expect(sled.p.inv.toyhorse).toBe(1);
    Object.assign(sled.state.flags, { 'hearth.lit': true, 'winter.broken': true, 'thaw.home': true });
    sled.enterRoom('village', 260, 160);
    expect(type(sled, 'give the horse to the boy')[0]).toContain('Somebody loved this');
    expect(sled.p.inv.toyhorse).toBeUndefined();
    type(sled, 'talk to the boy');
    expect(type(sled, 'talk to the boy').join(' ')).toContain("He's called Ear");
  });
});

describe('the hollow', () => {
  /** A Thane with the ring, the coal and all four words, who has followed the footprints to where they end. */
  const ready = (): Sim => {
    const sim = thane('ford');
    sim.state.flags['quest:north'] = 5;
    for (const w of ['veth', 'iska', 'orun', 'sol']) sim.teach(`word:${w}`);
    sim.drain();
    sim.enterRoom('hollow', 160, 150);
    return sim;
  };
  const rested = (sim: Sim): void => void (sim.p.cd = {});
  const deeds = (sim: Sim): string => {
    sim.drain();
    sim.step([{ t: 'say', line: 'deeds' }]);
    const page = sim.drain().find((e) => e.t === 'page');
    return page && page.t === 'page' ? page.lines.join(' ') : '';
  };

  it('finds her saying the one word, shows what is under her hands, and thinks twice about what could be done', () => {
    const sim = ready();
    const arriving = says(sim.drain()).join(' ');
    expect(arriving).toContain('She is saying ISKA, ISKA, ISKA, without a breath between');
    expect(arriving).toContain('You look at your own hand');
    expect(sim.state.flags['quest:north']).toBe(6);
    expect(sim.rs.actors.map((a) => a.ref)).toEqual(['kneeler']);
    expect(type(sim, 'look at the boy')[0]).toContain('There is nothing under her hands that you can see');
    // Nothing wakes or burns while that word is being said.
    expect(type(sim, 'give the coal to the woman')[0]).toContain('She does not look at it');
    expect(type(sim, 'breathe on the coal')[0]).toContain('dull as an old eye');
    expect(sim.state.room).toBe('hollow');
    expect(type(sim, 'listen')[0]).toContain('ISKA, ISKA, ISKA');
    expect(type(sim, 'orun')[0]).toContain('halfway out of him, not finished');
    expect(type(sim, 'look at the boy')[0]).toContain('his breath');
    // The sun's name is thought about before it is said: the first time, the word is not spent, and nothing is ended.
    expect(type(sim, 'sol')[0]).toContain('You have not said it');
    expect(sim.p.cd['word:sol'] ?? 0).toBe(0);
    expect(sim.state.flags['winter.broken']).toBeUndefined();
    expect(sim.rs.actors.map((a) => a.ref)).toEqual(['kneeler']);
    // And the boy could be carried off from under her hands, and is not.
    expect(type(sim, 'take the boy')[0]).toContain('You take your hands back');
    expect(sim.state.room).toBe('hollow');
    expect(type(sim, 'attack the woman')).toEqual(['No.']);
    expect(type(sim, 'take the ring')[0]).toContain('It is like yours');
  });

  it('can be ended with her own word, said with her, and the way home given away', () => {
    const sim = ready();
    type(sim, 'orun');
    const joined = type(sim, 'iska').join(' ');
    expect(joined).toContain('For the space of one word there are two people holding him');
    expect(joined).toContain('Her lips stop');
    expect([sim.p.x, sim.p.y]).toEqual([160, 130]);
    expect(type(sim, 'look')[0]).toContain('held up now by nothing but you');
    expect(type(sim, 'talk to the woman')[0]).toContain('She is looking at you, and at the ring on your hand');
    // Nobody walks away from a sky they are holding up; and there is nobody left to say the sun's name to.
    walk(sim, 0, 1, 60);
    expect([sim.p.x, sim.p.y]).toEqual([160, 130]);
    rested(sim);
    expect(type(sim, 'sol')[0]).toContain('nobody left to say it to');
    expect(sim.state.flags['sol.said']).toBeUndefined();
    expect(type(sim, 'take the boy')[0]).toContain('He is not yours to carry');
    // The coal is the Thane's own way home. It takes one, and what one can carry.
    expect(type(sim, 'breathe on the coal')[0]).toContain('It takes one, and what one can carry');
    expect(sim.p.inv.ember).toBe(1);
    const score = sim.state.score;
    const end = type(sim, 'give the coal to the woman').join(' ');
    expect(end).toContain('In her hands the coal wakes');
    expect(end).toContain('the print of two knees, and you');
    expect(end).toContain("You did not say the sun's name. It comes up anyway.");
    expect(sim.p.inv.ember).toBeUndefined();
    expect(sim.p.inv.ring).toBe(1);
    expect(sim.rs.actors).toEqual([]);
    expect(sim.state.flags['coal.given']).toBe(true);
    expect(sim.state.flags['winter.broken']).toBe(true);
    expect(sim.state.flags['quest:north']).toBe(7);
    expect(sim.state.score).toBe(score + 25);
    expect(type(sim, 'look')[0]).toContain('the print of two knees, and you');
    expect(deeds(sim)).toContain('gave away the way home');
    // She is home before the Thane has left the hanging country, and Hollowmere has carried her up to the barrow.
    sim.enterRoom('barrow', 160, 140);
    expect(sim.state.flags['thaw.home']).toBe(true);
    expect(type(sim, 'look')[0]).toContain('trodden into slush by a great many feet');
    expect(type(sim, 'look at the door')[0]).toContain('the marks of rollers in the slush');
    rested(sim);
    expect(type(sim, 'orun')[0]).toContain('The place that was kept swept is not empty any more');
    rested(sim);
    expect(type(sim, 'orun')[0]).toContain('The floor has been swept round them');
    // The feast is not over until the Thane has sat down at it: Marta tells the rest later.
    sim.state.flags['hall.thaw'] = false;
    sim.enterRoom('hall', 200, 124);
    stand(sim, 'marta', -10);
    expect(type(sim, 'ask the elder about the barrow')[0]).toContain('She came by the coal, onto my hearthstone, with the boy in her arms');
  });

  it("can be ended with the sun's name, which she cannot bear, and which leaves the boy with nobody but the Thane", () => {
    const sim = ready();
    type(sim, 'orun');
    type(sim, 'sol');
    rested(sim);
    const end = type(sim, 'sol').join(' ');
    expect(end).toContain('She cannot bear it');
    expect(end).toContain('There is nobody with him but you');
    expect(sim.rs.actors).toEqual([]);
    expect(sim.state.flags['sol.said']).toBe(true);
    expect(sim.state.flags['winter.broken']).toBe(true);
    expect(sim.state.flags['coal.given']).toBeUndefined();
    expect(sim.state.flags['quest:north']).toBe(7);
    expect(sim.p.inv.ember).toBe(1);
    expect(type(sim, 'look')[0]).toContain('He has finished his breath. A track goes off north into the white');
    expect(deeds(sim)).toContain('ended the longest winter there ever was');
    // Her word is only a word now.
    expect(type(sim, 'iska')[0]).toContain('for as long as one word lasts');
    // He can be left. Or lifted: but it is a very long way home on foot, and only the coal is quicker.
    const coal = sim.p.inv.ember;
    delete sim.p.inv.ember;
    [sim.p.x, sim.p.y] = [160, 148];
    expect(type(sim, 'take the boy')[0]).toContain('You would need another way home than walking');
    expect(sim.state.room).toBe('hollow');
    sim.p.inv.ember = coal;
    const home = type(sim, 'take the boy').join(' ');
    expect(home).toContain('"He can have my blanket."');
    expect(home).toContain('He can have it. I\'ll go on sweeping the rest of it.');
    expect(sim.state.room).toBe('hall');
    expect(sim.state.flags['boy.home']).toBe(true);
    expect(sim.p.inv.ember).toBe(1);
    // The coal has carried somebody, and the thaw is still half a day behind.
    expect(sim.state.flags['thaw.home']).toBeUndefined();
    sim.enterRoom('ford', 160, 150);
    expect(type(sim, 'breathe on the coal')[0]).toContain('gone grey');
    sim.enterRoom('hollow', 160, 150);
    expect(type(sim, 'look')[0]).toContain('a smaller hollow in front of them');
    expect(type(sim, 'look at the boy')).toEqual([content.text.notHere]);
    // One night by the Elder's hearth is enough for the thaw to come, however late the word ended.
    sim.enterRoom('hall', 160, 140);
    expect(sim.state.flags['thaw.home']).toBeUndefined();
    expect(type(sim, 'sleep').join(' ')).toContain('dripping off the eaves');
    expect(sim.state.flags['thaw.home']).toBe(true);
  });

  // GAME: the boy who is carried home is promised the swept place, and never gets it. STORY.md has
  // Marta give it to him; in the game she says "There is a place swept... He shall have it, and I
  // shall go on sweeping the rest" (src/game/data/rooms/north.ts, `hollow`, the TAKE rule that sets
  // `boy.home`), and that is the last that is heard of him. At the barrow (rooms/world.ts, `barrow`)
  // nothing looks at `boy.home`: ORUN still shows "one place among them, swept clean, with nobody in
  // it" (the `{ flag: 'sol.said' }` rule), the look still has one pair of boot-prints going up and
  // coming back, and asked about the barrow Marta says (src/game/data/cast.ts, `marta.topics.barrow`,
  // `[{ flag: 'sol.said' }, THAW]`) that it is not for anybody to say that nobody is coming. The
  // barrow, and Marta, want a telling for a Thane who brought him home.
  it('gives the boy who is carried home the place that was kept swept', async () => {
    const { DAY_LENGTH } = await import('../src/engine/sim');
    const sim = ready();
    type(sim, 'orun');
    type(sim, 'sol');
    rested(sim);
    type(sim, 'sol');
    [sim.p.x, sim.p.y] = [160, 148];
    type(sim, 'take the boy');
    expect(sim.state.flags['boy.home']).toBe(true);
    // The morning after, wherever the night was spent, he is taken up; and the thaw comes home behind it.
    sim.passTime(DAY_LENGTH);
    sim.enterRoom('village', 160, 150);
    sim.enterRoom('barrow', 160, 140);
    expect(sim.state.flags['boy.laid']).toBe(true);
    expect(sim.state.flags['thaw.home']).toBe(true);
    rested(sim);
    expect(type(sim, 'orun')[0]).not.toContain('with nobody in it');
  });

  it('lets the dead stop walking once the word has ended, everywhere, and tells of it', async () => {
    const { DAY_LENGTH } = await import('../src/engine/sim');
    const undead = (sim: Sim): number => sim.rs.actors.filter((a) => content.enemies[a.ref]?.undead).length;
    // A dead wood near the valley, and any country at night.
    let wood = '';
    for (let r = 3; r < 9 && !wood; r++)
      for (let y = -r; y <= r && !wood; y++)
        for (let x = -r; x <= r && !wood; x++)
          if (Math.max(Math.abs(x), Math.abs(y)) === r && kindAt(content, x, y) === 'deadwood' && roomOf(content, wildId(x, y))?.spawns?.some((sp) => sp.when !== 'night' && content.enemies[sp.kind].undead)) wood = wildId(x, y);
    const sim = thane('ford');
    sim.state.tick = Math.round(DAY_LENGTH * 0.7);
    expect(sim.atRest()).toBe(false);
    // And somewhere near home that something walks only by night.
    let dark = '';
    for (let x = 3; x < 9 && !dark; x++) for (let y = -2; y <= 2 && !dark; y++) if (roomOf(content, wildId(x, y))?.spawns?.some((sp) => sp.when === 'night')) dark = wildId(x, y);
    for (const room of [wood, dark, 'dolmen', 'northgate', nearestVault().vault]) {
      sim.enterRoom(room, 160, 150);
      expect(undead(sim), room).toBeGreaterThan(0);
    }
    Object.assign(sim.state.flags, { 'gate.open': true, 'winter.broken': true });
    expect(sim.atRest()).toBe(true);
    for (const room of [wood, 'wild_3_0', 'dolmen', 'northgate', nearestVault().vault]) {
      sim.enterRoom(room, 160, 150);
      expect(undead(sim), room).toBe(0);
    }
    // Nothing brings one back, either; the living are as they were.
    sim.enterRoom('farm', 100, 150);
    sim.spawn('wight', 140, 150);
    expect(sim.rs.actors.filter((a) => a.kind === 'enemy')).toEqual([]);
    sim.spawn('wolf', 140, 150);
    expect(sim.rs.actors.filter((a) => a.kind === 'enemy').map((a) => a.ref)).toEqual(['wolf']);
    sim.enterRoom('pinewood', 200, 132);
    expect(sim.rs.actors.filter((a) => a.kind === 'enemy').length).toBe(2);
    // Where they walked, they have sat down, facing the way they were going.
    sim.enterRoom(wood, 160, 150);
    const said = type(sim, 'look')[0];
    expect([content.frontier!.text.deadRestSeen!].flat().some((s) => said.includes(s))).toBe(true);
    // And there it is in the picture, sitting, seen from behind.
    expect((sim.room.scene.when ?? []).filter((w) => all(sim, w.if)).flatMap((w) => w.props ?? []).filter((p) => p.v === 'sit-up').length).toBe(1);
    expect(type(sim, 'look at the dead')[0]).toContain('It does not get up');
    sim.enterRoom('northgate', 160, 150);
    expect(type(sim, 'look')[0]).toContain('like men at the end of a long watch');
    sim.teach('word:sol');
    expect(type(sim, 'sol')[0]).toContain('They sit with their heads against the stone');
    sim.state.flags['tree.cut'] = true;
    sim.enterRoom('hangtree', 160, 160);
    sim.rs.actors = [];
    expect(type(sim, 'look')[0]).toContain('as if in a bed');
    // And the people out there have noticed.
    sim.enterRoom(wildId(...homes(content).brekka), 160, 140);
    stand(sim, 'brekka', 14);
    sim.state.flags['brekka.met'] = true;
    expect(type(sim, 'ask brekka about the dead')[0]).toContain('by moonlight');
  });
});

describe('the road north, between the Table and the Gate', () => {
  it('answers questions asked of nobody with what the hero knows, and sends them to people who would know', () => {
    const sim = thane('wild_2_1', 160, 150);
    sim.rs.actors = [];
    expect(type(sim, 'who are the reavers?')[0]).toContain('Somebody who has been here longer than you may know');
    expect(type(sim, 'what do the dead want')[0]).toContain('walking north');
    expect(type(sim, 'why do the dead walk north?')[0]).toContain('walking north');
    expect(type(sim, 'who is fenn')[0]).toContain('nobody here to ask');
    sim.spawn('wight', 100, 150);
    expect(type(sim, 'what does it want?')[0]).toContain('walking north');
    // Somebody who knows is asked instead.
    const inn = thane('inn', 160, 130);
    stand(inn, 'halla', 16);
    expect(type(inn, 'who are the reavers?')[0]).toContain('Eldmark folk');
    // Ordinary lines that happen to be questions still do what they did.
    expect(type(inn, 'how much is the ale')[0]).toContain('Ale is a silver');
    expect(type(inn, 'which way is home')[0]).not.toContain('nobody here to ask');
  });

  it('lets the dead walk on north, spread out, and turn only on somebody who comes close', () => {
    const sim = thane('wild_1_-5', 300, 190);
    sim.rs.actors = [];
    sim.spawn('wight', 120, 160);
    sim.spawn('wight', 128, 162);
    const [a, b] = sim.rs.actors.filter((k) => k.ref === 'wight');
    for (let t = 0; t < 120; t++) sim.step([]);
    expect(a.y).toBeLessThan(160);
    expect(Math.abs(a.x - b.x)).toBeGreaterThan(20);
    expect(a.ai.seen ?? 0).toBe(0);
    for (let t = 0; t < 2000; t++) sim.step([]);
    expect(sim.rs.actors.filter((k) => k.ref === 'wight' && !k.ai.gone)).toEqual([]);
  });

  it('shows the dead\'s own road between the walls, and the dead at the last wall', () => {
    const sim = thane('wild_1_-9', 160, 160);
    sim.rs.actors = [];
    expect(type(sim, 'look at the tracks')[0]).toContain('Not one comes back');
    expect(type(sim, 'follow the tracks')[0]).toContain('do not turn aside');
    sim.enterRoom('wild_1_-10', 160, 160);
    sim.rs.actors = [];
    expect(type(sim, 'look')[0]).toContain('faces to the rock');
    expect(type(sim, 'what do the dead want?')[0]).toContain('as far as the last wall');
  });

  it('lets a pass held by reavers be paid through, with everything the player carries', () => {
    let cell = '';
    // One of the passes further out, held as the marches have it: the first wall's are each their own.
    const own = content.frontier!.marches!.crossings ?? {};
    for (let y = -12; y <= 12 && !cell; y++)
      for (let x = -12; x <= 12 && !cell; x++)
        if (!own[`${x},${y}`] && roomOf(content, wildId(x, y))?.rules?.some((r) => r.do.some((e) => 'run' in e && e.run === 'payToll'))) cell = wildId(x, y);
    expect(cell).not.toBe('');
    const sim = thane(cell, 160, 190);
    sim.p.gold = 40;
    const held = sim.rs.actors.filter((k) => k.kind === 'enemy').length;
    expect(held).toBeGreaterThan(0);
    expect(type(sim, 'pay the toll')[0]).toContain('Every coin you have');
    expect(sim.p.gold).toBe(40);
    expect(type(sim, 'pay the toll')[0]).toContain('Nobody comes back through to pay twice');
    expect(sim.p.gold).toBe(0);
    expect(sim.rs.actors.filter((k) => k.kind === 'enemy' && k.act !== 'dead').length).toBe(0);
    sim.enterRoom(cell, 160, 190);
    expect(sim.rs.actors.filter((k) => k.kind === 'enemy').length).toBe(0);
  });

  it('has the reavers under the tree say why it is theirs, and warn before they fight', () => {
    const sim = thane('hangtree', 160, 190);
    const notes: string[] = [];
    for (let t = 0; t < 60; t++) {
      sim.step([{ t: 'move', dx: 0, dy: -1 }]);
      for (const e of sim.drain()) if (e.t === 'note' || e.t === 'say') notes.push(e.text);
    }
    expect(notes.join(' ')).toContain('Go round');
    expect(type(sim, 'ask the big man about the tree')[0]).toContain("My mother's up there");
  });
});

describe('the reavers\' dead', () => {
  it('get up and go north once they are cut down, as the reavers said; and after the thaw they lie', () => {
    const sim = thane('hangtree', 174, 150);
    sim.rs.actors = [];
    expect(type(sim, 'cut rope')[0]).toContain('lay them straight');
    expect(type(sim, 'look')[0]).toContain('laid straight in the snow');
    sim.enterRoom('wild_0_-5', 160, 150);
    sim.enterRoom('hangtree', 160, 190);
    sim.rs.actors = [];
    expect(type(sim, 'look')[0]).toContain('goes away north');
    sim.state.flags['winter.broken'] = true;
    expect(type(sim, 'look')[0]).toContain('They went north');
    const late = thane('hangtree', 174, 150);
    late.state.flags['winter.broken'] = true;
    late.rs.actors = [];
    type(late, 'cut rope');
    late.enterRoom('wild_0_-5', 160, 150);
    late.enterRoom('hangtree', 160, 190);
    late.rs.actors = [];
    expect(type(late, 'look')[0]).toContain('as if into a bed');
  });
});

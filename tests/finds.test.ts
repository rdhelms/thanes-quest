import { describe, expect, it } from 'vitest';
import { kindAt, parseWild, roomOf, wildId } from '../src/engine/frontier';
import { all } from '../src/engine/rules';
import { vaultAt } from '../src/engine/vaults';
import type { Sim } from '../src/engine/sim';
import { tellings } from '../src/engine/glimpse';
import { content } from '../src/game/content';
import { game, offered, thought, type } from './helpers';

// The finds: small problems out in the country, made of the world's own rules, each to be solved
// more than one way.

/** Every place within this many rings of home that holds each find, with the kind of country it is in. */
const placed = (() => {
  const out: Record<string, string[]> = {};
  for (let y = -8; y <= 8; y++)
    for (let x = -8; x <= 8; x++) {
      const room = roomOf(content, wildId(x, y));
      for (const t of room?.things ?? []) if (content.frontier!.finds!.some((f) => f.id === t.id)) (out[t.id] ??= []).push(room!.id);
    }
  return out;
})();

/** A game standing beside the nth place holding a find, in daylight, with nothing about that bites. */
function beside(id: string, n = 0, at = 16): Sim {
  const room = placed[id][n];
  const sim = game();
  sim.enterRoom(room, 160, 150);
  const thing = sim.things().find((t) => t.id === id)!;
  sim.p.x = thing.x + (thing.x > 160 ? -at : at);
  sim.p.y = Math.min(165, thing.y + 2);
  sim.rs.actors = [];
  sim.drain();
  return sim;
}

const knowing = (sim: Sim, ...what: string[]): Sim => {
  for (const w of what) sim.teach(w);
  sim.drain();
  sim.p.mp = sim.p.maxMp;
  return sim;
};

/** What is drawn for the find just now. */
const drawn = (sim: Sim): (string | undefined)[] =>
  (roomOf(content, sim.state.room)!.scene.when ?? []).filter((w) => all(sim, w.if)).flatMap((w) => w.props ?? []).filter((p) => ['icebox', 'hungpine', 'sunken'].includes(p.t)).map((p) => p.v);

describe('finds out in the country', () => {
  it('are met often, but never in the valley, never twice in one place, and only in country that suits them', () => {
    const finds = content.frontier!.finds!;
    for (const f of finds) expect(placed[f.id]?.length ?? 0, f.id).toBeGreaterThan(4);
    const cells = Object.values(placed).flat();
    expect(new Set(cells).size).toBe(cells.length);
    for (const [id, rooms] of Object.entries(placed))
      for (const room of rooms) {
        const [x, y] = parseWild(room)!;
        expect(finds.find((f) => f.id === id)!.biomes, room).toContain(kindAt(content, x, y));
        // And the place says in its description that something is there.
        expect([finds.find((f) => f.id === id)!.seen].flat().filter((s) => roomOf(content, room)!.look.includes(s)).length, room).toBe(1);
        // With nothing left over to fill in.
        expect(JSON.stringify(roomOf(content, room)), room).not.toMatch(/\{(here|purse|half|look|inside|orun|trinket|trinketName)\}/);
      }
  });

  it('answer everything they offer, and LOOK, and ORUN', () => {
    for (const f of content.frontier!.finds!) {
      const sim = knowing(beside(f.id), 'word:orun');
      expect(type(sim, `look at the ${f.thing.nouns[0]}`)[0], f.id).toBeTruthy();
      expect(type(sim, 'orun')[0], f.id).toMatch(/^ORUN\./);
      for (const line of f.thing.try ?? []) {
        const said = type(beside(f.id), line);
        expect(said.length, `${f.id}: ${line}`).toBeGreaterThan(0);
        expect(content.fallbacks, `${f.id}: ${line}`).not.toContain(said[0]);
      }
    }
  });
});

describe('a box frozen into the ice', () => {
  it('will not open until the ice is got out of the way, and says what would do it', () => {
    const sim = beside('icebox');
    expect(type(sim, 'open the box')[0]).toContain('Something warm would be quicker');
    expect(type(sim, 'melt the ice')[0]).toContain('nothing to melt it with');
    // What would do it is not on a button until it has been looked at and thought over.
    expect(offered(sim)).not.toContain('hack at the ice');
    expect(thought(sim)).toContain('hack at the ice');
    expect(drawn(sim)).toEqual([undefined]);
  });

  it('thaws for a flame, and gives up its silver', () => {
    const sim = knowing(beside('icebox'), 'flame');
    const silver = sim.p.gold;
    const mana = sim.p.mp;
    expect(type(sim, 'cast flame').join(' ')).toContain('steaming, in a puddle');
    expect(sim.p.mp).toBeLessThan(mana);
    expect(drawn(sim)).toEqual(['thawed']);
    expect(type(sim, 'open the box')[0]).toContain('The lid comes up stiffly');
    expect(drawn(sim)).toEqual(['open']);
    expect(sim.p.gold).toBeGreaterThan(silver);
    expect(type(sim, 'open the box')[0]).toContain('Empty');
    // "Melt the ice" is a flame, for somebody who knows one.
    const other = knowing(beside('icebox', 1), 'flame');
    expect(type(other, 'melt the ice').join(' ')).toContain('steaming, in a puddle');
  });

  it('costs nothing when the flame cannot be cast', () => {
    const sim = knowing(beside('icebox'), 'flame');
    sim.p.mp = 0;
    expect(type(sim, 'cast flame')[0]).toBe(content.text.noMana);
    expect(type(sim, 'open the box')[0]).toContain('frozen in to the hasp');
  });

  it('thaws for SOL, and for an hour by a fire, and for two with a blade', () => {
    const sol = knowing(beside('icebox'), 'word:sol');
    expect(type(sol, 'sol')[0]).toContain('noon in high summer');
    const fire = beside('icebox');
    fire.give('flint', 1);
    fire.drain();
    expect(thought(fire)).toContain('light a fire');
    const t = fire.state.tick;
    expect(type(fire, 'light a fire')[0]).toContain('most of an hour');
    expect(fire.state.tick - t).toBeGreaterThanOrEqual(400);
    const blade = beside('icebox');
    expect(type(blade, 'hack at the ice')[0]).toContain('best part of two hours');
    expect(type(blade, 'open the box')[0]).toContain('The lid comes up stiffly');
  });

  it('bursts for VETH, and half of what was in it goes into the snow', () => {
    const sim = knowing(beside('icebox'), 'word:veth');
    const silver = sim.p.gold;
    const said = type(sim, 'veth').join(' ');
    expect(said).toContain('bursts like a dropped pot');
    const half = Number(/pick (\d+) silver/.exec(said)![1]);
    expect(sim.p.gold - silver).toBe(half);
    expect(drawn(sim)).toEqual(['broken']);
    expect(type(sim, 'open the box')[0]).toContain('nothing left in it');
    // And from across the picture, the word is spent before it gets there.
    const far = knowing(beside('icebox', 1, 150), 'word:veth');
    expect(type(far, 'veth')[0]).toContain('spent before it got there');
  });

  it('answers what a player would type at it', () => {
    const sim = knowing(beside('icebox'), 'word:veth');
    expect(type(sim, 'kick the box')[0]).toContain('good two hours');
    expect(type(sim, 'look at the box')[0]).toBeTruthy();
    expect(type(sim, 'open it')[0]).toContain('frozen in to the hasp');
    expect(type(sim, 'say veth to the box')[0]).toContain('bursts like a dropped pot');
    const torch = beside('icebox', 1);
    torch.give('torch', 1);
    torch.drain();
    expect(type(torch, 'melt the ice with the torch')[0]).toContain('hold it to the ice');
  });

  it('is the wrong way round for ISKA', () => {
    const sim = knowing(beside('icebox'), 'word:iska');
    expect(type(sim, 'iska')[0]).toContain('That was the wrong way');
  });
});

describe('a bundle hung high in a pine', () => {
  it('cannot be reached or climbed to', () => {
    const sim = beside('bundle');
    expect(type(sim, 'take the bundle')[0]).toContain('twice your height');
    expect(type(sim, 'climb the tree')[0]).toContain('on your back');
    expect(drawn(sim)).toEqual([undefined]);
  });

  it('comes down for VETH, with meat and silver in it', () => {
    const sim = knowing(beside('bundle'), 'word:veth');
    const silver = sim.p.gold;
    expect(type(sim, 'veth').join(' ')).toContain('lands at your feet');
    expect(sim.p.inv.venison).toBe(1);
    expect(sim.p.gold).toBeGreaterThan(silver);
    expect(drawn(sim)).toEqual(['down']);
  });

  it('comes down to a good shot, which takes practice; and to a hatchet, which takes an hour', () => {
    const sim = beside('bundle');
    sim.give('bow', 1);
    sim.drain();
    expect(thought(sim)).toContain('shoot the bundle');
    sim.p.skills.archery.lv = 1;
    expect(type(sim, 'shoot the bundle')[0]).toContain('miss the cord by a finger');
    sim.p.skills.archery.lv = 8;
    expect(type(sim, 'shoot the bundle')[0]).toContain('takes the cord');
    expect(sim.p.inv.venison).toBe(1);
    const axe = beside('bundle', 1);
    axe.give('hatchet', 1);
    axe.drain();
    expect(thought(axe)).toContain('chop down the tree');
    expect(type(axe, 'chop down the tree')[0]).toContain('long hour');
    expect(drawn(axe)).toEqual(['felled']);
    expect(roomOf(content, axe.state.room)!.lookWhen!.find((w) => all(axe, w.if))!.look).toContain('lies along the snow beside its stump');
  });
});

describe('a sledge under the ice of a mere', () => {
  it('comes up for VETH, and is held by ISKA, and opened', () => {
    const sim = knowing(beside('sunk'), 'word:veth', 'word:iska');
    expect(type(sim, 'grab the box')[0]).toContain('got out of the way first');
    expect(type(sim, 'veth')[0]).toContain('comes up turning among the plates');
    expect(drawn(sim)).toEqual(['up']);
    expect(offered(sim)).toContain('grab the box');
    expect(type(sim, 'iska')[0]).toContain('like a loaf in a pan');
    expect(drawn(sim)).toEqual(['held']);
    const silver = sim.p.gold;
    expect(type(sim, 'open the box')[0]).toContain('You chip the lid free');
    expect(sim.p.gold).toBeGreaterThan(silver);
    expect(drawn(sim)).toEqual(['gone']);
  });

  it('sinks again if nothing holds it', () => {
    const sim = knowing(beside('sunk'), 'word:veth');
    type(sim, 'veth');
    sim.state.tick += 300;
    expect(drawn(sim)).toEqual(['under']);
    expect(type(sim, 'grab the box')[0]).toContain('got out of the way first');
  });

  it('can be grabbed out of the black water by hand, at a cost; and the ice broken with a blade', () => {
    const sim = beside('sunk');
    expect(type(sim, 'break the ice')[0]).toContain('most of an hour');
    const hp = sim.p.hp;
    expect(type(sim, 'grab the box')[0]).toContain('The cold takes your arm');
    expect(sim.p.hp).toBeLessThan(hp);
  });
});

describe('a hunter\'s store', () => {
  it('has its stones lifted off by the button that says so, and by any plain way of saying it', () => {
    expect(offered(beside('store'))).toContain('look stones');
    expect(thought(beside('store'))).toContain('lift the stones off');
    for (const line of ['lift the stones off', 'move the stones', 'dig under the stones', 'open the cairn']) expect(type(beside('store'), line)[0], line).toContain('You lift the stones off');
  });
});

describe('the words, said out in the country', () => {
  it('do to each kind of country what they would, where nothing else answers them', () => {
    const says = new Set<string>();
    for (const kind of ['pines', 'crags', 'ruin', 'mere']) {
      let room: string | undefined;
      for (let r = 3; r < 8 && !room; r++)
        for (let x = -r; x <= r && !room; x++) {
          const def = roomOf(content, wildId(x, r));
          if (kindAt(content, x, r) === kind && !vaultAt(content, x, r) && !(def?.things ?? []).some((t) => content.frontier!.finds!.some((f) => f.id === t.id))) room = def!.id;
        }
      const sim = knowing(game(room!), 'word:veth');
      sim.rs.actors = [];
      // (Well away from where a hole would be cut in the ice, which VETH said over it breaks open.)
      const hole = sim.room.things?.find((t) => t.id === 'hole');
      if (hole) sim.p.x = hole.x > 160 ? 30 : 290;
      const said = type(sim, 'veth')[0];
      expect(said, kind).toMatch(/^VETH\./);
      expect(content.frontier!.wordSays![kind].veth.flatMap(tellings), kind).toContain(said);
      says.add(said);
    }
    expect(says.size).toBe(4);
  });
});

describe('the vaults under the ruined towers', () => {
  const vaults = Object.values(placed).length ? (() => {
    const out: string[] = [];
    for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) if (roomOf(content, `crypt_${x}_${y}`)) out.push(`crypt_${x}_${y}`);
    return out;
  })() : [];

  it('show their trap to ORUN, and it is then stepped round', () => {
    const trapped = vaults.find((v) => roomOf(content, v)!.zones?.length)!;
    const sim = knowing(game(trapped, 60, 126), 'word:orun');
    sim.rs.actors = [];
    expect(type(sim, 'orun')[0]).toContain('a finger\'s width proud');
    const hp = sim.p.hp;
    sim.p.x = 205;
    sim.p.y = 120;
    sim.step();
    sim.drain();
    expect(sim.p.hp).toBe(hp);
    expect(sim.state.flags[`trap.${trapped}`]).toBe(true);
  });

  it('give up a coffin\'s silver to VETH, and wake whoever was keeping it', () => {
    const sim = knowing(game(vaults[0], 60, 126), 'word:veth');
    sim.rs.actors = [];
    const silver = sim.p.gold;
    expect(type(sim, 'veth')[0]).toContain('Then the hands unfold');
    expect(sim.p.gold).toBeGreaterThan(silver);
    expect(sim.rs.actors.some((a) => a.kind === 'enemy')).toBe(true);
  });
});

// The other half of `qa -- asks`: what is carried to somebody is taken, however it is held out and
// however they are come to; and whoever has given up stays given up, whatever is said to them.

import { command } from '../src/engine/commands';
import { roomOfWho } from '../src/engine/goals';
import { questKey } from '../src/engine/rules';
import { Sim, type Behaviour } from '../src/engine/sim';
import type { ActorState, Content } from '../src/engine/types';
import type { Scene } from '../src/engine/scene';
import { givenUp } from '../src/engine/foes';
import { points } from './asks';

const said = (sim: Sim): string => sim.drain().flatMap((e) => (e.t === 'say' || e.t === 'note' ? [e.text] : [])).join(' ').replace(/\s+/g, ' ').trim();

/** What is carried from one person to another: whose it is, the points of the story it can be done at, and what will have been said by then. (Tova's bottle is not one: how it is to be got into her is the puzzle.) */
const CARRIED: { item: string; to: string; at: RegExp; stage: [string, number]; first?: string[] }[] = [
  { item: 'grain', to: 'gorm', at: /^[abc]-/, stage: ['stores', 1] },
  { item: 'amulet', to: 'fenn', at: /^[eg]-/, stage: ['errand', 1] },
  { item: 'glove', to: 'ivar', at: /^[eg]-/, stage: ['message', 2], first: ['talk to ivar', 'talk to ivar'] },
];
const WAYS = ['give %i to %w', 'give %w the %i', 'give the %i to %w', 'give %i', 'hand %w the %i', 'offer %i to %w', 'use %i on %w', 'show %i to %w'];

export function keptCheck(content: Content, behaviours: Record<string, Behaviour>, dir: string): number {
  const bad: string[] = [];
  const scenes = new Map<string, Scene>();
  let tried = 0;

  for (const c of CARRIED)
    for (const { at, state } of points(content, dir).filter((p) => c.at.test(p.at)))
      for (const way of WAYS) {
        const sim = new Sim(content, { saved: JSON.parse(JSON.stringify(state)), behaviours, scenes });
        const who = content.chars[c.to];
        const room = roomOfWho(sim, c.to);
        if (!room) continue;
        sim.enterRoom(room, 160, 150);
        const a = sim.rs.actors.find((x) => x.kind === 'npc' && x.ref === c.to);
        if (a) [sim.p.x, sim.p.y] = [a.x + 14, a.y + 2];
        for (const l of c.first ?? []) command(sim, l);
        sim.state.flags[questKey(c.stage[0])] = c.stage[1];
        sim.p.inv[c.item] = 1;
        said(sim);
        tried++;
        const line = way.replace('%i', content.items[c.item].nouns[0]).replace('%w', who.nouns[0]);
        command(sim, line);
        for (let t = 0; t < 30; t++) sim.step();
        if (sim.p.inv[c.item]) bad.push(`"${line}" (${at}, ${room}): the ${content.items[c.item].name} is not taken: ${said(sim).slice(0, 160)}`);
      }

  // A load for a neighbour: walked in with, held out, or come to with something hostile in the yard.
  const last = points(content, dir).find((p) => p.at === 'x-grown')!;
  const home = Object.keys(last.state.flags).filter((k) => /^back\.wild_.*\.come$/.test(k)).map((k) => k.slice(5, -5));
  for (const [need, item, name] of [['late', content.country!.load.item, 'load'], ['stray', content.country!.ewe.item, 'ewe']])
    for (const id of home.slice(0, 6))
      for (const way of ['', 'give %i to %w', 'give %w the %i', 'drop the %i', 'put down the %i', 'deliver the %i', 'give them the %i', 'talk to %w'])
        for (const foe of [false, true]) {
          const sim = new Sim(content, { saved: JSON.parse(JSON.stringify(last.state)), behaviours, scenes });
          const f = sim.state.flags;
          for (let t = 0; t < 40; t++) sim.step();
          Object.assign(f, { [`need.${id}`]: need, [`need.${id}.from`]: f['year.day'], [`need.${id}.den`]: 'led', [`need.${id}.told`]: true });
          sim.p.inv[item] = 1;
          sim.enterRoom(id, 160, 150);
          const who = sim.rs.actors.find((x) => x.kind === 'npc');
          const wolf: ActorState = { id: 'dyn:wolf', kind: 'enemy', ref: 'wolf', x: 200, y: 150, dir: 'left', act: 'idle', frame: 0, t: 0, wait: 0, tx: 200, ty: 150, hp: 9, ai: { seen: 1 } };
          if (foe) sim.rs.actors.push(wolf);
          said(sim);
          tried++;
          const line = way.replace('%i', name).replace('%w', who ? content.chars[who.ref].nouns[0] : 'them');
          // (With a wolf about it is not to be taken in; and once the wolf has gone, it is.)
          if (foe) for (let t = 0; t < 25; t++) (sim.p.hp = sim.p.maxHp), sim.step();
          sim.rs.actors = sim.rs.actors.filter((x) => x.kind === 'npc');
          if (line) command(sim, line);
          for (let t = 0; t < 30; t++) sim.step();
          if (sim.p.inv[item] || f[`need.${id}`]) bad.push(`"${line}" (${need} for ${id}${foe ? ', with a wolf in the yard at first' : ''}): it is not taken in: ${said(sim).slice(0, 160)}`);
          // And held out a moment after it was.
          said(sim);
          command(sim, `give the ${name} to ${who ? content.chars[who.ref].nouns[0] : 'them'}`);
          const after = said(sim);
          if (/keep (?:that|it)|no use|don't (?:have|want)|not carrying/i.test(after)) bad.push(`held out again (${need} for ${id}): ${after.slice(0, 160)}`);
        }

  // Whoever has their hands up: nothing said to them is answered as if they had not.
  const threats = (id: string): string[] => {
    const e = content.enemies[id];
    return [...(typeof e.hail === 'string' ? [e.hail] : (e.hail ?? []).map((b) => b.say)), ...(e.hailMore ?? []), ...Object.values(e.topics ?? {}).flatMap((t) => (typeof t === 'string' ? [t] : t.map((b) => b.say))), ...[e.warn ?? []].flat().map(String)].filter((t) => t.length > 8);
  };
  const SAY = ['talk to %w', 'talk', 'ask %w about silver', 'ask %w about camp', 'tell %w to go work for gorm', 'tell %w about the thaw', 'say hello', 'who are you', 'what do you want', 'give silver to %w', 'give bread to %w', 'look at %w', 'say iska', 'say sol', 'say veth', 'cast flame', 'thank %w', 'threaten %w'];
  for (const [id, e] of Object.entries(content.enemies)) {
    if (!e.nouns?.length || !content.fight || e.undead || (!e.hail && !e.topics) || content.fight.tempers?.[id]?.breaks === 'never') continue;
    for (const line of SAY) {
      const sim = new Sim(content, { behaviours, scenes, seed: 5 });
      sim.state.flags['hearth.lit'] = true;
      sim.enterRoom('wild_3_1', 160, 150);
      sim.rs.actors = [{ id: `dyn:${id}`, kind: 'enemy', ref: id, x: 190, y: 150, dir: 'left', act: 'kneel', frame: 0, t: 0, wait: 0, tx: 190, ty: 150, hp: 3, ai: { yield: 1, seen: 1, px: 190, py: 150 } }];
      if (!givenUp(sim, e)) continue;
      sim.p.words = ['word:iska', 'word:sol', 'word:veth'];
      sim.p.spells = ['flame'];
      sim.p.mp = 40;
      said(sim);
      tried++;
      const typed = line.replace('%w', e.nouns[0]);
      command(sim, typed);
      const now = said(sim);
      const a = sim.rs.actors.find((x) => x.ref === id);
      for (let t = 0; t < 200; t++) sim.step();
      const hurt = sim.p.hp < sim.p.maxHp;
      const threat = threats(id).find((t) => now.includes(t.replace(/\s+/g, ' ').slice(0, 40)));
      if (threat || hurt || (a && !a.ai.yield && !a.ai.bolt && a.act !== 'dead')) bad.push(`"${typed}" to ${id}, on their knees: ${hurt ? 'it comes at the player again. ' : ''}${now.slice(0, 180)}`);
    }
  }
  const shown = [...new Set(bad)];
  for (const b of shown) console.log(`  ${b}`);
  console.log(`kept: ${tried} deliveries and words to somebody who had given up: ${shown.length} wrong.`);
  return shown.length;
}

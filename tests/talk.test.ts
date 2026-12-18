import { describe, expect, it } from 'vitest';
import { homes } from '../src/engine/frontier';
import { all } from '../src/engine/rules';
import { Sim } from '../src/engine/sim';
import type { Cond } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { says } from './helpers';

// Typing is meant to be the richer way to play, so whatever a conversation menu offers must also
// answer when it is typed in the obvious words: "ask Marta about payment", "tell Sigga about Odd's
// girl", or, to somebody already being talked to, the row's own words.

const where: Record<string, string[]> = {};
for (const r of Object.values(content.rooms)) for (const n of r.npcs ?? []) (where[n.char] ??= []).push(r.id);
for (const [who, at] of Object.entries(homes(content))) where[who] = [`wild_${at[0]}_${at[1]}`];

/** Standing beside somebody, at one of two points in the story: before the hearth is lit, and after. */
function beside(char: string, lit: boolean): Sim | null {
  for (const room of where[char] ?? []) {
    const sim = inRoom(char, lit, room);
    if (sim) return sim;
  }
  return null;
}
function inRoom(char: string, lit: boolean, room: string): Sim | null {
  const sim = new Sim(content, { behaviours });
  if (lit) Object.assign(sim.state.flags, { 'hearth.lit': true, 'quest:hearth': 5, 'quest:north': 1, 'quest:wolves': 2, 'ash.home': true, 'runa.met': true });
  else Object.assign(sim.state.flags, { 'quest:hearth': 3, 'halla.met': true, 'marta.met': true, 'runa.met': true, 'fenn.met': true, 'odd.met': true, 'sigga.met': true });
  sim.teach('word:iska');
  sim.enterRoom(room, 160, 140);
  const a = sim.rs.actors.find((k) => k.ref === char);
  if (!a) return null;
  sim.p.x = a.x + 8;
  sim.p.y = a.y + 2;
  sim.rs.actors = sim.rs.actors.filter((k) => k.kind === 'npc');
  sim.drain();
  return sim;
}

function first(sim: Sim, line: string): string {
  sim.step([{ t: 'say', line }]);
  return says(sim.drain())[0] ?? '(nothing)';
}

describe('conversation menus can be typed', () => {
  const rows: [string, string, string, boolean, Cond[] | undefined][] = [];
  for (const ch of Object.values(content.chars))
    for (const m of ch.menu ?? []) if (m.say.startsWith('ask ')) for (const lit of [false, true]) rows.push([ch.id, m.label, m.say, lit, m.if]);

  it.each(rows)('%s: "%s" (%s, lit %s)', (char, label, say, lit, when) => {
    const probe = beside(char, lit);
    if (!probe || !all(probe, when)) return;
    const name = content.chars[char].nouns[0];
    const heard = first(probe, say);
    const plain = label.replace(/\([^)]*\)/g, '').trim();
    for (const line of [`ask ${name} about ${plain}`, `tell ${name} about ${plain.toLowerCase()}`, `ask about ${plain}`]) {
      const sim = beside(char, lit)!;
      expect(first(sim, line), line).toBe(heard);
    }
    // Already talking to them: the row's own words are enough, except an old word, which is said.
    if (content.words[plain.toLowerCase()]) return;
    const sim = beside(char, lit)!;
    first(sim, `talk to ${name}`);
    expect(first(sim, plain), plain).toBe(heard);
  });
});

describe('a command is not taken for a question', () => {
  it('saying an old word to somebody you are talking to says it', () => {
    const sim = beside('fenn', true)!;
    first(sim, 'talk to fenn');
    expect(first(sim, 'say iska')).toContain('ISKA');
    const again = beside('fenn', true)!;
    first(again, 'talk to fenn');
    expect(first(again, 'iska')).toContain('ISKA');
  });
});

describe('asking in other words', () => {
  it('a possessive picks the person meant, not the one it belongs to', () => {
    const sim = beside('sigga', false)!;
    expect(first(sim, "ask sigga about odd's girl")).toContain('Tova');
  });
  it('a word the menu uses but the parser does not know still answers', () => {
    const sim = beside('marta', false)!;
    expect(first(sim, 'ask marta about payment')).not.toContain('does not know the word');
  });
  it('a line to somebody with words the parser cannot take is a question about what it names', () => {
    const sim = beside('marta', true)!;
    const said = first(sim, 'tell marta i could open the barrow');
    expect(said).not.toContain('does not know the word');
  });
  it('asked about themselves, people give their name', () => {
    for (const who of ['halla', 'sigga', 'odd', 'fenn', 'runa']) {
      const sim = beside(who, true)!;
      expect(first(sim, `ask ${who} about ${who}`)).toBe(first(beside(who, true)!, `ask ${who} about name`));
    }
  });
});

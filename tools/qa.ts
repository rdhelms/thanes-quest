// QA tool: measurements a person would otherwise have to play for hours to get.
//
//   npm run qa -- words      words used in descriptions that the parser does not know
//   npm run qa -- glimpses   every place within so many rings, read through: is any glimpse told twice?
//   npm run qa -- jobs       every kind of the Elder's work, in every place she could name, played until it is done
//   npm run qa -- thaw       every place as it is after the winter: is any of it still told in the winter's words?
//   npm run qa -- year       a year of days after the story is over, idle and then busy: what happens, what is told of it, and is it so?
//   npm run qa -- raise      a year with each thing built that can be, in one order and another: what changed, and is what is told of it so?
//   npm run qa -- trade      what there is of things and who goes without, for a year of days and in the long winter: what is short, what that does to prices, who sees to it, and what never matters
//   npm run qa -- stray      every place, looked at word by word: is anything shown that was only meant for the game?
//   npm run qa -- cut        every line that is drawn in one row: is any of it cut off?
//   npm run qa -- sights     what is seen far off and what shuts each side: is it there, and is it so?
//   npm run qa -- solemn     (with states) by the dead, and at the big moments: is any stock joke made there, or any fitting thing refused?
//   npm run qa -- doing      (with states) is anybody said to be doing what they cannot be, asleep, at table, or without the thing?
//   npm run qa -- drawn      (with states) is every place, in every season and state, drawn as it is told?
//   npm run qa -- faces      (with states) is every face as whoever it belongs to is told to be?
//   npm run qa -- orun       every place people have been: has ORUN something true to show there?
//   npm run qa -- gives      does any button give away the answer to something?
//   npm run qa -- pops       (with states) does anything earned or explained ever come up over a scene?
//   npm run qa -- found      (with states) is everybody and everything the player is sent to there, by day and by night, and on the quest list?
//   npm run qa -- walks      does the hero catch on anything there is a way past, or come in where he cannot be seen? (RINGS=3 the wild as well)
//   npm run qa -- opening    three newcomers' first half hour by the clock: when each thing is first met, and what is shown late
//   npm run qa -- fights     how a player of ordinary skill fares in each fight (GENTLE=1 TAPPER=1 KITS=newcomer|saga|iska)

import { Sim } from '../src/engine/sim';
import { roomOf } from '../src/engine/frontier';
import { all } from '../src/engine/rules';
import type { ActorState, Cond, GameState, Intent } from '../src/engine/types';
import { routeTo } from '../src/engine/walk';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';
import { tellings } from '../src/engine/glimpse';
import { glimpses } from './glimpses';
import { HOURS, foes, seenIn, skies, type Seen } from './seen';
import { DECENT, LEARNED, LIVELY, NOVICE, READER, SURE, TAPPER, brawl, type Skill } from './brawl';
import { jobsReport } from './jobs';
import { strayReport } from './stray';
import { thawReport } from './thawed';
import { raiseReport } from './raise';
import { yearReport } from './year';
import { tradeReport } from './trade';
import { asksCheck } from './asks';
import { kept, promises } from './promised';
import { timesReport } from './times';
import { newsCheck } from './news';
import { toldCheck } from './told';
import { drawnCheck } from './drawn';
import { facesCheck } from './faces';
import { waitsCheck } from './waits';
import { corpusCheck } from './corpus';
import { TENDER, tenderCheck } from './tender';
import { cutRows } from './cut';
import { DAYS, directions, doingCheck, outside } from './doing';
import { graves, solemnCheck } from './solemn';
import { orunCheck } from './orun';
import { sightsCheck } from './sights';
import { repeatsReport } from './repeats';
import { gridReport, newGrid, scenes as pictures, tryGrid } from './grid';

// ---------------------------------------------------------------------------------------------
// Words: anything a description mentions should at least be understood.

const STOP = new Set(
  ('a an and are as at be been but by can could did do does for from had has have he her here his how i if in into is it its just like me more most much my no nor not now of off on one only or other our out over own same she so some such than that the their them then there these they this those through to too under until up very was we were what when where which while who whom why will with you your ' +
   'all any both each few nothing something anything nobody everybody somebody everyone whoever whatever again once already still yet ever never always almost quite rather really perhaps maybe away back down far near around along across between behind beside beyond above below toward towards about against before after since during without within upon ' +
   'looks look seems seem stands stand lies lie runs run leads lead goes go comes come came went gone made make makes take takes taken took give gives given gave get gets got put keep keeps kept let lets say says said tell tells told know knows knew known think thinks thought see sees saw seen want wants wanted need needs feel feels felt find finds found leave leaves left turn turns turned call calls called try tries tried ask asks asked use uses used work works').split(' '),
);

function words(): void {
  const sim = new Sim(content, { behaviours });
  const seen = new Map<string, string[]>();
  const note = (text: string, where: string): void => {
    for (const w of text.toLowerCase().replace(/[^a-z' -]+/g, ' ').split(/[\s-]+/)) {
      const word = w.replace(/^'+|'+$/g, '').replace(/'s$/, '');
      if (word.length < 3 || STOP.has(word)) continue;
      (seen.get(word) ?? seen.set(word, []).get(word)!).push(where);
    }
  };
  for (const r of Object.values(content.rooms)) {
    note(r.look, r.id);
    for (const t of r.things ?? []) note(t.look, `${r.id}/${t.id}`);
  }
  const unknown: [string, string[]][] = [];
  for (const [w, where] of seen) {
    const r = sim.parser.parse(`look ${w}`);
    if (!r.ok && r.why === 'unknown') unknown.push([w, where]);
  }
  unknown.sort((a, b) => b[1].length - a[1].length);
  console.log(`${seen.size} distinct words in descriptions; ${unknown.length} unknown to the parser.`);
  console.log(unknown.map(([w, where]) => `${w} (${[...new Set(where)].slice(0, 3).join(', ')})`).join('\n'));
}

// ---------------------------------------------------------------------------------------------
// Glimpses: a playthrough that sees and reads everything there is within so many rings of the
// valley. No glimpse of anybody's life may be told of in two places; and what else is said word for
// word in several, and speaks of people, is listed, for somebody to judge whether it is one.

function glimpsesReport(rings: number): void {
  const { places, told, twice, common } = glimpses(content, rings);
  console.log(`${places} places in ${rings} rings: ${told} glimpses told, ${twice.length} of them in more than one place.`);
  for (const [text, where] of twice) console.log(`  TWICE  ${where.join(', ')}  ${text.slice(0, 200)}`);
  console.log(`\n${common.length} sentences about people said in more than one place, not marked as glimpses:`);
  for (const [text, n] of common) console.log(`${String(n).padStart(5)}  ${text}`);
}

// ---------------------------------------------------------------------------------------------
// Fights: a stand-in for a person. It sees what a person sees, and is as slow as one.

interface Kit { name: string; items: string[]; hp: number; blade: number; says?: boolean }
const KITS: Kit[] = [
  { name: 'hatchet', items: ['hatchet'], hp: 40, blade: 5 },
  { name: 'sword+shield', items: ['sword', 'shield'], hp: 50, blade: 9 },
  { name: 'longsword+mail', items: ['longsword', 'shield', 'mail'], hp: 70, blade: 16 },
  { name: 'veteran', items: ['longsword', 'shield', 'mail'], hp: 120, blade: 30 },
];
// KITS=saga: what the end of the first story leaves a player with, and what its silver and the
// Elder's first jobs buy.
// KITS=newcomer: a newcomer as the first story leaves them, who has bought the sword and nothing else.
const NEWCOMER: Kit[] = [
  { name: 'fists', items: [], hp: 40, blade: 3 },
  { name: 'hatchet', items: ['hatchet'], hp: 40, blade: 4 },
  { name: 'sword', items: ['sword'], hp: 40, blade: 4 },
  { name: 'sword, lvl 3', items: ['sword'], hp: 60, blade: 8 },
];
const SAGA: Kit[] = [
  { name: 'saga bow', items: ['sword', 'bow'], hp: 60, blade: 14 },
  { name: 'saga sword', items: ['sword'], hp: 60, blade: 14 },
  { name: 'sword+shield', items: ['sword', 'shield'], hp: 60, blade: 14 },
  { name: '+mail', items: ['sword', 'shield', 'mail'], hp: 70, blade: 16 },
  { name: 'longsword+mail', items: ['longsword', 'shield', 'mail'], hp: 80, blade: 18 },
];
/** The word that holds everything still, said as often as it can be: with a bow, with a sword, and the bow without it. */
const WORDED: Kit[] = [
  { name: 'saga bow', items: ['sword', 'bow'], hp: 60, blade: 14 },
  { name: 'bow+ISKA', items: ['sword', 'bow'], hp: 60, blade: 14, says: true },
  { name: 'saga sword', items: ['sword'], hp: 60, blade: 14 },
  { name: 'sword+ISKA', items: ['sword'], hp: 60, blade: 14, says: true },
];
const KIT = { saga: SAGA, newcomer: NEWCOMER, iska: WORDED }[process.env.KITS ?? ''] ?? KITS;

function fights(): void {
  // The story's fights, two of the valley's roads, then the frontier at one, two, three, four
  // and seven screens beyond the valley.
  // Or only the rooms named after it: npm run qa -- fights wild_-2_6 wild_3_6
  const named = process.argv.slice(3);
  const rooms = named.length ? named : ['pinewood', 'ridge', 'tower', 'camp', 'hangtree', 'dolmen', 'northgate', 'wild_2_1', 'wild_1_-2', 'wild_3_1', 'wild_3_0', 'wild_4_1', 'wild_-4_2', 'wild_1_-5', 'wild_6_2', 'wild_-6_-3', 'wild_9_0', 'wild_0_9'];
  const row = (cells: string[]): void => console.log(cells.map((c, i) => c.padEnd(i ? 17 : 12)).join(''));
  // GENTLE=1: fights set to gentle, as the settings allow. TAPPER=1: a third player, slower still.
  // PAUSE=1: fights that pause until the player acts, as the settings allow, and the two who play that way.
  const live = !process.env.PAUSE;
  for (const who of [...(process.env.TAPPER ? [TAPPER] : []), NOVICE, DECENT, ...(live ? (process.env.MOVES ? [LIVELY, LEARNED] : [LIVELY]) : [SURE, READER])]) {
    console.log(`\n${who === TAPPER ? 'TAPPER: slower, never guards or drinks' : who === NOVICE ? 'NOVICE: slow, never guards' : who === READER ? 'READER: answers each sign as it should be' : who === SURE ? 'SURE: reads the signs, one in four wrongly' : who === LEARNED ? 'LEARNED: the same, with every fighting move' : who === LIVELY ? 'LIVELY: answers the signs, half a second late, one in seven wrongly' : 'DECENT: guards when a blow is coming'}${process.env.GENTLE ? ', gentle' : ''}   (wins/10, health left, seconds)`);
    row(['room', ...KIT.map((k) => k.name)]);
    for (const room of rooms) {
      const def = roomOf(content, room)!;
      const cells = [room];
      for (const kit of KIT) {
        let wins = 0;
        let hp = 0;
        let secs = 0;
        let parries = 0;
        for (let seed = 1; seed <= 10; seed++) {
          const sim = new Sim(content, { behaviours, seed });
          sim.live = live;
          for (const it of kit.items) sim.give(it);
          sim.give('potion', 2);
          sim.p.maxHp = sim.p.hp = kit.hp;
          sim.p.skills.blade.lv = kit.blade;
          sim.state.flags.light = 1e9;
          if (process.env.GENTLE) sim.state.flags.gentle = 1;
          // MOVES=1: a last player who has learned every fighting move there is.
          if (who.moves) for (const m of content.fight!.moves!.list) (sim.state.flags[`move.have.${m.id}`] = true), (sim.state.flags['move.order'] = content.fight!.moves!.list.map((q) => q.id).join(' '));
          // ENTER=n (or s, e, w): arrive as a player walking in from that side does, not at 300,140.
          const side = process.env.ENTER;
          if (side === 'n') sim.enterRoom(room, 160, sim.scene(room).walkTop + 2, 'down');
          else if (side === 's') sim.enterRoom(room, 160, 196, 'up');
          else if (side === 'e') sim.enterRoom(room, 300, 150, 'left');
          else if (side === 'w') sim.enterRoom(room, 20, 150, 'right');
          else {
            // (Indoors, as somebody does who comes in from the room before.)
            const by = room.startsWith('keep_') ? def.doors!.flatMap((d) => roomOf(content, d.to)!.doors ?? []).find((d) => d.to === room) : undefined;
            sim.enterRoom(room, by?.x ?? 300, by?.y ?? 140, by?.dir ?? 'left');
          }
          // ONLY=archer: the room with nobody else in it, as it is come back to after the rest are dead.
          if (process.env.ONLY) sim.rs.actors = sim.rs.actors.filter((a) => a.kind !== 'enemy' || a.ref === process.env.ONLY);
          if (kit.items.includes('bow')) sim.p.weapon = 'bow';
          sim.drain();
          if (kit.says) sim.teach('word:iska');
          sim.drain();
          const r = brawl(sim, { ...who, says: kit.says });
          if (r.hp > 0) wins++;
          hp += r.hp;
          secs += r.ticks / 20;
          parries += r.parries;
        }
        cells.push(`${wins}/10 ${Math.round(hp / 10)}hp ${Math.round(secs / 10)}s${parries ? ` p${parries}` : ''}`);
      }
      row([...cells, `${def.mark ?? ''}: ${(def.spawns ?? []).map((sp) => sp.kind + (sp.level ? '+' + sp.level : '')).join(' ')}`]);
    }
  }
}

const mode = process.argv[2];
if (mode === 'words') words();
else if (mode === 'fights') fights();


// ---------------------------------------------------------------------------------------------
// Country: what the frontier holds, cell by cell.

import { kindAt } from '../src/engine/frontier';

function country(r: number): void {
  const tally = new Map<string, number>();
  const firsts = new Map<string, string[]>();
  for (let y = -r; y <= r; y++) {
    let line = '';
    for (let x = -r; x <= r; x++) {
      const k = kindAt(content, x, y);
      line += (k ? k.slice(0, 2) : '##') + ' ';
      if (!k) continue;
      tally.set(k, (tally.get(k) ?? 0) + 1);
      const list = firsts.get(k) ?? firsts.set(k, []).get(k)!;
      if (list.length < 4) list.push(`wild_${x}_${y}`);
    }
    console.log(line);
  }
  for (const [k, n] of tally) console.log(k.padEnd(10), String(n).padStart(4), firsts.get(k)!.join(' '));
  // Every cell must generate, and say what it holds.
  let made = 0;
  const census = new Map<string, number>();
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++) {
      const def = roomOf(content, `wild_${x}_${y}`);
      if (!def) continue;
      made++;
      for (const s of def.spawns ?? []) census.set(s.kind, (census.get(s.kind) ?? 0) + 1);
      for (const t of def.things ?? []) if (!['snow', 'sky', 'trees'].includes(t.id)) census.set(`thing:${t.id}`, (census.get(`thing:${t.id}`) ?? 0) + 1);
      for (const n of def.npcs ?? []) census.set(`npc:${n.char}`, (census.get(`npc:${n.char}`) ?? 0) + 1);
    }
  console.log(`${made} cells generated.`, [...census].map(([k, n]) => `${k} ${n}`).join(', '));
}
if (mode === 'country') country(Number(process.argv[3] ?? 6));

// ---------------------------------------------------------------------------------------------
// Music: nobody here can listen, but clashing notes can be counted. For every half beat of every
// tune, list the notes sounding together and flag semitone and tritone clashes between parts.

import { parsePart } from '../src/engine/tune';

const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
const pc = (f: number): number => ((Math.round(12 * Math.log2(f / 440)) % 12) + 12 + 9) % 12;

function musicCheck(): void {
  for (const t of Object.values(content.music)) {
    const parts = t.parts.filter((p) => p.inst !== 'drum').map((p) => ({ inst: p.inst, ev: parsePart(p.notes, t.beats) }));
    const total = t.bars * t.beats;
    let clashes = 0;
    const lines: string[] = [];
    for (let at = 0; at < total; at += 0.5) {
      const sounding: { inst: string; n: number; fresh: boolean }[] = [];
      for (const p of parts)
        for (const e of p.ev) {
          // Plucked notes ring briefly; held ones for their length.
          const len = p.inst === 'harp' || p.inst === 'bell' ? Math.min(e.len, 1) : e.len;
          if (e.at <= at + 1e-6 && at < e.at + len - 1e-6) for (const f of e.freqs) sounding.push({ inst: p.inst, n: pc(f), fresh: Math.abs(e.at - at) < 1e-6 });
        }
      const bad: string[] = [];
      for (let i = 0; i < sounding.length; i++)
        for (let j = i + 1; j < sounding.length; j++) {
          const a = sounding[i];
          const b = sounding[j];
          if (a.inst === b.inst || !(a.fresh || b.fresh)) continue;
          const d = Math.abs(a.n - b.n) % 12;
          const iv = Math.min(d, 12 - d);
          if (iv === 1 || iv === 6) bad.push(`${NAMES[a.n]}(${a.inst})/${NAMES[b.n]}(${b.inst})${iv === 6 ? ' tritone' : ''}`);
        }
      if (bad.length) {
        clashes++;
        lines.push(`  bar ${Math.floor(at / t.beats) + 1} beat ${(at % t.beats) + 1}: ${[...new Set(bad)].join(', ')}`);
      }
    }
    // Range of the tune-carrying part, and its biggest leap.
    const lead = t.parts.find((p) => p.inst === 'flute' || p.inst === 'horn' || p.inst === 'bell');
    let leap = 0;
    if (lead) {
      const notes = parsePart(lead.notes, t.beats).map((e) => Math.round(12 * Math.log2(e.freqs[0] / 440)));
      for (let i = 1; i < notes.length; i++) leap = Math.max(leap, Math.abs(notes[i] - notes[i - 1]));
    }
    console.log(`${t.id}: ${t.bars} bars at ${t.bpm} bpm (${Math.round((total * 60) / t.bpm)}s loop), ${clashes} clashing half-beats of ${total * 2}, widest leap in the tune ${leap} semitones`);
    for (const l of lines) console.log(l);
  }
}
if (mode === 'music') musicCheck();

// ---------------------------------------------------------------------------------------------
// Phrases: things a player might plausibly type about the newer parts of the game. Lists the
// ones that got no proper answer (an unknown word, "that is a thing, not a deed", or a stock
// fallback), so the vocabulary and rules can be widened.

import { homes, kindAt as kindOf } from '../src/engine/frontier';

function firstOf(kind: string, also: (id: string) => boolean = () => true): string {
  for (let r = 2; r < 14; r++)
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++)
        if (Math.max(Math.abs(x), Math.abs(y)) === r && kindOf(content, x, y) === kind && also(`wild_${x}_${y}`)) return `wild_${x}_${y}`;
  throw new Error(kind);
}

function phrases(): void {
  const at = homes(content);
  const home = (who: string): string => `wild_${at[who][0]}_${at[who][1]}`;
  const tower = firstOf('ruin', (id) => !!roomOf(content, id)!.doors?.length);
  const sets: { where: string; by?: string; flags?: Record<string, string | number | boolean>; give?: string[]; lines: string[] }[] = [
    {
      where: firstOf('shrine'), by: 'shrine',
      lines: ['pray', 'kneel', 'pray to the stones', 'touch the stones', 'look at the cairn', 'leave an offering', 'give silver to the shrine', 'ask for a blessing', 'bless me', 'read the runes', 'sit in the ring', 'sleep', 'make an offering', 'worship', 'look at the offerings', 'take the coin', 'take bead', 'thank the stones'],
    },
    {
      where: home('brekka'), by: 'brekka', give: ['pelt', 'bearskin', 'herb'],
      lines: ['hello', 'talk to trapper', 'ask brekka about wolves', 'ask about the bear', 'ask about the greyback', 'ask brekka about traps', 'ask about her dog', 'buy draught', 'sell pelts', 'sell bearskin', 'sell everything', 'trade', 'what do you sell', 'ask about news', 'ask about rumours', 'ask brekka about the shrine', 'ask about the dead', 'look at the pelts', 'look at the hut', 'enter hut', 'knock on door', 'ask brekka about ivar', 'ask about runa', 'ask about marta', 'ask about the way home', 'buy food', 'sleep here', 'rest', 'ask brekka about herself'],
    },
    {
      where: home('ivar'), by: 'ivar',
      lines: ['ask ivar about his hand', 'ask about the glove', 'ask ivar about marta', 'ask about bears', 'ask about hunting', 'ask about the spear', 'look at spear', 'ask ivar about the village', 'ask about the cold', 'ask about brekka', 'ask about runa', 'ask about the barrow', 'ask ivar about the north', 'give glove to ivar', 'ask about his knees', 'ask about the wolves', 'ask ivar about the old days'],
    },
    {
      where: home('runa'), by: 'runa', give: ['herb'],
      lines: ['ask runa about mushrooms', 'ask about frostcaps', 'ask about the tonic', 'buy tonic', 'make me a tonic', 'brew a tonic', 'ask about fenn', 'ask about the dead wood', 'ask about healing', 'heal me', 'ask runa about potions', 'ask about halla', 'ask runa about red moss', 'give frostcap to runa', 'sell mushrooms', 'ask about ivar', 'ask about brekka', 'ask about herbs'],
    },
    {
      where: tower,
      lines: ['look at the tower', 'enter the tower', 'go down the stairs', 'go down', 'descend', 'climb down', 'look at the wall', 'look at the doorway', 'look at the stair', 'climb the tower', 'search the tower', 'look at the ruins'],
    },
    {
      where: tower.replace('wild', 'crypt'), flags: { light: 1e9 }, by: 'hoard',
      lines: ['look', 'look at the treasure', 'take the gold', 'loot the treasure', 'take arm-rings', 'take cup', 'open the coffin', 'look in the coffin', 'push the lid', 'look at the niches', 'look at the urns', 'take urn', 'read the rune', 'touch the rune', 'look at the walls', 'go up', 'leave', 'climb the stairs', 'look at the pillars', 'search'],
    },
    {
      where: firstOf('deadwood'),
      lines: ['look at the trees', 'climb tree', 'chop tree', 'take wood', 'take branch', 'break a branch', 'listen', 'look at the bark', 'burn the trees', 'look at the frost'],
    },
    {
      where: firstOf('crags'),
      lines: ['look at the crags', 'climb the crags', 'climb rocks', 'look at the ledge', 'look at the bones', 'look for a cave', 'enter the den', 'look at the den', 'search the rocks', 'smell'],
    },
    {
      where: firstOf('open', (id) => (roomOf(content, id)!.things ?? []).some((t) => t.id === 'waymark')), by: 'waymark',
      lines: ['look at the cairn', 'read the cairn', 'look at the arrow', 'look at the rag', 'take the rag', 'follow the arrow', 'add a stone', 'push the cairn', 'climb the cairn', 'look at the kettle', 'which way is home', 'where is hollowmere'],
    },
    {
      where: 'village', by: 'odd', flags: { 'hearth.lit': true }, give: ['sword', 'mail', 'bearskin', 'ember'],
      lines: ['temper sword', 'sharpen sword', 'improve my blade', 'upgrade armour', 'temper mail', 'temper armour', 'reinforce my mail', 'repair sword', 'fix my sword', 'ask odd about tempering', 'ask odd about the forge', 'ask about steel', 'how much to temper', 'look at the forge', 'look at the fire', 'use ember', 'look at ember', 'open the box', 'warm my hands', 'sell bearskin', 'ask odd about the spear', 'make me a sword', 'forge a sword', 'buy armour', 'buy a bow', 'buy arrows'],
    },
    {
      where: 'hall', by: 'marta', flags: { 'hearth.lit': true, 'marta.met': true, 'marta.thane': true, 'quest:hearth': 5 },
      lines: ['ask for work', 'ask marta for work', 'ask about a job', 'ask elder about bounty', 'ask about the reavers', 'what should i do', 'ask about the ember', 'ask marta about ivar', 'ask about the thane', 'ask about my title', 'ask about pay', 'ask about the reward', 'ask about brekka', 'ask marta about the frontier', 'ask about the map', 'ask about the wild', 'look at the hearth', 'warm myself', 'sit by the fire', 'ask marta about the glove'],
    },
    {
      where: 'wild_2_1',
      lines: ['map', 'look at map', 'where am i', 'which way to the village', 'go home', 'go north', 'north', 'travel to hollowmere', 'run away', 'flee', 'hide', 'camp', 'make camp', 'light a fire', 'rest', 'wait', 'look for tracks', 'follow the tracks', 'hunt', 'skin the wolf', 'take pelt', 'dig in the snow', 'make a snowball', 'eat snow', 'look at the sky', 'look at the stars', 'look at the moon', 'what time is it', 'time'],
    },
  ];
  const stock = new Set([...content.fallbacks, content.text.noVerb]);
  let asked = 0;
  let missed = 0;
  for (const set of sets) {
    const out: string[] = [];
    for (const line of set.lines) {
      const sim = new Sim(content, { behaviours });
      for (const [k, v] of Object.entries(set.flags ?? {})) sim.state.flags[k] = v;
      for (const g of set.give ?? []) sim.give(g, 3);
      sim.p.gold = 500;
      sim.enterRoom(set.where, 160, 140);
      sim.rs.actors = sim.rs.actors.filter((a) => a.kind !== 'enemy');
      const who = set.by && (sim.rs.actors.find((a) => a.ref === set.by) ?? sim.things().find((t) => t.id === set.by));
      if (who) {
        sim.p.x = who.x + 8;
        sim.p.y = who.y + 2;
      }
      sim.drain();
      sim.step([{ t: 'say', line }]);
      const ev = sim.drain();
      const said = ev.flatMap((e) => (e.t === 'say' ? [e.text] : e.t === 'page' ? ['(page)'] : e.t === 'map' ? ['(map)'] : e.t === 'note' ? [e.text] : e.t === 'walk' ? ['(walks)'] : []));
      asked++;
      const first = said[0] ?? '(nothing)';
      if (stock.has(first) || first.startsWith('The saga has no use') || first === '(nothing)' || first === content.text.notHere || first === content.text.shrug) {
        missed++;
        out.push(`  ${line}  ->  ${first.slice(0, 70)}`);
      }
    }
    if (out.length) console.log(`${set.where}${set.by ? ' (' + set.by + ')' : ''}\n${out.join('\n')}`);
  }
  console.log(`${asked} lines tried, ${missed} without a proper answer.`);
}
if (mode === 'phrases') phrases();

// ---------------------------------------------------------------------------------------------
// Soak: an unkillable bot walks a long way through the frontier, into every vault it passes,
// touching everything. It is looking for crashes, dead ends and things that cannot be reached.

import { Bot } from '../tests/helpers';

function soak(steps: number): void {
  const sim = new Sim(content, { behaviours });
  const bot = new Bot(sim);
  sim.give('longsword');
  sim.give('torch');
  sim.teach('word:iska');
  sim.p.maxHp = sim.p.hp = 1e6;
  sim.p.skills.blade.lv = 60;
  sim.enterRoom('tower', 160, 140);
  const seen = new Set<string>();
  const problems: string[] = [];
  let rooms = 0;
  let vaults = 0;
  // A spiral out from the valley.
  const cells: [number, number][] = [];
  for (let r = 2; cells.length < steps; r++)
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.max(Math.abs(x), Math.abs(y)) === r && cells.length < steps) cells.push([x, y]);
  for (const [x, y] of cells) {
    const id = `wild_${x}_${y}`;
    if (!roomOf(content, id)) continue;
    try {
      bot.travel(id);
      rooms++;
      const def = sim.room;
      for (const t of def.things ?? []) {
        if ((t.reach ?? 30) > 100 || seen.has(`${id}/${t.id}`)) continue;
        seen.add(`${id}/${t.id}`);
        bot.walkTo(t.x, t.y + 3, Math.max(10, (t.reach ?? 30) - 8));
        for (const line of t.try ?? []) bot.say(line);
        if (t.take) bot.say(`take ${t.nouns[0]}`);
      }
      for (const d of def.doors ?? []) {
        bot.door(d.to);
        vaults++;
        bot.say('light torch');
        bot.fight();
        for (const t of sim.room.things ?? []) if ((t.reach ?? 30) <= 100) (bot.walkTo(t.x, t.y + 3, (t.reach ?? 30) - 8), (t.try ?? []).forEach((l) => bot.say(l)));
        bot.door(id);
      }
    } catch (e) {
      problems.push(`${id}: ${(e as Error).message}`);
      // Carry on from somewhere sane.
      sim.p.dead = false;
      sim.enterRoom('tower', 160, 140);
    }
  }
  console.log(`${rooms} rooms walked, ${vaults} vaults entered, ${sim.state.score} points, ${sim.p.gold} silver, ${Math.round(sim.state.tick / 1200)} minutes of game time.`);
  console.log(problems.length ? problems.join('\n') : 'No problems.');
}
if (mode === 'soak') soak(Number(process.argv[3] ?? 60));

// ---------------------------------------------------------------------------------------------
// Fuzz: a monkey at the keyboard. Random keys and random two- and three-word commands, in random
// rooms, for a long time. Any exception is a bug; so is any number that stops being a number.

function fuzz(ticks: number): void {
  let seed = 12345;
  const rnd = (): number => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)];
  const verbs = Object.keys(content.vocab.verbs).filter((v) => !['save', 'restore', 'restart', 'quit', 'help'].includes(v));
  const nouns = Object.keys(content.vocab.nouns);
  const hand = Object.keys(content.rooms);
  const anyRoom = (): string => {
    const r = rnd();
    if (r < 0.4) return pick(hand);
    const id = `wild_${Math.floor(rnd() * 15) - 7}_${Math.floor(rnd() * 15) - 7}`;
    const def = roomOf(content, id);
    if (!def) return pick(hand);
    return r < 0.85 || !def.doors?.length ? id : def.doors[0].to;
  };
  let sim = new Sim(content, { behaviours, seed: 7 });
  const flagsToTry = ['hearth.lit', 'marta.stopped', 'hall.laid', 'gate.open', 'winter.broken', 'thaw.home', 'coal.given', 'sol.said', 'marta.met', 'tarn.frozen', 'bell.frozen'];
  const items = Object.keys(content.items);
  const problems = new Map<string, number>();
  const note = (what: string): void => void problems.set(what, (problems.get(what) ?? 0) + 1);
  let commands = 0;
  let deaths = 0;
  let last = '';
  for (let t = 0; t < ticks; t++) {
    try {
      const r = rnd();
      const intents: Intent[] = [];
      if (r < 0.02) {
        sim.enterRoom(anyRoom(), 20 + rnd() * 280, 100 + rnd() * 60);
        last = `enter ${sim.state.room}`;
      } else if (r < 0.03) sim.state.flags[pick(flagsToTry)] = rnd() < 0.7;
      else if (r < 0.045) sim.give(pick(items));
      else if (r < 0.05) {
        // Somebody to talk to: stand by whoever is here.
        const who = sim.rs.actors.find((a) => a.kind === 'npc');
        if (who) (sim.p.x = who.x + 8), (sim.p.y = who.y);
        const thing = pick(sim.things());
        if (!who && thing && (thing.reach ?? 30) < 100) (sim.p.x = thing.x), (sim.p.y = thing.y + 2);
      } else if (r < 0.2) {
        const line = [pick(verbs), ...(rnd() < 0.85 ? [pick(nouns)] : []), ...(rnd() < 0.25 ? [pick(nouns)] : [])].join(' ');
        last = `"${line}" in ${sim.state.room}`;
        intents.push({ t: 'say', line });
        commands++;
      } else if (r < 0.5) intents.push({ t: 'move', dx: Math.floor(rnd() * 3) - 1, dy: Math.floor(rnd() * 3) - 1 });
      else if (r < 0.58) intents.push({ t: 'attack' });
      else if (r < 0.62) intents.push({ t: 'block', on: rnd() < 0.5 });
      else if (r < 0.63) {
        // A point at the picture: there must always be an answer, and it must stay on the ground.
        const paces = routeTo(sim.scene(), sim.p.x, sim.p.y, Math.floor(rnd() * 320), Math.floor(rnd() * 168));
        last = `a route in ${sim.state.room}`;
        const sc = sim.scene();
        if (paces.length > 4000) note(`a route of ${paces.length} paces in ${sim.state.room}`);
        for (const q of paces) if (sc.blocked(q.x, q.y) || q.y <= sc.walkTop || q.y >= 166) note(`a route off the ground in ${sim.state.room}`);
        if (paces.length) intents.push({ t: 'move', dx: paces[0].dx, dy: paces[0].dy });
      }
      sim.step(intents);
      sim.drain();
      // What must always hold.
      const p = sim.p;
      const numbers: [string, number][] = [['hp', p.hp], ['mp', p.mp], ['sp', p.sp], ['x', p.x], ['y', p.y], ['gold', p.gold], ['score', sim.state.score], ['maxHp', p.maxHp]];
      for (const [name, v] of numbers) if (!Number.isFinite(v)) note(`${name} is ${v} after ${last}`);
      if (p.hp > p.maxHp + 1e-6 || p.mp > p.maxMp + 1e-6) note(`over the top after ${last}`);
      if (p.gold < 0) note(`negative silver after ${last}`);
      if (p.x < 0 || p.x >= 320 || p.y < 0 || p.y >= 168) note(`player out of the picture after ${last}`);
      for (const a of sim.rs.actors) if (!Number.isFinite(a.x) || !Number.isFinite(a.y) || !Number.isFinite(a.hp)) note(`${a.ref} is nowhere after ${last}`);
      if (!roomOf(content, sim.state.room)) note(`in a room that does not exist: ${sim.state.room}`);
      if (t % 5000 === 0) JSON.parse(JSON.stringify(sim.state));
      if (p.dead) {
        deaths++;
        // Carry on as a restored player would: same world, back on their feet.
        const st = JSON.parse(JSON.stringify(sim.state));
        st.player.dead = false;
        st.player.hp = st.player.maxHp;
        st.player.act = 'idle';
        sim = new Sim(content, { behaviours, saved: st });
        sim.enterRoom('village', 160, 150);
      }
    } catch (e) {
      note(`CRASH ${(e as Error).message.slice(0, 80)} after ${last}`);
      sim = new Sim(content, { behaviours, seed: t });
    }
  }
  console.log(`${ticks} ticks, ${commands} commands, ${deaths} deaths, ${Object.keys(sim.state.rooms).length} rooms touched at the end.`);
  console.log(problems.size ? [...problems].slice(0, 25).map(([k, n]) => `${n}x ${k}`).join('\n') : 'No problems.');
}
if (mode === 'fuzz') fuzz(Number(process.argv[3] ?? 100000));

// ---------------------------------------------------------------------------------------------
// Campaign: a new Thane, mortal this time, takes the Elder's work again and again, spending the
// pay at the forge and the inn. Does what can be earned keep pace with what has to be fought?

function campaign(rounds: number): void {
  const sim = new Sim(content, { behaviours });
  const bot = new Bot(sim);
  // Roughly how the first saga leaves a player.
  Object.assign(sim.state.flags, { 'hearth.lit': true, 'marta.met': true, 'marta.thane': true, 'quest:hearth': 5, 'seen.village': true, 'hint.parry': true });
  for (const it of ['longsword', 'mail', 'shield', 'torch', 'ember']) sim.give(it);
  for (const w of ['word:veth', 'word:iska', 'word:orun']) sim.teach(w);
  sim.teach('mend');
  sim.p.maxHp = sim.p.hp = 80;
  sim.p.skills.blade.lv = 18;
  sim.p.gold = 40;
  sim.enterRoom('village', 160, 150);
  const row = (c: (string | number)[]): void => console.log(c.map((v, i) => String(v).padEnd([4, 22, 6, 8, 8, 8, 10, 8][i] ?? 8)).join(''));
  row(['#', 'target', 'rings', 'min hp', 'max hp', 'silver', 'temper', 'minutes']);
  for (let n = 1; n <= rounds; n++) {
    try {
      // Spend: draughts first, then the forge.
      bot.door('inn');
      bot.walkTo(250, 112, 14);
      while (sim.p.gold >= 6 && (sim.p.inv.potion ?? 0) < 5) bot.say('buy potion');
      bot.say('sleep');
      bot.door('village');
      bot.meet('odd');
      for (let k = 0; k < 4; k++) {
        const t = sim.p.temper ?? { weapon: 0, armor: 0 };
        const which = t.weapon <= t.armor ? 'sword' : 'mail';
        const cost = 40 + 30 * (which === 'sword' ? t.weapon : t.armor);
        if (sim.p.gold - cost < 18) break;
        bot.say(`temper ${which}`);
      }
      bot.door('hall');
      bot.meet('marta');
      let asked = bot.say('ask elder about work');
      // Asking about work when there is pay owed is answered with the pay: ask again.
      if (!sim.state.flags['bounty.room']) asked = bot.say('ask elder about work');
      const target = String(sim.state.flags['bounty.room'] ?? '');
      if (!target) throw new Error(`no work offered: ${asked}`);
      bot.minHp = {};
      bot.door('village');
      bot.travel(target);
      if (!sim.state.flags['bounty.done']) throw new Error('target not cleared');
      const low = Math.min(...Object.values(bot.minHp));
      bot.travel('village');
      bot.door('hall');
      bot.meet('marta');
      bot.say('talk to elder');
      bot.door('village');
      const at = target.split('_').slice(1).map(Number);
      const t = sim.p.temper ?? { weapon: 0, armor: 0 };
      row([n, roomOf(content, target)!.name, Math.max(Math.abs(at[0]), Math.abs(at[1])), low, sim.p.maxHp, sim.p.gold, `+${t.weapon}/+${t.armor}`, Math.round(sim.state.tick / 1200)]);
    } catch (e) {
      console.log(`round ${n}: ${(e as Error).message} (in ${sim.state.room} at ${sim.p.x},${sim.p.y}, hp ${Math.round(sim.p.hp)}, dead ${sim.p.dead}, act ${sim.p.act}, foes ${sim.rs.actors.filter((a) => a.kind === 'enemy' && a.act !== 'dead').map((a) => `${a.ref}@${Math.round(a.x)},${Math.round(a.y)}`).join(' ')})`);
      break;
    }
  }
  const p = sim.p;
  console.log(`Blade ${p.skills.blade.lv}, score ${sim.state.score}, ${Number(sim.state.flags.kills ?? 0)} foes felled.`);
}
if (mode === 'campaign') campaign(Number(process.argv[3] ?? 10));

// ---------------------------------------------------------------------------------------------
// Menus: every row of every conversation menu must lead somewhere. Each is tried standing next
// to its character, rich and carrying everything, before and after the first saga.

function menus(): void {
  const where: Record<string, string> = {};
  for (const r of Object.values(content.rooms)) for (const n of r.npcs ?? []) where[n.char] = r.id;
  for (const [who, at] of Object.entries(homes(content))) where[who] = `wild_${at[0]}_${at[1]}`;
  // And after the thaw, with every empty place in the country lived in again.
  const back: Record<string, string | number | boolean> = { 'hearth.lit': true, 'quest:hearth': 5, 'quest:north': 9, 'winter.broken': true, 'winter.tick': -90000, 'thaw.home': true, 'home.done': true, 'back.n': 9 };
  for (const [at, site] of Object.entries(content.settle?.sites ?? {})) {
    const id = `wild_${at.replace(',', '_')}`;
    where[site.who] = where[site.kin] = id;
    for (const [k, n] of Object.entries({ roof: 1, wood: 2, food: 1, lit: 1, come: 1, grown: 1 })) back[`back.${id}.${k}`] = n;
    back[`back.trade.${site.trade}`] = 1;
    back[`road.${id}`] = 'ns';
  }
  const stock = new Set([...content.fallbacks, content.text.noVerb, content.text.notHere, content.text.shrug, content.text.talkNoOne, content.text.notClose, content.text.personAway]);
  let tried = 0;
  const bad: string[] = [];
  for (const ch of Object.values(content.chars)) {
    for (const lit of [false, true, 'back']) {
      for (const m of ch.menu ?? []) {
        const sim = new Sim(content, { behaviours });
        if (lit) Object.assign(sim.state.flags, { 'hearth.lit': true, 'quest:hearth': 5, 'quest:north': 1 });
        if (lit === 'back') Object.assign(sim.state.flags, back);
        if (!where[ch.id]) continue;
        for (const id of Object.keys(content.items)) sim.give(id, 3);
        for (const w of Object.values(content.words)) sim.teach(w.id);
        sim.p.gold = 999;
        sim.enterRoom(where[ch.id], 160, 140);
        const a = sim.rs.actors.find((k) => k.ref === ch.id);
        if (!a) continue;
        sim.p.x = a.x + 8;
        sim.p.y = a.y + 2;
        sim.rs.actors = sim.rs.actors.filter((k) => k.kind === 'npc');
        sim.step([{ t: 'say', line: `talk to ${ch.nouns[0]}` }]);
        sim.drain();
        // Only rows that would be on offer in this state.
        if (m.if && !m.if.every((c) => ruleTest(sim, c))) continue;
        sim.step([{ t: 'say', line: m.say }]);
        const said = sim.drain().flatMap((e) => (e.t === 'say' ? [e.text] : e.t === 'choose' ? [e.rows.map((r) => r.label).join(' / ')] : []));
        tried++;
        const first = said[0] ?? '(nothing)';
        if (stock.has(first) || first === '(nothing)' || first.startsWith('The saga has no use') || first === (ch.shrug ?? '')) bad.push(`${ch.name} / "${m.label}" (${m.say})${lit ? ' after the saga' : ''} -> ${first.slice(0, 60)}`);
      }
    }
  }
  console.log(`${tried} menu rows tried.`);
  console.log(bad.length ? bad.join('\n') : 'Every one leads somewhere.');
}
import { test as ruleTest } from '../src/engine/rules';
if (mode === 'menus') menus();
if (mode === 'orun') {
  const { places, bare, said } = orunCheck();
  if (process.env.VERBOSE) for (const [id, text] of said) console.log(`${id}: ${text}`);
  for (const b of bare) console.log(`  only the stock line: ${b}`);
  console.log(`${places} places where people have been; ORUN has nothing of its own to show at ${bare.length}`);
  process.exitCode = bare.length ? 1 : 0;
}

if (mode === 'sights') process.exitCode = sightsCheck(console.log).bad.length ? 1 : 0;
if (mode === 'doing') {
  const [part, parts] = (process.env.PART ?? '1/1').split('/').map(Number);
  const states = Object.fromEntries(DAYS.filter((_, i) => i % parts === part - 1).map((d) => [d.id, prepare(d, process.argv[3])]));
  const { read, wrong } = doingCheck(states);
  if (process.env.VERBOSE) for (const [id, s] of Object.entries(states)) for (const d of directions(id, s)) console.log(`${id} ${d.who}: ${outside(d.text)}`);
  console.log(`${read} things said and done looked at, ${wrong.length} that cannot be so.`);
  if (wrong.length) console.log(wrong.join('\n')), (process.exitCode = 1);
}
if (mode === 'solemn') {
  const { met, wrong, lines } = solemnCheck(...graves((s) => prepare(s, process.argv[3]), ...((process.env.PART ?? '1/1').split('/').map(Number) as [number, number])));
  console.log(`${met} stock lines met beside the dead, ${wrong.length} that nobody has judged fit for it.`);
  if (process.env.VERBOSE) for (const [t, l] of lines) console.log(`  ${l}: ${t}`);
  if (wrong.length) console.log(wrong.join('\n')), (process.exitCode = 1);
}
if (mode === 'cut') {
  const { read, long } = cutRows(process.argv[3] ? saved(process.argv[3]) : []);
  console.log(`${read} rows read, ${long.length} too long for their box.`);
  if (long.length) console.log(long.join('\n')), (process.exitCode = 1);
}

// ---------------------------------------------------------------------------------------------
// Tries: every command a thing offers (the buttons shown on touch screens, and what THINK lists)
// must get a real answer when the player stands by the thing. Also: LOOK at every thing.

function tries(): void {
  const stock = new Set([...content.fallbacks, content.text.noVerb, content.text.notHere, content.text.cantUse, content.text.notCarried]);
  // What is said of anything at all ("There is nothing about the stones to open or shut") is no answer to a button.
  const anything = Object.entries(content.matter!.kinds.thing.says).flatMap(([verb, s]) => (typeof s === 'string' && verb !== 'read' ? [new RegExp(`^${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%[sSiI]/g, '.+')}$`)] : []));
  const no = (said: string): boolean => stock.has(said) || said === '(nothing)' || said.startsWith('The saga has no use') || anything.some((r) => r.test(said));
  const make = (sim: Sim, k: Cond): void => {
    if ('any' in k) make(sim, k.any[0]);
    else if ('flag' in k) sim.state.flags[k.flag] = k.is ?? k.min ?? true;
    else if ('has' in k) sim.p.inv[k.has] = Math.max(sim.p.inv[k.has] ?? 0, k.n ?? 1);
    else if ('settle' in k) Object.assign(sim.state.flags, { 'hearth.lit': true, 'thaw.home': true, [`back.${k.settle.replace(':', '.')}`]: 1 });
    else if ('not' in k && 'flag' in k.not) delete sim.state.flags[k.not.flag];
  };
  const ids = Object.keys(content.rooms);
  const rings = Number(process.argv[3] ?? 5);
  for (let y = -rings; y <= rings; y++)
    for (let x = -rings; x <= rings; x++) {
      const def = roomOf(content, `wild_${x}_${y}`);
      if (!def) continue;
      ids.push(def.id);
      // And every room under it, however far down.
      const below = (def.doors ?? []).map((d) => d.to);
      while (below.length) {
        const to = below.shift()!;
        if (ids.includes(to)) continue;
        ids.push(to);
        for (const d of roomOf(content, to)?.doors ?? []) if (!d.to.startsWith('wild_')) below.push(d.to);
      }
    }
  let tried = 0;
  const bad: string[] = [];
  const [part, parts] = (process.env.PART ?? '1/1').split('/').map(Number);
  let unmade = 0;
  for (const [n, id] of ids.entries()) {
    if (n % parts !== part - 1) continue;
    const def = roomOf(content, id)!;
    for (const t of def.things ?? []) {
      const lines: [string, Cond[]][] = [...(t.try ?? []), `look ${t.nouns[0]}`, ...(t.take ? [`take ${t.nouns[0]}`] : [])].map((l) => [l, []]);
      // And what is offered only once things have come to be so.
      for (const w of t.tryWhen ?? []) for (const l of w.try) lines.push([l, w.if ?? []]);
      for (const [line, when] of lines) {
        const sim = new Sim(content, { behaviours });
        sim.state.flags.light = 1e9;
        for (const w of Object.values(content.words)) sim.teach(w.id);
        // A flower that is open only at night is tried at night.
        if (t.when === 'night') sim.state.tick = 6000;
        // What is there only once something has been done is tried with it done.
        for (const k of [...(t.if ?? []), ...when]) make(sim, k);
        sim.enterRoom(id, 160, 140);
        sim.rs.actors = sim.rs.actors.filter((a) => a.kind === 'npc');
        if (t.hidden) sim.setThing(t.id, true);
        sim.p.x = t.x;
        sim.p.y = t.y + 2;
        if (when.length && !all(sim, when)) { unmade++; continue; }
        sim.drain();
        sim.step([{ t: 'say', line }]);
        // A walk, with a word under the picture, is an answer too (following tracks).
        const went = sim.state.room !== id;
        const first = went ? '(goes in)' : sim.drain().flatMap((e) => (e.t === 'say' || e.t === 'note' ? [e.text] : e.t === 'died' ? ['(died)'] : e.t === 'walk' ? ['(walks)'] : []))[0] ?? '(nothing)';
        tried++;
        if (no(first)) bad.push(`${id} / ${t.id}: "${line}" -> ${first.slice(0, 60)}`);
      }
    }
  }
  console.log(`${tried} commands tried in ${ids.length} rooms${parts > 1 ? ` (part ${part}/${parts})` : ''}; ${unmade} wait on something this cannot bring about.`);
  console.log(bad.length ? [...new Set(bad)].slice(0, 30).join('\n') : 'Every one got a real answer.');
}
if (mode === 'tries') tries();

// ---------------------------------------------------------------------------------------------
// Rooms as files. `export <id>` prints any room (hand-made or generated) as JSON: the whole of
// what a room is. `room <file.json>` puts such a file through the gate every room must pass.

import { readFileSync } from 'node:fs';
import { validate } from '../src/engine/validate';
import type { RoomDef } from '../src/engine/types';

if (mode === 'export') console.log(JSON.stringify(roomOf(content, process.argv[3] ?? 'wild_2_1'), null, 2));
if (mode === 'room') {
  const room = JSON.parse(readFileSync(process.argv[3], 'utf8')) as RoomDef;
  const problems = validate(content, room);
  console.log(problems.length ? `${room.id}: rejected\n  ${problems.join('\n  ')}` : `${room.id}: accepted. It can be walked, everything in it can be reached, and every word and item it uses is known.`);
}

const MODES = ['front', 'honest', 'posed', 'drawn', 'faces', 'tender', 'corpus', 'promised', 'told', 'waits', 'repeats', 'asks', 'times', 'news', 'jobs', 'thaw', 'year', 'raise', 'trade', 'stray', 'way', 'nouns', 'seen', 'says', 'words', 'fights', 'flee', 'country', 'music', 'phrases', 'soak', 'fuzz', 'campaign', 'menus', 'cut', 'sights', 'solemn', 'doing', 'orun', 'tries', 'export', 'room', 'run', 'talk', 'looks', 'knows', 'scenes', 'said', 'glimpses', 'stuck', 'meant', 'signals', 'gives', 'pops', 'found', 'opening', 'walks'];
if (!MODES.includes(mode)) console.log(`usage: qa ${MODES.join(' | ')}`);

// ---------------------------------------------------------------------------------------------
// Run: a new Thane who will not fight sets out from the ford and runs for it, one way, as far as
// they can get. When anything comes close they step off the nearest edge of the picture and
// straight back, which is what a player does who has found that the wild forgets them. How far
// they get, and how fast, is how well the wild holds a player back.

function runner(ticks: number): void {
  const PWx = 320;
  for (const way of ['e', 'n', 'w', 's'] as const) {
    for (const seed of [1, 2, 3]) {
      const sim = new Sim(content, { behaviours, seed });
      const p = sim.p;
      const [vx, vy] = { e: [1, 0], w: [-1, 0], n: [0, -1], s: [0, 1] }[way];
      let best = 0;
      let paces: { dx: number; dy: number }[] = [];
      let hops = 0;
      let calm = 0;
      let reached = 0;
      let followed = 0;
      let low = p.hp;
      let drift = way === 'e' || way === 'w' ? 'n' : 'e';
      let lastRoom = '';
      let spot: [number, number] | null = null;
      let t = 0;
      const far = (): number => {
        const m = /^wild_(-?\d+)_(-?\d+)$/.exec(sim.state.room);
        return m ? Number(m[1]) * vx + Number(m[2]) * vy : 0;
      };
      for (; t < ticks && !p.dead; t++) {
        const sc = sim.scene();
        const foes = sim.rs.actors.filter((a) => a.kind === 'enemy' && a.act !== 'dead' && content.enemies[a.ref]?.ai !== 'prey' && !(a.ai.lag > 0));
        const near = Math.min(999, ...foes.map((a) => Math.hypot(a.x - p.x, (a.y - p.y) * 2)));
        const ex = sim.room.exits ?? {};
        const edge = (side: string): [number, number] => (side === 'e' ? [PWx - 7, p.y] : side === 'w' ? [6, p.y] : side === 'n' ? [p.x, sc.walkTop + 1] : [p.x, 198]);
        // Somewhere along an edge that can actually be walked to, as near as may be.
        const plan = (side: string): { dx: number; dy: number }[] => {
          if (lastRoom === sim.state.room + side && spot) return routeTo(sc, p.x, p.y, spot[0], spot[1]);
          lastRoom = sim.state.room + side;
          const spots: [number, number][] = [];
          for (let k = 0; k <= 12; k++) {
            if (side === 'e' || side === 'w') spots.push([side === 'e' ? PWx - 7 : 6, sc.walkTop + 2 + ((198 - sc.walkTop - 4) * k) / 12]);
            else spots.push([8 + (304 * k) / 12, side === 'n' ? sc.walkTop + 1 : 197]);
          }
          spots.sort((a, b) => Math.hypot(a[0] - p.x, (a[1] - p.y) * 2) - Math.hypot(b[0] - p.x, (b[1] - p.y) * 2));
          for (const [tx, ty] of spots) {
            const r = routeTo(sc, p.x, p.y, tx, ty);
            const end = r[r.length - 1] ?? { x: p.x, y: p.y };
            if (Math.hypot(end.x - tx, (end.y - ty) * 2) < 6) {
              spot = [tx, ty];
              return r;
            }
          }
          spot = edge(side);
          return routeTo(sc, p.x, p.y, ...spot);
        };
        if (calm > 0) calm--;
        // Along the seam between two rows of screens: whenever anything comes close, step over
        // into the next row, where everything has just been put back where it started.
        const across = way === 'e' || way === 'w' ? ['n', 's'] : ['e', 'w'];
        let goal: string = way;
        // Up against a wall with no way through: follow it, looking for a gap.
        if (!ex[way as 'n']) {
          if (!ex[drift as 'n']) drift = across.find((s) => s !== drift && ex[s as 'n']) ?? drift;
          goal = drift;
        }
        if (near < 60 && !calm) {
          const sides = across.filter((s) => ex[s as 'n']);
          const d = (s: string): number => Math.hypot(edge(s)[0] - p.x, (edge(s)[1] - p.y) * 2);
          goal = sides.sort((a, b) => d(a) - d(b))[0] ?? way;
        }
        if (t % 6 === 0 || !paces.length) paces = plan(goal);
        const pace = paces.shift() ?? { dx: { e: 1, w: -1 }[goal as 'e'] ?? 0, dy: { n: -1, s: 1 }[goal as 'n'] ?? 0 };
        let dx = pace.dx;
        let dy = pace.dy;
        // At the edge, keep pressing outward.
        if (!paces.length) [dx, dy] = [{ e: 1, w: -1 }[goal as 'e'] ?? 0, { n: -1, s: 1 }[goal as 'n'] ?? 0];
        const room = sim.state.room;
        sim.step([{ t: 'move', dx, dy }]);
        low = Math.min(low, p.hp);
        if (sim.state.room !== room) {
          paces = [];
          if (goal !== way) (hops++, (calm = 20));
          if (far() > best) reached = t;
          best = Math.max(best, far());
          // Whatever came after them into this screen.
          if (sim.rs.actors.some((a) => (a.ai.lag ?? 0) > 0)) followed++;
        }
      }
      console.log(`${way} seed ${seed}: ${best} screens out (${p.dead ? 'dead' : 'alive'}), the furthest reached at ${Math.round(reached / 20)}s; ${followed} screens entered with something on their heels, ${hops} hops aside; lowest ${Math.round(low)} hp, ${Math.round(p.hp)} at the end (${Math.round(t / 20)}s)`);
    }
  }
}
if (mode === 'run') runner(Number(process.argv[3] ?? 12000));

// ---------------------------------------------------------------------------------------------
// Flee: something has seen a new Thane, ninety paces off, and the Thane turns and runs east,
// straight, through three screens of country emptied of everything else. Is it ever caught?
function flee(): void {
  const packs: [string, string[]][] = [['wolf', ['wolf']], ['two wolves', ['wolf', 'wolf']], ['bandit', ['bandit']], ['bear', ['bear']], ['dead walker', ['wight']]];
  for (const [name, foes] of packs) {
    let caught = 0;
    let hits = 0;
    let lost = 0;
    let screens = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const sim = new Sim(content, { behaviours, seed });
      const p = sim.p;
      let room = '';
      const clear = (): void => {
        if (sim.state.room === room) return;
        room = sim.state.room;
        sim.rs.actors = sim.rs.actors.filter((a) => a.kind !== 'enemy' || a.id.startsWith('dyn:'));
      };
      sim.enterRoom('wild_3_0', 120, 150, 'right');
      sim.drain();
      clear();
      foes.forEach((f, k) => {
        const a = (sim as any).makeActor(`dyn:test${k}`, 'enemy', f, 30, 150 + k * 10, 'right', content.enemies[f].hp);
        a.ai.seen = 1;
        sim.rs.actors.push(a);
      });
      const hp0 = p.hp;
      let struck = 0;
      let last = p.hp;
      let t = 0;
      for (; t < 20 * 30 && !p.dead; t++) {
        sim.step([{ t: 'move', dx: 1, dy: 0 }]);
        sim.drain();
        clear();
        if (p.hp < last) struck++;
        if (process.env.DBG && seed === 1 && t % 20 === 0) console.log(t, sim.state.room, Math.round(p.x), sim.rs.actors.filter((a) => a.kind === 'enemy').map((a) => `${a.ref}@${Math.round(a.x)} lag${a.ai.lag ?? 0} seen${a.ai.seen ?? 0} act${a.act}`).join(' '));
        last = p.hp;
        if (/^wild_6_/.test(sim.state.room)) break;
      }
      if (struck) caught++;
      hits += struck;
      lost += hp0 - p.hp;
      screens += Number(/^wild_(-?\d+)/.exec(sim.state.room)?.[1] ?? 3) - 3;
    }
    console.log(`${name.padEnd(12)} caught ${caught}/10, ${(hits / 10).toFixed(1)} blows taken, ${Math.round(lost / 10)} health lost of 40, ${(screens / 10).toFixed(1)} screens run`);
  }
}
if (mode === 'flee') flee();

// ---------------------------------------------------------------------------------------------
// Talk and looks: what everybody says, and what everything looks like, at each point of the story.
// `STATES=<dir> npm test` keeps the game at fifteen points along the walkthrough; then
//   npm run qa -- talk <dir>    every person's greeting and every topic, typed or offered
//   npm run qa -- looks <dir>   every hand-made room and thing a player can LOOK at
// For each, which branch answers at each point (a string of letters, one per point; '-' for no
// answer, '.' for a thing not there), and the words of each branch used. A line written for early
// in the story and still said late is the thing to look for.

import { readdirSync } from 'node:fs';
import { all as allOf } from '../src/engine/rules';

/** Every saved game in a folder, by name. */
function saved(dir: string): { name: string; state: GameState }[] {
  return readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => ({ name: f.replace('.json', ''), state: JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as GameState }));
}

function story(dir: string): { sims: Sim[]; key: string } {
  const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  const sims = files.map((f) => new Sim(content, { saved: JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')), behaviours }));
  return { sims, key: files.map((f, i) => `${String.fromCharCode(97 + i)}=${f.replace('.json', '')}`).join(' ') };
}
type Branch = { if?: Parameters<typeof allOf>[1]; text: string };
function branches(label: string, list: Branch[], sims: Sim[], present: (s: Sim) => boolean = () => true): void {
  if (!list.length) return;
  const picks = sims.map((s) => (present(s) ? list.findIndex((b) => allOf(s, b.if)) : -2));
  console.log(`\n## ${label}: ${picks.map((p) => (p === -2 ? '.' : p < 0 ? '-' : String(p))).join('')}`);
  for (const i of [...new Set(picks)].filter((i) => i >= 0)) {
    const at = picks.map((p, j) => (p === i ? String.fromCharCode(97 + j) : '')).join('');
    console.log(`  [${i}] (${at}) ${list[i].text.replace(/\n+/g, ' ')}`);
  }
}
if (mode === 'talk' || mode === 'looks') {
  const { sims, key } = story(process.argv[3] ?? '.');
  console.log(`points: ${key}`);
  if (mode === 'talk')
    for (const ch of Object.values(content.chars))
      for (const [k, t] of [['(talk)', ch.talk], ...Object.entries(ch.topics ?? {})] as const) {
        if (!t) continue;
        branches(`${ch.id} / ${k}`, typeof t === 'string' ? [{ text: t }] : t.map((b) => ({ if: b.if, text: b.say })), sims);
      }
  else
    for (const r of Object.values(content.rooms)) {
      const looks = (o: { look?: string; lookWhen?: { if?: Branch['if']; look: string }[] }): Branch[] => [...(o.lookWhen ?? []).map((b) => ({ if: b.if, text: b.look })), ...(o.look ? [{ text: o.look }] : [])];
      branches(`ROOM ${r.id}`, looks(r), sims);
      for (const t of r.things ?? [])
        branches(`${r.id} / ${t.id}`, looks(t), sims, (s) => {
          const rs = s.state.rooms[r.id];
          return !rs || (!rs.gone.includes(t.id) && (!t.hidden || rs.shown.includes(t.id)));
        });
    }
}

// ---------------------------------------------------------------------------------------------
// Knows: who would only shrug, asked about what has happened. For each person and each thing the
// story has shown or done by then, at each of the points `STATES=<dir> npm test` keeps, whether
// they have something of their own to say ('+') or fall back on their shrug ('-').
//   npm run qa -- knows <dir> [person...]

const STORY_NOUNS = [
  'elder', 'tova', 'odd', 'halla', 'sigga', 'toke', 'gorm', 'fenn', 'runa', 'brekka', 'ivar', 'ragna', 'eyvind',
  'hearth', 'weather', 'iska', 'veth', 'sol', 'orun', 'word', 'menhir', 'bottle', 'flint', 'ring', 'thane', 'cup', 'bench', 'barrow', 'ember',
  'dog', 'wolf', 'bow', 'bandit', 'grain', 'reaver', 'sledge', 'tarn', 'amulet', 'gap', 'north', 'dolmen', 'wight', 'kneeler', 'boy',
  'village', 'hall', 'inn', 'food', 'dough', 'ale', 'anvil', 'sheep', 'eldmark', 'wild', 'work', 'name', 'tower', 'camper', 'muffler', 'glove', 'greyback',
];
if (mode === 'knows') {
  const { sims, key } = story(process.argv[3] ?? '.');
  const only = process.argv.slice(4);
  console.log(`points: ${key}`);
  for (const ch of Object.values(content.chars)) {
    if (only.length && !only.includes(ch.id)) continue;
    const rows: string[] = [];
    for (const noun of STORY_NOUNS) {
      const t = ch.topics?.[noun];
      const marks = sims.map((s) => {
        if (!t) return '-';
        if (typeof t === 'string') return '+';
        return t.some((b) => allOf(s, b.if)) ? '+' : '-';
      });
      if (marks.includes('-')) rows.push(`  ${noun.padEnd(10)} ${marks.join('')}`);
    }
    console.log(`\n## ${ch.id}: ${rows.length} shrugs\n${rows.join('\n')}`);
  }
}

// ---------------------------------------------------------------------------------------------
// Way: a new Thane walks from the High Garth to the Giant's Table through each pass in the first
// wall, by taps alone (a tap at the far edge of each screen, as a phone player walks), and never
// fights. How many screens on the way have something set on them, by day and by night, fair and
// gentle, and in every kind of weather? The pass itself is counted apart: holding it is what it is
// for, and it has other ways by. SKY=<kind> walks it in one weather only ('own' for the game's own).

import { Shell } from '../src/engine/shell';
import { DAY_LENGTH } from '../src/engine/sim';
import { bandOf, cellOf, edgeOf, isPass, placeAt } from '../src/engine/frontier';
import { hostile as isHostile } from '../src/engine/combat';
import { stage as coldStage, warmth } from '../src/engine/cold';

function way(): void {
  // From the High Garth, past the valley's last steading; FROM=ford walks it from the valley's mouth.
  const from: [number, number] = process.env.FROM === 'ford' ? [0, 2] : [0, 5];
  const to = content.frontier!.grid.dolmen;
  const ring = content.frontier!.marches!.rings[0];
  const passes: [number, number][] = [];
  for (let x = -ring; x <= ring; x++) for (let y = ring - 2; y <= ring + 2; y++) if (isPass(content, x, y) && bandOf(content, x, y) === 0 && edgeOf(content, x, y, 's') === 'pass') passes.push([x, y]);
  const STEP: Record<string, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
  // The shortest walk between two screens that goes through the wall only by the given pass.
  const path = (a: [number, number], b: [number, number], pass: [number, number]): [number, number][] => {
    const key = (c: [number, number]): string => c.join(',');
    const prev = new Map<string, string>([[key(a), '']]);
    const queue: [number, number][] = [a];
    while (queue.length) {
      const c = queue.shift()!;
      if (key(c) === key(b)) break;
      for (const [side, [dx, dy]] of Object.entries(STEP)) {
        const n: [number, number] = [c[0] + dx, c[1] + dy];
        if (prev.has(key(n)) || Math.abs(n[0]) > ring + 2 || n[1] < 3 || n[1] > to[1] + 1) continue;
        const e = edgeOf(content, c[0], c[1], side as 'n');
        if (e === 'wall' || (e === 'pass' && key(c) !== key(pass) && key(n) !== key(pass))) continue;
        prev.set(key(n), key(c));
        queue.push(n);
      }
    }
    const out: [number, number][] = [];
    for (let k = key(b); k; k = prev.get(k) ?? '') out.unshift(k.split(',').map(Number) as [number, number]);
    return out;
  };
  for (const pass of passes) {
    const cells = path(from, to, pass);
    if (process.env.TRACE) console.log(cells.map((c) => c.join(",")).join(" "));
    console.log(`\nThrough ${roomOf(content, placeAt(content, ...pass))!.name} (${pass.join(',')}): ${cells.length - 1} screens`);
    // The game's own weather at that hour, then each kind of weather held all the way.
    const skies = process.env.SKY ? [process.env.SKY] : ['own', ...Object.keys(content.weather?.kinds ?? {})];
    for (const sky of skies)
    for (const when of ['day', 'night'])
      for (const gentle of [false, true]) {
        // On gentle the weather is only to be looked at: once is enough.
        if (gentle && sky !== 'own') continue;
        const mem = new Map<string, string>();
        const shell = new Shell(content, { get: (k) => mem.get(k) ?? null, set: (k, v) => void mem.set(k, v) }, false, behaviours);
        shell.startHint = '';
        const sim = shell.sim;
        sim.state.tick = DAY_LENGTH * 3 + (when === 'night' ? 0.62 : 0.12) * DAY_LENGTH;
        if (gentle) sim.state.flags.gentle = true;
        if (sky !== 'own') sim.state.flags['sky.is'] = sky;
        sim.state.flags[`pass.${placeAt(content, ...pass)}`] = true;
        sim.enterRoom(placeAt(content, ...from), 160, 150);
        shell.modals = [];
        const struck = new Map<string, Set<string>>();
        let low = sim.p.hp;
        // The cold on the way: how low warmth went, and how far it got in (0 warm .. 3 numb).
        let lowWarm = warmth(sim);
        let worst = 0;
        const t0 = sim.state.tick;
        const chill = (): void => void ((lowWarm = Math.min(lowWarm, warmth(sim))), (worst = Math.max(worst, coldStage(sim))));
        for (let i = 1; i < cells.length && !sim.p.dead; i++) {
          const [fx, fy] = cellOf(content, sim.state.room)!;
          const [tx, ty] = cells[i];
          const side = tx > fx ? 'e' : tx < fx ? 'w' : ty > fy ? 's' : 'n';
          const here = sim.state.room;
          if (process.env.TRACE) console.log(`    ${sim.room.name} -> ${side} (${Math.round(sim.p.x)},${Math.round(sim.p.y)})`);
          for (let t = 0; t < 3000 && sim.state.room === here && !sim.p.dead; t++) {
            if (!shell.modal && t % 10 === 0 && !(shell as unknown as { bound: unknown }).bound) {
              const sc = sim.scene();
              const mid = Math.round((sc.walkTop + 198) / 2);
              shell.walkTo(side === 'e' ? 317 : side === 'w' ? 2 : 160, side === 's' ? 197 : side === 'n' ? sc.walkTop - 4 : mid);
            }
            shell.tick();
            for (let g = 0; g < 20 && shell.modal; g++) shell.keyDown(shell.modal.k === 'list' ? 'Escape' : 'Enter');
            for (const a of sim.rs.actors)
              if (a.kind === 'enemy' && isHostile(sim, a) && (a.ai.atk > 0 || a.ai.draw > 0)) (struck.get(sim.room.name) ?? struck.set(sim.room.name, new Set()).get(sim.room.name)!).add(a.ref);
            low = Math.min(low, sim.p.hp);
            chill();
          }
          if (sim.state.room === here) {
            console.log(`  ${sky} ${when} ${gentle ? 'gentle' : 'fair'}: stuck in ${sim.room.name}`);
            break;
          }
        }
        // At the Table: by day, sit and wait for dark, as the scratching there says; then read the rune.
        if (sim.state.room === 'dolmen' && !sim.p.dead) {
          for (const line of when === 'day' ? ['wait', 'read rune'] : ['read rune']) {
            shell.submit(line, 'offered');
            for (let t = 0; t < 600 && !sim.p.dead; t++) {
              shell.tick();
              for (let g = 0; g < 20 && shell.modal; g++) shell.keyDown(shell.modal.k === 'list' ? 'Escape' : 'Enter');
              for (const a of sim.rs.actors)
                if (a.kind === 'enemy' && isHostile(sim, a) && (a.ai.atk > 0 || a.ai.draw > 0)) (struck.get(sim.room.name) ?? struck.set(sim.room.name, new Set()).get(sim.room.name)!).add(a.ref);
              low = Math.min(low, sim.p.hp);
            }
          }
          if (!sim.p.words.includes('word:sol')) console.log(`  ${sky} ${when} ${gentle ? 'gentle' : 'fair'}: the rune was not read`);
        }
        const list = [...struck].map(([room, kinds]) => `${room} (${[...kinds].join(', ')})`);
        const cold = `; warmth fell to ${Math.round(lowWarm)} (${['warm', 'chilled', 'cold', 'numb'][worst]}) in ${Math.round((sim.state.tick - t0) / 20)}s`;
        console.log(`  ${sky.padEnd(8)} ${when.padEnd(5)} ${gentle ? 'gentle' : 'fair  '}: ${struck.size} fight${struck.size === 1 ? '' : 's'}${list.length ? ': ' + list.join('; ') : ''}; lowest health ${Math.round(low)}/${sim.p.maxHp}${cold}${sim.p.dead ? ', DIED' : sim.state.room === 'dolmen' ? '' : `, did not arrive (in ${sim.room.name})`}`);
      }
  }
}
if (mode === 'way') way();

// ---------------------------------------------------------------------------------------------
// Nouns: whatever a place's words name, and whatever its picture draws, must answer LOOK. For every
// hand-made room, and every generated screen (and every room under one) within RING screens of
// home, by day: each thing named in what LOOK says there and in what its things look like, and
// each prop drawn that a player would point at, is looked at, as a player would type it. What gets
// "You see nothing like that here", "nothing special", or "does not know the word" is listed.
// Then the grid (tools/grid.ts): each of those things, within GRID screens of home, tried with every
// plain verb and every runeword, and what gets only a stock refusal counted.
//   npm run qa -- nouns            (RING=8; GRID=4, 0 for none; VERBOSE=1 lists every one; ALL=1 also lists
//                                   the answers; LINES=1 every line of the grid; ONLY=<rooms>;
//                                   PART=1/4 a quarter of the places)

/** Determiners after which a thing is named. */
const DET = new Set('the a an two three four five six seven eight nine ten eleven twelve some its his her their your every each one this that these those another no several old'.split(' '));
/** Nouns that are never a thing to look at: ways of speaking, times, measures, parts of the picture's frame. */
const ABSTRACT = new Set(('inside outside way ways time times moment moments while end ends side sides rest top bottom foot half kind sort thing things something nothing anything everything place places part parts world country edge edges middle front back length height width size distance ' +
  'day days night nights morning evening summer winter spring autumn year years week weeks hour hours minute minutes second breath breaths look sound sounds noise smell taste ' +
  'north south east west left right sun moon idea point same other others first last next lot lots deal matter fact case reason sense word words name names story stories ' +
  'ago climbs cross crosses hangs deep comes goes leans stands lies runs thump cut half more less none both all any much many lot rows bit bits piece pieces row ' +
  'one ones two three dark light air cold warmth heat quiet silence wind weather shape shapes colour color line lines mark number trouble use step steps pace paces yard yards mile miles inch foot feet hand hands head heads eye eyes mouth face back knees heart life death').split(' '));
const SIMILE = /\b(like|as if|as though|the way|as)\s+$/;

/** The things a passage of description names: "the dead tree", "a hide tent", "two pines". */
function namedIn(text: string): string[] {
  const out: string[] = [];
  // Nobody needs to be able to look at what is only spoken of.
  const plain = text.replace(/"[^"]*"/g, ' . ').replace(/[“][^”]*[”]/g, ' . ');
  for (const sentence of plain.split(/[.;:!?()]+/)) {
    const words = sentence.toLowerCase().replace(/[^a-z' ,-]+/g, ' ').replace(/,/g, ' , ').split(/[\s]+/).filter(Boolean);
    for (let i = 0; i < words.length; i++) {
      if (!DET.has(words[i])) continue;
      if (SIMILE.test(words.slice(Math.max(0, i - 3), i).join(' ') + ' ')) continue;
      const chunk: string[] = [];
      for (let j = i + 1; j < words.length && chunk.length < 4; j++) {
        const w = words[j].replace(/^'+|'+$/g, '').replace(/'s$/, '');
        if (w === ',' || STOP.has(w) || DET.has(w)) break;
        chunk.push(w);
      }
      while (chunk.length && /(ly|ing|ed)$/.test(chunk[chunk.length - 1]) && chunk.length > 1) chunk.pop();
      if (!chunk.length) continue;
      const head = chunk[chunk.length - 1].split('-').pop()!;
      if (head.length < 3 || ABSTRACT.has(head) || /(ly|ing)$/.test(head)) continue;
      out.push(chunk.slice(-2).join(' ').replace(/-/g, ' '));
    }
  }
  return out;
}

/** What a player would type to look at each kind of thing drawn. Props not here are furniture of something else. */
const DRAWN: Record<string, string> = {
  pine: 'tree', boulder: 'boulder', well: 'well', woodpile: 'woodpile', fence: 'fence', brazier: 'brazier', sarcophagus: 'coffin',
  stone: 'stone', mound: 'mound', tent: 'tent', campfire: 'fire', tower: 'tower', haystack: 'hay', sheep: 'sheep', barrel: 'barrel', anvil: 'anvil',
  signpost: 'signpost', bridge: 'bridge', banner: 'banner', treasure: 'treasure', rune: 'rune', deadtree: 'tree', greatoak: 'tree', bell: 'bell',
  dolmen: 'dolmen', cairn: 'cairn', sledge: 'sledge', icehole: 'hole', icebox: 'box', oven: 'oven', crag: 'crag', wall: 'wall', scarp: 'wall',
  bookcase: 'books', bookstack: 'books', boxbed: 'bed', bed: 'bed', longtable: 'table', table: 'table', bench: 'bench', stool: 'stool', shield: 'shield',
  amulet: 'moonstone', raven: 'raven', town: 'town', hangsnow: 'snow', prints: 'tracks', smoke: 'smoke',
};
const FAR: Record<string, string> = { oak: 'dead tree', gate: 'towers', dolmen: 'stone table', smoke: 'smoke', smokes: 'smoke' };

/** How well each foe stands out from the snow at its worst: any hour, any weather, near and further off (ROOMS=wild_5_2,...). */
function seenCheck(): void {
  const rooms = (process.env.ROOMS ?? 'wild_-2_6,wild_5_2').split(',');
  const all: Seen[] = [];
  for (const room of rooms) for (const hour of HOURS) for (const sky of skies()) all.push(...seenIn(room, hour, sky, [50, 110, 160]));
  console.log(`Foes against the snow in ${rooms.join(', ')}: ${all.length} looks. The worst for each (share of it that stands out, pixels):`);
  for (const id of foes()) {
    const worst = all.filter((s) => s.foe === id).sort((a, b) => a.share - b.share)[0];
    console.log(`  ${id.padEnd(12)} ${String(Math.round(worst.share * 100)).padStart(3)}% ${String(worst.px).padStart(4)}  at ${worst.at}, hour ${worst.hour}, ${worst.sky}`);
  }
}

function nounsCheck(): void {
  const ring = Number(process.env.RING ?? 8);
  const ids: string[] = Object.keys(content.rooms);
  for (let y = -ring; y <= ring; y++)
    for (let x = -ring; x <= ring; x++) {
      const def = roomOf(content, `wild_${x}_${y}`);
      if (!def || ids.includes(def.id)) continue;
      ids.push(def.id);
      const below = (def.doors ?? []).map((d) => d.to);
      while (below.length) {
        const to = below.shift()!;
        if (ids.includes(to) || !roomOf(content, to)) continue;
        ids.push(to);
        for (const d of roomOf(content, to)?.doors ?? []) if (!d.to.startsWith('wild_')) below.push(d.to);
      }
    }
  const t = content.text;
  const failed = (said: string): boolean =>
    said === t.notHere || said.startsWith(t.unknownWord.split('"')[0]) || said.startsWith(t.nothingSpecial.split('%s')[0]) || said === '(nothing)';
  let looked = 0;
  const bad = new Map<string, string[]>();
  const quoted = new Map<string, string[]>();
  const answers: string[] = [];
  // The grid (every verb and word on each thing) is tried a little less far out: it is a great many lines.
  const grid = newGrid();
  const gridRing = Number(process.env.GRID ?? 4);
  const near = new Set(ids.filter((id) => { const m = /_(-?\d+)_(-?\d+)/.exec(id); return !m || Math.max(Math.abs(Number(m[1])), Math.abs(Number(m[2]))) <= gridRing; }));
  // PART=1/4 does a quarter of the places, for running the parts side by side.
  const [part, parts] = (process.env.PART ?? '1/1').split('/').map(Number);
  for (const [k, id] of ids.entries()) {
    if (k % parts !== part - 1) continue;
    // Pictures already left behind are not wanted again.
    pictures.clear();
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(id)) continue;
    const def = roomOf(content, id)!;
    const sim = new Sim(content, { behaviours, scenes: pictures });
    sim.state.flags.light = 1e9;
    sim.enterRoom(id, 160, 140);
    sim.drain();
    // By day, and with nothing hostile coming: what is said of a place on a quiet look.
    for (const a of sim.rs.actors) a.ai.calm = 1e6;
    sim.step([{ t: 'say', line: 'look' }]);
    const lookText = sim.drain().flatMap((e) => (e.t === 'say' ? [e.text] : [])).join(' ');
    // (The player's own chest and boots, that a tide-line or a bush comes up to, are not things of the place.)
    const texts = [lookText, ...sim.things().map((th) => sim.wouldTell(sim.lookOf(th)))].map((s) => s.replace(/\byour (?:chest|boots?)\b/g, 'you'));
    const phrases = new Set(texts.flatMap(namedIn));
    // What is drawn, by the name a player would give it: the first word that maps to what it answers.
    const typedFor = (t: string): string | undefined => DRAWN[t] ?? (content.drawn?.[t] ? content.drawn[t].nouns[0] : undefined);
    for (const p of def.scene.props ?? []) {
      if (p.t === 'far' && p.v && FAR[p.v]) phrases.add(FAR[p.v]);
      else if (typedFor(p.t)) phrases.add(typedFor(p.t)!);
    }
    for (const l of def.scene.layers ?? []) if (DRAWN[l.t]) phrases.add(DRAWN[l.t]);
    if (gridRing && near.has(id)) tryGrid(content, behaviours, sim, phrases, grid, process.env.LINES ? (l) => console.log(l) : undefined);
    for (const phrase of phrases) {
      const s = new Sim(content, { saved: JSON.parse(JSON.stringify(sim.state)), behaviours, scenes: pictures });
      s.enterRoom(id, sim.p.x, sim.p.y);
      for (const a of s.rs.actors) a.ai.calm = 1e6;
      s.drain();
      s.step([{ t: 'say', line: `look at the ${phrase}` }]);
      const said = s.drain().flatMap((e) => (e.t === 'say' ? [e.text] : []))[0] ?? '(nothing)';
      looked++;
      if (failed(said)) (bad.get(phrase) ?? bad.set(phrase, []).get(phrase)!).push(id);
      else {
        // Answered only by the sentence of the place's own words that names it.
        if (lookText.includes(said) && said !== lookText) (quoted.get(phrase) ?? quoted.set(phrase, []).get(phrase)!).push(id);
        if (process.env.ALL) answers.push(`${id}: ${phrase} -> ${said.slice(0, 90)}`);
      }
    }
  }
  const rows = [...bad].sort((a, b) => b[1].length - a[1].length);
  const count = rows.reduce((n, [, where]) => n + where.length, 0);
  const q = [...quoted.values()].reduce((n, w) => n + w.length, 0);
  console.log(`${looked} things looked at in ${ids.length} rooms (generated ones within ${ring} screens); ${count} unanswered, ${rows.length} different words. ${q} more answered only by the sentence that names them.`);
  if (process.env.QUOTED) for (const [phrase, where] of [...quoted].sort((a, b) => b[1].length - a[1].length).slice(0, 40)) console.log(`  (quoted) ${phrase.padEnd(22)} ${where.length}  ${[...new Set(where)].slice(0, 4).join(', ')}`);
  for (const [phrase, where] of rows.slice(0, process.env.VERBOSE ? 1000 : 60)) console.log(`  ${phrase.padEnd(22)} ${where.length}  ${[...new Set(where)].slice(0, 4).join(', ')}`);
  if (process.env.ALL) console.log(answers.join('\n'));
  if (gridRing) gridReport(grid, process.env.VERBOSE ? 1000 : 40);
}
if (mode === 'nouns') nounsCheck();
if (mode === 'seen') seenCheck();

// ---------------------------------------------------------------------------------------------
// Says: what a place says of itself that the same place, or the next one, gives the lie to. For
// every hand-made room and every generated screen within RING of home, by day and by night:
//   - the same sentence twice in one LOOK;
//   - something said to be watching the player, and in the same breath not to have seen them;
//   - somebody keeping to their own ground, said when spoken to to be coming on;
//   - a beast's words ("it", "its kind") used of a person;
//   - something left for somebody to come back for, where somebody still keeps their ground;
//   - a sentence of description met again within two screens (the wild repeating itself), counted
//     once for each two screens that near each other that say it.
//   npm run qa -- says        (RING=8; VERBOSE=1 lists every one)

function saysCheck(): void {
  const ring = Number(process.env.RING ?? 8);
  const problems: Record<string, string[]> = { twice: [], watching: [], coming: [], beast: [], left: [], again: [] };
  const seenAt = new Map<string, [number, number][]>();
  const ids: string[] = Object.keys(content.rooms).filter((id) => content.rooms[id].scene.kind === 'outdoor');
  for (let y = -ring; y <= ring; y++) for (let x = -ring; x <= ring; x++) if (roomOf(content, `wild_${x}_${y}`)?.id === `wild_${x}_${y}`) ids.push(`wild_${x}_${y}`);
  const sentences = (t: string): string[] => t.split(/(?<=[.!?]["”]?)\s+/).map((s) => s.trim()).filter((s) => s.length > 24);
  for (const id of ids)
    for (const night of [false, true]) {
      const sim = new Sim(content, { behaviours });
      if (night) sim.state.tick = Math.round(DAY_LENGTH * 0.5);
      // Standing where somebody coming in would, outside anybody's own ground.
      const spots: [number, number][] = [[160, 162], [24, 150], [296, 150], [160, 140]];
      const inside = (x: number, y: number): boolean => sim.rs.actors.some((a) => (a.ai.post ?? 0) > 0 && Math.hypot(x - a.ai.px, (y - a.ai.py) * 2) <= a.ai.post);
      sim.enterRoom(id, 160, 162);
      const [sx, sy] = spots.find(([x, y]) => !inside(x, y)) ?? spots[0];
      [sim.p.x, sim.p.y] = [sx, sy];
      for (const a of sim.rs.actors) a.ai.calm = 1e6;
      sim.drain();
      sim.step([{ t: 'say', line: 'look' }]);
      const look = sim.drain().flatMap((e) => (e.t === 'say' ? [e.text] : [])).join(' ');
      const where = `${id}${night ? ' (night)' : ''}`;
      const list = sentences(look);
      const dup = list.find((s, i) => list.indexOf(s) !== i);
      if (dup) problems.twice.push(`${where}: "${dup.slice(0, 70)}"`);
      // (Game that has not seen anybody "yet" is only waiting to bolt, whoever else is watching.)
      if (/(watching|watches|watch) you|turn their heads|look at you/i.test(look) && /not seen you(?! yet)/i.test(look)) problems.watching.push(`${where}: ${look.match(/[^.]*(watching|watches|watch) you|turn their heads|look at you[^.]*/i)![0].trim().slice(0, 60)} / ${look.match(/[^.]*not seen you[^.]*\./i)![0].trim().slice(0, 60)}`);
      const keepers = sim.rs.actors.filter((a) => a.kind === 'enemy' && (a.ai.post ?? 0) > 0 && content.enemies[a.ref]?.hail);
      for (const a of keepers) if (/stopped coming|coming on|keeps coming/i.test(content.enemies[a.ref].hail!)) problems.coming.push(`${where}: ${a.ref}: "${content.enemies[a.ref].hail!.slice(-40)}"`);
      for (const a of sim.rs.actors) {
        const def = content.enemies[a.ref];
        if (a.kind !== 'enemy' || !def || def.undead || (def.spec.body && def.spec.body !== 'human')) continue;
        const s = new Sim(content, { saved: JSON.parse(JSON.stringify(sim.state)), behaviours });
        s.enterRoom(id, a.x + 10, a.y);
        s.drain();
        s.step([{ t: 'say', line: `look at ${def.nouns[0]}` }]);
        const said = s.drain().flatMap((e) => (e.t === 'say' ? [e.text] : [])).join(' ');
        if (/\bIt is (old|bigger)|of its kind|seen one like it/.test(said)) problems.beast.push(`${where}: ${a.ref}`);
      }
      const kept = sim.rs.actors.some((a) => a.kind === 'enemy' && (a.ai.post ?? 0) > 0);
      if (kept) {
        const things = sim.things().map((t) => sim.wouldTell(sim.lookOf(t))).join(' ');
        if (/meant to come back for it|nobody has been back/i.test(things)) problems.left.push(`${where}`);
      }
      if (!night) {
        const at = /^wild_(-?\d+)_(-?\d+)$/.exec(id);
        // What the place says of itself, and of whatever in it is to be taken or tried: what a player reads.
        const tried = sim.things().filter((t) => t.take || t.try?.length || t.icon);
        if (at) for (const s of new Set([...list, ...tried.flatMap((t) => sentences(sim.told(sim.lookOf(t))))])) (seenAt.get(s) ?? seenAt.set(s, []).get(s)!).push([Number(at[1]), Number(at[2])]);
      }
    }
  // The far landmarks and the walls are the same things seen from different places: those may repeat.
  // So are the ways through a wall, told from all along it: what can be seen of whoever holds each.
  const marches = content.frontier?.marches;
  const fars = [...(marches?.holds ?? []).flatMap((h) => [h.far].flat()), ...Object.values(marches?.crossings ?? {}).flatMap((x) => (x.far ? [x.far] : []))].flatMap(tellings).map((t) => t.split('%s')[0]);
  const meant = /Far off to the north|A long way north|Away to the north|wall of grey rock|To the (north|south|east|west) the land goes up/;
  // What is said of a landmark seen far off, whichever way it lies.
  const afar = new Set((content.frontier?.afar ?? []).flatMap((a) => [...[a.look ?? []].flat(), ...(a.near ? [a.near] : [])]).flatMap((t) => ['due north', 'north and west', 'north and east'].flatMap((w) => tellings(t.replaceAll('{way}', w)).flatMap(sentences))));
  // The weather is one sky over all the country: what is said of it is the same from screen to screen.
  const w = content.weather;
  const sky = new Set(w ? [...Object.values(w.kinds).flatMap((k) => [...k.look, ...(k.lookNight ?? [])]), ...Object.values(w.words).flat().map(String)].flatMap(tellings).flatMap(sentences) : []);
  for (const [s, cells] of seenAt) {
    if (meant.test(s) || afar.has(s) || sky.has(s) || fars.some((f) => s.includes(f)) || cells.length < 2) continue;
    // How many times a player crossing the wild would meet it again within two screens of meeting it.
    const near = cells.reduce((n, [x, y], i) => n + cells.filter(([u, v], j) => j > i && Math.max(Math.abs(x - u), Math.abs(y - v)) <= 2).length, 0);
    for (let k = 0; k < near; k++) problems.again.push(`${near}x  "${s.slice(0, 80)}"${k ? `#${k}` : ''}`);
  }
  problems.again.sort((a, b) => parseInt(b) - parseInt(a));
  let total = 0;
  const label: Record<string, string> = { twice: 'the same sentence twice in one LOOK', watching: 'watching, and not seen', coming: 'keeping its ground, said to be coming', beast: "a beast's words for a person", left: 'left to come back for, where somebody keeps their ground', again: 'a sentence met again within two screens of where it was met' };
  for (const [k, rows] of Object.entries(problems)) {
    const uniq = [...new Set(rows)];
    total += uniq.length;
    console.log(`${label[k]}: ${uniq.length}`);
    for (const r of uniq.filter((r) => !/#\d+$/.test(r)).slice(0, process.env.VERBOSE ? 1000 : 8)) console.log(`  ${r}`);
  }
  console.log(`${ids.length} places, by day and by night: ${total} things said that the place gives the lie to.`);
}
if (mode === 'says') saysCheck();

// ---------------------------------------------------------------------------------------------
// Scenes: in each story scene, what a typist would try that gets a stock refusal (tools/scenes.ts).

import { linesOf, prepare, scenes, scenesCheck, typeLine } from './scenes';
if (mode === 'stray') strayReport(Number(process.argv[3] ?? 6), process.env.PART);
if (mode === 'raise') process.exitCode = raiseReport(Number(process.argv[3] ?? 31), { only: process.env.ONLY, verbose: !!process.env.VERBOSE, alone: !!process.env.ALONE }) ? 1 : 0;
if (mode === 'year') process.exitCode = yearReport(Number(process.argv[3] ?? 21)) ? 1 : 0;
if (mode === 'trade') process.exitCode = tradeReport(Number(process.argv[3] ?? 21)) ? 1 : 0;
if (mode === 'thaw') thawReport(Number(process.argv[3] ?? 5), process.env.PART);
if (mode === 'jobs') jobsReport(Number(process.argv[3] ?? 10), process.env.PART);
if (mode === 'repeats') repeatsReport(Number(process.env.NEXT ?? 12), !!process.env.VERBOSE);
if (mode === 'promised') {
  const { bad: early, tried } = kept(content, behaviours, Number(process.argv[3] ?? 2));
  const bad = [...promises(content, behaviours), ...early];
  for (const b of bad) console.log(b);
  console.log(`promised: ${content.dawn?.events.length ?? 0} things that happen at first light, and ${tried} ways of getting to what was promised: ${bad.length} wrong.`);
  process.exitCode = bad.length ? 1 : 0;
}
if (mode === 'corpus') process.exitCode = corpusCheck() ? 1 : 0;
if (mode === 'glimpses') glimpsesReport(Number(process.argv[3] ?? 14));
import { givesReport } from './gives';
if (mode === 'gives') process.exitCode = givesReport(!!process.env.VERBOSE) ? 1 : 0;
import { company, popsReport } from './pops';
if (mode === 'pops') {
  const [part, parts] = (process.env.PART ?? '1/1').split('/').map(Number);
  const dir = process.argv[3];
  const all = [...scenes.map((s) => ({ id: s.id, state: () => prepare(s, dir), lines: s.lines?.slice(0, 10) })), ...company(saved(dir)).map((s) => ({ ...s, state: () => s.state, lines: undefined }))].filter((_, i) => i % parts === part - 1);
  process.exitCode = popsReport(all.map((s) => ({ ...s, state: s.state() })), !!process.env.VERBOSE) ? 1 : 0;
}
if (mode === 'drawn' || mode === 'faces') {
  const kept = saved(process.argv[3]).map((s): [string, GameState] => [s.name, s.state]);
  const how = { part: process.env.PART, only: process.env.ONLY?.split(','), rings: Number(process.env.RINGS ?? 3), aloud: !!process.env.VERBOSE };
  process.exitCode = (mode === 'drawn' ? drawnCheck(kept, how) : facesCheck(kept, how)).bad.length ? 1 : 0;
}
import { stuckReport } from './stuck';
if (mode === 'stuck') process.exitCode = stuckReport(process.env.ONLY?.split(','), !!process.env.VERBOSE) ? 1 : 0;
if (mode === 'scenes') scenesCheck(scenes, process.argv[3] ?? '.');

// ---------------------------------------------------------------------------------------------
// Said: whatever somebody has just named, they can be asked about (tools/said.ts).

import { saidCheck } from './said';
import { meantCheck } from './meant';
import { signalsCheck } from './signals';
if (mode === 'signals') process.exitCode = signalsCheck(content, behaviours, process.argv[3] ?? '.').length ? 1 : 0;
if (mode === 'meant') process.exitCode = meantCheck(content, behaviours, scenes, process.argv[3] ?? '.') ? 1 : 0;
if (mode === 'said') saidCheck(content, behaviours, process.argv[3] ?? '.');
if (mode === 'waits') waitsCheck(content, behaviours, scenes, process.argv[3] ?? '.');
if (mode === 'front') {
  const dir = process.argv[3];
  const kept = dir ? KEPT.map((id) => ({ id, state: JSON.parse(readFileSync(`${dir}/${id}.json`, 'utf8')) })) : [];
  const [part, parts] = (process.env.PART ?? '1/1').split('/').map(Number);
  process.exitCode = frontCheck(front([...kept, ...after()], { only: process.env.ONLY?.split(','), at: process.env.AT, part, parts }), { lines: !!process.env.LINES, verbose: !!process.env.VERBOSE }) ? 1 : 0;
}
if (mode === 'posed') {
  const dir = process.argv[3];
  const kept = readdirSync(dir).filter((f) => /^[a-z][\w-]*\.json$/.test(f)).sort().map((f) => ({ id: f.replace('.json', ''), state: JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) }));
  const [part, parts] = (process.env.PART ?? '1/1').split('/').map(Number);
  // And every line of the story's scenes, over the picture it is told over.
  const told = watch();
  for (const [k, sc] of scenes.entries()) if (k % parts === part - 1) {
    const at = JSON.stringify(prepare(sc, dir));
    for (const line of linesOf(sc)) typeLine(new Sim(content, { saved: JSON.parse(at), behaviours }), line);
  }
  told.stop();
  process.exitCode = posedCheck([...claims([...kept, ...after()], part, parts), ...told.claims], !!process.env.VERBOSE) ? 1 : 0;
}
if (mode === 'tender') {
  const [part, parts] = (process.env.PART ?? '1/1').split('/').map(Number);
  process.exitCode = tenderCheck(TENDER.map((id) => ({ id, state: JSON.parse(readFileSync(`${process.argv[3]}/${id}.json`, 'utf8')) })), part, parts, !!process.env.VERBOSE) ? 1 : 0;
}
if (mode === 'told') toldCheck(content, behaviours, process.argv[3] ?? '.');
if (mode === 'news') newsCheck(content, behaviours, process.argv[3] ?? '.');
import { foundCheck } from './found';
import { openingReport } from './opening';
if (mode === 'found') process.exitCode = foundCheck(content, behaviours, process.argv[3] ?? '.') ? 1 : 0;
if (mode === 'opening') openingReport(!!process.env.VERBOSE);
import { walksCheck } from './walks';
import { claims, posedCheck, watch } from './posed';
import { after, front, frontCheck, KEPT } from './front';

if (mode === 'walks') process.exitCode = walksCheck(content, behaviours, { rings: Number(process.env.RINGS ?? 0), only: process.env.ONLY?.split(','), aloud: !!process.env.VERBOSE, spots: !!process.env.SPOTS }) ? 1 : 0;
import { keptCheck } from './kept';
// (KEPT=1 leaves out the first half, which is the slow one.)
if (mode === 'asks') {
  const wrong = keptCheck(content, behaviours, process.argv[3] ?? '.') + (process.env.KEPT ? 0 : asksCheck(content, behaviours, process.argv[3] ?? '.'));
  process.exitCode = wrong ? 1 : 0;
}
if (mode === 'times') timesReport(content, readFileSync('src/game/behaviours.ts', 'utf8'));
import { honestReport, lately } from './honest';
if (mode === 'honest') process.exitCode = honestReport([...saved(process.argv[3]), ...lately()].filter((s) => !process.env.STATE || process.env.STATE.split(',').includes(s.name))) ? 1 : 0;

// Asks: nobody asks for a thing and then will not take it. Everybody who can be talked to, and
// everybody met on the road who will talk, at every point of the story `STATES=<dir> npm test` keeps,
// is heard out; whatever they say they want, need, take, buy or are short of is then held out to
// them, every kind of thing the player could carry that goes by that name, in several ways of typing
// it. Listed is each that is turned down: nothing changes hands, and the answer is the one that
// anything at all would get.
//
//   npm run qa -- asks <dir>     (ONLY=<people>; PART=1/4 a quarter of the places; VERBOSE=1 shows what was asked for, too)

import { readdirSync, readFileSync } from 'node:fs';
import { holdAt, homes, parseWild, roomOf, wildId } from '../src/engine/frontier';
import { Sim, type Behaviour } from '../src/engine/sim';
import type { Content, SimEvent, Topic } from '../src/engine/types';
import type { Scene } from '../src/engine/scene';

/** Saying that a thing would be welcome: the words before the thing itself. */
const WANT = /\b(?:(?:want|need)(?:s|ed)?|(?:bring|give|find|get|fetch|sell) (?:me|us|her|him)|(?:I|we)(?:'ll|'d)? (?:take|buy|give)|short of|could (?:do with|use)|have you(?: got)?(?: any)?|for want of|pays? for|goes? through)\b([^.;:!?"]{0,70})/gi;
/** Turned down flat before the thing is named: "I've no use for silver", "don't bring me pelts". */
const NOT = /\b(?:don't|do not|never|not|no use|enough|won't|can't|nobody|wouldn't|doesn't|didn't)\b[^.;:!?"]*$/i;

const said = (ev: SimEvent[]): string => ev.flatMap((e) => (e.t === 'say' || e.t === 'note' ? [e.text] : e.t === 'page' ? [e.lines.join(' ')] : [])).join(' ').replace(/\s+/g, ' ').trim();
const texts = (t: Topic | undefined): string[] => (!t ? [] : typeof t === 'string' ? [t] : t.map((b) => b.say));

/** What sounds like an ask and is not one, or is a thing nobody could be holding then: each with why. */
const FINE: Record<string, string> = {
  'marta|ewe': 'wants something dead before it finds the sheep, and is told whose the ewe is',
  'odd|sword': 'wants rime-ice for its edge, and says so when it is that he is given',
  'odd|longsword': 'the same',
  'toke|venison': 'Halla is the one who pays for it',
  'toke|firewood': 'his own fire, one night in the wood',
  'runa|tomeMend': '"I gather things": plants',
  'runa|bottle': 'her own, on its way to Tova',
  'runa|tonic': 'what she sells',
  'fenn|flint': 'what a fire wants, not what he does',
  'brekka|firewood': 'what lies between here and the wall',
  'brekka|bow': 'the arrows are other people\'s, and in her door',
  'brekka|snare': 'what a fox pays for',
  'brekka|wolfcloak': 'what she makes',
  'brekka|oldcloak': 'the same',
  'brekka|bearcloak': 'the same',
};

/** Every state a check like this looks at: those kept from the walkthrough, and the country lived in again. */
export function points(content: Content, dir: string): { at: string; state: Sim['state'] }[] {
  const out = readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => ({ at: f.replace('.json', ''), state: JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as Sim['state'] }));
  const last = out[out.length - 1];
  for (const grown of [false, true]) {
    const state = JSON.parse(JSON.stringify(last.state)) as Sim['state'];
    state.flags['home.at'] ??= 'wild_-3_7';
    const sites = Object.keys(content.settle?.sites ?? {}).map((k) => wildId(...(k.split(',').map(Number) as [number, number])));
    for (const [n, id] of [...new Set([...sites, state.flags['home.at'] as string])].entries()) {
      for (const k of ['roof', 'lit', 'come']) state.flags[`back.${id}.${k}`] = state.tick - 9600 + n;
      Object.assign(state.flags, { [`back.${id}.wood`]: 2, [`back.${id}.food`]: 1, [`road.${id}`]: 'ns', ...(grown ? { [`back.${id}.laid.wood`]: 3, [`back.${id}.laid.food`]: 2, [`back.${id}.grown`]: state.tick - 100 } : {}) });
      const [x, y] = parseWild(id)!;
      const trade = content.settle!.sites[`${x},${y}`]?.trade;
      if (trade) state.flags[`back.trade.${trade}`] = 1;
      state.flags['back.n'] = n + 1;
    }
    out.push({ at: grown ? 'x-grown' : 'w-settled', state });
  }
  // Everybody who holds a gap for a toll has let the player by, before the thaw and after it.
  for (const p of [...out.filter((o) => o.at === 'g-sum' || o.at === 'n-feast')]) {
    const state = JSON.parse(JSON.stringify(p.state)) as Sim['state'];
    for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) if (holdAt(content, x, y)?.toll) state.flags[`let.${wildId(x, y)}`] = state.flags[`pass.${wildId(x, y)}`] = true;
    out.push({ at: `${p.at}-let`, state });
  }
  return out;
}

/** Every place with somebody in it who would answer, near enough to walk to. */
export function peopled(content: Content, rings = 6): string[] {
  const rooms = [...Object.values(content.rooms).filter((r) => r.npcs?.length || r.spawns?.some((s) => content.enemies[s.enemy]?.hail || content.enemies[s.enemy]?.does)).map((r) => r.id), ...Object.values(homes(content)).map(([x, y]) => wildId(x, y))];
  for (let y = -rings; y <= rings; y++)
    for (let x = -rings; x <= rings; x++) {
      const r = roomOf(content, wildId(x, y));
      if (r?.npcs?.some((n) => n.char !== content.settle?.carrier.who) || r?.spawns?.some((s) => content.enemies[s.enemy]?.hail)) rooms.push(wildId(x, y));
    }
  return [...new Set(rooms)];
}

export function asksCheck(content: Content, behaviours: Record<string, Behaviour>, dir: string): number {
  const only = process.env.ONLY?.split(',');
  const states = points(content, dir).map((p) => ({ at: p.at, frozen: JSON.stringify(p.state) }));
  const items = Object.values(content.items).filter((i) => !i.id.startsWith('brew:') || i.id === 'brew:warm');
  const found = new Map<string, string>();
  const seen = new Set<string>();
  let asks = 0;
  let offers = 0;
  const scenes = new Map<string, Scene>();
  const [part, of] = (process.env.PART ?? '1/1').split('/').map(Number);
  for (const room of peopled(content).filter((_, i) => i % of === part - 1)) {
    for (const { at, frozen } of states) {
      const there = (who: string | null): Sim => {
        const s = new Sim(content, { saved: JSON.parse(frozen), behaviours, scenes });
        s.enterRoom(room, 160, 140);
        s.p.hp = s.p.maxHp;
        // Standing by whoever it is, with nothing that has teeth about.
        s.rs.actors = s.rs.actors.filter((a) => a.kind === 'npc' || content.enemies[a.ref]?.hail || content.enemies[a.ref]?.does);
        const a = s.rs.actors.find((b) => b.ref === who);
        if (a) [s.p.x, s.p.y] = [a.x + 8, a.y + 2];
        s.drain();
        return s;
      };
      const base = there(null);
      for (const p of new Map(base.rs.actors.filter((a) => a.act !== 'dead').map((a) => [a.ref, a])).values()) {
        const def = p.kind === 'npc' ? content.chars[p.ref] : content.enemies[p.ref];
        if (!def?.nouns?.length || (only && !only.includes(p.ref))) continue;
        const name = def.nouns[0];
        const put = (s: Sim, line: string): string => (s.step([{ t: 'say', line }]), said(s.drain()));
        const cell = parseWild(room);
        const tolls = (cell && holdAt(content, cell[0], cell[1])?.toll?.answers) ?? [];
        const lines = [`talk to ${name}`, ...Object.keys(def.topics ?? {}).map((t) => `ask ${name} about ${t}`), `give snare to ${name}`, 'talk', 'buy toll', ...tolls.flatMap((t) => (typeof t.on === 'string' ? [t.on] : t.on).slice(0, 1))];
        // What they say they want, by the game's own words for it.
        const wants = new Map<string, string>();
        for (const line of new Set(lines)) {
          const s = there(p.ref);
          if (line.startsWith('give')) s.p.inv.snare = 1;
          const told = put(s, line);
          for (const m of told.matchAll(/"([^"]*)"/g))
            for (const w of m[1].matchAll(WANT)) {
              if (NOT.test(m[1].slice(0, w.index))) continue;
              for (const n of s.parser.nounsIn(w[1])) if (!wants.has(n)) wants.set(n, m[0]);
            }
          // One word on its own, held out like a hand: "Wood," she says. "Or silver."
          for (const m of told.matchAll(/"([A-Z][a-z]+)(?:,| or )/g)) for (const n of s.parser.nounsIn(m[1])) if (!wants.has(n)) wants.set(n, told.slice(0, 160));
        }
        const key = `${p.kind}|${p.ref}|${[...wants.keys()].sort()}|${at}|${room}`;
        if (seen.has(key)) continue;
        seen.add(key);
        for (const [noun, line] of wants) {
          const fit = items.filter((i) => i.nouns.includes(noun));
          for (const item of fit) {
            if (FINE[`${p.ref}|${item.id}`]) continue;
            // Nobody has a strayed ewe on a rope before the year goes round.
            if (item.id === content.country?.ewe.item && !frozen.includes('"year.tick"')) continue;
            asks++;
            if (process.env.VERBOSE) console.log(`  ${p.ref} (${at}, ${room}) wants ${noun}: ${line.slice(0, 140)}`);
            const plain = item.name.replace(/^(pair|armful|bunch|sack|piece|haunch|strip|bag|lump) of /, '');
            for (const typed of [`give ${plain} to ${name}`, `give ${item.name} to ${name}`, `give ${name} ${plain}`, `give ${plain}`, `offer ${plain} to ${name}`]) {
              offers++;
              const s = there(p.ref);
              // All they could want of it, and then only the one.
              s.p.inv[item.id] = typed.startsWith('offer') ? 1 : 6;
              s.p.gold = 60;
              const was = JSON.stringify([s.p.inv, s.p.gold, s.state.flags]);
              const got = put(s, typed);
              if (JSON.stringify([s.p.inv, s.p.gold, s.state.flags]) !== was) continue;
              // The same as anything at all would get: they have not noticed what it is.
              const q = there(p.ref);
              q.p.inv.feather = 6;
              q.p.inv.snare = 6;
              const any = [put(q, `give feathers to ${name}`), put(q, `give snare to ${name}`), content.text.notHere, 'Nobody here wants it.'];
              if (!any.includes(got) && !/unknown|does not know/.test(got)) continue;
              const k = `${p.ref}|${item.id}|${got}`;
              if (!found.has(k)) found.set(k, `${p.ref} (${at}, ${room})  ${typed}\n      asked: ${line.slice(0, 200)}\n      got:   ${got.slice(0, 200)}`);
              break;
            }
          }
        }
      }
    }
    scenes.clear();
  }
  for (const v of found.values()) console.log(v);
  console.log(`asks: ${asks} things asked for, held out ${offers} ways; ${found.size} turned down as if anything had been offered.`);
  return found.size;
}

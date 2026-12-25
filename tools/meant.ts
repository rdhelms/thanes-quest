// Meant: a typed line is answered by what it was said to, about what it said. At every point of the
// story `STATES=<dir> npm test` keeps, everybody who can be spoken to is told and asked things in the
// ways the play testers told and asked them: sentences with a name in them, or the dead, or a place,
// that are not news of anything; news they have not had, put four ways; goodbye; and the rows of
// their own conversation, typed as they stand. The story's scenes (scenes.ts) are gone through too.
// Listed is each line that was
//
//   taken for news        told as a piece of news that it did not say
//   not heard as news     a piece of news they would care for, that was not taken for it
//   answered by another   said to one person, and answered by somebody else
//   answered by the place said to a person, and answered with the way out, the scenery, or a stock line
//
//   npm run qa -- meant <dir>     (PART=1/4 a quarter of the places; VERBOSE=1 all of them)

import { all } from '../src/engine/rules';
import { Sim, type Behaviour } from '../src/engine/sim';
import type { Scene as Drawn } from '../src/engine/scene';
import type { Content, SimEvent, Tiding } from '../src/engine/types';
import { peopled, points } from './asks';
import { prepare, stockTexts, typeLine, type Scene } from './scenes';

/** Things said that no piece of news says: what will be, what is not so, what somebody thinks, and what is only like it. */
export const NOT_NEWS = [
  'the dead will rest when the winter ends', 'the dead are not our enemies', 'i am sorry about your dead', 'the dead frighten me', 'you look half dead',
  'there is work in hollowmere', 'there is a warm hall in hollowmere', 'the gate ought to be shut', 'i am going north', 'i miss my home',
  'marta is not well', 'marta wants a new broom', 'odd is a good smith', 'gorm should have taken the robbers in', 'tova sings badly', 'ivar would like you', 'fenn told me a joke',
  'the robbers will come back', 'the bear could be anywhere', 'i dreamed about a wolf', 'my feet are cold',
];
/** ...and asked. */
const ASKED = ['the dead', 'marta', 'ivar', 'gorm', 'the winter', 'hollowmere', 'the gate'];

const speech = (ev: SimEvent[]): { who?: string; text: string }[] => ev.flatMap((e) => (e.t === 'say' ? [{ who: e.who, text: e.text.replace(/\s+/g, ' ').trim() }] : e.t === 'choose' ? [{ text: '(a choice)' }] : []));

export function meantCheck(content: Content, behaviours: Record<string, Behaviour>, scenes: Scene[], dir: string): number {
  const found = new Map<string, string[]>();
  const seen = new Set<string>();
  const drawn = new Map<string, Drawn>();
  const [part, of] = (process.env.PART ?? '1/1').split('/').map(Number);
  const stock = stockTexts();
  const isStock = (t: string): boolean => stock.some((re) => re.test(t));
  const NEWS = /^You (?:start to )?tell (?!him|her|them)[^."]*?(?: that |, who was there)/;
  let lines = 0;
  const note = (kind: string, where: string, line: string, got: string): void => {
    const key = `${kind}|${where.split(',')[0]}|${line}`;
    if (seen.has(key)) return;
    seen.add(key);
    (found.get(kind) ?? found.set(kind, []).get(kind)!).push(`${where}: "${line}": ${got.slice(0, 170) || '(nothing)'}`);
  };
  const facts = content.tidings!.facts;
  const newsOf = (t: Tiding): string[] => [t.row, `that ${t.is}`, `about ${t.row.replace(/^(?:there is|you) /i, '').replace(/ (?:is|are|has|have|was|had|stands?|keep|want|let|burned|walked|never|left|killed)\b.*$/i, '')}`];

  const rooms = peopled(content).filter((_, i) => i % of === part - 1);
  const heard = new Set<string>();
  for (const room of rooms)
    for (const { at, state } of points(content, dir)) {
      const frozen = JSON.stringify(state);
      const there = (who: string): Sim => {
        const s = new Sim(content, { saved: JSON.parse(frozen), behaviours, scenes: drawn });
        s.enterRoom(room, 160, 140);
        const a = s.rs.actors.find((b) => b.ref === who);
        if (a) [s.p.x, s.p.y] = [a.x + 8, a.y + 2];
        s.drain();
        return s;
      };
      const put = (s: Sim, line: string): { who?: string; text: string }[] => (lines++, s.step([{ t: 'say', line }]), speech(s.drain()));
      const base = there('');
      const known = (s: Sim): Set<string> => new Set(facts.filter((t) => s.state.flags[`word.f.${t.id}`]).map((t) => t.id));
      for (const id of new Set(base.rs.actors.filter((a) => a.kind === 'npc').map((a) => a.ref))) {
        const def = content.chars[id];
        if (!def || def.nouns.includes('dog') || id === 'kneeler' || def.busy?.some((b) => all(base, b.if))) continue;
        const name = def.nouns[0];
        const where = `${id}, ${at}, ${room}`;
        // Somebody who would say what they said the last time they were seen has been heard already.
        const talk = JSON.stringify(Array.isArray(def.talk) ? def.talk.find((b) => all(base, b.if))?.say : def.talk);
        const key = `${id}|${talk}|${[...known(base)].length}`;
        if (heard.has(key)) continue;
        heard.add(key);
        for (const what of NOT_NEWS) {
          if (what.startsWith(name) || (what.includes('hollowmere') && room === 'village')) continue;
          const line = `tell ${name} ${what}`;
          const got = put(there(id), line);
          const text = got.map((g) => g.text).join(' / ');
          if (NEWS.test(text)) note('taken for news', where, line, text);
          else if (!got.length || got.some((g) => isStock(g.text) && !g.who) || !got.some((g) => g.who)) note('answered by the place', where, line, text);
          else if (got[0].who && got[0].who !== def.name) note('answered by another', where, line, text);
        }
        for (const what of ASKED) {
          if (what === name) continue;
          const got = put(there(id), `ask ${name} about ${what}`);
          const text = got.map((g) => g.text).join(' / ');
          if (!got.length || !got.some((g) => g.who)) note('answered by the place', where, `ask ${name} about ${what}`, text);
        }
        // News they have not had.
        const s0 = there(id);
        put(s0, `tell ${name} the news`);
        const rows = facts.filter((t) => s0.state.flags[`word.f.${t.id}`] && !(t.over && all(s0, t.over)));
        for (const t of rows) {
          const cares = ` ${t.cares} `.includes(` ${id} `) || !!content.tidings!.own[id]?.[t.id];
          // (Nobody is told their own doings.)
          if (!cares || ` ${t.whose?.who ?? ''} `.includes(` ${id} `) || s0.state.flags[`word.t.${id}|${t.id}`]) continue;
          for (const what of newsOf(t)) {
            const s = there(id);
            const got = put(s, `tell ${name} ${what}`);
            if (!s.state.flags[`word.t.${id}|${t.id}`] && !what.startsWith('about')) note('not heard as news', where, `tell ${name} ${what}`, got.map((g) => g.text).join(' / '));
            else if (!got.some((g) => g.who)) note('answered by the place', where, `tell ${name} ${what}`, got.map((g) => g.text).join(' / '));
          }
        }
        for (const line of ['farewell', 'goodbye', `say goodbye to ${name}`]) {
          const s = there(id);
          put(s, `talk to ${name}`);
          const got = put(s, line);
          if (got[0]?.who !== def.name) note('answered by another', where, `${line} (after talk to ${name})`, `${got[0]?.who ?? 'nobody'}: ${got[0]?.text ?? ''}`);
        }
        for (const r of (def.menu ?? []).filter((m) => /^ask /.test(m.say) && !m.prefill && all(base, m.if))) {
          const label = base.fill(r.label);
          if (!/\s/.test(label)) continue;
          const right = put(there(id), r.say)[0]?.text;
          const got = put(there(id), label)[0]?.text;
          if (got !== right) note('a row not known for one', where, label, `${got}  (row: ${right?.slice(0, 80)})`);
        }
      }
    }
  for (const [k, s] of scenes.entries()) {
    if (k % of !== part - 1 || !s.people?.length || !s.waits?.includes('answer')) continue;
    const state = prepare(s, dir);
    for (const who of s.people.slice(0, 3))
      for (const what of NOT_NEWS.slice(0, 9)) {
        const line = `tell ${/^(?:the |him|her)/.test(who) || content.chars[who] ? who : `the ${who}`} ${what}`;
        const got = typeLine(new Sim(content, { saved: structuredClone(state), behaviours }), line).said.join(' / ').replace(/\s+/g, ' ');
        lines++;
        if (NEWS.test(got)) note('taken for news', `scene ${s.id}, ${who}`, line, got);
        else if (!got || isStock(got)) note('answered by the place', `scene ${s.id}, ${who}`, line, got);
      }
  }
  let n = 0;
  for (const [kind, rows] of found) {
    n += rows.length;
    console.log(`${kind}: ${rows.length}`);
    for (const r of rows.slice(0, process.env.VERBOSE ? 4000 : 12)) console.log(`  ${r}`);
  }
  console.log(`meant: ${lines} lines said to people; ${n} answered as something else.`);
  return n;
}

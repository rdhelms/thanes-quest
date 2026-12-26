// Posed: whoever the words have kneeling, sitting, lying or on their feet is drawn so. Every room with
// somebody or something alive in it is stood in at every point of the story there is; what LOOK says of
// each of them, and what looking at them says, is read for how they are; and that is held against the
// figure in the picture, as it is drawn (Act), and the way it is turned (a kneeling figure in a long
// dress, from in front, is only a short one).
//
//   npm run qa -- posed <dir>     (<dir>: states kept by STATES=<dir> npm test; PART=1/4; VERBOSE=1 prints every claim)

import { homes, roomOf, wildId } from '../src/engine/frontier';
import type { Scene } from '../src/engine/scene';
import { Sim } from '../src/engine/sim';
import { all as condsHold } from '../src/engine/rules';
import type { ActorState, CharSpec, GameState } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';

export type Pose = 'kneel' | 'sit' | 'lie' | 'stand' | 'hold';
export interface Claim { state: string; room: string; who: string; pose: Pose; act: string; text: string; wrong: boolean }

const SAYS: [Exclude<Pose, 'hold'>, RegExp][] = [
  ['kneel', /\b(?:kneels?|kneeling|(?:up )?on (?:his|her|their|its|both) knees|crouch(?:es|ed|ing)?|squat(?:s|ting)?)\b/],
  ['sit', /\b(?:sits?|sitting|seated|sat|cross-legged|hunkers?|hunkered)\b/],
  ['lie', /\b(?:lies?|lying|asleep|curled up|stretched out|has not got up|chins? on (?:its|their) paws|flat on (?:his|her|its|their) back)\b/],
  ['stand', /\b(?:stands?|standing|on (?:his|her|its|their) feet|paces|pacing|walks up and down)\b/],
];
/** How a figure is drawn, for each thing that can be said of it. */
const DRAWN: Record<Exclude<Pose, 'hold'>, (a: ActorState, beast: boolean) => boolean> = {
  kneel: (a) => a.act === 'kneel' || a.act === 'sit',
  // (On the ground by a fire, one knee is as good as a seat.)
  sit: (a) => a.act === 'sit',
  lie: (a) => a.act === 'dead' || a.act === 'sit',
  stand: (a) => !['sit', 'kneel', 'dead'].includes(a.act),
};
/** Said of what is not so now, or of somebody or something else. */
const NOT_NOW = /\b(?:used to|would|could|might|will|when|until|as if|like|if|never|before|once|had|has been|have been|where|who|which|that|sat|to (?:sit|stand|lie|kneel))\b/;

/** What a look at somebody puts in their hands, or on their back, and how it is drawn (CharSpec). */
const IN_HAND: [RegExp, (s: CharSpec) => boolean][] = [
  [/\bbow (?:across|on) (?:her|his|their) back\b/, (s) => !!s.slung],
  [/\ban arrow on the string\b|\bwith a short bow, who\b|\bbow is across (?:her|his) knees\b/, (s) => s.holds === 'bow'],
  [/\bspear\b(?! is yours)/, (s) => s.holds === 'spear'],
  [/\baxe over (?:her|his|their) shoulder\b/, (s) => s.holds === 'axe'],
  [/\bwith a rake\b/, (s) => s.holds === 'rake'],
  [/\bbucket in each hand\b/, (s) => s.holds === 'buckets'],
  [/\b(?:with a (?:\w+ )?knife|knife in (?:her|his|one) hand)\b/, (s) => s.holds === 'knife'],
  [/\bcup in (?:a|his|her) hand\b/, (s) => s.holds === 'cup'],
  [/\bpen in (?:his|her) hand\b/, (s) => s.holds === 'pen'],
  [/\blamb inside her coat\b/, (s) => s.holds === 'lamb'],
  [/\bsword (?:in (?:his|her) hand|across (?:his|her) knees)\b/, (s) => !!s.armed],
];

const outside = (t: string): string => t.replace(/"[^"]*"?/g, ' ~ ').replace(/⟦[^¦]*¦([^¦]*)¦[^⟧]*⟧/g, '$1').replace(/\s+/g, ' ');

/** How a text has somebody: the first thing said of how they are, in a clause that begins with them. */
export function posed(text: string, names: string[], own: boolean): { pose: Exclude<Pose, 'hold'>; text: string }[] {
  const out: { pose: Exclude<Pose, 'hold'>; text: string }[] = [];
  const subject = new RegExp(`^(?:(?:and|but|then|on the [a-z ]+|by the [a-z ]+|beside [a-z ]+|in the [a-z ]+|here|there),? )?(?:${names.map((n) => n.replace(/[^\w' -]/g, '')).join('|')}${own ? '|he|she|it|they' : ''})\\b`, 'i');
  for (const s of outside(text).split(/(?<=[.!?:;])\s+/)) {
    // "...by the fire a woman sits": the clause up to the first comma, where it is about them.
    const clause = s.split(/, (?=(?:and|but|as|looking|watching|where|who|listening) )|; /)[0];
    if (!subject.test(clause) && !(own && out.length === 0 && /^(?:a|an|the|one|two|three)\b/i.test(clause))) continue;
    const hit = SAYS.map(([pose, re]) => ({ pose, at: clause.search(re) })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at)[0];
    // (What is so of them now is what comes after the last comma before it.)
    const lead = hit ? clause.slice(clause.lastIndexOf(',', hit.at) + 1, hit.at + 1) : '';
    if (hit && !NOT_NOW.test(lead) && !/\bnot\b/.test(lead) && clause.slice(0, hit.at).split(' ').length < 24) out.push({ pose: hit.pose, text: s });
  }
  return out;
}

/** Whoever is named anywhere in a line as kneeling, sitting, lying or standing, straight after their name. */
export function said(text: string, names: string[]): { pose: Exclude<Pose, 'hold'>; text: string }[] {
  const who = names.map((n) => n.replace(/[^\w' -]/g, '')).filter(Boolean).join('|');
  const out: { pose: Exclude<Pose, 'hold'>; text: string }[] = [];
  for (const s of outside(text).split(/(?<=[.!?:;])\s+/)) {
    const m = new RegExp(`\\b(?:${who})\\b((?: [\\w'-]+){0,4}?) (?=(?:${SAYS.map(([, re]) => re.source).join('|')}))`, 'i').exec(s);
    if (!m || NOT_NOW.test(m[1]) || /\b(?:does|not|n't|and|you|your|of|the|a)\b/i.test(m[1])) continue;
    const rest = s.slice(m.index + m[0].length);
    const hit = SAYS.find(([, re]) => rest.search(re) === 0);
    if (hit) out.push({ pose: hit[0], text: s });
  }
  return out;
}

const namesOf = (def: { nouns?: string[]; name: string }): string[] => [...new Set([...(def.nouns ?? []).filter((n) => /^[a-z]+$/.test(n)), def.name.replace(/^The /, ''), def.name.split(' ')[0]].filter((n) => n.length > 2 && !/^(?:The|Old|Elder)$/.test(n)))];
/** Holds everything told against the picture it is told over, while it is running: whoever of those here it has on their knees, in a seat, lying or standing; and the hero. */
export function watch(): { claims: Claim[]; stop(): void } {
  const all: Claim[] = [];
  const seen = new Set<string>();
  const was = Sim.prototype.say;
  Sim.prototype.say = function (this: Sim, text: string, who?: string, held?: boolean): void {
    was.call(this, text, who, held);
    const put = (id: string, c: { pose: Exclude<Pose, 'hold'>; text: string }, act: string, wrong: boolean): void => {
      const key = `${this.state.room}|${id}|${c.text}|${wrong}`;
      if (!seen.has(key)) seen.add(key), all.push({ state: 'told', room: this.state.room, who: id, pose: c.pose, act, text: c.text.trim(), wrong });
    };
    const kinds = new Map<string, ActorState[]>();
    for (const a of this.rs.actors) kinds.set(a.ref, [...(kinds.get(a.ref) ?? []), a]);
    for (const [ref, as] of kinds) {
      const def = as[0].kind === 'npc' ? content.chars[ref] : content.enemies[ref];
      if (!def?.nouns?.length) continue;
      const names = namesOf(def).filter((n) => ![...kinds.keys()].some((k) => k !== ref && (content.chars[k] ?? content.enemies[k])?.nouns?.includes(n.toLowerCase())));
      if (names.length) for (const c of said(text, names)) put(ref, c, `${as[0].act}, ${as[0].dir}`, !as.some((b) => DRAWN[c.pose](b, !!def.spec.body && def.spec.body !== 'human')));
    }
    // "She kneels", of the only one here it could be.
    const folk = this.rs.actors.filter((a) => a.act !== 'dead' && (a.kind === 'npc' ? !content.chars[a.ref].nouns.includes('dog') : !content.enemies[a.ref].spec.body || content.enemies[a.ref].spec.body === 'human'));
    const one = who ? folk.find((a) => content.chars[a.ref]?.name === who) : folk.length === 1 ? folk[0] : undefined;
    if (one) for (const c of said(text.replace(/(^|[.!?"] )(?:He|She)\b/g, '$1Somebody'), ['Somebody'])) put(one.ref, c, `${one.act}, ${one.dir}`, !DRAWN[c.pose](one, false));
    const pose = String(this.state.flags['hero.pose'] || this.p.act);
    const you = /^(?:[^".!?]*, )?You (?:are )?(kneel|sit|kneeling|sitting)\b(?! up)/.exec(outside(text));
    if (you && !this.p.dead && !/for a moment|stand again/.test(text)) put('hero', { pose: you[1].startsWith('k') ? 'kneel' : 'sit', text: outside(text).slice(0, 160) }, pose, !(you[1].startsWith('k') ? ['kneel', 'sit'] : ['sit', 'kneel']).includes(pose));
  };
  return { claims: all, stop: () => void (Sim.prototype.say = was) };
}

/** Everywhere there is anybody, or anything alive, in the rooms made by hand, and the nearest country. */
export const rooms = (): string[] => {
  const wild: string[] = [];
  for (let x = -7; x <= 7; x++) for (let y = -8; y <= 7; y++) { const r = roomOf(content, wildId(x, y)); if (r?.id === wildId(x, y) && (r.spawns?.length || r.npcs?.length)) wild.push(r.id); }
  return [...new Set([...Object.values(content.rooms).filter((r) => r.npcs?.length || r.spawns?.length).map((r) => r.id), ...Object.values(homes(content)).map(([x, y]) => wildId(x, y)), ...wild])];
};

const scenes = new Map<string, Scene>();
export function claims(times: { id: string; state: GameState }[], part = 1, parts = 1): Claim[] {
  const out: Claim[] = [];
  const seen = new Set<string>();
  for (const [k, room] of rooms().entries()) {
    if (k % parts !== part - 1) continue;
    for (const { id, state } of times) {
      const base = new Sim(content, { saved: structuredClone(state), behaviours, scenes });
      // A good way off, so that nothing gets up at being walked in on.
      base.enterRoom(room, 160, 190);
      base.p.hp = 999;
      const arrived = base.drain().flatMap((e) => (e.t === 'say' ? [e.text] : [])).join(' ');
      for (let i = 0; i < 6; i++) base.step([]);
      base.drain();
      const frozen = JSON.stringify(base.state);
      const read = (line: string): string => {
        const s = new Sim(content, { saved: JSON.parse(frozen), behaviours, scenes });
        s.step([{ t: 'say', line }]);
        return s.drain().flatMap((e) => (e.t === 'say' ? [e.text] : [])).join(' ');
      };
      const look = read('look');
      const done = new Set<string>();
      for (const a of base.rs.actors) {
        if (done.has(a.ref)) continue;
        done.add(a.ref);
        const def = a.kind === 'npc' ? content.chars[a.ref] : content.enemies[a.ref];
        if (!def?.nouns?.length) continue;
        const all = base.rs.actors.filter((b) => b.ref === a.ref);
        const names = [...new Set([...def.nouns.flatMap((n) => content.vocab.nouns[n] ?? [n]).slice(0, 14), def.name.replace(/^The /, ''), def.name.split(' ')[0]].filter((n) => n.length > 2).flatMap((n) => [n, `an? ${n}`, `the ${n}`, `the (?:old|big|young) ${n}`]))].filter((n) => !/^(?:The|Old|Elder)$/.test(n));
        const has = [...posed(read(`look at ${def.nouns[0]}`), names, true), ...posed(look, names, false), ...posed(arrived, names, false)];
        // What they have in their hands, as they are drawn just now.
        const at = def.specWhen?.find((w) => condsHold(base, w.if));
        const spec: CharSpec = { ...def.spec, ...at?.spec };
        const seenAs = outside([(def.lookWhen ?? []).find((w) => condsHold(base, w.if))?.look ?? def.look].flat().map((l) => (typeof l === 'string' ? l : '')).join(' '));
        for (const [re, drawn] of IN_HAND)
          if (re.test(seenAs) && !seen.has(`${a.ref} ${re} ${drawn(spec)}`)) seen.add(`${a.ref} ${re} ${drawn(spec)}`), out.push({ state: id, room, who: a.ref, pose: 'hold', act: spec.holds ?? (spec.armed ? 'a sword in hand' : 'empty-handed'), text: re.exec(seenAs)![0], wrong: !drawn(spec) });
        for (const c of has) {
          const key = `${room} ${a.ref} ${c.text} ${a.act}`;
          if (seen.has(key)) continue;
          seen.add(key);
          out.push({ state: id, room, who: a.ref, pose: c.pose, act: `${a.act}, ${a.dir}`, text: c.text.trim(), wrong: !all.some((b) => DRAWN[c.pose](b, !!def.spec.body && def.spec.body !== 'human')) });
        }
      }
    }
  }
  return out;
}

export function posedCheck(all: Claim[], verbose = false): number {
  const wrong = all.filter((c) => c.wrong);
  for (const c of verbose ? all : wrong) console.log(`${c.wrong ? 'x' : ' '} ${c.room} (${c.state}): ${c.who} is drawn ${c.act}, and said to ${c.pose}: ${c.text.slice(0, 200)}`);
  console.log(`posed: ${all.length} times somebody is said to kneel, sit, lie, stand or hold something; ${wrong.length} not drawn so (${new Set(wrong.map((c) => `${c.room} ${c.who}`)).size} of them different people or places).`);
  return wrong.length;
}

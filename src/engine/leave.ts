// Getting whoever keeps a place to leave it without a fight. Reavers sitting on a camp or a roof of
// somebody else's will go for silver, so much a head, and stay gone; wolves at a kill will follow
// meat thrown out past them, and be gone for a day. Which of them would is told of the kind
// (EnemyDef.leaves), and what is kept in it for the place is one flag, `left.<room>`: the tick they
// are back, or as good as never. Beasts led off do not come back to a fire: one made where they lay,
// while they are gone, keeps them away for good. Whoever leaves a place, for whatever reason, is seen
// to go (`depart`).

import { threat } from './combat';
import { bandOf, holdAt, parseWild, saidAt } from './frontier';
import { regarded } from './goals';
import { gainSkill } from './growth';
import { inWords, priceOf } from './price';
import { greatHands } from './greats';
import { run } from './rules';
import { listed } from './settle';
import { PW, footOf } from './scene';
import { DAY_LENGTH, type Sim } from './sim';
import type { ActorState } from './types';

type For = 'silver' | 'meat';

/** Those who keep the ground here and would leave it for this, if it is all of them, and nothing has been started. */
function keepers(sim: Sim, what: For): ActorState[] {
  // (Out in the country; and beasts, inside whatever they have moved into there.)
  if (!parseWild(sim.state.room) && !(what === 'meat' && sim.state.room.startsWith('keep_'))) return [];
  const here = sim.rs.actors.filter((a) => a.kind === 'enemy' && a.act !== 'dead' && sim.content.enemies[a.ref]?.ai !== 'prey');
  // One that is only hungry stops for meat whatever it was about.
  if (what === 'meat' && here.length && here.every((a) => sim.content.enemies[a.ref]?.fed)) return here;
  const would = here.every((a) => (a.ai.post ?? 0) > 0 && !a.id.includes(':hold') && sim.content.enemies[a.ref]?.leaves === what && !threat(sim, a));
  return would ? here : [];
}

/** What they would leave for: so much for each of them, more behind every wall there is to get past, and half to somebody with a good name. */
const asked = (sim: Sim, n: number): number => {
  const all = n * priceOf(sim, 'reaver.leave') * (1 + bandOf(sim.content, ...parseWild(sim.state.room)!));
  return regarded(sim, 'half') ? Math.ceil(all / 2) : all;
};

const food = (sim: Sim): string | undefined => sim.content.settle?.food.find((id) => (sim.p.inv[id] ?? 0) > 0 && !sim.content.items[id].nouns.includes('cheese'));

/** All the meat, fish and cheese carried, counted together. */
const larder = (sim: Sim): number => (sim.content.settle?.food ?? []).reduce((n, id) => n + (sim.p.inv[id] ?? 0), 0);

/** Meat that would be thrown or cooked, as a button says it. */
export const only = (sim: Sim, item?: string): string => (!item ? 'some meat' : larder(sim) === 1 ? 'your only food' : `your ${sim.content.items[item].name}`);

/** A button's words with who is here and what it will cost put into them: "Throw the wolf your only food", "Pay them 40 silver to leave here" (once they have named it). */
export function offerLabel(sim: Sim, label: string): string {
  if (!label.includes('{')) return label;
  const list = keepers(sim, 'meat');
  const name = (sim.content.enemies[list[0]?.ref]?.name ?? '').replace(/^the /, '').replace(/^snow /, '');
  const alike = list.every((a) => a.ref === list[0].ref);
  return label
    .replace('{beast}', list.length === 1 ? `the ${name}` : !alike ? 'the beasts' : `the ${name}s`.replace(/fs$/, 'ves'))
    .replace('{meat}', only(sim, food(sim)))
    .replace('{cooks}', only(sim, Object.keys(sim.p.inv).find((id) => sim.p.inv[id] > 0 && sim.content.wildlife?.words[`cook.${id}`])))
    .replace('{silver}', sim.state.flags[`asked.${sim.state.room}`] ? `${asked(sim, keepers(sim, 'silver').length)} silver ` : '');
}

/** How many of a thing are carried and could be handed over: not the one worn or held. */
export const spare = (sim: Sim, item: string): number => Math.max(0, (sim.p.inv[item] ?? 0) - (sim.onPerson(item) ? 1 : 0));

/** What whoever holds a pass would take as things stand: the goods they deal in, every one carried, and the silver, unless the goods are taken instead of it. */
export function tollTaken(sim: Sim, id: string): { coin: number; goods: [string, number][]; words: string } {
  const at = parseWild(id);
  const toll = at ? holdAt(sim.content, ...at)?.toll : undefined;
  const goods = (toll?.goods ?? []).map((g): [string, number] => [g, spare(sim, g)]).filter(([, n]) => n > 0);
  const gold = sim.p.gold;
  const coin = !toll || (toll.instead && goods.length) ? 0 : toll.price ? (gold >= toll.price ? toll.price : 0) : gold;
  return { coin, goods, words: listed([...(coin ? [`${coin} silver`] : []), ...goods.map(([g, n]) => sim.named(g, n))]) };
}

/** The button for something to be tried here: a toll that has been named says what it comes to. */
export function tryLabel(sim: Sim, line: string): string {
  const id = sim.state.room;
  const at = sim.state.flags[`toll.${id}`] ? parseWild(id) : null;
  const words = at && holdAt(sim.content, ...at)?.toll?.offer === line ? tollTaken(sim, id).words : '';
  if (words) return `Pay ${words}`;
  // ("Look cairn" is typed; it is not how anybody would put it on a button.)
  const plain = line.replace(/^look (\w+)$/, (l, w: string) => (sim.parser.nounOf(w) ? `look at the ${w}` : l));
  return plain[0].toUpperCase() + plain.slice(1);
}

/** A fire made where beasts had their ground, while they are off after meat: they do not come back to it. */
export function smokedOut(sim: Sim): boolean {
  if (!ledOff(sim)) return false;
  sim.state.flags[`left.${sim.state.room}`] = Number.MAX_SAFE_INTEGER;
  return true;
}
/** Are the beasts that have their ground here off after meat, and due back? */
export function ledOff(sim: Sim): boolean {
  const back = Number(sim.state.flags[`left.${sim.state.room}`] ?? 0);
  return back > sim.state.tick && back < Number.MAX_SAFE_INTEGER && (sim.room.spawns ?? []).some((s) => s.post && sim.content.enemies[s.kind]?.leaves === 'meat');
}

/** Is there anybody here to be paid to leave, or led off with meat that is carried? */
export function wouldLeave(sim: Sim, what: For): boolean {
  return keepers(sim, what).length > 0 && (what === 'silver' || !!food(sim));
}

/** Somebody on their way out of a place, who is no longer part of anything that goes on there: only to be seen going. */
export interface Leaving { a: ActorState; to: { x: number; y: number }; n: number }

/**
 * Whoever leaves is out of it at once, and is seen to go: off by the side given, or by the nearer one
 * away from the player, or to a spot in the picture. Nothing hangs on it, and nothing of it is saved.
 */
export function depart(sim: Sim, list: ActorState[], where?: 'n' | 's' | ((a: ActorState) => { x: number; y: number })): void {
  const out = new Set(list);
  sim.rs.actors = sim.rs.actors.filter((a) => !out.has(a));
  // (They go together, the way most of them would.)
  const west = list.reduce((d, a) => d + a.x - sim.p.x, 0) < 0;
  const { walkTop } = sim.scene();
  for (const a of list) {
    if (a.act === 'dead') continue;
    const to = typeof where === 'function' ? where(a) : where === 'n' ? { x: a.x * 0.3 + 112, y: walkTop - 8 } : where === 's' ? { x: a.x * 0.5 + 80, y: footOf() + 40 } : { x: west ? -30 : PW + 30, y: a.y };
    sim.leaving.push({ a: { ...a, act: 'walk', t: 0, frame: 0, ai: {} }, to, n: 0 });
  }
}

/** A step for each of them, round what stands in the way; until they are out of sight. */
export function leavingTick(sim: Sim): void {
  const sc = sim.scene();
  sim.leaving = sim.leaving.filter((l) => {
    const { a, to } = l;
    const def = a.kind === 'npc' ? sim.content.chars[a.ref] : sim.content.enemies[a.ref];
    const beast = ['wolf', 'bear', 'deer', 'sheep'].includes(def?.spec.body ?? '');
    // (The dead, going on, are in no more haste than they were.)
    const pace = beast ? 1.5 : a.kind === 'enemy' && sim.content.enemies[a.ref]?.drift ? 0.6 : 1.2;
    const far = Math.hypot(to.x - a.x, to.y - a.y);
    if (far < pace + 1 || l.n++ > 400) return false;
    const [dx, dy] = [((to.x - a.x) / far) * pace, ((to.y - a.y) / far) * pace];
    // Straight on, or else aside of it, whichever way is open; and through it sooner than stand there.
    const open = (x: number, y: number): boolean => x < 4 || x > PW - 5 || y <= sc.walkTop || y >= footOf() - 3 || !sc.blocked(x, y);
    const step = [[dx, dy], [dx * 0.5, dy + pace * 0.6], [dx * 0.5, dy - pace * 0.6], [dx + pace * 0.8, dy * 0.3], [dx - pace * 0.8, dy * 0.3]].find(([u, v]) => open(a.x + u * 2, a.y + v * 2)) ?? [dx, dy];
    // (What has wings goes by the air.)
    if (/^(?:pale)?wyrm$/.test(def?.spec.body ?? '')) a.ai.alt = (a.ai.alt ?? 0) + 1.1;
    a.x += step[0];
    a.y += step[1];
    a.dir = Math.abs(to.x - a.x) > Math.abs(to.y - a.y) || beast ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
    a.frame = Math.floor(++a.t / (beast ? 2 : 4)) & 3;
    return true;
  });
}

function gone(sim: Sim, list: ActorState[], until: number): void {
  sim.state.flags[`left.${sim.state.room}`] = until;
  depart(sim, list);
  sim.award(`left.${sim.state.room}`, 3);
}

/** Reavers paid to leave: what they want is said the first time it comes up, and taken the second. True if they have gone. */
export function payOff(sim: Sim, only?: string): boolean {
  const list = keepers(sim, 'silver');
  const f = sim.state.flags;
  const words = sim.content.frontier!.text.leave;
  const said = (key: 'ask' | 'askOne' | 'paid' | 'paidOne'): string => fill(saidAt(words[key], ...parseWild(sim.state.room)!));
  if (!list.length) return sim.say(words.nobody), false;
  const cost = asked(sim, list.length);
  const fill = (text: string): string => text.replace('%d', inWords(cost)).replace('%D', inWords(cost).replace(/^./, (c) => c.toUpperCase()));
  if (!f[`asked.${sim.state.room}`] || only === 'ask') {
    f[`asked.${sim.state.room}`] = true;
    f['knack.silver'] = true;
    return sim.say(said(list.length > 1 ? 'ask' : 'askOne')), false;
  }
  if (sim.p.gold < cost) return sim.say(fill(words.short)), false;
  sim.p.gold -= cost;
  gone(sim, list, Number.MAX_SAFE_INTEGER);
  sim.sound('quest');
  sim.say(said(list.length > 1 ? 'paid' : 'paidOne'));
  gainSkill(sim, 'speech', 20);
  return true;
}

/** Reavers who have heard there is somewhere to go back to. */
export function goHome(sim: Sim): void {
  gone(sim, keepers(sim, 'silver'), Number.MAX_SAFE_INTEGER);
  sim.sound('quest');
}

/** Meat thrown out for wolves to follow. */
export function lure(sim: Sim): void {
  const list = keepers(sim, 'meat');
  const words = sim.content.frontier!.text.leave;
  const meat = food(sim);
  if (!list.length) return sim.say(words.nothing);
  if (!meat) return sim.say(words.noMeat);
  sim.state.flags['knack.meat'] = true;
  sim.lose(meat);
  sim.sound('take');
  const only = sim.content.enemies[list[0].ref]?.fed;
  if (only) {
    depart(sim, list);
    gainSkill(sim, 'tracking', 12);
    return run(sim, only);
  }
  gone(sim, list, sim.state.tick + DAY_LENGTH);
  const wanted = sim.state.flags['bounty.room'] === sim.state.room && !sim.state.flags['bounty.done'];
  const told = list.length > 1 ? words.lured : words[sim.content.enemies[list[0].ref]?.spec.body === 'bear' ? 'luredBear' : 'luredOne'];
  sim.say(told.replace('%s', sim.named(meat, 1, true)) + (wanted ? ` ${words.luredWanted}` : ''));
  gainSkill(sim, 'tracking', 12);
}

/** "Pay them to leave", "ask them to go", "throw the meat to the wolves", however it is said. True if this was one, and is answered. */
export function leaveLine(sim: Sim, line: string): boolean {
  const l = line.trim().toLowerCase().replace(/[?.!]+$/, '');
  if (/^(?:pay|bribe|buy off|pay off)\s+(?:the |these |those )?(?:them|him|her|it|men|man|reavers?|bandits?|robbers?|camp|both|all)?(?:\s+(?:off|to\s+.*|silver|money|\w+ silver))?$/.test(l) && wouldLeave(sim, 'silver')) return payOff(sim), true;
  if (/^(?:ask|tell|get|make)\s+(?:the |these |those )?(?:them|him|her|men|man|reavers?|bandits?|robbers?)\s+(?:to\s+)?(?:leave|go|move|clear off|be off)\b/.test(l) && wouldLeave(sim, 'silver')) return payOff(sim, 'ask'), true;
  if (/^(?:throw|toss|give|feed|chuck|leave|drop|offer)\s+(?:(?:them|it|the wol(?:f|ves)|wol(?:f|ves))\s+)?(?:the |some |a |my )?(?:strip of |haunch of )?(?:smoked )?(?:meat|venison|haunch|hare|fish|char|ptarmigan|bird|food)(?:\s+(?:to|at|for|past|near|by)\s+.*)?$/.test(l) && wouldLeave(sim, 'meat')) return lure(sim), true;
  if (/^(?:how much\b(?!.*\b(?:gold|silver|money|health|mana|food|time|do i|have i)\b)|what(?:'s| is| would be) (?:the|your) price|what (?:would|will) it (?:take|cost)|what do you want|name (?:a|your) price|(?:ask|say|find out) (?:the |their |his |your )?price)/.test(l) && wouldLeave(sim, 'silver')) return payOff(sim, 'ask'), true;
  if (/^(?:threaten|menace|intimidate|warn|scare)\b/.test(l) && wouldLeave(sim, 'silver')) return sim.say(sim.content.frontier!.text.leave.threat), true;
  // Nobody here, or not in a mood for it.
  if (/^(?:pay|bribe)\b.*\bto (?:leave|go|move|clear off|be off|go away)$/.test(l) && !sim.parser.parse(line).ok) return greatHands.line?.(sim, line, true) || (sim.say(sim.content.frontier!.text.leave.nobody), true);
  return false;
}

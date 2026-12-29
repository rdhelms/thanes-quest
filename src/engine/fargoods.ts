// What is put by in the far countries: each country's own goods, and none of them told of twice.
// (Fetched with what is under the ground, src/game/under.ts.)

import { countryAt } from './frontier';
import { once } from './glimpse';
import { greatHands } from './greats';
import { legAt } from './trails';
import type { Content } from './types';

type Goods = { give: [string, number][]; say: string };
/** Things given, as the 'spoils' behaviour has them. */
const spelt = (list: [string, number][]): string => list.filter(([, n]) => n > 0).map(([item, n]) => `${item}*${n}`).join(' ');

/**
 * What is put by in this place, if it is in one of the far countries: something of that country's
 * (or, where somebody's trail gives out, of theirs) that has turned up nowhere else, told some way
 * or other; or, once all of it has turned up, `plain`.
 */
function goodsAt(c: Content, X: number, Y: number, fled = false): ((tell: (g: Goods) => string, plain: string) => string) | null {
  const look = countryAt(c, X, Y)?.look;
  const list = look && c.frontier!.farther?.goods[fled ? 'fled' : look];
  return list ? (tell, plain) => once(`goods.${fled ? 'fled' : look}`, plain, ...list.map(tell)) : null;
}

/** ...and how a find that has it in it is told of there. A box that is broken open has half of the first thing left in it, and the rest comes of mending it. */
greatHands.farWords = (c, X, Y, def) => {
  const fled = legAt(c, X, Y)?.to === null;
  const tell = goodsAt(c, X, Y, fled);
  const look = countryAt(c, X, Y)?.look;
  const looks = tell && c.frontier!.farther!.boxes[def.id]?.[look!];
  if (!tell || !looks) return {};
  const theirs = (fled && c.frontier!.farther!.boxes[def.id].fled) || looks;
  const plain = (k: string): string => def.spare?.[k] ?? '';
  const silver = def.id === 'store' ? '' : ' silver*{half}';
  const some = ([[first, n], ...more]: [string, number][], rest: boolean): string => (rest ? spelt([[first, n - Math.ceil(n / 2)], ...more]) + silver : spelt([[first, Math.ceil(n / 2)]]));
  const cap = (say: string): string => `${say[0].toUpperCase()}${say.slice(1)}.`;
  const words: Record<string, (g: Goods) => string> = {
    take: (g) => spelt(g.give) + silver, takeHalf: (g) => some(g.give, false), half_: () => 'some of it', takeRest: (g) => some(g.give, true), rest_: () => 'the rest of it',
    inside: (g) => `${silver ? 'Inside' : 'Under them'}: ${g.say}.${silver && ' Below that is {half} silver.'}`, holds: (g) => g.say, orun: (g) => cap(g.say),
  };
  return { ...def.spare, look: once(`box.${def.id}.${theirs === looks ? look : 'fled'}`, plain('look') || looks[0], ...theirs), ...Object.fromEntries(Object.entries(words).map(([k, say]) => [k, tell(say, plain(k))])) };
};

/** ...and of a chest with some silver in it, half of which the goods stand for. */
greatHands.goods = (c, X, Y, silver) => {
  const tell = goodsAt(c, X, Y);
  const half = Math.ceil(silver / 2);
  return tell && {
    opens: tell((g) => c.frontier!.text.chestGoods!.replace('%g', g.say).replaceAll('%s', String(half)), `You break the hasp. Inside: ${half * 2} silver.`),
    got: [{ run: 'spoils', arg: tell((g) => spelt(g.give), `silver*${half}`) }],
  };
};

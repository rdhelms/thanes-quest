// The one room under every ruined tower of the near country, that the way down into the rest starts from:
// a burial vault. (Past the first wall each country has a way down of its own: mouths.ts.) Fetched with
// the rest of what is under the ground (src/game/under.ts).

import { TOUGHEST, cryptId, depthOf, placeName, roomOf, wildId, withArticle } from './frontier';
import { greatHands } from './greats';
import { mix, stream } from './noise';
import type { Content, Effect, PropDef, RoomDef, Rule } from './types';
import { ARRIVE, towerPlan, vaultRoomId } from './vaults';

/** Where the way on down stands in the vault under a tower. */
const DEEPER = 186;

/** The vault under a ruined tower: dark, guarded, and worth the trouble. */
function crypt(c: Content, X: number, Y: number): RoomDef | undefined {
  const f = c.frontier!;
  const id = cryptId(X, Y);
  const above = roomOf(c, wildId(X, Y));
  const way = above?.doors?.find((d) => d.to === id);
  if (!above || !way) return undefined;
  const roll = stream(mix(X, Y, f.seed, 977));
  const pick = <T>(list: readonly T[]): T => list[Math.floor(roll() * list.length)];
  const level = Math.max(0, Math.min(TOUGHEST, depthOf(c, X, Y) - 1));
  const FL = 98;
  // The stair goes on down, into whatever the builders of the tower had under it.
  const deeper = !!towerPlan(c, X, Y);
  const runeX = Math.round(236 + roll() * 50);
  const hoardX = Math.round(256 + roll() * 24);
  const two = roll() < 0.6;
  const props: PropDef[] = [
    { t: 'arch', x: 44, y: FL, w: 30, h: 46 },
    { t: 'niche', x: 92, y: 52, w: 26, h: 20 },
    { t: 'niche', x: 146, y: 52, w: 26, h: 20 },
    ...(roll() < 0.6 && !deeper ? [{ t: 'niche', x: 196, y: 52, w: 26, h: 20 }] : []),
    ...(deeper ? [{ t: 'stairdown', x: DEEPER, y: FL }] : []),
    { t: 'rune', x: runeX, y: 56, h: 22, v: pick(['a', 'b', 'c']) },
    { t: 'pillar', x: Math.round(78 + roll() * 12), y: 110, lit: 1 },
    { t: 'pillar', x: Math.round(214 + roll() * 12), y: 110, lit: -1 },
    { t: 'sarcophagus', x: Math.round(104 + roll() * 20), y: 154, w: 56 },
    ...(two ? [{ t: 'sarcophagus', x: Math.round(184 + roll() * 14), y: 140, w: 56 }] : []),
    { t: 'treasure', x: hoardX, y: 152, r: Math.round(15 + roll() * 7) },
  ];
  // The nearer coffin: the one whose lid VETH throws off.
  const coffin = props.find((p) => p.t === 'sarcophagus')!;
  const tiers = f.life.crypt ?? [[]];
  const kinds = tiers[Math.min(tiers.length - 1, Math.ceil(level / 2))];
  const count = kinds.length ? Math.min(3, 1 + (roll() < 0.6 ? 1 : 0) + Math.floor(level / 4)) : 0;
  const posts: [number, number][] = [[154, 124], [236, 126], [150, 138]];
  // Vaults differ. In some the dead are already up; in some they lie still until the hoard is
  // touched; and some have a flagstone that was laid to be stepped on.
  const ambush = count > 0 && roll() < 0.35;
  const trap = roll() < 0.4;
  const waking: Effect[] = ambush ? [...Array.from({ length: count }, (_, k) => ({ spawn: kinds[k % kinds.length], x: posts[k][0], y: posts[k][1], level })), { say: f.text.cryptWake }] : [];
  const silver = 24 + level * 12 + Math.floor(roll() * 10);
  const lid = 10 + level * 6;
  const text = f.text.crypt;
  // Some hoards hold more than silver. Which, if any, depends on the place, so vaults differ.
  const trinket = f.trinkets?.length && roll() < 0.6 ? f.trinkets[mix(X, Y, f.seed, 5) % f.trinkets.length] : null;
  return {
    id,
    name: placeName(pick(text.first), text.second, pick),
    music: f.under,
    dark: true,
    look: pick(text.look),
    scene: {
      kind: 'indoor', walkTop: 106, ambient: 0.3,
      layers: [{ t: 'stonewall', floor: FL }, { t: 'flagstones', floor: FL }],
      props,
      when: [{ if: [{ flag: `lid.${id}` }], props: [{ ...coffin, v: 'open' }] }],
      lights: [{ x: runeX, y: 56, r: 34, i: 0.7, kind: 'glow' }, { x: 160, y: 126, r: 90, i: 0.5, kind: 'warm' }],
    },
    doors: [
      { x0: 36, y0: 107, x1: 52, y1: 109, to: above.id, x: Math.round((way.x0 + way.x1) / 2), y: way.y1 + 7, dir: 'down', out: true },
      ...(deeper ? [{ x0: DEEPER - 8, y0: 107, x1: DEEPER + 8, y1: 109, to: vaultRoomId(X, Y, 0), x: ARRIVE[0], y: ARRIVE[1], dir: 'right' as const }] : []),
    ],
    things: [
      ...(deeper ? [{ id: 'down', nouns: ['passage'], x: DEEPER, y: 108, reach: 400, look: f.text.cryptDeeper, try: ['go deeper'] }] : []),
      { id: 'hoard', nouns: ['treasure', 'cup'], x: hoardX, y: 154, reach: 40, try: ['take treasure'], look: f.text.cryptTreasure },
      { id: 'rune', nouns: ['rune', 'inscription'], x: runeX, y: 108, reach: 40, try: ['read rune'], look: f.text.cryptRune },
      { id: 'coffins', nouns: ['sarcophagus', 'niche'], x: 124, y: 156, reach: 400, look: f.text.cryptCoffins },
      { id: 'arch', nouns: ['arch', 'door'], x: 44, y: 108, reach: 400, look: f.text.cryptWayOut },
      { id: 'pillars', nouns: ['pillar'], x: 90, y: 112, reach: 400, look: f.text.pillars },
    ],
    spawns: ambush ? [] : Array.from({ length: count }, (_, k) => ({ id: `${id}:${k}`, kind: kinds[k % kinds.length], x: posts[k][0], y: posts[k][1], respawn: 6000, level })),
    zones: trap ? [{ id: 'plate', x0: 196, y0: 116, x1: 214, y1: 124 }] : [],
    rules: [
      { enter: true, if: [{ not: { flag: `seen.${id}` } }], do: [{ set: `seen.${id}` }, { score: 2, id: `seen.${id}` }] },
      { on: ['take treasure', 'open treasure'], if: [{ flag: `loot.${id}` }], do: [{ say: f.text.cryptTaken }] },
      {
        on: ['take treasure', 'open treasure'], if: [{ near: 'hoard' }],
        do: [
          { set: `loot.${id}` }, { gold: silver }, { sound: 'take' }, { score: 4, id: `loot.${id}` }, { say: f.text.cryptTake.replaceAll('%s', String(silver)) },
          ...(trinket ? [{ give: trinket }, { say: f.text.cryptTrinket.replace('%s', withArticle(c.items[trinket]?.name ?? trinket)) }] : []),
          ...waking,
          { chance: 0.5, do: [{ give: 'potion', took: 'And a red draught, left as an offering.' }] },
        ],
      },
      { on: ['take treasure', 'open treasure'], do: [{ say: 'You are not close enough.' }] },
      { on: ['read rune', 'pet rune', 'read inscription'], if: [{ flag: `rune.${id}` }], do: [{ say: f.text.cryptReadAgain }] },
      { on: ['read rune', 'pet rune', 'read inscription'], if: [{ near: 'rune' }], do: [{ set: `rune.${id}` }, { run: 'study', arg: 25 }, { sound: 'word' }, { score: 2, id: `rune.${id}` }, { say: f.text.cryptRead }] },
      { on: ['read rune', 'pet rune', 'read inscription'], do: [{ say: 'You are not close enough.' }] },
      ...(deeper ? [{ on: ['enter undercroft', 'enter sky', 'climb undercroft'], do: [{ cmd: 'enter passage' }] } as Rule] : []),
      { on: ['enter', 'climb', 'exits', 'enter arch', 'climb arch', 'enter door'], do: [{ say: deeper ? f.text.stairBoth : f.text.stairBelow }] },
      // A flagstone that ORUN has shown is stepped round; one that has not been seen is stepped on.
      ...(trap && f.text.cryptTrapStep ? [{ zone: 'plate', if: [{ flag: `trap.${id}.seen` }, { not: { flag: `trap.${id}` } }], do: [{ set: `trap.${id}` }, { note: f.text.cryptTrapStep }] } as Rule] : []),
      ...(trap ? [{ zone: 'plate', if: [{ not: { flag: `trap.${id}` } }], do: [{ set: `trap.${id}` }, { sound: 'hurt' }, { hurt: 6 + level * 2, why: f.text.cryptTrap }, { say: f.text.cryptTrap }] } as Rule] : []),
      ...(trap && f.text.cryptTrapSeen ? [{ on: 'orun', if: [{ not: { flag: `trap.${id}` } }], do: [{ set: `trap.${id}.seen` }, { say: f.text.cryptTrapSeen }] } as Rule] : []),
      ...(f.text.cryptOrun ? [{ on: 'orun', do: [{ say: f.text.cryptOrun }] } as Rule] : []),
      // The dead in the coffins keep what was buried with them, unless somebody throws the lid off.
      { on: ['push', 'open', 'take'].flatMap((v) => [`${v} sarcophagus`, `${v} chest`]), do: [{ say: f.text.cryptHeavy }] },
      ...(f.text.cryptLid && kinds.length
        ? [
            { on: 'veth', if: [{ flag: `lid.${id}` }, { quiet: true }], do: [{ say: f.text.cryptLidDone ?? '' }] },
            {
              on: 'veth', if: [{ not: { flag: `lid.${id}` } }, { quiet: true }],
              do: [{ set: `lid.${id}` }, { gold: lid }, { sound: 'take' }, { say: f.text.cryptLid.replaceAll('%s', String(lid)) }, { spawn: kinds[0], x: coffin.x + 22, y: 164, level }],
            },
          ] as Rule[]
        : []),
    ],
  };
}

greatHands.crypt = crypt;

// A home to claim. Any steading out in the wild that nobody lives in can be made the player's own,
// once nothing keeps it: one at a time. Its inside is made from the cell, as the vaults are, and
// how it looks is what the player has brought there and done to it: a fire that burns as long as it
// is fed, a stack of wood that grows and shrinks, snow swept out, a roof patched, a shield on the
// wall. Nothing about it is told; it is all there to be seen.

import { saidAt } from './frontier';
import { mix, stream } from './noise';
import type { Cond, Content, HomeDef, PropDef, RoomDef, Rule, ThingDef } from './types';

export const homeId = (x: number, y: number): string => `home_${x}_${y}`;

export function parseHome(id: string): [number, number] | null {
  const m = /^home_(-?\d+)_(-?\d+)$/.exec(id);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

/** The room outside the player's home, if they have one. */
export const homeAt = (flags: Record<string, unknown>): string | null => (typeof flags['home.at'] === 'string' ? (flags['home.at'] as string) : null);

/** Is this room, out in the wild, the one the player has made their own? */
export const mine = (wild: string): Cond => ({ flag: 'home.at', is: wild });
/** Is the fire at home burning? */
export const homeLit: Cond = { not: { due: 'home.burns' } };

const has = (item: string): Cond => ({ flag: `home.has.${item}` });
const done = (work: string): Cond => ({ flag: `home.done.${work}` });

/** Where in a hut a thing can be put up: on the wall, the pegs, the floor, the bed, the hearth, the roof. */
const PLACES = ['inscription', 'pegs', 'ground', 'bed', 'hearth', 'roof', 'hall', 'door', 'window'];

/** The floor line inside. */
const FL = 96;

/** Which way round the inside of a hut is. */
const flipped = (c: Content, X: number, Y: number): boolean => mix(X, Y, c.frontier!.seed, 1217) % 2 === 1;

/** Where somebody coming in at the door stands, inside. */
export function homeEntry(c: Content, X: number, Y: number): [number, number] {
  return [flipped(c, X, Y) ? 320 - 278 : 278, FL + 18];
}

/**
 * The inside of the hut on a cell: its door goes out to `outside` at `out`. Whatever the player
 * has put up or done is drawn while it holds, so the same room looks as lived in as it is.
 */
export function homeRoom(c: Content, X: number, Y: number, outside: string, out: [number, number]): RoomDef | undefined {
  const h = c.frontier?.home;
  if (!h) return undefined;
  const id = homeId(X, Y);
  const roll = stream(mix(X, Y, c.frontier!.seed, 1213));
  // Huts differ: which way round they are, and what colour the bed-curtain is.
  const flip = flipped(c, X, Y);
  const fx = (x: number): number => (flip ? 320 - x : x);
  const at = (p: PropDef): PropDef => ({ ...p, x: fx(p.x), ...(p.x1 !== undefined ? { x1: fx(p.x1) } : {}) });
  const door = fx(278);
  const t = h.text;
  const fuel = c.cold?.fuel ?? 'firewood';
  const lit = homeLit;
  const cold: Cond = { due: 'home.burns' };

  const props: PropDef[] = ([
    { t: 'boxbed', x: 40, y: FL, w: 58, h: 66, ramp: roll() < 0.5 ? 'blue' : 'red' },
    { t: 'doorway', x: 278, y: FL },
    { t: 'threshold', x: 278, y: FL + 5, w: 30 },
  ] as PropDef[]).map(at);
  const when: NonNullable<RoomDef['scene']['when']> = [
    { if: [{ night: false }], props: [at({ t: 'hutwindow', x: 232, y: 60, w: 22, h: 24 })] },
    { if: [{ night: true }], props: [at({ t: 'hutwindow', x: 232, y: 60, w: 22, h: 24, v: 'night' })] },
    // Three cloaks left on the pegs, until the one worth having is taken.
    { if: [{ not: { flag: 'home.cloak' } }], props: [at({ t: 'pegs', x: 96, y: 46, w: 34 })] },
    { if: [{ flag: 'home.cloak' }], props: [at({ t: 'pegs', x: 96, y: 46, w: 34, v: 'two' })] },
    { if: [cold], props: [at({ t: 'fireplace', x: 160, y: FL, w: 54, v: 'hut', lit: -1 }), at({ t: 'rime', x: 0, y: 1, w: FL, h: 22 })] },
    { if: [lit], props: [at({ t: 'fireplace', x: 160, y: FL, w: 54, v: 'hut', lit: 2 })], lights: [{ x: fx(160), y: 100, r: 100, i: 1.2, kind: 'warm' }] },
    // The wood stacked by the hearth, more of it the more there is.
    { if: [{ flag: 'home.wood', min: 1 }], props: [at({ t: 'woodpile', x: 196, y: FL + 10, seed: 3, v: 'dry' })] },
    { if: [{ flag: 'home.wood', min: 4 }], props: [at({ t: 'woodpile', x: 98, y: FL + 10, seed: 5, v: 'dry' })] },
  ];
  for (const f of h.fixtures) when.push({ if: [has(f.item)], props: f.props.map(at) });
  for (const w of h.works) {
    if (w.before?.length) when.push({ if: [{ not: done(w.id) }], props: w.before.map(at) });
    if (w.after?.length) when.push({ if: [done(w.id)], props: w.after.map(at) });
  }

  const things: ThingDef[] = [
    { id: 'hearth', nouns: ['hearth', 'ash'], x: fx(160), y: FL + 8, reach: 44, try: ['light the fire'], tryWhen: [{ if: [lit], try: ['put wood on the fire', 'sit by the fire'] }], look: t.hearthCold, lookWhen: [{ if: [lit], look: t.hearthLit }] },
    { id: 'bed', nouns: ['bed'], x: fx(40), y: FL + 10, reach: 40, try: ['sleep'], look: t.bed },
    { id: 'chest', nouns: ['chest'], x: fx(76), y: FL + 18, reach: 30, icon: 'chest', store: true, try: ['open chest'], look: t.chest },
    { id: 'woodstack', nouns: ['woodpile'], x: fx(196), y: FL + 12, reach: 400, look: t.stackNone, lookWhen: [{ if: [{ flag: 'home.wood', min: 2 }], look: t.stackMany }, { if: [{ flag: 'home.wood', min: 1 }], look: t.stackOne }] },
    { id: 'cloaks', nouns: ['bearcloak', 'pegs'], x: fx(96), y: FL + 10, reach: 44, try: [], tryWhen: [{ if: [{ not: { flag: 'home.cloak' } }], try: ['take a cloak'] }], look: t.cloaks, lookWhen: [{ if: [{ flag: 'home.cloak' }], look: t.cloaksLeft }] },
    { id: 'window', nouns: ['window'], x: fx(232), y: 72, reach: 400, look: t.window },
    { id: 'door', nouns: ['door'], x: door, y: FL + 8, reach: 400, look: t.door },
    { id: 'roof', nouns: ['roof'], x: 160, y: 20, reach: 400, look: t.roof, lookWhen: [{ if: [done('roof')], look: t.roofDone }] },
  ];

  // What is to be done about the place is offered by whatever it is done to, until it is done.
  for (const w of h.works) {
    if (!w.tap) continue;
    const offer = { if: [{ not: done(w.id) }], try: [w.tap.line] };
    const same = things.find((th) => th.nouns[0] === w.tap!.nouns[0]);
    if (same) same.tryWhen = [offer, ...(same.tryWhen ?? [])];
    else
      things.push({
        id: `work_${w.id}`, nouns: w.tap.nouns, x: fx(w.tap.x), y: w.tap.y, reach: 400, look: w.look ?? t.workWant,
        ...(w.lookDone ? { lookWhen: [{ if: [done(w.id)], look: w.lookDone }] } : {}), try: [], tryWhen: [offer],
      });
  }

  const rules: Rule[] = [
    { enter: true, if: [{ not: { flag: `seen.${id}` } }], do: [{ set: `seen.${id}` }] },
    // The fire: lit, fed, put out.
    { on: ['light hearth', 'light', 'light woodpile', 'light hearth woodpile', 'light hearth flint', 'light hearth torch', 'use flint', 'use flint hearth', 'use torch hearth', 'use woodpile hearth', 'give woodpile hearth', 'use woodpile', 'camp', 'warm hearth', 'feed hearth', 'feed hearth woodpile', 'feed woodpile hearth', 'feed'], do: [{ run: 'homeFire' }] },
    { on: ['douse hearth', 'douse'], if: [lit], do: [{ run: 'smokeSettle' }, { set: 'home.burns', to: 0 }, { say: t.douse }] },
    // Wood, stacked by the hearth, and taken back.
    { on: ['drop woodpile', 'store woodpile', 'drop woodpile hearth', 'use woodpile woodpile', 'drop woodpile woodpile'], if: [{ has: 'firewood' }], do: [{ run: 'homeStack' }] },
    { on: ['take woodpile'], if: [{ flag: 'home.wood', min: 1 }], do: [{ add: 'home.wood', n: -1 }, { give: 'firewood' }, { sound: 'take' }, { say: t.stackTake }] },
    { on: ['take woodpile'], do: [{ say: t.stackNone }] },
    // The word that throws snow clears a drift as well as a broom does.
    ...(h.works.some((w) => w.id === 'sweep') && t.sweepVeth ? [{ on: 'veth', if: [{ not: done('sweep') }], do: [{ set: 'home.done.sweep' }, { score: 2, id: 'home.done.sweep' }, { say: t.sweepVeth }] } as Rule] : []),
    // The cloaks left on the pegs: one of them is worth having.
    { on: ['take bearcloak', 'equip bearcloak', 'use bearcloak', 'take pegs'], if: [{ not: { flag: 'home.cloak' } }, { not: { has: 'bearcloak' } }], do: [{ set: 'home.cloak' }, { give: 'oldcloak' }, { sound: 'take' }, { say: t.cloakTake }] },
    { on: ['take bearcloak', 'take pegs'], if: [{ flag: 'home.cloak' }], do: [{ say: t.cloaksLeft }] },
    // A night in the bed.
    { on: ['sleep', 'sleep *', 'use bed', 'enter bed', 'wait', 'wait *'], do: [{ run: 'homeSleep' }] },
    { on: ['sit', 'sit *', 'warm', 'warm *'], if: [lit], do: [{ set: 'hero.pose', to: 'sit' }, { say: t.sit }] },
    { on: ['sit', 'sit *'], do: [{ say: t.sitCold }] },
    { on: ['claim', 'claim *'], do: [{ say: t.claimMine }] },
    // A name for it, in the player's own words.
    { on: 'named', if: [{ flag: 'said.how', is: 'called' }], do: [{ run: 'homeName' }] },
    { on: ['leave', 'enter door', 'open door'], do: [{ goto: outside, x: out[0], y: out[1], dir: 'down' }] },
  ];
  // The rack in the smoke, once there is one: meat goes up on it before it goes up anywhere else, and comes down smoked.
  const smoke = c.make?.smoke;
  if (smoke) {
    const meat = Object.keys(smoke.meats).filter((id) => c.items[id]);
    const up: Cond = done(smoke.work);
    const out = c.items[smoke.into].nouns[0];
    things.push({
      id: 'rack', nouns: ['rack'], x: fx(124), y: 46, reach: 400, look: t.rackNone,
      lookWhen: [{ if: [{ not: up }], look: t.rackNone }, { if: [{ make: 'smoked' }], look: t.rackDone }, { if: [{ make: 'hung' }], look: t.rackHung }, { if: [up], look: t.rackEmpty }],
      try: [], tryWhen: [{ if: [up, { make: 'smoked' }], try: ['take the smoked meat'] }, { if: [up, { make: 'meat' }], try: ['hang the meat on the rack'] }],
    });
    when.push({ if: [up, { make: 'hung' }], props: [at({ t: 'hang', x: 116, y: 40, h: 1, v: 'meat' }), at({ t: 'hang', x: 132, y: 40, h: 1, v: 'meat' })] });
    rules.push(
      { on: [`take ${out}`, `take ${out} rack`, 'take rack', 'open rack', 'use rack', 'unequip rack'], if: [up, { make: 'hung' }], do: [{ run: 'smokeTake' }] },
      { on: [`hang ${out}`, `hang ${out} *`, 'hang rack', 'hang', 'use rack', 'smoke', ...(meat.length ? [`hang ${c.items[meat[0]].nouns[0]} rack`] : [])], if: [up], do: [{ run: 'smokeHang' }] },
      ...meat.flatMap((id): Rule[] => {
        const n = c.items[id].nouns[0];
        return [
          { on: [`hang ${n}`, `hang ${n} *`, `smoke ${n}`, `smoke ${n} *`, `use ${n} rack`, `drop ${n} rack`, `use ${n} hearth`], if: [up, { has: id }], do: [{ run: 'smokeHang', arg: id }] },
          { on: [`take ${n}`, `take ${n} rack`], if: [up, { make: 'hung' }], do: [{ run: 'smokeTake' }] },
          { on: [`smoke ${n}`, `smoke ${n} *`, `hang ${n} rack`, `use ${n} rack`], if: [{ has: id }], do: [{ say: t.rackWant }] },
        ];
      }),
      { on: ['smoke', 'smoke *'], do: [{ say: t.rackWant }] },
    );
  }
  // Things put up about the place, and taken down again.
  for (const f of h.fixtures) {
    const item = c.items[f.item];
    if (!item) continue;
    const n = item.nouns[0];
    rules.push(
      // Up on the wall, the pegs, the floor, by the bed or the hearth: anywhere but into the chest, which is the chest's.
      { on: [`use ${n}`, ...PLACES.flatMap((w) => [`use ${n} ${w}`, `drop ${n} ${w}`]), `hang ${n}`, `hang ${n} *`, ...(f.on ?? [])], if: [{ has: f.item }, { not: has(f.item) }], do: [{ run: 'homePut', arg: f.item }, { say: f.put }] },
      { on: [`hang ${n}`, `hang ${n} *`], if: [has(f.item)], do: [{ say: t.already }] },
      { on: [`take ${n}`, `unequip ${n}`], if: [has(f.item)], do: [{ set: `home.has.${f.item}`, to: false }, { give: f.item }, { sound: 'take' }, { say: t.takeDown.replace('%s', item.name) }] },
    );
  }
  // Work done to the place.
  for (const w of h.works) {
    // Work that takes the stuff of several things is a thing made, like any other.
    if (c.make?.recipes.some((r) => r.work && r.id === w.id)) {
      rules.push({ on: w.on, do: [{ run: 'make', arg: w.id }] });
      continue;
    }
    rules.push(
      { on: w.on, if: [done(w.id)], do: [{ say: t.workDone }] },
      ...(w.needs ? [{ on: w.on, if: [{ not: { has: w.needs } }], do: [{ say: w.want ?? t.workWant }] } as Rule] : []),
      // What it uses comes out of the pack, or, if it is wood, off the stack by the hearth.
      ...(w.uses ? [{ on: w.on, if: [{ not: { has: w.uses } }, ...(w.uses === fuel ? [{ not: { flag: 'home.wood', min: 1 } }] : [])], do: [{ say: w.want ?? t.workWant }] } as Rule] : []),
      ...(w.uses === fuel ? [{ on: w.on, if: [{ not: { has: fuel } }], do: [{ set: `home.done.${w.id}` }, { add: 'home.wood', n: -1 }, { score: 2, id: `home.done.${w.id}` }, { sound: 'take' }, { say: w.done ?? '' }] } as Rule] : []),
      { on: w.on, do: [{ set: `home.done.${w.id}` }, ...(w.uses ? [{ lose: w.uses }] : []), { score: 2, id: `home.done.${w.id}` }, { sound: 'take' }, { say: w.done ?? '' }] },
    );
  }

  return {
    id,
    name: h.name,
    music: 'hearth',
    look: t.look,
    // From the bag: put something up, or stack wood by the hearth.
    itemActs: [
      ...h.fixtures.flatMap((f) => (c.items[f.item] ? [{ item: f.item, label: f.label ?? 'Hang it up', line: `hang ${c.items[f.item].nouns[0]}`, if: [{ not: has(f.item) }, ...(c.make?.smoke.meats[f.item] ? [{ not: done(c.make.smoke.work) }] : [])] }] : [])),
      ...Object.keys(c.make?.smoke.meats ?? {}).flatMap((id) => (c.items[id] ? [{ item: id, label: 'Hang it in the smoke', line: `hang ${c.items[id].nouns[0]}`, if: [done(c.make!.smoke.work)] }] : [])),
      ...(c.items[fuel] ? [{ item: fuel, label: 'Stack it by the hearth', line: `stack ${c.items[fuel].nouns[0]}` }] : []),
    ],
    lookParts: [
      { if: [lit], look: t.lookLit },
      { if: [cold], look: t.lookCold },
      ...h.works.flatMap((w) => [...(w.look ? [{ if: [{ not: done(w.id) }], look: w.look }] : []), ...(w.lookDone ? [{ if: [done(w.id)], look: w.lookDone }] : [])]),
      ...h.fixtures.map((f) => ({ if: [has(f.item)], look: f.look })),
    ],
    scene: {
      kind: 'indoor', walkTop: 104, ambient: 0.42,
      layers: [{ t: 'interior', floor: FL, wall: 'log' }, { t: 'earthfloor', floor: FL }, { t: 'thatchroof', y: 20 }],
      props,
      when,
      lights: [{ x: fx(232), y: 60, r: 22, i: 0.35, kind: 'glow' }],
    },
    doors: [{ x0: door - 8, y0: FL + 9, x1: door + 8, y1: FL + 11, to: outside, x: out[0], y: out[1], dir: 'down', out: true }],
    things,
    rules,
  };
}

/** What changes outside a steading nobody lives in, for whoever makes it theirs. */
export function homeOutside(c: Content, X: number, Y: number, wild: string, hut: { x: number; y: number; w: number }): { rules: Rule[]; door: { x0: number; y0: number; x1: number; y1: number; to: string; x: number; y: number; dir: 'up'; if: Cond[] }; at: [number, number] } | null {
  const h = c.frontier?.home;
  if (!h) return null;
  const t = h.text;
  const here = mine(wild);
  // The hall's door, as the hall is drawn.
  const dx = hut.x + Math.round(hut.w * 0.42) + 8;
  const inside = homeEntry(c, X, Y);
  const room = homeId(X, Y);
  const rules: Rule[] = [
    // Into it, once it is yours.
    { on: ['enter hut', 'enter hall', 'enter door', 'open door', 'enter', 'knock door'], if: [here], do: [{ goto: room, x: inside[0], y: inside[1], dir: 'up' }] },
    {
      on: ['claim', 'claim hut', 'claim hall', 'claim *', 'take hut', 'take hall'], if: [here], do: [{ say: t.claimMine }],
    },
    { on: ['claim', 'claim hut', 'claim hall', 'claim *'], if: [{ flag: 'home.at' }], do: [{ run: 'homeElsewhere' }] },
    { on: ['claim', 'claim hut', 'claim hall', 'claim *'], if: [{ quiet: false }], do: [{ say: t.claimBusy }] },
    { on: ['claim', 'claim hut', 'claim hall', 'claim *'], do: [{ set: 'home.at', to: wild }, { score: 5, id: 'home.claimed' }, { sound: 'quest' }, { say: t.claim.replace('%i', saidAt(c.frontier!.text.hutDoorEmpty, X, Y)) }, { note: t.claimNote }] },
  ];
  return { rules, door: { x0: dx - 7, y0: hut.y + 3, x1: dx + 7, y1: hut.y + 5, to: room, x: inside[0], y: inside[1], dir: 'up', if: [here] }, at: [dx, hut.y + 12] };
}

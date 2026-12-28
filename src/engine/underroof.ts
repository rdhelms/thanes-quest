// What is behind the door of a house out in the wild (see home.ts, and HouseDef for the data): the
// room with the hearth, and those a player builds on to it. It is one room, found three ways. Empty,
// it is as it was left. When it is the player's, it is as they have made it, down to what stands on
// the shelf. And when somebody has come to live in a house the player mended, it is theirs, with
// their work about it and themselves in it. Whatever is done to a house shows, inside and out.

import { houseWay } from './again';
import { warm } from './cold';
import { threat } from './combat';
import { countryAt, kindAt, parseWild, roomOf, saidAt, wildId } from './frontier';
import { gainSkill } from './growth';
import { greatHands } from './greats';
import { claimRule, DOOR_X, FL, flipped, goInside, homeId, houseFlag, houseIn, houseKey, houseLit, houses, owned, parseHome, partOf, setIndoors, turned, yardOf, type HousePart } from './home';
import { about, parts as stuffOf, smokeSettle, spend, takes, wanting } from './make';
import { mix, stream } from './noise';
import { full } from './pack';
import { all, run, test } from './rules';
import { cleared, morningAt, nightAt } from './outposts';
import { houseAt, lodgers, needs, settleDo, settleSleep } from './settle';
import { DAY_LENGTH, iconOf, type Sim } from './sim';
import type { ChoiceRow, Cond, Content, DoorDef, HomeFixture, HouseDef, HouseSpot, HouseUp, LayerDef, LightDef, MakeRecipe, NpcDef, PropDef, RoomDef, Rule, ThingDef } from './types';
import { throughWall } from './underart';

const H = (house: string, more: { min?: number; is?: string | true } = {}): Cond => ({ house, ...more });
const not = (c: Cond): Cond => ({ not: c });
const MINE = H('mine');
const THEIRS = H('theirs');
const NOBODYS: Cond[] = [not(MINE), not(THEIRS)];
const LIT = H('lit');
const COLD = not(LIT);
const done = (work: string): Cond => (work === 'roof' ? H('roof') : H(`done.${work}`));
const BACK = H('back', { min: 2 });
const SHOP = H('shop', { min: 2 });

/**
 * Where the two back corners of each room are, and how far across the picture an end wall comes
 * from there. The bedroom is past the left end of the room with the hearth, and the workshop past
 * the right (or the other way about: see `flipped`).
 */
const CORNERS: Record<HousePart, [left: number, right: number]> = { '': [74, 246], back: [104, 216], shop: [96, 224] };
const DEEP = 46;
/** The ways through: which end of the room with the hearth each is at, and of the room beyond it, and where somebody coming through stands. */
const WAYS = {
  back: { x: CORNERS[''][0], side: -1, from: CORNERS.back[1] },
  shop: { x: CORNERS[''][1], side: 1, from: CORNERS.shop[0] },
} as const;
/** How far the shelf's three places are apart, and where they are. */
const SHELF = { x: 122, y: 45, places: [-13, 0, 13] };

/** Where in a hut a thing can be put up: on the wall, the pegs, the floor, the bed, the hearth, the roof. */
const PLACES = ['inscription', 'pegs', 'ground', 'bed', 'hearth', 'roof', 'hall', 'door', 'window'];
const LIGHTS = ['light hearth', 'light', 'light woodpile', 'light hearth woodpile', 'light hearth flint', 'light hearth torch', 'light hearth hut', 'light hut', 'use flint', 'use flint hearth', 'use torch hearth', 'use woodpile hearth', 'give woodpile hearth', 'use woodpile', 'camp', 'warm hearth', 'feed hearth', 'feed hearth woodpile', 'feed woodpile hearth', 'feed'];

const inside = (c: Content): HouseDef => c.frontier!.home!.inside!;
const fuelOf = (c: Content): string => c.cold?.fuel ?? 'firewood';
const listed = (parts: string[], and = 'and'): string => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} ${and} ${parts[parts.length - 1]}`);

// ---------------------------------------------------------------------------------------------
// The rooms

function room(c: Content, X: number, Y: number, part: HousePart, out: [number, number]): RoomDef | undefined {
  return part ? builtOn(c, X, Y, part, turned(out[0])) : hearthRoom(c, X, Y, out);
}

/** The walls at the two ends of a room. */
const ends = (part: HousePart, ramp?: 'stone'): PropDef[] => CORNERS[part].map((x, k) => ({ t: 'endwall', x, y: FL, w: DEEP, z: 1, lit: k ? 1 : -1, ...(ramp ? { ramp } : {}) }));
/** What they are covered with. */
const cover = (part: HousePart, ramp?: PropDef['ramp']): PropDef[] => CORNERS[part].map((x, k) => ({ t: 'endcover', x, y: FL, w: DEEP, z: 2, lit: k ? 1 : -1, ...(ramp ? { ramp } : {}) }));
/** A way through the wall at one end. */
const way = (x: number, side: number, v?: string): PropDef => ({ t: 'endway', x, y: FL, w: DEEP, z: 3, lit: side, ...(v ? { v } : {}) });

/** Through to a room built on, or back from it: the door, and where one comes out of it. */
function through(id: string, part: 'back' | 'shop', back: boolean, flip: boolean): DoorDef {
  const w = WAYS[part];
  const [x, side, other] = back ? [w.from, -w.side, w.x] : [w.x, w.side, w.from];
  const fx = (n: number): number => (flip ? 320 - n : n);
  return { ...throughWall(fx(x), flip ? -side : side), to: id, x: fx(other - side * 8), y: 128, dir: (side < 0) !== flip ? 'left' : 'right' };
}

/** The room with the hearth in it: its door goes out to the yard at `out`. */
function hearthRoom(c: Content, X: number, Y: number, out: [number, number]): RoomDef {
  const h = inside(c);
  const t = h.text;
  const outside = wildId(X, Y);
  const id = homeId(X, Y);
  const roll = stream(mix(X, Y, c.frontier!.seed, 1213));
  // Huts differ: which way round they are, and what colour the bed-curtain is.
  const flip = turned(out[0]);
  const fx = (x: number): number => (flip ? 320 - x : x);
  const at = (p: PropDef): PropDef => mirrored(p, flip);
  const door = fx(DOOR_X);
  const stone = !!houseAt(c, outside)?.stone;
  /** (A hut the player built, or put a roof on, was nobody's before.) */
  const built = kindAt(c, X, Y) !== 'steading';
  const theirs = lodgers(c, X, Y);
  // How it was left, by whoever it was: nobody, if it was built by the player, and nobody in particular if it is to be somebody's again.
  const how = built || theirs ? undefined : houseWay(c, X, Y);
  const left = how?.left ?? saidAt(c.frontier!.text.hutDoorEmpty, X, Y);
  const trade = theirs && c.settle!.trades[theirs.site.trade] ? h.theirs[theirs.site.trade] : undefined;
  const curtain = roll() < 0.5 ? 'blue' : 'red';
  // Three cloaks left on the pegs, until the one worth having is taken: in the first house there was, and nowhere else.
  const cloak: Cond[] = [{ flag: 'home.at', is: outside }, not(H('cloak'))];

  // In the far countries whoever it was left something behind that is found in that country only, until it is taken, or the house is somebody's again.
  const huts = built ? undefined : c.frontier!.farther?.huts[countryAt(c, X, Y)?.look ?? 'tall'];
  const behind = huts && countryAt(c, X, Y)?.look ? huts[mix(X, Y, c.frontier!.seed, 1217) % huts.length] : undefined;
  // (What its walls are made of comes before what is hung on them: there are houses out there with no use for either.)
  const form = behind && greatHands.house?.(c, X, Y);
  const dress = behind && c.frontier!.farther!.dress[countryAt(c, X, Y)!.look!];
  const finish = form?.walls && dress?.of === 'walls' ? undefined : dress;
  const unlined: Cond[] = [not(THEIRS), not(H('walls'))];
  const bare: Cond[] = finish ? [not(THEIRS), not(H(finish.of))] : [];
  const there: Cond[] = [...NOBODYS, not({ flag: `left.${id}` })];

  // (A curtain, or a blanket, is for a box bed: whoever hangs one has made it into that first.)
  const asLeft: Cond[] = [...h.colours.map((k) => not(H('curtain', { is: k.id }))), not(done('furblanket')), not(THEIRS)];
  const bed = (ramp: string): PropDef => at({ t: 'boxbed', x: 221, y: FL, w: 48, h: 66, ramp } as PropDef);
  const when: NonNullable<RoomDef['scene']['when']> = [
    // The walls and the floor.
    ...(finish ? [{ if: bare, layers: [{ t: finish.layer, floor: FL, from: 24, ...(finish.ramp ? { ramp: finish.ramp } : {}) } as LayerDef], ...(finish.of === 'walls' ? { props: cover('', finish.ramp) } : {}) }] : []),
    ...(form?.walls ? [{ if: unlined, layers: [{ t: 'farwall', v: form.form, floor: FL, from: 24 } as LayerDef], props: cover('').map((p) => ({ ...p, t: 'endfar', v: form.form })) }] : []),
    { if: [H('floor', { is: 'boards' })], layers: [{ t: 'planks', floor: FL }] },
    { if: [H('floor', { is: 'twigs' })], layers: [{ t: 'twigs', floor: FL }] },
    { if: [H('walls', { is: 'boards' })], layers: [{ t: 'boards', from: 24, floor: FL }], props: cover('') },
    ...h.colours.map((k) => ({ if: [H('walls', { is: k.id })], layers: [{ t: 'hangings', floor: FL, ramp: k.ramp }] as LayerDef[], props: cover('', k.ramp) })),
    ...(how?.bed
      ? [{ if: asLeft, props: how.bed.props.map(at) }, { if: [...h.colours.map((k) => not(H('curtain', { is: k.id }))), { any: asLeft.map(not) }], props: [bed(curtain)] }]
      : [{ if: h.colours.map((k) => not(H('curtain', { is: k.id }))), props: [bed(curtain)] }]),
    ...h.colours.map((k) => ({ if: [H('curtain', { is: k.id })], props: [bed(k.ramp)] })),
    { if: [{ night: false }], props: [at({ t: 'hutwindow', x: 112, y: 74, w: 18, h: 20 })] },
    { if: [{ night: true }], props: [at({ t: 'hutwindow', x: 112, y: 74, w: 18, h: 20, v: 'night' })] },
    { if: cloak, props: [at({ t: 'pegs', x: 134, y: 53, w: 22 })] },
    { if: [{ any: cloak.map(not) }], props: [at(how?.pegs ? { t: 'onpegs', x: 134, y: 53, w: 22, v: how.pegs.v } : { t: 'pegs', x: 134, y: 53, w: 22, v: 'two' })] },
    ...(how?.props ? [{ if: [not(H('table'))], props: how.props.map(at) }] : []),
    { if: [COLD], props: [at({ t: 'fireplace', x: 170, y: FL, w: 44, v: 'hut', lit: -1 }), at({ t: 'rime', x: 0, y: 0, w: FL, h: 22 })] },
    { if: [LIT], props: [at({ t: 'fireplace', x: 170, y: FL, w: 44, v: 'hut', lit: 2 })], lights: [{ x: fx(170), y: 100, r: 100, i: 1.2, kind: 'warm' }] },
    // The wood stacked by the hearth, more of it the more there is; until there is somewhere better for it.
    { if: [not(THEIRS), H('wood', { min: 1 }), not(SHOP)], props: [at({ t: 'woodpile', x: 110, y: FL + 9, seed: 3, v: 'dry' })] },
    { if: [not(THEIRS), H('wood', { min: 4 }), not(SHOP)], props: [at({ t: 'woodpile', x: 113, y: FL + 18, seed: 5, v: 'dry' })] },
    ...(behind ? [{ if: there, props: behind.props.map(at) }] : []),
    // The ways through.
    ...(['back', 'shop'] as const).flatMap((k) => [
      { if: [H(k, { min: 1 }), not(H(k, { min: 2 }))], props: [at(way(WAYS[k].x, WAYS[k].side, 'marked'))] },
      { if: [H(k, { min: 2 })], props: [at(way(WAYS[k].x, WAYS[k].side))] },
    ]),
    // What has been made for it.
    { if: [H('table')], props: [at({ t: 'table', x: 118, y: 147, w: 44 }), at({ t: 'bench', x: 118, y: 161, w: 38 })] },
    { if: [H('rug')], props: [at({ t: 'rug', x: 200, y: 148, w: 26, h: 7 })] },
    { if: [H('shelf')], props: [at({ t: 'wallshelf', x: SHELF.x, y: SHELF.y, w: 42 })] },
    // Whoever lives here, and what they do for a living.
    ...(trade ? [{ if: [THEIRS], props: [{ t: 'table', x: 118, y: 147, w: 44 }, { t: 'woodpile', x: 110, y: FL + 9, seed: 3, v: 'dry' }, ...trade.props].map((p) => at(p as PropDef)) }, { if: [H('grown')], props: [at({ t: 'bench', x: 240, y: 154, w: 44, v: 'bed' })] }] : []),
  ];
  for (const w of h.works) {
    // (The hole in the roof is not in the same place in every roof.)
    const placed = (p: PropDef): PropDef => at(w.id === 'roof' && how ? { ...p, x: how.hole } : p);
    if (w.before?.length) when.push({ if: [not(done(w.id)), not(THEIRS)], props: w.before.map(placed) });
    if (w.after?.length) when.push({ if: [done(w.id), not(THEIRS)], props: w.after.map(placed) });
  }

  const things: ThingDef[] = [
    {
      id: 'hearth', nouns: ['hearth', 'ash'], x: fx(170), y: FL + 8, reach: 44, try: ['light the fire'], look: t.hearthCold,
      tryWhen: [{ if: [MINE, LIT], try: ['put wood on the fire', 'sit by the fire'] }, { if: [LIT], try: ['sit by the fire'] }],
      lookWhen: [{ if: [THEIRS], look: t.fireLived }, { if: [LIT], look: t.hearthLit }],
    },
    { id: 'bed', nouns: ['bed'], x: fx(234), y: FL + 12, reach: 40, try: ['sleep'], look: t.bed, lookWhen: [{ if: [THEIRS], look: t.bedTheirs }, ...(how?.bed ? [{ if: asLeft, look: how.bed.look }] : [])] },
    { id: 'chest', nouns: ['chest'], x: fx(209), y: FL + 22, reach: 30, store: true, try: ['open chest'], look: t.chest, if: [MINE] },
    { id: 'chestleft', nouns: ['chest'], x: fx(209), y: FL + 22, reach: 400, look: t.chestEmpty, lookWhen: [{ if: [THEIRS], look: t.chestTheirs }], if: [not(MINE)] },
    { id: 'woodstack', nouns: ['woodpile'], x: fx(128), y: FL + 10, reach: 400, look: t.stackNone, lookWhen: [{ if: [H('wood', { min: 2 })], look: t.stackMany }, { if: [H('wood', { min: 1 })], look: t.stackOne }], if: [not(THEIRS)] },
    { id: 'cloaks', nouns: ['bearcloak', 'pegs'], x: fx(134), y: FL + 10, reach: 44, try: [], tryWhen: [{ if: cloak, try: ['take a cloak'] }], look: how?.pegs?.look ?? t.cloaksEmpty, lookWhen: [{ if: cloak, look: t.cloaks }, ...(how?.pegs ? [] : [{ if: [MINE], look: t.cloaksLeft }])] },
    { id: 'window', nouns: ['window'], x: fx(112), y: 74, reach: 400, look: t.window },
    { id: 'door', nouns: ['door'], x: door, y: FL + 8, reach: 400, look: t.door },
    { id: 'roof', nouns: ['roof'], x: 160, y: 20, reach: 400, look: t.roof, lookWhen: [{ if: [done('roof')], look: t.roofDone }] },
    { id: 'backdoor', nouns: ['bedroom'], x: fx(WAYS.back.x - 14), y: 116, reach: 44, look: t.backDoor, try: ['go into the bedroom'], if: [BACK] },
    { id: 'shopdoor', nouns: ['workshop'], x: fx(WAYS.shop.x + 14), y: 116, reach: 44, look: t.shopDoor, try: ['go into the workshop'], if: [SHOP] },
    { id: 'shelf', nouns: ['shelf'], x: fx(SHELF.x), y: 46, reach: 150, look: t.shelfEmpty, try: ['put something on the shelf'], if: [MINE, H('shelf')] },
    { id: 'table', nouns: ['table', 'bench'], x: fx(118), y: 146, reach: 60, look: t.table, if: [{ any: [H('table'), THEIRS] }] },
    ...(trade ? [{ id: 'trade', nouns: trade.nouns, x: fx(trade.x), y: trade.y, reach: 400, look: trade.look, if: [THEIRS] } as ThingDef] : []),
  ];
  for (const it of how?.things ?? []) things.push({ ...it, x: fx(it.x), if: [not(H('table'))] });
  if (behind) things.push({ id: 'behind', nouns: behind.nouns, x: fx(behind.x), y: behind.y, reach: 56, look: behind.thing, try: [`take ${behind.nouns[0]}`], if: there });
  // What is to be done about the place is offered by whatever it is done to, until it is done.
  for (const w of h.works) {
    if (!w.tap) continue;
    // (Sweeping a floor and putting a leg on a stool are anybody's to do; a roof is mended by whoever means to stay, or for whoever will.)
    const mayDo = w.id === 'roof' ? [MINE] : [not(THEIRS)];
    const offer = { if: [...mayDo, not(done(w.id))], try: [w.tap.line] };
    const same = things.find((th) => th.nouns[0] === w.tap!.nouns[0]);
    if (same) same.tryWhen = [offer, ...(same.tryWhen ?? [])];
    else
      things.push({
        id: `work_${w.id}`, nouns: w.tap.nouns, x: fx(w.tap.x), y: w.tap.y, reach: 400, look: w.look ?? t.workWant,
        ...(w.lookDone ? { lookWhen: [{ if: [done(w.id)], look: w.lookDone }] } : {}), try: [], tryWhen: [offer], if: [not(THEIRS)],
      });
  }

  const [back, shop] = (['back', 'shop'] as const).map((k): DoorDef => ({ ...through(homeId(X, Y, k), k, false, flip), if: ofHouse(outside, [H(k, { min: 2 })]) }));
  const going = (d: DoorDef): Rule['do'] => [{ goto: d.to, x: d.x, y: d.y, dir: d.dir }];
  const rules: Rule[] = [
    // The first time in, what there is to be seen of whoever had it.
    ...(built ? [] : [{ enter: true, if: [...NOBODYS, not({ flag: `seen.${id}` })], do: [{ set: `seen.${id}` }, { say: left }] } as Rule]),
    ...(behind
      ? [{ on: ['take', 'open', 'use', 'equip'].flatMap((verb) => behind.nouns.map((n) => `${verb} ${n}`)), if: there, do: [{ set: `left.${id}` }, ...behind.give.map(([item, n]) => ({ give: item, n })), { sound: 'take' }, { score: 2, id: `left.${id}` }, { say: behind.took }] } as Rule]
      : []),
    ...household(c, theirs?.rules ?? [], theirs?.foods ?? []),
    { on: ['open chest', 'drop * chest', 'store * chest', 'take * chest'], if: [THEIRS], do: [{ say: t.chestTheirs }] },
    { on: ['open chest', 'drop * chest', 'store * chest', 'take * chest'], if: [not(MINE)], do: [{ say: t.chestEmpty }] },
    // The cloaks left on the pegs: one of them is worth having.
    { on: ['take bearcloak', 'equip bearcloak', 'use bearcloak', 'take pegs'], if: [...cloak, not({ has: 'bearcloak' })], do: [{ run: 'house', arg: 'set:cloak' }, { give: 'oldcloak' }, { sound: 'take' }, { say: t.cloakTake }] },
    { on: ['take bearcloak', 'take pegs'], if: [not({ has: 'bearcloak' })], do: [{ say: how?.pegs?.look ?? t.cloaksLeft }] },
    // The word that throws snow clears a drift as well as a broom does.
    ...(h.works.some((w) => w.id === 'sweep') && t.sweepVeth ? [{ on: 'veth', if: [not(done('sweep')), not(THEIRS)], do: [{ run: 'house', arg: 'did:sweep' }, { say: t.sweepVeth }] } as Rule] : []),
    ...rack(c),
    ...works(c, h),
    { on: ['enter bedroom', 'open bedroom'], if: [BACK], do: going(back) },
    { on: ['enter workshop', 'open workshop'], if: [SHOP], do: going(shop) },
    { on: ['leave', 'enter door', 'open door'], do: [{ goto: outside, x: out[0], y: out[1], dir: 'down' }] },
  ];

  const smoke = c.make?.smoke;
  if (smoke) {
    const up = done(smoke.work);
    things.push({
      id: 'rack', nouns: ['rack'], x: fx(DOOR_X), y: 40, reach: 400, look: t.rackNone, if: [MINE],
      lookWhen: [{ if: [not(up)], look: t.rackNone }, { if: [{ make: 'smoked' }], look: t.rackDone }, { if: [{ make: 'hung' }], look: t.rackHung }, { if: [up], look: t.rackEmpty }],
      try: [], tryWhen: [{ if: [up, { make: 'smoked' }], try: ['take the smoked meat'] }, { if: [up, { make: 'meat' }], try: ['hang the meat on the rack'] }],
    });
    when.push({ if: [up, { make: 'hung' }], props: [at({ t: 'hang', x: 80, y: 41, h: 1, v: 'meat' }), at({ t: 'hang', x: 96, y: 41, h: 1, v: 'meat' })] });
  }

  // Whoever lives here is in when the player is: they come in after them.
  const folk: NpcDef[] = theirs
    ? [
        { char: theirs.site.who, x: fx(160), y: 126, wander: flip ? [136, 120, 200, 132] : [120, 120, 184, 132], if: [THEIRS, not({ country: `out:${theirs.site.who}` })] },
        ...(theirs.site.kin ? [{ char: theirs.site.kin, x: fx(98), y: 126, wander: (flip ? [206, 120, 236, 132] : [84, 120, 114, 132]) as [number, number, number, number], if: [H('grown')] }] : []),
      ]
    : [];
  const tidy = (e: { if: Cond[]; look: string }) => ({ ...e, if: [not(THEIRS), ...e.if] });
  return {
    id,
    name: roomNamed(c, X, Y),
    music: 'hearth',
    look: t.look,
    lookWhen: [{ if: [THEIRS], look: t.theirsLook }, ...(how?.bed ? [{ if: asLeft, look: how.bed.room }] : [])],
    itemActs: bag(c, h, true),
    lookParts: [
      { if: NOBODYS, look: built ? t.lookEmpty : left },
      ...(form?.walls ? [{ if: unlined, look: form.walls.look }] : []),
      ...(finish ? [{ if: bare, look: finish.look }] : []),
      ...(behind ? [{ if: there, look: behind.look }] : []),
      ...(theirs ? [{ if: [THEIRS], look: t.livesHere.replace('%s', c.chars[theirs.site.who].name) }] : []),
      { if: [MINE], look: t.lookChest },
      tidy({ if: [LIT], look: t.lookLit }),
      { if: [COLD], look: t.lookCold },
      ...h.works.flatMap((w) => [...(w.look ? [tidy({ if: [not(done(w.id))], look: w.look })] : []), ...(w.lookDone ? [tidy({ if: [done(w.id)], look: w.lookDone })] : [])]),
      ...h.ups.filter((u) => u.look && u.group !== 'curtain').map((u) => ({ if: [setTo(u)], look: u.look })),
      { if: [H('back', { min: 1 }), not(BACK)], look: t.backFrame },
      { if: [H('shop', { min: 1 }), not(SHOP)], look: t.shopFrame },
      { if: [MINE, H('shelf')], look: 'There is a shelf on the wall.' },
      ...told(c, ''),
      ...(trade ? [{ if: [THEIRS], look: trade.look }, { if: [H('grown')], look: t.theirsGrown }, { if: [THEIRS, { flag: `back.${outside}.pane` }], look: t.theirsPane }] : []),
    ],
    scene: {
      kind: 'indoor', walkTop: 104, ambient: 0.42,
      layers: [{ t: 'interior', floor: FL, wall: stone ? 'stone' : 'log' }, ...(stone ? [] : [{ t: 'earthfloor', floor: FL }]), { t: 'thatchroof', y: 20 }],
      props: [...ends('', stone ? 'stone' : undefined), { t: 'doorway', x: DOOR_X, y: FL }, { t: 'threshold', x: DOOR_X, y: FL + 5, w: 22 }, { t: 'plankchest', x: 209, y: FL + 14 }].map((p) => at(p as PropDef)),
      when: drawnFor(outside, when),
      lights: [{ x: fx(112), y: 74, r: 22, i: 0.35, kind: 'glow' }],
    },
    doors: [
      { x0: door - 8, y0: FL + 9, x1: door + 8, y1: FL + 11, to: outside, x: out[0], y: out[1], dir: 'down', out: true },
      back,
      shop,
    ],
    things,
    ...(folk.length ? { npcs: folk } : {}),
    rules,
  };
}

/** What a house nobody has named is called under the picture: the place it is at. */
const roomNamed = (c: Content, X: number, Y: number): string => roomOf(c, wildId(X, Y))?.name ?? c.frontier!.home!.name;

const mirrored = (p: PropDef, flip: boolean): PropDef =>
  flip ? { ...p, x: 320 - p.x - (p.t === 'woodpile' ? 34 : 0), ...(p.x1 !== undefined ? { x1: 320 - p.x1 } : {}), ...(/^end/.test(p.t) ? { lit: -p.lit! } : {}), ...(p.t === 'drift' ? { v: p.v === 'left' ? undefined : 'left' } : {}) } : p;

/** The same conditions, asked of this house wherever the player is: its picture may be made ready before they come in (see src/ahead.ts). */
function ofHouse(wild: string, conds: Cond[]): Cond[] {
  const of = (c: Cond): Cond => ('house' in c ? { of: wild, ...c } : 'not' in c ? { not: of(c.not) } : 'any' in c ? { any: c.any.map(of) } : c);
  return conds.map(of);
}
const drawnFor = (wild: string, when: NonNullable<RoomDef['scene']['when']>): NonNullable<RoomDef['scene']['when']> => when.map((w) => ({ ...w, if: ofHouse(wild, w.if) }));

/** Is this how the house is now? */
const setTo = (u: HouseUp): Cond => (typeof u.set[1] === 'number' ? H(u.set[0], { min: u.set[1] }) : u.set[1] === true ? H(u.set[0]) : { house: u.set[0], is: u.set[1] });

/** What is put up in a room, as LOOK tells of it: where it was first put, or wherever it has been moved to. */
const told = (c: Content, part: string): { if: Cond[]; look: string }[] =>
  inside(c).fixtures.flatMap((f) => {
    const first = part ? [] : [{ if: [moves(f) ? H(`has.${f.item}`, { is: true }) : H(`has.${f.item}`)], look: f.look }];
    if (!moves(f)) return first;
    const name = c.items[f.item]?.name ?? '';
    const spots = inside(c).spots.filter((s) => (s.part ?? '') === part && (s.on === 'wall') === isWall(f));
    return [...first, ...spots.map((s) => ({ if: [H(`has.${f.item}`, { is: s.id })], look: `${/^[aeiou]/.test(name) ? 'An' : 'A'} ${name} ${isWall(f) ? 'hangs' : 'lies'} ${at_(s)}.` }))];
  });
/** Where a spot is, said in the room it is in. */
const at_ = (s: HouseSpot): string => s.label.replace(/^in the \w+, /, '');

/** A bedroom, or a workshop, built on to the room with the hearth. */
function builtOn(c: Content, X: number, Y: number, part: 'back' | 'shop', flip: boolean): RoomDef {
  const h = inside(c);
  const t = h.text;
  const fx = (x: number): number => (flip ? 320 - x : x);
  const at = (p: PropDef): PropDef => mirrored(p, flip);
  const back = part === 'back';
  const door = through(homeId(X, Y), part, true, flip);
  const [x, side] = [WAYS[part].from, -WAYS[part].side];
  const pane = back ? 150 : 198;
  const things: ThingDef[] = [
    { id: 'door', nouns: ['door', 'hearth'], x: fx(x + side * 14), y: 116, reach: 400, look: t.mainDoor },
    { id: 'window', nouns: ['window'], x: fx(pane), y: 60, reach: 400, look: t.window },
    { id: 'roof', nouns: ['roof'], x: 160, y: 20, reach: 400, look: t.roof },
    ...(back
      ? [
          { id: 'bed', nouns: ['bed'], x: fx(126), y: 120, reach: 50, try: ['sleep'], look: t.backBed },
          { id: 'chest', nouns: ['chest'], x: fx(196), y: FL + 20, reach: 34, store: true, try: ['open chest'], look: t.backChest },
          { id: 'cloaks', nouns: ['pegs'], x: fx(190), y: FL + 10, reach: 400, look: t.cloaksLeft },
        ]
      : [
          { id: 'bench', nouns: ['bench', 'table', 'making'], x: fx(140), y: 112, reach: 60, try: ['make something'], look: t.shopBench },
          { id: 'woodstack', nouns: ['woodpile'], x: fx(204), y: FL + 14, reach: 400, look: t.shopNoWood, lookWhen: [{ if: [H('wood', { min: 1 })], look: t.shopWood }] },
        ]),
  ];
  const wood = (n: number, x: number, y: number, seed: number) => ({ if: [H('wood', { min: n })], props: [at({ t: 'woodpile', x, y, seed, v: 'dry' })] });
  return {
    id: homeId(X, Y, part),
    name: roomNamed(c, X, Y),
    music: 'hearth',
    look: back ? t.backLook : t.shopLook,
    lookParts: [{ if: [LIT], look: t.backLit }, { if: [COLD], look: t.backCold }, ...told(c, part)],
    itemActs: bag(c, h, false),
    scene: {
      kind: 'indoor', walkTop: 104, ambient: back ? 0.46 : 0.5,
      layers: [{ t: 'interior', floor: FL, wall: 'log' }, { t: 'boards', from: 24, floor: FL }, ...(back ? [] : [{ t: 'earthfloor', floor: FL }]), { t: 'thatchroof', y: 20 }],
      props: [
        ...[...ends(part), ...cover(part), way(x, side)].map(at),
        ...(back
          ? [at({ t: 'plankchest', x: 196, y: FL + 12 }), at({ t: 'bed', x: 126, y: 120, ramp: 'blue' }), at({ t: 'pegs', x: 190, y: 46, w: 28, v: 'two' }), at({ t: 'rug', x: 148, y: 142, w: 28, h: 7 })]
          : [at({ t: 'workbench', x: 140, y: FL + 8, w: 84 }), at({ t: 'stool', x: 150, y: 128 })]),
      ],
      when: drawnFor(wildId(X, Y), [
        { if: [{ night: false }], props: [at({ t: 'hutwindow', x: pane, y: 60, w: 20, h: 22 })], lights: [{ x: fx(pane), y: 112, r: 80, i: 0.5, kind: 'glow' }] },
        { if: [{ night: true }], props: [at({ t: 'hutwindow', x: pane, y: 60, w: 20, h: 22, v: 'night' })] },
        { if: [LIT], props: [at(way(x, side, 'lit'))], lights: [{ x: fx(x + side * 12), y: 112, r: 96, i: 1, kind: 'warm' }] },
        ...(back ? [] : [wood(1, 186, FL + 9, 3), wood(4, 194, FL + 18, 5), wood(7, 202, FL + 27, 7)]),
      ]),
      lights: [{ x: fx(back ? 130 : 140), y: 92, r: 84, i: 0.55, kind: 'warm' }],
    },
    doors: [{ ...door, out: true }],
    things,
    rules: [...household(c, [], []), ...works(c, h), { on: ['leave', 'enter door', 'open door', 'enter hearth'], do: [{ goto: door.to, x: door.x, y: door.y, dir: door.dir }] }],
  };
}

/** What the fire, the wood and the bed answer to, wherever in the house one is. */
function household(c: Content, theirs: Rule[], foods: string[]): Rule[] {
  const t = inside(c).text;
  const go = (arg: string): Rule['do'] => [{ run: 'house', arg }];
  return [
    { on: LIGHTS, do: go('fire') },
    { on: ['douse hearth', 'douse'], if: [THEIRS], do: [{ say: t.douseTheirs }] },
    { on: ['douse hearth', 'douse'], if: [LIT, not({ settle: 'lit' })], do: go('douse') },
    // Wood, stacked by the hearth, and taken back.
    { on: ['drop woodpile', 'store woodpile', 'drop woodpile hearth', 'use woodpile woodpile', 'drop woodpile woodpile'], if: [{ has: fuelOf(c) }, not(THEIRS)], do: go('stack') },
    { on: ['take woodpile'], if: [H('wood', { min: 1 }), not(THEIRS), { fits: fuelOf(c) }], do: go('unstack') },
    { on: ['take woodpile'], if: [not(THEIRS), not(H('wood', { min: 1 }))], do: [{ say: t.stackNone }] },
    ...theirs,
    // Food put by for whoever will come is hung out under the eaves, from in here as well.
    ...(foods.length ? [{ on: ['hang food', 'hang food *', 'store food', ...foods.flatMap((n) => [`hang ${n}`, `hang ${n} *`, `store ${n}`])], if: [{ settle: 'want' }], do: [{ run: 'settle', arg: 'food' }] } as Rule] : []),
    { on: ['wait person', 'wait'], if: [{ settle: 'due' }], do: [{ run: 'settle', arg: 'wait' }] },
    // A night in the bed.
    { on: ['sleep', 'sleep *', 'use bed', 'enter bed', 'wait', 'wait *'], do: go('sleep') },
    { on: ['sit', 'sit *', 'warm', 'warm *'], if: [LIT], do: go('sit') },
    { on: ['sit', 'sit *'], do: [{ say: t.sitCold }] },
    claimRule,
    // A name for it, in the player's own words.
    { on: 'named', if: [{ flag: 'said.how', is: 'called' }, MINE], do: go('named') },
  ];
}

/** The rack in the smoke, once there is one: meat goes up on it before it goes up anywhere else, and comes down smoked. */
function rack(c: Content): Rule[] {
  const smoke = c.make?.smoke;
  if (!smoke) return [];
  const t = inside(c).text;
  const meat = Object.keys(smoke.meats).filter((id) => c.items[id]);
  const up: Cond[] = [MINE, done(smoke.work)];
  const out = c.items[smoke.into].nouns[0];
  return [
    { on: [`take ${out}`, `take ${out} rack`, 'take rack', 'open rack', 'use rack', 'unequip rack'], if: [...up, { make: 'hung' }], do: [{ run: 'smokeTake' }] },
    { on: [`hang ${out}`, `hang ${out} *`, 'hang rack', 'hang', 'use rack', 'smoke', ...(meat.length ? [`hang ${c.items[meat[0]].nouns[0]} rack`] : [])], if: up, do: [{ run: 'smokeHang' }] },
    ...meat.flatMap((id): Rule[] => {
      const n = c.items[id].nouns[0];
      return [
        { on: [`hang ${n}`, `hang ${n} *`, `smoke ${n}`, `smoke ${n} *`, `use ${n} rack`, `drop ${n} rack`, `use ${n} hearth`], if: [...up, { has: id }], do: [{ run: 'smokeHang', arg: id }] },
        { on: [`take ${n}`, `take ${n} rack`], if: [...up, { make: 'hung' }], do: [{ run: 'smokeTake' }] },
        { on: [`smoke ${n}`, `smoke ${n} *`, `hang ${n} rack`, `use ${n} rack`], if: [{ has: id }], do: [{ say: t.rackWant }] },
      ];
    }),
    { on: ['smoke', 'smoke *'], do: [{ say: t.rackWant }] },
  ];
}

/** Things put up about the place, and taken down again; and the work done to it. */
function works(c: Content, h: HouseDef): Rule[] {
  const t = h.text;
  const fuel = fuelOf(c);
  const rules: Rule[] = [];
  for (const f of h.fixtures) {
    const item = c.items[f.item];
    if (!item) continue;
    const n = item.nouns[0];
    const up = H(`has.${f.item}`);
    const put = [`use ${n}`, ...PLACES.flatMap((w) => [`use ${n} ${w}`, `drop ${n} ${w}`]), `hang ${n}`, `hang ${n} *`, ...(f.on ?? [])];
    rules.push(
      // Up on the wall, the pegs, the floor, by the bed or the hearth: anywhere but into the chest, which is the chest's.
      { on: put, if: [{ has: f.item }, not(up), MINE], do: [{ run: 'house', arg: `put:${f.item}` }] },
      { on: put.filter((x) => x.startsWith('hang ')), if: [{ has: f.item }, ...NOBODYS, not({ settle: 'want' })], do: [{ say: t.workFirst }] },
      { on: [`hang ${n}`, `hang ${n} *`], if: [up, MINE], do: [{ say: t.already }] },
      { on: [`take ${n}`, `unequip ${n}`], if: [up, MINE], do: [{ run: 'house', arg: `down:${f.item}` }] },
    );
  }
  for (const w of h.works) {
    const mayDo = w.id === 'sweep' || w.id === 'stool' ? [] : [MINE];
    // (A hut wanted for somebody has its roof mended as the rest of it is: see settle.ts.)
    if (w.id === 'roof') rules.push({ on: w.on, if: [{ settle: 'want' }], do: [{ run: 'settle', arg: 'roof' }] });
    rules.push({ on: w.on, if: [THEIRS], do: [{ say: t.workTheirs }] });
    if (mayDo.length) rules.push({ on: w.on, if: NOBODYS, do: [{ say: w.id === 'roof' ? t.roofFirst : t.workFirst }] });
    // Work that takes the stuff of several things is a thing made, like any other.
    if (c.make?.recipes.some((r) => r.work && r.id === w.id)) {
      rules.push({ on: w.on, do: [{ run: 'make', arg: w.id }] });
      continue;
    }
    rules.push(
      { on: w.on, if: [done(w.id)], do: [{ say: t.workDone }] },
      ...(w.needs ? [{ on: w.on, if: [not({ has: w.needs })], do: [{ say: w.want ?? t.workWant }] } as Rule] : []),
      // What it uses comes out of the pack, or, if it is wood, off the stack by the hearth.
      ...(w.uses ? [{ on: w.on, if: [not({ has: w.uses }), ...(w.uses === fuel ? [not(H('wood', { min: 1 }))] : [])], do: [{ say: w.want ?? t.workWant }] } as Rule] : []),
      { on: w.on, do: [{ run: 'house', arg: `did:${w.id}${w.uses ? `:${w.uses}` : ''}` }, { sound: 'take' }, { say: w.done ?? '' }] },
    );
  }
  return rules;
}

/** From the bag: put something up, or stack wood by the hearth. */
function bag(c: Content, h: HouseDef, hearth: boolean): NonNullable<RoomDef['itemActs']> {
  const smoke = c.make?.smoke;
  const fuel = fuelOf(c);
  return [
    ...h.fixtures.flatMap((f) => (c.items[f.item] ? [{ item: f.item, label: f.label ?? 'Hang it up', line: `hang ${c.items[f.item].nouns[0]}`, if: [MINE, not(H(`has.${f.item}`)), ...(hearth && smoke?.meats[f.item] ? [not(done(smoke.work))] : [])] }] : [])),
    ...(hearth ? Object.keys(smoke?.meats ?? {}).flatMap((id) => (c.items[id] ? [{ item: id, label: 'Hang it in the smoke', line: `hang ${c.items[id].nouns[0]}`, if: [MINE, done(smoke!.work)] }] : [])) : []),
    ...(c.items[fuel] ? [{ item: fuel, label: 'Stack it by the hearth', line: `stack ${c.items[fuel].nouns[0]}`, if: [not(THEIRS)] }] : []),
  ];
}

// ---------------------------------------------------------------------------------------------
// Where things are put up

const isWall = (f: HomeFixture): boolean => /^(?:shield|arms)/.test(f.props[0].t);
const isFloor = (f: HomeFixture): boolean => ['bearskin', 'pelts'].includes(f.props[0].t);
/** What of the things put up can be moved. */
const moves = (f: HomeFixture): boolean => isWall(f) || isFloor(f);

const get = (sim: Sim, wild: string, what: string) => houseFlag(sim.state.flags, wild, what);
const set = (sim: Sim, wild: string, what: string, to: string | number | boolean): void => void (sim.state.flags[houseKey(sim.state.flags, wild, what)] = to);

/** The spot a thing put up is at, or null where it was first put. */
const spotOf = (h: HouseDef, v: unknown): HouseSpot | null => h.spots.find((s) => s.id === v) ?? null;
/** Where it is drawn, as a room and the middle of it. */
function whereIs(h: HouseDef, f: HomeFixture, v: unknown): { part: string; x: number; y: number } {
  const s = spotOf(h, v);
  return s ? { part: s.part ?? '', x: s.x, y: s.y } : { part: '', x: f.props[0].x, y: f.props[0].y + (/^arms/.test(f.props[0].t) ? 10 : 0) };
}
/** Its picture there. */
function drawnAt(h: HouseDef, f: HomeFixture, v: unknown): PropDef[] {
  const s = spotOf(h, v);
  if (!s) return f.props;
  const drop: Record<string, number> = { spear: 0, hatchet: 7, bow: 12 };
  return f.props.map((p) => ({ ...p, t: `${p.t.replace(/_end$/, '')}${s.end ? '_end' : ''}`, x: s.x, y: s.y - (/^arms/.test(p.t) ? drop[p.v ?? ''] ?? 11 : 0) }));
}

/** The spots a thing could go to now: of its kind, there, and with nothing at them. */
function free(sim: Sim, wild: string, f: HomeFixture): HouseSpot[] {
  const h = inside(sim.content);
  const others = h.fixtures.filter((o) => o !== f && moves(o) && isWall(o) === isWall(f) && get(sim, wild, `has.${o.item}`)).map((o) => whereIs(h, o, get(sim, wild, `has.${o.item}`)));
  const now = whereIs(h, f, get(sim, wild, `has.${f.item}`));
  return h.spots.filter((s) => s.on === (isWall(f) ? 'wall' : 'floor') && all(sim, s.if) && !others.some((o) => o.part === (s.part ?? '') && Math.abs(o.x - s.x) < 18 && Math.abs(o.y - s.y) < 26) && !(get(sim, wild, `has.${f.item}`) && now.part === (s.part ?? '') && Math.abs(now.x - s.x) < 10 && Math.abs(now.y - s.y) < 20));
}

/** Whether a thing can be where it is first put, as the house is now. */
function openWall(sim: Sim, wild: string, f: HomeFixture): boolean {
  const h = inside(sim.content);
  const s = isWall(f) && h.spots.find((q) => q.on === 'wall' && near({ part: q.part ?? '', x: q.x, y: q.y }, whereIs(h, f, true)));
  return !s || all(sim, s.if);
}

function put(sim: Sim, wild: string, f: HomeFixture): void {
  const h = inside(sim.content);
  const part = partOf(sim.state.room);
  const spots = moves(f) ? free(sim, wild, f) : [];
  // In a room that was built on, it goes up in there; and otherwise where it looks best, if that is to be had.
  const taken = moves(f) && h.fixtures.some((o) => o !== f && moves(o) && isWall(o) === isWall(f) && get(sim, wild, `has.${o.item}`) && spotOf(h, get(sim, wild, `has.${o.item}`)) && near(whereIs(h, o, get(sim, wild, `has.${o.item}`)), whereIs(h, f, true)));
  const s = part ? spots.find((x) => x.part === part) : openWall(sim, wild, f) && !taken ? null : spots.find((x) => !x.part) ?? spots[0];
  if (s === undefined) return sim.say(h.text.moveTaken);
  sim.lose(f.item);
  set(sim, wild, `has.${f.item}`, s ? s.id : true);
  sim.award(`home.has.${f.item}`, 1);
  sim.sound('take');
  sim.say(s ? `You ${isWall(f) ? 'hang' : 'lay'} the ${sim.content.items[f.item].name} ${(s.part ?? '') === part ? at_(s) : s.label}.` : f.put);
}
const near = (a: { part: string; x: number; y: number }, b: { part: string; x: number; y: number }): boolean => a.part === b.part && Math.abs(a.x - b.x) < 18 && Math.abs(a.y - b.y) < 26;

/** Whatever hung where a door or a shelf is now is hung somewhere else. */
function shiftUp(sim: Sim, wild: string): void {
  for (const f of inside(sim.content).fixtures) {
    const v = get(sim, wild, `has.${f.item}`);
    const s = spotOf(inside(sim.content), v);
    if (!v || !moves(f) || (s ? all(sim, s.if) : openWall(sim, wild, f))) continue;
    const to = free(sim, wild, f)[0];
    if (to) set(sim, wild, `has.${f.item}`, to.id);
    else set(sim, wild, `has.${f.item}`, false), sim.give(f.item);
  }
}

// ---------------------------------------------------------------------------------------------
// What is done in one

/** The ways a house can be done up that this one could be, as it stands. */
const could = (sim: Sim, wild: string, u: HouseUp): boolean => !isSo(sim, wild, u) && all(sim, u.if) && !(houseAt(sim.content, wild)?.stone && (u.group === 'rooms' || u.id === 'gable'));
const isSo = (sim: Sim, wild: string, u: HouseUp): boolean => {
  const v = get(sim, wild, u.set[0]);
  return typeof u.set[1] === 'number' ? Number(v ?? 0) >= u.set[1] : v === u.set[1];
};

function upRow(sim: Sim, u: MakeRecipe & { say?: string }): ChoiceRow {
  const w = sim.content.make!.words;
  const short = wanting(sim, u);
  const line = u.say ?? `make ${u.names[0]}`;
  return { label: `${u.label}${short.length ? '' : ' *'}`, title: about(sim, u), rows: [short.length ? { label: w.whereFrom, line: `where from ${short[0][0]}` } : { label: u.say ? inside(sim.content).text.go : w.goWork, line }, { label: w.notNow }] };
}

/** Everything that could be done to the house, a kind at a time. */
function menu(sim: Sim, wild: string, only?: string): void {
  const h = inside(sim.content);
  const t = h.text;
  const made: MakeRecipe[] = (sim.content.make?.recipes ?? []).filter((r) => r.work && !get(sim, wild, `done.${r.id}`));
  const rows: ChoiceRow[] = [];
  for (const g of h.groups) {
    const list = [...h.ups.filter((u) => u.group === g.id && could(sim, wild, u)), ...(g.id === 'things' ? made : [])];
    if (!list.length) continue;
    const sub = list.map((u) => upRow(sim, u));
    const some = sub.some((r) => r.label.endsWith(' *'));
    const title = `${g.title} ${some ? t.upStar : t.upWant}`;
    if (only === g.id) return void sim.emit({ t: 'choose', title, rows: sub });
    rows.push({ label: `${g.label}${some ? ' *' : ''}`, title, rows: sub });
  }
  if (h.fixtures.some((f) => moves(f) && get(sim, wild, `has.${f.item}`))) rows.push({ label: t.moveLabel, line: 'move something' });
  if (get(sim, wild, 'shelf')) rows.push({ label: t.shelfLabel, line: 'put something on the shelf' });
  rows.push({ label: t.nameLabel, line: 'name the house' });
  sim.emit({ t: 'choose', title: rows.some((r) => r.label.endsWith(' *')) ? `${t.upTitle} ${t.upStar}` : t.upTitle, rows });
}

/** Do one of them, if there is what it takes. */
function doUp(sim: Sim, wild: string, u: HouseUp): void {
  const m = sim.content.make!;
  const t = inside(sim.content).text;
  if (isSo(sim, wild, u)) return sim.say(t.upDone);
  if (u.not && !all(sim, u.if)) return sim.say(u.not);
  if (!could(sim, wild, u)) return sim.say(t.workWant);
  if (sim.rs.actors.some((a) => threat(sim, a))) return sim.say(m.words.busy);
  const short = wanting(sim, u);
  if (short.length) {
    const from = short.map(([id]) => m.words.from[id]).filter(Boolean)[0] ?? '';
    return sim.say(`It takes ${stuffOf(sim, u)}. ${m.words.want.replace('%s', listed(short.map(([id, n]) => sim.named(id, n))))}${from ? ` ${from}` : ''}`);
  }
  for (const [id, n] of Object.entries(takes(sim, u))) spend(sim, id, n);
  smokeSettle(sim);
  sim.passTime(m.time * (u.long ?? 1));
  // (The fire is kept in, by whoever is working beside it.)
  if (Number(get(sim, wild, 'burns') ?? 0) > sim.state.tick - m.time * (u.long ?? 1)) set(sim, wild, 'burns', Math.max(Number(get(sim, wild, 'burns')), sim.state.tick + 200));
  set(sim, wild, u.set[0], u.set[1]);
  shiftUp(sim, wild);
  gainSkill(sim, 'craft', u.group === 'rooms' ? 24 : 12);
  sim.award(`home.up.${u.id.split('.')[0]}`, u.group === 'rooms' ? 4 : 2);
  sim.sound(u.group === 'rooms' ? 'quest' : 'take');
  sim.say(u.done);
}

/** Light the fire, or feed it if it is burning. `by`: 'flame', by the spell. */
function fire(sim: Sim, wild: string, by?: string): void {
  const c = sim.content;
  const h = c.frontier!.home!;
  const t = h.inside!.text;
  const f = sim.state.flags;
  const p = sim.p;
  if (test(sim, { house: 'theirs', of: wild })) return sim.say(t.fireLived);
  // A fire in a house that is wanted for somebody is lit to be seen by them.
  if (test(sim, { settle: 'want' }) && f[`back.${wild}.roof`]) return settleDo(sim, 'fire', by === 'flame' ? 'flame' : undefined);
  if (!owned(f, wild) && f[`back.${wild}.lit`]) return sim.say(t.hearthLit);
  const fuel = fuelOf(c);
  const stack = Number(get(sim, wild, 'wood') ?? 0);
  const carried = p.inv[fuel] ?? 0;
  const burns = Number(get(sim, wild, 'burns') ?? 0);
  const take = (): void => (carried ? void sim.lose(fuel) : set(sim, wild, 'wood', stack - 1));
  // With a hide over the door, the same wood lasts longer.
  const longer = c.make?.home.longer;
  const lasts = Math.round(h.burns * (longer && get(sim, wild, `done.${longer}`) ? 1.5 : 1));
  smokeSettle(sim);
  if (burns > sim.state.tick) {
    if (!carried && !stack) return sim.say(t.feedNone);
    take();
    // Fed, it burns a while longer: no more than three armfuls ahead, or it smothers.
    set(sim, wild, 'burns', Math.min(burns + lasts, sim.state.tick + lasts * 3));
    return sim.say(t.feed);
  }
  if (!carried && !stack) return sim.say(t.lightNoWood);
  let how = by === 'flame' ? 'spell' : p.inv.flint ? 'flint' : p.inv.torch ? 'torch' : p.spells.includes('flame') ? 'spell' : '';
  if (how === 'spell') {
    const cost = c.spells.flame?.cost ?? 6;
    if (p.mp < cost) return sim.say(t.lightTired);
    p.mp -= cost;
  }
  if (!how) return sim.say(t.lightNoSpark);
  if (how === 'torch') sim.lose('torch');
  take();
  set(sim, wild, 'burns', sim.state.tick + lasts);
  warm(sim, 20);
  if (owned(f, wild)) sim.award('home.fire', 3);
  sim.sound('take');
  sim.say(how === 'spell' ? t.lightSpell : how === 'torch' ? t.lightTorch : t.light);
}

/** A night in the bed: warm, if the fire is in. */
function sleep(sim: Sim, wild: string): void {
  const c = sim.content;
  const t = inside(c).text;
  const f = sim.state.flags;
  const own = owned(f, wild);
  if (sim.rs.actors.some((a) => threat(sim, a))) return sim.say('Not with that about.');
  if (!own && f[`back.${wild}.lit`]) return settleSleep(sim);
  if (!houseLit(sim, wild)) return sim.say(t.sleepCold);
  smokeSettle(sim);
  if (nightAt(sim, wild)) return;
  run(sim, [{ run: 'pass', arg: 'dawn' }, { run: 'rest' }]);
  warm(sim, 100);
  // Banked for the night, it is down to embers by morning, but in.
  set(sim, wild, 'burns', Math.max(Number(get(sim, wild, 'burns') ?? 0), sim.state.tick + 600));
  // Slept under furs, a body wakes readier than it lay down, and learns the quicker for it; and in a room with no draught, for longer.
  const back = partOf(sim.state.room) === 'back';
  const under = c.make?.home.rested;
  const furs = !back && !!under && !!get(sim, wild, `done.${under}`);
  if (furs || back) f.rested = sim.state.tick + Math.round(DAY_LENGTH * (back ? 1 : 0.75));
  if (own) sim.award('home.slept', 3);
  const night = back ? t.sleepBack : !own ? t.sleepRough : test(sim, { house: 'roof', of: wild }) ? t.sleep : t.sleepDraught;
  const came = morningAt(sim, wild);
  if (came) sim.note(came);
  sim.say(night + (back ? ` ${t.sleepBest}` : furs ? ` ${c.make!.words.rested}` : ''));
}

/** What a thing small enough to stand on a shelf is: not something worn, or in the hand, or made to be used up by the armful. */
const small = (sim: Sim, id: string): boolean => {
  const it = sim.content.items[id];
  return !!it && !it.keep && !it.follows && id !== fuelOf(sim.content) && (it.weight ?? 0) <= 3 && !['weapon', 'shield', 'bow', 'armor', 'wrap', 'gear', 'arrows'].includes(it.kind) && !sim.onPerson(id) && !['pane', 'nails', 'cloth'].includes(id);
};
const shelved = (sim: Sim, wild: string): (string | null)[] => SHELF.places.map((_, k) => { const v = get(sim, wild, `shelf.${k}`); return typeof v === 'string' && sim.content.items[v] ? v : null; });

function shelve(sim: Sim, wild: string, id: string | null): void {
  const t = inside(sim.content).text;
  if (!get(sim, wild, 'shelf')) return sim.say(t.shelfNone);
  const k = shelved(sim, wild).indexOf(null);
  if (k < 0) return sim.say(t.shelfFull);
  if (id === null) {
    const list = Object.keys(sim.p.inv).filter((x) => sim.p.inv[x] > 0 && small(sim, x));
    if (!list.length) return sim.say(t.shelfNothing);
    return sim.emit({ t: 'choose', title: t.shelfTitle, rows: [...list.map((x) => ({ label: cap(sim.content.items[x].name), line: `put ${sim.content.items[x].name} on the shelf` })), ...(shelved(sim, wild).some(Boolean) ? [{ label: t.shelfOff, line: 'take something off the shelf' }] : [])] });
  }
  if (!small(sim, id)) return sim.say(t.shelfBig);
  sim.lose(id);
  set(sim, wild, `shelf.${k}`, id);
  sim.award('home.shelf', 1);
  sim.sound('take');
  sim.say(t.shelfPut.replace('the %s', sim.named(id, 1, true)));
}

function unshelve(sim: Sim, wild: string, id: string | null): void {
  const t = inside(sim.content).text;
  const on = shelved(sim, wild);
  const list = on.filter((x): x is string => !!x);
  if (!list.length) return sim.say(t.shelfEmpty);
  if (id === null && list.length > 1) return sim.emit({ t: 'choose', title: t.shelfOffTitle, rows: list.map((x) => ({ label: cap(sim.content.items[x].name), line: `take ${sim.content.items[x].name} off the shelf` })) });
  const what = id ?? list[0];
  if (!sim.fits(what)) return full(sim, what);
  set(sim, wild, `shelf.${on.indexOf(what)}`, false);
  sim.give(what);
  sim.sound('take');
  sim.say(t.shelfTake.replace('the %s', sim.named(what, 1, true)));
}
const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);

/** Everything the rules of a house ask to have done. */
function act(sim: Sim, what: string, arg: string | undefined): void {
  if (what === 'menu') return void (line(sim, 'do up the house') || sim.say(inside(sim.content).text.upWhere));
  const wild = yardOf(sim.state.room);
  if (!wild) return;
  const h = inside(sim.content);
  const t = h.text;
  const f = sim.state.flags;
  const fuel = fuelOf(sim.content);
  const wood = Number(get(sim, wild, 'wood') ?? 0);
  const item = h.fixtures.find((x) => x.item === arg);
  if (what === 'fire') return fire(sim, wild, arg);
  if (what === 'sleep') return sleep(sim, wild);
  if (what === 'set') return set(sim, wild, arg!, true);
  if (what === 'put' && item) return put(sim, wild, item);
  if (what === 'down' && item) {
    if (!sim.fits(item.item)) return full(sim, item.item);
    set(sim, wild, `has.${item.item}`, false);
    sim.give(item.item);
    sim.sound('take');
    return sim.say(t.takeDown.replace('%s', sim.content.items[item.item].name));
  }
  if (what === 'did') {
    const [work, uses] = arg!.split(':');
    if (uses) spend(sim, uses, 1);
    set(sim, wild, `done.${work}`, true);
    return sim.award(`home.done.${work}`, 2);
  }
  if (what === 'douse') {
    smokeSettle(sim);
    set(sim, wild, 'burns', 0);
    return sim.say(t.douse);
  }
  if (what === 'stack') {
    // For somebody who is wanted here, it is put by outside, where the rest of it is.
    if (test(sim, { settle: 'want' }) && f[`back.${wild}.roof`]) return settleDo(sim, 'wood');
    const n = sim.p.inv[fuel] ?? 0;
    sim.lose(fuel, n);
    set(sim, wild, 'wood', wood + n);
    sim.sound('take');
    return sim.say(n > 1 ? t.stackPutMany.replace('%s', String(n)) : t.stackPut);
  }
  if (what === 'unstack') {
    set(sim, wild, 'wood', wood - 1);
    sim.give(fuel);
    sim.sound('take');
    return sim.say(t.stackTake);
  }
  if (what === 'sit') {
    f['hero.pose'] = 'sit';
    if (owned(f, wild)) return sim.say(t.sit);
    run(sim, [{ run: 'pass', arg: 300 }, { warm: 100 }]);
    return sim.say(f[`back.${wild}.come`] ? t.fireTheirs : t.fireWarm);
  }
  // Come in from the cold by somebody asking to be warm, out in the yard.
  if (what === 'warmed') return sim.say(f[`back.${wild}.come`] ? t.fireTheirs : t.fireWarm);
  if (what === 'named') {
    const name = String(f['said.name'] ?? '');
    if (!name) return;
    set(sim, wild, 'name', name);
    return sim.say(t.named.replace('%s', name));
  }
}

// ---------------------------------------------------------------------------------------------
// Typed

const plain = (s: string): string => s.toLowerCase().replace(/-/g, ' ').replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
const LEAD = /^(?:(?:up|in|a|an|the|some|my|another|new|good|pair of|out of wood)\s+)+/;
const DOES = /^(?:make|build|put up|put in|put|hang up|hang|lay|carve|add|construct|set up|set|sew|weave|cut|build on|knock together|start|finish)\s+(.+)$/;
/** Said of the walls and the floor by what is done to them. */
const DONE_TO: [RegExp, string][] = [
  [/^(?:board|panel|line|plank)(?: up| over)? (?:the |my )?walls?$|^(?:put|nail|hang|fix)(?: up)? (?:some )?(?:boards|planks|panels) (?:on|over|to) (?:the |my )?walls?$/, 'walls.boards'],
  [/^(?:board|plank)(?: up| over)? (?:the |my )?floor$|^lay (?:the |a |my )?floor$|^(?:put|lay|nail)(?: down)? boards on (?:the |my )?floor$/, 'floor.boards'],
  [/^(?:strew|spread|cover) (?:the |my )?floor(?: with (?:spruce |green )?(?:twigs|branches))?$|^(?:strew|spread|put|lay|scatter)(?: down)? (?:some |the )?(?:spruce |green )?(?:twigs|branches)(?: (?:on|over) (?:the |my )?floor)?$/, 'floor.twigs'],
  [/^(?:put|set|fix|hang|stand) (?:the |a |my )?(?:pane(?: of glass)?|glass|lamp)(?: (?:in|into|by) (?:the |my )?(?:wall|window|house|hut))?$/, 'pane'],
  [/^(?:carve|cut|write|paint|put) (?:the |my |its |a )?name (?:over|above|on|by) (?:the |my )?door$/, 'board'],
];

function upNamed(sim: Sim, wild: string | null, l: string): HouseUp | null {
  const h = inside(sim.content);
  const best = (list: HouseUp[]): HouseUp | null => (wild && list.find((u) => could(sim, wild, u))) || list[list.length - 1] || null;
  const of = DONE_TO.find(([re]) => re.test(l))?.[1];
  if (of) return h.ups.find((u) => u.id === of)!;
  const said = h.ups.filter((u) => plain(u.say) === l);
  if (said.length) return best(said);
  const cloth = /^(?:hang|put)(?: up)? (?:the |some |my |a )?(?:(red|blue|green) )?(?:wool(?:len)? )?(?:cloth|wool|hangings?)(?: (?:on|round|over|up on) (?:the |my )?walls?)?$/.exec(l);
  const hue = cloth?.[1] ?? /^(?:paint|dye|colou?r|hang|cover|drape|do|make) (?:the |my )?walls? (?:(?:in|with) )?(?:the |some |my )?(red|blue|green)(?: (?:wool |woollen )?(?:cloth|wool|hangings?))?$/.exec(l)?.[1];
  if (hue) return h.ups.find((u) => u.id === `walls.${hue}`)!;
  if (cloth) return null;
  const what = DOES.exec(l)?.[1].replace(LEAD, '').replace(/\s+(?:(?:on to|onto|for|in|on|to|inside|at) (?:the |my )?(?:house|hut|home|walls?|floor|bed|place|room|ground)|here|please|now)$/, '');
  const named = what ? h.ups.filter((u) => u.names.includes(what)) : [];
  return best(named);
}

/** A line about a house of the player's own: true if it was one, and is answered. */
function line(sim: Sim, typed: string): boolean {
  const f = sim.state.flags;
  const l = plain(typed);
  const within = yardOf(sim.state.room);
  const h = inside(sim.content);
  const t = h.text;
  const own = houseIn(sim);
  if (/^(?:do up|decorate|furnish|improve|customi[sz]e|fix up|change|redecorate|work on|extend|expand|add to|build on to|build onto) (?:the |my |this )?(?:house|hut|home|place|room|cabin)$|^(?:furnish|decorate|do it up|do the (?:house|hut|place) up)$/.test(l)) {
    if (own) return menu(sim, own), true;
    if (within) return sim.say(f[`back.${within}.come`] ? t.workTheirs : t.workFirst), true;
    return houses(f).length ? (sim.say(t.upWhere), true) : false;
  }
  if (within) {
    if (/^(?:enter|go in|go inside|come in|step in|step inside|walk in|get in|get inside|go indoors)(?:to)?(?: (?:the |my |this |their )?(?:house|hut|home|place|cabin))?$/.test(l)) return sim.say(t.inAlready), true;
    // (What it is that wants mending in it is said by the place; and by whoever lives in one, that it is theirs.)
    if (/^(?:fix|repair|mend|restore|renovate|rebuild) (?:the |my |this |up the )?(?:house|hut|home|place|cabin)$/.test(l)) {
      if (own) return menu(sim, own), true;
      if (f[`back.${within}.come`]) return sim.say(t.workTheirs), true;
      return test(sim, { settle: 'want' }) ? needs(sim) : sim.say(t.workFirst), true;
    }
    if (!own && /^(?:fix|repair|mend|patch|thatch|cover) (?:the |my |this )?(?:roof|hole|thatch)$/.test(l)) {
      const said = f[`back.${within}.come`] ? t.workTheirs : f[`back.${within}.roof`] ? t.workDone : test(sim, { settle: 'want' }) ? '' : t.roofFirst;
      if (said) return sim.say(said), true;
    }
  }
  if (!own) {
    // Work on a house from its yard is done inside it; and in one that is nobody's, it is somebody's first.
    const u = houses(f).length || within ? upNamed(sim, null, l) : null;
    if (!u || (within && test(sim, { settle: 'want' }) && u.group === 'rooms' && u.names[0] !== 'bedroom')) return false;
    // (Glass for the window of somebody else's is theirs to be given: see settle.ts.)
    if (within) return f[`back.${within}.come`] ? u.id !== 'pane' && (sim.say(t.workTheirs), true) : (sim.say(t.workFirst), true);
    const yard = sim.state.room;
    if (owned(f, yard)) return goInside(sim, yard), doUp(sim, yard, upNamed(sim, yard, l)!), true;
    // (A line that is about something else out here is left for it: a bench at the inn, a name for somebody.)
    return u.group === 'rooms' || u.id === 'rug' || u.id === 'shelf' ? (sim.say(t.upWhere), true) : false;
  }
  const side = /^(?:do up|decorate|improve|change|redecorate|work on|paint|dye|colou?r|cover|do) (?:the |my )?(wall|floor|outside)s?(?: up)?$/.exec(l)?.[1];
  if (side) return menu(sim, own, side === 'wall' ? 'walls' : side), true;
  if (/^(?:name|call) (?:the |my |this )?(?:house|hut|home|place|it)$|^give (?:it|the (?:house|hut|place)) a name$/.test(l)) return sim.say(t.nameHow), true;
  // From one room of it to another.
  const to = /^(?:go|walk|head|enter|go back|get|step|return)(?: (?:in|on|out|over|through|back))*(?: ?(?:to|into))? (?:the |my )?(hearth|fire|hearth room|main room|hall|bedroom|bed room|workshop|lean to|workroom)$/.exec(l)?.[1];
  if (to) {
    const part: HousePart = /^(?:bed)/.test(to) ? 'back' : /^(?:work|lean)/.test(to) ? 'shop' : '';
    if (part === partOf(sim.state.room)) return false;
    if (part && Number(get(sim, own, part) ?? 0) < 2) return sim.say(part === 'back' ? t.noBack : t.noShop), true;
    // (From one end of the house to the other is by way of the hearth.)
    const [X, Y] = parseHome(sim.state.room)!;
    const d = through(homeId(X, Y, part), part || (partOf(sim.state.room) as 'back' | 'shop'), !part, flipped(sim.content, X, Y));
    sim.enterRoom(d.to, d.x, d.y, d.dir);
    return true;
  }
  // The shelf.
  if (/^(?:put|set|stand|display|show) (?:something|things|a thing) on (?:the |my )?shelf$|^use (?:the |my )?shelf$/.test(l)) return shelve(sim, own, null), true;
  const on = /^(?:put|set|stand|place|display|show|keep|leave|store) (.+?) (?:on|onto|up on) (?:the |my |a )?shelf$/.exec(l);
  if (on) {
    const id = Object.keys(sim.p.inv).find((x) => plain(sim.content.items[x].name) === on[1].replace(LEAD, '')) ?? carried(sim, on[1]);
    if (!id) return sim.say(get(sim, own, 'shelf') ? sim.text('notCarried') : t.shelfNone), true;
    return shelve(sim, own, id), true;
  }
  if (/^(?:look at|look|examine|x|inspect|check) (?:the |my )?shelf$/.test(l) && get(sim, own, 'shelf') && !partOf(sim.state.room)) {
    const list = shelved(sim, own).filter((x): x is string => !!x);
    return sim.say(list.length ? t.shelfHolds.replace('%s', listed(list.map((x) => sim.named(x, 1)))) : t.shelfEmpty), true;
  }
  const off = /^(?:take|get|remove|pick up|fetch) (.+?)(?: down)?(?: (?:off|from) (?:the |my )?shelf)?$/.exec(l);
  if (off && !partOf(sim.state.room)) {
    const nouns = sim.parser.nounsIn(off[1]);
    const said = / shelf$/.test(l);
    if (said && /^(?:something|a thing|it|things)$/.test(off[1])) return unshelve(sim, own, null), true;
    const id = shelved(sim, own).find((x) => x && (plain(sim.content.items[x].name) === off[1].replace(LEAD, '') || sim.content.items[x].nouns.some((n) => nouns.includes(n))));
    // (Something of the same kind lying nearer to hand is what is meant, unless the shelf was named.)
    if (id && (said || !sim.things().some((th) => th.nouns.some((n) => nouns.includes(n))))) return unshelve(sim, own, id), true;
    if (said) return sim.say(t.shelfEmpty), true;
  }
  // Moving things about.
  const up = h.fixtures.filter((x) => moves(x) && get(sim, own, `has.${x.item}`));
  if (/^(?:move|rearrange|shift) (?:something|things|the (?:furniture|things))(?: (?:about|round|around))?$|^rearrange(?: the (?:house|room|hut))?$/.test(l)) {
    if (!up.length) return sim.say(t.moveNone), true;
    sim.emit({ t: 'choose', title: t.moveTitle, rows: up.map((x) => { const name = sim.content.items[x.item].name; return { label: cap(name), title: t.movePick.replace('%s', name), rows: free(sim, own, x).map((s) => ({ label: cap(s.label), line: `move the ${name} ${s.label}` })) }; }).filter((r) => r.rows.length) });
    return true;
  }
  const mv = /^(?:move|shift|put|hang|lay|set) (.+?) (?:to |over to )?((?:over|by|before|in|inside|on|above|beside|in front of|next to|to)\b.*)$/.exec(l);
  if (mv) {
    const nouns = sim.parser.nounsIn(mv[1]);
    const x = up.find((q) => plain(sim.content.items[q.item].name) === mv[1].replace(LEAD, '')) ?? up.find((q) => sim.content.items[q.item].nouns.some((n) => nouns.includes(n)));
    const carriedToo = !!x && (sim.p.inv[x.item] ?? 0) > 0 && !/^(?:move|shift)/.test(l);
    if (x && !carriedToo) {
      const to = plain(mv[2]).replace(/^to /, '');
      const spots = free(sim, own, x);
      const kind = h.spots.filter((q) => q.on === (isWall(x) ? 'wall' : 'floor') && all(sim, q.if));
      const bare = (s: string): string => s.replace(/\b(?:the|my)\b ?/g, '').replace(/ {2,}/g, ' ').trim();
      // The place that was said, as nearly as it was said: and of two that would answer to it, one that is empty.
      const best = (is: (q: HouseSpot) => boolean): HouseSpot | undefined => spots.find(is) ?? kind.find(is);
      const s = best((q) => plain(q.label) === to) ?? best((q) => q.names.some((n) => bare(n) === bare(to))) ?? best((q) => q.names.some((n) => bare(to).endsWith(` ${bare(n)}`)));
      const name = sim.content.items[x.item].name;
      if (!s || !spots.includes(s)) return sim.say(s ? t.moveTaken : t.moveWhere.replace('%s', listed(spots.map((q) => q.label), 'or'))), true;
      set(sim, own, `has.${x.item}`, s.id);
      sim.sound('take');
      return sim.say((isWall(x) ? t.moved : t.movedFloor).replace('%s', name).replace('%s', (s.part ?? '') === partOf(sim.state.room) ? at_(s) : s.label)), true;
    }
    if (/^(?:move|shift)/.test(l) && x) return sim.say(t.moveNone), true;
  }
  // "Hang the shield", when it hangs already, in another room: in this one, then.
  const again = /^(?:hang|put up|lay|hang up|lay down)(?: up| down)? (.+?)(?: up| down)?(?: here| in here| on the wall| on the floor)?$/.exec(l)?.[1];
  if (again) {
    const nouns = sim.parser.nounsIn(again);
    const x = up.find((q) => sim.content.items[q.item].nouns.some((n) => nouns.includes(n)));
    const here = partOf(sim.state.room);
    if (x && !sim.p.inv[x.item] && whereIs(h, x, get(sim, own, `has.${x.item}`)).part !== here) {
      const s = free(sim, own, x).find((q) => (q.part ?? '') === here);
      if (!s) return sim.say(t.moveTaken), true;
      set(sim, own, `has.${x.item}`, s.id);
      sim.sound('take');
      return sim.say((isWall(x) ? t.moved : t.movedFloor).replace('%s', sim.content.items[x.item].name).replace('%s', at_(s))), true;
    }
  }
  const u = upNamed(sim, own, l);
  if (u) return doUp(sim, own, u), true;
  if (/^hang (?:up )?(?:the |some |my |a )?(?:cloth|wool|hangings)\b/.test(l) || /^(?:hang|make|put up) (?:the |a |new )*(?:bed )?curtain$/.test(l)) return menu(sim, own), true;
  return false;
}
const carried = (sim: Sim, phrase: string): string | undefined => {
  const nouns = sim.parser.nounsIn(phrase);
  return Object.keys(sim.p.inv).find((id) => sim.p.inv[id] > 0 && sim.content.items[id]?.nouns.some((n) => nouns.includes(n)));
};

// ---------------------------------------------------------------------------------------------
// The picture

interface Built { x: number; w: number; stage: number; side: -1 | 1; what: 'back' | 'shop' }
/** What has been built on to a house, as it is seen from the yard. */
function builtBy(sim: Sim, wild: string): Built[] {
  const at = houseAt(sim.content, wild);
  if (!at || at.stone || !owned(sim.state.flags, wild)) return [];
  const [X, Y] = parseWild(wild)!;
  const flip = flipped(sim.content, X, Y);
  const out: Built[] = [];
  for (const what of ['back', 'shop'] as const) {
    const stage = Number(get(sim, wild, what) ?? 0);
    const side = (what === 'back') === flip ? 1 : -1;
    const w = what === 'back' ? 36 : 28;
    if (stage) out.push({ what, stage, side, w, x: side < 0 ? at.x - w : at.x + at.w });
  }
  return out;
}

function gone(sim: Sim, id: string, p: PropDef): boolean {
  if (cleared(sim, id, p)) return true;
  if (!parseWildish(id) || !['pine', 'deadtree', 'boulder'].includes(p.t) || p.y < 100 || p.y > 150) return false;
  return builtBy(sim, id).some((b) => p.x > b.x - 8 && p.x < b.x + b.w + 8);
}
const parseWildish = (id: string): boolean => id.startsWith('wild_');

function parts(sim: Sim, id: string): { props?: PropDef[]; layers?: LayerDef[]; lights?: LightDef[] }[] {
  const c = sim.content;
  const f = sim.state.flags;
  const h = inside(c);
  const at = parseHome(id);
  if (!at) {
    if (!parseWildish(id) || !owned(f, id)) return [];
    const o = houseAt(c, id);
    if (!o) return [];
    const box = { x: o.x, y: o.y, w: o.w };
    const lit = houseLit(sim, id);
    const props: PropDef[] = builtBy(sim, id).map((b) => ({ t: 'annexe', x: b.x, y: o.y, z: o.y - 1, w: b.w, v: b.stage > 1 ? b.what : 'frame', lit: b.side }));
    if (get(sim, id, 'gable')) props.push({ t: 'gablebeasts', ...box });
    if (get(sim, id, 'board')) props.push({ t: 'nameboard', ...(o.stone ? { x: o.x + 21, y: o.y, w: 0 } : box) });
    if (get(sim, id, 'pane')) props.push({ t: lit ? 'litpane' : 'darkpane', ...(o.stone ? { x: o.x + 34, y: o.y, w: 0 } : box) });
    // (A hut that was built, or a toll-house, is drawn with no smoke to it.)
    if (lit && f[`back.${id}.roof`] && f['home.at'] !== id) props.push(o.stone ? { t: 'tollroof', x: o.x + 28, y: o.y, w: o.w, v: 'lit' } : { t: 'roofsmoke', ...box });
    return props.length ? [{ props }] : [];
  }
  const wild = yardOf(id)!;
  if (!owned(f, wild)) return [];
  const part = partOf(id);
  const flip = flipped(c, at[0], at[1]);
  const props: PropDef[] = [];
  // (What hangs on a wall is in front of whatever is built against it: the hearth, most of all.)
  for (const x of h.fixtures) {
    const v = get(sim, wild, `has.${x.item}`);
    if (v && whereIs(h, x, v).part === part) props.push(...drawnAt(h, x, v).map((p) => (isWall(x) ? { ...p, z: FL + 1 } : p)));
  }
  if (!part && get(sim, wild, 'shelf')) for (const [k, x] of shelved(sim, wild).entries()) if (x) props.push({ t: 'onshelf', x: SHELF.x + SHELF.places[k], y: SHELF.y, v: iconOf(c.items[x]) });
  return props.length ? [{ props: props.map((p) => mirrored(p, flip)) }] : [];
}

function key(sim: Sim, id: string): string {
  const f = sim.state.flags;
  const wild = yardOf(id) ?? id;
  if (!owned(f, wild)) return '';
  const h = inside(sim.content);
  const v = (what: string): string => String(get(sim, wild, what) || '');
  return wild === id
    ? `|${v('back')}${v('shop')}${v('gable') && 'g'}${v('board') && 'b'}${v('pane') && 'p'}${houseLit(sim, id) ? 1 : 0}`
    : `|${h.fixtures.map((x) => v(`has.${x.item}`)).join()}${v('shelf') && SHELF.places.map((_, k) => v(`shelf.${k}`)).join()}`;
}

setIndoors({ room, parts, key, gone, do: act, line });

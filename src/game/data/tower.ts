// What is under the towers, below the vault each of them stands on (`undercroft` in vaults.ts, where
// why it is laid out as it is is told). Fetched with below.ts.
//
// It is all one place, and what is done on one floor tells on the others. The water is in the
// cistern at the top until it is let down, or until the thaw fills the place, and then it is in the
// hall at the bottom until somebody clears the drain. Frozen where it stands, it is a floor. What
// has fallen in lets a bear in and a wind through; the wind takes a flame, and does not reach into
// the niches, where the lamps are. And ice that nothing will shift goes by itself in the spring.
//
//   {here}.down     the board is up: the water has gone down out of the cistern
//   {here}.drained  the drain in the hall is clear: whatever comes down goes on out
//   {here}.bars     how many bars of silver have been carried off

import type { Cond, Rule, VaultBelow, VaultPiece } from '../../engine/types';

const flag = (f: string): Cond => ({ flag: f });
const not = (c: Cond): Cond => ({ not: c });
const any = (...c: Cond[]): Cond => ({ any: c });
const near = (id: string, d?: number): Cond => (d ? { near: id, d } : { near: id });
const has = (id: string): Cond => ({ has: id });
const knows = (k: string): Cond => ({ knows: k });
/** Nothing here is after the player: a sleeping bear is no reason not to. */
const CALM: Cond = { calm: true };
const BUSY: Cond = { calm: false };
const SPARK = any(has('flint'), has('torch'), knows('flame'));
const FLOOR = 98;

/** The winter has broken: there is water in everything, and no ice. */
const SPRING = flag('winter.broken');
const DOWN = flag('{here}.down');
const DRAINED = flag('{here}.drained');
const FROZEN = flag('{room}.frozen');
/** Which side of the water the player is on: the side they came down on, or the far one. */
const NEAR_SIDE = near('up', 130);

const WALL = (seed: number) => [{ t: 'ribbedwall', floor: FLOOR, seed }, { t: 'flagstones', floor: FLOOR }];

/** Water from wall to wall between one end of a room and the other: what can be done about it, while it is there (`wet`) and while it is ice. */
function crossing(wet: Cond[], iced: Cond[], how: { deep: string; freeze: string; light: string; to: [number, number] }): Rule[] {
  const WADE = ['swim water', 'swim', 'swim tarn', 'enter water', 'enter tarn'];
  const over = (x: number, dir: 'left' | 'right'): Rule['do'] => [
    { sound: 'hurt' }, { hurt: 8, why: 'Black water, under a tower.' }, { warm: -75 }, { say: how.deep },
    { run: 'snuff', arg: 'And your torch is out. You are holding a wet stick.' },
    { goto: '{room}', x, y: 132, dir, stay: true },
  ];
  return [
    { on: 'iska', if: wet, do: [{ set: '{room}.frozen' }, { say: `ISKA. ${how.freeze}` }] },
    { on: 'cast frost', aim: { at: 'freeze the water', use: 'water', nouns: ['tarn', 'water'] }, if: wet, do: [{ set: '{room}.frozen' }, { say: how.freeze }] },
    { on: ['sol', 'cast flame'], aim: { at: 'melt the ice', use: 'thaw', nouns: ['tarn', 'water'], quiet: true }, if: [...iced, near('water', 66)], do: [{ set: '{room}.frozen', to: false }, { say: 'The ice goes grey under your boots, and sings; and you are off it, faster than you came, before it lets go of the walls. Black water again, with a skin of slush turning on it.' }, { goto: '{room}', x: how.to[0], y: 132, dir: 'right', stay: true }] },
    { on: ['sol', 'cast flame'], if: iced, do: [{ set: '{room}.frozen', to: false }, { say: 'The ice goes grey, and sings, and lets go of the walls; and then it is black water again, with a skin of slush turning on it.' }] },
    { on: 'cast light', aim: { at: 'light the water', use: 'floor', nouns: ['tarn', 'water', 'ground'] }, if: [...wet, not(flag('{room}.lit'))], do: [{ set: '{room}.lit' }, { say: how.light }] },
    { on: WADE, if: iced, do: [{ say: 'It is ice now. Walk across.' }] },
    { on: WADE, if: [...wet, BUSY], do: [{ say: 'Not with that about.' }] },
    { on: WADE, if: [...wet, NEAR_SIDE], do: over(how.to[1], 'right') },
    { on: WADE, if: wet, do: over(how.to[0], 'left') },
    { on: ['drink water', 'drink tarn', 'drink'], if: wet, do: [{ heal: 4 }, { say: 'You drink. It is so cold it hurts your teeth, and tastes of nothing but stone.' }] },
    { on: 'cast flame', aim: { at: 'boil the water', use: '', nouns: ['tarn', 'water'], quiet: true }, if: wet, do: [{ say: 'The flame hisses on the water and goes out.' }] },
    { on: ['fish', 'fish water'], if: wet, do: [{ say: 'There is nothing in it. There is no way anything could have got in.' }] },
    { on: ['leave', 'enter arch'], if: [...wet, not(NEAR_SIDE)], do: [{ say: 'The water is between you and the way back up. There is no going round it: only through it again, or over it, somehow.' }] },
  ];
}

// =============================================================================================
// The cistern

const full: Cond[] = [not(DOWN), any(not(FROZEN), SPRING)];
const solid: Cond[] = [not(DOWN), FROZEN, not(SPRING)];
const OPEN_IT = ['open rota', 'pull rota', 'push rota', 'take rota', 'open boards', 'pull boards', 'take boards', 'open sluice', 'pull sluice', 'pull chain', 'use chain', 'use sluice', 'take sluice', 'push sluice', 'take chain', 'open door', 'climb chain'];

const cistern: VaultPiece = {
  id: 'cistern',
  look: 'A cistern: a stone tank sunk in the floor from wall to wall, and full. Ice hangs from a spout in the wall over it, where the hill used to feed it. By the stair that goes up is a board in a slot in the wall, shod with iron, with a chain to lift it. The tank has the whole width of the floor, and the way on is over on the other side of it.',
  lookWhen: [
    { if: [DOWN, SPRING], look: 'A cistern, and nothing in it but what the thaw brings: water comes in at the spout, crosses the floor of the tank in a thread and goes out under the lifted board, down.' },
    { if: [DOWN], look: 'A cistern: a stone tank sunk in the floor from wall to wall, and empty. The board is up in its slot, and the cut behind it goes down into the dark, dripping.' },
    { if: solid, look: 'A cistern: a stone tank sunk in the floor from wall to wall, and what was in it is ice, white, and thick enough to walk on. By the stair that goes up is a board in a slot in the wall, shod with iron, with a chain to lift it.' },
    { if: [SPRING], look: 'A cistern: a stone tank sunk in the floor from wall to wall, and brimming. The thaw comes in at a spout in the wall over it, and runs over the far kerb and away down the stair. By the stair that goes up is a board in a slot in the wall, with a chain to lift it. The tank has the whole width of the floor, and the way on is over on the other side of it.' },
  ],
  layers: WALL(3),
  props: [],
  when: [
    { if: [not(SPRING)], props: [{ t: 'spout', x: 165, y: FLOOR }] },
    { if: [SPRING], props: [{ t: 'spout', x: 165, y: FLOOR, v: 'run' }] },
    { if: full, props: [{ t: 'pool', x: 118, y: FLOOR, w: 94 }] },
    { if: solid, props: [{ t: 'pool', x: 118, y: FLOOR, w: 94, v: 'ice' }] },
    { if: [DOWN, not(SPRING)], props: [{ t: 'tank', x: 118, y: FLOOR, w: 94 }] },
    { if: [DOWN, SPRING], props: [{ t: 'tank', x: 118, y: FLOOR, w: 94, v: 'run' }] },
    { if: [not(DOWN)], props: [{ t: 'sluice', x: 90, y: FLOOR }] },
    { if: [DOWN], props: [{ t: 'sluice', x: 90, y: FLOOR, v: 'up' }] },
  ],
  hums: [
    { if: [SPRING], say: 'water, running in and running out.', water: 0.7 },
    { if: full, say: 'a drip, falling into deep water, and a long time until the next.' },
    { if: [DOWN], say: 'a drip, falling on bare stone.' },
  ],
  things: [
    {
      id: 'sluice', nouns: ['sluice', 'chain', 'rota', 'boards'], x: 90, y: 108, reach: 60,
      look: 'A board as thick as your hand, shod with iron, standing in a slot in the wall below the level of the water. A chain goes up from it over a peg and hangs down beside. Lift the board, and whatever is in the tank goes down the cut behind it.',
      lookWhen: [{ if: [DOWN], look: 'The board is up, and the chain is hooked over its peg. The cut behind it is square, and wet, and goes straight down.' }],
      knot: true, clue: 'look', try: ['pull the chain'], tryWhen: [{ if: [DOWN], try: [] }],
    },
    {
      id: 'water', nouns: ['water', 'tarn'], x: 165, y: 132, reach: 400,
      look: 'Black, and still, and deeper than you are tall in the middle. The walls of the tank go straight down.',
      lookWhen: [{ if: [DOWN], look: 'A skin of wet on the floor of the tank. The rest of it has gone down.' }, { if: solid, look: 'Ice, from kerb to kerb. It creaks, and holds.' }],
      knot: true, try: ['wade through the water'], tryWhen: [{ if: [DOWN], try: [] }, { if: solid, try: [] }],
    },
    { id: 'spout', nouns: ['spout', 'roof'], x: 165, y: 104, reach: 400, look: 'A stone lip high in the wall, where the melt off the hill was led in. Winter has shut it: a tongue of ice as long as your leg hangs from it.', lookWhen: [{ if: [SPRING], look: 'A stone lip high in the wall, and the hill coming in at it, clear and cold and in no hurry to stop.' }] },
  ],
  rules: [
    { on: OPEN_IT, if: [DOWN], do: [{ say: 'It is up, and the water has gone where it was going.' }] },
    { on: OPEN_IT, if: [near('sluice', 60), BUSY], do: [{ say: 'Not with that about.' }] },
    { on: OPEN_IT, if: [near('sluice', 60), ...solid], do: [{ say: 'You haul, and the board comes up a hand, and behind it is ice as far as you can see. Nothing is going down there but you. You let it drop.' }] },
    {
      on: OPEN_IT, if: [near('sluice', 60), DRAINED],
      do: [
        { run: 'pass', arg: 150 }, { set: '{here}.down' }, { sound: 'take' },
        { say: 'You take the chain in both hands and lean back, and the board shrieks in its slot and comes up. The water leaves. It goes down the cut with a roar, floor after floor, and you wait for it to stop at the bottom; and it does not stop. It finds the grate you cleared, and goes on, and is gone.' },
      ],
    },
    {
      on: OPEN_IT, if: [near('sluice', 60)],
      do: [
        { run: 'pass', arg: 150 }, { set: '{here}.down' }, { sound: 'take' },
        { say: 'You take the chain in both hands and lean back, and the board shrieks in its slot and comes up. The water leaves. It goes down the cut with a roar, and the roar goes on down, floor after floor, further than you had thought there was to go; and a good while after the tank is empty you can still hear something at the bottom, filling.' },
      ],
    },
    { on: OPEN_IT, do: [{ say: 'You are not close enough.' }] },
    { on: 'veth', if: [...full, near('sluice', 120), DRAINED], do: [{ set: '{here}.down' }, { sound: 'take' }, { say: 'VETH. The board jumps its slot and goes down the cut end over end, and the whole tank goes after it, roaring, floor after floor, and does not stop at the bottom. It finds the grate you cleared, and goes on, and is gone.' }] },
    { on: 'veth', if: [...full, near('sluice', 120)], do: [{ set: '{here}.down' }, { sound: 'take' }, { say: 'VETH. The board jumps its slot and goes down the cut end over end, and the whole tank goes after it, roaring, floor after floor. A good while after it is empty you can still hear something at the bottom, filling.' }] },
    { on: ['close sluice', 'push sluice'], if: [DOWN], do: [{ say: 'There is nothing left to keep in.' }] },
    { on: 'orun', if: [not(DOWN)], do: [{ say: 'ORUN. The wall goes clear behind the board, and there is the cut the water would take: straight down past every floor there is, to the lowest, where it comes out over the door of a strongroom. Whoever built this meant to be able to drown it.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The cut behind the board goes clear, all the way down, to where it comes out over the door of a strongroom. Whoever built this meant to be able to drown it.' }] },
    ...crossing(full, solid, {
      deep: 'You let yourself down over the kerb, and it closes over your shoulders, and your breath stops. You go across along the wall, hand over hand, and drag yourself out on the far side, streaming, and stand there shaking.',
      freeze: 'The cold goes across the water from kerb to kerb with a noise like cloth tearing, and down, and the whole tank creaks and is still. Now it is a floor.',
      light: 'You hold the light down close to the water, and it goes in, green, and then black. The walls of the tank go down with it, smooth, a long way. There is nothing in there to stand on.',
      to: [94, 240],
    }),
    { on: ['enter passage'], if: [...full, NEAR_SIDE], do: [{ say: 'The water is in the way, from wall to wall. Through it, or over it; or else it will have to go somewhere.' }] },
    { on: ['swim water', 'swim', 'enter water', 'enter tarn', 'drink water', 'drink'], if: [DOWN], do: [{ say: 'There is not enough left to wet your boots.' }] },
    { on: ['take spout', 'chop spout', 'attack spout'], if: [not(SPRING)], do: [{ say: 'You break off a length of ice, and suck it, and wish you had not.' }] },
  ],
};

// =============================================================================================
// Where the hill has fallen in

const OUT = flag('{room}.out');
const OPENED = any(OUT, SPRING);
const boxed = flag('{room}.box');
const DIG = ['dig gap', 'dig hole', 'enter hole', 'enter gap', 'push gap', 'dig snow', 'dig breach', 'dig', 'push snow', 'enter breach', 'climb breach', 'open breach', 'push breach'];

const den: VaultPiece = {
  id: 'den',
  bright: [{ night: false }],
  look: 'The side of the hill has fallen in here, and snow has filled the gap to the top. Grey light comes through where it is thin, and so does the wind. Somebody has moved in: there is a bed of heather against the wall, and an iron-bound box pushed up at one end of it for a pillow.',
  lookWhen: [
    { if: [SPRING], look: 'The side of the hill has fallen in here, and with the snow gone from it the gap stands open on the day. There is a bed of heather against the wall, flat, and cold, and full of white hair. Whoever slept in it has gone out.' },
    { if: [OUT], look: 'The side of the hill has fallen in here, and there is a hole through the snow in the gap, just big enough to crawl out by. There is a bed of heather against the wall, and an iron-bound box pushed up at one end of it for a pillow.' },
  ],
  layers: WALL(17),
  props: [{ t: 'bedding', x: 220, y: 146, w: 74 }],
  when: [
    { if: [not(OPENED)], props: [{ t: 'breach', x: 166, y: FLOOR }] },
    { if: [OUT, not(SPRING)], props: [{ t: 'breach', x: 166, y: FLOOR, v: 'open' }] },
    { if: [SPRING], props: [{ t: 'breach', x: 166, y: FLOOR, v: 'bare' }] },
    { if: [not(boxed)], props: [{ t: 'strongbox', x: 253, y: 148, w: 22 }] },
    { if: [boxed], props: [{ t: 'strongbox', x: 253, y: 148, w: 22, v: 'open' }] },
    { if: [{ night: false }], lights: [{ x: 166, y: 78, r: 96, i: 0.55, kind: 'glow' }] },
  ],
  hums: [
    { if: [SPRING], say: 'the wind, and birds.' },
    { say: 'the wind, getting in somewhere.' },
  ],
  spawns: [
    {
      id: 'sleeper', kind: 'bear', x: 222, y: 142, post: 30, lies: true, if: [not(SPRING)],
      keeps: ['On the bed, taking up all of it, a white bear is asleep. It breathes out, and a good while later it breathes in.', '%s are asleep on the bed.'],
      warn: 'The breathing has stopped. An ear turns. That is as near as it will sleep through.',
    },
  ],
  things: [
    {
      id: 'breach', nouns: ['breach', 'snow', 'hole', 'gap', 'chink'], x: 166, y: 108, reach: 50,
      look: 'Broken wall, and a slope of packed snow where the hill came in. It is not thick at the top: that is daylight, or whatever is out there.',
      lookWhen: [{ if: [OPENED], look: 'A way out, on your hands and knees, up into the open air.' }],
      knot: ['dig through the snow'], try: ['dig through the snow'], tryWhen: [{ if: [OPENED], try: ['crawl through the hole'] }],
    },
    {
      id: 'box', nouns: ['chest'], x: 252, y: 150, reach: 40,
      look: 'An iron-bound box, on its side. One corner has been worn bright by an ear.',
      lookWhen: [{ if: [boxed], look: 'The box, open, and nothing in it.' }],
      try: ['open the box'], tryWhen: [{ if: [boxed], try: [] }],
    },
    { id: 'bed', nouns: ['bed', 'heather'], x: 220, y: 146, reach: 400, look: 'Heather and pine twigs, dragged in from outside a mouthful at a time, and pressed flat by something the weight of a cart.' },
  ],
  rules: [
    // Once it is open, going into it is going out by it (see the door VaultDef.outlet makes).
    { on: [...DIG.filter((l) => !l.startsWith('enter') && !l.startsWith('climb')), 'cast flame', 'veth'], if: [OPENED], do: [{ say: 'It is open. You could get out that way, and anything could get in.' }] },
    { on: DIG, if: [not(OPENED), near('breach', 60), BUSY], do: [{ say: 'Not with that about.' }] },
    { on: DIG, if: [not(OPENED), near('breach', 60)], do: [{ run: 'pass', arg: 300 }, { set: '{room}.out' }, { set: 'hero.pose', to: 'kneel' }, { say: 'You dig, a handful at a time, and lay each one down as if it were eggs. It is the best part of an hour. Then your hand goes through into nothing, and cold air comes in round it, and there is a way out into the snow.' }] },
    { on: DIG, if: [not(OPENED)], do: [{ say: 'You are not close enough.' }] },
    { on: 'veth', if: [not(OPENED), near('breach', 130)], do: [{ set: '{room}.out' }, { say: 'VETH. The snow in the gap goes out like a cork, a long way, and the day comes in after it. There is a way out now into the open air. The bed creaks.' }] },
    { on: ['sol', 'cast flame'], aim: { at: 'melt the snow', use: 'thaw', nouns: ['snow', 'breach'] }, if: [not(OPENED), near('breach', 120)], do: [{ set: '{room}.out' }, { say: 'The snow in the gap sags, and runs, and slides down in one wet piece with hardly a sound, and there is a way out into the open air.' }] },
    { on: ['open chest', 'take chest'], if: [boxed], do: [{ say: 'Empty. You saw to that.' }] },
    { on: ['open chest', 'take chest'], if: [BUSY], do: [{ say: 'Not with that about.' }] },
    { on: ['open chest', 'take chest'], if: [near('box', 40)], do: [{ set: '{room}.box' }, { gold: 0.5 }, { sound: 'take' }, { score: 3, id: '{room}.box' }, { say: 'The lid gives. Inside, in a rotten cloth, is {p50} silver, and it is warm.' }, { give: 'potion', took: 'And a red draught, unbroken. It has been slept on for years.' }] },
    { on: ['open chest', 'take chest'], do: [{ say: 'You are not close enough.' }] },
    { on: ['sleep bed', 'sleep'], if: [not(SPRING)], do: [{ say: 'It is taken; or it will be.' }] },
    { on: ['sleep bed', 'sleep'], do: [{ say: 'You lie down on it. It is a good bed. It smells so strongly of bear that you get up again and look behind you.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The snow in the gap goes clear, and outside it is the foot of the tower, no more than a few paces off. The bear came in this way, and the snow shut the door after it.' }] },
    { on: ['smell', 'smell air'], do: [{ say: 'Bear.' }] },
  ],
};

// =============================================================================================
// The gallery of lamps

const LAMPS = not({ due: '{room}.lamps' });
const STILL = not({ due: '{room}.still' });
const BURNING = not({ due: 'torch' });
const LIGHT_LAMPS = ['light lamp', 'light', 'light lamp torch', 'use flint', 'use flint lamp', 'use torch lamp', 'cast flame'];
const TOOK_IT = 'The wind takes the flame off your torch as neatly as a hand, and there is a red end in the dark, and then there is not.';

const gallery: VaultPiece = {
  id: 'gallery',
  bright: [LAMPS],
  look: 'A long gallery, and the wind goes through it from one end to the other, down from where the hill fell in. Three lamps stand along the wall, each set back deep in a niche of its own, out of the wind.',
  lookWhen: [{ if: [LAMPS], look: 'A long gallery, lit: three lamps burn in their niches along the wall, straight up, with the wind going by a hand in front of them. The way on is at the far end.' }, { if: [STILL], look: 'A long gallery, going on down from where the hill fell in, and for the moment there is not a breath of air in it. Three lamps stand along the wall, each set back deep in a niche of its own.' }],
  layers: WALL(29),
  props: [{ t: 'lampniche', x: 104, y: FLOOR }, { t: 'lampniche', x: 160, y: FLOOR }, { t: 'lampniche', x: 216, y: FLOOR }],
  when: [{
    if: [LAMPS], props: [{ t: 'lampflame', x: 104, y: FLOOR }, { t: 'lampflame', x: 160, y: FLOOR }, { t: 'lampflame', x: 216, y: FLOOR }],
    lights: [104, 160, 216].map((x) => ({ x, y: 72, r: 74, i: 0.8, kind: 'warm' as const })),
  }],
  hums: [{ if: [STILL], say: 'nothing at all.' }, { say: 'the wind, blowing across something as a boy blows across a bottle.' }],
  // With no light there is no finding the way on; and no flame will live here but the lamps'.
  on: { if: [any(LAMPS, { lit: true })], locked: 'You go along the wall by feel, one hand on the stone and one out in front, and come to the arch you came in by. It is a long room to be blind in.' },
  things: [
    {
      id: 'lamps', nouns: ['lamp', 'niche'], x: 104, y: 108, reach: 60, felt: true,
      look: 'A clay lamp in a deep niche, with the fat set hard in it and a good length of wick. Whoever cut the niche knew about the wind: hold your hand in it, and the air does not move.',
      lookWhen: [{ if: [LAMPS], look: 'It burns straight up. There is a night and a day in it.' }],
      knot: true, clue: 'look', try: [], tryWhen: [{ if: [LAMPS], try: [] }, { if: [SPARK], try: ['light the lamps'] }],
    },
    { id: 'air', nouns: ['air', 'weather'], x: 160, y: 130, reach: 400, look: 'It comes down from where the hill fell in, and goes on ahead of you.' },
  ],
  rules: [
    { enter: true, if: [BURNING, not(LAMPS), not(STILL)], do: [{ run: 'snuff', arg: TOOK_IT }] },
    { enter: true, if: [{ lit: false }], do: [{ note: 'By the arch, at shoulder height, your hand finds a niche, and a lamp in it.' }] },
    { on: LIGHT_LAMPS, if: [LAMPS], do: [{ say: 'They are lit.' }] },
    { on: LIGHT_LAMPS.filter((l) => l !== 'cast flame'), if: [near('lamps', 70), SPARK], do: [{ run: 'until', arg: '{room}.lamps=9600' }, { say: 'You put your hands right into the niche, out of the wind, and strike a light, and the wick takes it. Then you carry a flame along to the next behind your hand, and the next. Three lamps, burning straight up; and now there is a room here, and a way on out of it.' }] },
    { on: ['sol', 'cast flame'], aim: { at: 'light the lamps', use: 'hearth', knot: true, nouns: ['lamp'] }, if: [not(LAMPS)], do: [{ run: 'until', arg: '{room}.lamps=9600' }, { say: 'The flame runs along the wall and leans into the niches one after another, and in each it leaves a light behind it. Three lamps, burning straight up; and now there is a room here, and a way on out of it.' }] },
    { on: LIGHT_LAMPS, if: [near('lamps', 70)], do: [{ say: 'You have nothing to light them with.' }] },
    { on: LIGHT_LAMPS, do: [{ say: 'The lamps are by the way in. You are not close enough.' }] },
    { on: ['light torch', 'use torch'], if: [has('torch'), not(STILL)], do: [{ say: 'The pitch catches, and the wind takes it off again. Nothing will burn here in the open.' }] },
    { on: 'iska', do: [{ run: 'until', arg: '{room}.still=1200' }, { say: 'ISKA. The wind stops in the middle of what it was doing. For a while, now, a flame would stand.' }] },
    { on: 'veth', do: [{ say: 'VETH. The wind goes back up the gallery ahead of the word, and thinks about it, and comes down again.' }] },
    { on: ['take lamp', 'pull lamp'], do: [{ say: 'It is set in the stone with the fat of forty years. It stays where it is of use.' }] },
    { on: ['blow lamp', 'blow'], if: [LAMPS], do: [{ say: 'You leave them. Whoever comes back up this way may be glad of them, and it is likely to be you.' }] },
    { on: 'orun', do: [{ say: 'ORUN. You see the wind. It comes in at the top of the arch behind you and lies along the floor and goes out by the way on; and in the niches it is not there at all.' }] },
  ],
};

// =============================================================================================
// Where the watch slept

const FIRE = not({ due: '{room}.fire' });
const HALF = flag('{room}.bunk');
const GONE = { flag: '{room}.bunk', min: 2 } as Cond;
const LAY = ['light hearth', 'light', 'light woodpile', 'light hearth woodpile', 'light hearth torch', 'use flint', 'use flint hearth', 'use torch hearth', 'use woodpile hearth', 'light bed', 'light bed torch', 'cast flame', 'warm'];
const BREAK = ['chop bed', 'attack bed', 'pull bed', 'take bed', 'open bed', 'push bed', 'chop woodpile', 'use hatchet bed', 'chop', 'take woodpile', 'use woodpile'];
const LIT: Rule['do'] = [{ run: 'until', arg: '{room}.fire=4800' }, { warm: 60 }, { sound: 'take' }];

const guard: VaultPiece = {
  id: 'guard',
  dry: true,
  bright: [FIRE],
  look: 'Here the watch slept: a hearth with a flue that must go up inside the tower wall, bunks two high, and a table with a board for some game cut into the top of it. It is dry.',
  lookWhen: [{ if: [FIRE], look: 'Here the watch slept, and there is a fire in their hearth. A table with a board for some game cut into the top of it, places for bunks along the wall; and it is warm.' }],
  layers: WALL(41),
  props: [{ t: 'fireplace', x: 122, y: FLOOR, w: 48, lit: -1 }, { t: 'table', x: 150, y: 146, w: 44 }, { t: 'stool', x: 120, y: 150 }, { t: 'stool', x: 184, y: 148 }],
  when: [
    { if: [FIRE], props: [{ t: 'fireplace', x: 122, y: FLOOR, w: 48, lit: 1 }], lights: [{ x: 122, y: 90, r: 130, i: 1, kind: 'warm' }] },
    { if: [not(HALF)], props: [{ t: 'bunks', x: 208, y: FLOOR }] },
    { if: [HALF, not(GONE)], props: [{ t: 'bunks', x: 208, y: FLOOR, v: 'half' }] },
    { if: [GONE], props: [{ t: 'bunks', x: 208, y: FLOOR, v: 'gone' }] },
  ],
  hums: [{ if: [FIRE], say: 'a fire, talking to itself.' }],
  things: [
    {
      id: 'hearth', nouns: ['hearth'], x: 122, y: 108, reach: 60,
      look: 'A hearth, swept bare. Hold a hand in it, and there is a draught going up. What it wants is wood.',
      lookWhen: [{ if: [FIRE], look: 'It draws well. There is half a day in it yet, more or less.' }],
      try: [], tryWhen: [{ if: [FIRE], try: ['sleep by the fire'] }, { if: [any(has('firewood'), not(GONE)), SPARK], try: ['light a fire'] }],
    },
    {
      id: 'bunks', nouns: ['bed', 'woodpile'], x: 208, y: 108, reach: 400,
      look: 'Bunks, two high, of split pine, and as dry as the day they were put up.',
      lookWhen: [{ if: [GONE], look: 'Four rows of peg-holes in the wall, where the bunks were.' }, { if: [HALF], look: 'One pair of bunks, and the marks on the wall where the other was.' }],
    },
    { id: 'game', nouns: ['table', 'stool', 'rota', 'boards'], x: 150, y: 146, reach: 400, look: 'A table. A board is cut into the top of it, nine squares by nine, and the middle square is worn into a dish.' },
  ],
  rules: [
    { on: LAY, aim: { at: 'light the hearth', use: 'hearth', quiet: true }, if: [FIRE], do: [{ warm: 60 }, { say: 'It is lit. You stand with your back to it, and then your front.' }] },
    { on: LAY, if: [near('hearth', 90), BUSY], do: [{ say: 'Not with that about.' }] },
    { on: LAY, aim: { at: 'light the hearth', use: 'hearth' }, if: [near('hearth', 90), SPARK, has('firewood')], do: [{ lose: 'firewood' }, ...LIT, { say: 'You lay the wood you carried down, and light it. The flue draws at the first breath, and the smoke goes up inside the wall. It is warm; it is warm enough to sleep.' }] },
    { on: LAY, aim: { at: 'light the hearth', use: 'hearth' }, if: [near('hearth', 90), SPARK, not(GONE)], do: [{ run: 'pass', arg: 100 }, { add: '{room}.bunk', n: 1 }, ...LIT, { say: 'You break up a pair of the bunks and lay the boards, and they go up like straw. The flue draws at the first breath, and the smoke goes up inside the wall. It is warm; it is warm enough to sleep.' }] },
    { on: LAY, if: [near('hearth', 90), GONE], do: [{ say: 'There is nothing left down here to burn. Next time, bring wood.' }] },
    { on: LAY, if: [near('hearth', 90)], do: [{ say: 'You have nothing to light it with.' }] },
    { on: LAY, do: [{ say: 'You are not close enough to the hearth.' }] },
    { on: BREAK, if: [GONE], do: [{ say: 'You have burned them.' }] },
    { on: BREAK, do: [{ say: 'Good dry boards. They would come apart for a fire, when you want one: there is the hearth.' }] },
    { on: ['sleep', 'sleep bed', 'sleep hearth', 'wait'], if: [FIRE, CALM], do: [{ run: 'pass', arg: 'dawn' }, { run: 'rest' }, { set: '{room}.fire', to: 0 }, { say: 'You sleep with your back to the wall and your feet to the fire, and nothing comes down the stair, and nothing comes up it. By morning the fire is ash.' }] },
    { on: ['sleep', 'sleep bed', 'sit', 'sit stool', 'sit table'], do: [{ say: 'You sit a while on the edge of a dead man\'s bunk, in the cold. A fire would make all the difference.' }] },
    { on: ['play', 'play table', 'use table'], do: [{ say: 'There are no pieces. You move a pebble from square to square for a while, and lose.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The wall goes clear, and there is the flue, going up beside the stair, floor over floor, with the soot of a great many winters in it.' }] },
  ],
};

// =============================================================================================
// The hall under the water

const flooded = any(DOWN, SPRING);
const lake: Cond[] = [flooded, not(DRAINED), any(not(FROZEN), SPRING)];
const rink: Cond[] = [flooded, not(DRAINED), FROZEN, not(SPRING)];
const CLEAR = ['open drain', 'pull drain', 'take drain', 'push drain', 'dig drain', 'use drain', 'wipe drain', 'open flagstone'];

const hall: VaultPiece = {
  id: 'hall',
  look: 'A long low hall, the lowest but one, with its floor laid to fall toward the near end, where a round grate is let into it, silted up. High in the wall by the way on is a square hole, dry.',
  lookWhen: [
    { if: [DRAINED, SPRING], look: 'A long low hall, with its floor laid to fall toward the near end, where a round grate is let into it. Water runs down the wall out of a square hole by the way on, and across the floor, and away down the grate as fast as it comes.' },
    { if: [DRAINED, not(flooded)], look: 'A long low hall, the lowest but one, with its floor laid to fall toward the near end, where a round grate is let into it, clear, with a breath of cold coming up through the bars. High in the wall by the way on is a square hole, dry.' },
    { if: [DRAINED], look: 'A long low hall, wet to the height of your chest and drying, with its floor laid to fall toward the near end, where a round grate is let into it. The last of the water is going down it, talking.' },
    { if: rink, look: 'A long low hall, with a floor of ice. A square hole high in the wall by the way on has a beard of it. The water came in there, and stood, and there it stands.' },
    { if: lake, look: 'A long low hall, and it is drowned: black water from the foot of the stair to the far end. It has come in by a square hole high in the wall by the way on. Close in, by the stair that goes up, it turns slowly round and round over one place, like water that wants to go down and cannot.' },
  ],
  layers: WALL(53),
  props: [],
  when: [
    { if: [not(flooded)], props: [{ t: 'grate', x: 98, y: 146, v: 'choked' }] },
    { if: [DRAINED], props: [{ t: 'grate', x: 98, y: 146 }] },
    { if: lake, props: [{ t: 'pool', x: 116, y: FLOOR, w: 112 }] },
    { if: rink, props: [{ t: 'pool', x: 116, y: FLOOR, w: 112, v: 'ice' }] },
    { if: [SPRING], props: [{ t: 'spout', x: 246, y: FLOOR, v: 'run' }] },
    { if: [not(SPRING)], props: [{ t: 'spout', x: 246, y: FLOOR, v: 'dry' }] },
  ],
  hums: [
    { if: [SPRING], say: 'water, falling into water.', water: 0.6 },
    { if: [DRAINED, flooded], say: 'water, a long way down, going away.' },
    { if: lake, say: 'water, lapping at stone.' },
  ],
  // Whoever walks here walks on the floor; when the water comes down it takes them with it.
  spawns: [{ id: 'a', kind: 'wight', x: 184, y: 128, if: [not(DOWN)] }, { id: 'b', kind: 'wight', x: 232, y: 142, if: [not(DOWN)] }],
  things: [
    {
      id: 'drain', nouns: ['drain', 'flagstone', 'hole'], x: 98, y: 140, reach: 60,
      look: 'A round iron grate let into the lowest part of the floor, and years of silt packed into it. Nothing would go down that.',
      lookWhen: [{ if: [DRAINED], look: 'An iron grate, clear. Whatever comes down here now goes on out, to wherever the hill lets it.' }, { if: rink, look: 'Under the ice, close to the stair, is the rim of an iron grate.' }, { if: lake, look: 'Where the water turns there is something round under it, about an arm down: the rim of an iron grate, and silt packed over it.' }],
      knot: true, clue: 'look', try: ['clear the drain'], tryWhen: [{ if: [any(DRAINED, not(flooded))], try: [] }, { if: rink, try: [] }],
    },
    {
      id: 'water', nouns: ['water', 'tarn'], x: 172, y: 132, reach: 400,
      look: 'Dry flagstones, and a tide-line of white on the wall at the height of your chest. There has been water here before.',
      lookWhen: [{ if: [DRAINED, flooded], look: 'Wet stone, and puddles.' }, { if: rink, look: 'Ice from wall to wall, and the dark under it.' }, { if: lake, look: 'Black, and chest deep, and moving a little. If there was anybody down here, there is not now.' }],
      knot: true, try: [], tryWhen: [{ if: lake, try: ['wade through the water'] }],
    },
  ],
  rules: [
    { on: CLEAR, if: [DRAINED], do: [{ say: 'It is clear.' }] },
    { on: CLEAR, if: [near('drain', 60), BUSY], do: [{ say: 'Not with that about.' }] },
    { on: CLEAR, if: [near('drain', 60), ...rink], do: [{ say: 'There is an arm\'s length of ice over it.' }] },
    { on: CLEAR, if: [near('drain', 60), ...lake], do: [{ run: 'pass', arg: 200 }, { warm: -40 }, { set: '{here}.drained' }, { sound: 'take' }, { score: 2, id: '{here}.drained' }, { say: 'You lie down on the last dry step and put your arm in to the shoulder, and dig. The silt comes away in handfuls, and then all at once; the water takes hold of your sleeve, and you take it back. The whole hall turns once round, slowly, and goes down, with a noise like a giant finishing his soup.' }] },
    { on: CLEAR, if: [near('drain', 60)], do: [{ run: 'pass', arg: 200 }, { set: '{here}.drained' }, { score: 2, id: '{here}.drained' }, { say: 'You dig the silt out of the grate with your hands and whatever comes to them. It takes a good while. At the end of it there is a black hole with bars across it, and a breath of cold comes up out of it.' }] },
    { on: CLEAR, do: [{ say: 'You are not close enough.' }] },
    { on: 'veth', if: [...lake, near('drain', 90)], do: [{ set: '{here}.drained' }, { score: 2, id: '{here}.drained' }, { say: 'VETH. The word goes down into the water where it turns, and something under it lets go with a thud you feel in your feet. The whole hall turns once round, slowly, and goes down.' }] },
    { on: 'orun', if: lake, do: [{ say: 'ORUN. The water goes clear as air, and there is the floor, falling away toward you, and at the lowest part of it, by the stair, an iron grate choked with silt.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The floor goes clear, and under the grate is a drain as wide as your shoulders, going down and out through the rock to wherever the hill lets it.' }] },
    ...crossing(lake, rink, {
      deep: 'You go down into it a step at a time, to the knee, to the belt, to the chest, and across with your chin up and your arms out. Something bumps against your knee, and turns over, and goes by. You do not look to see. You come out on the far side with no feeling in your legs.',
      freeze: 'The cold goes down the hall with a long groan, and the water stands up a little, all over, and is ice. It holds.',
      light: 'You hold the light down close to the water, and it goes in, as far as the floor. Chest deep, no more. By the stair, where it turns, there is a round iron grate under it with silt packed over the bars.',
      to: [90, 256],
    }),
    { on: ['enter passage'], if: [...lake, NEAR_SIDE], do: [{ say: 'The hall is drowned from end to end. Through it, or over it; or else it will have to go somewhere.' }] },
  ],
};

// =============================================================================================
// The strongroom

const purse = flag('{here}.goods');
const alcove = flag('{here}.alcove');
const TAKE_BAR = ['take bar', 'take treasure bar', 'open bar', 'pull bar', 'take work'];
const TAKE_COIN = ['take treasure', 'open treasure', 'open chest', 'take chest'];
const TAKE_SHELF = ['take shelf', 'open shelf', 'take trinket', 'take tarn', 'enter shelf'];
const MELT = ['melt tarn', 'melt', 'light tarn', 'use torch tarn', 'light tarn torch', 'melt tarn torch', 'warm tarn', 'use flint tarn', 'cast flame', 'sol'];
const CHOP = ['chop tarn', 'attack tarn', 'dig tarn', 'open tarn', 'push tarn', 'use hatchet tarn', 'chop', 'dig'];

function strongroom(n: number): VaultPiece {
  const HOW = ['no', 'one bar', 'two bars', 'three bars', 'four bars'];
  const left = (k: number): Cond[] => [not({ flag: '{here}.bars', min: k })];
  const none: Cond = { flag: '{here}.bars', min: n };
  return {
    id: 'strong',
    look: `The strongroom, and the bottom of everything. ${HOW[n][0].toUpperCase()}${HOW[n].slice(1)} of old silver lie on sleepers of oak, black with age, and a chest stands by them. In the back wall water has come down and frozen, from the roof to the floor, over an alcove; there is something on a shelf in there, behind the ice.`,
    lookWhen: [
      { if: [SPRING, alcove], look: 'The strongroom, and the bottom of everything. The ice has gone from the back wall, and the alcove behind it stands open, and empty. Water ticks somewhere.' },
      { if: [SPRING], look: 'The strongroom, and the bottom of everything. The ice has gone from the back wall, and the alcove behind it stands open, dripping, with something on the shelf at the back of it.' },
      { if: [none, purse], look: 'The strongroom, and the bottom of everything: two sleepers of oak, bare, and an empty chest. In the back wall water has come down and frozen, from the roof to the floor, over an alcove; there is something on a shelf in there, behind the ice.' },
    ],
    layers: WALL(67),
    props: [],
    when: [
      { if: [not(SPRING)], props: [{ t: 'icefall', x: 160, y: FLOOR }] },
      { if: [SPRING], props: [{ t: 'icefall', x: 160, y: FLOOR, v: 'gone' }] },
      { if: [not(purse)], props: [{ t: 'strongbox', x: 98, y: 138, w: 34 }] },
      { if: [purse], props: [{ t: 'strongbox', x: 98, y: 138, w: 34, v: 'open' }] },
      { if: [SPRING, not(alcove)], props: [{ t: 'treasure', x: 160, y: 80, r: 6 }] },
      ...Array.from({ length: n + 1 }, (_, took) => ({ if: [...(took ? [{ flag: '{here}.bars', min: took } as Cond] : []), ...(took < n ? left(took + 1) : [])], props: [{ t: 'bars', x: 236, y: 134, r: n - took }] })),
    ],
    things: [
      {
        id: 'bars', nouns: ['bar'], x: 236, y: 136, reach: 180,
        look: 'Bars of old silver, run in a mould, each as long as your forearm and as heavy as a child. A smith would know what to do with one. You could carry one, or two. It depends what else you mean to carry.',
        lookWhen: [{ if: [none], look: 'Two sleepers of oak, with the marks on them where the bars lay.' }],
        try: ['take a bar'], tryWhen: [{ if: [none], try: [] }],
      },
      { id: 'coin', nouns: ['treasure', 'chest'], x: 98, y: 142, reach: 180, look: 'An oak chest with the lid down. It is not locked. By the time anybody was standing here, there were no more locks to try.', lookWhen: [{ if: [purse], look: 'The chest, empty.' }], try: ['open the chest'], tryWhen: [{ if: [purse], try: [] }] },
      {
        id: 'ice', nouns: ['tarn', 'shelf', 'niche'], x: 160, y: 108, reach: 110,
        look: 'Ice, from the roof to the floor, as thick as your arm is long. It is clear enough to see that there is an alcove behind it, and a shelf, and on the shelf something small that shines. It took years to get like that. It would take a spring to undo it.',
        lookWhen: [{ if: [SPRING, alcove], look: 'An alcove, and a wet shelf.' }, { if: [SPRING], look: 'An alcove, with the last of the ice in the corners of it; and on the shelf at the back, what the ice was keeping.' }],
        try: [], tryWhen: [{ if: [SPRING, not(alcove)], try: ['take what is on the shelf'] }],
      },
    ],
    rules: [
      { on: TAKE_BAR, if: [none], do: [{ say: 'You have had them all.' }] },
      { on: TAKE_BAR, if: [near('bars', 50), not({ fits: 'bar' })], do: [{ say: 'You get your arms under one, and lift, and think about the stairs, and put it back. Something else would have to stay behind to make room for that.' }] },
      { on: TAKE_BAR, if: [near('bars', 50)], do: [{ add: '{here}.bars', n: 1 }, { sound: 'take' }, { give: 'bar', took: 'You get a bar up into your arms, and into your pack. Your knees notice.' }] },
      { on: TAKE_COIN, if: [purse], do: [{ say: 'Empty. You saw to that.' }] },
      { on: TAKE_COIN, if: [near('coin', 50)], do: [{ set: '{here}.goods' }, { gold: 1 }, { sound: 'take' }, { score: 5, id: '{here}.goods' }, { say: '{purse} silver, in coin nobody has been the head on for a long time.' }, { give: 'potion', took: 'And a red draught, put by.' }] },
      { on: [...TAKE_SHELF, ...CHOP, ...MELT], if: [SPRING, alcove], do: [{ say: 'The shelf is bare. You have what was on it.' }] },
      { on: TAKE_SHELF, if: [SPRING, near('ice', 70)], do: [{ set: '{here}.alcove' }, { gold: 1.5 }, { sound: 'take' }, { score: 5, id: '{here}.alcove' }, { say: 'You reach in to the back, and your fingers close on it: {trinketName}. Behind it, in a stack as neat as the day it was put there, is {p150} silver.' }, { give: '{trinket}' }] },
      { on: TAKE_SHELF, if: [not(SPRING)], do: [{ say: 'You can put your hand flat on the ice and look at it. That is all.' }] },
      { on: 'cast flame', aim: { at: 'melt the ice', use: 'thaw', nouns: ['tarn'], quiet: true }, if: [not(SPRING)], do: [{ say: 'The flame eats a hole in it the depth of your hand, and water runs down and pools round your boots, and by the time you have looked at your boots it has set again. There is a whole hill of cold behind this. It wants a spring.' }] },
      { on: MELT, if: [not(SPRING)], do: [{ say: 'It sweats, and runs, and sets again as you watch. There is a whole hill of cold behind this. It wants a spring.' }] },
      { on: 'veth', if: [not(SPRING)], do: [{ say: 'VETH. The ice rings like a bell, and stars from top to bottom, and does not move. The wall it is standing against is the hill.' }] },
      { on: CHOP, if: [not(SPRING), near('ice', 70)], do: [{ say: 'You chip at it until your arm aches, and have a hollow you could stand an egg in. It is as thick as your arm is long, and it goes back into the rock. It wants a spring.' }] },
      { on: TAKE_COIN, do: [{ say: 'You are not close enough.' }] },
      { on: TAKE_BAR, do: [{ say: 'You are not close enough.' }] },
      { on: TAKE_SHELF, do: [{ say: 'You are not close enough.' }] },
      { on: ['count bar', 'count'], do: [{ cmd: 'look bar' }] },
      { on: 'orun', if: [not(SPRING)], do: [{ say: 'ORUN. The ice goes clear as air. On the shelf behind it is {trinketName}, and silver, stacked. It is a hand\'s breadth from your hand, and it might as well be in the south.' }] },
      { on: 'orun', do: [{ say: 'ORUN. The stone goes clear, and under this floor there is no other. This is as far as anybody dug.' }] },
    ],
  };
}

const COMMON: Rule[] = [
  { on: ['look sky'], do: [{ say: 'A round arch of stone, and a tower on top of that. The sky is a long way up.' }] },
  { on: ['shout', 'call'], do: [{ say: 'Your voice goes down the stair, and turns a corner, and comes back up it later by itself.' }] },
  { on: ['dig', 'dig ground'], do: [{ say: 'Flagstones, laid by somebody who did not want them dug up.' }] },
];

export const undercroft: VaultBelow = {
  ends: { up: { t: 'arch', w: 30, h: 46, v: 'plain' }, down: { t: 'stairdown' } },
  dress: [
    { at: 'wall', w: 14, prop: { t: 'rubble' } },
    { at: 'wall', w: 20, prop: { t: 'sacks' } },
    { at: 'roof', w: 12, prop: { t: 'roots', h: 18 } },
    { at: 'floor', w: 14, prop: { t: 'drip' } },
  ],
  rules: COMMON,
  rooms: { cistern, den, gallery, guard, hall, strong: strongroom(2), strong2: strongroom(3) },
};

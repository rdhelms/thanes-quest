// How one camp, one empty house and one ring of stones differs from the next (engine/again.ts says which
// has which). Things and places only: what stands there, and what may be had of it.

import type { AgainDef } from '../../engine/again';

export const again: AgainDef = {
  watched: 'Not with them looking.',
  camps: [
    {
      tents: 'A rough camp: hide tents, a fire pit, and a heap of other people\'s things.',
      both: true, w: 42,
      props: [{ t: 'trollheap', x: 0, y: 3 }],
      lot: { nouns: ['trollheap'], try: 'go through the heap', look: 'Other people\'s things, in a heap: boots, a saddle with no horse, a lamp, a good many blankets.', left: 'What is left is boots, and none of them match.', had: 'You go through it to the bottom. There is some silver sewn into a blanket, and a red draught in a boot.', silver: 12, give: [['potion', 1]] },
    },
    {
      tents: 'One hide tent and a fire, and more meat than one tent could want. They live by the bow here, when nobody is passing.',
      w: 46,
      props: [{ t: 'fence', x: -20, y: -1, x1: 14, y1: -1 }, { t: 'pelts', x: -8, y: 5, h: 3 }, { t: 'pelts', x: 12, y: 7, h: 2 }],
      lot: { nouns: ['pelt', 'fence'], try: 'take the pelts', look: 'Pelts, scraped and stacked by the rail to be sold to somebody who does not ask.', left: 'What is left are the ones nobody would buy.', had: 'You go through the stack for the best of them. They will do for a cloak, or for a good deal of silver.', give: [['deerhide', 1], ['foxpelt', 1]] },
    },
    {
      tents: 'One tent, and a cart with somebody else\'s mark burnt into the side of it. The sacks have not been opened yet.',
      w: 62,
      props: [{ t: 'handcart', x: 8, y: 1 }, { t: 'sacks', x: -18, y: 6 }],
      lot: { nouns: ['cart', 'barrel', 'grain'], try: 'open the sacks', look: 'A cart, and sacks off it, still tied. It was going somewhere, and so was whoever was pulling it.', left: 'Barley, all over the snow, and an empty cart.', had: 'Barley, and barley. In the third sack is a bolt of cloth with some silver rolled up in it.', give: [['cloth', 1]], silver: 16 },
    },
    {
      tents: 'A hide tent with its back to a wall of split logs. They mean to be here a while: there is wood cut for a month.',
      w: 58,
      props: [{ t: 'logpile', x: -10, y: 0, v: 'more' }, { t: 'stump', x: 20, y: 4 }],
      lot: { nouns: ['woodpile', 'log'], try: 'take some wood', look: 'Logs, split, and stacked as straight as a wall. Whatever else they are, one of them is tidy.', left: 'The stack has a gap in it. The rest is frozen together.', had: 'You take what comes off without a hammer.', give: [['firewood', 3]] },
    },
    {
      tents: 'One small tent, and one very large one with a table in front of it. Whoever sleeps in the large one does not share it.',
      w: 88,
      props: [{ t: 'bigtent', x: -12, y: -1, w: 64 }, { t: 'table', x: 30, y: 6, w: 28 }],
      lot: { nouns: ['table', 'work'], try: 'take the silver', look: 'A table, out in the snow, with a cup on it, three dice, and the silver they were playing for.', left: 'A table, a cup, and three dice. All three say six.', had: 'You take the silver, and turn the dice over. All three say six. You turn them over again.', silver: 27 },
    },
    {
      tents: 'A tent, and beside it a rail stuck with spears, all sharp. They have an eye on somebody bigger than whoever comes down the path.',
      w: 50,
      props: [{ t: 'fence', x: -22, y: -1, x1: 18, y1: -1 }, { t: 'spears', x: -4, y: 3 }, { t: 'barrel', x: 20, y: 6 }],
      lot: { nouns: ['bow', 'spear', 'barrel'], try: 'take the arrows', look: 'Spears along a rail, and a barrel stood on end with arrows in it, points down.', left: 'The barrel has nothing in it now but the points that came off.', had: 'You take the arrows that are straight. It is about half of them.', give: [['ironarrows', 8]] },
    },
    {
      tents: 'A tent, pitched beside a hole. They have been digging: there is more earth here on top of the snow than there is under it.',
      w: 56,
      props: [{ t: 'dughole', x: -6, y: 2, w: 34 }, { t: 'gear', x: 24, y: 6 }],
      lot: { nouns: ['hole', 'boulder', 'bucket'], verbs: ['climb', 'enter'], try: 'dig in the hole', look: 'A hole, waist deep, and a bucket on a rope. They have gone down through the snow, and the turf, and got to stones that somebody laid.', left: 'You have been as far down as there is.', had: 'You get down in it and move the stone they had got to. Under it is a clay pot, and in the pot is amber.', give: [['amber', 3]] },
    },
  ],
  houses: [
    null,
    {
      left: 'Nobody lives here. Whoever did trapped for a living, and hung up the snowshoes when they were done with it.',
      hole: 236,
      bed: {
        props: [{ t: 'cot', x: 221, y: 96, w: 46, n: 2, v: 'made' }],
        look: 'Two bunks, one over the other, with straw in them. The top one has been slept in by something that sheds.',
        room: 'One room, with a hearth at the back, and two bunks in the corner, one over the other.',
      },
      pegs: { v: 'shoes', look: 'A pair of snowshoes on the pegs. The webbing goes to powder when you touch it.' },
      props: [{ t: 'gear', x: 72, y: 128 }],
      things: [{ id: 'kit', nouns: ['bucket', 'rope'], x: 72, y: 130, reach: 400, look: 'A bucket of rusted traps, all sprung, and a coil of rope as stiff as the bucket.' }],
    },
    {
      left: 'Nobody lives here. Everything has been carried out of it that would lift, down to the straw in the bed.',
      hole: 114,
      bed: {
        props: [{ t: 'cot', x: 221, y: 96, w: 46 }],
        look: 'A bed with nothing in it but the ropes, and one of those is gone.',
        room: 'One room, with a hearth at the back, the frame of a bed in the corner, and a good deal of floor.',
      },
      pegs: { v: 'bare', look: 'Three pegs, with nothing on them.' },
    },
    {
      left: 'Nobody lives here. There is a table by the door, and shavings to the ankle all round it.',
      hole: 236,
      pegs: { v: 'net', look: 'A net on the pegs, half mended. The needle is still in it.' },
      props: [{ t: 'straw', x: 82, y: 143, w: 60 }, { t: 'table', x: 78, y: 148, w: 34 }],
      things: [{ id: 'spoons', nouns: ['table', 'haystack'], x: 78, y: 148, reach: 400, look: 'A table, and a row of wooden spoons on it, from the worst to the best. The shavings under it are deep enough to lose a chair in.' }],
    },
    {
      left: 'Nobody lives here. A great many people did, all at once, by the beds.',
      hole: 66,
      bed: {
        props: [{ t: 'cot', x: 221, y: 96, w: 46, n: 3, v: 'made' }, { t: 'bedding', x: 78, y: 134, w: 48 }],
        look: 'Three bunks, one over another, and beds of heather on the floor for whoever did not get one.',
        room: 'One room, with a hearth at the back, bunks in the corner, and more beds laid out on the floor.',
      },
      props: [{ t: 'pots', x: 64, y: 122 }],
      things: [{ id: 'crocks', nouns: ['pot'], x: 64, y: 124, reach: 400, look: 'Pots, big ones, for a great many. They have all been washed.' }],
    },
    {
      left: 'Nobody lives here. Somebody has been through it since whoever did, and not carefully.',
      hole: 236,
      bed: {
        props: [{ t: 'cot', x: 221, y: 96, w: 46 }, { t: 'straw', x: 214, y: 126, w: 52 }],
        look: 'The bed has been turned out on the floor and gone through, straw and all. The ropes have been cut.',
        room: 'One room, with a hearth at the back, and a bed in the corner with its insides on the floor.',
      },
      pegs: { v: 'bare', look: 'Three pegs. The cloaks that were on them have been taken for what was in the pockets.' },
      props: [{ t: 'barrel', x: 66, y: 130 }, { t: 'pots', x: 84, y: 128 }],
      things: [{ id: 'mess', nouns: ['pot', 'barrel'], x: 78, y: 130, reach: 400, look: 'Every pot has been broken to see if there was anything in it. There is nothing in any of them now.' }],
    },
  ],
  tails: [' There is ivy on the hinges.', ' Something has nested in the thatch, and gone.', ' The doorstep is worn down in the middle.', ' There is a bird\'s nest on the lintel.', ' A shutter bangs, and goes on banging.', ' It smells of old smoke, and of nobody.', ' There is one cup on the sill, upside down.', ' The latch still works.', ' The hearth looks sound.', ' It would not take much.', ' It is very quiet.'],
  rings: {
    noon: [
      { say: 'SOL. For a breath it is noon, and the stones of the ring throw their shadows inward, every one of them, to one flat stone at the foot of the cairn. It lifts. There is amber under it, five pieces, laid in a ring.', give: [['amber', 5]] },
      { say: 'SOL. For a breath it is noon, and every shadow in the ring points in at the cairn, and meets under the third stone up. You ease it out. Behind it is a red draught, stopped with wax, and another behind that.', give: [['potion', 2]] },
      { say: 'SOL. For a breath it is noon, and the shadows of the stones run in to the cairn, all but one. That one points at your feet. You scrape away the snow. Three lumps of iron are let into the ground there, in a row, rusted together, and they come up.', give: [['ore', 3]] },
      { say: 'SOL. For a breath it is noon. The shadows go in to the cairn and stop at a crack in the side of it, as wide as your hand. Silver has been going in at that crack for a long time. You can reach about half of it.', silver: 34 },
      { say: 'SOL. For a breath it is noon, and the shadows come together on the cairn, on a stone with a sun cut in it that you had taken for a crack. It turns. Under it is a bead of amber on a thong.', give: [['amberbead', 1]] },
      { say: 'SOL. For a breath it is noon, and all the shadows lie down toward the cairn. Where they cross, the snow is gone, and something white has come up through the ground and opened. There are three of them. They come away with the root.', give: [['starwort', 3]] },
      { say: 'SOL. For a breath it is noon, and the shadows of the stones go in under the cairn, as if there were a way in. There is, for an arm. At the end of your arm is a horn comb, and a purse.', silver: 26 },
      { say: 'SOL. For a breath it is noon. Every stone has a shadow but one, and that one is not a stone. It is a bearskin, stood on end and frozen. It must have been there for years.', give: [['bearskin', 1]] },
      { say: 'SOL. For a breath it is noon, and the shadows go round the ring instead of across it, one after another, and stop. You dig where the last one stops. There is a quiver of iron arrows there, feathers down.', give: [['ironarrows', 10]] },
      { say: 'SOL. For a breath it is noon. The shadow of the tallest stone has a hand, and the hand is pointing at a hole. In the hole is a mouse, and what the mouse has been sleeping on, which is eiderdown.', give: [['eiderdown', 2]] },
      { say: 'SOL. For a breath it is noon, and the stones have two shadows each, one of them pointing the wrong way. Between the two, under the snow, is one lump of iron that never came out of any mine.', give: [['stariron', 1]] },
      { say: 'SOL. For a breath it is noon, and something in the ring flashes back at you. It is glass, black, four pieces, set in the top of the cairn where only a bird would see it.', give: [['blackglass', 4]] },
    ],
    spent: { say: 'SOL. For a breath it is noon, and the shadows of the stones go in to the cairn. There is a little silver where they cross, such as anybody might leave.', silver: 14 },
    after: 'SOL. It is noon, and the shadows go in to the cairn. You have had what was there.',
    runes: [
      'The runes are too worn to read. Under them is a picture, cut deeper, of %f, and a stroke pointing %w.',
      'What is left of the runes says GO, or possibly GOAT. The arrow is clearer. It points %w, to a small drawing of %f.',
      'You follow the cuts with a finger. It is a way to somewhere: %w, and at the end of it, %f.',
      'The runes on the tallest stone are a list of names, and none of them can be made out. On the back of it, where the wind has not got at it, somebody has cut %f, and which way to walk: %w.',
      'Six of the stones say the same thing, and the seventh says NO. All seven have an arrow, pointing %w, to %f.',
      'There is a map cut into the flat of one stone, worn right through where everybody has put a finger on it. That is here. Beside it is %f, and that is %w.',
      'The runes run right round the ring, and start again. As near as you can tell they say to go %w, to %f, and then to go %w, to %f.',
      'Somebody has corrected the runes. Where they had one way to go, it is scratched out, and %w cut over it. Nobody had argued about %f, which is drawn beside it.',
    ],
    said: 'What can be read of the runes is %f, and an arrow pointing %w.',
    known: 'It is on your map.',
    none: ['The runes are too worn to read. You can make out where they were, and that there were a good many.', 'The runes have gone soft, like writing on a loaf. One of them may be a name.', 'The runes are quite clear. They say: YOU HAVE BEEN THERE.', 'There is an arrow on every stone, and each points at the next one.', 'There are no runes. Somebody has marked out where they were to go, and how many, and has not come back.'],
  },
};

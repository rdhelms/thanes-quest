// What Hollowmere has by it and gets through, what is told and seen of that, and what can be hunted
// out of a place (engine/stores.ts).

import type { StoresDef } from '../../engine/stores';

export const stores: StoresDef = {
  makes: {
    herder: [['food', 0.5, 0.2]], hunter: [['food', 0.5, 0.3], ['hide', 0.35, 0.35]], fisher: [['food', 0.4, 0.2]],
    woodcutter: [['wood', 0.6, 0.6]], burner: [['light', 0.5, 0.4]], stonecutter: [['iron', 0.5, 0.3]], carter: [['draught', 0.4, 0.3], ['iron', 0.2, 0.1]],
  },
  // Toke's snares and Gorm's ewes; what comes out of Odd's old scrap; and Runa, on a good day.
  valley: { food: [0.45, 0.15], hide: [0.15, 0.15], iron: [0.1, 0.1], wood: [0.35, 0.35], light: [0.2, 0.2], draught: [0.2, 0.2] },
  uses: { food: [0.5, 0.1, 1.7], hide: [0.1, 0.05, 3], iron: [0.1, 0.05, 0.8], wood: [0.3, 0.05, 3], light: [0.1, 0.07, 3], draught: [0.1, 0.02, 2] },
  goods: {
    venison: ['food', 2], hare: ['food', 1], ptarmigan: ['food', 1], char: ['food', 1], smokedmeat: ['food', 1], cheese: ['food', 1], ewecheese: ['food', 1],
    pelt: ['hide', 1], deerhide: ['hide', 1], bearskin: ['hide', 3], foxpelt: ['hide', 1], hareskin: ['hide', 1],
    ore: ['iron', 2], torch: ['light', 1], potion: ['draught', 1], firewood: ['wood', 1], brew: ['draught', 1],
  },
  told: {
    food: {
      low: ['There\'s next to no meat to be had in Hollowmere, and Halla gives more than she did for anything with legs', 'Halla\'s stew is mostly turnip, and she\'ll pay over for a haunch'],
      plenty: ['There\'s so much meat hung up at the inn that Halla hits her head on it. She\'ll not give much for more'],
    },
    hide: {
      low: ['Odd can\'t get a skin for love or money, and is giving over for them'],
      plenty: ['Odd has skins up to the roof, and gives next to nothing for another'],
    },
    iron: {
      low: ['There\'s no iron come in to the forge, and nails have gone up'],
      plenty: ['Odd has more iron than he can hit, and nails are cheap'],
    },
    wood: {
      low: ['They\'re down to the wet wood in Hollowmere, and everybody\'s chimney is sulking'],
      plenty: ['There\'s wood stacked under every window in Hollowmere'],
    },
    light: {
      low: ['There\'s hardly a torch to be had, and Halla\'s asking more for what she has'],
      plenty: ['Halla has torches in a barrel by the door, and lets them go cheap'],
    },
    draught: {
      low: ['Halla\'s nearly out of the red draughts, and they\'ve gone up'],
      plenty: ['There\'s a whole shelf of red draughts at the inn, and they\'ve come down'],
    },
  },
  seen: [
    { room: 'inn', good: 'food', low: 'The hooks along the beam have nothing on them but themselves.', plenty: 'The hooks along the beam are full, end to end, and there is a haunch on a chair.' },
    { room: 'inn', good: 'draught', low: 'There is one red flask on the shelf behind the bar, and a row of rings in the dust where the others stood.', plenty: 'The shelf behind the bar is red with flasks.' },
    { room: 'village', good: 'iron', low: 'The heap of iron by the forge is down to rust and one hinge.', plenty: 'The iron by the forge is heaped as high as the anvil.' },
    { room: 'village', good: 'hide', low: 'The stretching frame outside the forge is empty.', plenty: 'Skins are stretched on every rail outside the forge.' },
  ],
  game: { kinds: ['deer', 'hare', 'ptarmigan'], most: 3, days: 5 },
  eye: {
    toke: ['archery', 'tracking'], odd: ['blade', 'craft', 'block'], halla: ['speech', 'hardiness'], runa: ['brewing', 'mending'],
    fenn: ['sorcery', 'lore'], brekka: ['tracking', 'archery', 'hardiness'], ivar: ['blade', 'hardiness'], marta: ['speech'], sigga: ['craft'], gorm: ['craft'], tova: ['blade'],
  },
};

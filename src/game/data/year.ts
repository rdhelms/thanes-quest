import type { YearDef } from '../../engine/types';
import { turns } from './seasons';

/** (When it begins is told by the part of the game that sends for it: `later`, in content.ts.) */
export const year: Omit<YearDef, 'if'> = {
  from: 'year.tick',
  days: 5,
  turns,
  gone: ['snowman', 'snowseat'],
  ground: {
    summer: [
      'Grass, to the shin, with something flying up out of it at every step.',
      'Heather and bilberry, springy underfoot, and dry enough to lie down on.',
      'Short turf, cropped close by whatever comes here at night.',
      'Bog cotton on the wet part, and thyme on the dry.',
      'Grass, and in it a great many small flowers that nobody has named to you.',
      'Dry moss, that crackles, and a beetle with somewhere to be.',
      'Ferns, uncurled, and as high as your belt.',
    ],
    autumn: [
      'Bracken, gone the colour of a fox, and wet to the knee.',
      'Long pale grass, lying over all one way.',
      'Dead leaves, blown here from somewhere with more trees.',
      'Bilberry scrub, red as a coal, with the berries mostly had.',
      'Black turf, and a puddle in every footprint anything has left.',
      'Heather, brown and rattling with seed.',
      'Toadstools, in a ring, and the grass inside it darker than the grass outside.',
    ],
  },
  weather: {
    summer: { first: ['clear', 'clear', 'overcast', 'clear', 'rain', 'clear', 'wind', 'clear', 'clear', 'overcast'], next: { clear: [['clear', 0.7], ['overcast', 0.2], ['wind', 0.1]], overcast: [['overcast', 0.3], ['rain', 0.35], ['clear', 0.35]], rain: [['rain', 0.3], ['overcast', 0.25], ['clear', 0.45]], wind: [['wind', 0.25], ['clear', 0.75]], fog: [['clear', 1]] } },
    autumn: { first: ['overcast', 'wind', 'rain', 'wind', 'overcast', 'fog', 'clear', 'rain', 'wind', 'overcast'], next: { clear: [['clear', 0.35], ['overcast', 0.25], ['wind', 0.2], ['fog', 0.2]], overcast: [['overcast', 0.3], ['rain', 0.4], ['wind', 0.2], ['clear', 0.1]], rain: [['rain', 0.45], ['wind', 0.25], ['overcast', 0.2], ['fog', 0.1]], wind: [['wind', 0.4], ['rain', 0.35], ['clear', 0.25]], fog: [['fog', 0.3], ['clear', 0.4], ['overcast', 0.3]] } },
    winter: { first: ['snow', 'snow', 'heavy', 'overcast', 'clear', 'clear', 'fog', 'overcast', 'snow', 'heavy', 'blizzard', 'wind', 'clear'] },
  },
};

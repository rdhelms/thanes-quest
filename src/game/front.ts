// The first part of the game to reach a player: enough of it for the title, the choice of how to
// begin, and the first words of a new saga. The rest (content.ts) is fetched while those are being
// read, and takes this one's place before the world makes its first move (see src/parts.ts).
//
// Whatever is put in here is waited for by everybody, before there is anything at all to see.

import type { CharSpec, Content } from '../engine/types';
import { fordScene } from './data/rooms/ford';
import { intro, text } from './data/text';

const hero: CharSpec = {
  skin: 'skin', hair: 'blond', hairStyle: 'short', tunic: 'red', legs: 'leather', boots: 'fur', collar: 'fur', cloak: 'green',
};

/** What this part and the whole game both hold: said here, once, for both. */
export const opening = {
  title: "Thane's Quest",
  tagline: 'An adventure in the far north',
  saveVersion: 2,
  start: { room: 'ford', x: 160, y: 160, dir: 'up' },
  hero,
  text,
  intro,
} satisfies Partial<Content>;

export const front: Content = {
  ...opening,
  partial: true,
  vocab: { verbs: {}, nouns: {}, ignore: [] },
  rooms: { ford: { id: 'ford', name: 'The River Ford', look: '', scene: fordScene } },
  chars: {}, items: {}, enemies: {}, quests: {}, spells: {}, words: {}, perks: [], rules: [], music: {},
  // Whoever has ended the winter has no snow falling behind the title.
  calm: [{ flag: 'winter.broken' }],
  cues: { title: '', battle: '', fallback: '' },
  hints: [], fallbacks: [],
};

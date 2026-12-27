// What is under the ground, and behind the doors of the houses over it: how it is drawn, and what is there. The page fetches this by itself,
// after the rest (src/parts.ts), and gives it to the game it is part of.

import '../engine/under';
import '../engine/deep';
import '../engine/tower';
import '../engine/underroof';
import type { Content } from '../engine/types';
import { below } from './data/below';
import { house } from './data/house';
import { undercroft } from './data/tower';

export function dig(content: Content): void {
  content.frontier!.home!.inside = house;
  for (const v of content.frontier!.vaults!) v.below = v.id === 'undercroft' ? undercroft : below[v.id];
}

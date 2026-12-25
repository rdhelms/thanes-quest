// What is under the ground: how it is drawn, and what is there. The page fetches this by itself,
// after the rest (src/parts.ts), and gives it to the game it is part of.

import '../engine/under';
import '../engine/deep';
import type { Content } from '../engine/types';
import { below } from './data/below';

export function dig(content: Content): void {
  for (const v of content.frontier!.vaults!) v.below = below[v.id];
}

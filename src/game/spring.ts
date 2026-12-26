// What is said of the country once the winter is over, and what the summer and the autumn bring to it;
// and what there is to settle about what is built. The page fetches it after the rest of the words
// (src/parts.ts), since nobody can have got there yet but somebody taking up a saga well on, and gives it
// to the game it is part of.

import type { Content } from '../engine/types';
import '../engine/yearly';
import { choices } from './data/choices';
import { thawed } from './data/thawed';

export function melt(content: Content): void {
  content.thaw = { ...content.thaw!, ...thawed };
  content.choices = choices;
}

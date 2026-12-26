// What goes on once the story is over: the year turning, and what people need and do because of it, and
// what can be built.
// The page fetches this last (src/parts.ts), since nobody can have got there yet when it is asked
// for but somebody taking up a finished saga, and gives it to the game it is part of.

import type { Content } from '../engine/types';
import { works } from '../engine/country';
import { setWorks } from '../engine/works';
import { country } from './data/country';
import { raise } from './data/raise';
import { stores } from './data/stores';
import { year } from './data/year';

export function turn(content: Content): void {
  content.year = { ...year, if: content.later! };
  content.country = country;
  setWorks(works(content, country, stores, raise));
}

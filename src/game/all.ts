// The game with every part of it there, for the tests and the tools: the page fetches them one at a
// time (src/parts.ts).

import { turn } from './after';
import { content } from './content';
import { dig } from './under';

dig(content);
turn(content);

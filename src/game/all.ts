// The game with every part of it there, for the tests and the tools: the page fetches them one at a
// time (src/parts.ts).

import '../engine/passes';
import { turn } from './after';
import { content } from './content';
import { show } from './faces';
import { melt } from './spring';
import { dig } from './under';

dig(content);
melt(content);
turn(content);
show();

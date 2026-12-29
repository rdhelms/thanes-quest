// What is said when a good idea works, and what things are called by somebody looking at them (engine/sense.ts).

import type { SenseDef } from '../../engine/sense';

export const sense: SenseDef = {
  furnace: {
    in: 'The frost goes in at the open door and down the draught. There is a crack like a pot in a cold sink. The Walking Forge goes down on its knees, black to the elbows.',
    shut: 'The bars are shut, and the frost would be steam before it was through them. They open when it breathes in.',
  },
  hill: {
    cooled: 'Your boots go white, and squeak when you bend them. They will keep cold for a little while.',
    rim: 'You go up it at a trot, in a cloud of your own steam. There is a rim, and past the rim a hole, and a long way down the hole a red light that swells, and sinks, and swells. You fill a pocket with black glass and come down a good deal faster.',
    again: 'You go up, and look in. It is still down there, breathing. You come down before your boots notice.',
    up: ['blackglass', 3],
  },
  rest: {
    night: 'You lie down on the warm rock by the pool, and turn over every hour or so, like something on a griddle. In the morning you are whole, and warm through, and a little pink on both sides.',
    day: 'You lie on the warm rock by the pool for an hour, and get up the better for it.',
  },
  noise: {
    goes: 'It goes off into the dark, clattering, and every ear in the place goes after it.',
    again: 'It clatters away down the far end. They go after it again, not quite so fast.',
    known: 'It clatters away down the far end. An ear or two turns to it. They have heard that one.',
  },
  star: {
    done: 'It will not go red. You wait, and it goes white, and then it is soft all at once, like bread. You lay it along the %s and lift the hammer, and at every blow something small and bright runs up the edge and off the end. When it has cooled there is a pattern in it, like water going over stones.',
    had: 'You put another lump in, and it sits there, black. Whatever the fire had for it the first time, it has had.',
    bare: 'It is no use by itself. It wants a weapon in your hand to go into.',
    anvil: 'It would go white in here, and run away down a crack. It wants an anvil under it, and a hammer over it.',
  },
  called: [
    // A rope that somebody has said somebody ought to hang on.
    { thing: 'bellows', on: '^(?:hang|swing|climb|heave|haul|jump|tug|lean|grab|hold|put (?:my |your )?weight)\\b.*\\brope\\b.*$|^(?:work|pump|squeeze|use) (?:the )?bellows$', as: 'pull the rope', whole: true },
    // Glass, by the look of it.
    { thing: 'lie.blackglass', on: '\\b(?:shiny |black |shining |glassy )+(?:thing|stone|rock|glass|lump|object|splinter|shard)\\b|\\bobsidian\\b', as: 'black glass' },
    // Down the lake: the cupboard behind the water, and the stone box in it.
    { thing: 'fall', has: undefined, on: '^(?:reach|put (?:my |your |an |a )?(?:arm|hand)|feel) (?:in|into|inside|behind|through)\\b.*$', as: 'take the treasure', whole: true, unless: 'barrow' },
    { thing: 'fall', on: '^(?:take|get|open|empty|search|look in|look inside|look into) .*\\b(?:cupboard|box|gold|silver|coins|money)$', as: 'take the treasure', whole: true, unless: 'barrow' },
    { thing: 'fall', on: '\\bcupboard\\b', as: 'niche' },
    // Snow lying the way it lies on boards.
    { thing: 'cellar', on: '^(?:dig|clear|scrape|sweep|brush|shovel|move|look at|look under|lift|stand on|step on|kick|hit|touch|feel)\\b.*\\b(?:square|flat|flatter|squarer|boards?|patch)\\b.*$', as: 'dig hatch', whole: true, unless: 'boards' },
    // What robbers have got together, by any name; and a slab that wants a lever.
    { thing: 'lot', on: '^(?:search|loot|rob|ransack|plunder|empty|take|get|steal|go through|look (?:in|inside|through)) (?:the |their |all |everything in the )*(?:heap|pile|things|loot|goods|belongings|stuff|camp|tents?|other people.?s things|lot)$', as: 'take the treasure', whole: true },
    { thing: 'tents', on: '^(?:take|get|steal|loot|go through|look (?:in|inside|through)) (?:the |their |all )*(?:heap|things|loot|belongings|stuff|camp|tents?)$', as: 'look at the tents', whole: true, unless: 'trollheap' },
    { thing: 'barrow', on: '^(?:use|cut|make|find|get|fetch|take|work|put|stick|wedge|chop)\\b.*\\b(?:lever|pole|crowbar)\\b.*$', as: 'push the slab', whole: true },
    { on: '^(?:lever|prise|prize|pry|jemmy|force|heave|push|pull) (?:open (.+)|(.+) open)$', as: 'push $1$2' },
    { thing: 'lot', on: '^(take|get|grab|steal|look at|search|go through) (?:the |some |their |all the )?(?:skins|hides|furs)$', as: '$1 pelts' },
    // Down a chimney, and up it again.
    { thing: 'smoke', on: '^(?:climb|go|get|step|use|descend|take|head)\\b.*\\b(?:rungs?|ladder)\\b.*$', as: 'enter smoke', whole: true },
    { thing: 'bellows', on: '^(?:climb|go|get|use|take|head)\\b.*\\b(?:rungs?|ladder)\\b.*$', as: 'leave', whole: true },
    { thing: 'coal', on: '^(?:climb|go|get|use|take|head)\\b.*\\b(?:rungs?|ladder)\\b.*$', as: 'leave', whole: true },
    // A lock that a blade would get round, however that is put.
    { thing: 'door', on: '^(?:pick|force|jemmy|jimmy|work|prise|pry|cut|hack|get|go) (?:(?:at|round|around|open|out|through) )*(?:the )?lock\\b.*$', as: 'chop the lock', whole: true },
    // What is in the bag, by its plain name.
    { has: 'livecoal', on: '\\b(?:live |living )?(?:coal|coals|ember)\\b', as: 'living coal', unless: 'ember' },
    { has: 'coalcharm', on: '\\b(?:live |living )?(?:coal|coals|ember)\\b', as: 'coal in a cage', unless: 'ember' },
    { has: 'smokedmeat', on: '(?<!^(?:hang|put|store|leave|cook|roast)\\b.*|smoked |dried )\\bmeat\\b', as: 'smoked meat', unless: 'carcass' },
  ],
};

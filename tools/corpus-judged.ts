// How the answers of the corpus (tools/corpus.ts) are judged. Every different answer it got was read,
// and what a reading found is written down here, so that the next run needs nobody to read it.
//
// A line is a miss if it got one of the game's refusals (REFUSED below, or the text of a place's
// asides), unless FAIR says that a refusal is right there; or if it got an answer to some other line,
// which WRONG knows by its words. Lines are matched in lower case, and rooms by their ids.

/** The game's refusals that are not in its text (data/text.ts), as rules and the stuff of things say them. */
export const REFUSED = new RegExp(
  [
    'You think better of it',
    'You try\\. Nothing comes of it',
    'Nobody here (?:wants it|is buying\\.$|is selling that\\.$)',
    'You say it\\. The cold air swallows',
    'You think about carrying .* off, and cannot see how',
    'You look .* over\\. Nobody has written anything there',
    'There is nothing about .* to open or shut',
    'more than you know how to make',
    'There is only your own hut here',
    'The door is the way in, if there is one',
    'It is a little large, and a good walk off',
    'You are not going to dig there',
    'You nod\\. Nods are free',
    'Nobody has asked you anything',
    'Time passes\\.',
  ].join('|'),
);

type Judged = [why: string, line: RegExp, room?: RegExp];

/** Refusals that are true and enough: the thing is not there, or the line could be answered no better. */
export const FAIR: Judged[] = [
  // Past the first wall the country is another than it was when these were typed (data/countries.ts), and what they were said to is not in it.
  ['another country now', /^(?:look at (?:the )?(?:deer|flag|ice|snowshoes)|shoot the deer|take (?:reed root|starwort)|go to (?:the wolf's-beard|fire)|eat the venison|wear snowshoes)$/, /^wild_(?:3_[789]|1_9|-5_8|8_-5)$/],
  // What the tester saw had gone, or not yet come, when the saved game was taken up again.
  ['not there', /^(?:look at|attack|search|shoot|take|open|get) (?:deer|stag|wolf|iska|chest|figure|sack|step|fish|bow|robber|man|tower|bones|grain|coin|grave-goods|doorway|boy|ring|bundle|amber|key|hook|dead|bearskin|bag|letter|bird|ruin|ruins|stonework|carcass|the carcass|cairn|door|sword|the toll-house|box|hare|lamb|garden)$/],
  ['not there', /^(?:look at|search) (?:body|frost|camp)$/, /^(?:tower|wild_2_7|hall)$/],
  ['not there', /^(?:look at|open|cast flame at) (?:shape|coffin|the box|chest|box|rune)$/, /^(?:wild|dolmen)/],
  ['not there', /^(?:open box|open the box|take box|cast flame at (?:box|chest)|knock on door|look in pack|look for grain|read rune|read name|burn body|enter (?:cellar|inn)|go down|take things)$/, /^(?:wild_0_3|wild_-?\d+_-?\d+|dolmen)$/],
  ['not there', /^(?:look at (?:window|step)|read letter)$/, /^hut$/],
  ['nobody there', /^(?:talk to|ask) (?:the )?(?:big man|old reaver|man|robbers|old man|the man|reaver|stranger|figure|dead|hooded woman|kit)\b/],
  ['not there', /^(?:look at curtain|approach stag)$/],
  // Somebody else's, and said so.
  ['not to be taken', /^(?:steal cloak|take shield|open barrel)$/, /^(?:inn|village)$/],
  // What a tester called a picture of the screen, sent to the game by mistake.
  ['not a line', /^smoke-slant$/],
  // Named, and not in the pack.
  ['not carried', /^(?:drink|read|eat|taste|smell|wear|equip|ready|drop|put|stack|use|take off|steal) (?:my |the )?(?:red draught|draught|white book|mend|ward|frost|light|book|book of \w+|tome|singed book|amulet|bread|meat|frostcap|wolf's-beard|hearth-ember|bearskin|mail|(?:iron )?sword|torch|hook|firewood|hides|bottle|log|coals|hood|letter)\b/],
  // The walk over was broken off, by one of the dead going by.
  ['stopped on the way', /^(?:open|take|pick) (?:the )?(?:chest|box|hare|frostcaps|resin|moss)$/, /^wild/],
  // Asked for, and had already.
  ['had already', /^(?:take|get|pick up) (?:flint|wood|hatchet|amulet|pot|arrows|mushrooms|draught|pelt)$/],
  // (Picked up a step sooner than by the tester, who had less breath in the saga as it was then.)
  ['had already', /^take (?:venison|hide|cheese)$/, /^(?:wild_-3_-4|farm)$/],
  ['not carried', /^(?:stack wood|hang food under the eaves)$/, /^(?:wild_(?:1_3|3_-4)|home_.*)$/],
  // Out in the yard, and the player indoors (as the testers could not be), or the other way about.
  ['on the other side of the door', /^look at barrel$/, /^home_/],
  ['on the other side of the door', /^sit on the stool$/, /^wild_1_3$/],
  // The chest is at the other end of the room since, and nobody here walks over to it.
  ['the chest has been moved', /^(?:put the shield in the chest|take the shield)$/, /^home_1_3$/],
  ['the chest has been moved', /^wield sword$/, /^wild_1_3$/],
  ['nothing written', /^read (?:flag|cairn|stone|their mail)$/],
  ['says enough', /^(?:open horn|take bucket|take cloak|dance|wait|wait \w+|pet the dog|shout|talk to guard|show ring to guards|hang smoked meat under eaves|ask about flame|use coals|dig up mound|read stone|push coffin lid)$/],
  // Somebody else's hut wants building first: the one there was not built in this saga.
  ['no second hut', /^(?:stack|hang|light) .*(?:wall|eaves|hut)$/, /^wild_1_3$/],
  ['nothing better to say', /^(?:hug the dead|wear wolf pelt)$/],
  ['the place says why', /^enter hut$/, /^village$/],
  ['not there', /^kneel beside her$/, /^hollow$/],
  ['not there', /^(?:go to chest|catch rabbit)$/],
  ['not carried', /^put (?:the )?(?:hides|pot) (?:on|in) the (?:shelf|chest)$/],
  ['the chest is empty', /^take pelt from chest$/],
  // Seen in the last place, or gone since, or not come yet, or somebody else's supper.
  ['not there', /^(?:look at (?:sheep|the bones|the cairn|the sprig)|take (?:ash|meat))$/, /^wild/],
  ['nobody there', /^(?:talk to the boy|tell them the news)$/, /^camp$/],
  ['nobody there', /^(?:ask about the sledge|where the footprints stopped|ask about rafn)$/, /^(?:wild_1_-6|tarn|wild_3_6)$/],
  ['it is a beast', /^talk to (?:the )?(?:wolf|bear|dead man)$/],
  // Looked for where it was not: a floor above, or below, or in a house a ridge away, or gone home.
  ['not there', /^look at the (?:chest|alcove|lid)$/, /^vault_1_4_[02]$/],
  ['not there', /^(?:shoot the hare|cast flame at the fire|take the red moss)$/, /^(?:crypt_1_4|wild_1_0|dolmen)$/],
  ['nobody there', /^talk to (?:the )?(?:woman with the bow|woodcutter)$/, /^(?:camp|hall)$/],
  ['had none left', /^drop hareskin$/],
  // (She walks up and down while she waits; the road was laid another way round; the wolf was fought, and is dead; what is chosen by the arrow keys in a list is not in the same row now.)
  ['not near', /^talk to torunn$/, /^wild_2_-3$/],
  ['not there', /^look at signpost$/, /^wild_1_-3$/],
  ['not there', /^walk to the wolf$/, /^ridge$/],
  ['never bought', /^smell resin$/, /^wild_0_5$/],
  // (The meat was on the smoke while the tester waited, which a replay does not; the hart keeps clear of a bear's den now.)
  ['had none yet', /^eat smoked meat$/, /^wild_0_-3$/],
  ['not there', /^talk to the hart$/, /^wild_-1_9$/],
  // (Wolves have that ground now, and no bear shares it with them.)
  ['not there', /^cast flame at bear$/, /^wild_2_9$/],
  ['stopped on the way', /^take frostcap$/, /^wild/],
  ['not a line', /^(?:click|nails)$/],
  // Adventurer-7: gone by then or never there, not carried, had already, or answered as well as it can be.
  ['nobody there', /^(?:tell robbers about gorm's offer|ask|greet the dead|ask the hart for summer|greet the hart)$/, /^(?:camp|wild_-2_8|wild_3_9|wild_3_5)$/],
  ['not there', /^(?:shoot the hare|pick the red moss|look at the dog)$/, /^(?:wild_2_8|wild_0_3|wild_-1_5|ford)$/],
  ['not carried', /^(?:drop dough in well|put down the snares|hang the fish|give sheep to gorm)$/],
  ['nobody selling, or buying', /^(?:sell|buy from stall|buy frostcap)$/, /^(?:hut|village|wild_2_9|wild_0_5)$/],
  ['the walk is broken off, and says why', /^take wolf's-beard$/, /^wild/],
  ['had already', /^take deer hide$/, /^wild_3_7$/],
  ['nothing written', /^read the (?:door|cairn)$/, /^wild/],
  // (Wood is not broken off a hut's own stack any more, or with something bad about, so there was none to stack or to give; and what is set down from the pack's own list is not in the same row now.)
  ['had none', /^stack wood$/, /^wild_2_-3$/],
  ['nobody there', /^what was your mother's name$/, /^wild_1_-6$/],
  ['not carried', /^drop (?:greyback cloak|pale blue tome|green tome)$/, /^(?:wild_3_-4|wild_1_3)$/],
  ['says enough', /^(?:take all|flame at the mound|whisper goodnight|wait for somebody to come|no)$/],
  
];

/** Answers that were to something else: what the line was, and the words of the answer that it must not get. */
export const WRONG: [why: string, line: RegExp, got: RegExp, room?: RegExp][] = [
  // -- the wrong thing done
  ['wrong action', /^i am (?:the )?thane/, /flint|Load:|Nothing in the gap|sheet/],
  ['wrong action', /^(?:throw|drop) .* (?:at|to) (?:stag|glint|ice)/, /You put down|nowhere here to keep/],
  ['wrong action', /^make snowball/, /nothing to strike/],
  ['wrong action', /^rub stone/, /rub your hands/],
  ['wrong action', /^carve (?:the |my )?name/, /know how to make/],
  ['wrong action', /^put .* on the shelf$/, /What could|frost off the hides/, /^home/],
  ['wrong action', /^put pot on the shelf$/, /./s, /^(?!home)/],
  ['wrong action', /^scratch out/, /somebody has cut, later/],
  ['wrong action', /^wipe the chalk off/, /rained on/],
  ['wrong action', /^(?:chop wood) with/, /good, and the longsword/],
  ['wrong action', /^look up rafn/, /does not know/],
  ['wrong action', /^put the silver back/, /nobody here who would take/],
  ['wrong action', /^mend snowman/, /footprints/],
  ['wrong action', /^bury dead man|^pray for dead man/, /Up in the rocks/],
  ['wrong action', /^growl/, /keep to their own ground/],
  ['wrong action', /^put cloak on her/, /You leave it be/],
  // -- the wrong thing meant
  ['wrong thing', /^(?:look at|read) (?:log|me|myself)$/, /Within reach|^Warm enough/],
  ['wrong thing', /^take (?:stick|a? ?burning stick from (?:the )?fire)$/, /frozen into one lump/],
  ['wrong thing', /^pet ash$/, /You put your hand as near|Everybody in Hollowmere/],
  ['wrong thing', /^hold out hand$/, /as many clothes/],
  ['wrong thing', /^wish for a dog/, /Ash is not here/],
  ['wrong thing', /^hug snowman/, /says Sigga/],
  ['wrong thing', /^put a stone on/, /out of the wind/],
  ['wrong thing', /^look at the boots/, /[Cc]rowberries/],
  ['wrong thing', /^look at (?:the |my )?greyback cloak/, /off the pegs/],
  ['wrong thing', /^put greyback cloak/, /grey wool cloak/],
  ['wrong thing', /^read book of frost/, /white bubbles/],
  ['wrong thing', /^look at red book/, /One room, mostly books/],
  ['wrong thing', /^look at something dark|^look at dark thing under ice/, /There is no sky|^Boulders/, /^(?!wild_-5_8$)/],
  ['wrong thing', /^ride sheep/, /low farmhouse/],
  ['wrong thing', /^who is here/, /I'm saving it/],
  ['wrong thing', /^put coals on hearth/, /spark into the hearth/, /^village$/],
  ['wrong thing', /^ask marta about her$/, /That's me/],
  // -- asked where, and told something else
  ['where', /^where (?:is|are) (?!marta|hollowmere|here)/, /GO NORTH \(or N|^Robbers, who live|^Pines, close|leave it be|^Pines, .*wall of rock/],
  ['where', /^where is my sheep/, /GO NORTH/],
  // -- asked one thing, and answered another
  ['wrong answer', /what (?:are you|she is) saying|about her lips/, /Runa is down the south road|Bring me that bottle/],
  ['wrong answer', /^(?:accuse marta|you are holding her)/, /colder inside than/],
  ['wrong answer', /^(?:tell|ask) (?:her|woman)\b/, /She is saying the one word/, /^hollow$/],
  ['wrong answer', /^ask asgerd about (?:her )?mother/, /Ask the door|"The mother/],
  ['wrong answer', /^ask asgerd about going home/, /"The home/],
  ['wrong answer', /^ask asgerd about the thaw/, /Ask the door/],
  ['wrong answer', /^(?:ask|tell) eyvind/, /^Halla puts/],
  ['wrong answer', /^tell chief about ragna/, /My mother's up there/],
  ['wrong answer', /^you are relieved|^say you are relieved|^dismissed/, /look of a man waiting|swallows the words/],
  ['wrong answer', /^say (?:thane|hollowmere)/, /swallows the words/],
  ['wrong answer', /^ask marta about (?:the )?last thane/, /the village feeds you/],
  ['wrong answer', /^pay the toll/, /Nobody here is selling/],
  ['wrong answer', /^buy (?:hook|edge)/, /Nobody here is selling/],
];

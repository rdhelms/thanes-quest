// What the great foes under the ground were keeping (their rooms are in depths.ts, and the rule that
// deals these out is `keepings` in behaviours.ts). None of it is made, sold or found anywhere else.
//
// Each foe has three things to be taken, one for each of its kind beaten, in the order here: the
// weapon first, or whatever is most like that foe. After that there is only silver and a draught.

import type { ItemDef } from '../../engine/types';

/** Those of them that are under the towers of the far countries. */
export const farKept = ['greatborer', 'greatclaw', 'hush', 'greatclinker'];

export const spoils: Record<string, string[]> = {
  howeking: ['sunblade', 'sunshield', 'kingring'],
  whitedam: ['timbermaul', 'houndcoat', 'lampcap'],
  cellarer: ['boningknife', 'potlid', 'rathood'],
  watchcaptain: ['watchsword', 'watchhelm', 'watchbow'],
  // Past the first wall (deepfar.ts), one of these to each country.
  greatborer: ['hornblade', 'mosscloak', 'caseshield'],
  greatclaw: ['clawhammer', 'shellhelm', 'grapplers'],
  hush: ['talonspear', 'hushcloak', 'windhorn'],
  greatclinker: ['anvilfist', 'cinderplate', 'livecoal'],
};

export const spoilItems: Record<string, ItemDef> = {
  sunblade: { id: 'sunblade', weight: 6, icon: 'sword', name: 'sun-wheel sword', nouns: ['sunblade', 'sword'], kind: 'weapon', power: 8, mods: { dead: 50 }, look: 'Bronze, the yellow of butter, with a wheel of four spokes on the pommel. It is older than the cold, and there is no green on it. It bites half as deep again into the dead, who seem to know what it is.' },
  sunshield: { id: 'sunshield', weight: 7, icon: 'shield', name: 'sun-faced shield', nouns: ['sunshield', 'shield'], kind: 'shield', power: 25, look: 'Hide over bronze, and on the face of it the sun, with a good many rays. It turns more of a blow than limewood does. Somebody was buried under it, and it has kept the weather off him since.' },
  kingring: { id: 'kingring', weight: 2, icon: 'amulet', name: "king's arm-ring", nouns: ['kingring', 'trinket'], kind: 'trinket', mods: { dmg: 10, armor: 10 }, look: 'Twisted gold, as thick as your thumb, made for an arm a good deal bigger than yours. With it pushed up over the elbow you hit harder and are harder to hit, or stand as if you were.' },
  timbermaul: { id: 'timbermaul', weight: 12, icon: 'hatchet', name: "timberman's maul", nouns: ['timbermaul', 'hammer'], kind: 'weapon', power: 11, mods: { breath: 60, open: 70 }, look: 'For knocking pit-props in under a roof that was already coming down. It takes a deal of breath to swing. Nothing that has been staggered in front of it should count on standing up straight again.' },
  houndcoat: { id: 'houndcoat', weight: 6, icon: 'pelt', name: 'white hide coat', nouns: ['houndcoat'], kind: 'armor', power: 30, warm: 30, wear: { cloak: 'cream', collar: 'cream' }, look: 'A miner\'s coat of thick white hide, hair in. It turns more than mail does, and weighs next to nothing, and it is as warm as a kennel. It smells like one as well.' },
  lampcap: { id: 'lampcap', weight: 1, icon: 'hood', name: "miner's lamp-cap", nouns: ['lampcap'], kind: 'gear', slot: 'head', lights: true, wear: { hood: 'leather' }, look: 'A leather cap, with a lump of something pale out of the seam bound to the front of it where a lamp would go. It shines. It wants no oil, and there is no putting it out, and with it on your head you will not need a torch again.' },
  boningknife: { id: 'boningknife', weight: 1, icon: 'hatchet', name: 'boning knife', nouns: ['boningknife'], kind: 'weapon', power: 7, mods: { breath: -60, open: 100 }, look: 'A kitchen knife, honed until there is not much of it left, and what is left will go anywhere. You could swing it all day. Against something with its guard up it is a kitchen knife. Against something without, it is the end of the matter.' },
  potlid: { id: 'potlid', weight: 3, icon: 'shield', name: 'iron pot-lid', nouns: ['potlid', 'shield'], kind: 'shield', power: 10, mods: { parry: 14 }, look: 'The lid of the biggest pot in somebody\'s kitchen, with a strap riveted across the inside by somebody who had no shield, and needed one that day. It is so light that it is nearly always there in time. From the dents, it worked.' },
  rathood: { id: 'rathood', weight: 1, icon: 'hood', name: 'ratskin hood', nouns: ['rathood'], kind: 'gear', slot: 'head', warm: 14, keeps: ['wind'], mods: { stamina: 40 }, wear: { hood: 'grey' }, look: 'A hood made of a great many rats, with the ears left on. It is warm, it keeps out the wind, and your breath comes back sooner in it, perhaps because you hurry past other people.' },
  watchsword: { id: 'watchsword', weight: 8, icon: 'sword', name: "watch-captain's sword", nouns: ['watchsword', 'sword'], kind: 'weapon', power: 13, look: 'Grey steel, long and quite plain, of a make nobody has the secret of now. The grip is worn to the shape of one hand. Odd would want to hold it, and then he would want to go and sit by himself for a while.' },
  watchhelm: { id: 'watchhelm', weight: 3, icon: 'hood', name: 'watch helm', nouns: ['watchhelm'], kind: 'gear', slot: 'head', mods: { armor: 10 }, wear: { hood: 'metal' }, look: 'An iron cap with a bar down the front for the nose, issued to somebody who was told to look after it, and did. It turns a tenth of what comes at you, on top of whatever else you have on.' },
  watchbow: { id: 'watchbow', weight: 5, icon: 'bow', name: 'watch bow', nouns: ['watchbow', 'bow'], kind: 'bow', power: 8, look: 'A long bow of some dark wood, made to be drawn by a big man standing at a slit in a wall. It hits a good deal harder than Toke\'s, and lets you know about it in the shoulder.' },
  hornblade: { id: 'hornblade', weight: 4, icon: 'sword', name: "borer's-horn blade", nouns: ['hornblade', 'sword'], kind: 'weapon', power: 15, mods: { breath: -30 }, look: 'Half of a pair of horns, as long as your arm and as black as a boot, with an edge that has been through whole trees. It is hollow, and weighs nothing much, and you hardly breathe harder for swinging it.' },
  mosscloak: { id: 'mosscloak', weight: 4, icon: 'pelt', name: 'living moss cloak', nouns: ['mosscloak'], kind: 'wrap', warm: 30, passes: '*', wear: { cloak: 'green', mantle: 'green' }, look: 'Moss, grown all in one piece, thick and soft and still alive. Stand still in it and you are part of the scenery. Nothing that keeps watch will make you out until you are half as far off as it would like. It wants watering now and then, and sees to that itself.' },
  caseshield: { id: 'caseshield', weight: 4, icon: 'shield', name: 'wing-case shield', nouns: ['caseshield', 'shield'], kind: 'shield', power: 34, look: 'One wing-case of the Old Borer, curved like the lid of a trunk, and green and purple by turns as you tip it. An axe goes off it sideways. It is as light as a hat.' },
  clawhammer: { id: 'clawhammer', weight: 11, icon: 'hatchet', name: 'millclaw maul', nouns: ['clawhammer', 'hammer'], kind: 'weapon', power: 18, mods: { breath: 35, open: 60 }, look: 'The last joint of a claw, on a pole of black oak. What it lands on squarely stays landed on, and anything that has left itself open will not get the chance to be sorry. It takes some breath to bring round.' },
  shellhelm: { id: 'shellhelm', weight: 3, icon: 'hood', name: 'shell helm', nouns: ['shellhelm'], kind: 'gear', slot: 'head', keeps: ['wind'], mods: { armor: 16 }, wear: { hood: 'blue' }, look: 'Blue-black, ridged, and shaped as if somebody had been measured for it. It turns a sixth of what comes at you, on top of whatever else you have on. Inside it, faintly, you can always hear water.' },
  grapplers: { id: 'grapplers', weight: 3, icon: 'boots', name: 'clawfoot boots', nouns: ['grapplers', 'boots'], kind: 'gear', slot: 'feet', warm: 16, keeps: ['legs', 'drifts'], mods: { stamina: 35 }, wear: { boots: 'blue' }, look: 'Boots with a row of small hooked claws let into the soles. Ice, drift or wet rock, they take hold and let go when you mean them to, and at the end of a day your legs are still your own.' },
  talonspear: { id: 'talonspear', weight: 6, icon: 'sword', name: 'talon glaive', nouns: ['talonspear', 'spear'], kind: 'weapon', power: 20, mods: { open: 40 }, look: 'One talon, as long as a scythe, on a white ash pole. It makes no noise going through the air. It makes very little going through anything else.' },
  hushcloak: { id: 'hushcloak', weight: 2, icon: 'pelt', name: 'white owl cloak', nouns: ['hushcloak'], kind: 'wrap', warm: 44, keeps: ['wind'], mods: { stamina: 35, armor: 6 }, wear: { cloak: 'white', mantle: 'cream' }, look: 'White feathers as long as you are, that lie down over one another without a sound. The wind goes round it. You keep looking to see whether you still have it on.' },
  windhorn: { id: 'windhorn', weight: 2, icon: 'amulet', name: 'horn of the Hush', nouns: ['windhorn'], kind: 'trinket', mods: { words: 25 }, use: [{ run: 'windhorn' }], offer: { label: 'Blow the horn', say: 'use windhorn', if: [{ any: [{ sky: 'storm' }, { sky: 'veiled' }] }] }, look: 'A horn, white and plain, off nothing you know. Blow it out of doors and it makes no noise at all; and neither, after that, does the weather. Worn at your belt, it lets you say a word again sooner.' },
  anvilfist: { id: 'anvilfist', weight: 13, icon: 'hatchet', name: 'anvil hammer', nouns: ['anvilfist', 'hammer'], kind: 'weapon', power: 25, mods: { breath: 60, open: 40 }, look: 'The horn of the anvil, broken off short, with the arm still on it for a handle. It is warm. It is very much too heavy, and there is nothing in the world that likes being hit with it.' },
  cinderplate: { id: 'cinderplate', weight: 18, icon: 'hide', name: 'cinder plate', nouns: ['cinderplate', 'mail'], kind: 'armor', power: 42, warm: 40, wear: { tunic: 'rock', mail: true, collar: 'fire' }, look: 'Black plates, run rather than hammered, with a dull red showing along the joins when you breathe in. It turns the better part of half a blow, and you will not be cold in it. Snow does not settle on you.' },
  livecoal: { id: 'livecoal', weight: 1, icon: 'amulet', name: 'living coal', nouns: ['livecoal', 'coals'], kind: 'trinket', warm: 24, lights: true, mods: { dmg: 12, regen: 8 }, look: 'It fits in the palm of your hand, in a cage of iron wire, and it does not burn you, though it looks as if it is thinking about it. There is no putting it out. With it on you there is light to see by, wounds close, and your arm feels like somebody else\'s, somebody larger.' },
};

export const spoilNouns: Record<string, string[]> = {
  sunblade: ['sun wheel sword', 'sun sword', 'bronze sword', 'bronze blade'],
  sunshield: ['sun faced shield', 'sun shield', 'bronze shield'],
  kingring: ['kings arm ring', "king's arm-ring", 'arm ring', 'armring', 'gold ring'],
  timbermaul: ['timbermans maul', 'timber maul', 'sledgehammer', 'big hammer'],
  houndcoat: ['white hide coat', 'white coat', 'hide coat', 'coat', 'miners coat'],
  lampcap: ['miners lamp cap', 'lamp cap', 'miners cap', 'leather cap', 'miners lamp'],
  boningknife: ['boning knife', 'knife', 'kitchen knife'],
  potlid: ['iron pot lid', 'pot lid'],
  rathood: ['ratskin hood', 'rat hood', 'rat skin hood'],
  watchsword: ['watch captains sword', 'captains sword', 'watch sword'],
  watchhelm: ['watch helm', 'helmet', 'iron cap', 'iron helm'],
  watchbow: ['watch bow', 'dark bow', 'dead mans bow'],
  hornblade: ['borers horn blade', "borer's-horn blade", 'horn blade', 'horn sword', 'black horn'],
  mosscloak: ['living moss cloak', 'moss cloak', 'green cloak'],
  caseshield: ['wing case shield', 'wing-case shield', 'wing case', 'beetle shield'],
  clawhammer: ['millclaw maul', 'claw maul', 'claw hammer'],
  shellhelm: ['shell helm', 'shell helmet', 'blue helm'],
  grapplers: ['clawfoot boots', 'claw boots', 'clawed boots'],
  talonspear: ['talon glaive', 'glaive', 'talon spear', 'talon'],
  hushcloak: ['white owl cloak', 'owl cloak', 'owl feather cloak'],
  windhorn: ['horn of the hush', 'horn', 'white horn', 'owl horn', 'silent horn'],
  anvilfist: ['anvil hammer', 'anvil maul', 'anvil fist'],
  cinderplate: ['cinder plate', 'black plate', 'slag plate', 'plate armour', 'plate armor', 'plate'],
  livecoal: ['living coal', 'burning coal'],
  borer: ['borers', 'beetle', 'beetles', 'root borer', 'root borers'],
  greatborer: ['old borer', 'great borer', 'big borer', 'big beetle', 'great beetle', 'giant beetle'],
  clawback: ['clawbacks', 'crayfish', 'crab', 'crabs', 'lobster', 'lobsters'],
  greatclaw: ['millclaw', 'great clawback', 'big clawback', 'big crayfish', 'giant crab', 'giant crayfish'],
  stairowl: ['stair owl', 'stair owls', 'owl', 'owls', 'white owl', 'white owls'],
  hush: ['the hush', 'great owl', 'giant owl', 'big owl'],
  clinker: ['clinkers', 'slag man', 'slag men'],
  greatclinker: ['walking forge', 'living forge', 'big clinker', 'great clinker'],
  root: ['curtain of roots', 'root curtain', 'grown over way'],
  shell: ['shells', 'mussel', 'mussels', 'mussel shells', 'heap of shells'],
  pellet: ['pellets', 'owl pellets', 'owl pellet', 'heap of pellets'],
  net: ['nets', 'fishing net', 'frozen nets'],
  bellows: ['great bellows', 'snout'],
  slag: ['molten rock', 'melted rock', 'molten stone', 'melted stone', 'lava', 'channel', 'slag heap', 'slag heaps'],
  howeking: ['king', 'howe king', 'dead king', 'barrow king'],
  whitedam: ['dam', 'white dam', 'white mother'],
  palehound: ['pale hound', 'pale hounds', 'hounds', 'white dog', 'white dogs', 'white hound', 'white hounds'],
  cellarer: ['big rat', 'great rat', 'giant rat', 'rat king', 'king rat'],
  rat: ['rats', 'cellar rat', 'cellar rats', 'vermin'],
  watchcaptain: ['watch captain', 'captain of the watch', 'dead captain'],
  watchman: ['watchmen', 'dead watchman', 'dead watchmen', 'dead watch', 'dead bowman', 'bowman', 'bowmen'],
};

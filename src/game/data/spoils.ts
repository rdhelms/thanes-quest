// What the great foes under the ground were keeping (their rooms are in depths.ts, and the rule that
// deals these out is `keepings` in behaviours.ts). None of it is made, sold or found anywhere else.
//
// Each foe has three things to be taken, one for each of its kind beaten, in the order here: the
// weapon first, or whatever is most like that foe. After that there is only silver and a draught.

import type { ItemDef } from '../../engine/types';

export const spoils: Record<string, string[]> = {
  howeking: ['sunblade', 'sunshield', 'kingring'],
  whitedam: ['timbermaul', 'houndcoat', 'lampcap'],
  cellarer: ['boningknife', 'potlid', 'rathood'],
  watchcaptain: ['watchsword', 'watchhelm', 'watchbow'],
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
  howeking: ['king', 'howe king', 'dead king', 'barrow king'],
  whitedam: ['dam', 'white dam', 'white mother'],
  palehound: ['pale hound', 'pale hounds', 'hounds', 'white dog', 'white dogs', 'white hound', 'white hounds'],
  cellarer: ['big rat', 'great rat', 'giant rat', 'rat king', 'king rat'],
  rat: ['rats', 'cellar rat', 'cellar rats', 'vermin'],
  watchcaptain: ['watch captain', 'captain of the watch', 'dead captain'],
  watchman: ['watchmen', 'dead watchman', 'dead watchmen', 'dead watch', 'dead bowman', 'bowman', 'bowmen'],
};

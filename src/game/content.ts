// Assembles the game's data into one Content record. Nothing here is code the engine depends on:
// swap this file's contents and the same engine runs a different game.

import { big, wanted } from './data/big';
import { feats, renown } from './data/feats';
import type { CharDef, CharSpec, Cond, Content, Effect, EnemyDef, ItemDef, PerkDef, QuestDef, RoomDef, Rule, SpellDef, WordDef } from '../engine/types';
import { chars } from './data/cast';
import { hall, hut, inn } from './data/rooms/inside';
import { bellmere, dolmen, hangtree } from './data/rooms/far';
import { fartown, farroad, hanging, hollow, northgate, oldroad, windend } from './data/rooms/north';
import { barrow, camp, farm, ford, pinewood, ridge, tarn, tower, village } from './data/rooms/world';
import { drawn } from './data/drawn';
import { matter } from './data/matter';
import { spellMatter, spellwork } from './data/spellwork';
import { fight } from './data/fight';
import { frontier } from './data/frontier';
import { crossingFoes, crossingFolk } from './data/crossings';
import { boyWaits, dawn, since } from './data/days';
import { RAGNA_HOME, ragnaFolk } from './data/ragna';
import { music } from './data/music';
import { opening } from './front';
import { fallbacks } from './data/text';
import { vocab } from './data/vocab';
import { cold, coldItems, coldRules, warmthAsked, warmthTopics } from './data/cold';
import { land } from './data/land';
import { thaw } from './data/thaw';
import { forecastAsked, forecastTopics, weather, weatherRules } from './data/weather';
import { brew, brewItems, brewMenus, brewRules, brewTopics } from './data/brew';
import { brewNouns, draughtItems } from '../engine/brew';
import { common } from './data/common';
import { tidings } from './data/tidings';
import { voices } from './data/voices';
import { settle, settleItems, settleMenus, settleNouns, settleOffers, settleRules, settleShop, settlers, settleTopics } from './data/settle';
import { sounds } from './data/sounds';
import { doing } from './data/doing';
import { grave } from './data/grave';
import { tried } from './data/tried';
import { prices } from './data/prices';
import { make, makeItems, makeMenus, makeNouns, makeRules, makeTopics, makeVerbs } from './data/make';
import { brekkaMenu, brekkaTopics, deerHabit, folkMenu, hallaMenu, hallaTopics, tokeMenu, tokeTopics, wildEnemies, wildItems, wildlife, wildNouns, wildOffers, wildRules, wildVerbs } from './data/wildlife';
import { asides, campRules, charDoes, crossingAsides, crossingRules, dogRules, foeDoes, gateRules, hallBare, hallRules, hangingRules, hangtreeRules, hollowRules, innRules, oldroadRules, towerRules, villageRules } from './data/answers';

const tome = (id: string, spell: string, name: string, look: string, learned: string): ItemDef => ({
  id, weight: 2, name, nouns: ['tome', spell], kind: 'tome', look,
  use: [{ teach: spell }, { run: 'study', arg: 20 }, { score: spell === 'flame' ? 5 : 2, id: `spell.${spell}` }, { say: learned }, { note: `Tip: CAST ${spell.toUpperCase()} to use it, by itself or AT something.` }],
  offer: { label: `Read the book of ${spell[0].toUpperCase()}${spell.slice(1)}`, say: `read ${spell}`, if: [{ not: { knows: spell } }] },
});

const items: Record<string, ItemDef> = {
  ...coldItems,
  ...wildItems,
  ...makeItems,
  ...settleItems,
  ...brewItems,
  // Every draught that can be brewed from what grows wild.
  ...draughtItems(brew),
  log: { id: 'log', weight: 0, keep: 'You chose it with some care, and you know whose hearth it is for.', name: 'dry log', nouns: ['log'], kind: 'misc', look: 'A split pine log, dry all through, and a fistful of kindling you split off it. It ought to burn well. Nothing does, here.' },
  flint: {
    id: 'flint', weight: 0, keep: 'It is Halla\'s. You mean to give it back, not leave it in the snow.', name: 'flint and steel', nouns: ['flint'], kind: 'misc',
    look: 'A flint and a curl of steel on a thong, worn bright where a thumb goes.',
    use: [{ cmd: 'light hearth' }],
  },
  coals: {
    id: 'coals', weight: 0, keep: 'Three coals from the last fire in Hollowmere. You would not put them down in the snow.', name: 'horn of coals', nouns: ['coals'], kind: 'misc',
    look: "A cow's horn, stopped with clay, with three coals from Halla's fire in it. They are still red.",
  },
  bottle: {
    id: 'bottle', weight: 0, keep: 'It is for the girl under the furs. It is not going anywhere but the Elder\'s hall.', name: 'black bottle', nouns: ['bottle', 'tonic'], kind: 'misc',
    look: "A stone bottle, stopped, and still warm from Runa's pot. It will mend the girl, Runa said, if she can swallow it.",
    use: [{ say: 'It is not yours to drink. Three frostcaps and a long night went into it, and it is for a girl of seven.' }],
  },
  ring: {
    id: 'ring', weight: 0, keep: 'It does not come off as easily as it went on.', name: 'brass ring', nouns: ['ring'], kind: 'misc',
    look: 'A plain ring of brass, old, and worn smooth by a good many hands. It was on Marta\'s finger. It fits.',
    don: [{ say: 'It is on your finger, where Marta put it. You turn it. It is worn smooth, inside and out.' }],
  },
  hatchet: { id: 'hatchet', weight: 4, icon: 'hatchet', name: 'hatchet', nouns: ['hatchet'], kind: 'weapon', power: 4, look: 'A wood-hatchet with a nicked edge. Made for kindling, but it has no opinions about what it splits.' },
  sword: { id: 'sword', weight: 6, name: 'iron sword', nouns: ['sword'], kind: 'weapon', power: 7, look: 'Plain iron, well kept. Odd made it before his forge died, and it shows: every line of it is impatient.' },
  bow: { id: 'bow', weight: 4, name: 'hunting bow', nouns: ['bow'], kind: 'bow', power: 5, look: "Toke's yew bow. It comes with a quiver that never seems to run dry, which you have decided not to question." },
  longsword: { id: 'longsword', weight: 8, name: 'steel longsword', nouns: ['sword', 'longsword'], kind: 'weapon', power: 10, look: 'Steel, not iron: brighter, longer, and balanced so that it seems to want to move. Odd is quietly proud of it.' },
  mail: { id: 'mail', weight: 20, name: 'mail shirt', nouns: ['mail'], kind: 'armor', power: 25, wear: { mail: true }, look: 'A shirt of riveted rings. It weighs as much as a small sheep and turns a quarter of what hits you.' },
  token: { id: 'token', weight: 1, name: 'wolf-tooth token', nouns: ['token', 'trinket'], kind: 'trinket', mods: { dmg: 12 }, look: "A wolf's eye-tooth on a thong, drilled and carved with a single line. Whoever wore it struck harder for it, or believed they did, which in a fight comes to the same thing." },
  torc: { id: 'torc', weight: 2, name: 'iron torc', nouns: ['torc', 'trinket'], kind: 'trinket', mods: { armor: 8 }, look: 'A neck-ring of twisted iron, heavy and cold. It was made to turn the one blow that mail does not cover.' },
  hearthstone: { id: 'hearthstone', weight: 1, name: 'hearthstone', nouns: ['hearthstone', 'trinket'], kind: 'trinket', mods: { regen: 14 }, look: 'A river pebble that somebody kept in a fire for a year and a day. It is still warm. Held against a wound, it seems to remind the flesh what it was like to be whole.' },
  brooch: { id: 'brooch', weight: 1, name: 'moon-silver brooch', nouns: ['brooch', 'trinket'], kind: 'trinket', mods: { mana: 70 }, look: 'A cloak-pin of pale silver, set with a chip of something that holds the light. Spells come back to its wearer sooner than they should.' },
  harefoot: { id: 'harefoot', weight: 1, name: "hare's foot", nouns: ['harefoot', 'trinket'], kind: 'trinket', mods: { stamina: 50 }, look: "A white hare's foot on a cord, for luck and for wind. Its last owner must have run out of one or the other." },
  antlers: { id: 'antlers', weight: 1, name: "hart's-horn charm", nouns: ['antlers', 'trinket'], kind: 'trinket', mods: { stamina: 40, regen: 10 }, look: "A tine from the white hart's antler, pierced for a cord. Whoever wears it does not tire as other people tire, and mends a little as they walk." },
  ember: {
    id: 'ember', weight: 0, keep: 'You would sooner leave your own hand behind. It is the way home.', name: 'hearth-ember', nouns: ['ember'], kind: 'misc', dear: 'There is no other, and no getting it back.',
    look: "A little box of horn. Inside, on a bed of ash, one coal from the Elder's hearth. A coal knows its own hearth: breathe on it and it brings you back to that one. It takes one, and what one can carry. The box is warm in your hand. As far as you know, nothing has ever been made to bring you back anywhere.",
    use: [{ run: 'emberHome' }],
    offer: { label: 'Breathe on the coal', say: 'use ember', if: [{ quiet: true }, { afield: true }, { due: 'ember.ready' }] },
  },
  glove: { id: 'glove', weight: 0, keep: 'It was made for somebody, and you are only carrying it to him.', name: 'grey glove', nouns: ['glove'], kind: 'misc', look: "A man's glove of good grey wool, the left. Somebody knitted it with care a long time ago, and it has never been worn.", don: [{ say: 'It was knitted for one hand in particular, forty years ago, and yours is not the hand. You fold it away again.' }] },
  spear: { id: 'spear', weight: 10, name: 'boar-spear', nouns: ['spear'], kind: 'weapon', power: 12, look: "Ivar's boar-spear: an ash shaft as thick as your wrist, and a blade like a willow leaf. It has stopped things a good deal bigger than you." },
  oldcloak: {
    id: 'oldcloak', weight: 3, icon: 'pelt', name: 'grey wool cloak', nouns: ['bearcloak'], kind: 'wrap', warm: 20, wear: { cloak: 'grey' },
    look: 'An old grey cloak off the pegs of an empty hut, thick wool, and stiff with smoke. It keeps out a good part of the wind.',
    don: [{ say: 'You put the grey cloak on over everything else and pull it close. The wind has to work for it now.' }],
  },
  bearcloak: { id: 'bearcloak', weight: 10, name: 'greyback cloak', nouns: ['bearcloak'], kind: 'armor', power: 35, warm: 45, wear: { cloak: 'fur', collar: 'fur' }, look: "A cloak of the Greyback's hide, grey fur outward, stitched by Brekka with sinew. It turns a blade nearly as well as mail and weighs half as much, and it is the warmest thing you have ever had on your back. It still smells faintly of bear." },
  tonic: {
    id: 'tonic', weight: 1, name: "Runa's tonic", nouns: ['tonic'], kind: 'potion', consumed: true,
    look: 'A thumb-sized bottle of something black, stoppered with wax. Runa says it puts back what the cold takes out, and that it stays put back.',
    use: [{ run: 'tonic' }, { learn: 'herb:mend' }, { learn: 'herb:warm' }, { say: 'It tastes like the bottom of a well. For a moment you can feel every one of your bones. Then they feel stronger than they did, and warm all through, as if you had been sitting by a fire since morning.' }],
  },
  bar: {
    id: 'bar', weight: 12, icon: 'silver', name: 'bar of old silver', nouns: ['bar'], kind: 'misc',
    look: 'Old silver, run in a mould, as long as your forearm. It is no use to you as it is. A smith would give good coin for it; the thing is to get it to one.',
  },
  bearskin: {
    id: 'bearskin', weight: 15, icon: 'pelt', name: 'white bearskin', nouns: ['bearskin'], kind: 'wrap', warm: 35, wear: { mantle: 'white', cloak: 'white' }, look: 'The pelt of a snow bear, white as the drifts and heavy as a door. Worth real silver to anyone who has to sleep cold; and worn, it keeps the wind off like a wall.',
    don: [{ say: 'You get the bearskin round your shoulders, which takes some doing, and pull it close. It is like wearing a door; and like a door, it keeps the wind out.' }],
  },
  toyhorse: {
    id: 'toyhorse', weight: 0, keep: 'It seemed wrong to leave it out in the snow by itself. It still does.', name: 'carved horse', nouns: ['horse'], kind: 'misc',
    look: 'A horse the length of your hand, carved from pine by somebody patient. One ear has been chewed, by somebody small.',
    don: [{ say: 'It is a horse. It is not a hat.' }],
  },
  // Toke's dog, at your heel. She is not so much carried as following.
  dog: {
    id: 'dog', weight: 0, keep: 'She will not be left. She has been left once this winter.', name: 'grey dog', nouns: ['dog', 'ash'], kind: 'misc',
    look: 'A grey bitch, thin as a rake, keeping close to your heel. There is a collar of plaited leather half grown into the fur of her neck. Every so often she stops and lifts her nose toward the village.',
    don: [{ say: 'She is a dog. She declines to be worn.' }],
  },
  collar: {
    id: 'collar', weight: 0, keep: 'Somebody plaited it. You are not leaving it in the snow.', name: 'plaited collar', nouns: ['collar'], kind: 'misc',
    look: 'A dog\'s collar, plaited from three strips of leather by somebody who knew how. It is worn smooth on the inside, and there is grey fur caught in the plait.',
    don: [{ say: 'It is a dog\'s collar, and it was made for one dog in particular.' }],
  },
  ewe: {
    id: 'ewe', weight: 0, keep: 'She leans on your leg with her whole weight and declines to be left. Somebody is expecting her.', name: 'stray ewe', nouns: ['sheep'], kind: 'misc',
    look: "She is not so much carried as accompanying. She has Gorm's mark on her fleece, and opinions about your pace.",
  },
  cheese: {
    id: 'cheese', weight: 1, name: "Gorm's cheese", nouns: ['cheese'], kind: 'food', consumed: true,
    look: 'A small hard cheese in a cloth, the colour of old candles. It smells strongly of sheep.',
    use: [{ heal: 12 }, { say: 'Hard, yellow, and sharp enough to make your eyes water. It was made from the milk of three discouraged ewes, and it is the best cheese you have ever eaten.' }],
  },
  venison: {
    id: 'venison', weight: 5, plural: 'haunches of venison', name: 'haunch of venison', nouns: ['venison'], kind: 'food', consumed: true,
    look: 'A haunch of red deer, frozen hard already. Halla would give silver for it. So would your own stomach.',
    use: [{ heal: 16 }, { say: 'You carve off strips and eat them half frozen, the way hunters do. It is the best meal you have had since you came north.' }],
  },
  herb: {
    id: 'herb', weight: 1, name: 'frostcap', nouns: ['herb'], kind: 'food', consumed: true, icon: 'frostcap',
    look: 'A small pale mushroom that grows under snow where the ground is sheltered. Bitter, and good for what ails you.',
    use: [{ heal: 8 }, { say: 'It tastes of cold earth and old pennies. Something in you eases all the same.' }],
  },
  pelt: {
    id: 'pelt', weight: 3, icon: 'pelt', name: 'wolf pelt', nouns: ['pelt'], kind: 'wrap', warm: 20, wear: { mantle: 'fur' }, look: 'A grey wolf pelt, thick with winter fur. Somebody in the village will give silver for it. Worn round the shoulders, fur in, it would keep some of the wind out.',
    don: [{ say: 'You pull the pelt round your shoulders, fur in. It smells of wolf, and it keeps some of the wind out.' }],
  },
  shield: { id: 'shield', weight: 6, name: 'round shield', nouns: ['shield'], kind: 'shield', look: 'Limewood and hide, with an iron boss. It has no paint on it yet. Earn some.' },
  torch: {
    id: 'torch', weight: 1, icon: 'torch', name: 'pitch torch', nouns: ['torch'], kind: 'misc',
    look: 'A stick wound with pitch-soaked rag, waiting for a spark.',
    use: [{ run: 'lightTorch' }],
  },
  potion: {
    id: 'potion', weight: 1, name: 'red draught', nouns: ['potion'], kind: 'potion', consumed: true,
    look: 'Something red in a stoppered flask. It smells of iron and summer.',
    use: [{ heal: 25 }, { warm: 10 }, { say: 'It tastes the way a hearth feels. Your wounds ease.' }],
  },
  grain: { id: 'grain', weight: 0, keep: 'Gorm\'s whole spring is in that sack. You are not putting it down anywhere but on his floor.', name: 'sack of seed grain', nouns: ['grain'], kind: 'misc', look: "A heavy sack with a G in a ring burned into it. Gorm's whole spring is in here." },
  amulet: { id: 'amulet', weight: 0, keep: 'It went into the ice once. It is not going to be put down again until it is in his hand.', name: 'silver amulet', nouns: ['amulet'], kind: 'misc', look: 'A moonstone on a silver chain. Forty years in the ice have not dimmed it. It is faintly warm.',
    don: [{ say: 'You hold it up by the chain, and find you cannot. It was put round one neck, once, by one pair of hands, and you are only carrying it home.' }],
  },
  // What the pack is carried in. Each lets a Thane carry more, for good.
  trappack: {
    id: 'trappack', weight: 0, carry: 20, keep: 'Brekka would know. Somehow, from two ridges off, she would know.', name: "Brekka's pack", nouns: ['pack'], kind: 'misc', icon: 'sack', don: [{ say: 'It is on your back, and has not been off it since Brekka pulled the strap tight.' }],
    look: 'A pack of hide, sewn so close that the stitches have to be looked for, with a frame of willow in the back and a strap across the chest. Somebody\'s whole evening went into it. It rides high and close, and takes a good deal more than your old one ever did without once complaining about it.',
  },
  frame: {
    id: 'frame', weight: 0, carry: 15, keep: 'Somebody carried it forty winters before you. You can manage a few more.', name: "pedlar's frame", nouns: ['frame'], kind: 'misc', icon: 'sack', don: [{ say: 'It is on your back already, and your pack rides on it.' }],
    look: 'Two uprights of ash, bent and pegged, with a shelf at the foot and straps of plaited hide worn dark by somebody\'s shoulders. Burned into the crossbar: ELDMARK TO THE COAST AND BACK, FORTY WINTERS. Your pack rides on it now, with room to spare.',
  },
  tomeFlame: tome('tomeFlame', 'flame', 'singed tome', 'A book with scorched edges. The title page reads: FLAME, and How to Mean It.', 'The letters crawl, then settle. You understand, suddenly, how fire is spoken to. It is mostly a matter of tone.'),
  tomeFrost: tome('tomeFrost', 'frost', 'pale blue tome', 'A book bound in pale hide, cold to the touch. FROST: A Slowing.', 'Your breath smokes as you read. When you close the book the cold stays in your hands, waiting.'),
  tomeMend: tome('tomeMend', 'mend', 'small green tome', 'A small green book, soft with handling. MEND: On Putting Back.', 'It is less a spell than a kindness with rules. You find you know them now.'),
  tomeLight: tome('tomeLight', 'light', 'slim white tome', 'A slim white book. LIGHT: A Small Spell and a Kind One.', 'The page seems brighter than the room. When you look up, a little of it comes with you.'),
  tomeWard: tome('tomeWard', 'ward', 'grey tome', 'A book bound in grey iron-cloth. WARD: Against What Is Coming.', 'You feel the air around you consider hardening, and wait to be asked.'),
};

const robber: Effect[] = [{ add: 'bandits.killed', n: 1 }, { gold: 3 }, { chance: 0.25, do: [{ give: 'potion', took: 'There was a red draught on the body.' }] }];
/** A reaver out in the wild carries a key on a thong, for a door a long way off. */
const reaver: Effect[] = [...robber, { set: 'reaver.key' }];

const enemies: Record<string, EnemyDef> = {
  ...wildEnemies,
  wolf: {
    id: 'wolf', leaves: 'meat', name: 'wolf', nouns: ['wolf'], ai: 'wolf', hp: 14, dmg: 5, speed: 2.1, run: 2.7,
    spec: { body: 'wolf', skin: 'fur', hair: 'fur', hairStyle: 'short', tunic: 'fur', legs: 'fur', boots: 'fur' },
    look: 'Lean and grey, with its ribs showing, and its eyes on you.',
    notice: 'A wolf lifts its head, looks at you, and comes, low and quick.',
    strikes: 'A wolf has its teeth in you.',
    about: ['A wolf is nosing about in the snow, and has not seen you.', '%s are nosing about in the snow, and have not seen you.'],
    keeps: ['A wolf stands over something it has killed, and watches you across it.', '%s stand over something they have killed, and watch you across it.'],
    dead: 'A dead wolf, stiffening already. Its ribs show worse now than they did.',
    kills: 'The wolf was hungry, and you were slow.',
    death: [{ add: 'wolves.killed', n: 1 }, { chance: 0.6, do: [{ give: 'pelt', took: 'You take the pelt.' }] }],
  },
  // Toke's dog, gone wild with the pack in the pinewood. She answers to her name, from anybody who knows it.
  ash: {
    id: 'ash', cows: true, name: 'grey dog', nouns: ['dog', 'wolf', 'ash'], ai: 'wolf', alone: true, hp: 11, dmg: 3, speed: 2.1, run: 2.7,
    spec: { body: 'wolf', size: 0.85, skin: 'grey', hair: 'grey', hairStyle: 'short', tunic: 'grey', legs: 'grey', boots: 'grey', collar: 'leather' },
    look: 'Not a wolf. A grey bitch, as thin as the wolf she runs with, with a collar of plaited leather half grown into the fur of her neck. Somebody made that collar. She keeps her eyes on you, and her ears go back and forward as if she were listening for something that is not being said.',
    notice: 'A wolf gets up under the pines, and something smaller, with a collar.',
    strikes: 'The grey dog has your arm, and lets go again at once, as if she had not meant to.',
    dead: 'A grey bitch, dead under the pines, as thin as any wolf. There is a pale ring in the fur of her neck where a collar was.',
    kills: 'The last thing you see is the grey dog, standing over you, with her head on one side.',
    death: [{ set: 'ash.dead' }, { set: 'wolves.news', to: ' The grey dog is dead, and you have her collar.' }, { give: 'collar' }, { note: 'She had a collar on, of plaited leather, half grown into her ruff. You take it.' }],
  },
  bandit: {
    id: 'bandit', leaves: 'silver', name: 'bandit', nouns: ['bandit', 'reaver'], ai: 'melee', hp: 22, dmg: 6, speed: 1.2, run: 2.4,
    spec: { skin: 'skin', hair: 'brown', hairStyle: 'hood', beard: true, tunic: 'grey', legs: 'leather', boots: 'fur', cloak: 'leather', armed: true },
    look: 'A hard-faced man in a cloak cut for somebody shorter, with a sword in his hand. He has not taken his eyes off your pack.',
    hail: '"Everything you\'re carrying," he says, "and then we\'ll see."',
    notice: 'A man with a sword is coming, looking at your pack, not your face.',
    strikes: 'The bandit\'s sword finds you.',
    about: ['A man with a sword is standing about, and has not seen you.', '%s are standing about, and have not seen you.'],
    keeps: ['A man with a sword keeps to his own ground, and watches you.', '%s keep to their own ground, and watch you.'],
    dead: 'A man in a cloak too short for him, dead in the snow. Round his neck, on a thong, is a big iron door-key, worn bright with handling.',
    kills: 'The bandit goes through your pockets, finds almost nothing, and is briefly sorry he bothered.',
    death: [...reaver],
  },
  archer: {
    id: 'archer', leaves: 'silver', name: 'bandit archer', nouns: ['bandit', 'reaver'], ai: 'archer', hp: 14, dmg: 5, speed: 1,
    spec: { skin: 'skin', hair: 'brown', hairStyle: 'hood', tunic: 'green', legs: 'leather', boots: 'fur', cloak: 'green' },
    look: 'A thin robber with a short bow, who keeps their distance and means to go on keeping it.',
    hail: '"Put it all down and walk on," says the robber, and nocks another arrow to help you decide.',
    notice: 'Somebody with a bow has seen you, and is drawing.',
    strikes: 'An arrow, from the one with the bow.',
    about: ['Somebody with a bow is about, and has not seen you.', '%s are about, and have not seen you.'],
    keeps: ['Somebody with a bow keeps to their own ground, an arrow on the string, watching you.', '%s keep to their own ground, arrows on the string, watching you.'],
    dead: 'A thin robber, dead, with the short bow still in one hand and the arrows spilled out of the quiver. There is a door-key on a thong round the neck.',
    kills: 'The one with the bow comes over at last, and stands looking down at you, nocking another arrow in case.',
    death: [...reaver],
  },
  // The one who keeps the watchtower: a robber with a fire, who wants the road left to him and his fire to himself.
  lookout: {
    id: 'lookout', name: 'camper', nouns: ['bandit', 'camper', 'man'], ai: 'archer', hp: 14, dmg: 5, speed: 1,
    spec: { skin: 'skin', hair: 'brown', hairStyle: 'hood', tunic: 'green', legs: 'leather', boots: 'fur', cloak: 'green' },
    look: 'A thin man in green, with a short bow and an arrow on the string. He has not sat down since you came in sight, and he has not taken his eyes off you.',
    keeps: ['The man by the fire keeps to it, with an arrow on the string, and watches you.', '%s keep to their fire, and watch you.'],
    warn: '"Far enough," calls the man by the fire. He has an arrow on the string. "The road\'s yours, and the stone. The fire\'s mine."',
    hail: '"That\'s near enough to talk." The bow does not come down. "Everything in this camp was somebody else\'s once, and none of it was ever yours. The road\'s yours, and the stone. Go on up it."',
    topics: {
      hearth: [
        { if: [{ flag: 'tower.still' }], say: '"Whatever it was you did to my fire, don\'t do it again." He looks at it, and back at you. "It got up. I\'d like to know why it lay down."' },
        { say: '"Mine. I carried every stick of it up from the trees, and I\'ll carry the next lot. There\'s heather enough by the stone, if you want one of your own."' },
      ],
      iska: [
        { if: [{ flag: 'tower.still' }], say: '"So that was you." The arrow comes up an inch. "I\'ve sat in the lee of that stone since the leaves came down, and it never did a thing to me. You put your hand on it and said one word, and my fire lay down like a dog. Keep your mouth shut near my camp."' },
        { say: '"Never heard it. There are marks on the stone, if that\'s what you\'re after. I can\'t read them, and I don\'t want to."' },
      ],
      word: [
        { if: [{ flag: 'tower.still' }], say: '"Whatever it was you said, I\'d sooner you didn\'t say it twice."' },
        { say: '"I\'ve no words for you. Go on up the road."' },
      ],
      menhir: '"It was here when I came, and it\'ll be here when I\'ve gone. If you want it, it\'s yours. Leave the fire."',
      rune: '"Somebody cut them a long time ago, and nobody\'s needed them since. They don\'t keep the snow off."',
      path: '"South, to the herb-wife\'s. North, back where you came from. Either way, it\'s away from me."',
      runa: '"The herb-wife? She keeps to her side of the ford and I keep to mine." He moves his shoulders. "She left a pot of salve on the stone once, in the autumn. I don\'t know what she wanted for it."',
      village: [
        { if: [{ flag: 'hearth.lit' }], say: '"There\'s more smoke over that way than there was. Somebody found some wood." He does not sound as if he believes it.' },
        { say: '"Hollowmere? I can see the smoke of it from the ridge. Less of it every day. I\'ve no business there."' },
      ],
      pack: '"Not mine, if that\'s what you\'re asking. They were people\'s who went on up the road without them." He does not say which way they went, or whether they got there.',
      work: '"Nobody\'s paying me to sit here, if that\'s what you\'re asking. Nobody\'s paying you to stand there, either, I\'d guess."',
      weather: '"Colder every night since midwinter. That\'s why I don\'t share the fire."',
      snow: '"Colder every night since midwinter. That\'s why I don\'t share the fire."',
      wolf: '"They come as far as the firelight and no further. The same goes for you."',
      bow: '"It\'s strung, and it\'s pointed at you. That\'s all you need to know about it."',
      name: '"No." That is the whole of the answer.',
      tower: '"The stair fell in before my grandfather\'s time. It keeps the wind off one side, and that\'s all it\'s good for."',
    },
    notice: 'The man by the fire has drawn on you.',
    strikes: 'An arrow from the man by the fire.',
    dead: 'The camper, dead by his own fire, with the short bow still in one hand.',
    kills: 'The man by the fire goes through your pockets, finds almost nothing, and goes back to his fire.',
    death: [...robber],
  },
  wight: {
    id: 'wight', name: 'dead walker', nouns: ['wight'], ai: 'wight', undead: true, drift: true, hp: 34, dmg: 9, speed: 0.75,
    hail: 'It does not answer. It has turned off its way to come at you.',
    notice: 'One of the dead has stopped walking. It turns, slowly, toward you.',
    about: ['One of the dead is walking north, and has not turned for you.', '%s are walking north, and have not turned for you.'],
    under: ['One of the dead is walking to the wall and back, in the dark, as if it had been told to wait. It has not turned for you.', '%s are walking up and down in the dark, from wall to wall, and have not turned for you.'],
    also: [
      {
        look: 'One of the dead, in the clothes it died in, with its hands hanging open at its sides. It walks as if the ground were sloping up in front of it and had been for years.',
        about: ['One of the dead is going by, north, at the pace of somebody with a long way still to go. It has not turned for you.', '%s are going by, north, at the pace of people with a long way still to go. They have not turned for you.'],
      },
      {
        look: 'One of the dead, with snow on its shoulders that it has not shaken off. Its eyes are on the north, and on nothing nearer.',
        about: ['One of the dead is walking north with snow on its shoulders, and has not looked round at you.', '%s are walking north with snow on their shoulders, and have not looked round at you.'],
      },
    ],
    strikes: 'The dead thing\'s blow lands, and the cold of it goes in further than the blade.',
    spec: { skin: 'wight', hair: 'white', hairStyle: 'short', beard: true, tunic: 'rock', legs: 'rock', boots: 'rock', cloak: 'fur', eyes: 'glow', hunch: true, armed: true, bias: -1, outline: 'ice', ragged: true },
    dead: 'One of the dead, lying where it went down, with its face to the north. For now.',
    look: 'One of the dead, with frost in its beard. It has the walk of somebody who has been going to the same place for a long time and is no nearer.',
    kills: 'The dead thing is cold, and then everything is. In a while you get up again, with frost in your hair, and find that you too have somewhere to be.',
    death: [{ gold: 6 }, { note: 'It goes down and lies still. For now. There was old silver on it.' }],
  },
  deer: {
    id: 'deer', name: 'red deer', nouns: ['stag'], ai: 'prey', hp: 5, dmg: 0, speed: 2.5,
    habit: deerHabit,
    spec: { body: 'deer', size: 1.15, skin: 'leather', hair: 'leather', hairStyle: 'short', tunic: 'leather', legs: 'leather', boots: 'leather' },
    look: 'A red stag, scraping at the snow for what is under it. It has not seen you yet. The moment it does, it will be somewhere else.',
    about: ['A red stag is scraping at the snow for what is under it. It has not seen you yet.', 'Red deer are scraping at the snow for what is under it. They have not seen you yet.'],
    also: [
      {
        look: 'A red stag with a head of antlers like a thorn bush, nosing under the snow. Its ears go round, one and then the other. It has not seen you yet. When it does, it will not stay to make sure.',
        about: ['A red stag is nosing under the snow, with its ears going round. It has not seen you yet.', 'Red deer are nosing under the snow, with their ears going round. They have not seen you yet.'],
      },
      {
        look: 'A red stag, standing quite still with its head up and its breath going straight up in the cold, listening to something a long way off. It has not seen you yet. The moment it does, it will be somewhere else.',
        about: ['A red stag is standing with its head up, listening to something a long way off. It has not seen you yet.', 'Red deer are standing with their heads up, listening to something a long way off. They have not seen you yet.'],
      },
    ],
    kills: '',
    death: [{ set: 'deer.killed' }, { give: 'venison', took: 'Venison, and the hide. Tonight you eat like a jarl.' }, { give: 'deerhide' }],
  },
  whitehart: {
    id: 'whitehart', name: 'white hart', nouns: ['stag', 'whitehart'], ai: 'prey', hp: 13, dmg: 0, speed: 2.9,
    does: {
      bow: [{ say: 'You bow. The white hart looks at you for as long as it takes, and then the great head goes down, antlers and all, and comes up again. It may only have been after something to eat.' }],
      talk: [{ say: 'You say good day to it, there being nobody about to hear. One ear comes round to you, and stays.' }],
      pray: [{ say: 'You go down on one knee. When you look up it has come a step nearer, or the light has changed.' }],
      give: [{ say: 'You hold it out on the flat of your hand. The white hart looks at it, and at you, very kindly, and stays where it is.' }],
      follow: [{ say: 'You take a step after it. It takes one away, no faster. It could keep this up all day, and you could not.' }],
      thank: [{ say: 'You thank it. It seems the thing to do. The hart breathes out, and the breath hangs there after it has turned its head.' }],
      sing: [{ say: 'You sing it the one verse you know. It hears you out, which is more than most have.' }],
      pet: [{ say: 'You put a hand out. There is a good deal of ground between you, and it means to keep all of it.' }],
      else: [{ say: 'The white hart stands and looks at you, without fear, and waits to see what you will do.' }],
    },
    spec: { body: 'deer', size: 1.4, skin: 'cream', hair: 'cream', hairStyle: 'short', tunic: 'cream', legs: 'cream', boots: 'cream' },
    look: 'A hart as white as the drifts, and half as tall again as any deer has a right to be. It lifts its head and looks straight at you, without fear, the way a king looks at somebody who has come to ask for something.',
    about: ['A white hart is standing in the snow, half as tall again as any deer, looking at you.', '%s are standing in the snow, looking at you.'],
    kills: '',
    death: [{ give: 'antlers' }, { give: 'venison', n: 2 }, { set: 'hart.killed' }, { say: 'The white hart runs a dozen strides with your arrows in it, and then, quite slowly, kneels. You stand over it for a long time before you take out your knife. Hunters in this country go their whole lives without seeing one.' }],
  },
  bear: {
    id: 'bear', leaves: 'meat', name: 'snow bear', nouns: ['bear'], ai: 'melee', reach: 30, hp: 48, dmg: 11, speed: 1.1, run: 2.5,
    spec: { body: 'bear', size: 1.5, skin: 'cream', hair: 'cream', hairStyle: 'short', tunic: 'cream', legs: 'cream', boots: 'cream' },
    dead: 'The bear, dead, like a drift with fur on it.',
    look: 'A bear the colour of the drifts, with a head like an anvil. It was asleep until you came. It would like you to know that.',
    notice: 'A drift gets up. It is a bear, and it has seen you.',
    strikes: 'The bear\'s paw comes round like a door in a gale.',
    about: ['A heap of snow out in the open has a slow breath going in and out of it. It is a bear, asleep, the colour of the drifts.', '%s lie asleep in the open, the colour of the drifts.'],
    keeps: ['A snow bear keeps to its own ground, with its head low, watching you. It has not come at you. It would rather not have to.', '%s keep to their own ground, heads low, watching you.'],
    fell: 'The bear goes down like a drift falling in.',
    kills: 'The bear does not hurry, because it does not have to. Afterwards it goes back to sleep.',
    death: [{ give: 'bearskin', took: 'You take the great white pelt.' }],
  },
  greyback: {
    id: 'greyback', firm: true, name: 'the Greyback', nouns: ['bear', 'greyback'], ai: 'melee', alone: true, reach: 34, hp: 110, dmg: 15, speed: 1.2, run: 2.2,
    spec: { body: 'bear', size: 1.85, skin: 'fur', hair: 'fur', hairStyle: 'short', tunic: 'fur', legs: 'fur', boots: 'fur' },
    look: 'A grey bear the size of a hay-cart, old, with his ribs showing through the fur. A white scar runs across his face from brow to jaw, and the eye under it is white as well. He is in no hurry at all.',
    notice: 'The Greyback has seen you. He does not hurry.',
    fell: '',
    strikes: 'The Greyback hits you.',
    kills: "The Greyback adds you to the list of things he has taken from other people's trap-lines.",
    death: [{ quest: 'greyback', stage: 2 }, { score: 6, id: 'greyback.kill' }, { set: 'goal.greyback', to: false }, { run: 'mark', arg: 'brekka' }, { say: 'The Greyback goes down like a wall falling. For a moment the crags are very quiet. Then, somewhere, a crow starts telling everyone.' }],
    fed: [
      { set: 'greyback.fed' }, { set: 'greyback.news', to: 'The Greyback is old, and blind on one side. You have fed him.' }, { set: 'greyback.end', to: 'Brekka leaves the Greyback what her traps can spare, out by the crags, and he leaves her lines alone.' }, { quest: 'greyback', stage: 2 }, { score: 6, id: 'greyback.kill' }, { set: 'goal.greyback', to: false }, { run: 'mark', arg: 'brekka' }, { sound: 'quest' },
      { say: 'You throw it wide of him, on the side of the white eye. He does not see it fall. He has to go and find it, with his nose down, turning his whole head.\n\nHe eats lying down, with a paw over it, the way an old dog does. When you walk past him he does not get up.' },
    ],
  },
  rimewalker: {
    id: 'rimewalker', name: 'rime-walker', nouns: ['rimewalker', 'wight'], ai: 'wight', undead: true, drift: true, reach: 27, hp: 52, dmg: 12, speed: 0.95,
    spec: { skin: 'ice', hair: 'white', hairStyle: 'long', tunic: 'ice', legs: 'ice', boots: 'snow', cloak: 'snow', eyes: 'glow', armed: true, outline: 'ice', size: 1.2, ragged: true },
    look: 'Ice, grown thick as a hand over somebody who froze to death out here. They are walking inside it.',
    notice: 'Something in a coat of ice has turned toward you.',
    about: ['Something in a coat of ice is walking north, and has not turned for you.', '%s are walking north, and have not turned for you.'],
    under: ['Something in a coat of ice is standing in the dark with its face to the wall. It has not turned for you.', '%s are standing in the dark with their faces to the wall. They have not turned for you.'],
    strikes: 'The rime-walker\'s hand. Cold goes into you at the shoulder.',
    kills: 'The rime-walker lays a hand on you, almost gently. The frost goes in at the shoulder and reaches your heart before you can be surprised.',
    death: [{ gold: 10 }, { note: 'It breaks like a dropped jug. There is silver in the pieces.' }, { chance: 0.3, do: [{ give: 'potion' }] }],
  },
  chief: {
    id: 'chief', leaves: 'silver', name: 'reaver chief', nouns: ['reaver', 'bandit'], ai: 'melee', reach: 24, hp: 58, dmg: 10, speed: 1.3, run: 2.4,
    spec: { skin: 'skin', hair: 'red', hairStyle: 'long', beard: true, tunic: 'red', legs: 'leather', boots: 'fur', cloak: 'fur', collar: 'fur', armed: true, size: 1.15 },
    look: 'Bigger than the others, better fed, in a good fur cloak that was not made for him. The rest watch him before they do anything.',
    hail: '"Toll," says the chief. "It\'s whatever you\'ve got. Today that\'s all of it."',
    notice: '"Toll," calls a big man in a fur cloak, and the rest of them get up.',
    strikes: 'The chief\'s blade.',
    keeps: ['A big reaver in a fur cloak keeps to his own ground, and watches you.', '%s keep to their own ground, and watch you.'],
    dead: 'The reaver chief, dead, in a good cloak that was not made for him. On a thong round his neck is a ring of iron door-keys, a dozen of them, for a dozen doors.',
    kills: 'The chief wipes his blade on your cloak, decides he likes the cloak, and takes that as well.',
    death: [{ add: 'bandits.killed', n: 1 }, { gold: 14 }, { give: 'potion', took: 'He carried silver, and a red draught.' }, { set: 'reaver.key' }],
  },
  // The guards of the north gate. They are not to be beaten: whatever is knocked down gets up again.
  gateguard: {
    id: 'gateguard', firm: true, name: 'gate guard', nouns: ['guard'], ai: 'wight', undead: true, alone: true, reach: 27, hp: 90, dmg: 13, speed: 0.9,
    hail: 'It does not answer. It looks at you the way a door looks at you.',
    // Not wandering, and not unaware: at their posts, and watching the road, which is where you are.
    about: ['%s stands at his post in the gap, with his face to the road, and does not move.', '%s stand at their posts in the gap, in a row, with their faces to the road, and do not move.'],
    spec: { skin: 'ice', hair: 'white', hairStyle: 'short', beard: true, tunic: 'metal', legs: 'rock', boots: 'rock', cloak: 'ice', eyes: 'glow', armed: true, outline: 'ice', size: 1.15, ragged: true },
    look: 'A dead man in old mail of a make you do not know, frost to the bone, still at his post with what is left of a spear. He has the look of a man waiting to be relieved.',
    // He says for himself what happens when he goes down.
    fell: '',
    kills: 'The guard does what he was posted to do. Afterwards he goes back to his place in the row, and you are found a place at the end of it.',
    death: [{ run: 'guardRises' }],
  },
};

// The three in the hollow below the pinewood, who took Gorm's seed grain. They keep to their cold
// fire and warn anybody off; the big one has something to say to whoever stops to hear it.
const thieves: Effect[] = [{ add: 'bandits.killed', n: 1 }, { set: 'thieves.fought' }];
enemies.eyvind = {
  ...enemies.bandit,
  id: 'eyvind',
  firm: true,
  name: 'robber',
  // "The big man".
  nouns: ['eyvind', 'bandit', 'reaver', 'man'],
  hp: 26,
  spec: { ...enemies.bandit.spec!, hair: 'blond', size: 1.12 },
  look: 'A big man, thinner than a man that size ought to be, sitting on a pack by a fire that is not lit, with a sword across his knees. He has the hands of somebody who has worked land. Round his neck, on a thong, is an iron door-key.',
  lookWhen: [{ if: [{ flag: 'camp.fire' }], look: 'A big man, thinner than a man that size ought to be, sitting on a pack as near the fire as he can get, with a sword on the ground behind him. He has the hands of somebody who has worked land. Round his neck, on a thong, is an iron door-key.' }],
  truce: [{ flag: 'camp.fire' }],
  warn: '"That\'s near enough," says a big man by the cold fire. He does not get up. "We\'ve nothing you\'d want, and nothing to spare. Stand there, if you\'ve something to say."',
  hail: [{ if: [{ flag: 'camp.fire' }], say: '"Say it, then," says the big man, to the fire.' }, { say: '"Say it from there," says the big man.' }],
  notice: 'The big man by the fire is on his feet, with the sword.',
  strikes: 'The big man\'s sword.',
  dead: 'A big man, dead by the fire, thinner than a man that size ought to be. Round his neck, on a thong, is an iron door-key, worn bright.',
  kills: 'The big man looks at you for a while after, as if he had expected something else of the day.',
  death: thieves,
};
enemies.sigrun = {
  ...enemies.archer,
  id: 'sigrun',
  firm: true,
  name: 'robber with a bow',
  // "The woman".
  nouns: ['sigrun', 'bandit', 'woman'],
  spec: { ...enemies.archer.spec!, hair: 'blond', hairStyle: 'long' },
  look: 'A woman with a short bow, an arrow on the string, and the same wide face as the big man. She is shaking, and the arrow is not.',
  lookWhen: [{ if: [{ flag: 'camp.fire' }], look: 'A woman with the same wide face as the big man. Her bow is across her knees, and she has both hands out to the fire. She is not shaking.' }],
  hail: [{ if: [{ flag: 'camp.fire' }], say: '"Talk to him," says the woman with the bow, and nods at the big man. "I\'m busy." She is getting warm.' }, { say: '"Talk to him," says the woman with the bow, and nods at the big man. The arrow does not move.' }],
  notice: 'The woman with the bow has drawn on you.',
  truce: [{ flag: 'camp.fire' }],
  strikes: 'An arrow, from the woman by the tents.',
  dead: 'A woman with a short bow, dead in the trodden snow, with the same wide face as the big man.',
  kills: 'The woman with the bow lowers it, at last.',
  death: thieves,
};
enemies.oda = {
  ...enemies.bandit,
  id: 'oda',
  firm: true,
  name: 'young robber',
  // "The girl".
  nouns: ['oda', 'bandit', 'girl'],
  hp: 16,
  dmg: 4,
  spec: { ...enemies.bandit.spec!, hair: 'blond', beard: false, size: 0.9 },
  look: 'The youngest of them, all elbows, in a coat made for somebody bigger, with a knife held the way you would hold a knife for bread.',
  hail: 'The youngest of them looks at the big man before saying anything, and then says nothing.',
  notice: 'The youngest has a knife out, and is coming, because the others are.',
  truce: [{ flag: 'camp.fire' }],
  strikes: 'The young one\'s knife.',
  dead: 'The youngest of them, dead, in a coat made for somebody bigger.',
  kills: 'The youngest of them stands over you with the knife, and does not seem to know what to do next.',
  death: thieves,
};

// Reavers camped too near Hollowmere, the first time the Elder sends a Thane to see to some: they
// have brought their dead a long way, roped to a sledge, and keep to their fire beside it.
enemies.mourner = {
  ...enemies.bandit,
  id: 'mourner',
  firm: true,
  name: 'old reaver',
  nouns: ['mourner', 'reaver', 'bandit', 'man'],
  hp: 30,
  dmg: 7,
  spec: { ...enemies.chief.spec!, hair: 'white', size: 1.05 },
  look: 'An old reaver with a white beard, in a fur cloak gone bald at the shoulders. He stands at the end of the sledge with one hand resting on what is roped to it. Round his neck, on a thong, is an iron door-key.',
  warn: 'An old reaver at the end of a sledge lifts one hand off it, palm out, and puts it back. "We\'re not here for anything of yours," he calls.',
  hail: '"I can hear you from there," says the old reaver. "My ears are older than the rest of me, but not by much."',
  // He has said his piece: whoever has heard it may come and look at what is on the sledge.
  truce: [{ flag: 'bier.asked' }, { not: { flag: 'bier.fought' } }],
  notice: 'The old reaver takes his hand off the sledge. The others come with him.',
  strikes: 'The old reaver\'s blade. He is slower than he was, and not by much.',
  dead: 'The old reaver, dead beside the sledge, with one hand still out toward it. On a thong round his neck is an iron door-key.',
  kills: 'The old reaver goes back to the end of the sledge, and puts his hand back where it was.',
  death: [{ add: 'bandits.killed', n: 1 }, { gold: 8 }, { set: 'reaver.key' }, { set: 'bier.fought' }],
};
enemies.bearer = {
  ...enemies.bandit,
  id: 'bearer',
  firm: true,
  name: 'reaver',
  nouns: ['reaver', 'bandit'],
  spec: { ...enemies.bandit.spec!, cloak: 'fur', collar: 'fur' },
  look: 'A reaver in a fur cloak, with a spear, standing between you and the sledge. He has the look of somebody who has pulled a heavy load a long way.',
  hail: 'The reaver looks at the old man on the sledge, and leaves it to him.',
  truce: [{ flag: 'bier.asked' }, { not: { flag: 'bier.fought' } }],
  notice: 'The reavers by the sledge have their spears up.',
  strikes: 'A reaver\'s spear.',
  dead: 'A reaver, dead in the snow by the sledge. Round his neck, on a thong, is an iron door-key.',
  kills: 'The reavers go back to the sledge, and sit down by it, and do not look at you again.',
  death: [...reaver, { set: 'bier.fought' }],
};

// The reavers who hold a gap in the wall will let anybody through who pays, and one of them says so.
enemies.tollman = {
  ...enemies.bandit,
  id: 'tollman',
  name: 'reaver',
  nouns: ['reaver', 'bandit'],
  spec: { ...enemies.bandit.spec!, cloak: 'fur', collar: 'fur', size: 1.08 },
  look: 'The biggest of them, in a fur cloak that was made for somebody else. The others look at him before they look at you.',
  warn: '"Far enough," says the biggest of the reavers, and gets up from the fire. "Nobody goes through here for nothing. The toll is whatever you\'ve got on you. Pay it, or go round."',
  hail: '"You heard me," says the big reaver. "Everything you\'ve got, and the gap\'s yours. Or go round."',
  strikes: 'The big reaver\'s sword finds you.',
  kills: 'The big reaver takes the toll after all: all of it, off you, where you lie.',
};

// Whoever speaks for those holding each way through the first wall: a reaver like the others, in their own words.
for (const [id, { from, ...own }] of Object.entries(crossingFoes)) enemies[id] = { ...enemies[from], ...own, id, spec: own.spec ?? enemies[from].spec };

// The reavers under the Hanging Tree keep to it. Whoever goes round is let go round; whoever comes
// up to the tree has to get past them.
enemies.treechief = {
  ...enemies.chief,
  id: 'treechief',
  firm: true,
  warn: '"That\'s far enough," calls a big man in a fur cloak, from under the tree. The others are getting up. "Go round."',
  hail: [
    { if: [{ flag: 'tree.buried' }], say: '"That\'s done, then," says the big man in the fur cloak. He is looking at the stones. "We\'ll strike the tents when the road dries."' },
    { if: [{ flag: 'winter.broken' }, { flag: 'tree.cut' }], say: '"The ground wouldn\'t take a spade before," says the big man in the fur cloak. He tries it with his heel. "It will now."' },
    { if: [{ flag: 'winter.broken' }], say: '"Come up to it, if you want," says the big man in the fur cloak. He is looking at the ropes. "They\'ve stopped pulling. Somebody ought to have them down."' },
    { say: '"They\'re ours, up there," says the big man in the fur cloak. He does not take his eyes off you. "Go round."' },
  ],
  topics: {
    ragna: [{ if: RAGNA_HOME, say: '"Toft\'s mother. He took her south, sooner than bring her here, and you let him in." The big man looks up into the boughs. "I called him a fool for it. Tell him I\'ve stopped."' }],
    wight: [{ if: [{ flag: 'winter.broken' }], say: '"Every one of them was pulling at the rope, night and day, to get north. Then they weren\'t." He looks at you. "I don\'t ask what did it."' }],
  },
  truce: [{ flag: 'winter.broken' }],
  rests: ['One of the reavers is standing about under the tree, and does not tell you to go round.', 'The reavers are standing about under the tree, and nobody tells you to go round.'],
};
for (const id of ['treebandit', 'treearcher'] as const) {
  // Whichever of them is spoken to, it is he who answers.
  enemies[id] = { ...enemies[id === 'treebandit' ? 'bandit' : 'archer'], id, firm: true, hail: enemies.treechief.hail, topics: enemies.treechief.topics, truce: enemies.treechief.truce, rests: enemies.treechief.rests };
}
// Spoken to again. Given last, so that the ones with a name and a voice of their own, made from these, are not given it.
enemies.bandit.hailMore = ['"I heard you," he says. He is looking at your boots now. "Them too."', '"Keep talking," he says. "It\'s your breath."', 'He shrugs, and does not lower the sword.'];
enemies.archer.hailMore = ['"I can hear you from here," says the robber. "Here is where I\'m staying."', 'The robber says nothing, and moves the point of the arrow from your chest to your knee, and back.', '"Walk on," says the robber. "I shan\'t ask it often."'];
enemies.chief.hailMore = ['"Still talking," says the chief, to the others and not to you. "They do that, first."', '"I\'ve said the price," says the chief. "It doesn\'t come down for conversation."', '"Go round," says the chief, "or pay, or fight. I\'m easy. I\'m only not patient."'];

// Ash, once she has come to her name, keeps at the hero's heel.
items.dog.follows = enemies.ash.spec;
items.ewe.follows = { body: 'sheep', skin: 'white', hair: 'white', hairStyle: 'short', tunic: 'white', legs: 'fur', boots: 'fur' };

// What people, the folk on the road and places say to whatever a typist tries (see answers.ts).
for (const [id, does] of Object.entries(foeDoes)) if (enemies[id]) enemies[id].does = does;
for (const [id, does] of Object.entries(charDoes)) {
  const def = chars[id] ?? crossingFolk[id];
  if (def) def.does = does;
}
hall.rules = [...(hall.rules ?? []), ...hallRules, ...hallBare];
hollow.rules = [...(hollow.rules ?? []), ...hollowRules];
inn.rules = [...(inn.rules ?? []), ...innRules];
village.rules = [...(village.rules ?? []), ...villageRules];
hangtree.rules = [...(hangtree.rules ?? []), ...hangtreeRules];
northgate.rules = [...(northgate.rules ?? []), ...gateRules];
oldroad.rules = [...(oldroad.rules ?? []), ...oldroadRules];
hanging.rules = [...(hanging.rules ?? []), ...hangingRules];
tower.rules = [...towerRules, ...(tower.rules ?? [])];
camp.rules = [...(camp.rules ?? []), ...campRules];
for (const [cell, r] of Object.entries(crossingRules)) {
  const cross = frontier.marches?.crossings?.[cell];
  if (cross) cross.rules = [...(cross.rules ?? []), ...r];
}
// Men among the folk on the road answer to "the man", and to "him".
for (const e of Object.values(enemies)) {
  const human = !e.spec?.body || e.spec.body === 'human';
  if (human && !e.undead && !e.nouns.some((n) => ['woman', 'girl', 'man', 'boy'].includes(n))) e.nouns = [...e.nouns, 'man'];
}
for (const [cell, a] of Object.entries(crossingAsides)) {
  const cross = frontier.marches?.crossings?.[cell];
  if (cross) cross.asides = a;
}

const spells: Record<string, SpellDef> = {
  flame: { id: 'flame', name: 'Flame', cost: 6, kind: 'bolt', power: 8, shot: 'flame' },
  frost: { id: 'frost', name: 'Frost', cost: 7, kind: 'bolt', power: 4, shot: 'frost' },
  mend: { id: 'mend', name: 'Mend', cost: 8, kind: 'heal', power: 14 },
  light: { id: 'light', name: 'Light', cost: 4, kind: 'light', power: 1800 },
  ward: { id: 'ward', name: 'Ward', cost: 8, kind: 'ward', power: 240 },
};

const words: Record<string, WordDef> = {
  veth: { id: 'word:veth', verb: 'veth', kind: 'push', cooldown: 300, bare: 'VETH. The snow in front of you jumps away from the word in a ring, and settles.', struck: 'VETH! What is near you is thrown back.' },
  iska: { id: 'word:iska', verb: 'iska', kind: 'freeze', cooldown: 600, bare: 'ISKA. Frost runs out over the ground from your feet, finds nothing moving to hold, and fades.', struck: 'ISKA! Everything near you stops where it is, and stays stopped for as long as you stand still and let it be. Strike one of them, and that one comes loose.' },
  orun: { id: 'word:orun', verb: 'orun', kind: 'reveal', cooldown: 200, bare: 'ORUN. The world shows its seams for a moment. Nothing here is hidden.' },
  sol: { id: 'word:sol', verb: 'sol', kind: 'smite', cooldown: 500, bare: 'SOL. For a moment it is noon here, whatever the hour.', struck: 'SOL! The dead flinch from it as from a blow, and turn their faces away.' },
};

// Perks: what practice earns. Each is named here; what it does is written where it applies in
// the engine (combat.ts, magic.ts, sim.ts) and looked up by id.
const perks: PerkDef[] = [
  { id: 'riposte', skill: 'blade', lv: 12, name: 'Riposte', text: 'The blow you strike just after parrying an attack, or stepping out of its way, lands twice as hard.' },
  { id: 'reach', skill: 'blade', lv: 25, name: 'Long Reach', text: 'You have learned to use the whole length of your arm. Your swings carry further.' },
  { id: 'bulwark', skill: 'block', lv: 10, name: 'Bulwark', text: 'Your guard stops more, and holding it costs you less breath.' },
  { id: 'steady', skill: 'block', lv: 20, name: 'Planted Feet', text: 'A heavy blow no longer beats down your guard, and you can walk, slowly, behind it.' },
  { id: 'quickdraw', skill: 'archery', lv: 10, name: 'Quick Draw', text: 'You nock and loose nearly twice as fast.' },
  { id: 'heavyshot', skill: 'archery', lv: 20, name: 'Heavy Shot', text: 'Your arrows strike a quarter harder, and throw a foe back.' },
  { id: 'thrift', skill: 'sorcery', lv: 10, name: 'Thrift', text: 'Spells cost you a quarter less, and your mana returns half as fast again.' },
  { id: 'wildfire', skill: 'sorcery', lv: 20, name: 'Wildfire', text: 'Your bolts burst where they land, catching whatever stands close by.' },
  { id: 'hale', skill: 'mending', lv: 10, name: 'Hale', text: 'Draughts, food and mending all restore half as much again.' },
  { id: 'vigor', skill: 'mending', lv: 20, name: 'Vigour', text: 'Your wounds close slowly even in the middle of a fight.' },
  { id: 'ironarm', skill: 'block', lv: 35, name: 'Iron Arm', text: 'Raising your guard costs you no breath, and a parried foe stays open half as long again.' },
  { id: 'oldtongue', skill: 'lore', lv: 40, name: 'Old Tongue', text: 'Runewords come back to you far sooner.' },
  { id: 'echo', skill: 'lore', lv: 12, name: 'Echo', text: 'Speaking a runeword gives you back a little mana.' },
  { id: 'lightfoot', skill: 'tracking', lv: 10, name: 'Light Foot', text: 'Beasts, and whatever keeps a place, let you a fifth nearer before they stir.' },
  { id: 'readsbeasts', skill: 'tracking', lv: 15, name: 'Reads Beasts', text: 'You can tell what a beast is about to do, and what to do about it.' },
  { id: 'oldsnow', skill: 'tracking', lv: 20, name: 'Old Snow', text: 'You can follow prints that new snow, wind or rain has been over.' },
  { id: 'nothingwasted', skill: 'tracking', lv: 35, name: 'Nothing Wasted', text: 'You bring away more from every beast you take.' },
  { id: 'winterblood', skill: 'hardiness', lv: 10, name: 'Winter Blood', text: 'The cold takes a quarter longer to get into you.' },
  { id: 'headdown', skill: 'hardiness', lv: 20, name: 'Head Down', text: 'A storm no longer slows your walking.' },
  { id: 'banked', skill: 'hardiness', lv: 35, name: 'Banked Fire', text: 'However cold you get, your hands and feet never go numb.' },
  { id: 'slowsimmer', skill: 'brewing', lv: 10, name: 'Slow Simmer', text: 'What a draught does, it does for half as long again.' },
  { id: 'fullpot', skill: 'brewing', lv: 20, name: 'Full Pot', text: 'You get two flasks out of one brewing.' },
  { id: 'cleanhands', skill: 'brewing', lv: 35, name: 'Clean Hands', text: 'Whatever is bad in a draught, you leave in the pot.' },
  { id: 'kindling', skill: 'craft', lv: 10, name: 'Good Kindling', text: 'The fires you build burn half as long again.' },
  { id: 'sparing', skill: 'craft', lv: 20, name: 'Sparing Hand', text: 'Whatever you build or make takes an armful less wood.' },
  { id: 'goodmeasure', skill: 'craft', lv: 35, name: 'Good Measure', text: 'Arrows, torches, snares and suchlike: you make twice as many from the same stuff.' },
  { id: 'fairdealing', skill: 'speech', lv: 10, name: 'Fair Dealing', text: 'You are paid the full price for everything you sell, however many of it you bring.' },
  { id: 'levelvoice', skill: 'speech', lv: 15, name: 'Level Voice', text: 'When you shout in a fight, even reavers think twice.' },
  { id: 'goodname', skill: 'speech', lv: 20, name: 'Good Name', text: 'Anybody who holds a road or a house for silver will take half.' },
  { id: 'welcomeguest', skill: 'speech', lv: 35, name: 'Welcome Guest', text: 'A bed does you good for twice as long after you leave it.' },
  { id: 'longvoice', skill: 'lore', lv: 25, name: 'Long Voice', text: 'Your runewords carry further and last half as long again.' },
];

const quests: Record<string, QuestDef> = {
  hearth: {
    id: 'hearth', name: 'The Cold Hearth', done: 5, main: true,
    lead: { who: 'halla', unmet: true, text: 'Only one house in the village has a fire going. Go in and ask whoever keeps it what has happened here.' },
    stages: {
      1: "Marta Coldhand, the Elder, wants you up at her hall, on the west side of the square.",
      2: "A girl of seven lies in the Elder's hall, under every fur in Hollowmere, with frost on her eyelashes. Marta wants a bottle of the black stuff that Runa the herb-wife makes. Runa's steading is {runa.way} of Hollowmere, out past the old watchtower: it is marked on the map. Halla at the inn has a flint.",
      3: "Runa's black bottle is for the girl in the Elder's hall. If she can swallow it, it will mend her.{hearth.news}",
      4: 'Marta has stopped. There is no fire in the hall to breathe in by.',
      5: "The Elder's hearth burns, Tova is mending, and you are Thane of Hollowmere.",
    },
  },
  stores: {
    id: 'stores', name: 'A Stolen Spring', done: 2,
    lead: { who: 'gorm', text: 'Gorm the farmer has had something taken from him. Talk to him.' },
    stages: { 1: "Robbers took Gorm's seed grain. They are camped south-west of the village, in the hollow below the pinewood.{stores.news}", 2: 'Gorm has his grain back, and there will be a spring.' },
  },
  bench: {
    id: 'bench', name: "Halla's Bench", done: 2,
    stages: {
      1: "Ulf, who holds Robbers' Gap in the west wall with a cask of the Kettle and Helm's worst ale, wants Halla told that he is sorry about her bench.",
      2: 'Halla has been told. She hopes he drinks all of it.',
    },
  },
  wolves: {
    id: 'wolves', name: 'Wolf Winter', done: 2,
    lead: { who: 'toke', text: 'Toke the hunter has a hand in rags and a bow he cannot draw. Ask him about it.' },
    stages: { 1: 'Toke the hunter wants the pinewood cleared of the wolves lying up in it, west of the square. He went in after them himself, and came back with his hand bitten.{wolves.news}', 2: 'The pinewood is quiet, and Toke\'s bow is yours.' },
  },
  north: {
    id: 'north', name: 'Where the Wind Stops', done: 8, main: true,
    lead: { who: 'marta', if: [{ flag: 'hearth.lit' }], text: 'The hearth is lit, and it is no warmer out of doors. Talk to Elder Marta in her hall.' },
    stages: {
      1: 'There is smoke from every roof, and it is still the coldest winter anyone can remember. It is colder every day. Marta says to go to the tarn and ask Fenn why: it is north-east of Hollowmere, up past Gorm\'s farm, and marked on the map.',
      2: "Fenn has set you a sum: one child, one word, one room, and every fire in a valley out. North, past a gate kept by the dead, the wind stops, and every year it stops nearer. The dead cannot stand the sun's name. It is cut under the Giant's Table, far to the south, beyond the first wall, and it shows only at night. The place is marked on the map.{veth.where}",
      3: "You have the sun's name. The gate is north: past the barrow, past the Hanging Tree, past the first wall, in the last wall you can see. It is marked on the map.",
      4: 'The dead of the gate have gone into their towers. The road north is open, and there is no track on it.',
      5: "Under the snow of the old road, many winters down, there are footprints: a woman's, long in the stride, and a child's beside them. They go north. So do you.",
      6: 'She kneels in a hollow in the snow with her hands on the drift, saying one word, without a breath between. There is a brass ring on her hand.',
      7: 'The word has ended. All the snow in the sky has come down, and there is a wind. They will be waiting for you in Hollowmere.{north.news}',
      8: 'The winter has broken.',
    },
  },
  message: {
    id: 'message', name: 'Not Dead Yet', done: 3,
    lead: { who: 'ivar', text: 'Ivar One-Glove has something to say to Hollowmere, and nobody to carry it. Talk to him at his steading.' },
    stages: {
      1: 'Ivar One-Glove wants Elder Marta told that he is not dead.',
      2: 'Marta has sent Ivar a glove, and does not want him told that she kept it. He lives at {ivar.home}, {ivar.way} of Hollowmere.',
      3: 'Ivar has his glove, and you have his spear.',
    },
  },
  greyback: {
    id: 'greyback', name: 'The Greyback', done: 3,
    lead: { who: 'brekka', text: 'Something has been robbing Brekka the trapper. Ask her at her steading what is out there.' },
    stages: {
      1: "A great grey bear has been robbing Brekka's traps. He dens at {greyback.name}, {greyback.way} of her steading.",
      2: '{greyback.news} Brekka lives at {brekka.home}, {brekka.way} of Hollowmere.',
      3: '{greyback.end}',
    },
  },
  bounty: {
    id: 'bounty', name: "The Elder's Work", done: 99, repeats: true,
    lead: { who: 'marta', if: [{ flag: 'hearth.lit' }], text: 'Elder Marta pays silver for work out in the wild. Ask her for some.' },
    stages: { 1: 'Elder Marta wants {bounty.what} {bounty.name}, {bounty.way} of Hollowmere. It is marked on the map.{bounty.news}', 2: 'It is done at {bounty.name}. Elder Marta will pay what she promised.', 3: 'The reavers from {bounty.name} have taken Ragna to the ford, to be buried in Hollowmere at first light, and you are wanted there. The ford is marked on the map, and you can wait there for the light. Elder Marta will pay you afterwards.{bounty.news}' },
  },
  errand: {
    id: 'errand', name: 'What the Ice Kept', done: 2,
    lead: { who: 'fenn', text: "Something of Fenn's is out on the ice of the tarn, and he cannot get at it. Ask him about the tarn." },
    stages: { 1: "Fenn's amulet is frozen into the thin middle of the tarn. The ice would have to freeze harder before it would bear you.", 2: 'Fenn has the amulet back after forty years.' },
  },
};

/** Standing with one of the people who live out in the wild. */
const withFolk: Cond = { any: [{ near: 'brekka' }, { near: 'ivar' }, { near: 'runa' }] };

/** What each of the people out in the wild says over a trade: the same prices, in their own words. */
interface Trade { price: string; buy: string; poor: string; pelt: string; bearskin: string; herb: string; venison: string; other: string }
const trades: Record<string, Trade> = {
  brekka: {
    price: '"A draught is {price:folk.potion} silver. I give {price:brekka.pelt} for a wolf pelt, {price:brekka.bearskin} for a bearskin and {price:brekka.herb} for frostcaps, which is better than that smith gives."',
    buy: 'You count out {price:folk.potion} silver. Brekka takes a red draught out from under a fur and puts it in your hand. "It works. Don\'t ask me what\'s in it."',
    poor: '"It\'s {price:folk.potion} silver. I don\'t give credit to people who walk about out here. They don\'t come back to pay it."',
    pelt: 'Brekka goes over the pelt, hair and hide, the way she went over you, and finds it sound. "{Price:brekka.pelt} silver."',
    bearskin: '"You killed that?" Brekka looks from the skin to you and back again, and counts out {price:brekka.bearskin} silver. "Well. I\'ll think better of you, then."',
    herb: '"{Price:brekka.herb} silver. They\'ll go in the pot. I\'m sick to death of hare."',
    venison: '"Deer!" says Brekka. "I\'ve eaten nothing but hare since the leaves fell." She gives you {price:brekka.venison} silver for it, and looks at the haunch the way other people look at a fire.',
    other: '"I buy pelts and bearskins, frostcaps, fish and birds. Anything else I\'d only have to carry."',
  },
  ivar: {
    price: '"I\'ll sell you a draught for {price:folk.potion} silver. I give {price:ivar.pelt} for a wolf pelt, {price:ivar.bearskin} for a bearskin, and {price:ivar.herb} for a handful of frostcaps."',
    buy: 'You count out {price:folk.potion} silver, and Ivar reaches a red draught down off the shelf with his one hand. "Runa\'s. She swears by them. I swear at them, but they work."',
    poor: '"They\'re {price:folk.potion} silver. I\'d give you one, but Runa would hear of it, and she doesn\'t give them to me."',
    pelt: 'Ivar runs his thumb against the lie of the fur, and nods. "That\'s a good pelt. {Price:ivar.pelt} silver."',
    bearskin: 'Ivar spreads the skin over his knees and looks at it for a long time. "{Price:ivar.bearskin} silver," he says. "And the next time you come, you can tell me how."',
    herb: '"{Price:ivar.herb} silver. Runa comes by for them now and then, and pretends she didn\'t need them."',
    venison: '"Venison!" Ivar gives you {price:ivar.venison} silver for it, and holds the haunch a while before he puts it down. "I used to bring these home myself."',
    other: '"Pelts and bearskins, frostcaps, hares, fish and birds, I\'ll buy. Anything else, I\'d only sit and look at."',
  },
  runa: {
    price: '"A draught is {price:folk.potion} silver. I give {price:runa.pelt} for a wolf pelt, {price:runa.bearskin} for a bearskin and {price:runa.herb} for frostcaps, and three frostcaps will buy you a tonic."',
    buy: 'You count out {price:folk.potion} silver. Runa takes a red draught from the row of them on her sill. "Drink it when you\'re hurt, and not before. It isn\'t ale."',
    poor: '"They\'re {price:folk.potion} silver. Frostcaps don\'t pick themselves."',
    pelt: 'Runa turns the pelt over and smells the inside of it. "That\'s sound enough. {Price:runa.pelt} silver."',
    bearskin: '"{Price:runa.bearskin} silver, and I\'ll be glad of it at night." Runa rolls it up at once, as if you might change your mind.',
    herb: '"{Price:runa.herb} silver, and thank you. Those are good ones."',
    venison: '"Venison! I\'ve been living on hare and mushrooms." Runa gives you {price:runa.venison} silver for it.',
    other: '"I buy pelts and bearskins, frostcaps, hares, fish and birds. I\'ve no use for anything else, and no room to put it."',
  },
};
/** The same trade, said by whichever of them is standing there. */
const folkSay = (line: keyof Trade, also: Cond[], first: Effect[] = []): Rule[] =>
  Object.entries(trades).map(([id, t]) => ({ if: [{ near: id }, ...also], do: [...first.map((e) => ('gold' in e && e.gold === 'sold' ? { gold: `+${id}.${line}` } : e)), { say: t[line] }] }) as Rule);
const folkRules = (on: string[], line: keyof Trade, also: Cond[] = [], first: Effect[] = []): Rule[] => folkSay(line, also, first).map((r) => ({ on, ...r }) as Rule);

const rules: Rule[] = [
  ...dogRules,
  // A name, told in the player's own words, to the one person who asked for one.
  { on: 'named', if: [{ near: 'tova', d: 70 }, { flag: 'said.how', is: 'said' }], do: [{ run: 'nameTova' }] },
  { cleared: true, do: [{ run: 'bountyCheck' }] },
  { enter: true, if: [{ flag: 'bounty.room' }, { not: { flag: 'bounty.done' } }], do: [{ run: 'bountyGone' }] },
  // The cold out in the country: fires made, sat by and slept by; and what can be done without one.
  ...weatherRules,
  ...coldRules,
  // Toke will not ask for a draught, but he will take one, wherever he is.
  {
    on: ['give potion toke', 'give potion', 'use potion toke'], if: [{ near: 'toke' }, { has: 'potion' }, { not: { flag: 'toke.mended' } }],
    do: [{ lose: 'potion' }, { set: 'toke.mended' }, { run: 'practise', arg: 'archery=90' }, { sound: 'take' }, { say: 'Toke looks at the flask, and at you, and then pulls the stopper with his teeth and drinks it off. He unwinds the rag. The bite has closed to a pink seam. He opens and shuts the hand, slowly. "Well," he says. "Stand there. No, there. Feet apart. Now draw with your back, not your arm." It is the longest speech you have had from him, and it lasts most of an hour.' }, { note: 'You shoot a good deal better than you did.' }],
  },
  { on: ['price', 'price *'], if: [{ near: 'odd' }, { flag: 'hearth.lit' }], do: [{ say: '"Sword, twenty-five. Shield, fifteen. Mail, forty-five. Nails, {price:odd.nails} a bag. The steel is sixty. Tempering starts at forty and climbs, because iron does not get easier to improve," says Odd.' }] },
  { on: ['price', 'price *'], if: [{ near: 'odd' }], do: [{ say: '"Sword, twenty-five. Shield, fifteen. Mail, forty-five. The steel is sixty, to someone who has earned it," says Odd.' }] },
  { on: ['price', 'price *'], if: [{ near: 'halla' }], do: [{ say: '"Ale is a silver. So is stew. A red draught is {price:halla.potion}, a torch is {price:halla.torch}, and the bed is four a night," says Halla. "Same as yesterday."' }] },
  { on: ['price', 'price *'], if: [{ near: 'fenn' }], do: [{ say: '"Mend is fifteen silver, Frost twenty, Ward twenty-five," says Fenn. "Knowledge has never been cheaper, and it is still too dear for most."' }] },
  ...folkRules(['price', 'price *'], 'price'),
  { on: ['price', 'price *'], do: [{ say: 'Nobody here is selling anything.' }] },
  { on: ['heal', 'heal *'], if: [{ knows: 'mend' }], do: [{ say: 'You know a spell for that. It only wants casting.' }] },
  { on: ['heal', 'heal *'], do: [{ say: 'A red draught would do it, or a night in a bed, or the stones of a shrine, if you can find one.' }] },
  // Plants and draughts: a pot from Runa or Halla, and what can be done with it.
  ...brewRules,
  ...settleShop,
  // Whoever keeps a camp or a roof out there will leave it for silver; wolves will leave a kill to go after meat.
  { on: ['buy bandit', 'buy bandit *', 'give work', 'give work bandit', 'buy toll', 'give toll', 'give toll bandit', 'buy work', 'buy work bandit', 'buy hut', 'buy camp', 'buy tent', 'buy roof', 'buy'], if: [{ leaves: 'silver' }], do: [{ run: 'payOff' }] },
  { on: ['ask bandit work', 'ask bandit toll', 'ask bandit hut', 'ask bandit camp', 'ask bandit tent', 'ask bandit roof', 'ask bandit settling', 'talk bandit', 'ask bandit'], if: [{ leaves: 'silver' }], do: [{ run: 'payOff', arg: 'ask' }] },
  { on: ['feed wolf', 'feed', ...['food', 'venison', 'char', 'hare', 'ptarmigan', 'smokedmeat'].flatMap((n) => [`feed ${n} wolf`, `feed wolf ${n}`, `give ${n} wolf`, `give wolf ${n}`, `drop ${n} wolf`])], if: [{ leaves: 'meat' }], do: [{ run: 'lure' }] },
  { on: ['brew', 'brew *'], if: [{ not: { has: 'brewpot' } }], do: [{ say: 'You have no pot, and no idea yet which mushroom is the other kind. Runa would know, and she has pots. So has Halla.' }] },
  { on: ['brew', 'brew *'], do: [{ say: 'That is not something that goes in a pot.' }] },
  { on: ['hide', 'hide *'], do: [{ say: 'There is nowhere to hide that a wolf\'s nose would not find. You stand up again, with snow down your neck.' }] },
  { on: ['follow', 'follow *'], do: [{ say: 'You follow for a while. The trail crosses another, and that one a third, and all of them turn out to be yours.' }] },
  { on: ['skin', 'skin *'], do: [{ say: 'When a pelt is worth taking, you take it. You have learned not to be sentimental about what tried to eat you.' }] },
  { on: ['light camp', 'light hearth'], if: [{ not: { has: 'flint' } }], do: [{ say: 'You have nothing to light a fire with.' }] },
  { on: ['sleep camp'], do: [{ say: 'Lie down in the snow out here and you may not get up again. Find a roof.' }] },
  { on: ['drop snow'], do: [{ say: 'You pack a snowball, look round for somebody to throw it at, and think better of it.' }] },
  { on: ['enter village', 'enter hall'], do: [{ say: 'It is a long walk, and nobody is going to do it for you. The map shows the way.' }] },
  { on: ['blow ember', 'pet ember', 'light ember', 'warm ember', 'open ember'], if: [{ has: 'ember' }], do: [{ run: 'emberHome' }] },
  // The boy who was carried home, for whoever was not there the morning after.
  boyWaits,
  // The thaw comes south behind whoever ended the winter.
  { enter: true, if: [{ flag: 'winter.broken' }, { not: { flag: 'thaw.home' } }], do: [{ run: 'thawComes' }] },
  // Three coals from Halla's fire never get as far as the bridge.
  { enter: true, if: [{ has: 'coals' }, { flag: 'hearth.lit' }, { not: { at: ['village', 'inn', 'hall'] } }], do: [{ lose: 'coals' }, { say: "You unstop the horn to look. Halla's three coals have gone out in it, the way coals do that nobody feeds. There are fires enough in Hollowmere now. You tip them out into the snow." }] },
  { enter: true, if: [{ has: 'coals' }, { not: { at: ['village', 'inn', 'hall'] } }], do: [{ lose: 'coals' }, { say: "You unstop the horn to look. The three coals from Halla's fire are black and cold, all three, as she said they would be. You tip them out into the snow." }] },
  { on: ['blow', 'blow *'], do: [{ say: 'You breathe out. Your breath hangs in the air a moment, and drifts off.' }] },
  { on: ['temper', 'temper *'], do: [{ say: 'That is smith\'s work, and the only smith is Odd, in Hollowmere.' }] },
  { on: ['give sheep *'], if: [{ has: 'ewe' }, { not: { near: 'gorm' } }], do: [{ say: 'She has Gorm\'s notch in her ear, and there is nobody for a day in any direction who does not know it. She goes home to Gorm.' }] },
  // Trade at the lone steadings.
  ...folkRules(['buy potion', 'buy'], 'buy', [{ gold: 'folk.potion' }], [{ gold: '-folk.potion' }, { give: 'potion' }, { sound: 'take' }]),
  ...folkRules(['buy potion', 'buy'], 'poor'),
  // What somebody out here asked to be brought them, handed over in any words.
  { on: ['give herb runa', 'give herb', 'use herb runa'], if: [{ near: 'runa', d: 400 }, { has: 'herb', n: 3 }], do: [{ cmd: 'buy tonic' }] },
  { on: ['give pelt brekka', 'give pelt', 'use pelt brekka', 'drop pelt'], if: [{ near: 'brekka', d: 400 }, { has: 'pelt', n: 6 }, { not: { has: 'trappack' } }], do: [{ cmd: 'ask brekka about pack' }] },
  { on: ['give deerhide brekka', 'give deerhide', 'use deerhide brekka'], if: [{ near: 'brekka', d: 400 }, { has: 'deerhide', n: 4 }, { not: { has: 'trappack' } }], do: [{ cmd: 'ask brekka about pack' }] },
  // Toke's dog, or her collar, brought back to him: wherever he is, it is the same as talking to him.
  { on: ['give dog', 'give dog toke', 'give toke dog', 'call dog', 'call ash'], if: [{ near: 'toke', d: 400 }, { has: 'dog' }], do: [{ cmd: 'talk to toke' }] },
  { on: ['give collar', 'give collar toke'], if: [{ near: 'toke', d: 400 }, { has: 'collar' }], do: [{ cmd: 'talk to toke' }] },
  { on: ['give glove', 'give glove ivar', 'use glove ivar'], if: [{ near: 'ivar', d: 400 }, { has: 'glove' }, { quest: 'message', is: 2 }], do: [{ cmd: 'talk to ivar' }] },
  ...folkRules(['sell pelt', 'give pelt'], 'pelt', [{ has: 'pelt' }], [{ lose: 'pelt' }, { gold: 'sold' }, { sound: 'take' }]),
  ...folkRules(['sell bearskin', 'give bearskin'], 'bearskin', [{ has: 'bearskin' }], [{ lose: 'bearskin' }, { gold: 'sold' }, { sound: 'take' }]),
  ...folkRules(['sell herb', 'give herb'], 'herb', [{ has: 'herb' }], [{ lose: 'herb' }, { gold: 'sold' }, { sound: 'take' }]),
  { on: ['buy tonic', 'buy herb tonic', 'buy tonic herb', 'light tonic'], if: [{ near: 'runa' }, { has: 'herb', n: 3 }], do: [{ lose: 'herb', n: 3 }, { give: 'tonic' }, { sound: 'take' }, { score: 3, id: 'tonic' }, { say: 'Runa takes the three frostcaps, bruises them in a little mortar with something black from a jar, and pours it into a bottle the size of your thumb. "Drink it when you\'re sitting down."' }] },
  { on: ['buy tonic', 'buy herb tonic', 'buy tonic herb', 'light tonic'], if: [{ near: 'runa' }], do: [{ say: '"Bring me three frostcaps and I\'ll brew you a tonic," says Runa. "Not two. I\'ve tried it with two." She points with her chin at the pines. "Where the wind can\'t get. Look at your feet."' }] },
  // What there is to buy and sell since people came back to the country.
  ...settleRules,
  // What the country gives, hunted, snared or fished for, and who will buy it.
  ...wildRules,
  ...makeRules,
  { on: ['sell pelt', 'sell bearskin', 'sell herb', 'sell venison', 'sell hare', 'sell char', 'sell ptarmigan', 'sell foxpelt'], if: [withFolk], do: [{ say: 'You are not carrying any.' }] },
  ...folkRules(['sell *', 'sell'], 'other'),
  { on: ['sell pelt', 'sell bearskin'], do: [{ say: 'Nobody here is buying. Odd the smith takes skins, in Hollowmere.' }] },
  { on: ['sell herb'], do: [{ say: 'Nobody here is buying. Halla at the inn would take them for her stew.' }] },
  ...folkRules(['sell venison', 'give venison'], 'venison', [{ has: 'venison' }], [{ lose: 'venison' }, { gold: 'sold' }, { sound: 'take' }]),
  { on: ['sell venison'], do: [{ say: 'Nobody here is buying. Halla at the inn would pay for fresh meat.' }] },
  { on: ['pet stag', 'take stag', 'talk stag', 'kiss stag'], if: [{ life: '*' }], do: [{ say: 'You take one step toward it. It takes thirty away from you.' }] },
  { on: ['light torch', 'use torch'], if: [{ has: 'torch' }], do: [{ run: 'lightTorch' }] },
  { on: ['light torch', 'use torch'], do: [{ say: 'You have no torch. Halla sells them at the inn.' }] },
  // Fire, anywhere nothing in particular is waiting to be lit.
  { on: ['light *', 'light', 'use flint', 'use flint *'], if: [{ has: 'flint' }, { afield: false }, { not: { flag: 'hearth.lit' } }], do: [{ say: 'You strike the steel into a pinch of dry moss. It catches. Then the little flame lies down flat, as if a wind were pressing on it, though there is no wind; and it goes out, without smoking.' }] },
  { on: ['light *', 'light', 'use flint', 'use flint *'], if: [{ has: 'flint' }, { at: ['crypt_*', 'vault_*'] }], do: [{ say: 'You strike a spark, and for as long as it lasts you can see how far down you are. There is nothing here to feed it.' }] },
  { on: ['light *', 'light', 'use flint', 'use flint *'], if: [{ has: 'flint' }], do: [{ say: 'You strike a spark, and out here it would take. But there is nothing here you want burnt.' }] },
  { on: ['light *', 'light'], do: [{ say: 'You have nothing to light it with, and it would not thank you.' }] },
  { on: ['use ring', 'look ring', 'take ring'], if: [{ has: 'ring' }], do: [{ say: 'You turn the ring on your finger. It is old, and worn smooth by a good many hands.' }] },
  { on: ['relieve', 'relieve *'], do: [{ say: 'Nobody here is waiting for you to say they may go.' }] },
  { on: ['dance', 'dance *'], do: [{ say: 'You dance a few steps. Nobody applauds, but nobody stops you either.' }] },
  { on: ['sing', 'sing *'], do: [{ say: 'You sing the one verse you know. The echo improves it slightly.' }] },
  { on: ['bury', 'bury *'], if: [{ not: { flag: 'winter.broken' } }], do: [{ say: 'The ground is as hard as iron. Nothing will go into it, or come out of it, until the winter ends.' }] },
  { on: ['bury', 'bury *'], do: [{ say: 'The ground would take a spade now. But there is nothing here that wants burying.' }] },
  { on: ['pray', 'pray *'], do: [{ say: 'You offer a few words to whoever is listening. The cold does not let up, but you feel a little better.' }] },
  { on: ['jump', 'jump *'], do: [{ say: 'You jump, and come down again in the same place.' }] },
  // A night's sleep wants a bed, and once the hearth is lit there is one in the Elder's hall that
  // costs nothing. Out where it is quiet, an hour sitting down mends a little.
  { on: ['sleep', 'sleep *'], if: [{ quiet: false }], do: [{ say: 'Not with that about.' }] },
  { on: ['sleep', 'sleep *'], if: [{ at: ['crypt_*', 'vault_*'] }], do: [{ run: 'pass', arg: 400 }, { set: 'hero.pose', to: 'sit' }, { say: 'You sit down with your back to the wall for an hour, and get up stiff and a little mended. It is no place to lie down in.' }] },
  { on: ['sleep', 'sleep *'], if: [{ flag: 'hearth.lit' }, { afield: true }], do: [{ run: 'pass', arg: 400 }, { set: 'hero.pose', to: 'sit' }, { say: 'You sit down out of the wind for an hour, and get up stiff and a little mended. Lie down out here without a fire and you would not get up. There is a bed made up for you by the Elder\'s hearth, and it costs nothing.' }] },
  { on: ['sleep', 'sleep *'], if: [{ at: ['inn'] }, { not: { flag: 'hearth.lit' } }], do: [{ say: 'There is a floor\'s worth of people nearer the fire than you would get. The bed at the back is four silver, and nobody else has asked for it.' }] },
  { on: ['sleep', 'sleep *'], if: [{ at: ['inn'] }], do: [{ say: 'Halla would sweep round you, and then over you. The bed at the back is four silver.' }] },
  { on: ['sleep', 'sleep *'], if: [{ open: false }, { flag: 'hearth.lit' }, { afield: false }], do: [{ say: 'It is not a night\'s sleep you would get in here. There is a bed made up for you by the Elder\'s hearth, in the hall, and it costs nothing.' }] },
  { on: ['sleep', 'sleep *'], if: [{ open: false }, { afield: false }], do: [{ say: 'You would be cold through by midnight, in a house with no fire in it. The inn has a bed.' }] },
  { on: ['sleep', 'sleep *'], if: [{ flag: 'hearth.lit' }], do: [{ say: 'Not out here in the snow. There is a bed made up for you by the Elder\'s hearth, in the hall, and it costs nothing.' }] },
  { on: ['sleep', 'sleep *'], if: [{ afield: true }], do: [{ run: 'pass', arg: 400 }, { set: 'hero.pose', to: 'sit' }, { say: 'You sit down out of the wind for an hour, and get up stiff and a little mended. Lie down out here without a fire and you would not get up. For a bed, the inn has one.' }] },
  { on: ['sleep', 'sleep *'], do: [{ say: 'Lie down here and you may not get up. Find a bed: the inn has one.' }] },
  // "Wait for night", "wait till morning": waiting is waiting.
  // "Wait until dawn", "sleep till morning", "wait for nightfall".
  { on: ['sleep daybreak', 'sleep nightfall'], do: [{ cmd: 'sleep' }] },
  { on: ['wait *', 'wait * *'], do: [{ cmd: 'wait' }] },
  { on: 'wait', if: [{ calm: false }], do: [{ say: 'Not with that about.' }] },
  { on: 'wait', if: [{ thaw: 1 }], do: [{ run: 'pass', arg: 400 }, { say: 'Time passes. Somewhere, something drips.' }] },
  { on: 'wait', do: [{ run: 'pass', arg: 400 }, { say: 'Time passes. It is still cold.' }] },
  { on: ['shout', 'shout *'], do: [{ say: 'Your voice rolls off toward the mountains. Something up there may have heard it.' }] },
  // Whatever there is to be heard, here and in the places about (heard.ts).
  { on: ['listen', 'listen *'], do: [{ run: 'listen' }] },
  { on: ['smell', 'smell *'], do: [{ say: 'Snow, and pine. Cold has a smell of its own, you are finding.' }] },
  { on: ['sit', 'sit *'], do: [{ say: 'You sit down in the snow for a moment. The cold comes up through you, and you stand again.' }] },
  { on: 'knock', do: [{ say: 'There is no door here to knock on.' }] },
  { on: 'xyzzy', do: [{ say: 'A hollow voice says nothing at all. Wrong saga.' }] },
  { on: ['sell', 'sell *'], do: [{ say: 'Nobody here is buying.' }] },
  { on: ['chop', 'chop *'], do: [{ say: 'It does not need chopping, and would not thank you.' }] },
  { on: ['wish', 'wish *'], do: [{ say: 'You wish, briefly and hard. Nothing changes, which is the usual arrangement.' }] },
  { on: ['warm', 'warm *'], if: [{ thaw: 1 }], do: [{ say: 'You blow on your fingers, out of habit, and find they did not need it.' }] },
  { on: ['warm', 'warm *'], do: [{ say: 'You blow on your fingers. They stay cold. Everything stays cold.' }] },
  { on: ['bye', 'bye *'], do: [{ say: 'You nod. Nods are free.' }] },
  { on: ['yes', 'no'], do: [{ say: 'Nobody has asked you anything.' }] },
  { on: ['curse', 'curse *'], do: [{ say: 'You swear at the cold. It does not mind.' }] },
  { on: ['learn', 'learn *'], do: [{ say: 'Spells are learned by reading tomes: READ one. Somebody in Hollowmere will know who has any. Runewords are learned by reading the standing stones that hold them.' }] },
  { on: ['melt', 'melt *', 'melt * *'], if: [{ thaw: 1 }], do: [{ say: 'Give it a week. Everything else is.' }] },
  { on: ['melt', 'melt *', 'melt * *'], do: [{ say: 'You breathe on it until your lips are numb. It does not notice. Nothing you carry is hot enough to argue with a winter like this one.' }] },
  { on: ['freeze', 'freeze *'], do: [{ say: 'It is frozen enough already. Everything here is.' }] },
  { on: ['skate', 'skate *'], do: [{ say: 'There is nothing here smooth enough to slide on.' }] },
  { on: ['fish', 'fish *'], do: [{ say: 'You have no line, no hook, and no patience. The fish are safe.' }] },
  { on: ['block', 'block *'], do: [{ say: 'Hold Shift to raise your guard. It only stops what comes from the front, so turn to face the blow. Raised as a foe winds up, when the ! shows, it turns a quick blow aside altogether. A heavy one goes through it: step out of its way.' }] },
  { on: ['run', 'run *'], do: [{ say: 'You are already going as fast as the snow allows.' }] },
  { on: ['say', 'say *'], do: [{ say: 'You say it. The cold air swallows the words. (To speak to someone, TALK TO them.)' }] },
  { on: ['kiss *', 'pet *', 'clasp *', 'comfort *', 'cover *', 'wake *', 'feed *', 'aid *', 'bow *', 'toast *', 'play *'], do: [{ say: 'You think better of it.' }] },
  { on: ['bow'], do: [{ say: 'You bow, to nobody in particular, and straighten up again.' }] },
  { on: ['toast'], do: [{ say: 'You raise an empty hand to nobody. It is not much of a toast.' }] },
  { on: ['kiss', 'clasp', 'comfort', 'aid', 'feed', 'play'], do: [{ say: 'There is nobody near enough for that.' }] },
  { on: ['pet wolf', 'kiss wolf'], do: [{ say: 'It has opinions about that, and teeth to express them with.' }] },
  { on: ['attack sigga', 'attack elder', 'attack odd', 'attack halla', 'attack fenn', 'attack toke', 'attack gorm', 'attack girl', 'attack boy'], do: [{ say: 'These are the only people for a week in any direction who have let you in. Hit something that deserves it.' }] },
  { on: ['attack', 'attack *'], do: [{ say: 'There is nothing here that needs hitting. Give it time.' }] },
  { on: ['thank *', 'thank'], do: [{ say: 'You say thank you, to nobody in particular.' }] },
  { on: ['buy', 'buy *'], do: [{ say: 'Nobody here is selling that.' }] },
  { on: ['give *', 'give * *'], do: [{ say: 'Nobody here wants it.' }] },
  { on: ['open *', 'close *', 'push *', 'pull *', 'climb *', 'enter *', 'knock *', 'dig', 'dig *'], do: [{ say: 'You try. Nothing comes of it but cold hands.' }] },
  { on: ['eat *'], do: [{ say: 'You are hungry, but not that hungry. Not yet.' }] },
  { on: ['swim', 'swim *'], do: [{ say: 'There is nothing here to swim in, for which you should be grateful.' }] },
  { on: ['read *', 'read'], do: [{ say: 'There is nothing written on it that you can make out.' }] },
];

// What a skald would sing of. Only the ones done are ever shown, so the list can grow without end.
// The end of the story is last, because the list is sung again when the story ends.
// What the hero makes of a thing, with nobody to ask: only what they have seen, and been told.
const reaverWonder: Content['wonder'] = {
  reaver: [
    { if: [{ flag: 'reaver.key' }], say: 'Robbers, who live on what they take from whoever walks past, and hold the gaps in the wall to take it. They wear other people\'s cloaks, and round their necks, every one of them, they carry the key of a door. Wherever the doors are, they are a long way off. Somebody who has been here longer than you may know whose they were.' },
    { say: 'Robbers, who live on what they take from whoever walks past. Where they were before that, you have no idea. Somebody who has been here longer than you may know.' },
  ],
};
const wonder: Content['wonder'] = {
  ...reaverWonder,
  bandit: reaverWonder!.reaver,
  wight: [
    { if: [{ flag: 'winter.broken' }], say: 'They have stopped walking. Wherever the end of the word found them, they sat down, facing north, like people who have heard what they came to hear.' },
    { if: [{ flag: 'hollow.seen' }], say: 'They walk north, every one of them, the way the warmth of the whole country goes. You have seen where it goes.' },
    { if: [{ any: [{ flag: 'seen.northgate' }, { flag: 'seen.walldead' }] }], say: 'Out here the ground is too hard for a spade, so nobody buries anybody, and the dead get up and walk: north, every one of them, as far as the last wall, and there they stand with their faces to the rock. On the way they come at anything warm. What they are going to, you do not know yet.' },
    { say: 'Out here the ground is too hard for a spade, so nobody buries anybody, and the dead get up and walk. Every one you have seen was walking north, until it saw you, and then it came at you instead.' },
  ],
  eldmark: [
    { if: [{ flag: 'sight.fingerpost' }], say: 'A town. The fingerpost said three days to it, and somebody cut NOT ANY MORE underneath. You have only ever heard of it as a place people came from.' },
    { say: 'A town, once. You have only ever heard of it as a place people came from.' },
  ],
  gap: [
    { if: [{ flag: 'gate.relieved' }], say: 'The guards had the ring and the word, and stood their spears against the wall, and went in and sat down. The road north is open.' },
    { if: [{ flag: 'gate.open' }], say: 'The guards went back into their towers for the sun\'s name, and the road north is open.' },
    { if: [{ quest: 'north', min: 2 }], say: 'Fenn says there is a gate in the last wall, kept by men who have been dead longer than anybody remembers, and that past it the wind stops.' },
  ],
  north: [{ if: [{ quest: 'north', min: 2 }], say: 'A road, a gate in the last wall, and past it a place where the wind stops. Fenn has it from six books and one liar.' }],
  sol: [{ if: [{ knows: 'word:sol' }], say: 'The sun\'s own name, which the dead cannot stand. You had it from under the Giant\'s Table, where it shows only after dark.' }],
  tree: [{ if: [{ flag: 'seen.hangtree' }], say: 'A dead oak, hung with ropes, with a name cut into the bark over each one, and reavers camped as close under it as they can get.' }],
  key: [{ if: [{ flag: 'reaver.key' }], say: 'An iron door-key, worn bright, on a thong round a reaver\'s neck. Whatever door it opens is a long way from where you found it.' }],
};

const deeds: Content['deeds'] = [
  { text: 'Came north on foot with nothing, and went down toward the one roof with smoke at it.' },
  { if: [{ knows: 'word:iska' }], text: 'Read ISKA from the stone by the old watchtower, and held a whole sky of snow on it, for as long as one word lasts.' },
  { if: [{ flag: 'ash.home' }], text: 'Called a grey dog by her name in the pinewood, and brought her home to Toke.' },
  { if: [{ quest: 'wolves', is: 2 }, { not: { flag: 'ash.home' } }], text: 'Cleared the pinewood for Toke, and brought him back a collar.' },
  { if: [{ quest: 'stores', is: 2 }, { flag: 'thieves.farm' }], text: "Carried Gorm's seed grain home for the three who took it, and brought them back a field." },
  { if: [{ quest: 'stores', is: 2 }, { not: { flag: 'thieves.farm' } }], text: "Took back Gorm's seed grain from the robbers below the pinewood, who had never opened the sack." },
  { if: [{ quest: 'errand', is: 2 }], text: 'Froze the tarn with a word, and gave Fenn back what the ice kept.' },
  { if: [{ flag: 'hearth.lit' }], text: "Laid a fire on the Elder's hearth and struck the spark, when she stopped; and was named Thane of Hollowmere." },
  { if: [{ flag: 'farm.stray' }], text: "Brought Gorm's fourth ewe home out of the wild." },
  { if: [{ flag: 'boy.horse' }], text: 'Carried a carved horse in from a sledge in the snow, and found it somebody to belong to.' },
  { if: [{ flag: 'bounty.n', min: 1 }, { not: { flag: 'bounty.n', min: 2 } }], text: "Did a job of the Elder's, out in the wild." },
  { if: [{ flag: 'bounty.n', min: 2 }], text: "Did the Elder's work in the wild, a job at a time: {bounty.n} of them." },
  { if: [{ flag: 'bier.buried' }, { flag: 'bier.gone' }], text: "Carried a reaver's word to the Elder, and his mother came home to Hollowmere, where she was born." },
  { if: [{ flag: 'bier.buried' }, { flag: 'bier.fought' }], text: 'Killed the reavers at the sledge, and found out afterwards who they had been bringing home.' },
  { if: [{ quest: 'message', is: 3 }, { not: { flag: 'ivar.told' } }], text: 'Carried a glove forty years late from Marta Coldhand to Ivar One-Glove, and kept her secret.' },
  { if: [{ quest: 'message', is: 3 }, { flag: 'ivar.told' }], text: 'Carried a glove forty years late from Marta Coldhand to Ivar One-Glove, and told him the one thing she asked you not to.' },
  { if: [{ quest: 'greyback', min: 2 }, { not: { flag: 'greyback.fed' } }], text: 'Killed the Greyback, who had robbed traps for six winters.' },
  { if: [{ flag: 'greyback.fed' }], text: 'Fed the Greyback, who had robbed traps for six winters because he could not hunt.' },
  { if: [{ flag: 'tonic' }], text: "Drank Runa's tonic, and kept it down." },
  { if: [{ has: 'trappack' }, { not: { flag: 'pack.deer' } }], text: 'Carried the hides of six wolves to Brekka, and carried them away again as a pack.' },
  { if: [{ has: 'trappack' }, { flag: 'pack.deer' }], text: 'Had a pack made by Brekka, out of four deer hides and no wolves.' },
  { if: [{ has: 'frame' }], text: "Took up a pedlar's frame where he set it down, having further to go than he did." },
  { if: [{ knows: 'word:veth' }], text: 'Read VETH from the stone on the west ridge.' },
  { if: [{ flag: 'sight.shuthouse' }], text: "Opened a dead man's door with a word, and slept a night out of the wind." },
  { if: [{ flag: 'bell.rung' }], text: 'Rang the Sunken Bell, which had waited a long time to be answered.' },
  { if: [{ knows: 'word:sol' }], text: "Waited for dark at the Giant's Table, and read what only shows then." },
  { if: [{ flag: 'tree.walked' }], text: 'Cut down the reavers\' dead from the Hanging Tree and laid them straight; and they got up and went north.' },
  { if: [{ flag: 'tree.cut' }, { not: { flag: 'tree.walked' } }], text: 'Cut down the dead under the Hanging Tree, and laid them straight.' },
  { if: [{ flag: 'tree.looted' }], text: 'Robbed the robbers under the Hanging Tree.' },
  { if: [{ flag: 'gate.open' }], text: "Said the sun's name at the north gate, to dead men still waiting to be relieved." },
  { if: [{ knows: 'word:orun' }], text: 'Read ORUN from the stone an old man looked sixty years for, on the far side of a gate he turned back from.' },
  { if: [{ flag: 'hart.killed' }], text: 'Brought down the white hart, which most hunters never so much as see.' },
  { if: [{ flag: 'deer.killed' }], text: 'Hunted your own supper, and brought it down.' },
  { if: [{ flag: 'slept.out' }], text: 'Slept out in the wild country by a fire of your own making, and woke up.' },
  { if: [{ flag: 'fire.made' }, { not: { flag: 'slept.out' } }], text: 'Made a fire out in the wild country, where a fire still takes.' },
  { if: [{ flag: 'kills', min: 1 }, { not: { flag: 'kills', min: 2 } }], text: 'Felled one foe, and walked away from it.' },
  { if: [{ flag: 'kills', min: 2 }], text: 'Felled {kills} foes, and walked away from each.' },
  { if: [{ flag: 'coal.given' }], text: 'Held a whole sky on one word, for the space of a breath; and gave away the way home.' },
  { if: [{ flag: 'sol.said' }], text: "Said the sun's name in the hollow, and ended the longest winter there ever was." },
  { if: [{ flag: 'boy.home' }], text: 'Brought the boy home to the swept place.' },
  { if: [{ flag: 'home.cup' }], text: 'Drank the cup that nobody drinks.' },
];

// What Runa and Halla have to say about what grows and what is brewed from it, and what they trade in it.
for (const [id, topics] of Object.entries(brewTopics)) {
  const ch = chars[id];
  if (!ch) continue;
  ch.topics = { ...ch.topics, ...topics };
  // Before the questions about the country, after the buying and selling.
  const menu = ch.menu ?? [];
  const at = menu.findIndex((m) => m.say.startsWith('ask '));
  ch.menu = at < 0 ? [...menu, ...brewMenus[id]] : [...menu.slice(0, at), ...brewMenus[id], ...menu.slice(at)];
}

// The trapper sells snares and hook and line, and knows the animals; everybody out there buys what the country gives.
for (const id of ['brekka', 'ivar', 'runa', 'odd', 'halla', 'toke']) {
  const ch = chars[id];
  if (!ch) continue;
  const rows = id === 'brekka' ? brekkaMenu : id === 'toke' ? tokeMenu : [...folkMenu(id), ...(id === 'halla' ? hallaMenu : [])];
  const menu = ch.menu ?? [];
  const at = menu.findIndex((m) => m.say.startsWith('ask '));
  ch.menu = at < 0 ? [...menu, ...rows] : [...menu.slice(0, at), ...rows, ...menu.slice(at)];
  const own = id === 'brekka' ? brekkaTopics : id === 'toke' ? tokeTopics : id === 'halla' ? hallaTopics : {};
  ch.topics = { ...ch.topics, ...own };
}

// What can be made of skins and iron-stone and the rest, from those who make it or know where it lies.
for (const [id, topics] of Object.entries(makeTopics)) {
  const ch = chars[id];
  if (!ch) continue;
  ch.topics = { ...ch.topics, ...topics };
  const menu = ch.menu ?? [];
  const at = menu.findIndex((m) => m.say.startsWith('ask '));
  const rows = makeMenus[id] ?? [];
  // What can be bought or had made goes with the buying and selling; what is only told of, with the questions.
  ch.menu = [...menu.slice(0, at), ...rows.filter((m) => !m.say.startsWith('ask ')), ...menu.slice(at), ...rows.filter((m) => m.say.startsWith('ask '))];
}

// Everybody has something to say about keeping warm, in their own way; those who live out in it say so unasked.
for (const [id, topic] of Object.entries(warmthTopics)) {
  const ch = chars[id];
  if (!ch) continue;
  ch.topics = { ...ch.topics, warmth: topic };
  if (warmthAsked.includes(id)) ch.menu = [...(ch.menu ?? []), { label: 'Keeping warm out there', say: `ask ${id} about warmth` }];
}

// Those who live with the weather can say what it is going to do, each in their own way.
for (const [id, topic] of Object.entries(forecastTopics)) {
  const ch = chars[id];
  if (!ch) continue;
  ch.topics = { ...ch.topics, forecast: topic, storm: topic };
  if (forecastAsked.includes(id)) ch.menu = [...(ch.menu ?? []), { label: 'What weather is coming?', say: `ask ${id} about forecast` }];
}

// What those who were here all along have to say about the houses being lived in again.
for (const [id, topics] of Object.entries(settleTopics)) {
  const ch = chars[id];
  if (!ch) continue;
  ch.topics = { ...ch.topics, ...topics };
  const rows = settleMenus[id] ?? [];
  const menu = ch.menu ?? [];
  const at = Math.max(0, menu.findIndex((m) => m.say.startsWith('ask ')));
  ch.menu = [...menu.slice(0, at), ...rows, ...menu.slice(at)];
}

const roomList: RoomDef[] = [ford, village, pinewood, farm, tower, camp, ridge, barrow, tarn, hall, inn, hut, bellmere, hangtree, dolmen, northgate, oldroad, windend, hanging, hollow, farroad, fartown];
for (const r of roomList) if (asides[r.id]) r.asides = asides[r.id];

/** Everybody who can be talked to can be told something, when there is something they would want to know. It comes after what they sell, and before what they can be asked. */
const telling = (all: Record<string, CharDef>): Record<string, CharDef> =>
  Object.fromEntries(Object.entries(all).map(([id, ch]) => {
    if (id === 'ash' || id === 'kneeler') return [id, ch];
    const menu = [...(ch.menu ?? [])];
    const at = menu.findIndex((m) => m.say.startsWith('ask '));
    menu.splice(at < 0 ? menu.length : at, 0, { label: tidings.text.row, say: `tell ${ch.nouns[0]} the news`, if: [{ tidings: 'person' }] });
    return [id, { ...ch, menu }];
  }));

/** The waits a button offers, each with what it will cost where there is neither fire nor roof. */
const waitOffers = ([['night', 'Wait for night', 'wait until night'], ['day', 'Wait for daylight', 'wait until daylight'], ['sky', 'Wait for a clear sky', 'wait for a clear sky'], ['view', 'Wait for it to clear', 'wait for it to clear']] as const).flatMap(([awaits, label, say]) => [
  { label, say, if: [{ awaits }, { snug: true }] },
  { label: `${label} (it will be cold)`, say, if: [{ awaits }, { snug: false }] },
]);

export const content: Content = {
  ...opening,
  dawn,
  // The story is over, and the years begin to turn.
  later: [{ flag: 'home.done' }, { not: { flag: 'hall.thaw' } }],
  mend: [
    // Ragna's burial was once paid for, and off the map, before she was buried.
    { if: [{ flag: 'bier.gone' }, { not: { flag: 'bier.buried' } }, { flag: 'bounty.done' }, { flag: 'bounty.what', is: 'to know what the reavers with the sledge are waiting for at' }], set: { 'bier.owed': true, 'bounty.done': false, 'quest:bounty': 3, goal: false } },
    { if: [{ flag: 'bier.gone' }, { not: { flag: 'bier.buried' } }], set: { 'goal.ragna': 'ford' } },
    // The boy was given his place before the feast, whether or not anybody saw it.
    { if: [{ flag: 'boy.home' }, { flag: 'home.done' }], set: { 'boy.laid': true } },
    // Ragna was buried when the Elder paid for the news of her, once, and not the morning after.
    { if: [{ flag: 'bier.buried' }, { not: { flag: 'dawned' } }], set: { 'bier.told': true } },
    // Once, the gate stayed marked on the map after the winter was broken.
    { if: [{ flag: 'winter.broken' }, { flag: 'goal.gate' }], set: { 'goal.gate': false } },
    // VETH, once known, is no longer hinted at.
    { if: [{ knows: 'word:veth' }], set: { 'veth.where': '' } },
    // The second wolf in the pinewood is Toke's dog now. Where the wood was cleared for him before
    // she was, it is clear; where it was cleared and he had not heard, she is there to be found, or
    // nothing could be brought back to him.
    { if: [{ quest: 'wolves', is: 2 }, { not: { flag: 'pinewood.clear' } }], set: { 'pinewood.clear': true } },
    { if: [{ quest: 'wolves', max: 1 }, { not: { flag: 'ash.called' } }, { not: { flag: 'ash.dead' } }, { not: { flag: 'pinewood.clear' } }], back: ['pinewood', 'wolf2'] },
    // Gorm's sack was in the robbers' chest, and not on it, when it was taken from there.
    { if: [{ flag: 'camp.looted' }], gone: 'camp/sack' },
    // Marta's muffler has been unpicked since before the game kept note of it.
    { if: [{ knows: 'word:sol' }, { flag: 'hall.wiped' }, { not: { flag: 'marta.unwound' } }, { not: { flag: 'winter.broken' } }], set: { 'marta.unwound': true } },
  ],
  // Hurt out in the wild with nothing about, a Thane can sit down out of the wind for an hour.
  offers: [
    { label: 'Sit and rest an hour', say: 'rest', if: [{ hurt: true }, { calm: true }, { afield: true }, { fire: false }] },
    // Out in the country, cold or benighted, with wood about and a way to light it.
    { label: 'Make a fire', say: 'light hearth', if: [{ open: true }, { afield: true }, { any: [{ cold: 1 }, { night: true }, { brewkit: true }, { make: 'stuff' }, { awaits: 'fire' }, { leaves: 'fire' }] }, { calm: true }, { fire: false }, { not: { settle: 'do:fire' } }, { not: { settle: 'lit' } }, { wood: true }, { any: [{ has: 'flint' }, { has: 'torch' }, { knows: 'flame' }] }] },
    { label: 'Sleep by the fire', say: 'sleep', if: [{ open: true }, { afield: true }, { fire: true }, { calm: true }, { night: true }] },
    // A storm out in the country can be sat out: by a fire, under a roof, or at a price in the open.
    { label: 'Wait out the storm', say: 'wait out the storm', if: [{ sky: 'storm' }, { calm: true }, { snug: true }, { not: { at: ['crypt_*', 'vault_*'] } }] },
    { label: 'Wait out the storm (it will be cold)', say: 'wait out the storm', if: [{ sky: 'storm' }, { calm: true }, { snug: false }, { not: { at: ['crypt_*', 'vault_*'] } }] },
    // Whatever shows itself only at some hour, or under some sky, can be waited for where it is.
    ...waitOffers,
    { label: 'Sit by the fire an hour', say: 'rest', if: [{ open: true }, { afield: true }, { fire: true }, { calm: true }, { night: false }, { any: [{ cold: 1 }, { hurt: true }] }] },
    // A pot, a fire, and two different things gathered: a draught can be brewed.
    { label: 'Brew something', say: 'brew', if: [{ brewable: true }, { calm: true }] },
    // A fire, and the stuff of something: it can be made.
    { label: 'Make something', say: 'make something', if: [{ make: 'here' }, { calm: true }] },
    // An empty house, or somewhere for one: what can be done to it, for somebody to come and live there.
    { label: 'Pay them {silver}to leave here', say: 'pay the reavers', if: [{ leaves: 'silver' }] },
    { label: 'Tell them the news', say: 'tell them the news', if: [{ tidings: 'camp' }] },
    { label: 'Throw {beast} {meat}', say: 'throw meat to the wolves', if: [{ leaves: 'meat' }] },
    ...settleOffers,
    // What lives wild: watched, taken when held, snared, fished for, cooked.
    ...wildOffers,
  ],
  // (`bounty.news` is an aside: most of the Elder's work has none.)
  flags: { 'greyback.news': 'The Greyback is dead.', 'greyback.end': "Brekka has made you a cloak of the Greyback's hide, and found her dog's tooth in his scar.", 'bounty.news': '', 'north.news': '', 'stores.news': ' Nobody has tried asking them for it.', 'temper.weaponCost': 40, 'temper.armorCost': 40, 'veth.where': ' (The word VETH, which opens and pushes, is cut in the stone on the west ridge.)' },
  // The draughts brewed answer to what they do: "drink the draught of warmth".
  vocab: {
    ...vocab,
    verbs: { ...vocab.verbs, ...makeVerbs, ...Object.fromEntries(Object.entries(wildVerbs).map(([k, v]) => [k, [...(vocab.verbs[k] ?? []), ...v]])) },
    nouns: { ...vocab.nouns, ...brewNouns(brew), ...makeNouns, ...settleNouns, ...Object.fromEntries(Object.entries(wildNouns).map(([k, v]) => [k, [...(vocab.nouns[k] ?? []), ...v]])), stag: [...(vocab.nouns.stag ?? []), 'herd', 'herds', 'hind', 'hinds', 'red deer'] },
  },
  wildlife,
  drawn,
  // What a thing is made of answers a spell as it does a runeword.
  plain: tried,
  matter: { ...matter, kinds: Object.fromEntries(Object.entries(matter.kinds).map(([id, k]) => [id, { ...k, says: { ...k.says, ...spellMatter[id] } }])) },
  spellwork,
  fight,
  rooms: Object.fromEntries(roomList.map((r) => [r.id, r])),
  chars: telling({ ...chars, ...crossingFolk, ...ragnaFolk, ...settlers }),
  items,
  enemies,
  quests,
  spells,
  words,
  perks,
  prices,
  frontier,
  rules,
  // A pack holds thirty-five to begin with; a deeper wind adds five for every level put into stamina.
  carry: { base: 35, stamina: 0.5 },
  music,
  cues: { title: 'valley', battle: 'battle', fallback: 'wild', night: 'night', boss: 'doom' },
  // Where the wind stops, the snow does not fall at all; and once the winter has broken it is only weather.
  calm: [{ flag: 'winter.broken' }],
  rest: [{ flag: 'winter.broken' }],
  cold,
  weather,
  thaw,
  land,
  brew,
  make,
  settle,
  tidings,
  voices,
  sounds,
  hints: [
    { if: [{ flag: 'home.cup' }, { flag: 'thaw.home' }, { not: { flag: 'back.n', min: 1 } }], text: 'The winter has broken, and there is a place for you at the end of the bench nearest the door. Out in the country there are houses with nobody in them. Halla knows of one.' },
    { if: [{ flag: 'home.cup' }], text: 'The winter has broken, and there is a place for you at the end of the bench nearest the door. The Elder always has work, the smith always wants silver, and the map still has more blank on it than anything else.' },
    { if: [{ flag: 'winter.broken' }, { flag: 'sol.said' }, { flag: 'marta.thaw' }], text: 'The winter has broken. The Elder always has work, the smith always wants silver, and the map still has more blank on it than anything else.' },
    { if: [{ flag: 'winter.broken' }], text: 'The winter is breaking, and the thaw goes south faster than you can walk. There is smoke at eleven roofs, a long way off, and a hall with a fire at one end and a door at the other.' },
    { if: [{ flag: 'hearth.lit' }, { quest: 'north', max: 0 }], text: "You are Thane of Hollowmere, with a ring on your finger and a coal in a horn box. It is still colder every day. The Elder had something more to say, the last time you were by her fire. And there are people sleeping on Halla's floor at the inn who want houses." },
    { if: [{ flag: 'hearth.lit' }, { not: { flag: 'back.n', min: 1 } }], text: "You are Thane of Hollowmere. The Elder has work for you whenever you ask, Odd will temper your blade, and there are people sleeping on Halla's floor at the inn who want houses. Beyond the valley there are some with nobody in them." },
    { if: [{ flag: 'hearth.lit' }], text: 'You are Thane of Hollowmere. The Elder has work for you whenever you ask, Odd will temper your blade, and beyond the valley there are people and places you have not found yet.' },
    { if: [{ flag: 'marta.met' }], text: 'Everybody in Hollowmere is in one room. Most of them have something to say, and one or two have something they want.' },
    { text: 'Only one house in the village has a fire going. Whoever is keeping it will know what has happened here.' },
  ],
  deeds,
  feats,
  big,
  wanted,
  renown,
  wonder,
  common,
  related: { frost: ['rime', 'weather'], snow: ['weather'], rime: ['weather'], ice: ['weather'], flint: ['hearth'], woman: ['kneeler'], mother: ['kneeler'], boy: ['kneeler'] },
  fallbacks,
  doing,
  grave,
};


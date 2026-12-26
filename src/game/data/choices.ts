// What there is to decide about each part of a work (engine/raise.ts), and what the people who live near
// by would have done. The page has it with the rest of what is only wanted after the winter (spring.ts).
//
// `but` is what it costs or saves, as it stands on the row; `for` is who would have it so, in their own
// words; `look` is what is to be seen of it for good; `later` is what somebody says of it once it has
// been used a while. Every one of them does what it says it does.

import type { Choices } from '../../engine/raise';

export const choices: Choices = {
  bridge: [
    {
      ask: 'The squared stones lie in the shallows, where everything on four legs crosses. They could come out, and leave the water deep; or new stone could be dug from the bank.',
      ways: [
        {
          label: 'From the river', but: 'nothing fords it', say: 'take the stone from the river', like: /\b(?:river|shallows|water|ford)\b/, days: -1,
          for: { hild: '"Have them out," says Hild. "What can\'t wade over can\'t come up my hill in the night, either."' },
          look: 'The water is deep all along here, now, and nothing wades it.',
          spares: [['wolves', 4]], stores: [['hide', -0.1], ['food', -0.1]],
          later: { signy: '"There\'s no deer this side of the river," says Signy. "I\'m not saying anything. I\'m only saying there\'s no deer."' },
        },
        {
          label: 'From the bank', but: 'slow; wolves cross', say: 'dig the stone from the bank', like: /\bbanks?\b/, days: 1,
          for: { signy: '"The deer come over on those," says Signy. "Dig. I\'d sooner have a sore back than an empty pot."' },
          look: 'Deer still wade the shallows beside it, and so does whatever follows them.',
          stores: [['hide', 0.15], ['food', 0.1]],
          stage: 'Stone is being dug out of the bank, and squared, and set in rows.',
          done: 'The last of the stone is cut, and laid out in rows along the bank. One old block came up with a birch root round it. It has a hand cut in it, small and plain, by whoever set it the first time.',
          words: { veth: 'VETH. The bank opens like a hand, and there are three stones lying in the palm of it.' },
          later: { hild: '"Something came over at the ford, and up," says Hild. "I sat with the ewes till it got light. They\'re good stones, I dare say."' },
        },
      ],
    },
    {
      ask: 'The higher the footings, the more water can go by under them. The lower, the easier the pull, with a cart.',
      ways: [
        {
          label: 'Low', but: 'less stone, but floods jam it', say: 'set the footings low', like: /\blow(?:er)?\b/, wants: { stone: -1 }, tough: -2,
          for: { yrsa: '"Low," says Yrsa. "I\'ve to get a full cart up whatever you build. Then I\'ve to stop it on the other side."', torunn: '"I\'d not haul a trunk up a hill to get over a river," says Torunn. "Low."' },
          look: 'It sits low, with not much daylight under it.', stores: [['food', 0.15]],
          later: { yrsa: '"I went over yours at a trot," says Yrsa. "With the cheese on. Nothing fell off."' },
        },
        {
          label: 'High', but: '3 more stone; floods pass', say: 'set the footings high', like: /\b(?:high(?:er)?|tall)\b/, wants: { stone: 3 }, days: 1, tough: 4,
          for: { leif: '"Rivers come up," says Leif. "That one comes up like an uncle at a wedding. High."', thora: '"I\'ve seen that water go by with a shed on it," says Thora. "High."' },
          look: 'It stands high over the water, and carts take a run at it.', stores: [['food', -0.05]],
          held: 'The river came right up at the ford, and it all went by under the bridge, with a yard to spare',
          later: { yrsa: '"I take half a load over your bridge, and go back for the other half," says Yrsa. "It\'s a lovely view, both times."' },
        },
      ],
    },
    {
      ask: 'The frame has to hold up the whole arch, once, and then be knocked out. There is good wood in the old planks, if nobody minds doing without them.',
      ways: [
        {
          label: 'Use the planks', but: 'no carts for now', say: 'use the old planks', like: /\b(?:old )?planks?\b/, wants: { timber: -3 }, days: -1,
          for: { steinar: '"There\'s your wood," says Steinar, of the planks. "Sawn. You\'d be cutting down trees to hold up a thing for a week."' },
          look: '', meanwhile: [['food', -0.35], ['iron', -0.2]],
          stage: 'Half the old planks are gone into a great hoop of timber across the river. There is room left to walk over, and none for a cart.',
          later: { ingrid: '"We ate a deal of turnip, the time you had the planks up," says Ingrid. "I\'ve forgiven it. I haven\'t forgiven the turnip."' },
        },
        {
          label: 'Cut new trunks', but: 'the road stays open', say: 'cut new trunks', like: /\b(?:new|trunks?|trees?)\b/,
          for: { bersi: '"Leave the planks be," says Bersi. "There\'s folk the far side of them. I\'ll cut you new."' },
          look: '',
          later: { bersi: '"I got my frame back, after," says Bersi. "It\'s a shed now. It thinks it\'s still a bridge."' },
        },
      ],
    },
    {
      ask: 'There is room along the top for one thing more: a lamp, over the middle; or a wall each side, high enough to stop a ewe.',
      ways: [
        {
          label: 'A lamp', but: '1 more iron, and pitch', say: 'put a lamp on it', like: /\b(?:lamp|light|lantern)\b/, wants: { iron: 1 },
          for: { torunn: '"A light," says Torunn. "I\'ve been in that river. You don\'t see it. It\'s just that the next step\'s wet."', yrsa: '"A lamp," says Yrsa. "I pull with my head down. I\'d not see the edge till I was looking at the underneath of it."' },
          look: 'A lamp hangs over the middle of it.', spares: [['dark', 4]], stores: [['light', -0.1]],
          later: { torunn: '"I came over your bridge at midnight," says Torunn. "On purpose. I\'d no reason to be out."' },
        },
        {
          label: 'High walls', but: '3 more stone, for ewes', say: 'wall it for the ewes', like: /\bwall(?:s|ed)?\b|\bewes?\b|\bsheep\b/, wants: { stone: 3 }, days: 1,
          for: { hild: '"Walls," says Hild. "A ewe will go over any edge she can see. She thinks somebody\'s hiding something."' },
          look: 'It is walled on both sides, to the height of a ewe\'s chin.', spares: [['stray', 5]],
          later: { hild: '"Not one lost," says Hild. "They went over your bridge like people going in to a feast."' },
        },
      ],
    },
  ],
  mill: [
    {
      ask: 'Down by the fall the water is strongest, and so is the damp. Up on a stone foot it would be dry, and turn slower.',
      ways: [
        {
          label: 'By the fall', but: 'more flour, floods', say: 'build it down by the fall', like: /\b(?:down|fall|low|close|water)\b/, tough: -2,
          for: { leif: '"Put its feet in the wet," says Leif. "You want the river to do the work, you\'ve to go where the river is."' },
          look: 'It stands so near the fall that the door is always wet.', stores: [['food', 0.3]],
          later: { leif: '"I had a fish in the flour," says Leif. "Alive. I\'d not change a thing."' },
        },
        {
          label: 'Up on a stone foot', but: '3 more stone', say: 'build it up on a stone foot', like: /\b(?:up|foot|high|dry|stone)\b/, wants: { stone: 3 }, days: 1, tough: 3,
          for: { steinar: '"Lift it," says Steinar. "I\'ve seen what that river does to anything it can reach."', egil: '"I\'ve carried sacks out of a wet house," says Egil. "In the dark. Up. Please."' },
          look: 'It stands up on a foot of squared stone, out of the river\'s reach.',
          held: 'The river was all round the mill, out on the Reach, and none of it got in',
          later: { steinar: '"The river came up and had a look at your mill," says Steinar. "It went down again."' },
        },
      ],
    },
    {
      ask: 'It could have walls of timber, and be out of the weather in a day or two. Or it could have walls of stone.',
      ways: [
        {
          label: 'Timber', but: 'soon up, and sooner down', say: 'build the walls of timber', like: /\b(?:timber|wood|boards?|trunks?)\b/, wants: { stone: -5, timber: 3 }, days: -2, tough: -1,
          for: { yrsa: '"Boards," says Yrsa. "I could have a load of flour in Hollowmere before you\'d found your second stone."' },
          look: 'It is built of split trunks, gone silver already.',
          words: { mend: 'You say it, with a hand on the wall, and trunks that had only been leaning together take hold.' },
          later: { yrsa: '"She creaks, your mill," says Yrsa. "So do I. We\'re both working."' },
        },
        {
          label: 'Stone', but: 'slow, and it stands', say: 'build the walls of stone', like: /\bstones?\b/, tough: 1,
          for: { steinar: '"Stone," says Steinar, as if you had asked what comes after one.' },
          look: 'It is built of fell stone, with walls as thick as your arm is long.', held: 'It blew all night on the Reach, and the mill stood there with its arms folded',
          later: { steinar: '"I leaned on it," says Steinar, of the mill. "It leaned back."' },
        },
      ],
    },
    {
      ask: 'The wheel wants a weir, to send the water its way. Take it right across, and there will be all the water there is, and no fish above it. Leave a gap, and there will be both, and less of each.',
      ways: [
        {
          label: 'Right across', but: 'more flour, no fish', say: 'take the weir right across', like: /\b(?:right )?across\b|\ball\b/, stops: 'fisher', stores: [['food', 0.55]],
          for: { egil: '"All of it," says Egil. "All the water. I\'ve waited long enough for a loaf."' },
          look: 'A weir runs from bank to bank, and there is nothing silver below it.',
          later: { leif: '"I\'ve taken up whittling," says Leif. "It\'s what you do, where there was a river."', thora: '"The nets come up clean," says Thora. "I could hang them for curtains."' },
        },
        {
          label: 'Leave a gap', but: 'less flour, and fish', say: 'leave a gap for the fish', like: /\b(?:gap|fish|door)\b/, stores: [['food', 0.1]],
          for: { leif: '"Leave them a door," says Leif. "They were here first. And they go very well with bread."' },
          look: 'There is a gap in the weir, and now and then a fish goes up it like something thrown.',
          later: { leif: '"I stood by your gap with my hat," says Leif. "I\'m not proud of it. Five."' },
        },
      ],
    },
    {
      ask: 'It wants a roof. It could want a loft under it as well, with a bed, for anybody who came by with nowhere to go.',
      ways: [
        {
          label: 'Only a roof', but: 'done a day sooner', say: 'put on a plain roof', like: /\b(?:plain|only|just)\b/, days: -1,
          for: { yrsa: '"It\'s a mill," says Yrsa. "Flour doesn\'t want a bed."' },
          look: 'It has a plain roof, with a bird on it.',
          later: { hild: '"There was somebody went by, with a bundle," says Hild. "They asked was there anywhere. I said I was full. I am full. I\'ve thought about it since."' },
        },
        {
          label: 'A loft, with a bed', but: '3 more trunks', say: 'put in a loft', like: /\b(?:loft|bed)\b/, wants: { timber: 3 }, days: 1, comers: 1,
          for: { hild: '"Put a bed in it," says Hild. "I came up here with nowhere to lie down. I\'d have stopped at a mill. I\'d have stopped at a hedge."', egil: '"A bed," says Egil. "It\'d be warm. It\'d smell of bread. I\'m only saying what it\'d be."' },
          look: 'There is a loft in it, with a bed made up for whoever comes.',
          later: { egil: '"There was somebody in the loft, at your mill," says Egil. "They\'d swept. You can tell a lot from that."' },
        },
      ],
    },
  ],
  beacon: [
    {
      ask: 'The foot of the tower is full of what fell into it. It could be cleared, and there would be a room there. Or it could be rammed hard, and nothing would ever move that tower again.',
      ways: [
        {
          label: 'Clear it', but: 'a shelter for travellers', say: 'clear it out', like: /\b(?:clear|room|shelter|out|empty)\b/, spares: [['late', 3], ['chill', 3]],
          for: { torunn: '"Clear it," says Torunn. "Four walls and a floor. I\'d have given both boots for that, one night I could tell you about."' },
          look: 'There is a dry room at the foot of it, with somebody\'s kettle in.',
          later: { torunn: '"I\'ve slept in your tower," says Torunn. "It snores. It might have been Gudrun."' },
        },
        {
          label: 'Ram it solid', but: '3 less stone', say: 'fill it solid', like: /\b(?:fill|solid|ram|pack|hard)\b/, wants: { stone: -3 }, tough: 4,
          for: { gudrun: '"Fill it," says Gudrun. "It came down once. I\'d like a word with whoever left it hollow."' },
          look: 'The foot of it is packed solid, and rings if you kick it.',
          stage: 'What fell into the tower is being broken up, and rammed down into the foot of it.',
          done: 'The foot of the tower is packed as hard as a tooth. Nobody will see the old floor again, or what was left on it. Nobody will knock it over, either.',
          words: { veth: 'VETH. Everything loose in the foot of the tower sits down at once, with a thud that you feel in your teeth.' },
          held: 'It blew a gale at the Vigil, and the tower did not notice',
          later: { gudrun: '"I kicked it," says Gudrun, of the tower. "I\'ll be limping till the spring. It\'s grand."' },
        },
      ],
    },
    {
      ask: 'Built up past its old height, it would be seen from a good deal further off. Levelled where it is, it would be done in half the time.',
      ways: [
        {
          label: 'Higher', but: '4 more stone, seen further', say: 'build it higher', like: /\b(?:high(?:er)?|taller|up)\b/, wants: { stone: 4 }, days: 2, reach: 2, tough: -1,
          for: { frode: '"I can see where it would be, from my door," says Frode. "Another six rows, and I could see it."', steinar: '"Up," says Steinar. "There\'s a hill between me and it, and the hill\'s not going to move."' },
          look: 'It goes up a good way past where the old stone stops.',
          later: { frode: '"I can see it from bed," says Frode. "I counted it. One."' },
        },
        {
          label: 'Level it', but: '4 less stone, less seen', say: 'level it off', like: /\b(?:level|short|low(?:er)?|enough|stop)\b/, wants: { stone: -4 }, days: -2, reach: -1, tough: 1,
          for: { torunn: '"That\'s high enough to fall off," says Torunn. "I\'ve looked into it."' },
          look: 'It has been levelled off short, and lights only the nearest ridges.', held: 'There was a wind at the Vigil that went clean over the top of the tower, and never touched it',
          later: { frode: '"I\'m told there\'s a light," says Frode. "I stand on the wall. I\'ve tried the roof."' },
        },
      ],
    },
    {
      ask: 'Somebody will have to go up there with an armful of wood, every night there is a fire. There could be a stair, inside. Or there could be iron rungs, up the outside.',
      ways: [
        {
          label: 'A stair inside', but: 'others bring wood', say: 'build a stair inside', like: /\b(?:stairs?|inside|steps)\b/, wood: 0.4,
          for: { dagny: '"A stair," says Dagny. "I\'d bring an armful over, when I was up. I\'m always up. But I\'ll not climb a wall with it."', brekka: '"Stairs," says Brekka. "Then it\'s not only you that can do it."' },
          look: 'There is wood on the bottom step that you did not put there.',
          later: { dagny: '"It was my turn, at the Vigil," says Dagny. "There\'s turns. Nobody\'s ever said so."' },
        },
        {
          label: 'Rungs outside', but: 'quick; you haul', say: 'put rungs up the outside', like: /\b(?:rungs?|outside|iron|ladder)\b/, wants: { timber: -5, iron: 1 }, days: -2, alone: true,
          for: { steinar: '"Rungs," says Steinar. "It\'s an afternoon, and a head for it."', gudrun: '"Rungs," says Gudrun. "I\'ve seen the stairs people build."' },
          look: 'Iron rungs go up the outside of it, and only you go up the rungs.',
          stage: 'The walls are whole. Iron rungs are going up the outside, and stop halfway.',
          done: 'There are rungs to the top. Everybody goes up as far as they care to, which for most of them is four.',
          later: { dagny: '"I got as far as the sixth rung, with the wood," says Dagny. "I put it down again. I did mean it."' },
        },
      ],
    },
    {
      ask: 'The last thing is what to burn. Pitch is bright enough to show through anything, and gone by morning. Turf and split logs burn low and red, and twice as long.',
      ways: [
        {
          label: 'Pitch', but: 'shows through fog and snow', say: 'burn pitch', like: /\b(?:pitch|bright|resin)\b/, wants: { pitch: 1 }, stores: [['light', -0.15]], spares: [['late', 3]],
          for: { dagny: '"Pitch," says Dagny. "You want it seen, don\'t you? I can spare it. I can nearly spare it."' },
          look: 'It burns white, with a black smoke.',
          later: { brekka: '"You couldn\'t see your own feet, and there it was," says Brekka, of the light. "Like a nail in the sky."' },
        },
        {
          label: 'Turf and logs', but: 'lasts; lost in fog', say: 'burn turf and logs', like: /\b(?:turf|logs?|slow|wood)\b/, wants: { pitch: -1 }, slow: true,
          for: { gudrun: '"Turf," says Gudrun. "A fire that\'s all show is out by midnight."' },
          look: 'It burns low and red, and the fog hides it.',
          later: { brekka: '"I was out in that fog, and I looked for your light," says Brekka. "I dare say it was there."' },
        },
      ],
    },
  ],
  drove: [
    {
      ask: 'The west wall is the one between the road and the hill. Built high, nothing with teeth would come over it. Nor would the deer, that come down there at dusk.',
      ways: [
        {
          label: 'High', but: '3 more stone, and no wolves', say: 'build the west wall high', like: /\b(?:high(?:er)?|tall|wolf|wolves)\b/, wants: { stone: 3 }, days: 1, spares: [['wolves', 5]],
          for: { thora: '"High," says Thora. "I\'ve watched a wolf look at a wall. They do sums."', ingrid: '"Higher than a wolf," says Ingrid. "And then one more, for the clever one."' },
          look: 'The west wall is higher than a wolf can jump.',
          later: { signy: '"There were deer stood at your wall, looking at it," says Signy. "So was I."' },
        },
        {
          label: 'Low', but: '2 less stone; deer cross', say: 'build the west wall low', like: /\b(?:low(?:er)?|deer)\b/, wants: { stone: -2 }, days: -1, spares: [['wolves', 1]], stores: [['hide', 0.15], ['food', 0.15]],
          for: { signy: '"Low," says Signy. "My mother stood behind that wall with a bow, and we ate all winter."' },
          look: 'The west wall is low, and the deer come over it at dusk.',
          later: { thora: '"There was a wolf on the road," says Thora. "Walking down the middle of it. It moved over for me."' },
        },
      ],
    },
    {
      ask: 'The straight way for the east wall is over the best grass on this side of the hill. It could go round.',
      ways: [
        {
          label: 'Straight', but: 'quicker, less grass', say: 'build the east wall straight', like: /\b(?:straight|over|through)\b/, days: -1, stores: [['food', -0.1]], silver: 5,
          for: { sten: '"Straight," says Sten. "I\'ve built a bend. It\'s round the back of my house. Don\'t go and look at it."' },
          look: 'The east wall runs straight, over what was the best grass.',
          later: { ingrid: '"Mine are eating thistles," says Ingrid. "They look at me."' },
        },
        {
          label: 'Round the grass', but: '3 more stone', say: 'take the east wall round the grass', like: /\b(?:round|around|bend|grass)\b/, wants: { stone: 3 }, days: 1, stores: [['food', 0.2]],
          for: { ingrid: '"That\'s the one sweet bit of grass on this hill," says Ingrid. "Put your wall through it, and I\'ll put you through your wall."' },
          look: 'Further on the east wall bends, to leave the good grass to whoever has sheep.',
          later: { ingrid: '"You went round," says Ingrid. "I\'ll say it the once. I noticed."' },
        },
      ],
    },
    {
      ask: 'There is the gate to settle. It could be barred at dusk. Or it could be left on the latch, for whoever might be on the road.',
      ways: [
        {
          label: 'Bar it at dusk', but: 'fewer callers', say: 'bar the gate at dusk', like: /\b(?:bar(?:red)?|shut|lock(?:ed)?|dusk|night)\b/, spares: [['nerves', 5], ['dark', 4]],
          for: { signy: '"Bar it," says Signy. "What comes through a gate at night hasn\'t come about the sheep. Or it has."' },
          look: 'The gate is barred at dusk.',
          later: { knut: '"I heard somebody try the gate, in the night," says Knut. "By the time I\'d my boots on they\'d gone. They might have been anybody. They might have been nice."' },
        },
        {
          label: 'On the latch', but: 'more callers', say: 'leave the gate on the latch', like: /\b(?:latch|open|unlocked|strangers?)\b/, comers: 1, stores: [['iron', 0.15], ['draught', 0.1]], frets: 5,
          for: { knut: '"On the latch," says Knut. "What if somebody came? In the night? And it was shut?"' },
          look: 'The gate is on the latch, day and night.',
          later: { knut: '"There was a man came through with needles," says Knut. "I bought nine. He\'d a cousin in every place I\'ve ever heard of."' },
        },
      ],
    },
    {
      ask: 'Stone, all the way along, would carry carts the year round. Left as grass, it would feed the herd as it went.',
      ways: [
        {
          label: 'Lay stone', but: '3 more stone, for carts', say: 'lay the road with stone', like: /\b(?:stones?|pave|carts?)\b/, wants: { stone: 3 }, days: 1, stores: [['iron', 0.15], ['light', 0.1]],
          for: { yrsa: '"Stone," says Yrsa. "The beasts go by in one week. I go by in the other fifty-one."' },
          look: 'It is stone all the way along, with two pale lines worn in it.',
          later: { yrsa: '"I didn\'t get out and push," says Yrsa, of the road at the Notch. "Not once. I didn\'t know what to do with my hands."' },
        },
        {
          label: 'Leave it grass', but: '4 less stone', say: 'leave the road grass', like: /\b(?:grass|green|leave)\b/, wants: { stone: -4 }, days: -1, stores: [['food', 0.05]], silver: 8,
          for: { ingrid: '"Grass," says Ingrid. "You try walking thirty miles with your dinner a mile behind you."', thora: '"Leave it green," says Thora. "I like a thing you can walk on in the summer with nothing on your feet."' },
          look: 'It is grass from wall to wall, and cropped as short as a beard.',
          stage: 'The walls are up and the pens are ready. The road between is being cleared of thorn, and the worst holes filled.',
          done: 'The road is clear, and green from wall to wall, and lies down in front of you as if it wanted its back scratched.',
          words: { sol: 'SOL. The wet goes out of the whole length of it, and the grass gets up behind, as if it had only been waiting to be asked.' },
          later: { ingrid: '"They came through fat," says Ingrid. "I\'ve never seen a beast look pleased with a road."' },
        },
      ],
    },
  ],
};

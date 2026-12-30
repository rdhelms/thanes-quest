# Thane's Quest

An open-world action RPG inside an early typing-adventure shell. You walk a small frozen valley,
fight foes who show what they are about to do, and do everything by clicking, tapping or pressing a number. Or by
typing, which does all of that and a good deal more.

Everything in it is original: the world, names, characters, art, sound and text. It is free to use,
change and share, for anything: see [the licence](#licence).

## Run it

```bash
npm install
npm run dev
```

Then open the address Vite prints (normally http://localhost:5173/).

A built copy is hosted at https://thanes-quest.daventry.io. Saves are kept by the browser, for
the address they were made at, and in the player's account if they make one (see [Accounts](#accounts)).

A push to `main` goes live by itself: Cloudflare runs the tests and builds it
(`npm test && npm run build`), then deploys it (`npx wrangler deploy`). A failing test stops the
deploy, and what is live stays. `npm run deploy` still publishes by hand, without the tests.

| Command | What it does |
|---|---|
| `npm run dev` | Development server with debug commands enabled |
| `npm test` | Unit tests plus a headless play-through of the whole game |
| `npm run typecheck` | Type-check only |
| `npm run build` | Type-check and build a static site into `dist/` |
| `npm run preview` | Serve the built `dist/` locally |
| `npm run deploy` | Build and publish to Cloudflare (needs `wrangler login`) |

## How to play

- **Arrow keys** walk. (The menu can switch this to tap-to-start, tap-to-stop.) Off any side of the
  picture is the next one. The ground is not walked by clicking or tapping on it. A click or a tap
  on somebody walks over and talks to them; on a door, goes through it; on a thing, takes it, or looks at it from
  where you stand; on something hostile,
  it strikes if it is within the blow and closes with it if not (with a bow in hand, it shoots; one keeping to its own ground
  and not yet come near is looked at first and gone for at a second tap, or, with something to say, spoken to). A mouse shows a hand over whatever a click would do
  something to. A tap reaches a little wider than a click. In a menu, a tap off it puts it away,
  and a tap on a row that costs or fetches silver only marks it: a second tap trades.
- **Nothing has to be typed.** Under the picture (or beside it, in a short window) is a row of
  numbered buttons offering what can be done where you stand: who to talk to, what to take or try,
  the runewords and spells you know, the map, and indoors the way out. Click one, or press its
  number on an empty typing line (1 to 9, then 0). Out of a fight, spells with nothing to do where
  you stand share one button, Cast a spell. The runewords, the spells and the draughts hold
  the first numbers, in the order they were learned, and keep them wherever you are; a word not
  ready yet stays in its place, dimmed, with the seconds left on it. What belongs to the spot comes
  first in the row, numbered after them: Look around and Map (or Go out) always first and in the
  same place, then the rest. Bag and Menu buttons sit at the end of the row. A button never gives
  a puzzle away: what is in the way is offered to be looked at, then thought over (`think`), and
  only then does what might be done about it get a button.
- **Ctrl** swings your weapon, or looses an arrow if a bow is in hand: an arrow goes at whatever
  you are fighting (or, clicked or tapped, at what was pointed at), and the quiver never runs out.
  **Space** does the same when the typing line is empty.
- **Shift** (held) raises a guard: you cannot walk, but you can turn, and blows from the front
  mostly bounce.
- **Tab** opens your bag (so does typing `inventory`): a row for each thing carried with its
  weight, how full the pack is, and your silver. Choose a thing to read about it and to drink, eat,
  read, use, ready, wear, take off, drop, or put in a chest. The bag also lists what lies on the
  ground where you stand, and what is in the chest there, to take back.
  **Esc** opens the menu (bag, map, quests, character, journal, save, restore, settings, how to
  play, account, send feedback, start again; the settings are music, sound effects, how walking works, whether fights
  wait for you, whether they and the cold are fair or gentle, and whether anonymous play statistics are sent, with the privacy page under them). Whatever the menu opens comes back to the menu when it is closed; Resume,
  or Esc on the menu itself, goes back to the game.
- **Typing is the richer way to play.** It reaches everything the buttons do and a great deal
  they do not: things to ask about that no menu lists, things to try that nothing offers, and
  most of the jokes. Enter sends the line; Enter on an empty line repeats the last one. While
  anything is on the typing line the world waits, as it does while a box, the bag or a menu is
  open. Typing goes on while a message, the bag or a conversation is open, and Enter sends it.
  Naming something across the picture (`talk to smith`, `read sign`) walks you over to it first,
  round whatever is in the way and never onto ground that would hurt you; an arrow key stops the
  walk. Looking is done from where you stand. Walking can be typed too: `go north` (or `n`) walks
  off that side of the picture, `go to the inn` or `enter hall` goes in at its door, `leave` goes
  back out, and `go to sigga` walks over to her. `where is the tarn` (or `go to` a place not in
  sight) tells the way to anywhere in the valley, anywhere you have been, and anywhere you have
  been sent, and the way through any wall between. A question (`who are the reavers?`, `what do
  the dead want?`) is put to whoever is beside you; with nobody there, you get what the hero knows,
  or are told who might. Any row of a conversation can be typed instead of picked: `ask sigga about
  odd's girl`, `tell marta about payment`, or just `his girl` while talking to Odd.
- **F1** is help, **F2** turns sound on and off, **F3** brings back your last line to edit, **F4**
  is the map.
- **The mouse** also answers a message (click it), picks a row from a menu, and looks about the
  map: drag it, scroll (or **+** and **-**) to go nearer or further off, and click a place to name it.
- **Looking away pauses the game.** When the window or tab loses focus the world stops; any key,
  click or tap goes on.

Some things to type: `look`, `look at sign`, `take hatchet`, `equip hatchet`, `talk to woman`,
`ask elder about barrow`, `read tome`, `cast flame`, `buy sword`, `wear torc`, `swap` (changes
between your last two weapons), `map`, `exits`, `think`, `quests`, `feats`, `journal`, `skills` (the character
sheet), `deeds`, `time`, `save`, `help`.

**Carrying.** A pack holds 35 to begin with. A wolf pelt weighs 3, a bearskin 15, a draught 1, a
sword 6, mail 20; silver weighs nothing, and so does anything a story needs, which can never be
put down. What is in hand or worn is not in the pack. A full pack asks what comes out of it for
the new thing (`leave the pelts and take the sword`), or takes it all the same up to half as much again
(`take it anyway`), and then it is slow going. A journey of four hours or more eats what is packed for
it and burns a light if the dark comes down on the way; without them it is longer, or leaves you with no
breath (`src/engine/pack.ts`). Whoever lives out there will send a thing down to the chest at the inn
(`send the pelts to the inn`), for nothing if you have been a help to them. Eat, sell (Odd buys
back what he made; Fenn takes back books you have read), `drop` things (they stay where they are
put, to be taken again), or keep them in the chest at the inn (`put pelts in chest`, `take sword
from chest`). `weigh` tells what something weighs. Three things let you carry more: a pack Brekka
the trapper makes from six wolf pelts or four deer hides, the wind that comes of long practice at walking, tracking and making (Stamina), and something found far out
in the wild.

There are eleven skills, and they rise only by use: Blade, Block, Archery, Sorcery and Mending in
fights and after them; Lore by reading runes and books and speaking runewords; Tracking by following
prints and by watching, catching and fishing for what lives wild; Hardiness by being out in the
weather beyond the valley; Brewing by tasting and brewing; Craft by fires, mending, making and
building; Speech by getting people round. Skills going up raise the hero's level, shown at the top
left of the screen, and each level makes Health, Mana or Stamina stronger, whichever has been practised most, with
nothing to choose (`src/engine/growth.ts`). Runewords are learned from standing stones and spoken by typing the word.

Talking to someone opens a menu of things to say, buy or give; you can also type `ask <name>
about <thing>` for subjects the menu does not list. What somebody buys and sells is under one row,
and small talk, with what you have asked already, under another (`src/engine/talkrows.ts`). A row ending in `...` (telling Tova a name, writing in the
register at Tally Gap) puts its start on the typing line for you to finish in your own words: `my
name is ...`, `write ...`.

On a phone or tablet (or with `?touch` in the address) the controls are on the screen (`src/phone.ts`).
Slide a thumb anywhere on the lower left to walk. The hero's level, health,
stamina and mana are at the top left; quests, bag, map and menu at the top right, with a red mark
on whatever holds something new that is of use. At the lower right are the sword, the shield, the draughts and the
runewords, and over them the two or three things most worth doing where you stand, with the rest
behind `...`. In a fight those are the ways to answer it, and what would answer a blow that has
caught you out before lights up. Buttons keep their places under a thumb (`src/steady.ts`), and one that would spend the
last of something, or silver, or carry you off, asks first (`src/engine/sure.ts`). Type opens the keyboard, to say or do anything else. Held upright, the picture is a
window that follows the hero (and any foe near), under more sky, and it ends at a clear edge above the controls: that
edge is the way south, and lights under the hero as he comes to it if there is a way on. Held sideways it
is the whole picture, with the controls over it. Added to a phone's home screen, the game opens full screen.

Every fight starts with words: what has seen you is said under the picture, and so, now and then,
is what is hurting you. LOOK names whatever is about and what it is doing. Nothing strikes in the
first two seconds after you walk into a screen (three on gentle). A blow is felt: the foe flashes
white, the picture stops for a moment and shakes, harder and edged in red when you are the one hit,
and a phone buzzes (with sound on). A foe that has been hit shows a burst where the blow landed and a bar of
what fight it has left, and one struck down is said to fall. ISKA holds every creature in the
screen, whatever it was doing, even one still on its way in, and for longer the further off the
furthest is: long enough to walk to it and past it. Standing still where you said it (no step, blow,
spell or arrow) keeps it holding, up to thirty seconds. Whatever you strike comes loose, though
VETH throws a thing as it stands. VETH throws whatever is near back across the
snow, and it is a moment getting up. A beast that has been burnt, or that comes
near a fire, gives way before it. Gentle fights (in Settings, which keep whichever game is taken up) take about two thirds off every blow you take
and add half to every blow you land, and nothing follows you out of the screen you walk off.

Fights are in real time (a setting, off to begin with, pauses them until the player acts). Before a foe does anything it shows a `!`, and a line says what its body is
doing. A quick blow is met with a guard. A heavy one (a leap, a charge, an overhead swing, the hands
of the dead) goes through a guard, so step aside. A bear that rears and roars is bluffing: stand.
Answered right, a foe is "Staggered!" and the next blow counts for more; but some come straight back with
a second blow of another kind, the hardened ones oftener. A move that has caught you out is pointed
out, its mark red if it is heavy and the button that meets it lit, until you have met it rightly once:
after that the sign is yours to read (gentle fights always say). Out in the open country foes are not much softer
than you are well armed and well grown, until you have outgrown the country they live in: from then on each level
of yours takes most of one off them (`keepsUp` in `src/engine/combat.ts`). LOOK says so of a tough one. Each foe has only so much
nerve. Wounds, wasted blows, fire, noise, a light at night and seeing its fellows go all take from it.
Then beasts run and people yield, and you `let them go`, `take their purse` or `strike them down`;
which you did gets about, and changes how others meet you. Some never break. Other ends: `throw it
some meat`, `yield` (half your silver), `back away` from an unhurt beast. The ground counts: trees and
rocks stop arrows and charges, and guard your back; ice, or ground frozen with Frost, takes the feet
from whatever charges; a pack over two-thirds full makes stepping aside dearer (`drop my pack`);
beasts downwind smell you sooner. Running is a bad plan. The buttons offer all of this, with its cost.

**Fighting moves** are learned from foes. Whoever answers the same sort of blow rightly three times can do it
themselves: a heavy blow, a leap, a felling cut, a long thrust, a shield run, snow in their eyes, a bear's roar. Three are to be
had near home, and one in each far country from whoever fights that way there. Each takes breath, has a button in a fight
(three at once, the rest behind `Another move...`), can be typed, and is on the character sheet. What they are, what teaches
each and what is taken for it when typed is `src/game/data/moves.ts`; what they do, `src/engine/farmoves.ts`.

A swing, a shot or a guard turns you to the
foe first, if one is within reach and you are not facing it. Nobody can walk where the near face of a wall is drawn. In a fight, once you are hurt, the first
button offered is a draught (its number does not change). The health bar flashes when you are badly
hurt, and swinging with no breath left lands weak blows until you catch it. Each skill grants
one to three perks as it rises, and the first time one makes a difference you are told (the character sheet, `skills`, lists what you have earned, and is the only
place that gives the rest of the numbers: people out in the world say how you have come on, and ask what happened to
you when you are badly hurt). A full pack shows on your back, and breath shows in the cold, quicker the less of it is left. The line under the typing
line shows what is in your hands, the runewords you know, and any boon still on you (Ward, Might,
Light, Warmed, Hush, Keen, Still, Wind, Rested), and how cold you are (Chilled, Cold, Numb).

**Spells.** Five, learned from books: Flame (free, on the table in Fenn's hut), Mend, Frost and Ward
(Fenn sells them, Runa sells Mend for less, and a hunter's store may hold one), and Light (for a
kindness). Cast by itself a spell goes ahead of you, or at whatever is fighting you. Said at a thing
(`cast flame at the box`, `freeze the water`, `mend the roof`, `light the floor`) it does what the
thing lets it: Flame thaws, lights, burns, dries and cooks; Frost holds water, snow and a blade and
lays a fire low; Light shows tracks, floors and a way through fog; Mend puts broken things and roofs
back, for a little wood; Ward keeps off wind and storm as well as blows. A spell's button names the
one thing it would do here, or opens a list. Each costs mana and has a reach, and both what it does
and how far grow with practice. `spells` lists what you have found out so far.

Eight things grow wild, each in its own country (frostcaps, red moss, pine resin, wolf's-beard,
crowberries, reed root, starwort only at night, glowcaps only under the ground); a tap or `take`
picks one, LOOK says what grows about, and it grows back in two days. Each does three things: Taste
(`eat`) shows the first, Smell the second, and Runa tells what she knows. With a little pot (Runa
or Halla, 4 silver) and a fire (your own, a hearth, or Runa's, or the Flame spell and no fire at all), Brew something (`brew resin and
lichen`, `mix X with Y`) makes a draught of whatever two or three of them have in common, and shows
which brought what. Draughts mend, warm, give wind, steady a word (ISKA holds longer), hush your
steps (what keeps its ground gives you more room), sharpen your nose (what is in the screens around
is said as you come in, and marked at the edges of the picture) or let you see in the dark; bile and chill are the bad ones, never deadly.
A few that go together well have a name of their own and do something more. A draught lasts half a
day, says what it is good for, and shows how much of its time is left. Runa sells
four recipes, the first of them for the cold, with the makings and a pot in the price. The journal keeps what is known; `what does the resin do`, `what goes with moss`, `what can i
brew` and `brew something against the cold` are typed. Runa buys what you pick and Halla buys what you brew.
People need them too: a chill, a cut, a lost night's sleep, game that has gone wary. Whoever tells you
of it says what a draught for it must do, what makes one, and when each plant can be found. A plain one cures
somebody once; one with something else good in it keeps the house well for most of a season, and people
learn it and brew it for each other. Chills and coughs go from house to house, and the last flask can go to one,
be shared between two, or be kept for the other.

**Silver.** `buy two draughts`, `sell all the pelts` and the like trade several at once; tapped, a
row asks how many. A buyer gives less for more of the same until some of it has been used, skins and
meat fetch more in the winter, and people who come back to the country bring the price of what they
make down (`src/game/data/prices.ts`). Hollowmere has only so much meat, hide, iron, wood, light and
draughts by it: what comes down the roads and what you sell adds to it, a winter and a bad night take
from it, and prices, the shelves and what people say go by what is left (`src/engine/stores.ts`). Building anything takes a bag of nails from Odd's forge
(bought, or made from iron-stone); Halla sells window glass, to set in a house that is lived in: its
light can be seen, from there and the next screen, through fog and storm. What a settler is short
of can be paid for. Reavers who keep a camp or a roof will leave it for silver (`pay them to
leave`), and wolves and bears will follow meat thrown to them, for a day, or for good if a fire is
made where they lay. A button that costs something says what.

Out past the valley the cold gets in. It falls faster in the open, in the wind, the further
out and at night, slower among trees and rocks or sitting (`huddle`), and comes back under a roof,
in the valley, under the Giant's Table and by a fire. It never kills: Chilled frosts the edges of
the picture; Cold takes away the faster walk out of doors and weakens blows and breath; Numb
weakens them more and slows every step. With wood about (lying under trees, or an armful
carried) and Halla's flint, a torch or the Flame spell, the
Make a fire button or `make camp` lights one beside you; beasts keep off it, Sit by the fire passes
an hour, and Sleep by the fire passes a night. What is worn helps (bearskin cloak, a muffler, a
pelt or bearskin over the shoulders, worn from the bag), wading soaks you, ISKA chills whoever says
it and lays a fire flat while it holds, SOL and mending warm you, and Runa's tonic keeps the cold out half a day.
A house with its fire lit keeps the cold off its step, and a wall or a crag keeps off the wind. Where a
place wants the night, daylight or a clear sky, and that is all it wants, a button waits for it.
Dead wood is drawn where it lies: so many armfuls to a place, by its trees, a quarter of an hour to
gather each (`gather wood`; a hatchet cuts two at once, and finds more), and a day for the wind to bring
down another (`src/engine/cold.ts`).
`how cold am i`, `rub my hands`, `stamp`, and `ask <anybody> about keeping warm` are typed. The cold
is off on gentle, in a fight it bites half as hard, once the winter has broken it is felt only above the snow line, and the road past the north gate does not have it.
`npm run qa -- way` reports how far warmth falls on the newcomer's walk south (`FROM=ford` starts it
at the valley's mouth), in the game's own weather and in each kind (`SKY=blizzard` for one).

Out there the weather changes on its own, a spell (three game hours, a real minute) at a time, the
same in every game: clear, overcast, light snow, heavy snow, a hard wind, a blizzard, freezing fog
(`src/engine/weather.ts`, `src/game/data/weather.ts`). The cold bites harder in a wind or a storm and
less under cloud at night; new snow fills prints and a wind scours them off open ground (VETH sweeps
them clean); herds go into the trees before a storm, small things sit tight in one, ravens fly low
before one and not at all in fog or heavy snow; fog and snow shorten sight both ways (the skyline
goes, and keepers notice you later); a spark will not take in a wind on open ground, nor anything in
a blizzard (a wood, the Flame or ISKA will do); starwort shows only under a clear sky and crowberry
and moss only where no new snow lies; a blizzard takes the stride away and every third step on open
ground, and a known way takes half as long again. SOL breaks the cloud or lifts a fog for a moment,
VETH tears a fog, ISKA holds the falling snow. LOOK and TIME name it, `look at the sky`, `will it
snow?` or asking Halla, Ivar or Brekka foretells it, and so do signs (a ring round the moon, the wind
backing, ravens flying low). `wait out the storm` (a button by a fire or under a roof) passes it.
None of it in the valley, indoors, at the watchtower, the Hanging Tree or the Giant's Table, and on
gentle it is only to be looked at. `/set sky.is blizzard` forces a kind, for looking and testing.

Eight hand-made outdoor screens are the valley, with a screen of road between each and the
next, so the valley is five screens by five. (The ninth, the old watchtower, stands two screens
beyond its mouth, on the south road.) The roads are generated, each with a description written by
hand, and nothing hunts on them: a path through, and its description says where it leads. Walk off the valley's edge and new country is generated a screen at a time: the same
place every time you return, and tougher the further you go. No two places within fourteen
screens of each other share a name. A few great places can be seen on the northern skyline from
some screens off, standing over the forest, and looking around names them. It comes in nine kinds (pinewoods,
open fells, frozen meres, ruins, reaver camps, crags, dead woods, shrines and lone steadings), with
their own creatures, people to trade with, and things to find. Camps, empty houses and rings of stones
are each left, or built, in one of several ways, with something of their own to be found
(`src/engine/again.ts`, `src/game/data/again.ts`). Near home most of it has nothing
living in it by day (the quieter music says so); further out, less and less does. What is killed
stays dead for two days and nights. What lives out in the wild keeps to its own ground (a kill, a
den, a camp, a roof): it warns you once in words when you come near (which stops a walk that would
take you onto its ground), lets you by if you go round, comes only if you come on or strike it, and
never follows you off its ground. Past the first wall some of the beasts do come hunting, more of
them the further out (`marches.hunts`), until you are well past the level their country is fit for,
or when fighting is gentle; then they keep to their ground like the rest. Nobody is ever come upon inside it by walking into a screen, and
nothing living keeps ground along the foot of a march's wall. A walk made for you (a typed `go to`, or over to
somebody pointed at) goes round all of it, and wide of anything that has not seen you yet; where one of the dead is in the way, it stops and
lets it go by. Anything else keeps to its own business until you come near it
or hurt it, and can be gone round; once it has seen you, it and its pack come, and wolves, bears
and bandits run faster than you do. Turn your back and they run you down: face them, and stepping
back from a blow still works. (Out of doors with nothing hostile about, you walk half as fast again.) Only the slow dead can be outrun. The dead walk north, spread out,
and turn only for somebody coming at them or brushing past them, not for somebody standing still to
let them by; they follow one screen, then go back to their road.
Said at them, SOL turns them back to it for a while, until one of them is struck.
Between the first and the last wall, north of the valley, the old road is theirs: their track runs
north, they walk it day and night, and at the last wall they stand facing the rock. Whatever else is hunting you follows
you from one screen into the next until you are back in the valley or at a haven (a shrine, or a
steading where somebody lives), or, when fights are gentle, not at all. What holds a place you were
sent to stays there, to be dealt with there. The four screens round the Giant's Table have nothing
living in them by day. By night the dead come up to the Table, to the edge of the light of the rune
under it, and stand there facing it; they turn for nobody, and come no nearer. Some screens have prints across the snow. A line of them goes on over the edge into the next
screen, for a few screens: wolves, a bear or reavers going home to the ground they keep (fresh while
it is kept), or the old prints of somebody who fled the cold, going to what they left behind. LOOK
reads them, `follow` (or the Follow the tracks button) goes the way they go and reads each new
screen, `backtrack` goes back, `how old` dates them, and Toke and Brekka teach reading them. Some of the
valley's roads have something of their own (stones, fences, a fold). Walking into a place with a
name of its own for the first time, or one you were sent to, writes its name across the picture and
stops you, so a held thumb does not carry you through it.

About six screens out from the middle, past every place with a name, the land rises in a wall of rock
that goes round the whole country: a march. No two stretches of it run alike: it wanders in and out as
mountains do (`src/engine/marches.ts` says which country any screen is in, and a wall stands wherever
that changes). It is crossed only at about two passes on each side, each held by
reavers or a wolf pack, and nobody goes through while one of them stands. Reavers will let you by
for every coin you carry (`pay the toll`, or the button); they answer other things put to them, and
whoever carried one of their own home is let through for nothing. Anywhere under the wall,
LOOK says which way the nearest pass lies. Once beaten, a
pass stays open. Said at a pass, ISKA stills whoever holds it, and while it lasts the gap can be walked
through; they go on holding it. The first march's eight passes are each a place of their own
(`marches.crossings` in `src/game/data/crossings.ts`), each with a way past for somebody who will
neither fight nor pay: lighting the drovers' fires, breaking the ice off a stag, sitting up with a
fire, working a ferry passage, carrying an apology back to Halla. There are more marches further out (about 10, 15, 21, 28, 36 and 45 screens), each
tougher. Each stretch of country between walls is fit for a hero of about some level (`marches.fit`: 7 past the first
wall, 13 past the second, up to 38 past the last), and somebody not up to it is told so at the pass, and again if they fall out there.
There is no edge to the east, west or south. On its north side the second is the last: it runs on east and west without end, and has
no passes, only a gate. `map` shows everywhere you have been, drawn in ink and wash on a sheet of vellum over the
whole window: the places that have names of their own by name, a red pin where you stand, a gold pennant
anywhere you have been sent, the walls of the marches as mountains with the gaps where passes go
through, and the snow going from it as the thaw does its work. The arrow keys look about it. A gold arrow at its edge points to anywhere you have been sent that is out
of view, and a click or tap on it looks there; a red one points back to where you stand. A place
with a name of its own that you have stood in can be walked to from the map (tap it twice, or Enter,
or `go to <place>`): the hours pass and you are there. Not with anything hostile about, not from the
road beyond the gate, and not through a wall by a pass you have not opened. There is a day and a night, it snows, and there is music (Esc opens the menu to
switch music or sound effects off).

The country can be heard, and what is heard is so: the wind blows as hard as the weather does, a fire
is louder the nearer it is, feet sound of what they are on, and a wolf that howls at night is a wolf,
that way and about that far off. A blow or a bow being drawn is heard before it lands. Out in the
country the music stops now and then to let all this be heard. LISTEN says it in words, and what is
in the places next door as well, unless the wind is too high.

The first story, The Cold Hearth, ends with a fire lit and a ring given. That does not finish
the game:

- **The forge.** With the hearth lit, Odd will temper your blade and armour, for more silver each time.
- **The Elder's work.** Asked for it, Marta sends a Thane to places in the wild that want dealing
  with, each further out and better paid than the last. Every other one is under the ground. They are
  marked on the map.
- **People.** Three live out at lone steadings (a trapper, an old hunter, a herb-wife). Each
  trades, tells what lies nearby, and has something they want and something worth having.
- **Vaults.** Ruined towers have dark vaults under them: take a light. Some hold trinkets, which
  are worn one at a time. The stair goes on down: six to eight levels more, where what is done on one
  tells on the others (water let out at the top fills the bottom), a wind that takes a torch, and
  silver by weight. The thaw makes another place of it. The four far countries have no such towers. Each has a way down of its
  own, with one of two first rooms (`src/game/data/mouths.ts`), and its own place under that: the
  Rootway, the Drowned Hall, the Wind Stair and the Old Forge (`deepfar.ts`).
- **Under the ground.** Now and then in the wild there is a way down to be found and opened: a
  barrow, an old mine, a cellar under a fallen house. Below are five to eight dark rooms, most with
  something in the way that the place explains and more than one way past it, and something at the
  bottom.
- **What lives down there.** Every way down has a room of foes and then a great
  one, with moves of its own and a turn halfway: the howe-king, the White Dam, the Cellarer, the
  watch-captain. Each kind keeps three things that are not sold or made anywhere, and gives up one
  each time one of them is beaten. The foes are in `src/game/data/depths.ts`, the things in `spoils.ts`. In
  the far countries they are creatures met nowhere else: the Old Borer, the Millclaw, the Hush and the Walking
  Forge (`deepfoes.ts`).
- **Houses to live in.** Every empty steading in the wild can be gone into, and one that nothing
  keeps can be claimed (Claim this house, or `claim the hut`), and more than one: so can a hut
  you built or a roof you put on. Each goes on the map, `call it <name>` names it, and `go home` finds
  the way back. Inside are a chest, a hearth that burns two days on an armful of wood, a bed while the
  fire is lit, and a stack for wood. Do up the house (or `make a table`, `hang blue cloth on the walls`,
  `move the shield over the hearth`, `put the cup on the shelf`) lists what can be made of it: the walls,
  the floor, furniture, the bed-curtain, the outside, and where things hang. A bedroom and a workshop
  can be built on, in two goes each. A night in the bedroom teaches quicker for a day after, and at the
  bench things take less and need no fire. All of it takes wood, nails (Odd), or cloth and glass
  (Halla), and shows, inside and from the yard. What there is to do is in `src/game/data/house.ts`;
  the door, and whose a house is, in `src/engine/home.ts`; the rooms in `src/engine/underroof.ts`, and
  how they are drawn in `underart.ts`.
- **Things to find.** Eighteen small scenes written by hand stand once each somewhere in the
  generated country: a cold camp with a kettle, a signpost where no roads meet, a sledge, a sleeping
  bear, a ferry-horn by a frozen mere, a bread oven in a ruin, a door with no house round it.
  Each can be looked at and tried, and each shows something more to the word ORUN. Two of them send
  the finder back to the village with something for somebody.
- **Things there is only one of.** Out past the first wall there are thirty more, each in one place in a
  playthrough: a bath, a throne, a kite on a rope, a well with no village. They are data
  (`src/game/data/oddments.ts`, and what some of them give in `oddgear.ts`); which place has which is dealt
  as they are come to (`src/engine/oddments.ts`).
- **The world's own rules.** The runewords and spells work on the country as well as on what
  lives in it. Out in the wild, again and again, there are boxes frozen into ice, bundles hung high
  in pines, sledges under the ice of meres, and hunters' stores under a heap of stones: each can be
  got at with a word or a spell (fire thaws, VETH throws, ISKA holds), or more slowly with a tool and
  an hour or two, and holds something to use more often than silver. In the vaults ORUN
  shows the trap and VETH throws a coffin's lid off. Said anywhere else with nothing hostile about,
  a word does what it would to that kind of country.
- **What lives wild.** Hares, ptarmigan, foxes, ravens over a kill, and herds of red deer that
  feed in the open by day and lie up in the pines next door at night, walking a trodden way between.
  All of them bolt from somebody walking near (less from somebody standing still) and none of them
  fights. Watch the deer (`watch the fox`, `where do the deer sleep`) to learn their habits, which
  go in the journal; follow their tracks. A bow (tap an animal to shoot at it, or `shoot the deer`),
  or ISKA and a hand, takes them. Three taken off one piece of ground in a few days leave nothing on it for five more. Ask Toke for a
  snare or buy one from Brekka (set it on a hare's run, see to it after a night) and buy a hook and line from Halla or Brekka (cut a hole in a
  mere's ice, or a river's, with a hatchet or VETH, then Fish through the hole, an hour a go). Cook something at a
  fire for more good; the folk out there, Odd and Halla buy hares, birds, char and fox pelts.
- **The lie of the land.** The country has one shape: heights, woods, meres, march walls and rivers
  that are the same from wherever they are seen, so the picture's hills are the places that way, and
  LOOK tells the same thing in words (what is far off is named only once you have been there).
  `look at the ridge`, `look at the trees`, `look east`, `climb the hill` (which marks what you can see
  on the map), `follow the river` (up, down), `where is the nearest wood?`. A river rises at a spring,
  a hot spring (bathe in it) or a fall (go in behind it), runs to a mere, and can be fished. About one
  night in four, if it is clear, the green light is up, and spells come back twice as fast; now and
  then by day a great herd goes by to the north.
- **Countries past the first wall.** The country between each wall and the next is one of its own, with its
  own ground, weather, animals and place names, and a stuff found nowhere nearer home: the Tall Woods (elk,
  heartwood), the Thousand Meres (eider, eiderdown), the Bare Fells (reindeer, shed antler) and the Cinder
  Country (musk oxen, black glass). Past the fourth wall they come round again, in stretches of each. In them stand the great
  landmarks: a giant fir, a stone head, a frozen waterfall, a ship in the ice, a rock arch, a row of ribs, a
  held fort, a burning hill, a fallen star, spires of glass. Each is seen on the skyline from a few screens
  off, is drawn and named on the map, and gives something to whoever reaches it: a view of all the country round,
  a cure, stuff to make things of, silver, arms. They are in `src/game/data/countries.ts`.
- **What lives there.** Each of the four has one great creature of its own, in place of some of the wolves, bears and
  dead: a troll that is a rock until dark, a pike under the ice, an eagle, and a cinderback with a fire in it. Each is
  fought in its own way, or let be, and leaves something worth making into arms. They are in
  `src/game/data/natives.ts` and `src/engine/natives.ts`.
  Its robbers and wolves are its own as well, and fight in their own way: axes and a pack that takes turns in the Tall
  Woods, pikes and wolves that go for the feet on the Meres, shields and long leaps on the Fells, two knives and hot ash in
  the Cinder Country (`src/game/data/marauders.ts`, `src/engine/farfights.ts`). So are the shapes of its houses (`src/engine/farhuts.ts`).
- **What is kept there.** Each of the four has its own things put by in chests and boxes, its own way of finishing
  a house and things left behind in one, and its robbers have their own things to say. All of it is in `src/game/data/farther.ts`;
  none of the goods turns up twice (`src/engine/fargoods.ts`).
- **Forts.** A held fort is entered at the gate: a guardroom, a hall with the chief in it, an iron-doored strongroom,
  and the top of the tower. Fight through it, a room at a time; or go in at night, when they are mostly asleep, and lift
  the key off the chief's belt; or climb the broken end of the wall, and break the box open for all of them to hear
  (the watchman up there has their back to you, and a drift below); or
  pay the chief to go, at a price that is named first. They are built in four ways (tower, stockade, gatehouse, round
  tower), and not all held by robbers. In some the old garrison is still on duty, dead: they do not sleep and cannot be
  paid, but there is something they are waiting for. In others beasts have moved in: they hunt by night, and follow meat by day. Once it is yours, `hire a hand`, up to four: nothing hunts near it, and they fill the strongbox.
- **Outposts.** A reaver camp out past the first ring, once it is cleared, can be claimed (`claim the camp`), and so
  can a held fort. It gets a flag, a name (`call it Farhold`) and a place on the map. Build there, a piece at a
  time and from what that country gives: a house to sleep in, a wall that keeps hunters out, a lookout that marks
  the country round, a stall that buys and sells, and one piece of the country's own. With stalls at two, a carrier
  takes you between them. Whatever a piece still wants can be sent for and paid for in silver (`send for the house`).
  Without a wall, somebody may come in the night. `outposts` lists yours.
- **Jobs out there.** Nobody gives them. A great beast (a boar, a white bear, a snow lion, or one of three dragons: black to
  the south, red to the east, white to the west) leaves prints at its kill, which lead over several screens to where it sleeps
  (`follow the tracks`); hurt, it runs, and is found by its blood. Its head sells, hangs on a wall at home, or makes one piece
  of gear. At a carriers' shelter there may be a loaded sledge to haul to another, for silver (`see to the sledge`). And a
  pass opened out there may be taken back by reavers: smoke over it says so.
- **Carriers to trade with.** `Ring the bell` at any carriers' shelter and one of three comes, always the same one there. All of
  them sell supplies, buy what the country gives (three times over for what they want that day, and double for what is
  not from there), mark a way down, a sight or a great beast on the map (`ask the way`), and take you to places you know.
  Svala has a far-glass and a coat full of pockets; Botolf has a hound, who follows you, fights beside you, carries, and
  answers to a name (`call her Soot`, `pet the hound`, `fetch`, `howl`); Torvi has arms. All of them sell fire pots (`throw a fire pot`).
- **Making things.** What the country gives can be made into things that change how you play. By a
  fire, Make something (or `what can i make`, `make mittens`, `what could the hide become`) lists
  what there is stuff for: mittens, a fur hood and hide boots, each of which stops one thing the cold does to
  you; snowshoes; snares; a torch; fire arrows, which send a beast running; an amber bead, which
  brings a runeword back sooner. Brekka sews a wolfskin cloak, and Odd, with his forge lit, makes
  iron arrows and puts rime in a blade. From past the first wall come a heartwood bow, glass arrows, a quilt to
  sleep out in with no fire, a sledge that carries more, a worm's-tooth charm and a star-iron sword. At home a smoke rack, a hide for the door and a fur blanket
  can be put in, and each does something. What is worn shows on you. Rime-ice is found only on a
  clear night, and amber only by a mere after a wind or a storm; iron-stone lies in the old mines.
  The recipes are in `src/game/data/make.ts`, and the working of them in `src/engine/make.ts`.
- **Night.** It comes round every few minutes, and more walks in the wild after dark. `time`
  tells the hour, and `wait` (or `rest`, out in the wild) lets one go by (`wait until dawn`, or `until dark`, lets go as many as it takes), and mends what an hour would (hurt in the wild with nothing about, a Sit and rest button offers it); the line across the top shows a sun or a moon at its left-hand end, then the
  renown, the silver you carry, and health, mana and stamina.
- **A second story, Where the Wind Stops**, which the Elder begins the morning after: it is
  still colder every day, and she can count. It goes south beyond the first wall for a word that
  shows only at night, and then north through a gate nobody living has passed, to where the snow
  hangs in the air. It can end in two ways, and either way the whole country thaws: the snow line
  climbs, the weather softens, the beasts lose interest, and those who held the crossings and half of
  the camps let go of them (`src/game/data/thaw.ts`). And three places with names of their own, a long way
  north, east and south.
- **The country lived in again.** Once the first story is done, empty steadings, reavers' camps you
  have cleared, or paid them to leave, and the toll-house can be brought back. `what does this place need` says what is wanted
  (a roof, wood, food, a fire; each has a button; wood somebody left by the wall counts, once), and a day or so later, if the weather lets them,
  somebody comes to live there, and can be called on: go in, and they are at home with their work about them. While the winter lasts there are only three who would, sleeping on the
  floor of the inn: ask them which house they want, and it goes on the map. The first of them asks you
  herself, in the square on the first morning after the fires are lit, and moves in within minutes of hers. After the thaw anybody may
  come, and places grow. Roads are trodden between them and Hollowmere, where nothing attacks and
  walking is quicker, and what each trade makes turns up on a stall in the village and with the others.
  The map shows the lit roofs and the roads; `how is the country doing` and the journal say who lives
  where and what they are short of. The places, people and
  words are in `src/game/data/settle.ts`, and the working of it in `src/engine/settle.ts`. What the
  people out there say is made from how things stand (the weather, what keeps the ground near by, who
  their neighbours are, what they are short of, what was brought): the ways of putting it are in
  `src/game/data/settletalk.ts`, and what is so is worked out in `src/engine/settletalk.ts`.
- **The year goes round.** Once the story is over the seasons turn, five days to each, and what
  people out there need comes of how things are: the wind, the snow, what keeps the ground near by,
  what was put by. Whoever you speak to has heard, the thing can be seen
  where it is, and a button or a typed line (tools, a spell, a runeword) sees to it. Left alone it
  goes on without you: a neighbour helps, or it costs them something, and a house may stand shut
  until the spring. Some of it comes before the end as well, once there are houses lived in: chills and
  cuts, a larder or a forge with nothing in it, a door with no hide to hang on it, and loads that stand
  waiting on the weather until somebody carries them over. A game taken up again on another day is a morning later. It is a part of the
  game fetched by itself (`src/game/after.ts`): the working in `src/engine/country.ts`, the words
  in `src/game/data/country.ts` and `seasons.ts`. `npm run qa -- year` plays a year of it, idle and
  busy, and checks that it is all so; `npm run qa -- trade` runs what there is of things for a year, and
  says what ran short, who saw to it, and what never mattered; `SEASON=summer npm run qa -- thaw` reads every place in a
  season. The picture keeps up: the snow goes, grass and barley come, leaves turn, and it snows again
  (`src/engine/thaw.ts` for the ground, `yearly.ts` for what each season brings). `npm run qa -- drawn dir`
  holds every place, in each season and state, against what is said of it.
- **People have faces.** Whoever is speaking is shown beside their words, painted in code from parts, and
  changed by how things stand with them: cold, grief, relief, the years. Whose is whose is in
  `src/game/data/faces.ts`; anybody not in it has a face made from their figure.
  `npm run qa -- faces dir` reads what everybody says, and fails if a face gives it the lie.
- **Things to build.** After the end four things can be raised again: a bridge, a mill, a beacon and a
  drove road, each in four stages of stone, timber, iron, hide and pitch, some of them barred by a
  season. Bare hands shift one loose stone a day and a pick from Odd (who sells hatchets too) as many
  as there is time for, each tree felled is one fewer standing, and a cart from Hollowmere is paid for
  by the piece. Every stage has something to settle first (`src/game/data/choices.ts`): two ways of
  doing it, each with a cost, somebody for it, and something that is so ever after; then whom to ask, and what to do when a
  storm or a trouble at home wants the same day. It is in no list until it is taken up, where it stood. People who are asked come and
  work at it, and it goes on while the player is away. What each does to trade, needs, roads, beasts and
  the map, and how Hollowmere grows with it all, is in `src/engine/raise.ts`; the words and amounts are
  in `src/game/data/raise.ts`, the pictures in `src/engine/raised.ts` and the map's in `src/inks.ts`.
  `npm run qa -- raise` plays a year with each built, in different orders, and says what changed and
  anything untrue.
- **Asked about what they just said.** Anybody can be asked about any word of what they have just
  told you. What everybody knows, and what each says of what they only mentioned, is in
  `src/game/data/common.ts`; `npm run qa -- said dir` counts the questions that get nothing.
- **Said another way.** A line the parser has no words for, or would take for something else, is put
  in words it knows, or answered on the spot, by a list in `src/game/data/tried.ts`
  (`src/engine/plainly.ts` reads it). Every line a play tester ever typed is kept in `tests/corpus`, with
  the saved game it was typed in, and `npm run qa -- corpus` types them all again.
- **What people know.** What you have seen and done is news to somebody. `tell halla about the gate`,
  `say the gate is open to halla`, or the row "Tell them some news", which offers only what the person
  would care about and has not been told. They say something to it once, and answer out of knowing it
  from then on. Word also goes by itself, quicker along a road, and may have changed on the way. Now and
  then somebody asks you to pass on a word to a neighbour, and what somebody wants told ("Tell him I've
  stopped") is on the quest list until it is (`asked`). The news is in `src/game/data/tidings.ts`;
  who knows what is worked out in `src/engine/tidings.ts`. A sentence is taken for news only when the
  news is what it says (`src/engine/meant.ts`), and a thing somebody has asked for is taken however it
  is held out: `npm run qa -- meant dir` and `signals dir` check both.
- **What is in front of them.** Everybody can be asked about their home and what is in it, the place they
  stand in and what is in sight, their trade and its tools, and whoever is near. What there is to say comes
  from the world: whose a thing is, what it is made of, the time of year, how far a work has got. The facts
  are in `src/game/data/around.ts`, who can speak of which is worked out in `src/engine/around.ts`, and it is
  put in their own voice. `npm run qa -- front dir` asks everybody about all of it: nobody may put it off.
- **A voice each.** Everybody who can be met says goodbye, takes good news and bad, puts off a question,
  thanks and refuses in their own words, which are in `src/game/data/voices.ts` by person and occasion.
  `src/engine/voice.ts` picks one, and `npm run qa -- repeats` fails if two people share a line. Somebody
  new needs an entry there (`tests/voices.test.ts` says what is missing).
- **What fits the moment.** Beside the dead, and in the scenes `src/game/data/grave.ts` names, a stock
  joke gives way to a plain line. What somebody cannot be doing (sewing at a feast, or anything in
  their sleep) is left out of what is said of them, by `src/game/data/doing.ts`.
- **The way home.** A new Thane is given a hearth-ember: `use ember` anywhere it is quiet.

`deeds` lists what you have done so far, as it is sung at the end (`src/game/data/deeds.ts`). It only
ever grows. Something new that is worth doing for its own sake wants a line there; `tests/deeds.test.ts`
says what is missing.

`quests` lists what is open, with what is next and where (what you have promised, carry, or have heard
is wanted near by comes after the stories), then who has something to ask; what is finished
is a line to open. `feats` lists your achievements (`src/game/data/feats.ts`). Points and achievements
add up to renown, the one score, and each step up in it gives more health, stamina or mana there and
then, and changes how people treat you: prices, tolls, robbers, who comes to help, who comes to live. The working of it, and of what is new since you last looked, is in `src/engine/goals.ts`.
Nothing earned, learned or explained is ever shown over a scene: it waits for the next quiet beat (a
talk over, a few steps walked on, some seconds of nothing), which is seldom more than a minute
(`Shell.between`, and `quiet` for the number in the bar; `npm run qa -- pops dir` plays every scene to see). `src/game/data/big.ts` says what each part of the story waits for at its last, which is always offered first.

`feedback` or `bug` (or "Send feedback" in the menu, or "What did you think?" on the card at the
end) opens a box for a few words to whoever makes the game. The world waits while it is open.

The game saves itself each time you enter a room, and every few seconds while nothing is hunting
you, at once when you earn anything, and when the page is put away: "Continue" on the title screen
takes up that game ("Latest" in the restore menu). It keeps a second save from the last place
nothing was hunting you ("Last safe place"), which is the first thing offered when you die ("Try again"
brings you back there whole), and
has three manual slots. A game saved before the story was written anew (version 1, November 2026)
cannot be gone on with: the title says so, and offers a new one that begins with some of its silver.
If the browser will not keep a saved game, the player is told. You can die. It is usually funny, and always your own fault.

### Debug commands (development server only)

`/tp <room>` jumps to a room, `/give <item>` adds an item, `/teach <word:iska or spell>` teaches it, `/set <flag> [value]` sets a world flag,
`/pos` reports where you are, `/gold <n>` sets your silver.

## How it is built

TypeScript, a 320x200 indexed framebuffer drawn to a canvas, and WebAudio. The one runtime
dependency is Sentry's browser SDK, for crash reports.

**It is fetched in parts.** The first is the engine with the title and the first words
(`src/game/front.ts`). The whole of the game (`src/whole.ts`) and what is under the ground
(`src/game/under.ts`), and what goes on once the story is over (`src/game/after.ts`), follow at
once, while those are read; then the words and pictures of the spring and after
(`src/game/spring.ts`), people's faces (`src/game/faces.ts`), the map and the crash reports.
All of them come within the first seconds, wanted or not, so an open page plays on with the line
lost. Nothing in the world moves while a part it needs is missing: the player is told, and it is asked
for again until it comes (`src/parts.ts`; `wanting` in `src/engine/shell.ts`). What each part may weigh
is in `tools/budget.ts`, and the build prints what each does. So: put data where it is
needed, not in `front.ts`; do not import `content.ts` from the engine, `main.ts` or `front.ts`; and in
tests and tools import `src/game/all.ts`, which has every part in place.

```
src/main.ts          browser boot: canvas, keyboard, sound, frame loop
src/parts.ts         fetches the parts of the game after the first, and asks again for one that did not come
src/whole.ts         what is in the second part: everything but what is under the ground
src/frames.ts        the one loop: it sleeps between the game's ticks, and a picture is drawn only when
                     there is something new in it
src/ahead.ts         makes the places next door ready between frames, a few milliseconds at a time
src/crash.ts         Sentry, for crash reports and feedback: fetched, as the map is, after the game is up
src/chart.ts         the map: a sheet over the whole window, dragged and pinched (its styles in src/chart.css)
src/inks.ts          how everything on the map is drawn, at the screen's own resolution
src/sound.ts         switches the sound on, puts it to sleep, and passes on what can be heard
src/soundscape.ts    plays it: the wind, fires and water that go on all the while, and everything heard once
src/voices.ts        makes every sound but the music, out of noise and arithmetic (voices.worker.ts does it out of the game's way)
src/touch.ts         on-screen controls for phones and tablets; pointing at the picture, and
                     the numbered buttons, for a desktop
src/music.ts         synthesiser and sequencer that plays the tunes
src/stats.ts         anonymous play statistics, crash reports and feedback (see "Play statistics")
src/feedback.ts      the box a player writes feedback in
src/account.ts       the box for making an account and signing in to it (see "Accounts")
src/sync.ts          saved games kept in step between this browser and the player's account
src/engine/          the engine; nothing in here knows about this particular game
  sim.ts             the simulation: state, the tick, rooms, movement
  combat.ts magic.ts fighting, skills, spells, runewords
  commands.ts        what a typed line does
  parser.ts rules.ts the parser, and the condition/effect language rooms are written in
  shell.ts           the player's side: typing line, message boxes, menus, saving
  render.ts          draws a frame from simulation + shell state
  build.ts layers.ts props.ts scenery.ts still.ts indoors.ts scene.ts   pictures composed from data
  doll.ts icons.ts font.ts palette.ts               characters, item icons, text, colour
  atlas.ts           what the map has on it, and the reckoning of its view
  land.ts vista.ts   the lie of the land: heights, rivers, what grows; and the painting of it
  outlook.ts rare.ts the same in words, and what is typed about it; green light, herds, clearings
  frontier.ts walk.ts generates country beyond the hand-made map, on demand; what can be walked
  marches.ts moved.ts where the walls of the far country run and their passes; bringing a save from when they ran straight across
  greats.ts greatuse.ts greatart.ts   the great landmarks: where they stand, what they give, how they are drawn
  again.ts sense.ts          how one camp, house or ring of stones differs from the next; good ideas taken as they were meant
  oddments.ts oddart.ts fargoods.ts   what there is one of in the far country, and how it is drawn; what is put by there
  farland.ts         how the countries past the first wall are painted
  forts.ts fortart.ts   the inside of a held fort, the ways to take one, and the hands hired to keep it
  outposts.ts postart.ts   camps claimed and built up: what can be done there, and how the pieces are drawn
  natives.ts nativeart.ts   what lives in one far country and no other: where, how it behaves, and how it is drawn
  jobs.ts jobart.ts greatbeasts.ts dragon.ts   the jobs out there, and how what is in them is drawn; the dragons
  farmoves.ts farmoveart.ts   the fighting moves the hero learns from foes, and what a blow leaves in the air
  traders.ts traderwares.ts hound.ts traderart.ts   the carriers who come to the bell, what they sell, the hound, how they are drawn
  matter.ts          how things answer the plain verbs and the runewords by what they are made of
  growth.ts price.ts leave.ts   skills and what practice builds; what things cost; paying reavers to go
  spellwork.ts       what each spell does to things and weather: targets, buttons, costs, typed wording
  brew.ts            what grows wild: tasting, smelling, brewing, draughts and what they do
  thaw.ts yearly.ts  how far the thaw, and the year, has come at each place; what the seasons bring to a picture
  face.ts faces.ts   people's faces: how one is painted, and which goes with a box of words
  heard.ts           what can be heard, and from where; the howling of real wolves; LISTEN
  wildlife.ts        what lives wild: animals' hours and habits, herds, snares, fishing, watching
  tune.ts            the notation tunes are written in
  noise.ts           seeded noise and hashing, for pictures and for generated country
  validate.ts        checks content before it is played
  types.ts           the data model
src/game/            the game itself, as data
  content.ts         items, enemies, spells, quests, global rules; assembles everything
  front.ts           as much of it as the title and the first words need; under.ts what is under the ground
  all.ts             all of it at once, for tests and tools
  data/rooms/        the hand-made screens: the valley and the old watchtower (world.ts), their
                     interiors (inside.ts), three landmarks far out (far.ts), and the gate in
                     the north wall with the road beyond it (north.ts)
  data/cast.ts       characters and their dialogue
  data/vocab.ts      every word the parser knows
  data/text.ts       system messages, the help page and the opening words
  data/music.ts      nine original tunes, as data
  data/crossings.ts  the eight ways through the first wall, their keepers and the folk met there
  data/days.ts       what a new day brings, and `since`: a line that waits until a morning has broken since something
  data/ragna.ts      Ragna Toft's burial at the ford, at first light
  data/matter.ts     what each kind of thing (wood, stone, cloth, ice...) says to each verb and word,
                     what can be broken up, and what is somebody's
  data/spellwork.ts  the uses of each spell, and what each kind of thing says to one
  data/prices.ts     what everything costs, and what moves it
  data/brew.ts       the plants, their effects, where they grow, and Runa's and Halla's trade in them
  data/land.ts       how high each kind of country lies, and the words for hills, rivers, trees and ground
  data/wildlife.ts   the animals, their habits and words, snares, fishing, and who buys what
  data/countries.ts  the countries past the first wall, and the landmarks in them
  data/forts.ts      who holds a fort, what they say, what the chief and the hired hands cost
  data/outposts.ts   what can be built at an outpost, what it costs, and what a stall buys and sells
  data/jobs.ts jobgear.ts   the great beasts, the carriers' loads, a pass retaken; what is made of a head
  data/traders.ts    the three carriers who trade: what they sell and buy, for how much, what they say; and the hound
  data/answers.ts    what people and places say to the plain verbs a typist tries in a story
                     scene (hold her hand, give him the boy, sit by the fire)
  data/frontier.ts   where the hand-made places stand, settings and wording for generated country
                     (the valley's roads among it), and the hand-written sights that stand in it
  behaviours.ts      the few named behaviours data cannot express
tests/               engine tests and the walkthrough bot
tools/               QA scripts: screenshots without a browser, and measurements (see below);
                     icon.ts draws the home-screen icons
public/              the web app manifest, home-screen icons and link-preview picture (card.png,
                     drawn by `npm run shot -- public/card.png card village --night`), copied as they are
art-test/            the original three-style art comparison (reference only, not shipped)
worker/              the Cloudflare Worker in front of the files, which takes in play statistics, keeps
                     accounts, and sends the script as the build squeezed it (vite.config.ts leaves a .br beside it)
```

## Accounts

Nobody needs one. An account keeps a player's saved games safe and lets them go on from another
device. It is offered once, at a quiet moment after Marta sends the player to Runa, and after that is only in the
menu, on the title screen, and typed (`account`, `sign in`). Signing in is an email address and a
six-figure code sent to it: there is no password. `public/privacy.html` tells players what is kept;
keep it true.

- **In the game** (`src/sync.ts`). The browser's own copy is still the one played from, so the game goes on
  with no connection. The latest game, the three slots and any `Kept` ones are sent about once a minute and
  when the page is put away, and fetched when it is opened or come back to. When two devices have both gone on
  from the same game, the player picks one, and the other is kept under Restore as `Kept 1` to `Kept 9`.
- **On the server** (`worker/account.ts`, tables in `worker/migrations`). A D1 database,
  `thanes-quest-accounts`, holds addresses, sessions, saves and the last five versions of each. Codes
  and session keys are kept only as hashes. The limits on codes, tries and saves are at the top of the
  file; the hundred codes a day are because the emails share daventry.io's monthly allowance.
- **Setting it up.** A new migration is put on by hand before the build that wants it:
  `npx wrangler d1 migrations apply thanes-quest-accounts --remote`. The Worker has two secrets (`npx wrangler
  secret put`): `CODE_KEY`, a long random string, and `OWNER_EMAIL`, who is told of each new account.
  Without `CODE_KEY` the game has no accounts, and plays as it does without.
- **On your own machine**, put `CODE_KEY=local` and `DEV_MAIL=log` in `.dev.vars`, apply the migrations
  with `--local`, then `npm run build && npx wrangler dev`: emails are printed instead of sent. (`npm run dev` has no accounts.)
- **Who has one**, and how far they have got:

```bash
npx wrangler d1 execute thanes-quest-accounts --remote --command "SELECT u.email, datetime(u.made / 1000, 'unixepoch') AS made, datetime(u.seen / 1000, 'unixepoch') AS seen, datetime(u.news / 1000, 'unixepoch') AS news, s.label FROM users u LEFT JOIN saves s ON s.user = u.id AND s.slot = 'auto' ORDER BY u.made"
```

`news` is when somebody asked to hear about new things in the game, or empty. Nothing is sent to them yet; what is
sent must have a way to stop it.

## Play statistics and feedback

The hosted game sends a few anonymous facts about each visit, so that whoever works on it can see
how far people get. Copies run on `localhost` send nothing. A player can turn it off in Settings,
and a browser that sends Do Not Track or Global Privacy Control is never counted (no play events,
crash reports or Sentry sessions).

- **Play events** go to `POST /e` on the game's own address (`worker/`), which writes them to the
  Workers Analytics Engine dataset `thanes_quest_play`. A visit is a random id kept only in the
  page's memory, so nothing is stored on the device for it. The events are: the page opened, a
  game begun, continued or restored, each room reached and each score earned (once a visit),
  deaths, a win, and a pulse every two minutes of play and when the page is put away. Each carries
  the room, the score, minutes played, and how many lines were typed, typed and not understood,
  chosen from the offers, and pointed at in the picture. Nothing typed is sent. Cloudflare adds
  the country. Columns: `index1` visit; `blob1` event, `blob2` what it was about (a room or score
  id), `blob3` room, `blob4` `keys` or `touch`, `blob5` country; `double1` score, `double2`
  minutes, `double3` typed, `double4` not understood, `double5` offered, `double6` pointed. Read
  them with the [SQL API](https://developers.cloudflare.com/analytics/analytics-engine/sql-api/),
  for example `SELECT blob2, count(DISTINCT index1) FROM thanes_quest_play WHERE blob1 = 'score'
  GROUP BY blob2`. (Rows are sampled when there are many; weight counts by `_sample_interval`.)
  The Worker drops anything the game would not have sent (`played` in `worker/play.ts`) and limits
  how much one visit and one address may send in a minute (`wrangler.jsonc`; the address is only
  counted against, never kept); what is refused is not counted, and the game does not notice. On
  2026-12-28, before it did, a probe wrote thousands of false rows. Leave them out with `WHERE
  length(index1) = 16 AND index1 != 'aabbccdd11223344' AND double1 < 100000`.
- **Crash reports** go to the Sentry project `thanes-quest`, tagged with the room and the controls,
  without IP addresses or other personal data. A game that could not be saved or loaded is reported
  too, tagged `trouble`. An error whose words begin "Test error" is put in the environment `test`, to
  see that errors arrive without taking them for a player's; anything from a browser driven by a
  program is tagged `driven`, and the project's alert sends no email for it. Source maps are
  published with the build
  (`vite.config.ts`), so the reports show the game's own code. Each build is tagged with its
  commit as the release.
- **Feedback** is only what a player writes and chooses to send. It goes to the same Sentry
  project as user feedback, whatever the settings say, since pressing Send is asking for it;
  nothing else goes with it. With it: the email if one is given; tags `room`, `story` (the main
  story not yet finished and its stage, as `hearth 2`), `controls` and `version`; a `game` context
  (the place's name, score, minutes played, day, every quest's stage); a `recent` context (the last
  ten lines typed and said); and the browser's user agent. The clicks and console lines before it,
  the locale and time zone are stripped. A copy run locally sends none of it to Sentry: each
  envelope it would have sent is in `game.outbox` (development server) and the console.

Four rules shape the code, so that a larger, shared, growing world stays possible:

1. **The simulation is headless and deterministic.** No DOM, no clock, no `Math.random`; a seeded
   generator and a fixed 20 ticks per second. The same inputs always give the same game.
2. **Input is messages.** Keys become small intent records (`move`, `attack`, `say`, ...) that are
   queued into the simulation. They could as easily arrive over a network.
3. **State is plain data** in three parts: the player, each room, and world flags. That is the save
   file.
4. **Content is data, not code.** A room is one record: a picture described as layers and props,
   exits, doors, things, characters, enemies, and rules of the form "when the player types this,
   if these hold, do these". `validate.ts` checks every record (words exist, exits lead somewhere
   and back, everything can actually be walked to) before it is played.

### Changing what a saved game holds

Nobody's saved game may be lost. `Sim.adopt` takes up a game saved by an older build: fill in there
whatever a new system expects to find (as `adoptGrowth` does), and put right a flag whose meaning has
changed with an entry in `mend` (`src/game/content.ts`). Do not rename or take away an item, a quest
or a stage of one. `tests/saves/` holds games saved on past days, and `tests/saves.test.ts` takes up
each of them; when the shape of a saved game changes, add one from before the change (`STATES=<dir>
npm test` keeps the game along the walkthrough). Raising `saveVersion` turns every older game away.

### Adding an item

Items are in `src/game/content.ts`. Every item needs a `weight` (the validator says so if one is
missing): a pelt is 3, a sword 6, mail 20, a pack holds 35. Give `keep` (true, or the line said
when somebody tries to put it down) to anything a story needs: it must weigh 0, and can never be
dropped, stored or left behind. `carry` makes a kept item raise what can be carried. The limit
itself is `carry` in the same file. Give an item from a rule with `{ give: 'pelt', took: 'You take
the pelt.' }`: what will not fit is left on the ground, and `took` is said only if all of it was taken.
A rule that pays silver for an item is refused when it will not fit, in the seller's `full` line.
A price that moves is an entry in `data/prices.ts`, paid with `{ gold: '-halla.potion' }` or `'+halla.char'`,
and said with `{price:halla.potion}` in words or `{cost:halla.potion}` in figures.

### Adding a room

1. Write a `RoomDef` in `src/game/data/rooms/`. Compose the picture from layer types in
   `layers.ts` and prop types in `props.ts` / `scenery.ts`; `indoors.ts` has roofs, hearths and
   furnishings for rooms with a roof on.
2. Add it to `roomList` in `src/game/content.ts` and link it with `exits` (both directions) or `doors`.
   An outdoor place goes on the map instead: a cell in `grid`, and the sides that open onto the
   country round it in `gates`, both in `src/game/data/frontier.ts`.
3. Add any new nouns to `src/game/data/vocab.ts`. A thing with no rule of its own for a verb answers
   by its kind (`data/matter.ts`), found from what it is called; `of` on the thing names another.
4. Run `npm test`. The validator will say what is unreachable, misspelled or missing.
5. If a story happens there, write what it says to the plain verbs (give, take, hold, sit, cover,
   wake, thank) in its rules, and what each person there makes of them in their `does`
   (`answers.ts`). A room's `asides` say, in its own voice, what is left over: the game's stock
   refusal is never the answer in a story scene. `npm run qa -- scenes dir` counts what is left.

### Adding a landmark or a country

Both are entries in `src/game/data/countries.ts`: a country says what its land runs to, its weather, animals and names
(`RegionDef`), and a landmark how it is told, what it gives and to which words (`GreatDef`). A landmark is
drawn by a prop of its own name in `src/engine/greatart.ts`, on the skyline by `SKYLINE` there, and on the map by a case
in `src/inks.ts`. `tests/greats.test.ts` goes to every one and uses it.

An outpost's pieces are in `src/game/data/outposts.ts`, one entry each: what it costs in each country, its words and
what it does. `src/engine/postart.ts` draws them. `tests/posts.test.ts` claims, builds and uses one.

What the jobs out there say, pay and are fought against is in `src/game/data/jobs.ts`, and what comes of them in `jobgear.ts`. A beast is
drawn by a function in `src/engine/greatbeasts.ts` or `dragon.ts`, one picture for each pose. `tests/jobs.test.ts` does one of each.

### Adding something to find in the wild

The generated country holds "sights": small scenes written by hand, each standing once, in the
nearest country to home of a kind that suits it. They are the `sights` list in
`src/game/data/frontier.ts`, and one more is one more entry: where it may stand, the sentence that
gets it noticed, what is drawn, the thing itself, and its rules (written exactly as a room's are;
`near: '<its id>'` means standing by it). The engine places it, names the place after it and walks
the player to it. Give each something to read, something to try, and something only ORUN shows.

Two things to know. A sight gives no score: the walkthrough test must earn every score award the
content declares, and it does not go looking for these. And `npm test` checks every sight's words
against the vocabulary, tries what each offers, and walks to each from across its screen.

Things met again and again (a box frozen into ice, say) are "finds": the `finds` list in
`src/game/data/finds.ts`, written the same way, with `{here}` for the place's own flags, `{purse}`
for silver that grows with distance from home, and variants so that no two read alike (see
`FindDef` in `src/engine/types.ts`). `tests/finds.test.ts` plays each one every way it can be done.
A spell is cast before a room's rules hear it (`cast flame`), as a runeword is spoken before they
hear it (`veth`), so a rule for either costs what the spell or the word costs. Give a
`cast` rule an `aim` (what it does, as a button would say it) and it is offered, answers to the thing
by name, and is remembered as a use of the spell.

The ways down are "vaults": the `vaults` list in `src/game/data/vaults.ts` (see `VaultDef` and
`VaultPiece` in `src/engine/types.ts`, and `src/engine/vaults.ts`). Each has a way in, placed in the
wild as a find is, and a list of steps, each a choice of rooms (pieces) that may be left out; the
dice pick which, so no two are alike. What lives there (`between`) is let in among them with dice of its own, so that the rest keep their numbers and old saves still fit; `plan.order` has the rooms from the top down. The rooms themselves are in `src/game/data/below.ts`, which is
fetched on its own, as are the pictures of them (`src/engine/under.ts`, `deep.ts`, `tower.ts`). The one with no way in of its own (`undercroft`, rooms in
`src/game/data/tower.ts`) lies under every ruined tower, below the vault of `src/engine/crypt.ts`; past the first wall `src/engine/mouths.ts` puts something else in the place of both. A piece's `hums` are what LISTEN hears of it, there and from next door. A piece's `on` holds the way on shut until it is got past.
Each room also varies its walls and floor, and the kind's `dress` scatters a few things (roots,
pots, a lamp niche) where they leave the way, the finds and the doors clear.
`tests/vaults.test.ts` and `tower.test.ts` check every one near home and play some of each kind to the
bottom with nothing but the buttons.

## QA tools

Seven scripts stand in for hours of play. (Most are bundled with the esbuild that Vite brings.
`perf` and `tools/browser.cjs` drive a real browser, the one on the build and the other on the
development server, and need Playwright and a Chromium, which are not dependencies of the game.)

```
npm run shot -- out.png sheet village inn wild_2_1 --night   # screens as a PNG, no browser
npm run shot -- out.png room camp 200 150 --spawn bear --cmd "look" --keep
npm run poses -- out.png odd marta hero hero+muffler                # characters standing, sitting and kneeling, enlarged (the hero wearing what is named)
npx esbuild tools/gallery.ts --bundle --platform=node --format=esm --outfile=/tmp/gal.mjs && node /tmp/gal.mjs vaults   # contact sheets in /tmp/gal: every vault room, rooms, fires and frost

npm run moments -- out.png state.json "strike the flint"            # a scripted moment as a strip: the picture beside each box of words (`list` for those that change it)

npm run play -- :new look ":go north" "talk to sigga" ":pick 2"   # play in text; tools/play.ts lists the commands
npm run play -- :new ":state save.json" look                    # ...from a saved game's state

node tools/browser.cjs serve &                                     # play in a real browser: one kept open...
node tools/browser.cjs "talk to sigga" ":choose elder" ":shot hall"  # ...and driven a line at a time (the file lists the commands)
TESTER=me node tools/playtest/play.cjs ":look" "talk to sigga"    # ...or as a play tester, seeing only the screen

npm run perf             # the built game on a cheap phone in a real browser: load, frames, new country, taps, idling, memory. Fails when a
                         # figure is over its budget (tools/perf.ts; ONLY=storm for a part; run it with nothing else going on)
AGAINST=origin/main npm run perf   # ...held against another commit, the two measured in turn: do this if tests/work.test.ts says a tick has come to take more work
npm run thumb            # a finger on the real page, on seven screens and a desk: no button moves under it, or does what was not meant
                         # (needs `npm run dev`; VIEW=390x844 for one)
npm run qa -- fights     # how players of two skill levels fare in each fight, by kit (GENTLE=1, TAPPER=1, MOVES=1, KITS=newcomer|saga|iska)
npm run qa -- campaign   # a mortal bot takes the Elder's work again and again: does growth keep pace?
npm run qa -- soak 80    # an unkillable bot walks 80 frontier screens looking for breakage
npm run qa -- way        # a walk from the High Garth to the Giant's Table, through each pass, by day and night: fights met
npm run qa -- run        # a new Thane who never fights runs for it each way: how far do they get?
npm run qa -- flee       # something has seen a new Thane, who turns and runs: is it caught?
npm run qa -- fuzz       # random keys and commands for 100,000 ticks: any crash is a bug
npm run qa -- country    # what the frontier generates: kinds of country, creatures, finds
npm run qa -- cut        # every line drawn in one row: any that is cut off
npm run qa -- sights     # what is seen far off and what shuts each side: any that is not there, or not so
npm run qa -- drawn dir  # every place in every season and state (RINGS=9 further out, PART=1/4): any picture not as it is told
npm run qa -- faces dir  # every face that comes up with what people say: any that smiles over a grave, or lacks the beard it is told with
npm run qa -- orun       # every place people have been: any where ORUN has only its stock line
npm run qa -- corpus     # every line any play tester ever typed, typed again where it was typed: none may get a refusal it does not deserve
                         # (tests/corpus, made by tools/playtest/harvest.cjs; PART=1/4, TESTER=name, ALL=1 shows the fair refusals)
npm run qa -- phrases    # plausible things to type that got no proper answer
npm run qa -- repeats    # how often walking straight on shows the same sentences, picture or hut again, and how many lines two people share,
                         # against targets (VERBOSE=1)
npm run qa -- words      # words used in descriptions that the parser does not know
npm run qa -- raise      # a year after the end with each thing built that can be, in one order and another: what changed, what never came up, and anything untrue (ONLY=bridge,mill, ALONE=1, VERBOSE=1)
npm run qa -- nouns      # things a room names or draws that LOOK cannot find (RING=8 screens out, VERBOSE=1), and how
                         # many pairs of a thing and a verb or runeword get only a stock refusal (GRID=5 screens out, PART=1/4)
npm run qa -- seen       # how well each foe stands out from the snow at its worst, by hour and weather
npm run qa -- glimpses 14 # every line about people who are gone, across the country that far out: each must be told in one place only
npm run qa -- says       # generated text the place gives the lie to, or that repeats within two screens
npm run qa -- menus      # every row of every conversation menu must get a real reply
npm run qa -- tries      # every command a thing offers, and LOOK at every thing, must be answered
npm run qa -- stuck      # every kind of place, by its buttons alone: waits that cannot be waited out, buttons that hide what they cost
                         # or have nothing left to give, shut doors that do not say why, company there is no way past but a fight
                         # (ONLY=waits,costs,menus,spent,shut,fights,daylight)
npm run qa -- gives      # every button that names what to do about a thing: any that gives an answer away and is not kept back
npm run qa -- honest dir # in every kind of place, every line said over and over, and every two: anything that can be had for nothing (PART=1/4, STATE=save,
                         # ONLY=room; `slow` is what never runs out but takes time)
npm run qa -- pops dir   # every big scene, and every place, played: anything put over one that is not part of it (PART=1/4)
npm run qa -- jobs       # every kind of the Elder's work, in every place she could name, played by a bot until it is done (PART=1/4, SEED=n for another world)
npm run qa -- thaw       # every place after the winter: anything still told in the winter's words (PART=1/4, STATES=dir takes in the north)
npm run qa -- stray      # every place looked at word by word: anything shown that was only meant for the game (PART=1/4)
STATES=dir npm test      # ...keeps the game at seventeen points of the story, in dir, for these ten:
npm run qa -- talk dir   # what every person says to every topic at each point: lines gone stale stand out
npm run qa -- looks dir  # the same for every hand-made room and thing a player can LOOK at
npm run qa -- said dir   # asks everybody about every thing they have just named, at each point: how many questions get nothing (PART=1/4)
npm run qa -- scenes dir # in every story scene, the names and plain verbs a typist tries: which get a stock refusal (VERBOSE=1, ASIDES=1, PART=1/4)
npm run qa -- solemn dir # beside the dead and at the big moments: any stock joke (PART=1/4)
npm run qa -- front dir  # everybody asked about everything they could see, own, use or live beside: each question put off
npm run qa -- posed dir  # whoever is said to kneel, sit, lie, stand or hold something: each who is not drawn so (PART=1/4)
npm run qa -- tender dir # everything done to a name, and everything held out to somebody: each taken for a thing, or for an attack (PART=1/4)
npm run qa -- doing dir  # anybody said to be doing what they cannot be: asleep, at table, or without the thing (PART=1/4)
npm run qa -- told dir   # every piece of news told to everybody who would care, twice: a true answer each time, and none that treats it as new again
npm run qa -- meant dir  # sentences that only sound like news, said to everybody: each taken for something it did not say (PART=1/4)
npm run qa -- signals dir # what somebody has asked for, told or held out in every fair way: each that is not taken for the answer
npm run qa -- waits dir  # every way of answering each scene that waits on the player: each that is refused, or starts a fight (ONLY=scene, VERBOSE=1)
npm run qa -- asks dir   # whatever anybody says they want is held out to them, typed every way: each that is turned down (PART=1/4)
npm run qa -- found dir  # everybody and everything the player is sent to, by day and night, roads or none: each that is not there, or not on the quest list;
                         # and what people only mention: what they want told to somebody, and what they say is at a place
npm run qa -- walks      # every spot by something solid pressed against, every way in walked: where the hero catches or cannot be seen (RINGS=3 the wild too)
npm run qa -- opening    # three newcomers' first half hour by the play clock: when each thing is first met, and what is shown late
npm run qa -- news dir   # people heard out after each deed that changes something: anything said that has stopped being so (PART=1/4)
npm run qa -- promised   # what happens at first light is told, or leaves a trace; what the player was told to come to waits for them,
                         # and nobody pays for it or speaks of it as done before it is, in whatever order things are done
npm run qa -- times      # lines that name a time (this morning, first light) with nothing that makes it true
npm run listen           # what the game sounds like, rendered without a speaker: how loud each piece is, whether it clips, and a WAV of it
npm run qa -- music      # clashing notes and loop lengths in each tune
npm run qa -- export wild_3_1 > room.json   # any room, as the plain data it is
npm run qa -- room room.json                # the gate a room from anywhere must pass
```

## Tests

`npm test` runs engine tests (parser, rules, combat, magic, saving, validation, the frontier),
`tests/valley.test.ts` (the roads between the valley's places, and where difficulty begins),
`tests/wild.test.ts` (pursuit, the marches and their passes, and quiet country), and
`tests/walkthrough.test.ts`, in which a pathfinding bot plays the game using only
keyboard-equivalent intents:

- the first story, twice, checking both runs end in identical state;
- the first story again with the game saved and restored every two seconds, which must change nothing;
- the first story with a deliberately slow hand that never guards, which must still survive;
- everything after it (the Elder's work, the forge, all three steading quests, all three landmarks,
  and the second story from Fenn's sum to the cup at the end of the bench), ending with every
  score award the content declares having been earned;
- a walk out into generated country, a fight there, and the walk back.

Every generated room within seven screens of the valley, and every vault under them, is also put
through the same validator as the hand-made rooms.

The last of those walkthroughs is a contract worth knowing about before adding to the story: it
ends by checking that every quest is finished and every score award anywhere in the content has
been earned. A new quest, or a new `score` effect, needs the bot in `tests/walkthrough.test.ts`
taught to do it. Things that are only there to be found should give no score.

## Licence

MIT (see `LICENSE`). The code, the story, the pictures and the music are all covered by it: use
them however you like. The one condition is that the licence text goes along with copies.

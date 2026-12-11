# sierra-fan — play log

Persona: late forties, grew up on typed-parser Sierra games. Laptop, 1280x800, keyboard first,
types a lot, mostly ignores buttons.

## 05:21 — first sitting

Title screen (shots/title.png). "THANE'S QUEST — A typing adventure in the north." Score: 0 at the
top left, silver, and H / M / S bars on the right. Oh, that's a Quest for Glory status line, and a
score counter in the top bar like King's Quest. I'm grinning already. Snowy lake, a little dock, a
blond fellow in green with his back to me, a signpost. Pixel art is nicely done, chunky in the
right way. Only one menu option: "Begin a new saga". No restore on the title, fine, it's a new game.

Intro box: "There is smoke from one roof." Then a short paragraph — came north on foot with
nothing, a valley, a frozen tarn, eleven roofs, one thread of smoke. Good, spare prose. "Air too cold
to bend it" — I like that. I'm a nobody walking into a village. Classic.

First screen: dock/bridge over a black river, signpost. Hint line "Arrows walk. Click, press 1-9,
or type." Buttons "Look around", "Map" at the bottom; I'll ignore them.

- `look` — good room description.
- `read sign` — "HOLLOWMERE, north. Below, in a different hand: 'Everywhere else: at your own
  risk.'" Ha. Someone's a wag.
- `look at me` / `look at myself` — "You see nothing of the kind here." First let-down. Every
  parser I ever loved had something for LOOK AT ME. Minor, but it's the first thing I type in any
  game.
- `inventory` — "Nothing but your wits, such as they are." Load 0/35. Nice.
- `look river`, `drink water` ("so cold your teeth ring") — good.
- `swim` — "You wade in. The river takes the breath out of you, then the feet from under you, then
  the rest. You are found in the spring, a long way downstream, looking surprised." DEAD. Laughed
  out loud. That's exactly the right Sierra death, and on screen one. Corpse sprite lying on the
  dock (shots/first-death-swim.png). "Your saga ends here. For now." Restore / Start again.
  Score was 1 when I died — something I did earned a point (the sign? drinking?).
- Tool note: my next typed command went into the death menu and picked "Restore" → "There is
  nothing saved there." That's the tool racing ahead, not the game. Lesson: save early, save often.
  Started again.

## 05:35 — Hollowmere

Saved to slot 1 straight away (`save` works, "Your progress is carved in memory."). Read the help
(F1 / HELP): six pages. Liked: F3 brings back your last line — somebody here played AGI games.
Enter on an empty line repeats the last command; I'll have to watch that, because I hit Enter to
dismiss boxes out of habit.

`skills`: Level 1, Health 40, Mana 20, Stamina 30; Blade, Block, Archery, Sorcery, Mending, Lore,
each 5, with perks at 10-12. QfG-ish skill-by-use. Good.

The Low Path: `follow tracks` — "all of them turn out to be yours." Ha. But `look at tracks` →
"You see nothing of the kind here," and the room description is the one that MENTIONS the wolf
tracks. If you describe it I want to be able to look at it. `make snowball` has an answer
("look round for somebody to throw it at, and think better of it"). Delighted.

Hollowmere: lovely screen. Log halls, smoke from one chimney, a well, a woodpile, an anvil, a man
by the hall door, a woman by a board of dough. Score went to 2 on arriving.

Room text: "Nothing in the village smells of anything." Then I type `smell`: "Woodsmoke and pine.
Cold has a smell too, you are learning." Those two contradict each other. Or the room line is a
clue and SMELL is a generic answer that doesn't know? Either way it jarred.

Sigga (the dough woman) — "I make it every morning. In case." Eleven loaves, one per roof, frozen
on the board. The fires all "lay down, like a dog that's been told to" on midwinter night, nine
days ago. Odd the smith's girl Tova, seven, took the lung-cold the same night; Marta Coldhand, the
Elder, sits with her up at the hall. "Don't ask her how the child is. Nobody does twice." Sigga
baked the sick child her own little loaf and it's on the board with the rest. Oof. That's good
writing; I felt that one.

PARSER TROUBLE #1: when the talk menu is open, anything I type is ignored and Enter picks the
highlighted row. I typed `ask sigga about bread`, `ask sigga about eldmark`, `ask sigga about
halla` and got "The fires" three times. A typist will hit this constantly: you ask one thing, the
menu pops up, you type the next question, and you get the wrong answer. Either let typed words
pick the topic or close the menu when I start typing.

`look at man` — got Sigga's description ("She is the only person out of doors in Hollowmere"),
while a man is plainly standing by the hall. `talk to man` → Sigga. `look at the bald man` → "The
saga has no use for the word 'bald'." So I could not reach him by typing at all; I had to click
him. He's Odd the smith, Tova's father. "Seven." That is all he says for some time. "She was going
to say something. She had her mouth open for it." Okay, game. That got me.
Also: Sigga's look text says she's the only person out of doors, and the room text says a man is
sitting on the step. One of them is wrong (he's standing, in the picture).

Odd sells sword 25, shield 15, mail 45. I have 0 silver.

`take hatchet` — "It is yours now, in the way things become yours." Readied it. Score 3.
`hug odd` (once I'd escaped the menu) → "You think better of it, which is the wisest thing you
have done all day." Generic, but funny enough.
`take bucket` → "It is not yours, not loose, or not worth the trouble." Generic. The text made a
point of the bucket frozen to the rope; I wanted a line about it.

## 05:50 — The Kettle and Helm

`go to the inn` (straight from the help page!) → "That is a thing, not a deed. What do you want to
do with it?" Huh. The help literally says GO TO THE INN. `enter inn` worked. Annoying, first time
the parser failed on its own example.

The inn (shots/inn.png) is gorgeous: a stone hearth with a tiny flat fire, cloaks on pegs, shelves
of jars, barrels, a curtained bed, a white pelt on the floor. Score 4.
`look`: "The fire is small and low, and it lies flat, as if a wind were pressing on it, though
there is no wind." The whole village is in here — though the picture shows five people standing
about, not a crowd in blankets. `look at rug` / `look at fish` / `look at bearskin` → no word for
the white pelt on the floor. `look at people` printed nothing at all.

Halla (innkeeper): "Don't stand in its light. It doesn't like being watched." Puts a bowl in my
hands. Nine days feeding it a stick at a time, hasn't slept. Then the door opens and Marta
Coldhand comes in — purple muffler, "the only colour in the room" — looks only at me and says:
"Who would miss you?" I have no answer. "Good," she says. "Come up to the hall."

Chills. That is a great hook. She's picking me because I'm expendable. I'm already suspicious and
I'm already in.

Tasks now: **The Cold Hearth** (Marta), **A Stolen Spring** (Gorm's seed grain, robbers camped
south-west past the ford, 25 silver), **Wolf Winter** (Toke the hunter: kill three wolves, two in
the pinewood west of the square, one on the ridge; I get his bow).

Theory #1: the fires went out only in the valley. Gorm: "They can keep a fire, out there," and
"a fire'll light, out there" about the old watchtower. Toke won't go near "the stone on the ridge",
nor would his dog. So something in the valley — maybe that stone — is pressing the fires down.
And Marta wants someone nobody would miss to go and deal with it. 

Good answers: `sit by fire` ("The cold comes up through you like a rumour"), `warm hands`
("Nobody goes nearer: it would be taking it from the fire") — that one is lovely, it says
something about these people. `dance` ("Nobody applauds, but nobody stops you either").
Weak: `blow on fire` gives a generic breath line that ignores the fire. `put stick on fire` →
"The stick is only part of the scenery." In a room where the woman is feeding a fire one stick at
a time and the whole point is "not two; it smothers", I expected an answer — even a "Halla slaps
your hand away".
`kiss halla` / `hug odd` → the same "You think better of it" line. Fine once.
Toke's line on the white deer — "I didn't loose. I've never been sure whether that was wisdom." Nice.

Menus: the talk menus don't wrap from the top for repeat topics and the cursor stays on the last
topic, which is good. But again: typed questions are ignored while a menu is up.

## 06:00 — The Elder's hall

`go to the hall` worked from inside the inn (walked out and over). Cutscene: the hall is colder
inside than out; frost feathers on the walls all lean toward the hearth "the way grass leans in a
stream." I sit on the end of the bench by the door. "Not there," says the woman at the far end.
She does not say why. "If you asked her, she could not tell you." Score jumped to 9.
(shots/elder-hall.png)

`look at girl`: Tova on the pallet under every fur in the village, mouth a little open "as if she
had been about to say something" (echoes Odd!), frost on her eyelashes, nothing moves at all.
`touch girl`: "no warmth coming off the child at all, and none going in."

Marta: Tova took the lung-cold; there's a herb-wife, Runa, out past the old watchtower, who makes
"a black stuff" for what the cold does to people. Bring a bottle. "I have nobody I can spare. You,
I can spare." Then: "her lips move once, without a sound you can catch, and a cold goes through
the hall like a door left open, and the frost feathers on the walls grow by a hair."

THEORY #2 (strong): Marta is doing this. She's holding the child still — "She is not worse" — and
whatever she's doing to stop Tova getting worse is what made every fire in the valley lie down at
midwinter. The frost leans toward the hearth, toward the child. `ask marta about spell` / `about
frost` → "I have a child to keep." I think the game wants me to fetch the medicine and then face
the real question: what has Marta done, and what will it cost to undo? If Tova's actually dead
and Marta can't let go, that will hurt. I hope it's not that simple.

The cup at the end of the table: ale frozen in it, nobody sits in front of it. It was the last
Elder's to see filled, and the one before her's; nobody knows who for. And "Not there" about the
bench by the door. Iceberg stuff. I love it. `ask marta about bench` had its own answer ("I
couldn't tell you why. I only know I'd sooner you didn't.") — that's the kind of thing that makes
me keep typing.

`light fire` → "You have nothing to strike a light with. Halla has a flint. She has had it round
her neck for nine days." Good: tells me a fact and a person.

Parser: `look at bed` → "That is a thing, not a deed. What do you want to do with it?" That's
plainly a deed. Bug. (`look at girl` worked.)

The talk menu pops up after every typed ASK and I have to Esc out each time before typing the
next one. Workable, but clunky for a typist.

## 06:15 — out into the valley

Saved to slot 2 (slot 1 said "The River Ford, score 0" — so that first screen is the Ford).
Score 14 by now; I don't know what for. Points tick up for talking, arriving, finding. Fine, I
like a score.

MAP: a nice parchment-ish box, "The country so far", just the village icon and a flag. Arrow keys
look about.

East from the square: The Low Lane (a filler "stretch of the valley between one place and the
next"), then — because I pressed E twice by mistake while a box was up — I walked straight through
Gorm's farm and out to "The Bear Teeth": "You are off the edge of every map but your own." Rocks
like teeth. A wolf. 

FIRST FIGHT: the wolf trots up slowly. I swung (Ctrl), then saw a gold "!" over it and held Shift:
"Parried!" (shots/wolf-parry.png). Swung twice more, guarded again, one more swing and it was
down: "You take the pelt." Lost a sliver of health and stamina. That's satisfying and readable,
QfG-lite. My man was half off the left edge of the picture the whole fight, which looked odd.
Tool note: the fight paused between my commands, so it was easy. A real person would have had to
react to the "!" in time; I can't judge how hard that is.

Journal now: Runa's steading is "five ridges south of Hollowmere, out past the old watchtower:
it is marked on the map." Wolves: two in the pinewood, at least one on the ridge. I bet this Bear
Teeth wolf doesn't count. We'll see.

Gorm's Farm: farmhouse, haystacks, three ewes "regard you without hope". `pet sheep`: "The nearest
ewe leans on you with her whole weight, sighs, and goes back to staring at the snow." Lovely.
`count sheep` → "That is a thing, not a deed. What do you want to do with it?" That's the parser's
"I don't know that verb" message, and it's confusing — COUNT is a deed. I'd rather it said "I
don't know the word 'count'."
`enter house` → "Nobody home. Gorm is out here, and he looks like a man who would rather not go
back in..." — but Gorm is NOT here, he's in the inn, and the room text just said "Nobody is here
but the sheep." Continuity bug.

## 06:35 — wolves, and a word

Pinewood (west of Hayward's Path, west of the square): two wolves. My man arrived on the far right
edge, half hidden behind a pine, and I could not see him at all until I stepped left. Same
guard-on-"!" then swing. Both down. Only one pelt from the pair ("When a pelt is worth taking, you
take it" when I typed `skin wolf`). `look at wolf` at the carcass → "You see nothing of the kind
here." A body on the ground that the parser doesn't know about.

`look` in the pinewood: "It is very quiet here, in the way a held breath is quiet." Nice.

Saved slot 3. North: The Sledge Track, another wolf right on top of me. This one hurt — I lost
almost half my health before I realised my man was facing AWAY from it (his back to the camera,
swinging at air). Tapped Left to turn, then it went fine. A real player at speed would probably
have noticed sooner; still, an auto-face-the-enemy on swing would help. Level 2! "What will you
raise? Health / Mana / Stamina." Picked Health; the level-up also refilled me. `rest` outdoors:
"Lie down here and you may not get up. Find a bed: the inn has one." Good.

The West Ridge (shots/west-ridge-stone.png): a standing stone with one rune, another wolf (dead).
`look at stone`: "older than the village by more years than the village has had winters... The
wind seems to go around it." `read stone`: palm on the rune, the stone hums, the wind drops, and a
word is standing in my mind: **VETH. Open. Away. Make room.** Score jumped to 34.

THAT is the moment I sat up. A word of power learned from a stone — Loom, or the old Infocom
spell-books. And "make room"... the fires "lay down like a dog told to." I wonder if VETH is the
word that undoes what's pressing them flat. Or the word Marta used. Theory #3: Marta's lips moving
= she's saying a word like this, over and over, to keep the child still.

I typed `say veth` and the box flashed and my habitual Enter repeated it: "The word will not come
again so soon." So I spent it and never saw what it did. That's on me (Enter-repeats is in the
help), but it's a nasty trap for a box-dismissing Enter-masher: I'd make Enter on an empty line
NOT repeat when the previous output was a message box I just closed. A real person would be
furious to lose a one-shot like that. Skills screen now lists "Runewords: VETH". Lore went up.

Three wolves now on the pinewood/ridge side plus one at the Bear Teeth. Back to Toke.

## 06:55 — the barrow, and a night at the inn

East along the ridge ("The Long Way", another identical filler screen — I've now read "A stretch
of the valley between one place and the next..." three times word for word, which is the one thing
I'd call lazy so far) to **The Barrow** (shots/barrow.png): a great mound, a slab across its door
with a glowing rune, two worn warden-stones. "Where Hollowmere puts its dead."
"The snow in front of it has been trodden by one pair of boots, going up and coming back."
`follow footprints`: "Whoever it was stood a while in front of the stone, with the heels together.
And then, by the scuffing, swept the step." Oh. Somebody's grieving up here. Marta? For whom?
"Who would miss you?" — maybe she's asking because she knows what it is to miss someone.

The game offered VETH as a button. First I said `veth` from the edge of the screen: "The word goes
out across the snow and is lost." `veth door` → "That is a thing, not a deed." (Bad: VERB-OBJECT
for a spell is the first thing I'd try.) Walked up to the slab and said VETH: "The great stone
rocks a finger's breadth in its bed, and settles back. It was set there by a whole village leaning
on it together, and it wants the same again before it will move. That is rather the point of it."
I love that. It rewards trying, tells me no, and tells me something about the place. The
word has a cooldown (shown under the prompt as "VETH 14", counting down). Night fell while I
waited: an aurora over the barrow. Gorgeous.

`go to the inn` from the barrow: "You try it. The north remains unimpressed." Ha — fine, I walked.

Toke: "Three. I heard them go quiet, one after another." Gives me the bow: "She pulls a little to
the left. You'll get used to it." Task complete: Wolf Winter. `look at bow`: "a quiver that never
seems to run dry, which you have decided not to question." That's a lovely wink at the genre.
`ask toke about pelts` → "I hunt. The rest is other people's business." A HUNTER with nothing to
say about pelts. Bit of a let-down. 
Halla on Marta: "She comes down once a day and counts us." On the barrow: "Where we'll all end
up, if Marta lets us. She says not this winter." — That's the theme, isn't it. A woman who won't
let anybody go.

`sell pelt` at the inn: "Nobody here is buying. Odd the smith takes skins." Good signposting.
`sell pelts to odd` → "The world regards you the way the pines do: patiently, and without help."
(nice line, wrong place — the parser didn't get a perfectly plain sentence.) `sell pelt` worked:
3 silver each. "Bellows leather. If I ever need bellows again." Odd's grief again, in one line.
Only 2 pelts from 5 wolves. 

`buy bed` (4 silver): "You sleep like a felled tree, under a fur that has opinions of its own. In
the morning you are whole again, and only slightly bitten." Laughed. 2 silver left. Day 2.

## 07:15 — Halla's gift, and a bad fight in the dark

Talking to Halla once more: she "hears where you are going, without turning round", takes the
flint and steel from round her own neck and hands them back to me without looking, and a cow's
horn stopped with clay holding three coals from her fire. "They'll be dead before the bridge. They
always are. Out past the valley you can light your own." That's a beautiful little scene. She's
giving away the one thing she's guarded for nine days. Theory #1 confirmed: the cold is only in
the valley.

ANNOYANCE: the talk menu stayed open after that, I typed `inventory`, and it bought me a second
bowl of stew. The menu ate my typing AND my silver (down to 0). This is now the most common
problem I've hit. Please: when a menu is open and I type letters, either filter the menu or close
it and send the line to the parser.

Walked south. A box: "You unstop the horn to look. The three coals from Halla's fire are black and
cold, all three. They were dead before the bridge, as she said." (It fired on the Low Path, before
I reached the bridge, but okay.) Over the Ford, south: ruins of "worked stone", an old stone
tower — the watchtower — and it's NIGHT with the aurora up. I slept at the inn and was told "In
the morning you are whole again" but every screen since has been night. Did I walk all day? Clock
seems off, or I don't understand it.

THEN a fight I could not see. Two gold "!" by the tower's left edge, attackers I couldn't make out,
and — worse — I could not find my own man on the screen at all (shots/night-tower-cant-see-
myself.png). Everyone was behind the tower/pine in the dark. I guarded and swung blind. Health
dropped to a sliver. Typed VETH in desperation: "VETH!" and a bearded man came into view, knocked
back, I think. Then I pressed N to run and got "level 3" mid-flight, which refilled me. I ended up
back at the River Ford, full health. Lucky, not skilful. I'd have died there if the level-up hadn't
landed. A real player in real time would be even more lost: the night palette makes dark figures
against the dark tower close to invisible, and the fight was happening behind scenery.

So the watchtower's where the robbers are (Gorm said "somebody has been lately; I've seen a light").

## 07:45 — the towers, and fighting what I can't see

Waited at the Ford for health to tick back (slow, ~1 HP every couple of seconds). `wait until
morning` → no word "until". `wait` → "Time passes. It is still cold." Charming but no use. The
skills screen still said Day 1 even after the inn bed told me "In the morning..." Then, walking
south again, it was suddenly broad day. So the bed/day clock seems out of step somewhere.

South of the Ford is NOT the watchtower; it's "The Crow-Kept Stones", a stump of a tower with a
stair down to "The Forgotten Cellar". In daylight I could finally see the problem from last
night: arriving from the north puts my man BEHIND the stump/the pine at its left, and he is
completely invisible. The robber who fights me there also stands behind it. I killed him (bow,
guard-on-"!"), "You take 3 silver from the body", and only found myself again by clicking an
open patch of snow to walk to. That's a bug in the scene, not my clumsiness: the entry point from
the north is hidden behind scenery, and so is the fight. (shots/watchtower-day.png is after.)

Bones by the path: "Somebody sat down here to rest and never got up. The snow has kept them tidy.
A pack lies under one arm." `take pack` → "You see nothing of the kind here." `open pack` opened
MY bag. `search bones` repeated the description. CLICKING the bones did it: "You ease the pack
free, with an apology. Inside: 3 silver, a flint, and a letter the damp has made unreadable." Lovely
text, but the parser should have taken TAKE PACK when the description just told me there's a pack.
This is the classic Sierra sin and the vision says typing is the richer way to play.

`exits` lists "A door to: The Forgotten Cellar", then `enter cellar` → "The saga has no use for
the word 'cellar'." The game's own exit list uses a word the parser doesn't know! `go down` → "Walk
in at the doorway, if you are going, and take a light." `make torch` → "You have no torch. Halla
sells them at the inn." `light fire` → "a fire out here is a lamp in the window for everything with
teeth." Good answers, once I find the right words.

South again: **The Old Watchtower** (shots/old-watchtower-fire.png) — a broken tower, a live
campfire ("their fire is still alight: you are past the valley now"), and a second rune stone.
`warm hands`: "You hold your hands to a fire that is only a fire. It is the first time since you
came over the pass that you have been warm on one side." Lovely.
`look at rune`: "Somebody has worn a hollow in the turf in front of it, a long time ago, about the
size of two children sitting." Ooh. Two children, long ago. Marta and someone?
`look at fire` → it described dead HEATHER. Parser picked the wrong thing.

`read stone` → "You do not learn the word so much as find it already in your mouth. It is ISKA."
No meaning given this time (VETH came with "Open. Away. Make room."). So I said it:
"The snow that is falling in front of you stops... each flake where it was, hanging in the air like
seed in a jar... Over by the tower wall, the camp-fire lies down flat on its sticks; and the heat
goes out of your fingers as if somebody had drawn it out on a thread." Then the snow falls again
"and the camp-fire picks itself up."

THAT'S IT. That's what happened to Hollowmere. ISKA holds things still — and the fire lies down
when it's said. Marta, lips moving, saying ISKA over Tova, over and over, nine days, holding the
child exactly where she is ("She is not worse"), and every hearth in the valley lies down with
her. I called it in my theory #2 and the game let me prove it with my own mouth instead of telling
me. I'm genuinely thrilled by that. It's the best moment so far. And now the question: what costs
what if it stops? Does Tova die when Marta lets go? That's going to hurt.

Then the archer robber. "A thin robber with a short bow, who keeps their distance and means to go
on keeping it." He shot me to bits while I couldn't land anything; twice I lost sight of both of
us behind the right-hand pine. Restored the autosave ("Last room" — very nice touch that it keeps
one) and tried again with the hatchet; same story, the robber backs off behind the foreground
pine, I follow, we both vanish, I take hits. Retreated north. This is where I'd start grumbling
out loud. Not because it's hard — because I can't see it.

## 08:15 — Runa

Waited out my wounds at the Crow-Kept Stones, went back south with the bow ready, and this time
I arrived in the open and could SEE: the archer by the fire. Turned right, three arrows, down —
"You take 3 silver from the body" (he fell into the campfire, which made me laugh). So the fight is
fine when the camera lets me see it. Re-read the stone (my restore had lost ISKA). `enter tower`:
"The stair fell in a hundred years ago. There is nothing inside but snow, bird bones and a great
deal of sky." Good.

South: The Lee Steading, "the place you were sent to". Runa's hut, smoke from the chimney. RUNA:
"She does not ask who you are. She asks who sent you, and when you tell her, she laughs once,
without much pleasure in it." Is Halla still telling people the red draughts are Fenn's? "They're
mine." Fills a stone bottle: "Three frostcaps and a long night." Asks who it's for, and: "And she's
breathing?" — "You think about it. You cannot remember having seen her breathe." Runa stops
pouring for a moment, and then goes on.

Oh, that's good. That's very, very good. The player is asked a question by a character and the
answer is in something I looked at an hour ago (`look at girl`: "Nothing about her moves at all").

"Fenn taught the two of us our letters, Marta and me, the one winter. She was quicker than I was.
She was always quicker." "If the girl can swallow it, it'll mend her." "If," you say. "If," says
Runa.

And the "winter Fenn taught her letters": he sat the two girls in front of the stone by the old
watchtower with a slate. Runa traced the rune and it tasted of nothing. "Marta traced it and went
white, and wouldn't say why, and that night the milk froze in her mother's pail." — THE HOLLOW IN
THE TURF "ABOUT THE SIZE OF TWO CHILDREN SITTING". I saw that hollow and wondered, and here's the
answer, from a different person, a different place, without anyone pointing at it. Two plus two.
I punched the air a little. "If you haven't put your hand on it, do, on your way back. And then go
and look at that hall again."

On Marta: "Quicker than me at everything, and never once enjoyed it... Whatever's in that hall,
she's frightened of it." On the walking dead (new!): "I've seen them, in the dead wood. They don't
see me. I think they only see what's warm." On the country: a great stone table three ridges
south, "woke in the night because it was light. I did not stay to see why." Hooks everywhere.

Journal: "You have Runa's black bottle. If the girl can swallow it, it will mend her."

So here's where I am: I know Marta is holding Tova with ISKA. I suspect Tova isn't breathing — she
may already be dead, or held at the very edge of it. The medicine only works "if the girl can
swallow". To swallow, Marta has to let go — and then the child either mends or dies. That's the
choice coming, and I'm dreading it in the good way.

West of Runa's: The Wishing Stones. `read stones`: kneel, nothing answers, but the ache goes out of
your wounds — "the strength of everyone who ever knelt here before a fight, lent for an hour."
The small cairn: `read small cairn` → "The small is only part of the scenery." (parser chewed
"small" as a noun). `read writing`: "LESS SNOW. LESS SNOW. A DOG. LESS SNOW. SPRING. ANY SPRING. I
AM NOT FUSSY." I love this game. `make a wish`: I scratch LESS SNOW on a flat stone "It is what
everybody else asked for. It seems only right to add your voice." `wish for spring` → "The spring
is only part of the scenery. Leave it be." — ha, accidental poetry, but a miss.

## 08:35 — robbers' camps

North of the Wishing Stones, Thief's Dell: two hide tents, a fire, and a robber right on top of
me. "The light is going. Night is falling." Guard/shoot; down; level 4. A chest: `open chest` —
"You break the frozen hasp. Inside, 10 silver in a rotted purse." `enter tent` → "You try.
Nothing comes of it but cold hands." `take grain` → nothing. No grain.

West: "Smoke Fire" (shots/smoke-fire-camp.png). Three at once: a bearded swordsman, a hooded
archer, and a BLUE thing with pale eyes. "A rough camp. Its owners heard you coming a long way
off." Fought it from behind the right-hand pine again (I arrived behind it, again). Got "You are
badly hurt. Tip: DRINK DRAUGHT, if you carry one" just after the swordsman dropped a red draught —
nice timing, nicely told. `drink draught`: "It tastes the way a hearth feels." The blue one: "It
goes down and lies still. For now. There was old silver on it." — one of Runa's walking dead,
fighting alongside robbers? Or just wandering into their camp? Perk: Quick Draw ("You nock and
loose nearly twice as fast"). Another chest, 13 silver. 47 silver now.

Still no grain. `search camp` → "You see nothing of the kind here." In a room whose description
starts "A camp...". `think` (good command!) lists the two tasks and "Within reach, you could:
OPEN CHEST". The journal still says "camped south-west, past the ford" — I've cleared two camps
south-west past the ford. Gorm said three robbers, one with a bow; I've now killed five plus a
dead thing. The quest text hasn't moved at all, which leaves me wondering whether I missed the
right camp or the right object. My guess: the "Forgotten Cellar" under the Crow-Kept Stones
("Somebody still comes here: the snow is trodden"). I need a torch from Halla.

Fights, overall: the guard-on-"!" rhythm is good and readable, and the perks/skill-ups popping
mid-fight ("Archery is now 9.") are classic QfG and I like them. But in three of the four outdoor
fights I've arrived behind a foreground pine or tower and couldn't see myself. That needs fixing
more than anything else I've seen.

## 09:00 — the long way home, and the hall

Heading home from Smoke Fire, I walked into a fresh mess at "The Crow Waste": two wolves, then
TWO of the blue walking dead, then a robber, all on me at once at night, with my health already
low. And here's a real problem: at night, under the blue palette, MY man and the walking dead are
nearly the same colour and shape. For several exchanges I was shooting at what I thought was me
and watching what I thought was a dead thing (shots/dead-and-wolves.png is the moment I finally
picked myself out — blond, red tunic — after a VETH). I drank both draughts. ISKA seemed to do
nothing useful in a fight (or I couldn't see what it did). I ran east, then north, with four of
them on my heels, and then the game took over:

"The wolves found you on the way back. They came out of the trees in a loose grey line and
followed, at the distance wolves keep. Here, at the lip of the valley, they stop, all together,
and sit down in the snow, and watch you go down without them. The valley is one thing nothing
follows anybody into."

Goosebumps. Partly relief, partly because it's a perfect, quiet, terrible line about what Marta's
done to the valley. Even the wolves won't go in.

Inn: `buy bed` (whole again), `buy torch` ("There are vaults out there, they say, under the old
towers"), `buy draught` x2. Note: `go to the hall` from inside the inn worked the first time and
this time gave me "Somewhere a crow laughs. It may be a coincidence." Same command, same place,
different result.

(The dev server and browser behind my test harness timed out here and I had to restart them; the
title screen offered "Continue: The Elder's Hall, score 79" and put me back exactly where I was.
Not the game's fault, and the game handled it well.)

THE HALL. `enter hall`: "Marta is where you left her, on the stool, with her hand flat on the furs
over the girl's chest. You stand inside the door with the bottle, and watch her lips move, and
this time you hear what they say. You know that word. Your fingers remember it. You look at the
frost feathers on the walls, all leaning toward the pallet. You look at the girl, who has not
finished the breath she was letting go, and has not been allowed to."

I had to stop for a minute after that one. "Has not finished the breath she was letting go." The
game never says "Tova is dying and Marta is cheating death". It makes ME say ISKA and watch a fire
lie down, and then lets me hear it from her lips. I knew, and the game knew I knew. That's the
two-plus-two the old games almost never managed.

`talk to marta`: "Marta sees the bottle. She does not reach for it. She keeps her hand where it is,
flat on the furs over the girl's chest. 'Put it on the table,' she says."

She won't take it, because taking it means letting go. Now I'm sitting here with VETH ("Open.
Away. Make room.") and ISKA in my mouth and a bottle in my hand, and I don't know what I'm
supposed to do, which is exactly where a game like this should leave me.

## 09:20 — Fenn

In the hall: `ask marta about iska` → "I have a child to keep. Bring me a bottle." (I'm holding
the bottle; that line is stale now.) Her menu has not changed at all since my first visit — no
new topic for what I now know. `tell marta to let go` → "The saga has no use for the word 'go'."
That is THE sentence a typist will type at this moment, and the parser fell flat on it. It's the
most important miss so far, because it's the moment the game most wants me to feel something and
instead I got a dictionary error.

`ask marta about fenn` gave me something though: "Clever, rude, and older than he has any right
to be. He's down at the inn with the rest. Ask him some other winter." — so the old man in the
inn I'd never spoken to is Fenn. (I'd have found him sooner if `look` in the inn listed him.)

FENN: "You're in my light," though what light there is comes from behind him. "I am here for the
fire and not for the company; do not confuse the two." Sells three spellbooks (Mend 15, Frost 20,
Ward 25). On the old words: "Nobody can teach you one. You read it off the stone or you go
without... I taught two little girls their letters off the one by the tower, one winter, because
it was nearer than my hut. I've had sixty years to wonder whether that was wise."
On ISKA: "Stillness. It stops a thing where it is... And the going has to be taken out of the
thing and put somewhere. Hold a hand out the next time you hear it said, and feel which way the
warmth goes." — So that's the cost. The heat of every hearth is being spent holding one breath.
Sanderson would approve: the magic has a price, and I already knew the price before anyone
explained it, because I felt my own fingers go cold when I said it.
On his fire: "I have a theory about why, and no intention of saying it aloud in a room with eleven
frightened people in it." He knows.
On VETH: "It will knock a wolf off its feet, and open what is frozen shut, and make a way through
what will not move aside." — Open what is frozen shut. I think I'm holding the key to the hall.

New task: **What the Ice Kept**. Forty years ago his wife went through the tarn ice; her amulet came
up and froze in, in the thin middle; nothing heavier than a hare can cross, "unless the ice were
made to freeze harder; and there's a word for that, as this valley has cause to know." Bring it and
he'll give me the word LIGHT. A puzzle built from the magic I already understand, out of
somebody's grief. Exactly right. And a mirror of Marta: an old man who has stared at what the ice
kept for forty years.

Bought Odd's iron sword (25): "It's not pretty. It's not meant to be."

## 09:40 — What the Ice Kept

North past Gorm's: "Shepherd's Bottom" — a wolf, and once again I arrived hidden behind the left
pine and swung at nothing until I stepped out. The iron sword kills a wolf in two hits, which
makes the hatchet feel like a joke in hindsight. Level 5.

The Frozen Tarn (shots/tarn.png): grey-green ice, a hermit's hut on the far bank, "Out in the middle
of the ice something small glints." Lovely composition — you see the amulet before anyone tells
you about it.

I tried to be a fool on purpose (it's what I do): walked out onto the ice to see if I'd drown.
I could walk right up next to the amulet on ice that "nothing heavier than a hare can cross" —
nothing happened. `take amulet` → "You are not close enough." Standing on top of it. So the
picture lets me walk where the story says I can't, and then a vague message stops me. I'd much
rather the ice creaked and I was pushed back to the shore with a warning line, or — honestly — a
death: "The ice is thinner than it looks, and so, it turns out, are you." That's what I wanted.

`iska` on the shore: "The word leaves your mouth as frost. Out on the tarn the ice groans,
whitens, and thickens from shore to shore with a sound like a slow door closing. It would bear a
horse now." Then `take amulet`: "You kneel on the hardened ice and chip the amulet free with numb
fingers. The stone in it is warm, which makes no sense at all." (A moonstone on a silver chain.)
The puzzle itself is perfect: one word, used for something kind this time, solved with magic I
already understand.

Fenn's hut: books everywhere. `look`: "as cold as the shore outside. The hearth is dead and swept."
`look at fire`: "A dead hearth, swept, with the ash in a bucket." BUT THE PICTURE SHOWS A FIRE
BURNING under a steaming pot (shots/fenn-hut-fire-burning.png). In a game whose whole premise is
that every fire in the valley is out, a lit hearth in the art is a real blunder. I spent a minute
wondering if it was a clue.

`take book` → "You pick up the singed book. He said he never liked it." `read book` → perk Echo,
then "The letters crawl, then settle. You understand, suddenly, how fire is spoken to. It is mostly
a matter of tone." New spell: FLAME. (`read singed book` → no word "singed", though the game just
called it that.) `cast flame on hearth` did nothing at all; `cast flame` threw two fire-bolts
across a room FULL OF BOOKS and nobody said a word. A Sierra game would have burned the hut down
around me and given me a death message I'd quote for thirty years. Missed joke. Also: I'd love to
know if Flame can light a fire in the valley (and watch it lie down).

## 10:00 — Light, and a cellar

Fenn and the amulet: "Forty years I've looked at this from the shore, every morning. I'd
forgotten it was so small." Then, brisk, "as if you had caught him at something", a slim white
book: Light. Task complete. Another small perfect beat. "I'd forgotten it was so small" will stay
with me. It's the same story as Marta's, with forty more years on it.

Parser: `read white book` → "You see nothing special about the white." `read white tome` → "The
white is only part of the scenery." `read tome` worked ("The page seems brighter than the room.
When you look up, a little of it comes with you.") The parser is choking on adjectives the game
itself uses in item names (singed, white, small, worn). That's a systematic bug, not a one-off.

The Forgotten Cellar (shots/cellar.png): another respawned robber at the Crow-Kept Stones (again I
was hidden behind the pine for the whole fight). `cast light`, walked into the doorway: a crypt,
coffins, a teal-glowing rune on the wall, a heap of something gold in the corner, and two of the
walking dead. Flame hurts them; the sword finishes them: "It goes down and lies still. For now."
`look`: "Whoever built the tower built it on top of this, and knew what they were sitting on."
The gold heap is grave-goods (`look at heap` → nothing; clicking it worked). `take grave-goods` →
"The goods is only part of the scenery." `read rune` → "not a word of power, only a glimpse of how
such words are made." Lore up. Small dungeon, nice mood, nothing to take, and no grain.

I've now cleared everything south-west of the ford I can find and Gorm's grain is nowhere. The
journal hasn't changed since he gave me the job. I'll ask him again.

## 10:10 — stuck on the grain; HINT BOOK

Back to Gorm: "South-west, past the ford. You'll see their smoke. Mind yourself." Same as before.
I've cleared Thief's Dell (1 robber, chest with 10 silver) and Smoke Fire (2 robbers + a walking
dead, chest with 13 silver), plus single robbers at the Crow-Kept Stones and the Old Watchtower.
No grain anywhere; the journal hasn't moved. A person here would look it up. Opened the hint book:

- `grain` clue 1: "Three robbers at once are a lot for somebody with a hatchet. Something that
  stops people where they stand would even the odds."
- clue 2: "The word on the stone by the old watchtower holds things still. Say it at their camp,
  then fight."
- clue 3: "Say iska in the robbers' camp (south-west, past the ford), fight them while they're
  held, then open the chest there and take the grain to Gorm."

What the clues led to: nothing, yet. They assume I'm losing the fight; I'm not — I won both
camp fights and opened both chests, and both chests held silver, not grain. On the map there are
two tent icons south-west of the ford, both visited. So either the grain only appears in a chest
under some condition I didn't meet (killed them without ISKA? opened the chest before the third
robber was dead?), or there's a third camp I haven't found. I genuinely can't tell which, and the
hint book doesn't distinguish. That's the first time I've felt the game was being unfair rather
than just hard. Setting it aside for now; the hall is calling.

(Respawning robbers at the Crow-Kept Stones every time I pass: fine for an RPG, but it muddies
"three robbers" in Gorm's story — I've killed seven.)

## 10:25 — THE COLD HEARTH

Back in the hall I tried the gentle thing first: `light fire`. "There is nothing on the hearth but
ash nine days cold. A fire wants laying first: a log that is dry all through, and kindling split
from it. There is a woodpile out in the square." (Marta had told me earlier the hearth was "Laid,
dry, and dead" — small contradiction.) Out to the woodpile: `take log` → "You go through the pile
until you find a log that is dry all through, and you split kindling off it with the hatchet, on
the block." Good: it rewarded intent and used the hatchet I'd forgotten about.

Back in: `light fire` gave me the same "nothing on the hearth" line even though I was carrying the
log and kindling. I had to guess `lay fire`: "You kneel down at the cold hearth beside the pallet,
and lay a fire, carefully... Marta watches you do it. 'It won't take,' she says." The game should
have laid it for me when I said LIGHT FIRE with the wood in my pack. (Reward intent.)

`light fire`: "The spark falls into the tinder, and catches; and then the little flame lies down
flat, as if a wind were pressing on it, and goes out without smoking. 'It won't take,' says Marta,
'while I—' and does not finish. The hall is very quiet."

`talk to marta`: I hold out Halla's flint. "It is her hearth." She won't take it. "If I stop, she
breathes out. She has been breathing out since midwinter. And there is no fire in here to breathe
in by... And if it doesn't catch?" — "You have nothing to say to that. You came here with nothing.
You strike the steel once, so that she can see the spark. She looks at you for a long time: at
somebody she would not miss." — "When I stop," she says. "Not before." She stops. The cold goes out
of the hall "the way water goes out of a pool when a sluice is lifted"; Tova's breath comes out of
her, "the end of the breath she began at midwinter."

And then it's MY hands. I typed `light fire` with my heart actually going. (The game put "Task
complete: The Cold Hearth" up BEFORE the narration, which spoiled the suspense by one box. Put the
task line after.) "It does not lie down. It eats the kindling. It finds the log and climbs it. The
girl's chest does not move. Marta's hand is on it. Then it moves." Marta has the bottle open
before I've seen her reach; Tova swallows, coughs, "screws her whole face up and cries, thin and
furious, the best noise anyone has made in Hollowmere since midwinter." Marta works the brass ring
off her own finger, "which has grown thin enough this winter that it comes easily", and puts it on
mine. "Thane of Hollowmere." Behind me the whole village has crowded in to see whether it would
take. "It roars."

I'm not ashamed to say I was moved. "Who would miss you?" at the start, and "somebody she would
not miss" at the end, and the whole game is the difference between those two. The thing she asked
of me wasn't the bottle — it was to be the one who strikes the spark so she can let go, because I'm
the one person in the valley whose failure she could survive. I didn't see that coming, and looking
back it's the only way it could have gone. Surprising yet inevitable. That's the real thing.

(shots/the-fire-takes.png: roaring fire, frost gone, everyone in the hall.)

After: Tova asleep "with her mouth shut and her fists up by her face" (the open mouth, closed — I
noticed). Odd with his daughter's foot in his hand "the way you would hold a tool you had thought
was lost... For once he has nothing to say about iron." Marta: "Let them shout. They've been quiet
long enough." Halla "with no fire left to feed, is asleep on her feet at the back of the hall.
Nobody wakes her. You do not either." Sigga with a loaf in each hand. Toke: "They'll want a speech.
Don't give them one." Gorm: "That will do. That will do."

`drink from cup` → "Not that one," says Marta, without turning round. "That one is for whoever it's
for." `sit on bench` → "Not there." Lovely that those are kept as mysteries.
`give speech` → "The saga has no use for the word 'speech'." — Toke JUST told me not to. That's
a joke begging to be written.
After the climax, Sigga's and Toke's talk menus went back to "The fires", "The wolves", etc. Stale.

The DEEDS screen tells my story back to me in the game's voice ("Came north on foot with nothing,
and went down toward the one roof with smoke at it... Laid a fire on the Elder's hearth and struck
the spark, when she stopped; and was named Thane of Hollowmere... Felled 15 foes, and walked away
from each.") That's a lovely idea.

## Retelling

So there's this little game called Thane's Quest. You walk into a snowed-in village at the end of
the day with nothing, and every fire in the valley has gone out at once — not blown out, "lain
down, like a dog that's been told to". The whole village is huddled round the one fire the innkeeper
won't let die, feeding it one stick at a time. The Elder, this tall cold woman with a purple scarf,
looks at you and says "Who would miss you?", and when you can't answer she says "Good" and sends
you off for medicine for a sick little girl.

It plays like Quest for Glory crossed with the old King's Quest parser: you type LOOK and TALK and
ASK, there are wolves and robbers to fight with a guard button, you level up and pick perks, you
die swimming in the river on screen one and laugh about it. But the clever bit is the magic. There
are words cut into standing stones and you learn them by putting your hand on the stone. One of
them holds things still, and when you first say it, the campfire next to you lies down flat and
the warmth goes out of your fingers. And you go, oh. Oh no. And then an old herb-woman asks you
whether the girl's breathing and you realise you've never seen her breathe.

I won't tell you the ending, but it's not a fight and it's not a riddle. It's somebody having to
let go, and you being the person she can bear to watch fail. I had to put it down for a minute.

Things that'll annoy you: the parser trips on adjectives and some plain sentences ("tell marta to
let go" — it didn't know "go"!), typing while a menu's open does the wrong thing, and in half the
fights you can't see your own character because he's behind a tree. Night fights are murky. A side
quest about stolen grain I never could finish, even with the hint book. But the writing — I'd play
it for the writing alone. It's the best-written thing in this genre I've played in years.

## 10:40 — after

Leaving the hall triggered an epilogue scene: late that night Marta rakes one coal into "a little
box of horn". "A coal knows its own hearth. Breathe on that and it'll bring you back to this one,
wherever you are. One, and what you can carry in your arms. Don't sneeze." — "As far as you know,
nothing has ever been made to bring you back anywhere." (A recall stone, done as character.)
Then: "Thane" is an old word; there hasn't been one in Hollowmere since before the hall was built.
The Elder before her gave her the ring and a BROOM and showed her a place in the barrow "swept
clean with nobody in it. She told me to keep it swept. She didn't know who for. I've swept it
forty years." — The footprints at the barrow door, the swept step! I saw those hours ago and
guessed "somebody grieving". It was Marta keeping a place for a Thane nobody remembered. The cup,
the bench "Not there", the swept place: all one empty seat waiting for somebody. And now it's me.
"You can have the ring. I'll keep the broom." I got a lump in my throat about a broom.

`sleep`: "You sleep nine hours without moving, and wake warm, which you had forgotten was possible."
Smoke from every roof, Odd talking to his forge about iron, Halla and the Elder sleep a day and a
night "and nobody says so", Tova names me "several times, none of them suitable". And then:
"And it is still the coldest winter anyone can remember. It is colder every day."

Act two. I didn't see that coming and it makes sense: Eldmark gave up because it got too cold to
keep forty roofs, and that started long before Marta. `talk to marta` → "That is a thing, not a
deed" (?!) but `talk to elder` worked: "I can count, Thane. One hearth doesn't mend that. Go down
to the tarn and ask Fenn why. He'll tell you it's my fault. He'll be half right." New task:
**Where the Wind Stops**. Her new topic "The old words": she was nine, traced ISKA, the milk froze,
and she never said it again "Not till midwinter, with the child going out of the world in front of
me and nothing else in my hand... I knew what it was costing, by the second day. I could not stop."

Also "Work for a Thane" → reavers at "Ash Camp", 25 silver: **The Elder's Work**. This one reads
like a job-board quest, flatter in voice than everything around it ("Reavers... See to it").
`ask marta about cold` gave me her line about the girl — the parser mapped "cold" to "lung-cold"?

## 10:55 — Fenn's sum

(After sleeping it was "morning", but by the time I'd walked to the tarn it was full night again.
The day clock runs fast, or my walking is slow; either way I never quite know what time it is.)

Fenn: "So you're the Thane. Hollowmere goes without one for longer than anybody can remember, and
when it gets one at last, it has less history than a snowflake. Marta Coldhand. I taught that woman
her letters. I should have taught her sums." Then: "One child. One word. One room. Every fire in a
valley out in a night. Now. Every winter of my life has been colder than the one before it, and I
have had eighty-odd. Do the sum." — "You do it. He watches you do it." — "Bigger than a child.
Further off than a room. Longer than anybody could keep it up who has to stop for breath."

So somebody, somewhere north, is saying ISKA over something enormous, and has been for longer than
eighty years. North there's a gate "and the men on the gate have been dead longer than anybody
remembers, and nobody has told them. Past it, the wind stops." The walking dead are what ISKA does
to people? Theory #4: whatever's in the north is held the way Tova was held, and the dead are
held too — not dead, just never allowed to finish. That would explain "It goes down and lies
still. For now."

He needs "a word the dead can't stand. It's under the Giant's Table, and it only shows itself at
night, and it's in the south, which is the wrong way entirely. These things are always arranged
like that." Ha. Then: "I was going to go for it. That was the spring I was going to go." — the
spring his wife went through the ice. Oof. One sentence and a whole life un-lived.

Journal: "Where the Wind Stops"... "The dead cannot stand the sun's name. It is cut under the
Giant's Table, far to the south, beyond the first wall, and it shows only at night." Good journal;
tells me what I need without doing my thinking.

"Give back the books you have read": "A book in a pack is only a weight. A book on a shelf is a
book." Bought Mend (15): "The only spell worth knowing, in the end." `read tome`: "It is less a
spell than a kindness with rules." Every line in this game is doing work.

## 11:15 — south, and the chief

Walking south toward the Giant's Table (map shows a flag ~10 screens south). Respawned robber +
walking dead at the Crow-Kept Stones; this time I tried ISKA first like the hint said — it held
them (they stopped walking) and I cut them down. Riposte perk, level 6 (took Mana this time).

East of Runa's: "The Watcher". `look`: "A figure stands alone on the snow here, facing the valley.
It does not move." — I'd walked right past it, so I went back. It's a snowman: "built with care and
built to last: packed hard, glazed with water, and mended more than once. He wears a strip of grey
blanket at his neck, and he is facing the valley. Nobody builds a thing like this for fun, this far
out." `talk to snowman` → "You say good day to him. It seems the least you can do. He goes on
watching the valley." Lovely little mystery; who keeps mending him? `take blanket` → nothing.
The waymark cairn: an arrow north-west and "a small kettle, or possibly a helmet" — the inn's sign.
Nice.

The Watcher by day had a deer, two hooded robbers, and me — hidden behind the left-hand pine
again — and a fight I couldn't follow. The red-hooded one is a CHIEF. I died:
"The chief wipes his blade on your cloak, decides he likes the cloak, and takes that as well."
(shots/death-chief.png) Ha! Good death line. Restored ("Last safe place" — glad that exists).

South of the Watcher, "Wolf's-Head Rest": the chief's camp, tents, fire pit, gnawed bones, and to
the south "a wall of grey rock, sheer and glazed with ice, higher than the tallest pine". The first
wall. Chief and archer again. ISKA did not seem to slow the chief; my sword barely marked his bar;
my man was invisible again (overlapping the chief / the left pine). Ran; he followed and killed me
mid-flight. Second death to him. He's well beyond me at level 6 with an iron sword, or I'm doing it
wrong. Is THIS the camp with Gorm's grain? "Its owners" / three robbers / a chief — maybe. But it's
south-EAST of the ford, not south-west.

## 11:35 — beyond my depth

East of the Watcher, "The Pedlar's Cairn": "a carrying-frame of bent ash leans against a cairn
here, as if somebody had set it down to get their breath." `read words`: "ELDMARK TO THE COAST AND
BACK, FORTY WINTERS. Under it, cut later and less carefully with a knife: TAKE IT, IF YOU HAVE
FURTHER TO GO THAN I DO." `take frame`: "It is lighter than it looks, the way good work is... the
frame settles across your back as if it remembered the shape of one... Somebody walked forty
winters under this. You have some way to go yet." — A carrying-capacity upgrade, written as a
whole life. This is what I mean about the writing. Every object has somebody behind it.

(`search frame` and `read crossbar` printed nothing at all. Blank responses are worse than "I don't
understand".)

South: "The Hungry Shoulder", against the ice wall — two white bears and a glassy ice-wraith.
"The cold has teeth out here, and whatever lives in it has grown to match." I ran north; they
followed through the Pedlar's Cairn to "The Lamp Tree" (bare trees, a lantern hung on a branch) and
caught me. I typed `breathe on coal` to escape home and died while I was still typing it — the
screenshot shows ">breathe on c" under my corpse. The world doesn't pause while you type. In a game
that wants typing to be the richer way to play, letting a long typed command get you killed
mid-sentence is a real tension. (I can't judge exactly how fast a real typist would be versus the
tool; my tool types character by character. But a human typing "breathe on the coal" while a bear
is on them is going to have the same problem.) Maybe pause the world while the input line is
non-empty during a fight, or make the number keys the panic route and say so.

Restored "Last safe place" (kept the frame), saved, and then `breathe on coal` for real: "the snow,
the cold and the long way back all fold up like a letter, and when you can see again you are
standing on the Elder's hearthstone, with smoke and broth in your nose. The coal has gone grey."
Lovely. (And "smoke and broth in your nose" makes me think the "Nothing in the village smells of
anything" line at the start WAS deliberate — the fires were out — and it was only SMELL's generic
answer that contradicted it.)

So: the south needs more than I have. Three deaths in the last stretch (chief twice, bears once).
I'm level 6 with an iron sword, no armour, no shield. I've got 12 silver; Odd's mail is 45. The
classic answer is to go and earn it: the Elder's reaver job pays 25.

## 12:00 — the Elder's work, and kitting out

North of the West Ridge: a fight with a reaver and two walking dead that started at Ash Camp and
spilled one screen north into "The Drowned Wood" ("Every tree here is dead... No bird has perched in
them for a long time"). ISKA again didn't seem to hold the reaver who was already next to me — or
I can't tell what it holds. Won; chest with 12 silver; went back south to Ash Camp: "Ash Camp. This
is the place you were sent to." — "A camp with nobody in it." Walked home (`enter hall` from two
screens away: "It is a long walk, and nobody is going to do it for you. The map shows the way." —
that's a good refusal).

Marta: "Ash Camp. two ridges west and three ridges north of here. It will not see to itself." (sic,
lowercase "two"). So the job didn't count, though I killed the reavers and the camp is empty. Same
shape as the grain: I fight the enemies, they're not counted, because (I'm guessing) the fight
moved off the quest's screen. If that's it, it's a nasty trap — pursuit across screens is the
game's own mechanic. Two side quests now stuck with no idea what I did wrong.

The "Breathe on the coal" button was offered while the coal was still grey; pressing it just told
me it wasn't ready. The button shouldn't be there.

Odd, now the forge is lit: "Forge is lit." Then he counts 25 silver into my hand: "For the sword.
If you bought it. If you didn't, buy it." Ha, and lovely. New stock (steel longsword 60, tempering
40). Bought the shield ("It is the longest speech you have had from him" — not true, his first
speech to me was much longer) and the mail shirt: "He did not die in it. He died out of it. Let
that be a lesson." "His girl": "She's named the bellows. I'm not to tell you what."

## 12:20 — the wall; HINT BOOK again

South again in my new mail. Respawned robber at the Crow-Kept Stones (invisible fight again,
won). South of Runa's, at the foot of the ice wall, the same two white bears and ice-wraith (they
seem to roam the wall). ISKA, then the sword: I took half my health in a few exchanges and fled
north to the Old Watchtower with VETH. (Status line shows "[iron sword]" only, though the bag says
the shield is in hand too — the label dropped it after the fight.) Also: the pedlar's frame is not
in my bag and my load cap is still 35 — either it isn't an item, or I lost it on restore.

The map: the Giant's Table flag is just two screens past the wall south of Runa's. Every screen
along the wall says "You could go on from here most ways, though not all", and I've seen no pass.
Opened the hint book:
- `wall` clue 1: "You may not be ready for it yet. Nothing has to be done in a hurry."
- clue 2: "Ask the Elder about work: it pays, and it makes you tougher. Odd sells mail and better
  blades; Halla sells red draughts. Watch for the gold ! and guard."
- clue 3: "There are two passes on each side. Try another, or come back with mail, a better sword
  and five or six red draughts."

So there ARE passes and I haven't recognised one. Nothing on screen told me "here is a way up the
wall". If the bear screen IS a pass, it doesn't look or read like one. A Sierra player wants to
SEE the path up the cliff, then die on it. Also, "ask the Elder about work" — her work didn't
count when I did it (Ash Camp). So the grind loop the hint recommends is the one that's broken for
me.

## 12:40 — Fang Nick

Went west along the wall: Wishing Stones → The Empty Mile ("climb wall" → "Nothing comes of it but
cold hands"; `look at wall` → "You see nothing of the kind here", for a wall the room text just
described) → **Fang Nick**: "The only way south through the wall is a narrow gap, and something has
made its den in the throat of it. The snow is trodden flat and spotted with old blood, and there
are bones." That's a pass, and it reads like one. (shots/fang-nick.png) Three big wolves. ISKA +
sword + shield + guard, a few hairy exchanges, and: "Nothing is left alive in the gap. The way
through the wall is open now, and the bones in it are all that says what lived here." Level 7.
So the pass was one screen west of where I'd been beating my head. Fair enough — I should have
walked the wall. The hint helped only by telling me passes exist.

South of the gap: "Iron pegs have been driven into the face of one crag, one above another, like
the rungs of a ladder." `climb pegs`: "The whole country you have crossed lies below you, white
and folded, and at the far end of it, so small you nearly miss it, is Hollowmere, with smoke going
straight up from all eleven of its roofs. It is a fine thing to see from a long way off. You sit
and look at it for a while before you climb down."

The opening of the game was "There is smoke from one roof." This is the answer to it, and it's
hidden behind an optional typed command on a ledge most people won't climb. That is EXACTLY the
kind of reward the vision promises typists. I sat and looked at it for a while too.

## 13:00 — past the wall, and where I stopped

South of Fang Nick it's a different game. "The Still Ring" (standing stones: "The wind drops as you
come near, the way talk stops in a room"), "The Broken Marker" (three walking dead, one of them a
tall ice-wraith: "It breaks like a dropped jug. There is silver in the pieces."), then the next
screen east toward the Giant's Table had FOUR of them, two wraiths. I backed off; one followed and
brought friends; I used my last draught, got "winded: your blows are weak until you catch your
breath", hit level 8 mid-retreat (the level-up heal saved me — for the third time today), and
fled. South of the Still Ring, a bear, a wolf and a dead thing together. Everything past the wall
comes in packs of three or four and follows you across screen edges. With mail, shield, an iron
sword, Riposte and Bulwark I can take two at a time, not four. The hint book's advice ("mail, a
better sword and five or six red draughts") is honest. Breathed on the coal and went home.

One last go at Gorm's grain, by the book: walked back to Thief's Dell, said ISKA in the camp,
killed the robber while he was held, then `open chest`: "Empty. You saw to that." So the chest was
the right chest, and I emptied it on day one — of silver. If the grain was ever in it, it wasn't
when I opened it; I suspect the grain only appears if the camp's robbers are all dead in THAT
room when the chest is opened, and my first fight there was one robber (the rest followed me in
from elsewhere, or I killed them in the neighbouring camp). Whatever the rule is, I can't see it
from the screen, and now it's too late in this save. The quest is stuck for me.

I stop here, for the night, at the Kettle and Helm with 5 draughts, level 8, score 166, Day 4. A
person would come back to this. I'd come back to this.

## Retelling (final)

Thane's Quest. You come over a pass at the end of the day with nothing, into a valley where every
hearth has gone out at once — "lain down, like a dog that's been told to" — except the inn's, which
the innkeeper hasn't slept for nine days to keep. The Elder, a tall cold woman, looks you over and
asks "Who would miss you?" and when you can't answer, says "Good", and sends you for medicine for a
sick child.

It plays like an old Quest for Glory with a King's Quest parser bolted on: health/mana/stamina, a
score in the corner, skills that go up as you use them, perks, wolves and robbers to fight with a
guard-on-the-gold-! rhythm, an inn bed that heals you "under a fur that has opinions of its own",
and deaths that are funny ("You are found in the spring, a long way downstream, looking
surprised"; "The chief wipes his blade on your cloak, decides he likes the cloak, and takes that as
well"). Magic is words you read off standing stones with your palm. One opens and pushes. One holds
things still — and the first time you say it, the campfire next to you lies down flat and the
warmth goes out of your fingers, and you understand, all by yourself, what happened to the valley
and who did it and why.

The first act ends with a woman letting go of a child so that you, the one person she can bear to
see fail, can strike a spark. I won't say more. It's one of the best-written endings to a chapter
I've played in an adventure game, and the game never once says what it's about. Then it's
"colder every day", and an old hermit sets you a sum, and you head south through a wall of ice to
find the sun's name under a giant's table, and the game gets HARD — packs of bears and walking dead
— and that's where I am.

Would I recommend it? Yes, for the writing, the world, and the way the magic means something. It's
an iceberg game: a cup nobody drinks from, a bench nobody sits on, a place in the barrow swept for
forty years for nobody, a snowman somebody out in the wilds keeps mending. I want to know who for.

What will annoy you: the parser trips on things it shouldn't ("tell marta to let go" — no word
"go"; "take pack" when the room just said there's a pack; "read white tome"; it doesn't know words
in its own exit list like "cellar"). Typing while a menu is open does the wrong thing. In half the
fights you can't see your own man, because he walks in behind a tree. At night your man and the
walking dead are the same colour. Two side quests got stuck for me with no clue why. And the world
doesn't stop while you type, so typing a command mid-fight can kill you.

## Notes for whoever reads this, in order of how much they bothered me

1. **Can't see myself in fights.** The entry point on many outdoor screens puts the player behind
   a foreground pine/tower, and fights happen there. Crow-Kept Stones (from the north), Old
   Watchtower (right pine), Pinewood, Smoke Fire (right pine), Shepherd's Bottom (left pine), The
   Watcher (left pine), Still Ring, Ash Camp/Drowned Wood. At night it's worse: the player's night
   palette looks like the walking dead's. (shots/night-tower-cant-see-myself.png,
   shots/dead-and-wolves.png)
2. **Typing into an open menu** picks the highlighted row. Bought a stew by typing `inventory`;
   asked the wrong question three times in my first conversation. For a typing game this is the
   most common friction.
3. **Parser misses at the key moments**: `tell marta to let go` (no "go"), `give speech` (Toke had
   just said don't), `look at man` (Odd), `look at bed`, `count sheep`, `veth door`, `sell pelts to
   odd`. Adjectives from item names aren't understood ("white", "singed", "small", "worn"). Words in
   room text/exit lists aren't nouns: wall, cellar, tracks, wolf carcass, the pelt rug in the inn.
   "That is a thing, not a deed" is a confusing message for an unknown verb.
4. **Side quests that wouldn't complete**: A Stolen Spring (grain) and The Elder's Work (Ash Camp).
   Both seem to need the kill/loot to happen on one specific screen; enemies chase across screens,
   so the fight often isn't there. The hint book for the grain didn't help because its clues assume
   you're losing the fight.
5. **Real time while typing.** Died with ">breathe on c" half-typed.
6. **Art/text mismatches**: Fenn's hut shows a lit fire under a steaming pot while the text says
   the hearth is dead and swept (shots/fenn-hut-fire-burning.png). Gorm's farm says "Gorm is out
   here" when he's at the inn. Sigga "the only person out of doors" with Odd standing outside.
   "Task complete: The Cold Hearth" appeared BEFORE the climax narration, spoiling it by a box.
   The day/night clock: woke "in the morning" to night more than once.
7. **Smaller**: Enter-on-empty-line repeats the last command — it made me spend VETH the first time
   without seeing what it did. Talk menus revert to stale topics after the climax. The "Breathe on
   the coal" button shows while the coal is spent. The pedlar's frame says it carries my pack but
   the load cap didn't change and it isn't in the bag. Ice on the tarn is walkable before ISKA (but
   then "You are not close enough"). Respawning robbers at the Crow-Kept Stones every visit.

And the things I'd tell everyone about: the hollow in the turf "about the size of two children
sitting" paying off at Runa's; "You cannot remember having seen her breathe"; the wolves sitting
down at the lip of the valley; "I'd forgotten it was so small"; the place in the barrow swept for
forty years; "You can have the ring. I'll keep the broom."; the eleven smokes from the ledge above
Fang Nick. Those are why I'd pay for this.

What I couldn't judge: sound and music (none heard); how fast a real person reacts to the gold
"!" (my tool paused the world between commands, which made fights much easier than they'd be in
real time); I read every word, where a real player might skim the longer talk boxes.

(I saw nothing I shouldn't have: no source, no other testers' folders, no debug commands.)

## 13:25 — one more go (after the tooling update)

(The session that set up the playtest sent a tooling update: merged `claude/gallant-franklin-9wsps4`
into my branch as asked, read the new "Saving your work" section. The play tool now stops a chain
of commands when something new arrives, which it did twice below — helpful.)

A person comes back for one more try after writing "I stop here". I did. With five draughts I
went back through Fang Nick (clear now) to the Still Ring and east to the Broken Marker: the same
three dead, respawned, in daylight. ISKA held them; my walk stopped short and I snagged on the
left-hand pine and swung at air, which winded me before I'd reached them. By the time I got there
the hold had worn off. Two draughts later I'd cut it to one, turned to face it, and:

"The dead thing is cold, and then everything is. In a while you get up again, with frost in your
hair, and find that you too have somewhere to be." (shots/death-dead-thing.png)

That's the best death line in the game, and it answers Theory #4 in one sentence: the dead out
here are people the cold took and set walking north. I laughed and then I didn't. Sixth death.
That really is where I'd put it down for the night, at 1 a.m., grinning, meaning to come back.

Last note on the fights: the hold from ISKA lasts a few seconds; the walk to reach held enemies
takes most of that, and a pine in the way takes the rest. ISKA from close range would be the
answer — which means walking into reach first. That's a fair tactic for the game to teach; it
never quite taught me it.

---

# Second sitting — the next evening

## (came back) — the Still Ring

Came back the next evening, as promised. The title menu gave me the death screen still up from
last night; restored "Last safe place: The Still Ring" — six red draughts, 17 silver, level 8,
iron sword, shield, mail. Re-read my own log to remember: the Giant's Table is one east and one
south of the Broken Marker, the sun's name shows only at night, and the dead come in threes and
fours out here.

Thinking about it overnight: Runa said of the walking dead, "They don't see me. I think they only
see what's warm, and I've been cold a long time." That's either colour, or a hint. If I could be
cold enough... ISKA takes the warmth out of things. I'm going to try some silly things first.

`iska me` → the word fired at nothing ("The word will not come again so soon" on the repeat).
`take off mail` → "That is a thing, not a deed." `sneak east` → "There is nowhere to hide that a
wolf's nose would not find. You stand up again, with snow down your neck." So no sneaking.

It's day, and the sun's name only shows at night. Fenn literally said "Wait for night." But:
standing still two real minutes — still day. `wait` → "Time passes. It is still cold." (four
times, still day). `wait for night` → "A bold idea. The saga will not be recording it." `make
camp` → the fire-is-a-lamp line. `sleep` → find a bed. The only way I know to make the clock move
is to walk between screens. A game that tells you to wait for night should have a WAIT UNTIL NIGHT
(Sierra had it; so did every Infocom game with a clock).

## The sun's name

Walking back and forth between two quiet screens for several minutes never brought night. So I
went anyway. At the Broken Marker this time I stepped clear of the pine FIRST and let the three
dead come to me in the open, then ISKA, then long guards. Riposte does the work: a long guard, a
parry, one swing that lands double. Cleared it without a draught. Perk: Long Reach. I'd learned the
fight, finally — it took about a dozen of them.

South of it: "The Last Garth", a farmstead with smoke, and the red-hooded chief, a swordsman and
the green archer in its yard. I came in from the north and was, of course, hidden behind the house
itself. "The light is going. Night is falling." (So the clock is real, just slow; it turned while I
was taking hits.) I didn't fight. I ran east with three of them on me, picked up level 9 on the
way, and came out at:

**The Giant's Table** (shots/giants-table.png): a dolmen on a rise, a green rune glowing under the
capstone, the moon up. The chief had followed me right onto the screen. I typed `read rune` with
him at my back: "You lie on your back on the frozen ground and put your palm flat against it, and
it is warm. In all that country it is the only warm stone there is. The word is SOL, and it tastes
like summer, which you do not remember ever having had."

Then `7` (Breathe on the coal) — a button, because I'd learned my lesson about typing in a fight.

"The hall is warm and smells of smoke and broth. Marta does not look up from her mending. 'Wipe
your feet,' she says. Tova is sitting by the hearth with a lump of purple wool, which Marta is
teaching her to knit, badly. It is Marta's own muffler, unravelled." (shots/muffler.png)

The purple muffler. "The only colour in the room" on the first night. I didn't need anybody to tell
me what that means. "Wipe your feet" is the warmest thing she's ever said to me.

That's the first time the game has felt like coming HOME, and it's because of a scrap of wool.

## North, and where this sitting was cut off

Journal after SOL: "You have the sun's name. The gate is north: past the barrow, past the Hanging
Tree, past the first wall, in the last wall you can see. It is marked on the map." `ask marta
about sol` → "I have a village to keep. Bring me questions that help." (Fair, and in voice.)

Sold my last two pelts (Odd still says "If I ever need bellows again", though his forge is
roaring now — stale line) and had Odd temper the iron sword for 40: "'Better,' he says... From
Odd, that is a poem." The next temper costs 70.

Pressed 7 by accident with the hearth-ember while already home: "You open the box. The coal glows
contentedly. It is already where it wants to be." Somebody wrote a line for that. That's the
King's Quest spirit exactly.

The map: the cursor reading for the far north was "Unknown country"; the nearest flag was Ash
Camp. North over the barrow road → West Ridge (a wolf, two swings with the tempered blade) → Ash
Camp, at night, with a fresh reaver and one walking dead IN the camp this time. First try of SOL on
the dead: its health bar dropped a good chunk (no text I could see; I'd like a line). Killed the
reaver ("It was carrying a red draught"), and was trading parries with the dead thing, hidden as
ever behind the right-hand pine, when my test harness's game server and browser hit their time
limit and were shut down. I can't restart them from here, so this sitting ends mid-fight at Ash
Camp: level 9, score 183, tempered iron sword, mail, shield, six draughts, words VETH / ISKA / SOL.
The game autosaves ("Last room"), so the next sitting can pick up from there.

Whether killing the reavers IN Ash Camp finally completes The Elder's Work, I didn't get to see.

## Retelling (second sitting)

Came back for one evening and it paid off. I finally learned to fight the way the game wants —
step into the open, let them come, guard long, riposte — and cleared a group of three dead without
a drink. Ran past the bandit chief in the dark to a dolmen on a hill, lay on my back on the only
warm stone in the country, and learned the sun's name: "it tastes like summer, which you do not
remember ever having had." Breathed on Marta's coal and was home, and Tova was learning to knit
with Marta's purple muffler, unravelled. "Wipe your feet," Marta said. That got me more than any
fight.

Now the story points north, at a gate held by dead men who've never been told, past which the wind
stops. I want to know who's saying ISKA up there, and over what. The game has earned another
evening from me, and it's the writing that earned it, not the combat. The combat's merely okay,
once you learn it, and the camera keeps putting you behind trees.

New this sitting, for the list:
- There's no WAIT UNTIL NIGHT, though Fenn tells you to wait for night; the day clock barely moves
  while you stand still.
- `take off mail` not understood.
- SOL hurt the dead but printed nothing I could read; one line of feedback would help.
- Odd's "bellows" line is stale after the forge is lit.

---

# Third sitting — another evening

## (came back) — Ash Camp

The previous sitting was cut off by a usage limit. Same machine, nothing lost (all pushed). Set
the server and browser up again; the title menu offered "Continue: Ash Camp, score 183". The
autosave put me back at the moment I walked into Ash Camp, with the reaver and the dead thing both
standing again — fair enough, I hadn't finished the fight.

This time I clicked an open patch of snow FIRST so I wasn't behind the pine, said SOL, and fought
in the open. Reaver down, dead thing down. Journal: "The Elder's Work — It is done at Ash Camp.
Elder Marta will pay what she promised."

So my theory from the first sitting was right: the job only counts if the camp's people die IN the
camp's screen. Last time the fight started here and spilled north into the Drowned Wood, so it
never counted, and the camp was left empty with nobody to kill. That's almost certainly what
happened to Gorm's grain too. It's an easy trap to fall into because enemies chase you across
screen edges. At minimum the journal should say something when the camp is empty but the task
isn't done.

## The way north: SOL

SOL is the answer to the dead, exactly as Fenn said, and it hits every dead thing on the screen at
once: three walking dead in the Drowned Wood dropped to half in one word and I finished them in a
few swings. Same at "The Old Teeth" (two, with a ruined wall and a rune-stone; perk Steady Advance,
"You can walk, slowly, with your guard up") and "The Hanging Stand" (three; level 10 — took
Stamina, because being winded has nearly killed me three times). The fights have gone from my worst
experience to something like fun: wait for them in the open, SOL, guard long, riposte. That's the
QfG feeling when you finally out-level a valley. Shame the game never shows me what SOL did in
words — the "!"-and-health-bar language carries it, but a line ("They flinch from it as from a
door opened on summer") would carry more.

The Hanging Stand: "A wood that died standing. The snow lies on the branches in thin lines, like
chalk on a slate." — chalk on a slate, like Fenn's two little girls. Chest, 18 silver (50 now).
Exits name "The Hanging Tree" to the east, "The Shut House" to the south (I saw that name from the
Drowned Wood last time; never visited).

## The Hanging Tree (shots/hanging-tree.png)

"A dead oak the size of a hall stands alone on a rise, and from its boughs hang ropes: a dozen,
more, each ending in a loop. Some of the loops are not empty. Below it reavers have pitched their
tents, as if the tree were a banner." Grim, but told at the right distance for a teenage audience.

The chief, a swordsman and the archer. First try: ISKA, swordsman, then the chief (Riposte takes
a third of his bar each time) — both dead — then the archer killed me: "An arrow finds the one
gap in your attention. It was not a small gap." Second try, same, and the archer again; and when
my body fell I could see I'd been stuck behind the BARREL at the left edge the whole fight: every
"walk right" did nothing, and I'd thought I was hidden behind him. (shots/death-archer-stuck-at-
barrel.png) Third try I finished the two swordsmen and then shot the archer from where I stood with
the bow. Won with a sliver of health. Deaths now: 8.

Two new interface problems from this one:
- The number buttons RENUMBER mid-fight. "Drink a draught" appears as 5 when you're hurt, which
  pushes "Ready the hunting bow" from 6 to 7; I pressed 6 for the bow and drank a draught instead.
  For panic buttons, the numbers should stay put.
- Scenery (that barrel) silently blocks walking, with the enemy standing just past it.

Level 10, Blade 28, Block 22, 100 silver. Next perk "Finisher at 40". It's day 5.

## The wall in the north, and giving in on difficulty

North of the Hanging Tree: "The Snow-Bent Wood" (a bear and a wolf — easy now), then the wall again,
and the pass east: **Ransom Throat**. "This is the only way north through the wall for miles, and
reavers hold it: a barricade of piled stones, a fire behind it, and a toll that is whatever you are
carrying." I tried to pay it — of course I did — `pay toll` → "The toll is only part of the
scenery." `talk to reaver` → "There is nobody near enough to hear you." A Sierra game would have
let me try, and probably robbed me blind. Fought instead: one reaver, then the other, four
draughts gone, and the archer killed me again: "An arrow finds the one gap in your attention."

Nine deaths now, five of them to archers I couldn't reach or couldn't see myself near. HINT BOOK
(`dying`), one clue at a time:
1. "Watch for a gold ! ... hold Shift (guard) ... Then hit back." — I know.
2. "Buy red draughts ... Fight one at a time, and nothing follows you into the valley." — fair;
   "one at a time" is easier said than done when three come at you on arrival.
3. "If fights aren't fun, the menu's settings can make them gentle."

Honest reaction: I came for the story, and the story is the best thing here. I'm patient with
puzzles; I'm not patient with dying because my man is behind a barrel and I can't see it. So I'm
turning the fights down, grumbling, the way I used to drop QfG to "easy" for the arcade bits.
That's a decision a lot of people like me would make here, and I'd rather the game offered it
when I died for the third time in one room than at the bottom of a hint book.

Settings menu: Music, Sound effects, Walking ("hold the key"), Fights: fair / gentle. Set to
gentle. Back at Ransom Throat: the two reavers went down quickly (gentle is noticeably gentler),
the archer kept backing off as I walked at him, so I switched to the bow and shot him: "The last of
the reavers goes down. The gap is open, and it will stay open: word gets about, and nobody else
will want to sit in it." I like that line — it tells me my fighting changed the map for good.

(Found I was carrying ten red draughts: reavers and dead things drop them. I'd never checked.)

## North of the throat: the Raven Stand and the Raven Tor

"The Raven Stand": two wolves and a bear at once. Took most of my Health even on gentle. Saved
in slot 3 afterwards ("Ransom Throat, score 203").

"The Raven Tor": three old white bears asleep in the snow and an ice-wraith. `look at bear`:
"A bear the colour of the drifts, with a head like an anvil. It was asleep until you came... old
things are hard to kill. Think before you close with it." Good warning, and I took it. SOL killed
the wraith without waking anything, I tiptoed to the chest (35 silver), and went north.

Then everything went wrong, and I don't think it was all my fault:
- One bear followed me north into the next screen (a cairn with a red flag; another wraith
  behind the bear). I parried a few times but a bear hits so hard on gentle that I was nearly
  dead before I noticed. Health bar was a sliver.
- **Parser:** `drink` → "With what?" With *a draught*, obviously; the button says "Drink a
  draught" and I own eight. A parser that asks "with what?" for the only drinkable thing I'm
  carrying is the kind of thing that makes an old Infocom player mutter. `drink draught` worked.
  Two draughts and the bar was still only a third full.
- `sol` while the wraith was there: no visible effect, only "(something is about to strike)".
- I fled `s`, back into the Tor — all three bears now awake. Typed `s` again: my man stood
  against the pine tree and didn't move. Arrow keys: still pinned at the tree. Dead.
  "The bear does not hurry, because it does not have to. Afterwards it goes back to sleep."
  Lovely line. Tenth death; third one where my character was stuck on scenery. (Kept as
  shots/raven-tor-bears-tree.png.)

The lesson the game wanted, I think: don't open the chest next to the sleeping bears. I'll take
that. But the tree is the same old trouble.

## Restoring, and the pack that follows

- The death menu offered "Last room: The Raven Tor, score 210". I took it. It put me back at
  the tree, low on Health, three awake bears touching me, still wedged so I couldn't walk away.
  **An autosave taken in the middle of a fight you're losing is a trap.** A careful player
  wouldn't fall for it twice, but a newcomer would, and might quit right there. Restored slot 3.
- Tried going around the Tor: west to "The Deep Holt" (bear, two wolves, a deer), slipped north
  to "The Frost-Bit Jaw" (wraith, bear). The Holt's animals **followed me through two screens**,
  picked up the Jaw's bear and wraith on the way, and I ended up with two bears, two wolves and
  a wraith in one heap at the edge of the screen, with my man somewhere inside it. I could not see
  him at all for several exchanges (shots/where-am-i-in-the-pile.png). On gentle.
- Draughts: each one only seems to give back a sliver now. "It tastes the way a hearth feels"
  every time, and the bar barely moves while four things chew on me.
- Parser again, under pressure: two `drink draught` lines typed quickly → the second came back
  "That is a thing, not a deed. What do you want to do with it?" — as if it only heard
  "draught". `drink a draught` worked. Not sure what I did differently. Also the "winded"
  message: "your blows are weak until you catch your breath." Fair, and I didn't know Stamina
  mattered that much until then.
- ISKA bought me a few seconds to run west into "The High Teeth". The wolves followed, then the
  rest. "The wolf was hungry and you were slow. In the spring, something green grows where you
  fell." Eleventh death. The death lines are still the best writing in any action game I've played.

Mood: the story pulled me this far north and I want to see the gate. But the last hour has been
fights I didn't choose, against things that follow me between rooms, where half the time I can't
see my own man. On *gentle*. If I were at home I'd be getting up to make tea and deciding whether
to come back. I'll try once more, the straight way: through the Tor, leave the chest alone.

## The Gate

- Typed `examine cairn` at the "Bear Knuckles" crags: "A waymark: flat stones piled chest-high,
  with a rag on a stick. An arrow scratched on the top stone points south-west. Under it someone
  has cut a small kettle, or possibly a helmet." Lovely little mystery. No idea yet.
- **Reproducible input bug:** if a message box is still showing when I type, the first word goes
  missing. `examine cairn` with a box up → "That is a thing, not a deed. What do you want to do
  with it?"; same command after Escape → the cairn text. That's what ate my `drink draught` in
  the fight earlier. A typist will hit this constantly, because the boxes come up mid-fight.
- `look at the red flag` → "The saga has no use for the word 'red'." I'm carrying ten *red*
  draughts.
- `where am i` opened my bag. (I suppose it read the "i".) Wanted something like the room name.
- Second try at the Tor, leaving the chest alone: killed the wraith (SOL plus sword; I had to
  turn and face it, my swings weren't landing with my back to it), a bear woke anyway, ISKA,
  walked north. At "The Raven Teeth" the map showed the flag one screen **west**, not north. The
  quest text said "north... in the last wall you can see", and the wall here is sheer, so west
  it was.

**The Gate.** "The gate is where Fenn said it would be: two square towers in a gap in the last
wall you can see, and between them, in a row, the guards of some kingdom that nobody has a name
for any more. They are frost to the bone, and still at their posts, like men nobody ever came to
relieve. When you come up the road they turn their heads all together to look at you, and lift
what is left of their spears." Lump in the throat. This is the best paragraph in the game so far.

So I typed what any of us would type: `relieve the guards` → "The saga has no use for the word
'relieve'." `salute the guards`, `say you are relieved`, `dismiss guard`, `tell guards to go home`
— none of those words known. `talk to guard` → "It does not answer. It looks at you the way a door
looks at you. Nobody has come to relieve it, and nobody has told it that it may go."

**This is the biggest disappointment of the game for me.** The text sets up the puzzle in plain
English twice, *relieve them, tell them they may go*, and then the parser doesn't know "relieve",
"dismiss", "salute" or "go". Meanwhile the guards are walking at me in real time and killed me
while I was trying words (death 12). For a typed game this was the moment to reward the typist,
and it punished me instead.

HINT BOOK `gate`, two clues: "Its guards can't be beaten by fighting." / "The dead can't stand the
sun's name." So: SOL. I *had* SOL, and its own description says it's the sun's name. In
fairness, it's a fair solution I should have tried. I didn't, because the game had just spent a
paragraph telling me these were men waiting to be relieved, which reads as an invitation to
talk, not to cast.

Getting SOL out took four tries: "The word will not come again so soon." The cooldown number
under the runeword seemed to stop while a message box was up, so pressing it the moment it reached
zero kept failing. (Also: my save in slot 1 restored with the cooldowns half-run, and Health at a
quarter; the "Last room" autosave dropped me in with the guards already on me again.)

When it worked: "You say the sun's name. They cannot bear it. They turn their faces from it and
go back into the dark of their towers, and the road between is open." (shots/gate-opens.png).
That's beautiful, and I wish I'd got to it by saying something kind to them. Score 222.

## Beyond the gate: the ending

I'm going to write this down carefully, because it's why I kept playing.

- A standing stone just past the gate. `read rune`: "You read it, and stand in the road for a
  while with your hand on it, thinking about Fenn, and sixty years, and this on the other side of
  a gate he could not pass. The word is ORUN. It shows what is hidden." A new word right at the
  end, but it's earned, and it's the same kind of thing as the others, so it doesn't feel
  like a cheat.
- `orun` on the road: "under it, many winters down, there are footprints. A woman's,
  long-strided, and beside them, wandering from side to side, a child's." I stopped and
  looked out of the window for a minute after that one.
- "You know when you have come into it, because the wind stops. It does not die down. It
  stops." Snowflakes hanging in the air "as fixed as nails". `touch flake` → "It is like
  taking hold of a nail driven into the air." VETH pushes a path through them ("the flakes go
  aside like a crowd"). That's VETH used for what it means, not as a key. A raven hanging at
  the top of a wingbeat "it began before anybody's grandmother was born".
- The footprints: "the small ones stop, and the large ones go on deeper, as if she was carrying
  something." Two plus two. I did the sum and didn't want to.
- She's kneeling in a hollow, hands flat on the drift "the way you would put your hands on
  somebody's back to feel them breathing", saying ISKA, ISKA, ISKA "because the dead do not get
  tired, and do not have to wait." A brass ring on her hand. "You look at your own hand."
  (shots/she-is-kneeling.png)
- `orun` on the drift: a small boy, curled up, "In front of his lips, hanging in the air, is his
  breath: a small white cloud, halfway out of him, not finished. It has been halfway out of him
  for three hundred winters." So *that's* what ISKA is, and what it costs. The whole frozen
  north is one mother refusing to let her son finish dying. I'd learned ISKA as a combat freeze
  on wolves, and here it turns out to be the saddest thing in the world. That's the
  Sanderson rule done right: the climax runs on a power I'd been using for hours.
- I typed `kneel beside her` → "You know the word. You are near enough, now, to say it with
  her." Then `say iska with her`, and the parser understood the whole sentence. "For the space of
  one word there are two people holding him. Her lips stop." She turns and looks at my ring. My
  word thins "like the last heat going out of a stone".
- `give the coal to her` (the hearth-ember, my way home): "The word ends. All the snow in the
  sky comes down at once... with a sound like a long sigh, three hundred years of it... The
  boy's breath finishes going out of him. In her hands the coal wakes... the smell of a hall with
  a fire at one end and a door at the other... she gets him into her arms... and bends her head
  over the open box the way a woman bends over a hearth on a cold morning to blow it awake. She
  breathes on it. Then there is a hollow in the snow in front of you, and the print of two knees,
  and you."
- "You did not say the sun's name. It comes up anyway." And: "You are further from anywhere
  than you have ever been, with nothing but a brass ring, and it is a very long way back on
  foot. You start walking."

That's a real ending. It's surprising and it was always going to end that way: the coal, the
ring, ISKA, the name of the quest. I don't know if I'd have found "say iska with her"
without the "You are near enough, now, to say it with her" nudge, but I typed it in my own words
and it worked, which is all I asked of the parser at the gate. This is the moment that pays
the typist, and it's the moment that matters most. Score 297.

Problems around it, small next to the scene but real:
- **Pressing Enter to page through `[more]` text, one press too many, repeats my last command.**
  Paging the ending, one extra Enter re-ran `give the coal to her` ("Nobody here wants it.") and
  earlier re-ran ORUN ("The word will not come again so soon."). Worse, I'm sure I skipped a page
  of the ending text this way. Every Sierra fan pages with Enter. The repeat should not fire
  straight after a long text.
- No credits, no "the end", no music cue that I noticed. The game just carries on, me in an
  empty hollow with a stale "Kneel beside her" button that now prays ("You offer a few words to
  whoever is listening"). Maybe that's intended, since walking home is part of it, but I wasn't
  sure whether I'd finished. Journal: "The word has ended. All the snow in the sky has come down,
  and there is a wind. Hollowmere is a very long way south."
- `look at my ring` describes *her* ring.

## After: the walk home, and where I stop

- Walking south, the text changes: "The winter is breaking, and the thaw goes south faster than
  you can walk. You walk out of the hanging country into wind, and out of wind into a thin,
  astonishing rain." Back at the gate: "The doors of the towers stand open. Inside, the dead
  guards are sitting with their backs against the stones, all in a row, like men at the end of
  a long watch." They got relieved after all, just not by me typing it. That's a gorgeous
  payoff, and it nearly makes up for the parser at the gate.
- But past the gate, the country hasn't changed. The same bears are awake in the Raven Teeth
  and the Tor, a bear follows me into the next screen, and a pack waits at the Raven Stand with
  me wedged behind a tree at the screen edge. No coal (I gave it away; that was the point), and
  Hollowmere is a dozen screens south. The prose says the thaw is outrunning me, but the snow
  on screen is the same and so are the animals.

I'm stopping here. I'd call this finishing the game rather than giving up: the story ended, and
it ended well. What's left is a long walk through fights I've already complained about, so I
don't need to suffer them again to report them. If the walk home has an epilogue at Hollowmere
(Marta, Tova, the hall with its fire), I'd love to know, and I'd want the game to make sure a
player gets there. Either let the thaw actually clear the road, or put the last scene
somewhere a tired man with no draughts can reach.

## Retelling (third sitting, and the whole game)

I came to Hollowmere and lit their cold hearth and they made me Thane. Fenn told me about a
gate in the north he couldn't pass in sixty years. I learned three words: VETH to open, ISKA to
hold the living still, SOL the sun's name that the dead can't bear. I fought my way north through
reavers and bears and a hanging tree, and was killed a dozen times, mostly by things I couldn't
see. At the last wall, frozen guards stood "like men nobody ever came to relieve"; I said the
sun's name and they went back into their towers. Past them a stone gave me a fourth word, ORUN,
that shows what is hidden, and it showed me a woman's footprints and a child's on the road. The
wind stopped, the snow hung in the air, and I pushed through it with VETH. At the end I found a
woman kneeling in the snow saying ISKA over and over, for three hundred years, holding her son's
last breath half out of him. She wore the same brass ring I do. I knelt and said the word with
her so she could stop, and gave her the coal from our hearth. The snow fell, the boy finished
breathing, she gathered him up and blew on the coal, and they were gone. The sun came up
without my naming it, and I started the long walk home.

What it was about, if I had to say it in one line (and nobody in the game does): love that won't
let go is a kind of winter.

## Third sitting: the short list (only things not already above)

1. **The ending is superb.** Footprints, ORUN, the held breath, "say it with her", the coal.
   It's among the best endings I've played in an adventure game, and I've played the ones
   you're thinking of. Protect it.
2. **The gate guards: the text invites a typed answer and the parser refuses it.** "Like men
   nobody ever came to relieve" / "nobody has told it that it may go", and then "relieve",
   "dismiss", "salute", "go" are all unknown, while the guards kill me in real time as I try.
   Either accept those words (even with "they don't hear you, but..." pointing at SOL) or don't
   let the guards attack while the player is typing at them.
3. **Typing while a message box is up eats the first word.** `examine cairn` → "That is a thing,
   not a deed." Message boxes pop up constantly in fights, so this bites when it hurts most.
4. **Enter to page `[more]` re-runs the last command** once the text runs out. It re-gave the
   coal and re-cast ORUN during the ending, and I lost a page of the ending text.
5. **"Last room" autosave drops you back into a losing fight** (at the Tor and at the Gate),
   sometimes wedged on scenery. A newcomer will restore into the same death and quit.
6. **Animals follow you between screens and gather.** Twice I ended up with two bears, two
   wolves and a wraith in one heap at a screen edge, my man invisible inside it, on gentle.
7. **Runeword cooldown seems to pause while a message box is open**, so "The word will not come
   again so soon" keeps firing after the counter says ready. Confusing at the gate, where SOL
   was the answer.
8. **No clear "the end".** No credits, and a stale "Kneel beside her" button. And the walk home
   is the same country with the same animals, even though the prose says the thaw is coming.
9. Small parser misses: `drink` → "With what?" while holding only draughts; `look at the red
   flag` → no word "red" (I carry ten red draughts); `look at my ring` describes hers;
   `where am i` opens the bag.

Would I tell a friend about it? Yes, for the last hour alone. I'd also tell them to set fights to
gentle early and to save before every screen in the north.

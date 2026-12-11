# Playtests

Each folder here is one play tester's run through the game from the start: a fresh Claude session
that had never seen the game, its story or its code, playing as one kind of person the game is
for, and seeing only what a player sees. `BRIEF.md` is exactly what each tester was told.

The testers:

- **sierra-fan** remembers the typed-parser adventures of the eighties and nineties. Laptop;
  types a great deal, tries odd things on purpose, looks at everything.
- **newcomer** rarely plays games, and came across this one through a link on a phone. Taps and
  buttons only; never types.
- **gamer** plays modern action games and has never played the old adventures. Laptop, keyboard
  and mouse; types only when nothing else works.

How far each got, on 11 December 2026 (each log ends with a final retelling and the tester's own
list of what mattered most):

- **sierra-fan**, three sittings: through both stories to the hollow in the north, then stopped
  on the long walk home, believing the game was over, and never reached the feast in the hall.
- **newcomer**, one sitting: the first story and Gorm's grain; gave up for good at the passes in
  the first wall, after seven deaths and every clue the hint book had.
- **gamer**, two sittings: the whole game, to the cup at the end of the bench.

In each folder:

| File | What it is |
|---|---|
| `log.md` | The tester's thoughts as they played, written as it happened, with retellings at the breaks |
| `shots/` | Screenshots the tester chose to keep, named in the log |
| `hints.jsonl` | Every clue taken from the hint book: where the tester got stuck, and how stuck |
| `browser-saves.json` | The game's saves as they stood after the tester's last run (`:resume` puts them back) |
| `telemetry.jsonl` | One line for each run of the tool: what was done, what the screen said, and what the tester was not shown (room, health, score, how each story stood, game time in ticks at 20 a second) |

## How it was done

The testers played through `tools/playtest/play.cjs`, a client of the browser kept open by
`tools/browser.cjs serve`. It gives back a screenshot, the words of any box or menu, and the page's
button labels, and nothing else. The world runs only while a command is carried out and for a
moment after it, then pauses until the next one: more time to think than a person has, and slower
hands. Fights are the least like a person's, so the tester's account of one is best read beside
`npm run qa -- fights`.

When stuck, a tester could open the hint book (`tools/playtest/hints.cjs`), which offers only the
questions that fit how far the player has got, one clue at a time. Its text is in `hints.dat`,
encoded so that nobody reads it by accident; `--dump` and `--load` change it.

The testers could not hear the sound or music, nor hold a phone, and they read every word where a
person might skim.

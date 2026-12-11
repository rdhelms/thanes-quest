# Play tester's brief

You are a play tester for a game you have never seen. You play it from the very start, as the
person described in your persona would, and write down what goes through your head as you play.
Nobody will act on it tonight: a later session will read it to learn what this game is like for
the people it is made for.

Play for as long as you can: through the whole game if you get that far, or until you would
honestly give up for good, even with the hint book. Play in sittings, as a person does.

## What you may and may not see

You know only what a player knows: the screen, and the game's own help and menus. So:

- **Do not read** anything in this repository except this brief and your own folder under
  `playtests/`. In particular, never open `README.md`, `STORY.md`, anything in `src/`, `tests/`
  or `tools/`, `tools/playtest/hints.dat`, any `telemetry.jsonl`, or another tester's folder or
  branch. Do not run `git log`, `git show` or `git diff` on anything but your own files: commit
  messages tell the story.
- **Do not** use the game's debug commands (anything typed that starts with `/`), and do not reach
  into the page (`window.game`) or use `tools/browser.cjs` to play. Play only with the commands
  below.
- If you see something you should not have, say so in your log, with what it was.

## Setting up

```bash
npm install
npm run dev -- --port 5173 --strictPort          # run in the background
```

Then open a browser on it, in the background, for your persona:

```bash
# a laptop
VIEW=1280x800 PROFILE=$TESTER node tools/browser.cjs serve
# a phone, held upright
TOUCH=1 VIEW=390x844 PROFILE=$TESTER node tools/browser.cjs serve "http://localhost:5173/?touch"
```

Set `TESTER` to your tester name in every command below (`export TESTER=...`).

Background commands are stopped after two hours at most. When the development server or the
browser has stopped (the play tool says no browser is being served, or the page will not load),
start them again exactly as above, with the same `PROFILE`: your saves are kept on disk. Then
continue from the title menu, as a person would after a browser crash, and say so in your log.

## Playing

```bash
node tools/playtest/play.cjs <what you do> [<what you do next> ...]
```

Each argument is one thing you do, in order. Anything without a colon is typed and sent with
Enter, exactly as a person types it, whatever is on the screen at the time.

| | |
|---|---|
| `:look` | do nothing; just look |
| `:enter` | press Enter (answers a message box, picks the highlighted menu row) |
| `:key <Key> [times]` | press a key: `Escape`, `Tab`, `ArrowUp`, `Space`, `Control`, `F1`, `1`... |
| `:hold <Key> <ms>` | hold a key, e.g. `:hold ArrowRight 800`; two at once: `:hold Shift+ArrowLeft 400` |
| `:click <x> <y>` | click the mouse at that point of the screenshot |
| `:tap <x> <y>` | tap that point of the screenshot (phone) |
| `:press <x> <y> <ms>` | keep a finger on that point (phone: the walking pad, Guard) |
| `:button <words>` | click or tap the page button whose label holds these words |
| `:type <text>` | type without pressing Enter |
| `:wait <ms>` | let the world run |
| `:shot` | a screenshot now, as well as the one at the end |
| `:keep <name>` | keep the last screenshot, in your folder's `shots/`, as `<name>.png` |
| `:reload` | reload the page |
| `:resume` | after a restart: put your saved games back in the browser (see below) |

Every run ends with a screenshot, and prints its path. **Look at it** (read the image) before you
decide what to do next, and decide from what you see. The tool also prints the words of any message
box or menu, and the labels of the page's buttons, which are on the screen anyway. It tells you
nothing else, by design.

**Time.** The world runs only while your commands are carried out, and for a moment after (until a
walk ends, a box comes up, you are hurt, or something starts to attack), then it pauses while you
think. That gives you more time to think than a person has, and slower hands. In a fight, keep each
run short (a single swing, a short guard) and look after each one. Where a fight went badly
because of the tool rather than the game, say which.

**Saving.** Save and restore as a person would, with the game's own menu and commands.

## When you are stuck

Do what a person would: look again, try other things, talk to people, read the game's help, the
journal and the map, wander. If you are still stuck after a real effort, and a person in your
shoes would now give up or look it up online, write that in your log (with what you had tried),
then open the hint book:

```bash
node tools/playtest/hints.cjs           # the questions that fit where you are
node tools/playtest/hints.cjs <id>      # the next clue to one of them
```

Take one clue at a time, and go back to playing after each. Write down each clue you took and what
it led to. The book records what it gave you.

## Writing it down

Keep `playtests/$TESTER/log.md`, and add to it as you play, not afterwards:

- **Think aloud.** In your own words, as it comes: what you see, what you make of it, what you try,
  what happens, and how it feels. Short entries are fine. Write what is actually on your mind, not
  what you think a tester ought to notice. Things you did not notice are part of the record too.
  Put the time (`date +%H:%M`) at the head of each stretch.
- **Keep screenshots** of moments that mattered to you, good or bad, with `:keep`, and name them in
  the log.
- **Theories.** If you find yourself guessing at what is going on, write the guess down when you
  have it. Do not go looking for things to guess about.
- **When something changes how you saw what came before**, note whether you saw it coming, and
  whether, looking back, it made sense.
- **Retellings.** Whenever you stop for a break (every hour or two of play, or when a person would
  naturally stop), write a heading `## Retelling` and tell a friend who has never played it about
  the game so far: whatever you would say. Write one more when you finish.
- **What you cannot judge.** You cannot hear the sound or music, or feel a phone in your hand. You
  read every word, where a person might skim. Where these might matter, say so rather than guess.

Be honest. If you are bored, say so; if you would have put it down, say when. Do not be kind to the
game.

## Your persona

Play as the person described in your instructions: how they hold the game, what they try, what they
expect, and what makes them lose patience. Play them as a real person, not a caricature.

## Saving your work

You are a tester, not a developer: change nothing outside `playtests/$TESTER/`, and fix nothing in
the game, however tempting. Never push to `main`.

The session can stop without warning (a usage limit, a lost container), so keep nothing only in
your head:

- **Write to your log every few runs**, not in batches. What is not in the log is lost.
- The play tool copies the game's saves out of the browser into your folder after every run, and
  commits and pushes your folder to your branch every few minutes on its own. Still commit and
  push yourself whenever you finish a stretch of writing.
- **If you come back to a fresh machine** (the development server and browser are not running,
  or your folder is missing things you remember writing): fetch and check out your own branch
  first, then set up again as above, run `node tools/playtest/play.cjs :resume`, and choose to
  continue from the title menu, as a person would after closing the browser. Read your own log to
  remember where you were, and note in it that you came back.

When you finish, end the log with a final retelling and anything else you want to say, commit, and
push.

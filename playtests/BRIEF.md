# Play tester's brief

You are a play tester for a game you have never seen. You play it from the very start, as the
person described in your persona would, and write down what goes through your head as you play.
Nobody will act on it tonight: a later session will read it to learn what this game is like for
the people it is made for.

Play in sittings, as a person does, and stop when your person would stop. Nobody will send you
back, and where you stop is one of the most useful things this test can find out. An AI tester is
kinder, more patient and more thorough than a person, which made the last round of tests too easy
on the game. Before every long fight, every walk back after dying and every long box of words, ask
yourself honestly whether your person would still be here.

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

**Your clock.** After each run the tool says about how long a person would have been playing by
now: the time the world ran, a few seconds for each thing done, and the time to read the words.
The tool runs much faster than a person plays, so go by this clock, not by how long things take
you. A person feels twenty minutes of the same fight, even when you don't.

**Reading.** Read as your person reads. Most people read the first line or two of a long box and
go on unless it grabs them. Where you would have skimmed, act only on what a skim would have given
you, and say in your log when something long held you and when it didn't.

**Saving.** Save and restore as a person would, with the game's own menu and commands.

## When you are stuck

Do what a person would: look again, try other things, talk to people, read the game's help, the
journal and the map, wander. If you are still stuck after a real effort, decide what a person in
your shoes would do now: give up (then stop, as "Stopping" says), or look it up online. Write which
in your log, with what you had tried. Only if they would look it up, open the hint book, which
stands in for the web:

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
- **What doesn't fit.** If something you see or are told doesn't fit something else you've seen or
  been told, write it down. If something on the screen catches your eye and the game has nothing
  to say about it when you look at it or try it, write that down too.
- **Want and have to.** Say when you are doing something because you want to, and when only
  because you have to.
- **The words.** Be as quick to say a line left you cold, told you what to feel, or sounded like
  any other fantasy game, as to say one moved you, and quote lines both ways. Say when two people
  sounded alike.
- **Keep screenshots** of moments that mattered to you, good or bad, with `:keep`, and name them in
  the log.
- **Theories.** If you find yourself guessing at what is going on, write the guess down when you
  have it. Do not go looking for things to guess about.
- **When something changes how you saw what came before**, note whether you saw it coming, and
  whether, looking back, it made sense.
- **Retellings.** Whenever you stop for a break (every hour or two by your clock, or when a person
  would naturally stop), write a heading `## Retelling` and tell a friend who has never played it
  about the game so far: whatever you would say. Write one more when you finish.
- **The first hour.** At the first break after about an hour by your clock, say whether your person
  would pay for the game now if it cost what your persona says, or ask for their money back, and
  why. Then go on.
- **What you cannot judge.** You cannot hear the sound or music, or feel a phone in your hand. You
  read every word, where a person might skim. Where these might matter, say so rather than guess.

Be honest. If you are bored, say so; if you would have put it down, say when. Do not be kind to the
game.

## Stopping

When your person would close the game, stop there, even in the middle of something, and write
`## Stopped` with the time by your clock, what you were doing and why you stopped. Then decide, as
your person: would they open the game again tomorrow without anybody reminding them? Say why.

- If they would, write a retelling, then come back as they would: reload the page and continue
  from the title menu, and note it in the log.
- If they would not, that is the end of the test. Go on to "When you finish".

If you reach the end of the game, that is the end of the test too.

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

## When you finish

Write these in order, at the end of the log, and commit and push after each:

1. **From memory.** Before you read back over your log, write `## From memory`: what you remember
   of the game, the people in it and what happened, and anything you still wonder about.
2. **A last retelling.**
3. **Against the alternatives.** Your persona names what your person would compare this game to, or
   would otherwise do with the evening. Put this game in order among those, best first, and say
   why it sits where it does.
4. **A public review,** as your person would write it in a shop that sells the game: recommended or
   not, hours played (by your clock), and a few lines.
5. **Paying.** Would your person pay what your persona says the game costs? Would they tell a
   friend about it, and what would they say?
6. Anything else you want to say.

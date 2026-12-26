// Do the buttons stay put? A finger, in a real browser, on the row of offers while the row changes
// under it, at every size of screen (`npm run dev` first, then `npm run thumb`). What may be done is
// fed to the page by hand, and what the page then does is written down: nothing may be pressed that
// was not under the finger when it set out, and nothing that stands may move. (The rules are in
// src/steady.ts, and tried without a browser in tests/steady.test.ts.)
//
// Needs Playwright and a Chromium, as tools/browser.cjs does. GAME: the address of the game.

const { chromium } = require('playwright');
const GAME = process.env.GAME || 'http://localhost:5173/';
const SIZES = [[390, 844], [360, 640], [320, 568], [844, 390], [667, 375], [568, 320], [820, 1180]];
const bad = [];

async function phone(browser, [width, height]) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const at = `${width}x${height}`;
  await page.goto(`${GAME}?touch`);
  await page.waitForFunction(() => window.game?.shell.modal && !window.game.shell.sim.content.partial);
  await page.evaluate(() => {
    const { shell } = window.game;
    shell.modals = [];
    window.did = [];
    window.may = (...lines) => (shell.suggest = () => (shell.modal ? [] : lines.map((l) => ({ line: l, label: l }))));
    shell.submit = (l) => window.did.push(l);
    shell.point = () => window.did.push('point');
    window.may('look');
  });
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const may = (...lines) => page.evaluate((l) => window.may(...l), lines);
  const wait = (ms) => page.waitForTimeout(ms);
  const did = () => page.evaluate(() => window.did.splice(0));
  const middle = async (line) => {
    const b = await page.locator(`#phone .deed[data-line="${line}"]`).boundingBox();
    if (!b) return null;
    return [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)];
  };
  const expect = (what, got, want) => void (JSON.stringify(got) !== JSON.stringify(want) && bad.push(`${at}: ${what}: ${JSON.stringify(got)}, and not ${JSON.stringify(want)}`));
  const tap = async ([x, y]) => { await touch('touchStart', x, y); await wait(40); await touch('touchEnd', x, y); await wait(60); };
  const settle = async (...lines) => { await may(...lines); await wait(1100); await did(); };

  // Whatever comes and goes beside it, a button that stands, and the one for the rest, are where they were.
  await settle('talk to a', 'take b', 'ready c', 'look');
  const [a, more] = [await middle('talk to a'), await middle('\u2026')];
  for (const row of [['talk to a', 'look'], ['talk to z', 'talk to a', 'take b', 'look'], ['talk to a', 'feed the wolf', 'take b', 'take d', 'ready c', 'look'], ['talk to a']]) {
    await may(...row);
    await wait(450);
    const now = await middle('talk to a');
    expect(`"talk to a" with ${row.length} to choose from is as high as it was`, now?.[1], a[1]);
    expect(`the button for the rest, with ${row.length}`, await middle('\u2026'), more);
  }

  // The finger is down, and the row changes before it lifts.
  await settle('take b', 'look');
  const b = await middle('take b');
  await touch('touchStart', ...b);
  await may('use the coal', 'look');
  await wait(300);
  await touch('touchEnd', ...b);
  await wait(60);
  expect('held while the row changed', await did(), ['take b']);

  // The row changes just before the finger lands: what was there is gone, and what has come is not pressed.
  await settle('take b', 'look');
  await may('use the coal', 'look');
  await wait(150);
  await tap(b);
  expect('landing on what has just come', await did(), []);
  await wait(500);
  await tap(await middle('use the coal'));
  expect('landing on it once it has been there to be seen', await did(), ['use the coal']);

  // Where there was only ground, a tap that lands on something just come does nothing, as it would have.
  await settle('look');
  const top = await (async () => { await settle('take b', 'look'); const m = await middle('take b'); await settle('look'); return m; })();
  await may('use the coal', 'look');
  await wait(130);
  await tap(top);
  expect('on bare ground, as something comes up', await did(), []);

  // The rest of them are opened, one is pressed, and the list folds away: a second tap there does nothing.
  await settle('talk to a', 'take b', 'ready c', 'use the coal', 'push d', 'look');
  await tap(await middle('\u2026'));
  await wait(500);
  const first = await middle('talk to a');
  await tap(first);
  await tap(first);
  expect('twice on a list that folds away', await did(), ['talk to a']);

  // A box is read and put away: a tap too many is not a press of what is under it.
  await settle('talk to a', 'use the coal', 'look');
  const coal = await middle('use the coal');
  await page.evaluate(() => window.game.shell.message('Words.'));
  await wait(700);
  await tap(coal);
  await tap(coal);
  expect('one tap too many on a box', await did(), []);

  // What is in the bag goes by its name: the page is laid out before the things in the game have come.
  const [tiles, names] = await page.evaluate(async () => {
    const { shell } = window.game;
    shell.modals = [];
    for (const id of ['flint', 'potion']) shell.sim.give(id);
    shell.keyDown('Tab');
    await new Promise((done) => setTimeout(done, 300));
    const { items } = shell.sim.content;
    return [[...document.querySelectorAll('#phone .tile span')].map((t) => t.textContent.toLowerCase()), shell.modal.bag.map((id) => (items[id].short ?? items[id].name).toLowerCase())];
  });
  expect('the bag, by name', tiles.length ? tiles : ['nothing'], names);
  await ctx.close();
}

async function desk(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(GAME);
  await page.waitForFunction(() => window.game?.shell.modal && !window.game.shell.sim.content.partial);
  await page.evaluate(() => {
    const { shell } = window.game;
    shell.modals = [];
    window.did = [];
    window.may = (...lines) => (shell.suggest = () => (shell.modal ? [] : lines.map((l) => ({ line: l, label: l }))));
    shell.submit = (l) => window.did.push(l);
    window.may('take b', 'look');
  });
  await page.waitForTimeout(600);
  const b = await page.locator('#offers [data-line="take b"]').boundingBox();
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
  const did = () => page.evaluate(() => window.did.splice(0));
  const check = (what, got, want) => void (JSON.stringify(got) !== JSON.stringify(want) && bad.push(`desk: ${what}: ${JSON.stringify(got)}, and not ${JSON.stringify(want)}`));
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.evaluate(() => window.may('use the coal', 'take b', 'look'));
  await page.waitForTimeout(300);
  await page.mouse.up();
  check('held while the row changed', await did(), ['take b']);
  await page.waitForTimeout(150);
  await page.mouse.click(x, y);
  check('landing on what has just come', await did(), ['take b']);
  await page.waitForTimeout(500);
  await page.mouse.click(x, y);
  check('landing on it once it has been there to be seen', await did(), ['use the coal']);
  await page.close();
}

(async () => {
  const browser = await chromium.launch();
  const only = process.env.VIEW?.split('x').map(Number);
  await Promise.all([...(only ? [only] : SIZES).map((s) => phone(browser, s)), desk(browser)].map((p) => p.catch((e) => bad.push(String(e).slice(0, 300)))));
  await browser.close();
  for (const b of bad) console.log(b);
  console.log(`thumb: ${SIZES.length} screens and a desk, ${bad.length} taps that did what they were not meant to.`);
  process.exitCode = bad.length ? 1 : 0;
})();

// Run against the same self-contained workshop a student opens.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {workshopBrowser} = require('./workshop_browser.cjs');

const url = pathToFileURL(resolve(__dirname, '../index.html')).href;

async function checkLayout(page) {
  const size = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - innerWidth,
    height: document.querySelector('#exercise-bar').offsetHeight
  }));
  assert.ok(size.overflow <= 0, 'Horizontal overflow: ' + size.overflow);
  if (page.viewportSize().width === 320) {
    assert.ok(size.height > 0 && size.height <= 60, 'Toolbar height: ' + size.height);
  }
}

// Solve the first case using only the visible clues and controls.
async function findRudis(page) {
  const clue = (name, i) => page.click('[data-case="' + name + '"]' +
    (i === undefined ? '' : '[data-i="' + i + '"]'));
  // The formula explains the blanks without revealing unsolved readings.
  await clue('ledger');
  const formula = () => page.innerText('#rd-ledger');
  assert.match(await formula(), /Pipara, Pogas, Magones un Ūsas sākuma temperatūras/);
  assert.match(await formula(), /Rūtiņas aizpildīsies pašas/);
  assert.match(await formula(), /5 × 220 − \(▢ \+ ▢ \+ ▢ \+ ▢\) = ▢/);
  await checkLayout(page);
  for (const [i, offset] of [[3, 0], [0, -4], [1, 4], [2, 2]]) {
    const delta = offset - Number(await page.inputValue('#mk-adjust'));
    for (let j = 0; j < Math.abs(delta); j++) {
      await page.press('#mk-adjust', delta < 0 ? 'ArrowLeft' : 'ArrowRight');
    }
    await clue('mark', i);
  }
  await clue('continue');
  assert.match(await formula(), /atņem regulatora atzīmi/);
  await clue('undo', 4);
  assert.match(await formula(), /224 \+ ▢ \+ ▢ \+ ▢/);
  await clue('undo', -4);
  assert.match(await formula(), /224 \+ 216 \+ 218 \+ 220/);
  assert.match(await formula(), /ieraksti Rūda sākuma temperatūru/);
  await clue('equation');
  assert.ok(await page.isHidden('#rd-ledger'));
  await clue('equation');
  await page.fill('[data-answer-key=hotField]', '222');
  await clue('calculate');
  await page.waitForSelector('[data-case=next]');
}

// Three consecutive correct means unlock the rest of the measurements.
async function solveOven(page) {
  await page.click('[data-mood="2"]');
  await page.click('[data-series=B]');
  for (let tin = 0; tin < 3; tin++) {
    if (tin) await page.click('[data-action=nextTin]');
    const readings = (await page.locator('.turn-sources button').allTextContents()).map(Number);
    assert.equal(readings.length, 6);
    const choose = n => page.click('#klaips-lab [data-num="' + n + '"]');
    if (await page.isVisible('[data-cmd=rest]')) await page.click('[data-cmd=rest]');
    else for (let i = 0; i < 6; i++) await choose(i);
    await choose(readings.reduce((a, b) => a + b) / 6);
  }
  await page.click('#klaips-lab [data-action=turnView]');
  for (const distance of ['2', '2']) {
    await page.fill('#turn-distance', distance);
    await page.click('[data-action=judge]');
  }
  await page.click('[data-action=judge][value=equal]');
  await page.click('[data-action=judge][value=B]');
  await page.waitForSelector('[data-action=nextOven]');
}

test('Games | direct links, history, levels, one case and one oven', {timeout: 150000}, async () => {
  const browser = await workshopBrowser();
  for (const width of [320, 375, 768, 1200]) {
    const page = await browser.newPage({viewport: {width, height: 800}, reducedMotion: 'reduce'});
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()); });
    const catalogue = () => page.waitForSelector('[data-start="3"]');
    const workshop = () => page.waitForSelector('#open-games');
    try {
      await page.goto(url);
      await workshop();
      await checkLayout(page);
      await page.click('#open-games');
      await catalogue();
      assert.equal(page.url(), url + '#speles');
      await page.goBack();
      await workshop();
      assert.equal(page.url(), url);
      await page.goForward();
      await catalogue();
      for (const suffix of ['#speles', '?analytics=off#speles']) {
        await page.goto(url + suffix);
        await page.reload();
        await catalogue();
        await checkLayout(page);
      }
      if (width === 1200) {
        for (const [i, title] of ['Ietilpība', 'Vienmērība', 'Lēmums'].entries()) {
          await page.click('[data-start="' + (i + 1) + '"]');
          if (await page.isVisible('#bread-accept')) await page.click('#bread-accept');
          assert.equal(await page.innerText('#bread-title'), title);
          if (i === 2) {
            await findRudis(page);
            await solveOven(page);
          }
          await page.click('[data-action=games]');
          await catalogue();
        }
        await page.reload();
        await catalogue();
        assert.equal(await page.innerText('[data-start="3"]'), 'Turpināt');
        assert.equal(await page.innerText('#bread-title'), 'Piektais klaips');
        assert.equal(await page.locator('.stavs').count(), 3);
      }
      await page.click('[data-action=back]');
      await workshop();
      assert.equal(page.url(), url + '?analytics=off');
      assert.deepEqual(errors, []);
    } finally {
      await page.close();
    }
  }
});

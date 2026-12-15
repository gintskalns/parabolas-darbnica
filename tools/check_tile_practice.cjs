const assert = require('node:assert/strict');
const path = require('node:path');
const {test} = require('node:test');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const readStoryGraph = require('./read_story_graph.cjs');

const url = pathToFileURL(path.resolve(__dirname, '../index.html'));
url.searchParams.set('analytics', 'off');

for (const width of [375,1200]) {
  for (const mode of ['Risini pats','Tikai atbilde']) test(mode+' — paving tile at '+width+' px', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({viewport:{width,height:812}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(url.href);
    await page.locator('.family-picker button[value=rational]').click();
    await page.getByRole('button',{name:mode,exact:true}).click();
    await page.locator('#practice-type').selectOption('tile');

    const side = page.getByLabel('Plāksnes malas garums (m)',{exact:true});
    const feedback = page.locator('#tile-feedback'), graph = page.locator('#tile-result svg');
    const save = page.locator('#tile-save');
    async function submit(value) {
      await side.fill(value);
      await side.press('Enter');
    }
    const choice = page.locator('#tile-limit'), verdict = page.locator('#tile-limit-feedback');
    const check = page.getByRole('button',{name:'Pārbaudīt papildatbildi'});
    await submit('−0,5');
    assert.match(await feedback.innerText(),/^Nepareizi/);
    await submit('0,25');
    assert.match(await feedback.innerText(),/^Nepareizi/);
    const hint = '36 m² ÷ 144 = 0,25 m². Tu atradi vienas plāksnes laukumu. Kāds malas garums kvadrātam dod šādu laukumu?';
    assert.equal((await feedback.innerText()).includes(hint), mode === 'Risini pats');
    assert.ok(await graph.isHidden());
    assert.ok(await choice.isHidden());
    await save.click();
    await page.waitForSelector('#session-options[data-state=saved]');

    await submit('0,5');
    assert.equal(await feedback.innerText(),'Pareizi!');
    await save.click();
    await page.waitForSelector('#session-options[data-state=saved]');
    assert.equal(await page.locator('#tile-steps').isVisible(), mode === 'Risini pats');
    assert.ok(await graph.isVisible());
    assert.match(await page.locator('#tile-reading').innerText(),/mala ir 0,5 m un visai terasei vajag 144 plāksnes/);
    const {dots,fits} = await readStoryGraph(graph);
    assert.ok(fits,'Every axis and point label fits inside the graph');
    assert.equal(await graph.locator('#tile-points path, #tile-points polyline').count(),0);
    assert.equal(dots.length,10);
    for (const [i,[x,y]] of dots.entries()) {
      const row = i+3;
      assert.ok(Math.abs(x - 6/row) < 1e-5 && Math.abs(y - row*row) < 1e-4);
    }
    assert.deepEqual(await graph.locator('.example-point-label').allTextContents(),['(0,5; 144)']);
    for (const label of ['x · Plāksnes mala (m)','y · Plākšņu skaits (gab.)']) {
      assert.ok(await graph.getByText(label,{exact:true}).isVisible());
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    // The discrete model contains the adjacent square counts but no arrangement for 72.
    const counts = dots.map(([,y]) => Math.round(y));
    assert.ok(counts.includes(64) && counts.includes(81) && !counts.includes(72));
    const progress = () => page.evaluate(() => [tileSeries.solved.size, setProgress.textContent]);
    const afterFirst = await progress();
    assert.equal(await choice.inputValue(),'');
    for (const answer of ['yes','no']) {
      await choice.selectOption(answer);
      assert.equal(await verdict.innerText(),answer==='yes'?'':'Atbilde mainīta. Pārbaudi vēlreiz.');
      await check.click();
      const message = await verdict.innerText();
      if (answer === 'yes') {
        assert.match(message,/^Nepareizi/);
        assert.equal(message.includes('Pamēģini arī ar 9.'), mode === 'Risini pats');
      } else if (mode === 'Risini pats') {
        assert.match(message,/^Pareizi!.*64.*81.*tieši 72 plāksnes šādi izvietot nevar/);
      } else {
        assert.equal(message,'Pareizi!');
      }
      assert.equal(await side.inputValue(),'0,5');
      assert.equal(await feedback.innerText(),'Pareizi!');
      assert.ok(await feedback.isVisible());
      assert.deepEqual(await progress(),afterFirst);
      await save.click();
      await page.waitForSelector('#session-options[data-state=saved]');
    }
    if (mode === 'Risini pats' && width === 375 && process.env.TILE_PRACTICE_SCREENSHOT) {
      await verdict.evaluate(el => el.scrollIntoView({block:'end'}));
      await page.screenshot({path:process.env.TILE_PRACTICE_SCREENSHOT});
    }
    await submit('0.5');
    assert.equal(await feedback.innerText(),'Pareizi!');
    await page.reload();
    await page.locator('#notebook summary').first().click();
    const cards = page.locator('#work-list article');
    await cards.nth(3).waitFor();
    assert.equal(await cards.count(),4);
    assert.match(await cards.first().innerText(),/Pareizi![\s\S]*Atbilde: 0,5/);
    assert.match(await cards.first().innerText(),/Tieši 72 plāksnes\? Nē — pareizi/);
    assert.match(await cards.last().innerText(),/Nepareizi[\s\S]*Atbilde: 0,25/);
    await page.locator('#work-filter').selectOption('errors');
    assert.equal(await cards.count(),2);
    assert.match(await cards.first().innerText(),/Tieši 72 plāksnes\? Jā — nepareizi/);
    await cards.last().getByRole('button',{name:'Atvērt mēģinājumu'}).click();
    await page.click('#save-discard'); // Leave the unsaved decimal-point version.
    assert.equal(await side.inputValue(),'0,25');
    assert.match(await feedback.innerText(),/^Nepareizi/);
    assert.deepEqual(errors,[]);
  });
}

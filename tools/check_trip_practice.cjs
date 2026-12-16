const assert = require('node:assert/strict');
const path = require('node:path');
const {test} = require('node:test');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

const url = pathToFileURL(path.resolve(__dirname, '../index.html'));
url.searchParams.set('analytics','off');

const readStoryGraph = require('./read_story_graph.cjs');

async function checkTripGraph(graph) {
  const measured = await readStoryGraph(graph);
  assert.equal(await graph.locator('#trip-points path, #trip-points polyline').count(),0);
  assert.deepEqual(await graph.locator('.example-point-label').allTextContents(),['(20; 10)']);
  assert.ok(measured.fits);
  assert.equal(measured.dots.length,24);
  for (const [i,[x,y]] of measured.dots.entries()) {
    assert.ok(Math.abs(x-(i+1))<1e-5 && Math.abs(y-(120/(i+1)+4))<1e-4);
  }
  for (const title of ['x · Skolēnu skaits','y · Cena vienam skolēnam (€)']) {
    assert.ok(await graph.getByText(title,{exact:true}).isVisible());
  }
}

for (const width of [375,1200]) {
  for (const mode of ['Risini pats','Tikai atbilde']) test(mode+' — trip group size at '+width+' px', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({viewport:{width,height:812},hasTouch:width===375});
    page.on('dialog',dialog=>{
      if (dialog.type()==='confirm' && dialog.message().startsWith('Šajā skatā')) return dialog.accept();
      return dialog.dismiss();
    });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(url.href);
    await page.locator('.family-picker button[value=rational]').click();
    await page.getByRole('button',{name:mode,exact:true}).click();
    await page.locator('#practice-type').selectOption('trip');
    const size = page.locator('#trip-size'), main = page.locator('#trip-feedback');
    const graph = page.locator('#trip-result figure svg'), limit = page.locator('#trip-limit');
    const bonus = page.locator('#trip-limit-feedback'), save = page.locator('#trip-save');
    const preview = page.locator('#trip-preview'), hint = page.locator('#trip-hint');
    if (mode === 'Risini pats') {
      // Studying the worked example or the graph must not submit an answer.
      assert.equal(await preview.evaluate(el=>el.open),false);
      await hint.locator(':scope > summary').press('Enter');
      assert.deepEqual(await hint.locator('.formula mfrac > *').allTextContents(),['120','x']);
      assert.doesNotMatch(await hint.textContent(),/11 €|vismaz/);
      await hint.getByText('Šī uzdevuma aprēķins',{exact:true}).click();
      assert.equal(await page.locator('#trip-worked-steps li').count(),4);
      assert.match(await hint.innerText(),/120 ÷ 6 = 20/);
      await preview.locator(':scope > summary').click();
      const count = preview.locator('#trip-count'), point = preview.locator('#trip-selection text');
      assert.equal(await preview.locator('[data-trip=target]').innerText(),'10 €');
      assert.equal(await point.textContent(),'(10; 16)');
      await count.press('ArrowRight');
      assert.equal(await point.textContent(),'(11; 14,91)');
      const dot = preview.locator('#trip-preview-points circle').nth(5);
      if (width===375) await dot.tap();
      else await dot.click();
      assert.equal(await count.inputValue(),'15');
      assert.equal(await point.textContent(),'(15; 12)');
      await preview.locator('#trip-show-solution').click();
      assert.equal(await point.textContent(),'(20; 10)');
      assert.match(await preview.locator('#trip-price').innerText(),/120 ÷ 20 \+ 4 = 10,00 €/);
      await preview.locator('#trip-full').check();
      assert.equal(await preview.locator('#trip-preview-points circle').count(),30);
      await count.press('Home');
      assert.equal(await point.textContent(),'(1; 124)');
      await preview.locator('#trip-full').uncheck();
      assert.equal(await count.inputValue(),'10');
      assert.equal(await size.inputValue(),'');
      assert.equal(await main.innerText(),'');
      assert.ok(await save.isDisabled());
      assert.ok(await limit.isHidden());
    } else {
      assert.ok(await hint.isHidden() && await preview.isHidden());
    }
    await size.fill('12');
    await size.press('Enter');
    assert.match(await main.innerText(),/^Nepareizi/);
    if (mode === 'Risini pats') assert.match(await main.innerText(),/No katra skolēna 10 € vispirms samaksā par biļeti. Cik paliek autobusam\?/);
    if (mode === 'Risini pats') {
      await preview.locator('#trip-show-solution').click();
      assert.equal(await size.inputValue(),'12');
      assert.match(await main.innerText(),/^Nepareizi/);
    }
    assert.ok(await graph.isHidden());
    await save.click();
    await page.waitForSelector('#session-options[data-state=saved]');
    await size.fill('20');
    await size.press('Enter');
    assert.equal(await main.innerText(),'Pareizi!');
    assert.equal(await page.locator('#trip-steps').isVisible(),mode === 'Risini pats');
    assert.ok(await graph.isVisible());
    await checkTripGraph(graph);
    assert.match(await page.locator('#trip-bonus-title').innerText(),/11 €/);
    assert.equal(await page.locator('#trip-limit-help').isVisible(),mode==='Risini pats');
    assert.match(await page.locator('#trip-reading').innerText(),/20 skolēni, katram jāmaksā 10 €/);
    if (mode === 'Risini pats' && width === 375 && process.env.TRIP_PRACTICE_SCREENSHOT) {
      await main.evaluate(el => el.scrollIntoView({block:'start'}));
      await page.screenshot({path:process.env.TRIP_PRACTICE_SCREENSHOT});
    }
    await limit.fill('17');
    await limit.press('Enter');
    assert.match(await bonus.innerText(),/^Nepareizi/);
    await limit.fill('18');
    assert.equal(await main.innerText(),'Pareizi!');
    assert.equal(await size.inputValue(),'20');
    assert.ok(await graph.isVisible());
    await limit.press('Enter');
    assert.match(await bonus.innerText(),/^Pareizi!/);
    if (mode === 'Risini pats') assert.match(await bonus.innerText(),/120\/17 \+ 4 ≈ 11,06 €.*120\/18 \+ 4 ≈ 10,67 €/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    await save.click();
    await page.waitForSelector('#session-options[data-state=saved]');
    await page.reload();
    await page.locator('#notebook summary').first().click();
    const cards = page.locator('#work-list article');
    await cards.nth(1).waitFor();
    assert.equal(await cards.count(),2);
    assert.match(await cards.first().innerText(),/Pareizi![\s\S]*Atbilde: 20 · Mazākā grupa: 18 · Pareizi!/);
    assert.match(await cards.last().innerText(),/Nepareizi[\s\S]*Atbilde: 12/);
    await page.locator('#work-filter').selectOption('errors');
    assert.equal(await cards.count(),1);
    await cards.getByRole('button',{name:'Atvērt mēģinājumu'}).click();
    assert.equal(await size.inputValue(),'12');
    assert.match(await main.innerText(),/^Nepareizi/);
    assert.deepEqual(errors,[]);
  });
}

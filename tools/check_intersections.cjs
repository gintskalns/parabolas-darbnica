const assert = require('node:assert/strict');
const path = require('node:path');
const { test } = require('node:test');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('Hyperbola and line: explore, predict, check and retry', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const width of [375, 1200]) {
    const page = await browser.newPage({viewport:{width,height:700}});
    await page.goto(pathToFileURL(path.resolve(__dirname,'..','index.html')).href+'?analytics=off');
    await page.locator('#show-explorer').click();
    await page.getByRole('button',{name:'Hiperbola',exact:true}).click();
    const card = page.locator('#intersection-card');
    const summary = card.locator('summary').first();
    await summary.click();
    const result = card.locator('#intersection-result');
    for (const [b, d, points] of [[3,-7,[]],[4,0,['(2; 2)']],[5,9,['(1; 4)','(4; 1)']]]) {
      if (b>3) await card.locator('input[type=range]').press('ArrowRight');
      await result.waitFor({state:'visible'});
      assert.ok((await result.innerText()).includes('D = '+String(d).replace('-','−')));
      assert.deepEqual(await card.locator('#intersection-points text').allTextContents(),points);
      const path = await card.locator('#intersection-curve').getAttribute('d');
      assert.equal(path.split('M').length-1,2);
    }
    await page.locator('#show-practice').click();
    await summary.click();
    const answer = card.locator('#intersection-answer');
    const guess = card.locator('select');
    const submit = card.getByRole('button',{name:'Pārbaudīt ar aprēķinu'});
    assert.equal(await answer.isVisible(),false);
    await guess.selectOption('0');
    await submit.click();
    assert.match(await result.innerText(),/Pārbaudi diskriminanta zīmi/);
    await guess.selectOption('2');
    assert.equal(await answer.isVisible(),false);
    await submit.click();
    assert.match(await result.innerText(),/Pareizi!/);
    assert.equal(await card.locator('ol').isVisible(),true);
    for (const count of [0,1]) {
      await card.getByRole('button',{name:'Nākamais piemērs'}).click();
      assert.equal(await guess.inputValue(),'');
      assert.equal(await answer.isVisible(),false);
      await guess.selectOption(String(count));
      await submit.click();
      assert.match(await result.innerText(),/Pareizi!/);
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await page.close();
  }
});

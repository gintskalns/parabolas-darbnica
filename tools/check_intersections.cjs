const assert = require('node:assert/strict');
const path = require('node:path');
const { test } = require('node:test');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

async function checkTwoPointReading(card) {
  const orderedPoints = '(1; 4) un (4; 1).';
  const result = await card.locator('#intersection-result').innerText();
  assert.ok(result.endsWith('D = 9. Divi krustpunkti ' + orderedPoints), result);
  const step = card.locator('#intersection-steps li').last();
  assert.ok(await step.isVisible());
  const text = await step.innerText();
  assert.match(text, /^D > 0 dod divas saknes/);
  assert.ok(text.includes('tātad x = 1 vai 4.'), text);
  assert.ok(text.endsWith('iegūstam punktus ' + orderedPoints), text);
}

test('Hyperbola and line: explore, predict, check and retry', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const width of [375, 1200]) {
    const page = await browser.newPage({viewport:{width,height:700},isMobile:width===375,hasTouch:width===375});
    let accept = true;
    page.on('dialog',d=>accept && d.message().startsWith('Šajā skatā')?d.accept():d.dismiss());
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(pathToFileURL(path.resolve(__dirname,'..','index.html')).href+'?analytics=off');
    await page.locator('#show-explorer').click();
    await page.getByRole('button',{name:'Hiperbola',exact:true}).click();
    const card = page.locator('#intersection-card');
    const summary = card.locator('summary').first();
    await summary.click();
    const result = card.locator('#intersection-result');
    const slider = card.locator('#intersection-slider');
    for (const [b, d, points] of [[3,-7,[]],[4,0,['(2; 2)']],[5,9,['(1; 4)','(4; 1)']]]) {
      if (b>3) await slider.press('ArrowRight');
      await result.waitFor({state:'visible'});
      assert.ok((await result.innerText()).includes('D = '+String(d).replace('-','−')));
      assert.deepEqual(await card.locator('#intersection-points text').allTextContents(),points);
      const path = await card.locator('#intersection-curve').getAttribute('d');
      assert.equal(path.split('M').length-1,2);
    }
    await card.locator('#intersection-steps summary').click();
    await checkTwoPointReading(card);
    // Both lessons call their parameter b. A change in one must leave the other drawing intact.
    const line = card.locator('#intersection-line');
    const lineAtFive = await line.getAttribute('d');
    const determinant = page.locator('#determinant-lesson');
    const detSlider = determinant.locator('#det-slider');
    await page.locator('#open-determinant').click();
    assert.equal(await detSlider.inputValue(), '1');
    for (let i=0; i<10; i++) await detSlider.press('ArrowRight');
    assert.equal(await detSlider.inputValue(), '2');
    assert.ok(await determinant.locator('#det-hole').isVisible());
    assert.match(await determinant.locator('#det-reading').innerText(), /izņemts punkts \(−1; 2\)/);
    const straightLine = await determinant.locator('#det-curves path').getAttribute('d');
    await determinant.getByRole('button',{name:'Atgriezties pie savas formulas'}).click();
    assert.equal(await slider.inputValue(), '5');
    assert.equal(await line.getAttribute('d'), lineAtFive);
    await slider.press('ArrowLeft');
    assert.deepEqual(await card.locator('#intersection-points text').allTextContents(), ['(2; 2)']);
    assert.notEqual(await line.getAttribute('d'), lineAtFive);
    await page.locator('#open-determinant').click();
    assert.equal(await detSlider.inputValue(), '2');
    assert.equal(await determinant.locator('#det-curves path').getAttribute('d'), straightLine);
    assert.ok(await determinant.locator('#det-hole').isVisible());
    await determinant.getByRole('button',{name:'Atgriezties pie savas formulas'}).click();
    await page.locator('#show-practice').click();
    await summary.click();
    const answer = card.locator('#intersection-answer');
    const guess = card.locator('select');
    const submit = card.getByRole('button',{name:'Pārbaudīt ar aprēķinu'});
    assert.equal(await answer.isVisible(),false);
    await submit.click();
    assert.equal(await answer.isVisible(),false);
    await guess.selectOption('0');
    accept=false;
    await submit.click();
    assert.ok(await answer.isHidden());
    const message = await result.innerText();
    assert.match(message,/Pārbaudi diskriminanta zīmi/);
    accept=true;
    const preview=card.locator('.lesson-guide button');
    await preview.click();
    assert.ok(await answer.isVisible());
    await preview.click();
    assert.ok(await answer.isHidden());
    assert.equal(await result.innerText(),message);
    assert.equal(await guess.inputValue(),'0');
    await submit.click();
    assert.match(await result.innerText(),/Pārbaudi diskriminanta zīmi/);
    assert.ok(await answer.locator('svg').isVisible());
    assert.deepEqual(await answer.locator('#intersection-points text').allTextContents(), ['(1; 4)','(4; 1)']);
    assert.ok(await card.locator('#intersection-steps ol').isVisible());
    await checkTwoPointReading(card);
    await guess.selectOption('2');
    assert.equal(await answer.isVisible(),false);
    await submit.click();
    assert.match(await result.innerText(),/Pareizi!/);
    assert.equal(await card.locator('#intersection-steps ol').isVisible(),true);
    for (const count of [0,1]) {
      await card.getByRole('button',{name:'Nākamais piemērs'}).click();
      assert.equal(await guess.inputValue(),'');
      assert.equal(await answer.isVisible(),false);
      await guess.selectOption(String(count));
      await submit.click();
      assert.match(await result.innerText(),/Pareizi!/);
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    assert.deepEqual(errors, []);
    await page.close();
  }
});

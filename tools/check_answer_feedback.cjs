const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {workshopBrowser} = require('./workshop_browser.cjs');
// Use the same Chromium process for the wider edit and retry matrix.
require('./answer_edit_cases.cjs');

const workshop = new URL(process.env.WORKSHOP_URL || pathToFileURL(path.resolve(__dirname, '../index.html')));
workshop.searchParams.set('analytics','off');
const retry = 'Nepareizi. Vari mēģināt vēlreiz.';

async function verify(panel, state, firstLine) {
  assert.ok(await panel.isVisible());
  assert.equal(await panel.getAttribute('data-state'), state);
  const text = await panel.innerText();
  assert.ok(text.startsWith(firstLine), text);
  const metrics = await panel.evaluate(el => {
    const box = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    const rgb = color => color.match(/\d+/g).slice(0,3).map(Number);
    const luminance = channels => channels.reduce((sum,c,i) => {
      const n = c / 255;
      return sum + [0.2126,0.7152,0.0722][i] * (n <= .04045 ? n / 12.92 : ((n+.055)/1.055)**2.4);
    },0);
    const foreground = rgb(style.color), background = rgb(style.backgroundColor);
    const [low,high] = [foreground,background].map(luminance).sort((a,b)=>a-b);
    return {foreground,background,contrast:(high+.05)/(low+.05),
      fits:box.left >= 0 && box.right <= innerWidth+1 && el.scrollWidth <= el.clientWidth+1,
      announced:!!el.closest('[role="status"]')};
  });
  assert.ok(metrics.announced && metrics.fits && metrics.contrast >= 4.5,JSON.stringify(metrics));
  if (state !== 'input') {
    // The background stays red or green in both themes, independently of text color.
    const [red,green] = metrics.background;
    assert.ok(state==='correct' ? green>red : red>green,JSON.stringify(metrics));
  }
}

for (const width of [375,1200]) for (const colorScheme of ['light','dark']) {
  test('Polynomial feedback '+width+' px '+colorScheme, async t => {
    const browser = await workshopBrowser();
    const page = await browser.newPage({viewport:{width,height:812},colorScheme});
    t.after(() => page.close());
    await page.goto(workshop.href);
    await page.locator('.family-picker [value="polynomial"]').click();
    await page.locator('#show-practice').click();
    const answer = page.locator('#poly-answer'), button = page.locator('#poly-value-form button');
    const panel = page.locator('#poly-feedback'), progress = page.locator('#set-progress');
    await button.click();
    await verify(panel,'input','Ievadi skaitlisku atbildi.');
    await answer.fill('10'); await button.click();
    await verify(panel,'incorrect',retry+'\nIevieto −2 abās x vietās');
    assert.equal(await progress.innerText(),'Atrisināti 0 no 4');
    await answer.fill('−6'); await button.click();
    await verify(panel,'correct','Pareizi!');
    assert.equal(await panel.innerText(),'Pareizi!');
    assert.equal(await page.locator('#poly-points text').textContent(),'(−2; −6)');
    await button.click();
    assert.equal(await progress.innerText(),'Atrisināti 1 no 4');
    await page.locator('#show-answer-only').click();
    await answer.fill('10'); await button.click();
    assert.equal(await panel.innerText(),retry);
    await answer.fill('−6'); await button.click();
    await verify(panel,'correct','Pareizi!');
    await page.locator('#show-practice').click();
    await page.locator('#poly-choice').selectOption({index:1});
    assert.equal(await panel.textContent(),'');
  });

  test('Guided exercises and matrix feedback '+width+' px '+colorScheme, async t => {
    const browser = await workshopBrowser();
    const page = await browser.newPage({viewport:{width,height:812},colorScheme});
    t.after(() => page.close());
    await page.goto(workshop.href);
    const fill = (id,value)=>page.locator(id).fill(value);
    const click = id=>page.locator(id).click();
    const check = async (button,panel,state) => {
      await click(button);
      await verify(page.locator(panel),state,state==='correct'?'Pareizi!':retry);
    };
    const grade = state => check('#practice-check','#practice-feedback',state);
    async function checkBothModes(field, wrong, right) {
      for (const mode of ['#show-practice','#show-answer-only']) {
        await click(mode);
        await field.fill(wrong); await grade('incorrect');
        await field.fill(right); await grade('correct');
      }
      await click('#show-practice');
    }
    await checkBothModes(page.locator('#practice-answer'),'1; 4','1; 2');
    await click('#discriminant-practice > summary');
    await fill('#student-discriminant','5'); await click('input[name=rootCount][value="2"]');
    await check('#discriminant-form button','#discriminant-feedback','incorrect');
    await fill('#student-discriminant','1');
    await check('#discriminant-form button','#discriminant-feedback','correct');

    await click('#vertex-practice > summary');
    await fill('#vertex-practice-x','1,5'); await fill('#vertex-practice-y','0');
    await check('#vertex-practice-form button','#vertex-practice-feedback','incorrect');
    await fill('#vertex-practice-y','−0,25');
    await check('#vertex-practice-form button','#vertex-practice-feedback','correct');

    const type = page.locator('#practice-type');
    await type.selectOption('symmetry');
    const signs = page.locator('#sign-intervals select');
    for (const [i,sign] of ['+','−','+'].entries()) await signs.nth(i).selectOption(sign);
    await checkBothModes(page.locator('#practice-answer'),'3','1,5');

    await click('.family-picker [value="hyperbola"]'); await click('#show-practice'); await type.selectOption('point');
    await checkBothModes(page.locator('#practice-answer'),'6','−6');

    await click('.family-picker [value="rational"]'); await click('#show-practice'); await type.selectOption('domain');
    await fill('#practice-answer','−2; 2');
    await checkBothModes(page.locator('#excluded-answer'),'1','0');
    await type.selectOption('powers');
    const fields = page.locator('#power-table input');
    for (const [i,v] of ['2','2','1','1'].entries()) await fields.nth(i).fill(v);
    await checkBothModes(fields.nth(2),'1','-1');

    await page.goto(new URL('matricu-darbnica/index.html?analytics=off',workshop).href);
    const cells = page.locator('.cell-input'), panel = page.locator('#feedback');
    const submit = page.getByRole('button',{name:'Pārbaudīt',exact:true});
    await submit.click(); await verify(panel,'input','Ievadi veselus skaitļus');
    for (const [i,v] of ['−4','7','6','5'].entries()) await cells.nth(i).fill(v);
    await submit.click(); await verify(panel,'incorrect',retry);
    assert.match(await panel.innerText(),/Pareizi: 3 no 4/);
    assert.match(await panel.locator('li').innerText(),/c₂₂/);
    await cells.nth(3).fill('3');
    assert.equal(await panel.innerText(),'Atbilde mainīta. Pārbaudi vēlreiz.');
    assert.deepEqual(await cells.evaluateAll(list=>list.map(c=>c.dataset.state)),['right','right','right',undefined]);
    assert.equal(await cells.nth(3).getAttribute('aria-invalid'),null);
    assert.equal(await cells.nth(3).getAttribute('aria-describedby'),null);
    await submit.click(); await verify(panel,'correct','Pareizi!');
    await page.getByRole('button',{name:'Sākt no jauna'}).click();
    assert.equal(await panel.textContent(),'');
  });
}

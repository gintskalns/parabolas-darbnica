const assert = require('node:assert/strict');
const path = require('node:path');
const {test} = require('node:test');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const {openExerciseMenu} = require('./exercise_menu.cjs');

for (const width of [375,1200]) test('Find the second printer time at '+width+' px', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width,height:812},hasTouch:width===375});
  page.on('dialog',dialog=>{
    if (dialog.type()==='confirm' && dialog.message().startsWith('Šajā skatā')) return dialog.accept();
    return dialog.dismiss();
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request',req=>{ if (/^https?:/.test(req.url())) errors.push(req.url()); });
  page.setDefaultTimeout(5000);
  const url = pathToFileURL(path.resolve(__dirname, '../index.html'));
  url.searchParams.set('analytics','off');
  await page.goto(url.href);
  await page.locator('.family-picker button[value=rational]').click();
  await page.getByRole('button',{name:'Risini pats',exact:true}).click();
  await page.locator('#practice-type').selectOption('printer');
  const hours = page.locator('#printer-hours'), feedback = page.locator('#printer-feedback');
  const graph = page.locator('#printer-result svg'), limit = page.locator('#printer-limit');
  const save = page.locator('#printer-save');
  // Both explanations are available before checking an answer.
  const help = page.locator('#printer-help'), preview = page.locator('#printer-preview');
  const slider = preview.locator('#printer-count'), point = preview.locator('#printer-selection text');
  const reveal = preview.locator('#printer-show-solution');
  const open = async id=>{
    const summary = page.locator('#printer-'+id+' > summary');
    if (width===375) await summary.tap();
    else await summary.press('Enter');
  };
  const fractions = id=>page.locator('#printer-'+id+' mfrac').evaluateAll(nodes=>
    nodes.map(n=>[...n.children].map(c=>c.textContent).join('/')));
  assert.ok(await preview.locator('svg').isHidden());
  await open('hint');
  assert.deepEqual(await fractions('equation'),['1/6','1/x','1/4']);
  await open('worked');
  assert.equal(await help.locator('#printer-worked li:visible').count(),5);
  assert.deepEqual(await fractions('difference'),['1/x','1/4','1/6']);
  assert.deepEqual(await fractions('rate'),['1/x','3/12','2/12','1/12']);
  assert.deepEqual(await fractions('check-rate'),['4/6','4/12']);
  await open('preview');
  await open('graph-formula');
  assert.deepEqual(await fractions('graph-time'),['6x/x + 6']);
  assert.equal(await point.textContent(),'(6; 3)');
  await slider.press('ArrowRight');
  assert.equal(await point.textContent(),'(6,5; 3,12)');
  const svg = preview.locator('svg');
  const pos = await svg.evaluate(el=>{
    const bounds=el.getBoundingClientRect();
    // Click the 5 hour tick's column using its rendered position.
    const tick=el.querySelector('[data-axis="x"][data-value="5"]').getBoundingClientRect();
    return {x:tick.left+tick.width/2-bounds.left,y:bounds.height/2};
  });
  if (width===375) await svg.tap({position:pos});
  else await svg.click({position:pos});
  assert.equal(await slider.inputValue(),'5');
  await reveal.click();
  assert.equal(await point.textContent(),'(12; 4)');
  assert.equal(await preview.locator('#printer-selection circle').getAttribute('cy'),
    await preview.locator('#printer-preview-grid line[stroke-dasharray]').getAttribute('y1'));
  assert.equal(await hours.inputValue(),'');
  assert.equal(await feedback.innerText(),'');
  assert.ok(await save.isDisabled() && await limit.isHidden());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await hours.fill('2');
  await hours.press('Enter');
  assert.match(await feedback.innerText(), /Nepareizi.*\nJa otrais printeris viens pats pabeigtu darbu 2 stundās/);
  assert.ok(await graph.isHidden());
  await reveal.click();
  assert.equal(await point.textContent(),'(6; 3)');
  assert.equal(await hours.inputValue(),'2');
  assert.match(await feedback.innerText(),/^Nepareizi/);
  await save.click();
  await page.waitForSelector('#session-options[data-state=saved]');
  await hours.fill('12');
  await hours.press('Enter');
  assert.equal(await feedback.innerText(),'Pareizi!');
  assert.match(await page.locator('#printer-steps').innerText(),/1\/4 − 1\/6 = 1\/12/);
  assert.ok(await graph.isVisible());
  assert.equal(await graph.locator('.example-point-label').textContent(),'(12; 4)');
  // Measure the point against the labelled ticks, independently of the model's plot functions.
  const geometry = await graph.evaluate(svg => {
    const circle = svg.querySelector('#printer-marks circle:not(.open-endpoint)');
    function read(axis, position) {
      const ticks = svg.querySelectorAll('[data-axis="'+axis+'"]');
      const first = ticks[0], last = ticks[ticks.length-1];
      const px = node => Number(node.getAttribute(axis)) - (axis === 'y' ? 5 : 0);
      return +first.dataset.value + (position-px(first))*(last.dataset.value-first.dataset.value)/(px(last)-px(first));
    }
    const label = svg.querySelector('.example-point-label').getBoundingClientRect();
    const box = svg.getBoundingClientRect();
    return {x:read('x',circle.cx.baseVal.value),y:read('y',circle.cy.baseVal.value),
      fits:label.left>=box.left && label.right<=box.right && label.top>=box.top && label.bottom<=box.bottom &&
        document.documentElement.scrollWidth<=innerWidth};
  });
  assert.ok(Math.abs(geometry.x-12)<1e-6 && Math.abs(geometry.y-4)<1e-6 && geometry.fits);
  if (width === 375 && process.env.PRINTER_PRACTICE_SCREENSHOT) {
    await feedback.evaluate(el => el.scrollIntoView({block:'start'}));
    await page.screenshot({path:process.env.PRINTER_PRACTICE_SCREENSHOT});
  }
  await limit.selectOption('no');
  const checkLimit = page.getByRole('button',{name:'Pārbaudīt papildatbildi'});
  await checkLimit.click();
  assert.match(await page.locator('#printer-limit-feedback').innerText(),/Pareizi!.*horizontāla asimptota/);
  await save.click();
  await page.waitForSelector('#session-options[data-state=saved]');
  await page.reload();
  await page.locator('#notebook summary').first().click();
  const cards = page.locator('#work-list article');
  await cards.nth(1).waitFor(); // The notebook renders on its native toggle event.
  assert.equal(await cards.count(),2);
  assert.match(await cards.first().innerText(),/Pareizi![\s\S]*Atbilde: 12/);
  assert.match(await cards.last().innerText(),/Nepareizi[\s\S]*Atbilde: 2/);
  await page.locator('#work-filter').selectOption('errors');
  assert.equal(await cards.count(),1);
  await cards.getByRole('button',{name:'Atvērt mēģinājumu'}).click();
  assert.equal(await hours.inputValue(),'2');
  await openExerciseMenu(page);
  await page.getByRole('button',{name:'Tikai atbilde',exact:true}).click();
  assert.ok(await help.isHidden());
  await hours.press('Enter');
  assert.equal(await feedback.innerText(),'Nepareizi. Vari mēģināt vēlreiz.');
  await hours.fill('12');
  await hours.press('Enter');
  assert.equal(await feedback.innerText(),'Pareizi!');
  assert.ok(await page.locator('#printer-steps').isHidden());
  await limit.selectOption('yes');
  await checkLimit.click();
  assert.match(await page.locator('#printer-limit-feedback').innerText(),/^Nepareizi/);
  await limit.selectOption('no');
  await checkLimit.click();
  assert.equal(await page.locator('#printer-limit-feedback').innerText(),'Pareizi!');
  assert.deepEqual(errors,[]);
});

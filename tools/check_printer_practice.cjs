const assert = require('node:assert/strict');
const path = require('node:path');
const {test} = require('node:test');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

for (const width of [375,1200]) test('Find the second printer time at '+width+' px', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width,height:812}});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const url = pathToFileURL(path.resolve(__dirname, '../index.html'));
  url.searchParams.set('analytics','off');
  await page.goto(url.href);
  await page.locator('.family-picker button[value=rational]').click();
  await page.getByRole('button',{name:'Risini pats',exact:true}).click();
  await page.locator('#practice-type').selectOption('printer');
  const hours = page.locator('#printer-hours'), feedback = page.locator('#printer-feedback');
  const graph = page.locator('#printer-result svg'), limit = page.locator('#printer-limit');
  const save = page.locator('#printer-save');
  await hours.fill('2');
  await hours.press('Enter');
  assert.match(await feedback.innerText(), /Nepareizi.*\nJa otrais printeris viens pats pabeigtu darbu 2 stundās/);
  assert.ok(await graph.isHidden());
  await save.click();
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
  await page.getByRole('button',{name:'Tikai atbilde',exact:true}).click();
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

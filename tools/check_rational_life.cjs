const assert = require('node:assert/strict');
const path = require('node:path');
const {test} = require('node:test');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

const url = pathToFileURL(path.resolve(__dirname, '..', 'index.html'));
url.searchParams.set('analytics', 'off');

// Read back rendered circle centres in data units, using the axis ticks as a ruler.
async function inspectGraph(figure) {
  return figure.locator('svg').evaluate(svg => {
    function fromPixels(axis, position) {
      const ticks = svg.querySelectorAll('[data-axis="'+axis+'"]');
      const [a,b] = [ticks[0],ticks[ticks.length-1]];
      const pixel = t => Number(t.getAttribute(axis)) - (axis === 'y' ? 5 : 0);
      return +a.dataset.value + (position-pixel(a))*(b.dataset.value-a.dataset.value)/(pixel(b)-pixel(a));
    }
    const bounds = svg.getBoundingClientRect();
    const labels = [...svg.querySelectorAll('text')];
    const inside = labels.every(node => {
      const rect = node.getBoundingClientRect();
      return rect.left >= bounds.left && rect.right <= bounds.right &&
        rect.top >= bounds.top && rect.bottom <= bounds.bottom;
    });
    const dots = [...svg.querySelectorAll('circle:not(.open-endpoint)')].map(dot => [
      fromPixels('x',Number(dot.getAttribute('cx'))), fromPixels('y',Number(dot.getAttribute('cy')))
    ]);
    const curve = svg.querySelector('#rational-life-points path');
    const samples = [];
    if (curve) {
      const length = curve.getTotalLength();
      for (let i=0; i<=Math.ceil(length); i++) {
        const p = curve.getPointAtLength(Math.min(i,length));
        samples.push([fromPixels('x',p.x),fromPixels('y',p.y)]);
      }
    }
    return {dots, samples, inside, labels:labels.map(n=>n.textContent)};
  });
}

for (const width of [375,1200]) test('Predict and compare rational models at '+width+' px', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width,height:812}});
  page.on('dialog',d=>d.message().startsWith('Šajā skatā')?d.accept():d.dismiss());
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url.href);
  await page.locator('.family-picker button[value=rational]').click();
  await page.locator('#show-explorer').click();
  const formula = page.locator('#student-formula');
  await formula.fill('x-4/x');
  await formula.press('Enter');
  await page.locator('#zoom-in').click();
  await page.locator('#pan-right').click();
  await page.locator('#show-grid').uncheck();
  async function studentView() {
    return [await formula.inputValue(), await page.locator('#current-formula').innerText(),
      await page.locator('#power-sum-curve').getAttribute('d'),
      await page.locator('#graph').getAttribute('data-bounds'), await page.locator('#show-grid').isChecked()];
  }
  const before = await studentView();
  assert.ok(before[2]?.length > 0);
  const card = page.locator('#rational-life');
  const figure = card.locator('figure');
  await card.locator(':scope > summary').click();
  const prediction = card.getByLabel('Mans paredzējums');
  for (const [story, answer, equation, axes, marked] of [
    ['Klases ekskursija','Jā','y = 120/x + 4',['Skolēnu skaits','Cena vienam skolēnam (€)'],['(10; 16)','(20; 10)']],
    ['Bruģa plāksnes','Četras reizes','y = (6/x)² = 36/x²',['Plāksnes mala (m)','Plākšņu skaits'],['(0,5; 144)','(1; 36)']]
  ]) {
    await card.getByRole('combobox',{name:'Piemērs',exact:true}).selectOption({label:story});
    assert.equal(await prediction.inputValue(),'');
    assert.equal(await figure.isVisible(),false);
    assert.ok(await page.locator('#graph-figure').isVisible());
    await card.getByRole('button',{name:'Pārbaudīt paredzējumu'}).click();
    assert.equal(await figure.isVisible(),false);
    await prediction.selectOption(answer);
    await card.getByRole('button',{name:'Pārbaudīt paredzējumu'}).click();
    assert.ok(await figure.isVisible());
    assert.equal(await figure.locator('.graph-equation').innerText(),equation);
    assert.equal(await page.locator('#graph-figure').isVisible(),false);
    const {dots,inside,labels,samples} = await inspectGraph(figure);
    assert.equal(samples.length,0);
    assert.ok(inside,'All graph labels must fit');
    for (const label of ['x · '+axes[0],'y · '+axes[1],...marked]) assert.ok(labels.includes(label),label);
    const trip = story === 'Klases ekskursija';
    assert.equal(dots.length,trip ? 24 : 10);
    for (const [x,y] of dots) {
      const count = trip ? x : 6/x;
      assert.ok(count > 0 && Math.abs(count-Math.round(count)) < 1e-5);
      assert.ok(Math.abs(y-(trip ? 120/x+4 : 36/x**2)) < 1e-4);
    }
    assert.equal(await card.getByRole('status').innerText(),trip ? 'Paredzējums nesakrīt ar aprēķinu.' : 'Pareizi!');
    const explanation = await figure.locator('figcaption').innerText();
    for (const expected of trip ? ['12 + 4 = 16','6 + 4 = 10','Puse no 16 € ir 8 €'] :
      ['12 × 12 = 144','6 × 6 = 36','četras reizes mazāk']) assert.ok(explanation.includes(expected));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    if (width === 375 && !trip && process.env.RATIONAL_LIFE_SCREENSHOT) {
      await card.evaluate(element => element.scrollIntoView({block:'start'}));
      await page.screenshot({path:process.env.RATIONAL_LIFE_SCREENSHOT});
    }
  }
  await card.getByRole('combobox',{name:'Piemērs',exact:true}).selectOption({label:'Divi printeri'});
  assert.equal(await prediction.inputValue(),'');
  assert.deepEqual(await prediction.locator('option').allTextContents(),['Izvēlies atbildi','2 h','4,5 h','9 h']);
  const check = card.getByRole('button',{name:'Pārbaudīt paredzējumu'});
  await prediction.selectOption('4,5 h');
  await check.click();
  const verdict = card.getByRole('status');
  assert.match(await verdict.innerText(), /4,5 h ir abu laiku vidējais.*Ātrākais printeris viens pats pabeidz 3 stundās/);
  assert.ok(await figure.isHidden());
  assert.ok(await page.locator('#graph-figure').isVisible());
  await prediction.selectOption('2 h');
  await check.click();
  assert.equal(await verdict.innerText(),'Pareizi!');
  assert.equal(await figure.locator('.graph-equation').innerText(),'y = 1/(1/6 + 1/x) = 6x/(x + 6)');
  assert.match(await figure.locator('ol').innerText(),/1\/6 \+ 1\/3 = 1\/2/);
  assert.match(await figure.locator('.reading').innerText(),/6 stundu darbu sadala uz pusēm un pabeidz 3 stundās/);
  const printer = await inspectGraph(figure);
  for (const label of ['x · Otrā printera laiks vienatnē (h)','y · Abu printeru kopējais laiks (h)','(3; 2)','(6; 3)']) {
    assert.ok(printer.labels.includes(label), label);
  }
  assert.ok(printer.inside);
  assert.deepEqual(printer.dots.map(point => point.map(v=>Number(v.toFixed(5)))), [[3,2],[6,3]]);
  assert.ok(printer.samples.length > 200);
  assert.ok(printer.samples[0][0] < 0.1 && Math.abs(printer.samples.at(-1)[0]-12) < 0.001);
  for (const [x,y] of printer.samples) {
    assert.ok(x > 0 && Math.abs(y-6*x/(x+6)) < 0.001, 'Unexpected point on the printer curve: '+[x,y]);
  }
  assert.equal(await figure.locator('circle.open-endpoint').count(),1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
  if (width === 375 && process.env.PRINTER_SCREENSHOT) {
    await prediction.evaluate(el=>el.scrollIntoView({block:'start'}));
    await page.screenshot({path:process.env.PRINTER_SCREENSHOT});
  }
  await card.getByRole('button',{name:'Atgriezties pie savas formulas'}).click();
  assert.ok(await page.locator('#graph-figure').isVisible());
  assert.deepEqual(await studentView(), before);
  assert.deepEqual(errors,[]);
});

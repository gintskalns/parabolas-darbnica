const assert = require('node:assert/strict');
const path = require('node:path');
const {test} = require('node:test');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

const url = pathToFileURL(path.resolve(__dirname, '../index.html'));
url.searchParams.set('analytics','off');

async function checkTripGraph(graph) {
  const measured = await graph.evaluate(svg => {
    // Use the axis ticks as rulers instead of reusing the drawing functions.
    function value(axis,pixel) {
      const ticks = svg.querySelectorAll('[data-axis="'+axis+'"]');
      const first = ticks[0], last = ticks[ticks.length-1];
      const position = el => Number(el.getAttribute(axis)) - (axis === 'y' ? 5 : 0);
      return +first.dataset.value + (pixel-position(first)) *
        (last.dataset.value-first.dataset.value)/(position(last)-position(first));
    }
    const dots = [...svg.querySelectorAll('#trip-points circle')].map(dot =>
      [value('x',dot.cx.baseVal.value),value('y',dot.cy.baseVal.value)]);
    const bounds = svg.getBoundingClientRect();
    const fits = [...svg.querySelectorAll('text')].every(label => {
      const box = label.getBoundingClientRect();
      return box.left >= bounds.left && box.right <= bounds.right &&
        box.top >= bounds.top && box.bottom <= bounds.bottom;
    });
    return {dots,fits};
  });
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
    const page = await browser.newPage({viewport:{width,height:812}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(url.href);
    await page.locator('.family-picker button[value=rational]').click();
    await page.getByRole('button',{name:mode,exact:true}).click();
    await page.locator('#practice-type').selectOption('trip');
    const size = page.locator('#trip-size'), main = page.locator('#trip-feedback');
    const graph = page.locator('#trip-result svg'), limit = page.locator('#trip-limit');
    const bonus = page.locator('#trip-limit-feedback'), save = page.locator('#trip-save');
    await size.fill('12');
    await size.press('Enter');
    assert.match(await main.innerText(),/^Nepareizi/);
    if (mode === 'Risini pats') assert.match(await main.innerText(),/No katra skolēna 10 € vispirms samaksā par biļeti. Cik paliek autobusam\?/);
    assert.ok(await graph.isHidden());
    await save.click();
    await size.fill('20');
    await size.press('Enter');
    assert.equal(await main.innerText(),'Pareizi!');
    assert.equal(await page.locator('#trip-steps').isVisible(),mode === 'Risini pats');
    assert.ok(await graph.isVisible());
    await checkTripGraph(graph);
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

const assert = require('node:assert/strict');
const path = require('node:path');
const {test} = require('node:test');
const {chromium} = require('playwright');

// Measure the rendered SVG. Adjacent samples distinguish a crossing from a touch.
async function plottedHeights(curve, xs) {
  return curve.evaluate((line,xs) => {
    function scale(axis) {
      const ticks = [...line.ownerSVGElement.querySelectorAll('[data-axis="'+axis+'"]')];
      const [[a,p],[b,q]] = ticks.map(t => [+t.dataset.value,+t.getAttribute(axis) - (axis === 'y' ? 5 : 0)]);
      const unit = (q-p)/(b-a);
      return {unit, origin:p-a*unit};
    }
    const x = scale('x'), y = scale('y');
    return xs.map(at => {
      let lo = 0, hi = line.getTotalLength();
      for (let i=0; i<32; i++) {
        const mid = (lo+hi)/2;
        if (line.getPointAtLength(mid).x < x.origin+at*x.unit) lo = mid;
        else hi = mid;
      }
      return (line.getPointAtLength((lo+hi)/2).y-y.origin)/y.unit;
    });
  }, xs);
}

test('Predict how a cubic meets the axis and retain both checked attempts', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const width of [375,1200]) await t.test(width+' px', async t => {
    const page = await browser.newPage({viewport:{width,height:812}});
    t.after(() => page.close());
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const current = path.resolve(__dirname,'..','index.html');
    let html = process.env.POLY_BEHAVIOR_PRIOR_HTML || current;
    const url = 'http://workshop.test/?analytics=off';
    await page.route(url, route => route.fulfill({path:html, contentType:'text/html; charset=utf-8'}));
    await page.goto(url);
    const guided = page.locator('#show-practice'), short = page.locator('#show-answer-only');
    await page.locator('.family-picker button[value=polynomial]').click();
    await guided.click();
    const type = page.locator('#poly-type'), save = page.locator('#poly-save');
    const check = page.locator('#poly-value-form button'), feedback = page.locator('#poly-feedback');
    await type.selectOption('roots');
    const oldChoices = page.locator('#poly-root-choices input');
    for (const i of [0,1,2]) await oldChoices.nth(i).check();
    await check.click();
    await save.click();
    await page.waitForSelector('#session-options[data-state=saved]');
    html = current;
    await page.reload();
    assert.equal(await type.inputValue(),'roots');
    await type.selectOption('behavior');
    const groups = page.locator('#poly-predictions fieldset');
    const first = groups.nth(0).getByLabel('Šķērso asi');
    const second = groups.nth(1).getByLabel('Šķērso asi');
    const touch = groups.nth(1).getByLabel('Pieskaras asij un paliek tajā pašā pusē');
    const curve = page.locator('#poly-curve');
    for (const [slot,sign] of [[0,1],[1,-1]]) {
      if (slot) await page.locator('#poly-reflect').click();
      assert.equal(await page.locator('#poly-practice-formula').innerText(),
        sign > 0 ? 'f(x) = x³ − 3x + 2' : 'f(x) = −x³ + 3x − 2');
      assert.deepEqual(await groups.locator('legend').allTextContents(),['Pie saknes x = −2','Pie saknes x = 1']);
      assert.equal(await groups.locator('input:checked').count(),0);
      assert.ok(await curve.isHidden());
      // Hiding the answer must leave the return arrow available.
      assert.ok(await page.locator('#poly-practice .back-to-catalogue svg').isVisible());
      await first.press('Space');
      await check.press('Enter');
      assert.equal(await feedback.innerText(),'Izvēlies atbildi pie katras saknes.');
      assert.ok(await first.isChecked() && await curve.isHidden());
      await second.press('Space'); await check.press('Enter');
      const hint = await feedback.innerText();
      assert.match(hint,/Pie x = −2 izvēle ir pareiza/);
      assert.ok(hint.includes(sign > 0 ? 'f(0) = 2 un f(2) = 4 ar f(1) = 0' : 'f(0) = −2 un f(2) = −4 ar f(1) = 0'));
      if (slot === 0) {
        await save.click();
        await page.waitForSelector('#session-options[data-state=saved]');
      }
      await short.click(); await check.click();
      assert.equal(await feedback.innerText(),'Nepareizi. Vari mēģināt vēlreiz.\nPie x = −2 izvēle ir pareiza. Pie x = 1 pārbaudi izvēli.');
      await touch.press('Space');
      assert.ok(await first.isChecked());
      await check.press('Enter');
      assert.equal(await feedback.innerText(),'Pareizi!');
      await guided.click();
      await check.press('Enter');
      assert.equal(await feedback.innerText(),'Pareizi!');
      assert.deepEqual(await page.locator('#poly-points text').allTextContents(),['(−2; 0)','(1; 0)']);
      assert.match(await page.locator('#poly-worked').innerText(), sign > 0 ? /maina zīmi.*pozitīva/ : /maina zīmi.*negatīva/);
      const [l,z,r,before,tangent,after] = await plottedHeights(curve,[-2.15,-2,-1.85,0.75,1,1.25]);
      assert.ok(l*sign < 0 && r*sign > 0 && Math.abs(z)<0.004);
      assert.ok(before*sign > 0.15 && after*sign > 0.15 && Math.abs(tangent)<0.002);
      assert.match(await page.locator('#set-progress').innerText(),/1 no 4/);
      if (slot === 0) {
        await save.click();
        await page.waitForSelector('#session-options[data-state=saved]');
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await page.reload();
    const notebook = page.locator('#notebook'), cards = notebook.locator('article');
    await notebook.locator('summary').click();
    const filter = notebook.locator('select');
    await filter.selectOption('all');
    const predictions = cards.filter({hasText:'Šķērso vai pieskaras?'});
    assert.equal(await predictions.count(),2);
    const wrong = predictions.filter({hasText:'x = 1 — Šķērso asi'});
    const correct = predictions.filter({hasText:'x = 1 — Pieskaras asij'});
    assert.match(await wrong.innerText(),/Nepareizi/);
    assert.match(await correct.innerText(),/Pareizi!/);
    await filter.selectOption('errors');
    assert.equal(await cards.count(),1);
    await wrong.getByRole('button',{name:'Atvērt mēģinājumu'}).click();
    await page.click('#save-discard'); // The last slot still has a temporary answer.
    assert.ok(await first.isChecked() && await second.isChecked());
    await page.locator('#poly-return').click();
    await filter.selectOption('all');
    await cards.filter({hasText:'Atzīmē saknes'}).getByRole('button',{name:'Atvērt mēģinājumu'}).click();
    await page.click('#save-discard');
    assert.equal(await type.inputValue(),'roots');
    assert.deepEqual(await oldChoices.evaluateAll(inputs => inputs.filter(i=>i.checked).map(i=>i.value)),['−1','0','1']);
    assert.equal(await feedback.innerText(),'Pareizi!');
    assert.deepEqual(errors,[]);
  });
});

test('Compare multiplicities, correct only B and reopen both attempts', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const width of [375,1200]) await t.test(width+' px', async t => {
    const page = await browser.newPage({viewport:{width,height:812}});
    t.after(() => page.close());
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const current = path.resolve(__dirname,'..','index.html');
    let html = process.env.POLY_MULTIPLICITY_PRIOR_HTML || current;
    const url = 'http://workshop.test/?analytics=off';
    await page.route(url, route => route.fulfill({path:html, contentType:'text/html; charset=utf-8'}));
    await page.goto(url);
    const guided = page.locator('#show-practice'), short = page.locator('#show-answer-only');
    const type = page.locator('#poly-type'), save = page.locator('#poly-save');
    const check = page.locator('#poly-value-form button'), feedback = page.locator('#poly-feedback');
    await page.locator('.family-picker button[value=polynomial]').click();
    await guided.click();
    await type.selectOption('behavior');
    const groups = page.locator('#poly-predictions fieldset');
    const oldCross = groups.nth(0).getByLabel('Šķērso asi');
    const oldTouch = groups.nth(1).getByLabel('Pieskaras asij un paliek tajā pašā pusē');
    await oldCross.check();
    await oldTouch.check();
    await check.click();
    await save.click();
    await page.waitForSelector('#session-options[data-state=saved]');
    html = current;
    await page.reload();
    await type.selectOption('multiplicity');
    const choices = page.locator('#poly-multiplicities select');
    const answers = () => choices.evaluateAll(items => items.map(s => s.value));
    const wrong = ['1','2','touch','1','3','touch'];
    const right = ['1','2','touch','1','3','cross'];
    assert.deepEqual(await answers(),Array(6).fill(''));
    await check.click();
    assert.match(await feedback.innerText(),/Izvēlies abu sakņu daudzkārtību/);
    for (const [i,value] of right.entries()) await choices.nth(i).selectOption(value);
    for (const i of [0,1,3,4]) {
      await choices.nth(i).selectOption(right[i] === '1' ? '2' : '1');
      await check.click();
      assert.match(await feedback.innerText(),/Cik reižu|Kāda pakāpe/);
      await choices.nth(i).selectOption(right[i]);
    }
    await choices.last().selectOption('touch');
    await check.click();
    assert.equal(await feedback.innerText(),'Nepareizi. Vari mēģināt vēlreiz.\nA — pareizi. B — Kad x pāriet no 0,5 uz 1,5, kā mainās (x − 1)³ zīme?');
    assert.ok(await page.locator('#poly-curve').isHidden());
    await save.click();
    await page.waitForSelector('#session-options[data-state=saved]');
    await short.click();
    await check.click();
    assert.equal(await feedback.innerText(),'Nepareizi. Vari mēģināt vēlreiz.\nA — pareizi. B — pārbaudi grafika uzvedību.');
    await choices.last().selectOption('cross');
    assert.deepEqual(await answers(),right);
    await check.click();
    assert.equal(await feedback.innerText(),'Pareizi!');
    await save.click();
    await page.waitForSelector('#session-options[data-state=saved]');
    await guided.click();
    await check.click();
    const solution = await page.locator('#poly-worked').innerText();
    for (const s of ['A(0,5) = 0,625','A(1,5) = 0,875','B(0,5) = −0,3125','B(1,5) = 0,4375','A(1) = 0','B(1) = 0']) assert.ok(solution.includes(s),s);
    const xs = [-2.15,-2,-1.85,0.5,1,1.5];
    for (const [id,power] of [['#poly-curve',2],['#poly-curve-b',3]]) {
      const curve = page.locator(id);
      assert.ok(await curve.isVisible());
      const heights = await plottedHeights(curve,xs);
      xs.forEach((x,i) => assert.ok(Math.abs(heights[i]-(x+2)*(x-1)**power)<0.012, id+' at '+x+' gave '+heights[i]));
    }
    assert.ok(await page.locator('#poly-pair-key').isVisible());
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.reload();
    const notebook = page.locator('#notebook'), cards = notebook.locator('article');
    await notebook.locator('summary').click();
    const filter = notebook.locator('select');
    await filter.selectOption('all');
    const attempts = cards.filter({hasText:'Nosaki saknes daudzkārtību'});
    assert.equal(await attempts.count(),2);
    const wrongCard = attempts.filter({hasText:'B · pie −2: 1, pie 1: 3 · Pieskaras'});
    const rightCard = attempts.filter({hasText:'B · pie −2: 1, pie 1: 3 · Šķērso'});
    assert.match(await wrongCard.innerText(),/Nepareizi/);
    assert.match(await rightCard.innerText(),/Pareizi!/);
    await filter.selectOption('errors');
    assert.equal(await cards.count(),1);
    await wrongCard.getByRole('button',{name:'Atvērt mēģinājumu'}).click();
    assert.deepEqual(await answers(),wrong);
    await page.locator('#poly-return').click();
    await filter.selectOption('all');
    await cards.filter({hasText:'Šķērso vai pieskaras?'}).getByRole('button',{name:'Atvērt mēģinājumu'}).click();
    assert.equal(await type.inputValue(),'behavior');
    assert.ok(await oldCross.isChecked() && await oldTouch.isChecked());
    assert.equal(await feedback.innerText(),'Pareizi!');
    assert.deepEqual(errors,[]);
  });
});

test('Build a cubic from roots and a point, correct its scale and preserve both attempts', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const width of [375,1200]) await t.test(width+' px', async t => {
    const page = await browser.newPage({viewport:{width,height:812}});
    t.after(() => page.close());
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const current = path.resolve(__dirname,'..','index.html');
    let html = process.env.POLY_CONSTRUCTION_PRIOR_HTML || current;
    const url = 'http://workshop.test/?analytics=off';
    await page.route(url, route => route.fulfill({path:html, contentType:'text/html; charset=utf-8'}));
    await page.goto(url);
    const guided = page.locator('#show-practice'), short = page.locator('#show-answer-only');
    const type = page.locator('#poly-type'), save = page.locator('#poly-save');
    const check = page.locator('#poly-value-form button'), feedback = page.locator('#poly-feedback');
    await page.locator('.family-picker button[value=polynomial]').click();
    await guided.click();
    await type.selectOption('multiplicity');
    const previous = page.locator('#poly-multiplicities select');
    const correctPair = ['1','2','touch','1','3','cross'];
    for (const [i,v] of correctPair.entries()) await previous.nth(i).selectOption(v);
    await check.click();
    await save.click();
    await page.waitForSelector('#session-options[data-state=saved]');
    html = current;
    await page.reload();
    await type.selectOption('construction');
    const simple = page.locator('#poly-simple-factor'), double = page.locator('#poly-double-factor');
    const scale = page.locator('#poly-scale'), curve = page.locator('#poly-curve');
    const formula = page.locator('#poly-practice-formula');
    assert.deepEqual(await Promise.all([simple.inputValue(),double.inputValue(),scale.inputValue()]),['','','']);
    await simple.selectOption('(x − 2)');
    await check.click();
    assert.match(await feedback.innerText(),/Ievieto −2 izvēlētajā reizinātājā \(x − 2\).*nulle/);
    await simple.selectOption('(x + 2)');
    await double.selectOption('(x + 1)²');
    await check.click();
    assert.match(await feedback.innerText(),/Ievieto 1/);
    await double.selectOption('(x − 1)²');
    assert.match(await formula.innerText(),/f\(x\) = a\(x \+ 2\)\(x − 1\)²/);
    await scale.fill('2');
    await scale.press('Enter');
    assert.match(await feedback.innerText(),/f\(0\) = 4.*vajag −4/);
    assert.ok(await curve.isHidden());
    await save.click();
    await page.waitForSelector('#session-options[data-state=saved]');
    await short.click();
    await check.click();
    assert.equal(await feedback.innerText(),'Nepareizi. Vari mēģināt vēlreiz.\nAbi reizinātāji ir pareizi. Pārbaudi a vērtību.');
    // Exercise both minus spellings and check that editing a leaves the factors intact.
    const entered = width === 375 ? '−2' : '-2';
    await scale.fill(entered);
    assert.deepEqual(await Promise.all([simple.inputValue(),double.inputValue()]),['(x + 2)','(x − 1)²']);
    await scale.press('Enter');
    assert.equal(await feedback.innerText(),'Pareizi!');
    assert.equal(await formula.innerText(),'f(x) = −2(x + 2)(x − 1)²');
    await guided.click();
    await check.click();
    await save.click();
    await page.waitForSelector('#session-options[data-state=saved]');
    const worked = await page.locator('#poly-worked').innerText();
    for (const text of ['−4 = a·2·1, tātad a = −2','(−2; 0) ir vienkāršā sakne','(1; 0) ir divkāršā sakne','(0; −4) ir dotais punkts']) assert.ok(worked.includes(text),text);
    assert.deepEqual(await page.locator('#poly-points text').allTextContents(),['(−2; 0)','(1; 0)','(0; −4)']);
    const xs = [-2.2,-2,-1.8,0,0.5,1,1.5];
    const heights = await plottedHeights(curve,xs);
    xs.forEach((x,i) => assert.ok(Math.abs(heights[i]+2*(x+2)*(x-1)**2)<0.012,'curve at '+x+' measured '+heights[i]));
    assert.ok(heights[0]>0 && heights[2]<0 && heights[4]<0 && heights[6]<0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.reload();
    const notebook = page.locator('#notebook'), cards = notebook.locator('article');
    await notebook.locator('summary').click();
    const filter = notebook.locator('select');
    await filter.selectOption('all');
    const attempts = cards.filter({hasText:'Izveido polinomu pēc saknēm un punkta'});
    const wrong = attempts.filter({hasText:'a = 2'}), corrected = attempts.filter({hasText:'a = '+entered});
    assert.equal(await attempts.count(),2);
    assert.match(await wrong.innerText(),/Nepareizi/);
    assert.match(await corrected.innerText(),/Pareizi!/);
    await filter.selectOption('errors');
    assert.equal(await cards.count(),1);
    await wrong.getByRole('button',{name:'Atvērt mēģinājumu'}).click();
    assert.equal(await scale.inputValue(),'2');
    assert.ok(await scale.isDisabled());
    assert.match(await feedback.innerText(),/vajag −4/);
    await page.locator('#poly-return').click();
    await filter.selectOption('all');
    await cards.filter({hasText:'Nosaki saknes daudzkārtību'}).getByRole('button',{name:'Atvērt mēģinājumu'}).click();
    assert.equal(await type.inputValue(),'multiplicity');
    assert.deepEqual(await previous.evaluateAll(items=>items.map(item=>item.value)),correctPair);
    assert.equal(await feedback.innerText(),'Pareizi!');
    assert.deepEqual(errors,[]);
  });
});

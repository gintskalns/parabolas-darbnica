const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const {workshopBrowser} = require('./workshop_browser.cjs');

async function checkFit(page, selectors, context) {
  const { width, height } = page.viewportSize();
  for (const selector of selectors) {
    const element = page.locator(selector);
    const box = await element.boundingBox();
    assert.ok(await element.isVisible() && box && box.width > 0 && box.height > 0 && box.y >= -1 &&
      box.y + box.height <= height + 1 && box.x >= -1 && box.x + box.width <= width + 1,
      context + ' ' + selector + ' at ' + width + '×' + height + ': ' + JSON.stringify(box));
  }
}

async function checkHyperbolaAtOne(page, k) {
  const curve = page.locator('#positive-x-branch');
  assert.ok(await curve.isVisible(), 'The positive-x branch must be visible');
  // At x = 1 the plotted point must be (1, k). Use the SVG scale, not the formula label.
  const onCurve = await curve.evaluate((branch, k) => {
    const svg = branch.ownerSVGElement;
    const x = svg.querySelector('#scales [data-axis="x"][data-value="1"]').x.baseVal[0].value;
    const plot = svg.querySelector('#plot-clip rect').getBBox();
    const { yMin, yMax } = JSON.parse(svg.dataset.bounds);
    const y = plot.y + (yMax - k) * plot.height / (yMax - yMin);
    return branch.isPointInStroke(new DOMPoint(x, y));
  }, k);
  assert.ok(onCurve, 'Expected the positive-x branch to pass through (1, ' + k + ')');
}

test('Mobile coefficient controls stay on screen with the live curve', async t => {
  const browser = await workshopBrowser();
  const url = pathToFileURL(path.resolve(__dirname, '..', 'index.html'));
  url.searchParams.set('analytics', 'off');
  await t.test('Drag k across zero by touch at 375×560', async t => {
    const page = await browser.newPage({ viewport: { width: 375, height: 560 }, isMobile: true, hasTouch: true });
    t.after(() => page.close());
    await page.goto(url.href);
    await page.getByRole('button', { name: 'Hiperbola', exact: true }).tap();
    await page.locator('#show-explorer').tap();
    const field = page.locator('#k');
    const readK = async () => Number((await field.inputValue()).replace(',', '.').replace('−', '-'));
    const slider = page.locator('#k-slider');
    const scrollPosition = () => page.evaluate(() => [window.scrollX, window.scrollY]);
    const initialScroll = await scrollPosition();
    const checkScreen = async phase => {
      await checkFit(page, ['#k', '#k-slider', '#graph'], phase);
      assert.deepEqual(await scrollPosition(), initialScroll, 'Page scrolled ' + phase);
    };
    await checkScreen('before the drag');
    assert.equal(await readK(), 2);
    await checkHyperbolaAtOne(page, 2);

    const track = await slider.boundingBox();
    const touch = await page.context().newCDPSession(page);
    // On the −10…10 track, k = 2 is at 60%. Keep one finger down across the centre.
    const point = fraction => ({ x: track.x + track.width * fraction, y: track.y + track.height / 2 });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(0.60)] });
    await checkScreen('at touch start');
    assert.ok(await readK() > 0, 'Touch must start on the positive side of the slider');
    for (const fraction of [0.55, 0.50, 0.45, 0.40, 0.35, 0.30]) {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(fraction)] });
      await checkScreen('at track fraction ' + fraction);
    }
    const k = await readK();
    assert.ok(k < 0, 'Expected a negative k while the finger is still down, got ' + k);
    await checkHyperbolaAtOne(page, k);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await checkScreen('at touch end');
    assert.equal(await readK(), k, 'Releasing the thumb must keep k');
    await checkHyperbolaAtOne(page, k);
    t.diagnostic('Touch drag at 375×560: k = 2 → ' + k);
  });
  for (const [width, height] of [[375, 560], [390, 664], [440, 754]]) {
    const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
    await page.goto(url.href);
    await page.locator('#show-explorer').click();
    for (const [family, input, slider, curve] of [
      ['parabola', '#a', '#a-slider', '#curve'],
      ['hyperbola', '#k', '#k-slider', '#positive-x-branch'],
      ['polynomial', '#power-value', '#power-slider', '#power-sum-curve'],
      ['rational', '#power-value', '#power-slider', '#power-sum-curve'],
    ]) {
      await page.locator('.family-picker button[value=' + family + ']').click();
      if (family === 'rational') await page.locator('#power-term').selectOption('-1');
      await checkFit(page, [input, slider, '#graph'], family);
      const before = await page.locator(curve).getAttribute('d');
      const formula = await page.locator('#student-formula').inputValue();
      await page.locator(slider).press('ArrowRight');
      await checkFit(page, [input, slider, '#graph'], family);
      assert.notEqual(await page.locator(curve).getAttribute('d'), before);
      assert.notEqual(await page.locator('#student-formula').inputValue(), formula);
    }
    await page.setViewportSize({ width: 1200, height: 850 });
    await page.waitForSelector('#graph-figure', {state:'visible'});
    assert.equal(await page.locator('.mobile-power-editor').isVisible(), false);
    await page.close();
  }
});

test('Rational workshop keeps its family when switching practice modes', async t => {
  const browser = await workshopBrowser();
  for (const width of [375, 1200]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    const url = pathToFileURL(path.resolve(__dirname, '..', 'index.html'));
    url.searchParams.set('analytics', 'off');
    await page.goto(url.href);
    const familyButton = family => page.locator('.family-picker button[value=' + family + ']');
    for (const previous of ['parabola', 'hyperbola']) {
      await familyButton(previous).click();
      await familyButton('rational').click();
      for (const mode of ['show-answer-only', 'show-practice']) {
        await page.locator('#' + mode).click();
        assert.equal(await familyButton('rational').getAttribute('aria-pressed'), 'true');
        assert.equal(await page.locator('#workshop-title').innerText(), 'Racionālo funkciju darbnīca');
        assert.equal(await page.locator('#practice-type').inputValue(), 'domain');
        await page.locator('#show-explorer').click();
      }
      await page.locator('#show-practice').click();
      await familyButton('hyperbola').click();
      assert.equal(await page.locator('#practice-type').inputValue(), 'point');
    }
    await page.close();
  }
});

test('Polynomial exercise sets survive mode changes and reloads independently of other families', async t => {
  const browser = await workshopBrowser();
  const url = pathToFileURL(path.resolve(__dirname, '..', 'index.html'));
  url.searchParams.set('analytics', 'off');
  for (const width of [375, 1200]) {
    await runSet(width, false);
    await runSet(width, true);
  }
  async function runSet(width, completeSet) {
    const page = await browser.newPage({viewport:{width, height:812}, hasTouch:width === 375});
    const family = name => page.locator('.family-picker button[value=' + name + ']');
    const formula = page.locator('#student-formula');
    const curve = page.locator('#power-sum-curve');
    const lesson = page.locator('#poly-practice');
    const selector = lesson.locator('#poly-choice');
    const answer = lesson.locator('#poly-answer');
    const progress = page.locator('#set-progress');
    const feedback = lesson.locator('#poly-feedback');
    const worked = lesson.locator('#poly-worked');
    const point = lesson.locator('#poly-points circle');
    const question = lesson.locator('label[for="poly-answer"]');
    const guided = page.locator('#show-practice');
    const short = page.locator('#show-answer-only');
    async function check(value) {
      await answer.fill(value);
      await answer.press('Enter');
    }
    async function signatures() {
      const current = await selector.inputValue();
      const items = [];
      for (let i=0; i<4; i++) {
        await selector.selectOption({index:i});
        items.push(await lesson.locator('#poly-practice-formula').innerText() + ' · ' + await question.innerText());
      }
      await selector.selectOption(current);
      return items;
    }
    await page.goto(url.href);
    await family(completeSet ? 'parabola' : 'hyperbola').click();
    await guided.click();
    await family('polynomial').click();
    const expression = completeSet ? 'x³ − 2x + 4' : 'x³ + 2x + 1';
    await formula.fill(expression);
    await page.getByRole('button', {name:'Uzzīmēt', exact:true}).click();
    const plot = await curve.getAttribute('d');
    assert.ok(plot && await curve.isVisible());
    await guided.click();
    assert.equal(await page.locator('#workshop-title').innerText(), 'Polinomu darbnīca');
    const initial = [
      'f(x) = x³ − x · Cik ir f(−2)?',
      'f(x) = x³ + 2x + 1 · Cik ir f(2)?',
      'f(x) = 2x³ − 3x + 4 · Cik ir f(0)?',
      'f(x) = x³ + x · Cik ir f(0,5)?'
    ];
    assert.deepEqual(await signatures(), initial);
    assert.equal(await answer.inputValue(), '');
    assert.equal(await point.count(), 0);
    await check('10');
    assert.equal(await feedback.innerText(), 'Nepareizi. Vari mēģināt vēlreiz.\nIevieto −2 abās x vietās un pievērs uzmanību mīnusam pirms otrā x.');
    assert.equal(await progress.innerText(), 'Atrisināti 0 no 4');
    assert.equal(await worked.innerText(), '');
    await check('−6');
    assert.equal(await feedback.innerText(), 'Pareizi!');
    assert.equal(await worked.innerText(), 'f(−2) = (−2)³ − (−2) = −8 + 2 = −6.');
    assert.ok(await point.evaluate(p => document.querySelector('#poly-curve').isPointInStroke(
      new DOMPoint(p.cx.baseVal.value, p.cy.baseVal.value))));
    const label = lesson.locator('#poly-points text');
    assert.equal(await label.textContent(), '(−2; −6)');
    const bounds = await label.boundingBox();
    assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width);
    assert.equal(await progress.innerText(), 'Atrisināti 1 no 4');
    if (width === 375 && process.env.POLY_PHONE_CAPTURE) {
      await lesson.evaluate(el => el.scrollIntoView({block:'start'}));
      await page.screenshot({path:process.env.POLY_PHONE_CAPTURE});
    }
    await short.click();
    assert.equal(await short.getAttribute('aria-pressed'), 'true');
    assert.ok(await lesson.locator('#poly-practice-graph').isHidden());
    assert.equal(await answer.inputValue(), '−6');
    await check('-6');
    assert.equal(await progress.innerText(), 'Atrisināti 1 no 4');
    await selector.selectOption({index:1});
    assert.equal(await answer.inputValue(), '');
    assert.equal(await feedback.innerText(), '');
    assert.equal(await worked.innerText(), '');
    await check('13');
    await page.reload();
    assert.equal(await short.getAttribute('aria-pressed'), 'true');
    assert.equal(await question.innerText(), 'Cik ir f(2)?');
    assert.equal(await answer.inputValue(), '13');
    assert.equal(await feedback.innerText(), 'Pareizi!');
    assert.equal(await progress.innerText(), 'Atrisināti 2 no 4');
    assert.deepEqual(await signatures(), initial);
    await guided.click();
    assert.match(await worked.innerText(), /8 \+ 4 \+ 1 = 13/);
    if (completeSet) {
      await selector.selectOption({index:2});
      await check('4');
      assert.equal(await feedback.innerText(), 'Pareizi!');
      await selector.selectOption({index:3});
      for (const spelling of ['0.625', '0,625']) {
        await check(spelling);
        assert.equal(await feedback.innerText(), 'Pareizi!');
        assert.match(await worked.innerText(), /0,125 \+ 0,5 = 0,625/);
        assert.equal(await progress.innerText(), 'Atrisināti 4 no 4 — komplekts pabeigts!');
      }
    }
    const beforeReset = await progress.innerText();
    for (const other of ['parabola', 'hyperbola']) {
      await family(other).click();
      await guided.click();
      assert.equal(await progress.innerText(), 'Atrisināti 0 no 4');
    }
    await family('polynomial').click();
    await short.click();
    assert.equal(await progress.innerText(), beforeReset);
    await page.getByRole('button', {name:'4 jauni vingrinājumi'}).click();
    await page.click('#save-discard');
    const next = await signatures();
    assert.equal(new Set(next).size, 4);
    assert.ok(next.every(task => !initial.includes(task)));
    assert.equal(await answer.inputValue(), '');
    assert.equal(await progress.innerText(), 'Atrisināti 0 no 4');
    await page.reload();
    assert.deepEqual(await signatures(), next);
    await page.locator('#show-explorer').click();
    assert.equal(await formula.inputValue(), expression);
    assert.ok(await curve.isVisible());
    assert.equal(await curve.getAttribute('d'), plot);
    for (const name of ['hyperbola', 'parabola', 'rational']) {
      await family(name).click();
      for (const btn of [guided, short]) {
        await btn.click();
        assert.equal(await btn.getAttribute('aria-pressed'), 'true');
        assert.equal(await progress.innerText(), 'Atrisināti 0 no 4');
        assert.ok(await page.locator('#practice-view').isVisible());
        if (name === 'rational') assert.equal(await page.locator('#practice-type').inputValue(), 'domain');
      }
    }
    await page.close();
  }
});

test('A successful polynomial retry keeps the original checked answer in the notebook', async t => {
  const browser = await workshopBrowser();
  const url = pathToFileURL(path.resolve(__dirname, '..', 'index.html'));
  url.searchParams.set('analytics','off');
  for (const width of [375,1200]) {
    const page = await browser.newPage({viewport:{width,height:812}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(url.href);
    await page.locator('.family-picker button[value=polynomial]').click();
    await page.locator('#show-practice').click();
    const answer = page.locator('#poly-answer');
    const save = page.locator('#poly-save');
    const notebook = page.locator('#notebook');
    const cards = notebook.locator('article');
    const progress = page.locator('#set-progress');
    const formula = page.locator('#poly-practice-formula');
    const filter = notebook.locator('select');
    async function check(value) { await answer.fill(value); await answer.press('Enter'); }
    async function signatures() {
      const selector = page.locator('#poly-choice');
      const current = await selector.inputValue();
      const tasks = [];
      for (let i=0; i<4; i++) {
        await selector.selectOption({index:i});
        tasks.push(await formula.innerText() + await page.locator('label[for=poly-answer]').innerText());
      }
      await selector.selectOption(current);
      return tasks;
    }
    assert.ok(await save.isDisabled());
    await check('−10');
    await save.click();
    await page.waitForSelector('#session-options[data-state=saved]');
    assert.equal(await progress.innerText(), 'Atrisināti 0 no 4');
    await page.locator('#new-exercise-set').click();
    const newSet = await signatures();
    await page.reload();
    await notebook.locator('summary').click();
    await filter.selectOption('errors');
    assert.equal(await cards.count(),1);
    assert.match(await cards.first().innerText(),/f\(x\) = x³ − x · x = −2/);
    assert.match(await cards.first().innerText(),/Nepareizi/);
    assert.match(await cards.first().innerText(),/Atbilde: −10/);
    await cards.getByRole('button',{name:'Atvērt mēģinājumu'}).click();
    assert.equal(await formula.innerText(),'f(x) = x³ − x');
    assert.equal(await answer.inputValue(),'−10');
    assert.ok(await answer.evaluate(input => input.readOnly));
    assert.match(await page.locator('#poly-feedback').innerText(),/Ievieto −2/);
    await page.locator('#poly-return').click();
    assert.deepEqual(await signatures(),newSet);
    await cards.getByRole('button',{name:'Risināt vēlreiz'}).click();
    assert.equal(await answer.inputValue(),'');
    await check('−6');
    assert.equal(await page.locator('#poly-feedback').innerText(),'Pareizi!');
    assert.equal(await page.locator('#poly-points text').textContent(),'(−2; −6)');
    await save.click();
    await page.waitForSelector('#session-options[data-state=saved]');
    assert.equal(await progress.innerText(),'Atrisināti 0 no 4');
    await page.reload();
    assert.deepEqual(await signatures(),newSet);
    await notebook.locator('summary').click();
    await filter.selectOption('all');
    assert.equal(await cards.count(),2);
    const correct = cards.filter({hasText:'Atbilde: −6'});
    const wrong = cards.filter({hasText:'Atbilde: −10'});
    assert.match(await correct.innerText(),/Pareizi!/);
    assert.match(await wrong.innerText(),/Nepareizi/);
    if (width === 375 && process.env.POLY_NOTEBOOK_CAPTURE) {
      await notebook.evaluate(el => el.scrollIntoView({block:'start'}));
      await page.screenshot({path:process.env.POLY_NOTEBOOK_CAPTURE});
    }
    await filter.selectOption('errors');
    assert.equal(await cards.count(),1);
    assert.equal(await wrong.count(),1);
    assert.deepEqual(errors,[]);
    await page.close();
  }
});

test('PR #85 polynomial progress resumes in answer-only mode and preserves decimal spelling', async t => {
  const browser = await workshopBrowser();
  const current = path.resolve(__dirname,'..','index.html');
  for (const width of [375,1200]) {
    const page = await browser.newPage({viewport:{width,height:812}});
    let html = process.env.POLY_PRIOR_HTML || current;
    // Keep a single origin as the browser moves between the two releases.
    const url = 'http://workshop.test/?analytics=off';
    await page.route(url, route => route.fulfill({path:html, contentType:'text/html; charset=utf-8'}));
    await page.goto(url);
    const answer = page.locator('#poly-answer');
    if (process.env.POLY_PRIOR_HTML) {
      await page.locator('.family-picker button[value=polynomial]').click();
      await page.locator('#show-practice').click();
      await answer.fill('−6'); await answer.press('Enter');
      await page.locator('#show-answer-only').click();
      await page.locator('#poly-choice').selectOption({index:1});
      await answer.fill('13'); await answer.press('Enter');
    } else {
      // The exact set state stored by PR #85, before notebook fields existed.
      await page.evaluate(() => sessionStorage.setItem('parabolas-darbnica.learning.v1.polynomial',JSON.stringify({
        set:[0,1,2,3], slot:1, answers:['−6','13','',''], checked:[true,true,false,false],
        solved:[0,1], view:'answer', explorer:['1e0','0e0','2e0','1e0']
      })));
    }
    html = current;
    await page.reload();
    assert.equal(await page.locator('#show-answer-only').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#poly-choice').evaluate(s => s.selectedIndex),1);
    assert.equal(await answer.inputValue(),'13');
    assert.equal(await page.locator('#set-progress').innerText(),'Atrisināti 2 no 4');
    await page.locator('#poly-choice').selectOption({index:3});
    await answer.fill('0.625'); await answer.press('Enter');
    await page.locator('#poly-save').click();
    await page.waitForSelector('#session-options[data-state=saved]');
    await page.reload();
    await page.locator('#notebook summary').click();
    const card = page.locator('#work-list article');
    assert.match(await card.innerText(),/Atbilde: 0\.625/);
    await card.getByRole('button',{name:'Atvērt mēģinājumu'}).click();
    await page.locator('#show-practice').click();
    assert.equal(await answer.inputValue(),'0.625');
    assert.match(await page.locator('#poly-worked').innerText(),/= 0,625\.$/);
    await page.close();
  }
});

test('Polynomial root choices, tangent and notebook retry survive mode switches and reload', async t => {
  const browser = await workshopBrowser();
  for (const width of [375,1200]) {
    const page = await browser.newPage({viewport:{width,height:812}});
    const url = pathToFileURL(path.resolve(__dirname,'..','index.html'));
    url.searchParams.set('analytics','off');
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    // Locally this also exercises a real record written by the previous release.
    if (process.env.POLY_ROOTS_PRIOR_HTML) {
      await page.route(url.href, route => route.fulfill({path:process.env.POLY_ROOTS_PRIOR_HTML,contentType:'text/html'}), {times:1});
    }
    await page.goto(url.href);
    await page.locator('.family-picker button[value=polynomial]').click();
    await page.locator('#show-practice').click();
    await page.locator('#poly-answer').fill('−6');
    await page.locator('#poly-answer').press('Enter');
    await page.locator('#poly-save').click();
    await page.waitForSelector('#session-options[data-state=saved]');
    await page.reload();
    await page.locator('#poly-type').selectOption('roots');
    const boxes = page.locator('#poly-root-choices input');
    const check = page.locator('#poly-value-form button');
    const feedback = page.locator('#poly-feedback');
    const progress = page.locator('#set-progress');
    const notebook = page.locator('#notebook');
    const cards = notebook.locator('article');
    const filter = notebook.locator('select');
    async function selected() {
      return boxes.evaluateAll(inputs => inputs.filter(box => box.checked).map(box => box.value));
    }
    async function toggle(i) { await boxes.nth(i).press('Space'); }
    for (const i of [0,1,3]) await toggle(i);
    await check.press('Enter');
    assert.equal(await feedback.innerText(),'Nepareizi. Vari mēģināt vēlreiz.\nPareizi atzīmētās saknes: −1; 0. f(2) = 2³ − 2 = 6. Saknē funkcijas vērtība ir 0. Atrodi vēl vienu sakni.');
    assert.deepEqual(await selected(),['−1','0','2']);
    await page.locator('#poly-save').click();
    await page.waitForSelector('#session-options[data-state=saved]');
    assert.match(await progress.innerText(),/0 no 4/);
    await notebook.locator('summary').click();
    await filter.selectOption('errors');
    await cards.getByRole('button',{name:'Risināt vēlreiz'}).click();
    assert.deepEqual(await selected(),[]);
    for (const i of [0,1,2]) await toggle(i);
    await check.press('Enter');
    assert.equal(await feedback.innerText(),'Pareizi!');
    assert.deepEqual(await page.locator('#poly-points text').allTextContents(),['(−1; 0)','(0; 0)','(1; 0)']);
    await page.locator('#poly-save').click();
    await page.waitForSelector('#session-options[data-state=saved]');
    await page.reload();
    await notebook.locator('summary').click();
    await filter.selectOption('all');
    assert.equal(await cards.count(),3);
    const wrong = cards.filter({hasText:'Atbilde: −1; 0; 2'});
    const right = cards.filter({hasText:'Atbilde: −1; 0; 1'});
    assert.match(await wrong.innerText(),/Nepareizi/);
    assert.match(await right.innerText(),/Pareizi!/);
    await cards.filter({hasText:'Atbilde: −6'}).getByRole('button',{name:'Atvērt mēģinājumu'}).click();
    assert.equal(await page.locator('#poly-type').inputValue(),'value');
    assert.equal(await page.locator('#poly-answer').inputValue(),'−6');
    assert.equal(await page.locator('label[for=poly-answer]').innerText(),'Cik ir f(−2)?');
    await page.locator('#poly-return').click();
    await filter.selectOption('errors');
    assert.equal(await cards.count(),1);
    assert.equal(await wrong.count(),1);
    await notebook.locator('summary').click();
    await toggle(3);
    await toggle(2);
    await check.press('Enter');
    assert.match(await progress.innerText(),/1 no 4/);
    for (const [slot, indices] of [[1,[0,3]],[2,[0,2]],[3,[1]]]) {
      await page.locator('#poly-choice').selectOption({index:slot});
      for (const i of indices) await toggle(i);
      await check.press('Enter');
      assert.equal(await feedback.innerText(),'Pareizi!');
      if (slot === 2) {
        assert.match(await page.locator('#poly-worked').innerText(),/pieskaras x asij.*f\(1\) = 0/);
        assert.deepEqual(await page.locator('#poly-points text').allTextContents(),['(−2; 0)','(1; 0)']);
        if (width === 375 && process.env.POLY_ROOTS_CAPTURE) {
          await page.locator('#poly-worked').evaluate(el => el.scrollIntoView({block:'end'}));
          await page.screenshot({path:process.env.POLY_ROOTS_CAPTURE});
        }
      }
    }
    await page.locator('#show-answer-only').click();
    await page.reload();
    assert.equal(await page.locator('#poly-choice').evaluate(s => s.selectedIndex),3);
    assert.deepEqual(await selected(),['0']);
    await check.press('Enter');
    assert.match(await progress.innerText(),/4 no 4/);
    assert.equal(await feedback.innerText(),'Pareizi!');
    await page.locator('#new-exercise-set').click();
    assert.match(await page.innerText('#save-reason'),/nesaglabātās atbildes/);
    await page.click('#save-discard');
    assert.match(await progress.innerText(),/0 no 4/);
    assert.deepEqual(await selected(),[]);
    assert.deepEqual(errors,[]);
    await page.close();
  }
});

// Advance Chromium's frame clock so the application visits every tenth, even on a busy CI runner.
const readingCases = [
  {coefficient:'b', open:false}, {coefficient:'b', open:true},
  {coefficient:'a', open:true, fixedB:0}, {coefficient:'a', open:true, fixedB:1},
  {coefficient:'c', open:true, fixedB:0}
];

function checkAnimatedExplanation(coefficient,fixedB,frames) {
  function at(value) {
    const frame = frames.find(sample => sample.value===value);
    assert.ok(frame,'Missing '+coefficient+' = '+value);
    return frame;
  }
  if (coefficient==='b') {
    for (const value of [0,0.1,3,4]) at(value);
    return;
  }
  if (coefficient==='a') {
    for (const value of [-0.1,0.1]) {
      const frame = at(value);
      assert.equal(frame.kind,'Kvadrātfunkcija');
      assert.match(frame.vertex,/xᵥ = −b/);
      if (value<0 || fixedB===1) assert.match(frame.roots,/x₁ = .*\nx₂ = /);
      else assert.match(frame.roots,/Reālu sakņu nav/);
    }
    const zero = at(0);
    assert.equal(zero.formula,fixedB===0?'y = 2':'y = x + 2');
    assert.equal(zero.caption,zero.kind+' · '+zero.formula);
    assert.deepEqual(zero.rootValues,fixedB===0?[]:['x = −2']);
    assert.equal(zero.kind,fixedB===0?'Konstanta funkcija':'Lineāra funkcija');
    assert.match(zero.roots,fixedB===0?/2 = 0\nReālu sakņu nav/:/x = −2\/1 = −2/);
    assert.match(zero.vertex,/grafiks nav parabola/);
  } else {
    assert.deepEqual(at(-0.8).rootValues,[]);
    assert.deepEqual(at(0).rootValues,['x = 0']);
    assert.deepEqual(at(0.8).rootValues,['x₁ = −1','x₂ = 1']);
    assert.match(at(-0.8).roots,/Reālu sakņu nav/);
    assert.match(at(0).roots,/divkārša sakne[\s\S]* = 0$/);
    const two = at(0.8);
    assert.match(two.roots,/x₁ = .* \+ √.* = −1\nx₂ = .* − √.* = 1$/);
  }
}

for (const width of [375,1200]) for (const largeText of [false,true]) for (const scenario of readingCases) {
  const {coefficient,open,fixedB} = scenario;
  const state = open ? ' with steps open' : ' with steps closed';
  const animation = coefficient+' animation'+(fixedB===undefined?'':' at b='+fixedB);
  test('Parabola reading position at '+width+' px'+state+(largeText?' with larger text':'')+' / '+animation, async t => {
    const browser = await workshopBrowser(largeText);
    const page = await browser.newPage({viewport:{width,height:812}});
    t.after(() => page.close());
    const url = new URL(process.env.WORKSHOP_URL || pathToFileURL(path.resolve(__dirname,'..','index.html')));
    url.searchParams.set('analytics','off');
    await page.goto(url.href);
    await page.locator('#show-explorer').click();
    const b = page.locator('#b');
    await page.locator('#a').fill('-0.8');
    await page.locator('#c').fill('2');
    if (coefficient === 'b') {
      // At b = 0 only the factored form is rounded; at 1.2 both forms are exact.
      for (const [value,factoredRounded,vertexRounded] of [['0',true,false],['0.1',true,true],['1.2',false,false]]) {
        await b.fill(value);
        for (const [id,rounded] of [['factored',factoredRounded],['vertex',vertexRounded]]) {
          const description = page.locator('#form-'+id).locator('..');
          assert.equal((await description.ariaSnapshot()).includes('≈ apzīmē tuvinātu formu'),rounded);
        }
      }
    } else await b.fill(String(fixedB));
    await page.locator('#'+coefficient).fill('-10');
    await page.locator('#coefficient-choice').selectOption(coefficient);
    await page.clock.install({time:new Date('2025-01-01T10:00:00Z')});
    await page.clock.pauseAt(new Date('2025-01-01T10:00:01Z'));
    const control = page.locator('#coefficient-animation');
    const steps = page.locator('#worked-steps summary');
    if (open) await steps.click();
    await steps.evaluate(el => el.scrollIntoView({block:'center',behavior:'instant'}));
    await page.clock.runFor(64);

    assert.equal(await steps.evaluate(el => el.parentElement.open),open);
    // Start the real control at the settled reading position with the frame clock paused.
    await control.evaluate(button => button.click());
    assert.equal(await control.getAttribute('aria-pressed'),'true');
    const measurement = page.evaluate(({open,coefficient}) => new Promise(resolve => {
      const field = document.getElementById(coefficient), curve = document.querySelector('#curve');
      const formula = document.querySelector(open ? '#worked-roots' : '#form-general');
      const landmarks = ['#worked-steps summary','#about-title'].map(s => document.querySelector(s));
      const samples = [], paths = new Set(), formulas = new Set(), start = performance.now();
      function sample() {
        const value = field.valueAsNumber;
        if (value !== samples.at(-1)?.value) {
          const frame = {value,top:landmarks.map(el => el.getBoundingClientRect().top),scroll:scrollY};
          if (open && [-0.8,-0.1,0,0.1,0.8].includes(value)) {
            frame.kind = document.querySelector('#function-kind').innerText;
            frame.caption = document.querySelector('#current-formula').innerText;
            frame.rootValues = Array.from(document.querySelectorAll('#roots .root-value'),
              root => root.innerText);
            frame.formula = document.querySelector('#form-general').innerText;
            frame.roots = document.querySelector('#worked-roots').innerText;
            frame.vertex = document.querySelector('#worked-vertex').innerText;
          }
          samples.push(frame);
          paths.add(curve.getAttribute('d'));
          formulas.add(formula.innerText);
        }
        if (performance.now()-start >= 10064) resolve({frames:samples,paths:paths.size,formulas:formulas.size});
        else requestAnimationFrame(sample);
      }
      sample();
    }),{open,coefficient});
    // Start sampling before advancing the paused clock.
    await page.clock.runFor(10100);
    const {frames,paths,formulas} = await measurement;
    const spread = values => Math.max(...values)-Math.min(...values);
    const offsets = [0,1].map(i => spread(frames.map(f => f.top[i])));
    t.diagnostic('Viewport displacement in CSS px: worked steps '+offsets[0]+', About '+offsets[1]);
    assert.equal(frames[0].value,-10);
    assert.ok(frames.some(frame => frame.value===10));
    checkAnimatedExplanation(coefficient,fixedB,frames);
    assert.ok(paths>100,'The SVG curve must keep changing');
    assert.ok(formulas>100,'The formula must keep changing');
    for (const [i,offset] of offsets.entries()) {
      assert.ok(offset<=1,'Viewport displacement: '+offset+' CSS px for landmark '+i);
      assert.ok(spread(frames.map(f => f.top[i]+f.scroll))<=1,'Document content moved above landmark '+i);
    }
    await steps.click();
    await page.clock.runFor(64);
    assert.equal(await steps.innerText(),open?'Parādīt aprēķina soļus':'Paslēpt aprēķina soļus');
    await steps.click();
    await page.clock.runFor(64);
    assert.equal(await steps.innerText(),open?'Paslēpt aprēķina soļus':'Parādīt aprēķina soļus');
    assert.equal(await control.getAttribute('aria-pressed'),'true');
  });
}

for (const [width,theme] of [[320,'dark'],[390,'light'],[1200,'dark']]) {
  test('Parabola root colours and the three coefficient controls '+width+' '+theme,async t=>{
    const browser = await workshopBrowser();
    const page = await browser.newPage({viewport:{width,height:844},hasTouch:width<600,colorScheme:theme,offline:true});
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    t.after(()=>page.close());
    page.setDefaultTimeout(5500);
    const url = pathToFileURL(path.resolve(__dirname,'..','index.html'));
    url.searchParams.set('analytics','off');
    url.hash = 'f='+encodeURIComponent('1,4x^2-6,8x+3,2');
    await page.goto(url.href);
    const kind = ()=>page.getAttribute('#intercept-markers','data-root-kind');
    const label = ()=>page.innerText('#root-readout');
    assert.equal(await kind(),'irrational');
    assert.match(await label(),/√177.*0,5280/);
    const bands=page.locator('.root-band:visible');
    assert.equal(await bands.count(),3);
    const stroke = () => page.locator('#root-marker-1').evaluate(e=>{
      const style=getComputedStyle(e);
      return [style.stroke,style.strokeDasharray];
    });
    const [orange,dash] = await stroke();
    assert.notEqual(dash,'none');
    const before = await page.getAttribute('#graph','data-bounds');
    await page.click('#root-positions summary');
    // The browser queues the details toggle event after the click. Wait for
    // the three rendered rows before checking the actual coefficient values.
    await page.locator('#root-positions[open] #root-position-list > p:nth-child(3)').waitFor({state:'visible'});
    assert.match(await page.innerText('#root-position-list'),/c → −9,6; −8,2; −1; 0; 4,8; 5,4; 7,8; 8/);
    const fixed = await page.locator('#c-band [data-root-kind=rational]').getAttribute('d');
    const aScale = await page.locator('#a-band [data-root-kind=rational]').getAttribute('d');
    await page.uncheck('#show-root-kinds');
    assert.equal(await kind(),null);
    assert.ok(await page.isHidden('#root-readout'));
    assert.equal(await bands.count(),3);
    await page.check('#show-root-kinds');
    await page.uncheck('#color-coefficients');
    assert.equal(await bands.count(),0);
    assert.equal(await kind(),'irrational');
    await page.selectOption('#coefficient-choice','c');
    await page.check('#stop-at-rational');
    const animate = async expected=>{
      await page.click('#coefficient-animation');
      await page.waitForSelector('#coefficient-animation[aria-pressed=false]');
      assert.equal(await page.inputValue('#c'),expected);
      assert.match(await page.innerText('#coefficient-animation-status'),/Animācija apstājās/);
    };
    await animate('4.8');
    assert.equal(await kind(),'rational');
    assert.match(await label(),/6\/7 ≈ 0,8571/);
    const [green,solid] = await stroke();
    assert.notEqual(green,orange);
    assert.equal(solid,'none');
    await page.check('#color-coefficients');
    assert.equal(await page.locator('#c-band [data-root-kind=rational]').getAttribute('d'),fixed);
    assert.notEqual(await page.locator('#a-band [data-root-kind=rational]').getAttribute('d'),aScale);
    await animate('5.4');
    await page.press('#c-slider','ArrowRight');
    assert.equal(await page.inputValue('#c'),'5.5');
    assert.equal(await kind(),'irrational');
    assert.equal(await page.getAttribute('#graph','data-bounds'),before);
    await page.fill('#a','1');
    await page.fill('#b','-2');
    await page.fill('#c','0.9');
    await animate('1');
    assert.equal(await kind(),'double');
    assert.notEqual((await stroke())[0],green);
    assert.equal(await page.getAttribute('#root-marker-2','visibility'),'hidden');
    await page.fill('#c','1.00000000000001');
    assert.equal(await kind(),'none');
    assert.equal(await page.getAttribute('#root-marker-1','visibility'),'hidden');
    assert.ok(await page.isHidden('#c-band .current-tick'));
    await page.fill('#a','0');
    assert.equal(await kind(),'other');
    assert.match(await page.innerText('#root-stop-help'),/nav pozīciju/);
    await page.fill('#b','');
    assert.ok(await page.isHidden('#root-readout'));
    assert.equal(await bands.count(),0);
    await page.click('#coefficient-reset');
    assert.equal(await kind(),'rational');
    assert.equal(await bands.count(),3);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.click('.family-picker button[value=hyperbola]');
    assert.ok(await page.isHidden('#root-readout'));
    assert.ok(await page.isHidden('#root-options'));
    await page.goto(url.href+'%3D0');
    assert.ok(await page.isVisible('#equation-panel'));
    assert.ok(await page.isHidden('#root-readout'));
    assert.equal((await stroke())[1],'none');
    assert.deepEqual(errors,[]);
  });
}

for (const [width,theme] of [[320,'dark'],[390,'light'],[1200,'dark']]) {
  test('Root finder | exact navigation, scale inspection and snapping at '+width,async t=>{
    const browser = await workshopBrowser();
    const page = await browser.newPage({viewport:{width,height:844},hasTouch:true,colorScheme:theme,offline:true});
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    t.after(()=>page.close());
    page.setDefaultTimeout(6000);
    const url = pathToFileURL(path.resolve(__dirname,'..','index.html'));
    url.searchParams.set('analytics','off');
    url.hash = 'f='+encodeURIComponent('0,1x^2-1,1x-2,9');
    await page.goto(url.href);
    const coefficients = ()=>page.evaluate(()=>['a','b','c'].map(key=>document.getElementById(key).valueAsNumber));
    const bounds = await page.getAttribute('#graph','data-bounds');
    const kind = ()=>page.getAttribute('#intercept-markers','data-root-kind');
    const settings = ['#snap-rational','#snap-double','#inspect-scale'];
    for (const id of settings) assert.equal(await page.isChecked(id),false);
    assert.ok(await page.isVisible('#c-band .between-ticks'));
    await page.tap('#root-next');
    assert.deepEqual(await coefficients(),[0.1,-1.1,-2.6]);
    assert.match(await page.innerText('#root-readout'),/x₁ = −2\nx₂ = 13/);
    await page.tap('#root-previous');
    assert.deepEqual(await coefficients(),[0.1,-1.1,-4.2]);
    await page.tap('#root-double');
    assert.deepEqual(await coefficients(),[0.1,-1.1,3.025]);
    assert.equal(await kind(),'double');
    assert.match(await page.innerText('#finder-result'),/11\/2 = 5,5/);
    assert.ok(await page.isDisabled('#root-next'));
    assert.equal(await page.getAttribute('#graph','data-bounds'),bounds);
    await page.check('#inspect-scale');
    const firstBand = page.locator('#c-band');
    await firstBand.scrollIntoViewIfNeeded();
    const firstBox = await firstBand.boundingBox();
    await page.touchscreen.tap(firstBox.x+firstBox.width*130.75/201,firstBox.y+6);
    assert.match(await page.innerText('#scale-preview'),/c = 3,025 · Divkārša sakne/);
    await page.tap('#inspect-close');
    await page.uncheck('#inspect-scale');
    await page.tap('#root-previous');
    assert.deepEqual(await coefficients(),[0.1,-1.1,3]);
    assert.equal(await kind(),'rational');
    await page.fill('#a','0.5');
    await page.fill('#b','-0.5');
    await page.fill('#c','-1');
    await page.tap('#root-double');
    assert.deepEqual(await coefficients(),[0.5,-0.5,0.125]);
    assert.match(await page.innerText('#finder-result'),/1\/2 = 0,5/);
    assert.ok(await page.isHidden('#c-band .current-tick'));
    await page.fill('#c','-1');
    await page.check('#inspect-scale');
    const band = page.locator('#c-band');
    await band.scrollIntoViewIfNeeded();
    const rect = await band.boundingBox();
    await page.touchscreen.tap(rect.x+rect.width*(101.75/201),rect.y+7);
    assert.match(await page.innerText('#scale-preview'),/c = 0,125 · Divkārša sakne/);
    assert.deepEqual(await coefficients(),[0.5,-0.5,-1]);
    await page.tap('#inspect-back');
    assert.match(await page.innerText('#scale-preview'),/c = 0,1 · Divas iracionālas saknes/);
    await page.tap('#inspect-forward');
    await page.tap('#inspect-apply');
    assert.deepEqual(await coefficients(),[0.5,-0.5,0.125]);
    assert.ok(await page.isHidden('#scale-preview'));
    await page.uncheck('#inspect-scale');
    await page.fill('#c','-1');
    await page.check('#snap-double');
    await page.check('#snap-rational');
    const drag = async (from,to)=>{
      await page.fill('#c',String(from));
      const slider = page.locator('#c-slider');
      await slider.scrollIntoViewIfNeeded();
      const box = await slider.boundingBox();
      const point = v=>({x:box.x+10+(box.width-20)*(v+10)/20,y:box.y+16});
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(from)]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point(to)]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await cdp.detach();
    };
    await drag(-5,0.2);
    assert.deepEqual(await coefficients(),[0.5,-0.5,0.125]);
    await drag(6,-1.1);
    assert.deepEqual(await coefficients(),[0.5,-0.5,-1]);
    await page.press('#c-slider','ArrowRight');
    assert.deepEqual(await coefficients(),[0.5,-0.5,-0.9]);
    await page.fill('#c','0.1');
    assert.equal(await kind(),'irrational');
    assert.equal(await page.getAttribute('#graph','data-bounds'),bounds);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
  });
}
test('Root finder | other coefficients, impossible or repeating values and invalidation',async t=>{
  const browser = await workshopBrowser();
  const page = await browser.newPage({viewport:{width:375,height:720},offline:true});
  t.after(()=>page.close());
  page.setDefaultTimeout(5000);
  const url = pathToFileURL(path.resolve(__dirname,'..','index.html'));
  url.searchParams.set('analytics','off');
  url.hash = 'f='+encodeURIComponent('3x^2+x+2');
  await page.goto(url.href);
  const result = ()=>page.innerText('#finder-result');
  await page.click('#root-double');
  assert.match(await result(),/1\/12/);
  assert.equal(await page.inputValue('#c'),'2');
  await page.click('[aria-label="Mainīt b"]');
  await page.click('#root-double');
  assert.match(await result(),/√\(24\)/);
  assert.equal(await page.inputValue('#b'),'1');
  await page.fill('#a','1');
  await page.fill('#c','4');
  await page.click('#root-double');
  assert.equal(await page.inputValue('#b'),'4');
  await page.click('#finder-result button');
  assert.equal(await page.inputValue('#b'),'-4');
  await page.fill('#c','-2');
  await page.click('#root-double');
  assert.match(await result(),/b² = 4ac < 0/);
  await page.click('[aria-label="Mainīt a"]');
  await page.fill('#b','1');
  await page.click('#root-double');
  assert.equal(await page.inputValue('#a'),'-0.125');
  await page.fill('#a','0');
  await page.click('[aria-label="Mainīt c"]');
  await page.click('#root-double');
  assert.match(await result(),/nav parabola/);
  await page.fill('#a','0.01');
  await page.fill('#b','4');
  await page.click('#root-double');
  assert.match(await result(),/ārpus slīdņa skalas/);
  assert.equal(await page.inputValue('#c'),'400');
  await page.check('#inspect-scale');
  await page.press('.root-track .band-hit >> nth=1','Enter');
  assert.ok(await page.isVisible('#scale-preview'));
  await page.fill('#c','');
  assert.ok(await page.isHidden('#scale-preview'));
  assert.ok(await page.isHidden('#finder-result'));
  assert.ok(await page.isDisabled('#root-double'));
  await page.click('#coefficient-reset');
  await page.uncheck('#color-coefficients');
  assert.ok(!await page.isChecked('#inspect-scale'));
  await page.click('#root-double');
  assert.equal(await page.inputValue('#c'),'2.25');
  await page.click('.family-picker button[value=hyperbola]');
  assert.ok(await page.isHidden('#root-finder'));
});

test('Root finder | a wrapped hint at a = 0 keeps the rest of the page still',async t=>{
  const browser = await workshopBrowser(true);
  const page = await browser.newPage({viewport:{width:1200,height:812},offline:true});
  t.after(()=>page.close());
  const url = pathToFileURL(path.resolve(__dirname,'..','index.html'));
  url.searchParams.set('analytics','off');
  url.hash = 'f='+encodeURIComponent('-10x^2+2');
  await page.goto(url.href);
  // Force the longer message to wrap even on systems with narrower fonts.
  await page.addStyleTag({content:'#finder-fixed { max-width:9em; font-family:"DejaVu Sans",sans-serif; }'});
  const top = ()=>page.locator('#worked-steps').evaluate(el=>el.getBoundingClientRect().top+scrollY);
  const before = await top();
  await page.fill('#a','0');
  assert.ok(await page.isVisible('#finder-fixed span:last-child'));
  assert.ok(await page.locator('#finder-fixed span:last-child').evaluate(el=>
    el.offsetHeight>parseFloat(getComputedStyle(el).lineHeight)*1.5));
  assert.ok(Math.abs((await top())-before)<=1);
  await page.fill('#a','10');
  assert.ok(await page.isVisible('#finder-fixed span:first-child'));
  assert.ok(Math.abs((await top())-before)<=1);
});

async function openNotation(t,formula) {
  const page = await (await workshopBrowser()).newPage({viewport:{width:390,height:844}});
  t.after(()=>page.close());
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  t.after(()=>assert.deepEqual(errors,[]));
  const url = new URL(process.env.WORKSHOP_URL || pathToFileURL(path.resolve(__dirname,'..','index.html')));
  url.searchParams.set('analytics','off');
  url.hash = 'f='+encodeURIComponent(formula);
  await page.goto(url.href);
  await page.locator('#form-general').waitFor({state:'visible'});
  return page;
}

test('Parabola K1–K3 | preserve digits and exact coefficients across precision, reflow and hidden forms',async t=>{
  const page = await openNotation(t,'x^2+4,7x+2,5');
  const text = id=>page.textContent('#'+id);
  const forms = ()=>Promise.all(['form-general','form-factored','form-vertex'].map(text));
  const geometry = ()=>page.evaluate(()=>['#curve','#graph','#vertex','#discriminant','#roots .root-value'].map(selector=>{
    const el = document.querySelector(selector);
    return [el.getAttribute('d'),{...el.dataset}];
  }));
  const initial = await geometry();
  assert.equal(await text('discriminant'),'12,09');
  assert.equal(await text('vertex'),'V(−2,35; −3,0225)');
  assert.equal(await text('roots'),'x₁ ≈ −4,0885 x₂ ≈ −0,6115');
  assert.match(await page.innerText('#root-readout'),/x₁ = \(−47 − √1209\)\/20 ≈ −4,0885\nx₂ = \(−47 \+ √1209\)\/20 ≈ −0,6115/);
  assert.match(await text('grid-help'),/0,2\./);
  assert.match(await text('viewport-range'),/y ∈ \[≈ −6,23; ≈ 6,23\]/);
  for(let p=0;p<=8;p++) {
    await page.selectOption('#precision',String(p));
    const expected = await forms();
    assert.equal(expected[0],'y = x² + 4,7x + 2,5');
    assert.deepEqual(await geometry(),initial);
    if(!p) {
      assert.deepEqual(expected.slice(1),['y ≈ (x + 4)(x + 1)','y ≈ (x + 2)² − 3']);
      assert.equal(await text('vertex'),'V ≈ (−2; −3)');
      assert.equal(await text('symmetry-axis'),'x ≈ −2');
      assert.match(await text('global-extremum'),/≈ −3 pie x ≈ −2\./);
      assert.equal(await text('point-y'),'y = f(x) ≈ 3');
      assert.equal(await text('point-coordinates'),'P ≈ (0; 3)');
      assert.equal(await text('intercept-y'),'Y ≈ (0; 3)');
      await page.screenshot({fullPage:true});
      assert.deepEqual(await forms(),expected);
    }
    const shown = await page.locator('.form-expression,#symmetry-legend,#global-extremum,#point-y,#point-coordinates,#discriminant,#roots,#root-readout,#intercept-legend,#worked-steps-results,#vertex').allTextContents();
    assert.doesNotMatch(shown.join('\n'),/=\s*≈|≈\s*=|\d\.\d|-\d|x[₊₋]/);
    // Force the oversized branch even with a narrow font. Check intermediate and restored text.
    const reflow = await page.evaluate(()=>{
      const box = document.querySelector('.function-forms');
      return ['30px','30px','','30px',''].map(width=>{
        box.style.width=width;
        window.dispatchEvent(new Event('resize'));
        return ['general','factored','vertex'].map(id=>document.getElementById('form-'+id).textContent);
      });
    });
    for(const result of reflow)assert.deepEqual(result,expected);
    for(const [width,height] of [[320,640],[844,390],[390,844]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      assert.deepEqual(await forms(),expected);
    }
  }
  await page.selectOption('#precision','0');
  const before = await forms();
  await page.click('#show-practice');
  await page.setViewportSize({width:375,height:720});
  await page.click('#show-explorer');
  assert.deepEqual(await forms(),before);
});

test('Parabola D5 | increasing scalar roots, corresponding points and correct branches for either sign of a',async t=>{
  const page = await openNotation(t,'x²−3x+2');
  const text = id=>page.textContent('#'+id);
  async function set(a,b,c) {
    await page.evaluate(values=>{
      const fields=['a','b','c'].map(id=>document.getElementById(id));
      fields.forEach((field,i)=>field.value=values[i]);
      fields[2].dispatchEvent(new Event('input',{bubbles:true}));
    },[a,b,c]);
  }
  for(const a of [1,-1]){
    await set(a,-3*a,2*a);
    assert.ok(await page.isVisible('#roots'));
    assert.equal(await text('roots'),'x₁ = 1 x₂ = 2');
    assert.match(await page.innerText('#root-readout'),/x₁ = 1\nx₂ = 2/);
    assert.equal(await text('intercept-roots'),'X₁ = (1; 0)\nX₂ = (2; 0)');
    const [,first,second] = (await text('worked-roots')).split('\n');
    assert.match(first,/^x₁ = .* = 1$/);
    assert.match(second,/^x₂ = .* = 2$/);
    assert.ok(first.includes(a>0?' − √':' + √'));
    assert.ok(second.includes(a>0?' + √':' − √'));
  }
  await page.uncheck('#show-root-kinds');
  assert.ok(await page.isVisible('#roots'));
  assert.ok(await page.isHidden('#root-readout'));
  await page.check('#show-root-kinds');
  await set(1,-4,4);
  assert.equal(await text('roots'),'x = 2');
  assert.equal(await text('intercept-roots'),'Pieskaršanās punkts X = (2; 0)');
  await set(1,0,1);
  assert.equal(await text('roots'),'Reālu sakņu nav.');
  assert.equal(await text('intercept-roots'),'Grafikam nav kopīgu punktu ar x asi.');
  await set(0,2,-4);
  assert.equal(await text('roots'),'x = 2');
  assert.equal(await text('intercept-roots'),'X = (2; 0)');
  await set(0,0,0);
  assert.equal(await text('intercept-roots'),'Grafiks sakrīt ar x asi.');
  await page.selectOption('#precision','1');
  // The graph uses 2.9499999999999997. The displayed value must round the exact 59/20.
  for(const a of [-1,1]){
    await set(a,-5.8,a*8.4075);
    assert.equal(await text('roots'),a<0?'x₁ ≈ −3 x₂ ≈ −2,9':'x₁ ≈ 2,9 x₂ ≈ 3');
    assert.ok((await text('root-readout')).includes(a<0?'−59/20 ≈ −3':'59/20 ≈ 3'));
    assert.equal(await text('form-factored'),a<0?'y ≈ −(x + 3)(x + 2,9)':'y ≈ (x − 2,9)(x − 3)');
  }
  await set(0,0,-2.55);
  assert.equal(await text('point-y'),'y = f(x) ≈ −2,6');
  assert.match(await text('global-extremum'),/maksimums ≈ −2,6/);
  await page.selectOption('#precision','0');
  await set(1,-2,0.99);
  assert.equal(await text('roots'),'x₁ ≈ 1 x₂ ≈ 1');
  assert.match(await text('form-factored-note'),/Divas dažādas saknes/);
  await set(1,0,-0.05);
  for(const id of ['roots','root-readout','worked-roots']){
    assert.match(await text(id),/≈ −2 × 10\^−1[\s\S]*≈ 2 × 10\^−1/);
  }
  await set(1,0,'');
  assert.ok(await page.isHidden('#root-readout'));
  assert.equal(await page.locator('#roots .root-value').count(),0);
  await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
  assert.equal(await text('form-general'),'');
});

test('Parabola D5 | solving a chosen formula keeps the same labels and signs',async t=>{
  for(const a of [1,-1]){
    const page = await openNotation(t,a>0?'x^2-3x+2':'-x^2+3x-2');
    await page.click('#solve-own');
    assert.equal(await page.textContent('#practice-key'),'');
    page.once('dialog',dialog=>dialog.accept());
    await page.click('#practice-solution > summary');
    await page.waitForSelector('#practice-marks circle');
    assert.equal(await page.innerText('#practice-key'),'x₁ = 1, x₂ = 2.');
    const lines = await page.locator('#practice-roots .practice-root-line').evaluateAll(rows=>rows.map(row=>[
      row.querySelector('[data-root-label]').textContent,
      row.querySelector('[data-operation]').textContent,row.lastChild.textContent.trim()
    ]));
    assert.deepEqual(lines.slice(1),[['x₁',a>0?'−':'+','= 1'],['x₂',a>0?'+':'−','= 2']]);
  }
});

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const { chromium } = require('playwright');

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
  const browser = await chromium.launch();
  t.after(() => browser.close());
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
  const browser = await chromium.launch();
  t.after(() => browser.close());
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

test('Polynomial value practice preserves the student’s exploration', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const url = pathToFileURL(path.resolve(__dirname, '..', 'index.html'));
  url.searchParams.set('analytics', 'off');
  for (const width of [375, 1200]) {
    const page = await browser.newPage({viewport:{width, height:812}, hasTouch:width === 375});
    const family = name => page.locator('.family-picker button[value=' + name + ']');
    const modes = ['#show-practice', '#show-answer-only'];
    const formula = page.locator('#student-formula');
    const curve = page.locator('#power-sum-curve');
    const explorer = page.locator('#show-explorer');
    const note = page.locator('#polynomial-mode-note');
    for (const start of ['hyperbola', 'parabola']) {
      for (const startMode of modes) {
        await page.goto(url.href);
        await family(start).click();
        await page.locator(startMode).click();
        await family('polynomial').click();
        assert.ok(await note.isVisible());
        await formula.fill('x³ + 2x + 1');
        await page.getByRole('button', {name:'Uzzīmēt', exact:true}).click();
        const expression = await formula.inputValue();
        assert.equal(expression.replaceAll(' ', ''), 'x³+2x+1');
        const plot = await curve.getAttribute('d');
        assert.ok(plot && await curve.isVisible());
        const answerOnly = page.locator('#show-answer-only');
        assert.ok(await answerOnly.isDisabled());
        assert.equal(await answerOnly.getAttribute('aria-describedby'), 'polynomial-mode-note');
        await answerOnly.dispatchEvent('click');
        assert.ok(await curve.isVisible());

        await page.locator('#show-practice').click();
        await answerOnly.dispatchEvent('click');
        const lesson = page.locator('#poly-practice');
        assert.ok(await lesson.isVisible());
        assert.equal(await page.locator('#workshop-title').innerText(), 'Polinomu darbnīca');
        assert.equal(await page.locator('#poly-practice-formula').innerText(), 'f(x) = x³ − x');
        const point = lesson.locator('#poly-points circle');
        const answer = lesson.getByLabel('Cik ir f(−2)?');
        assert.equal(await answer.inputValue(), '');
        assert.equal(await point.count(), 0);
        assert.ok(await lesson.locator('#poly-curve').isVisible());
        await answer.fill('-10');
        await lesson.getByRole('button', {name:'Pārbaudīt', exact:true}).click();
        assert.equal(await point.count(), 0);
        assert.equal(await page.locator('#poly-worked').innerText(), '');
        assert.equal(await page.locator('#poly-feedback').innerText(),
          'Ievieto −2 abās x vietās un pievērs uzmanību mīnusam pirms otrā x.');
        await answer.fill(startMode === '#show-practice' ? '-6' : '−6');
        await answer.press('Enter');
        assert.equal(await page.locator('#poly-feedback').innerText(), 'Pareizi!');
        assert.equal(await page.locator('#poly-worked').innerText(), 'f(−2) = (−2)³ − (−2) = −8 + 2 = −6.');
        assert.ok(await point.evaluate(p => document.querySelector('#poly-curve').isPointInStroke(
          new DOMPoint(p.cx.baseVal.value, p.cy.baseVal.value))));
        const label = lesson.locator('#poly-points text');
        assert.equal(await label.textContent(), '(−2; −6)');
        const bounds = await label.boundingBox();
        assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width);
        if (width === 375 && process.env.POLY_PHONE_CAPTURE) {
          await lesson.evaluate(el => el.scrollIntoView({block:'start'}));
          await page.screenshot({path:process.env.POLY_PHONE_CAPTURE});
        }
        await explorer.click();
        assert.equal(await formula.inputValue(), expression);
        assert.ok(await curve.isVisible());
        assert.equal(await curve.getAttribute('d'), plot);
        await family('rational').click();
        assert.ok(await note.isHidden());
        for (const mode of modes) {
          await page.locator(mode).click();
          assert.equal(await page.locator(mode).getAttribute('aria-pressed'), 'true');
          assert.equal(await page.locator('#workshop-title').innerText(), 'Racionālo funkciju darbnīca');
          assert.ok(await page.locator('#practice-view').isVisible());
          assert.equal(await page.locator('#practice-type').inputValue(), 'domain');
        }
      }
    }
    await page.close();
  }
});

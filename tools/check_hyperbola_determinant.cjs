const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const { chromium } = require('playwright');

function studentGraph(page) {
  return page.evaluate(() => ({
    formula: document.querySelector('#student-formula').value,
    k: document.querySelector('#k').value,
    bounds: document.querySelector('#graph').dataset.bounds,
    left: document.querySelector('#negative-x-branch').getAttribute('d'),
    right: document.querySelector('#positive-x-branch').getAttribute('d'),
    grid: document.querySelector('#show-grid').checked,
  }));
}

async function checkDrawing(page, b) {
  // Calibrate from the labelled ticks and the drawn x-axis, independently of the lesson's model.
  const drawing = await page.locator('#det-graph').evaluate((svg, b) => {
    const ticks = Array.from(svg.querySelectorAll('#det-axes text'));
    const tick = (anchor, label) => ticks.find(t => t.getAttribute('text-anchor') === anchor && t.textContent === label);
    const x0 = Number(tick('middle', '0').getAttribute('x'));
    const xUnit = (Number(tick('middle', '2').getAttribute('x')) - x0) / 2;
    const y0 = svg.querySelector('#det-axes path').getPointAtLength(0).y;
    const yUnit = (Number(tick('end', '0').getAttribute('y')) - Number(tick('end', '2').getAttribute('y'))) / 2;
    const point = (x, y) => new DOMPoint(x0 + x*xUnit, y0 - y*yUnit);
    const curves = Array.from(svg.querySelectorAll('#det-curves path'));
    const asymptotes = svg.querySelector('#det-guides path');
    const hole = svg.querySelector('#det-hole');
    const mark = svg.querySelector('#det-points circle:not(#det-hole)');
    const centre = point(-1, 2);
    const centred = (circle, p) => circle && circle.cx.baseVal.value === p.x && circle.cy.baseVal.value === p.y;
    const correctSides = curves.every((curve, index) => {
      const total = curve.getTotalLength();
      for (let length = 0; length <= total; length += 2) {
        const p = curve.getPointAtLength(length);
        if (b === 2) {
          if (Math.abs(p.y - centre.y) > 0.01) return false;
        } else {
          const side = index === 0 ? -1 : 1;
          if (Math.sign(p.x - centre.x) !== side || Math.sign(centre.y - p.y) !== side * Math.sign(b - 2)) return false;
        }
      }
      return true;
    });
    return {
      correctSides,
      count: curves.length,
      left: curves[0].isPointInStroke(point(-2, 4-b)),
      right: curves.at(-1).isPointInStroke(point(0, b)),
      hole: Boolean(centred(hole, centre) && hole.r.baseVal.value > 0),
      crossesHole: curves.some(p => p.isPointInStroke(centre)),
      guides: Boolean(asymptotes),
      guideLabels: svg.querySelector('#det-guides').textContent,
      mark: Boolean(centred(mark, point(0, b))),
      scale: [x0, xUnit, y0, yUnit],
    };
  }, b);
  assert.equal(drawing.count, b === 2 ? 1 : 2);
  assert.ok(drawing.correctSides, 'Each curve stays in its quadrant, or on y = 2 for the cancelled fraction');
  assert.ok(drawing.left && drawing.right && drawing.mark, 'Curve and marked point for b = ' + b);
  assert.equal(drawing.hole, b === 2);
  assert.equal(drawing.crossesHole, false);
  assert.equal(drawing.guides, b !== 2);
  if (b !== 2) assert.equal(drawing.guideLabels, 'x = −1y = 2');
  return drawing.scale;
}

test('Explore the determinant and return to the student hyperbola', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const url = pathToFileURL(path.resolve(__dirname, '..', 'index.html'));
  url.searchParams.set('analytics', 'off');
  for (const [width, height] of [[375, 560], [1200, 850]]) {
    await t.test(width + ' px', async t => {
      const page = await browser.newPage({ viewport: { width, height }, isMobile: width === 375, hasTouch: width === 375 });
      t.after(() => page.close());
      await page.goto(url.href);
      await page.locator('#show-explorer').click();
      await page.locator('#student-formula').fill('−0,5/x');
      await page.locator('#student-formula').press('Enter');
      await page.locator('#zoom-in').click();
      await page.locator('#pan-right').click();
      await page.locator('#show-grid').uncheck();
      const before = await studentGraph(page);
      assert.equal(before.formula, '−0,5/x');
      assert.ok(before.left && before.right && !before.grid);
      await page.locator('#open-determinant').click();
      const slider = page.locator('#det-slider');
      let scale;
      for (const [b, keys] of [[1, []], [2, Array(10).fill('ArrowRight')], [3, ['End']], [1, ['Home']]]) {
        for (const key of keys) await slider.press(key);
        assert.equal(await slider.inputValue(), String(b));
        assert.equal(await page.locator('#det-numerator').textContent(), '2x + ' + b);
        assert.equal(await page.locator('#det-simplified').textContent(), b === 2 ? '= 2, ja x ≠ −1' : ', x ≠ −1');
        assert.equal(await page.locator('#det-calculation').textContent(), 'Δ = ad − bc = 2 − b = 2 − '+b+' = '+['1','0','−1'][b-1]);
        const explanation = await page.locator('#det-reading').innerText();
        assert.match(explanation, [/II kvadrantā.*IV kvadrantā/, /saucējs ir nulle.*Vertikālas asimptotas nav/, /III kvadrantā.*I kvadrantā/][b-1]);
        assert.ok(explanation.includes('(0; ' + b + ')'));
        const currentScale = await checkDrawing(page, b);
        if (scale) assert.deepEqual(currentScale, scale);
        scale = currentScale;
        for (const element of [slider, page.locator('#det-graph')]) {
          const box = await element.boundingBox();
          assert.ok(box && box.width > 0 && box.height > 0 && box.x >= 0 && box.y >= 0 &&
            box.x + box.width <= width && box.y + box.height <= height, 'Slider and graph fit together');
        }
      }
      await page.getByText('Kāpēc tā notiek?', {exact:true}).click();
      assert.ok(await page.getByText('b − 2 = −Δ', {exact:true}).isVisible());
      await page.getByRole('button', {name:'Atgriezties pie savas formulas', exact:true}).click();
      assert.equal(await page.locator('#determinant-lesson').isVisible(), false);
      assert.deepEqual(await studentGraph(page), before);
    });
  }
});

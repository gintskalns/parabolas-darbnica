const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const { chromium } = require('playwright');

test('Mobile coefficient controls stay on screen with the live curve', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const url = pathToFileURL(path.resolve(__dirname, '..', 'index.html'));
  url.searchParams.set('analytics', 'off');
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
      const checkFit = async () => {
        for (const selector of [input, slider, '#graph']) {
          const box = await page.locator(selector).boundingBox();
          assert.ok(box && box.width > 0 && box.height > 0 && box.y >= -1 &&
            box.y + box.height <= height + 1 && box.x >= -1 && box.x + box.width <= width + 1,
            family + ' ' + selector + ' at ' + width + '×' + height + ': ' + JSON.stringify(box));
        }
      };
      await checkFit();
      const before = await page.locator(curve).getAttribute('d');
      const formula = await page.locator('#student-formula').inputValue();
      await page.locator(slider).press('ArrowRight');
      await checkFit();
      assert.notEqual(await page.locator(curve).getAttribute('d'), before);
      assert.notEqual(await page.locator('#student-formula').inputValue(), formula);
    }
    await page.setViewportSize({ width: 1200, height: 850 });
    await page.waitForSelector('#graph-figure', {state:'visible'});
    assert.equal(await page.locator('.mobile-power-editor').isVisible(), false);
    await page.close();
  }
});

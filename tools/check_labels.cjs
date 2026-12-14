// Run with: node tools/check_labels.cjs. The pinned Playwright package and its
// Chromium headless shell are installed separately by the Practice checks workflow.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { checkPracticeFeedback } = require('./check_practice_feedback.cjs');

const workshop = pathToFileURL(path.resolve(__dirname, '..', 'index.html'));
workshop.searchParams.set('analytics', 'off');

// Expected labels also confirm that the student actually opened the intended graph.
const cards = [
  { graph: 'garden', title: 'Dobes laukums', scenarios: [
    { preset: 'garden', question: 'Tev ir 20 m žoga', labels: ['(2; 16)', '(5; 25)'] },
    { formula: '−x²+6x', labels: ['(1,2; 5,76)', '(3; 9)'] },
    { formula: '−x²+7x', labels: ['(1,4; 7,84)', '(3,5; 12,25)'] },
    { formula: '−x²+0.7x', labels: ['(0,14; 0,0784)', '(0,35; 0,1225)'] },
    { formula: '−x²+25x', labels: ['(5; 100)', '(12,5; 156,25)'] },
  ] },
  { graph: 'garden', title: 'Bumbas metiens', scenarios: [
    { preset: 'ball', question: 'Bumbu izmet taisni augšup', labels: ['(0; 0)', '(1; 5)', '(2; 0)'] },
  ] },
  { graph: 'garden', title: 'Kur atrodas antenas fokuss?', scenarios: [
    { preset: 'antenna', question: 'Antenas šķīvja diametrs ir 2 m', labels: ['(−1; 0,25)', '(0; 0)', 'P(1; 0,25)', 'F(0; 1)', 'Q(1; −1)', 'Direktrise y = −1', '1,25 m'] },
  ] },
  { graph: 'garden', title: 'Ratiņu atrašanās vieta', scenarios: [
    { formula: 'x²−3x+2', labels: ['(1; 0)', '(2; 0)'] },
    { formula: '−2x²+8x', labels: ['(1; 6)', '(2; 8)'] },
    { formula: '0.3x²−2.5x+4', labels: ['(1; 1,8)', '(2; 0,2)'] },
    { formula: '−0.5x²+3x−1', labels: ['(1; 1,5)', '(2; 3)'] },
  ] },
  { graph: 'bucket', title: '12 litru spaiņa piepildīšanas laiks', scenarios: [
    { preset: 'bucket', question: 'Tukšā 12 litru spainī', labels: ['(2; 6)', '(4; 3)'] },
  ] },
  { graph: 'bucket', title: '120 km brauciens', scenarios: [
    { preset: 'train', question: 'Vilcienam jānobrauc 120 km', labels: ['(60; 2)', '(80; 1,5)'] },
  ] },
  { graph: 'bucket', title: 'Rezistora jauda pie 6 V', scenarios: [
    { preset: 'resistor', question: 'Spriegums uz rezistora ir nemainīgs', labels: ['(12; 3)', '(18; 2)', '2 W'] },
  ] },
  { graph: 'bucket', title: 'Trauka piepildīšanas laiks', scenarios: [
    { formula: '5/x', labels: ['(2; 2,5)', '(4; 1,25)'] },
    { formula: '2/x', labels: ['(2; 1)', '(4; 0,5)'] },
    { formula: '0.5/x', labels: ['(2; 0,25)', '(4; 0,125)'] },
    { formula: '100/x', labels: ['(2; 50)', '(4; 25)'] },
    { formula: '1.234/x', labels: ['(2; 0,617)', '(4; 0,3085)'] },
  ] },
  { graph: 'bucket', title: 'Platformas nolaišanās', scenarios: [
    { formula: '−6/x', labels: ['(2; −3)', '(4; −1,5)'] },
    { formula: '−1.5/x', labels: ['(2; −0,75)', '(4; −0,375)'] },
  ] },
  { graph: 'cube', title: 'Kastes tilpums', scenarios: [
    { formula: 'x^3', labels: ['(2; 8)', '(4; 64)'] },
  ] },
  { graph: 'cube', title: 'Četru trauku kopējā ietilpība', scenarios: [
    { formula: 'x^3+2x+1', labels: ['(2; 13)', '(4; 73)'] },
  ] },
];

const families = { garden: 'Parabola', bucket: 'Hiperbola', cube: 'Polinoms' };

async function openGraph(page, card, scenario) {
  await page.goto(workshop.href);
  await page.getByRole('button', { name: 'Izpēti funkciju', exact: true }).click();
  await page.getByRole('button', { name: families[card.graph], exact: true }).click();
  if (scenario.formula) {
    const input = page.getByLabel('Sava formula', { exact: true });
    await input.fill(scenario.formula);
    await input.press('Enter');
    assert.equal(await page.locator('#formula-feedback').innerText(), '');
  }
  const panel = page.locator('#' + card.graph + '-card');
  await panel.locator(':scope > summary').click();
  if (scenario.preset) {
    await panel.locator('.example-source').selectOption({ label: 'Gatavie piemēri' });
    const radio = panel.locator('input[value="' + scenario.preset + '"]');
    if (await radio.isChecked()) await panel.getByRole('radio', { checked: false }).first().check();
    const title = panel.locator('label').filter({ has: page.locator('input[value="' + scenario.preset + '"]') }).locator('span');
    const fits = await title.evaluate(span => {
      const row = span.parentElement.getBoundingClientRect();
      const text = span.getBoundingClientRect();
      return text.width > row.width / 2 && text.right <= row.right + 1;
    });
    assert.ok(fits, 'The example title should use the space beside the radio and fit inside its row.');
    if (page.viewportSize().width === 375) await title.tap();
    else await title.click();
    assert.ok(await radio.isChecked(), 'Selecting the title should check its radio.');
    assert.ok((await panel.locator(':scope > p').innerText()).startsWith(scenario.question));
  }
  page.once('dialog',d=>d.accept());
  if (scenario.preset==='train' || card.graph==='cube') {
    // The full numeric labels now require an intentional reveal.
    await panel.getByRole('button',{name:'Atsegt risinājumu grafikā'}).click();
  } else await panel.getByRole('button', { name: 'Parādīt piemēru grafikā' }).click();
  const svg = panel.locator('figure svg');
  await svg.waitFor({ state: 'visible' });
  assert.equal(await svg.locator('title').textContent(), card.title);
  await page.evaluate(() => document.fonts.ready);
  return svg;
}

// The curve and point labels on these charts share the SVG's viewBox coordinates.
function measureLabels(svg, graph) {
  const view = svg.viewBox.baseVal;
  const curve = svg.querySelector('#' + graph + '-curve');
  const length = curve.getTotalLength();
  if (!(length > 0)) throw new Error('The curve is empty.');

  // Include both ends. Adjacent samples are at most one SVG unit apart.
  const intervals = Math.ceil(length);
  const samples = Array.from({ length: intervals + 1 }, (_, i) =>
    curve.getPointAtLength(length * i / intervals));
  const results = [];
  const selector = graph === 'practice' ? '.student-point-label' : '.example-point-label';
  for (const label of svg.querySelectorAll(selector)) {
    if (!label.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const box = label.getBBox();
    // Practice markers translate their labels. Measure all boxes in the curve's coordinates.
    const transform = svg.getScreenCTM().inverse().multiply(label.getScreenCTM());
    const {x,y} = new DOMPoint(box.x,box.y).matrixTransform(transform);
    const {width,height} = box;
    const right = x + width, bottom = y + height;
    const outside = x < view.x || y < view.y || right > view.x + view.width || bottom > view.y + view.height;
    const margin = 2;
    const intersects = samples.some(p =>
      p.x >= x - margin && p.x <= right + margin && p.y >= y - margin && p.y <= bottom + margin);
    results.push({ text: label.textContent, left: x, top: y, right, bottom, outside, intersects });
  }
  return results;
}

function checkLabelSpacing(labels, current, failures) {
  for (const [i, label] of labels.entries()) {
    for (let j = 0; j < i; j++) {
      const other = labels[j];
      // The shortest distance between boxes uses the gaps on both axes.
      // If their vertical intervals overlap, only the horizontal gap separates the texts.
      const horizontalGap = Math.max(0, label.left - other.right, other.left - label.right);
      const verticalGap = Math.max(0, label.top - other.bottom, other.top - label.bottom);
      const sameRow = verticalGap === 0;
      const required = sameRow ? 16 : 4;
      const distance = Math.hypot(horizontalGap, verticalGap);
      if (distance < required) {
        const measure = sameRow ? 'same-row horizontal gap' : 'box gap';
        failures.push(current + ' | labels "' + label.text + '" and "' + other.text + '" | ' +
          measure + ' ' + distance.toFixed(2) + ' SVG units (minimum ' + required + ')');
      }
    }
  }
}

// Measure on screen so a stretched diagram fails even if the labels still say 1.25 m.
function antennaDistancesMatch(svg) {
  const toFocus = svg.querySelector('#rim-to-focus'), toFoot = svg.querySelector('#rim-to-directrix');
  const directrix = svg.querySelector('#antenna-directrix');
  const endpoint = (line, end) => new DOMPoint(line['x'+end].baseVal.value, line['y'+end].baseVal.value)
    .matrixTransform(line.getScreenCTM());
  const p = endpoint(toFocus, 1), f = endpoint(toFocus, 2), start = endpoint(toFoot, 1), q = endpoint(toFoot, 2);
  const left = endpoint(directrix, 1), right = endpoint(directrix, 2);
  const close = (a,b) => Math.abs(a-b) < 0.01; // CSS pixels
  const metre = p.x-f.x;
  return metre > 0 && close(p.x,start.x) && close(p.y,start.y) &&
    close(q.x,p.x) && close(q.y,left.y) && close(left.y,right.y) && left.x < q.x && q.x < right.x &&
    close(q.y-f.y,2*metre) && close(q.y-p.y,1.25*metre) && close(Math.hypot(p.x-f.x,p.y-f.y),1.25*metre);
}

async function checkWidth(browser, width, failures) {
  const context = await browser.newContext({ viewport: { width, height: 812 }, offline: true, serviceWorkers: 'block',
    hasTouch: width === 375, colorScheme: width === 375 ? 'dark' : 'light' });
  let current = width + ' px';
  let labels = 0, scenarios = 0;
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    page.on('console', message => {
      if (message.type() === 'error') failures.push(current + ' | console: ' + message.text());
    });
    page.on('pageerror', error => failures.push(current + ' | page: ' + error.message));
    context.on('request', request => {
      if (/^https?:/.test(request.url())) failures.push(current + ' | network: ' + request.url());
    });
    page.on('websocket', socket => failures.push(current + ' | WebSocket: ' + socket.url()));

    for (const card of cards) {
      for (const scenario of card.scenarios) {
        current = [card.title, scenario.formula || 'library/' + scenario.preset, width + ' px'].join(' | ');
        const svg = await openGraph(page, card, scenario);
        const results = await svg.evaluate(measureLabels, card.graph);
        if (scenario.preset === 'antenna') {
          assert.equal(results.filter(label => label.text === '1,25 m').length, 2, 'Both segments need a length label.');
          assert.ok(await svg.evaluate(antennaDistancesMatch), 'PF and PQ must both measure 1.25 m on equal-scale axes.');
        }
        for (const expected of scenario.labels) {
          if (!results.some(label => label.text === expected)) failures.push(current + ' | missing label "' + expected + '"');
        }
        for (const result of results) {
          const label = current + ' | label "' + result.text + '"';
          if (result.outside) failures.push(label + ' extends outside the SVG');
          if (result.intersects) failures.push(label + ' intersects the curve (2 SVG units of clearance required)');
        }
        checkLabelSpacing(results, current, failures);
        labels += results.length;
        scenarios++;
      }
    }
  } catch (error) {
    throw new Error(current + ' | ' + error.message, { cause: error });
  } finally {
    await context.close();
  }
  console.log(width + ' px: ' + scenarios + ' scenarios, ' + labels + ' visible labels');
}

async function main() {
  const browser = await chromium.launch();
  const failures = [];
  try {
    await checkPracticeFeedback(browser, workshop, measureLabels, checkLabelSpacing);
    for (const width of [375, 1200]) await checkWidth(browser, width, failures);
  } finally {
    await browser.close();
  }
  if (failures.length) throw new Error(failures.join('\n'));
  console.log('PASS: all labels inside the SVG and clear of curves and other labels. No browser errors or network requests.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

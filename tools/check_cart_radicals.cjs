// Read the worked solution through the same form and example button as a student.
const assert = require('node:assert/strict');
const path = require('node:path');
const { before, after, test } = require('node:test');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const workshop = pathToFileURL(path.resolve(__dirname, '..', 'index.html'));
workshop.searchParams.set('analytics', 'off');
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

const examples = [
  {
    formula: '2x²−0,5x',
    discriminant: 'D = (−0,5)² − 4·2·0 = 0,25. √D = 0,5.',
    substitution: 't = (0,5 ± 0,5) ÷ 4, tātad t = 0 vai t = 0,25.',
  },
  {
    formula: '2x²−1',
    discriminant: 'D = 0² − 4·2·(−1) = 8. √D ≈ 2,8284.',
    substitution: 't ≈ (0 ± 2,8284) ÷ 4, tātad t ≈ −0,7071 vai t ≈ 0,7071.',
  },
  {
    // The radical is rational but its displayed value is rounded to four places.
    formula: '2x²−0,12345x',
    discriminant: 'D = (−0,12345)² − 4·2·0 = 0,0152399025. √D ≈ 0,1235.',
    substitution: 't ≈ (0,12345 ± 0,1235) ÷ 4, tātad t = 0 vai t ≈ 0,0617.',
  },
];

for (const example of examples) {
  test('Cart worked solution for ' + example.formula, async t => {
    const page = await browser.newPage();
    t.after(() => page.close());
    await page.goto(workshop.href);
    await page.getByRole('button', { name: 'Izpēti funkciju', exact: true }).click();
    const input = page.getByLabel('Sava formula', { exact: true });
    await input.fill(example.formula);
    await input.press('Enter');
    assert.equal(await page.locator('#formula-feedback').innerText(), '');
    const card = page.locator('#garden-card');
    await card.locator(':scope > summary').click();
  page.once('dialog',d=>d.accept());
    await card.getByRole('button', { name: 'Parādīt piemēru grafikā' }).click();
    assert.equal(await page.locator('#graph-title').innerText(), 'Ratiņu atrašanās vieta');

    const step = await card.locator('#garden-steps > li').last().innerText();
    const lines = [
      step.match(/D = [^.]+\. √D [^.]+\./u)?.[0],
      step.match(/Izmantojam formulu [^.]+\. Ievietojot skaitļus, [^.]+\./u)?.[0],
    ];
    for (const line of lines) t.diagnostic(line ?? step);
    assert.deepEqual(lines, [
      example.discriminant,
      'Izmantojam formulu t = (−b ± √D) ÷ (2a). Ievietojot skaitļus, ' + example.substitution,
    ]);
  });
}

const assert = require('node:assert/strict');
const {test} = require('node:test');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

const url = new URL(process.env.WORKSHOP_URL || pathToFileURL(path.resolve(__dirname,'..','index.html')));
url.searchParams.set('analytics','off');

// Click the first visible word, away from the checkbox itself. Check all wrapped lines.
async function clickLabel(page, name) {
  const box = page.getByRole('checkbox',{name,exact:true});
  const label = box.locator('..');
  await label.scrollIntoViewIfNeeded();
  const before = await box.isChecked();
  const point = await label.evaluate(el => {
    const walker = document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    let first;
    while (walker.nextNode()) {
      if (!walker.currentNode.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      for (const rect of range.getClientRects()) {
        if (rect.left<0 || rect.right>innerWidth+1 || rect.top<0 || rect.bottom>innerHeight+1)
          throw Error('Clipped checkbox text: '+el.innerText);
        first ??= {x:rect.left+6,y:rect.top+rect.height/2};
      }
    }
    return first;
  });
  await page.mouse.click(point.x,point.y);
  assert.equal(await box.isChecked(),!before,name);
}

// Read the labelled coordinates from the axes and compare them to the drawn circles.
async function checkPowerPoints(page, expected) {
  const group = page.locator('#given-point');
  assert.deepEqual(await group.locator('text:visible').allTextContents(),
    expected.map(([x,y])=>'('+String(x).replace('-','−')+'; '+String(y).replace('-','−')+')'));
  const actual = await group.evaluate(g => {
    const axes = document.querySelector('#practice-axes');
    function units(pos,axis,anchor,offset) {
      const ticks = [...axes.querySelectorAll('text[text-anchor="'+anchor+'"]')];
      const coord = n => Number(ticks.find(t=>t.textContent===String(n)).getAttribute(axis))-offset;
      return (pos-coord(0))/(coord(1)-coord(0));
    }
    return [...g.querySelectorAll('circle')].map(c=>
      [units(c.cx.baseVal.value,'x','middle',0),units(c.cy.baseVal.value,'y','end',5)]);
  });
  assert.deepEqual(actual,expected);
}

for (const width of [375,1200]) test('Three point controls at '+width+' px', async t => {
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  const page = await browser.newPage({viewport:{width,height:812}, reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  await page.goto(url.href);
  await page.locator('.family-picker button[value="rational"]').click();
  await page.locator('#show-practice').click();
  await page.getByLabel('Vingrinājuma veids').selectOption('powers');
  const label = 'Parādīt punktus pie x = −2 un x = 2';
  const power = page.getByRole('checkbox',{name:label});
  const help = 'Abi punkti atrodas uz izvēlētās funkcijas grafika. Katra punkta otrā koordināta ir y vērtība attiecīgajā tabulas ailē.';
  assert.equal(await page.locator('#power-points-help').innerText(),help);
  const formula = page.locator('#power-graph-choice'), curve = page.locator('#practice-curve');
  await formula.selectOption({label:'y = 8/x³'});
  assert.equal(await power.isChecked(),false);
  await clickLabel(page,label);
  await checkPowerPoints(page,[[-2,-1],[2,1]]);
  await formula.selectOption({label:'y = 8/x²'});
  await checkPowerPoints(page,[[-2,2],[2,2]]);
  const pathBefore = await curve.getAttribute('d');
  assert.ok(pathBefore && await curve.isVisible());
  await clickLabel(page,label);
  assert.equal(await page.locator('#given-point circle, #given-point text').count(),0);
  assert.ok(await curve.isVisible());
  assert.equal(await curve.getAttribute('d'),pathBefore);

  await page.locator('.family-picker button[value="parabola"]').click();
  await page.locator('#show-practice').click();
  await page.getByLabel('Vingrinājuma veids').selectOption('roots');
  assert.equal(await page.locator('#practice-function').innerText(),'y = x² − 3x + 2');
  const answer = page.locator('#practice-answer'), feedback = page.locator('#practice-feedback');
  async function grade(text) {
    await answer.fill(text);
    await page.locator('#practice-check').click();
  }
  await grade('1');
  assert.equal(await feedback.innerText(),'Nepareizi. Vari mēģināt vēlreiz.\nViena sakne ir pareiza. Pārbaudi otru.');
  const labels = page.locator('#student-points g text:visible');
  assert.deepEqual(await labels.allTextContents(),['(1; 0)']);
  async function onCurve() {
    return page.locator('#student-points g').evaluateAll(groups => groups.map(g => {
      const {e:x,f:y} = g.transform.baseVal.consolidate().matrix;
      return document.querySelector('#practice-curve').isPointInStroke(new DOMPoint(x,y));
    }));
  }
  assert.deepEqual(await onCurve(),[true]);
  const rootLabel = 'Parādīt grafikā manu sakņu pārbaudi';
  await clickLabel(page,rootLabel);
  assert.equal(await labels.count(),0);
  await grade('0');
  assert.deepEqual(await labels.allTextContents(),['(0; 0)','(0; 2)']);
  assert.deepEqual(await onCurve(),[false,true]);
  const comparison = page.locator('#student-comparison');
  assert.match(await comparison.innerText(),/Minējums.*\(0; 0\)/);
  assert.match(await comparison.innerText(),/Uz parabolas.*\(0; 2\)/);
  assert.match(await page.locator('#practice-scale').innerText(),/minējums ir uz x ass.*faktisko y pie tā paša x/);
  await grade('1; 2');
  assert.equal(await feedback.innerText(),'Pareizi!');

  await page.locator('#show-explorer').click();
  await page.locator('#student-formula').fill('x² − 3x + 2');
  await page.locator('#student-formula').press('Enter');
  await page.locator('#point-x').fill('12');
  const marker = page.locator('#point-marker'), fit = page.locator('#fit-points');
  assert.ok(await marker.isHidden());
  const fitLabel = 'Iekļaut arī pārbaudāmo punktu P';
  assert.match(await page.locator('#fit-help').innerText(),/«Pārbaudi punktu» ievadi x/);
  await fit.click();
  assert.ok(await marker.isVisible());
  assert.equal(await page.locator('#point-coordinates').innerText(),'P(12; 110)');
  const range = page.locator('#viewport-range'), withP = await range.innerText();
  await clickLabel(page,fitLabel);
  assert.equal(await range.innerText(),withP);
  assert.ok(await marker.isVisible());
  await fit.click();
  const withoutP = await range.innerText();
  assert.notEqual(withoutP,withP);
  await page.locator('#point-x').fill('20');
  await fit.click();
  assert.equal(await range.innerText(),withoutP);
  assert.ok(await marker.isHidden());
  assert.ok(await page.locator('#vertex-marker').isVisible());
  for (const id of ['root-marker-1','root-marker-2','y-intercept-marker'])
    assert.ok(await page.locator('#'+id).isVisible(),id);
});

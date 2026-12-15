const assert = require('node:assert/strict');
const path = require('node:path');
const {test} = require('node:test');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

// Use the axis ticks as a ruler. A correct label alone does not establish where a line was drawn.
async function checkGraph(dialog, x, y, h, k) {
  const measured = await dialog.locator('#shift-graph').evaluate((svg, {x,y,h,k}) => {
    const ticks = [...svg.querySelectorAll('#shift-axes text')];
    function tick(anchor, value) {
      return ticks.find(t => t.getAttribute('text-anchor') === anchor && t.textContent === String(value));
    }
    const x0 = Number(tick('middle',0).getAttribute('x'));
    const axes = svg.querySelector('#shift-axes path');
    const y0 = axes.getPointAtLength(axes.getTotalLength()).y;
    const xTick = ticks.find(t => t.dataset.axis==='x' && Number(t.dataset.value)>0);
    const yTick = ticks.find(t => t.dataset.axis==='y' && Number(t.dataset.value)>0);
    const X = v => x0 + v*(xTick.getAttribute('x')-x0)/Number(xTick.dataset.value);
    const Y = v => y0 + v*(yTick.getAttribute('y')-tick('end',0).getAttribute('y'))/Number(yTick.dataset.value);
    const [vertical,horizontal] = svg.querySelectorAll('#shift-guides line');
    const lines = [vertical.x1,vertical.x2,horizontal.y1,horizontal.y2].map(length=>length.baseVal.value);
    const curves = [...svg.querySelectorAll('#shift-branches path')];
    const branches = curves.map((curve,i) => {
      const side = i===0 ? -1 : 1;
      const sample = new DOMPoint(X(h+side),Y(k+2*side));
      if (!curve.isPointInStroke(sample)) return false;
      for (let d=0; d<=curve.getTotalLength(); d++) {
        const p = curve.getPointAtLength(d);
        if (side*(p.x-X(h))<=0 || side*(Y(k)-p.y)<=0) return false;
      }
      return true;
    });
    const labels = [...svg.querySelectorAll('#shift-guides text')];
    const boxes = labels.map(label=>label.getBBox());
    const [a,b] = boxes;
    return {
      positions:lines.every((v,i)=>Math.abs(v-(i<2?X(x):Y(y)))<0.01),
      branches, labels:labels.map(t=>t.textContent),
      readable:boxes.every(r=>r.x>=0 && r.y>=0 && r.x+r.width<=350 && r.y+r.height<=280) &&
        (a.x+a.width<b.x || b.x+b.width<a.x || a.y+a.height<b.y || b.y+b.height<a.y)
    };
  }, {x,y,h,k});
  assert.ok(measured.positions, 'Both lines land at the entered coordinates');
  assert.deepEqual(measured.branches, [true,true]);
  assert.deepEqual(measured.labels, ['x = '+x,'y = '+y].map(s=>s.replace('-','−')));
  assert.ok(measured.readable, 'Each line label has its own visible space');
}

test('Place, check and correct the two asymptotes of a shifted hyperbola', async t => {
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  for (const width of [375,1200]) await t.test(width+' px', async t => {
    const page = await browser.newPage({viewport:{width,height:800}, isMobile:width===375, hasTouch:width===375});
    t.after(()=>page.close());
    const errors = [];
    page.on('pageerror', e=>errors.push(e.message));
    const url = pathToFileURL(path.resolve(__dirname,'..','index.html'));
    url.searchParams.set('analytics','off');
    await page.goto(url.href);
    await page.getByRole('button',{name:'Hiperbola',exact:true}).click();
    await page.getByRole('button',{name:'Risini pats',exact:true}).click();
    const types = page.getByLabel('Vingrinājuma veids');
    await types.selectOption('shift');
    const dialog = page.getByRole('dialog',{name:'Pārbīdi hiperbolu'});
    const x = dialog.getByLabel('Vertikālā taisne x =');
    const y = dialog.getByLabel('Horizontālā taisne y =');
    const picker = dialog.getByLabel('Funkcija',{exact:true});
    assert.equal(await picker.inputValue(),'y = 2/(x − 1) + 3');
    assert.equal(await x.inputValue(),'');
    assert.equal(await y.inputValue(),'');
    assert.equal(await dialog.locator('#shift-guides line').count(),0);
    await x.fill('−1');
    await y.fill('3');
    await checkGraph(dialog,-1,3,1,3);
    assert.equal(await dialog.locator('#shift-feedback').innerText(),'');
    await dialog.getByRole('button',{name:'Pārbaudīt',exact:true}).click();
    assert.equal(await dialog.locator('#shift-x-note').innerText(),'Pie kuras x vērtības x − 1 ir nulle?');
    assert.equal(await dialog.locator('#shift-y-note').innerText(),'Horizontālā taisne ir pareiza.');
    await x.fill('1');
    assert.equal(await y.inputValue(),'3');
    assert.equal(await dialog.locator('#shift-verdict').innerText(),'Atbilde mainīta. Pārbaudi vēlreiz.');
    assert.equal(await x.getAttribute('aria-invalid'),'false');
    await x.press('Enter');
    assert.equal(await dialog.locator('#shift-verdict').innerText(),'Pareizi!');
    await checkGraph(dialog,1,3,1,3);
    const solution = dialog.locator('#shift-solution');
    assert.equal(await solution.locator('ol').isVisible(),false);
    page.once('dialog',d=>d.accept());
    await solution.locator('summary').click();
    assert.match(await solution.innerText(),/Pie x = 1 saucējs x − 1 ir nulle/);
    assert.match(await solution.innerText(),/Pie x = 11 .* = 3,2\./);
    assert.match(await solution.innerText(),/Pie x = 101 .* = 3,02\./);

    await picker.selectOption({label:'y = 2/(x + 2) − 1'});
    assert.equal(await x.inputValue(),'');
    assert.equal(await y.inputValue(),'');
    assert.equal(await solution.locator('ol').isVisible(),false);
    await x.fill('−2');
    await y.fill('-1');
    await y.press('Enter');
    assert.equal(await dialog.locator('#shift-verdict').innerText(),'Pareizi!');
    await checkGraph(dialog,-2,-1,-2,-1);
    assert.equal(await dialog.evaluate(el=>el.scrollWidth>el.clientWidth),false);
    await dialog.getByRole('button',{name:'Atgriezties pie vingrinājumiem'}).click();
    assert.equal(await types.inputValue(),'point');
    await page.getByRole('button',{name:'Parabola',exact:true}).click();
    await page.getByRole('button',{name:'Risini pats',exact:true}).click();
    assert.equal(await page.locator('#workshop-title').innerText(),'Parabolas darbnīca');
    assert.equal(await types.inputValue(),'roots');
    assert.equal(await dialog.isVisible(),false);
    assert.deepEqual(errors,[]);
  });
});

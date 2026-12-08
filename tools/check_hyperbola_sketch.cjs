const assert = require('node:assert/strict');
const path = require('node:path');
const {test} = require('node:test');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

// Compare the actual drawings before using either as the student's answer.
async function inspectSketch(svg) {
  return svg.evaluate(graph => {
    const curve = graph.lastElementChild;
    const paths = [...curve.querySelectorAll('path')];
    const join = curve.querySelector('line');
    const horizontal = [...graph.querySelectorAll('line')].filter(l => l.y1.baseVal.value === l.y2.baseVal.value);
    const vertical = [...graph.querySelectorAll('line')].filter(l => l.x1.baseVal.value === l.x2.baseVal.value);
    const x = n => vertical[n+3].x1.baseVal.value;
    const y = n => horizontal[3-n].y1.baseVal.value;
    const hits = (p, a, b) => p.isPointInStroke(new DOMPoint(x(a), y(b)));
    const joinEnds = join && [new DOMPoint(join.x1.baseVal.value,join.y1.baseVal.value),
      new DOMPoint(join.x2.baseVal.value,join.y2.baseVal.value)];
    return {
      axes: [...graph.querySelectorAll('text')].map(t=>t.textContent),
      branches: paths.map(p=>p.getAttribute('d')),
      hits: [hits(paths[0],-1,-2), hits(paths[1],1,2)],
      separated: paths.every((p,i) => {
        for (let d=0; d<=p.getTotalLength(); d++) {
          const point = p.getPointAtLength(d);
          if ((i===0 ? point.x>=x(0) : point.x<=x(0))) return false;
        }
        return true;
      }),
      joined: Boolean(join), validJoin: !join || (hits(join,0,0) &&
        paths.every((p,i)=>p.isPointInStroke(joinEnds[i]))),
      // Screen-space separation of the two branches closest to the y axis.
      gap: (paths[1].getPointAtLength(0).x-paths[0].getPointAtLength(0).x)*graph.getScreenCTM().a,
      viewBox: graph.getAttribute('viewBox')
    };
  });
}

test('Choose a sketch and correct the explanation for y = 2/x', async t => {
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  for (const width of [375,1200]) await t.test(width+' px', async t => {
    const page = await browser.newPage({viewport:{width,height:760},isMobile:width===375,hasTouch:width===375});
    t.after(()=>page.close());
    const errors = [];
    page.on('pageerror', e=>errors.push(e.message));
    const url = new URL(process.env.WORKSHOP_URL || pathToFileURL(path.resolve(__dirname,'..','index.html')));
    url.searchParams.set('analytics','off');
    await page.goto(url.href);
    await page.getByRole('button',{name:'Hiperbola',exact:true}).click();
    await page.getByRole('button',{name:'Risini pats',exact:true}).click();
    const picker = page.getByLabel('Vingrinājuma veids');
    const dialog = page.getByRole('dialog',{name:'Atrodi kļūdu grafikā'});
    for (const correct of ['A','B']) {
      // Control only the coin toss for this attempt; leave other application randomness intact.
      await page.evaluate(value => {
        const original = Math.random;
        Math.random = () => { Math.random = original; return value; };
      }, correct === 'A' ? 0.1 : 0.9);
      await picker.selectOption('sketch');
      const cards = dialog.locator('.sketch-pair label');
      const wrong = correct === 'A' ? 'B' : 'A';
      const graphs = await Promise.all([0,1].map(i=>inspectSketch(cards.nth(i).locator('svg'))));
      assert.deepEqual(graphs.map(g=>g.joined),[correct==='B',correct==='A']);
      assert.deepEqual(graphs[0].branches, graphs[1].branches);
      assert.equal(graphs[0].viewBox,graphs[1].viewBox);
      for (const g of graphs) {
        assert.ok(g.axes.includes('x') && g.axes.includes('y') && g.validJoin && g.separated && g.gap>18);
        assert.deepEqual(g.hits,[true,true]);
      }
      assert.equal(await dialog.locator('input:checked').count(),0);
      assert.ok(await dialog.evaluate(el=>el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth));
      const boxes = await Promise.all([0,1].map(i=>cards.nth(i).boundingBox()));
      assert.ok(boxes.every(b => b.x>=0 && b.x+b.width<=width && b.y>=0 && b.y+b.height<=760));
      assert.ok(Math.abs(boxes[0].width-boxes[1].width)<1 && boxes[1].x>boxes[0].x);
      if (process.env.SKETCH_SCREENSHOT && width===375 && correct==='A') {
        await page.screenshot({path:process.env.SKETCH_SCREENSHOT});
      }
      const choice = value=>dialog.locator('input[name="sketch"][value="'+value+'"]');
      const reason = value=>dialog.locator('input[name="reason"][value="'+value+'"]');
      const check = dialog.getByRole('button',{name:'Pārbaudīt'});
      const note = dialog.locator('#sketch-form').getByRole('status');
      const example = dialog.locator('#sketch-example');
      assert.ok(await dialog.locator('#sketch-repair').isHidden());
      assert.ok(await example.isHidden());
      await check.click();
      assert.match(await note.innerText(),/Izvēlies skici/);
      await choice(wrong).check();
      await check.click();
      assert.equal(await note.innerText(),'Nepareizi. Vari mēģināt vēlreiz.\nApskati vietu, kur līnija šķērso y asi. Kāda tur ir x vērtība?');
      await choice(correct).check();
      await reason('zero').check();
      await check.click();
      assert.equal(await note.innerText(),'Nepareizi. Vari mēģināt vēlreiz.\nSkice ir pareiza. Pārbaudi, vai 2 var dalīt ar 0.');
      assert.ok(await choice(correct).isChecked());
      await reason('division').check();
      assert.ok(await example.isHidden());
      await check.click();
      assert.equal(await dialog.locator('#sketch-feedback').innerText(),'Pareizi!');
      assert.ok(await choice(correct).isChecked());
      assert.ok(await example.isVisible());
      // Check the rendered lines so that hidden text or joined equations cannot pass.
      assert.deepEqual((await example.innerText()).split('\n'), [
        'Pie x = −0,1: 2 ÷ (−0,1) = −20',
        'Pie x = 0,1: 2 ÷ 0,1 = 20',
        'Tuvojoties nullei, kreisais zars iet lejup, bet labais — augšup.',
      ], width + ' px, correct sketch ' + correct);
      const repair = dialog.locator('#sketch-repair');
      const wrongSvg = cards.nth(wrong==='A' ? 0 : 1).locator('svg');
      assert.ok(await repair.isVisible());
      await repair.locator('select').selectOption('point');
      await repair.getByRole('button').click();
      assert.match(await repair.innerText(), /šķērso y asi/);
      assert.equal((await inspectSketch(wrongSvg)).joined,true);
      await repair.locator('select').selectOption({label:'Noņemt nogriezni starp zariem'});
      await repair.getByRole('button').click();
      const fixed = await inspectSketch(wrongSvg);
      assert.deepEqual(fixed.branches,graphs[0].branches);
      assert.ok(fixed.separated && !fixed.joined);
      assert.match(await repair.innerText(), /Izlabots!/);
      assert.ok(await example.isVisible());
      await dialog.getByRole('button',{name:'Atgriezties pie vingrinājumiem'}).click();
      assert.equal(await picker.inputValue(),'point');
      assert.equal(await page.getByRole('button',{name:'Hiperbola',exact:true}).getAttribute('aria-pressed'),'true');
    }
    assert.deepEqual(errors,[]);
  });
});

// Run the applied graph and rotation checks in the existing Practice checks job.
require('./check_lesson_variants.cjs');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const {openExerciseMenu} = require('./exercise_menu.cjs');

const url = new URL(process.env.WORKSHOP_URL || pathToFileURL(path.resolve(__dirname,'..','index.html')));
url.searchParams.set('analytics','off');

// Convert the positions of two labelled ticks into CSS pixels, then divide by their value difference.
async function measure(page, selector) {
  const axes = page.locator(selector);
  await axes.waitFor({state:'visible'});
  const titles = await axes.evaluate(group=>[...group.ownerSVGElement.querySelectorAll('text')]
    .filter(t=>t.getBoundingClientRect().width>0).map(t=>t.textContent.split(' · ')[0]));
  for (const axis of ['x','y']) assert.ok(titles.includes(axis),selector+' lacks '+axis);
  const lengths = await axes.evaluate(group => {
    const labels = [...group.querySelectorAll('text')];
    return ['x','y'].map(axis => {
      const horizontal = axis === 'x';
      const ticks = labels.filter(t => (t.dataset.axis === axis ||
        (!t.dataset.axis && t.getAttribute('text-anchor') === (horizontal?'middle':'end'))) &&
        /^−?\d+(?:[,.]\d+)?$/.test(t.textContent));
      const first = ticks[0], last = ticks.at(-1);
      const screen = t => new DOMPoint(t.x.baseVal[0].value,t.y.baseVal[0].value).matrixTransform(t.getScreenCTM());
      const value = t => Number(t.textContent.replace('−','-').replace(',','.'));
      const a = screen(first), b = screen(last);
      return Math.hypot(a.x-b.x,a.y-b.y)/Math.abs(value(first)-value(last));
    });
  });
  // Only these applied models use distinct quantities on the two scales.
  const independent = ['#garden-axes','#bucket-axes','#cube-axes','#rational-life-axes','#trip-axes','#printer-axes'].includes(selector)
    && await axes.getAttribute('data-independent')==='true';
  assert.ok(lengths.every(v => Number.isFinite(v) && v>0) && (independent || Math.abs(lengths[0]-lengths[1])<=1),
    selector+' units in CSS px: '+lengths);
  return lengths;
}

for (const width of [375,1200]) test('Graph units and animation preference at '+width+' px', async t => {
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  const page = await browser.newPage({viewport:{width,height:812}});
  page.setDefaultTimeout(5000);
  await page.goto(url.href);
  const choose = f => page.locator('.family-picker button[value="'+f+'"]').click();
  const explore = () => page.locator('#show-explorer').click();
  const practice = () => page.locator('#show-practice').click();
  const type = key => page.locator('#practice-type').selectOption(key);
  async function preference() {
    assert.equal(await page.title(),'Matemātikas laboratorija');
    const label = page.locator('label[for="motion"]');
    await label.scrollIntoViewIfNeeded();
    assert.equal(await label.innerText(),'Punktu parādīšanās animācija');
    assert.ok(await label.evaluate(el => el.scrollWidth<=el.clientWidth+1 && el.getBoundingClientRect().right<=innerWidth));
    assert.deepEqual(await page.locator('#motion option').allTextContents(),['Pēc ierīces','Ieslēgta','Izslēgta']);
    assert.equal(await page.locator('#motion').inputValue(),'off');
  }
  await choose('rational'); await explore();
  await page.locator('#motion').selectOption('off');
  await preference(); await page.reload(); await preference();
  for (const f of ['parabola','hyperbola','polynomial','rational']) {
    await choose(f); await explore(); await preference(); await measure(page,'#scales');
  }
  const gridStyle = await page.locator('#graph').evaluate(svg => {
    const grid = svg.querySelector('#grid');
    const y = [...svg.querySelectorAll('#scales text')].find(label => label.textContent === 'y');
    const label = y.getBoundingClientRect();
    const major = grid.querySelector('.plot-grid-major'), minor = grid.querySelector('.plot-grid-minor');
    return {
      gap: grid.getBoundingClientRect().top - label.bottom,
      topMargin: label.top - svg.getBoundingClientRect().top,
      major: parseFloat(getComputedStyle(major).strokeWidth),
      minor: parseFloat(getComputedStyle(minor).strokeWidth)
    };
  });
  assert.ok(gridStyle.topMargin >= 0 && gridStyle.gap >= 2, JSON.stringify(gridStyle));
  assert.ok(gridStyle.minor > 0 && gridStyle.minor < gridStyle.major && gridStyle.major < 1);

  // Recover the coordinate transform from the visible tick labels and probe the rendered path.
  const geometry = () => page.locator('#scales').evaluate(group => {
    function coord(axis,n) {
      const ticks = [...group.querySelectorAll('[data-axis="'+axis+'"]')];
      const position = t => t[axis].baseVal[0].value - (axis==='y'?5:0);
      const a=ticks[0], b=ticks.at(-1);
      return position(a)+(n-Number(a.dataset.value))*(position(b)-position(a))/(Number(b.dataset.value)-Number(a.dataset.value));
    }
    const p=(x,y)=>new DOMPoint(coord('x',x),coord('y',y));
    const curve=document.querySelector('#power-sum-curve');
    const screen=q=>q.matrixTransform(group.getScreenCTM());
    const a=screen(p(0,0)), b=screen(p(1,1));
    const window = document.querySelector('#plot-clip rect');
    return {turns:[[-1,-3],[1,5]].map(([x,y])=>window.isPointInFill(p(x,y)) && curve.isPointInStroke(p(x,y))),
      branches:(curve.getAttribute('d')?.match(/M/g)||[]).length, diagonal:[-1,0,1].every(x=>curve.isPointInStroke(p(x,x))),
      angle:Math.atan2(a.y-b.y,b.x-a.x)*180/Math.PI};
  });
  const rational=await geometry();
  assert.deepEqual(rational.turns,[true,true]); assert.equal(rational.branches,2);
  t.diagnostic('Rational explorer CSS px/unit (x,y): '+(await measure(page,'#scales')).join(', '));
  if (width===375 && process.env.GRAPH_SCREENSHOT) {
    await page.locator('#graph-figure').evaluate(el=>el.scrollIntoView({block:'center'}));
    await page.screenshot({path:process.env.GRAPH_SCREENSHOT});
  }
  await choose('parabola'); await explore();
  await page.locator('#student-formula').fill('y = x'); await page.locator('#student-formula').press('Enter');
  const line=await geometry(); assert.ok(line.diagonal); assert.ok(Math.abs(line.angle-45)<0.1);
  await choose('parabola'); await explore();
  for (const id of ['zoom-in','pan-left','pan-up','zoom-out','zoom-reset','fit-points']) {
    await page.locator('#'+id).click(); await measure(page,'#scales');
  }
  await page.setViewportSize({width:width===375?1200:375,height:812}); await measure(page,'#scales');
  await page.setViewportSize({width,height:812});
  await practice();
  await page.locator('#student-task').fill('x² = 4'); await page.locator('#student-task').press('Enter');
  await measure(page,'#equation-panel #scales');
  await page.locator('#explore-difference').click();
  for (const [family,id] of [['parabola','garden'],['hyperbola','bucket'],['polynomial','cube']]) {
    await choose(family); await explore();
    if (id==='cube') {
      await page.locator('#student-formula').fill('x³');
      await page.locator('#student-formula').press('Enter');
    }
    const card=page.locator('#'+id+'-card');
    await card.locator('summary').first().click();
    if (id!=='cube') page.once('dialog',d=>d.accept());
    await card.getByRole('button',{name:'Parādīt piemēru grafikā'}).click();
    await measure(page,'#'+id+'-axes');
  }
  await practice(); await measure(page,'#poly-axes');
  await page.locator('#poly-type').selectOption('construction');
  await page.locator('#poly-simple-factor').selectOption('(x + 2)');
  await page.locator('#poly-double-factor').selectOption('(x − 1)²');
  await page.locator('#poly-scale').fill('−2');
  await page.locator('#poly-value-form button[type=submit]').click();
  t.diagnostic('Construction CSS px/unit (x,y): '+(await measure(page,'#poly-axes')).join(', '));
  await choose('rational'); await explore();
  const stories = page.locator('#rational-life');
  await stories.locator('summary').first().click();
  for (const [story,answer] of [['trip','Nē'],['tiles','Četras reizes'],['printers','2 h']]) {
    await stories.locator('#rational-story').selectOption(story);
    await stories.locator('#rational-prediction').selectOption(answer);
    await stories.getByRole('button',{name:'Pārbaudīt paredzējumu'}).click();
    t.diagnostic(story+' CSS px/unit (x,y): '+(await measure(page,'#rational-life-axes')).join(', '));
  }
  await practice(); await type('printer');
  await page.locator('#printer-hours').fill('12');
  await page.locator('#printer-hours').press('Enter');
  t.diagnostic('Printer practice CSS px/unit (x,y): '+(await measure(page,'#printer-axes')).join(', '));
  await openExerciseMenu(page);
  await type('trip');
  await page.locator('#trip-size').fill('20');
  await page.locator('#trip-size').press('Enter');
  await measure(page,'#trip-axes');
  await openExerciseMenu(page);
  for (const [family,mode] of [['parabola','roots'],['parabola','symmetry'],['hyperbola','point'],['rational','domain'],['rational','powers']]) {
    await choose(family); await practice(); await type(mode); await measure(page,'#practice-axes');
  }
  await choose('parabola'); await practice();
  for (const id of ['guess','basket']) {
    await type(id); await measure(page,'#'+id+'-axes');
    await page.keyboard.press('Escape');
  }
  await choose('hyperbola'); await explore();
  await page.locator('#intersection-card summary').first().click(); await measure(page,'#intersection-axes');
  await page.locator('#open-determinant').click(); await measure(page,'#det-axes');
  await page.locator('#determinant-lesson button').last().click(); await practice(); await type('shift');
  await measure(page,'#shift-axes'); await page.keyboard.press('Escape'); await type('sketch');
  for (const svg of await page.locator('#sketch-lesson svg').all()) {
    // The sketch spans −3…3 in each direction. Adjacent grid lines are one unit apart.
    assert.ok(await svg.isVisible());
    for (const axis of ['x','y']) assert.ok(await svg.getByText(axis,{exact:true}).isVisible());
    const [x,y]=await svg.evaluate(el=>{
      const lines=[...el.querySelectorAll('g[opacity] line')];
      return [true,false].map(vertical=>{
        const pair=lines.filter(l=>(l.x1.baseVal.value===l.x2.baseVal.value)===vertical).slice(0,2);
        const [a,b]=pair.map(l=>new DOMPoint(l.x1.baseVal.value,l.y1.baseVal.value).matrixTransform(l.getScreenCTM()));
        return Math.hypot(b.x-a.x,b.y-a.y);
      });
    });
    assert.ok(x>0 && y>0 && Math.abs(x-y)<=1);
  }
});


const assert = require('node:assert/strict');
const {test} = require('node:test');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

async function checkLayout(page,card) {
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(await card.locator('svg').evaluate(svg=>[...svg.querySelectorAll('text')].filter(el=>{
    const b=el.getBBox(), view=svg.viewBox.baseVal;
    return b.x<0 || b.y<0 || b.x+b.width>view.width || b.y+b.height>view.height;
  }).map(el=>el.textContent)),[]);
}
// Use the axis ticks to verify the marker coordinates on the actual SVG path.
async function checkGraph(card, expected) {
  const readings = await card.locator('svg').evaluate(svg=>{
    function value(axis, pixel) {
      const [first, second] = svg.querySelectorAll('text[data-axis="'+axis+'"]');
      const pixelOf = el => Number(el.getAttribute(axis)) - (axis==='y' ? 5 : 0);
      const ratio = (pixel-pixelOf(first))/(pixelOf(second)-pixelOf(first));
      return Number(first.dataset.value) + ratio*(Number(second.dataset.value)-Number(first.dataset.value));
    }
    const path=svg.querySelector('[data-curve] path, [data-pace-curve]'), length=path.getTotalLength();
    return [...svg.querySelectorAll('[data-curve] circle, [data-pace-point]')].map(point=>{
      const x=Number(point.getAttribute('cx')), y=Number(point.getAttribute('cy'));
      let distance=Infinity;
      for(let i=0;i<=length;i+=0.25) {
        const sample=path.getPointAtLength(i);
        distance=Math.min(distance,Math.hypot(x-sample.x,y-sample.y));
      }
      return [value('x',x),value('y',y),distance];
    });
  });
  assert.equal(readings.length,expected.length);
  readings.forEach(([x,y,d],i)=>{
    assert.ok(Math.abs(x-expected[i][0])<0.0001 && Math.abs(y-expected[i][1])<0.0001 && d<0.3);
  });
}

for (const width of [375,1200]) test('Matīsa skrējiena laboratorija at '+width+' px', async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:812},hasTouch:true});
  page.setDefaultTimeout(4500);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const url=pathToFileURL(resolve(__dirname,'../index.html'));
  url.searchParams.set('analytics','off');
  await page.goto(url.href);
  async function open(family,key) {
    await page.locator('.family-picker button[value='+family+']').click();
    await page.locator('#show-practice').click();
    await page.locator('#skill-picker summary').click();
    await page.locator('#skill-picker a[href="#prasme=running.'+key+'"]').click();
    await page.locator('#run-'+key).waitFor();
    assert.equal(await page.locator('#practice-type').inputValue(),key);
    return page.locator('#run-'+key);
  }
  async function slide(panel,value) {
    const slider=panel.getByRole('slider');
    await slider.fill(value);
  }
  const pace=await open('hyperbola','pace');
  const predictions=pace.locator('[data-answer]');
  const helps=pace.locator('details.pace-help');
  await helps.first().locator('summary').first().click();
  assert.ok(await helps.first().locator('details p').isHidden());
  await helps.first().locator('details summary').click();
  assert.match(await helps.first().innerText(),/60 ÷ 10 = 6 min/);
  await predictions.nth(0).fill('6:00');
  await pace.locator('[data-predict]').click();
  assert.match(await pace.locator('figcaption').innerText(),/60 ÷ 10 = 6:00 min\/km/);
  const slider=pace.getByRole('slider'), svg=pace.locator('svg');
  async function checkSpeed(v, reading) {
    assert.equal(await slider.inputValue(),String(v));
    const display=String(v).replace('.',',');
    assert.equal(await pace.locator('output').innerText(),display+' km/h');
    assert.equal(await pace.locator('[data-pace-label]').textContent(),'('+display+'; '+reading+')');
    assert.ok((await pace.locator('figcaption').innerText()).endsWith(reading+' min/km'));
    await checkGraph(pace,[[v,60/v]]);
    await checkLayout(page,pace);
  }
  async function drag(speed,method) {
    await svg.evaluate(el=>el.scrollIntoView({block:'center'}));
    const [start,end]=await svg.evaluate((el,target)=>{
      const marker=el.querySelector('circle'), [a,b]=el.querySelectorAll('[data-axis=x]');
      const step=(b.x.baseVal[0].value-a.x.baseVal[0].value)/(+b.dataset.value-a.dataset.value);
      const project=(x,y)=>new DOMPoint(x,y).matrixTransform(el.getScreenCTM()).toJSON();
      return [project(marker.cx.baseVal.value,marker.cy.baseVal.value),
        project(a.x.baseVal[0].value+(target-a.dataset.value)*step,marker.cy.baseVal.value+40)];
    },speed);
    if (method==='mouse') {
      await page.mouse.move(start.x,start.y);
      await page.mouse.down();
      await page.mouse.move(end.x,end.y,{steps:10});
      await page.mouse.up();
    } else {
      const session=await page.context().newCDPSession(page);
      const send=(type,points)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:points});
      await send('touchStart',[{x:start.x,y:start.y}]);
      for (let i=1;i<=8;i++) await send('touchMove',[{x:start.x+(end.x-start.x)*i/8,y:start.y+(end.y-start.y)*i/8}]);
      await send('touchEnd',[]);
      await session.detach();
    }
  }
  const stored=()=>page.evaluate(()=>JSON.stringify(localStorage));
  const draftBeforeDrag=await stored();
  await checkSpeed(10,'6:00');
  await drag(12,'mouse'); await checkSpeed(12,'5:00');
  await drag(11,'touch'); await checkSpeed(11,'5:27');
  assert.match(await pace.locator('figcaption').innerText(),/60 ÷ 11 ≈ 5:27/);
  await slider.press('ArrowRight'); await checkSpeed(11.1,'5:24');
  await slider.press('Home'); await checkSpeed(6,'10:00');
  await slider.press('End'); await checkSpeed(18,'3:20');
  assert.equal(await predictions.nth(0).inputValue(),'6:00');
  assert.equal(await stored(),draftBeforeDrag);
  assert.ok(await pace.locator('[data-save]').isDisabled());
  await slider.fill('11');
  if (process.env.PACE_GRAPH_CAPTURES) {
    const dir=process.env.PACE_GRAPH_CAPTURES;
    require('node:fs').mkdirSync(dir,{recursive:true});
    await pace.locator('figure').screenshot({path:resolve(dir,'pace-'+width+'.png')});
  }
  await predictions.nth(1).fill('5,30');
  await pace.locator('[type=submit]').click();
  assert.match(await pace.locator('[data-feedback]').innerText(),/Kādu minūtes daļu veido 30 sekundes/);
  await predictions.nth(1).fill('11');
  await pace.locator('[type=submit]').click();
  assert.match(await pace.locator('[data-feedback]').innerText(),/viena kilometra laiku minūtēs.*nākamajā laukā/);
  const inverseState=await stored();
  await helps.last().locator('summary').first().click();
  assert.ok(await helps.last().locator('ol').isHidden());
  await helps.last().locator('details summary').click();
  assert.match(await helps.last().innerText(),/30 ÷ 60 = 0,5.*5 [+] 0,5 = 5,5.*60 ÷ 5,5 ≈ 10,91/s);
  assert.equal(await stored(),inverseState);
  await predictions.nth(1).fill(width===375?'5,5':'5.5');
  await predictions.nth(2).fill(width===375?'10,91':'10.91');
  await pace.locator('[type=submit]').click();
  assert.match(await pace.locator('[data-feedback]').innerText(),/^Pareizi!/);
  assert.match(await pace.locator('svg').textContent(),/Temps \(min\/km\).*Ātrums \(km\/h\)/);
  const hill=await open('parabola','hill');
  const inputs=hill.locator('[data-answer]');
  const values=['2','380','0','80','0','4'];
  for(const [i,v] of values.entries()) await inputs.nth(i).fill(v);
  await hill.locator('[type=submit]').click();
  assert.match(await hill.locator('[data-feedback]').innerText(),/Salīdzini starta un virsotnes/);
  assert.match(await hill.locator('svg').textContent(),/Starts: 300 m.*380 m/);
  await hill.locator('[data-save]').click();
  await inputs.nth(2).fill('80');
  await hill.locator('[type=submit]').click();
  assert.equal(await hill.locator('[data-feedback]').innerText(),'Pareizi!');
  assert.match(await hill.locator('figcaption').innerText(),/4 %/);
  const path=hill.locator('[data-curve] path');
  const before=await path.getAttribute('d');
  await slide(hill,'40');
  assert.notEqual(await path.getAttribute('d'),before);
  assert.match(await hill.locator('figcaption').innerText(),/finišs ir 300 m.*340 m.*2 %/);
  assert.match(await hill.locator('svg').textContent(),/Augstums virs jūras līmeņa \(m\).*Horizontālais attālums \(km\)/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await hill.locator('[data-save]').click();
  await page.reload();
  await page.locator('#notebook summary').first().click();
  const cards=page.locator('#work-list article').filter({hasText:'Saglabāts mēģinājums'});
  await cards.nth(1).waitFor();
  assert.equal(await cards.count(),2);
  assert.match(await cards.first().innerText(),/Pareizi!.*D\+ \(m\) — 80/s);
  await page.locator('#work-filter').selectOption('errors');
  assert.equal(await cards.count(),1);
  await cards.getByRole('button',{name:'Atvērt mēģinājumu'}).click();
  assert.equal(await inputs.nth(2).inputValue(),'0');
  assert.deepEqual(errors,[]);
});

for (const width of [375,1200]) test('Matīss compares his plan and the required moving pace at '+width+' px', async t=>{
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  const page = await browser.newPage({viewport:{width,height:812}});
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  const url = pathToFileURL(resolve(__dirname,'../index.html'));
  url.searchParams.set('analytics','off');
  async function open(family, key) {
    await page.goto(url.href);
    await page.locator('.family-picker button[value='+family+']').click();
    await page.locator('#show-practice').click();
    await page.locator('#skill-picker summary').click();
    await page.locator('#skill-picker a[href="#prasme=running.'+key+'"]').click();
    const card = page.locator('#run-'+key);
    await card.waitFor();
    return card;
  }
  const reserve = await open('polynomial','reserve');
  const times = reserve.locator('input[type=text]');
  for (const x of [0,3,6]) await reserve.locator('input[value="'+x+'"]').check();
  await reserve.locator('select').nth(0).selectOption({label:'0 < x < 3'});
  await reserve.locator('select').nth(1).selectOption({label:'3 < x < 6'});
  await times.nth(0).fill('11');
  await times.nth(1).fill('23');
  await times.nth(1).press('Enter');
  assert.match(await reserve.locator('[data-feedback]').innerText(),/Matīss šeit atpaliek par minūti/);
  await reserve.locator('[data-save]').click();
  await times.nth(1).fill('25');
  await times.nth(1).press('Enter');
  assert.equal(await reserve.locator('[data-feedback]').innerText(),'Pareizi!');
  await reserve.locator('[data-save]').click();
  assert.match(await reserve.locator('svg').textContent(),/Laika rezerve pret plānu \(min\).*Veiktā distance \(km\).*\(2; \+1\).*\(4; −1\)/);
  await checkGraph(reserve,[[2,1],[4,-1]]);
  await checkLayout(page,reserve);
  await page.reload();
  await page.locator('#notebook summary').first().click();
  const saved = page.locator('#work-list article').filter({hasText:'Saglabāts mēģinājums'});
  await saved.nth(1).waitFor();
  assert.equal(await saved.count(),2);
  assert.match(await saved.first().innerText(),/Pareizi!.*4 km \(min\) — 25/s);
  await page.locator('#work-filter').selectOption('errors');
  assert.equal(await saved.count(),1);
  assert.match(await saved.innerText(),/Nepareizi.*4 km \(min\) — 23/s);
  await saved.getByRole('button',{name:'Atvērt mēģinājumu'}).click();
  assert.equal(await times.nth(1).inputValue(),'23');
  const climb = await open('rational','climb');
  const graph = climb.locator('svg');
  const stop = climb.locator('[data-stop]'), slider = climb.locator('[data-distance]');
  await slider.fill('4');
  const point=graph.locator('circle');
  const px=await point.getAttribute('cx');
  await slider.fill('6');
  assert.notEqual(await point.getAttribute('cx'),px);
  const cx=await point.getAttribute('cx'), cy=await point.getAttribute('cy');
  const curve=graph.locator('[data-curve] path');
  const initial=await curve.getAttribute('d');
  assert.match(await climb.locator('figcaption').innerText(),/5:30 min\/km/);
  await checkGraph(climb,[[6,5.5]]);
  await stop.selectOption('12');
  assert.equal(await slider.inputValue(),'6');
  assert.equal(await point.getAttribute('cx'),cx);
  assert.ok(+await point.getAttribute('cy')>+cy);
  assert.notEqual(await curve.getAttribute('d'),initial);
  assert.match(await climb.locator('figcaption').innerText(),/5:00 min\/km/);
  assert.match(await graph.textContent(),/Atlikušā posma temps \(min\/km\).*Kāpuma garums \(km\)/);
  await checkGraph(climb,[[6,5]]);
  await checkLayout(page,climb);
  const fields=climb.locator('[data-answer]');
  for (const [i,v] of ['24','132','5:30','120','5:30'].entries()) await fields.nth(i).fill(v);
  await fields.last().press('Enter');
  assert.match(await climb.locator('[data-feedback]').innerText(),/132 minūtēm pietura aizņem 12/);
  await fields.last().fill('5:00');
  await fields.last().press('Enter');
  assert.equal(await climb.locator('[data-feedback]').innerText(),'Pareizi!');
  const clock=climb.locator('[data-clock]');
  await clock.fill('10:38:24');await clock.press('Enter');
  assert.match(await climb.locator('[data-clock-feedback]').innerText(),/Pieskaiti starta laiku/);
  await clock.fill('17:38:24');await clock.press('Enter');
  assert.match(await climb.locator('[data-clock-feedback]').innerText(),/Pareizi!.*638,4 min.*17:38:24.*01:08:24/);
  assert.equal(await climb.locator('[data-feedback]').innerText(),'Pareizi!');
  assert.deepEqual(errors,[]);
});

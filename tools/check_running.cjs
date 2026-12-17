const assert = require('node:assert/strict');
const {test} = require('node:test');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const {openExerciseMenu} = require('./exercise_menu.cjs');
require('./hill_cases.cjs');
require('./running_coach_browser.cjs');
require('./exercise_view_browser.cjs');
require('./linear_explorer_browser.cjs');

async function checkLayout(page,card) {
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(await card.locator('figure svg').evaluate(svg=>[...svg.querySelectorAll('text')].filter(el=>{
    const b=el.getBBox(), view=svg.viewBox.baseVal;
    return b.x<0 || b.y<0 || b.x+b.width>view.width || b.y+b.height>view.height;
  }).map(el=>el.textContent)),[]);
}
// Use the axis ticks to verify the marker coordinates on the actual SVG path.
async function checkGraph(card, expected) {
  const readings = await card.locator('figure svg').evaluate(svg=>{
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

async function checkRaceFacts(page,card) {
  const facts=card.locator('#spartathlon-facts');
  assert.equal(await page.locator('#spartathlon-facts').count(),1);
  assert.ok(await facts.isVisible());
  assert.equal(await facts.locator('details[open]').count(),0);
  const stored=()=>page.evaluate(()=>JSON.stringify([sessionStorage,localStorage]));
  const before=await stored();
  await facts.locator(':scope > summary').press('Enter');
  assert.match(await facts.innerText(),/8:35 min\/km.*6:03 min\/km/s);
  const topics=facts.locator('details');
  assert.equal(await topics.count(),5);
  const archive=topics.last().locator('summary');
  if (page.viewportSize().width===375) await archive.tap(); else await archive.click();
  assert.equal(await topics.last().locator('time:visible').count(),36);
  await checkLayout(page,card);
  if (process.env.HILL_CAPTURES) {
    const name=await card.getAttribute('id');
    await facts.screenshot({path:resolve(process.env.HILL_CAPTURES,name+'-facts-'+page.viewportSize().width+'.png')});
  }
  assert.equal(await stored(),before);
}

for (const width of [375,1200]) test('Matīsa skrējiena laboratorija at '+width+' px', async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:812},hasTouch:true});
  page.on('dialog',dialog=>{
    if (dialog.type()==='confirm' && dialog.message().startsWith('Šajā skatā')) return dialog.accept();
    return dialog.dismiss();
  });
  page.setDefaultTimeout(4500);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const url=pathToFileURL(resolve(__dirname,'../index.html'));
  url.searchParams.set('analytics','off');
  await page.goto(url.href);
  async function open(family,key) {
    await openExerciseMenu(page);
    await page.locator('.family-picker button[value='+family+']').click();
    await openExerciseMenu(page);
    await page.locator('#show-practice').click();
    await page.locator('#skill-picker > summary').click();
    const search=page.locator('#skill-search');
    await search.fill(key==='pace' ? 'Spartatlons' : 'Spartathlon');
    await page.locator('#skill-expand').click();
    const matches=await page.locator('#skill-results a:visible').evaluateAll(links=>links.map(a=>a.hash).sort());
    assert.deepEqual(matches,['climb','hill','pace','reserve','week'].map(id=>'#prasme=running.'+id));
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
  const helps=pace.locator('details.run-help');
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
  const stored=()=>page.evaluate(()=>JSON.stringify(sessionStorage));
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
  assert.ok(await pace.locator('[data-save]').isEnabled());
  await slider.fill('11');
  if (process.env.PACE_GRAPH_CAPTURES) {
    const dir=process.env.PACE_GRAPH_CAPTURES;
    require('node:fs').mkdirSync(dir,{recursive:true});
    await pace.locator('figure').screenshot({path:resolve(dir,'pace-'+width+'.png')});
  }
  await predictions.nth(1).fill('5,30');
  await pace.locator('[type=submit]').click();
  assert.ok(await page.locator('#spartathlon-facts').isHidden());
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
  await checkRaceFacts(page,pace);
  const hill=await open('parabola','hill');
  assert.ok(await page.locator('#spartathlon-facts').isHidden());
  const inputs=hill.locator('[data-answer]');
  const hillPart=id=>hill.locator('#hill-'+id);
  const route=hillPart('count'), comparison=hillPart('height');
  await hill.locator('#hill-hint > summary').click();
  await hill.locator('#hill-worked > summary').click();
  assert.equal(await hill.locator('#hill-worked li').count(),6);
  assert.match(await hillPart('worked').innerText(),/−80 ÷ \(−40\) = 2 km.*80 ÷ 2000 × 100 = 4 %/s);
  await hill.locator('#hill-preview > summary').click();
  await route.fill('1.5');
  await checkGraph(hill,[[1.5,375]]);
  assert.match(await hillPart('reading').innerText(),/h\(1,5\).*375 m/);
  await route.press('ArrowRight');
  await checkGraph(hill,[[1.6,376.8]]);
  await hillPart('show-solution').click();
  await checkGraph(hill,[[0,300],[2,380],[4,300]]);
  await checkLayout(page,hill);
  await hillPart('show-solution').click();
  await hillPart('compare').click();
  await comparison.fill('60');
  await checkGraph(hill,[[0,300],[2,360],[4,300]]);
  await hillPart('compare').click();
  await checkGraph(hill,[[2,380]]);
  assert.deepEqual(await inputs.evaluateAll(fields=>fields.map(f=>f.value)),Array(6).fill(''));
  assert.equal(await hill.locator('[data-feedback]').innerText(),'');
  assert.ok(await hill.locator('[data-save]').isDisabled());
  const values=['2','380','0','80','0','4'];
  for(const [i,v] of values.entries()) await inputs.nth(i).fill(v);
  await route.fill('4');
  await checkGraph(hill,[[4,300]]);
  assert.deepEqual(await inputs.evaluateAll(fields=>fields.map(f=>f.value)),values);
  await hill.locator('[type=submit]').click();
  assert.match(await hill.locator('[data-feedback]').innerText(),/Salīdzini starta un virsotnes/);
  // Neither opening the worked steps nor a failed check reopens a hidden graph solution.
  assert.doesNotMatch(await hill.locator('svg').textContent(),/Starts: 300 m/);
  assert.equal(await route.inputValue(),'4');
  await hill.locator('[data-save]').click();
  await page.waitForSelector('#session-options[data-state=saved]');
  await inputs.nth(2).fill('80');
  await hill.locator('[type=submit]').click();
  assert.equal(await hill.locator('[data-feedback]').innerText(),'Pareizi!');
  await checkRaceFacts(page,hill);
  assert.match(await hill.locator('figcaption').innerText(),/4 %/);
  const path=hill.locator('[data-curve] path');
  await hillPart('compare').click();
  await slide(hill,'80');
  const before=await path.getAttribute('d');
  const ticks=await hill.locator('#hill-axes').textContent();
  await slide(hill,'40');
  assert.equal(await hill.locator('#hill-axes').textContent(),ticks);
  assert.notEqual(await path.getAttribute('d'),before);
  assert.match(await hill.locator('figcaption').innerText(),/Cits paugurs g\(x\).*D\+ = 40 m, D− = 40 m.*finišs ir 300 m.*340 m.*2 %/s);
  assert.match(await hill.locator('svg').textContent(),/Augstums virs jūras līmeņa \(m\).*Horizontālais attālums \(km\)/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await hill.locator('[data-save]').click();
  await page.waitForSelector('#session-options[data-state=saved]');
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
  const page = await browser.newPage({viewport:{width,height:812},hasTouch:width===375});
  page.on('dialog',dialog=>{
    if (dialog.type()==='confirm' && dialog.message().startsWith('Šajā skatā')) return dialog.accept();
    return dialog.dismiss();
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  const url = pathToFileURL(resolve(__dirname,'../index.html'));
  url.searchParams.set('analytics','off');
  async function open(family, key) {
    await page.goto(url.href);
    await openExerciseMenu(page);
    await page.locator('.family-picker button[value='+family+']').click();
    await openExerciseMenu(page);
    await page.locator('#show-practice').click();
    await page.locator('#skill-picker > summary').click();
    await page.locator('#skill-expand').click();
    await page.locator('#skill-picker a[href="#prasme=running.'+key+'"]').click();
    const card = page.locator('#run-'+key);
    await card.waitFor();
    return card;
  }
  const reserve = await open('polynomial','reserve');
  const times = reserve.locator('input[type=text]');
  await reserve.getByLabel('3 km',{exact:true}).check();
  const intervals = reserve.locator('select');
  await intervals.nth(0).selectOption('0 < x < 3');
  await intervals.nth(1).selectOption('3 < x < 6');
  await times.nth(0).fill('12');
  await times.nth(1).fill('24');
  const plannedHint = 'Plānoto laiku aprēķināji pareizi. Tagad ņem vērā grafikā redzamo rezervi.';
  const hints = reserve.getByText(plannedHint,{exact:true});
  assert.equal(await hints.count(),2);
  assert.ok(await hints.first().isVisible() && await hints.last().isVisible());

  const savedState = () => page.evaluate(()=>JSON.stringify(sessionStorage));
  const beforeHelp = await savedState();
  const helps = reserve.locator('details.run-help');
  const workedExamples = [/x − 6 = 0.*0, 3 un 6 km/,/0 < x < 3.*3 < x < 6.*galapunktus neiekļauj/,/12 − 1 = 11 min.*24 − [(]−1[)] = 25 min/s];
  for (const [i,expected] of workedExamples.entries()) {
    const help = helps.nth(i), worked = help.locator('details');
    await help.getByText('Kā risināt?',{exact:true}).click();
    assert.ok(await worked.isVisible());
    assert.equal(await worked.getAttribute('open'),null);
    await worked.getByText('Parādi aprēķinu',{exact:true}).click();
    assert.match(await worked.innerText(),expected);
  }
  assert.equal(await savedState(),beforeHelp);
  assert.ok(await reserve.locator('[data-save]').isEnabled());
  assert.equal(await reserve.locator('[data-feedback]').innerText(),'');
  assert.deepEqual(await reserve.locator('input:checked').evaluateAll(boxes=>boxes.map(box=>box.value)),['3']);
  assert.deepEqual(await times.evaluateAll(fields=>fields.map(f=>f.value)),['12','24']);
  for (const x of [0,6]) await reserve.getByLabel(x+' km',{exact:true}).check();
  assert.deepEqual(await intervals.evaluateAll(fields=>fields.map(f=>f.value)),['0 < x < 3','3 < x < 6']);
  await times.nth(0).fill('11');
  assert.ok(await hints.first().isHidden() && await hints.last().isVisible());
  await times.nth(1).fill('25');
  await times.nth(1).press('Enter');
  assert.ok(await hints.last().isHidden());
  assert.equal(await reserve.locator('[data-feedback]').innerText(),'Pareizi!');
  await checkRaceFacts(page,reserve);

  await times.nth(1).fill('23');
  assert.ok(await page.locator('#spartathlon-facts').isHidden());
  await times.nth(1).press('Enter');
  assert.match(await reserve.locator('[data-feedback]').innerText(),/Matīss šeit atpaliek par minūti/);
  await reserve.locator('[data-save]').click();
  await page.waitForSelector('#session-options[data-state=saved]');
  await times.nth(1).fill('25');
  await times.nth(1).press('Enter');
  assert.equal(await reserve.locator('[data-feedback]').innerText(),'Pareizi!');
  await reserve.locator('[data-save]').click();
  await page.waitForSelector('#session-options[data-state=saved]');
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
  await climb.locator('#climb-preview > summary').click();
  const graph = climb.locator('figure svg');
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
  const draft = ['24','132','5:30','120','5:30'];
  for (const [i,v] of draft.entries()) await fields.nth(i).fill(v);
  const help = climb.getByText('Kā risināt?',{exact:true});
  const calculation = climb.getByText('Parādi aprēķinu',{exact:true});
  const withoutStop = climb.getByText(/132 ÷ 24 = 5,5 min\/km.*5:30 min\/km/);
  const withStop = climb.getByText(/132 − 12 = 120 min.*120 ÷ 24 = 5 min\/km jeb 5:00 min\/km/);
  const beforeClimbHelp = await savedState();
  assert.ok(await calculation.isHidden());
  await help.click();
  assert.ok(await calculation.isVisible() && await withoutStop.isHidden());
  await calculation.click();
  assert.ok(await withoutStop.isVisible() && await withStop.isVisible());
  await calculation.click();
  await help.click();
  assert.deepEqual(await fields.evaluateAll(inputs=>inputs.map(input=>input.value)),draft);
  assert.equal(await savedState(),beforeClimbHelp);
  assert.equal(await climb.locator('[data-feedback]').innerText(),'');
  assert.ok(await climb.locator('[data-save]').isEnabled());
  await fields.last().press('Enter');
  assert.match(await climb.locator('[data-feedback]').innerText(),/132 minūtēm pietura aizņem 12/);
  assert.match(await climb.locator('[data-feedback]').innerText(),/rezultāts bez pieturas/);
  await fields.last().fill('5:00');
  await fields.last().press('Enter');
  assert.equal(await climb.locator('[data-feedback]').innerText(),'Pareizi!');
  await checkRaceFacts(page,climb);
  const clock=climb.locator('[data-clock]');
  const message = climb.locator('[data-clock-feedback]');
  const edited = 'Atbilde mainīta. Pārbaudi vēlreiz.';
  assert.equal(await message.innerText(),'Atbilde vēl nav pārbaudīta.');
  for (const [raw,expected] of [
    ['','Ievadi ierašanās laiku.'],['   ','Ievadi ierašanās laiku.'],
    ['17:61:00','Ievadi laiku formātā hh:mm:ss.'],
    ['10:38:24','Pārbaudi, vai skrējiena ilgumam pieskaitīji starta laiku.'],
    ['17:38:40','Atceries, ka minūtes decimāldaļa jāreizina ar 60.'],
    ['17:38:24','Pareizi!']
  ]) {
    await clock.fill(raw);
    if (raw) assert.equal(await message.innerText(),edited);
    await clock.press('Enter');
    assert.equal(await message.innerText(),expected);
    assert.equal(await climb.locator('[data-feedback]').innerText(),'Pareizi!');
  }
  const calculationText = climb.locator('[data-clock-worked]');
  assert.match(await calculationText.innerText(),/638,4 min.*17:38:24.*01:08:24/);
  await clock.press('Backspace');
  assert.equal(await message.innerText(),edited);
  assert.ok(await calculationText.isHidden());
  assert.equal(await climb.locator('[data-feedback]').innerText(),'Pareizi!');
  await clock.fill('17:38:24');
  await clock.press('Enter');
  await fields.last().fill('5:01');
  assert.equal(await climb.locator('[data-feedback]').innerText(),edited);
  assert.equal(await message.innerText(),'Pareizi!');
  // The KP22 result alone also qualifies. Editing both removes the disclosure.
  const facts=climb.locator('#spartathlon-facts');
  assert.ok(await facts.isVisible());
  await clock.fill('17:38:40');
  assert.ok(await facts.isHidden());
  await clock.fill('17:38:24');
  await clock.press('Enter');
  await checkRaceFacts(page,climb);
  assert.equal(await climb.locator('[data-feedback]').innerText(),edited);
  assert.deepEqual(errors,[]);
});

for (const width of [375,1200]) test('Matīss builds a training week at '+width+' px', async t=>{
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  const page = await browser.newPage({viewport:{width,height:812},hasTouch:width===375});
  page.on('dialog',dialog=>{
    if (dialog.type()==='confirm' && dialog.message().startsWith('Šajā skatā')) return dialog.accept();
    return dialog.dismiss();
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  const url = pathToFileURL(resolve(__dirname,'../index.html'));
  url.searchParams.set('analytics','off');
  await page.goto(url.href);
  await page.getByRole('button',{name:'Lineārā funkcija',exact:true}).click();
  await openExerciseMenu(page);
  await page.locator('#show-practice').click();
  await page.locator('#skill-picker > summary').click();
  await page.locator('#skill-expand').click();
  await page.locator('#skill-picker a[href="#prasme=running.week"]').click();
  const panel = page.locator('#run-week'), fields = panel.locator('[data-answer]');
  const check = panel.getByRole('button',{name:'Pārbaudīt',exact:true});
  const save = panel.locator('[data-save]'), feedback = panel.locator('[data-feedback]');
  const plot = page.locator('#week-plot'), points = plot.locator('[role=button]');
  assert.equal(await panel.locator('[data-days] tr').count(),6);
  assert.deepEqual(await panel.locator('[data-days] tr').allInnerTexts(),
    ['Pirmdiena\t0\t0','Otrdiena\t10\t100','Trešdiena\t8\t120','Ceturtdiena\t10\t200','Piektdiena\t0\t0','Sestdiena\t20\t420']);
  assert.ok(await plot.isHidden());
  const help = panel.locator('form details').first();
  await help.locator('summary').first().click();
  assert.ok(await help.locator('details p').isHidden());
  await help.locator('details summary').click();
  assert.match(await help.innerText(),/150 − 60 = 90.*180 \+ 90b/);
  await help.locator('summary').first().click();
  const totals = await page.evaluate(()=>Array.from({length:4},(_,b)=>lapTotals(3-b,b)));
  assert.deepEqual(totals,[180,270,360,450].map(climb=>({km:12,climb})));
  assert.equal(await page.evaluate(()=>assessTrainingWeek(['12','360','0,5','2']).status),'incorrect');
  assert.equal(await page.evaluate(()=>assessTrainingWeek(['12','360','abc','2']).status),'invalid');
  assert.equal(await page.evaluate(()=>assessTrainingWeek(['12','360','','2']).status),'empty');
  await fields.nth(0).fill('12'); await fields.nth(1).fill('360');
  if (width===375) {
    const enlarged = await page.addStyleTag({content:'html { font-size:21px; }'});
    for (const mobileWidth of [375,320]) {
      await page.setViewportSize({width:mobileWidth,height:812});
      const layout = await panel.evaluate(card=>{
        const table = card.querySelector('table');
        const box = table.getBoundingClientRect(), bounds = card.getBoundingClientRect();
        return {
          overflow:document.documentElement.scrollWidth-innerWidth,
          insideCard:box.left>=bounds.left && box.right<=bounds.right,
          readable:[...table.querySelectorAll('input')].filter(input=>
            parseFloat(getComputedStyle(input).fontSize)>=21 && input.scrollWidth<=input.clientWidth+1
          ).length
        };
      });
      assert.deepEqual(layout,{overflow:0,insideCard:true,readable:2},'Training week at '+mobileWidth+' px with enlarged text');
    }
    await enlarged.evaluate(style=>style.remove());
    await page.setViewportSize({width,height:812});
  }
  await check.click();
  assert.match(await feedback.innerText(),/Pareizi aprēķināts atlikums/);
  // A partially completed week can now be saved without claiming it is correct.
  assert.ok(await save.isEnabled());
  await fields.nth(2).fill('0'); await fields.nth(3).fill('3');
  await check.click();
  assert.match(await feedback.innerText(),/Distances mērķis sasniegts\. Kāpuma ir par 90 m vairāk\. Kā mainītos kāpums, ja vienu B apli aizstātu ar A apli\?/);
  assert.match(await feedback.innerText(),/12 km un 450 m D\+/);
  await save.click();
  await page.waitForSelector('#session-options[data-state=saved]');
  await fields.nth(2).fill('1');
  await fields.nth(3).fill('2');
  await fields.nth(3).press('Enter');
  assert.match(await feedback.innerText(),/^Pareizi!.*12 km un 360 m D\+.*60 km un 1200 m D\+/s);
  assert.equal(await fields.nth(0).inputValue(),'12');
  assert.equal(await fields.nth(1).inputValue(),'360');
  assert.equal(await points.count(),4);
  assert.equal(await plot.locator('[data-points] path, [data-points] line, [data-points] polyline').count(),0);
  assert.match(await plot.innerText(),/B apļu skaits/);
  assert.match(await plot.innerText(),/Svētdienas D\+ \(m\)/);
  assert.equal(await plot.locator('[data-coordinate]').textContent(),'(2; 360)');
  assert.match(await plot.locator('figcaption').innerText(),/A apļi: 1 · B apļi: 2/);
  await checkLayout(page,panel);
  const graphCoordinates = ()=>plot.locator('svg').evaluate(svg=>{
    function fromAxis(axis,position) {
      const [a,b]=svg.querySelectorAll('[data-axis='+axis+']');
      const read=t=>Number(t.getAttribute(axis))-(axis==='y'?5:0);
      return +a.dataset.value+(position-read(a))*(b.dataset.value-a.dataset.value)/(read(b)-read(a));
    }
    return [...svg.querySelectorAll('[role=button]')].map(p=>{
      const {e,f}=p.transform.baseVal.getItem(0).matrix;
      return [Math.round(fromAxis('x',e)),Math.round(fromAxis('y',f))];
    });
  });
  assert.deepEqual(await graphCoordinates(),[[0,180],[1,270],[2,360],[3,450]]);
  if (width===375 && process.env.WEEK_SCREENSHOT) {
    await plot.evaluate(el=>el.scrollIntoView({block:'center'}));
    await page.screenshot({path:process.env.WEEK_SCREENSHOT});
  }
  const effort = panel.locator('[data-effort]');
  assert.match(await effort.innerText(),/noskrēja 60 km.*slodzes kilometrus.*100 kāpuma metriem pieskaita 1 km.*dubļainas/s);
  assert.equal(await effort.locator('[data-effort-formula]').innerText(),'60 + 1200 ÷ 100 = 72 km');
  await checkRaceFacts(page,panel);
  await save.click();
  await page.waitForSelector('#session-options[data-state=saved]');
  await openExerciseMenu(page);
  await page.locator('#show-explorer').click();
  assert.ok(await page.locator('#week-explorer').isVisible());
  const stored = ()=>page.evaluate(()=>JSON.stringify(sessionStorage));
  const before = await stored();
  if (width===375) await points.nth(0).tap(); else await points.nth(0).click();
  assert.match(await plot.locator('figcaption').innerText(),/A apļi: 3 · B apļi: 0/);
  await points.nth(1).focus(); await page.keyboard.press('Enter');
  assert.equal(await points.nth(1).getAttribute('aria-pressed'),'true');
  await page.keyboard.press('Tab'); await page.keyboard.press('Space');
  assert.equal(await plot.locator('[data-coordinate]').textContent(),'(2; 360)');
  assert.equal(await stored(),before);
  await page.locator('#show-practice').click();
  assert.equal(await fields.nth(3).inputValue(),'2');
  await page.reload();
  await page.locator('#notebook summary').first().click();
  const saved = page.locator('#work-list article').filter({hasText:'Saglabāts mēģinājums'});
  await saved.nth(1).waitFor();
  assert.equal(await saved.count(),2);
  assert.match(await saved.first().innerText(),/Pareizi!.*A apļi — 1.*B apļi — 2.*360 m D\+/s);
  assert.match(await saved.last().innerText(),/Nepareizi.*A apļi — 0.*B apļi — 3.*450 m D\+/s);
  await page.locator('#work-filter').selectOption('errors');
  assert.equal(await saved.count(),1);
  await saved.getByRole('button',{name:'Atvērt mēģinājumu'}).click();
  assert.equal(await fields.nth(3).inputValue(),'3');
  assert.match(await feedback.innerText(),/90 m vairāk/);
  assert.ok(await page.locator('#spartathlon-facts').isHidden());

  // The earlier app saved this exact record without a variant ID.
  await page.evaluate(()=>{
    const key = learningPrefix+activeId, legacy = JSON.parse(sessionStorage.getItem(key));
    delete legacy.weekVariant;
    sessionStorage.setItem(key,JSON.stringify(legacy));
  });
  const catalog = await page.evaluate(()=>{
    const layouts = trainingWeeks.map(week=>JSON.stringify([week.days,week.goal,week.lapKm,week.climbA,week.climbB]));
    for (const week of trainingWeeks) {
      const km = week.days.reduce((sum,day)=>sum+day[0],0);
      const climb = week.days.reduce((sum,day)=>sum+day[1],0);
      if (week.days.length!==6 || km+week.sunday.km!==week.goal.km || climb+week.sunday.climb!==week.goal.climb ||
          week.lapKm<=0 || week.climbB<=week.climbA) throw Error('Bad training week totals: '+week.id);
      const solutions = [];
      const count = (week.goal.km-km)/week.lapKm;
      for (let b=0;b<=count;b++) {
        const a = count-b;
        const values = [week.goal.km-km,week.goal.climb-climb,a,b].map(String);
        if (assessTrainingWeek(values,week).status==='correct') solutions.push([a,b]);
      }
      if (JSON.stringify(solutions)!==JSON.stringify([[week.a,week.b]])) throw Error('Expected one solution: '+week.id);
    }
    return {count:trainingWeeks.length,unique:new Set(layouts).size};
  });
  assert.ok(catalog.count>=20);
  assert.equal(catalog.unique,catalog.count);

  const newWeek = panel.getByRole('button',{name:'Jauna treniņu nedēļa',exact:true});
  const visibleGoal = panel.locator('[data-week-goal]');
  const activeWeek = ()=>page.evaluate(()=>trainingWeek(activeWork().weekVariant));
  const readFields = ()=>fields.evaluateAll(inputs=>inputs.map(input=>input.value));
  const seen = [(await activeWeek()).id];
  for (let i=1;i<2*catalog.count;i++) {
    await newWeek.click();
    if (i===1) assert.ok(await page.locator('#spartathlon-facts').isHidden());
    assert.deepEqual(await readFields(),['','','','']);
    assert.equal(await feedback.innerText(),'');
    const week = await activeWeek();
    assert.ok(!seen.slice(-10).includes(week.id), 'Repeated one of the ten most recent weeks at position '+i);
    seen.push(week.id);
    assert.equal(await visibleGoal.innerText(),week.goal.km+' km un '+week.goal.climb+' m D+');
    if (i===1) t.diagnostic('Second issued week: '+JSON.stringify(week));
    if (i===catalog.count-1 || i===catalog.count) {
      await fields.first().fill(String(week.sunday.km));
      const pointer = await page.evaluate(()=>JSON.parse(sessionStorage.getItem(activeKey)).trainingWeek);
      await page.reload();
      assert.equal((await activeWeek()).id,week.id);
      assert.equal(await fields.first().inputValue(),String(week.sunday.km));
      assert.deepEqual(await page.evaluate(()=>trainingWeekSequence),pointer);
    }
    if (week.id===1 && i<catalog.count) {
      for (const [j,value] of ['12','320','1','3'].entries()) await fields.nth(j).fill(value);
      await check.click();
      assert.match(await feedback.innerText(),/Distances mērķis sasniegts.*par 60 m vairāk/s);
      assert.deepEqual(await graphCoordinates(),[[0,200],[1,260],[2,320],[3,380],[4,440]]);
      assert.equal(await plot.locator('[data-coordinate]').textContent(),'(3; 380)');
      await fields.nth(2).fill('2');
      await fields.nth(3).fill('2');
      await check.click();
      assert.match(await feedback.innerText(),/Pareizi!.*54 km un 1000 m D\+/s);
      assert.equal(await plot.locator('[data-coordinate]').textContent(),'(2; 320)');
      await checkLayout(page,panel);
      assert.equal(await effort.locator('[data-week-distance]').innerText(),'54 km');
      assert.equal(await effort.locator('[data-effort-formula]').innerText(),'54 + 1000 ÷ 100 = 64 km');
      await save.click();
      await page.waitForSelector('#session-options[data-state=saved]');
      t.diagnostic('Verified 54 km example with five points, (2; 320), +60 m hint and 64 km including the climb.');
    }
  }
  for (let offset=0;offset<seen.length;offset+=catalog.count) {
    assert.equal(new Set(seen.slice(offset,offset+catalog.count)).size,catalog.count);
  }
  const lastWeek = await activeWeek();
  await page.reload();
  assert.equal((await activeWeek()).id,lastWeek.id);
  if (await page.locator('#notebook').getAttribute('open')===null) await page.locator('#notebook summary').first().click();
  const updated = page.locator('#work-list article').filter({hasText:'54 km un 1000 m D+'});
  await updated.getByRole('button',{name:'Atvērt mēģinājumu'}).click();
  assert.deepEqual(await readFields(),['12','320','2','2']);
  assert.equal(await visibleGoal.innerText(),'54 km un 1000 m D+');
  assert.match(await feedback.innerText(),/^Pareizi!/);
  const old = page.locator('#work-list article').filter({hasText:'60 km un 1200 m D+'}).filter({hasText:'450 m D+'});
  await old.getByRole('button',{name:'Atvērt mēģinājumu'}).click();
  assert.deepEqual(await readFields(),['12','360','0','3']);
  assert.equal(await visibleGoal.innerText(),'60 km un 1200 m D+');
  assert.match(await feedback.innerText(),/90 m vairāk/);
  assert.deepEqual(errors,[]);
});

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

for (const [width,scheme] of [[320,'dark'],[390,'light'],[1200,'light']]) {
  test('Graph toolbar | five explorers at '+width, async t=>{
    const browser=await chromium.launch();
    t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:820},colorScheme:scheme,hasTouch:width<600});
    page.setDefaultTimeout(4500);
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const controls=['Tuvināt','Tālināt','Pa kreisi','Pa labi','Uz augšu','Uz leju','Atjaunot skatu'];
    async function checkBar(id,plot) {
      const buttons=page.locator(id+' button');
      assert.deepEqual(await buttons.evaluateAll(list=>list.map(b=>b.getAttribute('aria-label'))),controls);
      const positions=await buttons.evaluateAll(list=>list.map(b=>{
        const {top,left,width,height,right}=b.getBoundingClientRect();
        const description=document.getElementById(b.getAttribute('aria-describedby'))?.textContent;
        return {top,left,width,height,right,to:b.getAttribute('aria-controls'),icon:!!b.querySelector('svg path'),description};
      }));
      for(const b of positions){
        assert.ok(b.icon && b.to===plot && b.description?.length>20);
        assert.equal(b.top,positions[0].top);
        assert.ok(b.left>=0 && b.right<=width && b.width>=32 && b.height>=44);
      }
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    const bounds=()=>page.locator('#graph').evaluate(svg=>JSON.parse(svg.dataset.bounds));
    for (const [family,expression,count] of [['parabola','1,4x^2-6,8x+3,2',0],
        ['hyperbola','-9/x',2],['polynomial','x^3+2x+1',3],['rational','2/x^2+2x+1',2]]) {
      await page.goto(url.href+'#f='+encodeURIComponent(expression));
      assert.ok(await page.isVisible('main[data-family="'+family+'"] #graph'));
      await checkBar('#graph-tools','graph');
      const fit=page.locator('#formula-entry #fit-points');
      assert.ok(await fit.isVisible());
      if (family==='parabola'){
        const solve=await page.locator('#solve-own').boundingBox(), box=await fit.boundingBox();
        assert.equal(box.y,solve.y);
        assert.ok(box.x>solve.x+solve.width);
      }
      await page.click('#zoom-reset');
      const base=await bounds();
      await page.click('#zoom-in');
      const close=await bounds();
      assert.equal(close.xMax-close.xMin,(base.xMax-base.xMin)/2);
      await page.click('#pan-right');
      assert.ok((await bounds()).xMin>close.xMin);
      await page.click('#pan-left');
      await page.click('#pan-up');
      assert.ok((await bounds()).yMin>close.yMin);
      await page.click('#pan-down');
      await page.click('#zoom-out');
      assert.ok(Math.abs((await bounds()).yMax-base.yMax)<1e-8);
      await fit.click();
      assert.notDeepEqual(await bounds(),base);
      assert.equal(await page.locator('#fit-markers circle').count(),count);
      if(family==='hyperbola'){
        await page.fill('#k','-4');
        assert.equal(await page.locator('#fit-markers circle').count(),0);
      } else if (family==='rational'){
        const initial=await bounds();
        await page.fill('#student-formula','2/x+5');
        await fit.click();
        assert.match(await page.innerText('#fit-status'),/Uzzīmēt/);
        assert.deepEqual(await bounds(),initial);
      }
    }
    await page.goto(url.href+'#taisnes');
    await checkBar('#lines-tools','lines-graph');
    await page.fill('#line-expression-0','y = 2x + 4');
    const range=()=>page.locator('#lines-x').evaluate(el=>[+el.min,+el.max]);
    const base=await range();
    await page.click('#lines-zoom-in');
    const close=await range();
    assert.ok(close[1]-close[0]<base[1]-base[0]);
    await page.click('#lines-pan-left');
    assert.ok((await range())[0]<close[0]);
    const shifted=await range();
    await page.press('#lines-k','ArrowRight');
    assert.deepEqual(await range(),shifted);
    const edited=await page.inputValue('#line-expression-0');
    await page.click('#lines-zoom-reset');
    assert.deepEqual(await range(),base);
    assert.equal(await page.inputValue('#line-expression-0'),edited);
    for(const [scene,max] of [['run',9],['water',8],['rent',8]]){
      await page.click('[data-scene="'+scene+'"]');
      await checkBar('#lines-tools','lines-graph');
      assert.deepEqual(await range(),[0,max]);
      assert.ok(await page.isDisabled('#lines-zoom-out'));
      await page.click('#lines-zoom-in');
      await page.click('#lines-pan-right');
      await page.click('#lines-pan-up');
      const [minX,maxX]=await range();
      assert.ok(minX>0 && maxX<=max);
      await page.click('#lines-zoom-reset');
      assert.deepEqual(await range(),[0,max]);
    }
    assert.deepEqual(errors,[]);
  });
}

async function graphPage(t,options={}) {
  const browser=await chromium.launch();
  const context=await browser.newContext({viewport:{width:1200,height:850},reducedMotion:'reduce',...options});
  context.setDefaultTimeout(5000);
  const errors=[];
  context.on('page',p=>p.on('pageerror',err=>errors.push(err.message)));
  t.after(async()=>{await browser.close();assert.deepEqual(errors,[]);});
  return context.newPage();
}
async function openCopy(page,trigger) {
  const [copy]=await Promise.all([page.context().waitForEvent('page'),trigger()]);
  await copy.waitForLoadState();
  assert.equal(await copy.evaluate(()=>window.opener),null);
  assert.match(new URL(copy.url()).hash,/&skats=/);
  assert.equal(await copy.getByText('Saite ir nepilnīga.',{exact:false}).count(),0);
  assert.ok(await copy.isHidden('#graph-help'));
  return copy;
}

test('K5 | fresh tabs restore every family and mode, including answer only',async t=>{
  const page=await graphPage(t);
  await page.goto(url.href+'#practice-title');
  async function reveal() {
    if (!await page.isVisible('#show-explorer')) await page.click('#exercise-menu');
  }
  async function verify(family,id) {
    const copy=await page.context().newPage();
    await copy.goto(page.url());
    for (const p of [page,copy]) {
      assert.equal(await p.getAttribute('main','data-family'),family,p.url());
      assert.equal(await p.getAttribute('#show-'+id,'aria-pressed'),'true',p.url());
    }
    await copy.close();
  }
  await reveal();
  await page.click('#show-explorer');
  assert.equal(new URL(page.url()).hash,'#izpete=parabola');
  for (const family of ['polynomial','rational','hyperbola','parabola','linear']) {
    await page.click('.family-picker button[value='+family+']');
    await verify(family,'explorer');
    for (const mode of ['practice','answer-only','explorer']) {
      await reveal();
      await page.click('#show-'+mode);
      await verify(family,mode);
    }
  }
  await page.goBack();
  await page.waitForSelector('#show-answer-only[aria-pressed=true]',{state:'attached'});
  await page.goForward();
  await page.waitForSelector('#linear-explorer');
});

test('Graph address | independent editable tabs retain curves, zoom, fit and pan',async t=>{
  const page=await graphPage(t);
  async function read(p) {
    return p.evaluate(()=>({
      family:document.querySelector('main').dataset.family,
      text:document.querySelector('#current-formula').innerText,
      bounds:JSON.parse(document.querySelector('#graph').dataset.bounds),
      level:document.querySelector('#graph').dataset.zoomLevel,
      precision:document.querySelector('#precision').value,
      grid:document.querySelector('#show-grid').checked,
      markers:document.querySelectorAll('#fit-markers circle').length
    }));
  }
  for(const formula of ['1,4x^2-6,8x+3,2','-9,3/x','x^3-3x+2','2/x^2+2x+1']) {
    await page.goto(url.href+'#f='+encodeURIComponent(formula));
    if (formula.startsWith('1,')) {
      await page.selectOption('#precision','2');
      await page.fill('#point-x','3.5');
      await page.click('#save-comparison');
      await page.fill('#c','3.7');
      await page.uncheck('#show-grid');
    }
    await page.click('#fit-points');
    await page.click('#zoom-in');
    await page.click('#pan-right');
    const before=await read(page);
    const copy=await openCopy(page,()=>page.click('#open-graph'));
    assert.deepEqual(await read(copy),before,formula);
    if(before.family==='parabola') {
      assert.equal(await copy.inputValue('#point-x'),'3.5');
      assert.ok(await copy.isVisible('#remove-comparison'));
    }
    await copy.click('#zoom-out');
    assert.notDeepEqual((await read(copy)).bounds,before.bounds);
    assert.deepEqual(await read(page),before);
    const edited=await read(copy);
    await copy.reload();
    assert.deepEqual(await read(copy),edited);
    // Reload immediately while the field is still focused, without clicking away.
    if (before.family==='parabola') {
      await copy.fill('#c','');
      await copy.fill('#c','7');
    } else if (before.family==='hyperbola') await copy.fill('#k','-7,1');
    else {
      await copy.fill('#student-formula',before.family==='polynomial'?'x^4-x':'3/x^2+2x');
      await copy.press('#student-formula','Enter');
    }
    const changed=await read(copy);
    assert.notEqual(changed.text,before.text,formula);
    await copy.reload();
    assert.deepEqual(await read(copy),changed);
    assert.deepEqual(await read(page),before);
    await copy.close();
  }
  await page.goto(url.href+'#izpete=parabola&skats=%7B%7D');
  await page.getByText('Saite ir nepilnīga.',{exact:false}).waitFor();
  assert.equal(new URL(page.url()).hash,'#izpete=parabola');
  await page.click('#zoom-in');
});

test('Linear graph address | same lines, frame and examples, no student answers',async t=>{
  const page=await graphPage(t);
  await page.goto(url.href+'#taisnes');
  for(const scene of ['free','rent','run','water']) {
    if (scene==='free') {
      await page.fill('#line-expression-0','y = 2x + 4');
      await page.locator('#lines-fields input[type=checkbox]').last().uncheck();
      await page.press('#lines-k','ArrowRight');
    } else {
      await page.click('[data-scene="'+scene+'"]');
      await page.fill('#lines-answer','158724');
    }
    await page.click('#lines-zoom-in');
    await page.click('#lines-pan-right');
    await page.press('#lines-x','ArrowRight');
    const copy=await openCopy(page,()=>page.click('#lines-open-graph'));
    assert.equal(await copy.getAttribute('#linear-explorer','data-example'),scene);
    assert.equal(copy.url().includes('158724'),false);
    assert.equal(await copy.inputValue('#lines-answer'),'');
    const read=p=>p.evaluate(()=>({
      fields:[...document.querySelectorAll('#lines-fields input')].map(i=>[i.value,i.checked]),
      text:document.querySelector('#lines-graph').textContent,
      x:document.querySelector('#lines-x').value
    }));
    assert.deepEqual(await read(copy),await read(page),scene);
    if (scene==='free') {
      const original=await read(page);
      await copy.fill('#line-expression-0','y = 4x +');
      await copy.click('#lines-open-graph');
      await copy.locator('#graph-help[role=alert]').waitFor();
      assert.equal(page.context().pages().length,2);
      await copy.fill('#line-expression-0','y = 4x + 5');
      const changed=await read(copy);
      assert.notDeepEqual(changed,original);
      await copy.reload();
      assert.deepEqual(await read(copy),changed);
      assert.deepEqual(await read(page),original);
    }
    await copy.close();
  }
});

test('Graph help | hover, keyboard focus and Escape work on both toolbars',async t=>{
  const page=await graphPage(t);
  for (const prefix of ['','lines-']) {
    await page.goto(url.href+(prefix?'#taisnes':'#izpete=parabola'));
    for (const id of ['zoom-in','zoom-out','pan-left','pan-right','pan-up','pan-down','zoom-reset','open-graph']) {
      const button=page.locator('#'+prefix+id);
      await button.hover();
      await page.locator('#graph-help[role=tooltip]').waitFor();
      assert.equal(await page.innerText('#graph-help-title'),await button.getAttribute('aria-label'));
      const contrast=await button.evaluate(b=>{
        function luminance(rgb) {
          const [r,g,blue]=rgb.match(/\d+/g).map(v=>Number(v)/255)
            .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
          return .2126*r+.7152*g+.0722*blue;
        }
        const ink=luminance(getComputedStyle(b.querySelector('svg')).stroke);
        const background=luminance(getComputedStyle(b).backgroundColor);
        return (Math.max(ink,background)+.05)/(Math.min(ink,background)+.05);
      });
      assert.ok(contrast>=3,prefix+id+' hover contrast: '+contrast);
      await page.keyboard.press('Escape');
      assert.ok(await page.isHidden('#graph-help'));
    }
    await page.focus('#'+prefix+'zoom-in');
    await page.keyboard.press('Tab');
    await page.getByRole('tooltip').waitFor();
    assert.equal(await page.innerText('#graph-help-title'),'Tālināt');
    await page.keyboard.press('Escape');
    assert.ok(await page.isHidden('#graph-help'));
  }
});

test('Graph help | touch confirmation, long press without a zoom, then one short tap',async t=>{
  const page=await graphPage(t,{hasTouch:true,viewport:{width:320,height:690},colorScheme:'dark'});
  const cdp=await page.context().newCDPSession(page);
  for (const family of ['parabola','hyperbola','polynomial','rational','linear']) {
    const prefix=family==='linear'?'lines-':'';
    const route=prefix?'#taisnes':'#izpete='+family;
    await page.goto(url.href+route);
    const link=page.locator('#'+prefix+'open-graph'), help=page.locator('#graph-help');
    const {width,height}=await link.boundingBox();
    assert.ok(width>=44 && height>=44);
    await link.tap();
    assert.equal(await help.getAttribute('role'),'dialog');
    assert.equal(page.context().pages().length,1);
    const rect=await help.boundingBox();
    assert.ok(rect.x>=0 && rect.x+rect.width<=320 && rect.y>=0 && rect.y+rect.height<=690);
    await page.touchscreen.tap(3,3);
    assert.ok(await help.isHidden());
    assert.ok(await link.isVisible());
    assert.equal(new URL(page.url()).hash,route);
    await link.tap();
    await page.keyboard.press('Escape');
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    assert.ok(await help.isHidden());
    assert.equal(await page.evaluate(()=>document.activeElement.id),prefix+'open-graph');
    await link.tap();
    const copy=await openCopy(page,()=>help.locator('button').tap());
    assert.equal(await copy.getAttribute('main','data-family'),family);
    await copy.close();
    const zoom=page.locator('#'+prefix+'zoom-in');
    await zoom.evaluate(b=>b.scrollIntoView({block:'center'}));
    const r=await zoom.boundingBox();
    const view=()=>page.locator('#'+prefix+'graph').evaluate(g=>g.dataset.bounds||g.textContent);
    const before=await view();
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width/2,y:r.y+r.height/2}]});
    await page.getByRole('tooltip').waitFor();
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.equal(await view(),before);
    await zoom.tap();
    assert.notEqual(await view(),before);
    assert.ok(await help.isHidden());
    // The four non-linear workshops intentionally share the same zoom level.
    await page.tap('#'+prefix+'zoom-reset');
    assert.equal(await view(),before);
  }
});

test('K5 | notebook replaces the printer URL, reload keeps the attempt, graph links stay anonymous',async t=>{
  const page=await graphPage(t);
  const local='http://127.0.0.1:24911/index.html?analytics=off';
  // One secure loopback origin for storage, without a network dependency.
  const body=require('node:fs').readFileSync(path.resolve(__dirname,'..','index.html'));
  await page.context().route('**/*',route=>route.request().url().split('#')[0]===local
    ? route.fulfill({contentType:'text/html; charset=utf-8',body}) : route.abort());
  for (const [width,answerOnly] of [[375,false],[1200,true]]) {
    const note='K5_NOTE_'+width;
    await page.setViewportSize({width,height:812});
    await page.goto(local);
    await page.fill('#practice-notes',note);
    if (answerOnly) await page.click('#show-answer-only');
    await page.fill('#practice-answer','1; 2');
    await page.click('#practice-check');
    await page.click('#save-work');
    await page.locator('#session-options[data-state=saved]').waitFor({state:'attached'});
    const savedId=await page.evaluate(()=>activeId);
    const grading=await page.innerText('#practice-feedback');
    assert.match(grading,/Pareizi!/);
    const other=await page.context().newPage();
    await other.setViewportSize({width,height:812});
    await other.goto(local+'#prasme=rational.printer');
    if (!await other.isVisible('#session-list')) await other.click('#exercise-menu');
    await other.click('#session-list');
    const card=other.locator('#work-list article').filter({hasText:note});
    await card.getByRole('button',{name:'Turpināt darbu'}).click();
    const expected=local+'#practice-title'+(answerOnly?'&rezims=atbilde':'');
    for (const reload of [false,true]) {
      if (reload) await other.reload();
      assert.equal(other.url(),expected);
      assert.equal(await other.getAttribute('main','data-family'),'parabola');
      assert.equal(await other.inputValue('#practice-type'),'roots');
      assert.equal(await other.getAttribute(answerOnly?'#show-answer-only':'#show-practice','aria-pressed'),'true');
      assert.equal(await other.evaluate(()=>activeId),savedId);
      assert.ok(await other.isVisible('#practice-answer'));
      assert.equal(await other.inputValue('#practice-answer'),'1; 2');
      assert.equal(await other.inputValue('#practice-notes'),note);
      assert.equal(await other.innerText('#practice-feedback'),grading);
    }
    const fresh=await page.context().newPage();
    await fresh.goto(expected);
    assert.equal(await fresh.inputValue('#practice-answer'),'');
    assert.equal(await fresh.inputValue('#practice-notes'),'');
    await fresh.close();
    if (!await other.isVisible('#show-explorer')) await other.click('#exercise-menu');
    await other.click('#show-explorer');
    const copy=await openCopy(other,()=>other.click('#open-graph'));
    const link=decodeURIComponent(copy.url());
    for(const value of [note,'1; 2',savedId,'printer']) assert.equal(link.includes(value),false);
    assert.equal(await copy.inputValue('#practice-notes'),'');
    assert.equal(await copy.inputValue('#practice-answer'),'');
    assert.equal(await other.inputValue('#c'),'2');
    await copy.fill('#c','7');
    await copy.reload();
    assert.equal(await copy.inputValue('#c'),'7');
    for (const value of [note,'1; 2',savedId]) assert.ok(!decodeURIComponent(copy.url()).includes(value));
    await other.reload();
    assert.equal(await other.inputValue('#c'),'2');
    await copy.close();
    await other.close();
    await page.goto('about:blank');
  }
});

test('Graph controls | 320 px at 150% text keeps sliders and the graph help in view',async t=>{
  const page=await graphPage(t,{hasTouch:true,viewport:{width:320,height:740}});
  for (const family of ['polynomial','rational','hyperbola','parabola','linear']) {
    const linear=family==='linear', button=linear?'#lines-open-graph':'#open-graph';
    await page.goto(url.href+(linear?'#taisnes':'#izpete='+family));
    await page.evaluate(()=>{ document.documentElement.style.fontSize='150%'; });
    const slider=page.locator(({hyperbola:'#k-slider',parabola:'#a-slider',linear:'#lines-k'})[family]||'#power-slider');
    const box=await slider.boundingBox();
    assert.ok(box && box.x>=0 && box.x+box.width<=320 && box.width>=100,family);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),family);
    const before=await slider.inputValue();
    await slider.press('ArrowRight');
    assert.notEqual(await slider.inputValue(),before);
    await page.tap(button);
    const hint=page.locator('#graph-help[role=dialog]');
    await hint.waitFor();
    const rect=await hint.boundingBox();
    assert.ok(rect.x>=0 && rect.x+rect.width<=320 && rect.y>=0 && rect.y+rect.height<=740,family);
    await page.keyboard.press('Escape');
    assert.ok(await hint.isHidden());
  }
});

test('K5 | one click reopens My solutions after switching to a graph',async t=>{
  const page=await graphPage(t,{viewport:{width:375,height:812}});
  const notebook=page.locator('#notebook');
  for (const hash of ['#prasme=rational.trip','#prasme=running.hill']) {
    await page.goto(url.href+hash);
    if (!await page.isVisible('#session-list')) await page.click('#exercise-menu');
    await page.click('#session-list');
    await page.locator('#notebook[open] > summary').waitFor();
    await page.click('#show-explorer');
    await page.locator('#session-list[aria-expanded=false]').waitFor();
    assert.ok(await notebook.isHidden());
    assert.equal(await notebook.getAttribute('open'),null);
    const graphURL=page.url();
    await page.click('#session-list');
    await page.locator('#notebook[open] > summary').waitFor();
    assert.equal(await page.getAttribute('#session-list','aria-expanded'),'true');
    assert.equal(page.url(),graphURL);
    await page.click('#session-list');
    assert.equal(await notebook.getAttribute('open'),null);
    assert.ok(await page.isVisible('#graph'));
  }
});

'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const {resolve} = require('node:path');
const url = pathToFileURL(resolve(__dirname,'../index.html')).href+'?analytics=off';

async function checkCycle(browser,key) {
  const page = await browser.newPage();
  try {
    await page.goto(url+'#prasme=rational.'+key);
    const length = await page.evaluate(key=>storyPools[key].length,key);
    const rows = [await page.evaluate(()=>JSON.stringify(storyData(activeWork())))];
    // Reload on both sides of the first cycle boundary in the same tab.
    for(let i=1;i<=length+12;i++){
      if(i%11===0 || Math.abs(i-length)<=1) await page.reload();
      await page.click('#'+key+'-new');
      const current = await page.evaluate(()=>JSON.stringify(storyData(activeWork())));
      assert.ok(!rows.slice(-10).includes(current), key+' repeated '+current+' at '+i);
      rows.push(current);
    }
    assert.equal(new Set(rows).size,length);
  } finally { await page.close(); }
}

// Exercise the visible controls without injecting any saved user state.
async function scenario(browser,key,width,theme) {
  const trip = key==='trip', phone = width===375;
  const page = await browser.newPage({viewport:{width,height:900},hasTouch:phone});
  page.setDefaultTimeout(5000);
  const errors = [], dialogs = [];
  let accept = false;
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',req=>{ if (/^https?:/.test(req.url())) errors.push('network'); });
  page.on('dialog',d=>{
    dialogs.push(d.message());
    return accept ? d.accept() : d.dismiss();
  });
  const part = name=>page.locator('#'+key+'-'+name);
  const field = part(trip?'size':'hours'), feedback = part('feedback');
  const extra = part('limit'), verdict = part('limit-feedback');
  const slider = part('count'), graph = part('preview');
  const act = node=>phone ? node.tap() : width===768 ? node.press('Enter') : node.click();
  const submit = async value=>{ await field.fill(value); await field.press('Enter'); };
  const clean = async()=>{
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
  };
  const cancel = async summary=>{
    accept = false;
    const before = dialogs.length;
    await summary.focus();
    await summary.press('Enter');
    assert.equal(dialogs.length,before+1);
    assert.match(dialogs.at(-1),/Atcelt/);
    assert.ok(await summary.evaluate(s=>!s.parentElement.open && document.activeElement===s));
    accept = true;
    await act(summary);
    assert.ok(await summary.evaluate(s=>s.parentElement.open));
  };
  try {
    await page.goto(url+'#prasme=rational.'+key);
    await page.selectOption('#appearance',theme);
    const pristine = await page.evaluate(()=>JSON.stringify(activeWork()));
    await act(part('hint > summary'));
    await act(part('hint').getByText('Cits piemērs',{exact:true}));
    await cancel(part('hint').getByText('Šī uzdevuma aprēķins',{exact:true}));
    await act(part('hint > summary'));
    await cancel(part('preview > summary'));
    await act(graph.getByText('Kā atrisināt uzdevumu ar grafiku?',{exact:true}));
    await act(graph.getByText('Kā atrisināt uzdevumu ar grafiku?',{exact:true}));
    await slider.press('Home');
    assert.equal(await slider.inputValue(),trip?'10':'0.5');
    await slider.press('End');
    assert.equal(await slider.inputValue(),await slider.getAttribute('max'));
    const move = x=>slider.evaluate((s,value)=>{
      s.value=value;
      s.dispatchEvent(new Event('input',{bubbles:true}));
    },x);
    if (!trip) {
      for (const [x,y,word] of [[6,'3','īsāks'],[9,'3,6','īsāks'],[12,'4','sakrīt'],[18,'4,5','garāks']]) {
        await move(x);
        assert.equal(await part('selection text').textContent(),'('+x+'; '+y+')');
        assert.ok((await part('total').innerText()).includes(word));
      }
    }
    await move(trip?17:6);
    await clean();
    assert.equal(await page.evaluate(()=>JSON.stringify(activeWork())),pristine);
    assert.equal(await field.inputValue(),'');
    assert.ok(await part('save').isDisabled());
    await submit('');
    assert.equal(await feedback.getAttribute('data-state'),'input');
    await submit('abc');
    assert.equal(await feedback.getAttribute('data-state'),'input');
    await submit(trip?'17':'6');
    assert.match(await feedback.innerText(),/^Nepareizi/);
    if(!trip){
      await submit('2');
      assert.match(await feedback.innerText(),/Kādu darba daļu/);
    }
    const before = await page.evaluate(()=>JSON.stringify(activeWork()));
    const main = part('preview-show-grid'), fine = part('preview-show-fine');
    await fine.check();
    await main.uncheck();
    assert.ok(await fine.isDisabled() && await fine.isChecked());
    assert.ok(await part('selection circle').isVisible());
    assert.ok(await part('preview-axes').isVisible());
    assert.equal(await part('preview-grid .plot-grid-major').first().evaluate(el=>getComputedStyle(el.parentElement).display),'none');
    await main.check();
    assert.ok(await fine.isChecked());
    assert.notEqual(await part('preview-grid .plot-grid-minor').first().evaluate(el=>getComputedStyle(el.parentElement).display),'none');
    accept=false;
    await part('show-solution').press('Enter');
    assert.equal(await slider.inputValue(),trip?'17':'6');
    assert.ok(await part('show-solution').evaluate(el=>el===document.activeElement));
    accept=true;
    await act(part('show-solution'));
    assert.equal(await slider.inputValue(),trip?'20':'12');
    assert.equal(await page.evaluate(()=>JSON.stringify(activeWork())),before);
    assert.match(await feedback.innerText(),/^Nepareizi/);
    await clean();
    await act(part('practice').getByText('Mēģināt vēlreiz',{exact:true}));
    assert.equal(await field.inputValue(),trip?'17':'2');
    assert.equal(await feedback.innerText(),'');
    await move(trip?15:18);
    for(const answer of trip?['20']:['12','12,0','12.0']){
      await submit(answer);
      assert.equal(await feedback.innerText(),'Pareizi!');
    }
    if(trip){
      await act(part('limit-help > summary'));
      await cancel(part('limit-help').getByText('Salīdzini divus budžetus',{exact:true}));
      await cancel(part('zoom > summary'));
      for (const [value,message] of [['',/Ievadi/],['?',/veselu/],['17',/17 × 7/],['20',/mazākai/],['18',/Pareizi!/]]) {
        await extra.fill(value);
        await extra.press('Enter');
        assert.match(await verdict.innerText(),message);
        assert.equal(await feedback.innerText(),'Pareizi!');
        await clean();
      }
    } else {
      for(const value of ['yes','no']){
        await extra.selectOption(value);
        await act(part('limit-form button'));
        assert.match(await verdict.innerText(),value==='yes'?/^Nepareizi/:/^Pareizi!/);
        assert.equal(await feedback.innerText(),'Pareizi!');
        await clean();
      }
    }
    await field.fill(trip?'20,0':'12');
    assert.doesNotMatch(await feedback.innerText(),/^Pareizi!/);
    await field.press('Enter');
    assert.match(await verdict.innerText(),/^Pareizi!/);
    const previous = await page.evaluate(()=>activeWork().variantV1);
    await act(part('new'));
    assert.notDeepEqual(await page.evaluate(()=>activeWork().variantV1),previous);
    assert.equal(await field.inputValue(),'');
    assert.equal(await extra.inputValue(),'');
    assert.equal(await feedback.innerText(),'');
    assert.equal(await verdict.textContent(),'');
    assert.ok(await extra.isHidden());
    assert.ok(await graph.evaluate(el=>!el.open));
    await clean();
  } finally { await page.close(); }
}

// Run inside the page to inspect real SVG labels at every reachable tick.
async function inspectGraphs(key) {
  const fail = [], counts = {variants:0, selections:0,graphs:0};
  const get = id=>document.getElementById(id);
  const trip = key==='trip';
  function measure(id,row,mode) {
    const svg=get(id+'-axes').ownerSVGElement;
    const rect=svg.getBoundingClientRect();
    const problem=(...s)=>{if(fail.length<8)fail.push([row,id,mode,...s])};
    if(!rect.width) problem('hidden');
    const boxes=[];
    for (const label of svg.querySelectorAll('text')) {
      const b=label.getBoundingClientRect();
      if(b.left<rect.left-.1||b.right>rect.right+.1||b.top<rect.top-.1||b.bottom>rect.bottom+.1)problem('clipped',label.textContent);
      for(const [text,other] of boxes)if(b.left<other.right&&b.right>other.left&&b.top<other.bottom&&b.bottom>other.top)problem('overlap',text,label.textContent);
      boxes.push([label.textContent,b]);
    }
    for (const dot of svg.querySelectorAll('circle')) {
      const x=dot.cx.baseVal.value, y=dot.cy.baseVal.value;
      if(!(x>=53.99&&x<=326.01&&y>=31.99&&y<=224.01))problem('outside',x,y);
    }
    if(document.documentElement.scrollWidth>innerWidth)problem('overflow');
    counts.graphs++;
  }
  for(const row of storyPools[key]){
    startExercise([key,...row]);
    const [a,b,c,cap]=row, n=trip?a/(c-b):a*b/(a-b);
    const input=get(trip?'trip-size':'printer-hours'), slider=get(key+'-count');
    get(key+'-preview').open=true;
    const select=x=>{
      slider.value=x;
      slider.dispatchEvent(new Event('input',{bubbles:true}));
      if(slider.valueAsNumber!==+x)fail.push([row,'unreachable',x]);
      measure(key+'-preview',row,x);
      counts.selections++;
    };
    for(let i=+slider.min;i<=+slider.max;i+=+slider.step)select(i);
    if(trip){
      get('trip-full').click();
      for(let i=1;i<=+slider.max;i++)select(i);
      if(get('trip-preview-points').querySelectorAll('circle').length!==30)fail.push([row,'dots']);
    }
    if(input.value||activeWork().status!=='idle')fail.push([row,'exploration graded']);
    input.value=String(n);
    input.dispatchEvent(new Event('input',{bubbles:true}));
    input.form.requestSubmit();
    if(activeWork().status!=='correct')fail.push([row,'grading']);
    measure(key,row,'answer');
    const extra=get(key+'-limit');
    if(trip){
      get('trip-zoom').open=true;
      measure('fare',row,'zoom');
      const k=Math.ceil(a/(cap-b));
      if(!((k-1)*(cap-b)<a&&a<=k*(cap-b)))fail.push([row,'threshold']);
      const dots=Array.from(get('fare-points').querySelectorAll('circle'));
      const labels=Array.from(get('fare-points').querySelectorAll('text'),t=>t.textContent);
      const target=get('fare-grid').querySelector('line[stroke-dasharray]').y1.baseVal.value;
      // SVG y increases downward. The second price can lie on the budget line.
      if(dots.length!==2||dots[0].cy.baseVal.value>=target||dots[1].cy.baseVal.value<target)fail.push([row,'neighbors']);
      for(const [i,count] of [k-1,k].entries()){
        const sign=(100*a)%count===0?'=':'≈';
        if(labels[i]!==sign+' '+((Math.round(a*100/count)+b*100)/100).toFixed(2).replace('.',',')+' €')fail.push([row,'price']);
      }
      if(get('trip-points').querySelector('polyline,path'))fail.push([row,'joined']);
      extra.value=k;
    }else extra.value='no';
    extra.dispatchEvent(new Event('input',{bubbles:true}));
    extra.form.requestSubmit();
    if(get(key+'-limit-feedback').dataset.state!=='correct')fail.push([row,'extra']);
    counts.variants++;
  }
  return {counts,fail};
}

test('Trip and printer exercises work offline, across reloads and at each slider stop', async t=>{
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  for(const key of ['trip','printer']){
    await checkCycle(browser,key);
    for(const width of [375,768,1200]) for(const theme of ['light','dark']){
      await scenario(browser,key,width,theme);
      const page = await browser.newPage({viewport:{width,height:900},hasTouch:width===375});
      const errors = [];
      page.on('pageerror',e=>errors.push(e.message));
      try {
        await page.goto(url+'#prasme=rational.'+key);
        await page.selectOption('#appearance',theme);
        const {counts,fail} = await page.evaluate(inspectGraphs,key);
        t.diagnostic([key,width,theme,JSON.stringify(counts)].join(' '));
        assert.deepEqual(fail,[]);
        assert.deepEqual(errors,[]);
        assert.equal(counts.variants,key==='trip'?36:27);
      } finally { await page.close(); }
    }
  }
});

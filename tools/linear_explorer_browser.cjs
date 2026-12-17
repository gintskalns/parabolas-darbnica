'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const {workshopBrowser}=require('./workshop_browser.cjs');
const url=pathToFileURL(resolve(__dirname,'../index.html')).href+'?analytics=off';

async function open(t,width,colorScheme) {
  const b=await workshopBrowser();
  const p=await b.newPage({viewport:{width,height:812},hasTouch:width<600,colorScheme,reducedMotion:'reduce'});
  const errors=[];
  p.setDefaultTimeout(4500);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if (/^https?:/.test(r.url())) errors.push(r.url());});
  t.after(async()=>{await p.close();assert.deepEqual(errors,[]);});
  return p;
}

for (const [width,scheme] of [[320,'light'],[375,'dark'],[1200,'light']]) {
  test('Workshop | one complete brand across families, modes and equations at '+width,async t=>{
    const p=await open(t,width,scheme);
    await p.goto(url+'#taisnes');
    const brand=async()=>{
      const mark=p.locator('#exercise-bar .exercise-brand');
      assert.equal(await mark.count(),1);
      assert.equal(await mark.innerText(),'Matemātikas laboratorija');
      assert.ok(await mark.locator('svg').isVisible() && await mark.locator('span').isVisible());
      assert.equal(await p.locator('.eyebrow:visible').count(),0);
      return mark.evaluate(el=>{
        const svg=el.querySelector('svg');
        const text=el.querySelector('span');
        const style=getComputedStyle(text);
        const bar=el.parentElement;
        const logo=svg.getBoundingClientRect();
        const title=text.getBoundingClientRect();
        return [svg.outerHTML,logo.width,logo.height,style.fontSize,style.fontWeight,style.letterSpacing,
          logo.left===bar.getBoundingClientRect().left && title.left>=logo.right && title.right<=innerWidth];
      });
    };
    const reference=await brand();
    assert.ok(reference.at(-1));
    for (const family of ['parabola','hyperbola','polynomial','rational','linear']) {
      await p.goto(url+(family==='linear'?'#taisnes':'#izpete='+family));
      for (const id of ['show-explorer','show-practice','show-answer-only']) {
        if (await p.isHidden('#workshop-header')) await p.click('#exercise-menu');
        if (id!=='show-explorer') await p.click('#'+id);
        assert.equal(await p.getAttribute('#'+id,'aria-pressed'),'true');
        assert.equal(await p.getAttribute('main','data-family'),family);
        assert.deepEqual(await brand(),reference);
      }
    }
    await p.goto(url+'#prasme=rational.printer');
    await p.waitForSelector('#quick-family');
    assert.deepEqual(await brand(),reference);
    assert.ok((await p.locator('#exercise-bar').boundingBox()).height<=60);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
    await p.goto(url+'#f=x%5E2%3D4');
    await p.waitForSelector('#equation-panel');
    assert.deepEqual(await brand(),reference);
    assert.ok(await p.isVisible('#task-entry'));
  });
}

for (const [width,height] of [[1128,1302],[375,812]]) {
  test('Linear workshop | switching families leaves the page and picker in place at '+width,async t=>{
    const p=await open(t,width,'light');
    await p.setViewportSize({width,height});
    const position=()=>p.evaluate(async()=>{
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
      const location=s=>{
        const {left,top}=document.querySelector(s).getBoundingClientRect();
        return [left,top];
      };
      return [scrollY,...['.family-picker','.family-picker [value=linear]','.view-switch','#skill-picker'].map(location)];
    });
    await p.goto(url+'#izpete=rational');
    await p.waitForSelector('#explorer-view');
    for (const offset of [0,40]) {
      await p.evaluate(y=>window.scrollTo(0,y),offset);
      const start=await position();
      assert.equal(start[0],offset);
      for (const key of ['linear','polynomial','linear','hyperbola','linear','parabola','linear','rational']) {
        const button=p.locator('.family-picker [value='+key+']');
        if (offset) await button.press('Enter');
        else if (width<600) await button.tap();
        else await button.click();
        assert.deepEqual(await position(),start,'Switch to '+key+' at scrollY='+offset);
        assert.equal(await button.getAttribute('aria-pressed'),'true');
        assert.equal(await p.isVisible('#linear-explorer'),key==='linear');
      }
    }
    await p.goto(url+'&direct=1#taisnes');
    await p.waitForSelector('#linear-explorer');
    assert.equal((await position())[0],0);
  });
}

for(const [width,scheme] of [[320,'dark'],[375,'light'],[960,'dark'],[1200,'light']]) {
  test('Linear workshop | switch via graphs and resume an attempt at '+width,async t=>{
    const p=await open(t,width,scheme);
    await p.goto(url);
    const family=key=>p.click('.family-picker button[value='+key+']');
    for(const key of ['rational','linear','polynomial','linear','hyperbola','parabola','linear']) {
      await family(key);
      assert.equal(await p.getAttribute('#show-explorer','aria-pressed'),'true');
      assert.ok(await p.isVisible('.family-picker'));
      assert.equal(await p.isVisible('#linear-explorer'),key==='linear');
      assert.ok(await p.isHidden('#week-explorer') && await p.isHidden('#run-week'));
    }
    await p.click('#show-practice');
    await p.waitForSelector('#quick-family');
    assert.equal(new URL(p.url()).hash,'#prasme=running.week');
    const field=p.locator('#run-week [data-answer]').first();
    await field.fill('12');
    await p.click('#exercise-menu');
    assert.ok(await p.isVisible('.family-picker'));
    await p.click('#exercise-menu');
    assert.equal(await field.inputValue(),'12');
    await p.selectOption('#quick-family','linear');
    assert.ok(await p.isVisible('#lines-graph'));
    await p.goBack();
    await p.waitForSelector('#quick-family');
    assert.equal(await field.inputValue(),'12');
    await p.goto(url+'#prasme=rational.tile');
    await p.fill('#tile-side','0,51');
    await p.click('#exercise-menu');
    assert.ok(await p.isVisible('#workshop-header'));
    await p.click('#exercise-menu');
    await p.selectOption('#quick-family','polynomial');
    assert.ok(await p.isVisible('#explorer-view'));
    await p.goBack();
    await p.waitForSelector('#tile-side');
    assert.equal(await p.inputValue('#tile-side'),'0,51');
    await p.goto(url+'#prasme=polynomial.value');
    await p.waitForSelector('#quick-family');
    await p.click('#exercise-menu');
    assert.ok(await p.isVisible('#workshop-header'));
    await p.click('#exercise-menu');
    assert.ok(await p.isHidden('#workshop-header'));
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  });

  test('Linear workshop | explore intersections and practical domains at '+width,async t=>{
    const p=await open(t,width,scheme);
    await p.goto(url+'#taisnes');
    const scene=key=>p.click('[data-scene='+key+']');
    const results=()=>p.innerText('#lines-results');
    const read=()=>p.innerText('#lines-readout');
    const fill=(i,value)=>p.fill('#line-expression-'+i,value);
    assert.deepEqual(await p.locator('#lines-results button').allTextContents(),['AB (2; 3)','AC (−4; −3)','BC (4; 1)']);
    const scale=await p.locator('#lines-graph').evaluate(svg=>{
      const points=[...svg.querySelectorAll('circle:has(title)')];
      const rect=i=>points[i].getBoundingClientRect();
      return Math.abs((rect(0).x-rect(1).x)+(rect(0).y-rect(1).y));
    });
    assert.ok(scale<.1);
    const target=p.locator('#lines-graph circle:has(title)').first();
    if (width<600) await target.tap(); else await target.click();
    assert.match(await read(),/AB.*2; 3/);
    await fill(0,'y = 0,5x + 1'); await fill(1,'0.5x + 2'); await fill(2,'x');
    assert.match(await results(),/paralēlas/);
    await fill(1,'0,5x+1');
    assert.match(await results(),/sakrīt/);
    await fill(0,'x');await fill(1,'-x');await fill(2,'0');
    assert.equal(await results(),'ABC (0; 0)');
    await p.click('#lines-intercepts summary');
    assert.match(await p.innerText('#lines-axes'),/sakrīt ar x asi/);
    await fill(2,'x²');
    assert.equal(await p.getAttribute('#line-expression-2','aria-invalid'),'true');
    assert.equal(await results(),'AB (0; 0)');
    await fill(2,'2');
    await p.locator('.lines-row input[type=checkbox]').last().uncheck();
    assert.equal(await results(),'AB (0; 0)');
    await scene('rent');
    assert.match(await read(),/A un C.*B par 14/);
    assert.deepEqual(await p.locator('#lines-results button').allTextContents(),['AB (4; 12)','AC (5; 15)','BC (6; 16)']);
    await p.locator('#lines-results button').last().click();
    assert.match(await read(),/B un C.*16/);
    await scene('run');
    assert.match(await read(),/panāk B.*2 min.*0,4 km/);
    await p.locator('#lines-results button').nth(1).click();
    assert.match(await read(),/satiek C.*6 min.*1,2 km/);
    await scene('water');
    await p.press('#lines-x','End');
    assert.match(await read(),/tukša/);
    assert.equal(await p.getAttribute('#lines-x','max'),'8');
    await scene('free');
    assert.equal(await p.inputValue('#line-expression-2'),'2');
    assert.equal(await results(),'AB (0; 0)');
    await p.click('#lines-reset');
    await p.press('#lines-k','ArrowRight');
    assert.match(await p.inputValue('#line-expression-0'),/1,1x/);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  });
}

for (const [width,scheme] of [[320,'dark'],[375,'light'],[1268,'light']]) {
  test('Linear workshop | quantities and units sit on their respective axes at '+width,async t=>{
    const p=await open(t,width,scheme);
    await p.goto(url+'#taisnes=skrejiens');
    const plot=p.locator('#lines-graph');
    for (const [scene,xTitle,yTitle,end] of [
      ['run','Laiks (min)','Attālums no trases sākuma (km)',9],
      ['rent','Laiks (h)','Nomas maksa (€)',8],
      ['water','Laiks (min)','Ūdens tilpums (l)',8]
    ]) {
      if (scene!=='run') await p.click('[data-scene='+scene+']');
      assert.ok(await p.isHidden('#lines-units'));
      assert.equal(await plot.locator('[data-axis=x]').textContent(),xTitle);
      assert.equal(await plot.locator('[data-axis=y]').textContent(),yTitle);
      const label=await plot.getAttribute('aria-label');
      assert.ok(label.includes(xTitle) && label.includes(yTitle));
      const measure=()=>plot.evaluate(svg=>{
        const box=node=>node.getBoundingClientRect();
        const outer=box(svg), area=box(svg.querySelector(':scope > g'));
        const x=box(svg.querySelector('[data-axis=x]')), y=box(svg.querySelector('[data-axis=y]'));
        const numbers=[...svg.querySelectorAll('text:not([data-axis])')].filter(n=>/^\d/.test(n.textContent));
        const times=numbers.filter(n=>box(n).top>area.bottom);
        const vertical=numbers.filter(n=>box(n).right<area.left);
        return {
          timeTicks:times.map(n=>n.textContent),
          timeBelow:times.length>0 && times.every(n=>box(n).bottom<x.top) && x.bottom<outer.bottom && x.left>area.left && x.right<area.right,
          quantityLeft:vertical.length>0 && vertical.every(n=>box(n).left>y.right) && y.left>outer.left && y.top>outer.top && y.bottom<outer.bottom,
          axes:svg.children[1].outerHTML
        };
      });
      const before=await measure();
      assert.deepEqual(before.timeTicks,Array.from({length:end+1},(_,i)=>String(i)));
      assert.ok(before.timeBelow && before.quantityLeft,scene+' axis label layout');
      await p.press('#lines-x','End');
      assert.deepEqual(await measure(),before);
    }
    await p.click('[data-scene=free]');
    assert.equal(await plot.locator('[data-axis]').count(),0);
    assert.ok(await p.isVisible('#lines-units'));
    assert.equal(await p.innerText('#lines-units'),'y = kx + b');
  });

  test('Linear workshop | sliders keep both axes and AB still until explicit fit at '+width,async t=>{
    const p=await open(t,width,scheme);
    await p.goto(url+'#taisnes');
    await p.focus('#line-expression-2');
    await p.fill('#lines-x','-2.8');
    const frame=()=>p.evaluate(()=>{
      const svg=document.querySelector('#lines-graph'), x=document.querySelector('#lines-x');
      const ab=svg.querySelector('circle:has(title)');
      const pos=el=>{
        const r=el.getBoundingClientRect();
        return [r.left,r.top+scrollY,r.width,r.height];
      };
      return {
        ticks:[...svg.querySelectorAll(':scope > g')].slice(0,2).map(g=>g.outerHTML),
        view:svg.getAttribute('viewBox'),range:[x.min,x.max,x.step],
        ab:[ab.querySelector('title').textContent,ab.getAttribute('cx'),ab.getAttribute('cy')],
        positions:[svg,document.querySelector('#lines-k'),document.querySelector('#lines-b')].map(pos)
      };
    });
    const start=await frame();
    assert.equal(start.ab[0],'AB (2; 3)');
    await p.fill('#lines-b','-2.5');
    for (const k of ['1','0.7','0.2','0','0.1','0.3','0.9']) {
      await p.fill('#lines-k',k);
      assert.deepEqual(await frame(),start,'slope '+k);
    }
    assert.equal(await p.inputValue('#lines-x'),'-2.8');
    const ac=p.locator('#lines-results button').filter({hasText:'AC (−35; −34)'});
    assert.ok(await ac.isVisible());
    const visible=()=>p.locator('#lines-graph circle title').allTextContents();
    assert.ok(!(await visible()).includes('AC (−35; −34)'));
    assert.match(await p.innerText('#lines-readout'),/ārpus skata/);
    await p.click('#lines-fit');
    const fitted=await frame();
    assert.notDeepEqual(fitted.range,start.range);
    assert.ok((await visible()).includes('AC (−35; −34)'));
    assert.equal(await p.inputValue('#line-expression-2'),'y = 0,9x − 2,5');
    for (const [id,key] of [['k','ArrowRight'],['b','End'],['b','Home'],['x','End']]) {
      await p.press('#lines-'+id,key);
      assert.deepEqual(await frame(),fitted);
    }
    await p.click('#lines-reset');
    assert.deepEqual(await frame(),start);
    await p.focus('#line-expression-2');
    await p.fill('#lines-b','-2.5');
    await p.fill('#lines-k','0.9');
    await ac.click();
    assert.equal(await ac.getAttribute('aria-pressed'),'true');
    assert.ok((await visible()).includes('AC (−35; −34)'));
    await p.click('[data-scene=rent]');
    assert.ok(await p.isHidden('#lines-fit'));
    assert.equal(await p.getAttribute('#lines-x','max'),'8');
    await p.click('[data-scene=free]');
    assert.deepEqual(await frame(),fitted);
  });
}

for (const [width,scheme] of [[320,'dark'],[1268,'light']]) {
  test('Linear workshop | all seven slope selections, offsets and shared k at '+width,async t=>{
    const p=await open(t,width,scheme);
    await p.goto(url+'#taisnes');
    const formulas=()=>p.locator('#lines-fields input[type=text]').evaluateAll(fields=>fields.map(f=>f.value));
    const axes=()=>p.locator('#lines-graph').evaluate(svg=>[...svg.children].slice(0,2).map(g=>g.outerHTML));
    const initial=await formulas(), grid=await axes();
    const shifted=['y = 1,5x + 1','y = −0,5x + 5','y = x − 1'];
    const shared=['y = 2x + 1','y = 2x + 5','y = 2x − 1'];
    const options=['A','B','C','AB','AC','BC','ABC'];
    assert.deepEqual(await p.locator('#lines-targets option').evaluateAll(o=>o.map(i=>i.value)),options);
    for (const group of options) {
      await p.click('#lines-reset');
      await p.selectOption('#lines-targets',group);
      const selected=changed=>initial.map((v,i)=>group.includes('ABC'[i])?changed[i]:v);
      assert.deepEqual(await formulas(),initial);
      assert.equal(await p.isVisible('#lines-equal'),group.length>1);
      assert.equal(await p.locator('.lines-row[data-selected]').count(),group.length);
      if (group.length>1) {
        assert.equal(await p.inputValue('#lines-k'),'0');
        await p.fill('#lines-k','-2.2');
        await p.fill('#lines-k','0.5');
        assert.deepEqual(await formulas(),selected(shifted));
        assert.deepEqual(await axes(),grid);
        await p.fill('#lines-k','0');
        assert.deepEqual(await formulas(),initial);
        await p.check('#lines-equal');
        assert.deepEqual(await formulas(),initial);
      }
      await p.fill('#lines-k','2');
      assert.deepEqual(await formulas(),selected(shared));
      assert.deepEqual(await axes(),grid);
      if (group.length>1) assert.match(await p.innerText('#lines-results'),/paralēlas/);
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
    }
    await p.fill('#lines-k','0.1');
    assert.match(await p.innerText('#lines-readout'),/ar koordinātu asi/);
    assert.equal(await p.locator('#lines-graph circle title').count(),0);
    await p.fill('#lines-k','2');
    await p.fill('#lines-b','5');
    assert.deepEqual(await formulas(),[shared[1],shared[1],shared[2]]);
    assert.match(await p.innerText('#lines-results'),/AB sakrīt/);
    await p.click('[data-scene=run]');
    assert.ok(await p.isHidden('#lines-targets'));
    await p.click('[data-scene=free]');
    assert.equal(await p.inputValue('#lines-targets'),'ABC');
    assert.ok(await p.isChecked('#lines-equal'));
    await p.locator('.lines-row input[type=checkbox]').nth(1).uncheck();
    assert.equal(await p.inputValue('#lines-targets'),'AC');
    assert.ok(await p.locator('#lines-targets option[value=ABC]').isDisabled());
    await p.fill('#lines-k','0');
    assert.deepEqual(await formulas(),['y = 5',shared[1],'y = −1']);
    await p.click('#lines-reset');
    assert.equal(await p.inputValue('#lines-targets'),'A');
    assert.deepEqual(await formulas(),initial);
  });
}

test('Linear workshop | precise relative changes respect both coefficient limits',async t=>{
  const p=await open(t,375,'light');
  await p.goto(url+'#taisnes');
  await p.fill('#line-expression-0','999,999x + 0,033');
  await p.fill('#line-expression-1','−999,998x − 0,004');
  await p.fill('#line-expression-2','x²');
  assert.ok(await p.locator('#lines-targets option[value=ABC]').isDisabled());
  await p.selectOption('#lines-targets','AB');
  assert.equal(await p.getAttribute('#lines-k','min'),'-0.002');
  assert.equal(await p.getAttribute('#lines-k','max'),'0.001');
  await p.press('#lines-k','End');
  assert.equal(await p.inputValue('#line-expression-0'),'y = 1000x + 0,033');
  await p.press('#lines-k','Home');
  assert.equal(await p.inputValue('#line-expression-1'),'y = −1000x − 0,004');
  await p.fill('#lines-k','0');
  assert.equal(await p.inputValue('#line-expression-0'),'y = 999,999x + 0,033');
  assert.equal(await p.inputValue('#line-expression-1'),'y = −999,998x − 0,004');
  assert.equal(await p.inputValue('#line-expression-2'),'x²');
  await p.fill('#line-expression-0','1000x');
  await p.fill('#line-expression-1','−1000x');
  await p.selectOption('#lines-targets','AB');
  assert.ok(await p.isDisabled('#lines-k'));
  await p.check('#lines-equal');
  assert.ok(await p.isEnabled('#lines-k'));
});

for (const [width,scheme] of [[320,'dark'],[1200,'light']]) {
  test('Linear workshop | common catalogue precedes every graph and preserves edits at '+width,async t=>{
    const p=await open(t,width,scheme);
    await p.goto(url+'#taisnes');
    const summary=p.locator('#skill-picker > summary');
    const before=async (first,second)=>{
      const a=await p.locator(first).boundingBox(), b=await p.locator(second).boundingBox();
      assert.ok(a && b && a.y+a.height<=b.y,first+' above '+second);
    };
    assert.equal(await summary.locator('.catalogue-question').innerText(),'Ko vēlies trenēt?');
    assert.equal(await p.locator('#linear-explorer button[aria-controls="skill-picker"]').count(),0);
    await before('.view-switch','#session-options');
    await before('#session-options','#skill-picker');
    await before('#skill-picker','#linear-explorer');
    assert.ok(await p.evaluate(()=>document.querySelector('#skill-picker').nextElementSibling.id==='linear-explorer'));
    await p.fill('#line-expression-0','y = 0,7x + 2');
    await p.selectOption('#lines-targets','AC');
    await p.fill('#lines-x','1.5');
    await summary.focus();
    await p.keyboard.press('Enter');
    await p.waitForSelector('#skill-picker[open]');
    await before('#skill-picker','#linear-explorer');
    await p.keyboard.press('Space');
    await p.waitForSelector('#skill-picker:not([open])');
    assert.equal(await p.inputValue('#line-expression-0'),'y = 0,7x + 2');
    assert.equal(await p.inputValue('#lines-targets'),'AC');
    assert.equal(await p.inputValue('#lines-x'),'1.5');
    for (const key of ['rent','run','water','free']) {
      await p.click('[data-scene='+key+']');
      await before('#skill-picker','#linear-explorer');
    }
    await p.click('#exercise-menu');
    await before('#skill-picker','#linear-explorer');
    if (width<600) await summary.tap(); else await summary.click();
    await p.waitForSelector('#skill-picker[open]');
    await before('#skill-picker','#linear-explorer');
    await summary.click();
    assert.equal(await p.inputValue('#line-expression-0'),'y = 0,7x + 2');
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  });

  test('Linear workshop | catalogue, direct links and self-checks at '+width,async t=>{
    const p=await open(t,width,scheme);
    await p.goto(url);
    await p.goto(url+'#katalogs');
    await p.waitForSelector('#skill-picker[open]');
    await p.reload();
    await p.waitForFunction(()=>Math.abs(document.querySelector('#skill-picker').getBoundingClientRect().top)<26);
    assert.equal(await p.innerText('#skill-count'),'Vingrinājumi 29 no 29');
    assert.equal(await p.locator('#skill-results a[href^="#taisnes"]:visible').count(),4);
    await p.fill('#skill-search','merierices noma');
    assert.equal(await p.locator('#skill-results a:visible').count(),1);
    await p.click('#skill-results a[href="#taisnes=noma"]');
    await p.fill('#lines-answer','12');
    await p.click('#exercise-menu');
    assert.ok(await p.isVisible('#quick-family') && await p.isHidden('#workshop-header'));
    assert.equal(await p.inputValue('#lines-answer'),'12');
    assert.ok(await p.isVisible('#skill-picker > summary'));
    await p.click('#exercise-menu');
    await p.click('#skill-picker > summary');
    await p.waitForSelector('#skill-picker[open]');
    assert.equal(await p.inputValue('#skill-search'),'merierices noma');
    await p.click('#skill-picker > summary');
    assert.equal(await p.inputValue('#lines-answer'),'12');
    await p.goto(url+'#katalogs');
    await p.waitForSelector('#skill-picker[open]');
    assert.equal(new URL(p.url()).hash,'#katalogs');
    assert.equal(await p.inputValue('#skill-search'),'merierices noma');
    await p.goBack();
    await p.waitForSelector('#skill-picker:not([open]) > summary');
    assert.equal(await p.inputValue('#lines-answer'),'12');
    const message=()=>p.innerText('#lines-answer-message');
    for (const [key,fragment,answer,explanation] of [
      ['rent','noma','17,0',/21 €.*18 €/],['run','skrejiens','6.0',/1,2 km/],['water','udens','9',/24 − 3 · 5/]
    ]) {
      await p.click('[data-scene='+key+']');
      assert.equal(new URL(p.url()).hash,'#taisnes='+fragment);
      await p.reload();
      assert.equal(await p.getAttribute('#linear-explorer','data-example'),key);
      assert.equal(await p.inputValue('#lines-answer'),'');
      await p.click('#lines-check button');
      assert.match(await message(),/Ievadi skaitli/);
      await p.fill('#lines-answer','8');
      await p.press('#lines-answer','Enter');
      assert.match(await message(),/Pamēģini vēlreiz/);
      await p.fill('#lines-answer',answer);
      await p.click('#lines-check button');
      assert.match(await message(),/^Pareizi!/);
      assert.match(await message(),explanation);
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
      await p.click('[data-scene=free]');
      assert.ok(await p.isHidden('#lines-check'));
      await p.click('[data-scene='+key+']');
      assert.equal(await p.inputValue('#lines-answer'),answer);
      assert.match(await message(),explanation);
      await p.click('#lines-reset');
      assert.equal(await p.inputValue('#lines-answer'),'');
      assert.equal(await message(),'');
    }
  });
}

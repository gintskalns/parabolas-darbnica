// Exercise the real standalone workshop, without external services or real notebook data.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {workshopBrowser} = require('./workshop_browser.cjs');
const url = pathToFileURL(resolve(__dirname,'../index.html')).href+'?analytics=off#prasme=running.hill';

// Reconstruct marker coordinates from the labelled ticks, independently of plotX/plotY.
// The curve is quadratic. Checking its vertex and both ends also checks its extrema.
function checkProfiles() {
  const panel=document.querySelector('#run-hill');
  const get=selector=>panel.querySelector(selector);
  const check=(ok,what)=>{ if (!ok) throw Error(what+' for '+storyData(activeWork())); };
  const n=x=>String(x).replace('.',',').replace('-','−');
  function geometry(visible, target) {
    const svg=get('svg'), frame=svg.viewBox.baseVal;
    const px=axis=>{
      const [a,b]=svg.querySelectorAll('text[data-axis="'+axis+'"]');
      const scale=(b.getAttribute(axis)-a.getAttribute(axis))/(b.dataset.value-a.dataset.value);
      return value=>+a.getAttribute(axis)-(axis==='y'?5:0)+scale*(value-a.dataset.value);
    };
    const X=px('x'), Y=px('y');
    const inside=(x,y)=>x>=X(0)-0.01 && x<=X(4)+0.01 && y>=32 && y<=224;
    function trace(row,selector) {
      const [q,c]=row, path=get(selector);
      const [x0,y0,xc,yc,x1,y1]=path.getAttribute('d').slice(1).split(/[ Q]+/).map(Number);
      check(x0===X(0) && xc===X(2) && x1===X(4),'horizontal scale');
      for (let k=0;k<=40;k++) {
        const t=k/40, x=k/10;
        const y=(1-t)**2*y0+2*(1-t)*t*yc+t*t*y1;
        check(inside(X(x),y) && Math.abs(y-Y(300+2*c*q*x-c*x*x))<0.001,'curve at '+x);
      }
    }
    trace(visible,'[data-curve] path');
    if (target) trace(target,'[data-target] path');
    const points=[...svg.querySelectorAll('circle')];
    const [q,c]=visible;
    const positions=points.length===3?[0,q,4]:[+get('#hill-count').value];
    check(points.length===positions.length,'point count');
    points.forEach((point,i)=>{
      const x=positions[i], cx=+point.getAttribute('cx'), cy=+point.getAttribute('cy');
      check(inside(cx,cy) && Math.abs(cx-X(x))<0.001 && Math.abs(cy-Y(300+2*c*q*x-c*x*x))<0.001,'marker');
    });
    for (const label of svg.querySelectorAll('text')) {
      const b=label.getBBox();
      check(b.x>=0 && b.y>=0 && b.x+b.width<=frame.width && b.y+b.height<=frame.height,'clipped '+label.textContent);
    }
    check(get('#hill-axes').textContent.includes('x · Horizontālais attālums (km)') &&
      get('#hill-axes').textContent.includes('y · Augstums virs jūras līmeņa (m)'),'units');
    return [Y(300),Y(400)];
  }
  for (const row of storyPools.hill) {
    const [q,c]=row;
    startExercise(['hill',...row]);
    const preview=get('#hill-preview'), slider=get('#hill-count');
    check(!preview.open && !get('#hill-worked').open && !get('[data-feedback]').textContent,'new task');
    const formula='h(x) = 300 + '+2*q*c+'x − '+c+'x²';
    check(get('#hill-formula').textContent===formula && get('.lesson-prompt').textContent.includes(formula),'givens');
    preview.open=true;
    for (const x of [0,q,4]) {
      slider.value=x;
      slider.dispatchEvent(new Event('input'));
      geometry(row);
      check(get('#hill-reading').textContent.includes('h('+n(x)+')') &&
        get('#hill-reading').textContent.includes(n(300+2*q*c*x-c*x*x)+' m'),'reading');
    }
    const peak=300+2*q*c*q-c*q*q, finish=300+8*q*c-16*c;
    const expected=[q,peak,peak-300,peak-finish,finish-300,(peak-300)*100/(q*1000)];
    const steps=[...panel.querySelectorAll('#hill-worked li')];
    check(steps.length===6 && steps.every((step,i)=>step.textContent.includes('= '+n(expected[i])+[' km',' m',' m',' m',' m',' %'][i])),'steps');
    check(steps[1].textContent.includes('= '+finish+' m'),'finish');
    get('#hill-show-solution').click();
    check(+slider.value===q,'summit slider');
    geometry(row);
    get('#hill-compare').click();
    check(get('[data-target] path').getAttribute('stroke')==='var(--accent)' &&
      get('[data-curve] path').getAttribute('stroke-dasharray')==='7 5','target distinction');
    const height=get('#hill-height');
    let scale;
    for (const h of [20,100]) {
      height.value=h;
      height.dispatchEvent(new Event('input'));
      const current=geometry([2,h/4],row);
      if (scale) check(String(scale)===String(current),'common scale');
      scale=current;
    }
    check(!get('[data-feedback]').textContent && !get('[data-answer]').value,'exploration graded');
  }
  return storyPools.hill.length;
}

test('Hill profiles, comparison and answer independence in six views',async t=>{
  const browser=await workshopBrowser();
  for (const width of [375,768,1200]) for (const colorScheme of ['light','dark']) {
    await t.test(width+' '+colorScheme,async t=>{
      const page=await browser.newPage({viewport:{width,height:920},colorScheme,hasTouch:true,offline:true,reducedMotion:'reduce'});
      t.after(()=>page.close());
      page.setDefaultTimeout(5000);
      const failures=[],dialogs=[];
      let accept=false;
      page.on('pageerror',e=>failures.push(e.message));
      page.on('request',r=>{if (!r.url().startsWith('file:')) failures.push(new URL(r.url()).origin);});
      page.on('dialog',d=>{ dialogs.push(d.message()); return accept?d.accept():d.dismiss(); });
      await page.goto(url);
      const hill=page.locator('#run-hill'), l=s=>hill.locator(s);
      const fields=l('[data-answer]'), status=l('[data-feedback]'), route=l('#hill-count');
      const start=(q,c)=>page.evaluate(row=>startExercise(['hill',...row]),[q,c]);
      const fill=async values=>{for(const [i,v] of values.entries()) await fields.nth(i).fill(v);};
      const submit=()=>fields.last().press('Enter');
      const capture=async (name,selector)=>{
        if (process.env.HILL_CAPTURES && width!==768)
          await l(selector).screenshot({path:resolve(process.env.HILL_CAPTURES,name+'-'+width+'-'+colorScheme+'.png')});
      };
      assert.equal(await page.locator('html').getAttribute('data-theme'),colorScheme);
      await start(1.5,4);
      await l('#hill-hint > summary').press('Enter');
      assert.match(await l('#hill-hint li').first().innerText(),/^Atrodi virsotni/);
      const reveal=l('#hill-worked > summary');
      await reveal.press('Enter');
      assert.equal(dialogs.length,1);
      assert.ok(await reveal.evaluate(el=>!el.parentElement.open && document.activeElement===el));
      accept=true;
      await reveal.press('Enter');
      assert.equal(dialogs.length,2);
      assert.match(await l('#hill-worked').innerText(),/1,5 km.*309 m.*284 m.*9 m.*25 m.*−16 m.*0,6 %/s);
      await reveal.press('Enter');
      await l('#hill-preview > summary').tap();
      await route.press('End');
      assert.match(await l('#hill-reading').innerText(),/284 m/);
      const svg=l('svg');
      const position=await svg.evaluate(node=>{
        const pt=new DOMPoint(156,120).matrixTransform(node.getScreenCTM());
        const rect=node.getBoundingClientRect();
        return {x:pt.x-rect.left,y:pt.y-rect.top};
      });
      await svg.click({position});
      assert.equal(await route.inputValue(),'1.5');
      await route.press('ArrowRight');
      assert.equal(await route.inputValue(),'1.6');
      await svg.tap({position});
      assert.equal(await route.inputValue(),'1.5');
      await l('#hill-show-solution').click();
      await capture('control','figure');
      await l('#hill-compare').tap();
      await capture('compare','figure');
      await fill(['2','309','9','25','-16','0,6']);
      await submit();
      assert.match(await status.innerText(),/Nepareizi.*cita paugura/s);
      await fields.first().fill('1,5');
      assert.equal(await status.innerText(),'Atbilde mainīta. Pārbaudi vēlreiz.');
      await fields.nth(2).fill('25');
      await submit();
      assert.match(await status.innerText(),/D−.*D\+/s);
      await hill.getByRole('button',{name:'Mēģināt vēlreiz'}).click();
      assert.deepEqual(await fields.evaluateAll(nodes=>nodes.map(el=>el.value)),['1,5','309','25','25','-16','0,6']);
      assert.equal(await status.innerText(),'');
      await fields.nth(2).fill('9');
      await submit();
      assert.equal(await status.innerText(),'Pareizi!');
      await l('#hill-compare').click();
      await l('#hill-height').press('Home');
      assert.equal(await status.innerText(),'Pareizi!');
      await l('#hill-compare').click();
      await route.press('Home');
      assert.equal(await status.innerText(),'Pareizi!');
      await fields.first().fill('1.5');
      assert.equal(await status.innerText(),'Atbilde mainīta. Pārbaudi vēlreiz.');
      await submit();
      assert.equal(await status.innerText(),'Pareizi!');
      await page.locator('#show-answer-only').click();
      assert.ok(await l('#hill-help').isHidden());
      await page.locator('#show-practice').click();
      await start(2,20);
      await l('#hill-preview > summary').click();
      await l('#hill-compare').click();
      assert.match(await l('#hill-reading').innerText(),/profili sakrīt/);
      await fill(['2','380','80','80','0','4']);
      await submit();
      assert.equal(await status.innerText(),'Pareizi!');
      await l('#hill-new').click();
      assert.equal(await status.innerText(),'');
      assert.ok(await fields.evaluateAll(nodes=>nodes.every(el=>!el.value)));
      assert.ok(await l('#hill-count').isHidden());
      assert.notEqual(await l('#hill-formula').innerText(),'h(x) = 300 + 80x − 20x²');
      await start(1.5,8);
      await l('#hill-preview > summary').click();
      await route.press('End');
      assert.match(await l('#hill-reading').innerText(),/268 m/);
      await capture('finish','figure');
      await start(3.5,11);
      await l('#hill-preview > summary').click();
      await l('#hill-show-solution').click();
      await capture('high','figure');
      assert.equal(await page.evaluate(checkProfiles),40);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.deepEqual(failures,[]);
    });
  }
});

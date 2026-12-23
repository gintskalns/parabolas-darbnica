// Exercise the real standalone workshop, without external services or real notebook data.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {workshopBrowser} = require('./workshop_browser.cjs');
const {openExerciseMenu} = require('./exercise_menu.cjs');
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
    const netLabel='Augstuma izmaiņa no starta līdz finišam';
    check(get('#hill-net-label').textContent===netLabel+' (m)' &&
      get('#hill-hint li:nth-child(5)').textContent.includes('Δh = h(4) − h(0)') &&
      steps[4].textContent.includes(netLabel),'height change wording');
    get('#hill-show-solution').click();
    check(+slider.value===q,'summit slider');
    geometry(row);
    get('#hill-compare').click();
    check(get('[data-target] path').getAttribute('stroke')==='var(--accent)' &&
      get('[data-curve] path').getAttribute('stroke-dasharray')==='7 5','target distinction');
    const height=get('#hill-height');
    let scale;
    for (let h=20;h<=100;h+=10) {
      height.value=h;
      height.dispatchEvent(new Event('input'));
      const current=geometry([2,h/4],row);
      if (scale) check(String(scale)===String(current),'common scale');
      scale=current;
    }
    check(!get('[data-feedback]').textContent && !get('[data-answer]').value,'exploration graded');
    // Grade all profiles and compare the actual labels with independent
    // elevations, including the two uphill distances and the raised route.
    const fields = panel.querySelectorAll('[data-answer]');
    fields.forEach((field,i)=>{ field.value=n(expected[i]); field.dispatchEvent(new Event('input')); });
    get('form').requestSubmit();
    check(get('[data-feedback]').textContent==='Pareizi!' && !get('[data-finish]').hidden,'grade');
    const up=peak-300, down=peak-finish, net=finish-300;
    const signed=v=>(v>0?'+':'')+n(v);
    const dir=(q,start,end)=>[n(start)+' → '+n(end)+' m',n(q)+' km, '+n(peak)+' m',n(peak-start)+' m',n(peak-end)+' m',
      signed(end-start)+' m',n(peak-start)+' ÷ '+q*1000+' × 100 = '+n(100*(peak-start)/(q*1000))+' %'];
    const forward=dir(q,300,finish), reverse=dir(4-q,finish,300);
    const rows=[...panel.querySelectorAll('#hill-directions tbody tr')];
    check(rows.length===6 && rows.every((tr,i)=>tr.cells[1].textContent===forward[i] && tr.cells[2].textContent===reverse[i]),'directions');
    check(get('#hill-raised').textContent.includes('400 m, '+n(peak+100)+' m, '+n(finish+100)+' m'),'raised');
    check(get('#hill-why').textContent.includes(net<0?'zemāk':net>0?'augstāk':'tikpat augstu'),'finish sign');
    const reading=get('#hill-reading');
    check(reading.textContent.includes('D+ = '+n(up)+' m, D− = '+n(down)+' m') && !reading.textContent.includes('Δh'),'ascent/descent');
    check(reading.textContent.includes(netLabel+'\n'+finish+' − 300 = '+signed(net)+' m.'),'signed finish minus start');
    get('#hill-toggle-change').click();
    check(reading.textContent.includes('Δh = h(4) − h(0) = '+signed(net)+' m'),'change label');
    geometry(row);
    const [start,summit,end]=panel.querySelectorAll('[data-curve] circle');
    const lines=get('#hill-change').children;
    check(lines.length===(net?5:2) && +lines[0].getAttribute('y1')===+start.getAttribute('cy') &&
      +lines[1].getAttribute('y2')===+end.getAttribute('cy'),'true change scale');
    if (net>0) {
      const marker=+lines[2].getAttribute('x1');
      check(marker>+summit.getAttribute('cx')+8 && marker<+end.getAttribute('cx')-8,'clear of points');
    }
    check(document.documentElement.scrollWidth<=innerWidth,'page overflow');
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
        if (process.env.HILL_CAPTURES)
          await l(selector).screenshot({path:resolve(process.env.HILL_CAPTURES,name+'-'+width+'-'+colorScheme+'.png')});
      };
      assert.equal(await page.locator('html').getAttribute('data-theme'),colorScheme);
      const reading=l('#hill-reading'), height=l('#hill-height'), change=l('#hill-toggle-change');
      const values=()=>fields.evaluateAll(nodes=>nodes.map(el=>el.value));
      const snapshot=()=>page.evaluate(()=>JSON.stringify([activeWork(),Object.entries(sessionStorage)]));
      const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      const graph=l('#hill-show-solution'), compare=l('#hill-compare');
      assert.deepEqual(await page.evaluate(()=>storyData(activeWork())),[2,20]);
      // Start with a genuinely fresh session. Accepting preview is not permission
      // to show the answer, even when the comparison happens to match.
      for (const c of [20,5,15]) {
        if (c!==20) await start(2,c);
        accept=true;
        await l('#hill-preview > summary').tap();
        accept=false;
        const count=dialogs.length;
        await graph.press('Enter');
        assert.equal(dialogs.length,count+1);
        assert.ok(await graph.evaluate(el=>document.activeElement===el));
        await compare.tap();
        assert.notEqual(await height.inputValue(),String(c*4));
        for (let h=20;h<=100;h+=10) {
          await height.fill(String(h));
          if (h===4*c) {
            assert.equal(await reading.innerText(),'Abu pauguru profili sakrīt. Kā tu to vari matemātiski pierādīt?');
            assert.doesNotMatch(await l('#hill-preview').ariaSnapshot(),/D\+ =|Vidējais slīpums|Augstuma izmaiņa no starta|Virsotne ir pie/);
            assert.ok(await change.isHidden());
            if (c===20) await capture('match','#hill-preview');
          } else assert.match(await reading.innerText(),/Cits paugurs g\(x\)/);
        }
        assert.deepEqual(await values(),Array(6).fill(''));
        await compare.click();
        accept=true;
        await graph.press('Enter');
        assert.equal(dialogs.length,count+2);
        assert.match(await reading.innerText(),new RegExp((300+4*c)+' m'));
        await graph.click();
        await graph.click();
        assert.equal(dialogs.length,count+2);
        assert.ok(await l('[data-save]').isDisabled());
        assert.ok(await l('[data-finish]').isHidden());
        if (c===20) {
          await change.click();
          assert.match(await reading.innerText(),/Δh = h\(4\) − h\(0\) = 0 m/);
          await capture('level','figure');
        }
        await fits();
      }
      accept=false;
      dialogs.length=0;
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
      await route.fill('1');
      assert.match(await reading.innerText(),/Pie 1 km augstums ir 308 m\./);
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
      // A worked example cannot authorize the graph reveal for this variant.
      const attempts=dialogs.length;
      accept=false;
      await graph.press('Enter');
      assert.equal(dialogs.length,attempts+1);
      assert.ok(await change.isHidden());
      assert.doesNotMatch(await reading.innerText(),/D\+ =/);
      accept=true;
      await route.fill('2.1');
      assert.match(await reading.innerText(),/307,56 m/);
      await capture('point','figure');
      await fits();
      await graph.click();
      await capture('control','figure');
      await l('#hill-compare').tap();
      await capture('compare','figure');
      await fits();
      await fill(['2','309','9','25','-16','0,6']);
      await submit();
      const hint=await status.innerText();
      assert.match(hint,/Nepareizi.*otra paugura/s);
      assert.equal(await height.inputValue(),'80');
      assert.ok(await height.isVisible());
      await submit();
      assert.equal(await status.innerText(),hint);
      const before=await snapshot();
      await height.press('ArrowLeft');
      assert.equal(await snapshot(),before);
      await compare.click();
      assert.doesNotMatch(await status.innerText(),/otra paugura/);
      await compare.click();
      assert.equal(await status.innerText(),hint);
      await height.fill('80');
      await fields.first().fill('1,5');
      await fields.nth(1).fill('380');
      await submit();
      assert.match(await status.innerText(),/cita paugura/);
      const old=await snapshot();
      await height.press('ArrowLeft');
      assert.equal(await snapshot(),old);
      assert.doesNotMatch(await status.innerText(),/cita paugura/);
      await height.fill('80');
      assert.match(await status.innerText(),/cita paugura/);
      await fields.nth(1).fill('309');
      assert.equal(await status.innerText(),'Atbilde mainīta. Pārbaudi vēlreiz.');
      await fields.nth(2).fill('25');
      await submit();
      assert.match(await status.innerText(),/Pārbaudi D\+.*25 m atbilst kritumam D−/s);
      assert.equal(await l('[aria-invalid=true]').count(),1);
      assert.equal(await fields.nth(2).getAttribute('aria-describedby'),'hill-feedback');
      await capture('error','form');
      await capture('feedback','[data-feedback]');
      await fits();
      for (const [value,message] of [['',/Aizpildi.*D\+/],['x',/D\+.*skaitli/],['80',/Vairāki lielumi/],['25',/kritumam/]]) {
        await fields.nth(2).fill(value);
        assert.equal(await l('[aria-invalid=true]').count(),0);
        await submit();
        assert.match(await status.innerText(),message);
        assert.deepEqual(await values(),['1,5','309',value,'25','-16','0,6']);
        assert.ok(await height.isVisible());
      }
      await hill.getByRole('button',{name:'Mēģināt vēlreiz'}).click();
      assert.deepEqual(await fields.evaluateAll(nodes=>nodes.map(el=>el.value)),['1,5','309','25','25','-16','0,6']);
      assert.equal(await status.innerText(),'');
      await fields.nth(2).fill('9');
      await fields.nth(4).fill('16');
      await submit();
      assert.equal(await l('[aria-invalid=true]').count(),1);
      assert.equal(await fields.nth(4).getAttribute('aria-invalid'),'true');
      assert.equal(await fields.nth(4).getAttribute('aria-describedby'),'hill-feedback hill-net-help');
      assert.deepEqual(await values(),['1,5','309','9','25','16','0,6']);
      await fields.nth(4).fill('-16');
      assert.equal(await fields.nth(4).getAttribute('aria-describedby'),'hill-net-help');
      await submit();
      assert.equal(await status.innerText(),'Pareizi!');
      await fields.nth(5).fill('0.6');
      await submit();
      assert.equal(await status.innerText(),'Pareizi!');
      await fields.nth(5).fill('0,6');
      await submit();
      assert.equal(await status.innerText(),'Pareizi!');
      assert.equal(await l('#hill-why').innerText(),'Matīss uzkāpa 9 m un pēc tam noskrēja 25 m lejup. 9 − 25 = −16 m. Tāpēc finišs ir 16 m zemāk par startu.');
      const questions=l('[data-finish] > details');
      assert.equal(await questions.count(),5);
      assert.equal(await l('[data-finish] details[open]').count(),0);
      const facts=l('#spartathlon-facts > summary');
      assert.equal(await facts.innerText(),'Interesanti fakti');
      const state=await snapshot(), ticks=await l('#hill-axes').textContent();
      await change.press('Enter');
      assert.equal(await change.innerText(),'Paslēpt augstuma izmaiņu');
      assert.ok(await change.evaluate(el=>document.activeElement===el));
      assert.equal(await route.inputValue(),'1.5');
      assert.equal(await l('#hill-axes').textContent(),ticks);
      await capture('delta','#hill-preview');
      await change.tap();
      assert.equal(await change.innerText(),'Rādīt augstuma izmaiņu');
      for (let i=0;i<4;i++) {
        const summary=questions.nth(i).locator('summary');
        await summary.press('Enter');
        await fits();
        if (i===1) await capture('reverse','[data-finish]');
        await summary.press('Enter');
      }
      await facts.press('Enter');
      const topics=l('#spartathlon-facts details');
      assert.equal(await topics.count(),5);
      for (const topic of await topics.all()) {
        await topic.locator('summary').press('Enter');
        await fits();
      }
      const winners=topics.first().locator('time');
      assert.deepEqual(await winners.allTextContents(),['22:29:29','26:53:40','21:57:36','25:24:25']);
      const archive=topics.last();
      assert.equal(await archive.locator('dt').count(),15);
      assert.equal(await archive.locator('time').count(),36);
      assert.equal(new Set(await archive.locator('dd span').allTextContents()).size,18);
      await capture('spartathlon','#spartathlon-facts');
      assert.equal(await snapshot(),state);
      assert.deepEqual(await values(),['1,5','309','9','25','-16','0,6']);
      await l('#hill-compare').click();
      await l('#hill-height').press('Home');
      assert.equal(await status.innerText(),'Pareizi!');
      await l('#hill-compare').click();
      await route.press('Home');
      assert.equal(await status.innerText(),'Pareizi!');
      await fields.first().fill('1.5');
      assert.ok(await l('[data-finish]').isHidden());
      assert.equal(await l('#spartathlon-facts details[open]').count(),0);
      assert.ok(await change.isHidden());
      assert.doesNotMatch(await reading.innerText(),/D\+ =/);
      assert.equal(await status.innerText(),'Atbilde mainīta. Pārbaudi vēlreiz.');
      await submit();
      assert.equal(await status.innerText(),'Pareizi!');
      await facts.press('Enter');
      await archive.locator('summary').tap();
      assert.ok(await archive.getByText('34:02:19').isVisible());
      assert.ok(await archive.getByText('29:39:57').isVisible());
      await openExerciseMenu(page);
      await page.locator('#show-answer-only').click();
      assert.ok(await l('#hill-help').isHidden());
      assert.ok(await l('#hill-net-help').isHidden());
      assert.equal(await fields.nth(4).getAttribute('aria-describedby'),null);
      assert.ok(await l('[data-finish]').isHidden());
      assert.ok(await change.isHidden());
      assert.ok(await reading.isHidden());
      await openExerciseMenu(page);
      await page.locator('#show-practice').click();
      await start(2,20);
      await l('#hill-preview > summary').click();
      await l('#hill-compare').click();
      await height.fill('80');
      assert.match(await l('#hill-reading').innerText(),/profili sakrīt/);
      await fill(['2','380','80','80','0','4']);
      await submit();
      assert.equal(await status.innerText(),'Pareizi!');
      await l('#hill-new').click();
      assert.equal(await status.innerText(),'');
      assert.ok(await fields.evaluateAll(nodes=>nodes.every(el=>!el.value)));
      assert.ok(await l('#hill-count').isHidden());
      assert.equal(await l('#hill-why').textContent(),'');
      assert.equal(await l('#hill-directions tbody tr').count(),0);
      assert.ok(await change.isHidden());
      const nextRow=await page.evaluate(()=>storyData(activeWork()));
      assert.notDeepEqual(nextRow,[2,20]);
      const [nextQ,nextC]=nextRow;
      const nextFormula='h(x) = 300 + '+2*nextQ*nextC+'x − '+nextC+'x²';
      assert.equal(await l('#hill-formula').innerText(),nextFormula);
      assert.ok((await l('.lesson-prompt').innerText()).includes(nextFormula));
      await start(1.5,8);
      await l('#hill-preview > summary').click();
      await route.press('End');
      assert.match(await l('#hill-reading').innerText(),/268 m/);
      await capture('finish','figure');
      for (const [q,c,name] of [[1.5,11,'low'],[3.5,4,'short']]) {
        await start(q,c);
        await l('#hill-preview > summary').click();
        await graph.click();
        await capture(name,'figure');
      }
      await start(3.5,11);
      await l('#hill-preview > summary').click();
      await l('#hill-show-solution').click();
      await capture('high','figure');
      await change.click();
      await capture('positive','figure');
      assert.equal(await page.evaluate(checkProfiles),40);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.deepEqual(failures,[]);
    });
  }
});

test('Hill guide returns from training week with the same draft, grade and focus',async t=>{
  const browser=await workshopBrowser();
  const page=await browser.newPage({offline:true,viewport:{width:375,height:900},hasTouch:true});
  t.after(()=>page.close());
  page.setDefaultTimeout(5000);
  await page.goto(url);
  const el=selector=>page.locator(selector), fields=el('#run-hill [data-answer]');
  const guide=el('.skill-support[data-skill="running.hill"]');
  async function arrived(type,family) {
    await page.waitForFunction(type=>location.hash==='#prasme=running.'+type &&
      document.activeElement===document.querySelector('#practice-title'),type);
    assert.equal(await el('#practice-type').inputValue(),type);
    assert.equal(await el('.family-picker button[aria-pressed=true]').getAttribute('value'),family);
    assert.equal(await el('#show-practice').getAttribute('aria-pressed'),'true');
    assert.equal(await el('#practice-title-difficulty').innerText(),'Grūtības pakāpe 5/10');
  }
  await arrived('hill','parabola');
  const answers=['2','380','80','80','0','4'];
  for (const stage of ['unfinished','incorrect','correct']) {
    if (stage==='unfinished') await fields.first().fill('3');
    else {
      for (let i=stage==='incorrect'?1:0;i<6;i++) await fields.nth(i).fill(answers[i]);
      await fields.last().press('Enter');
    }
    const before=await page.evaluate(()=>activeWork());
    assert.equal(before.status,stage==='unfinished'?'idle':stage);
    const feedback=el('#hill-feedback'), verdict=await feedback.innerText();
    if (!await guide.locator('details').evaluate(e=>e.open)) await guide.locator('summary').tap();
    await guide.locator('a[href="#prasme=running.week"]').tap();
    await arrived('week','linear');
    await el('.skill-resume').press('Enter');
    await arrived('hill','parabola');
    const after=await page.evaluate(()=>activeWork());
    assert.deepEqual(after.variantV1,before.variantV1);
    assert.equal(after.status,before.status);
    assert.deepEqual(await fields.evaluateAll(nodes=>nodes.map(el=>el.value)),JSON.parse(before.answer));
    assert.equal(await feedback.innerText(),verdict);
  }
});

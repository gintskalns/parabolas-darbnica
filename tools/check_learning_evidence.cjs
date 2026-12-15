const assert = require('node:assert/strict');
const {test,before,after} = require('node:test');
const {chromium} = require('playwright');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const fs = require('node:fs');
const url = pathToFileURL(resolve(__dirname,'../index.html')).href+'?analytics=off';
const tile = '#prasme=rational.tile', week = '#prasme=running.week';
const prefix = 'parabolas-darbnica.learning.v1.';
const output = process.env.LEARNING_CAPTURES;
let browser;
before(async()=>{ browser=await chromium.launch(); });
after(async()=>{ await browser?.close(); });

async function pageFor(t,hash='',width=1200,theme='light') {
  const context = await browser.newContext({viewport:{width,height:900},hasTouch:width<600});
  t.after(()=>context.close());
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  t.after(()=>assert.deepEqual(errors,[]));
  await page.goto(url+hash);
  await page.selectOption('#appearance',theme);
  return page;
}
async function capture(p,name,selector) {
  if (!output) return;
  await p.locator(selector).evaluate(node=>node.scrollIntoView({block:'center'}));
  await p.screenshot({path:resolve(output,name+'.png')});
}
async function historyOf(page) {
  return page.evaluate(()=>{
    const state = JSON.parse(learningStore.getItem(learningPrefix+'progress.v1')) ?? newEvidence();
    const groups = learningProgress(state.events,{today:progressDay(),reviews:state.reviews}).groups;
    return {...state,groups,rows:groups.flatMap(g=>g.rows)};
  });
}
async function one(page,outcome) {
  const {rows} = await historyOf(page);
  assert.equal(rows.length,1,JSON.stringify(rows));
  assert.equal(rows[0].outcome,outcome,JSON.stringify(rows[0]));
  return rows[0].steps;
}
async function side(p,text) {
  await p.fill('#tile-side',text);
  await p.press('#tile-side','Enter');
}
async function enterDevice(p) {
  const accept = dialog=>dialog.accept();
  p.on('dialog',accept);
  await Promise.all([p.waitForEvent('load'),p.press('#session-device','Space')]);
  p.off('dialog',accept);
  assert.equal(await p.isChecked('#session-device'),true);
}

for (const width of [375,1200]) for (const theme of ['light','dark']) {
  const view = width+'-'+theme;
  test('A. Partial discriminant, scoped hint and first success '+view,async t=>{
    const set = [[1,-4,4],[1,-3,2],[2,-4,4],[-2,0,2]];
    const p = await pageFor(t,'#prakse=saknes&grutiba=1&komplekts='+encodeURIComponent(JSON.stringify(set)),width,theme);
    assert.deepEqual(await p.evaluate(()=>activeWork().coefficients),set[0]);
    const panel = p.locator('#discriminant-practice');
    if (!await panel.evaluate(e=>e.open)) await panel.locator(':scope > summary').press('Enter');
    assert.match(await panel.innerText(),/Tavs uzdevums/);
    const input = p.locator('#student-discriminant');
    await input.fill('0');
    assert.equal((await historyOf(p)).order,0);
    await input.press('Enter');
    assert.equal((await one(p,'pending')).D.outcome,'immediate');
    assert.equal((await historyOf(p)).order,1);
    const check = panel.locator('button[type=submit]');
    await panel.locator('[value="2"]').check();
    await check.click();
    assert.match(await p.innerText('#discriminant-feedback'),/ko tā zīme nozīmē/);
    await capture(p,'A-'+view,'#discriminant-form');
    await panel.locator('[value="1"]').check();
    await check.press('Enter');
    assert.equal(await p.innerText('#discriminant-feedback'),'Pareizi!');
    const steps = await one(p,'supported');
    assert.equal(steps.D.outcome,'immediate');
    assert.equal(steps.count.outcome,'supported');
    assert.equal(steps.count.first,'incorrect');
    assert.deepEqual((await historyOf(p)).events.map(e=>e.kind),['check','check','hint','check']);
    p.once('dialog',d=>d.accept());
    await p.click('#practice-solution > summary');
    await p.waitForFunction(()=>document.querySelector('#practice-key').textContent.includes('x = 2'));
    await one(p,'supported');
    await p.click('#save-work');
    const before = await historyOf(p);
    await p.reload();
    assert.equal((await historyOf(p)).order,before.order);
    await p.click('#show-answer-only');
    assert.equal(await input.isVisible(),false);
  });

  for (const mode of ['practice','answer']) {
    test('B. Tile side, saved reference and retry '+mode+' '+view,async t=>{
      const p = await pageFor(t,tile,width,theme);
      assert.equal(await p.isChecked('#session-tab'),true);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if (mode==='answer') await p.click('#show-answer-only');
      if (mode==='practice') await capture(p,'session-'+view,'#session-options');
      assert.match(await p.innerText('#tile-practice'),/Tavs uzdevums/);
      await side(p,'0,25');
      const message = await p.innerText('#tile-feedback');
      assert.match(message,/Nepareizi/);
      assert.equal(message.includes('laukumu'),mode==='practice');
      assert.equal((await historyOf(p)).order,mode==='practice'?2:1);
      await capture(p,'B-'+mode+'-'+view,'#tile-side');
      await side(p,'0,5');
      assert.equal(await p.innerText('#tile-feedback'),'Pareizi!');
      const outcome = mode==='practice'?'supported':'selfCorrected';
      const steps = await one(p,outcome);
      assert.equal(steps.side.error,'area-for-side');
      assert.equal(steps.side.outcome,outcome);
      await p.selectOption('#tile-limit','no');
      await p.locator('#tile-result form button[type=submit]').click();
      await p.click('#tile-save');
      const ref = await p.evaluate(()=>activeWork().progressRef);
      assert.equal(ref,'rational.tile:fixed:1:6/12');
      await p.reload();
      assert.equal(await p.inputValue('#tile-side'),'0,5');
      assert.equal(await p.evaluate(()=>activeWork().progressRef),ref);
      await p.click(mode==='practice'?'#show-answer-only':'#show-practice');
      await side(p,'0.50');
      await one(p,outcome);
      assert.equal((await historyOf(p)).groups[0].mode,mode);
      await p.click('#tile-new');
      assert.ok(await p.locator('#tile-side').evaluate(e=>e===document.activeElement));
      assert.equal((await historyOf(p)).rows.length,1);
    });

    test('C. Matīss, only climb needed help '+mode+' '+view,async t=>{
      const p = await pageFor(t,week,width,theme);
      if (mode==='answer') await p.click('#show-answer-only');
      const panel = p.locator('#run-week'), fields = panel.locator('[data-answer]');
      assert.match(await panel.innerText(),/Tavs uzdevums/);
      const put = async(i,value)=>fields.nth(i).fill(String(value));
      await put(0,12); await put(1,360); await fields.nth(1).press('Enter');
      const remaining = await one(p,'pending');
      assert.equal(remaining.km.outcome,'immediate');
      assert.equal(remaining.climb.outcome,'immediate');
      assert.equal(remaining.lapKm,undefined);
      await put(2,2); await put(3,1); await fields.nth(3).press('Enter');
      const feedback = panel.locator('[data-feedback]');
      assert.match(await feedback.innerText(),/Pietrūkst 90 m.*12 km un 270 m/s);
      if (mode==='practice') await capture(p,'C-'+view,'#run-week [data-feedback]');
      await put(2,1); await put(3,2); await fields.nth(3).press('Enter');
      assert.match(await feedback.innerText(),/Pareizi!.*12 km un 360 m.*60 km un 1200 m/s);
      const steps = await one(p,'supported');
      assert.equal(steps.lapKm.outcome,'immediate');
      assert.equal(steps.lapClimb.outcome,'supported');
      assert.equal(steps.lapClimb.corrected,true);
      assert.deepEqual((await historyOf(p)).events.map(e=>e.kind),['check','check','hint','check']);
      for (const w of [320,375]) {
        await p.setViewportSize({width:w,height:900});
        await p.addStyleTag({content:'#run-week table, #run-week table * {font-size:21px!important}'});
        const table = panel.locator('table');
        assert.ok(await table.evaluate(el=>el.getBoundingClientRect().right<=innerWidth &&
          el.scrollWidth<=el.clientWidth+1 && [...el.querySelectorAll('input')].every(i=>i.scrollWidth<=i.clientWidth+1)));
        if (width===375 && mode==='practice') await capture(p,'table-'+w+'-'+theme,'#run-week table');
      }
      const next = panel.locator('[data-new-week]');
      if (width===375) await next.tap();
      else await next.click();
      assert.ok(await fields.first().evaluate(e=>e===document.activeElement));
      await one(p,'supported');
    });
  }
}

test('Actual disclosures, cancellation, examples and optional graph',async t=>{
  for (const wrong of [false,true]) {
    const p = await pageFor(t,tile);
    if (wrong) await side(p,'0,25');
    const before = await historyOf(p);
    p.once('dialog',d=>d.dismiss());
    await p.press('#tile-preview summary','Enter');
    assert.equal(await p.isVisible('#tile-preview figure'),false);
    assert.deepEqual(await historyOf(p),before);
    assert.equal(await p.evaluate(()=>document.activeElement.parentElement.id),'tile-preview');
    p.once('dialog',d=>d.accept());
    await p.press('#tile-preview summary','Enter');
    await p.waitForSelector('#tile-preview figure');
    assert.match(await p.innerText('#tile-reading'),/0,5 m/);
    await side(p,'0,5');
    await one(p,wrong?'revealed':'viewedOnly');
  }
  const p = await pageFor(t,tile);
  await p.click('#tile-help [data-evidence=sheet] > summary');
  await p.click('#tile-help [data-evidence=example] > summary');
  assert.match(await p.innerText('#tile-help [data-evidence=example]'),/18 ÷ 6 = 3 m/);
  assert.deepEqual((await historyOf(p)).events.map(e=>e.kind),['sheet','example']);
  await side(p,'0,5');
  assert.deepEqual((await historyOf(p)).rows[0].help,['sheet','example']);
  p.once('dialog',d=>d.accept());
  await p.click('#tile-help [data-evidence=reveal] > summary');
  await one(p,'supported');
  const mixed = await pageFor(t,tile);
  await mixed.click('#show-answer-only');
  await side(mixed,'0,25');
  await mixed.click('#show-practice');
  assert.match(await mixed.innerText('#tile-feedback'),/laukumu/);
  await side(mixed,'0,5');
  await one(mixed,'supported');
  assert.equal((await historyOf(mixed)).groups[0].mode,'answer');
  const q = await pageFor(t,week);
  const show = q.getByRole('button',{name:'Aplūkot nedēļas grafiku'});
  q.once('dialog',d=>d.dismiss());
  await show.click();
  assert.equal((await historyOf(q)).order,0);
  q.once('dialog',d=>d.accept());
  await show.click();
  await one(q,'viewedOnly');
});

test('Device opt-in, tab isolation, reload, cloned storage, end and deletion',async t=>{
  const p = await pageFor(t,tile);
  await p.evaluate(prefix=>{
    localStorage.setItem(prefix+'basket.0','1');
    localStorage.setItem('parabolas-darbnica.analytics.off','1');
    localStorage.setItem('parabolas-darbnica.theme','dark');
  },prefix);
  await p.context().addInitScript(prefix=>{
    const get = Storage.prototype.getItem;
    window.clonedProgress = !!sessionStorage.getItem(prefix+'progress.v1');
    window.privateReads = [];
    Storage.prototype.getItem = function(key) {
      if (this===localStorage && key.startsWith(prefix)) privateReads.push(key);
      return get.call(this,key);
    };
  },prefix);
  await p.reload();
  await side(p,'0,25');
  assert.deepEqual(await p.evaluate(()=>privateReads),[]);
  assert.equal(await p.evaluate(()=>learningStore.getItem(learningPrefix+'basket.0')),null);
  const q = await p.context().newPage();
  await q.goto(url+tile);
  assert.equal(await q.inputValue('#tile-side'),'');
  await enterDevice(q);
  assert.equal(await q.inputValue('#tile-side'),'');
  assert.ok(await q.evaluate(()=>privateReads.includes(activeKey)));
  await side(q,'0,5');
  await q.click('#tile-save');
  await q.waitForFunction(()=>localStorage.getItem(learningPrefix+'progress.v1'));
  await one(q,'immediate');
  assert.equal(await p.inputValue('#tile-side'),'0,25');
  assert.deepEqual(await p.evaluate(()=>privateReads),[]);
  await p.reload();
  assert.equal(await p.inputValue('#tile-side'),'0,25');
  const popup = p.waitForEvent('popup');
  // window.open clones the opener's sessionStorage, as tab duplication does.
  await p.evaluate(()=>{window.open(location.href,'_blank');});
  const clone = await popup;
  await clone.waitForLoadState();
  assert.ok(await clone.evaluate(()=>clonedProgress));
  assert.equal(await clone.inputValue('#tile-side'),'');
  assert.equal((await historyOf(clone)).order,0);
  await clone.close();
  const personal = await p.evaluate(()=>JSON.stringify(localStorage));
  await Promise.all([p.waitForEvent('load'),p.press('#session-end','Enter')]);
  assert.equal(await p.inputValue('#tile-side'),'');
  assert.equal(await p.evaluate(()=>JSON.stringify(localStorage)),personal);
  await enterDevice(p);
  assert.equal(await p.inputValue('#tile-side'),'0,5');
  await Promise.all([side(p,'0.50'),side(q,'0.5')]);
  await q.evaluate(()=>navigator.locks.request(learningPrefix+'progress.v1',()=>{}));
  await one(q,'immediate');
  assert.equal((await historyOf(q)).order,3);
  await q.reload();
  assert.equal(await q.isChecked('#session-device'),true);
  await q.evaluate(()=>{
    localStorage.setItem(learningPrefix+'reminders.v1','[]');
    localStorage.setItem(learningPrefix+'variants.v1.tile','{}');
    pendingWrites.add(activeId);
  });
  const locked = q.waitForEvent('load');
  p.once('dialog',d=>d.accept());
  await p.click('#clear-work');
  await locked;
  await q.evaluate(()=>persistWork());
  assert.equal(await q.isChecked('#session-tab'),true);
  assert.equal(await p.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith(learningPrefix))),false);
  assert.equal(await p.evaluate(()=>localStorage.getItem('parabolas-darbnica.analytics.off')),'1');
  assert.equal(await p.evaluate(()=>localStorage.getItem('parabolas-darbnica.theme')),'dark');
  await Promise.all([p.waitForEvent('load'),p.click('#session-end')]);
  assert.equal(await p.isChecked('#session-tab'),true);
});

for (const mode of ['tab','device']) test('Clear 20 saved answers and reload in '+mode+' mode',async t=>{
  const p = await pageFor(t,tile);
  if (mode==='device') await enterDevice(p);
  for (let i=0;i<20;i++) {
    if (i) await p.click('#tile-new');
    await side(p,i===0?'0,5':'0,'+(101+i));
    await p.click('#tile-save');
  }
  const snapshot = ()=>p.evaluate(({mode,prefix})=>{
    const store = mode==='device' ? localStorage : sessionStorage;
    const keys = Object.keys(store).filter(k=>k.startsWith(prefix));
    const saved = keys.filter(k=>/^[a-f0-9]{32}$/.test(k.slice(prefix.length)) &&
      JSON.parse(store.getItem(k)).kind==='saved');
    return {keys,saved};
  },{mode,prefix});
  const before = await snapshot();
  assert.equal(before.saved.length,20);
  p.once('dialog',d=>d.accept());
  await p.click('#clear-work');
  assert.equal(await p.innerText('#clear-work-status'),'Mācību dati dzēsti.');
  const cleared = await snapshot();
  await p.reload();
  const after = await snapshot();
  assert.deepEqual(cleared.keys,[],'No learning keys may remain after deletion');
  assert.equal(await p.isChecked('#session-'+mode),true);
  // A new blank exercise may create fresh keys on reload, but no old answer may return.
  assert.deepEqual(after.saved,[]);
  assert.deepEqual(after.keys.filter(k=>before.saved.includes(k)),[]);
  assert.equal(await p.inputValue('#tile-side'),'');
  assert.equal((await historyOf(p)).rows.length,0);
});

test('Do not report success when the browser leaves a learning key behind',async t=>{
  const p = await pageFor(t,tile);
  await side(p,'0,5');
  await p.evaluate(()=>{
    const remove = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function(key) {
      if (this===sessionStorage && key===activeKey) return;
      remove.call(this,key);
    };
  });
  p.once('dialog',d=>d.accept());
  await p.click('#clear-work');
  assert.ok(await p.evaluate(()=>sessionStorage.getItem(activeKey)!==null));
  assert.match(await p.innerText('#clear-work-status'),/Neizdevās dzēst visus datus/);
});

test('Legacy tile snapshot, no inferred help, fresh grade, same mathematical key',async t=>{
  const p = await pageFor(t,tile);
  await p.evaluate(()=>{
    const work = {...activeWork(),kind:'saved',answer:'0,25',status:'incorrect'};
    delete work.variantV1;
    sessionStorage.setItem(learningPrefix+activeId,JSON.stringify(work));
  });
  await p.reload();
  assert.equal(await p.inputValue('#tile-side'),'0,25');
  assert.match(await p.innerText('#tile-feedback'),/Nepareizi/);
  assert.equal(await p.evaluate(()=>activeWork().progressRef),'legacy');
  assert.equal((await historyOf(p)).order,0);
  await side(p,'0,5');
  await one(p,'immediate');
  await p.click('#tile-save');
  await p.evaluate(()=>storyPools.tile.reverse());
  await p.click('#skill-picker > summary');
  await p.click('#skill-expand');
  await p.click('#skill-picker a[href="#prasme=rational.tile"]');
  assert.equal(await p.inputValue('#tile-side'),'0,5');
  await one(p,'immediate');
  assert.deepEqual(await p.evaluate(()=>[...records.values()].filter(r=>r.progressRef==='legacy')
    .map(r=>[r.answer,r.status])),[['0,25','incorrect']]);
});

test('Storage blocked, damaged, full or failed mid-session keeps working in memory',async t=>{
  for (const fault of ['blocked','corrupt','quota','failed']) {
    const p = await pageFor(t);
    await p.addInitScript(fault=>{
      if (fault==='blocked') Object.defineProperty(window,'sessionStorage',{get(){ throw Error('blocked'); }});
      if (fault==='corrupt') sessionStorage.setItem('parabolas-darbnica.learning.v1.active','{');
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function(key,value) {
        if (fault==='quota' || fault==='failed' && key.endsWith('progress.v1')) {
          throw new DOMException('quota','QuotaExceededError');
        }
        return set.call(this,key,value);
      };
    },fault);
    await p.goto(url+tile);
    await p.reload();
    await side(p,'0,25');
    await side(p,'0,5');
    assert.match(await p.innerText('#session-warning'),/pārlādes/i,fault);
    assert.equal(await p.innerText('#tile-feedback'),'Pareizi!',fault);
    await one(p,'supported');
  }
});

test('Intercept analytics before sending. Private evidence is absent from copied links, print and presentation',async t=>{
  for (const search of ['?analytics=off','']) {
    const p = await browser.newPage();
    t.after(()=>p.close());
    p.setDefaultTimeout(6000);
    const sent = [], sentinel = 'LV-test-816250339';
    const html = fs.readFileSync(resolve(__dirname,'../index.html'));
    // Serve this build under the production origin. No request leaves Chromium.
    await p.route('**/*',route=>{
      const req = route.request();
      if (req.isNavigationRequest()) return route.fulfill({contentType:'text/html',body:html});
      if (req.url().startsWith('https://gateway.umami.is/')) sent.push([req.url(),req.postData(),req.headers()]);
      return route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*',
        'Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'POST, OPTIONS'}});
    });
    await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{
      writeText:async text=>{window.copied=text;}
    }}));
    await p.goto('https://gintskalns.github.io/Matematikas-Laboratorija/'+search);
    await p.fill('#practice-notes',sentinel);
    await p.fill('#practice-answer','816250339');
    await p.click('#practice-check');
    await p.click('#discriminant-practice > summary');
    await p.fill('#student-discriminant','816250339');
    await p.press('#student-discriminant','Enter');
    await p.click('#save-work');
    const before = await historyOf(p);
    assert.ok(before.order>0);
    const check = value=>assert.ok(!JSON.stringify(value).includes('816250339'));
    check(before);
    await p.click('#copy-root-link');
    const link = await p.evaluate(()=>window.copied);
    assert.match(link,/#prakse=/);
    check([link,p.url()]);
    await p.click('#open-worksheet');
    await p.emulateMedia({media:'print'});
    check(await p.locator('body').ariaSnapshot());
    check(await p.locator('#worksheet-preview').textContent());
    assert.ok((await p.pdf({format:'A4'})).length>1000);
    await p.emulateMedia({media:'screen'});
    // Chromium dispatches afterprint for page.pdf and closes the preview.
    await p.waitForSelector('#worksheet-preview',{state:'hidden'});
    assert.equal((await historyOf(p)).order,before.order);
    await p.fill('#student-task','x² = 4');
    await p.press('#student-task','Enter');
    await p.click('#open-projector');
    check(await p.locator('body').ariaSnapshot());
    check(await p.locator('#equation-projector').textContent());
    await p.click('#close-projector');
    await p.waitForLoadState('networkidle');
    check([p.url(),sent]);
    assert.equal(sent.some(([,body])=>body!==null),!search);
  }
});

test('The 30 and 31 variant boundary survives reload and 200 notebook entries',async t=>{
  const p = await pageFor(t);
  const sizes = await p.evaluate(()=>{
    const counts = [];
    for (const {equation} of integerRootPairs().slice(0,31)) {
      startExercise(equation);
      const [a,b,c] = equation;
      document.querySelector('#discriminant-practice').open=true;
      studentDiscriminant.value = String(b*b-4*a*c);
      discriminantForm.elements.rootCount.value = '2';
      discriminantForm.requestSubmit();
      counts.push(JSON.parse(sessionStorage.getItem(learningPrefix+'progress.v1')).events.length);
    }
    const saved = {...activeWork(),kind:'saved'};
    for (let i=storedIds.size;i<200;i++) sessionStorage.setItem(learningPrefix+makeId(),JSON.stringify(saved));
    return counts.slice(-3);
  });
  assert.deepEqual(sizes,[29,30,30]);
  await p.reload();
  assert.equal(await p.evaluate(()=>storedIds.size),200);
  assert.equal((await historyOf(p)).rows.length,30);
  await p.evaluate(()=>discriminantForm.requestSubmit());
  assert.equal((await historyOf(p)).rows.length,30);
});

test('Discriminant help is identified by the actual open section. Variants reset disclosures',async t=>{
  const p = await pageFor(t,'#discriminant-practice');
  await p.fill('#student-discriminant','abc');
  await p.press('#student-discriminant','Enter');
  const invalid = await historyOf(p);
  assert.deepEqual(invalid.events[0].steps,{D:'invalid',count:'empty'});
  assert.equal(invalid.rows.length,0);
  const solution = p.locator('#discriminant-practice [data-evidence=reveal] summary');
  p.once('dialog',d=>d.dismiss());
  await solution.press('Enter');
  assert.equal((await historyOf(p)).order,1);
  p.once('dialog',d=>d.accept());
  await solution.press('Enter');
  await solution.locator('..').locator('ol').waitFor();
  await one(p,'viewedOnly');
  await p.click('#practice-hint > summary');
  await p.selectOption('#practice-choice','1');
  assert.equal(await p.isVisible('#practice-hint ol'),true);
  assert.equal(await p.isVisible('#discriminant-practice [data-evidence=reveal] ol'),false);
  const key = await p.evaluate(()=>pilotIdentity(activeWork()).variant);
  assert.deepEqual((await historyOf(p)).events.filter(e=>e.variant===key).map(e=>e.kind),['sheet','example']);
  assert.equal(await p.inputValue('#student-discriminant'),'');
  assert.equal(await p.innerText('#discriminant-feedback'),'');
  assert.equal((await historyOf(p)).rows.length,1);
});

test('Practice follows a changed mathematical variant, not the shuffled slot',async t=>{
  const p = await pageFor(t,tile);
  await side(p,'0,25');
  const before = await p.innerText('#tile-practice .lesson-prompt');
  await p.getByRole('button',{name:'Mēģināt vēlreiz',exact:true}).click();
  assert.equal(await p.inputValue('#tile-side'),'0,25');
  assert.equal(await p.innerText('#tile-practice .lesson-prompt'),before);
  await p.click('#tile-new');
  assert.equal(await p.inputValue('#tile-side'),'');
  assert.equal(await p.innerText('#tile-feedback'),'');
  assert.notEqual(await p.innerText('#tile-practice .lesson-prompt'),before);
  const [L,n] = await p.evaluate(()=>storyData(activeWork()));
  await side(p,String(L/n));
  const history = await historyOf(p);
  assert.deepEqual(history.rows.map(r=>[r.variant,r.outcome]),[['6/12','pending'],[L+'/'+n,'immediate']]);
});

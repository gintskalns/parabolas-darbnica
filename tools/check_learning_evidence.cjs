const assert = require('node:assert/strict');
const {test,before,after} = require('node:test');
const {once} = require('node:events');
const {createServer} = require('node:http');
// The default CI run remains Chromium. The transition cases also run on Firefox and WebKit.
const browserName = process.env.MATHLAB_BROWSER || 'chromium';
assert.ok(['chromium','firefox','webkit'].includes(browserName),'Unknown test browser');
const engine = require('playwright')[browserName];
const {openExerciseMenu,chooseTheme} = require('./exercise_menu.cjs');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const fs = require('node:fs');
const workshop = resolve(__dirname,'../index.html');
const tile = '#prasme=rational.tile', week = '#prasme=running.week';
const prefix = 'parabolas-darbnica.learning.v1.';
const output = process.env.LEARNING_CAPTURES;

// Early sessionStorage reads on file: reloads can see an empty tab in Chromium.
// Use one HTTP origin for all tabs, serving only the built workshop on loopback.
const endpoint = '/index.html?analytics=off';
const html = fs.readFileSync(workshop);
const server = createServer((req,res)=>{
  if (req.method!=='GET' || req.url!==endpoint) return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html);
});
let browser, url;
before(async()=>{
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  url = 'http://127.0.0.1:'+server.address().port+endpoint;
  browser = await engine.launch();
  console.log('Learning checks',browserName,browser.version());
});
after(async()=>{
  try { await browser?.close(); }
  finally {
    if (server.listening) await new Promise(resolve=>server.close(resolve));
  }
});

async function pageFor(t,hash='',width=1200,theme='light') {
  const context = await browser.newContext({viewport:{width,height:900},hasTouch:width<600});
  t.after(()=>context.close());
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  t.after(()=>assert.deepEqual(errors,[]));
  await page.goto(url+hash);
  await chooseTheme(page,theme);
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
  // The skill route schedules heading focus on its first post-load frame.
  // In WebKit that can land between fill's focus and text insertion.
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())));
  await p.fill('#tile-side',text);
  assert.equal(await p.inputValue('#tile-side'),text,'tile input before submitting');
  await p.press('#tile-side','Enter');
}
async function saveAndWait(p,selector='#session-save') {
  await p.click(selector);
  await p.waitForSelector('#session-options[data-state=saved]');
}

// Use the same loopback server and real built application as the other reload checks.
require('./save_reliability.cjs')({pageFor,side,tile,saveAndWait,historyOf});
require('./save_coordination.cjs')({pageFor,side,tile,saveAndWait});
require('./save_progress.cjs')({pageFor,side,tile,saveAndWait,historyOf});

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
    await saveAndWait(p,'#save-work');
    const before = await historyOf(p);
    await p.reload();
    assert.equal((await historyOf(p)).order,before.order);
    await p.click('#show-answer-only');
    assert.equal(await input.isVisible(),false);
  });

  for (const mode of ['practice','answer']) {
    test('B. Tile side, saved reference and retry '+mode+' '+view,async t=>{
      const p = await pageFor(t,tile,width,theme);
      assert.equal(await p.getAttribute('#session-options','data-state'),'temporary');
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await openExerciseMenu(p);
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
      await saveAndWait(p,'#tile-save');
      const ref = await p.evaluate(()=>activeWork().progressRef);
      assert.equal(ref,'rational.tile:fixed:1:6/12');
      await p.reload();
      assert.equal(await p.inputValue('#tile-side'),'0,5');
      assert.equal(await p.evaluate(()=>activeWork().progressRef),ref);
      await openExerciseMenu(p);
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
      if (mode==='answer') {
        await openExerciseMenu(p);
        await p.click('#show-answer-only');
      }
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
  await openExerciseMenu(mixed);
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

test('Explicit browser saves, tab isolation, reload, cloned storage, end and deletion',async t=>{
  const p = await pageFor(t,tile);
  await p.evaluate(prefix=>{
    localStorage.setItem(prefix+'basket.0','1');
    localStorage.setItem('parabolas-darbnica.analytics.off','1');
    localStorage.setItem('parabolas-darbnica.theme','dark');
  },prefix);
  await p.context().addInitScript(prefix=>{
    const get = Storage.prototype.getItem;
    window.clonedProgress = !!sessionStorage.getItem(prefix+'progress.v1');
    window.reloadMarker = 'unread';
    window.privateReads = [];
    Storage.prototype.getItem = function(key) {
      if (this===localStorage && key.startsWith(prefix)) privateReads.push(key);
      const value = get.call(this,key);
      // Observe the application's own read without adding a startup storage probe.
      if (this===sessionStorage && key===prefix+'resume-tab') window.reloadMarker = value;
      return value;
    };
  },prefix);
  await p.reload();
  await side(p,'0,25');
  assert.deepEqual(await p.evaluate(()=>privateReads),[]);
  assert.equal(await p.evaluate(()=>learningStore.getItem(learningPrefix+'basket.0')),null);
  const q = await p.context().newPage();
  await q.goto(url+tile);
  assert.equal(await q.inputValue('#tile-side'),'');
  await side(q,'0,5');
  assert.deepEqual(await q.evaluate(()=>privateReads),[]);
  await saveAndWait(q,'#tile-save');
  await one(q,'immediate');
  assert.equal(await p.inputValue('#tile-side'),'0,25');
  assert.deepEqual(await p.evaluate(()=>privateReads),[]);
  await p.reload();
  assert.equal(await p.inputValue('#tile-side'),'0,25');
  // Preserve the native popup test. Some engines run their init script
  // only in about:blank. In that case also exercise a known copied session.
  const inherited = await p.evaluate(()=>Object.entries(sessionStorage).filter(([k])=>k.startsWith(learningPrefix)));
  assert.ok(inherited.some(([k])=>k===prefix+'progress.v1'));
  const popup = p.waitForEvent('popup');
  await p.evaluate(()=>{window.open(location.href,'_blank');});
  const clone = await popup;
  await clone.waitForURL(p.url());
  await clone.waitForSelector('#tile-side');
  assert.equal(await clone.inputValue('#tile-side'),'');
  assert.equal((await historyOf(clone)).order,0);
  if (browserName!=='chromium' && !await clone.evaluate(()=>window.clonedProgress)) {
    t.diagnostic('Native popup did not expose a copied session at init. Also testing an explicit copy.');
    await clone.goto('about:blank');
    await clone.addInitScript(entries=>{
      for (const [k,v] of entries) sessionStorage.setItem(k,v);
      window.copiedBeforeStart = !!sessionStorage.getItem('parabolas-darbnica.learning.v1.progress.v1');
    },inherited);
    await clone.goto(url+tile);
    assert.ok(await clone.evaluate(()=>copiedBeforeStart));
  } else assert.ok(await clone.evaluate(()=>clonedProgress));
  assert.equal(await clone.inputValue('#tile-side'),'');
  assert.equal((await historyOf(clone)).order,0);
  await clone.close();
  const personal = await p.evaluate(()=>JSON.stringify(localStorage));
  await openExerciseMenu(p);
  await p.press('#session-end','Enter');
  await Promise.all([p.waitForEvent('load'),p.click('#save-discard')]);
  assert.equal(await p.inputValue('#tile-side'),'');
  assert.equal(await p.evaluate(()=>JSON.stringify(localStorage)),personal);
  assert.deepEqual(await p.evaluate(()=>privateReads),[]);
  await openExerciseMenu(p);
  await p.click('#session-list');
  await p.click('#work-list article .continue-work');
  assert.equal(await p.inputValue('#tile-side'),'0,5');
  await one(p,'immediate');
  await Promise.all([side(p,'0.50'),side(q,'0.5')]);
  await one(q,'immediate');
  await Promise.all([saveAndWait(p),saveAndWait(q)]);
  assert.equal(await p.evaluate(()=>learningStore.browserRecords().size),3);
  const receipt = await q.evaluate(()=>JSON.parse(sessionStorage.getItem(learningPrefix+activeId))?.answer);
  await q.reload();
  const field = await q.inputValue('#tile-side');
  if (field!=='0.5') {
    const trace = await q.evaluate(()=>({
      marker:window.reloadMarker, navigation:performance.getEntriesByType('navigation')[0]?.type,
      discarded:document.wasDiscarded, active:activeWork().answer,
      saved:[...learningStore.browserRecords().values()].map(row=>row.answer),
      later:document.getElementById('tile-side').value
    }));
    t.diagnostic(JSON.stringify({receipt,field,...trace}));
  }
  assert.equal(field,'0.5');
  await q.evaluate(()=>{
    localStorage.setItem(learningPrefix+'reminders.v1','[]');
    localStorage.setItem(learningPrefix+'variants.v1.tile','{}');
    pendingWrites.add(activeId);
  });
  p.once('dialog',d=>d.accept());
  await p.click('#clear-work');
  await q.waitForFunction(()=>learningStore.revoked);
  await q.evaluate(()=>persistWork());
  await side(q,'0,51');
  assert.equal(await q.isDisabled('#session-save'),true);
  await q.reload();
  assert.equal(await q.inputValue('#tile-side'),'');
  assert.equal((await historyOf(q)).order,0);
  assert.equal(await p.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith(learningPrefix))),false);
  assert.equal(await p.evaluate(()=>localStorage.getItem('parabolas-darbnica.analytics.off')),'1');
  assert.equal(await p.evaluate(()=>localStorage.getItem('parabolas-darbnica.theme')),'dark');
  await openExerciseMenu(p);
  await Promise.all([p.waitForEvent('load'),p.click('#session-end')]);
  assert.equal(await p.isVisible('#session-save'),true);
});

for (const mode of ['tab','device']) test('Clear 20 saved answers and reload in '+mode+' mode',async t=>{
  const p = await pageFor(t,tile);
  for (let i=0;i<20;i++) {
    if (i) await p.click('#tile-new');
    await side(p,i===0?'0,5':'0,'+(101+i));
    await saveAndWait(p,'#tile-save');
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
  await p.waitForFunction(()=>document.querySelector('#clear-work-status').textContent==='Mācību dati dzēsti.');
  assert.equal(await p.innerText('#clear-work-status'),'Mācību dati dzēsti.');
  const cleared = await snapshot();
  await p.reload();
  const after = await snapshot();
  assert.deepEqual(cleared.keys,[],'No learning keys may remain after deletion');
  assert.equal(await p.getAttribute('#session-options','data-state'),'temporary');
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
  await p.waitForFunction(()=>document.querySelector('#clear-work-status').textContent.includes('Neizdevās'));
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
  await saveAndWait(p,'#tile-save');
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
    // Serve this build under the production origin. No request leaves the browser.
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
    await saveAndWait(p,'#save-work');
    const before = await historyOf(p);
    assert.ok(before.order>0);
    const check = value=>assert.ok(!JSON.stringify(value).includes('816250339'));
    check(before);
    await p.click('#copy-root-link');
    const link = await p.evaluate(()=>window.copied);
    assert.match(link,/#prakse=/);
    check([link,p.url()]);
    for (const answers of [false,true]) {
      await p.click('#open-worksheet');
      if (answers) await p.getByRole('radio',{name:'Uzdevumus un atbilžu lapu'}).check();
      await p.emulateMedia({media:'print'});
      check(await p.locator('body').ariaSnapshot());
      check(await p.locator('#worksheet-preview').textContent());
      // Only Chromium has Playwright's PDF API. Inspect the same print media
      // in other engines and close the preview through its accessible button.
      if (browserName==='chromium') assert.ok((await p.pdf({format:'A4'})).length>1000);
      await p.emulateMedia({media:'screen'});
      if (browserName!=='chromium') await p.click('#close-worksheet');
      await p.waitForSelector('#worksheet-preview',{state:'hidden'});
    }
    assert.equal((await historyOf(p)).order,before.order);
    await openExerciseMenu(p);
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

// Browser snapshots are independent of the automatically restored tab draft.
async function savedCount(p) {
  return p.evaluate(()=>learningStore.browserRecords().size);
}
async function solveAndNote(p,answer,note) {
  await p.fill('#practice-notes',note);
  await p.fill('#practice-answer',answer);
  if (await p.isVisible('#excluded-answer')) await p.fill('#excluded-answer','0');
  await p.click('#practice-check');
  assert.match(await p.innerText('#practice-feedback'),/Pareizi!/);
}
async function endLesson(p,choice) {
  await openExerciseMenu(p);
  const load = p.waitForEvent('load');
  await p.click('#session-end');
  if (choice) await p.click(choice);
  await load;
}

for (const width of [375,1200]) test('Notebook opens on the first click after switching to Explore at '+width,async t=>{
  const p = await pageFor(t,'#practice-title',width);
  const note = 'TESTS-123';
  await solveAndNote(p,'1; 2',note);
  await saveAndWait(p,'#save-work');
  const saved = () => p.evaluate(()=>Object.entries(localStorage).filter(([key])=>key.startsWith(learningPrefix)).sort());
  const before = await saved();
  assert.equal(await savedCount(p),1);
  await openExerciseMenu(p);
  await p.click('#session-list');
  const row = p.locator('#work-list article').filter({hasText:note});
  await row.waitFor();

  // Leave the list open before changing modes, just as a student might.
  await p.click('#show-explorer');
  await p.waitForSelector('#explorer-view');
  assert.equal(await p.isHidden('#notebook'),true);
  const state = () => p.evaluate(()=>[notebook.open,sessionList.getAttribute('aria-expanded')]);
  const hidden = await state();
  await p.click('#session-list');
  assert.equal(await p.isVisible('#notebook > summary'),true,'one click must reveal the notebook');
  assert.deepEqual(hidden,[false,'false']);
  await row.waitFor();
  assert.deepEqual(await state(),[true,'true']);
  assert.equal(await p.evaluate(()=>document.activeElement===notebook.querySelector('summary')),true);
  await p.click('#session-list');
  await row.waitFor({state:'hidden'});
  assert.deepEqual(await state(),[false,'false']);
  await p.press('#session-list','Enter');
  await row.getByRole('button',{name:'Turpināt darbu'}).click();
  assert.equal(await p.inputValue('#practice-notes'),note);
  assert.equal(await p.inputValue('#practice-answer'),'1; 2');
  assert.equal(await p.innerText('#practice-feedback'),'Pareizi!');
  assert.deepEqual(await saved(),before);
});

test('A saved parabola never switches to the earlier rational exercise',async t=>{
  const p = await pageFor(t,'#prasme=rational.roots-and-domain');
  await solveAndNote(p,'−2; 2','AGRĀKAIS_DARBS');
  await saveAndWait(p,'#save-work');
  assert.equal(await savedCount(p),1);
  await endLesson(p);
  await p.goto(url+'#practice-title');
  await p.click('#notebook > summary');
  await p.selectOption('#work-filter','errors');
  await p.click('#back-to-work');
  await solveAndNote(p,'1; 2','TESTA_PIEZIME');
  const current = ()=>p.evaluate(()=>[workshop.dataset.family,activeWork().coefficients,
    practiceAnswer.value,notesBox.value,document.getElementById('practice-feedback').innerText,
    document.getElementById('practice-curve').getAttribute('d'),setProgress.textContent,performance.timeOrigin]);
  const before = await current();
  assert.deepEqual(before.slice(0,4),['parabola',[1,-3,2],'1; 2','TESTA_PIEZIME']);
  await p.dblclick('#session-save');
  await p.waitForSelector('#session-options[data-state=saved]');
  assert.deepEqual(await current(),before);
  assert.equal(await savedCount(p),2);
  assert.equal(await p.isHidden('#save-work'),true);
  assert.match(await p.innerText('#save-title'),/^Saglabāts šajā pārlūkā plkst\. \d\d\.\d\d$/);
  assert.ok((await p.innerText('#work-status')).includes(await p.innerText('#save-title')));
  await openExerciseMenu(p);
  await p.press('#session-list','Enter');
  const cards = p.locator('#work-list article');
  await cards.first().waitFor();
  assert.equal(await p.inputValue('#work-filter'),'all');
  assert.match(await cards.first().innerText(),/TESTA_PIEZIME/);
  await p.click('#back-to-work');
  assert.deepEqual(await current(),before);
  await endLesson(p);
  const reopened = await p.context().newPage();
  reopened.setDefaultTimeout(5000);
  await reopened.goto(url);
  assert.equal(await reopened.inputValue('#practice-notes'),'');
  assert.equal(await reopened.locator('#work-list article').count(),0);
  await openExerciseMenu(reopened);
  await reopened.click('#session-list');
  for (const [note,family,answer] of [['AGRĀKAIS_DARBS','rational','−2; 2'],['TESTA_PIEZIME','parabola','1; 2']]) {
    const row = reopened.locator('#work-list article').filter({hasText:note});
    if (family==='parabola') await reopened.evaluate(()=>{
      const grade = assessAnswer;
      // Rendering the notebook can also inspect the older rational exercise.
      window.checkedAnswers = [];
      assessAnswer = (...args)=>{ window.checkedAnswers.push(args[1]); return grade(...args); };
    });
    await row.getByRole('button',{name:'Turpināt darbu'}).click();
    assert.deepEqual(await reopened.evaluate(()=>[workshop.dataset.family,notesBox.value,practiceAnswer.value,activeWork().status]),
      [family,note,answer,'correct']);
  }
  const checked = await reopened.evaluate(()=>window.checkedAnswers);
  t.diagnostic('Answers evaluated while opening the saved parabola: '+JSON.stringify(checked));
  assert.ok(!checked.includes('1; 2'),'Opening the saved parabola must not reassess its roots: '+JSON.stringify(checked));
  await reopened.fill('#practice-notes','Izlabotā versija');
  assert.equal(await reopened.innerText('#save-title'),'Izmaiņas vēl nav saglabātas');
  await openExerciseMenu(reopened);
  await reopened.click('#session-end');
  await reopened.click('#save-cancel');
  assert.equal(await reopened.inputValue('#practice-notes'),'Izlabotā versija');
  const openEarlier = reopened.locator('#work-list article').filter({hasText:'AGRĀKAIS_DARBS'}).getByRole('button',{name:'Turpināt darbu'});
  await openEarlier.click();
  await reopened.click('#save-cancel');
  assert.equal(await reopened.inputValue('#practice-notes'),'Izlabotā versija');
  await openEarlier.click();
  await reopened.click('#save-continue');
  await reopened.waitForFunction(()=>notesBox.value==='AGRĀKAIS_DARBS');
  assert.equal(await savedCount(reopened),3);
  assert.match(await reopened.innerText('#work-list'),/Izlabotā versija/);
  await reopened.locator('#work-list article').filter({hasText:'TESTA_PIEZIME'}).getByRole('button',{name:'Turpināt darbu'}).click();
  assert.equal(await reopened.inputValue('#practice-notes'),'TESTA_PIEZIME');
  assert.equal(await reopened.inputValue('#practice-answer'),'1; 2');
});

test('Failed writes preserve the last version and retries are idempotent',async t=>{
  for (const fault of ['SecurityError','QuotaExceededError','afterWrite','limit']) {
    const p = await pageFor(t,'#practice-title');
    await solveAndNote(p,'1; 2','original');
    await saveAndWait(p);
    await p.fill('#practice-notes','edit');
    await p.evaluate(fault=>{
      const save = Storage.prototype.setItem;
      const full = [];
      if (fault==='limit') for(let i=1;i<200;i++) {
        const name = learningPrefix+makeId();
        localStorage.setItem(name,JSON.stringify(activeWork()));
        full.push(name);
      }
      Storage.prototype.setItem = function(key,value) {
        if (this!==localStorage || !key.startsWith(learningPrefix)) return save.call(this,key,value);
        if (fault==='afterWrite') save.call(this,key,value);
        throw new DOMException('Test refusal',fault);
      };
      window.allowWrites = ()=>{
        Storage.prototype.setItem = save;
        for(const name of full) localStorage.removeItem(name);
      };
    },fault);
    await openExerciseMenu(p);
    await p.click('#session-end');
    await p.click('#save-continue');
    await p.waitForSelector('#session-options[data-state=error]');
    assert.equal(await p.innerText('#save-title'),fault==='afterWrite' ? 'Saglabāšana nav apstiprināta' : 'Neizdevās saglabāt');
    assert.equal(await p.inputValue('#practice-notes'),'edit');
    assert.equal(await p.innerText('#session-save'),'Mēģināt vēlreiz');
    if (fault==='limit') assert.match(await p.innerText('#session-info'),/200/);
    await p.evaluate(()=>allowWrites());
    await p.press('#save-work','Enter');
    await p.waitForSelector('#session-options[data-state=saved]');
    const notes = await p.evaluate(()=>[...learningStore.browserRecords().values()].map(r=>r.notes).sort());
    assert.deepEqual(notes,['edit','original'],fault);
  }
});

test('Delayed save cannot capture changes or revive work after deletion',async t=>{
  const p = await pageFor(t,'#practice-title');
  await solveAndNote(p,'1; 2','one');
  const hold = ()=>p.evaluate(()=>new Promise(ready=>{
    navigator.locks.request(learningPrefix+'notebook',()=>new Promise(release=>{
      window.releaseSave=release;
      ready();
    }));
  }));
  await hold();
  await p.press('#session-save','Enter');
  await p.press('#session-save','Enter');
  await p.click('#save-work');
  await p.fill('#practice-notes','two');
  await p.evaluate(()=>releaseSave());
  await p.waitForFunction(()=>!pendingSave);
  assert.equal(await savedCount(p),0);
  assert.equal(await p.inputValue('#practice-notes'),'two');
  await p.evaluate(()=>{
    document.querySelector('#session-save').click();
    document.querySelector('#save-work').click();
  });
  await p.waitForSelector('#session-options[data-state=saved]');
  assert.equal(await savedCount(p),1);
  await hold();
  await p.fill('#practice-notes','do not resurrect');
  await p.click('#session-save');
  p.once('dialog',d=>d.accept());
  await p.click('#clear-work');
  await p.evaluate(()=>releaseSave());
  await p.evaluate(()=>navigator.locks.request(learningPrefix+'notebook',()=>true));
  assert.equal(await savedCount(p),0);
  assert.equal(await p.inputValue('#practice-notes'),'');
});

test('Only the chosen work and its own help history survive the lesson',async t=>{
  const p = await pageFor(t,'#practice-title');
  await p.fill('#practice-notes','ONLY_TEMP_3007');
  await p.click('#discriminant-practice > summary');
  await p.fill('#student-discriminant','1');
  await p.press('#student-discriminant','Enter');
  await p.click('#skill-picker > summary');
  await p.click('#skill-expand');
  await p.click('#skill-picker a[href="#prasme=rational.tile"]');
  await side(p,'0,25');
  await side(p,'0,5');
  const before = await historyOf(p);
  assert.equal(before.rows.length,2);
  await saveAndWait(p);
  assert.deepEqual(await historyOf(p),before);
  assert.equal(await p.evaluate(()=>JSON.stringify(localStorage).includes('ONLY_TEMP_3007')),false);
  assert.equal(await p.evaluate(()=>JSON.stringify(localStorage).includes('quadratic.discriminant')),false);
  await openExerciseMenu(p);
  await p.click('#session-end');
  assert.match(await p.innerText('#save-reason'),/citi iesāktie darbi/);
  await Promise.all([p.waitForEvent('load'),p.click('#save-discard')]);
  await openExerciseMenu(p);
  await p.click('#session-list');
  await p.click('#work-list article .continue-work');
  const step = await one(p,'supported');
  assert.equal(step.side.error,'area-for-side');
  assert.equal(await p.inputValue('#tile-side'),'0,5');
  const prior = await historyOf(p);
  await p.click('#work-list article .continue-work');
  assert.deepEqual(await historyOf(p),prior);
});

test('Compact strip keeps interrupted deletion visible across catalogue modes',async t=>{
  const p = await pageFor(t,'#practice-title',375,'dark');
  await p.fill('#practice-answer','1; 2');
  await saveAndWait(p);
  await p.fill('#practice-notes','Another version');
  assert.equal(await p.getAttribute('#session-options','data-state'),'edited');
  await p.evaluate(()=>{
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key,value) {
      if (this===localStorage && key==='parabolas-darbnica.deletion-confirmed') {
        Storage.prototype.setItem = set;
        return;
      }
      return set.call(this,key,value);
    };
  });
  const erase = async()=>{
    p.once('dialog',d=>d.accept());
    await p.press('#clear-work','Enter');
    await p.waitForFunction(()=>!document.querySelector('main').inert);
    assert.equal(await p.evaluate(()=>document.activeElement.id),'clear-work-status');
  };
  await erase();
  assert.match(await p.innerText('#clear-work-status'),/Neizdevās/);
  for (const mode of ['practice','answer-only','explorer','practice']) {
    await openExerciseMenu(p);
    await p.tap('#show-'+mode);
    assert.equal(await p.getAttribute('#session-options','data-state'),'error');
    assert.equal(await p.innerText('#save-title'),'Datu dzēšana nav pabeigta');
    assert.equal(await p.getAttribute('#save-title','aria-describedby'),'session-info');
    assert.match(await p.innerText('#session-info'),/Atkārto dzēšanu/);
    assert.equal(await p.isDisabled('#session-save'),true);
    assert.equal(await p.isVisible('#session-save'),mode!=='explorer');
    if (mode!=='explorer') assert.equal(await p.isDisabled('#save-work'),true);
  }
  await erase();
  assert.equal(await p.innerText('#clear-work-status'),'Mācību dati dzēsti.');
  assert.equal(await p.inputValue('#practice-answer'),'');
  assert.equal(await p.getAttribute('#session-options','data-state'),'temporary');
  await p.fill('#practice-answer','3');
  assert.equal(await p.isEnabled('#session-save'),true);
});

test('Single save action at phone and desktop widths with keyboard and touch',async t=>{
  for (const width of [320,375,1200]) for (const theme of ['light','dark']) {
    const p = await pageFor(t,'#practice-title',width,theme);
    await openExerciseMenu(p);
    if (width<600) await p.addStyleTag({content:'html {font-size:21px} #session-options * {font-size:max(1rem,21px)}'});
    assert.equal(await p.isDisabled('#session-save'),true);
    assert.equal(await p.getAttribute('#save-title','role'),'status');
    const top = ()=>p.locator('#practice-title').evaluate(e=>e.getBoundingClientRect().top+scrollY);
    const stripHeight = ()=>p.locator('#session-options').evaluate(e=>e.getBoundingClientRect().height);
    const original = await top(), height = await stripHeight();
    assert.match(await p.innerText('#session-info'),/vispirms ievadi atbildi vai piezīmi/);
    await p.fill('#practice-answer','1');
    // Firefox rounds viewport coordinates and scrollY separately after focus
    // scrolls the page. A sub-0.001 px residual is below a layout unit.
    const delta = Math.abs(await top()-original);
    assert.ok(delta===0 || (browserName==='firefox' && delta<0.001),
      'First character moved the exercise by '+delta+' CSS px');
    assert.equal(await stripHeight(),height,'First character must not resize the save strip');
    assert.match(await p.innerText('#session-info'),/citi šī pārlūka profila lietotāji/);
    assert.ok(await p.isEnabled('#session-save'));
    if (width===1200) {
      const strip = await p.locator('#session-options').boundingBox();
      assert.ok(Math.abs(strip.height-82)<=1,JSON.stringify(strip));
    }
    await solveAndNote(p,'1; 2','Rīga');
    await capture(p,'temporary-'+width+'-'+theme,'#session-options');
    const fits = ()=>p.evaluate(()=>[document.documentElement.scrollWidth<=innerWidth,
      ...[...document.querySelectorAll('#session-options button,#save-title,#session-info')].filter(n=>!n.hidden)
        .map(n=>n.getBoundingClientRect().right<=innerWidth && n.scrollWidth<=n.clientWidth+1)]);
    assert.ok((await fits()).every(Boolean),width+' '+theme);
    if (width<600) await p.tap('#session-save');
    else await p.press('#session-save','Enter');
    await p.waitForSelector('#session-options[data-state=saved]');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'save-title');
    assert.ok((await fits()).every(Boolean),width+' '+theme);
    assert.match(await p.locator('#session-options').ariaSnapshot(),/Saglabāts šajā pārlūkā plkst/);
    await capture(p,'saved-'+width+'-'+theme,'#session-options');
    await p.fill('#practice-answer','3');
    await capture(p,'edited-'+width+'-'+theme,'#session-options');
    assert.ok((await fits()).every(Boolean));
    await p.evaluate(()=>{
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function(k,v) {
        if(this===localStorage) throw new DOMException('Full','QuotaExceededError');
        set.call(this,k,v);
      };
    });
    await p.click('#save-work');
    await p.waitForSelector('#session-options[data-state=error]');
    assert.ok((await fits()).every(Boolean));
    assert.match(await p.innerText('#work-status'),/Neizdevās saglabāt/);
    await capture(p,'error-'+width+'-'+theme,'#session-options');
  }
});

test('Only explicit saves carry the visible grade across sessions in every family',async t=>{
  for (const [hash,input,value,feedback] of [
    ['#prasme=hyperbola.coefficient','#practice-answer','−6','#practice-feedback'],
    ['#prasme=polynomial.value','#poly-answer','−6','#poly-feedback'],
    ['#discriminant-practice','#student-discriminant','1','#discriminant-feedback'],
    [week,'#run-week [data-answer]','12','#run-week [data-feedback]']
  ]) {
    const p = await pageFor(t,hash);
    const field = p.locator(input).first();
    if (hash===week) {
      const fields = p.locator(input);
      for (const [i,v] of ['12','360','1','2'].entries()) await fields.nth(i).fill(v);
    } else {
      await field.fill(value);
      if (hash==='#discriminant-practice') await p.check('#discriminant-form [value="2"]');
    }
    await field.press('Enter');
    assert.match(await p.innerText(feedback),/Pareizi!/,hash);
    const prior = await historyOf(p);
    await saveAndWait(p);
    assert.deepEqual(await historyOf(p),prior);
    await endLesson(p);
    assert.equal((await historyOf(p)).order,0);
    await openExerciseMenu(p);
    await p.click('#session-list');
    const card = p.locator('#work-list article');
    await card.getByRole('button',{name:'Turpināt darbu'}).click();
    assert.equal(await field.inputValue(),value,hash);
    assert.match(await p.innerText(feedback),/Pareizi!/,hash);
    assert.equal(await p.isHidden('#session-save'),true);
    if (hash===week || hash==='#discriminant-practice') {
      assert.equal(prior.rows.length,1);
      assert.deepEqual((await historyOf(p)).rows,prior.rows,hash);
    }
  }
});

test('A saved polynomial input can gain a grade without changing its original version',async t=>{
  const p = await pageFor(t,'#prasme=polynomial.value');
  await p.fill('#poly-answer','−6');
  await saveAndWait(p);
  await p.press('#poly-answer','Enter');
  assert.match(await p.innerText('#poly-feedback'),/Pareizi!/);
  assert.equal(await p.innerText('#save-title'),'Izmaiņas vēl nav saglabātas');
  await saveAndWait(p,'#poly-save');
  await openExerciseMenu(p);
  await p.click('#session-list');
  const cards = p.locator('#work-list article');
  await cards.nth(1).waitFor();
  assert.match(await cards.last().innerText(),/Nav pārbaudīts/);
  assert.match(await cards.first().innerText(),/Pareizi!/);
});

// Exercise the standalone download without the early storage probe used for clones.
test('file:// workshop grades offline without network requests or automatic saves',async t=>{
  // Windows WebKit's offline flag also blocks file: navigation. Deny
  // every HTTP(S) request and still require that the page attempted none.
  const p = await browser.newPage({offline:browserName!=='webkit'});
  if (browserName==='webkit') await p.route(/^https?:/,route=>route.abort());
  t.after(()=>p.close());
  p.setDefaultTimeout(6000);
  const errors = [];
  let networkRequests = 0;
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',req=>{ if (/^https?:/.test(req.url())) networkRequests++; });
  await p.goto(pathToFileURL(workshop).href+'?analytics=off'+tile);
  assert.equal(new URL(p.url()).protocol,'file:');
  assert.equal(await p.inputValue('#tile-side'),'');
  await side(p,'0,5');
  assert.equal(await p.innerText('#tile-feedback'),'Pareizi!');
  await one(p,'immediate');
  assert.equal(await p.evaluate(()=>learningStore.browserRecords().size),0);
  assert.equal(networkRequests,0);
  assert.deepEqual(errors,[]);
});

test('Personal irrational roots retain precision, answers and original saved verdict', async t=>{
  const p = await pageFor(t,'#f='+encodeURIComponent('1,4x^2-6,8x+3,2'),390);
  await p.click('#solve-own');
  await p.selectOption('#root-places','2');
  await p.fill('#practice-notes','NOAPAĻOJUMS');
  await p.fill('#practice-answer','0,53; 4,33');
  await p.click('#practice-check');
  assert.match(await p.innerText('#practice-feedback'),/Pareizi!/);
  await saveAndWait(p,'#save-work');
  await p.selectOption('#root-places','5');
  await p.click('#practice-check');
  assert.equal(await p.getAttribute('#practice-feedback','data-state'),'incorrect');
  const q = await p.context().newPage();
  q.setDefaultTimeout(5000);
  await q.goto(url);
  await openExerciseMenu(q);
  await q.click('#session-list');
  const saved = q.locator('#work-list article').filter({hasText:'NOAPAĻOJUMS'});
  await saved.getByRole('button',{name:'Turpināt darbu'}).click();
  assert.equal(await q.inputValue('#root-places'),'2');
  assert.equal(await q.inputValue('#practice-answer'),'0,53; 4,33');
  assert.match(await q.innerText('#practice-feedback'),/Pareizi!/);
});

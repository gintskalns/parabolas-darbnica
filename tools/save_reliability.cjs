const {openExerciseMenu} = require('./exercise_menu.cjs');
const {test} = require('node:test');
const assert = require('node:assert/strict');

module.exports = ({pageFor,side,tile,saveAndWait,historyOf})=>{
  async function tabs(t,count,locks) {
    const first = await pageFor(t,tile);
    const context = first.context();
    if (!locks) {
      await context.addInitScript(()=>Object.defineProperty(navigator,'locks',{value:undefined}));
      await first.reload();
    }
    const pages = [first];
    while (pages.length<count) {
      const p = await context.newPage();
      p.setDefaultTimeout(6000);
      p.on('pageerror',error=>assert.fail(error.message));
      await p.goto(first.url());
      pages.push(p);
    }
    return pages;
  }
  const save = p=>p.evaluate(()=>saveAttempt(sessionSave));
  const keys = p=>p.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith(learningPrefix)));
  const erase = p=>p.evaluate(async()=>{
    window.confirm = ()=>true;
    await clearLearningData();
    return document.getElementById('clear-work-status').textContent;
  });

  for (const locks of [true,false]) {
    const queue = locks?'Web Locks':'IndexedDB';
    test('C4 save versus erase, delayed event and later lesson with '+queue,async t=>{
      const [a,b] = await tabs(t,2,locks);
      for (let i=0;i<5;i++) {
        await b.fill('#tile-side','0,5');
        const [message] = await Promise.all([erase(a),save(b)]);
        assert.equal(message,'Mācību dati dzēsti.');
        await b.waitForFunction(()=>learningStore.revoked);
        assert.deepEqual(await keys(a),[]);
        await b.reload();
        assert.equal(await b.inputValue('#tile-side'),'');
      }
      // Delay B's real storage event until a third tab has saved a new answer.
      // Register before the application's own window listeners, including
      // browsers which dispatch storage listeners in registration order.
      await b.addInitScript(()=>{
        window.addEventListener('storage',function delay(event) {
          if (!/deletion-(generation|confirmed)$/.test(event.key)) return;
          event.stopImmediatePropagation();
          (window.delayed ??= []).push(event);
          if (delayed.length===2) window.removeEventListener('storage',delay,true);
        },true);
      });
      await b.reload();
      await b.fill('#tile-side','0,25');
      await saveAndWait(b);
      const old = await receipt(b,'0,25');
      await a.waitForFunction(([k,v])=>localStorage.getItem(k)===v,old);
      assert.equal(await erase(a),'Mācību dati dzēsti.');
      await b.waitForFunction(()=>window.delayed?.length===2);
      const c = await a.context().newPage();
      await c.goto(a.url());
      await c.fill('#tile-side','0,75');
      await saveAndWait(c);
      const later = await receipt(c,'0,75');
      assert.notEqual(old[0],later[0]);
      assert.notEqual(JSON.parse(old[1]).deletionGeneration,JSON.parse(later[1]).deletionGeneration);
      assert.deepEqual(await b.evaluate(()=>[learningStore.revoked,...delayed.map(e=>e.key.split('.').pop())]),
        [false,'deletion-generation','deletion-confirmed']);
      // Redispatch a fresh event with the actual notification payload.
      // Do not reuse the stopped Event object's propagation flags.
      await b.evaluate(()=>delayed.forEach(({key,newValue,oldValue,url,storageArea})=>
        window.dispatchEvent(new StorageEvent('storage',{key,newValue,oldValue,url,storageArea}))));
      assert.equal(await b.evaluate(()=>learningStore.revoked),true);
      assert.equal(await save(b),false);
      await c.reload();
      assert.equal(await c.inputValue('#tile-side'),'0,75');
      await converge(t,[a,b,c],[later],'delayed notification after new save and reload');
      // Even if a stale row reappears, it must never be shown in a new lesson.
      await c.evaluate(([key,value])=>localStorage.setItem(key,value),old);
      await c.reload();
      assert.deepEqual(await c.evaluate(()=>[...learningStore.browserRecords().values()].map(r=>r.answer)),['0,75']);
      assert.equal(await c.inputValue('#tile-side'),'0,75');
    });
  }

  test('C4 an erase queued before an old save owns the same lock',async t=>{
    const [a,b] = await tabs(t,2,true);
    await b.fill('#tile-side','0,5');
    await a.evaluate(()=>new Promise(ready=>{
      navigator.locks.request(learningPrefix+'notebook',()=>new Promise(release=>{
        window.unlock = release;
        ready();
      }));
    }));
    const clearing = erase(a);
    const queued = n=>a.waitForFunction(async n=>{
      const {pending} = await navigator.locks.query();
      return pending.filter(r=>r.name===learningPrefix+'notebook').length===n;
    },n);
    await queued(1);
    const saving = save(b);
    await queued(2);
    await a.evaluate(()=>unlock());
    assert.equal(await clearing,'Mācību dati dzēsti.');
    assert.equal(await saving,false);
    assert.deepEqual(await keys(a),[]);
  });

  // Fail real Storage calls, leaving the surrounding application unchanged.
  async function breakTab(p,fault,once=false) {
    await p.evaluate(({fault,once})=>{
      const set = Storage.prototype.setItem;
      window.faultCount = 0;
      Storage.prototype.setItem = function(key,value) {
        const match = fault==='marker' ? key.endsWith('resume-tab') :
          fault==='pointer' ? key===activeKey : /\.[0-9a-f]{32}$/.test(key);
        if (this===sessionStorage && match && (!once || !window.faultCount)) {
          window.faultCount++;
          throw new DOMException('Injected tab fault','QuotaExceededError');
        }
        set.call(this,key,value);
      };
    },{fault,once});
  }

  for (const fault of ['marker','record','pointer']) {
    test('S1–S3 no silent older answer on a persistent '+fault+' failure',async t=>{
      const p = await pageFor(t,tile);
      await p.fill('#tile-side','0,25');
      if (fault!=='record') await saveAndWait(p);
      await breakTab(p,fault);
      await p.fill('#tile-side','0,5');
      assert.equal(await p.inputValue('#tile-side'),'0,5');
      await p.reload();
      assert.equal(await p.inputValue('#tile-side'),'');
      assert.match(await p.innerText('#session-warning'),/atjaunot melnrakstu/);
      assert.equal((await keys(p)).length,fault==='record'?0:1);
    });
  }

  test('S2b a single failed write at 0,5 recovers before reload',async t=>{
    const p = await pageFor(t,tile);
    await p.fill('#tile-side','0,25');
    await breakTab(p,'record',true);
    await p.fill('#tile-side','0,5');
    assert.match(await p.innerText('#session-warning'),/pārlādes/i);
    assert.equal(await p.innerText('#storage-warning'),'');
    await p.fill('#tile-side','0,75');
    assert.equal(await p.evaluate(()=>window.faultCount),1);
    assert.equal(await p.innerText('#session-warning'),'');
    await p.reload();
    assert.equal(await p.inputValue('#tile-side'),'0,75');
    assert.deepEqual(await keys(p),[]);
  });

  test('S3 a one-off pointer failure recovers on pagehide without another edit',async t=>{
    const p = await pageFor(t,tile);
    await p.fill('#tile-side','0,25');
    await saveAndWait(p);
    await breakTab(p,'pointer',true);
    await p.fill('#tile-side','0,5');
    await p.reload();
    assert.equal(await p.inputValue('#tile-side'),'0,5');
    assert.equal(await p.innerText('#save-title'),'Izmaiņas vēl nav saglabātas');
  });

  for (const fault of ['pointer','record']) {
    test('S4 verified browser save with failed tab '+fault+' never restores a duplicate',async t=>{
      const p = await pageFor(t,tile);
      await side(p,'0,5');
      await breakTab(p,fault);
      await saveAndWait(p);
      assert.match(await p.innerText('#save-title'),/^Saglabāts šajā pārlūkā/);
      assert.match(await p.innerText('#session-info'),/Cilnes kopiju.*Mani risinājumi/);
      assert.equal(await p.innerText('#storage-warning'),'');
      assert.equal(await p.innerText('#session-warning'),'');
      await p.reload();
      assert.equal(await p.inputValue('#tile-side'),'');
      assert.match(await p.innerText('#session-warning'),/Mani risinājumi/);
      await openExerciseMenu(p);
      await p.click('#session-list');
      await p.getByRole('button',{name:'Turpināt darbu'}).click();
      assert.equal(await p.inputValue('#tile-side'),'0,5');
      assert.equal(await save(p),false);
      assert.equal((await keys(p)).length,1);
    });
  }

  for (const next of ['retry','reload','edit']) {
    test('S5 missing readback followed by '+next,async t=>{
      const p = await pageFor(t,tile);
      await side(p,'0,5');
      await p.evaluate(()=>{
        const get = Storage.prototype.getItem, set = Storage.prototype.setItem;
        let miss;
        Storage.prototype.setItem = function(key,value) {
          set.call(this,key,value);
          if (this===localStorage && key.startsWith(learningPrefix)) miss = key;
        };
        Storage.prototype.getItem = function(key) {
          if (this===localStorage && key===miss) { miss = null; return null; }
          return get.call(this,key);
        };
      });
      assert.equal(await save(p),false);
      assert.equal(await p.innerText('#save-title'),'Saglabāšana nav apstiprināta');
      for (const selector of ['#session-info','#tile-save-status']) {
        assert.match(await p.innerText(selector),/iespējams.*Mani risinājumi.*citi šī profila lietotāji/);
      }
      const original = await p.evaluate(()=>JSON.stringify(localStorage));
      assert.equal((await keys(p)).length,1);
      if (next==='edit') {
        await p.fill('#tile-side','0,75');
        assert.match(await p.innerText('#session-info'),/Iepriekšējais ieraksts/);
        assert.equal(await p.evaluate(()=>JSON.stringify(localStorage)),original);
        return;
      }
      if (next==='reload') await p.reload();
      assert.equal(await p.innerText('#save-title'),'Saglabāšana nav apstiprināta');
      await saveAndWait(p);
      assert.equal(await p.evaluate(()=>JSON.stringify(localStorage)),original);
      assert.equal((await keys(p)).length,1);
      assert.equal(await p.evaluate(()=>sessionStorage.getItem(learningPrefix+'unverified')),null);
    });
  }

  // Check exact identities and bytes, not just counts. Distinguish stale
  // renderer snapshots from missing data in a newly opened, same-origin tab.
  async function converge(t,pages,expected,step) {
    const fresh = await pages[0].context().newPage();
    await fresh.goto(pages[0].url());
    const all = [fresh,...pages];
    const complete = entries=>{
      const names = Object.keys(localStorage).filter(k=>k.startsWith(learningPrefix));
      return names.length===entries.length && entries.every(([k,v])=>localStorage.getItem(k)===v);
    };
    try {
      const first = await Promise.all(all.map(p=>p.evaluate(complete,expected)));
      if (first.some(ok=>!ok)) t.diagnostic(JSON.stringify({step,initialVisibility:first}));
      await Promise.all(all.map(p=>p.waitForFunction(complete,expected,{timeout:4000})));
      assert.ok((await Promise.all(all.map(p=>p.evaluate(complete,expected)))).every(Boolean));
    } catch (error) {
      const states = await Promise.all(all.map(p=>p.evaluate(rows=>({
        locks:!!navigator.locks,indexedDB:!!window.indexedDB,title:saveTitle.innerText,
        hint:document.getElementById('session-info').innerText,
        missing:rows.filter(([k,v])=>localStorage.getItem(k)!==v).map(([k])=>k),
        unexpected:Object.keys(localStorage).filter(k=>k.startsWith(learningPrefix) && !rows.some(([key])=>key===k))
      }),expected)));
      t.diagnostic(JSON.stringify({step,fresh:states[0],writers:states.slice(1)}));
      throw error;
    } finally { await fresh.close(); }
  }
  async function receipt(p,answer) {
    const entry = await p.evaluate(()=>{
      const key = learningPrefix+lastSavedId;
      return [key,localStorage.getItem(key)];
    });
    assert.ok(entry[1],entry[0]);
    assert.equal(JSON.parse(entry[1]).answer,answer);
    return entry;
  }

  for (const locks of [true,false,'mixed']) {
    const queue = locks==='mixed' ? 'mixed support' : locks?'Web Locks':'IndexedDB';
    test('C2/C3 four independent saves, then three contenders for slot 200 with '+queue,async t=>{
      const pages = await tabs(t,4,locks);
      const [p,...writers] = pages;
      if (locks==='mixed') await writers[0].evaluate(()=>Object.defineProperty(navigator,'locks',{value:undefined}));
      await Promise.all(pages.map((tab,i)=>tab.fill('#tile-side','0,'+(i+1))));
      assert.deepEqual(await Promise.all(pages.map(save)),[true,true,true,true]);
      const saved = await Promise.all(pages.map((tab,i)=>receipt(tab,'0,'+(i+1))));
      assert.equal(new Set(saved.map(([k])=>k)).size,4);
      await converge(t,pages,saved,queue+' / four concurrent saves');
      await Promise.all(pages.map(tab=>tab.reload()));
      if (locks==='mixed') await writers[0].evaluate(()=>Object.defineProperty(navigator,'locks',{value:undefined}));
      assert.deepEqual(await Promise.all(pages.map(tab=>tab.inputValue('#tile-side'))),['0,1','0,2','0,3','0,4']);
      const original = await p.evaluate(()=>{
        for (let i=4;i<199;i++) localStorage.setItem(learningPrefix+makeId(),'{"kind":"saved"}');
        return Object.entries(localStorage);
      });
      const learningRows = original.filter(([k])=>k.startsWith('parabolas-darbnica.learning.v1.'));
      assert.equal(learningRows.length,199);
      await converge(t,pages,learningRows,queue+' / fill to 199');
      await Promise.all(writers.map((tab,i)=>tab.fill('#tile-side','0,'+(i+6))));
      const results = await Promise.all(writers.map(save));
      assert.equal(results.filter(Boolean).length,1);
      const winner = results.indexOf(true);
      const full = [...learningRows,await receipt(writers[winner],'0,'+(winner+6))];
      assert.equal(new Set(full.map(([k])=>k)).size,200);
      await converge(t,pages,full,queue+' / three contenders');
      for (const [i,tab] of writers.entries()) {
        if (!results[i]) {
          assert.match(await tab.innerText('#session-info'),/200/);
          assert.equal(await save(tab),false);
          assert.equal(await tab.inputValue('#tile-side'),'0,'+(i+6));
        }
      }
      await converge(t,pages,full,queue+' / two retries');
      assert.ok(await p.evaluate(rows=>rows.every(([k,v])=>localStorage.getItem(k)===v),original));
      const entries = await p.evaluate(()=>new Promise((resolve,reject)=>{
        const request = indexedDB.open(learningPrefix+'notebook');
        request.onerror = ()=>reject(request.error);
        request.onsuccess = ()=>{
          const db = request.result;
          const count = db.transaction('queue').objectStore('queue').count();
          count.onsuccess = ()=>resolve(count.result);
          db.close();
        };
      }));
      assert.equal(entries,0,'The synchronization database must not contain learning data');
    });
  }

  test('Refuse unsafe mutations when neither queue is available',async t=>{
    const [p] = await tabs(t,1,false);
    await p.fill('#tile-side','0,5');
    await saveAndWait(p);
    await p.fill('#tile-side','0,75');
    await p.evaluate(()=>Object.defineProperty(window,'indexedDB',{value:undefined}));
    assert.equal(await save(p),false);
    assert.match(await erase(p),/Neizdevās/);
    assert.equal((await keys(p)).length,1);
    assert.equal(await p.inputValue('#tile-side'),'0,75');
  });

  test('A legacy grade is displayed verbatim, even when the current checker disagrees',async t=>{
    const p = await pageFor(t,'#practice-title');
    const original = await p.evaluate(()=>{
      const k = learningPrefix+makeId();
      const value = JSON.stringify({kind:'saved',coefficients:[1,-3,2],answer:'1; 2',
        notes:'LEGACY_01',status:'incorrect',time:1000,noRoots:false});
      localStorage.setItem('parabolas-darbnica.deletion-generation',makeId());
      localStorage.setItem(k,value);
      return [k,value];
    });
    await p.reload();
    await p.evaluate(()=>{
      const check = assessAnswer;
      window.graded = [];
      assessAnswer = (...args)=>{window.graded.push(args[1]);return check(...args);};
    });
    const originalProgress = await p.evaluate(()=>learningStore.getItem(learningPrefix+'progress.v1'));
    await openExerciseMenu(p);
    await p.click('#session-list');
    const item = p.locator('#work-list article').filter({hasText:'LEGACY_01'});
    await item.getByRole('button',{name:'Turpināt darbu'}).click();
    assert.deepEqual(await p.evaluate(()=>[activeWork().answer,activeWork().notes,activeWork().status]),
      ['1; 2','LEGACY_01','incorrect']);
    assert.match(await p.innerText('#practice-feedback'),/Nepareizi/);
    assert.ok(!(await p.evaluate(()=>window.graded)).includes('1; 2'));
    assert.equal(await p.inputValue('#practice-notes'),'LEGACY_01');
    assert.equal(await p.evaluate(()=>learningStore.getItem(learningPrefix+'progress.v1')),originalProgress);
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),original[0]),original[1]);
    // A new attempt with the same roots uses today's grader, independently
    // of the immutable legacy verdict.
    const next = await p.context().newPage();
    await next.goto(p.url());
    assert.deepEqual(await next.evaluate(()=>activeWork().coefficients),[1,-3,2]);
    await next.fill('#practice-answer','1; 2');
    await next.click('#practice-check');
    assert.match(await next.innerText('#practice-feedback'),/Pareizi!/);
    await saveAndWait(next);
    assert.equal(await next.evaluate(()=>activeWork().status),'correct');
    assert.notEqual(await next.evaluate(()=>learningPrefix+activeId),original[0]);
    assert.equal(await p.evaluate(()=>learningStore.getItem(learningPrefix+'progress.v1')),originalProgress);
    assert.equal(await p.inputValue('#practice-notes'),'LEGACY_01');
    assert.match(await p.innerText('#practice-feedback'),/Nepareizi/);
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),original[0]),original[1]);
  });

  // The standard CI checkout is shallow. Opt in from a clone with both old
  // commits to create the fixtures using the previous release's own UI.
  if (process.env.MATHLAB_CHECK_UPGRADE==='1') {
    for (const release of [138,139]) for (const exercise of ['tile','roots']) {
      test('Same-origin upgrade from #'+release+' with '+exercise,async t=>{
        const old = require('./save_history.cjs')(release);
        const p = await pageFor(t,exercise==='tile'?tile:'#practice-title');
        const url = p.url();
        const serveOld = route=>route.fulfill({contentType:'text/html; charset=utf-8',body:old});
        await p.route('**/index.html?analytics=off',serveOld);
        await p.reload();
        if (release===138) {
          p.once('dialog',d=>d.accept());
          await Promise.all([p.waitForEvent('load'),p.check('#session-device')]);
          assert.equal(await p.isChecked('#session-device'),true);
        }
        if (exercise==='tile') {
          await side(p,'0,25');
          await side(p,'0,5');
        } else {
          await p.fill('#practice-notes','TESTA_PIEZIME_'+release);
          await p.fill('#practice-answer','1; 2');
          await p.click('#practice-check');
        }
        const button = exercise==='tile'?'#tile-save':'#save-work';
        if (release===138) await p.click(button);
        else await saveAndWait(p,button);
        const prior = await p.evaluate(()=>({
          rows:Object.entries(localStorage),
          answer:activeWork().answer,grade:activeWork().status,notes:activeWork().notes,
          events:JSON.parse(learningStore.getItem(learningPrefix+'progress.v1'))?.events ?? []
        }));
        assert.equal(prior.grade,'correct');
        if (exercise==='tile') assert.ok(prior.events.length>=2);
        await p.unroute('**/index.html?analytics=off',serveOld);
        await p.goto('about:blank');
        await p.goto(url.split('#')[0]);
        assert.equal(await p.inputValue('#practice-notes'),'');
        assert.equal((await historyOf(p)).order,0);
        await openExerciseMenu(p);
        await p.click('#session-list');
        await p.getByRole('button',{name:'Turpināt darbu'}).click();
        assert.deepEqual(await p.evaluate(()=>[activeWork().answer,activeWork().status,activeWork().notes]),
          [prior.answer,prior.grade,prior.notes]);
        if (exercise==='tile') {
          assert.equal(await p.inputValue('#tile-side'),'0,5');
          assert.match(await p.innerText('#tile-feedback'),/Pareizi!/);
          assert.deepEqual((await historyOf(p)).events,prior.events);
          await p.fill('#tile-side','0,75');
        } else {
          assert.equal(await p.inputValue('#practice-answer'),'1; 2');
          assert.match(await p.innerText('#practice-feedback'),/Pareizi!/);
          await p.fill('#practice-notes','NEW_NOTE');
        }
        await saveAndWait(p);
        assert.equal(await p.evaluate(()=>learningStore.browserRecords().size),2);
        assert.ok(await p.evaluate(rows=>rows.every(([k,v])=>localStorage.getItem(k)===v),prior.rows));
      });
    }
  }

  test('An unconfirmed last slot can be verified at the cap without appending',async t=>{
    const p = await pageFor(t,tile);
    await side(p,'0,5');
    await p.evaluate(()=>{
      for (let i=0;i<199;i++) localStorage.setItem(learningPrefix+makeId(),'{"kind":"saved"}');
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function(key,value) {
        set.call(this,key,value);
        if (this===localStorage && key.startsWith(learningPrefix)) {
          Storage.prototype.setItem = set;
          throw new DOMException('After write','QuotaExceededError');
        }
      };
    });
    assert.equal(await save(p),false);
    assert.equal(await p.innerText('#save-title'),'Saglabāšana nav apstiprināta');
    const before = (await keys(p)).sort();
    const snapshot = await p.evaluate(()=>Object.entries(localStorage));
    assert.equal(before.length,200);
    await p.reload();
    await saveAndWait(p);
    assert.deepEqual((await keys(p)).sort(),before);
    assert.ok(await p.evaluate(entries=>entries.every(([k,v])=>localStorage.getItem(k)===v),snapshot));
  });
};

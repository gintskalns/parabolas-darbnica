const {test} = require('node:test');
const assert = require('node:assert/strict');
const {openExerciseMenu,chooseTheme} = require('./exercise_menu.cjs');

// All tabs in a case share a disposable profile and one HTTP origin.
module.exports = ({pageFor,side,tile,saveAndWait})=>{
  const save = p=>p.evaluate(()=>saveAttempt(sessionSave));
  const erase = p=>p.evaluate(async()=>{
    const original = window.confirm;
    window.confirm = ()=>true;
    try { await clearLearningData(); }
    finally { window.confirm = original; }
    return document.getElementById('clear-work-status').textContent;
  });
  const done = 'Mācību dati dzēsti.';
  const physical = p=>p.evaluate(()=>Object.fromEntries(
    Object.entries(localStorage).filter(([k])=>k.startsWith(learningPrefix))));
  const inspect = p=>p.evaluate(()=>({
    locks:!!navigator.locks, idb:!!window.indexedDB, revoked:learningStore.revoked,
    title:saveTitle.innerText, info:document.getElementById('session-info').innerText,
    deletion:document.getElementById('clear-work-status').innerText,
    input:document.getElementById('tile-side').value,
    keys:Object.keys(localStorage).filter(k=>k.startsWith(learningPrefix)).map(k=>k.slice(learningPrefix.length))
  }));
  function scenario(name,run) {
    test('Coordination | '+name,async t=>{
      const a = await pageFor(t,tile), steps = [];
      const log = step=>steps.push(step);
      try { await run(a,log); }
      catch (error) {
        const tabs = await Promise.all(a.context().pages().map(p=>inspect(p).catch(()=>null)));
        t.diagnostic(JSON.stringify({name,steps,tabs}));
        throw error;
      }
    });
  }
  async function another(a) {
    const p = await a.context().newPage();
    p.setDefaultTimeout(6000);
    await p.goto(a.url());
    return p;
  }
  // F = full, L = Web Locks only, D = IndexedDB only, N = neither.
  async function mode(p,m) {
    await p.evaluate(m=>{
      if (m==='L' || m==='N') {
        const original = Object.getOwnPropertyDescriptor(window,'indexedDB');
        window.restoreIDB = ()=>Object.defineProperty(window,'indexedDB',original);
        Object.defineProperty(window,'indexedDB',{value:undefined,configurable:true});
      }
      if (m==='D' || m==='N') Object.defineProperty(navigator,'locks',{value:undefined,configurable:true});
    },m);
  }
  async function settings(p) {
    return p.evaluate(()=>['theme','motion','analytics.off'].map(k=>localStorage.getItem('parabolas-darbnica.'+k)));
  }
  async function historyPage(a,release=140) {
    const p = await a.context().newPage();
    p.setDefaultTimeout(6000);
    const url = new URL(a.url());
    url.pathname = '/'+release+'/index.html';
    const html = require('./save_history.cjs')(release);
    await p.route('**/'+release+'/index.html?analytics=off',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:html}));
    await p.goto(url.href);
    assert.equal(new URL(p.url()).origin,new URL(a.url()).origin);
    return p;
  }
  async function openOld(p) {
    await p.click('#session-list');
    await p.locator('#work-list article').getByRole('button',{name:'Atvērt mēģinājumu'}).click();
    return p.inputValue('#tile-side');
  }
  async function emptyNotebook(p) {
    await p.reload();
    await openExerciseMenu(p);
    await p.click('#session-list');
    await p.waitForFunction(()=>notebook.open && workList.textContent.length>0);
    assert.equal(await p.locator('#work-list article').count(),0);
    assert.doesNotMatch(await p.innerText('#work-list'),/0,75/);
    assert.deepEqual(await physical(p),{});
  }
  // Pause the synchronous write after validation. The other tab can start its
  // request before release. Never wait for a queued peer to FINISH under a lock.
  async function pauseAtWrite(p,action,peer,log) {
    await p.evaluate(action=>{
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function(k,v) {
        if (this===localStorage && (action==='save' ? k.startsWith(learningPrefix) : k.endsWith('deletion-generation'))) {
          Storage.prototype.setItem = set;
          alert('validated '+action);
        }
        return set.call(this,k,v);
      };
    },action);
    const barrier = p.waitForEvent('dialog',{timeout:5000});
    const pending = action==='save' ? save(p) : erase(p);
    const dialog = await barrier;
    log(dialog.message());
    let other;
    try { other = await peer(); }
    finally { await dialog.accept(); log('released '+action); }
    return Promise.all([pending,other.result]);
  }

  require('./save_transition.cjs')({scenario,another,side,save,erase,physical,done,mode,
    historyPage,pauseAtWrite,openOld});

  for (const first of ['save','erase']) scenario('disjoint queues, '+first+' first',async(a,log)=>{
    const b = await another(a);
    await mode(a,'L');
    await mode(b,'D');
    const writer = first==='save' ? b : a;
    await side(writer,'0,75');
    // L cannot enter the common queue. A refusal must be final even
    // when the D operation that holds the barrier finishes later.
    const [started,peer] = await pauseAtWrite(b,first,async()=>{
      const result = first==='save' ? await erase(a) : await save(a);
      log(['locks only',result]);
      return {result};
    },log);
    const fresh = await another(a);
    const rows = await physical(fresh);
    log({started,peer,keys:Object.keys(rows),answers:Object.values(rows).map(s=>JSON.parse(s).answer)});
    if (first==='save') {
      if (peer===done && process.env.MATHLAB_CHECK_UPGRADE==='1' && Object.keys(rows).length) {
        log(['#140 reopened after success',await openOld(await historyPage(a))]);
      }
      assert.match(peer,/Neizdevās/);
      assert.equal(started,true);
      assert.deepEqual(Object.values(rows).map(s=>JSON.parse(s).answer),['0,75']);
      await a.evaluate(()=>restoreIDB());
      assert.equal(await a.evaluate(()=>typeof indexedDB.open),'function');
      // The failed request saw no rows. A retry must not erase a later answer.
      assert.match(await erase(a),/pievienots jauns darbs/);
      assert.deepEqual(await physical(await another(a)),rows);
    } else {
      assert.equal(started,done);
      assert.equal(peer,false);
      assert.deepEqual(rows,{});
    }
  });

  if (process.env.MATHLAB_CHECK_UPGRADE==='1') {
    scenario('physical removal and #140 rollback on the same origin',async(a,log)=>{
      await chooseTheme(a,'dark');
      await openExerciseMenu(a);
      await a.selectOption('#motion','off');
      await a.evaluate(()=>localStorage.setItem('parabolas-darbnica.analytics.off','1'));
      assert.deepEqual(await settings(a),['dark','off','1']);
      await side(a,'0,75');
      await saveAndWait(a);
      const old = await historyPage(a);
      const before = await physical(old);
      assert.equal(Object.keys(before).length,1);
      assert.equal(await openOld(old),'0,75');
      log(['readable in #140',Object.keys(before)]);
      assert.equal(await erase(a),done);
      assert.deepEqual(await physical(a),{});
      await emptyNotebook(a);
      await emptyNotebook(old);
      assert.deepEqual(await settings(a),['dark','off','1']);
    });
    scenario('a #140 writer with a Web Lock finishes before deletion',async(a,log)=>{
      const old = await historyPage(a);
      await side(old,'0,75');
      const [saved,message] = await pauseAtWrite(old,'save',async()=>{
        const result = erase(a);
        await a.waitForFunction(async()=> (await navigator.locks.query()).pending.some(r=>r.name===learningPrefix+'notebook'));
        log('delete pending behind #140');
        return {result};
      },log);
      assert.equal(saved,true);
      assert.equal(message,done);
      assert.deepEqual(await physical(await another(a)),{});
      await emptyNotebook(old);
    });
    if ((process.env.MATHLAB_BROWSER || 'chromium')==='chromium') {
      scenario('a #140 eraser overlaps a current save with both locks available',async(a,log)=>{
        const old = await historyPage(a);
        assert.equal(await old.evaluate(()=>!!navigator.locks),true);
        assert.equal(await a.evaluate(()=>!!navigator.locks),true);
        await side(a,'0,75');
        const [,message] = await pauseAtWrite(a,'save',async()=>{
          const result = await erase(old);
          assert.deepEqual(await physical(old),{});
          return {result};
        },log);
        assert.equal(message,done);
        await a.waitForFunction(()=>learningStore.revoked &&
          !Object.keys(localStorage).some(k=>k.startsWith(learningPrefix)));
        assert.ok(await a.isDisabled('#session-save'));
        await emptyNotebook(old);
        const later = await another(a);
        await side(later,'0,5');
        await saveAndWait(later);
        await later.reload();
        assert.equal(await later.inputValue('#tile-side'),'0,5');
        assert.equal(await openOld(await historyPage(a)),'0,5');
      });
      scenario('late untagged #140 write replaces the success notice and keeps newer work',async(a,log)=>{
        const old = await historyPage(a);
        await mode(old,'D');
        await side(old,'0,75');
        const [,message] = await pauseAtWrite(old,'save',async()=>{
          const result = await erase(a);
          assert.deepEqual(await physical(a),{});
          return {result};
        },log);
        assert.equal(message,done);
        await a.waitForFunction(()=>document.getElementById('clear-work-status').textContent.includes('Aizver vecās'));
        assert.match(await a.innerText('#clear-work-status'),/Aizver vecās/);
        const reader = await historyPage(a);
        assert.equal(await openOld(reader),'0,75');
        await reader.close();
        await old.close();
        const later = await another(a);
        assert.equal(await later.innerText('#transition-warning'),'');
        await openExerciseMenu(later);
        await later.click('#session-list');
        await later.waitForFunction(()=>document.getElementById('transition-warning').textContent.length>0);
        assert.equal(await later.locator('#work-list article').count(),0);
        await later.click('#session-list');
        await side(later,'0,5');
        await saveAndWait(later);
        const rows = await physical(await another(a));
        assert.deepEqual(Object.values(rows).map(s=>JSON.parse(s).answer).sort(),['0,5','0,75']);
        assert.deepEqual(await later.evaluate(()=>[...learningStore.browserRecords().values()].map(r=>r.answer)),['0,5']);
        assert.match(await a.innerText('#transition-warning'),/paturēt/);
        // Only a new, explicit request may delete both lessons.
        assert.equal(await erase(a),done);
        assert.equal(await a.innerText('#transition-warning'),'');
        await emptyNotebook(await historyPage(a));
      });
    }
  }

  for (const fault of ['throw','silent']) scenario('partial '+fault+' removal and safe retry',async(a,log)=>{
    await side(a,'0,25');
    await saveAndWait(a);
    await a.click('#tile-new');
    await side(a,'0,5');
    await saveAndWait(a);
    const old = await physical(a), other = await another(a);
    assert.equal(Object.keys(old).length,2);
    await a.evaluate(fault=>{
      const remove = Storage.prototype.removeItem;
      let removed = 0;
      Storage.prototype.removeItem = function(k) {
        if (this===localStorage && k.startsWith(learningPrefix) && ++removed===2) {
          Storage.prototype.removeItem = remove;
          if (fault==='throw') throw new DOMException('refused','SecurityError');
          return;
        }
        remove.call(this,k);
      };
    },fault);
    assert.match(await erase(a),/Neizdevās.*[Aa]tkārto|Neizdevās.*vēlreiz/);
    await other.waitForFunction(()=>learningStore.revoked);
    const partial = await physical(a);
    assert.equal(Object.keys(partial).length,1);
    log(['partial',Object.keys(partial),await other.innerText('#save-title')]);
    assert.notEqual(await other.innerText('#save-title'),'Dati dzēsti citā cilnē');
    const c = await another(a);
    await side(c,'0,75');
    await saveAndWait(c);
    const [key,value] = Object.entries(await physical(c)).find(([k])=>!old[k]);
    assert.notEqual(JSON.parse(value).deletionGeneration,JSON.parse(Object.values(old)[0]).deletionGeneration);
    log(['new ID',key,'retry']);
    const message = await erase(a);
    assert.match(message,/Iepriekšējās nodarbības dati dzēsti/);
    assert.deepEqual(await physical(await another(a)),{[key]:value});
    await c.reload();
    assert.equal(await c.inputValue('#tile-side'),'0,75');
    assert.deepEqual(await physical(c),{[key]:value});
    await other.waitForFunction(()=>saveTitle.textContent==='Dati dzēsti citā cilnē');
  });

  for (const modes of ['FF','FFF','LL','LLL','DD','DDD','FD','FDD','LD','LDL','NN','NNN']) {
    scenario('199 plus '+modes,async(a,log)=>{
      const tabs = [a,...await Promise.all([...modes.slice(1)].map(()=>another(a)))];
      // Distinct immutable rows make accidental replacement observable.
      const original = await a.evaluate(()=>{
        const entries = {};
        for(let i=0;i<199;i++) {
          const key = learningPrefix+makeId();
          const row = JSON.stringify({...activeWork(),kind:'saved',answer:String(i),time:1000+i});
          localStorage.setItem(key,row);
          entries[key] = row;
        }
        return entries;
      });
      const answers = tabs.map((_,i)=>'0,'+(i+1));
      await Promise.all(tabs.map(async(p,i)=>{
        await mode(p,modes[i]);
        await p.waitForFunction(()=>Object.keys(localStorage).filter(k=>k.startsWith(learningPrefix)).length===199);
        await side(p,answers[i]);
      }));
      log('199 ready, parallel saves '+modes);
      const results = await Promise.all(tabs.map(save));
      const rows = await physical(await another(a));
      const added = Object.keys(rows).filter(k=>!Object.hasOwn(original,k));
      log({results,added,count:Object.keys(rows).length});
      const winners = /[FD]/.test(modes) ? 1 : 0;
      assert.equal(added.length,winners);
      assert.equal(results.filter(Boolean).length,winners);
      assert.ok(Object.entries(original).every(([k,s])=>rows[k]===s));
      if (winners) assert.equal(JSON.parse(rows[added[0]]).answer,answers[results.indexOf(true)]);
      for (const [i,p] of tabs.entries()) {
        const {title,info,input} = await inspect(p);
        assert.equal(input,answers[i]);
        assert.equal(title.startsWith('Saglabāts'),results[i]);
        if (!results[i]) assert.match(info,/[LN]/.test(modes[i]) ? /nav saglabāts.*cilnē/ : /200/);
      }
    });
  }

  scenario('disjoint last slot after validation',async(a,log)=>{
    await mode(a,'L');
    await a.evaluate(()=>{
      for(let i=0;i<199;i++) localStorage.setItem(learningPrefix+makeId(),JSON.stringify({kind:'saved',time:i}));
    });
    const b = await another(a);
    await mode(b,'D');
    await side(a,'0,25');
    await side(b,'0,75');
    const before = await physical(b);
    const results = await pauseAtWrite(b,'save',async()=>({result:await save(a)}),log);
    const after = await physical(await another(a));
    log({results,count:Object.keys(after).length});
    assert.equal(Object.keys(after).length,200);
    assert.deepEqual(results,[true,false]);
    assert.ok(Object.entries(before).every(([k,s])=>after[k]===s));
    assert.equal(await a.inputValue('#tile-side'),'0,25');
  });

  // Attach faults only to the API boundary, never replace saveAttempt or erase.
  async function breakQueue(p,fault) {
    await p.evaluate(fault=>{
      const original = Object.getOwnPropertyDescriptor(window,'indexedDB');
      const open = IDBFactory.prototype.open;
      const tx = IDBDatabase.prototype.transaction;
      window.restoreQueue = ()=>{
        IDBFactory.prototype.open = open;
        IDBDatabase.prototype.transaction = tx;
        if (fault==='absent') Object.defineProperty(window,'indexedDB',original);
      };
      if (fault==='absent') {
        Object.defineProperty(window,'indexedDB',{value:undefined,configurable:true});
      } else if (fault==='abort') {
        IDBDatabase.prototype.transaction = function(...args) {
          const transaction = tx.apply(this,args);
          queueMicrotask(()=>transaction.abort());
          return transaction;
        };
      } else {
        IDBFactory.prototype.open = function(...args) {
          if (fault==='error') throw new DOMException('synthetic failure','UnknownError');
          const request = {};
          if (fault==='blocked') queueMicrotask(()=>request.onblocked?.());
          // Deliver a real open result after the UI has refused the action.
          window.lateOpen = ()=>new Promise((resolve,reject)=>{
            const real = open.apply(this,args);
            real.onsuccess = ()=>{
              request.result = real.result;
              request.onsuccess?.();
              const check = open.apply(this,args);
              check.onsuccess = ()=>{
                const barrier = check.result.transaction('queue','readwrite');
                barrier.oncomplete = ()=>{ check.result.close(); resolve(); };
              };
              check.onerror = ()=>reject(check.error);
            };
          });
          return request;
        };
      }
    },fault);
  }
  for (const [fault,reason] of [
    ['absent',/nav pieejama/],['error',/neizdevās atvērt/i],
    ['blocked',/bloķēta/],['abort',/pārtraukta/],['pending',/gaidīšanas laiks/]
  ]) scenario('queue '+fault+' refuses both actions and recovers',async(a,log)=>{
    await side(a,'0,25');
    await saveAndWait(a);
    const prior = await physical(a);
    await side(a,'0,75');
    for (const op of ['save','erase']) {
      if (op==='erase') await a.click('#tile-new');
      await breakQueue(a,fault);
      const result = await (op==='save' ? save(a) : erase(a));
      const state = await inspect(a);
      log([op,fault,result,state.title,state.info]);
      if (op==='save') {
        assert.equal(result,false);
        assert.match(state.info,/nav saglabāts.*cilnē/);
        assert.match(state.info,reason);
        assert.equal(state.input,'0,75');
        assert.equal(await a.innerText('#session-save'),await a.innerText('#tile-save'));
        assert.ok((await a.innerText('#tile-save-status')).includes(state.info));
        assert.equal(await a.getAttribute('#tile-save-status','role'),'status');
        assert.equal(await a.getAttribute('#save-title','role'),'status');
      } else {
        assert.match(result,/Neizdevās dzēst/);
        assert.match(result,reason);
        assert.equal(await a.evaluate(()=>document.querySelector('main').inert),false);
      }
      await a.evaluate(()=>restoreQueue());
      assert.equal(await a.evaluate(()=>typeof indexedDB.open),'function');
      if (fault==='blocked' || fault==='pending') await a.evaluate(()=>lateOpen());
      assert.deepEqual(await physical(await another(a)),prior);
      if (op==='save') {
        await saveAndWait(a);
        const added = Object.entries(await physical(a)).filter(([k])=>!prior[k]);
        assert.equal(added.length,1);
        Object.assign(prior,Object.fromEntries(added));
      } else {
        assert.equal(await erase(a),done);
        assert.deepEqual(await physical(await another(a)),{});
      }
    }
  });

  scenario('missing generation write must not poison a safe retry',async(a,log)=>{
    await side(a,'0,25');
    await saveAndWait(a);
    const before = await physical(a);
    await a.evaluate(()=>{
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function(k,v) {
        if (k.endsWith('deletion-generation')) { Storage.prototype.setItem = set; return; }
        set.call(this,k,v);
      };
    });
    const first = await erase(a);
    log(['first attempt',first]);
    assert.match(first,/Neizdevās/);
    assert.deepEqual(await physical(a),before);
    assert.equal(await erase(a),done);
    assert.deepEqual(await physical(await another(a)),{});
  });

  scenario('only confirmed deletion announces success in another tab',async(a,log)=>{
    const b = await another(a);
    await side(b,'0,5');
    await saveAndWait(b);
    assert.equal(await erase(a),done);
    await b.waitForFunction(()=>learningStore.revoked);
    log('old lesson revoked');
    await b.waitForFunction(()=>saveTitle.textContent==='Dati dzēsti citā cilnē');
    assert.equal(await b.inputValue('#tile-side'),'');
    assert.equal(await b.evaluate(()=>[...records.values()].some(r=>r.answer || r.notes)),false);
    assert.match(await b.innerText('#tile-save-status'),/^Dati dzēsti citā cilnē/);
    assert.ok(await b.isDisabled('#session-save') && await b.isDisabled('#tile-save'));
  });
  scenario('a confirmed erase clears the other tab’s answer and notes before reload',async a=>{
    const b = await another(a);
    await b.goto(a.url().split('#')[0]+'#practice-title');
    await b.fill('#practice-answer','1; 2');
    await b.fill('#practice-notes','PRIVATE TEST NOTE');
    await saveAndWait(b);
    assert.equal(await erase(a),done);
    await b.waitForFunction(()=>saveTitle.textContent==='Dati dzēsti citā cilnē');
    assert.equal(await b.inputValue('#practice-answer'),'');
    assert.equal(await b.inputValue('#practice-notes'),'');
    assert.deepEqual(await physical(b),{});
  });
};

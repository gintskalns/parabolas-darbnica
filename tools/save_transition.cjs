const {openExerciseMenu} = require('./exercise_menu.cjs');
const assert = require('node:assert/strict');

// Use fresh, disposable same-origin profiles. Only the upgrade group needs Git history.
module.exports = ({scenario,another,side,save,erase,physical,done,mode,historyPage,pauseAtWrite,openOld})=>{
  const check = (name,run)=>scenario('Transition | '+name,run);
  const manifest = 'parabolas-darbnica.deletion-targets';
  const generation = 'parabolas-darbnica.deletion-generation';
  const put = async(p,answer)=>{
    await side(p,answer);
    assert.equal(await p.inputValue('#tile-side'),answer,'input before saving');
    assert.equal(await save(p),true,'save '+answer);
    const entries = Object.entries(await physical(p));
    return entries.find(([,value])=>JSON.parse(value).answer===answer);
  };
  async function partial(a) {
    const [key] = await put(a,'0,25');
    await a.evaluate(key=>{
      const remove = Storage.prototype.removeItem;
      Storage.prototype.removeItem = function(k) {
        if (this===localStorage && k===key) { Storage.prototype.removeItem = remove; return; }
        remove.call(this,k);
      };
    },key);
    assert.match(await erase(a),/Neizdevās/);
    const list = await a.evaluate(k=>localStorage.getItem(k),manifest);
    assert.ok(list);
    assert.doesNotMatch(list,/0,25|answer|notes|learning\.v1/);
    return key;
  }
  async function confirmHidden(p,accept) {
    if (await p.isHidden('#clear-hidden')) await p.click('#review-hidden');
    const prompt = p.waitForEvent('dialog');
    const click = p.click('#clear-hidden');
    const dialog = await prompt;
    const message = dialog.message();
    if (accept) await dialog.accept(); else await dialog.dismiss();
    await click;
    assert.match(message,/slēpt|neredzam/i);
    assert.match(message,/vēlāk|jaunāk/i);
    if (accept) await p.waitForFunction(()=>!document.querySelector('main').inert);
  }
  for(const kind of ['silent','throw']) check('interrupted target list '+kind,async a=>{
    await put(a,'0,25');
    const before = await physical(a);
    await a.evaluate(([key,kind])=>{
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function(k,v) {
        if (this===localStorage && k===key) {
          Storage.prototype.setItem = set;
          if (kind==='throw') throw new DOMException('refused','QuotaExceededError');
          return;
        }
        set.call(this,k,v);
      };
    },[manifest,kind]);
    assert.match(await erase(a),/Neizdevās/);
    assert.deepEqual(await physical(a),before);
    assert.equal(await a.evaluate(k=>localStorage.getItem(k),generation),null);
    assert.equal(await erase(a),done);
    assert.deepEqual(await physical(a),{});
  });

  for(const kind of ['missing','damaged','changed']) check('protect '+kind+' target on reload',async a=>{
    const key = await partial(a);
    await a.evaluate(([key,list,kind])=>{
      if (kind==='missing') localStorage.removeItem(list);
      if (kind==='damaged') localStorage.setItem(list,'[]');
      if (kind==='changed') {
        const row = {...JSON.parse(localStorage.getItem(key)),answer:'0,9'};
        localStorage.setItem(key,JSON.stringify(row));
      }
    },[key,manifest,kind]);
    await a.reload();
    const [k,v] = await put(a,'0,75');
    const before = await physical(a);
    const msg = await erase(a);
    assert.deepEqual(await physical(a),before);
    assert.match(msg,/slēpt|nevar droši|neizdevās/i);
    await confirmHidden(a,false);
    assert.deepEqual(await physical(a),before);
    await confirmHidden(a,true);
    assert.deepEqual(await physical(a),{[k]:v});
    assert.equal(await a.inputValue('#tile-side'),'0,75');
  });

  check('unmarked rows take space without exposing answers',async a=>{
    assert.equal(await erase(a),done);
    const p = await another(a);
    const [key,value] = await put(p,'0,5');
    await p.evaluate(([key,value])=>{
      for (let i=0;i<198;i++) localStorage.setItem(learningPrefix+makeId(),
        JSON.stringify({...JSON.parse(value),time:i+1000}));
      const old = {...JSON.parse(value),notes:'LEGACY_PRIVATE'};
      delete old.deletionGeneration;
      localStorage.setItem(learningPrefix+makeId(),JSON.stringify(old));
    },[key,value]);
    const q = await another(p);
    await openExerciseMenu(q);
    await q.click('#session-list');
    await q.waitForFunction(()=>workList.querySelectorAll('article').length===199);
    assert.doesNotMatch(await q.innerText('#notebook'),/LEGACY_PRIVATE/);
    assert.match(await q.innerText('#notebook-warning'),/199.*200/);
    await openExerciseMenu(q);
    await q.click('#session-list');
    await side(q,'0,7');
    assert.equal(await save(q),false);
    assert.match(await q.innerText('#session-info'),/200.*slēpt/i);
    assert.equal(Object.keys(await physical(q)).length,200);
    await confirmHidden(q,true);
    assert.equal(Object.keys(await physical(q)).length,199);
    assert.equal(await save(q),true);
    const after = await physical(q);
    assert.equal(Object.keys(after).length,200);
    assert.equal(after[key],value);
  });

  check('storage restrictions are actionable',async a=>{
    await side(a,'0,75');
    await mode(a,'L');
    assert.equal(await save(a),false);
    assert.match(await a.innerText('#session-info'),/iestatījum/i);
    assert.match(await erase(a),/iestatījum.*citu/i);
    assert.equal(await a.inputValue('#tile-side'),'0,75');
    await a.evaluate(()=>restoreIDB());
    assert.equal(await save(a),true);
  });

  // A generation change between validation and setItem is also reproducible
  // without a cross-renderer pause. Vary only the browser storage boundary.
  for (const kind of ['stale','replacement','failed cleanup','late notification']) {
    check('interrupted new write, '+kind,async a=>{
      await side(a,'0,6');
      await a.evaluate(([generation,kind])=>{
        const set = Storage.prototype.setItem, remove = Storage.prototype.removeItem;
        Storage.prototype.setItem = function(k,v) {
          if (this!==localStorage || !k.startsWith(learningPrefix)) return set.call(this,k,v);
          Storage.prototype.setItem = set;
          const next = makeId();
          set.call(this,generation,next);
          set.call(this,k,v);
          const fresh = {...JSON.parse(v),answer:'0,75',deletionGeneration:next};
          const key = kind==='replacement' ? k : learningPrefix+makeId();
          set.call(this,key,JSON.stringify(fresh));
          window.expected = {[key]:JSON.stringify(fresh)};
          if (kind==='failed cleanup') {
            window.expected[k] = v;
            Storage.prototype.removeItem = function(key) {
              if (this===localStorage && key===k) { Storage.prototype.removeItem = remove; return; }
              return remove.call(this,key);
            };
          }
          if (kind==='late notification') {
            const get = Storage.prototype.getItem;
            Storage.prototype.getItem = function(key) {
              if (key===generation && this===localStorage) {
                Storage.prototype.getItem = get;
                return null;
              }
              return get.call(this,key);
            };
          }
        };
      },[generation,kind]);
      assert.equal(await save(a),false);
      const expected = await a.evaluate(()=>window.expected);
      const reader = await another(a);
      assert.deepEqual(await physical(reader),expected);
      assert.deepEqual(await reader.evaluate(()=>[...learningStore.browserRecords().values()].map(r=>r.answer)),['0,75']);
      if (kind==='failed cleanup') {
        assert.match(await a.innerText('#transition-warning'),/Nevar droši/);
        await confirmHidden(reader,true);
        const left = await physical(reader);
        assert.equal(Object.keys(left).length,1);
        assert.equal(JSON.parse(Object.values(left)[0]).answer,'0,75');
      }
    });
  }

  check('a matching receipt clears the interrupted tab without reloading',async a=>{
    await a.goto(new URL('#practice-title',a.url()).href);
    // Start from a fresh document so its default exercise is the roots lesson.
    await a.reload();
    await a.fill('#practice-notes','OLD-VISIBLE');
    await a.fill('#practice-answer','1; 2');
    await a.click('#practice-check');
    assert.equal(await a.innerText('#practice-feedback'),'Pareizi!');
    assert.equal(await save(a),true);
    const [key] = Object.keys(await physical(a));
    await a.evaluate(key=>{
      const remove = Storage.prototype.removeItem;
      Storage.prototype.removeItem = function(k) {
        if (this===localStorage && k===key) {
          Storage.prototype.removeItem = remove;
          window.missed = true;
          return;
        }
        return remove.call(this,k);
      };
      // Observe after the application's listener, in the same event turn.
      window.addEventListener('storage',e=>{
        if (e.key==='parabolas-darbnica.deletion-confirmed' && e.newValue===localStorage.getItem('parabolas-darbnica.deletion-generation')) {
          window.atReceipt = {
            notes:document.querySelector('#practice-notes').value,
            answer:document.querySelector('#practice-answer').value,
            feedback:document.querySelector('#practice-feedback').textContent,
            failure:document.querySelector('#clear-work-status').textContent,
            oldCopy:Object.values(sessionStorage).some(v=>v.includes('OLD-VISIBLE')),
            oldRecord:records.has(key.slice(learningPrefix.length)),
            blocked:sessionSave.disabled
          };
        }
      });
    },key);
    assert.match(await erase(a),/Neizdevās/);
    assert.ok(await a.evaluate(()=>window.missed && Object.values(sessionStorage).some(v=>v.includes('OLD-VISIBLE'))));
    const b = await another(a);
    // Wait out the lesson's initial heading focus, then verify the real
    // note entry before exercising the cross-tab deletion receipt.
    await b.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    await b.click('#practice-notes');
    await b.fill('#practice-notes','NEW-SAFE');
    assert.equal(await b.evaluate(()=>document.activeElement===document.querySelector('#practice-notes')),true);
    assert.equal(await b.inputValue('#practice-notes'),'NEW-SAFE');
    assert.equal(await save(b),true);
    const later = await physical(b);
    delete later[key];
    assert.equal(Object.keys(later).length,1);
    assert.equal(JSON.parse(Object.values(later)[0]).notes,'NEW-SAFE');
    assert.match(await erase(b),/Jaunās nodarbības dati saglabāti/);
    await a.waitForFunction(()=>window.atReceipt);
    assert.deepEqual(await a.evaluate(()=>window.atReceipt),{
      notes:'',answer:'',feedback:'Atbilde vēl nav pārbaudīta.',failure:'',
      oldCopy:false,oldRecord:false,blocked:true
    });
    assert.equal(await a.innerText('#save-title'),'Dati dzēsti citā cilnē');
    assert.equal(await save(a),false);
    assert.deepEqual(await physical(b),later);
    assert.equal(await b.inputValue('#practice-notes'),'NEW-SAFE');
  });

  check('retiring tab can retry its exact deletion after suspension',async a=>{
    const key = await partial(a);
    const before = await physical(a);
    await a.evaluate(()=>document.dispatchEvent(new Event('freeze')));
    assert.deepEqual(await physical(a),before);
    assert.ok(before[key]);
    assert.equal(await a.innerText('#save-title'),'Datu dzēšana nav pabeigta');
    assert.equal(await a.isDisabled('#session-save'),true);
    const b = await another(a);
    const [later,value] = await put(b,'0,75');
    assert.match(await erase(a),/Jaunās nodarbības dati saglabāti/);
    assert.deepEqual(await physical(a),{[later]:value});
    assert.equal(await a.evaluate(()=>learningStore.revoked || learningStore.retiring),false);
  });

  for (const delayed of [false,true]) check('open preview is retired on return after another tab completes deletion'+
    (delayed ? ' even with a stale receipt through the first frame' : ''),async a=>{
    // Hold the real receipt until a simulated return. The first frame must
    // already be clear without waiting for a storage event or a reload.
    await a.addInitScript(()=>{
      window.addEventListener('storage',event=>{
        if (window.holdReceipt && event.key==='parabolas-darbnica.deletion-confirmed')
          event.stopImmediatePropagation();
      },true);
    });
    await a.goto(a.url().split('#')[0]+'#practice-title');
    await a.reload();
    const fill = async(p,note)=>{
      await p.fill('#practice-notes',note);
      await p.fill('#practice-answer','1; 2');
      await p.click('#practice-check');
      assert.equal(await p.innerText('#practice-feedback'),'Pareizi!');
    };
    const list = async p=>{
      await openExerciseMenu(p);
      await p.click('#session-list');
      await p.locator('#work-list article').first().waitFor();
    };
    await fill(a,'OLD-VISIBLE');
    assert.equal(await save(a),true);
    const [key] = Object.keys(await physical(a));
    await list(a);
    await a.getByRole('button',{name:'Apskatīt darbu'}).click();
    assert.ok(await a.isVisible('.work-preview'));
    await a.evaluate(key=>{
      window.holdReceipt = true;
      window.staleButton = document.querySelector('.continue-work');
      const remove = Storage.prototype.removeItem;
      Storage.prototype.removeItem = function(k) {
        if (this===localStorage && k===key) { Storage.prototype.removeItem=remove; return; }
        return remove.call(this,k);
      };
      window.observeLesson = ()=>({
        preview:!!document.querySelector('.work-preview'),
        visible:document.body.innerText.includes('OLD-VISIBLE'),
        answer:document.querySelector('#practice-answer').value,
        notes:document.querySelector('#practice-notes').value,
        oldID:learningPrefix+activeId===key || records.has(key.slice(learningPrefix.length)),
        oldSession:Object.entries(sessionStorage).some(([k,v])=>k===key ||
          v.includes('OLD-VISIBLE') || v.includes(key.slice(learningPrefix.length))),
        blocked:learningStore.revoked && sessionSave.disabled
      });
    },key);
    assert.match(await erase(a),/Neizdevās/);
    assert.ok(await a.isVisible('.work-preview'));
    if (delayed) await a.evaluate(()=>{
      // The local view of the receipt can lag behind visibility. Hold back
      // both the event and the value. Do not deliver focus before measuring.
      const read = Storage.prototype.getItem;
      Storage.prototype.getItem = function(k) {
        if (this===localStorage && k==='parabolas-darbnica.deletion-confirmed') return null;
        return read.call(this,k);
      };
      window.releaseReceipt = ()=>{ Storage.prototype.getItem = read; };
      document.dispatchEvent(new Event('freeze'));
    });
    const d = await another(a), b = await another(a);
    await fill(d,'NEW-DRAFT');
    const draft = await d.evaluate(()=>activeId);
    await fill(b,'NEW-SAFE');
    assert.equal(await save(b),true);
    const safe = await b.evaluate(()=>learningPrefix+activeId);
    const bytes = (await physical(b))[safe];
    assert.match(await erase(b),/Jaunās nodarbības dati saglabāti/);
    const clean = {preview:false,visible:false,answer:'',notes:'',oldID:false,oldSession:false,blocked:true};
    const frame = await a.evaluate(delayed=>new Promise(resolve=>{
      if (delayed) document.dispatchEvent(new Event('resume'));
      document.dispatchEvent(new Event('visibilitychange'));
      if (!delayed) window.dispatchEvent(new Event('focus'));
      requestAnimationFrame(()=>resolve(window.observeLesson()));
    }),delayed);
    assert.deepEqual(frame,clean);
    if (delayed) {
      assert.equal(await a.innerText('#save-title'),'Datu dzēšana nav pabeigta');
      await a.evaluate(()=>{
        window.releaseReceipt();
        window.dispatchEvent(new Event('focus'));
      });
      assert.equal(await a.innerText('#save-title'),'Dati dzēsti citā cilnē');
    }
    await a.evaluate(()=>window.staleButton.click());
    assert.equal(await save(a),false);
    await a.waitForTimeout(5000);
    assert.deepEqual(await a.evaluate(()=>window.observeLesson()),clean);
    assert.deepEqual(await physical(b),{[safe]:bytes});
    const fresh = await another(b);
    await list(fresh);
    await fresh.getByRole('button',{name:'Turpināt darbu'}).click();
    assert.deepEqual(await fresh.evaluate(()=>[learningPrefix+activeId,activeWork().notes]),[safe,'NEW-SAFE']);
    await d.reload();
    assert.deepEqual(await d.evaluate(()=>[activeId,activeWork().notes,activeWork().status]),[draft,'NEW-DRAFT','correct']);
    assert.deepEqual(await physical(d),{[safe]:bytes});
  });

  check('other tab finishes a partial deletion before the original tab returns',async a=>{
    await partial(a);
    const later = await another(a);
    const [key,value] = await put(later,'0,75');
    assert.match(await erase(later),/Jaunās nodarbības dati saglabāti/);
    await erase(a);
    assert.deepEqual(await physical(await another(a)),{[key]:value});
    await later.reload();
    assert.equal(await later.inputValue('#tile-side'),'0,75');
  });

  check('hidden selection changes after confirmation',async a=>{
    const key = await partial(a);
    const reader = await another(a);
    const old = await physical(reader);
    const changed = JSON.stringify({...JSON.parse(old[key]),answer:'0,9'});
    const msg = await reader.evaluate(async ([key,changed])=>{
      const original = window.confirm;
      window.confirm = ()=>{
        localStorage.setItem(key,changed);
        return true;
      };
      try { await clearLearningData(true); }
      finally { window.confirm = original; }
      return document.getElementById('clear-work-status').textContent;
    },[key,changed]);
    assert.match(msg,/jauns darbs/);
    assert.deepEqual(await physical(reader),{[key]:changed});
  });

  if (process.env.MATHLAB_CHECK_UPGRADE!=='1') return;
  const retry = require('./save_retry.cjs');
  for (const old of [true,false]) for (const where of ['same','reload','other']) {
    check('partial deletion, later '+(old?'#140':'current')+' save, '+where,(a,log)=>
      retry({a,another,historyPage,physical,side,old,where,log}));
  }

  check('a missing receipt keeps the selection across reload and later #140 work',async a=>{
    await put(a,'0,25');
    await a.evaluate(()=>{
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function(k,v) {
        if (this===localStorage && k==='parabolas-darbnica.deletion-confirmed') {
          Storage.prototype.setItem = set;
          return;
        }
        set.call(this,k,v);
      };
    });
    assert.match(await erase(a),/Neizdevās/);
    assert.deepEqual(await physical(a),{});
    assert.ok(await a.evaluate(k=>localStorage.getItem(k),manifest));
    const old = await historyPage(a);
    const [key,value] = await put(old,'0,6');
    await old.close();
    await a.reload();
    assert.match(await erase(a),/slēpt/);
    assert.deepEqual(await physical(a),{[key]:value});
    assert.equal(await a.evaluate(k=>localStorage.getItem(k),manifest),null);
    assert.equal(await openOld(await historyPage(a)),'0,6');
  });

  check('a deletion started in #141 has no verifiable selection',async a=>{
    const prior = await historyPage(a,141);
    const [original] = await put(prior,'0,25');
    await prior.evaluate(key=>{
      const remove = Storage.prototype.removeItem;
      Storage.prototype.removeItem = function(k) {
        if (this===localStorage && k===key) { Storage.prototype.removeItem = remove; return; }
        remove.call(this,k);
      };
    },original);
    assert.match(await erase(prior),/Neizdevās/);
    await prior.close();
    const legacy = await historyPage(a);
    const [k,v] = await put(legacy,'0,6');
    await legacy.close();
    const current = await another(a);
    const [later,value] = await put(current,'0,75');
    const before = await physical(current);
    assert.equal(before[k],v);
    assert.equal(Object.keys(before).length,3);
    await current.reload();
    assert.match(await erase(current),/Nevar droši noteikt/);
    await confirmHidden(current,false);
    assert.deepEqual(await physical(current),before);
    await confirmHidden(current,true);
    assert.deepEqual(await physical(current),{[later]:value});
    await current.reload();
    assert.equal(await current.inputValue('#tile-side'),'0,75');
  });

  check('a real rollback save after a completed erase is protected',async a=>{
    assert.equal(await erase(a),done);
    const old = await historyPage(a);
    const [k,v] = await put(old,'0,6');
    assert.equal(await openOld(await historyPage(a)),'0,6');
    await a.reload();
    assert.equal(await a.evaluate(()=>learningStore.browserRecords().size),0);
    assert.deepEqual(await physical(a),{[k]:v});
    await confirmHidden(a,false);
    assert.deepEqual(await physical(a),{[k]:v});
  });

  // A blocking dialog in another renderer and a debugger pause are Chromium-specific.
  if ((process.env.MATHLAB_BROWSER || 'chromium')!=='chromium') return;
  for (const direction of ['old writer','old eraser']) for (const barrier of ['modal','debugger']) {
    check(direction+' during '+barrier,async (a,log)=>{
      const old = await historyPage(a);
      const late = direction==='old writer';
      const [writer,eraser] = late ? [old,a] : [a,old];
      if (late) await mode(old,'D');
      await side(writer,late?'0,4':'0,6');
      const clear = async()=>{
        const msg = await erase(eraser);
        assert.equal(msg,done);
        assert.deepEqual(await physical(eraser),{});
        return {result:msg};
      };
      if (barrier==='modal') await pauseAtWrite(writer,'save',clear,log);
      else {
        const client = await writer.context().newCDPSession(writer);
        await client.send('Debugger.enable');
        await writer.evaluate(()=>{
          const set = Storage.prototype.setItem;
          Storage.prototype.setItem = function(k,v) {
            if (this===localStorage && k.startsWith(learningPrefix)) {
              Storage.prototype.setItem = set;
              debugger; // Stop exactly once, between validation and the physical write.
            }
            set.call(this,k,v);
          };
        });
        const paused = new Promise(resolve=>client.once('Debugger.paused',resolve));
        const pending = save(writer);
        await paused;
        try { await clear(); } finally { await client.send('Debugger.resume'); }
        await pending;
        await client.detach();
      }
      const fresh = await another(a);
      if (late) {
        await a.waitForFunction(()=>!document.querySelector('#clear-hidden').hidden);
        assert.match(await a.innerText('#clear-work-status'),/slēpt/i);
        assert.equal(await openOld(await historyPage(a)),'0,4');
        const before = await physical(fresh);
        await confirmHidden(fresh,false);
        assert.deepEqual(await physical(fresh),before);
        await confirmHidden(fresh,true);
      }
      assert.deepEqual(await physical(await another(a)),{});
      assert.deepEqual(await physical(await historyPage(a)),{});
      await put(await another(a),'0,5');
    });
  }
};

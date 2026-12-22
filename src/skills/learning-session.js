// All learning data goes through this boundary. Appearance and analytics preferences
// deliberately use their own keys. A fresh navigation never opens device history.
const learningPrefix = 'parabolas-darbnica.learning.v1.';
class UnverifiedSave extends Error {}
class QueueError extends Error {
  constructor(message,restricted=false) {
    super(message);
    this.recovery = restricted ?
      'Pārbaudi pārlūka iestatījumos, vai vietnei atļauts glabāt datus. Ja vajag, lūdz palīdzību skolotājam.' :
      'Aizver citas darbnīcas cilnes un mēģini vēlreiz.';
  }
}
class NewerWork extends Error {}
class UnknownTargets extends Error {}
const learningStore = (() => {
  const renewal = learningPrefix+'resume-tab';
  const generation = 'parabolas-darbnica.deletion-generation';
  const receipt = 'parabolas-darbnica.deletion-confirmed';
  // Only writes that have not reached sessionStorage need an in-memory copy.
  const memory = new Map();
  let tab, ended = false, notice = '';
  let epoch, revoked = false, clearedView = false;
  try { epoch = localStorage.getItem(generation); } catch { /* No safe baseline for a device write. */ }

  const learningKeys = storage=>Object.keys(storage).filter(k=>k.startsWith(learningPrefix));
  function removeLearning(storage) {
    // Storage may reorder keys. Snapshot first and verify against a new list.
    for (const key of learningKeys(storage)) storage.removeItem(key);
    if (learningKeys(storage).length) throw new Error('Learning data remains in storage');
  }
  function warn() {
    notice = 'Daļu cilnes datu neizdevās nolasīt. Pēc pārlādes darbs var būt nepilnīgs.';
  }
  // A new document never resumes a personal profile automatically. Only this
  // tab's own reload can resume its working copies, including saved receipts.
  try {
    tab = window.sessionStorage;
    const reload = performance.getEntriesByType('navigation')[0]?.type === 'reload';
    const resume = reload && !document.wasDiscarded && epoch!==undefined &&
      tab.getItem(renewal)===('tab'+(epoch ?? ''));
    tab.removeItem(renewal);
    if (tab.getItem(renewal)!==null) throw new Error('Stale reload marker');
    if (reload && !resume && Object.keys(tab).some(k=>k.startsWith(learningPrefix))) {
      notice = 'Pēc pārlādes nevarēja droši atjaunot melnrakstu. Saglabātos darbus meklē sadaļā «Mani risinājumi».';
    }
    if (!resume) removeLearning(tab);
  } catch { tab = null; }

  function end() {
    ended = true;
    try { if (tab) removeLearning(tab); }
    catch { warn(); }
    document.querySelector('main').inert = true;
    location.reload();
  }
  window.addEventListener('pagehide',event=>{
    if (ended || revoked || retiring || !tab || event.persisted) return;
    // The marker commits the whole tab, including the active pointer. Retry
    // the latest in-memory values, never authorize a partial or older copy.
    try {
      if (notebookPending && !persistWork()) return;
      for (const [key,value] of memory) learningStore.setItem(key,value);
      if (epoch!==undefined && localStorage.getItem(generation)===epoch) {
        tab.setItem(renewal,'tab'+(epoch ?? ''));
      }
    } catch { /* Missing marker is explained in the next document. */ }
  });
  window.addEventListener('pageshow',event=>{ if (event.persisted) end(); });

  // The generation token contains no history. A deletion in another tab
  // invalidates pending writes and the old tab's saved receipts.
  let tabRetired = false;
  function retireTab() {
    tabRetired = true;
    try { if (tab) removeLearning(tab); } catch { warn(); }
    memory.clear();
    setNotebookOpen(false);
    workList.replaceChildren();
    refreshSave();
  }
  function revoke() {
    if (revoked) return;
    revoked = true;
    retireTab();
  }
  // The erasing tab has already confirmed deletion and changed generation.
  // Its first paint can precede both the peer's receipt and the focus event.
  // Release only this old lesson. Keep the durable target list and the right
  // to retry it. A new tab of the same generation never enters this state.
  function suspendEraser() {
    if (ended || !retiring || tabRetired) return;
    retireTab();
    retryRows = undefined;
    clearLessonView(true);
  }
  window.addEventListener('storage',event=>{
    if (event.key!==generation && event.key!==receipt && event.key!==null) return;
    reconcileDeletion(event);
  });
  // A background tab may resume before its queued storage notification.
  window.addEventListener('focus',reconcileDeletion);
  document.addEventListener('freeze',suspendEraser);
  document.addEventListener('resume',reconcileDeletion);
  document.addEventListener('visibilitychange',()=>{
    if (!document.hidden) reconcileDeletion();
    // Cover a deletion that failed after the tab was already hidden.
    suspendEraser();
  });
  function reconcileDeletion(event) {
    if (ended || clearedView) return;
    // A failed eraser has already adopted the new generation, but still
    // holds the previous lesson. A new tab with that token must stay live.
    // Read the current receipt instead of trusting a delayed event payload.
    try {
      if (event?.type==='storage' && event.storageArea!==localStorage) return;
      if (localStorage.getItem(generation)===epoch && (!retiring || !retirement())) return;
    } catch {
      // Keep blocking writes on an unverifiable storage notification.
      // Focus alone is not evidence that the lesson changed.
      if (event?.type!=='storage') return;
    }
    if (revoked) refreshSave();
    else revoke();
    if (retirement()) {
      clearedView = true;
      retryRows = undefined;
      clearLessonView(true);
    }
  }
  // A qualified receipt retires the lesson too, but cannot certify a clean device.
  function retirement() {
    try {
      const now = localStorage.getItem(generation);
      if (!now || (now===epoch && !retiring)) return;
      const status = localStorage.getItem(receipt);
      if (status===now) return 'confirmed';
      if (status==='review:'+now) return 'review';
    } catch { /* No confirmation until storage can be read. */ }
  }
  function browserStorage() {
    const store = window.localStorage;
    const now = store.getItem(generation);
    if (epoch!==now) revoke();
    if (ended || revoked) throw new Error('stale lesson');
    return store;
  }
  // A Web Lock by itself cannot exclude an IndexedDB-only tab. Every
  // mutation needs the same IDB turn. Keep the outer lock for #140 writers.
  async function coordinated(run) {
    const name = learningPrefix+'notebook';
    const cancel = new AbortController();
    const timer = setTimeout(()=>cancel.abort(),5000);
    try {
      const enter = ()=>run(action=>queueMutation(name,action,cancel.signal));
      if (!navigator.locks) return await enter();
      return await navigator.locks.request(name,{signal:cancel.signal},enter);
    } catch (error) {
      if (cancel.signal.aborted) throw new QueueError('Beidzās rindas gaidīšanas laiks.');
      throw error;
    } finally { clearTimeout(timer); }
  }
  function queueMutation(name,action,signal) {
    return new Promise((resolve,reject)=>{
      let finished = false, request;
      function fail(message) {
        if (finished) return;
        finished = true;
        reject(new QueueError(message,message===unavailable || message===missing));
      }
      const unavailable = 'Neizdevās atvērt pārlūka datu rindu.';
      const missing = 'Pārlūka datu rinda nav pieejama.';
      const timeout = ()=>fail('Beidzās rindas gaidīšanas laiks.');
      if (signal.aborted) return timeout();
      signal.addEventListener('abort',timeout,{once:true});
      try {
        if (!window.indexedDB) return fail(missing);
        request = indexedDB.open(name,1);
      } catch { return fail(unavailable); }
      request.onblocked = ()=>fail('Pārlūka datu rinda ir bloķēta.');
      request.onerror = ()=>fail(unavailable);
      request.onupgradeneeded = ()=>{
        if (finished) request.transaction.abort();
        else request.result.createObjectStore('queue');
      };
      request.onsuccess = ()=>{
        const db = request.result;
        try {
          if (finished) return;
          const transaction = db.transaction('queue','readwrite');
          const interrupted = ()=>fail('Darbība rindā tika pārtraukta.');
          transaction.onabort = interrupted;
          const turn = transaction.objectStore('queue').get(0);
          turn.onerror = interrupted;
          turn.onsuccess = ()=>{
            // After a timeout even a late successful open or turn is inert.
            // The synchronous action is the commit point for localStorage.
            if (finished) return;
            finished = true;
            try { resolve(action()); } catch (error) { reject(error); }
          };
        } catch { fail(unavailable); }
        finally { db.close(); }
      };
    });
  }
  function entryKeys(store) {
    return Object.keys(store).filter(k=>k.startsWith(learningPrefix) &&
      /^[a-f0-9]{32}$/.test(k.slice(learningPrefix.length)));
  }
  // One atomic key contains the answer, grade and only its own evidence.
  // Never update a previous attempt or the legacy device active pointer.
  function writeAttempt(id,snapshot,mark) {
    if (retiring) throw new QueueError('Vispirms pabeidz datu dzēšanu.');
    const store = browserStorage();
    const key = learningPrefix+id;
    const previous = store.getItem(key);
    const keys = entryKeys(store);
    if (previous===null && keys.includes(key)) throw new UnverifiedSave();
    // After a refusal use the time of the successful retry. If the first write
    // landed, its original timestamp must still match during verification.
    if (previous===null) snapshot.time = Date.now();
    const text = JSON.stringify({...snapshot,deletionGeneration:epoch});
    if (!readRecord(text)) throw new Error('Unsupported attempt');
    if (previous!==null && previous!==text) throw new Error('different version');
    if (previous===null) {
      if (keys.length>=recordLimit) throw new RangeError(review().hidden.size ? 'hidden' : 'notebook full');
      try { store.setItem(key,text); }
      catch (error) {
        // A wrapper or browser can report an error after the write landed.
        let absent = false;
        try { absent = store.getItem(key)===null && !entryKeys(store).includes(key); }
        catch { /* The outcome is unknown. */ }
        if (absent) throw error;
        mark({key,text,epoch});
        throw new UnverifiedSave();
      }
      mark({key,text,epoch});
    }
    try {
      if (browserStorage().getItem(key)===text && entryKeys(store).includes(key)) return;
    } catch { /* Keep the same id for verification on explicit retry. */ }
    throw new UnverifiedSave();
  }
  // A #140 eraser does not take our lock. Its storage notification can arrive
  // after the writer's synchronous readback. Verify again in a separate turn.
  async function save(id,snapshot,stillCurrent) {
    return coordinated(async turn=>{
      let own, failure;
      const started = await turn(()=>{
        if (!stillCurrent()) return false;
        try { writeAttempt(id,snapshot,proof=>{ own = proof; }); }
        catch (error) {
          if (!own) throw error;
          failure = error;
        }
        return true;
      });
      if (!started || !own) return started;
      try {
        await turn(()=>{
          const store = window.localStorage;
          const now = store.getItem(generation);
          const actual = store.getItem(own.key);
          if (now!==own.epoch) {
            revoke();
            // The ID and bytes must both be ours. Never remove a previous
            // receipt, a replacement, or a row after an uncertain epoch read.
            if (actual===own.text && now && store.getItem(generation)===now &&
                store.getItem(own.key)===own.text) {
              store.removeItem(own.key);
            }
            if (store.getItem(own.key)!==null || entryKeys(store).includes(own.key)) {
              throw new UnverifiedSave();
            }
            return;
          }
          if (actual!==own.text || !entryKeys(store).includes(own.key)) throw new UnverifiedSave();
        });
      } catch {
        if (revoked) showStorageReview(true);
        throw new UnverifiedSave();
      }
      if (failure) throw failure;
      if (!revoked && !stillCurrent()) throw new UnverifiedSave();
      return !revoked;
    });
  }
  // Keep the exact device bytes only as long as the rendered row is alive.
  // A stale button (including one behind a save prompt) cannot reopen a
  // deleted or replaced snapshot, even before its storage event arrives.
  const listed = new WeakMap();
  function stillListed(id,row) {
    try {
      const store = browserStorage();
      const text = store.getItem(learningPrefix+id);
      return !retiring && text!==null && listed.get(row)===text &&
        !!readRecord(text,epoch) && browserStorage()===store;
    } catch { return false; }
  }
  function browserRecords() {
    const store = browserStorage();
    const items = new Map();
    for (const key of entryKeys(store)) {
      const text = store.getItem(key);
      const row = readRecord(text,epoch);
      if (!row) continue;
      listed.set(row,text);
      if (row.kind==='saved') row.savedMode ??= 'practice';
      items.set(key.slice(learningPrefix.length),row);
    }
    return items;
  }
  // Bind deletion to the original bytes. Only salted hashes (never the answers
  // or notes) survive a failed sweep. The generation authenticates the list.
  const targets = 'parabolas-darbnica.deletion-targets';
  const unfinished = store=>epoch?.startsWith('v2:erase:') &&
    store.getItem(receipt)!==epoch && store.getItem(receipt)!=='review:'+epoch;
  let retryRows, retiring = false;
  function rowsOf(store) {
    return new Map(learningKeys(store).map(key=>{
      const value = store.getItem(key);
      if (value===null) throw new Error('Unreadable entry');
      return [key,value];
    }));
  }
  function sameRows(a,b) {
    return a.size===b.size && [...a].every(([key,value])=>b.get(key)===value);
  }
  function hiddenRows(rows) {
    return new Map([...rows].filter(([key,value])=>{
      if (/^[a-f0-9]{32}$/.test(key.slice(learningPrefix.length))) return !readRecord(value,epoch);
      // The old active pointer and progress are retired by a v2 deletion.
      return epoch?.startsWith('v2:');
    }));
  }
  function review() {
    const store = browserStorage();
    const rows = rowsOf(store);
    const hidden = hiddenRows(rows);
    const entries = entryKeys(store);
    return {hidden,total:entries.length,visible:entries.filter(k=>!hidden.has(k)).length,pending:unfinished(store)};
  }
  async function digest(text) {
    const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
    return btoa(String.fromCharCode(...new Uint8Array(bytes)));
  }
  async function deletionPlan(rows,previous) {
    const retry = previous!==undefined;
    if (retry && (!previous || 'v2:erase:'+await digest(previous)!==epoch)) throw new UnknownTargets();
    const [salt,...hashes] = retry ? JSON.parse(previous) : [makeId()];
    const ids = await Promise.all([...rows].map(pair=>digest(JSON.stringify([salt,...pair]))));
    const text = retry ? previous : JSON.stringify([salt,...ids]);
    const next = retry ? epoch : 'v2:erase:'+await digest(text);
    const allowed = new Set(hashes);
    const removing = new Map([...rows].filter((_,i)=>!retry || allowed.has(ids[i])));
    return {text,next,removing};
  }
  function removeExact(store,rows) {
    for (const [key,value] of rows) {
      if (store.getItem(generation)!==epoch || store.getItem(key)!==value) throw new NewerWork();
      store.removeItem(key);
      if (store.getItem(key)!==null) throw new Error('Removal failed');
    }
  }
  function finish(store,kept) {
    const reset = retiring;
    if (reset) {
      removeLearning(tab);
      memory.clear();
      notice = '';
    }
    const remaining = rowsOf(store);
    if (store.getItem(generation)!==epoch || !sameRows(remaining,kept)) throw new NewerWork();
    const ambiguous = hiddenRows(remaining).size>0;
    // A qualified result must not announce a verified clean device elsewhere.
    const result = ambiguous ? 'review:'+epoch : epoch;
    // A missing receipt is an unfinished deletion. Keep its exact selection
    // available for a retry, even after the original tab is reloaded.
    store.setItem(receipt,result);
    if (store.getItem(receipt)!==result || store.getItem(generation)!==epoch ||
        !sameRows(rowsOf(store),kept)) throw new Error('Unverified deletion');
    store.removeItem(targets);
    if (store.getItem(targets)!==null) throw new Error('Deletion list remains');
    retiring = false;
    tabRetired = false;
    retryRows = undefined;
    return {reset,kept:!reset || kept.size>0,ambiguous};
  }
  async function erase(selection) {
    const initial = retryRows;
    const store = browserStorage();
    retryRows ??= rowsOf(store);
    const retry = unfinished(store);
    if (selection.pending!==retry) throw new NewerWork();
    // A different tab may already have completed this retirement. In that
    // case only finish clearing this tab, never start a second device erase.
    if (retiring && !retry) {
      return coordinated(turn=>turn(()=>{
        const current = browserStorage();
        if (unfinished(current)) throw new NewerWork();
        return finish(current,rowsOf(current));
      }));
    }
    return coordinated(async turn=>{
      // Hash outside the short IndexedDB transaction. Revalidate every byte
      // inside a second turn before changing the generation or any answer.
      const snapshot = await turn(()=>{
        const current = browserStorage();
        if (ended || !tab || retry!==unfinished(current)) throw new NewerWork();
        const rows = rowsOf(current);
        if (!retry && !sameRows(selection.hidden,hiddenRows(rows))) throw new NewerWork();
        if (!retry && initial && !sameRows(initial,rows)) {
          retryRows = undefined;
          throw new NewerWork();
        }
        return {rows,previous:retry ? current.getItem(targets) : undefined};
      });
      let {rows,previous} = snapshot;
      // An IndexedDB-only save may finish during hashing. Before the first
      // generation change it belongs to this lesson. Recompute for appends
      // only, within the same deadline. A retry never widens its target set.
      for (;;) {
        const {text,next,removing} = await deletionPlan(rows,previous);
        const result = await turn(()=>{
          const current = browserStorage();
          if (retry!==unfinished(current)) throw new NewerWork();
          const latest = rowsOf(current);
          if (!sameRows(latest,rows)) {
            const added = [...latest].filter(([key])=>!rows.has(key));
            if (retry || initial || [...rows].some(([k,v])=>latest.get(k)!==v) ||
                added.some(([,v])=>!readRecord(v,epoch))) throw new NewerWork();
            rows = latest;
            return null;
          }
          if (retry) {
            if (current.getItem(targets)!==text) throw new UnknownTargets();
          } else {
            current.setItem(targets,text);
            if (current.getItem(targets)!==text) throw new Error('Unverified deletion list');
            try { current.setItem(generation,next); }
            finally {
              const observed = current.getItem(generation);
              if (observed===next) {
                epoch = next;
                retiring = true;
              } else if (observed!==epoch) revoke();
            }
            if (epoch!==next) throw new Error('Unverified deletion');
          }
          removeExact(current,removing);
          const kept = new Map([...rows].filter(([key])=>!removing.has(key)));
          return finish(current,kept);
        });
        if (result) return result;
      }
    });
  }
  // An old writer cannot say whether it wrote before or after a deletion.
  // Never infer that consent from a retry, an event or a page load.
  async function clearHidden(selection) {
    return coordinated(turn=>turn(()=>{
      const current = browserStorage();
      const {hidden,pending} = review();
      if (pending!==selection.pending || !sameRows(hidden,selection.hidden)) throw new NewerWork();
      const kept = new Map([...rowsOf(current)].filter(([k])=>!hidden.has(k)));
      removeExact(current,hidden);
      if (pending || current.getItem(receipt)==='review:'+epoch) return finish(current,kept);
      if (!sameRows(rowsOf(browserStorage()),kept)) throw new NewerWork();
      return {kept:true,reset:false};
    }));
  }
  return {
    end, erase, review, clearHidden, warn, browserRecords, stillListed, save,
    get revoked() { return tabRetired; },
    // Before the learner opens the notebook or chooses a review, only
    // inspect coordination metadata and key names, never another learner's rows.
    overview() {
      const store = browserStorage();
      return {pending:unfinished(store),possible:!!epoch && learningKeys(store).length>0,
        ambiguous:store.getItem(receipt)==='review:'+epoch};
    },
    get current() {
      try { return !revoked && localStorage.getItem(generation)===epoch; }
      catch { return false; }
    },
    get available() { return !ended && !revoked && !retiring && !notice && !this.incomplete; },
    get retiring() { return retiring && !revoked; },
    get deletedElsewhere() { return retirement()==='confirmed'; },
    get incomplete() { return !tab || memory.size>0 || notebookPending; },
    get notice() { return notice; },
    forgetPending(key) { memory.delete(key); },
    legacySet() { return epoch?.startsWith('v2:') ? null : parseStored(browserStorage().getItem(activeKey),2048); },
    legacyHistory() { return epoch?.startsWith('v2:') ? null : browserStorage().getItem(learningPrefix+'progress.v1'); },
    get length() { return tab?.length ?? 0; },
    key(i) { return tab?.key(i); },
    getItem(key) {
      try {
        if (ended || tabRetired) return null;
        if (memory.has(key)) return memory.get(key);
        const value = tab?.getItem(key) ?? null;
        if (value !== null && !key.startsWith(learningPrefix+'basket.')) {
          const data = JSON.parse(value);
          if (!data || typeof data!=='object' || Array.isArray(data)) throw new Error('Unusable learning record');
        }
        return value;
      } catch { warn(); return memory.get(key) ?? null; }
    },
    setItem(key,value) {
      if (ended || tabRetired) return;
      memory.set(key,value);
      if (!tab) throw new Error('Memory only');
      tab.setItem(key,value);
      if (tab.getItem(key)!==value) throw new Error('Tab write unverified');
      memory.delete(key);
    },
    removeItem(key) {
      if (ended || tabRetired) return;
      memory.delete(key);
      tab?.removeItem(key);
      if (tab?.getItem(key)!=null) throw new Error('Tab removal unverified');
    },
  };
})();

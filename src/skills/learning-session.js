// All learning data goes through this boundary. Appearance and analytics preferences
// deliberately use their own keys. A fresh navigation never opens device history.
const learningPrefix = 'parabolas-darbnica.learning.v1.';
class UnverifiedSave extends Error {}
class QueueError extends Error {}
class NewerWork extends Error {}
const learningStore = (() => {
  const renewal = learningPrefix+'resume-tab';
  const generation = 'parabolas-darbnica.deletion-generation';
  const receipt = 'parabolas-darbnica.deletion-confirmed';
  // Only writes that have not reached sessionStorage need an in-memory copy.
  const memory = new Map();
  let tab, ended = false, notice = '';
  let epoch, revoked = false, lastWritten, clearedView = false;
  try { epoch = localStorage.getItem(generation); } catch { /* No safe baseline for a device write. */ }

  const learningKeys = storage=>Object.keys(storage).filter(k=>k.startsWith(learningPrefix));
  function removeLearning(storage,keep=()=>false) {
    // Storage may reorder keys. Snapshot first and verify against a new list.
    for (const key of learningKeys(storage)) if (!keep(key)) storage.removeItem(key);
    if (learningKeys(storage).some(key=>!keep(key))) throw new Error('Learning data remains in storage');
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
  function transitionWarning() {
    const text = 'Pārlūkā vēl var būt pieejams agrāks darbs. Aizver vecās darbnīcas cilnes. Pirms atkārtotas dzēšanas pārbaudi, vai nav jaunu darbu, ko vēlies paturēt.';
    document.getElementById('transition-warning').textContent = text;
    document.getElementById('clear-work-status').textContent = text;
  }
  // #140 does not take a lock when it erases. Reconcile only the last
  // immutable row written by this tab, never an untagged legacy row or a
  // different writer's work. A delayed notice must not sweep the notebook.
  function checkLegacyErase(now) {
    const row = lastWritten;
    lastWritten = undefined;
    if (!row || row.epoch!==epoch || !/^[0-9a-f]{32}$/.test(now)) return;
    exclusive(()=>{
      if (localStorage.getItem(row.key)!==row.text) return;
      if (localStorage.getItem(generation)!==now) return transitionWarning();
      localStorage.removeItem(row.key);
      if (localStorage.getItem(row.key)!==null) transitionWarning();
    }).catch(transitionWarning);
  }
  function revoke() {
    if (revoked) return;
    revoked = true;
    try { if (tab) removeLearning(tab); } catch { warn(); }
    memory.clear();
    notebook.open = false;
    workList.replaceChildren();
    try { checkLegacyErase(localStorage.getItem(generation)); }
    catch { transitionWarning(); }
    refreshSave();
  }
  window.addEventListener('storage',event=>{
    // A non-cooperating older page can write after a confirmed erase. Its
    // untagged row could also be later work. Never delete it automatically.
    if (event.key?.startsWith(learningPrefix) && event.newValue!==null) {
      try {
        if (event.storageArea!==localStorage || !epoch?.startsWith('v2:erase:') ||
            localStorage.getItem(generation)!==epoch || localStorage.getItem(receipt)!==epoch ||
            !/^[0-9a-f]{32}$/.test(event.key.slice(learningPrefix.length))) return;
        if (localStorage.getItem(event.key)===event.newValue &&
            JSON.parse(event.newValue)?.deletionGeneration!==epoch) transitionWarning();
      } catch { transitionWarning(); }
      return;
    }
    if (event.key!==generation && event.key!==receipt && event.key!==null) return;
    // Notifications can arrive after a new lesson. Only invalidate this
    // tab if its generation has expired. Never sweep shared data here.
    try {
      if (event.storageArea!==localStorage || localStorage.getItem(generation)===epoch) return;
    } catch { /* Cannot verify this lesson. */ }
    if (revoked) refreshSave();
    else revoke();
    if (!clearedView && learningStore.deletedElsewhere) {
      clearedView = true;
      clearLessonView(true);
    }
  });
  function browserStorage() {
    const store = window.localStorage;
    const now = store.getItem(generation);
    if (epoch!==now) revoke();
    if (ended || revoked) throw new Error('stale lesson');
    return store;
  }
  // A Web Lock by itself cannot exclude an IndexedDB-only tab. Every
  // mutation needs the same IDB turn. Keep the outer lock for #140 writers.
  async function exclusive(action) {
    const name = learningPrefix+'notebook';
    const cancel = new AbortController();
    const timer = setTimeout(()=>cancel.abort(),5000);
    try {
      const enter = ()=>queueMutation(name,action,cancel.signal);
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
        reject(new QueueError(message));
      }
      const timeout = ()=>fail('Beidzās rindas gaidīšanas laiks.');
      if (signal.aborted) return timeout();
      signal.addEventListener('abort',timeout,{once:true});
      const unavailable = 'Neizdevās atvērt pārlūka datu rindu.';
      try {
        if (!window.indexedDB) return fail('Pārlūka datu rinda nav pieejama.');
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
  function writeAttempt(id,snapshot) {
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
      if (keys.length>=recordLimit) throw new RangeError('notebook full');
      lastWritten = {key,text,epoch};
      try { store.setItem(key,text); }
      catch (error) {
        // A wrapper or browser can report an error after the write landed.
        let absent = false;
        try { absent = store.getItem(key)===null && !entryKeys(store).includes(key); }
        catch { /* The outcome is unknown. */ }
        if (absent) throw error;
        throw new UnverifiedSave();
      }
    }
    try {
      if (browserStorage().getItem(key)===text && entryKeys(store).includes(key)) return;
    } catch { /* Keep the same id for verification on explicit retry. */ }
    throw new UnverifiedSave();
  }
  function browserRecords() {
    const store = browserStorage();
    const items = new Map();
    for (const key of entryKeys(store)) {
      const text = store.getItem(key);
      const row = readRecord(text,epoch);
      if (!row) {
        // A newly opened page may have missed the late write event. Check
        // only on explicit notebook access, never scan history at startup.
        if (epoch?.startsWith('v2:erase:') && store.getItem(receipt)===epoch &&
            readRecord(text)) transitionWarning();
        continue;
      }
      if (row.kind==='saved') row.savedMode ??= 'practice';
      items.set(key.slice(learningPrefix.length),row);
    }
    return items;
  }
  // Retire the old lesson first. A failed sweep is NOT a deletion receipt.
  // Later lessons stamp rows with the new epoch, so retries can leave them alone.
  const unfinished = store=>epoch?.startsWith('v2:erase:') && store.getItem(receipt)!==epoch;
  let retryKeys, retiring = false;
  async function erase() {
    // When the queue itself fails, do not silently extend the user's request
    // to new rows on the next click. A fresh confirmation is required.
    const initial = retryKeys;
    const store = window.localStorage;
    retryKeys ??= new Set(learningKeys(store));
    return exclusive(()=>{
      if (ended || !tab) throw new Error('Storage unavailable');
      const current = browserStorage();
      const retry = unfinished(current);
      if (!retry && initial && learningKeys(current).some(key=>!initial.has(key))) {
        retryKeys = undefined;
        throw new NewerWork();
      }
      if (!retry) {
        const next = 'v2:erase:'+makeId();
        const previous = epoch;
        try { current.setItem(generation,next); }
        finally {
          // A storage wrapper may throw after writing or silently drop a
          // write. Adopt only the epoch actually observed, never an assumed one.
          const observed = current.getItem(generation);
          if (observed===next) {
            epoch = next;
            retiring = true;
          } else if (observed!==previous) revoke();
        }
        if (epoch!==next) throw new Error('Unverified deletion');
      }
      if (current.getItem(generation)!==epoch) throw new Error('Unverified deletion');
      // Only a retry can encounter rows belonging to a later lesson.
      const keep = key=>{
        if (!retry) return false;
        const value = current.getItem(key);
        if (value===null) throw new Error('Unreadable entry');
        let row;
        try { row = JSON.parse(value); } catch { return false; }
        return row?.deletionGeneration===epoch;
      };
      removeLearning(current,keep);
      if (retiring) {
        removeLearning(tab);
        memory.clear();
        notice = '';
      }
      if (current.getItem(generation)!==epoch || learningKeys(current).some(key=>!keep(key))) {
        throw new Error('Lesson changed during deletion');
      }
      current.setItem(receipt,epoch);
      if (current.getItem(receipt)!==epoch) throw new Error('Missing receipt');
      const result = {reset:retiring, kept:!retiring || learningKeys(current).length>0};
      if (retiring) lastWritten = undefined;
      retiring = false;
      retryKeys = undefined;
      return result;
    });
  }
  return {
    end, erase, warn, browserRecords, writeAttempt, exclusive,
    get revoked() { return revoked; },
    get available() { return !ended && !revoked && !retiring && !notice && !this.incomplete; },
    get retiring() { return retiring; },
    get deletedElsewhere() {
      if (!revoked) return false;
      try {
        const now = localStorage.getItem(generation);
        return !!now && now!==epoch && localStorage.getItem(receipt)===now;
      } catch { return false; }
    },
    get incomplete() { return !tab || memory.size>0 || notebookPending; },
    get notice() { return notice; },
    forgetPending(key) { memory.delete(key); },
    legacySet() { return epoch?.startsWith('v2:') ? null : parseStored(browserStorage().getItem(activeKey),2048); },
    legacyHistory() { return epoch?.startsWith('v2:') ? null : browserStorage().getItem(learningPrefix+'progress.v1'); },
    get length() { return tab?.length ?? 0; },
    key(i) { return tab?.key(i); },
    getItem(key) {
      try {
        if (ended || revoked) return null;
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
      if (ended || revoked) return;
      memory.set(key,value);
      if (!tab) throw new Error('Memory only');
      tab.setItem(key,value);
      if (tab.getItem(key)!==value) throw new Error('Tab write unverified');
      memory.delete(key);
    },
    removeItem(key) {
      if (ended || revoked) return;
      memory.delete(key);
      tab?.removeItem(key);
      if (tab?.getItem(key)!=null) throw new Error('Tab removal unverified');
    },
  };
})();

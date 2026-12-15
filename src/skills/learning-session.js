// All learning data goes through this boundary. Appearance and analytics preferences
// deliberately use their own keys. A fresh navigation never opens device history.
const learningPrefix = 'parabolas-darbnica.learning.v1.';
const learningStore = (() => {
  const renewal = learningPrefix+'resume-tab';
  const generation = 'parabolas-darbnica.deletion-generation';
  const warning = document.getElementById('session-warning');
  const memory = new Map();
  let tab, ended = false, failed = false;
  let epoch, revoked = false;
  try { epoch = localStorage.getItem(generation); } catch { /* Retry only on request. */ }

  function removeLearning(storage) {
    // Deleting an entry can reorder Storage.key(i). Collect the names before removing any.
    const isLearningKey = key=>key.startsWith(learningPrefix);
    const keys = Object.keys(storage).filter(isLearningKey);
    for (const key of keys) storage.removeItem(key);
    if (Object.keys(storage).some(isLearningKey)) throw new Error('Learning data remains in storage');
  }
  function warn() {
    failed = true;
    warning.textContent = 'Neizdevās droši saglabāt darbu. Turpini šajā lapā. Pēc pārlādes izmaiņas var pazust.';
  }
  // A new document never resumes a personal profile automatically. Only this
  // tab's own reload can resume its working copies, including saved receipts.
  try {
    tab = window.sessionStorage;
    const resume = performance.getEntriesByType('navigation')[0]?.type === 'reload'
      && !document.wasDiscarded && tab.getItem(renewal)===('tab'+(epoch ?? ''));
    tab.removeItem(renewal);
    if (!resume) removeLearning(tab);
    const probe = learningPrefix+'probe';
    tab.setItem(probe,'1');
    tab.removeItem(probe);
  } catch { warn(); }

  function end() {
    ended = true;
    try { if (tab) removeLearning(tab); }
    catch { warn(); }
    document.querySelector('main').inert = true;
    location.reload();
  }
  window.addEventListener('pagehide',event=>{
    if (ended || revoked || !tab || event.persisted) return;
    try { tab.setItem(renewal,'tab'+(epoch ?? '')); }
    catch { warn(); }
  });
  window.addEventListener('pageshow',event=>{ if (event.persisted) end(); });

  // The generation token contains no history. A deletion in another tab
  // invalidates pending writes and the old tab's saved receipts.
  window.addEventListener('storage',event=>{
    if (event.key!==generation && event.key!==null) return;
    revoked = true;
    try { if (tab) removeLearning(tab); } catch { warn(); }
    memory.clear();
    notebook.open = false;
    workList.replaceChildren();
    refreshSave();
  });
  function browserStorage() {
    const store = window.localStorage;
    const now = store.getItem(generation);
    if (epoch===undefined) epoch = now;
    if (ended || revoked || epoch!==now) {
      revoked = true;
      throw new Error('stale lesson');
    }
    return store;
  }
  function entryKeys(store) {
    return Object.keys(store).filter(k=>k.startsWith(learningPrefix) &&
      /^[a-f0-9]{32}$/.test(k.slice(learningPrefix.length)));
  }
  // One atomic key contains the answer, grade and only its own evidence.
  // Never update a previous attempt or the legacy device active pointer.
  function writeAttempt(id,snapshot) {
    const store = browserStorage();
    const key = learningPrefix+id;
    const previous = store.getItem(key);
    // After a refusal use the time of the successful retry. If the first write
    // landed, its original timestamp must still match during verification.
    if (previous===null) snapshot.time = Date.now();
    const text = JSON.stringify(snapshot);
    if (previous!==null && previous!==text) throw new Error('different version');
    if (previous===null) {
      if (entryKeys(store).length>=recordLimit) throw new RangeError('notebook full');
      store.setItem(key,text);
    }
    if (browserStorage().getItem(key)!==text || !entryKeys(store).includes(key)) {
      throw new Error('unverified write');
    }
  }
  function browserRecords() {
    const store = browserStorage();
    const items = new Map();
    for (const key of entryKeys(store)) {
      const row = readRecord(store.getItem(key));
      if (!row) continue;
      if (row.kind==='saved') row.savedMode ??= 'practice';
      items.set(key.slice(learningPrefix.length),row);
    }
    return items;
  }
  function erase() {
    if (ended || !tab) throw new Error('Storage unavailable');
    const store = window.localStorage;
    epoch = makeId();
    store.setItem(generation,epoch);
    if (store.getItem(generation)!==epoch) throw new Error('Unverified deletion');
    removeLearning(store);
    removeLearning(tab);
    memory.clear();
    failed = revoked = false;
    warning.textContent = '';
  }
  return {
    end, erase, warn, browserRecords, writeAttempt,
    get revoked() { return revoked; },
    legacySet() { return parseStored(browserStorage().getItem(activeKey),2048); },
    legacyHistory() { return browserStorage().getItem(learningPrefix+'progress.v1'); },
    get length() { return tab?.length ?? 0; },
    key(i) { return tab?.key(i); },
    getItem(key) {
      try {
        if (ended) return null;
        if (failed && memory.has(key)) return memory.get(key);
        const value = tab?.getItem(key) ?? null;
        if (value !== null && !key.startsWith(learningPrefix+'basket.')) {
          const data = JSON.parse(value);
          if (!data || typeof data!=='object' || Array.isArray(data)) throw new Error('Unusable learning record');
        }
        return value;
      } catch { warn(); return memory.get(key) ?? null; }
    },
    setItem(key,value) {
      try {
        if (ended || revoked) return;
        memory.set(key,value);
        if (failed || !tab) throw new Error('Memory only');
        tab.setItem(key,value);
      } catch (error) { warn(); throw error; }
    },
    removeItem(key) {
      if (ended) return;
      memory.delete(key);
      if (!failed) tab?.removeItem(key);
    },
  };
})();

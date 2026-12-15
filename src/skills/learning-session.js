// All learning data goes through this boundary. Appearance and analytics preferences
// deliberately use their own keys. A fresh navigation never opens device history.
const learningPrefix = 'parabolas-darbnica.learning.v1.';
const learningStore = (() => {
  const renewal = learningPrefix+'resume-tab';
  const generation = 'parabolas-darbnica.deletion-generation';
  const warning = document.getElementById('session-warning');
  const controls = document.getElementById('session-options');
  const personal = document.getElementById('session-device');
  const temporary = document.getElementById('session-tab');
  const memory = new Map();
  let tab, store, epoch, device = false, ended = false, failed = false;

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
  try {
    tab = window.sessionStorage;
    // A duplicated or restored tab can inherit sessionStorage. Only a reload
    // handed off by this document may resume. Consume that handoff immediately.
    const resume = performance.getEntriesByType('navigation')[0]?.type === 'reload'
      && !document.wasDiscarded && tab.getItem(renewal);
    tab.removeItem(renewal);
    if (resume !== 'tab') removeLearning(tab);
    device = resume === 'device';
    store = device ? window.localStorage : tab;
    if (device) epoch = store.getItem(generation);
    const probe = learningPrefix+'probe';
    store.setItem(probe,'1');
    store.removeItem(probe);
  } catch { warn(); }

  function end(next) {
    ended = true;
    try {
      if (tab) {
        removeLearning(tab);
        if (next === 'device') tab.setItem(renewal,'device');
      }
    } catch { warn(); }
    // A fresh document discards all pending timers, charts, answers and private DOM.
    document.querySelector('main').inert = true;
    location.reload();
  }
  function current() {
    if (ended) return false;
    if (device && store && store.getItem(generation)!==epoch) {
      end();
      return false;
    }
    return true;
  }
  personal.checked = device;
  temporary.checked = !device;
  controls.addEventListener('change',()=>{
    if (device === personal.checked) return;
    if (!device && (!tab || failed)) {
      temporary.checked = true;
      warn();
      return;
    }
    const hasTemporaryWork = [...records.values()].some(started) ||
      [...memory.keys()].some(key=>key!==learningPrefix+'active' && !/[a-f0-9]{32}$/.test(key));
    if (!device && hasTemporaryWork && !confirm('Atvērt ierīcē saglabāto darbu? Šīs nodarbības pagaidu darbs tiks dzēsts.')) {
      temporary.checked = true;
      return;
    }
    end(device ? 'tab' : 'device');
  });
  document.getElementById('session-end').addEventListener('click',()=>end());
  if (device) {
    document.getElementById('session-info').textContent =
      'Atbildes, piezīmes, uzdevumi un progress glabājas šajā pārlūkā. Arī citi lietotāji varēs tos atvērt. Beidzot nodarbību, ierīcē saglabātais darbs paliks.';
  }
  const clear = document.getElementById('clear-work');
  if (!device) clear.textContent = 'Dzēst šīs nodarbības mācību datus';
  window.addEventListener('pagehide',event=>{
    if (ended || !tab || event.persisted) return;
    try {
      if (current()) tab.setItem(renewal,device?'device':'tab');
    } catch { warn(); }
  });
  window.addEventListener('pageshow',event=>{
    if (event.persisted) end();
  });
  window.addEventListener('storage',event=>{
    if (device && (event.key===generation || event.key===null)) end();
  });

  return {
    device, warn,
    get length() { return store?.length ?? 0; },
    key(i) { return store?.key(i); },
    getItem(key) {
      try {
        if (!current()) return null;
        if (failed && memory.has(key)) return memory.get(key);
        const value = store?.getItem(key) ?? null;
        if (value !== null && !key.startsWith(learningPrefix+'basket.')) {
          const data = JSON.parse(value);
          if (!data || typeof data!=='object' || Array.isArray(data)) throw new Error('Unusable learning record');
        }
        return value;
      } catch { warn(); return memory.get(key) ?? null; }
    },
    setItem(key,value) {
      try {
        if (!current()) return;
        memory.set(key,value);
        if (failed || !store) throw new Error('Memory only');
        store.setItem(key,value);
      } catch (error) { warn(); throw error; }
    },
    removeItem(key) {
      if (!current()) return;
      memory.delete(key);
      if (!failed) store?.removeItem(key);
    },
    erase() {
      if (!current() || !store) throw new Error('Storage unavailable');
      memory.clear();
      if (device) {
        const token = makeId();
        store.setItem(generation,token);
        epoch = token;
      }
      removeLearning(store);
      failed = false;
      warning.textContent = '';
    }
  };
})();

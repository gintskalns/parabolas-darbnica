// Store only the mathematics, verdict codes and chronology needed for replay.
// The notebook links to the problem, not the other way round.
function pilotIdentity(work) {
  let skill, variant;
  if (work.tile) {
    skill = 'rational.tile';
    variant = storyData(work).slice(0,2).join('/');
  } else if (work.running==='week') {
    skill = 'running.week';
    variant = String(trainingWeek(work.weekVariant).id);
  } else if (work.coefficients) {
    skill = 'quadratic.discriminant';
    variant = work.coefficients.map(value=>{
      const {n,e} = parseDecimal(String(value));
      return n+'e'+e;
    }).join('/');
  } else return null;
  const rating = skillsById.get(skill).difficulty;
  const level = work.coefficients ? (work.own ? 'own' : work.rootLevel ?? rootsSeries.level) : 'fixed';
  return {skill,variant,level,rating,version:1};
}

function progressDay(date=new Date()) {
  return [date.getFullYear(),date.getMonth()+1,date.getDate()].map(n=>String(n).padStart(2,'0')).join('-');
}

function problemRef({skill,level,version,variant}) {
  return [skill,level,version,variant].join(':');
}

function newEvidence() { return {order:0,events:[],reviews:[]}; }

// Keep the first evidence for each step, the first success, distinct help,
// and the latest pending check. Repeated clicks cannot grow a problem forever.
function addEvidence(state, batch, today) {
  for (const event of batch) state.events.push({...event,order:++state.order});
  const result = learningProgress(state.events,{today,reviews:state.reviews});
  const rows = new Map(), pending = new Map(), keep = new Set();
  for (const group of result.groups) {
    for (const row of group.rows) rows.set(problemRef({...group,variant:row.variant}),row);
    const {skill,level,version,mode,review} = group;
    const saved = {skill,level,version,mode,through:state.order,anchor:review.anchor,
      lastReview:review.lastReview,waiting:review.status==='needsIndependent'};
    const index = state.reviews.findIndex(r=>r.skill===skill && r.level===level &&
      r.version===version && r.mode===mode);
    if (index<0) state.reviews.push(saved);
    else state.reviews[index] = saved;
  }
  const histories = new Map();
  for (const event of state.events) {
    const key = problemRef(event);
    if (!histories.has(key)) histories.set(key,[]);
    histories.get(key).push(event);
  }
  for (const [key,events] of histories) {
    const row = rows.get(key);
    if (!row) {
      // A variant with a valid check or reveal outside the window has expired.
      if (events.some(e=>e.kind==='reveal' || Object.values(e.steps??{}).some(v=>v==='correct'||v==='incorrect'))) continue;
      const {skill,level,version} = events[0];
      const bucket = [skill,level,version].join(':');
      if (!pending.has(bucket)) pending.set(bucket,[]);
      pending.get(bucket).push(key);
    }
    const seen = new Set();
    let last;
    for (const e of events) {
      const once = code=>{
        if (!seen.has(code)) keep.add(e);
        seen.add(code);
      };
      if (e.kind==='check') {
        last = e;
        for (const [name,value] of Object.entries(e.steps)) {
          if (value==='correct'||value==='incorrect') once([name,value,e.errors?.[name]].join(':'));
        }
        if (Object.values(e.steps).every(v=>v==='correct')) break;
      } else once(e.kind+':'+e.step);
    }
    if (last) keep.add(last);
  }
  for (const keys of pending.values()) {
    for (const key of keys.slice(0,-30)) for (const event of histories.get(key)) keep.delete(event);
  }
  state.events = state.events.filter(e=>keep.has(e));
  return result.groups;
}

function bindEvidence() {
  const key = learningPrefix+'progress.v1';
  let state = newEvidence(), revision = 0;
  function read() {
    const raw = learningStore.getItem(key);
    if (raw===null) return newEvidence();
    const saved = JSON.parse(raw);
    if (!Number.isSafeInteger(saved?.order) || saved.order<0 || !Array.isArray(saved.events) ||
        !Array.isArray(saved.reviews)) throw new Error('Invalid learning history');
    return saved;
  }
  function record(identity, entries) {
    if (!identity || !entries.length) return;
    const day = progressDay(), at = revision;
    const batch = entries.map(entry=>({...identity,mode:practiceMode,day,id:makeId(),...entry}));
    function commit() {
      if (revision!==at) return;
      try {
        const saved = read();
        if (saved.order>=state.order) state = saved;
        // Inspecting a completed example cannot change even its stored clock.
        if (entries.every(e=>e.kind!=='check') && state.events.some(e=>
          e.kind==='check' && problemRef(e)===problemRef(identity) &&
          Object.values(e.steps).every(v=>v==='correct'))) return;
        addEvidence(state,batch,day);
      } catch {
        learningStore.warn();
        state = newEvidence();
        addEvidence(state,batch,day);
      }
      try { learningStore.setItem(key,JSON.stringify(state)); }
      catch { /* The same evidence remains in memory. */ }
    }
    // Working evidence is private to this lesson. Saving a version copies
    // the selected variant's events without grading or recording a new check.
    commit();
  }
  function forWork(work) {
    const identity = pilotIdentity(work);
    if (!identity || work.progressRef==='legacy') return [];
    const ref = problemRef(identity);
    try {
      const saved = read();
      if (saved.order>=state.order) state = saved;
    } catch { learningStore.warn(); }
    return state.events.filter(event=>problemRef(event)===ref);
  }
  // Only replay a complete history belonging to this variant. Never fill
  // gaps in a snapshot with other attempts from the same browser profile.
  function savedHistory(id,work) {
    const identity = pilotIdentity(work);
    if (!identity || work.progressRef!==problemRef(identity)) return [];
    let events = work.stepHistory;
    if (events===undefined && learningStore.legacySet()?.id===id) {
      // The original device format linked its active record to a separate journal.
      const old = JSON.parse(learningStore.legacyHistory());
      events = old?.events?.filter(e=>e && problemRef(e)===work.progressRef);
    }
    if (!Array.isArray(events) || !events.length) return [];
    const steps = work.tile ? ['side'] : work.running ? ['km','climb','lapKm','lapClimb'] : ['D','count'];
    const ids = new Set(), fields = new Set([...Object.keys(identity),'id','order','mode','day','kind','step','steps','errors']);
    const today = progressDay();
    let last = 0;
    for (const e of events) {
      if (!e || !Object.keys(identity).every(k=>e[k]===identity[k]) || Object.keys(e).some(k=>!fields.has(k)) ||
          typeof e.id!=='string' || !/^[a-f0-9]{32}$/.test(e.id) || ids.has(e.id) ||
          !Number.isSafeInteger(e.order) || e.order<=last ||
          !['practice','answer'].includes(e.mode) || !['check','feedback','hint','sheet','example','reveal'].includes(e.kind) ||
          (e.step!==undefined && !steps.includes(e.step)) ||
          typeof e.day!=='string' || !/^\d{4}-\d\d-\d\d$/.test(e.day) || e.day>today ||
          new Date(e.day+'T00:00:00Z').toISOString().slice(0,10)!==e.day) return [];
      if (e.kind!=='check' && (e.steps!==undefined || e.errors!==undefined)) return [];
      if (e.kind==='check' && (!e.steps || Object.keys(e.steps).length!==steps.length ||
          !steps.every(k=>['correct','incorrect','empty','invalid'].includes(e.steps[k])))) return [];
      if (e.errors!==undefined && (!e.errors || typeof e.errors!=='object' || Array.isArray(e.errors) ||
          !Object.entries(e.errors).every(([k,v])=>steps.includes(k) && typeof v==='string' && /^[a-zA-Z0-9-]+$/.test(v)))) return [];
      last = e.order;
      ids.add(e.id);
    }
    return events;
  }
  const empty = journal=>journal.order===0 && !journal.events.length && !journal.reviews.length;
  // Both the notice and the action use this gate. A failed read can look
  // like null, so check storage health again after reading the journal.
  function plan(id,work) {
    try {
      const events = savedHistory(id,work);
      const current = read();
      if (!empty(state) || !empty(current)) return {events,reason:'started'};
      if (!learningStore.available || !learningStore.current ||
          Object.keys(current).some(k=>!['order','events','reviews'].includes(k))) return {events,reason:'unknown'};
      return {events,reason:events.length?'restore':'missing'};
    } catch { return {events:[],reason:'unknown'}; }
  }
  function restore(id,work,offer) {
    if (offer?.reason!=='restore') return;
    const now = plan(id,work);
    if (now.reason!=='restore' || JSON.stringify(now.events)!==JSON.stringify(offer.events) ||
        !learningStore.stillListed(id,work)) return;
    try {
      const restored = newEvidence();
      addEvidence(restored,now.events,progressDay());
      state = restored;
      learningStore.setItem(key,JSON.stringify(state));
    } catch { learningStore.warn(); }
  }
  function check(result, hints=[]) {
    const identity = pilotIdentity(activeWork());
    const entries = [{kind:'check',steps:result.steps,errors:result.errors}];
    for (const step of hints) entries.push({kind:'hint',step});
    record(identity,entries);
    return problemRef(identity);
  }
  return {
    check, forWork, plan, restore,
    help(kind,work=activeWork(),step) { record(pilotIdentity(work),[{kind,step}]); },
    reset() { revision++; state = newEvidence(); }
  };
}
const evidence = bindEvidence();

function recordRootReference(work) {
  if (!practiceHint.getClientRects().length) return;
  evidence.help('sheet',work);
  const worked = document.getElementById('root-worked-example');
  if (worked.childElementCount && worked.getClientRects().length) evidence.help('example',work);
}

// A details toggle event can arrive after a fast submit. Observe the actual
// change to open before the next user interaction, including keyboard actions.
// Cancelled requests and hidden panels cannot contribute evidence.
function recordDisclosure(section) {
  if (!section.open || !section.isConnected || !section.getClientRects().length) return;
  const work = activeWork();
  if (work.tile && !section.closest('#tile-practice')) return;
  if (work.running==='week' && !section.closest('#run-week')) return;
  if (work.coefficients && !section.closest('#discriminant-practice,#practice-hint,#practice-solution,#practice-view .lesson-guide')) return;
  if (section===practiceHint) return recordRootReference(work);
  const kind = section===practiceSolution ? 'reveal' : section.dataset.evidence;
  if (kind) evidence.help(kind);
}
new MutationObserver(changes=>{
  for (const section of new Set(changes.map(change=>change.target))) recordDisclosure(section);
}).observe(practiceView,{subtree:true,attributes:true,attributeFilter:['open']});

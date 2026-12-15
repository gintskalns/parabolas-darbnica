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
    try { state = read(); } catch { learningStore.warn(); }
    return state.events.filter(event=>problemRef(event)===ref);
  }
  function restore(work) {
    const identity = pilotIdentity(work);
    if (!identity || work.progressRef==='legacy') return;
    try {
      const events = work.stepHistory ?? JSON.parse(learningStore.legacyHistory())?.events;
      if (!Array.isArray(events)) return;
      const current = read(), known = new Set(current.events.map(e=>e.id));
      const extra = events.filter(e=>e && typeof e.id==='string' && !known.has(e.id) &&
        problemRef(e)===problemRef(identity));
      if (!extra.length) return;
      addEvidence(current,extra,progressDay());
      state = current;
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
    check, forWork, restore,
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

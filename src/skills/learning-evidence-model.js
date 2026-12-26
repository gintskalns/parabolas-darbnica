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

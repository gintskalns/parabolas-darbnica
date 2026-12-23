// The grader owns correctness. These codes only guide the next draw, never the grade.
function adaptiveOutcome(key,row,result,answer) {
  if (result.status==='correct') return 'correct';
  if (result.status!=='incorrect') return null;
  if (key==='hill') {
    // assessRun reports the first error. Field 6 can fail after a correct Δh.
    if (result.wrong===5) return 'correct';
    return result.wrong===4 ? 'incorrect' : null;
  }
  const [a,b] = row;
  const alternative = key==='printer' ? a-b : tripGroups(row)[1]-1;
  return practiceNumberEquals(parsePracticeNumber(answer),parseDecimal(String(alternative)))
    ? 'alternative' : 'incorrect';
}

function adaptiveRank(key,row,outcome,opening,hillResults) {
  if (key==='printer') {
    const [a,T] = row, x = printerTime(row);
    const simple = (a,x)=>2*x===a || x===a || x===2*a;
    return candidate=>{
      const [b,t] = candidate, y = printerTime(candidate);
      if (a*t===b*T || x===y) return 0;
      if (outcome==='correct' && simple(a,x) && !simple(b,y)) return 2;
      if (outcome==='alternative' && b<=2*t) return 2;
      return 1;
    };
  }
  if (key==='trip') {
    const kind = ([bus,ticket,,cap])=>{
      const d = cap-ticket, r = bus%d;
      return r===0 ? 'exact' : 2*r<d ? 'small' : 'large';
    };
    const previous = kind(row), count = tripGroups(row)[1];
    const target = outcome==='correct' ? (previous==='small'?'exact':'small') :
      outcome==='alternative' && previous==='small' ? 'large' : null;
    return candidate=>{
      const next = kind(candidate);
      if (next===previous || tripGroups(candidate)[1]===count) return 0;
      const differentGap = candidate[3]-candidate[2]!==row[3]-row[2];
      return 1 + (next===target ? 2 : 0) + Number(differentGap);
    };
  }
  const net = hillResults(row)[4];
  return candidate=>{
    const change = hillResults(candidate)[4];
    if (!net) return opening && change<0 ? 2 : Number(change!==0);
    if (net*change>=0) return 0;
    return Math.abs(change)!==Math.abs(net) ? 2 : 1;
  };
}

function newAdaptiveSession(key,row) {
  return {current:JSON.stringify(row),history:[],offered:false,step:'fresh',latest:null,
    phase:key==='hill' && row[0]===2 && row[1]===20 ? 'opening' : 'ordinary'};
}

function validAdaptiveSession(state,pool) {
  const valid = id=>pool.some(row=>JSON.stringify(row)===id);
  if (!state || !valid(state.current) || typeof state.offered!=='boolean' ||
      !['fresh','blocked','counted'].includes(state.step) ||
      !['ordinary','opening','lower','followup'].includes(state.phase) ||
      ![null,'correct','incorrect','alternative'].includes(state.latest) ||
      !Array.isArray(state.history) || state.history.length>4 ||
      !state.history.every(item=>item && valid(item.id) && typeof item.correct==='boolean') ||
      new Set(state.history.map(item=>item.id)).size!==state.history.length) return false;
  return state.step==='counted' ? state.history.at(-1)?.id===state.current : state.latest===null;
}

function observeAdaptiveStep(state,outcome) {
  state.latest = state.step==='blocked' ? null : outcome;
  if (!outcome || state.step!=='fresh') return false;
  if (state.history.some(item=>item.id===state.current)) {
    state.step = 'blocked';
    state.latest = null;
    return false;
  }
  state.step = 'counted';
  const correct = outcome==='correct';
  state.history = [...state.history.slice(-3),{id:state.current,correct}];
  if (state.offered || correct || state.history.length<4 || state.history.filter(item=>!item.correct).length<3) return false;
  state.offered = true;
  return true;
}

function nextAdaptiveRow(stream,key,state,enabled,random=Math.random) {
  const row = stream.current();
  const paired = enabled && state.step==='counted' && state.latest && state.phase!=='followup' &&
    state.current===JSON.stringify(row);
  const opening = state.phase==='opening';
  const result = stream.next(random,paired ? adaptiveRank(key,row,state.latest,opening,hillResults) : undefined);
  // One follow-up, except for the initial symmetric, lower, higher hill sequence.
  state.phase = !paired ? 'ordinary' : opening && key==='hill' && hillResults(result)[4]<0 ? 'lower' : 'followup';
  state.current = JSON.stringify(result);
  state.step = 'fresh';
  state.latest = null;
  return result;
}

function firstPracticeStep(key,row) {
  const [a,b,,cap] = row;
  if (key==='printer') return 'Abi kopā stundā paveic 1/'+b+' darba. Pirmais viens pats stundā paveic 1/'+a+' darba. Cik lielu darba daļu stundā paveic otrais?';
  if (key==='trip') return 'No '+cap+' € par biļeti jāsamaksā '+b+' €. Cik no katra skolēna maksājuma paliek autobusam?';
  const finish = 300+hillResults(row)[4];
  return 'Finišs ir '+exampleNumber(finish)+' m augstumā, starts ir 300 m augstumā. No finiša augstuma atņem starta augstumu. Vai iegūsi pozitīvu skaitli, negatīvu skaitli vai nulli?';
}

// Separate from saved attempts and the long-term progress pilots. Only the current
// lesson tab sees these four first verdicts and the one-use offer latch.
function bindAdaptivePractice(key,panel,feedback) {
  const name = learningPrefix+'adaptive.v1.'+key;
  const pool = storyPools[key];
  let offer;
  function dismiss() {
    offer?.remove();
    offer = null;
  }
  function load(stream) {
    const raw = learningStore.getItem(name);
    if (!learningStore.available) return null;
    if (raw===null) return newAdaptiveSession(key,stream.current());
    const state = parseStored(raw,2048);
    return validAdaptiveSession(state,pool) && state.current===JSON.stringify(stream.current()) ? state : null;
  }
  function save(state) {
    try { learningStore.setItem(name,JSON.stringify(state)); }
    catch { learningStore.warn(); return false; }
    return true;
  }
  function current(work,state) {
    return state && work.kind==='draft' && !work.savedTime && !work.savedMode &&
      storyKey(work)===key && JSON.stringify(storyData(work))===state.current;
  }
  function show(row) {
    offer = document.createElement('div');
    offer.className = 'step-offer';
    offer.id = key+'-offer';
    const prompt = document.createElement('strong');
    prompt.textContent = 'Pamēģinām pa vienam solim?';
    const first = document.createElement('button'), skip = document.createElement('button');
    for (const button of [first,skip]) {
      button.type = 'button';
      button.className = 'work-button';
    }
    first.textContent = 'Rādīt pirmo soli';
    skip.textContent = 'Turpināt patstāvīgi';
    const field = key==='hill' ? panel.querySelectorAll('[data-answer]')[4] :
      panel.querySelector(key==='trip'?'#trip-limit':'#printer-hours');
    skip.addEventListener('click',()=>{ dismiss(); field.focus({preventScroll:true}); });
    first.addEventListener('click',()=>{
      const step = document.createElement('p');
      step.textContent = firstPracticeStep(key,row);
      step.tabIndex = -1;
      offer.replaceChildren(step);
      step.focus({preventScroll:true});
    });
    offer.append(prompt,first,skip);
    offer.setAttribute('aria-live','polite');
    feedback.after(offer);
  }
  function checked(work,result,answer) {
    dismiss();
    const state = load(lessonStream(key,pool));
    if (!current(work,state)) return;
    const outcome = adaptiveOutcome(key,storyData(work),result,answer);
    if (practiceMode!=='practice') {
      if (outcome) state.step = 'blocked';
      state.latest = null;
      save(state);
      return;
    }
    const invite = observeAdaptiveStep(state,outcome);
    if (save(state) && invite) show(storyData(work));
  }
  function edit() {
    dismiss();
    const state = load(lessonStream(key,pool));
    if (!current(activeWork(),state) || !state.latest) return;
    state.latest = null;
    save(state);
  }
  function helped(revealed=false) {
    const state = load(lessonStream(key,pool));
    if (practiceMode!=='practice' || !current(activeWork(),state)) return;
    if (revealed || state.step==='fresh') {
      state.step = 'blocked';
      state.latest = null;
      save(state);
      dismiss();
    }
  }
  function next() {
    dismiss();
    const stream = lessonStream(key,pool);
    const state = load(stream);
    if (!state) return stream.next();
    const enabled = practiceMode==='practice' && current(activeWork(),state);
    const row = nextAdaptiveRow(stream,key,state,enabled);
    save(state);
    return row;
  }

  // Only actual disclosures count. Opening a graph, moving its point or cancelling
  // a confirmation never submits an answer. The trip's first question is separate.
  const relevant = key==='trip' ? '#trip-limit-help, #trip-limit-help details, #trip-zoom, #trip-help > details[data-solution]:not(#trip-preview)' :
    '#'+key+'-hint, #'+key+'-hint details, #'+key+'-help [data-evidence], #printer-graph-formula';
  new MutationObserver(changes=>{
    for (const {target} of changes) {
      if (target.open && target.isConnected && target.matches(relevant) && target.getClientRects().length)
        helped(target.hasAttribute('data-solution') || target.id==='trip-zoom');
    }
  }).observe(panel,{subtree:true,attributes:true,attributeFilter:['open']});
  return {checked,edit,dismiss,helped,next};
}

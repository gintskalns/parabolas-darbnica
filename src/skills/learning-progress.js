/**
 * Calculate progress from synthetic or evaluator-supplied evidence. No persistence.
 *
 * Example: learningProgress([{id:'c1', skill:'rational.tile', level:4, mode:'practice',
 *   version:1, variant:'6x6/144', day:'2026-12-13', order:1, kind:'check',
 *   steps:{side:'correct'}}], {today:'2026-12-14'}).
 *
 * variant is a canonical key made from mathematical givens, independent of slot,
 * formatting and save ID. version identifies compatible problems and grading rules.
 * Each check ID identifies one submission. Supply ALL required steps as correct,
 * incorrect, empty or invalid. Optional errors maps step names to known error codes.
 * Other kinds: feedback (generic), hint, sheet, example, reveal, legacy.
 * Only emit help actually shown. Optional step scopes a hint to one part.
 * Use opaque IDs and codes, never answers, notes or personal data.
 *
 * Returns the last 30 distinct variants per skill/level/version, split by
 * first-attempt mode. Null rate/trend/action means insufficient evidence.
 * Supply history from the review anchor onward to preserve older deadlines.
 * offers may supply {skill,level,version,mode,hasNew,higherLevel} per group.
 * Days are local YYYY-MM-DD strings. order breaks ties within a day.
 */
function learningProgress(events, {
  today, intervals = [1, 7, 30], repeatThreshold = 2, advanceThreshold = 4, offers = [], reviews = []
} = {}) {
  // Treat calendar dates as labels. Midnight UTC arithmetic avoids DST offsets.
  const dayMs = 86400000;
  function dayNumber(day) {
    if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
    const time = Date.parse(day + 'T00:00:00Z');
    return Number.isFinite(time) && new Date(time).toISOString().slice(0,10) === day
      ? time / dayMs : null;
  }
  const now = dayNumber(today);
  const threshold = n => Number.isInteger(n) && n >= 1 && n <= 5;
  if (now === null || !intervals.length || !intervals.every((n,i) =>
    Number.isSafeInteger(n) && n > (intervals[i-1] ?? 0)) ||
    !threshold(repeatThreshold) || !threshold(advanceThreshold)) {
    throw new RangeError('Invalid progress date, review intervals or thresholds');
  }

  const key = (...parts) => JSON.stringify(parts);
  const groupKey = e => key(e.skill,e.level,e.version,e.mode);
  const compare = (a,b) => a < b ? -1 : a > b ? 1 : 0;
  const byTime = (a,b) => compare(a.day ?? '',b.day ?? '') ||
    (a.order ?? 0)-(b.order ?? 0) || compare(a.id,b.id);
  const types = ['check','feedback','hint','sheet','example','reveal','legacy'];
  const codes = ['correct','incorrect','empty','invalid'];
  const seen = new Map(), problems = new Map();
  // Group before sorting so missing order only affects the problem in question.
  for (const e of events) {
    if (!types.includes(e.kind)) continue; // e.g. print, navigation or save
    if (![e.id,e.skill,e.mode,e.variant].every(x => typeof x === 'string' && x.length) ||
        ![e.level,e.version].every(x => Number.isSafeInteger(x) || typeof x === 'string' && x.length)) {
      throw new TypeError('Missing progress identity');
    }
    const fields = Object.keys(e.steps ?? {}).sort();
    if (e.kind === 'check' && (!fields.length || fields.some(k => !codes.includes(e.steps[k])))) {
      throw new TypeError('Invalid step verdict for ' + e.id);
    }
    const day = dayNumber(e.day);
    if (day !== null && day > now) continue;
    const problemKey = key(e.skill,e.level,e.version,e.variant);
    if (!problems.has(problemKey)) problems.set(problemKey, {events:[], unknown:false});
    const problem = problems.get(problemKey);
    const signature = key(problemKey,e.mode,e.day,e.order,e.kind,e.step,
      fields.map(k => [k,e.steps[k],e.errors?.[k]]));
    const prior = seen.get(e.id);
    if (prior?.signature === signature) continue;
    if (prior) prior.problem.unknown = problem.unknown = true;
    seen.set(e.id,{signature,problem});
    if (e.kind === 'legacy' || day === null || !Number.isSafeInteger(e.order)) problem.unknown = true;
    problem.events.push(e);
  }

  function observation(first) {
    return {
      variant:first.variant, firstDay:null, completedDay:null, revealedDay:null,
      outcome:'pending', reason:null, steps:Object.create(null), help:[], errors:[],
      eligible:false, independent:false
    };
  }
  function assess(history, first, unknown) {
    const row = observation(first);
    if (unknown) {
      row.outcome = 'unknown';
      row.reason = 'unknown-order';
      row.independent = null;
      return {first,last:first,row};
    }
    // Only meaningful activity up to disclosure or success can change priority.
    let last = first;
    const help = [];
    let wrong = false;
    for (const e of history) {
      if (e.kind === 'feedback') continue;
      if (!row.revealedDay && (e.kind === 'reveal' || validCheck(e))) last = e;
      if (e.kind !== 'check') {
        if (e.kind === 'reveal') row.revealedDay ??= e.day;
        help.push({kind:e.kind, step:e.step});
        if (!row.help.includes(e.kind)) row.help.push(e.kind);
        continue;
      }
      for (const [name,verdict] of Object.entries(e.steps)) {
        if (verdict === 'empty' || verdict === 'invalid') continue;
        row.firstDay ??= e.day;
        const step = row.steps[name] ??= {first:verdict, firstDay:e.day, firstId:e.id,
          final:verdict, corrected:false, outcome:'pending', error:null};
        step.final = verdict;
        if (verdict === 'incorrect') {
          wrong = true;
          const code = e.errors?.[name];
          if (typeof code === 'string' && code && code !== 'unknown') {
            step.error ??= code;
            if (!row.errors.some(x => x.step === name && x.code === code)) row.errors.push({step:name,code});
          }
          continue;
        }
        // A later hint for another step cannot downgrade an already solved step.
        if (step.outcome === 'pending') {
          const aided = help.filter(h => !h.step || h.step === name);
          step.corrected = step.first === 'incorrect';
          step.outcome = aided.some(h => h.kind === 'reveal') ? 'revealed'
            : aided.length ? 'supported' : step.corrected ? 'selfCorrected' : 'immediate';
        }
      }
      if (Object.values(e.steps).every(v => v === 'correct')) {
        row.completedDay = e.day;
        break; // Lock the first success, including its help history.
      }
    }
    if (!row.firstDay && !row.revealedDay) return null;
    row.eligible = first.kind === 'check';
    if (row.revealedDay) {
      row.outcome = row.eligible ? 'revealed' : 'viewedOnly';
      row.reason = 'solution-before-success';
    } else if (!row.completedDay) {
      row.reason = wrong ? 'unresolved-error' : 'unfinished-step';
    } else if (row.help.length) {
      row.outcome = 'supported';
      row.reason = row.help[0];
    } else {
      row.independent = true;
      row.outcome = wrong ? 'selfCorrected' : 'immediate';
      row.reason = wrong ? 'unaided-correction' : 'first-valid';
    }
    return {first,last,row};
  }

  function validCheck(e) {
    return e.kind === 'check' && Object.values(e.steps).some(v => v === 'correct' || v === 'incorrect');
  }

  // One mathematical variant cannot become fresh by switching mode. Attribute it
  // to the first valid check (or earlier reveal), keeping all its prior help.
  const windows = new Map(), groups = new Map();
  for (const problem of problems.values()) {
    const history = problem.events.sort(byTime);
    const ambiguous = problem.unknown || history.some((e,i) => i &&
      e.day === history[i-1].day && e.order === history[i-1].order);
    const first = history.find(e => e.kind === 'reveal' || validCheck(e)) ?? history[0];
    const item = assess(history,first,ambiguous);
    if (!item) continue;
    const {skill,level,version,mode} = first;
    const windowKey = key(skill,level,version);
    const id = groupKey(first);
    if (!windows.has(windowKey)) windows.set(windowKey,[]);
    if (!groups.has(id)) groups.set(id,{skill,level,version,mode,items:[]});
    windows.get(windowKey).push(item);
    groups.get(id).items.push(item);
  }

  // Retention uses the first attempt, never the last edit or a second save.
  const retained = new Set();
  for (const items of windows.values()) {
    items.sort((a,b) => byTime(a.first,b.first));
    for (const item of items.slice(-30)) retained.add(item);
  }

  function reviewSchedule(items, group) {
    // A compact checkpoint covers decisions already processed, including those
    // whose first attempt has since left the 30-variant window.
    const saved = reviews.find(r=>groupKey(r)===groupKey(group));
    let {anchor=null,lastReview=null,waiting=false,through=0} = saved ?? {};
    const deadlines = () => intervals.map(n =>
      new Date((dayNumber(anchor)+n)*dayMs).toISOString().slice(0,10));
    let targets = anchor ? deadlines() : [];
    const decisions = items.filter(({row,last}) => (row.completedDay || row.revealedDay) &&
      (!saved || last.order>through))
      .sort((a,b) => byTime(a.last,b.last));
    for (const {last,row} of decisions) {
      const day = last.day;
      const due = targets.some(d => d <= day && (!lastReview || d > lastReview));
      if (!anchor && row.independent) {
        anchor = day;
        waiting = false;
        targets = deadlines();
      } else if (due && row.independent) {
        lastReview = day;
      } else if (due) {
        // A supported review needs a fresh independent success on another variant.
        anchor = lastReview = null;
        targets = [];
        waiting = true;
      }
    }
    const outstanding = targets.filter(d => !lastReview || d > lastReview);
    const due = outstanding.filter(d => d <= today).at(-1) ?? null;
    const status = waiting ? 'needsIndependent' : !anchor ? 'unverified' :
      due ? 'due' : outstanding.length ? 'scheduled' : 'reviewed';
    return {anchor,targets,lastReview,due,status,
      next:outstanding.find(d => d > today) ?? null,
      elapsedDays:anchor ? now-dayNumber(anchor) : null};
  }

  function recurringError(recent) {
    const frequencies = new Map();
    for (const row of recent) {
      for (const error of row.errors) {
        const id = key(error.step,error.code);
        if (!frequencies.has(id)) frequencies.set(id,{...error,count:0});
        const frequency = frequencies.get(id);
        frequency.count++;
        frequency.variant = row.variant; // Most recent matching example, in case the pool is exhausted.
      }
    }
    return [...frequencies.values()].filter(e => e.count >= repeatThreshold)
      .sort((a,b) => b.count-a.count)[0] ?? null;
  }

  const countImmediate = rows => rows.filter(r => r.outcome === 'immediate').length;
  function compareFive(eligible) {
    if (eligible.length < 10) return null;
    const previous = countImmediate(eligible.slice(-10,-5));
    const current = countImmediate(eligible.slice(-5));
    return {previous,current,percentagePoints:20*(current-previous)};
  }

  const candidates = [];
  function suggest(group, items, recent, review, error) {
    const offer = offers.find(o => groupKey(o) === groupKey(group));
    const active = items.filter(item => item.row.outcome !== 'unknown').sort((a,b) =>
      byTime(a.last,b.last));
    const last = active.at(-1)?.row;
    const pending = active.filter(item => item.row.outcome === 'pending').at(-1);
    const {skill,level,version,mode} = group;
    const add = (rank,action,reason,detail = {}) => {
      if (offer?.hasNew === false && ['practiceStep','tryNew','review'].includes(action)) {
        action = 'repeatExample';
        detail = {variant:last.variant,...detail};
      }
      const activity = rank === 1 ? pending.last : active.at(-1).last;
      candidates.push({rank,activity,skill,level,version,mode,action,reason,...detail});
    };
    if (pending) {
      const {steps,reason,variant} = pending.row;
      const step = Object.keys(steps).find(k => steps[k].final === 'incorrect');
      add(1,'resume',reason,{variant,step:step ?? null});
    } else if (error) {
      add(2,'practiceStep','repeated-error',error);
    } else if (last && ['supported','revealed','viewedOnly'].includes(last.outcome)) {
      add(3,'tryNew',last.outcome,{variant:last.variant});
    } else if (last && review.due) {
      add(4,'review','due',{elapsedDays:review.elapsedDays});
    } else if (Number.isInteger(offer?.higherLevel) && offer.higherLevel > level && recent.length === 5 &&
        countImmediate(recent) >= advanceThreshold && review.lastReview) {
      add(5,'advance','confirmed-later',{higherLevel:offer.higherLevel});
    }
  }

  const summaries = [];
  for (const id of [...groups.keys()].sort()) {
    const group = groups.get(id);
    const items = group.items.sort((a,b) => byTime(a.first,b.first));
    const visible = items.filter(item => retained.has(item));
    const rows = visible.map(item => item.row);
    if (!rows.length) continue;
    const eligible = rows.filter(row => row.eligible);
    const recent = eligible.slice(-5);
    const error = recurringError(recent);
    // Keep an earlier anchor even when its observation has left the display window.
    const review = reviewSchedule(items,group);
    const counts = {immediate:0,selfCorrected:0,supported:0,revealed:0,viewedOnly:0,
      pending:0,unknown:0,completed:0,independent:0,eligible:eligible.length};
    for (const row of rows) {
      counts[row.outcome]++;
      if (row.completedDay) counts.completed++;
      if (row.independent) counts.independent++;
    }
    summaries.push({skill:group.skill,level:group.level,version:group.version,mode:group.mode,
      rows,counts,immediateRate:eligible.length ? counts.immediate/eligible.length : null,
      trend:compareFive(eligible),error,review});
    suggest(group,visible,recent,review,error);
  }
  const best = candidates.sort((a,b) => a.rank-b.rank || byTime(b.activity,a.activity))[0];
  if (!best) return {groups:summaries,recommendation:null};
  const {rank,activity,...recommendation} = best;
  return {groups:summaries,recommendation};
}

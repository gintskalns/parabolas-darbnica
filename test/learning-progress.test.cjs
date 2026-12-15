const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Load the actual browser source without DOM, storage or imports. Dates are explicit.
const code = fs.readFileSync(path.join(__dirname,'../src/skills/learning-progress.js'),'utf8');
const calculate = vm.runInNewContext(code + '\nlearningProgress');
const start = '2026-12-13';
const tile = {skill:'rational.tile',level:4,mode:'practice',version:1};
function run(events,options = {}) {
  return structuredClone(calculate(events,{today:start,...options}));
}
function group(events,options) {
  const {groups} = run(events,options);
  assert.equal(groups.length,1);
  return groups[0];
}

// Expectations are independent of the workshop graders. IDs identify submissions,
// while variant keys identify the given problem even after a save or a reload.
function event(variant,order,kind,fields = {}) {
  return {...tile,variant,day:start,order,id:variant+'-'+order,kind,...fields};
}
function check(variant,order,verdict,fields = {}) {
  return event(variant,order,'check',{steps:{side:verdict},...fields});
}
function correct(variant,order,fields) {
  return check(variant,order,'correct',fields);
}

test('A | D is correct immediately, the distinct count is corrected with or without help',()=>{
  const quadratic = {skill:'quadratic.discriminant',level:2};
  const key = '1,-4,4'; // D = 16 - 16 = 0, (x - 2)² has one distinct root.
  const first = event(key,1,'check',{...quadratic,steps:{D:'correct',count:'incorrect'},
    errors:{count:'two-for-zero'}});
  const fixed = event(key,3,'check',{...quadratic,steps:{D:'correct',count:'correct'}});
  for (const [kind,outcome] of [['hint','supported'],['feedback','selfCorrected']]) {
    const help = event(key,2,kind,{...quadratic,step:'count'});
    const {rows:[row],counts} = group([first,help,fixed]);
    assert.equal(row.outcome,outcome);
    assert.equal(row.steps.D.outcome,'immediate');
    assert.equal(row.steps.D.corrected,false);
    assert.equal(row.steps.count.first,'incorrect');
    assert.equal(row.steps.count.final,'correct');
    assert.equal(row.steps.count.error,'two-for-zero');
    assert.equal(row.steps.count.corrected,true);
    assert.equal(row.steps.count.outcome,outcome);
    assert.equal(counts.immediate,0);
    assert.equal(counts.eligible,1);
    assert.equal(counts.independent,Number(kind==='feedback'));
  }
});

test('A | a valid partial step survives missing or invalid fields',()=>{
  const key = '1,-4,4';
  const events = ['empty','invalid','correct'].map((count,i) =>
    event(key,i,'check',{skill:'quadratic.discriminant',level:2,steps:{D:'correct',count}}));
  const pending = group(events.slice(0,2)).rows[0];
  assert.equal(pending.steps.D.firstId,key+'-0');
  assert.equal(pending.steps.count,undefined);
  assert.equal(pending.outcome,'pending');
  assert.equal(pending.reason,'unfinished-step');
  assert.equal(group(events).counts.immediate,1);
});

test('B | 36/144 is 0.25 m², side 0.5 m after help. 16/100 gives 0.4 m immediately',()=>{
  const key = '6x6/144';
  const events = [
    check(key,1,'incorrect',{errors:{side:'area-in-side'}}),
    event(key,2,'hint'),correct(key,3),correct('4x4/100',4)
  ];
  const expected = run(events);
  const {counts,rows,immediateRate} = expected.groups[0];
  assert.equal(immediateRate,0.5);
  assert.deepEqual([counts.immediate,counts.supported,counts.completed,counts.independent],[1,1,2,1]);
  assert.equal(rows[0].steps.side.error,'area-in-side');
  assert.equal(rows[0].steps.side.corrected,true);
  assert.equal(rows[1].outcome,'immediate');
  const replay = [...events, ...events, ...['save','print','open','reload','reorder'].map(
    (kind,i)=>event(key,i+5,kind)), correct(key,10),event(key,11,'reveal')];
  assert.deepEqual(run(replay.reverse()),expected);
});

test('C | replacing A by B preserves 12 km and corrects only the 270 → 360 m climb',()=>{
  // Both laps cover 4 km. 2*60 + 150 = 270, while 60 + 2*150 = 360.
  const week = {skill:'running.week',level:5};
  const targets = {km:'correct',climb:'correct',lapKm:'correct'};
  const events = [
    event('week-0',1,'check',{...week,steps:{...targets,lapClimb:'incorrect'},
      errors:{lapClimb:'climb-short'}}),
    event('week-0',2,'hint',{...week,step:'lapClimb'}),
    event('week-0',3,'check',{...week,steps:{...targets,lapClimb:'correct'}})
  ];
  const {rows:[row],counts} = group(events);
  assert.equal(counts.supported,1);
  assert.equal(counts.eligible,1);
  assert.equal(row.steps.lapKm.outcome,'immediate');
  assert.deepEqual(Object.keys(row.steps).filter(k=>row.steps[k].corrected),['lapClimb']);
  assert.equal(row.steps.lapClimb.outcome,'supported');
});

test('D | disclosure after an error gives 4/10, disclosure first gives 4/9',()=>{
  const base = [];
  for (let i=0;i<9;i++) {
    const key = 'v'+i;
    if (i>=4) base.push(event(key,3*i,i<7?'sheet':'hint'));
    base.push(correct(key,3*i+1));
  }
  for (const attempted of [true,false]) {
    const events = base.concat(attempted ? [check('last',30,'incorrect')] : [],
      event('last',31,'hint'),event('last',32,'reveal'));
    const {counts,immediateRate,rows} = group(events);
    assert.equal(counts.eligible,attempted?10:9);
    assert.equal(counts.immediate,4);
    assert.equal(counts.completed,9);
    assert.equal(counts.supported,5);
    assert.equal(counts.revealed,Number(attempted));
    assert.equal(counts.viewedOnly,Number(!attempted));
    assert.equal(immediateRate,attempted?4/10:4/9);
    assert.equal(rows.at(-1).independent,false);
    const later = group([...events,correct('last',33,{mode:'answer'})]);
    assert.equal(later.immediateRate,immediateRate);
    assert.equal(later.counts.independent,4);
    assert.equal(later.rows.length,10);
  }
});

test('D | invalid input is neutral, unresolved mistakes count and old records stay unknown',()=>{
  assert.deepEqual(run([]),{groups:[],recommendation:null});
  const invalid = [check('blank',1,'empty'),check('bad',2,'invalid')];
  assert.deepEqual(run(invalid),run([]));
  assert.equal(group([...invalid,correct('bad',3)]).counts.immediate,1);
  const legacy = event('old',1,'legacy',{hadErrors:true,status:'correct',answer:'private'});
  assert.equal(group([legacy]).immediateRate,null);
  assert.equal(group([legacy]).rows[0].independent,null);
  assert.doesNotMatch(JSON.stringify(run([legacy])),/private/);
  const open = run([check('x',2,'incorrect'),legacy]);
  assert.equal(open.groups[0].counts.pending,1);
  assert.equal(open.groups[0].counts.eligible,1);
  assert.equal(open.groups[0].rows.at(-1).steps.side.error,null);
  assert.equal(open.recommendation.action,'resume');
});

// A zero is an independent problem preceded by an opened example.
function cohort(bits) {
  return [...bits].flatMap((bit,i)=>{
    const v='p'+i, pass=correct(v,2*i+1);
    return bit==='1' ? [pass] : [event(v,2*i,'example'),pass];
  });
}
test('E | disjoint five-problem cohorts, insufficient history, rise, fall and no change',()=>{
  for (const [bits,previous,current,percentagePoints] of [
    ['1100011110',2,4,40], ['1111011000',4,2,-40], ['1010110101',3,3,0]
  ]) {
    assert.deepEqual(group(cohort(bits)).trend,{previous,current,percentagePoints});
  }
  const nine = cohort('111101100');
  assert.equal(group([...nine,event('viewed',30,'reveal')]).trend,null);
  assert.equal(group(nine).counts.eligible,9);
  const items = cohort('0'+'1'.repeat(30));
  const result = group([...items,correct('p0',100)]);
  assert.equal(result.rows.length,30);
  assert.equal(result.rows[0].variant,'p1');
  assert.equal(result.counts.immediate,30);
  assert.equal(result.immediateRate,1);
});

test('E | do not pool levels, modes, skills or incompatible versions',()=>{
  for (const field of [{level:5},{mode:'answer'},{version:2},{skill:'running.week'}]) {
    const input = cohort('1111111111').map((e,i)=>i<5 ? e : {...e,...field});
    const result = run(input);
    assert.equal(result.groups.length,2);
    for (const g of result.groups) {
      assert.equal(g.trend,null);
      assert.equal(g.counts.eligible,5);
    }
  }
});

test('E | two matching errors on different variants, never two clicks on one',()=>{
  const mistake = (v,i)=>check(v,i,'incorrect',{errors:{side:'area-in-side'}});
  const first = [mistake('a',1),mistake('a',2),correct('a',3)];
  assert.equal(group(first).error,null);
  const twice = [...first,mistake('b',4),correct('b',5)];
  const result = run(twice);
  assert.deepEqual(result.groups[0].error,{step:'side',code:'area-in-side',count:2,variant:'b'});
  assert.equal(result.recommendation.action,'practiceStep');
  assert.equal(group(twice,{repeatThreshold:3}).error,null);
  const later = ['c','d','e','f'].map((v,i)=>correct(v,i+6));
  assert.equal(group([...twice,...later]).error,null);
  assert.equal(group([check('a',1,'incorrect'),check('b',2,'incorrect')]).error,null);
});

test('F | deadlines are anchored to first independent success, including an unaided correction',()=>{
  const first = [check('a',1,'incorrect'),correct('a',2)];
  const today = '2026-12-22';
  const events = [...first,correct('a',3,{day:'2026-12-20'}),event('a',4,'hint',{day:today})];
  const {groups:[g],recommendation} = run(events,{today});
  assert.deepEqual(g.review.targets,['2026-12-14','2026-12-20','2027-01-12']);
  assert.equal(g.review.anchor,start);
  assert.equal(g.review.status,'due');
  assert.equal(g.review.due,'2026-12-20');
  assert.equal(g.review.next,'2027-01-12');
  assert.equal(g.review.lastReview,null);
  assert.equal(g.counts.immediate,0);
  assert.equal(g.counts.independent,1);
  assert.equal(recommendation.action,'review');
  assert.equal(recommendation.elapsedDays,9);
  assert.equal(group(events).review.status,'scheduled');
  const reviewed = group([...events,correct('b',5,{day:today})],{today}).review;
  assert.equal(reviewed.lastReview,today);
  assert.equal(reviewed.due,null);
  assert.equal(reviewed.next,'2027-01-12');
});

test('F | support during review starts a new cycle only with a different independent variant',()=>{
  const day = '2026-12-14', today = '2026-12-15';
  const events = [correct('first',1),event('second',2,'hint',{day}),correct('second',3,{day})];
  const pause = run([...events,correct('second',4,{day:today})],{today});
  assert.equal(pause.groups[0].review.status,'needsIndependent');
  assert.equal(pause.recommendation.action,'tryNew');
  const restarted = group([...events,correct('third',5,{day:today})],{today});
  assert.equal(restarted.review.anchor,today);
  assert.equal(restarted.review.next,'2026-12-16');
  assert.equal(restarted.counts.supported,1);
});

test('F | calendar labels survive month ends, leap years and both Riga DST changes',()=>{
  for (const [day,next] of [['2026-03-29','2026-03-30'],['2026-10-25','2026-10-26'],
    ['2028-02-28','2028-02-29'],['2026-04-30','2026-05-01']]) {
    const r = group([correct('a',0,{day})],{today:next,intervals:[1,3]});
    assert.equal(r.review.due,next);
    assert.equal(r.review.elapsedDays,1);
  }
  assert.throws(()=>run([],{today:'2026-02-30'}),/Invalid progress/);
  assert.throws(()=>run([],{intervals:[1,1]}),/intervals/);
});

test('F | one recommendation across skills, with resume, remediation, new data and review priority',()=>{
  const today='2026-12-22', settings={today};
  const due = [correct('a',0)];
  const assisted = [event('b',1,'sheet',{skill:'running.week'}),correct('b',2,{skill:'running.week'})];
  const errors = ['z','y'].flatMap((v,i)=>[
    check(v,3+i*2,'incorrect',{level:3,errors:{side:'wrong-unit'}}),correct(v,4+i*2,{level:3})
  ]);
  assert.equal(run(due,settings).recommendation.action,'review');
  assert.equal(run([...due,...assisted],settings).recommendation.action,'tryNew');
  const all = [...due,...assisted,...errors];
  assert.equal(run(all,settings).recommendation.action,'practiceStep');
  assert.equal(run([...all,check('unfinished',9,'incorrect')],settings).recommendation.action,'resume');
  const unavailable = {...settings,offers:[{...tile,hasNew:false}]};
  assert.equal(run(due,unavailable).recommendation.action,'repeatExample');
});

test('F | higher level requires 4/5, independent delayed evidence and a real offer',()=>{
  const today='2026-12-14', offers=[{...tile,higherLevel:5}];
  const set = cohort('01111');
  assert.equal(run(set,{offers}).recommendation,null);
  const later = [...set.slice(0,-1),{...set.at(-1),day:today}];
  assert.equal(run(later,{today}).recommendation,null);
  assert.equal(run(later,{today,offers}).recommendation.action,'advance');
  assert.equal(run(later,{today,offers,advanceThreshold:5}).recommendation,null);
  assert.equal(run(later,{today:'2026-12-20',offers}).recommendation.action,'review');
});

test('F | stable replay, no mutation and conservative treatment of ambiguous evidence',()=>{
  const first = check('a',1,'incorrect'), second = correct('a',2);
  Object.freeze(first.steps);
  Object.freeze(second.steps);
  const input = Object.freeze([Object.freeze(second),Object.freeze(first)]);
  const result = run(input);
  assert.deepEqual(result,run([first,second,first,second]));
  assert.equal(input[0],second);
  for (const ambiguous of [{...second,order:1},{...second,id:first.id},
    {...second,order:undefined},{...second,day:'2026-02-30'}]) {
    const g = group([first,ambiguous]);
    assert.equal(g.counts.unknown,1);
    assert.equal(g.immediateRate,null);
    assert.equal(g.review.anchor,null);
  }
  assert.equal(group([event('a',1,'sheet'),event('a',2,'example'),correct('a',3)]).counts.supported,1);
  assert.equal(group([first,second,event('a',3,'reveal')]).counts.selfCorrected,1);
});

test('B | an old submission or late help cannot displace a newer result',()=>{
  const ready = [check('a',1,'incorrect'),event('a',2,'hint'),correct('a',3),correct('b',4)];
  const result = run(ready);
  assert.equal(result.recommendation,null);
  for (const extra of [correct('a',5),event('a',5,'example'),event('a',5,'reveal')]) {
    assert.deepEqual(run([...ready,extra]),result);
  }
  const day = '2026-12-14';
  const review = run([...ready,correct('a',5,{day})],{today:day});
  assert.equal(review.recommendation.action,'review');
  assert.equal(review.groups[0].review.anchor,start);
});

test('D | first exposure survives a change of mode, post-success help is ignored',()=>{
  const exposure = event('a',1,'reveal');
  const attempt = correct('a',2,{mode:'answer'});
  const g = group([attempt,exposure]);
  assert.equal(g.mode,'practice');
  assert.equal(g.counts.viewedOnly,1);
  assert.equal(g.counts.independent,0);
  assert.equal(g.counts.eligible,0);
  const clean = correct('a',1);
  assert.deepEqual(run([clean,event('a',3,'sheet'),attempt]),run([clean]));
});

test('E | the 30-item window spans modes, preserving the original review anchor',()=>{
  const day = '2026-12-14';
  const recent = Array.from({length:30},(_,i)=>
    correct('p'+i,2+i,{day,mode:i%2?'answer':'practice'}));
  const result = run([correct('old',1),...recent],{today:day});
  assert.equal(result.groups.length,2);
  assert.equal(result.groups.reduce((n,g)=>n+g.rows.length,0),30);
  const guided = result.groups.find(g=>g.mode==='practice');
  assert.equal(guided.review.anchor,start);
  assert.equal(guided.review.lastReview,day);
});

test('F | resume the most recent unfinished variant across skills, ignoring edits to completed work',()=>{
  const events = [check('a',1,'incorrect'),check('b',2,'incorrect',{skill:'running.week'}),
    correct('c',3),event('a',4,'feedback')];
  const result = run(events);
  assert.equal(result.recommendation.action,'resume');
  assert.equal(result.recommendation.variant,'b');
  assert.equal(result.recommendation.skill,'running.week');
});

test('E | without new data, repeat a matching error rather than an unrelated later success',()=>{
  const events = ['A','B'].flatMap((v,i)=>[
    check(v,2*i,'incorrect',{errors:{side:'area-in-side'}}),correct(v,2*i+1)
  ]);
  events.push(correct('C',4));
  const options = {offers:[{...tile,hasNew:false}]};
  const action = run(events,options).recommendation;
  assert.equal(action.action,'repeatExample');
  assert.equal(action.variant,'B');
  assert.equal(action.reason,'repeated-error');
  assert.equal(action.code,'area-in-side');
  const uncertain = events.map(e => e.errors ? {...e,errors:{side:'unknown'}} : e);
  assert.equal(run(uncertain,options).recommendation,null);
});

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const src = file=>fs.readFileSync(path.join(__dirname,'..','src','skills',file),'utf8');
const core = vm.createContext({});
vm.runInContext(src('learning-progress.js')+'\n'+src('learning-evidence.js').split('function bindEvidence(')[0],core);
let seq = 0;
const day = '2026-12-15';
const check = (n,mode='practice',status='correct')=>({
  id:String(++seq),day,skill:'quadratic.discriminant',level:1,version:1,mode,
  variant:'1/'+(-2*n)+'/'+n*n,kind:'check',steps:{D:status,count:'correct'}
});
const roundTrip = state=>JSON.parse(JSON.stringify(state));

test('The window includes 30 different variants across modes. Checkpoints survive eviction',()=>{
  let state = core.newEvidence();
  const add = e=>{
    const groups = core.addEvidence(state,[e],day);
    state = roundTrip(state);
    return groups;
  };
  add({...check(1),day:'2026-12-10'});
  for (let n=2;n<=30;n++) add(check(n,n%2?'practice':'answer'));
  assert.equal(state.events.length,30);
  const groups = add(check(31));
  assert.equal(state.events.length,30);
  assert.ok(!state.events.some(e=>e.variant===check(1).variant));
  assert.deepEqual(Array.from(groups,g=>[g.mode,g.rows.length]),[['answer',15],['practice',15]]);
  assert.equal(groups[1].review.anchor,'2026-12-10');
  assert.equal(groups[1].review.lastReview,day);
  assert.equal(add(check(2))[1].review.anchor,'2026-12-10');
  assert.equal(state.events.length,30);
  assert.equal(state.events[0].mode,'answer');
  add({...check(1),level:2});
  add({...check(1),version:2});
  assert.equal(state.events.length,32);
});

test('Pending work, earlier help and the first valid mode survive compaction',()=>{
  const state = core.newEvidence();
  const submit = e=>core.addEvidence(state,[e],day)[0]?.rows[0];
  const {steps,...base} = check(1);
  submit({...base,kind:'sheet'});
  for (let i=0;i<60;i++) submit({...check(1),steps:{D:'invalid',count:'empty'}});
  assert.equal(state.events.length,2);
  assert.equal(submit({...check(1,'answer'),steps:{D:'correct',count:'empty'}}).outcome,'pending');
  assert.equal(submit(check(1)).outcome,'supported');
  assert.equal(submit({...base,id:'later',kind:'reveal'}).outcome,'supported');
  assert.equal(core.learningProgress(state.events,{today:day}).groups[0].mode,'answer');
  const unknown = {...check(2),order:null};
  assert.equal(core.learningProgress([unknown],{today:day}).groups[0].rows[0].outcome,'unknown');
});

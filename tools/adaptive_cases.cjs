// Run the workshop sources with isolated in-memory test data.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const sourceFiles = [
  'core/decimal.js',
  'core/draw-item.js',
  'core/parse-stored.js',
  'lessons/practice-answers.js',
  'lessons/lesson-stream.js',
  'lessons/adaptive-practice.js',
  'lessons/rational-practice.js',
  'lessons/printer-practice.js',
  'lessons/trip-practice.js',
  'lessons/hill-height.js',
  'lessons/running.js',
];

function models() {
  const storage = new Map();
  const context = vm.createContext({learningPrefix:'test.',learningStore:{
    getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)
  }});
  // The workshop template owns browser initialization. These files supply the shared declarations.
  for (const file of sourceFiles) {
    const filename = path.resolve(__dirname, '../src', file);
    vm.runInContext(fs.readFileSync(filename, 'utf8'), context, {filename});
  }
  // A missing parser would otherwise look like a storage failure inside lessonStream.
  assert.equal(vm.runInContext('typeof parseStored', context), 'function', 'Source must provide parseStored');
  const api=vm.runInContext('({storyPools,lessonStreams,lessonStream,adaptiveOutcome,adaptiveRank,'+
    'observeAdaptiveStep,newAdaptiveSession,validAdaptiveSession,nextAdaptiveRow,'+
    'assessPrinterTime,assessTripLimit,assessRun,hillResults})',context);
  function fresh(key) {
    storage.clear();
    api.lessonStreams.clear();
    const stream=api.lessonStream(key,api.storyPools[key]);
    const state=api.newAdaptiveSession(key,stream.current());
    return {stream,state};
  }
  return {...api,storage,fresh};
}

function seeded(seed) {
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
}

// Independent solution: count paying passengers, balance fractions, evaluate h(4).
function expected(key,row) {
  const [a,t,,cap]=row;
  if (key==='printer') {
    const x=(t/(1-t/a));
    const h=Math.round(x);
    assert.ok(a>t && t>0 && a*h===t*(a+h));
    return h;
  }
  if (key==='trip') {
    assert.ok(cap>t && a>0);
    let count=1;
    while(count*(cap-t)<a) count++;
    return count;
  }
  return 300+2*a*t*4-t*4**2-300;
}
function check(api,key,row,n) {
  const s=String(n);
  if (key==='printer') return api.assessPrinterTime(s,row);
  if (key==='trip') return api.assessTripLimit(s,row);
  const values=api.hillResults(row).map(String);
  values[4]=s;
  return api.assessRun('hill',values,undefined,row);
}
module.exports={models,seeded,expected,check};

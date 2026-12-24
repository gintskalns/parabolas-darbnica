// Run the actual standalone script sections. No network, DOM or saved student work.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

function models() {
  const html = fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8');
  const storage = new Map();
  const context = vm.createContext({learningPrefix:'test.',learningStore:{
    getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)
  }});
  function section(start,end) {
    const i=html.indexOf(start), j=html.indexOf(end,i+1);
    assert.ok(i>=0 && j>i,start);
    vm.runInContext(html.slice(i,j),context);
  }
  for(const name of ['EXACT_DECIMAL','PRACTICE_EXERCISE','PRACTICE_GENERATOR','PRACTICE_ANSWERS'])
    section('// '+name+'_BEGIN','// '+name+'_END');
  section('function parseStored(','function validEquation(');
  section('const lessonStreams =','function lessonHelp(');
  section('function adaptiveOutcome(','function bindAdaptivePractice(');
  section('const storyPools =','function newStoryControls(');
  section('function printerTime(','function drawPrinterPractice(');
  section('function tripGroups(','function drawTripPractice(');
  section('function hillResults(','function bindPaceGraph(');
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

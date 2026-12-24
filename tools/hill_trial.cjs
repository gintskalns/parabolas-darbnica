// Run from the repository root with node tools/hill_trial.cjs [--holdout].
// Use the built application, including its real shuffle, storage parser and grader.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('index.html','utf8');
const storage = new Map();
const app = vm.createContext({learningPrefix:'trial.',learningStore:{
  getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)
}});
const run = code=>vm.runInContext(code,app);
function load(from,to) {
  const start = html.indexOf(from), end = html.indexOf(to,start+1);
  assert.ok(start>=0 && end>start,from);
  run(html.slice(start,end));
}
for (const name of ['EXACT_DECIMAL','PRACTICE_EXERCISE','PRACTICE_GENERATOR','PRACTICE_ANSWERS'])
  load('// '+name+'_BEGIN','// '+name+'_END');
load('function parseStored(','function validEquation(');
load('const lessonStreams =','function lessonHelp(');
load('const storyPools =','function newStoryControls(');
load('function hillResults(','function bindPaceGraph(');

// Independent oracle. Walk the route in half-kilometre intervals, summing
// positive and negative changes. Every tested summit lies on this grid.
function walk([q,c],distance=4,start=300) {
  let peak=start,at=0,last=start,up=0,down=0;
  for (let x=0.5;x<=distance;x+=0.5) {
    const h=start+2*q*c*x-c*x*x;
    if (h>peak) { peak=h; at=x; }
    if (h>last) up+=h-last;
    else down+=last-h;
    last=h;
  }
  return [at,peak,up,down,last-start,100*up/(at*1000)];
}
const original=[[2,20],[3,10],[2,5],[2,7],[2,9],[2,11],[2,13],[2,15],[2,17],
  [3,4],[3,5],[3,6],[3,7],[3,8],[3,9],[3,11]];
const expanded=original.concat([[1.5,4],[1.5,8],[2.5,4],[2.5,8],[3.5,4],[3.5,8]]);
const selected=Array.from(run('storyPools.hill'),row=>Array.from(row));
assert.deepEqual(selected.slice(0,16),original);
const expected=original.slice();
for (const q of [1.5,2.5,3.5]) for (let c=4;c<=11;c++) expected.push([q,c]);
assert.deepEqual(selected,expected);
// Walk the reversed polynomial from its own starting elevation. Compare
// every displayed quantity without calling the production slope formula.
for (const row of selected) {
  const [q,c]=row, [at,peak,up,down,net,slope]=walk(row);
  const {forward,reverse,raised}=app.hillDirections(row);
  assert.deepEqual({...forward},{start:300,finish:300+net,q:at,peak,up,down,net,slope});
  const [back,top,rise,drop,delta,grade]=walk([4-q,c],4,300+net);
  assert.deepEqual({...reverse},{start:300+net,finish:300,q:back,peak:top,up:rise,down:drop,net:delta,slope:grade});
  assert.deepEqual([...raised],[400,peak+100,400+net]);
  assert.deepEqual(walk(row,4,400),[at,peak+100,up,down,net,slope]);
}
const holdout=process.argv.includes('--holdout');
const seed=holdout?271828183:20261215, reloadEvery=holdout?23:37;
function trial(pool) {
  storage.clear();
  run('lessonStreams.clear()');
  let state=seed, repeats=0, errors=0, reloads=0;
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32);
  const recent=[], seen=new Set(), cycle=new Set();
  const counts=Array.from({length:6},()=>new Map());
  const stream=()=>app.lessonStream('hill',pool);
  let current=stream();
  for (let n=0;n<10000;n++) {
    const row=n===0?current.current():current.next(random);
    const id=JSON.stringify(row);
    if (recent.includes(id)) repeats++;
    recent.push(id);
    if (recent.length>10) recent.shift();
    seen.add(id);
    assert.ok(!cycle.has(id));
    cycle.add(id);
    if (cycle.size===pool.length) cycle.clear();
    const answers=walk(row), actual=app.hillResults(row);
    const input=answers.map(v=>String(v).replace('.',n%2?',':'.'));
    if (app.assessRun('hill',input,undefined,row).status!=='correct') errors++;
    answers.forEach((v,i)=>{
      if (actual[i]!==v) errors++;
      counts[i].set(v,(counts[i].get(v)??0)+1);
    });
    if ((n+1)%reloadEvery===0 || (n+1)%pool.length===0) {
      run('lessonStreams.clear()');
      current=stream();
      assert.equal(JSON.stringify(current.current()),id);
      reloads++;
    }
  }
  for (const row of pool) {
    const answer=walk(row).map(String);
    for(let i=0;i<6;i++) {
      const wrong=answer.slice();
      wrong[i]=String(+wrong[i]+0.01);
      if (app.assessRun('hill',wrong,undefined,row).status!=='incorrect') errors++;
    }
  }
  const distribution=counts.map(m=>[...m].sort(([a],[b])=>a-b));
  console.log(JSON.stringify({seed,reloadEvery,size:pool.length,unique:seen.size,reloads,repeats,errors,
    distinct:counts.map(m=>m.size),max:counts.map(m=>Math.max(...m.values())),distribution}));
  assert.equal(errors+repeats,0);
  assert.equal(seen.size,pool.length);
}
for (const pool of holdout?[selected]:[original,expanded,selected]) trial(pool);

// Model only. Vary one condition at a time, then both, keeping the summit interior.
if (holdout) {
  for (const [distance,start] of [[5,300],[4,175],[6,425]]) {
    for (const row of selected) {
      const [q,c]=row, up=c*q*q, down=c*(distance-q)**2;
      assert.deepEqual(walk(row,distance,start),[q,start+up,up,down,up-down,c*q/10]);
    }
    console.log(JSON.stringify({distance,start,cases:selected.length,errors:0}));
  }
}

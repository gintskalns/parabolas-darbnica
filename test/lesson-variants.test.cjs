// Load the shipped functions like practice.test.cjs. No generator is reimplemented here.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function section(from,to) {
  const start = html.indexOf(from), end = html.indexOf(to,start+1);
  assert.ok(start>=0 && end>start,from);
  return html.slice(start,end);
}
const saved = new Map();
const context = vm.createContext({
  learningStore:{getItem:key=>saved.get(key),setItem:(key,value)=>saved.set(key,value)},
  learningPrefix:'test.',polynomialConstruction:{task:{lesson:'construction'}},polynomialMultiplicity:{task:{lesson:'multiplicity'}},
});
const run = code=>vm.runInContext(code,context);
for (const name of ['EXACT_DECIMAL','PRACTICE_EXERCISE','PRACTICE_GENERATOR','PRACTICE_ANSWERS']) {
  run(section('// '+name+'_BEGIN','// '+name+'_END'));
}
for (const [from,to] of [
  ['function parseStored(','function validEquation('],
  ['const superscriptDigits =','const maxPolynomialDegree'],
  ['function polynomialText(','function renderCurrentFormula('],
  ['function workedDecimal(','function workedOperand('],
  ['function exampleNumber(','function isGarden('],
  ['function polynomialValue(','function quadraticStoryPath('],
  ['const domainTask =','const excludedField ='],
  ['const domainPool =','function syncDomainFeedback('],
  ['const lessonStreams =','function lessonHelp('],
  ['const lifePools =','function preparePrediction('],
  ['const storyPools =','function newStoryControls('],
  ['function tripGroups(','function drawTripPractice('],
  ['function printerTime(','function drawPrinterPractice('],
  ['function assessTileSide(','function drawTilePractice('],
  ['function tileLimitAnswer(','function showTileLimit('],
  ['const runLessons =','function bindPaceGraph('],
  [' const catalogue = [',' const reflect ='],
  [' function fresh(set)',' function save()'],
  [' function rootsOf(task)',' function describePredictions('],
  [' function grade(task)',' function valueSteps(']
]) run(section(from,to));
run("const predictionLabels={touch:'',cross:''}; function response(){return globalThis.answer;}");
let seed = 20261213;
const random = ()=>((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const value = (p,x)=>p.reduce((sum,c,i)=>sum+c*x**(p.length-i-1),0);
const integers = Array.from({length:21},(_,i)=>i-10);
const ok = result=>assert.equal(result.status,'correct',JSON.stringify(result));

for (const kind of ['symmetry','domain','roots','behavior']) test(kind+' | 1000 sets, no overlap with either prior set',()=>{
  const poly = ['roots','behavior'].includes(kind);
  let group = poly ? run('fresh(pools.'+kind+'.slice(0,4))') : run(kind+'Series');
  const catalogue = poly && run('catalogues.'+kind);
  const recent = [], cycle = new Set(), all = new Set();
  for (let turn=0;turn<=1000;turn++) {
    if (turn>0) {
      if (poly) group = context.nextGroup(kind,group,random);
      else group.set = (kind==='domain'?context.newDomainSet:context.newSymmetrySet)(random);
    }
    const ids = [];
    assert.equal(group.set.length,4);
    if (!poly) assert.equal(group.set.filter(row=>row[1]>0).length,2);
    for (const row of group.set) {
      if (poly) {
        const [p,candidates] = catalogue[row];
        const behavior = kind==='behavior';
        const roots = integers.filter(x=>value(p,x)===0);
        const prediction = x=>value(p,x-0.01)*value(p,x+0.01)<0?'cross':'touch';
        const id = roots.map(x=>[x,prediction(x)]).join('|');
        assert.equal(new Set(candidates).size,behavior?2:4);
        context.answer = behavior ? roots.map(prediction).join(';') : candidates.filter(x=>roots.includes(x)).join('; ').replaceAll('-','−');
        assert.ok(context.answer);
        assert.equal(context.grade({coefficients:p,candidates,behavior}),'correct');
        assert.ok(!cycle.has(id),id);
        cycle.add(id);
        ids.push(id);
      } else if (kind==='symmetry') {
        const p = row.slice(1);
        const [l,r] = integers.filter(x=>value(p,x)===0);
        assert.ok(l<r && context.validSymmetry(row));
        const axis = (l+r)/2;
        ok(context.assessSymmetry(context.exerciseForWork({symmetry:row}),String(axis).replace('.',','),
          [l-1,axis,r+1].map(x=>value(p,x)>0?'+':'−')));
        // A reflection is a classroom comparison, never a second draw.
        ids.push(p.map(n=>n*Math.sign(p[0])).join(','));
        all.add(String(row));
      } else {
        const [,k,h=0] = row;
        assert.ok(context.validDomain(row));
        const roots = integers.filter(x=>x!==h && (x-h)**2+k===0);
        assert.equal(roots.length,k<0?2:0);
        ok(context.assessDomain({domain:row,answer:roots.join(';'),noRoots:k>0,excluded:String(h)}));
        ids.push(String(row));
      }
    }
    assert.equal(new Set(ids).size,4);
    for (const id of ids) {
      assert.ok(!recent.flat().includes(id),id);
      if (kind!=='symmetry') all.add(id);
    }
    if (turn%4===3 && poly) { assert.equal(cycle.size,16); cycle.clear(); }
    recent.push(ids);
    if (recent.length>2) recent.shift();
  }
  assert.ok(all.size >= (kind==='symmetry'?46:16));
});

test('Hill targets win before any comparison and ambiguous numbers stay neutral',()=>{
  const answers=['1,5','309','9','25','-16','0.6'];
  const check=(values,other)=>context.assessRun('hill',values,undefined,[1.5,4],other);
  ok(check(answers,[2,20]));
  const changed=(i,value)=>answers.map((answer,j)=>i===j?value:answer);
  ok(check(['3/2','+309','9','25','−16','3/5'],[2,20]));
  for (const [i,value,hint] of [
    [0,'2','2 km atbilst otra paugura virsotnei. Atrodi virsotni uz nepārtrauktās līknes.'],
    [2,'25','Pārbaudi D+. 25 m atbilst kritumam D−. No virsotnes augstuma atņem starta augstumu.'],
    [3,'−25','Kritumu D− pieraksti kā pozitīvu lielumu. Par cik metriem augstums samazinājās?'],
    [4,'+16','Finišs ir zemāk par startu. Kādai jābūt starpības zīmei?'],
    [5,'0,225','Kāds ir attālums līdz virsotnei? Slīpumam izmanto šo attālumu metros.'],
    [2,'80','Vairāki lielumi sakrīt. Kuru lielumu prasa šajā laukā?']
  ]) {
    const result=check(changed(i,value),[2,20]);
    assert.equal(result.wrong,i);
    assert.equal(result.hint,hint);
  }
  assert.match(check(changed(2,'')).hint,/Aizpildi.*D\+/);
  assert.match(check(changed(2,'?')).hint,/D\+.*ievadi skaitli/);
  assert.doesNotMatch(check(changed(0,'2')).hint,/paugura/);
  // Only the other summit has height 380 m.
  assert.match(check(answers.map((v,i)=>i===1?'380':v),[2,20]).hint,/cita paugura/);
});

for (const key of ['trip','tile','printer','hill','train','box','vessels']) test(key+' | 100 changes and storage restoration',()=>{
  const pool = run('({...storyPools,...lifePools}).'+key);
  const recent = [], used = new Set();
  for (let i=0;i<=100;i++) {
    const stream = context.lessonStream(key,pool);
    const row = i===0 ? stream.current() : stream.next(random);
    const [a,b,c,d] = row;
    const id = JSON.stringify(row);
    if (key==='box') assert.equal(pool.filter(pair=>a===pair[0] && b===pair[1]).length,1);
    assert.ok(!used.has(id) && !recent.includes(id));
    used.add(id);
    recent.push(id);
    if (recent.length>10) recent.shift();
    if (used.size===pool.length) used.clear();
    if (i>0) {
      run('lessonStreams.clear()');
      assert.equal(JSON.stringify(context.lessonStream(key,[...pool].reverse()).current()),id);
    }
    if (key==='trip') {
      const n = integers.map(x=>x+20).find(n=>n*(c-b)===a);
      const min = Array.from({length:50},(_,j)=>j+1).find(n=>n*(d-b)>=a);
      ok(context.assessTripSize(String(n),row));
      ok(context.assessTripLimit(String(min),row));
    }
    if (key==='tile') {
      ok(context.assessTileSide(String(a/b).replace('.',','),row));
      assert.equal(context.tileLimitAnswer(row),i%2?'yes':'no');
    }
    if (key==='printer') {
      assert.ok(b>0 && a>b);
      const x = Array.from({length:100},(_,j)=>j+1).find(x=>(x+a)*b===a*x);
      ok(context.assessPrinterTime(String(x),row));
    }
    if (key==='hill') {
      // Sample half kilometres independently, including the three new summits.
      const heights = Array.from({length:9},(_,i)=>300+a*b*i-b*i*i/4);
      const top = Math.max(...heights), km = heights.indexOf(top)/2;
      ok(context.assessRun('hill',[km,top,top-300,top-heights[8],heights[8]-300,(top-300)*100/(km*1000)].map(String),undefined,row));
    }
    if (key==='train') {
      const model = context.trainExample();
      assert.equal(model.expected*b,a);
      assert.ok(model.marks.every(x=>x>0 && x<=model.view.xMax && a/x<=4));
    }
    if (key==='box' || key==='vessels') {
      const model = context.capacityExample(key);
      for (const x of [a,b]) assert.equal(model.volume(x),x*x*x+(key==='box'?0:c*x+d));
      assert.equal(model.expected,key==='box' && c ? b : model.volume(b));
    }
  }
});

test('The target wins ties. Only one same-unit comparison can be named',()=>{
  const base = context.capacityExample('vessels',[2,4,2,1]);
  const check = (v,others=base.comparisons)=>context.checkPrediction({...base,comparisons:others},v);
  assert.equal(check(' ')[0],'empty');
  assert.equal(check('2x')[0],'invalid');
  assert.match(check('13,0')[1],/13 L ir pareizi pie x = 2 dm.*4 dm/);
  assert.equal(check('13.0000000000000001')[1],base.rule);
  const also = {value:13,unit:'L',label:'x = 5 dm'};
  assert.match(check('13',[...base.comparisons,also])[1],/Vairāki varianti/);
  assert.equal(check('13',[{...also,unit:'dm'}])[1],base.rule);
  assert.equal(check('73',[{...also,value:73}])[0],'correct');
});

test('All vessel and cube prompts, feedback and worked values use the same physical data',()=>{
  const titles = {1:'Trīs',2:'Četru',3:'Piecu'};
  for (const id of ['vessels','box']) for (const row of run('lifePools.'+id)) {
    const [x,t,m,c]=row, model=context.capacityExample(id,row);
    const inverse=id==='box' && m===1;
    const litres=n=>n*n*n+(id==='box'?0:m*n+c);
    const wanted=inverse?t:litres(t);
    assert.ok(model.target.includes(inverse?litres(t)+' L':t+' dm'));
    assert.equal(model.unit,inverse?'dm':'L');
    assert.equal(context.checkPrediction(model,String(wanted))[0],'correct');
    assert.match(context.checkPrediction(model,String(inverse?x:litres(x)))[1],/ir pareizi pie/);
    assert.ok(model.steps.some(step=>step.includes('= '+litres(t)+' L')));
    if (id==='vessels') {
      assert.ok(model.title.startsWith(titles[m]));
      assert.ok(model.steps.some(step=>step.includes(t*t*t+' + '+m*t+' + '+c+' = '+litres(t))));
    }
  }
});

test('Trip and printer variants satisfy the integer constraints, including exact budget boundaries',()=>{
  const {trip,printer} = run('storyPools');
  assert.equal(trip.length,36);
  assert.equal(printer.length,27);
  const pairs = new Set(), hours = new Set(), speeds = [0,0,0];
  let exact = 0;
  for (const row of trip) {
    const [bus,p,c,m] = row, [n,k] = context.tripGroups(row);
    assert.ok(Number.isInteger(n) && Number.isInteger(k) && n>k && k>0);
    assert.equal(n*(c-p),bus);
    assert.ok((k-1)*(m-p)<bus && bus<=k*(m-p));
    pairs.add(n+'/'+k);
    if (bus===k*(m-p)) exact++;
    ok(context.assessTripSize(String(n),row));
    ok(context.assessTripLimit(String(k),row));
    for (const count of [k-1,k+1]) assert.equal(context.assessTripLimit(String(count),row).status,'incorrect');
    for (const count of [k-1,k]) {
      assert.equal(context.tripCalculation(row,count).includes('≈'),(100*bus)%count!==0);
    }
  }
  assert.equal(pairs.size,32);
  assert.equal(exact,10);
  for (const row of printer) {
    const [a,T] = row, x = context.printerTime(row);
    assert.ok([a,T,x].every(n=>Number.isInteger(n) && n>0) && T<a);
    assert.equal(T*(a+x),a*x);
    speeds[1+Math.sign(x-a)]++;
    hours.add(x);
    ok(context.assessPrinterTime(String(x),row));
    assert.equal(context.printerComparison(row,x),0);
  }
  assert.deepEqual(speeds,[9,9,9]);
  assert.equal(hours.size,17);
  for (const x of [6,9,11.99,12,12.01,18]) {
    assert.equal(context.printerComparison([6,4],x),Math.sign(x-12));
  }
  for (const answer of ['12','12,0','12.0']) ok(context.assessPrinterTime(answer,[6,4]));
  for (const [T,x] of [[2,3],[3,6]]) ok(context.assessPrinterTime(String(x),[6,T]));
});

// The original tuples form a prefix. Use the same shipped stream for both pools.
// Clearing only the in-memory cache simulates reading the saved cycle in a new document.
for (const [key,size] of [['trip',18],['printer',16]]) test(key+' | compare 10,000 seeded draws per pool',t=>{
  const all = run('storyPools.'+key);
  for (const pool of [all.slice(0,size),all]) {
    saved.clear();
    run('lessonStreams.clear()');
    let state = 202612161;
    const next = ()=>((state = (Math.imul(state,1664525)+1013904223)>>>0)/2**32);
    const recent = [pool[0]], used = new Set(recent);
    const counts = Array(pool.length).fill(0), answers = {};
    for (let i=1;i<=10000;i++) {
      if (i%137===0) run('lessonStreams.clear()');
      const stream = context.lessonStream(key,pool);
      assert.equal(stream.current(),recent.at(-1));
      if (used.size===pool.length) used.clear();
      const row = stream.next(next);
      assert.ok(row && !recent.includes(row) && !used.has(row));
      recent.push(row);
      if (recent.length>10) recent.shift();
      used.add(row);
      counts[pool.indexOf(row)]++;
      const answer = key==='trip' ? context.tripGroups(row).join('/') : context.printerTime(row);
      answers[answer] = (answers[answer]??0)+1;
    }
    assert.ok(counts.every(n=>n>0));
    t.diagnostic(JSON.stringify({key,counts,answers}));
  }
});

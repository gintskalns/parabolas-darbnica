// The catalogue IDs are stored on this device. Append new tasks to keep saved sets valid.
const polynomialExercise = (() => {
 const catalogue = [
  [[1,0,-1,0], -2], [[1,0,2,1], 2], [[2,0,-3,4], 0], [[1,0,1,0], 0.5],
  [[1,0,1,2], -1], [[2,0,-1,3], 1], [[1,0,-2,4], 2], [[1,0,-2,1], 0.5],
  [[-1,0,2,3], -2], [[2,0,1,4], 0], [[1,0,-3,2], 1], [[2,0,-1,1], -0.5]
 ];
 const rootCatalogue = [
  [[1,0,-1,0], [-1,0,1,2]], [[1,0,-4,0], [-2,-1,0,2]],
  [[1,0,-3,2], [-2,0,1,2]], [[1,0,1,0], [-1,0,1,2]],
  [[1,0,-1,0], [-2,-1,0,2]], [[-1,0,4,0], [-2,-1,1,2]],
  [[1,0,-3,-2], [-2,-1,1,2]], [[1,0,2,0], [-2,-1,0,2]]
 ];
 // Each pair contains all distinct roots. Students predict the behavior at both.
 const behaviorCatalogue = [
  [[1,0,-3,2], [-2,1]], [[-1,0,3,-2], [-2,1]],
  [[1,0,-3,-2], [-1,2]], [[-1,0,3,2], [-1,2]],
  [[1,1,0,0], [-1,0]], [[-1,-1,0,0], [-1,0]],
  [[1,-1,0,0], [0,1]], [[-1,1,0,0], [0,1]]
 ];
 // Preserve all eight legacy offsets in each catalogue. New sets use exact data keys.
 function expand(roots) {
  return roots.reduce((p,r)=>[...p,0].map((v,i)=>v-r*(p[i-1] || 0)),[1]);
 }
 const triples = [[-2,-1,0],[-2,0,1],[-1,0,2],[0,1,2],[-2,-1,1],[-2,1,2],
  [-2,-2,1],[-1,2,2],[-1,-1,0],[-1,0,0],[0,0,1],[0,1,1]];
 for (const roots of triples) {
  const candidates = [...new Set(roots)];
  for (const x of [-2,-1,0,1,2]) if (candidates.length<4 && !candidates.includes(x)) candidates.push(x);
  rootCatalogue.push([expand(roots),candidates.sort((a,b)=>a-b)]);
 }
 for (const [a,b] of [[-1,1],[-2,0],[0,2],[-2,2],[-1,0],[0,1]]) {
  behaviorCatalogue.push([expand([a,b]),[a,b]],[expand([a,a,b,b]),[a,b]]);
 }
 const catalogues = {value:catalogue, roots:rootCatalogue, behavior:behaviorCatalogue, multiplicity:[polynomialMultiplicity.task], construction:[polynomialConstruction.task]};
 const pools = {roots:[0,5,2,3],behavior:[0,2,4,6]};
 for (const ids of Object.values(pools)) ids.push(...triples.map((_,i)=>8+i));
 const keyOf = (kind,id) => JSON.stringify(catalogues[kind][id]);
 const idFor = (kind,key) => catalogues[kind].findIndex(row=>JSON.stringify(row)===key);
 // A cycle contains exactly sixteen cases. At the boundary, both prior groups
 // remain excluded. Every remaining case is eligible by the third draw.
 function nextGroup(kind,state,random=Math.random) {
  const pool = pools[kind];
  const canonical = id => id<8 ? (kind==='behavior' ? id-id%2 : [0,5,2,3,0,5,6,3][id]) : id;
  const recent = state.set.map(canonical);
  const used = state.used || recent;
  const cycle = used.length>=16 || new Set(used).size!==used.length || used.some(id=>!pool.includes(id)) ? [] : used;
  const blocked = new Set([...cycle,...recent,...(state.previous||[])]);
  const available = pool.filter(id=>!blocked.has(id));
  const set = Array.from({length:4},()=>drawItem(available,random));
  return {...fresh(set),previous:recent,used:[...cycle,...set]};
 }
 const reflect = document.getElementById('poly-reflect');
 const inspector = document.getElementById('poly-inspect');
 const predictions = document.getElementById('poly-predictions');
 const predictionLabels = {cross:'Šķērso asi', touch:'Pieskaras asij un paliek tajā pašā pusē'};
 const type = document.getElementById('poly-type');
 const choices = document.getElementById('poly-root-choices');
 const question = document.querySelector('label[for="poly-answer"]');
 const panel = document.getElementById('poly-practice');
 const selector = document.getElementById('poly-choice');
 const picker = document.getElementById('poly-picker');
 const newSet = document.getElementById('new-exercise-set');
 const answer = document.getElementById('poly-answer');
 const returnButton = document.getElementById('poly-return');
 let historyAttempt = null;
 let displayedStatus = 'idle', displayedHint = '';
 const feedback = document.getElementById('poly-feedback');
 const nextLink = document.getElementById('poly-next-skill');
 const worked = document.getElementById('poly-worked');
 const points = document.getElementById('poly-points');
 const graph = document.getElementById('poly-practice-graph');
 const gridControls = document.getElementById('poly-grid-controls');
 const showGrid = document.getElementById('poly-show-grid');
 const fineGrid = document.getElementById('poly-fine-grid');
 const gridLines = document.getElementById('poly-grid');
 // Only change line visibility. Keep the selected point, answers and open steps intact.
 function updateRootGrid() {
  const visible = gridControls.hidden || showGrid.checked;
  gridLines.setAttribute('visibility',visible ? 'visible' : 'hidden');
  fineGrid.disabled = !visible;
  gridLines.classList.toggle('show-fine',fineGrid.checked);
 }
 gridControls.addEventListener('change',updateRootGrid);
 let mode = null;
 let kind = 'value';
 let sets = initialSets();
 function initialSets() {
  return {value:fresh([0,1,2,3]), roots:fresh(pools.roots.slice(0,4)), behavior:fresh(pools.behavior.slice(0,4)), multiplicity:fresh([0]), construction:fresh([0])};
 }
 let state = sets[kind];

 function fresh(set) {
  return {set, slot:0, answers:set.map(() => ''), checked:set.map(() => false), solved:[], view:null, savedIds:[], hadErrors:[]};
 }
 function save() {
  queueMicrotask(refreshSave);
  state.view = mode;
  state.explorer = explorerPolynomial.map(({n,e}) => n.toString() + 'e' + e);
  const stored = {...sets};
  for (const k of Object.keys(pools)) {
   const group = stored[k] = {...sets[k],version:1};
   for (const field of ['set','previous','used']) if (group[field]) group[field] = group[field].map(id=>keyOf(k,id));
  }
  try { learningStore.setItem(learningPrefix + 'polynomial', JSON.stringify({kind, sets:stored})); }
  catch { /* refreshSave reports the failed tab copy separately from a device save. */ }
 }
 function restoreSet(s, catalogueSize, k) {
   if (pools[k] && s?.version===1) {
    for (const field of ['set','previous','used']) if (s[field]) {
     if (!Array.isArray(s[field]) || s[field].length>16) return;
     s[field] = s[field].map(key=>idFor(k,key));
     if (s[field].includes(-1)) return;
    }
    if (s.previous && s.previous.length!==4 || s.used && (s.used.length%4 || !s.set.every(id=>s.used.includes(id)))) return;
   } else if (pools[k] && s && (s.version!==undefined || s.set?.some(id=>id>=8))) return;
   const count = Math.min(4,catalogueSize);
   const slotOK = n => Number.isInteger(n) && n >= 0 && n < count;
   if (!Array.isArray(s?.set) || s.set.length !== count || new Set(s.set).size !== count ||
       !s.set.every(i => Number.isInteger(i) && i >= 0 && i < catalogueSize) || !slotOK(s.slot) ||
       !Array.isArray(s.answers) || s.answers.length !== count || !s.answers.every(a => typeof a === 'string' && a.length <= 160) ||
       !Array.isArray(s.checked) || s.checked.length !== count || !s.checked.every(c => typeof c === 'boolean') ||
       !Array.isArray(s.solved) || !s.solved.every(slotOK) || new Set(s.solved).size !== s.solved.length) return;
   // Sets written by PR #85 have neither notebook field.
   return {set:s.set, previous:s.previous, used:s.used, reflected:Array.isArray(s.reflected)?s.reflected.slice(0,4).map(v=>v===true):[], slot:s.slot, answers:s.answers, checked:s.checked, solved:s.solved, view:s.view, explorer:s.explorer,
    savedIds:Array.isArray(s.savedIds) ? s.savedIds.slice(0,4) : [],
    previousTimes:Array.isArray(s.previousTimes) ? s.previousTimes.slice(0,4).map(n=>Number.isSafeInteger(n)?n:0) : [],
    hadErrors:Array.isArray(s.hadErrors) ? s.hadErrors.slice(0,4) : []};
 }
 function load() {
  try {
   const s = parseStored(learningStore.getItem(learningPrefix + 'polynomial'), 32768);
   if (!s) return;
   kind = Object.hasOwn(catalogues,s.kind) ? s.kind : 'value';
   // PR #90 stored the active set at the top level and the second one under "other".
   const saved = s.sets ?? {[kind]:s, [kind === 'roots' ? 'value' : 'roots']:s.other};
   for (const key of Object.keys(sets)) sets[key] = restoreSet(saved[key],catalogues[key].length,key) || sets[key];
   state = sets[kind];
  } catch { /* The lesson also works when browser storage is unavailable. */ }
 }
 function resume() {
  if (state.view !== 'answer' && state.view !== 'practice') return;
  if (Array.isArray(state.explorer) && state.explorer.length <= maxPolynomialDegree + 1 && state.explorer.length) {
   try {
    const coefficients = state.explorer.map(parseDecimal);
    if (coefficients.every(c => Number.isFinite(decimalFinite(c)))) explorerPolynomial = coefficients;
   } catch { /* Keep the default explorer formula if the saved coefficients are invalid. */ }
  }
  setWorkshopFamily('polynomial');
  chooseView(state.view);
 }
 function title(task) {
  if (task.lesson === polynomialConstruction.task.lesson) return 'Izveido polinomu pēc saknēm un punkta · '+polynomialConstruction.prompt;
  if (task.lesson) return 'Nosaki saknes daudzkārtību · ' + polynomialMultiplicity.title;
  return 'f(x) = ' + polynomialText(task.coefficients.map(n => parseDecimal(String(n)))) + (task.behavior ? ' · Šķērso vai pieskaras?' : task.candidates ? ' · Atzīmē saknes' : ' · x = ' + exampleNumber(task.x));
 }
 function task() {
  if (historyAttempt) return historyAttempt.polynomial;
  if (catalogues[kind].length === 1) return catalogues[kind][0];
  if (kind !== 'value') {
   const [coefficients, candidates] = catalogues[kind][state.set[state.slot]];
   return kind === 'behavior' ? {coefficients:state.reflected?.[state.slot] ? coefficients.map(n=>-n) : coefficients, candidates, behavior:true} : {coefficients, candidates};
  }
  const [coefficients, x] = catalogue[state.set[state.slot]];
  return {coefficients, x};
 }
 // The notebook keeps the displayed answer, including the original value exercise spelling.
 function response() {
  return historyAttempt ? historyAttempt.answer : state.answers[state.slot];
 }
 function rootsOf(task) {
  return task.candidates.filter(x => polynomialValue(task.coefficients, x) === 0);
 }
 function behaviorAtRoots(task) {
  const roots = rootsOf(task);
  // Sample on each side without reaching the neighboring root.
  const step = Math.min(1, Math.abs(roots[1]-roots[0])/2);
  return roots.map(root => {
   const left = polynomialValue(task.coefficients, root-step);
   const right = polynomialValue(task.coefficients, root+step);
   return {root, step, left, right, expected:Math.sign(left) === Math.sign(right) ? 'touch' : 'cross'};
  });
 }
 function describePredictions(task, raw) {
  const selected = raw.split(';');
  return task.candidates.map((root,i) => 'x = ' + exampleNumber(root) + ' — ' + (predictionLabels[selected[i]] || 'Nav izvēlēts')).join(' · ');
 }
 function renderPredictions(task, viewing) {
  const selected = response().split(';');
  const groups = rootsOf(task).map((root,i) => {
   const group = document.createElement('fieldset');
   const legend = document.createElement('legend');
   legend.textContent = 'Pie saknes x = ' + exampleNumber(root);
   group.append(legend);
   for (const [value,text] of Object.entries(predictionLabels)) {
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'poly-prediction-' + i;
    input.value = value;
    input.checked = value === selected[i];
    input.disabled = viewing;
    const label = document.createElement('label');
    label.append(input,text);
    group.append(label);
   }
   return group;
  });
  predictions.replaceChildren(...groups);
 }
 function explainBehavior(task, correct, guided = true) {
  const selected = response().split(';');
  return behaviorAtRoots(task).map(({root,step,left,right,expected},i) => {
   const n = exampleNumber(root);
   if (correct) return 'Pie x = ' + n + (expected === 'cross' ? ' funkcijas vērtība maina zīmi.' :
    ' abās pusēs funkcijas vērtība ir ' + (left > 0 ? 'pozitīva.' : 'negatīva.'));
   if (selected[i] === expected) return 'Pie x = ' + n + ' izvēle ir pareiza.';
   if (!guided) return 'Pie x = ' + n + ' pārbaudi izvēli.';
   return 'Pie x = ' + n + ' salīdzini f(' + exampleNumber(root-step) + ') = ' + exampleNumber(left) +
    ' un f(' + exampleNumber(root+step) + ') = ' + exampleNumber(right) + ' ar f(' + n + ') = 0. Vai zīme mainās?';
  }).join(' ');
 }
 function grade(task) {
  if (task.lesson === polynomialConstruction.task.lesson) return polynomialConstruction.assess(response()).status;
  if (task.lesson) return polynomialMultiplicity.assess(response(),behaviorAtRoots).status;
  if (task.behavior) {
   const selected = response().split(';');
   const roots = behaviorAtRoots(task);
   if (roots.some((_,i) => !Object.hasOwn(predictionLabels, selected[i]))) return 'invalid';
   return roots.every(({expected},i) => selected[i] === expected) ? 'correct' : 'incorrect';
  }
  if (task.candidates) {
   if (!response()) return 'invalid';
   const expected = rootsOf(task).map(exampleNumber).join('; ');
   return response() === expected ? 'correct' : 'incorrect';
  }
  const y = polynomialValue(task.coefficients, task.x);
  try { return practiceNumberEquals(parsePracticeNumber(response()), parseDecimal(String(y))) ? 'correct' : 'incorrect'; }
  catch { return 'invalid'; }
 }
 function valueSteps(coefficients, decimals, x, y) {
  return valueParts(coefficients,decimals,x,y).join(' ') + '.';
 }
 function valueParts(coefficients, decimals, x, y) {
  const xText = exampleNumber(x);
  const operand = x < 0 ? '(' + xText + ')' : xText;
  const terms = coefficients.flatMap((c,i) => c ? [c * x ** (coefficients.length - 1 - i)] : []);
  const sum = terms.map((v,i) => i === 0 ? exampleNumber(v) : (v < 0 ? ' − ' : ' + ') + exampleNumber(Math.abs(v))).join('');
  return ['f(' + xText + ') = ' + polynomialText(decimals, false, operand), '= ' + sum + ' = ' + exampleNumber(y)];
 }
 function worksheetRows() {
  return sets.value.set.map(id => {
   const [coefficients, x] = catalogue[id];
   const decimals = coefficients.map(n => parseDecimal(String(n)));
   return {prompt:'f(x) = ' + polynomialText(decimals) + ', ja x = ' + exampleNumber(x), answer:valueSteps(coefficients, decimals, x, polynomialValue(coefficients,x))};
  });
 }
 function rootSteps({coefficients,candidates}) {
  const steps = document.getElementById('poly-root-steps').content.cloneNode(true);
  const body = steps.querySelector('tbody');
  const decimals = coefficients.map(n=>parseDecimal(String(n)));
  // Use the same candidate order and zero test as the answer checker.
  for (const x of candidates) {
   const y = polynomialValue(coefficients,x);
   const row = body.insertRow();
   // On a narrow screen, keep the evaluated sum and its result together.
   const [substitution,result] = valueParts(coefficients,decimals,x,y);
   const total = document.createElement('span');
   total.textContent = result;
   row.insertCell().append(substitution,' ',total);
   const verdict = document.createElement('strong');
   verdict.dataset.root = String(y===0);
   verdict.textContent = y===0 ? 'Ir sakne' : 'Nav sakne';
   row.insertCell().append(verdict);
  }
  return steps;
 }
 // Inspecting a point never changes the marked checkboxes or grade.
 // Divide by x − r until the remainder is nonzero. The catalogue uses
 // integer coefficients and lists both distinct roots of each behaviour task.
 function behaviorSteps(task) {
  const lines = document.createElement('ol');
  const step = text=>{const li=document.createElement('li');li.textContent=text;lines.append(li);};
  const n = exampleNumber, fmt = values=>polynomialText(values.map(t=>parseDecimal(String(t))));
  let rest = task.coefficients, factors = rest[0]===-1?'−':'';
  step('Lai sadalītu reizinātājos, pārbaudi katru sakni r. Ja f(r) = 0, dalot ar x − r, atlikums ir nulle.');
  for (const {root,left,right,expected,step:gap} of behaviorAtRoots(task)) {
   const factor = root===0 ? 'x' : '(x '+(root<0?'+ ':'− ')+Math.abs(root)+')';
   let power=0;
   while (rest.length>1 && polynomialValue(rest,root)===0) {
    const quotient=[rest[0]];
    for (const c of rest.slice(1,-1)) quotient.push(c+root*quotient.at(-1));
    step('Pie x = '+n(root)+' iegūst 0. ('+fmt(rest)+') ÷ '+factor+' = '+fmt(quotient)+'. Reizinot atpakaļ, iegūst dalāmo.');
    power++;
    rest=quotient;
   }
   factors+=factor+(power===2?'²':'');
   step('Pie x = '+n(root)+' reizinātājs atkārtojas '+power+(power===1?' reizi.':' reizes.')+' Tas ir saknes daudzkārtības skaitlis.');
   step('Salīdzini abas puses. f('+n(root-gap)+') = '+n(left)+', f('+n(root+gap)+') = '+n(right)+'. '+
    (expected==='cross'?'Zīme mainās, tāpēc grafiks šķērso asi.':'Zīme nemainās, tāpēc grafiks pieskaras asij.'));
  }
  step('Pārbaude. Atverot iekavas, iegūst to pašu polinomu. '+fmt(task.coefficients)+' = '+factors+'.');
  return lines;
 }
 function inspections(task,status) {
  const {coefficients,candidates,behavior} = task;
  const start = document.getElementById('poly-start'), example = document.getElementById('poly-other');
  const classroom = document.getElementById('poly-class');
  classroom.replaceChildren();
  inspector.replaceChildren();
  reflect.hidden = !behavior || !!historyAttempt || mode !== 'practice';
  start.hidden = example.hidden = !candidates;
  if (!candidates || mode !== 'practice') return;
  start.textContent = behavior ? 'Pārbaudi zīmi tuvu saknei abās pusēs. Starp sakni un pārbaudes punktu nedrīkst būt cita sakne.' :
   'Pārbaudi katru doto skaitli r. Ja f(r) = 0, tas der.';
  example.querySelector('p').textContent = behavior ?
    'Cita funkcija ir g(x) = x² − 25 = (x − 5)(x + 5). Pie saknes 5 iegūst g(4,9) = −0,99 un g(5,1) = 1,01. Zīme mainās.' :
   'Ja g(x) = x³ − 2x − 21, tad g(3) = 27 − 6 − 21 = 0. Tātad 3 ir sakne.';
  function discussion(title,text) {
   const d = document.createElement('details'), summary = document.createElement('summary');
   summary.textContent = title;
   d.append(summary,text);
   classroom.append(d);
  }
  discussion(behavior ? 'Vai −f maina šķērsošanu? Salīdzini x² − 16 un (x² − 16)².' :
    'Ja g(x) = (x − 3)(x − 4)(x − 5) un doti 3, 5, 6, kura sakne sarakstā nav dota?',
    behavior ? 'Pie ±4 pirmais grafiks šķērso asi, otrais abās vietās pieskaras. Reizinot ar −1, abas zīmes apmainās, bet secinājums saglabājas.' :
    'Sarakstā der 3 un 5. Pie 6 iegūst 6. Trūkst 4, jo g(4) = 0. Vērtē tikai dotos kandidātus.');
  discussion('Parādīt aprēķinu pa soļiem',behavior ? behaviorSteps(task) : rootSteps(task));
  classroom.lastElementChild.dataset.solution = '';
  if (!['correct','incorrect'].includes(status)) return;
  const reading = document.createElement('p');
  reading.setAttribute('aria-live','polite');
  const button = (label,action)=>{
   const b = document.createElement('button');
   b.type = 'button';
   b.textContent = label;
   b.addEventListener('click',action);
   inspector.append(b);
  };
  if (behavior) {
   const zoom = svgElement('svg',{viewBox:'0 0 350 280',role:'img','aria-label':'Tuvplāns ap sakni'});
   for (const id of ['grid','axes','points']) zoom.append(svgElement('g',{id:'near-'+id,fill:'var(--axis-label)'}));
   zoom.style.display = 'none';
   inspector.append(zoom);
   for (const {root,step} of behaviorAtRoots(task)) for (const d of [step/2,step/4]) {
    const xs = [root-d,root+d], ys = xs.map(x=>polynomialValue(coefficients,x));
    button(xs.map(exampleNumber).join(' un '),()=>{
     zoom.style.display = '';
     const limit = Math.max(...ys.map(Math.abs))*1.15;
     const axes = drawExampleAxes('near',{xMin:root-d,xMax:root+d,yMin:-limit,yMax:limit,xStep:d,yStep:gridStep(limit/3),
       separateUnits:true,xLabel:'arguments',yLabel:'f(x)'});
     const group = zoom.querySelector('#near-points');
     const line = svgElement('path',{fill:'none',stroke:'var(--curve)','stroke-width':2.5});
     group.replaceChildren(line);
     drawCurve(line,axes,coefficients);
     for (const x of [...xs,root]) group.append(svgElement('circle',{cx:axes.plotX(x),cy:axes.plotY(polynomialValue(coefficients,x)),r:4,fill:'var(--axis)'}));
     reading.textContent = xs.map((x,i)=>'f('+exampleNumber(x)+') = '+exampleNumber(ys[i])).join(', ')+
      '. Zīmes: '+ys.map(y=>y<0?'−':'+').join(' un ')+'.';
    });
   }
  } else {
   for (const x of candidates) button('x = '+exampleNumber(x),()=>{
    const y = polynomialValue(coefficients,x);
    const label = '('+exampleNumber(x)+'; '+exampleNumber(y)+')';
    reading.textContent = label;
    const axes = drawExampleAxes('poly',{xMin:-3,xMax:3,yMin:Math.min(-2,y-1),yMax:Math.max(4,y+1),
     xStep:1,yStep:1,unitGrid:true,xLabel:'arguments',yLabel:'funkcijas vērtība'});
    drawCurve(document.getElementById('poly-curve'),axes,coefficients);
    points.replaceChildren();
    drawExamplePoint(points,axes.plotX(x),axes.plotY(y),label,{dx:x<0?8:-8,dy:y>0?20:-10,anchor:x<0?'start':'end'});
   });
  }
  inspector.append(reading);
 }
 function render(preview=false,submitted=false) {
  const {slot} = state;
  const current = task();
  const pair = current.lesson === 'root-multiplicity-v1';
  const constructing = current.lesson === polynomialConstruction.task.lesson;
  const {coefficients, x, candidates} = constructing ? polynomialConstruction : pair ? polynomialMultiplicity.curves[0] : current;
  const decimals = coefficients.map(n => parseDecimal(String(n)));
  const y = candidates || constructing ? 0 : polynomialValue(coefficients, x);
  const xText = candidates || constructing ? '' : exampleNumber(x);
  type.value = constructing ? 'construction' : pair ? 'multiplicity' : current.behavior ? 'behavior' : candidates ? 'roots' : 'value';
  showPracticeReference(panel.querySelectorAll('[data-reference]'), mode === 'practice' ? type.value : '');
  type.disabled = !!historyAttempt;
  document.getElementById('poly-practice-title').textContent = type.selectedOptions[0].textContent;
  showExerciseDifficulty(type);
  selector.selectedIndex = slot;
  answer.value = candidates || constructing ? '' : response();
  const viewing = historyAttempt?.readOnly === true;
  answer.readOnly = viewing;
  panel.querySelector('button[type="submit"]').hidden = viewing;
  returnButton.hidden = !historyAttempt;
  document.getElementById('poly-worksheet').hidden = mode !== 'practice' || kind !== 'value' || !!historyAttempt;
  selector.hidden = newSet.hidden = !!historyAttempt || !!current.lesson;
  question.hidden = answer.hidden = !!candidates || constructing;
  predictions.hidden = !current.behavior;
  polynomialMultiplicity.controls.hidden = !pair;
  choices.hidden = !candidates || !!current.behavior || pair;
  polynomialConstruction.controls.hidden = !constructing;
  const selected = response().split('; ');
  if (constructing) polynomialConstruction.render(response(),viewing);
  else if (pair) polynomialMultiplicity.render(response(),viewing);
  else if (current.behavior) renderPredictions(current,viewing);
  else if (candidates) {
   const labels = candidates.map(value => {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.value = exampleNumber(value);
    box.checked = selected.includes(box.value);
    box.disabled = viewing;
    label.append(box, box.value);
    return label;
   });
   choices.querySelector('div').replaceChildren(...labels);
  } else question.textContent = 'Cik ir f(' + xText + ')?';
  const saved = !submitted && records.get(historyAttempt ? historyAttempt.savedId : state.savedIds[slot]);
  const status = historyAttempt?.status ?? saved?.status ?? (state.checked[slot] ? grade(current) : 'idle');
  const formula = document.getElementById('poly-practice-formula');
  if (constructing) formula.textContent = status === 'correct' ? polynomialConstruction.formula : polynomialConstruction.preview(response());
  else formula.textContent = pair ? polynomialMultiplicity.title : 'f(x) = ' + polynomialText(decimals);
  displayedStatus = status;
  queueMicrotask(refreshSave);
  // Keep the original explanation with the verdict. Reopening must not
  // recheck a historical response just to reconstruct an old hint.
  let detail = saved?.checkedHint ?? '';
  if (!saved && status === 'invalid') {
   if (constructing) detail = polynomialConstruction.assess(response()).hint;
   else if (pair) detail = polynomialMultiplicity.assess(response(),behaviorAtRoots).hint;
   else if (current.behavior) detail = 'Izvēlies atbildi pie katras saknes.';
   else detail = candidates ? 'Atzīmē iespējamās saknes.' : 'Ievadi skaitlisku atbildi.';
  }
  if (status === 'incorrect' && (!saved || (!detail && !current.lesson && !candidates))) {
   if (constructing) detail = polynomialConstruction.assess(response(),mode !== 'answer').hint;
   else if (pair) detail = polynomialMultiplicity.assess(response(),behaviorAtRoots,mode !== 'answer').hint;
   else if (current.behavior) detail = explainBehavior(current,false,mode !== 'answer');
   else if (candidates) {
    const wrong = candidates.find(n => selected.includes(exampleNumber(n)) && polynomialValue(coefficients,n) !== 0);
    const expected = rootsOf(current).map(exampleNumber);
    const missing = expected.filter(n => !selected.includes(n)).length;
    const hint = [];
    const right = selected.filter(n => expected.includes(n));
    if (right.length) hint.push('Pareizi atzīmētās saknes: ' + right.join('; ') + '.');
    if (wrong !== undefined && mode !== 'answer') {
     const n = exampleNumber(wrong);
     const operand = wrong < 0 ? '(' + n + ')' : n;
     hint.push('f(' + n + ') = ' + polynomialText(decimals,false,operand) + ' = ' + exampleNumber(polynomialValue(coefficients,wrong)) + '. Saknē funkcijas vērtība ir 0.');
    }
    if (wrong !== undefined && mode === 'answer') hint.push('Pārbaudi atzīmēto ' + exampleNumber(wrong) + '.');
    if (missing) hint.push(missing === 1 ? 'Atrodi vēl vienu sakni.' : 'Atrodi vēl ' + missing + ' saknes.');
    detail = hint.join(' ');
   }
   else if (mode === 'answer') detail = '';
   else if (x === -2 && sameEquation(coefficients, catalogue[0][0])) detail = 'Ievieto −2 abās x vietās un pievērs uzmanību mīnusam pirms otrā x.';
   else detail = 'Ievieto ' + xText + ' katra x vietā formulā ' + polynomialText(decimals) + '. Vispirms aprēķini pakāpi.';
  }
  displayedHint = detail;
  renderAnswerFeedback(feedback, status, detail);
  inspections(current,status);
  const prompt = constructing ? 'Izvēlies reizinātājus saknēm −2 un 1 un atrodi a, ja f(0) = −4.' :
    pair ? 'Abiem polinomiem A un B nosaki sakņu daudzkārtību un to, kā grafiks pie katras saknes saskaras ar x asi.' :
    current.behavior ? 'Funkcijai '+formula.textContent+' pie katras dotās saknes izvēlies, vai grafiks šķērso x asi vai pieskaras tai.' :
    candidates ? 'Funkcijai '+formula.textContent+' atzīmē visas saknes tikai starp dotajiem skaitļiem.' :
    'Aprēķini '+formula.textContent+', ja x = '+xText+'. Ievadi vienu skaitli.';
  const symbols = ['x ir arguments. f(x) jeb y ir rezultāts, ko iegūst, ievietojot šo x katrā formulas x vietā.',
    candidates || constructing || pair ? 'r ir sakne, ja f(r) = 0. Skaitlis virs reizinātāja (x − r) rāda, cik reižu tas atkārtojas. To sauc par saknes daudzkārtību.' :
    'Kāpinātājs rāda, cik reižu skaitli izmanto kā reizinātāju.'];
  if (!candidates && !constructing) symbols.push(
    '(−2)² = (−2) · (−2) = 4. Divi negatīvi reizinātāji dod pozitīvu rezultātu.',
    '(−2)³ = 4 · (−2) = −8. Trešais negatīvais reizinātājs maina zīmi.');
  if (constructing) symbols.push('a ir kopīgais skaitliskais reizinātājs. Dotā punkta y vērtību dala ar pārējo reizinātāju reizinājumu, ja tas nav nulle.');
  const calculation = constructing ? [
    'Sakne −2 dod x + 2. Sakne 1 atkārtojas divreiz, tātad vajag (x − 1)².',
    'Punktā (0; −4) ievieto x = 0 un y = −4. Iegūst −4 = a · 2 · (−1)².',
    'Tā kā (−1)² = 1, dalām ar 2. Iegūst a = −2.',
    'Pārbaude. '+polynomialConstruction.formula+' pie x = 0 dod −2 · 2 · 1 = −4.'] :
    pair ? ['No katra reizinātāja atrodi x, kas to pārvērš par nulli. Pie x = −2 faktors x + 2 maina zīmi.',
      'Pie 1 kvadrāts paliek pozitīvs abās pusēs, bet kubs maina zīmi, jo trešais reizinātājs ir ar citu zīmi.',
      polynomialMultiplicity.solution()] : candidates ? null :
    ['Negatīvu x liec iekavās, lai pakāpe attiektos uz visu skaitli.',...valueParts(coefficients,decimals,x,y),
     'Pārbaudi punktu ('+xText+'; '+exampleNumber(y)+') grafikā.'];
  const guide = guideBefore(document.getElementById('poly-value-form'),prompt,
    mode==='practice'?symbols:null,mode==='practice'?calculation:null,
    mode==='practice' && (!candidates || pair) ? 'Citai funkcijai g(x) = (x − 5)² ir g(−2) = 49. Sakne 5 ir divkārša.' : null);
  const nextSkill = nextPracticeSkill(skillsById.get(type.selectedOptions[0].dataset.skill));
  nextLink.hidden = mode !== 'practice' || status !== 'correct' || !nextSkill;
  if (!nextLink.hidden) {
   nextLink.href = nextSkill.href;
   nextLink.textContent = 'Nākamā prasme — ' + nextSkill.name;
  }
  updateSetCounter(state.solved.length, state.set.length);
  worked.textContent = '';
  points.replaceChildren();
  const showPair = pair && (status === 'correct' || preview);
  document.getElementById('poly-pair-key').hidden = !showPair;
  const secondCurve = document.getElementById('poly-curve-b');
  secondCurve.removeAttribute('d');
  const showGraph = current.lesson ? status === 'correct' : mode !== 'answer' && (!current.behavior || status === 'correct');
  if (mode==='practice' && !showGraph) {
   const toggle = document.createElement('button');
   toggle.type='button';
   toggle.className='work-button';
   toggle.textContent=preview?'Paslēpt grafiku':'Aplūkot grafiku';
   toggle.addEventListener('click',()=>{
    if (!preview && !confirmSolution(['polynomial',current,'graph'])) return;
    render(!preview);
    document.querySelector('#poly-value-form').previousElementSibling.querySelector('button').focus();
   });
   guide.prepend(toggle);
  }
  graph.style.display = showGraph || preview ? '' : 'none';
  gridControls.hidden = !showGraph || type.value !== 'roots';
  updateRootGrid();
  if (!showGraph && !preview) return;
  const step = Math.max(2, Math.ceil((Math.abs(y) + 1) / 4));
  const reflected = current.behavior && coefficients[0] < 0;
  const bounds = constructing ? {yMin:-10,yMax:6,yStep:2} : {
   yMin:candidates ? (reflected ? -4 : -2) : -4*step,
   yMax:candidates ? (reflected ? 2 : 4) : 4*step, yStep:candidates ? 1 : 2*step
  };
  if (current.behavior && coefficients.length!==4) Object.assign(bounds,{yMin:-5,yMax:5});
  const axes = drawExampleAxes('poly', {...bounds,xMin:-3,xMax:3,xStep:1,unitGrid:type.value==='roots',xLabel:'arguments',yLabel:'funkcijas vērtība'});
  drawCurve(document.getElementById('poly-curve'),axes,coefficients);
  if (constructing) {
   polynomialConstruction.showSolution(points,axes,worked,mode === 'practice');
   return;
  }
  if (showPair) {
   drawCurve(secondCurve,axes,polynomialMultiplicity.curves[1].coefficients);
   if (mode !== 'answer') worked.textContent = polynomialMultiplicity.solution();
  }
  if (status !== 'correct') return;
  if (candidates) {
   const roots = rootsOf(pair ? polynomialMultiplicity.curves[0] : current);
   roots.forEach((root,i) => {
    drawExamplePoint(points, axes.plotX(root), axes.plotY(0), '(' + exampleNumber(root) + '; 0)',
     {dx:i === 0 ? -8 : 0, dy:i % 2 ? 22 : -12, anchor:i === 0 ? 'end' : 'middle'});
   });
   if (pair) return;
   if (current.behavior) {
    worked.textContent = explainBehavior(current,true);
    return;
   }
   // A cubic's double root is a turning point on the axis.
   const [a,b,c] = coefficients;
   const touching = roots.find(x => polynomialValue([3*a,2*b,c],x) === 0 && 6*a*x + 2*b !== 0);
   if (touching !== undefined) {
    const n = exampleNumber(touching);
    worked.textContent = 'Pie x = ' + n + ' grafiks pieskaras x asij. Arī ' + n + ' ir sakne, jo f(' + n + ') = 0.';
   }
   return;
  }
  worked.textContent = valueSteps(coefficients, decimals, x, y);
  drawExamplePoint(points, axes.plotX(x), axes.plotY(y), '(' + xText + '; ' + exampleNumber(y) + ')',
   x > 0 ? {dx:-11, dy:-8, anchor:'end'} : {dx:11, dy:12});
 }
 function drawCurve(element,axes,coefficients) {
  const path = [];
  // Keep the curve accurate near its roots when equal units widen the x interval.
  const samples = Math.min(1200, Math.max(300, Math.ceil((axes.xMax-axes.xMin)*50)));
  for (let i=0; i<=samples; i++) {
   const at = axes.xMin + (axes.xMax-axes.xMin)*i/samples;
   path.push((i ? 'L' : 'M') + axes.plotX(at) + ' ' + axes.plotY(polynomialValue(coefficients, at)));
  }
  element.setAttribute('d',path.join(' '));
 }
 function show(nextMode, persist = true) {
  if (!mode && !nextMode) return;
  mode = nextMode;
  panel.hidden = !mode;
  if (mode) {
   picker.append(setProgress, newSet);
   render();
  } else {
   historyAttempt = null;
   newSet.hidden = false;
   document.getElementById('return-to-set').before(setProgress);
   document.getElementById('share-root-set').before(newSet);
   renderSetProgress();
  }
  if (persist && !historyAttempt) save();
 }
 function generate() {
  const others = state.answers.some((answer,i)=>i!==state.slot && answer && !state.savedIds[i]);
  guardWork(replaceSet,{replaceSet:true,others});
 }
 function replaceSet() {
  const available = catalogues[kind].map((_,i) => i).filter(i => !state.set.includes(i));
  state = sets[kind] = pools[kind] ? nextGroup(kind,state) : fresh(Array.from({length:4}, () => drawItem(available)));
  render();
  save();
 }
 function open(id, work, retry) {
  polynomialRunOpen = false;
  historyAttempt = {...work, answer:retry ? '' : work.answer, status:retry ? 'idle' : work.status,
   readOnly:!retry, hadErrors:!retry && work.hadErrors, savedId:retry ? null : id};
  if (workshop.dataset.family !== 'polynomial') setWorkshopFamily('polynomial');
  chooseView(retry ? 'practice' : work.mode);
  if (retry && work.polynomial.lesson === polynomialConstruction.task.lesson) polynomialConstruction.controls.querySelector('select').focus();
  else if (retry && work.polynomial.lesson) polynomialMultiplicity.controls.querySelector('select').focus();
  else if (work.polynomial.lesson) returnButton.focus();
  else if (retry && work.polynomial.behavior) predictions.querySelector('input').focus();
  else if (retry && work.polynomial.candidates) choices.querySelector('input').focus();
  else if (!work.polynomial.candidates) answer.focus();
  else returnButton.focus();
 }
 returnButton.addEventListener('click', () => guardWork(()=>{
  historyAttempt = null;
  chooseView(state.view || mode);
  (selector.hidden ? type : selector).focus();
 }));
 // Capture what was already graded on screen. Saving must not call grade().
 function currentAttempt() {
  const prior = historyAttempt ? historyAttempt.savedId : state.savedIds[state.slot];
  if (prior && records.has(prior)) return records.get(prior);
  return {polynomial:task(), answer:response(), status:displayedStatus, mode, kind:'draft',
   ...(displayedHint ? {checkedHint:displayedHint} : {}),
   savedTime:historyAttempt ? historyAttempt.savedTime : state.previousTimes?.[state.slot],
   hadErrors:historyAttempt ? historyAttempt.hadErrors : !!state.hadErrors[state.slot],
   notes:'', noRoots:false, ...emptyExtras};
 }
 function markSaved(id) {
  if (historyAttempt) historyAttempt.savedId = id;
  else {
   state.savedIds[state.slot] = id;
   save();
  }
 }
 function otherDrafts() {
  return Object.values(sets).some(group=>group.answers.some((answer,i)=>
   (answer || group.checked[i]) && !group.savedIds[i] && (historyAttempt || !mode || group!==state || i!==state.slot)));
 }
 reflect.addEventListener('click',()=>guardWork(()=>{
  state.reflected ??= [];
  state.reflected[state.slot] = !state.reflected[state.slot];
  state.checked[state.slot] = false;
  state.answers[state.slot] = '';
  state.savedIds[state.slot] = null;
  if (state.previousTimes) state.previousTimes[state.slot] = null;
  render();
  save();
 }));
 selector.addEventListener('change', () => {
  state.slot = selector.selectedIndex;
  render();
  save();
 });
 function selectExercise(exercise) {
  historyAttempt = null;
  kind = exercise;
  state = sets[kind];
  render();
  save();
 }
 type.addEventListener('change', () => {
  if (type.value === 'reserve') {
   const skill = practiceSkills.find(item=>item.exercise==='reserve');
   history.pushState(null,'',skill.href);
   openPracticeSkill(skill);
   return;
  }
  selectExercise(type.value);
  // Keep a copied skill URL in sync when the learner uses the exercise selector.
  if (practiceSkills.some(skill => skill.href === location.hash)) {
   const skill = polynomialSkills.find(item => item.exercise === kind);
   history.replaceState(history.state, '', skill.href);
  }
 });
 answer.addEventListener('input', () => edit(answer.value));
 choices.addEventListener('input', () => {
  edit(Array.from(choices.querySelectorAll('input:checked'), box => box.value).join('; '));
 });
 predictions.addEventListener('input', () => {
  const groups = predictions.querySelectorAll('fieldset');
  edit(Array.from(groups,group => group.querySelector('input:checked')?.value || '').join(';'));
  graph.style.display = 'none';
 });
 polynomialMultiplicity.controls.addEventListener('input', () => {
  edit(polynomialMultiplicity.read());
  graph.style.display = 'none';
  document.getElementById('poly-pair-key').hidden = true;
 });
 polynomialConstruction.controls.addEventListener('input', () => {
  edit(polynomialConstruction.read());
  document.getElementById('poly-practice-formula').textContent = polynomialConstruction.preview(response());
  graph.style.display = 'none';
 });
 function edit(value) {
  inspector.replaceChildren();
  if (historyAttempt) {
   historyAttempt.answer = value;
   historyAttempt.status = 'idle';
   if (historyAttempt.savedId) {
    historyAttempt.hadErrors = false;
    historyAttempt.savedTime = records.get(historyAttempt.savedId)?.time;
   }
   historyAttempt.savedId = null;
  } else {
   if (state.savedIds[state.slot]) {
    state.hadErrors[state.slot] = false;
    state.previousTimes ??= [];
    state.previousTimes[state.slot] = records.get(state.savedIds[state.slot])?.time;
   }
   state.savedIds[state.slot] = null;
   state.answers[state.slot] = value;
   state.checked[state.slot] = false;
  }
  displayedStatus = 'idle';
  displayedHint = '';
  queueMicrotask(refreshSave);
  nextLink.hidden = true;
  editFeedback(feedback);
  worked.textContent = '';
  points.replaceChildren();
  if (!historyAttempt) save();
 }
 document.getElementById('poly-value-form').addEventListener('submit', event => {
  event.preventDefault();
  if (historyAttempt?.readOnly) return;
  const status = grade(task());
  // Checking an already saved draft adds a grade to a new version.
  if (status!==displayedStatus && currentAttempt().kind==='saved') edit(response());
  if (historyAttempt) {
   historyAttempt.status = status;
   if (status === 'incorrect') historyAttempt.hadErrors = true;
  } else {
   state.checked[state.slot] = true;
   if (status === 'incorrect') state.hadErrors[state.slot] = true;
   if (status === 'correct' && !state.solved.includes(state.slot)) state.solved.push(state.slot);
   save();
  }
  render(false,true);
  learningAnalytics?.action('check-answer');
 });
 return {currentAttempt, markSaved, otherDrafts, show, load, resume, open, selectExercise, title, worksheetRows, describePredictions, generate, visible:() => !panel.hidden, reset() { show(null, false); kind = 'value'; sets = initialSets(); state = sets[kind]; }};
})();

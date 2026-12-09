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
 const catalogues = {value:catalogue, roots:rootCatalogue, behavior:behaviorCatalogue, multiplicity:[polynomialMultiplicity.task], construction:[polynomialConstruction.task]};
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
 const saveButton = document.getElementById('poly-save');
 const saveStatus = document.getElementById('poly-save-status');
 const returnButton = document.getElementById('poly-return');
 let historyAttempt = null;
 const feedback = document.getElementById('poly-feedback');
 const nextLink = document.getElementById('poly-next-skill');
 const worked = document.getElementById('poly-worked');
 const points = document.getElementById('poly-points');
 const graph = panel.querySelector('svg');
 let mode = null;
 let kind = 'value';
 let sets = initialSets();
 function initialSets() {
  return {value:fresh([0,1,2,3]), roots:fresh([0,1,2,3]), behavior:fresh([0,1,2,3]), multiplicity:fresh([0]), construction:fresh([0])};
 }
 let state = sets[kind];

 function fresh(set) {
  return {set, slot:0, answers:set.map(() => ''), checked:set.map(() => false), solved:[], view:null, savedIds:[], hadErrors:[]};
 }
 function save() {
  state.view = mode;
  state.explorer = explorerPolynomial.map(({n,e}) => n.toString() + 'e' + e);
  try { localStorage.setItem(learningPrefix + 'polynomial', JSON.stringify({kind, sets})); }
  catch { storageWarning.textContent = 'Neizdevās saglabāt polinoma vingrinājumus šajā pārlūkā.'; }
 }
 function restoreSet(s, catalogueSize) {
   const count = Math.min(4,catalogueSize);
   const slotOK = n => Number.isInteger(n) && n >= 0 && n < count;
   if (!Array.isArray(s?.set) || s.set.length !== count || new Set(s.set).size !== count ||
       !s.set.every(i => Number.isInteger(i) && i >= 0 && i < catalogueSize) || !slotOK(s.slot) ||
       !Array.isArray(s.answers) || s.answers.length !== count || !s.answers.every(a => typeof a === 'string' && a.length <= 160) ||
       !Array.isArray(s.checked) || s.checked.length !== count || !s.checked.every(c => typeof c === 'boolean') ||
       !Array.isArray(s.solved) || !s.solved.every(slotOK) || new Set(s.solved).size !== s.solved.length) return;
   // Sets written by PR #85 have neither notebook field.
   return {set:s.set, slot:s.slot, answers:s.answers, checked:s.checked, solved:s.solved, view:s.view, explorer:s.explorer,
    savedIds:Array.isArray(s.savedIds) ? s.savedIds.slice(0,4) : [],
    hadErrors:Array.isArray(s.hadErrors) ? s.hadErrors.slice(0,4) : []};
 }
 function load() {
  try {
   const s = parseStored(localStorage.getItem(learningPrefix + 'polynomial'), 32768);
   if (!s) return;
   kind = Object.hasOwn(catalogues,s.kind) ? s.kind : 'value';
   // PR #90 stored the active set at the top level and the second one under "other".
   const saved = s.sets ?? {[kind]:s, [kind === 'roots' ? 'value' : 'roots']:s.other};
   for (const key of Object.keys(sets)) sets[key] = restoreSet(saved[key],catalogues[key].length) || sets[key];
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
   return kind === 'behavior' ? {coefficients, candidates, behavior:true} : {coefficients, candidates};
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
  const xText = exampleNumber(x);
  const operand = x < 0 ? '(' + xText + ')' : xText;
  const terms = coefficients.flatMap((c,i) => c ? [c * x ** (coefficients.length - 1 - i)] : []);
  const sum = terms.map((v,i) => i === 0 ? exampleNumber(v) : (v < 0 ? ' − ' : ' + ') + exampleNumber(Math.abs(v))).join('');
  return 'f(' + xText + ') = ' + polynomialText(decimals, false, operand) + ' = ' + sum + ' = ' + exampleNumber(y) + '.';
 }
 function worksheetRows() {
  return sets.value.set.map(id => {
   const [coefficients, x] = catalogue[id];
   const decimals = coefficients.map(n => parseDecimal(String(n)));
   return {prompt:'f(x) = ' + polynomialText(decimals) + ', ja x = ' + exampleNumber(x), answer:valueSteps(coefficients, decimals, x, polynomialValue(coefficients,x))};
  });
 }
 function render() {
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
  const status = historyAttempt ? historyAttempt.status : state.checked[slot] ? grade(current) : 'idle';
  const formula = document.getElementById('poly-practice-formula');
  if (constructing) formula.textContent = status === 'correct' ? polynomialConstruction.formula : polynomialConstruction.preview(response());
  else formula.textContent = pair ? polynomialMultiplicity.title : 'f(x) = ' + polynomialText(decimals);
  saveButton.hidden = viewing;
  const savedId = historyAttempt ? historyAttempt.savedId : state.savedIds[slot];
  saveButton.disabled = status === 'idle' || storedIds.has(savedId);
  saveStatus.textContent = viewing ? 'Saglabātais mēģinājums.' :
   storedIds.has(savedId) ? 'Mēģinājums saglabāts sadaļā «Mani risinājumi».' : '';
  let detail = '';
  if (status === 'invalid') {
   if (constructing) detail = polynomialConstruction.assess(response()).hint;
   else if (pair) detail = polynomialMultiplicity.assess(response(),behaviorAtRoots).hint;
   else if (current.behavior) detail = 'Izvēlies atbildi pie katras saknes.';
   else detail = candidates ? 'Atzīmē iespējamās saknes.' : 'Ievadi skaitlisku atbildi.';
  }
  if (status === 'incorrect') {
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
  renderAnswerFeedback(feedback, status, detail);
  const nextSkill = polynomialSkills[polynomialSkills.findIndex(skill => skill.exercise === type.value) + 1];
  nextLink.hidden = mode !== 'practice' || status !== 'correct' || !nextSkill;
  if (!nextLink.hidden) {
   nextLink.href = nextSkill.href;
   nextLink.textContent = 'Nākamā prasme — ' + nextSkill.name;
  }
  updateSetCounter(state.solved.length, state.set.length);
  worked.textContent = '';
  points.replaceChildren();
  const showPair = pair && status === 'correct';
  document.getElementById('poly-pair-key').hidden = !showPair;
  const secondCurve = document.getElementById('poly-curve-b');
  secondCurve.removeAttribute('d');
  const showGraph = current.lesson ? status === 'correct' : mode !== 'answer' && (!current.behavior || status === 'correct');
  graph.style.display = showGraph ? '' : 'none';
  if (!showGraph) return;
  const step = Math.max(2, Math.ceil((Math.abs(y) + 1) / 4));
  const reflected = current.behavior && coefficients[0] < 0;
  const bounds = constructing ? {yMin:-10,yMax:6,yStep:2} : {
   yMin:candidates ? (reflected ? -4 : -2) : -4*step,
   yMax:candidates ? (reflected ? 2 : 4) : 4*step, yStep:candidates ? 1 : 2*step
  };
  const axes = drawExampleAxes('poly', {...bounds,xMin:-3,xMax:3,xStep:1,xLabel:'arguments',yLabel:'funkcijas vērtība'});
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
  const available = catalogues[kind].map((_,i) => i).filter(i => !state.set.includes(i));
  state = sets[kind] = fresh(Array.from({length:4}, () => drawItem(available)));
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
 returnButton.addEventListener('click', () => {
  historyAttempt = null;
  chooseView(state.view || mode);
  (selector.hidden ? type : selector).focus();
 });
 saveButton.addEventListener('click', () => {
  const polynomial = task();
  const status = historyAttempt ? historyAttempt.status : grade(polynomial);
  if (saveButton.disabled || historyAttempt?.readOnly || status === 'idle') return;
  const priorId = historyAttempt ? historyAttempt.savedId : state.savedIds[state.slot];
  const id = records.has(priorId) ? priorId : snapshotAttempt({
   polynomial, answer:response(), status, mode, hadErrors:historyAttempt ? historyAttempt.hadErrors : !!state.hadErrors[state.slot],
   notes:'', noRoots:false, ...emptyExtras
  });
  if (historyAttempt) historyAttempt.savedId = id;
  else state.savedIds[state.slot] = id;
  const written = persistWork();
  if (!historyAttempt) save();
  render();
  if (!written) saveStatus.textContent = storageWarning.textContent;
  renderNotebook();
 });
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
 choices.addEventListener('change', () => {
  edit(Array.from(choices.querySelectorAll('input:checked'), box => box.value).join('; '));
 });
 predictions.addEventListener('change', () => {
  const groups = predictions.querySelectorAll('fieldset');
  edit(Array.from(groups,group => group.querySelector('input:checked')?.value || '').join(';'));
  graph.style.display = 'none';
 });
 polynomialMultiplicity.controls.addEventListener('change', () => {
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
  if (historyAttempt) {
   historyAttempt.answer = value;
   historyAttempt.status = 'idle';
   if (historyAttempt.savedId) historyAttempt.hadErrors = false;
   historyAttempt.savedId = null;
  } else {
   if (state.savedIds[state.slot]) state.hadErrors[state.slot] = false;
   state.savedIds[state.slot] = null;
   state.answers[state.slot] = value;
   state.checked[state.slot] = false;
  }
  saveButton.disabled = true;
  saveStatus.textContent = '';
  nextLink.hidden = true;
  feedback.textContent = worked.textContent = '';
  points.replaceChildren();
  if (!historyAttempt) save();
 }
 document.getElementById('poly-value-form').addEventListener('submit', event => {
  event.preventDefault();
  if (historyAttempt?.readOnly) return;
  const status = grade(task());
  if (historyAttempt) {
   historyAttempt.status = status;
   if (status === 'incorrect') historyAttempt.hadErrors = true;
  } else {
   state.checked[state.slot] = true;
   if (status === 'incorrect') state.hadErrors[state.slot] = true;
   if (status === 'correct' && !state.solved.includes(state.slot)) state.solved.push(state.slot);
   save();
  }
  render();
  learningAnalytics?.action('check-answer');
 });
 return {show, load, resume, open, selectExercise, title, worksheetRows, describePredictions, generate, visible:() => !panel.hidden, reset() { show(null, false); kind = 'value'; sets = initialSets(); state = sets[kind]; }};
})();

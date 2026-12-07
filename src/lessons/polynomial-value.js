// The catalogue IDs are stored on this device. Append new tasks to keep saved sets valid.
const polynomialExercise = (() => {
 const catalogue = [
  [[1,0,-1,0], -2], [[1,0,2,1], 2], [[2,0,-3,4], 0], [[1,0,1,0], 0.5],
  [[1,0,1,2], -1], [[2,0,-1,3], 1], [[1,0,-2,4], 2], [[1,0,-2,1], 0.5],
  [[-1,0,2,3], -2], [[2,0,1,4], 0], [[1,0,-3,2], 1], [[2,0,-1,1], -0.5]
 ];
 const panel = document.getElementById('poly-practice');
 const selector = document.getElementById('poly-choice');
 const picker = document.getElementById('poly-picker');
 const newSet = document.getElementById('new-exercise-set');
 const answer = document.getElementById('poly-answer');
 const feedback = document.getElementById('poly-feedback');
 const worked = document.getElementById('poly-worked');
 const points = document.getElementById('poly-points');
 const graph = panel.querySelector('svg');
 let mode = null;
 let state = fresh([0,1,2,3]);

 function fresh(set) {
  return {set, slot:0, answers:set.map(() => ''), checked:set.map(() => false), solved:[], view:null};
 }
 function save() {
  state.view = mode;
  state.explorer = explorerPolynomial.map(({n,e}) => n.toString() + 'e' + e);
  try { localStorage.setItem(learningPrefix + 'polynomial', JSON.stringify(state)); }
  catch { storageWarning.textContent = 'Neizdevās saglabāt polinoma vingrinājumus šajā pārlūkā.'; }
 }
 function load() {
  try {
   const s = parseStored(localStorage.getItem(learningPrefix + 'polynomial'), 32768);
   const slotOK = n => Number.isInteger(n) && n >= 0 && n < 4;
   if (!Array.isArray(s?.set) || s.set.length !== 4 || new Set(s.set).size !== 4 ||
       !s.set.every(i => Number.isInteger(i) && i >= 0 && i < catalogue.length) || !slotOK(s.slot) ||
       !Array.isArray(s.answers) || s.answers.length !== 4 || !s.answers.every(a => typeof a === 'string' && a.length <= 160) ||
       !Array.isArray(s.checked) || s.checked.length !== 4 || !s.checked.every(c => typeof c === 'boolean') ||
       !Array.isArray(s.solved) || !s.solved.every(slotOK) || new Set(s.solved).size !== s.solved.length) return;
   state = s;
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
 function grade(y) {
  try { return practiceNumberEquals(parsePracticeNumber(answer.value), parseDecimal(String(y))) ? 'correct' : 'incorrect'; }
  catch { return 'invalid'; }
 }
 function render() {
  const {slot} = state;
  const [coefficients, x] = catalogue[state.set[slot]];
  const decimals = coefficients.map(n => parseDecimal(String(n)));
  const y = polynomialValue(coefficients, x);
  const xText = exampleNumber(x);
  selector.selectedIndex = slot;
  answer.value = state.answers[slot];
  panel.querySelector('label[for="poly-answer"]').textContent = 'Cik ir f(' + xText + ')?';
  document.getElementById('poly-practice-formula').textContent = 'f(x) = ' + polynomialText(decimals);
  const status = state.checked[slot] ? grade(y) : 'idle';
  feedback.textContent = '';
  if (status === 'correct') feedback.textContent = 'Pareizi!';
  if (status === 'invalid') feedback.textContent = 'Ievadi skaitlisku atbildi.';
  if (status === 'incorrect') {
   if (mode === 'answer') feedback.textContent = feedbackMessages.incorrect;
   else if (state.set[slot] === 0) feedback.textContent = 'Ievieto −2 abās x vietās un pievērs uzmanību mīnusam pirms otrā x.';
   else feedback.textContent = 'Ievieto ' + xText + ' katra x vietā formulā ' + polynomialText(decimals) + '. Vispirms aprēķini pakāpi.';
  }
  updateSetCounter(state.solved.length, state.set.length);
  worked.textContent = '';
  points.replaceChildren();
  graph.style.display = mode === 'answer' ? 'none' : '';
  if (mode === 'answer') return;
  const step = Math.max(2, Math.ceil((Math.abs(y) + 1) / 4));
  const axes = drawExampleAxes('poly', {xMin:-3, xMax:3, yMin:-4*step, yMax:4*step, xStep:1, yStep:2*step,
   xLabel:'arguments', yLabel:'funkcijas vērtība'});
  const path = [];
  for (let i=0; i<=300; i++) {
   const at = axes.xMin + (axes.xMax-axes.xMin)*i/300;
   path.push((i ? 'L' : 'M') + axes.plotX(at) + ' ' + axes.plotY(polynomialValue(coefficients, at)));
  }
  document.getElementById('poly-curve').setAttribute('d', path.join(' '));
  if (status !== 'correct') return;
  const operand = x < 0 ? '(' + xText + ')' : xText;
  const terms = coefficients.flatMap((c,i) => c ? [c * x ** (coefficients.length - 1 - i)] : []);
  const sum = terms.map((v,i) => i === 0 ? exampleNumber(v) : (v < 0 ? ' − ' : ' + ') + exampleNumber(Math.abs(v))).join('');
  worked.textContent = 'f(' + xText + ') = ' + polynomialText(decimals, false, operand) + ' = ' + sum + ' = ' + exampleNumber(y) + '.';
  drawExamplePoint(points, axes.plotX(x), axes.plotY(y), '(' + xText + '; ' + exampleNumber(y) + ')',
   x > 0 ? {dx:-11, dy:-8, anchor:'end'} : {dx:11, dy:12});
 }
 function show(nextMode, persist = true) {
  if (!mode && !nextMode) return;
  mode = nextMode;
  panel.hidden = !mode;
  if (mode) {
   picker.append(setProgress, newSet);
   render();
  } else {
   document.getElementById('return-to-set').before(setProgress);
   document.getElementById('share-root-set').before(newSet);
   renderSetProgress();
  }
  if (persist) save();
 }
 function generate() {
  const available = catalogue.map((_,i) => i).filter(i => !state.set.includes(i));
  state = fresh(Array.from({length:4}, () => drawItem(available)));
  render();
  save();
 }
 selector.addEventListener('change', () => {
  state.slot = selector.selectedIndex;
  render();
  save();
 });
 answer.addEventListener('input', () => {
  state.answers[state.slot] = answer.value;
  state.checked[state.slot] = false;
  feedback.textContent = worked.textContent = '';
  points.replaceChildren();
  save();
 });
 document.getElementById('poly-value-form').addEventListener('submit', event => {
  event.preventDefault();
  const [coefficients,x] = catalogue[state.set[state.slot]];
  state.checked[state.slot] = true;
  if (grade(polynomialValue(coefficients,x)) === 'correct' && !state.solved.includes(state.slot)) state.solved.push(state.slot);
  render();
  save();
  learningAnalytics?.action('check-answer');
 });
 return {show, load, resume, generate, visible:() => !panel.hidden, reset() { show(null, false); state = fresh([0,1,2,3]); }};
})();

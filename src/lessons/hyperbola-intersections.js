// This comparison has its own axes and keeps the student's explorer coefficients and practice set intact.
const crossingCard = document.getElementById('intersection-card');
const crossingSlider = document.getElementById('intersection-slider');
const crossingQuestion = document.getElementById('intersection-question');
const crossingGuess = document.getElementById('intersection-guess');
const crossingSteps = document.getElementById('intersection-steps');
let practiceIntercept = 5, crossingMode;

function crossingPointLabel({x, y}) {
 return '('+exampleNumber(x)+'; '+exampleNumber(y)+')';
}

function renderCrossing(checked = false) {
 const practice = crossingMode === 'practice';
 const b = practice ? practiceIntercept : Number(crossingSlider.value);
 const {d, points} = lineIntersections(b);
 const labels = points.map(crossingPointLabel).join(' un ');
 const finding = ['Krustpunktu nav.', 'Viens pieskaršanās punkts '+labels+'.', 'Divi krustpunkti '+labels+'.'][points.length];
 const equations = 'y = 4/x un y = −x + '+b;
 document.getElementById('intersection-b').value = String(b);
 document.getElementById('intersection-equations').textContent = equations;
 const result = document.getElementById('intersection-result');
 const reveal = !practice || checked;
 document.getElementById('intersection-answer').hidden = !reveal;
 result.textContent = '';
 if (!reveal) return;
 const calculation = 'D = '+exampleNumber(d)+'. '+finding;
 if (practice) {
  const correct = Number(crossingGuess.value) === points.length;
  renderAnswerFeedback(result, correct ? 'correct' : 'incorrect',
   (correct ? 'Pareizi! ' : 'Pārbaudi diskriminanta zīmi. ') + calculation);
 } else {
  result.classList.remove('answer-feedback');
  delete result.dataset.state;
  result.textContent = calculation;
 }
 document.getElementById('intersection-graph-title').textContent = equations+'. '+finding;
 const explanation = [
  'Krustpunktā abām funkcijām ir vienāds y, tāpēc 4/x = −x + '+b+'.',
  'Pie x ≠ 0 drīkstam abas puses reizināt ar x. Iegūstam 4 = −x² + '+b+'x, tātad x² − '+b+'x + 4 = 0.',
  'Diskriminants D = (−'+b+')² − 4 · 1 · 4 = '+b*b+' − 16 = '+exampleNumber(d)+'.',
  d < 0 ? 'D < 0, tāpēc vienādojumam nav reālu sakņu. Nevienā punktā taisnei un hiperbolai nav vienādu koordinātu.' :
  d === 0 ? 'D = 0 dod vienu sakni x = '+b+' ÷ 2 = '+points[0].x+'. Tad y = 4/'+points[0].x+' = '+points[0].y+'. Taisne pieskaras hiperbolai punktā '+labels+'.' :
  'D > 0 dod divas saknes: x = ('+b+' ± '+Math.sqrt(d)+') ÷ 2, tātad x = '+points[0].x+' vai '+points[1].x+'. Ievietojot tās formulā y = 4/x, iegūstam punktus '+labels+'.'
 ];
 crossingSteps.querySelector('ol').replaceChildren(...explanation.map(text => {
  const li = document.createElement('li'); li.textContent = text; return li;
 }));
 const view = drawExampleAxes('intersection',{xMin:-6,xMax:6,yMin:-6,yMax:6,xStep:2,yStep:2,xLabel:'arguments',yLabel:'vērtība'});
 const {plotX,plotY} = view;
 document.getElementById('intersection-curve').setAttribute('d',
  [-1,1].map(sign => hyperbolaBranch(4,sign,view,plotX,plotY)).join(' '));
 document.getElementById('intersection-line').setAttribute('d',
  'M'+plotX(b-view.yMax)+' '+plotY(view.yMax)+' L'+plotX(view.xMax)+' '+plotY(b-view.xMax));
 const markers = document.getElementById('intersection-points');
 markers.replaceChildren();
 for (const point of points) {
  const {x,y} = point;
  drawExamplePoint(markers,plotX(x),plotY(y),crossingPointLabel(point), x>2 ? {dx:-7,dy:19,anchor:'end'} : {});
 }
}
function setCrossingMode(mode) {
 if (mode === crossingMode) return;
 crossingMode = mode;
 const practice = mode !== 'explore';
 document.getElementById(practice ? 'intersection-practice-slot' : 'intersection-explore-slot').append(crossingCard);
 crossingCard.open = false;
 crossingSteps.open = false;
 crossingQuestion.hidden = !practice;
 document.getElementById('intersection-slider-row').hidden = practice;
 crossingGuess.value = '';
 document.getElementById('intersection-answer').hidden = practice;
 document.getElementById('intersection-result').textContent = '';
}
crossingCard.addEventListener('toggle', () => { if (crossingCard.open) renderCrossing(); });
crossingSlider.addEventListener('input', event => { event.stopPropagation(); renderCrossing(); });
crossingGuess.addEventListener('change', () => { crossingSteps.open=false; renderCrossing(); });
crossingQuestion.addEventListener('submit', event => {
 event.preventDefault();
 if (!crossingGuess.value) {
  renderAnswerFeedback(document.getElementById('intersection-result'), 'empty', 'Izvēlies krustpunktu skaitu.');
  return;
 }
 renderCrossing(true);
 crossingSteps.open = true;
});
document.getElementById('intersection-next').addEventListener('click', () => {
 practiceIntercept = practiceIntercept === 5 ? 3 : practiceIntercept + 1;
 crossingGuess.value = '';
 crossingSteps.open = false;
 renderCrossing();
 crossingGuess.focus();
});

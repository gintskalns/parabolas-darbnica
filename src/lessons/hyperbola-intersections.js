// This comparison has its own axes and keeps the student's explorer coefficients and practice set intact.
const crossingCard = document.getElementById('intersection-card');
const crossingSlider = document.getElementById('intersection-slider');
const crossingQuestion = document.getElementById('intersection-question');
const crossingGuess = document.getElementById('intersection-guess');
const crossingSteps = document.getElementById('intersection-steps');
let practiceIntercept = 5, crossingMode;

function lineIntersections(b) {
 const d = b*b - 16;
 const roots = d < 0 ? [] : d === 0 ? [b/2] : [(b-Math.sqrt(d))/2, (b+Math.sqrt(d))/2];
 const points = roots.map(x => ({x, y:b-x}));
 return {d, points};
}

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
 const verdict = !practice ? '' : Number(crossingGuess.value) === points.length ? 'Pareizi! ' : 'Pārbaudi diskriminanta zīmi. ';
 result.textContent = verdict + 'D = '+exampleNumber(d)+'. '+finding;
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
 const view = {xMin:-6, xMax:6, yMin:-6, yMax:6};
 const {plotX,plotY} = drawExampleAxes('intersection',{...view,xStep:2,yStep:2,xLabel:'arguments',yLabel:'vērtība'});
 document.getElementById('intersection-curve').setAttribute('d',
  [-1,1].map(sign => hyperbolaBranch(4,sign,view,plotX,plotY)).join(' '));
 document.getElementById('intersection-line').setAttribute('d',
  'M'+plotX(b-6)+' '+plotY(6)+' L'+plotX(6)+' '+plotY(b-6));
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

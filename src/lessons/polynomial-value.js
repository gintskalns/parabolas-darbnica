// Use the explorer's Horner evaluation for both the curve and the checked point.
const polynomialExercise = (() => {
 const coefficients = [1, 0, -1, 0];
 const decimals = coefficients.map(n => parseDecimal(String(n)));
 const x = -2;
 const value = at => polynomialValue(coefficients, at);
 const y = value(x);
 const answer = document.getElementById('poly-answer');
 const feedback = document.getElementById('poly-feedback');
 const worked = document.getElementById('poly-worked');
 const points = document.getElementById('poly-points');
 const axes = drawExampleAxes('poly', {xMin:-3, xMax:3, yMin:-8, yMax:8, xStep:1, yStep:4,
  xLabel:'arguments', yLabel:'funkcijas vērtība'});
 document.getElementById('poly-practice-formula').textContent = 'f(x) = ' + polynomialText(decimals);
 const path = [];
 for (let i=0; i<=300; i++) {
  const at = axes.xMin + (axes.xMax-axes.xMin)*i/300;
  path.push((i ? 'L' : 'M') + axes.plotX(at) + ' ' + axes.plotY(value(at)));
 }
 document.getElementById('poly-curve').setAttribute('d', path.join(' '));
 function clearFeedback() {
  feedback.textContent = '';
  worked.textContent = '';
  points.replaceChildren();
 }
 answer.addEventListener('input', clearFeedback);
 document.getElementById('poly-value-form').addEventListener('submit', event => {
  event.preventDefault();
  clearFeedback();
  let entered;
  try { entered = parsePracticeNumber(answer.value); }
  catch { feedback.textContent = 'Ievadi skaitlisku atbildi.'; return; }
  if (!practiceNumberEquals(entered, parseDecimal(String(y)))) {
   feedback.textContent = 'Ievieto −2 abās x vietās un pievērs uzmanību mīnusam pirms otrā x.';
   return;
  }
  feedback.textContent = 'Pareizi!';
  const operand = '(' + exampleNumber(x) + ')';
  const cube = polynomialValue([1,0,0,0], x);
  worked.textContent = 'f' + operand + ' = ' + polynomialText(decimals, false, operand) + ' = ' +
    exampleNumber(cube) + ' + ' + exampleNumber(-x) + ' = ' + exampleNumber(y) + '.';
  drawExamplePoint(points, axes.plotX(x), axes.plotY(y), '(' + exampleNumber(x) + '; ' + exampleNumber(y) + ')', {dx:11, dy:12});
 });
 return document.getElementById('poly-practice');
})();

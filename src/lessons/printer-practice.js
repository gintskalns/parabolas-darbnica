// Invert the shared rate model: x = first × together / (first − together).
const secondPrinterHours = 6 * 4 / (6 - 4);
function assessPrinterTime(answer) {
  if (!answer.trim()) return {status:'empty', hint:'Ievadi stundu skaitu.'};
  try {
    const hours = parsePracticeNumber(answer);
    if (practiceNumberEquals(hours, parseDecimal(String(secondPrinterHours)))) return {status:'correct'};
    const hint = practiceNumberEquals(hours, parseDecimal('2'))
      ? 'Ja otrais printeris viens pats pabeigtu darbu 2 stundās, vai ar pirmā printera palīdzību tam būtu vajadzīgas 4 stundas?'
      : 'Salīdzini, cik daudz darba vienā stundā paveic abi printeri un cik paveic pirmais viens pats.';
    return {status:'incorrect', hint};
  } catch {
    return {status:'invalid', hint:'Ievadi laiku stundās kā skaitli.'};
  }
}

function drawPrinterPractice() {
  const axes = drawExampleAxes('printer', {...rationalStories.printers.axes,
    xMax:24, yMax:7, xStep:6, yStep:2, expandToEqualUnits:false});
  const group = document.getElementById('printer-marks');
  group.replaceChildren();
  drawPrinterCurve(group, axes);
  const {plotX, plotY} = axes;
  const limit = plotY(6);
  group.append(svgElement('line', {x1:plotX(0), x2:plotX(24), y1:limit, y2:limit,
    stroke:'var(--axis)', 'stroke-width':2, 'stroke-dasharray':'6 4'}),
    svgElement('text', {x:plotX(24)-4, y:limit-6, 'text-anchor':'end', fill:'var(--axis-label)'}, 'y = 6'));
  const x = secondPrinterHours, y = jointPrintingTime(x);
  drawExamplePoint(group, plotX(x), plotY(y), '('+exampleNumber(x)+'; '+exampleNumber(y)+')', {dx:-6,dy:-10,anchor:'end'});
}

function showPrinterLimit(choice) {
  const feedback = document.getElementById('printer-limit-feedback');
  if (!choice) { feedback.textContent = ''; return; }
  const status = choice === 'no' ? 'correct' : 'incorrect';
  renderAnswerFeedback(feedback, status);
  if (practiceMode === 'practice') feedback.append(' ', choice === 'no'
    ? 'Jebkurš otrā printera paveiktais darbs saīsina kopējo laiku. Jo lēnāks ir otrais printeris, jo tuvāk kopējais laiks ir 6 stundām. Taisne y = 6 ir horizontāla asimptota.'
    : 'Padomā, vai pirmajam printerim vēl jāizdrukā viss pasūtījums, ja daļu drukā otrs.');
}
const printerSeries = bindRationalPractice({
  key:'printer', title:'Cik ātram jābūt otrajam printerim?', inputId:'printer-hours',
  assess:assessPrinterTime, draw:drawPrinterPractice, showLimit:showPrinterLimit
});

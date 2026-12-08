const printerSeries = {set:[['printer']], solved:new Set()};
const printerTitle = 'Cik ātram jābūt otrajam printerim?';
const printerPanel = document.getElementById('printer-practice');
const printerInput = document.getElementById('printer-hours');
const printerLimit = document.getElementById('printer-limit');
const printerSaveStatus = document.getElementById('printer-save-status');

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
function renderPrinterPractice(work) {
  printerInput.value = work.answer;
  const result = work.status === 'idle' ? {status:'idle'} : assessPrinterTime(work.answer);
  const detail = result.status === 'incorrect' && practiceMode === 'answer' ? '' : result.hint;
  renderAnswerFeedback(document.getElementById('printer-feedback'), result.status, detail);
  document.getElementById('printer-result').hidden = result.status !== 'correct';
  document.getElementById('printer-steps').hidden = practiceMode !== 'practice';
  document.getElementById('printer-save').disabled = !['incorrect','correct'].includes(result.status);
  printerSaveStatus.textContent = '';
  printerLimit.value = work.limitAnswer;
  showPrinterLimit(work.limitAnswer);
  if (result.status === 'correct') drawPrinterPractice();
}
printerInput.addEventListener('input', () => {
  updateDraft({answer:printerInput.value, status:'idle', limitAnswer:''});
  renderPrinterPractice(activeWork());
});
document.getElementById('printer-time-form').addEventListener('submit', event => {
  event.preventDefault();
  updateDraft({answer:printerInput.value, status:assessPrinterTime(printerInput.value).status});
  renderPrinterPractice(activeWork());
  learningAnalytics?.action('check-answer');
});
printerLimit.addEventListener('change', () => {
  updateDraft({limitAnswer:''});
  showPrinterLimit('');
  printerSaveStatus.textContent = '';
});
document.getElementById('printer-limit-form').addEventListener('submit', event => {
  event.preventDefault();
  updateDraft({limitAnswer:printerLimit.value});
  showPrinterLimit(printerLimit.value);
});
document.getElementById('printer-save').addEventListener('click', () => {
  saveAttempt();
  printerSaveStatus.textContent = workStatus.textContent;
});

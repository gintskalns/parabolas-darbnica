// Invert the shared rate model: x = first × together / (first − together).
function printerTime([a,T]) { return a*T/(a-T); }
function describePrinter(row,panel,help) {
  const [a,T] = row, b = printerTime(row);
  panel.querySelector('p').textContent = 'Pirmais printeris viens pats izdrukā pasūtījumu '+a+' stundās. Abi kopā to pabeidz '+T+' stundās. Cik stundās darbu paveiks otrais printeris viens pats?';
  panel.querySelector('label[for=printer-limit]').textContent = 'Vai abi kopā varētu pabeigt darbu tieši '+a+' stundās, ja arī otrais drukā ar pozitīvu ātrumu?';
  const lines = ['Stundā abi paveic 1/'+T+' darba, pirmais — 1/'+a+'.',
    'Otrais paveic 1/'+T+' − 1/'+a+' = 1/'+b+' darba stundā. Tātad vajag '+b+' h.'];
  setSteps('printer',lines);
  lessonHelp(help,'Cik lielu pasūtījuma daļu stundā paveic abi? Cik no tās paveic pirmais?',
    'Ja abi drukā 3 h, bet pirmais viens pats 12 h, otrs stundā paveic 1/3 − 1/12 = 1/4 darba.',
    'Kāpēc koplaiks ir mazāks par katru individuālo laiku?',
    'Abu darba ātrumi saskaitās. Piemēram, 1/6 + 1/12 = 1/4 un 1/8 + 1/24 = 1/6. Lielāks ātrums nozīmē īsāku laiku.',
    lines.join(' '));
  panel.querySelector('.formula').textContent = 'y = '+a+'x/(x + '+a+'), x > 0';
  panel.querySelector('#printer-reading').textContent = 'Punkts ('+b+'; '+T+') rāda otrā printera laiku '+b+' h un koplaiku '+T+' h.';
  document.getElementById('printer-rates').replaceChildren(...[a,b].map((time,i)=>{
    const label = document.createElement('label'), bar = document.createElement('progress');
    bar.max = 1/T;
    bar.value = 1/time;
    label.append((i?'Otrais':'Pirmais')+' · 1/'+time+' darba stundā ',bar);
    return label;
  }));
}
function assessPrinterTime(answer,row=storyPools.printer[0]) {
  const [a,T] = row, secondPrinterHours = printerTime(row);
  if (!answer.trim()) return {status:'empty', hint:'Ievadi stundu skaitu.'};
  try {
    const hours = parsePracticeNumber(answer);
    if (practiceNumberEquals(hours, parseDecimal(String(secondPrinterHours)))) return {status:'correct'};
    const hint = practiceNumberEquals(hours, parseDecimal(String(a-T)))
      ? 'Ja otrais printeris viens pats pabeigtu darbu '+(a-T)+' stundās, vai kopā vajadzētu '+T+' h? Atņem darba daļas stundā: 1/'+T+' − 1/'+a+'.'
      : 'Salīdzini, cik daudz darba vienā stundā paveic abi printeri un cik paveic pirmais viens pats.';
    return {status:'incorrect', hint};
  } catch {
    return {status:'invalid', hint:'Ievadi laiku stundās kā skaitli.'};
  }
}

function drawPrinterPractice(row) {
  const [a,T] = row, x = printerTime(row), xMax = 2*x;
  const axes = drawExampleAxes('printer', {...rationalStories.printers.axes,
    separateUnits:true,xMax, yMax:a+2, xStep:Math.ceil(xMax/5), yStep:2});
  const group = document.getElementById('printer-marks');
  group.replaceChildren();
  drawPrinterCurve(group, axes,a);
  const {plotX, plotY} = axes;
  const limit = plotY(a);
  group.append(svgElement('line', {x1:plotX(0), x2:plotX(xMax), y1:limit, y2:limit,
    stroke:'var(--axis)', 'stroke-width':2, 'stroke-dasharray':'6 4'}),
    svgElement('text', {x:plotX(xMax)-4, y:limit-6, 'text-anchor':'end', fill:'var(--axis-label)'}, 'y = '+a));
  const y = T;
  drawExamplePoint(group, plotX(x), plotY(y), '('+exampleNumber(x)+'; '+exampleNumber(y)+')', {dx:-6,dy:-10,anchor:'end'});
}

function showPrinterLimit(choice,checked,[a]=storyPools.printer[0]) {
  const feedback = document.getElementById('printer-limit-feedback');
  if (!choice) { feedback.textContent = ''; return; }
  const status = choice === 'no' ? 'correct' : 'incorrect';
  renderAnswerFeedback(feedback, status);
  if (practiceMode === 'practice') feedback.append(' ', choice === 'no'
    ? 'Jebkurš otrā printera paveiktais darbs saīsina kopējo laiku. Jo lēnāks ir otrais printeris, jo tuvāk kopējais laiks ir '+a+' stundām. Taisne y = '+a+' ir horizontāla asimptota.'
    : 'Padomā, vai pirmajam printerim vēl jāizdrukā viss pasūtījums, ja daļu drukā otrs.');
}
const printerSeries = bindRationalPractice({
  key:'printer', title:'Cik stundās darbu paveiks otrais printeris?', inputId:'printer-hours',
  describe:describePrinter, assess:assessPrinterTime, draw:drawPrinterPractice, showLimit:showPrinterLimit
});

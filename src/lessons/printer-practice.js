// Invert the shared rate model: x = first × together / (first − together).
function printerTime([a,T]) { return a*T/(a-T); }
// Compare the work times before rounding the displayed coordinates.
function printerComparison([a,T],x) {
  return Math.sign((a-T)*x-a*T);
}
function describePrinter(row,panel,help) {
  const [a,T] = row, b = printerTime(row);
  panel.querySelector('p').textContent = 'Skolai jāizdrukā darba lapas. Pirmais printeris viens pats visas lapas izdrukā '+a+' stundās. Ja abi printeri sāk vienlaikus un katrs drukā savu daļu, visas lapas ir gatavas pēc '+T+' stundām. Cik stundās otrais printeris viens pats izdrukātu visas darba lapas?';
  panel.querySelector('label[for=printer-limit]').textContent = 'Pirmais printeris viens pats visas lapas izdrukā '+a+' stundās. Iedomājies, ka tam palīdz cits, ļoti lēns printeris. Abi sāk vienlaikus, un katrs izdrukā daļu lapu. Vai abi kopā varētu izdrukāt visas lapas tieši '+a+' stundās?';
  const lines = ['Stundā abi paveic 1/'+T+' darba, pirmais — 1/'+a+'.',
    'Otrais stundā paveic atlikušo daļu. 1/x = 1/'+T+' − 1/'+a+' = 1/'+b+' darba stundā. Tātad vajag '+b+' h.'];
  setSteps('printer',lines);
  help.replaceChildren(document.getElementById('printer-guide').content.cloneNode(true));
  explainPrinterRates(row,help);
  setupPrinterPreview(row,help);
  help.append(lessonSection('Papilduzdevums · vai kopā vajadzēs '+a+' h?',[
    'Pirmais stundā izdrukā 1/'+a+' darba. Otrs printeris pievieno pozitīvu darba daļu.',
    'Tādēļ kopā stundā paveic vairāk nekā 1/'+a+' darba. Pasūtījums būs gatavs ātrāk nekā '+a+' stundās.'
  ],true));
  panel.querySelector('#printer-result .formula').textContent = 'y = '+a+'x/(x + '+a+'), x > 0';
  panel.querySelector('#printer-reading').textContent = 'Punkts ('+b+'; '+T+') rāda otrā printera laiku '+b+' h un koplaiku '+T+' h.';
  document.getElementById('printer-rates').replaceChildren(...[a,b].map((time,i)=>{
    const label = document.createElement('label'), bar = document.createElement('progress');
    bar.max = 1/T;
    bar.value = 1/time;
    label.append((i?'Otrais':'Pirmais')+' · 1/'+time+' darba stundā ',bar);
    return label;
  }));
}
function explainPrinterRates([first,together],help) {
  const second = printerTime([first,together]);
  // All exercise times are whole hours. Start with the smallest shared denominator.
  let common = first;
  while (common%together) common += first;
  const bothParts = common/together, firstParts = common/first;
  const values = {
    first, firstTime:first+' h', bothTime:together+' h', firstRate:'1/'+first, bothRate:'1/'+together,
    common:'Mazākais pozitīvais veselais skaitlis, kas dalās gan ar '+together+', gan ar '+first+', ir '+common+'.',
    check:'Ja otrais viens pats drukā '+second+' h, tad '+together+' stundās pirmais izdrukā '+together+'/'+first+
      ' un otrais '+together+'/'+second+' no pasūtījuma. Kopā iegūst visu pasūtījumu.',
    equal:'Ja katram atsevišķi vajag '+first+' h, tad kopā vajag '+exampleNumber(first/2)+' h.'
  };
  for (const field of help.querySelectorAll('[data-print]')) field.textContent = values[field.dataset.print];
  // Use the same stacked fractions as the rational-function reference card.
  const formula = (id,...parts)=>help.querySelector('#printer-'+id).append(domainFormula(...parts));
  formula('equation',[1,first],'+',[1,'x'],'=',[1,together]);
  formula('example-rate',[1,7],'−',[1,14],'=',[2,14],'−',[1,14],'=',[1,14]);
  formula('difference',[1,'x'],'=',[1,together],'−',[1,first]);
  for (const time of [together,first]) {
    const multiplier = common/time;
    if (multiplier>1) formula('conversion',[1,time],'=',['1 · '+multiplier,time+' · '+multiplier],'=',[multiplier,common]);
  }
  const difference = bothParts-firstParts;
  formula('rate',[1,'x'],'=',[bothParts,common],'−',[firstParts,common],'=',[difference,common]);
  if (difference>1) formula('rate',[difference,common],'=',[1,second]);
  formula('duration','x','=','1','÷',[1,second],'=',second+' h');
  formula('check-rate',[together,first],'+',[together,second],'=','1');
  formula('graph-rates',[1,'y'],'=',[1,first],'+',[1,'x']);
  const denominator = first+'x';
  formula('graph-sum',['x',denominator],'+',[first,denominator],'=',['x + '+first,denominator]);
  formula('graph-time','y','=',[denominator,'x + '+first]);
}
function setupPrinterPreview(row,help) {
  const [first,together] = row, answer = printerTime(row);
  const start = first===answer ? first/2 : first;
  const svg = help.querySelector('#printer-preview svg');
  const slider = help.querySelector('#printer-count'), marker = help.querySelector('#printer-selection');
  const reveal = help.querySelector('#printer-show-solution');
  const xStep = Math.ceil(Math.max(2*first,1.35*answer)/5);
  const axes = drawExampleAxes('printer-preview',{...rationalStories.printers.axes,separateUnits:true,
    xStep,xMax:xStep*5,yMax:first+1,yStep:Math.ceil(first/6)});
  const {plotX,plotY,xMax} = axes;
  slider.max = String(xMax);
  storyGrid('printer-preview',axes);
  drawPrinterCurve(help.querySelector('#printer-preview-curve'),axes,first);
  help.querySelector('#printer-preview-grid').append(svgElement('line',{
    x1:plotX(0),x2:plotX(xMax),y1:plotY(together),y2:plotY(together),
    stroke:'var(--hyperbola)','stroke-width':2,'stroke-dasharray':'6 4'}));
  function select(hours) {
    slider.value = String(hours);
    const x = slider.valueAsNumber, y = first*x/(first+x);
    const px = plotX(x), py = plotY(y), comparison = printerComparison(row,x), solved = comparison===0;
    const rounded = Number(y.toFixed(2));
    const xText = exampleNumber(x), yText = exampleNumber(rounded);
    marker.replaceChildren(storyGuides(axes,x,y));
    // Keep the label on the clear side of the rising curve, inside the plot.
    const left = px>=plotX(xMax/2), nearBottom = py>plotY(0)-30;
    let labelY = left ? py-14 : Math.min(py+23,plotY(0)-7);
    const targetY = plotY(together);
    if (labelY>targetY-6 && labelY<targetY+19) labelY = left ? targetY-6 : targetY+19;
    drawExamplePoint(marker,px,py,'('+xText+'; '+yText+')',
      {dx:left?-9:nearBottom?26:9,dy:labelY-py,anchor:left?'end':'start'});
    help.querySelector('#printer-count-label').textContent = xText+' h';
    slider.setAttribute('aria-valuetext',xText+' h');
    const sign = y===rounded ? ' = ' : ' ≈ ';
    help.querySelector('#printer-total').textContent =
      'Otrais viens pats · x = '+xText+' h\nAbi kopā · y'+sign+yText+' h\n'+first+' · '+xText+' ÷ ('+xText+' + '+first+')'+sign+yText+' h'+
      (solved ? '\nKopīgais laiks sakrīt ar doto. Pārbaude: '+together+'/'+first+' + '+together+'/'+answer+' = 1.'
        : '\nKopīgais laiks ir '+(comparison<0?'īsāks':'garāks')+' par uzdevumā doto laiku ('+together+' h).');
    reveal.textContent = solved ? 'Atgriezties pie sākuma punkta' : 'Parādīt risinājumu grafikā';
  }
  // Taps and keyboard input share the same half-hour steps. Neither submits the form.
  svg.addEventListener('click',event=>{
    const point = new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    if (point.x<plotX(0) || point.x>plotX(xMax) || point.y<plotY(axes.yMax) || point.y>plotY(0)) return;
    select((point.x-plotX(0))/(plotX(1)-plotX(0)));
  });
  slider.addEventListener('input',()=>select(slider.valueAsNumber));
  reveal.addEventListener('click',()=>{
    if (slider.valueAsNumber===answer) select(start);
    else if (confirmSolution(['printer',row,'graph'])) select(answer);
  });
  select(start);
}
function assessPrinterTime(answer,row=storyPools.printer[0]) {
  const [a,T] = row, secondPrinterHours = printerTime(row);
  if (!answer.trim()) return {status:'empty', hint:'Ievadi stundu skaitu.'};
  try {
    const hours = parsePracticeNumber(answer);
    if (practiceNumberEquals(hours, parseDecimal(String(secondPrinterHours)))) return {status:'correct'};
    const hint = practiceNumberEquals(hours, parseDecimal(String(a-T)))
      ? 'Kādu darba daļu stundā paveic abi, un kādu pirmais?'
      : 'Salīdzini, cik daudz darba vienā stundā paveic abi printeri un cik paveic pirmais viens pats.';
    return {status:'incorrect', hint};
  } catch {
    return {status:'invalid', hint:'Ievadi laiku stundās kā skaitli.'};
  }
}

function drawPrinterPractice(row) {
  const [a,T] = row, x = printerTime(row), xMax = 2*x;
  const axes = drawExampleAxes('printer', {...rationalStories.printers.axes,
    separateUnits:true,xMax, yMax:a+Math.max(2,Math.ceil(a/6)), xStep:Math.ceil(xMax/5), yStep:2});
  storyGrid('printer',axes);
  const group = document.getElementById('printer-marks');
  group.replaceChildren();
  drawPrinterCurve(group, axes,a);
  const {plotX, plotY} = axes;
  const limit = plotY(a);
  group.append(svgElement('line', {x1:plotX(0), x2:plotX(xMax), y1:limit, y2:limit,
    stroke:'var(--axis)', 'stroke-width':2, 'stroke-dasharray':'6 4'}),
    svgElement('text', {x:plotX(xMax)-4, y:limit-6, 'text-anchor':'end', fill:'var(--axis-label)'}, 'y = '+a));
  const y = T;
  group.append(storyGuides(axes,x,y));
  drawExamplePoint(group, plotX(x), plotY(y), '('+exampleNumber(x)+'; '+exampleNumber(y)+')', {dx:-6,dy:-10,anchor:'end'});
}

function showPrinterLimit(choice,checked,[a]=storyPools.printer[0]) {
  const feedback = document.getElementById('printer-limit-feedback');
  if (!choice) { renderAnswerFeedback(feedback,'idle'); return; }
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

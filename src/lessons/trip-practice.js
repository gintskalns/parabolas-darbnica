// Count people using integer costs. Only the displayed price is rounded.
function tripGroups([bus,ticket,cost,cap]) {
  return [bus/(cost-ticket),Math.ceil(bus/(cap-ticket))];
}
function tripCalculation([bus,ticket],count) {
  return bus+' ÷ '+count+' + '+ticket+tripFare([bus,ticket],count);
}
function tripFare([bus,ticket],count) {
  const cents = bus*100;
  return (cents%count===0?' = ':' ≈ ')+tripPriceText([bus,ticket],count)+' €';
}
function tripPriceText([bus,ticket],count) {
  return (ticket+Math.round(bus*100/count)/100).toFixed(2).replace('.',',');
}
function describeTrip(row,panel,help) {
  const [bus,p,c,m] = row, [n,min] = tripGroups(row);
  // Only the bus rental is split. Each student pays for one museum ticket.
  const costs = 'Autobusa noma visai grupai maksā '+bus+' €. Skolēni šo summu sadala vienādi. Katrs vēl maksā '+p+' € par savu muzeja biļeti.';
  panel.querySelector('p').textContent = costs+' Cik skolēniem jābrauc, lai katrs par braucienu un biļeti kopā maksātu tieši '+c+' €?';
  panel.querySelector('label[for=trip-limit]').textContent = costs+' Cik skolēniem vismaz jābrauc, lai katrs par braucienu un biļeti kopā maksātu ne vairāk kā '+m+' €?';
  const lines = ['Atņem biļetes cenu. Viena skolēna daļa par autobusu ir\n'+c+' − '+p+' = '+(c-p)+' €.',
    'Sareizini viena skolēna daļu ar skolēnu skaitu. Kopā jāiegūst autobusa nomas maksa.\n'+(c-p)+' × x = '+bus,
    'Abas vienādojuma puses dali ar '+(c-p)+'.\nx = '+bus+' ÷ '+(c-p)+' = '+n,
    'Pārbaudi viena skolēna maksu.\n'+tripCalculation(row,n)+'.'];
  setSteps('trip',lines);
  // Keep the exploratory graph and its controls outside the graded answer form.
  help.replaceChildren(document.getElementById('trip-guide').content.cloneNode(true));
  const values = {costs,bus,ticket:p,cost:c,share:bus+' ÷ x',
    target:c+' €',five:'5 skolēni. '+tripCalculation(row,5),ten:'10 skolēni. '+tripCalculation(row,10)};
  for (const field of help.querySelectorAll('[data-trip]')) field.textContent = values[field.dataset.trip];
  setSteps('trip-worked',lines);
  setupTripPreview(row,help);

  // The maximum price belongs to the follow-up, not the exact-price question.
  panel.querySelector('#trip-bonus-title').textContent = 'Papilduzdevums · ne vairāk kā '+m+' € katram';
  for (const details of panel.querySelectorAll('#trip-limit-help, #trip-limit-help details')) details.open = false;
  const division = bus+' ÷ '+(m-p);
  setSteps('trip-limit',[
    'Par autobusu katrs var maksāt ne vairāk kā '+m+' − '+p+' = '+(m-p)+' €.',
    bus%(m-p)===0 ? division+' = '+min+'. Dalījums ir vesels skaitlis.' :
      division+' ir starp '+(min-1)+' un '+min+'. Izvēlies lielāko no šiem diviem skaitļiem.',
    'Ja brauc '+(min-1)+', cena ir par lielu. '+tripCalculation(row,min-1)+'.',
    'Mazākais derīgais skolēnu skaits ir '+min+'. '+tripCalculation(row,min)+'.'
  ]);
  help.append(lessonSection('Papilduzdevums · ne vairāk kā '+m+' € katram',
    [...panel.querySelectorAll('#trip-limit-steps li')].map(li=>li.textContent),true));
  panel.querySelector('#trip-zoom').open = false;
}
function setupTripPreview(row,help) {
  const [bus,ticket,target] = row;
  const preview = help.querySelector('#trip-preview'), svg = preview.querySelector('svg');
  const full = preview.querySelector('#trip-full'), slider = preview.querySelector('#trip-count');
  const points = preview.querySelector('#trip-preview-points'), marker = preview.querySelector('#trip-selection');
  const reveal = preview.querySelector('#trip-show-solution'), [answer] = tripGroups(row);
  const price = x=>bus/x+ticket;
  let axes;
  function select(count) {
    slider.value = String(count);
    const x = slider.valueAsNumber;
    const px = axes.plotX(x), py = axes.plotY(price(x));
    const fare = tripPriceText(row,x).replace(/,00$/,'');
    marker.replaceChildren(storyGuides(axes,x,price(x)));
    // Prices decrease to the right. Leave room above the highest point under the label.
    const right = axes.plotX(axes.xMax), halfWidth = 52;
    const beside = px+9+2*halfWidth<=right;
    const labelX = beside ? px+9 : Math.min(px,right-halfWidth);
    const step = axes.plotX(1)-axes.plotX(0);
    const firstUnder = beside ? x : Math.floor((labelX-halfWidth-axes.plotX(0))/step);
    const labelY = Math.max(49,Math.min(py-16,axes.plotY(price(firstUnder))-12));
    drawExamplePoint(marker,px,py,'('+x+'; '+fare+')',
      {dx:labelX-px,dy:labelY-py,anchor:beside?'start':'middle'});
    preview.querySelector('#trip-count-label').textContent = String(x);
    const solved = x===answer;
    preview.querySelector('#trip-price').textContent = 'Skolēnu skaits x = '+x+'\nMaksa katram y = '+tripCalculation(row,x)+
      (solved?'\nKatrs maksā tieši '+target+' €. Vajadzīgais skolēnu skaits ir '+x+'.':'\nMaksa ir '+(x<answer?'lielāka':'mazāka')+' par '+target+' €.');
    reveal.textContent = solved ? 'Atgriezties pie sākuma punkta' : 'Parādīt risinājumu grafikā';
  }
  function plot() {
    // The same window fits every task. Its bounds do not give away the solution.
    const first = full.checked ? 1 : 10, last = Number(slider.max);
    slider.min = String(first);
    axes = drawExampleAxes('trip-preview',{...rationalStories.trip.axes,separateUnits:true,
      xMin:first-1,xMax:last+1,xStep:5,yMin:full.checked?0:Math.floor(price(last))-1,
      yMax:Math.ceil(price(first))+1,yStep:1});
    storyGrid('trip-preview',axes);
    const y = axes.plotY(target);
    preview.querySelector('#trip-preview-grid').append(svgElement('line',{
      x1:axes.plotX(axes.xMin),x2:axes.plotX(axes.xMax),y1:y,y2:y,
      stroke:'var(--hyperbola)','stroke-width':2,'stroke-dasharray':'6 4'}));
    points.replaceChildren();
    for (let x=first;x<=last;x++) {
      points.append(svgElement('circle',{cx:axes.plotX(x),cy:axes.plotY(price(x)),r:3.5,fill:'var(--accent)'}));
    }
    select(slider.valueAsNumber);
  }
  // A tap anywhere in a point's column selects the nearest whole group size.
  svg.addEventListener('click',event=>{
    const point = new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const x = Math.round((point.x-axes.plotX(0))/(axes.plotX(1)-axes.plotX(0)));
    if (x>=Number(slider.min) && x<=Number(slider.max)) select(x);
  });
  slider.addEventListener('input',()=>select(slider.valueAsNumber));
  reveal.addEventListener('click',()=>{
    if (slider.valueAsNumber===answer) select(10);
    else if (confirmSolution(['trip',row,'graph'])) select(answer);
  });
  full.addEventListener('change',plot);
  plot();
}
function assessTripCount(answer, expected, hint) {
  if (!answer.trim()) return {status:'empty',hint:'Ievadi skolēnu skaitu.'};
  try {
    const correct = practiceNumberEquals(parsePracticeNumber(answer),parseDecimal(String(expected)));
    return correct ? {status:'correct'} : {status:'incorrect',hint};
  } catch {
    return {status:'invalid',hint:'Ievadi skolēnu skaitu kā veselu skaitli.'};
  }
}
function assessTripSize(answer,row=storyPools.trip[0]) {
  return assessTripCount(answer,tripGroups(row)[0],
    'No katra skolēna '+row[2]+' € vispirms samaksā par biļeti. Cik paliek autobusam?');
}
function assessTripLimit(answer,row=storyPools.trip[0]) {
  const [bus,p,,cap] = row, min = tripGroups(row)[1];
  const result = assessTripCount(answer,min,'Pārbaudi, kura ir mazākā grupa, kam ar '+cap+' € no katra pietiek gan biļetēm, gan autobusam.');
  if (result.status!=='incorrect') return result;
  const count = Number(answer.replace(',','.'));
  if (!Number.isSafeInteger(count) || count<=0) return result;
  result.hint = count<min
    ? 'Pēc biļešu apmaksas autobusam paliek '+count+' × '+(cap-p)+' €. Vai ar to pietiek?'
    : 'Ar šo budžetu pietiek. Vai pietiktu arī mazākai grupai? Pārbaudi, vai vēl var nosegt '+bus+' € nomu.';
  return result;
}
function drawTripPractice(row) {
  const [bus,p,c,m] = row, [n,min] = tripGroups(row);
  const price = x=>bus/x+p;
  const xMax = Math.max(24,n+4), yMax = Math.ceil((bus+p)/8)*8;
  const axes = {...rationalStories.trip.axes,xMax,yMax};
  document.getElementById('trip-equation').textContent = 'y = '+bus+'/x + '+p;
  const reading = document.getElementById('trip-reading');
  reading.textContent = 'Punkts ('+n+'; '+c+') nozīmē: '+n+' skolēni, katram jāmaksā '+c+' €. Pārtrauktā līnija rāda '+m+' € robežu.';
  const mainAxes = drawExampleAxes('trip',{...axes,separateUnits:true});
  const dots = document.getElementById('trip-points');
  dots.replaceChildren();
  for (let x=1;x<=xMax;x++) {
    const y = price(x);
    const px = mainAxes.plotX(x), py = mainAxes.plotY(y);
    if (x===n) drawExamplePoint(dots,px,py,'('+n+'; '+c+')',{dx:8,dy:-18,anchor:'middle'});
    else dots.append(svgElement('circle',{cx:px,cy:py,r:3,fill:'var(--accent)'}));
    const label = 'Skolēnu skaits '+x+' · maksa katram'+tripFare(row,x);
    const dot = dots.querySelector('circle:last-of-type');
    inspectPoint(dot,label,()=>{reading.textContent = label;});
  }
  storyGrid('trip',mainAxes);
  document.getElementById('trip-grid').append(storyGuides(mainAxes,n,c));
  const span = Math.max(1,Math.ceil(2*Math.max(price(min-1)-m,m-price(min)))/2+0.5);
  const zoom = drawExampleAxes('fare',{...axes,xMin:min-2,xMax:min+1,xStep:1,yMin:m-span,yMax:m+span,yStep:0.5,separateUnits:true});
  storyGrid('fare',zoom);
  document.getElementById('fare-caption').textContent = 'Robeža ir '+m+' €. Meklē pirmo punktu uz līnijas vai zem tās. '+
    tripCalculation(row,min-1)+'. '+tripCalculation(row,min)+'. '+(bus===min*(m-p)?'Robežcena ir atļauta.':'Cena ir zem robežas.');
  const group = document.getElementById('fare-points');
  group.replaceChildren();
  for (const x of [min-1,min]) {
    const y = price(x);
    group.append(storyGuides(zoom,x,y));
    drawExamplePoint(group,zoom.plotX(x),zoom.plotY(y),tripFare(row,x).trim(),
      {dx:x===min?8:-8,dy:x===min?24:-12,anchor:x===min?'start':'end'});
  }
  for (const [id,y] of [['trip',mainAxes.plotY(m)],['fare',zoom.plotY(m)]]) {
    document.getElementById(id+'-grid').append(svgElement('line',{x1:54,x2:326,y1:y,y2:y,stroke:'var(--axis)','stroke-width':2,'stroke-dasharray':'5 5'}));
  }
}
function showTripLimit(answer,checked,row) {
  const feedback = document.getElementById('trip-limit-feedback');
  if (!checked) { renderAnswerFeedback(feedback,'idle'); return; }
  const result = assessTripLimit(answer,row);
  renderAnswerFeedback(feedback,result.status,practiceMode==='answer' && result.status==='incorrect'?'':result.hint);
  if (result.status !== 'correct' || practiceMode !== 'practice') return;
  const [bus,p] = row, min = tripGroups(row)[1];
  const price = n=>bus+'/'+n+' + '+p+tripFare(row,n);
  feedback.append(' ',price(min-1)+' vēl neder, bet '+price(min)+' jau der.');
}
const tripSeries = bindRationalPractice({
  key:'trip', title:'Cik skolēniem jābrauc ekskursijā?', inputId:'trip-size',
  describe:describeTrip, assess:assessTripSize, draw:drawTripPractice, showLimit:showTripLimit
});

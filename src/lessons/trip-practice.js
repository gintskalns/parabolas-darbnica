// Count people using integer costs. Only the displayed price is rounded.
function tripGroups([bus,ticket,cost,cap]) {
  return [bus/(cost-ticket),Math.ceil(bus/(cap-ticket))];
}
function tripCalculation([bus,ticket],count) {
  const exact = (bus*100)%count === 0;
  const price = (bus/count+ticket).toFixed(2).replace('.',',');
  return bus+' ÷ '+count+' + '+ticket+(exact?' = ':' ≈ ')+price+' €';
}
function describeTrip(row,panel,help) {
  const [bus,p,c,m] = row, [n,min] = tripGroups(row);
  panel.querySelector('p').textContent = 'Autobusa noma visai grupai maksā '+bus+' €. Šo summu skolēni sadala vienādi, un katrs vēl maksā '+p+' € par muzeja biļeti. Cik skolēniem jābrauc, lai katrs kopā maksātu tieši '+c+' €?';
  panel.querySelector('label[for=trip-limit]').textContent = 'Cik skolēniem jābrauc vismaz, lai katrs maksātu ne vairāk kā '+m+' €?';
  const lines = ['Atņem biļetes cenu. Viena skolēna daļa par autobusu ir\n'+c+' − '+p+' = '+(c-p)+' €.',
    'Sareizini viena skolēna daļu ar skolēnu skaitu. Kopā jāiegūst autobusa nomas maksa.\n'+(c-p)+' × x = '+bus,
    'Abas vienādojuma puses dali ar '+(c-p)+'.\nx = '+bus+' ÷ '+(c-p)+' = '+n,
    'Pārbaudi viena skolēna maksu.\n'+tripCalculation(row,n)+'.'];
  setSteps('trip',lines);
  // Keep the exploratory graph and its controls outside the graded answer form.
  help.replaceChildren(document.getElementById('trip-guide').content.cloneNode(true));
  const values = {bus,ticket:p,cost:c,share:bus+' ÷ x',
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
    const fare = price(x).toFixed(2).replace('.',',').replace(/,00$/,'');
    marker.replaceChildren(svgElement('line',{x1:px,x2:px,y1:py,y2:axes.plotY(axes.yMin),
      stroke:'var(--point-blue)','stroke-width':1.5,'stroke-dasharray':'3 3'}));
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
    preview.querySelector('#trip-price').textContent = tripCalculation(row,x)+
      (solved?'\nKatrs maksā tieši '+target+' €. Vajadzīgais skolēnu skaits ir '+x+'.':'');
    reveal.textContent = solved ? 'Atgriezties pie sākuma punkta' : 'Parādīt risinājumu grafikā';
  }
  function plot() {
    // The same window fits every task. Its bounds do not give away the solution.
    const first = full.checked ? 1 : 10, last = Number(slider.max);
    slider.min = String(first);
    axes = drawExampleAxes('trip-preview',{...rationalStories.trip.axes,separateUnits:true,
      xMin:first-1,xMax:last+1,xStep:5,yMin:full.checked?0:Math.floor(price(last))-1,
      yMax:Math.ceil(price(first))+1,yStep:1});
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
  return assessTripCount(answer,tripGroups(row)[1],'Pārbaudi, kura ir mazākā grupa, kam ar '+row[3]+' € no katra pietiek gan biļetēm, gan autobusam.');
}
function drawTripPractice(row) {
  const [bus,p,c,m] = row, [n,min] = tripGroups(row);
  const price = x=>bus/x+p;
  const xMax = Math.max(24,n+4), yMax = Math.ceil((bus+p)/8)*8;
  const points = Array.from({length:xMax},(_,i)=>[i+1,price(i+1)]);
  const axes = {...rationalStories.trip.axes,xMax,yMax};
  document.getElementById('trip-equation').textContent = 'y = '+bus+'/x + '+p;
  const reading = document.getElementById('trip-reading');
  reading.textContent = 'Punkts ('+n+'; '+c+') nozīmē: '+n+' skolēni, katram jāmaksā '+c+' €. Pārtrauktā līnija rāda '+m+' € robežu.';
  drawRationalStory({axes,points,marked:[n],labelPosition:n<=16?{dx:8,dy:-13}:{dx:-8,dy:-13,anchor:'end'}},'trip');
  document.querySelectorAll('#trip-points circle').forEach((dot,i)=>{
    const label = (i+1)+' skolēni · '+price(i+1).toFixed(2).replace('.',',')+' € katram';
    inspectPoint(dot,label,()=>{reading.textContent = label;});
  });
  const zoom = drawExampleAxes('fare',{...axes,xMin:min-2,xMax:min+1,xStep:1,yMin:m-1,yMax:m+1,yStep:0.5,separateUnits:true});
  const group = document.getElementById('fare-points');
  group.replaceChildren();
  for (const x of [min-1,min]) drawExamplePoint(group,zoom.plotX(x),zoom.plotY(price(x)),
    price(x).toFixed(2).replace('.',',')+' €',{dx:0,dy:x===min?24:-12,anchor:'middle'});
  for (const [id,y] of [['trip',224-192*m/yMax],['fare',zoom.plotY(m)]]) {
    document.getElementById(id+'-grid').append(svgElement('line',{x1:54,x2:326,y1:y,y2:y,stroke:'var(--axis)','stroke-width':2,'stroke-dasharray':'5 5'}));
  }
}
function showTripLimit(answer,checked,row) {
  const feedback = document.getElementById('trip-limit-feedback');
  if (!checked) { renderAnswerFeedback(feedback,'idle'); return; }
  const result = assessTripLimit(answer,row);
  renderAnswerFeedback(feedback,result.status,practiceMode==='answer' && result.status==='incorrect'?'':result.hint);
  if (result.status !== 'correct' || practiceMode !== 'practice') return result;
  const [bus,p] = row, min = tripGroups(row)[1];
  const price = n=>bus+'/'+n+' + '+p+' ≈ '+(bus/n+p).toFixed(2).replace('.',',')+' €';
  feedback.append(' ',price(min-1)+' vēl neder, bet '+price(min)+' jau der.');
  return result;
}
const tripSeries = bindRationalPractice({
  key:'trip', title:'Cik skolēniem jābrauc ekskursijā?', inputId:'trip-size',
  describe:describeTrip, assess:assessTripSize, draw:drawTripPractice, showLimit:showTripLimit
});

// Count people using integer costs. Only the displayed price is rounded.
function tripGroups([bus,ticket,cost,cap]) {
  return [bus/(cost-ticket),Math.ceil(bus/(cap-ticket))];
}
function describeTrip(row,panel,help) {
  const [bus,p,c,m] = row, [n,min] = tripGroups(row);
  panel.querySelector('p').textContent = 'Autobusa noma visai grupai maksā '+bus+' €. Šo summu skolēni sadala vienādi, un katrs vēl maksā '+p+' € par muzeja biļeti. Cik skolēniem jābrauc, lai katrs kopā maksātu tieši '+c+' €?';
  panel.querySelector('label[for=trip-limit]').textContent = 'Cik skolēniem jābrauc vismaz, lai katrs maksātu ne vairāk kā '+m+' €?';
  const lines = ['Autobusam no katra paliek '+c+' − '+p+' = '+(c-p)+' €.',
    'Jābrauc '+bus+' ÷ '+(c-p)+' = '+n+' skolēniem.'];
  setSteps('trip',lines);
  lessonHelp(help,'Kuru summu dala visa klase? No viena skolēna budžeta atņem biļeti. Ko nozīmē “vismaz”?',
    'Ja autobuss maksā 90 € un biļete 2 €, pie 8 € autobusam atliek 6 €. Vajag 90 ÷ 6 = 15 skolēnus.',
    'Salīdzini 17 un 18 skolēnus pie 120 €, 4 € un 11 € robežas. Kas mainās pie 150 €, 3 € un 10 €?',
    'Pirmajā gadījumā 11,06 € pārsniedz robežu, 10,67 € der. Otrajā 21 × 7 = 147 < 150, bet 22 × 7 = 154. Pie tieši 9 € brauc 25.',
    lines.join(' ')+' Pie robežas '+m+' € skaitu '+bus+' ÷ '+(m-p)+' noapaļo uz augšu līdz '+min+'.');
  panel.querySelector('#trip-zoom').open = false;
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
  if (!checked) { feedback.textContent = ''; return; }
  const result = assessTripLimit(answer,row);
  renderAnswerFeedback(feedback,result.status,practiceMode==='answer' && result.status==='incorrect'?'':result.hint);
  if (result.status !== 'correct' || practiceMode !== 'practice') return;
  const [bus,p] = row, min = tripGroups(row)[1];
  const price = n=>bus+'/'+n+' + '+p+' ≈ '+(bus/n+p).toFixed(2).replace('.',',')+' €';
  feedback.append(' ',price(min-1)+' vēl neder, bet '+price(min)+' jau der.');
}
const tripSeries = bindRationalPractice({
  key:'trip', title:'Cik skolēniem jābrauc ekskursijā?', inputId:'trip-size',
  describe:describeTrip, assess:assessTripSize, draw:drawTripPractice, showLimit:showTripLimit
});

const runLessons = {
  week:{family:'linear',title:'Saliec Matīsa treniņu nedēļu',
    fields:['Trūkstošā distance (km)','Trūkstošais D+ (m)','A apļi','B apļi']},
  reserve:{family:'polynomial',title:'Kurā kilometrā Matīss ir priekšā plānam?',
    fields:['Tieši laikā (km)','Priekšā','Atpaliek','Laiks pie 2 km (min)','Laiks pie 4 km (min)']},
  climb:{family:'rational',title:'Kāds temps vajadzīgs pēc kāpuma?',
    fields:['Atlikusī distance (km)','Laiks bez pieturas (min)','Temps bez pieturas','Laiks ar pieturu (min)','Temps ar pieturu','Ierašanās KP22']},
  pace:{family:'hyperbola', title:'Pulkstenis rāda ātrumu. Kāds ir temps?',
    fields:['Temps pie 10 km/h','Decimālminūtes','Ātrums (km/h)']},
  hill:{family:'parabola', title:'Kur palika kāpuma metri?',
    fields:['Virsotne (km)','Augstums (m)','D+ (m)','D− (m)','Augstuma izmaiņa no starta līdz finišam (m)','Slīpums (%)']}
};
const paceAt = speed => 60/speed;
// h(x) = 300 + 2qc x − c x². Distance q is in km, elevation in metres.
function hillResults([q,c]) {
  const up = c*q*q, down = c*(4-q)**2;
  return [q,300+up,up,down,up-down,up/(10*q)];
}

// Keep the six graded answers unchanged. The optional questions use the same
// heights, with a different origin when the runner starts at the other end.
function hillDirections(row) {
  const [q,peak,up,down,net,slope] = hillResults(row);
  const finish = 300+net, back = 4-q;
  return {
    forward:{start:300,finish,q,peak,up,down,net,slope},
    reverse:{start:finish,finish:300,q:back,peak,up:down,down:up,net:300-finish,slope:100*down/(back*1000)},
    raised:[400,peak+100,finish+100]
  };
}

function runValues(key,answer) {
  return answer ? JSON.parse(answer) : runLessons[key].fields.map(()=>'');
}
function validRunningAnswer(key,answer) {
  try {
    const values = runValues(key,answer);
    return typeof answer === 'string' && Array.isArray(values) && values.length === runLessons[key].fields.length &&
      values.every(v=>typeof v==='string' && v.length<=32);
  } catch { return false; }
}
function runEquals(text,n) {
  try { return practiceNumberEquals(parsePracticeNumber(text),parseDecimal(String(n))); }
  catch { return false; }
}
function runningInputIssue(key,values,indices) {
  for (const i of indices) {
    const text=values[i].trim(), field='«'+runLessons[key].fields[i]+'»';
    if (!text) return {status:'empty',hint:'Aizpildi lauku '+field+'.'};
    const pace = (key==='climb' && (i===2 || i===4)) || (key==='pace' && i===0);
    if (pace && /^\d+:[0-5]\d$/.test(text)) continue;
    try { parsePracticeNumber(text); }
    catch { return {status:'invalid',hint:'Laukā '+field+' ievadi skaitli'+(pace?' vai laiku min:sek.':'.')}; }
  }
}
function assessRun(key,values,weekVariant,variant=storyPools.hill[0],comparison) {
  if (key==='week') return assessTrainingWeek(values,trainingWeek(weekVariant));
  if (key==='reserve' || key==='climb') return assessRunningPlan(key,values);
  const expected = key==='pace' ? [paceAt(10),5.5,Number(paceAt(5.5).toFixed(2))] : hillResults(variant);
  const wrong = expected.findIndex((n,i)=>!(key==='pace' && i===0 && values[i].trim()==='6:00') && !runEquals(values[i],n));
  if (wrong<0) return {status:'correct'};
  let hint = 'Pārbaudi lauku «'+runLessons[key].fields[wrong]+'».';
  if (key==='pace') hint = ['Vienā stundā ir 60 minūtes. Cik minūtes vajag vienam kilometram?',
    'Kādu minūtes daļu veido 30 sekundes?', 'Dali 60 ar tempu decimālminūtēs un noapaļo līdz simtdaļām.'][wrong];
  if (key==='pace' && runEquals(values[1],5.3)) hint = 'Kādu minūtes daļu veido 30 sekundes?';
  if (key==='pace' && runEquals(values[1],11)) hint = 'Šajā laukā ievadi viena kilometra laiku minūtēs. Ātrumu km/h ievadi nākamajā laukā.';
  const issue=runningInputIssue(key,values,[wrong]);
  if (key==='hill') {
    if (issue) return {...issue,wrong};
    return {status:'incorrect',wrong,hint:hillHint(wrong,values[wrong],expected,comparison)};
  }
  if (issue) return issue;
  return {status:values.some(v=>v.trim())?'incorrect':'empty',hint};
}

// Called only after the assigned answer has failed. A change of comparison
// can refresh the explanation without resubmitting or changing the verdict.
function hillHint(wrong,value,expected,comparison) {
  const [,,,down,net] = expected;
  const indices = wrong>=1 && wrong<=4 ? [1,2,3,4] : [wrong];
  const matches = data=>indices.filter(i=>runEquals(value,data[i]));
  const own = matches(expected), other = comparison ? matches(hillResults(comparison)) : [];
  if (own.length+other.length>1) return 'Vairāki lielumi sakrīt. Kuru lielumu prasa šajā laukā?';
  if (wrong===3 && parsePracticeNumber(value).n<0n)
    return 'Kritumu D− pieraksti kā pozitīvu lielumu. Par cik metriem augstums samazinājās?';
  if (wrong===4 && runEquals(value,-net))
    return 'Finišs ir '+(net<0?'zemāk':'augstāk')+' par startu. Kādai jābūt starpības zīmei?';
  if (other.length) return wrong===0 ?
    '2 km atbilst otra paugura virsotnei. Atrodi virsotni uz nepārtrauktās līknes.' :
    'Šis skaitlis atbilst cita paugura lielumam «'+runLessons.hill.fields[other[0]]+'». Izmanto uzdevuma nepārtraukto līkni.';
  if (wrong===2 && own[0]===3)
    return 'Pārbaudi D+. '+String(down).replace('.',',')+' m atbilst kritumam D−. No virsotnes augstuma atņem starta augstumu.';
  const prompt = ['Kāda ir virsotnes x koordināta pēc formulas −b/(2a)?','Kādu augstumu iegūsti, ievietojot virsotnes x formulā h(x)?',
    'Salīdzini starta un virsotnes augstumu grafikā. Par cik metriem Matīss uzkāpa?',
    'Par cik metriem finišs ir zemāk par virsotni?','Cik ir finiša augstums mīnus starta augstums?',
    'Kāds ir attālums līdz virsotnei? Slīpumam izmanto šo attālumu metros.'][wrong];
  return own.length ? 'Šis skaitlis der laukam «'+runLessons.hill.fields[own[0]]+'». '+prompt : prompt;
}
function bindPaceGraph(panel, slider) {
  const svg = panel.querySelector('svg');
  const point = svg.querySelector('[data-pace-point]');
  const label = svg.querySelector('[data-pace-label]');
  let axes, width, height, drag;

  function render() {
    if (!svg.clientWidth || !svg.clientHeight) return;
    if (width !== svg.clientWidth || height !== svg.clientHeight) {
      width = svg.clientWidth;
      height = svg.clientHeight;
      // Keep SVG units at screen size so text and the touch target stay legible on a phone.
      svg.setAttribute('viewBox','0 0 '+width+' '+height);
      axes = drawExampleAxes('pace',{xMax:20,yMax:12,xStep:2,yStep:2,
        xLabel:'Ātrums (km/h)',yLabel:'Temps (min/km)',separateUnits:true,right:width-18,bottom:height-50});
      svg.querySelector('[data-pace-curve]').setAttribute('d',hyperbolaBranch(60,1,axes,axes.plotX,axes.plotY));
    }

    const speed = slider.valueAsNumber, minutes = paceAt(speed);
    const speedText = exampleNumber(speed), time = paceReading(minutes);
    const x = axes.plotX(speed), y = axes.plotY(minutes);
    point.setAttribute('cx',x);
    point.setAttribute('cy',y);
    label.textContent = '('+speedText+'; '+time+')';
    // Keep the label above the descending branch, including at the right endpoint.
    label.setAttribute('x',Math.min(x+8,width-label.getComputedTextLength()-6));
    label.setAttribute('y',y-14);
    panel.querySelector('[data-speed]').value = speedText+' km/h';
    slider.setAttribute('aria-valuetext',speedText+' km/h');
    const exactSeconds = 36000 % Math.round(speed*10) === 0;
    panel.querySelector('[data-reading]').textContent = '60 ÷ '+speedText+(exactSeconds?' = ':' ≈ ')+time+' min/km';
  }

  // On SVG shapes Chromium can start a page pan even after setPointerCapture.
  // Reserve touches on the handle; the rest of the graph still scrolls normally.
  point.addEventListener('touchstart',event=>event.preventDefault(),{passive:false});
  point.addEventListener('pointerdown',event=>{
    if (!event.isPrimary || event.button!==0 || !axes) return;
    const x = plotPointer(event,svg);
    if (x===null) return;
    drag = {id:event.pointerId,offset:x-axes.plotX(slider.valueAsNumber)};
    point.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  point.addEventListener('pointermove',event=>{
    if (!drag || drag.id!==event.pointerId) return;
    const x = plotPointer(event,svg);
    if (x===null) return;
    // Only the horizontal displacement selects v. The slider applies its step and bounds.
    slider.value = (x-drag.offset-axes.plotX(0))/(axes.plotX(1)-axes.plotX(0));
    render();
  });
  point.addEventListener('lostpointercapture',()=>{drag=null;});
  slider.addEventListener('input',render);
  new ResizeObserver(render).observe(svg);
  return render;
}
function explainRunHill(help,row) {
  const [q,c] = row, b = 2*q*c;
  const [,peak,up,down,net,slope] = hillResults(row);
  const finish = 300+net;
  // The stored curvature c is positive. In ax² + bx + c the coefficient of x² is −c.
  help.querySelector('[data-hill="a"]').textContent = 'a = −'+c;
  help.querySelector('[data-hill="b"]').textContent = 'b = '+b;
  help.querySelector('#hill-vertex-rule').append(domainFormula('xᵥ','=', ['−b','2a']));
  help.querySelector('#hill-slope-rule').append(domainFormula('Slīpums (%)','=', ['D+','attālums (m)'],'·','100'));
  const height = x=>'h('+x+') = 300 + '+b+' · '+x+' − '+c+' · '+x+'²';
  storySteps(help.querySelector('#hill-worked ol'),[
    'Virsotnes attālums\nxᵥ = −'+b+' ÷ (2 · (−'+c+')) = −'+b+' ÷ (−'+2*c+') = '+q+' km.',
    'Augstumi\nStarts. h(0) = 300 m.\nVirsotne. '+height(q)+' = '+peak+' m.\nFinišs. '+height(4)+' = '+finish+' m.',
    'Kāpums\nD+ = '+peak+' − 300 = '+up+' m.',
    'Kritums\nD− = '+peak+' − '+finish+' = '+down+' m.',
    'Augstuma izmaiņa no starta līdz finišam\nΔh = '+finish+' − 300 = '+net+' m.\nPārbaude. '+up+' − '+down+' = '+net+' m.',
    'Vidējais augšupceļa slīpums\n'+q+' km = '+q*1000+' m.\n'+up+' ÷ '+q*1000+' × 100 = '+exampleNumber(slope)+' %.'
  ].map(line=>practiceDecimalCommas(line).replace(/-(?=\d)/g,'−')));
}

function hillSigned(value) {
  return (value>0?'+':'')+exampleNumber(value);
}

function showHillChecks(panel,row) {
  const {forward:f,reverse:r,raised} = hillDirections(row);
  const number = exampleNumber;
  const slope = d=>number(d.up)+' ÷ '+d.q*1000+' × 100 = '+number(d.slope)+' %';
  const position = f.net===0 ? 'tikpat augstu kā starts' :
    number(Math.abs(f.net))+' m '+(f.net<0?'zemāk':'augstāk')+' par startu';
  panel.querySelector('#hill-why').textContent = 'Matīss uzkāpa '+number(f.up)+' m un pēc tam noskrēja '+number(f.down)+
    ' m lejup. '+number(f.up)+' − '+number(f.down)+' = '+hillSigned(f.net)+' m. Tāpēc finišs ir '+position+'.';
  panel.querySelector('#hill-ascent').textContent = 'Jā. D+ saskaita tikai augšup veiktos metrus. Ja D− ir lielāks par D+, finišs ir zemāk par startu. '+
    'Šajā maršrutā D+ = '+number(f.up)+' m un D− = '+number(f.down)+' m, tāpēc finišs ir '+position+'.';
  panel.querySelector('#hill-reverse').textContent = 'Starts un finišs mainās vietām, tāpat arī D+ un D−. Virsotnes augstums nemainās. '+
    'Līdz tai ir 4 − '+number(f.q)+' = '+number(r.q)+' km. '+(f.net?'Augstuma izmaiņai mainās zīme.':'Abos virzienos augstuma izmaiņa ir 0 m.');
  const table = panel.querySelector('#hill-directions tbody');
  table.replaceChildren();
  for (const [label,format] of [
    ['Starts → finišs',d=>number(d.start)+' → '+number(d.finish)+' m'],
    ['Virsotne',d=>number(d.q)+' km, '+number(d.peak)+' m'],
    ['Kāpums D+',d=>number(d.up)+' m'],['Kritums D−',d=>number(d.down)+' m'],
    ['Augstuma izmaiņa Δh',d=>hillSigned(d.net)+' m'],['Slīpums',slope]
  ]) {
    const tr = table.insertRow(), heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = label;
    tr.append(heading);
    for (const d of [f,r]) tr.insertCell().textContent = format(d);
  }
  panel.querySelector('#hill-raised').textContent = 'Nē. Starts, virsotne un finišs tagad ir '+raised.map(number).join(' m, ')+
    ' m augstumā. Atņemot augstumus, papildu 100 m atceļas. Attālumi, D+, D−, Δh un augšupceļa slīpums nemainās.';
  panel.querySelector('#hill-slope').textContent = 'Matīss skrien augšup tikai līdz virsotnei. Horizontālais attālums ir '+
    number(f.q)+' km = '+number(f.q)+' × 1000 m = '+f.q*1000+' m. Vidējais slīpums ir '+slope(f)+'.';
}

function drawRunHill(panel,row,distance,solution,comparison,showChange=false) {
  const [q,c] = row;
  const [,peak,up,down,net,slope] = hillResults(row);
  const finish = 300+net;
  // Both curves share one scale. Reserve room for the entire comparison
  // slider range so changing its value never moves the target on screen.
  const targetRow = comparison || row;
  const [targetQ,targetC] = targetRow;
  const [,targetPeak,,,targetNet] = hillResults(targetRow);
  const low = Math.min(300,300+targetNet);
  const high = comparison ? Math.max(400,targetPeak) : peak;
  const span = high-low, yStep = span<=25 ? 5 : span<=55 ? 10 : 20;
  const scale = {yMin:low-span*0.26,yMax:high+span*0.23,yStep};
  const axes = drawExampleAxes('hill',{...scale,xMax:4,xStep:1,
    xLabel:'Horizontālais attālums (km)',yLabel:'Augstums virs jūras līmeņa (m)',separateUnits:true});
  const {plotX:X,plotY:Y} = axes;
  const change = panel.querySelector('#hill-change');
  change.replaceChildren();
  // Draw behind the profiles, using their actual y coordinates. A level
  // finish needs just one horizontal reference, not a directional arrow.
  if (showChange) {
    // On a high finish the tip would almost touch the summit. Put it
    // halfway across the descent and leave both endpoint dots clear.
    const x = X(targetNet>0 ? (4+targetQ)/2 : targetQ), start = Y(300), end = Y(300+targetNet);
    const segment = (x1,y1,x2,y2,dash)=>change.append(svgElement('line',
      {x1,y1,x2,y2,stroke:'var(--intercept)','stroke-width':2.5,'stroke-dasharray':dash}));
    segment(X(0),start,x,start,'3 3');
    segment(x,end,X(4),end,'3 3');
    if (targetNet) {
      segment(x,start,x,end,'none');
      const tip = Math.sign(targetNet)*Math.min(5,Math.abs(start-end)/2);
      for (const side of [-4,4]) segment(x,end,x+side,end+tip,'none');
    }
  }
  const group = panel.querySelector('[data-curve]');
  const height = x=>hillHeight(row,x);
  const path = quadraticStoryPath(axes,0,4,height,2*q*c);
  const target = panel.querySelector('[data-target]');
  target.replaceChildren();
  panel.querySelector('.hill-key span').hidden = !comparison;
  if (comparison) {
    const profile = x=>hillHeight(targetRow,x);
    target.append(svgElement('path',{d:quadraticStoryPath(axes,0,4,profile,2*targetQ*targetC),
      fill:'none',stroke:'var(--accent)','stroke-width':4}));
  }
  group.replaceChildren(svgElement('path',{d:path,fill:'none',stroke:comparison?'var(--hyperbola)':'var(--accent)',
    'stroke-width':comparison?2.5:3,'stroke-dasharray':comparison?'7 5':'none'}));
  const reading = panel.querySelector('#hill-reading');
  const line = (x1,y1,x2,y2,dash='')=>group.append(svgElement('line',{x1,y1,x2,y2,
    stroke:'var(--axis)','stroke-width':1.5,'stroke-dasharray':dash || 'none'}));
  const label = (x,y,text,anchor='middle')=>group.append(svgElement('text',{x,y,'text-anchor':anchor,
    fill:'var(--text)','font-size':14},text));
  if (!solution && !comparison) {
    const x = distance, y = height(x);
    const xText = exampleNumber(x), yText = exampleNumber(y);
    line(X(x),Y(y),X(x),Y(axes.yMin),'4 4');
    line(X(0),Y(y),X(x),Y(y),'4 4');
    // Keep the coordinates inside the chart and away from the rising branch.
    const left = x>=2, nearPeak = Math.abs(q-x)<=0.5 && x<=3.25;
    drawExamplePoint(group,X(x),Y(y),'('+xText+'; '+yText+')',
      nearPeak ? {dx:0,dy:-12,anchor:'middle'} : {dx:left?-9:9,dy:left && x<=q?-12:22,anchor:left?'end':'start'});
    reading.textContent = 'Pie '+xText+' km augstums ir '+yText+' m.\nh('+xText+') = 300 + '+2*q*c+' · '+xText+' − '+c+' · '+xText+'² = '+yText+' m.';
    return axes;
  }
  // In comparison mode reserve the plot for the two curves. Construction
  // lines for the other hill could otherwise obscure the target profile.
  if (comparison) {
    for (const [x,y] of [[0,300],[q,peak],[4,finish]]) {
      group.append(svgElement('circle',{cx:X(x),cy:Y(y),r:4,fill:'var(--hyperbola)'}));
    }
  } else {
    if (!showChange) line(X(0),Y(300),X(q),Y(300),'5 4');
    if (!showChange) line(X(q),Y(300),X(q),Y(peak),'5 4');
    line(X(0),Y(300),X(q),Y(peak),'2 4');
    line(X(q),Y(peak),X(4),Y(peak),'5 4');
    if (!showChange) line(X(q),Y(finish),X(4),Y(finish),'5 4');
    const arrow = (x,from,to)=>{
      const tip = Math.sign(from-to)*Math.min(5,Math.abs(from-to));
      line(x,from,x,to);
      line(x,to,x-4,to+tip);
      line(x,to,x+4,to+tip);
    };
    arrow(X(q)-6,Y(300),Y(peak));
    if (Y(finish)-Y(peak)>12) arrow(X(4)-6,Y(peak),Y(finish));
    // Put endpoint labels on a common baseline, even when the peak is
    // only half a kilometre from the finish. Keep the leaders on the plot.
    const base = Y(axes.yMin);
    line(X(4),Y(finish),X(4),base-27,'2 4');
    drawExamplePoint(group,X(0),Y(300),'Starts: 300 m',{dx:8,dy:base-Y(300)-9});
    drawExamplePoint(group,X(q),Y(peak),exampleNumber(peak)+' m',{dx:0,dy:-12,anchor:'middle'});
    drawExamplePoint(group,X(4),Y(finish),'Finišs: '+finish+' m',{dx:0,dy:base-Y(finish)-9,anchor:'end'});
    const shallow = Y(300)-Y(peak)<55;
    label(X(q/2)-(q===1.5?14:0),Y(shallow?peak:300)-9,q*1000+' m');
    label(X(q)+(shallow?6:-13),Y(peak-up/2)+(shallow?5:0),'D+',shallow?'start':'end');
    if (Y(finish)-Y(peak)>30) label(X(4)-13,Y(peak)+19,'D−','end');
  }
  const same = comparison && q===targetQ && c===targetC;
  // Compose once. Never put protected totals into the live region, even
  // momentarily, when the comparison is the same as the assigned route.
  const question = 'Abu pauguru profili sakrīt. Kā tu to vari matemātiski pierādīt?';
  const title = comparison && !same ? 'Cits paugurs g(x)' : 'Tavs uzdevums h(x)';
  const totals = same && !solution ? '' : title+'\nD+ = '+exampleNumber(up)+' m, D− = '+exampleNumber(down)+' m.\n'+
    (finish===300?'Starts un finišs ir 300 m augstumā.':'Starts ir 300 m, finišs ir '+finish+' m augstumā.')+
    '\nVirsotne ir pie '+exampleNumber(q)+' km, '+exampleNumber(peak)+' m augstumā.\nAugstuma izmaiņa no starta līdz finišam\n'+finish+' − 300 = '+hillSigned(net)+' m.\nVidējais slīpums = '+exampleNumber(up)+' ÷ '+q*1000+' × 100 = '+exampleNumber(slope)+' %.';
  const delta = showChange ? 'Tavs uzdevums · Δh = h(4) − h(0) = '+hillSigned(targetNet)+' m.' : '';
  reading.textContent = [same?question:'',totals,delta].filter(Boolean).join('\n');
  return axes;
}

// Keep both sliders local to the preview. Neither changes the exercise or its answers.
function setupHillPreview(help,row,refreshHint,adaptive) {
  const preview = help.querySelector('#hill-preview'), svg = preview.querySelector('svg');
  const distance = help.querySelector('#hill-count'), height = help.querySelector('#hill-height');
  const reveal = help.querySelector('#hill-show-solution'), compare = help.querySelector('#hill-compare');
  const route = help.querySelector('#hill-route'), other = help.querySelector('#hill-other');
  const toggle = help.querySelector('#hill-toggle-change');
  if (row[0]===2 && row[1]===20) height.value = '60';
  let axes, solution = false, change = false, earned = false;
  function draw() {
    toggle.hidden = !solution;
    toggle.textContent = change ? 'Paslēpt augstuma izmaiņu' : 'Rādīt augstuma izmaiņu';
    const km = exampleNumber(distance.valueAsNumber)+' km';
    distance.setAttribute('aria-valuetext',km);
    help.querySelector('#hill-count-label').textContent = km;
    height.setAttribute('aria-valuetext',height.value+' m');
    help.querySelector('#hill-height-label').textContent = height.value+' m';
    reveal.textContent = solution ? 'Paslēpt risinājumu grafikā' : 'Parādīt risinājumu grafikā';
    // The comparison has its own symmetric profile with a fixed summit at 2 km.
    const profile = other.hidden ? row : [2,height.valueAsNumber/4];
    axes = drawRunHill(preview,profile,distance.valueAsNumber,solution,other.hidden ? null : row,change);
  }
  function showSolution(enabled) {
    solution = enabled;
    change = false;
    if (enabled) distance.value = String(row[0]);
    draw();
  }
  function setComparison(enabled) {
    other.hidden = !enabled;
    route.hidden = reveal.hidden = enabled;
    compare.textContent = enabled ? 'Atgriezties pie uzdevuma grafika' : 'Izpētīt citu pauguru';
    svg.setAttribute('aria-label',enabled?'Uzdevuma paugurs ar nepārtrauktu līkni un cits paugurs ar pārtrauktu līkni':'Uzdevuma paugura augstuma profils');
    draw();
  }
  svg.addEventListener('click',event=>{
    if (!other.hidden) return;
    const point = new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const {plotX,plotY,yMin,yMax} = axes;
    if (point.x<plotX(0) || point.x>plotX(4) || point.y<plotY(yMax) || point.y>plotY(yMin)) return;
    distance.value = String((point.x-plotX(0))/(plotX(1)-plotX(0)));
    showSolution(false);
  });
  distance.addEventListener('input',()=>showSolution(false));
  height.addEventListener('input',()=>{ draw(); refreshHint(); });
  reveal.addEventListener('click',()=>{
    if (solution || confirmSolution(['hill',row,'graph'])) {
      if (!solution) adaptive.helped(true);
      showSolution(!solution);
    }
    else reveal.focus({preventScroll:true});
  });
  toggle.addEventListener('click',()=>{ change=!change; draw(); });
  compare.addEventListener('click',()=>{ setComparison(other.hidden); refreshHint(); });
  preview.addEventListener('toggle',refreshHint);
  draw();
  return status=>{
    if (status==='correct' && !earned) {
      preview.open = true;
      if (!other.hidden) setComparison(false);
      showSolution(true);
    } else if (status!=='correct' && (earned || help.hidden)) showSolution(false);
    earned = status==='correct';
  };
}

// One optional disclosure for the whole series. The climb and KP22 can
// each be solved first. Reading the facts must not count as a hint.
function renderRunFacts(panel) {
  const facts = document.getElementById('spartathlon-facts');
  const solved = panel.querySelector('[data-feedback][data-state="correct"], [data-clock-feedback][data-state="correct"]');
  const moving = !panel.contains(facts);
  facts.hidden = !solved || !!panel.closest('.answer-only');
  if (facts.hidden || moving) {
    facts.open = false;
    for (const section of facts.querySelectorAll('details[open]')) section.open = false;
  }
  if (moving && !facts.hidden) {
    const checks = panel.querySelector('[data-finish]');
    if (checks) checks.append(facts);
    else panel.querySelector('[data-save]').before(facts);
  }
}

function bindRun(key) {
  const lesson = runLessons[key], panel = document.getElementById('run-'+key);
  const fields = [...panel.querySelectorAll('[data-answer]')];
  const feedback=panel.querySelector('[data-feedback]');
  const adaptive = key==='hill' ? bindAdaptivePractice(key,panel,feedback) : null;
  const help = key==='hill' && newStoryControls(key,panel,panel.querySelector('form'),adaptive);
  const drawGraph = key==='pace' && bindPaceGraph(panel,panel.querySelector('[type=range]'));
  let displayed, showHillSolution, previewPace=false, hillError;
  function visibleComparison() {
    return practiceMode==='practice' && help.querySelector('#hill-preview')?.open && !help.querySelector('#hill-other').hidden
      ? [2,help.querySelector('#hill-height').valueAsNumber/4] : null;
  }
  function refreshHillHint() {
    if (hillError===undefined || feedback.dataset.state!=='incorrect' || practiceMode!=='practice') return;
    const hint = hillHint(hillError,fields[hillError].value,hillResults(displayed),visibleComparison());
    if (!feedback.textContent.endsWith(hint)) renderAnswerFeedback(feedback,'incorrect',hint);
  }
  if (key==='pace') {
    const guide = guideBefore(panel.querySelector('form'),'Pie 10 km/h atrodi tempu min/km. Otrajā daļā pārvērt 5:30 min/km decimālminūtēs un atrodi ātrumu km/h.',
      ['v ir ātrums km/h. p(v) ir minūtes vienam kilometram. Dalām 60 minūtes ar stundā veikto kilometru skaitu, tāpēc p(v) = 60/v un v > 0.',
       'Pierakstā min:sek sekundes dala ar 60. Decimālkomats atdala minūtes daļu.'],
      null,'Pie 15 km/h vienu kilometru noskrien 60 ÷ 15 = 4 minūtēs. Pārbaude dod 4 · 15 = 60 min.');
    const preview = document.createElement('button');
    preview.type='button';
    preview.className='work-button';
    preview.textContent='Aplūkot grafiku un otro jautājumu';
    preview.addEventListener('click',()=>{
      if (!previewPace && !confirmSolution(['pace','graph'])) return;
      previewPace=!previewPace;
      preview.textContent=previewPace?'Paslēpt grafiku un otro jautājumu':'Aplūkot grafiku un otro jautājumu';
      render(activeWork());
      fields[0].focus();
    });
    guide.prepend(preview);
  }
  function render(work) {
    adaptive?.dismiss();
    const values=runValues(key,work.answer);
    fields.forEach((f,i)=>{f.value=values[i];});
    const checked=work.status!=='idle';
    const comparison = key==='hill' && displayed===storyData(work) ? visibleComparison() : null;
    const result=checked && work.kind!=='saved' ? assessRun(key,values,undefined,work.variantV1,comparison) :
      {status:work.status,hint:work.checkedHint};
    renderAnswerFeedback(feedback,result.status,key==='hill' ?
      (practiceMode==='practice' || result.status!=='incorrect' ? result.hint : '') : result.hint);
    if (result.status==='correct' && key==='pace') feedback.append(' 5:30 min/km = 5,5 min/km. 60 ÷ 5,5 ≈ 10,91 km/h.');
    if (key==='pace') {
      panel.querySelector('.lesson-guide button').hidden=!!work.predicted;
      panel.querySelector('[data-inverse]').hidden=!(work.predicted || previewPace);
      panel.querySelector('figure').hidden=!(work.predicted || previewPace);
      fields[2].disabled=!runEquals(values[1],5.5);
      if (work.predicted || previewPace) drawGraph();
    }
    if (key==='hill') {
      const row = storyData(work);
      help.hidden = practiceMode!=='practice';
      if (displayed!==row) {
        panel.querySelector('#hill-formula').textContent = storySummary(work);
        help.replaceChildren(panel.querySelector('#hill-guide').content.cloneNode(true));
        explainRunHill(help,row);
        help.append(lessonSymbols(['x ir attālums kilometros no starta. h(x) ir augstums metros. Skaitlis 300 ir augstums startā.',
          'D+ saskaita tikai augstuma pieaugumu. D− saskaita kritumu kā pozitīvu lielumu. Δh ir augstuma izmaiņa no starta līdz finišam. To aprēķina, no kāpuma D+ atņemot kritumu D−.',
          'Slīpums procentos ir kāpums dalīts ar horizontālo attālumu vienādās mērvienībās un reizināts ar 100.']));
        guideBefore(panel.querySelector('form'),storySummary(work)+'. Posmā no 0 līdz 4 km atrodi virsotni (km, m), kāpumu, kritumu, augstuma izmaiņu no starta līdz finišam (m) un augšupceļa slīpumu (%).');
        showHillSolution = setupHillPreview(help,row,refreshHillHint,adaptive);
        displayed = row;
      }
      const netHelp = panel.querySelector('#hill-net-help');
      netHelp.hidden = help.hidden;
      hillError = help.hidden ? undefined : result.wrong;
      fields.forEach((field,i)=>{
        if (hillError===i) {
          field.setAttribute('aria-invalid','true');
          field.setAttribute('aria-describedby',i===4 ? feedback.id+' '+netHelp.id : feedback.id);
        } else {
          field.removeAttribute('aria-invalid');
          if (i===4 && !netHelp.hidden) field.setAttribute('aria-describedby',netHelp.id);
          else field.removeAttribute('aria-describedby');
        }
      });
      const success = !help.hidden && result.status==='correct';
      const finish = panel.querySelector('[data-finish]');
      if (!success && !finish.hidden) {
        finish.querySelectorAll('details').forEach(section=>section.open=false);
        finish.querySelectorAll('p[id],tbody').forEach(node=>node.replaceChildren());
      }
      if (success) showHillChecks(panel,row);
      finish.hidden = !success;
      showHillSolution(help.hidden ? 'idle' : result.status);
    }
    renderRunFacts(panel);
    panel.querySelector('[data-saved]').textContent='';
  }
  function predict() {
    const issue=runningInputIssue('pace',[fields[0].value],[0]);
    if (issue) {
      renderAnswerFeedback(feedback,issue.status,issue.hint);
      fields[0].focus();
      return;
    }
    if (!previewPace && !activeWork().predicted && !confirmSolution(['pace','graph'])) return;
    updateDraft({predicted:true});
    render(activeWork());
    fields[1].focus();
  }
  panel.querySelector('[data-predict]')?.addEventListener('click',predict);
  fields.forEach(field=>field.addEventListener('input',()=>{
    adaptive?.edit();
    updateDraft({answer:JSON.stringify(fields.map(f=>f.value)),status:'idle'});
    editFeedback(feedback,()=>render(activeWork()));
  }));
  panel.querySelector('form').addEventListener('submit',event=>{
    event.preventDefault();
    if (key==='pace' && !activeWork().predicted && !previewPace) {predict();return;}
    const work = activeWork();
    const result = assessRun(key,fields.map(f=>f.value),undefined,work.variantV1);
    updateDraft({status:result.status,checkedHint:result.hint ?? ''});
    render(activeWork());
    adaptive?.checked(work,result);
  });
  return {...lesson,key,panel,input:fields[0],render,set:[[key]],solved:new Set()};
}
// Both grading and plotting read the same time and pace models.
function timeReserve(x) {
  return x * (x - 3) * (x - 6) / 8;
}
function remainingRun(x, stop) {
  const distance = 30 - x;
  const minutes = 180 - 8 * x - stop;
  return {distance, minutes, pace:minutes / distance};
}
function paceReading(minutes) {
  const seconds = Math.round(minutes * 60);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}
function clockReading(seconds) {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(n => String(n).padStart(2, '0')).join(':');
}
const kp22Duration = Math.round(79.8 * 8 * 60);
const kp22Arrival = 7 * 3600 + kp22Duration;
function checkpointVerdict(answer) {
  const time = answer.trim();
  if (!time) return {status:'empty',hint:'Ievadi ierašanās laiku.'};
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(time)) return {status:'invalid',hint:'Ievadi laiku formātā hh:mm:ss.'};
  if (time === clockReading(kp22Arrival)) return {status:'correct'};
  if (time === clockReading(kp22Duration)) return {status:'incorrect',hint:'Pārbaudi, vai skrējiena ilgumam pieskaitīji starta laiku.'};
  if (time === '17:38:40') return {status:'incorrect',hint:'Atceries, ka minūtes decimāldaļa jāreizina ar 60.'};
  return {status:'incorrect',hint:'Pārbaudi skrējiena ilgumu un ierašanās laiku.'};
}
function assessRunningPlan(key, values) {
  const issue=runningInputIssue(key,values,key==='reserve'?[3,4]:[0,1,2,3,4]);
  if (issue) return issue;
  if (key==='reserve' && values.slice(0,3).some(text=>!text)) return {status:'empty',hint:'Atzīmē kilometrus un izvēlies abus intervālus.'};
  let hint;
  if (key === 'reserve') {
    const [roots, ahead, behind, two, four] = values;
    if (roots !== '0, 3, 6') hint = 'Meklē visus punktus, kuros laika rezerve ir nulle.';
    else if (ahead !== '0 < x < 3' || behind !== '3 < x < 6') hint = 'Kur līkne ir virs nulles un kur zem tās?';
    else if (!runEquals(two, 6 * 2 - timeReserve(2))) hint = (runEquals(two, 6 * 4 - timeReserve(4))?'Tas ir laiks pie 4 km. ':'')+
      'Pie 2 km no plānotā laika atņem pozitīvo rezervi.';
    else if (!runEquals(four, 6 * 4 - timeReserve(4))) hint = (runEquals(four, 6 * 2 - timeReserve(2))?'Tas ir laiks pie 2 km. ':'')+
      'Matīss šeit atpaliek par minūti. Vai viņš ir skrējis ilgāk vai īsāku laiku par plānotajām 24 minūtēm?';
  } else {
    const [distance, minutes, pace, stopMinutes, stopPace] = values;
    const free = remainingRun(6, 0), stopped = remainingRun(6, 12);
    const samePace = (raw,n)=>raw.trim()===paceReading(n) || runEquals(raw,n);
    if (!runEquals(distance, free.distance)) hint = 'No 30 km atņem kāpumā veiktos 6 km.';
    else if (!runEquals(minutes, free.minutes)) hint = runEquals(minutes, stopped.minutes)
      ? 'Tas ir kustības laiks ar 12 min pieturu. Šajā laukā pieturas nav.'
      : 'No 180 minūtēm atņem kāpumā pavadīto laiku.';
    else if (!samePace(pace,free.pace)) hint = samePace(pace,stopped.pace)
      ? 'Tas ir temps ar pieturu. Izmanto visas kustībai pieejamās minūtes bez pieturas.'
      : 'Atlikušo kustības laiku izdali ar atlikušo distanci. Pusminūte ir 30 sekundes.';
    else if (!runEquals(stopMinutes, stopped.minutes) || !samePace(stopPace,stopped.pace)) {
      const other = !runEquals(stopMinutes, stopped.minutes) ? runEquals(stopMinutes, free.minutes) : samePace(stopPace, free.pace);
      hint = (other?'Tas ir rezultāts bez pieturas. ':'')+
        'No '+free.minutes+' minūtēm pietura aizņem 12 minūtes. Cik laika paliek kustībai atlikušajos '+free.distance+' km?';
    }
  }
  if (!hint) return {status:'correct'};
  return {status:values.some(v=>v.trim()) ? 'incorrect' : 'empty', hint};
}
function drawRunningPlan(key, panel) {
  const reserve = key === 'reserve';
  const axes = drawExampleAxes(key, reserve
    ? {xMax:6,yMin:-1.5,yMax:1.5,xStep:1,yStep:0.5,xLabel:'Veiktā distance (km)',yLabel:'Laika rezerve pret plānu (min)',separateUnits:true}
    : {xMax:10,yMin:4,yMax:6.5,xStep:2,yStep:0.5,xLabel:'Kāpuma garums (km)',yLabel:'Atlikušā posma temps (min/km)',separateUnits:true});
  const stop = reserve ? 0 : Number(panel.querySelector('[data-stop]').value);
  const model = reserve ? timeReserve : x => remainingRun(x, stop).pace;
  const curve = panel.querySelector('[data-curve]');
  const path = [];
  for (let i=0; i<=180; i++) {
    const x = axes.xMax * i / 180;
    path.push((i ? 'L' : 'M') + axes.plotX(x) + ' ' + axes.plotY(model(x)));
  }
  curve.replaceChildren(svgElement('path',{d:path.join(' '),fill:'none',stroke:'var(--accent)','stroke-width':3}));
  if (reserve) {
    for (const x of [2,4]) {
      const y = model(x);
      drawExamplePoint(curve,axes.plotX(x),axes.plotY(y),'('+x+'; '+(y>0?'+':'')+exampleNumber(y)+')',{dx:8,dy:y>0?-9:16});
    }
  } else {
    const x = Number(panel.querySelector('[data-distance]').value), y=model(x);
    drawExamplePoint(curve,axes.plotX(x),axes.plotY(y),paceReading(y),{dx:x<5?8:-8,dy:-9,anchor:x<5?'start':'end'});
    panel.querySelector('[data-reading]').textContent = 'Kāpums: '+x+' km. Pieturas: '+stop+' min. Atlikušā posma kustības temps: '+paceReading(y)+' min/km.';
  }
}
function bindRunningPlan(key) {
  const lesson = runLessons[key], panel = document.getElementById('run-'+key);
  const form = panel.querySelector('form'), fields = [...form.querySelectorAll('[data-answer]')];
  const timeFields = form.querySelectorAll('[data-km]');
  const boxes = [...form.querySelectorAll('[type=checkbox]')], clock = panel.querySelector('[data-clock]');
  const feedback = panel.querySelector('[data-feedback]');
  if (key==='reserve') {
    guideBefore(form,'Atzīmē visus kilometrus, kuros Matīss ir tieši laikā, izvēlies abus intervālus un aprēķini faktiskos laikus pie 2 un 4 km minūtēs.',
      ['x ir veiktā distance km. Plānotais laiks ir 6x minūtes.',
       'R ir plānotais laiks mīnus faktiskais laiks. Pozitīva rezerve nozīmē, ka Matīss ir priekšā. Ja R < 0, viņš kavē.'],
      null,'Ja plāns ir 30 min un rezerve −2 min, tad pagājušas 30 − (−2) = 32 min.');
  } else {
    guideBefore(form,'Vērtētais kāpums ir 6 km. No 30 km un 180 min atrodi atlikušo distanci, kustības laiku un tempu (min:sek uz km) bez pieturas un ar 12 min pieturu.',
      ['x ir kāpuma garums km. Grafika slīdnis maina tikai izpēti. Augšup vajag 8x minūtes.',
       'y ir atlikušā posma temps. No 180 minūtēm atņem kāpumu un pieturu, tad dala ar atlikušajiem 30 − x kilometriem. Attālumam un laikam jābūt pozitīviem.'],
      null,'Ja 10 km paliek 65 minūtes, tad 65 ÷ 10 = 6,5 min/km. Pusminūte ir 30 sekundes, tātad temps ir 6:30.');
    guideBefore(clock.closest('label'),'KP22. Starts 07:00, distance 79,8 km un temps 8:00 min/km. Ieraksti ierašanās pulksteņa laiku formātā hh:mm:ss.',
      ['Ilgums ir distance kilometros reizināta ar tempu min/km. Pulksteņa laiku iegūst, ilgumam pieskaitot starta laiku.'],
      ['Ceļā paiet 79,8 · 8 = 638,4 min.',
       '600 min ir 10 h. Atlikušās 38,4 min ir 38 min un 0,4 · 60 = 24 s.',
       'Pie starta laika pieskaiti ilgumu. 07:00:00 + 10:38:24 = 17:38:24.',
       'Atņemot 07:00:00, iegūst sākotnējo ilgumu. Ierašanās ir pēc slēgšanas 16:30.']);
  }
  function answers() {
    const values = fields.map(field=>field.value);
    if (boxes.length) values.unshift(boxes.filter(box=>box.checked).map(box=>box.value).join(', '));
    if (clock) values.push(clock.value);
    return values;
  }
  // The climb and KP22 share one saved record, but are checked independently.
  const message = panel.querySelector('[data-clock-feedback]');
  function renderClock(work) {
    clock.value = runValues(key,work.answer).at(-1);
    panel.querySelector('[data-checkpoint]').hidden = false;
    const verdict = work.checkpointChecked ? checkpointVerdict(clock.value) : {status:'idle'};
    const error = !['idle','correct'].includes(verdict.status);
    if (error) clock.setAttribute('aria-invalid','true');
    else clock.removeAttribute('aria-invalid');
    renderAnswerFeedback(message,verdict.status,verdict.hint || feedbackMessages[verdict.status],false);
    const explanation = panel.querySelector('[data-clock-worked]');
    explanation.hidden = verdict.status !== 'correct';
    explanation.textContent = explanation.hidden ? '' : '79,8 × 8 = 638,4 min = 10 h 38 min 24 s. Ierašanās '+clockReading(kp22Arrival)+'. Kavējums pret 16:30 ir '+clockReading(kp22Arrival-16.5*3600)+'.';
    renderRunFacts(panel);
  }
  function render(work, includeClock = true) {
    const values = runValues(key,work.answer);
    if (boxes.length) {
      const selected = values[0].split(', ');
      boxes.forEach(box=>{box.checked=selected.includes(box.value);});
    }
    fields.forEach((field,i)=>{field.value=values[boxes.length ? i+1 : i];});
    for (const field of timeFields) {
      const hint = document.getElementById('reserve-plan-'+field.dataset.km);
      hint.hidden = !runEquals(field.value, 6 * Number(field.dataset.km));
      if (hint.hidden) field.removeAttribute('aria-describedby');
      else field.setAttribute('aria-describedby',hint.id);
    }
    const result = work.kind==='saved' || work.status==='idle' ?
      {status:work.status,hint:work.checkedHint} : assessRunningPlan(key,values);
    renderAnswerFeedback(feedback,result.status,result.hint);
    const correct = result.status === 'correct', worked = panel.querySelector('[data-worked]');
    worked.hidden = !correct;
    worked.textContent = key==='reserve'
      ? 'Pie 2 km R = +1 min: 12 − 1 = 11 min. Pie 4 km R = −1 min: 24 − (−1) = 25 min.'
      : 'Atliek 30 − 6 = 24 km. Kāpumam vajag 6 × 8 = 48 min. Bez pieturas: 180 − 48 = 132 min un 132 ÷ 24 = 5:30 min/km. Ar pieturu: 132 − 12 = 120 min un 120 ÷ 24 = 5:00 min/km.';
    if (clock && includeClock) renderClock(work);
    else renderRunFacts(panel);
    panel.querySelector('[data-saved]').textContent = '';
    drawRunningPlan(key,panel);
  }
  form.addEventListener('input',()=>{
    updateDraft({answer:JSON.stringify(answers()),status:'idle'});
    editFeedback(feedback,()=>render(activeWork(),false));
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const result = assessRunningPlan(key,answers());
    if (clock && result.status==='correct') {
      panel.querySelector('[data-distance]').value='6';
      panel.querySelector('[data-stop]').value='12';
    }
    updateDraft({status:result.status,checkedHint:result.hint ?? ''});
    render(activeWork(),false);
  });
  if (clock) {
    for (const control of panel.querySelectorAll('[data-stop],[data-distance]')) control.addEventListener('input',()=>drawRunningPlan(key,panel));
    clock.addEventListener('input',()=>{
      updateDraft({answer:JSON.stringify(answers()),checkpointChecked:false});
      editFeedback(message,()=>renderClock(activeWork()));
      panel.querySelector('[data-saved]').textContent = '';
    });
    clock.form.addEventListener('submit',event=>{
      event.preventDefault();
      updateDraft({checkpointChecked:true});
      renderClock(activeWork());
    });
  }
  return {...lesson,key,panel,input:boxes[0] ?? fields[0],render,set:[[key]],solved:new Set()};
}
const runningSeries = {week:bindTrainingWeek(),pace:bindRun('pace'),hill:bindRun('hill'),reserve:bindRunningPlan('reserve'),climb:bindRunningPlan('climb')};

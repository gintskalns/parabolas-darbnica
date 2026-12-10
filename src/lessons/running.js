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
    fields:['Virsotne (km)','Augstums (m)','D+ (m)','D− (m)','Finišs mīnus starts (m)','Slīpums (%)']}
};
const paceAt = speed => 60/speed;
const hillAt = (x,A) => 300 + A*(1-((x-2)/2)**2);
const uphillSlope = A => A/2000*100;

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
function assessRun(key,values,weekVariant) {
  if (key==='week') return assessTrainingWeek(values,trainingWeek(weekVariant));
  if (key==='reserve' || key==='climb') return assessRunningPlan(key,values);
  const peak = hillAt(2,80), climb = peak-hillAt(0,80);
  const expected = key==='pace' ? [paceAt(10),5.5,Number(paceAt(5.5).toFixed(2))] :
    [2,peak,climb,climb,0,uphillSlope(climb)];
  const wrong = expected.findIndex((n,i)=>!(key==='pace' && i===0 && values[i].trim()==='6:00') && !runEquals(values[i],n));
  if (wrong<0) return {status:'correct'};
  let hint = 'Pārbaudi lauku «'+runLessons[key].fields[wrong]+'».';
  if (key==='pace') hint = ['Vienā stundā ir 60 minūtes. Cik minūtes vajag vienam kilometram?',
    'Kādu minūtes daļu veido 30 sekundes?', 'Dali 60 ar tempu decimālminūtēs un noapaļo līdz simtdaļām.'][wrong];
  if (key==='pace' && runEquals(values[1],5.3)) hint = 'Kādu minūtes daļu veido 30 sekundes?';
  if (key==='pace' && runEquals(values[1],11)) hint = 'Šajā laukā ievadi viena kilometra laiku minūtēs. Ātrumu km/h ievadi nākamajā laukā.';
  if (key==='hill' && runEquals(values[2],0) && runEquals(values[4],0))
    hint = 'Salīdzini starta un virsotnes augstumu grafikā. D+ skaita augšup veikto kāpumu.';
  return {status:values.some(v=>v.trim())?'incorrect':'empty',hint};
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
function drawRunHill(panel,value,checked) {
  const {plotX,plotY} = drawExampleAxes('hill',{xMax:4,yMin:280,yMax:420,xStep:1,yStep:20,
    xLabel:'Horizontālais attālums (km)',yLabel:'Augstums virs jūras līmeņa (m)',separateUnits:true});
  const group = panel.querySelector('[data-curve]');
  // A quadratic Bézier draws the full hill exactly, including its two equal endpoints.
  const path = 'M '+plotX(0)+' '+plotY(hillAt(0,value))+' Q '+plotX(2)+' '+plotY(300+2*value)+' '+plotX(4)+' '+plotY(hillAt(4,value));
  group.replaceChildren(svgElement('path',{d:path,fill:'none',stroke:'var(--accent)','stroke-width':3}));
  const reading = panel.querySelector('[data-reading]');
  reading.textContent = 'A = '+value+' m.';
  if (checked) {
    drawExamplePoint(group,plotX(0),plotY(300),'Starts: 300 m',{dx:5,dy:18});
    drawExamplePoint(group,plotX(2),plotY(hillAt(2,value)),hillAt(2,value)+' m');
    reading.textContent += ' Starts un finišs ir 300 m augstumā. Virsotne ir pie 2 km, '+hillAt(2,value)+' m augstumā. Vidējais augšupceļa slīpums: '+value+' ÷ 2000 × 100 = '+exampleNumber(uphillSlope(value))+' %.';
  }
}

function bindRun(key) {
  const lesson = runLessons[key], panel = document.getElementById('run-'+key);
  const fields = [...panel.querySelectorAll('[data-answer]')], slider=panel.querySelector('[type=range]');
  const feedback=panel.querySelector('[data-feedback]'), save=panel.querySelector('[data-save]');
  const drawGraph = key==='pace' ? bindPaceGraph(panel,slider) : () => drawRunHill(panel,slider.valueAsNumber,activeWork().status!=='idle');
  function render(work) {
    const values=runValues(key,work.answer);
    fields.forEach((f,i)=>{f.value=values[i];});
    const checked=work.status!=='idle';
    const result=checked ? assessRun(key,values) : {status:'idle'};
    renderAnswerFeedback(feedback,result.status,result.status==='incorrect'?result.hint:undefined);
    if (result.status==='correct' && key==='pace') feedback.append(' 5:30 min/km = 5,5 min/km. 60 ÷ 5,5 ≈ 10,91 km/h.');
    if (key==='pace') {
      panel.querySelector('[data-inverse]').hidden=!work.predicted;
      panel.querySelector('figure').hidden=!work.predicted;
      fields[2].disabled=!runEquals(values[1],5.5);
    }
    if (key==='hill') {
      slider.disabled=result.status!=='correct';
      if (slider.disabled) slider.value='80';
    }
    panel.querySelector('[data-finish]').hidden=result.status!=='correct';
    save.disabled=!['correct','incorrect'].includes(result.status);
    panel.querySelector('[data-saved]').textContent='';
    if (!panel.querySelector('figure').hidden) drawGraph();
  }
  function predict() {
    if (!fields[0].value.trim()) {fields[0].focus();return;}
    updateDraft({predicted:true});
    render(activeWork());
    fields[1].focus();
  }
  panel.querySelector('[data-predict]')?.addEventListener('click',predict);
  fields.forEach(field=>field.addEventListener('input',()=>{
    updateDraft({answer:JSON.stringify(fields.map(f=>f.value)),status:'idle'});
    render(activeWork());
  }));
  panel.querySelector('form').addEventListener('submit',event=>{
    event.preventDefault();
    if (key==='pace' && !activeWork().predicted) {predict();return;}
    updateDraft({status:assessRun(key,fields.map(f=>f.value)).status});
    render(activeWork());
  });
  if (key==='hill') slider.addEventListener('input',drawGraph);
  save.addEventListener('click',()=>{saveAttempt();panel.querySelector('[data-saved]').textContent=workStatus.textContent;});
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
  if (!answer.trim()) return {status:'empty'};
  if (answer.trim() === clockReading(kp22Arrival)) return {status:'correct'};
  return {status:'incorrect', hint:answer.trim() === clockReading(kp22Duration)
    ? 'Tu atradi skrējiena ilgumu. Pieskaiti starta laiku 07:00.'
    : 'Reizini 79,8 km ar 8 min/km un pieskaiti iegūto ilgumu starta laikam.'};
}
function assessRunningPlan(key, values) {
  let hint;
  if (key === 'reserve') {
    const [roots, ahead, behind, two, four] = values;
    if (roots !== '0, 3, 6') hint = 'Meklē visus punktus, kuros laika rezerve ir nulle.';
    else if (ahead !== '0 < x < 3' || behind !== '3 < x < 6') hint = 'Kur līkne ir virs nulles un kur zem tās?';
    else if (!runEquals(two, 6 * 2 - timeReserve(2))) hint = 'Pie 2 km no plānotā laika atņem pozitīvo rezervi.';
    else if (!runEquals(four, 6 * 4 - timeReserve(4))) hint = 'Matīss šeit atpaliek par minūti. Vai viņš ir skrējis ilgāk vai īsāku laiku par plānotajām 24 minūtēm?';
  } else {
    const [distance, minutes, pace, stopMinutes, stopPace] = values;
    const free = remainingRun(6, 0), stopped = remainingRun(6, 12);
    if (!runEquals(distance, free.distance)) hint = 'No 30 km atņem kāpumā veiktos 6 km.';
    else if (!runEquals(minutes, free.minutes)) hint = 'No 180 minūtēm atņem kāpumā pavadīto laiku.';
    else if (pace.trim() !== paceReading(free.pace) && !runEquals(pace, free.pace)) hint = 'Atlikušo kustības laiku izdali ar atlikušo distanci. Pusminūte ir 30 sekundes.';
    else if (!runEquals(stopMinutes, stopped.minutes) || (stopPace.trim() !== paceReading(stopped.pace) && !runEquals(stopPace, stopped.pace))) {
      hint = 'No '+free.minutes+' minūtēm pietura aizņem 12 minūtes. Cik laika paliek kustībai atlikušajos '+free.distance+' km?';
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
  const save = panel.querySelector('[data-save]'), feedback = panel.querySelector('[data-feedback]');
  function answers() {
    const values = fields.map(field=>field.value);
    if (boxes.length) values.unshift(boxes.filter(box=>box.checked).map(box=>box.value).join(', '));
    if (clock) values.push(clock.value);
    return values;
  }
  function render(work) {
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
    const result = work.status === 'idle' ? {status:'idle'} : assessRunningPlan(key,values);
    renderAnswerFeedback(feedback,result.status,result.hint);
    const correct = result.status === 'correct', worked = panel.querySelector('[data-worked]');
    worked.hidden = !correct;
    worked.textContent = key==='reserve'
      ? 'Pie 2 km R = +1 min: 12 − 1 = 11 min. Pie 4 km R = −1 min: 24 − (−1) = 25 min.'
      : 'Atliek 30 − 6 = 24 km. Kāpumam vajag 6 × 8 = 48 min. Bez pieturas: 180 − 48 = 132 min un 132 ÷ 24 = 5:30 min/km. Ar pieturu: 132 − 12 = 120 min un 120 ÷ 24 = 5:00 min/km.';
    if (clock) {
      clock.value = values.at(-1);
      panel.querySelector('[data-checkpoint]').hidden = !correct;
      const verdict = work.checkpointChecked ? checkpointVerdict(clock.value) : {status:'idle'};
      const message = panel.querySelector('[data-clock-feedback]');
      renderAnswerFeedback(message,verdict.status,verdict.hint);
      if (verdict.status === 'correct') message.append(' 79,8 × 8 = 638,4 min = 10 h 38 min 24 s. Ierašanās '+clockReading(kp22Arrival)+'. Kavējums pret 16:30 ir '+clockReading(kp22Arrival-16.5*3600)+'.');
    }
    panel.querySelector('[data-saved]').textContent = '';
    save.disabled = !['incorrect','correct'].includes(result.status);
    drawRunningPlan(key,panel);
  }
  form.addEventListener('input',()=>{
    updateDraft({answer:JSON.stringify(answers()),status:'idle',checkpointChecked:false});
    render(activeWork());
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const result = assessRunningPlan(key,answers());
    if (clock && result.status==='correct') {
      panel.querySelector('[data-distance]').value='6';
      panel.querySelector('[data-stop]').value='12';
    }
    updateDraft({status:result.status});
    render(activeWork());
  });
  if (clock) {
    for (const control of panel.querySelectorAll('[data-stop],[data-distance]')) control.addEventListener('input',()=>drawRunningPlan(key,panel));
    clock.addEventListener('input',()=>{
      updateDraft({answer:JSON.stringify(answers()),checkpointChecked:false});
      render(activeWork());
    });
    clock.form.addEventListener('submit',event=>{
      event.preventDefault();
      updateDraft({checkpointChecked:true});
      render(activeWork());
    });
  }
  save.addEventListener('click',()=>{saveAttempt();panel.querySelector('[data-saved]').textContent=workStatus.textContent;});
  return {...lesson,key,panel,input:boxes[0] ?? fields[0],render,set:[[key]],solved:new Set()};
}
const runningSeries = {week:bindTrainingWeek(),pace:bindRun('pace'),hill:bindRun('hill'),reserve:bindRunningPlan('reserve'),climb:bindRunningPlan('climb')};

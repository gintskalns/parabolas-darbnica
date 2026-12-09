const runLessons = {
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
function assessRun(key,values) {
  const peak = hillAt(2,80), climb = peak-hillAt(0,80);
  const expected = key==='pace' ? [paceAt(10),5.5,Number(paceAt(5.5).toFixed(2))] :
    [2,peak,climb,climb,0,uphillSlope(climb)];
  const wrong = expected.findIndex((n,i)=>!(key==='pace' && i===0 && values[i].trim()==='6:00') && !runEquals(values[i],n));
  if (wrong<0) return {status:'correct'};
  let hint = 'Pārbaudi lauku «'+runLessons[key].fields[wrong]+'».';
  if (key==='pace') hint = ['Vienā stundā ir 60 minūtes. Cik minūtes vajag vienam kilometram?',
    'Kādu minūtes daļu veido 30 sekundes?', 'Dali 60 ar tempu decimālminūtēs un noapaļo līdz simtdaļām.'][wrong];
  if (key==='pace' && runEquals(values[1],5.3)) hint = 'Kādu minūtes daļu veido 30 sekundes?';
  if (key==='hill' && runEquals(values[2],0) && runEquals(values[4],0))
    hint = 'Salīdzini starta un virsotnes augstumu grafikā. D+ skaita augšup veikto kāpumu.';
  return {status:values.some(v=>v.trim())?'incorrect':'empty',hint};
}
function drawRun(panel,key,value,checked) {
  const pace = key==='pace';
  const axes = drawExampleAxes(key, pace ?
    {xMax:20,yMax:12,xStep:5,yStep:3,xLabel:'Ātrums (km/h)',yLabel:'Temps (min/km)',separateUnits:true} :
    {xMax:4,yMin:280,yMax:420,xStep:1,yStep:20,xLabel:'Horizontālais attālums (km)',yLabel:'Augstums virs jūras līmeņa (m)',separateUnits:true});
  const {plotX,plotY} = axes;
  const group = panel.querySelector('[data-curve]');
  // A quadratic Bézier draws the full hill exactly, including its two equal endpoints.
  const path = pace ? hyperbolaBranch(60,1,axes,plotX,plotY) :
    'M '+plotX(0)+' '+plotY(hillAt(0,value))+' Q '+plotX(2)+' '+plotY(300+2*value)+' '+plotX(4)+' '+plotY(hillAt(4,value));
  group.replaceChildren(svgElement('path',{d:path,fill:'none',stroke:'var(--accent)','stroke-width':3}));
  const reading = panel.querySelector('[data-reading]');
  if (pace) {
    const minutes = paceAt(value), seconds = Math.round(minutes*60);
    const time = Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    drawExamplePoint(group,plotX(value),plotY(minutes),time,{dx:-8,dy:-10,anchor:'end'});
    reading.textContent = value+' km/h → '+time+' min/km. Jo lielāks ātrums, jo mazāk laika vajag vienam kilometram.';
  } else {
    reading.textContent = 'A = '+value+' m.';
    if (checked) {
      drawExamplePoint(group,plotX(0),plotY(300),'Starts: 300 m',{dx:5,dy:18});
      drawExamplePoint(group,plotX(2),plotY(hillAt(2,value)),hillAt(2,value)+' m');
      reading.textContent += ' Starts un finišs ir 300 m augstumā. Virsotne ir pie 2 km, '+hillAt(2,value)+' m augstumā. Vidējais augšupceļa slīpums: '+value+' ÷ 2000 × 100 = '+exampleNumber(uphillSlope(value))+' %.';
    }
  }
}

function bindRun(key) {
  const lesson = runLessons[key], panel = document.getElementById('run-'+key);
  const fields = [...panel.querySelectorAll('[data-answer]')], slider=panel.querySelector('[type=range]');
  const feedback=panel.querySelector('[data-feedback]'), save=panel.querySelector('[data-save]');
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
    if (!panel.querySelector('figure').hidden) drawRun(panel,key,+slider.value,checked);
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
  slider.addEventListener('input',()=>drawRun(panel,key,+slider.value,activeWork().status!=='idle'));
  save.addEventListener('click',()=>{saveAttempt();panel.querySelector('[data-saved]').textContent=workStatus.textContent;});
  return {...lesson,key,panel,input:fields[0],render,set:[[key]],solved:new Set()};
}
const runningSeries = {pace:bindRun('pace'),hill:bindRun('hill')};

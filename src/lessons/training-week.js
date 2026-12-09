const trainingDays = [
  ['Pirmdiena',0,0], ['Otrdiena',10,100], ['Trešdiena',8,120],
  ['Ceturtdiena',10,200], ['Piektdiena',0,0], ['Sestdiena',20,420]
];
const weekGoal = {km:60, climb:1200};
const throughSaturday = trainingDays.reduce((sum,[,km,climb]) =>
  ({km:sum.km+km, climb:sum.climb+climb}), {km:0,climb:0});
const sundayGoal = {km:weekGoal.km-throughSaturday.km, climb:weekGoal.climb-throughSaturday.climb};
const lapKm = 4;
const sundayLaps = sundayGoal.km/lapKm;

function lapTotals(a,b) {
  return {km:lapKm*(a+b), climb:60*a+150*b};
}

function submittedLaps(values) {
  const counts = values.slice(2).map(text => /^\d+$/.test(text.trim()) ? Number(text) : NaN);
  const [a,b] = counts, totals = lapTotals(a,b);
  return Number.isSafeInteger(totals.climb) && Number.isSafeInteger(totals.km) ? {a,b,...totals} : null;
}

function assessTrainingWeek(values) {
  if (!values.some(v=>v.trim())) return {status:'empty'};
  const kmOK = runEquals(values[0],sundayGoal.km), climbOK = runEquals(values[1],sundayGoal.climb);
  if (!kmOK || !climbOK) {
    const hint = [kmOK ? 'Trūkstošā distance ir pareiza.' : 'No 60 km atņem pirmo sešu dienu distanci.',
      climbOK ? 'Trūkstošais kāpums ir pareizs.' : 'No 1200 m atņem pirmo sešu dienu kāpumu.'].join(' ');
    return {status:'incorrect',hint};
  }
  if (!values[2].trim() && !values[3].trim()) return {status:'empty',hint:'Pareizi aprēķināts atlikums! Svētdien vajag 12 km un 360 m D+. Tagad izvēlies A un B apļu skaitu.'};
  const laps = submittedLaps(values);
  if (!laps) return {status:'incorrect',hint:'Ievadi abu apļu skaitu veselos nenegatīvos skaitļos. Der arī 0 apļi.'};
  const {km,climb} = laps;
  if (km===sundayGoal.km && climb===sundayGoal.climb) return {status:'correct'};
  const distance = km===sundayGoal.km ? 'Distances mērķis sasniegts.' : 'Svētdien sanāk '+km+' km, bet vajag '+sundayGoal.km+' km.';
  const difference = climb-sundayGoal.climb;
  let height = difference===0 ? 'Kāpuma mērķis sasniegts.' :
    'Kāpuma ir par '+Math.abs(difference)+' m '+(difference>0?'vairāk.':'mazāk.');
  if (km===sundayGoal.km) height += difference>0
    ? ' Kā mainītos kāpums, ja vienu B apli aizstātu ar A apli?'
    : ' Kā mainītos kāpums, ja vienu A apli aizstātu ar B apli?';
  return {status:'incorrect',hint:distance+' '+height};
}

function bindTrainingWeek() {
  const panel = document.getElementById('run-week'), form = panel.querySelector('form');
  const fields = [...form.querySelectorAll('[data-answer]')], feedback = panel.querySelector('[data-feedback]');
  const save = panel.querySelector('[data-save]'), figure = panel.querySelector('figure');
  const slot = figure.parentElement, explorer = document.getElementById('week-explorer');
  const caption = figure.querySelector('figcaption'), coordinate = figure.querySelector('[data-coordinate]');
  const rows = panel.querySelector('[data-days]');
  for (const [day,km,climb] of trainingDays) {
    const row = rows.insertRow(), heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = day;
    row.append(heading);
    row.insertCell().textContent = km;
    row.insertCell().textContent = climb;
  }
  const axes = drawExampleAxes('week',{xMax:sundayLaps,yMax:540,xStep:1,yStep:90,separateUnits:true,
    xLabel:'B apļu skaits',yLabel:'Svētdienas D+ (m)',bottom:209});
  const markers = [];
  function selectPoint(b) {
    const a = sundayLaps-b, {km,climb} = lapTotals(a,b);
    markers.forEach((point,i)=>point.setAttribute('aria-pressed',String(i===b)));
    coordinate.setAttribute('text-anchor',b===sundayLaps?'end':'start');
    coordinate.setAttribute('x',axes.plotX(b)+(b===sundayLaps?-10:10));
    coordinate.setAttribute('y',axes.plotY(climb)-10);
    coordinate.textContent = '('+b+'; '+climb+')';
    caption.textContent = 'A apļi: '+a+' · B apļi: '+b+'. Svētdien: '+km+' km un '+climb+' m D+.';
  }
  for (let b=0;b<=sundayLaps;b++) {
    const {climb} = lapTotals(sundayLaps-b,b);
    const group = svgElement('g',{role:'button',tabindex:0,'aria-label':'B apļi: '+b+', kāpums '+climb+' m',
      transform:'translate('+axes.plotX(b)+' '+axes.plotY(climb)+')'});
    group.append(svgElement('circle',{r:25,fill:'transparent'}),svgElement('circle',{r:6,class:'week-marker'}));
    group.addEventListener('click',()=>selectPoint(b));
    group.addEventListener('keydown',event=>{
      if (event.key==='Enter' || event.key===' ') {event.preventDefault();selectPoint(b);}
    });
    markers.push(group);
    figure.querySelector('[data-points]').append(group);
  }
  selectPoint(0);

  function showExplorer(open) {
    explorer.hidden = !open;
    const parent = open ? explorer : slot;
    if (figure.parentElement!==parent) parent.append(figure);
    if (open) figure.hidden = false;
  }
  function render(work) {
    const values = runValues('week',work.answer), checked = work.status!=='idle';
    fields.forEach((f,i)=>{f.value=values[i];});
    const result = checked ? assessTrainingWeek(values) : {status:'idle'};
    const laps = submittedLaps(values);
    renderAnswerFeedback(feedback,result.status,result.hint);
    if (checked && laps) {
      feedback.append(' Svētdien: '+laps.km+' km un '+laps.climb+' m D+.');
      if (result.status==='correct') feedback.append(' Nedēļā: '+weekGoal.km+' km un '+weekGoal.climb+' m D+.');
      if (laps.a+laps.b===sundayLaps) selectPoint(laps.b);
    }
    if (explorer.hidden) figure.hidden = !runEquals(values[0],sundayGoal.km);
    panel.querySelector('[data-effort]').hidden = result.status!=='correct';
    save.disabled = !['incorrect','correct'].includes(result.status);
    panel.querySelector('[data-saved]').textContent = '';
  }
  form.addEventListener('input',()=>{
    updateDraft({answer:JSON.stringify(fields.map(f=>f.value)),status:'idle'});
    render(activeWork());
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    updateDraft({status:assessTrainingWeek(fields.map(f=>f.value)).status});
    render(activeWork());
  });
  save.addEventListener('click',()=>{saveAttempt();panel.querySelector('[data-saved]').textContent=workStatus.textContent;});
  return {...runLessons.week,key:'week',set:[['week']],solved:new Set(),panel,input:fields[0],render,showExplorer};
}

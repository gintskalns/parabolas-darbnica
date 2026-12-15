const trainingDayNames = ['Pirmdiena','Otrdiena','Trešdiena','Ceturtdiena','Piektdiena','Sestdiena'];
// Keep the IDs and their numbers stable so saved attempts can be reopened.
// Each row holds six [km, D+] pairs, then lap length, both climbs and the solution.
const trainingWeeks = [
  [0, [[0,0],[10,100],[8,120],[10,200],[0,0],[20,420]], 4,60,150,1,2],
  [1, [[0,0],[8,90],[7,100],[9,150],[0,0],[18,340]], 3,50,110,2,2],
  [2, [[0,0],[6,70],[8,160],[7,140],[0,0],[14,310]], 3,40,100,2,1],
  [3, [[5,60],[0,0],[8,170],[7,130],[0,0],[16,300]], 4,70,130,3,1],
  [4, [[0,0],[10,140],[6,110],[9,160],[0,0],[16,330]], 2,35,90,1,4],
  [5, [[6,90],[0,0],[9,140],[7,180],[0,0],[18,410]], 3,45,120,4,1],
  [6, [[0,0],[11,150],[8,90],[10,210],[0,0],[19,360]], 5,60,160,1,2],
  [7, [[5,50],[8,100],[0,0],[7,130],[0,0],[15,320]], 2,40,95,3,3],
  [8, [[0,0],[7,110],[6,80],[9,150],[0,0],[17,300]], 3,55,115,3,1],
  [9, [[6,80],[0,0],[10,160],[8,170],[0,0],[20,450]], 4,50,140,1,3],
  [10, [[0,0],[8,130],[7,100],[9,160],[4,50],[16,350]], 2,30,85,4,2],
  [11, [[4,60],[9,130],[0,0],[8,180],[0,0],[15,290]], 5,80,170,2,1],
  [12, [[0,0],[10,120],[8,150],[0,0],[6,90],[18,380]], 3,60,130,1,3],
  [13, [[6,60],[0,0],[8,135],[11,200],[0,0],[16,325]], 4,55,145,3,2],
  [14, [[0,0],[7,75],[10,180],[8,145],[0,0],[17,370]], 2,35,105,2,4],
  [15, [[5,70],[0,0],[7,120],[9,160],[0,0],[14,280]], 3,50,125,1,1],
  [16, [[0,0],[9,140],[6,90],[12,225],[0,0],[19,395]], 4,65,155,2,3],
  [17, [[5,85],[8,110],[0,0],[10,190],[0,0],[16,345]], 2,45,90,4,1],
  [18, [[0,0],[8,115],[9,170],[7,135],[0,0],[21,430]], 5,70,180,2,2],
  [19, [[6,75],[0,0],[8,110],[8,160],[0,0],[15,305]], 3,45,105,1,4],
  [20, [[0,0],[7,85],[9,155],[0,0],[6,110],[18,350]], 4,65,140,4,2]
].map(([id,days,lapKm,climbA,climbB,a,b]) => {
  const saturday = days.reduce(({km,climb},[d,h])=>({km:km+d,climb:climb+h}),{km:0,climb:0});
  const laps = {lapKm,climbA,climbB};
  const sunday = lapTotals(a,b,laps);
  const goal = {km:saturday.km+sunday.km, climb:saturday.climb+sunday.climb};
  return {id,days,...laps,saturday,sunday,goal,a,b,lapCount:a+b};
});
const firstTrainingWeek = trainingWeeks[0];
function validTrainingWeekId(id) { return Number.isInteger(id) && trainingWeeks.some(week=>week.id===id); }
function trainingWeek(id) { return trainingWeeks.find(week=>week.id===id) ?? firstTrainingWeek; }

const trainingWeekGap = 10;
const initialTrainingWeekSequence = () => ({recent:[firstTrainingWeek.id], remaining:null});
let trainingWeekSequence = initialTrainingWeekSequence();
function readTrainingWeekSequence(value) {
  function validIds(list,max) {
    return Array.isArray(list) && list.length<=max && list.every(validTrainingWeekId) && new Set(list).size===list.length;
  }
  if (!validIds(value?.recent,trainingWeekGap) || !value.recent.length ||
      (value.remaining!==null && !validIds(value.remaining,trainingWeeks.length-1))) return initialTrainingWeekSequence();
  return value;
}
function nextTrainingWeek(sequence, random=Math.random) {
  let remaining = sequence.remaining;
  if (!remaining?.length) {
    const ids = trainingWeeks.map(week=>week.id);
    // The familiar opening example is already used in the first cycle.
    if (remaining===null) ids.shift();
    for (let i=ids.length-1; i>0; i--) {
      const j = Math.floor(random()*(i+1));
      [ids[i],ids[j]] = [ids[j],ids[i]];
    }
    // Move the preceding cycle's tail behind all eligible choices. At that
    // point at least ten different weeks have already been issued.
    remaining = [...ids.filter(id=>!sequence.recent.includes(id)), ...ids.filter(id=>sequence.recent.includes(id))];
  }
  const [id,...rest] = remaining;
  return {recent:[...sequence.recent,id].slice(-trainingWeekGap), remaining:rest};
}

function lapTotals(a,b,week=firstTrainingWeek) {
  return {km:week.lapKm*(a+b), climb:week.climbA*a+week.climbB*b};
}

function submittedLaps(values,week=firstTrainingWeek) {
  const counts = values.slice(2).map(text => /^\d+$/.test(text.trim()) ? Number(text) : NaN);
  const [a,b] = counts, totals = lapTotals(a,b,week);
  return Number.isSafeInteger(totals.climb) && Number.isSafeInteger(totals.km) ? {a,b,...totals} : null;
}

function assessTrainingWeek(values,week=firstTrainingWeek) {
  const {sunday,goal} = week;
  // Validate both Sunday quantities even if the first input is missing. Both
  // lap totals depend on the pair, so an incomplete pair has no numeric verdict.
  const issues = [0,1].map(i=>runningInputIssue('week',values,[i]));
  const laps = submittedLaps(values,week);
  const lapIssue = laps ? null : runningInputIssue('week',values,[2,3]);
  const verdict = (issue,match)=>issue?.status ?? (match ? 'correct' : 'incorrect');
  const steps = {
    km:verdict(issues[0],!issues[0] && runEquals(values[0],sunday.km)),
    climb:verdict(issues[1],!issues[1] && runEquals(values[1],sunday.climb)),
    lapKm:verdict(lapIssue,laps?.km===sunday.km),
    lapClimb:verdict(lapIssue,laps?.climb===sunday.climb)
  };
  function grade(result,targets=[]) {
    const errors = {};
    for (const [step,status] of Object.entries(steps)) {
      if (status==='incorrect') errors[step] = step;
    }
    const hints = targets.filter(step=>steps[step]==='incorrect');
    return {...result,steps,errors,hints,laps};
  }
  if (!values.some(v=>v.trim())) return grade({status:'empty'});
  const issue = issues.find(Boolean);
  if (issue) return grade(issue);
  const kmOK = steps.km==='correct', climbOK = steps.climb==='correct';
  if (!kmOK || !climbOK) {
    const hint = [kmOK ? 'Trūkstošā distance ir pareiza.' : 'No '+goal.km+' km atņem pirmo sešu dienu distanci.',
      climbOK ? 'Trūkstošais kāpums ir pareizs.' : 'No '+goal.climb+' m atņem pirmo sešu dienu kāpumu.'].join(' ');
    return grade({status:'incorrect',hint},['km','climb']);
  }
  if (!values[2].trim() && !values[3].trim()) return grade({status:'empty',hint:'Pareizi aprēķināts atlikums! Svētdien vajag '+sunday.km+' km un '+sunday.climb+' m D+. Tagad izvēlies A un B apļu skaitu.'});
  if (!laps) {
    // A readable fraction is a number, but cannot count complete laps.
    return grade(lapIssue ??
      {status:'incorrect',hint:'Ievadi abu apļu skaitu veselos nenegatīvos skaitļos. Der arī 0 apļi.'});
  }
  const {km,climb} = laps;
  if (km===sunday.km && climb===sunday.climb) return grade({status:'correct'});
  const distance = km===sunday.km ? 'Distances mērķis sasniegts.' : 'Svētdien sanāk '+km+' km, bet vajag '+sunday.km+' km.';
  const difference = climb-sunday.climb;
  let height = difference===0 ? 'Kāpuma mērķis sasniegts.' :
    difference>0 ? 'Kāpuma ir par '+difference+' m vairāk.' : 'Pietrūkst '+(-difference)+' m.';
  if (km===sunday.km) height += difference>0
    ? ' Kā mainītos kāpums, ja vienu B apli aizstātu ar A apli?'
    : ' Kā mainītos kāpums, ja vienu A apli aizstātu ar B apli?';
  return grade({status:'incorrect',hint:distance+' '+height},['lapKm','lapClimb']);
}

function bindTrainingWeek() {
  const panel = document.getElementById('run-week'), form = panel.querySelector('form');
  const fields = [...form.querySelectorAll('[data-answer]')], feedback = panel.querySelector('[data-feedback]');
  const save = panel.querySelector('[data-save]'), figure = panel.querySelector('figure');
  const slot = figure.parentElement, explorer = document.getElementById('week-explorer');
  const caption = figure.querySelector('figcaption'), coordinate = figure.querySelector('[data-coordinate]');
  const rows = panel.querySelector('[data-days]');
  let renderedWeek, selectPoint, practicePlotVisible = false;
  function showWeek(week) {
    if (renderedWeek===week) return;
    renderedWeek = week;
    const {goal,sunday,lapKm,lapCount,climbA,climbB} = week;
    const base = lapCount*climbA, gain = climbB-climbA;
    const guide = guideBefore(form,'Mērķis ir '+goal.km+' km un '+goal.climb+' m D+. Atrodi svētdienas km un D+, pēc tam veselu A un B apļu skaitu.',
      ['D+ ir kāpuma metru summa. Saskaiti kilometru un metru kolonnas atsevišķi.',
       'b apzīmē B apļu skaitu. Pārējie ir A apļi. y ir svētdienas kāpums metros. Mainot A pret B, attālums nemainās.'],
      ['No mērķa atņem līdz sestdienai veikto. '+goal.km+' − '+week.saturday.km+' = '+sunday.km+' km.',
       'Tāpat kāpumam. '+goal.climb+' − '+week.saturday.climb+' = '+sunday.climb+' m.',
       'Vienāda garuma apļu skaits ir '+sunday.km+' ÷ '+lapKm+' = '+lapCount+'.',
       'Visi A apļi dotu '+base+' m. Aizstājot vienu A ar B, iegūst vēl '+climbB+' − '+climbA+' = '+gain+' m.',
       'Tāpēc B apļu skaits b = ('+sunday.climb+' − '+base+') ÷ '+gain+' = '+week.b+'.',
       'A apļu skaits ir '+lapCount+' − '+week.b+' = '+week.a+'.',
       'Pārbaude. '+week.a+' · '+climbA+' + '+week.b+' · '+climbB+' = '+sunday.climb+' m. Abi apļu veidi kopā dod '+sunday.km+' km.'],
      'Ja A dod 20 m, B dod 50 m, katra maiņa dod vēl 30 m. Lai iegūtu vēl 60 m, vajag divas maiņas.');
    const graphButton = document.createElement('button');
    graphButton.type='button';
    graphButton.className='work-button';
    graphButton.textContent='Aplūkot nedēļas grafiku';
    graphButton.addEventListener('click',()=>{
      if (!confirmSolution(['week',week.id,'graph'])) return;
      practicePlotVisible=true;
      figure.hidden=false;
      evidence.help('reveal');
      figure.scrollIntoView({block:'nearest'});
    });
    guide.prepend(graphButton);
    panel.querySelector('[data-week-goal]').textContent = goal.km+' km un '+goal.climb+' m D+';
    panel.querySelector('[data-laps]').textContent = 'A aplis ir '+lapKm+' km ar '+climbA+' m D+. B aplis arī ir '+lapKm+' km, bet ar '+climbB+' m D+. Cik pilnu katra veida apļu vajag svētdien?';
    panel.querySelector('[data-week-principle]').textContent = lapCount+' A apļi dod '+base+' m. Katru reizi, kad A aizstāj ar B, distance paliek tā pati. Par cik mainās kāpums?';
    panel.querySelector('[data-week-calculation]').textContent = climbB+' − '+climbA+' = '+gain+' m. Ja b ir B apļu skaits, A apļu skaits ir '+lapCount+' − b. Svētdienas kāpums ir y = '+climbA+'('+lapCount+' − b) + '+climbB+'b = '+base+' + '+gain+'b.';
    panel.querySelector('[data-week-distance]').textContent = goal.km+' km';
    panel.querySelector('[data-effort-formula]').textContent = goal.km+' + '+goal.climb+' ÷ 100 = '+exampleNumber(goal.km+goal.climb/100)+' km';
    figure.querySelector('[data-week-division]').textContent = sunday.km+' km ÷ '+lapKm+' km = '+lapCount+' apļi';
    explorer.querySelector('[data-week-laps]').textContent = 'Katrs aplis ir '+lapKm+' km. A aplī ir '+climbA+' m kāpuma, B aplī — '+climbB+' m. Izpēti, kā mainās svētdienas kāpums, ja maini '+lapCount+' apļu sadalījumu.';
    for (const details of panel.querySelectorAll('details')) details.open = false;
    rows.replaceChildren();
    for (const [i,[km,climb]] of week.days.entries()) {
      const row = rows.insertRow(), heading = document.createElement('th');
      heading.scope = 'row';
      heading.textContent = trainingDayNames[i];
      row.append(heading);
      row.insertCell().textContent = km;
      row.insertCell().textContent = climb;
    }

    figure.querySelector('[data-points]').replaceChildren();
    const highestClimb = lapCount*climbB;
    const yStep = Math.max(50,Math.round(highestClimb/50)*10);
    const yMax = Math.ceil((highestClimb+70)/yStep)*yStep;
    const axes = drawExampleAxes('week',{xMax:lapCount,yMax,xStep:1,yStep,separateUnits:true,
      xLabel:'B apļu skaits',yLabel:'Svētdienas D+ (m)',bottom:209});
    const markers = [];
    function highlightPoint(b) {
      const a = week.lapCount-b, {km,climb} = lapTotals(a,b,week);
      markers.forEach((point,i)=>point.setAttribute('aria-pressed',String(i===b)));
      coordinate.setAttribute('text-anchor',b===week.lapCount?'end':'start');
      coordinate.setAttribute('x',axes.plotX(b)+(b===week.lapCount?-10:10));
      coordinate.setAttribute('y',axes.plotY(climb)-10);
      coordinate.textContent = '('+b+'; '+climb+')';
      caption.textContent = 'A apļi: '+a+' · B apļi: '+b+'. Svētdien: '+km+' km un '+climb+' m D+.';
    }
    for (let b=0;b<=week.lapCount;b++) {
      const {climb} = lapTotals(week.lapCount-b,b,week);
      const group = svgElement('g',{role:'button',tabindex:0,'aria-label':'B apļi: '+b+', kāpums '+climb+' m',
        transform:'translate('+axes.plotX(b)+' '+axes.plotY(climb)+')'});
      group.append(svgElement('circle',{r:lapCount<=5?25:22,fill:'transparent'}),svgElement('circle',{r:6,class:'week-marker'}));
      function inspect() {
        highlightPoint(b);
        if (b===week.b) evidence.help('reveal',{running:'week',weekVariant:week.id});
      }
      group.addEventListener('click',inspect);
      group.addEventListener('keydown',event=>{
        if (event.key==='Enter' || event.key===' ') {event.preventDefault();inspect();}
      });
      markers.push(group);
      figure.querySelector('[data-points]').append(group);
    }
    highlightPoint(0);
    selectPoint = highlightPoint;
  }

  function showExplorer(open) {
    explorer.hidden = !open;
    const parent = open ? explorer : slot;
    if (figure.parentElement!==parent) parent.append(figure);
    if (open) showWeek(trainingWeek(activeWork()?.running==='week' ? activeWork().weekVariant : trainingWeekSequence.recent.at(-1)));
    figure.hidden = !open && !practicePlotVisible;
  }
  function render(work,submitted) {
    const week = trainingWeek(work.weekVariant);
    if (week!==renderedWeek) {
      for (const section of form.querySelectorAll('details')) section.open = false;
    }
    showWeek(week);
    const values = runValues('week',work.answer), checked = work.status!=='idle';
    fields.forEach((f,i)=>{f.value=values[i];});
    const result = submitted ?? (checked ? assessTrainingWeek(values,week) : {status:'idle'});
    const {laps} = result;
    renderAnswerFeedback(feedback,result.status,result.hint);
    if (checked && laps) {
      feedback.append(' Svētdien: '+laps.km+' km un '+laps.climb+' m D+.');
      if (result.status==='correct') feedback.append(' Nedēļā: '+week.goal.km+' km un '+week.goal.climb+' m D+.');
      if (laps.a+laps.b===week.lapCount) selectPoint(laps.b);
    }
    practicePlotVisible = runEquals(values[0],week.sunday.km);
    if (explorer.hidden) figure.hidden = !practicePlotVisible;
    panel.querySelector('[data-effort]').hidden = result.status!=='correct';
    renderRunFacts(panel);
    save.disabled = !['incorrect','correct'].includes(result.status);
    panel.querySelector('[data-saved]').textContent = '';
  }
  form.addEventListener('input',()=>{
    updateDraft({answer:JSON.stringify(fields.map(f=>f.value)),status:'idle'});
    editFeedback(feedback,()=>render(activeWork()));
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const values = fields.map(f=>f.value);
    const result = assessTrainingWeek(values,trainingWeek(activeWork().weekVariant));
    const progressRef = evidence.check(result,result.hints);
    updateDraft({status:result.status,answer:JSON.stringify(values),progressRef});
    render(activeWork(),result);
  });
  panel.querySelector('[data-new-week]').addEventListener('click',()=>{
    trainingWeekSequence = nextTrainingWeek(trainingWeekSequence);
    startExercise(['week',trainingWeekSequence.recent.at(-1)]);
    fields[0].focus();
  });
  save.addEventListener('click',()=>{saveAttempt();panel.querySelector('[data-saved]').textContent=workStatus.textContent;});
  return {...runLessons.week,key:'week',set:[['week']],solved:new Set(),panel,input:fields[0],render,showExplorer};
}

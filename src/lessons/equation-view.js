const taskEntry = document.getElementById('task-entry');
const taskInput = document.getElementById('student-task');
const taskError = document.getElementById('task-error');
const equationPanel = document.getElementById('equation-panel');
const equationAnswer = document.getElementById('equation-answer');
const answerKind = document.getElementById('equation-answer-kind');
const equationFeedback = document.getElementById('equation-feedback');
const equationSolution = document.getElementById('equation-solution');
let linkedStudentTask = false;

// The existing plot, zoom buttons, grid and precision selector keep their event handlers.
const equationTools = [zoomIn.parentElement,gridToggle.parentElement,precision.parentElement].map(element=>{
  const home = document.createComment('Explorer control');
  element.before(home);
  return {element,home};
});
function writeTaskFragment(value) {
  const hash = value ? '#f='+encodeURIComponent(value) : '';
  linkedStudentTask = Boolean(value);
  if (location.hash===hash || (!value && !location.hash.startsWith('#f='))) return;
  const url = new URL(location.href);
  url.hash = hash;
  history.replaceState(history.state,'',url);
}
function closeStudentEquation() {
  if (linkedStudentTask) writeTaskFragment('');
  if (!activeEquation) return;
  if (projector.open) projector.close();
  activeEquation = null;
  eqStudy=null;
  eqDifferenceMarks.remove();
  grid.classList.remove('eq-major-only');
  drawViewport();
  equationPanel.hidden = true;
  explorerView.classList.remove('equation-mode');
  for (const {element,home} of equationTools) home.after(element);
  positionExplorerGraph();
  graph.setAttribute('aria-describedby',parabolaDescription);
  document.getElementById('svg-title').textContent = 'Funkcijas grafiks';
  taskInput.value = '';
  taskEntry.hidden = !explorerView.hidden;
  equationSolution.open = false;
  equationAnswer.value = '';
  document.getElementById('equation-steps').replaceChildren();
  renderAnswerFeedback(equationFeedback,'idle');
}
// The task, URL and grader always refer to activeEquation. This state is transient.
let eqStudy;
function eqRow(row) {
  return [eqNumber(row.x,row.x.denominator), ...[row.f,row.g,row.h,row.distance].map(v=>eqNumber(v,row.denominator))];
}
function equationTable(host,rows,caption) {
  host.replaceChildren();
  if (!rows.length) return;
  const table=document.createElement('table');
  table.createCaption().textContent=caption;
  const names=['x','f(x)','g(x)','h(x)','|h(x)|'];
  // Long decimals fit better beside row headings than in five narrow columns.
  const selected=rows.length===1 && eqRow(rows[0]);
  if (selected && selected.some(value=>value.length>6)) {
    const body=table.createTBody();
    names.forEach((name,i)=>{
      const tr=body.insertRow(), label=document.createElement('th');
      label.scope='row';
      label.textContent=name;
      tr.append(label);
      tr.insertCell().textContent=selected[i];
    });
    host.append(table);
    return;
  }
  const head=table.createTHead().insertRow(), body=table.createTBody();
  for (const name of names) {
    const cell=document.createElement('th');
    cell.scope='col';
    cell.textContent=name;
    head.append(cell);
  }
  for (const data of rows) {
    const tr=body.insertRow();
    for (const value of eqRow(data)) tr.insertCell().textContent=value;
    if (eqStudy.point && decimalSame(eqStudy.point.x,data.x)) tr.setAttribute('aria-current','true');
  }
  host.append(table);
}
function showEquationReading(model) {
  const {point,copy}=eqStudy;
  const dataset=copy?'Izpētes kopija':'Sākotnējais vienādojums';
  const changes=[];
  if (copy) for (const [key,label] of [['left','Kreisā puse'],['right','Labā puse']]) {
    const original=eqFormula(activeEquation[key]), current=eqFormula(model[key]);
    if (original!==current) changes.push(label+'   '+original+' → '+current);
  }
  eqText('source',dataset+'   '+eqFormula(model.left)+' = '+eqFormula(model.right)+
    (copy?'\n'+changes.join(' · ')+'\nPunktotā līnija rāda sākotnējo grafiku.':''));
  eqNode('mistake').hidden=!!copy;
  eqNode('calcs').replaceChildren();
  for (const key of ['coords','h-coords','relation']) eqText(key,'');
  equationTable(eqNode('table'),point?[point]:[],dataset+' · izvēlētais x');
  if (point) {
    const [x,f,g,h,d]=eqRow(point);
    const arg=/[−, ]/.test(x)?'('+x+')':x;
    const sign=point.h.n;
    // Precision affects only the coordinate captions. The table and calculation stay exact.
    const coords=value=>'('+x+'; '+displayDecimal(value)+')';
    eqText('coords',sign?'● '+coords(point.f)+'   ■ '+coords(point.g)+'   ·   Attālums '+d:'Kopīgs punkts '+coords(point.f));
    eqText('h-coords',coords(point.h)+'   ·   |h('+x+')| = '+d);
    const submitted=!copy && eqStudy.wrong.some(row=>practiceNumberEquals(row.x,point.x));
    const relation=sign===0n?'Abas puses ir vienādas ar '+f+'.':sign<0n?
      'h(x) < 0. Kreisā līkne ir zemāk par labo.':'h(x) > 0. Kreisā līkne ir augstāk par labo.';
    const marker=sign && eqStudy.view!=='difference'?'Izpētes punktus rāda aplis un kvadrāts.':'Izpētes punktu rāda aplis.';
    eqText('relation',(submitted?'':'Tu pēti x = '+x+'. ')+relation+' '+marker);
    const lines=['f('+x+') = '+eqFormula(model.left,arg)+' = '+f,
      'g('+x+') = '+eqFormula(model.right,arg)+' = '+g,
      'h('+x+') = '+f+' − '+(g.startsWith('−')?'('+g+')':g)+' = '+h,
      'Attālums |'+h+'| = '+d+' ≥ 0'];
    // Explain the displayed approximation only after the learner unlocks the solution.
    if (eqStudy.unlocked && !copy && sign && model.irrational &&
        model.irrational.units.some(n=>decimalSame(point.x,decimalNormalize(n,-model.irrational.places)))) {
      lines.push('Ievietojot noapaļoto sakni, var palikt neliela starpība.');
    }
    for (const text of lines) {
      const line=document.createElement('div');
      line.textContent=text;
      eqNode('calcs').append(line);
    }
  }
  if (eqNode('full').open && eqStudy.unlocked && !copy) {
    equationTable(eqNode('rows'),equationRows(model),dataset);
  } else eqNode('rows').replaceChildren();
}
function drawStudentEquation() {
  if (!activeEquation || projector.open) return;
  const model=eqStudy.copy??activeEquation;
  eqNode('roots').disabled=!eqStudy.unlocked || !!eqStudy.copy;
  eqNode('full').hidden=eqNode('roots').disabled;
  drawEquationCharts(model,eqStudy.copy?{...eqStudy,wrong:[]}:eqStudy);
  showEquationReading(model);
}
function setEquationX(raw,typed=false) {
  const field=eqNode('x'), slider=eqNode('slider');
  eqText('x-error','');
  field.removeAttribute('aria-invalid');
  eqStudy.point=null;
  try {
    if (raw.trim()) {
      const x=parseLocalizedDecimal(raw);
      const n=decimalFinite(x);
      if (!Number.isFinite(n)) throw new RangeError(DECIMAL_LIMIT);
      eqStudy.point=equationProbe(eqStudy.copy??activeEquation,x);
      if (!typed) field.value=mathText(workedDecimal(x,false));
      const extent=Math.max(10,Math.abs(n));
      slider.min=String(-extent);
      slider.max=String(extent);
      slider.value=String(n);
      slider.setAttribute('aria-valuetext',eqNumber(x));
    }
  } catch {
    eqText('x-error','Ievadi skaitli ar komatu vai punktu atļautajās skaitliskajās robežās.');
    field.setAttribute('aria-invalid','true');
  }
  if (!eqStudy.point) {
    slider.value='0';
    slider.setAttribute('aria-valuetext','Izvēlies x');
  }
  drawStudentEquation();
}
eqNode('x').addEventListener('input',event=>setEquationX(event.target.value,true));
eqNode('x').addEventListener('keydown',event=>{
  if (event.key==='Enter') event.preventDefault();
});
eqNode('slider').addEventListener('input',event=>setEquationX(String(Number(Number(event.target.value).toFixed(2)))));
eqNode('slider').addEventListener('keydown',event=>{
  const step={ArrowLeft:-1n,ArrowDown:-1n,ArrowRight:1n,ArrowUp:1n}[event.key];
  if (!step) return;
  event.preventDefault();
  const next=decimalAdd(eqStudy.point?.x??parseDecimal('0'),{n:step,e:-1});
  setEquationX(workedDecimal(next,false));
});
for (const button of eqNode('views').querySelectorAll('button')) {
  button.addEventListener('click',()=>{
    eqStudy.view=button.dataset.view;
    drawStudentEquation();
  });
}
for (const control of [gridToggle,...equationPanel.querySelectorAll('input[type=checkbox]')]) {
  control.addEventListener('change',drawStudentEquation);
}
eqNode('full').addEventListener('toggle',drawStudentEquation);

function equationCopyFields() {
  eqNode('coefficients').replaceChildren();
  for (const [key,label] of [['left','Kreisā puse'],['right','Labā puse']]) {
    const fieldset=document.createElement('fieldset'), legend=document.createElement('legend');
    legend.textContent=label;
    fieldset.append(legend);
    activeEquation[key].forEach((value,i)=>{
      const field=document.createElement('input'), name=document.createElement('label');
      name.textContent=['Pie x²','Pie x','Brīvais loceklis'][i];
      field.id='eq-'+key+'-'+i;
      field.setAttribute('aria-label',label+' · '+name.textContent);
      field.value=mathText(workedDecimal(value,false));
      field.maxLength=160;
      field.autocomplete='off';
      field.inputMode='decimal';
      name.append(field);
      fieldset.append(name);
    });
    eqNode('coefficients').append(fieldset);
  }
}
function useEquationCopy(copy) {
  eqStudy.copy=copy;
  if (eqStudy.point) eqStudy.point=equationProbe(copy??activeEquation,eqStudy.point.x);
  if (copy) {
    eqNode('full').open=false;
    equationSolution.open=false;
  }
  drawStudentEquation();
}
function restoreEquationCopy() {
  eqText('copy-error','');
  equationCopyFields();
  useEquationCopy(null);
}
eqNode('reset').addEventListener('click',restoreEquationCopy);
eqNode('coefficients').addEventListener('input',()=>{
  try {
    const side=key=>eqFormula(activeEquation[key].map((_,i)=>parseLocalizedDecimal(eqNode(key+'-'+i).value)));
    const left=side('left'),right=side('right');
    const changed=left!==eqFormula(activeEquation.left) || right!==eqFormula(activeEquation.right);
    // Reuse the supported grammar and exact analysis, never evaluate a string as code.
    const copy=changed?readStudentEquation(left+'='+right):null;
    eqText('copy-error','');
    useEquationCopy(copy);
  } catch {
    eqText('copy-error','Pārbaudi koeficientus. Redzams pēdējais derīgais grafiks.');
  }
});
function unlockEquation(assisted) {
  if (eqStudy.unlocked) return;
  eqStudy.unlocked=true;
  eqNode('roots').checked=true;
  if (assisted) eqText('assistance','Risinājums atsegts. Turpini mācīties ar palīdzību.');
  const items=studentEquationSteps(activeEquation).steps.map(step=>{
    const item=document.createElement('li');
    item.textContent=step;
    return item;
  });
  document.getElementById('equation-steps').replaceChildren(...items);
  drawStudentEquation();
}
// Confirm once per submitted task. Cancelling leaves even an unfinished copy untouched.
equationSolution.querySelector('summary').addEventListener('click',event=>{
  if (equationSolution.open) return;
  if (!eqStudy.unlocked) {
    event.preventDefault();
    eqNode('confirm').showModal();
  } else if (eqStudy.copy) restoreEquationCopy();
});
eqNode('cancel').addEventListener('click',()=>eqNode('confirm').close());
eqNode('reveal').addEventListener('click',()=>{
  eqNode('confirm').close();
  if (eqStudy.copy || eqNode('copy-error').textContent) restoreEquationCopy();
  unlockEquation(true);
  equationSolution.open=true;
});
function showStudentEquation(model) {
  if (projector.open) projector.close();
  setWorkshopFamily('parabola');
  activeEquation = model;
  eqStudy={view:'compare',point:null,copy:null,wrong:[],unlocked:false};
  for (const id of ['copy','full']) eqNode(id).open=false;
  for (const id of ['roots','axis','vertex','fine']) eqNode(id).checked=false;
  eqNode('guides').checked=true;
  for (const id of ['assistance','copy-error','mistake','x-error']) eqText(id,'');
  eqNode('x').value='';
  eqNode('x').removeAttribute('aria-invalid');
  Object.assign(eqNode('slider'),{min:'-10',max:'10',value:'0'});
  eqNode('slider').setAttribute('aria-valuetext','Izvēlies x');
  document.getElementById('equation-steps').replaceChildren();
  document.getElementById('projector-steps').replaceChildren();
  equationCopyFields();
  inputs.forEach((input,i)=>{ input.value = model.fieldValues[i]; });
  taskInput.value = model.original;
  const understood = practiceDecimalCommas(polynomialText(model.left)+' = '+polynomialText(model.right));
  document.getElementById('equation-original').textContent = 'Tava ievade: '+model.original;
  document.getElementById('equation-understood').textContent = understood;
  document.getElementById('equation-reduced').textContent = '→ '+practiceDecimalCommas(polynomialText(model.analysis.coefficients))+' = 0';
  const guide=guideBefore(document.getElementById('equation-answer-form'),model.original+'\nKurām x vērtībām vienādojuma abas puses ir vienādas?',
    ['x ir nezināmais. Atņem labās puses izteiksmi abām pusēm, lai meklētu nulles starpības grafikā.',
     'Formā ax² + bx + c = 0 burti a, b un c ir koeficienti pie x², pie x un brīvais loceklis. Ja a = 0, paliek lineārs vai konstants vienādojums.',
     'Ja a ≠ 0, diskriminants D = b² − 4ac nosaka reālo sakņu skaitu. Pārbaudei katru x ievieto abās sākotnējā vienādojuma pusēs.'],null,null,
     'Izvēlies vienu x un salīdzini abu līkņu augstumus. Kas notiek ar starpību, kad augstumi sakrīt?');
  if (understood==='x² = 2x + 3') {
    guide.insertBefore(lessonSection('Pārrunājiet klasē','Kāpēc pie x = 2 attālums ir 3, bet starpība ir −3?'),guide.lastChild);
  }
  equationAnswer.value = '';
  answerKind.value = 'roots';
  equationAnswer.disabled = false;
  renderAnswerFeedback(equationFeedback,'idle');
  document.getElementById('equation-answer-help').textContent = model.irrational
    ? 'Ievadi x. Mērvienību nav. Divas saknes atdali ar semikolu. Noapaļo tās līdz '+model.irrational.places+' cipariem aiz komata.'
    : 'Ievadi x. Mērvienību nav. Divas saknes atdali ar semikolu. Var ievadīt arī daļu.';
  equationSolution.open = false;
  equationPanel.hidden = false;
  explorerView.classList.add('equation-mode');
  eqNode('toolbar').append(equationTools[0].element);
  document.getElementById('equation-controls').prepend(equationTools[1].element);
  eqNode('toolbar').after(equationTools[2].element);
  positionExplorerGraph();
  graph.setAttribute('aria-describedby','difference-help eq-h-coords');
  document.getElementById('svg-title').textContent = 'Starpības grafiks';
  const initial = defaultBase();
  const xs = [0, ...model.nativeRoots], ys = [0, decimalNumber(model.analysis.coefficients[2])];
  if (model.vertex.length) { xs.push(model.vertex[0]); ys.push(model.vertex[1]); }
  const fitted = equalBounds(Math.min(initial.xMin,...xs.map(x=>1.1*x)), Math.max(initial.xMax,...xs.map(x=>1.1*x)),
    Math.min(initial.yMin,...ys.map(y=>1.1*y)), Math.max(initial.yMax,...ys.map(y=>1.1*y)), plotAspect);
  viewport = {base:safeView(fitted)?fitted:initial,level:0,anchor:{x:0,y:0}};
  drawViewport();
  chooseView('explore');
  document.getElementById('equation-heading').focus();
}
function submitStudentTask(text, field = taskInput, errorBox = taskError) {
  errorBox.textContent = '';
  field.removeAttribute('aria-invalid');
  try {
    if (text.length > 512) throw new Error(taskLengthError);
    if (!text.trim()) throw new Error('Ievadi vienādojumu vai funkcijas formulu.');
    if (isEquationInput(text)) {
      showStudentEquation(readStudentEquation(text));
    } else {
      // Let the existing form handle y=, simple expressions and the other function families.
      closeStudentEquation();
      chooseView('explore');
      studentFormula.value = text;
      document.getElementById('formula-entry').requestSubmit();
      if (studentFormula.getAttribute('aria-invalid')==='true') throw new Error(formulaFeedback.textContent);
    }
    writeTaskFragment(text);
  } catch (problem) {
    if (field===taskInput) {
      chooseView(practiceMode);
      taskInput.value = text;
    }
    field.setAttribute('aria-invalid','true');
    errorBox.textContent = problem.message;
    field.focus();
  }
}
function restoreStudentTask() {
  const skill = practiceSkills.find(item => item.href === location.hash || practiceAddress(item,'answer')===location.hash);
  // A hash change can leave a modal through its next link or the browser Back button.
  for (const dialog of document.querySelectorAll('#sketch-lesson[open], #shift-lesson[open], .parabola-game[open]')) {
    if (skill?.target !== dialog.getAttribute('aria-labelledby')) dialog.close();
  }
  if (skill) {
    const mode=location.hash.endsWith('&rezims=atbilde') || history.state?.answerSkill === skill.id ? 'answer' : 'practice';
    // On a reload of the mode buttons, keep the current notebook attempt and
    // the expanded menu. A copied address still opens the named lesson.
    if (document.readyState==='loading' && history.state?.workshopMode===location.hash) {
      if (skill.target==='poly-practice-title' && polynomialExercise.resume(skill.exercise,mode)) return;
      if (skill.id===practiceType.selectedOptions[0]?.dataset.skill && practiceMode===mode) {
        // The notebook already restored this exercise. Restore the reading
        // target too, without reopening the lesson or collapsing its menu.
        document.getElementById(skill.target).focus({preventScroll:true});
        return;
      }
    }
    openPracticeSkill(skill,mode);
    return;
  }
  if (location.hash==='#katalogs') {
    // Start the preview with the linear group open. Back preserves the current filters.
    if (document.readyState==='loading') {
      setWorkshopFamily('linear');
      chooseView('explore');
      // A reload can restore a scroll position from a different workshop layout.
      window.addEventListener('pageshow',()=>requestAnimationFrame(()=>{
        if (location.hash==='#katalogs' && skillPicker.open) skillPicker.scrollIntoView({block:'start'});
      }),{once:true});
    }
    showCatalogue();
    return;
  }
  if (restoreGraphLink()) return;
  const activity=linearActivities.find(item=>item.href===location.hash);
  if (activity) {
    openLinearActivity(activity);
    return;
  }
  const family=graphFamily();
  if (family) {
    openFamilyGraph(family);
    if (mobileGraphLayout.matches) document.querySelector('.family-picker').scrollIntoView({block:'nearest'});
    return;
  }
  if (restoreSharedRootSet()) return;
  if (!location.hash.startsWith('#f=')) {
    if (activeEquation) chooseView(practiceMode);
    return;
  }
  let text;
  try {
    const encoded = location.hash.slice(3);
    if (encoded.length>512*12) throw new Error(taskLengthError);
    text = decodeURIComponent(encoded);
  } catch (problem) {
    chooseView(practiceMode);
    taskInput.setAttribute('aria-invalid','true');
    taskError.textContent = problem instanceof URIError ? 'Adresē uzdevums ir nepareizi kodēts.' : problem.message;
    return;
  }
  submitStudentTask(text);
}
taskEntry.addEventListener('submit',event=>{
  event.preventDefault();
  submitStudentTask(taskInput.value);
});
taskInput.addEventListener('input',()=>{
  if (activeEquation) {
    const draft = taskInput.value;
    chooseView(practiceMode);
    taskInput.value = draft;
  }
  taskInput.removeAttribute('aria-invalid');
  taskError.textContent = '';
});
document.getElementById('explore-difference').addEventListener('click',()=>{
  closeStudentEquation();
  chooseView('explore');
  showGraphAddress();
  studentFormula.focus();
});
equationSolution.addEventListener('toggle',()=>{
  equationSolution.querySelector('summary').textContent = equationSolution.open
    ? 'Paslēpt atbildi un aprēķina soļus' : 'Parādīt atbildi un aprēķina soļus';
});
document.getElementById('equation-answer-form').addEventListener('submit',event=>{
  event.preventDefault();
  if (!activeEquation) return;
  // Accept the original first, even if a different graph has the same answer.
  const text=equationAnswer.value, kind=answerKind.value;
  const result=assessStudentEquation(activeEquation,kind,text);
  const copy=eqStudy.copy;
  const forCopy=copy && result.status==='incorrect' && assessStudentEquation(copy,kind,text).status==='correct';
  eqStudy.wrong=equationAttemptPoints(activeEquation,kind,text,result);
  restoreEquationCopy();
  if (result.status==='correct') unlockEquation(false);
  let detail=result.hint;
  if (result.status==='empty') detail='Ievadi saknes vai izvēlies citu atbildes veidu.';
  if (result.status==='invalid' && text.includes(',')) detail='Pārbaudi skaitļu pierakstu. Divas saknes atdali ar semikolu.';
  if (forCopy) detail='Šī atbilde der izpētes kopijai. Pārbaudi sākotnējo vienādojumu '+activeEquation.original+'.';
  renderAnswerFeedback(equationFeedback,result.status,detail);
  const messages=eqStudy.wrong.map(row=>{
    const [x,f,g,h]=eqRow(row);
    return 'Tu iesniedzi x = '+x+'. Kreisā puse ir '+f+', labā ir '+g+'. Starpība ir '+h+'.';
  });
  if (messages.length) messages.push('Atrodi vietu, kur abas vērtības sakrīt. Krustiņi rāda tavu ievadi.');
  eqText('mistake',messages.join(' '));
});
function editEquationAnswer() {
  editFeedback(equationFeedback);
  eqText('mistake','');
  eqStudy.wrong=[];
  drawStudentEquation();
}
answerKind.addEventListener('input',()=>{
  equationAnswer.disabled = answerKind.value!=='roots';
  editEquationAnswer();
});
equationAnswer.addEventListener('input',editEquationAnswer);
window.addEventListener('hashchange',restoreStudentTask);
explorerView.addEventListener('input',event=>{
  if (linkedStudentTask && !activeEquation && (event.target===studentFormula ||
      event.target.closest('.fields,.mobile-coefficient-row,.mobile-power-editor'))) {
    writeTaskFragment('');
    showGraphAddress();
  }
});

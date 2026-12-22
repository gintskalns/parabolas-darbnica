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
const equationTools = [zoomIn.parentElement, gridToggle.parentElement, precision.parentElement].map(element=>{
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
function drawStudentEquation(model) {
  const {analysis,nativeRoots,vertex} = model;
  const expression = practiceDecimalCommas(polynomialText(analysis.coefficients));
  currentFormula.textContent = 'y = '+expression;
  drawCurve(analysis);
  clearExtrema();
  if (vertex.length) updateVertexOverlays(...vertex,vertexAbscissa(vertex[0],analysis.coefficients));
  renderIntercepts(analysis,rootResults(analysis,nativeRoots,model.radical));
  const items = studentEquationSteps(model).steps.map(step=>{
    const item = document.createElement('li');
    item.textContent = step;
    return item;
  });
  document.getElementById('equation-steps').replaceChildren(...items);
}
function showStudentEquation(model) {
  if (projector.open) projector.close();
  setWorkshopFamily('parabola');
  activeEquation = model;
  inputs.forEach((input,i)=>{ input.value = model.fieldValues[i]; });
  taskInput.value = model.original;
  const understood = practiceDecimalCommas(polynomialText(model.left)+' = '+polynomialText(model.right));
  document.getElementById('equation-original').textContent = 'Tava ievade: '+model.original;
  document.getElementById('equation-understood').textContent = understood;
  document.getElementById('equation-reduced').textContent = '→ '+practiceDecimalCommas(polynomialText(model.analysis.coefficients))+' = 0';
  guideBefore(document.getElementById('equation-answer-form'),'Atrisini '+understood+'. Izvēlies atbildes veidu. Ja ir divas saknes, atdali tās ar semikolu.',
    ['x ir nezināmais. Atņem labās puses izteiksmi abām pusēm, lai meklētu nulles starpības grafikā.',
     'Formā ax² + bx + c = 0 burti a, b un c ir koeficienti pie x², pie x un brīvais loceklis. Ja a = 0, paliek lineārs vai konstants vienādojums.',
     'Ja a ≠ 0, diskriminants D = b² − 4ac nosaka reālo sakņu skaitu. Pārbaudei katru x ievieto abās sākotnējā vienādojuma pusēs.']);
  equationAnswer.value = '';
  answerKind.value = 'roots';
  equationAnswer.disabled = false;
  renderAnswerFeedback(equationFeedback,'idle');
  document.getElementById('equation-answer-help').textContent = model.irrational
    ? 'Divas saknes atdali ar semikolu. Noapaļo tās līdz '+model.irrational.places+' cipariem aiz komata.'
    : 'Divas saknes atdali ar semikolu. Var ievadīt arī daļu.';
  equationSolution.open = false;
  equationPanel.hidden = false;
  explorerView.classList.add('equation-mode');
  document.getElementById('equation-controls').append(...equationTools.map(t=>t.element));
  positionExplorerGraph();
  graph.setAttribute('aria-describedby','difference-help');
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
  const result = assessStudentEquation(activeEquation,answerKind.value,equationAnswer.value);
  renderAnswerFeedback(equationFeedback, result.status, result.status === 'empty' ? 'Ievadi saknes vai izvēlies citu atbildes veidu.' : result.hint);
});
answerKind.addEventListener('input',()=>{
  equationAnswer.disabled = answerKind.value!=='roots';
  editFeedback(equationFeedback);
});
equationAnswer.addEventListener('input',()=>editFeedback(equationFeedback));
window.addEventListener('hashchange',restoreStudentTask);
explorerView.addEventListener('input',event=>{
  if (linkedStudentTask && !activeEquation && (event.target===studentFormula ||
      event.target.closest('.fields,.mobile-coefficient-row,.mobile-power-editor'))) {
    writeTaskFragment('');
    showGraphAddress();
  }
});

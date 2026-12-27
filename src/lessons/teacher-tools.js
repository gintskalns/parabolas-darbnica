const projector = document.getElementById('equation-projector');
const projectorSteps = document.getElementById('projector-steps');
const nextStep = document.getElementById('projector-next');
let projection;

function showStepCount() {
  const count = projectorSteps.children.length;
  document.getElementById('projector-count').textContent = count + ' no ' + projection.steps.length;
  nextStep.disabled = count === projection.steps.length;
}
document.getElementById('open-projector').addEventListener('click', () => {
  // Use the ordinary solution's steps and move the live graph with its current viewport.
  projection = studentEquationSteps(activeEquation);
  projectorSteps.replaceChildren();
  projector.classList.remove('show-roots');
  document.getElementById('projector-title').textContent = document.getElementById('equation-understood').textContent;
  showStepCount();
  projector.showModal();
  positionExplorerGraph();
  // Project only the original. A probe, a comparison or an earlier reveal is private.
  eqDifferenceMarks.remove();
  currentFormula.textContent='y = '+eqFormula(activeEquation.analysis.coefficients);
  drawCurve(activeEquation.analysis);
  renderIntercepts(null,[]);
});
function revealNextStep() {
  if (nextStep.disabled) return;
  const item = document.createElement('li');
  item.textContent = projection.steps[projectorSteps.children.length];
  projectorSteps.append(item);
  if (projectorSteps.children.length === projection.rootStep) {
    const {analysis,nativeRoots,radical}=activeEquation;
    renderIntercepts(analysis,rootResults(analysis,nativeRoots,radical));
    projector.classList.add('show-roots');
  }
  showStepCount();
  projectorSteps.scrollTop = projectorSteps.scrollHeight;
}
nextStep.addEventListener('click', revealNextStep);
projector.addEventListener('keydown', event => {
  if (event.key === 'ArrowRight' && !event.altKey && !event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    if (!event.repeat) revealNextStep();
  }
});
document.getElementById('close-projector').addEventListener('click', () => projector.close());
projector.addEventListener('close',()=>{
  projectorSteps.replaceChildren();
  positionExplorerGraph();
  drawStudentEquation();
});

const worksheetPreview = document.getElementById('worksheet-preview');
let worksheetOpener;
const worksheetOptions = document.getElementById('worksheet-options');
let worksheetScrollY = 0;

function updateWorksheetPages() {
  const withAnswers = worksheetOptions.querySelector('[value="answers"]').checked;
  document.getElementById('worksheet-answer-page').hidden = !withAnswers;
  document.getElementById('worksheet-task-number').textContent = withAnswers ? '1 / 2' : '1 / 1';
}
worksheetOptions.addEventListener('change', updateWorksheetPages);
function rootsWorksheet() {
  let info = 'Parabolas darbnīca · ' + rootsSeries.level + '. līmenis';
  if (rootsSeries.seed !== null) info += ' · Komplekts ' + rootsSeries.seed;
  const rows = rootsSeries.set.map(coefficients => {
    const exercise = practiceExercise(coefficients.map(String));
    const roots = [...exercise.roots].sort((a,b) => a-b);
    let answer = roots.length ? roots.map(x => 'x = ' + exampleNumber(x)).join(' un ') : 'Nav reālu sakņu.';
    if (roots.length === 1) answer += ' (dubultsakne)';
    return {prompt:practiceDecimalCommas(polynomialText(exercise.coefficients)) + ' = 0', answer};
  });
  return {info, title:'Atrodi parabolas saknes', instructions:'Katram vienādojumam atrodi visas reālās saknes. Pieraksti aprēķinu.', rows};
}
function pointProduct(point) {
  const factors = point.map(n => n < 0 ? '(' + exampleNumber(n) + ')' : exampleNumber(n));
  return factors.join(' · ') + ' = ' + exampleNumber(pointK(point));
}
function practiceWorksheet() {
  const title = document.getElementById('practice-title').textContent;
  if (series === pointSeries) {
    return {info:'Hiperbola', title, instructions:'Aprēķini k un nosaki, kuros kvadrantos atrodas zari.',
      fields:['k aprēķins','Zaru kvadranti'], rows:pointSeries.set.map(point => ({
        prompt:'y = k/x · punkts ' + pointText(point),
        answer:'k = ' + pointProduct(point) + '. Zari atrodas ' + hyperbolaQuadrants(pointK(point)) + ' kvadrantā.'
      }))};
  }
  if (series === domainSeries) {
    return {info:'Racionāla funkcija', title, instructions:'Pieraksti aprēķinu un aizpildi abas atbildes.',
      fields:['Reālās saknes','Izslēgtā x vērtība'], rows:domainSeries.set.map(([,k,h=0]) => {
        const roots = domainRoots(k,h);
        const answer = roots.length ? 'Reālās saknes: ' + roots.map(exampleNumber).join(' un ') + '.' : 'Nav reālu sakņu.';
        return {prompt:'y = ' + domainExpression(k,h), answer:answer + ' Izslēgtā x vērtība: '+exampleNumber(h)+'.'};
      })};
  }
  return rootsWorksheet();
}
// The preview consumes only ordered problems and solutions. Personal attempts stay in the exercise.
function showWorksheet(button, {info, title, instructions, fields = [], rows}) {
  worksheetOpener = button;
  const tasks = document.getElementById('worksheet-tasks');
  const answers = document.getElementById('worksheet-answers');
  tasks.replaceChildren();
  answers.replaceChildren();
  document.getElementById('worksheet-title').textContent = title;
  document.getElementById('worksheet-instructions').textContent = instructions;
  for (const header of worksheetPreview.querySelectorAll('.worksheet-info')) header.textContent = info;
  for (const {prompt, answer} of rows) {
    const task = document.createElement('li');
    task.textContent = prompt;
    for (const field of fields) {
      const line = document.createElement('div');
      line.className = 'worksheet-field';
      line.textContent = field;
      task.append(line);
    }
    tasks.append(task);
    const item = document.createElement('li');
    const value = document.createElement('p');
    value.textContent = answer;
    item.append(prompt, value);
    answers.append(item);
  }
  // A new preview always starts with the student copy.
  worksheetOptions.querySelector('[value="tasks"]').checked = true;
  updateWorksheetPages();
  worksheetScrollY = window.scrollY;
  workshop.hidden = true;
  worksheetPreview.hidden = false;
  window.scrollTo(0,0);
  document.getElementById('worksheet-preview-title').focus({preventScroll:true});
}
document.getElementById('open-worksheet').addEventListener('click', event => {
  showWorksheet(event.currentTarget, practiceWorksheet());
});
document.getElementById('poly-worksheet').addEventListener('click', event => {
  showWorksheet(event.currentTarget, {info:'Polinoms', title:document.getElementById('poly-practice-title').textContent,
    instructions:'Ievieto doto x vērtību formulā un pieraksti aprēķinu.', rows:polynomialExercise.worksheetRows()});
});
function closeWorksheet() {
  if (worksheetPreview.hidden) return;
  worksheetPreview.hidden = true;
  workshop.hidden = false;
  worksheetOpener.focus({preventScroll:true});
  window.scrollTo(0,worksheetScrollY);
}
document.getElementById('print-worksheet').addEventListener('click', () => window.print());
document.getElementById('close-worksheet').addEventListener('click', closeWorksheet);
worksheetPreview.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeWorksheet();
});
window.addEventListener('afterprint', closeWorksheet);
window.addEventListener('hashchange', closeWorksheet);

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
});
function revealNextStep() {
  if (nextStep.disabled) return;
  const item = document.createElement('li');
  item.textContent = projection.steps[projectorSteps.children.length];
  projectorSteps.append(item);
  if (projectorSteps.children.length === projection.rootStep) projector.classList.add('show-roots');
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
projector.addEventListener('close', positionExplorerGraph);

const worksheetPreview = document.getElementById('worksheet-preview');
const openWorksheet = document.getElementById('open-worksheet');
const worksheetOptions = document.getElementById('worksheet-options');
let worksheetScrollY = 0;

function updateWorksheetPages() {
  const withAnswers = worksheetOptions.querySelector('[value="answers"]').checked;
  document.getElementById('worksheet-answer-page').hidden = !withAnswers;
  document.getElementById('worksheet-task-number').textContent = withAnswers ? '1 / 2' : '1 / 1';
}
worksheetOptions.addEventListener('change', updateWorksheetPages);
openWorksheet.addEventListener('click', () => {
  const tasks = document.getElementById('worksheet-tasks');
  const answers = document.getElementById('worksheet-answers');
  tasks.replaceChildren();
  answers.replaceChildren();
  let info = 'Parabolas darbnīca · ' + rootsSeries.level + '. līmenis';
  if (rootsSeries.seed !== null) info += ' · Komplekts ' + rootsSeries.seed;
  for (const header of worksheetPreview.querySelectorAll('.worksheet-info')) header.textContent = info;
  // Only the four displayed coefficient triples feed the printout, in their original order.
  for (const coefficients of rootsSeries.set) {
    const exercise = practiceExercise(coefficients.map(String));
    const equation = practiceDecimalCommas(polynomialText(exercise.coefficients)) + ' = 0';
    const task = document.createElement('li');
    task.textContent = equation;
    tasks.append(task);
    const answer = document.createElement('li');
    const value = document.createElement('p');
    const roots = [...exercise.roots].sort((a,b) => a-b);
    value.textContent = roots.length ? roots.map(x => 'x = ' + exampleNumber(x)).join(' un ') : 'Nav reālu sakņu.';
    if (roots.length === 1) value.textContent += ' (dubultsakne)';
    answer.append(equation, value);
    answers.append(answer);
  }
  // A new preview always starts with the student copy.
  worksheetOptions.querySelector('[value="tasks"]').checked = true;
  updateWorksheetPages();
  worksheetScrollY = window.scrollY;
  workshop.hidden = true;
  worksheetPreview.hidden = false;
  window.scrollTo(0,0);
  document.getElementById('worksheet-preview-title').focus({preventScroll:true});
});
function closeWorksheet() {
  if (worksheetPreview.hidden) return;
  worksheetPreview.hidden = true;
  workshop.hidden = false;
  openWorksheet.focus({preventScroll:true});
  window.scrollTo(0,worksheetScrollY);
}
document.getElementById('print-worksheet').addEventListener('click', () => window.print());
document.getElementById('close-worksheet').addEventListener('click', closeWorksheet);
worksheetPreview.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeWorksheet();
});
window.addEventListener('afterprint', closeWorksheet);
window.addEventListener('hashchange', closeWorksheet);

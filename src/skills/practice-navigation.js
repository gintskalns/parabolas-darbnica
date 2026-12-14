const skillPicker = document.getElementById('skill-picker');

function openPracticeSkill(skill) {
  skillPicker.open = false;
  clearRootSetFragment();
  setWorkshopFamily(skill.family);
  polynomialRunOpen = skill.exercise === 'reserve';
  if (skill.family === 'polynomial' && skill.exercise !== 'reserve') {
    polynomialRunOpen = false;
    switchPracticeMode('practice');
    polynomialExercise.selectExercise(skill.exercise);
  } else {
    // The dialogs and the intersections card share the point exercise underneath.
    switchPracticeSeries(skill.family === 'hyperbola' && skill.exercise !== 'pace' ? 'point' : skill.exercise);
    if (activeWork().own) returnToPracticeSet();
    switchPracticeMode('practice');
  }

  const target = document.getElementById(skill.target);
  if (skill.exercise === 'guess') openFormulaGuess();
  if (skill.exercise === 'basket') openBasketLesson();
  if (skill.exercise === 'sketch') openSketchLesson();
  if (skill.exercise === 'shift') openShiftLesson();
  if (skill.target !== 'intersection-card') crossingCard.open = false;
  if (target instanceof HTMLDetailsElement) target.open = true;
  const heading = target.querySelector('summary') ?? target;
  function focusHeading() {
    if (location.hash !== skill.href) return;
    heading.focus({preventScroll:true});
    heading.scrollIntoView({block:'start'});
  }
  // On first load Chromium scrolls to the fragment after parsing the document.
  if (document.readyState === 'loading') {
    window.addEventListener('load', () => requestAnimationFrame(focusHeading), {once:true});
  } else focusHeading();
}

// A repeated click on the current fragment does not fire hashchange.
function reopenCurrentSkill(event) {
  if (this.hash !== location.hash || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  openPracticeSkill(practiceSkills.find(skill => skill.href === this.hash));
}
document.getElementById('poly-next-skill').addEventListener('click', reopenCurrentSkill);

// The link order comes from the same skill list as the picker.
function bindNextSkills(skills, attribute) {
  for (const link of document.querySelectorAll('[' + attribute + ']')) {
    const index = skills.findIndex(skill => skill.exercise === link.getAttribute(attribute));
    const next = skills[index + 1];
    link.href = next.href;
    link.textContent = 'Nākamā prasme — ' + next.name;
    link.addEventListener('click', reopenCurrentSkill);
  }
}
bindNextSkills(hyperbolaSkills, 'data-next-hyperbola');
bindNextSkills(rationalSkills, 'data-next-rational');

document.getElementById('return-to-skills').addEventListener('click', () => {
  skillPicker.open = true;
  skillPicker.querySelector('summary').focus();
});

for (const skill of practiceSkills) {
  const dialog = document.getElementById(skill.target).closest('dialog');
  if (!dialog) continue;
  dialog.addEventListener('close', () => {
    // Following the next link or browser history has already selected another URL.
    if (location.hash !== skill.href || dialog.open) return;
    history.replaceState(history.state, '', skill.family === 'hyperbola' ? hyperbolaSkills[0].href : '#practice-title');
    document.getElementById('practice-title').focus();
  });
}

// The same native option value can mean different skills in the two selectors.
// Only the main roots exercise belongs to the selector. Its two subskills have their own summaries.
function labelExercises(select, group) {
  for (const option of select.options) {
    const skill = group.find(item => item.exercise === option.value);
    option.dataset.skill = skill.id;
    // Keep the original text for the lesson heading and the printed worksheet.
    option.label = skill.difficulty + '/10 ' + option.textContent;
  }
}
labelExercises(practiceType, practiceSkills.filter(skill =>
  skill.target !== 'poly-practice-title' && (skill.exercise !== 'roots' || skill.target === 'practice-title')));
labelExercises(document.getElementById('poly-type'), practiceSkills.filter(skill => skill.family === 'polynomial'));

function difficultyText(skill) {
  return 'Grūtība ' + skill.difficulty + '/10';
}
function addDifficulty(heading, skill) {
  const label = document.createElement('span');
  label.className = 'skill-difficulty';
  label.id = heading.id + '-difficulty';
  if (heading instanceof HTMLDetailsElement) heading.querySelector('summary').append(label);
  else {
    heading.after(label);
    heading.setAttribute('aria-describedby',label.id);
  }
  if (skill) label.textContent = difficultyText(skill);
  return label;
}
const mainDifficulty = addDifficulty(document.getElementById('practice-title'));
const polyDifficulty = addDifficulty(document.getElementById('poly-practice-title'));
function showExerciseDifficulty(select, own = false) {
  const label = select === practiceType ? mainDifficulty : polyDifficulty;
  label.hidden = own;
  if (own) return;
  const skill = practiceSkills.find(item => item.id === select.selectedOptions[0].dataset.skill);
  label.textContent = difficultyText(skill);
}

const skillList = skillPicker.querySelector('ul');
const familyNames = new Map(Array.from(familyButtons, button => [button.value, button.textContent.trim()]));
for (const skill of practiceSkills) {
  if (skill.target !== 'practice-title' && skill.target !== 'poly-practice-title') {
    addDifficulty(document.getElementById(skill.target), skill);
  }
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.href = skill.href;
  link.textContent = skill.difficulty + '/10 ' + familyNames.get(skill.family) + ' · ' + skill.name;
  link.addEventListener('click', reopenCurrentSkill);
  item.append(link);
  skillList.append(item);
}

const skillFrom = document.getElementById('skill-from');
const skillTo = document.getElementById('skill-to');
for (let level = 1; level <= 10; level++) {
  skillFrom.add(new Option(level,level));
  skillTo.add(new Option(level,level));
}
function filterSkills() {
  const from = Number(skillFrom.value), to = Number(skillTo.value);
  let count = 0;
  // Hide only the menu entries. The original course order and current attempt stay intact.
  practiceSkills.forEach(({difficulty}, index) => {
    const visible = difficulty >= from && difficulty <= to;
    skillList.children[index].hidden = !visible;
    if (visible) count++;
  });
  const result = document.getElementById('skill-count');
  if (from > to) result.textContent = 'Atrasti 0. Sākuma līmenis pārsniedz beigu līmeni. Maini robežas.';
  else if (!count) result.textContent = 'Atrasti 0. Šajā diapazonā vēl nav vingrinājumu. Izvēlies citu grūtību.';
  else result.textContent = 'Vingrinājumi: ' + count + ' no ' + practiceSkills.length;
}
function clearSkillRange() {
  skillFrom.value = '1';
  skillTo.value = '10';
  filterSkills();
}
skillFrom.addEventListener('change',filterSkills);
skillTo.addEventListener('change',filterSkills);
document.getElementById('clear-skill-range').addEventListener('click',clearSkillRange);
clearSkillRange();

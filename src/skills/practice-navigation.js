const skillPicker = document.getElementById('skill-picker');

function openPracticeSkill(skill) {
  skillPicker.open = false;
  clearRootSetFragment();
  setWorkshopFamily(skill.family);
  if (skill.family === 'polynomial') {
    switchPracticeMode('practice');
    polynomialExercise.selectExercise(skill.exercise);
  } else {
    // The dialogs and the intersections card share the point exercise underneath.
    switchPracticeSeries(skill.family === 'hyperbola' ? 'point' : skill.exercise);
    if (activeWork().own) returnToPracticeSet();
    switchPracticeMode('practice');
  }

  const target = document.getElementById(skill.target);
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

// Each lesson reveals its link only after its own final check succeeds.
for (const link of document.querySelectorAll('[data-next-hyperbola]')) {
  const index = hyperbolaSkills.findIndex(skill => skill.exercise === link.dataset.nextHyperbola);
  const next = hyperbolaSkills[index + 1];
  link.href = next.href;
  link.textContent = 'Nākamā prasme — ' + next.name;
  link.addEventListener('click', reopenCurrentSkill);
}

for (const skill of hyperbolaSkills) {
  const dialog = document.getElementById(skill.target).closest('dialog');
  if (!dialog) continue;
  dialog.addEventListener('close', () => {
    // Following the next link or browser history has already selected another URL.
    if (location.hash !== skill.href || dialog.open) return;
    history.replaceState(history.state, '', hyperbolaSkills[0].href);
    document.getElementById('practice-title').focus();
  });
}

const skillList = skillPicker.querySelector('ul');
const familyNames = new Map(Array.from(familyButtons, button => [button.value, button.textContent.trim()]));
for (const skill of practiceSkills) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.href = skill.href;
  link.textContent = familyNames.get(skill.family) + ' · ' + skill.name;
  link.addEventListener('click', reopenCurrentSkill);
  item.append(link);
  skillList.append(item);
}

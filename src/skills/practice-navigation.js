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

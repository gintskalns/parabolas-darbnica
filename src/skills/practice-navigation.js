const skillPicker = document.getElementById('skill-picker');

function openPracticeSkill(skill) {
  skillPicker.open = false;
  clearRootSetFragment();
  setWorkshopFamily(skill.family);
  if (skill.family === 'polynomial') {
    switchPracticeMode('practice');
    polynomialExercise.selectExercise(skill.exercise);
  } else {
    switchPracticeSeries(skill.exercise);
    if (activeWork().own) returnToPracticeSet();
    switchPracticeMode('practice');
  }

  const target = document.getElementById(skill.target);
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

const skillList = skillPicker.querySelector('ul');
for (const skill of practiceSkills) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.href = skill.href;
  link.textContent = skill.name;
  link.addEventListener('click', reopenCurrentSkill);
  item.append(link);
  skillList.append(item);
}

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

const skillList = skillPicker.querySelector('ul');
for (const skill of practiceSkills) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.href = skill.href;
  link.textContent = skill.name;
  link.addEventListener('click', event => {
    // Following the current fragment again does not fire hashchange.
    if (location.hash === skill.href && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      openPracticeSkill(skill);
    }
  });
  item.append(link);
  skillList.append(item);
}

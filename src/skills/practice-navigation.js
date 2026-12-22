const skillPicker = document.getElementById('skill-picker');
// The guide follows the same selection as the difficulty label. Only the two
// shared headings need a new guide when their exercise selector changes.
const skillGuides = new Map();
let reviewVisit = null;

function skillGuide(skill) {
  const box = document.createElement('div');
  box.className = 'skill-support';
  box.dataset.skill = skill.id;
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = 'Kas jāzina pirms šī uzdevuma?';
  details.append(summary);
  const content = document.createElement('div');
  content.className = 'skill-path';
  details.append(content);
  box.append(details);

  function section(title) {
    const part = document.createElement('div');
    if (title) {
      const heading = document.createElement('strong');
      heading.textContent = title;
      part.append(heading);
    }
    content.append(part);
    return part;
  }
  function explain(part, edge, linked = true) {
    const target = skillsById.get(edge.id);
    // Graded sequences keep their single actionable link beside the result.
    const name = document.createElement(linked ? 'a' : 'span');
    name.className = 'skill-name';
    name.textContent = familyNames.get(target.family) + ' · ' + target.name;
    const level = document.createElement('small');
    level.textContent = target.difficulty + '/10';
    level.setAttribute('aria-label', difficultyText(target));
    name.append(' ', level);
    if (linked) {
      name.href = target.href;
      name.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
        // A selector or a dialog can be opened without changing the address.
        // Record its route so native Back also works from an unfiltered start.
        const sharedSet = skill.family === 'parabola' && skill.exercise === 'roots' && location.hash.startsWith('#prakse=');
        if (location.hash !== skill.href && !sharedSet) {
          history.replaceState(history.state, '', skill.href);
        }
        reviewVisit = {from:skill, to:target, hash:location.hash,
          previous:reviewVisit?.to === skill ? reviewVisit : null};
      });
    }
    const reason = document.createElement('p');
    reason.textContent = edge.why;
    part.append(name, reason);
  }

  const prep = section(skill.before.length ? '' : 'Vari sākt šeit');
  const note = document.createElement('p');
  note.textContent = skill.note;
  prep.append(note);
  for (const edge of skill.before) explain(prep, edge);
  if (skill.next) explain(section('Ko mācīties tālāk?'), skill.next, !skill.afterSuccess);
  if (skill.related) explain(section('Kur vēl tas noder?'), skill.related);
  return box;
}

function showSkillGuide(heading, skill) {
  const current = skillGuides.get(heading);
  if (current?.dataset.skill === skill.id) return;
  const box = skillGuide(skill);
  if (current) current.replaceWith(box);
  else if (heading instanceof HTMLDetailsElement) heading.querySelector('summary').after(box);
  else if (heading.id === 'practice-title' && workshop.dataset.story) practiceView.querySelector('.back-to-catalogue').before(box);
  else if (heading.closest('.activity-bar')) heading.closest('.activity-bar').after(box);
  else document.getElementById(heading.id + '-difficulty').after(box);
  skillGuides.set(heading, box);
}

// Keep the return control outside the collapsed guide. It uses browser history,
// not a catalogue search, so an active filter cannot hide the way back.
function finishSkillVisit(skill, target) {
  document.querySelector('.skill-resume')?.remove();
  for (const box of skillGuides.values()) box.querySelector('details').open = false;
  if (reviewVisit?.from === skill) reviewVisit = reviewVisit.previous;
  if (reviewVisit?.to !== skill) {
    reviewVisit = null;
    return;
  }
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'skill-resume';
  back.textContent = '← Atgriezties pie iesāktā uzdevuma';
  back.title = reviewVisit.from.name;
  back.addEventListener('click', () => history.back());
  skillGuides.get(target).prepend(back);
}


// Only exercises using a standard answer panel have a short-answer view.
// Guided steps, games and separate lesson cards need the full practice view.
function supportsShortAnswer(skill) {
  return skill.target === 'practice-title' || skill.target === 'poly-practice-title';
}

function practiceAddress(skill,mode) {
  return skill.href + (mode==='answer' && supportsShortAnswer(skill) ? '&rezims=atbilde' : '');
}

function openPracticeSkill(skill, requested = 'practice') {
  const mode = requested === 'answer' && supportsShortAnswer(skill) ? 'answer' : 'practice';
  skillPicker.open = false;
  clearRootSetFragment();
  setWorkshopFamily(skill.family);
  polynomialRunOpen = skill.exercise === 'reserve';
  if (skill.family === 'polynomial' && skill.exercise !== 'reserve') {
    polynomialRunOpen = false;
    switchPracticeMode(mode);
    polynomialExercise.selectExercise(skill.exercise);
  } else {
    // The dialogs and the intersections card share the point exercise underneath.
    switchPracticeSeries(skill.family === 'hyperbola' && skill.exercise !== 'pace' ? 'point' : skill.exercise);
    if (activeWork().own) returnToPracticeSet();
    switchPracticeMode(mode);
  }

  const target = document.getElementById(skill.target);
  // Returning from a review should not redraw or randomize the unfinished dialog.
  const dialog = target.closest('dialog');
  if (dialog && reviewVisit?.from === skill) dialog.showModal();
  else if (skill.exercise === 'guess') openFormulaGuess();
  else if (skill.exercise === 'basket') openBasketLesson();
  else if (skill.exercise === 'sketch') openSketchLesson();
  else if (skill.exercise === 'shift') openShiftLesson();
  finishSkillVisit(skill, target);
  if (skill.target !== 'intersection-card') crossingCard.open = false;
  if (target instanceof HTMLDetailsElement) target.open = true;
  focusSkillHeading(target, practiceAddress(skill,mode));
}

function focusSkillHeading(target, hash) {
  const heading = target.querySelector('summary') ?? target;
  const compact = ['practice-title','poly-practice-title'].includes(heading.id) && exerciseView.enter(true);
  function focusHeading() {
    if (location.hash !== hash) return;
    heading.focus({preventScroll:true});
    if (compact) document.getElementById('exercise-bar').scrollIntoView({block:'start'});
    else heading.scrollIntoView({block:'start'});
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

// Keep existing success conditions while sharing destinations with the guide.
function bindNextSkills(skills, attribute) {
  for (const link of document.querySelectorAll('[' + attribute + ']')) {
    const current = skills.find(skill => skill.exercise === link.getAttribute(attribute));
    const next = nextPracticeSkill(current);
    link.href = next.href;
    link.textContent = 'Nākamā prasme — ' + next.name;
    link.addEventListener('click', reopenCurrentSkill);
  }
}
bindNextSkills(hyperbolaSkills, 'data-next-hyperbola');
bindNextSkills(rationalSkills, 'data-next-rational');

for (const skill of practiceSkills) {
  const dialog = document.getElementById(skill.target).closest('dialog');
  if (!dialog) continue;
  dialog.addEventListener('close', () => {
    // A queued close can arrive after Back restores the URL but before
    // hashchange reopens the original dialog. Keep that return route intact.
    if (location.hash !== skill.href || dialog.open || reviewVisit?.from === skill) return;
    history.replaceState(history.state, '', skill.family === 'hyperbola' ? hyperbolaSkills[0].href : '#practice-title');
    document.getElementById('practice-title').focus();
  });
}

const familyNames = new Map(Array.from(familyButtons, button => [button.value, button.textContent.trim()]));
// The same native option value can mean different skills in the two selectors.
// Only the main roots exercise belongs to the selector. Its two subskills have their own summaries.
function labelExercises(select, group) {
  for (const option of select.options) {
    const skill = group.find(item => item.exercise === option.value);
    option.dataset.skill = skill.id;
    // Keep the original text for the lesson heading and the printed worksheet.
    const prefix = select === practiceType ? '' : familyNames.get(skill.family) + ' · ';
    const title = prefix + option.textContent;
    option.label = skill.difficulty + '/10 ' + title;
    option.setAttribute('aria-label', difficultyText(skill) + ' ' + title);
  }
}
labelExercises(practiceType, practiceSkills.filter(skill =>
  skill.target !== 'poly-practice-title' && (skill.exercise !== 'roots' || skill.target === 'practice-title')));
labelExercises(document.getElementById('poly-type'), practiceSkills.filter(skill => skill.family === 'polynomial'));

function difficultyText(skill) {
  return 'Grūtības pakāpe ' + skill.difficulty + '/10';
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
  showSkillGuide(document.getElementById(skill.target), skill);
}

for (const skill of practiceSkills) {
  if (skill.target !== 'practice-title' && skill.target !== 'poly-practice-title') {
    const heading = document.getElementById(skill.target);
    addDifficulty(heading, skill);
    showSkillGuide(heading, skill);
  }
}

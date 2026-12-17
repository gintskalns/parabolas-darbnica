// The standard forms and the step-by-step coach share illustrations, not answers.
const exerciseView = (() => {
  const stories = new Map([
    ['trip', [18, 'Ekskursija', 'Racionāla funkcija']],
    ['printer', [20, 'Printeri', 'Racionāla funkcija']],
    ['week', [21, 'Treniņu nedēļa', 'Lineāra sakarība']],
    ['pace', [22, 'Temps', 'Hiperbola']],
    ['reserve', [23, 'Laika rezerve', 'Polinoms']],
    ['climb', [24, 'Kāpums', 'Racionāla funkcija']],
    ['hill', [26, 'Paugurs', 'Kvadrātfunkcija']]
  ]);
  const bar = document.getElementById('exercise-bar');
  const menu = document.getElementById('exercise-menu');
  const menuHelp = document.getElementById('exercise-menu-help');
  const hero = document.getElementById('exercise-hero');
  const theme = document.getElementById('appearance');
  const heading = document.getElementById('practice-title');

  // The keyboard follows the card, its related skills, then the return link.
  // Restore the original groups when switching to an ordinary workshop exercise.
  const activity = heading.closest('.activity-bar');
  const back = activity.querySelector('.back-to-catalogue');
  const selection = document.getElementById('exercise-selection');
  const crossings = document.getElementById('intersection-practice-slot');
  function arrange(active) {
    const support = skillGuides.get(heading);
    if (active) {
      activity.before(selection);
      if (support) practiceView.append(support);
      practiceView.append(back, crossings);
    } else {
      activity.append(back);
      if (support) activity.after(support);
      activity.parentElement.append(selection);
      activity.parentElement.after(crossings);
    }
  }

  function expand(open) {
    menu.setAttribute('aria-expanded', String(open));
    menu.querySelector('span').textContent = open ? 'Sakļaut izvēlni' : 'Izvēlne';
    menuHelp.hidden = !open;
    if (open) menu.setAttribute('aria-describedby', menuHelp.id);
    else menu.removeAttribute('aria-describedby');
    workshop.classList.toggle('story-compact', !bar.hidden && !open);
  }
  menu.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    expand(open);
    if (open) skillPicker.open = false;
    bar.scrollIntoView({block:'start'});
  });
  document.getElementById('exercise-theme').addEventListener('click', () => {
    theme.value = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    theme.dispatchEvent(new Event('change', {bubbles:true}));
  });
  workshop.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || bar.hidden ||
        menu.getAttribute('aria-expanded') !== 'true' || event.target.closest('dialog, select, input, textarea')) return;
    if (event.target.closest('header,#exercise-bar,#exercise-selection,#session-options,#task-entry')) {
      expand(false);
      menu.focus();
    }
  });
  function enter() {
    if (bar.hidden) return false;
    expand(false);
    bar.scrollIntoView({block:'start'});
    return true;
  }
  function sync() {
    const item = !practiceView.hidden && stories.get(series.key);
    const key = item ? series.key : '';
    if (key === (workshop.dataset.story || '')) return;
    if (bar.hidden === Boolean(item)) arrange(!!item);
    bar.hidden = hero.hidden = !item;
    if (item) {
      workshop.dataset.story = key;
      const [number, name, topic] = item;
      document.getElementById('exercise-kicker').textContent = 'Nr. ' + number + ' / ' + topic;
      document.getElementById('exercise-name').textContent = name;
      hero.querySelector('use').setAttribute('href', '#task-art-' + number);
    } else {
      delete workshop.dataset.story;
    }
    expand(false);
  }
  // Selection from the full controls also closes the menu and leaves focus on the exercise.
  practiceType.addEventListener('change', () => {
    if (document.querySelector('dialog[open]') || !enter()) return;
    heading.focus({preventScroll:true});
  });
  return {sync, enter};
})();

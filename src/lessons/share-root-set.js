// The URL describes the exercises. Answers, drafts and progress belong to this browser.
let viewingSharedRootSet = false;
function validRootSeed(seed) {
  return Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff;
}
function sameRootSet(left, right) {
  return left.length === right.length && left.every((c, i) => sameEquation(c, right[i]));
}
function rootSetUrl() {
  const url = new URL(location.pathname, location.href);
  if (new URLSearchParams(location.search).get('analytics') === 'off') url.searchParams.set('analytics', 'off');
  const params = new URLSearchParams({prakse:'saknes', grutiba:String(rootsSeries.level)});
  if (rootsSeries.seed !== null) params.set('seed', String(rootsSeries.seed));
  // Sets saved before seeds existed can still be shared exactly, using coefficients only.
  else params.set('komplekts', JSON.stringify(rootsSeries.set));
  url.hash = params.toString();
  return url.href;
}
document.getElementById('copy-root-link').addEventListener('click', async () => {
  const url = rootSetUrl();
  const status = document.getElementById('copy-root-status');
  try {
    await navigator.clipboard.writeText(url);
    status.textContent = 'Saite nokopēta';
  } catch {
    const field = document.createElement('input');
    field.readOnly = true;
    field.setAttribute('aria-label', 'Saite uz šo skatu');
    field.value = url;
    status.replaceChildren('Nokopē saiti: ', field);
    field.focus();
    field.select();
  }
});
function clearRootSetFragment() {
  if (viewingSharedRootSet && location.hash.startsWith('#prakse=')) {
    history.replaceState(history.state, '', location.pathname + location.search);
  }
  viewingSharedRootSet = false;
}
function restoreSharedRootSet() {
  if (!location.hash.startsWith('#prakse=') || location.hash.length > 1024) return false;
  const params = new URLSearchParams(location.hash.slice(1));
  const levelText = params.get('grutiba');
  if (params.get('prakse') !== 'saknes' || !/^[123]$/.test(levelText)) return false;
  const level = Number(levelText);
  let seed = null, set;
  if (params.has('seed')) {
    const digits = params.get('seed');
    if (!/^(0|[1-9]\d{0,9})$/.test(digits) || !validRootSeed(Number(digits))) return false;
    seed = Number(digits);
    set = rootSetFromSeed(level, seed);
  } else {
    set = parseStored(params.get('komplekts'), 512);
    if (!validSet(set) || !set.every(c => fitsLevel(c, level))) return false;
  }
  const same = rootsSeries.level === level && sameRootSet(rootsSeries.set, set);
  const keepDraft = same && series === rootsSeries && !activeWork().own && practiceChoice.selectedIndex >= 0;
  if (!same) rootsSeries.solved.clear();
  Object.assign(rootsSeries, {level, seed, set});
  practiceMode = 'practice';
  if (workshop.dataset.family !== 'parabola') setWorkshopFamily('parabola');
  chooseView('practice');
  if (keepDraft) {
    displayWork(activeWork());
    persistWork();
  } else startExercise(set[0]);
  viewingSharedRootSet = true;
  // Native Back restores a shared set URL rather than a skill fragment.
  if (reviewVisit?.hash === location.hash) {
    const skill = reviewVisit.from;
    const target = document.getElementById(skill.target);
    if (target instanceof HTMLDetailsElement) target.open = true;
    finishSkillVisit(skill, target);
    focusSkillHeading(target, location.hash);
  }
  return true;
}

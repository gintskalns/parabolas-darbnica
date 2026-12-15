// The session remains the working copy. A browser save is an immutable
// snapshot, not a change of storage mode or a navigation to another exercise.
const savePanel = document.getElementById('session-options');
const sessionSave = document.getElementById('session-save');
const sessionList = document.getElementById('session-list');
const saveTitle = document.getElementById('save-title');
const savePrompt = document.getElementById('save-confirm');
const saveButtons = [...document.querySelectorAll('#save-work,#poly-save,#tile-save,#printer-save,#trip-save,[data-save]')];
const saveClock = new Intl.DateTimeFormat('lv-LV',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const saveTime = time=>saveClock.format(time).replace(':','.');
let pendingSave, failedSave, confirmAction, lastSavedId;
function resetSaveState() {
  pendingSave = failedSave = confirmAction = lastSavedId = undefined;
  workList.replaceChildren();
}
function currentAttempt() {
  if (polynomialExercise.visible()) return polynomialExercise.currentAttempt();
  return practiceView.hidden ? null : activeWork();
}
function hasInput(work) {
  if (!work) return false;
  if (work.running) return runValues(work.running,work.answer).some(v=>v.trim()) || work.predicted;
  return !!(work.answer.trim() || work.notes.trim() || work.noRoots || work.excluded?.trim() ||
    work.values?.some(v=>v.trim()) || work.signs?.some(Boolean) || hasVertexWork(work) || hasDiscriminantWork(work));
}
function unsaved(work) { return work && (work.kind!=='saved' || !work.savedMode) && hasInput(work); }
function saveError(error) {
  if (error instanceof RangeError) return 'Sasniegta 200 darbu robeža.';
  if (error.name==='QuotaExceededError') return 'Pārlūka krātuvē nepietiek vietas.';
  if (error.name==='SecurityError') return 'Pārlūks neatļauj saglabāt datus.';
  if (learningStore.revoked) return 'Citā cilnē dati ir dzēsti. Sāc jaunu nodarbību.';
  return 'Neizdevās pārbaudīt ierakstu.';
}
function refreshSave() {
  const work = currentAttempt(), ready = hasInput(work);
  const saved = work?.kind==='saved' && work.savedMode && !learningStore.revoked;
  const edited = work?.savedTime;
  const failed = failedSave && failedSave.signature===JSON.stringify(work);
  const exploring = skillPicker.dataset.mode === 'explore';
  const state = learningStore.revoked || failed ? 'error' : exploring ? 'explore' :
    saved ? 'saved' : edited ? 'edited' : 'temporary';
  const loss = 'Aizverot cilni, nesaglabātais darbs pazudīs.\n';
  const privacy = 'Saglabāto darbu varēs atvērt arī citi šī pārlūka profila lietotāji.';
  const first = 'Lai saglabātu darbu, vispirms ievadi atbildi vai piezīmi.';
  let title = 'Darbs glabājas tikai šajā cilnē', hint = loss+(ready ? privacy : first);
  let action = 'Saglabāt šajā pārlūkā';
  let icon = 'M12 16v-4M12 8h.01';
  if (state==='error') {
    icon = 'M12 7v6M12 17h.01';
    title = 'Neizdevās saglabāt';
    hint = learningStore.revoked ? 'Citā cilnē dati ir dzēsti. Sāc jaunu nodarbību.' :
      failedSave.reason+' Ievadītais paliek šajā cilnē.';
    action = 'Mēģināt vēlreiz';
  } else if (exploring) {
    title = 'Izvēlētais uzdevums atvērsies režīmā «Risini pats».';
    hint = '';
  } else if (saved) {
    icon = 'm7 12 3 3 7-7';
    title = 'Saglabāts šajā pārlūkā plkst. '+saveTime(work.time);
    hint = 'Darbs paliks sadaļā «Mani risinājumi» arī pēc nodarbības.';
  } else if (edited) {
    icon = 'M12 6v6l4 2';
    title = 'Izmaiņas vēl nav saglabātas';
    hint = 'Iepriekšējā versija saglabāta plkst. '+saveTime(edited)+'. '+(ready ? privacy : first);
    action = 'Saglabāt izmaiņas';
  }
  savePanel.dataset.state = state;
  document.getElementById('save-icon').setAttribute('d',icon);
  // Do not repeatedly announce the same status on every keystroke.
  const text = (node,value)=>{ if (node.textContent!==value) node.textContent=value; };
  text(saveTitle.querySelector('span'),title);
  const info = document.getElementById('session-info');
  if (state==='temporary') {
    // Reserve room for the other instruction without announcing hidden copy.
    if (!info.firstElementChild) info.replaceChildren(document.createElement('span'));
    info.dataset.measure = loss+(ready ? first : privacy);
    text(info.firstElementChild,hint);
  } else {
    delete info.dataset.measure;
    text(info,hint);
  }
  for (const button of [sessionSave,...saveButtons]) {
    const top = button===sessionSave;
    if (!top && button.parentElement.closest('[hidden]')) continue;
    const message = top ? saveTitle : button.nextElementSibling;
    if (!top) {
      message.classList.add('save-message');
      message.dataset.state = state;
      message.tabIndex = -1;
      text(message,title+(state==='error' ? '. '+hint : saved ? '. Skaties «Mani risinājumi».' :
        edited ? '. Iepriekšējā versija saglabāta plkst. '+saveTime(edited)+'.' : ''));
    }
    text(top ? button.querySelector('span') : button,action);
    button.disabled = saved || !ready || learningStore.revoked;
    button.hidden = saved || (top && exploring);
    button.setAttribute('aria-busy',String(!!pendingSave));
  }
}
function acceptReceipt(id,snapshot) {
  const poly = !!snapshot.polynomial;
  if (!poly) {
    forgetRecord(activeId);
    activeId = id;
  }
  records.set(id,snapshot);
  pendingWrites.add(id);
  if (poly) polynomialExercise.markSaved(id);
  persistWork();
  lastSavedId = id;
  workFilter.value = 'all';
  renderNotebook();
}
async function saveAttempt(button) {
  const work = currentAttempt();
  if (pendingSave || !unsaved(work) || learningStore.revoked) return false;
  const signature = JSON.stringify(work);
  // A readback may fail after the write succeeded. Retry the identical key
  // and payload instead of appending an indistinguishable second attempt.
  const ticket = failedSave?.signature===signature ? failedSave : {
    id:makeId(), signature, snapshot:{...work,kind:'saved',time:Date.now(),savedMode:practiceMode,
      stepHistory:evidence.forWork(work)}
  };
  pendingSave = ticket;
  refreshSave();
  function commit() {
    // The learner may have changed exercises or ended the session while waiting.
    if (pendingSave!==ticket || JSON.stringify(currentAttempt())!==signature) return false;
    if (!readRecord(JSON.stringify(ticket.snapshot))) throw new Error('Unsupported attempt');
    learningStore.writeAttempt(ticket.id,ticket.snapshot);
    failedSave = undefined;
    const focusHere = document.activeElement===button;
    acceptReceipt(ticket.id,ticket.snapshot);
    refreshSave();
    if (focusHere) (button===sessionSave ? saveTitle : button.nextElementSibling).focus({preventScroll:true});
    return true;
  }
  try {
    const done = navigator.locks ? await navigator.locks.request(learningPrefix+'notebook',commit) : commit();
    return done;
  } catch (error) {
    failedSave = {...ticket,reason:saveError(error)};
    return false;
  } finally {
    if (pendingSave===ticket) pendingSave = undefined;
    refreshSave();
  }
}
for (const button of [sessionSave,...saveButtons]) button.addEventListener('click',()=>saveAttempt(button));

function guardWork(action,{ending=false,replaceSet=false,others=false}={}) {
  const work = currentAttempt();
  const dirty = unsaved(work);
  if (ending) others = polynomialExercise.otherDrafts() ||
    [...records.values()].some(r=>r!==work && unsaved(r));
  if (!dirty && !others) { action(); return; }
  confirmAction = action;
  document.getElementById('save-question').textContent = ending?'Beigt nodarbību?':replaceSet?'Izveidot jaunu komplektu?':'Atvērt citu darbu?';
  document.getElementById('save-reason').textContent = [
    dirty ? 'Pašreizējās izmaiņas nav saglabātas.' : '',
    others ? (ending?'Nodarbības beigās pazudīs arī citi iesāktie darbi šajā cilnē.':'Pazudīs arī citas nesaglabātās atbildes šajā komplektā.') : '',
    others && dirty ? 'Saglabāšanas poga saglabā tikai atvērto darbu.' : ''
  ].join(' ');
  document.getElementById('save-continue').hidden = !dirty;
  document.getElementById('save-discard').textContent = ending?'Beigt bez saglabāšanas':'Atvērt bez saglabāšanas';
  savePrompt.showModal();
}
document.getElementById('save-cancel').addEventListener('click',()=>savePrompt.close());
document.getElementById('save-discard').addEventListener('click',()=>{
  savePrompt.close();
  confirmAction();
});
document.getElementById('save-continue').addEventListener('click',async()=>{
  const action = confirmAction;
  savePrompt.close();
  if (await saveAttempt(sessionSave)) action();
  else if (failedSave) sessionSave.focus();
});
document.getElementById('session-end').addEventListener('click',()=>{
  guardWork(()=>{ resetSaveState(); learningStore.end(); },{ending:true});
});
function returnToExercise() {
  notebook.open = false;
  const heading = document.getElementById(polynomialExercise.visible()?'poly-practice-title':'practice-title');
  const target = heading.getClientRects().length ? heading : sessionList;
  if (target!==sessionList) target.tabIndex = -1;
  target.focus();
}
sessionList.addEventListener('click',()=>{
  if (notebook.open) { returnToExercise(); return; }
  notebook.hidden = false;
  notebook.open = true;
  notebook.querySelector('summary').focus();
  notebook.scrollIntoView({block:'start'});
});
document.getElementById('back-to-work').addEventListener('click',returnToExercise);

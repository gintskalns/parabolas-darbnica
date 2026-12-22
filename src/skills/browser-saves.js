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
const retryKey = learningPrefix+'unverified';
// Keep a possible receipt only in this tab. The same draft can verify the
// original bytes after a reload without opening the device's history.
{
  const retry = parseStored(learningStore.getItem(retryKey),90000);
  if (retry?.unverified && typeof retry.id==='string' && /^[0-9a-f]{32}$/.test(retry.id) &&
      typeof retry.signature==='string' && readRecord(JSON.stringify(retry.snapshot))?.kind==='saved') {
    failedSave = retry;
  }
}
function saveSignature(work) {
  if (!work) return null;
  // readRecord normalizes optional fields and property order across reloads.
  const row = {...work,kind:'saved',savedMode:practiceMode,time:work.time ?? 0};
  return JSON.stringify([work.polynomial ? null : activeId,readRecord(JSON.stringify(row))]);
}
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
  if (error instanceof RangeError) return error.message==='hidden'
    ? 'Sasniegta 200 darbu robeža. Vietu aizņem arī slēpti ieraksti. Par tiem lasi lapas apakšā pie datu dzēšanas.'
    : 'Sasniegta 200 darbu robeža.';
  if (error.name==='QuotaExceededError') return 'Pārlūka krātuvē nepietiek vietas.';
  if (error.name==='SecurityError') return 'Pārlūks neatļauj saglabāt datus.';
  if (error instanceof QueueError) return error.message+' Darbs nav saglabāts. '+error.recovery;
  return 'Neizdevās pārbaudīt ierakstu.';
}
function refreshSave() {
  const work = currentAttempt(), ready = hasInput(work);
  const inactive = learningStore.revoked || learningStore.retiring;
  const saved = work?.kind==='saved' && work.savedMode && !inactive;
  const edited = work?.savedTime;
  const failed = failedSave && failedSave.signature===saveSignature(work);
  const exploring = skillPicker.dataset.mode === 'explore';
  // A deletion or failed save must remain visible even in the explorer.
  const state = inactive || failed ? 'error' : exploring ? 'explore' :
    saved ? 'saved' : edited ? 'edited' : 'temporary';
  const loss = 'Aizverot cilni, nesaglabātais darbs pazudīs.\n';
  const privacy = 'Saglabāto darbu varēs atvērt arī citi šī pārlūka profila lietotāji.';
  const first = 'Lai saglabātu darbu, vispirms ievadi atbildi vai piezīmi.';
  let title = 'Darbs glabājas tikai šajā cilnē', hint = loss+(ready ? privacy : first);
  let alternateTitle;
  let action = 'Saglabāt šajā pārlūkā';
  let icon = state==='error' ? 'M12 7v6M12 17h.01' : 'M12 16v-4M12 8h.01';
  if (learningStore.retiring) {
    title = 'Datu dzēšana nav pabeigta';
    hint = 'Atkārto dzēšanu lapas apakšā.';
  } else if (learningStore.revoked) {
    title = learningStore.deletedElsewhere ? 'Dati dzēsti citā cilnē' : 'Šī nodarbība vairs nav aktīva';
    hint = 'Sāc jaunu nodarbību.';
  } else if (failed) {
    title = 'Neizdevās saglabāt';
    hint = failedSave.reason+' Ievadītais paliek šajā cilnē.';
    action = 'Mēģināt vēlreiz';
  } else if (exploring) {
    const linear = 'Atbildes paliek šajā cilnē līdz pārlādei. Grafiku vari atvērt jaunā cilnē.';
    const other = 'Izvēlētais uzdevums atvērsies režīmā «Risini pats». Izpētes piemēri atver grafiku.';
    title = workshop.dataset.family==='linear' ? linear : other;
    alternateTitle = title===linear ? other : linear;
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
  const tabProblem = learningStore.incomplete;
  if (!inactive) {
    if (saved && tabProblem) {
      hint = 'Cilnes kopiju neizdevās atjaunināt. Pēc pārlādes atver darbu sadaļā «Mani risinājumi».';
    } else if (failedSave?.unverified) {
      if (failed) {
        title = 'Saglabāšana nav apstiprināta';
        hint = 'Ieraksts, iespējams, jau ir sadaļā «Mani risinājumi». To var redzēt arī citi šī profila lietotāji. Mēģini vēlreiz, lai to pārbaudītu.';
      } else {
        hint = 'Iepriekšējais ieraksts var būt sadaļā «Mani risinājumi». '+hint;
      }
    }
  }
  savePanel.dataset.state = state;
  document.getElementById('save-icon').setAttribute('d',icon);
  // Do not repeatedly announce the same status on every keystroke.
  const text = (node,value)=>{ if (node.textContent!==value) node.textContent=value; };
  text(saveTitle,title);
  // Keep the catalogue still even if the other graph's notice needs another line.
  if (alternateTitle) saveTitle.parentElement.dataset.measure = alternateTitle;
  else delete saveTitle.parentElement.dataset.measure;
  text(document.getElementById('session-warning'),learningStore.revoked || saved ? '' : tabProblem ?
    'Cilnes melnraksts nav droši saglabāts. Pēc pārlādes izmaiņas var pazust.' : learningStore.notice);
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
      text(message,title+(state==='error' || (saved && tabProblem) ? '. '+hint : saved ? '. Skaties «Mani risinājumi».' :
        edited ? '. Iepriekšējā versija saglabāta plkst. '+saveTime(edited)+'.' : ''));
    }
    text(top ? button.querySelector('span') : button,action);
    button.disabled = saved || !ready || inactive;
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
async function saveAttempt(button,clicked=false) {
  const work = currentAttempt();
  if (pendingSave || !unsaved(work) || learningStore.revoked || learningStore.retiring) return false;
  const signature = saveSignature(work);
  // A readback may fail after the write succeeded. Retry the identical key
  // and payload instead of appending an indistinguishable second attempt.
  const ticket = failedSave?.signature===signature ? failedSave : {
    id:makeId(), signature, snapshot:{...work,kind:'saved',time:Date.now(),savedMode:practiceMode,
      stepHistory:evidence.forWork(work)}
  };
  // WebKit can leave focus on the body after a tap. Do not steal it if
  // the student moved to another control while waiting for the queue.
  const bodyTap = clicked && document.activeElement===document.body;
  pendingSave = ticket;
  refreshSave();
  try {
    // Never switch back to an old exercise after a queued operation.
    const current = ()=>pendingSave===ticket && saveSignature(currentAttempt())===signature;
    if (!await learningStore.save(ticket.id,ticket.snapshot,current)) return false;
    if (failedSave?.unverified) {
      try { learningStore.removeItem(retryKey); } catch { learningStore.warn(); }
    }
    failedSave = undefined;
    const focusHere = document.activeElement===button || (bodyTap && document.activeElement===document.body);
    acceptReceipt(ticket.id,ticket.snapshot);
    refreshSave();
    if (focusHere) (button===sessionSave ? saveTitle : button.nextElementSibling).focus({preventScroll:true});
    return true;
  } catch (error) {
    if (pendingSave!==ticket || learningStore.revoked) return false;
    failedSave = {...ticket,reason:saveError(error)};
    if (error instanceof UnverifiedSave) {
      failedSave.unverified = true;
      try { learningStore.setItem(retryKey,JSON.stringify(failedSave)); }
      catch { /* The pending receipt remains in memory. */ }
    }
    return false;
  } finally {
    if (pendingSave===ticket) pendingSave = undefined;
    refreshSave();
  }
}
for (const button of [sessionSave,...saveButtons]) button.addEventListener('click',()=>saveAttempt(button,true));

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
// Native details dispatches toggle later. Keep the menu button in sync
// immediately, even when two changes are coalesced into a single event.
function setNotebookOpen(open) {
  notebook.open = open;
  sessionList.setAttribute('aria-expanded',String(open));
}
function returnToExercise() {
  setNotebookOpen(false);
  const heading = document.getElementById(polynomialExercise.visible()?'poly-practice-title':'practice-title');
  const target = heading.getClientRects().length ? heading : sessionList;
  if (target!==sessionList) target.tabIndex = -1;
  target.focus();
}
sessionList.addEventListener('click',()=>{
  if (notebook.open) { returnToExercise(); return; }
  notebook.hidden = false;
  setNotebookOpen(true);
  notebook.querySelector('summary').focus();
  notebook.scrollIntoView({block:'start'});
});
document.getElementById('back-to-work').addEventListener('click',returnToExercise);

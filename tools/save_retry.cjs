const {openExerciseMenu} = require('./exercise_menu.cjs');
const assert = require('node:assert/strict');

// Run the same real UI sequence on a clean profile for each version and retry path.
// The test owns all storage in this origin. Never log a user profile.
module.exports = async function retryCase({a,another,historyPage,physical,side,old,where,log}) {
  const state = {writer:old?'#140':'current',where};
  const fresh = legacy=>legacy ? historyPage(a) : another(a);
  async function put(p,answer) {
    await side(p,answer);
    await openExerciseMenu(p);
    await p.click('#session-save');
    await p.waitForSelector('#session-options[data-state=saved]');
    const pair = Object.entries(await physical(p)).filter(([,v])=>JSON.parse(v).answer===answer);
    assert.equal(pair.length,1,answer);
    return pair[0];
  }
  async function confirm(p,id,yes=true) {
    const next = p.waitForEvent('dialog');
    const click = p.click(id);
    const dialog = await next;
    if (yes) await dialog.accept(); else await dialog.dismiss();
    await click;
    await p.waitForFunction(()=>!document.querySelector('main').inert);
    return {question:dialog.message(),result:await p.innerText('#clear-work-status')};
  }
  async function read(legacy,answer) {
    const p = await fresh(legacy);
    try {
      await openExerciseMenu(p);
      await p.click('#session-list');
      await p.waitForFunction(()=>notebook.open && workList.textContent.length);
      const cards = p.locator('#work-list article[data-place=browser]');
      const seen = await cards.locator('.work-answer').allInnerTexts();
      const card = cards.filter({hasText:'Atbilde: '+answer});
      const result = {answer,version:legacy?'#140':'current',seen};
      if (await card.count()===1) {
        await card.getByRole('button',{name:legacy?'Atvērt mēģinājumu':'Turpināt darbu'}).click();
        const opened = ()=>p.evaluate(()=>({key:learningPrefix+activeId,answer:document.getElementById('tile-side').value}));
        result.opened = await opened();
        await p.reload();
        result.reloaded = await opened();
      }
      return result;
    } finally { await p.close(); }
  }
  const [original,bytes] = await put(a,'0,25');
  // Drop only the first matching removal. Restore the native method immediately.
  await a.evaluate(key=>{
    const remove = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function(k) {
      if (this===localStorage && k===key) {
        Storage.prototype.removeItem = remove;
        window.missedRemoval = key;
        return;
      }
      return remove.call(this,k);
    };
  },original);
  state.interrupted = await confirm(a,'#clear-work');
  assert.match(state.interrupted.result,/Neizdevās/);
  assert.equal(await a.evaluate(()=>window.missedRemoval),original);
  const writer = await fresh(old);
  const [first,v1] = await put(writer,'0,6');
  state.firstRead = await read(old,'0,6');
  const secondWriter = await fresh(false);
  const [second,v2] = await put(secondWriter,'0,75');
  state.before = await physical(a);
  assert.deepEqual(state.before,{[original]:bytes,[first]:v1,[second]:v2});
  await writer.close();
  await secondWriter.close();
  if (where==='reload') await a.reload();
  const p = where==='other' ? await fresh(false) : a;
  state.retry = await confirm(p,'#clear-work');
  state.after = await physical(p);
  state.reads = [await read(old,'0,6'),await read(false,'0,75')];
  if (!old) state.legacyRead = await read(true,'0,75');
  if (old && await p.locator('#clear-hidden').isVisible()) {
    state.cancelled = await confirm(p,'#clear-hidden',false);
    assert.deepEqual(await physical(p),state.after);
  }
  state.final = await physical(p);
  log(state);
  // Report the observations even on the failing, unmodified baseline.
  assert.deepEqual(state.after,{[first]:v1,[second]:v2},'both later IDs and bytes must survive');
  assert.deepEqual(state.final,state.after);
  for (const r of [state.firstRead,...state.reads]) {
    const expected = {key:r.answer==='0,6'?first:second,answer:r.answer};
    assert.deepEqual(r.opened,expected);
    assert.deepEqual(r.reloaded,expected);
  }
  for (const r of [...state.reads,state.legacyRead].filter(Boolean))
    assert.doesNotMatch(r.seen.join(' '),/0,25/);
  if (old) {
    assert.match(state.retry.result,/slēpt/i);
    assert.doesNotMatch(state.reads[1].seen.join(' '),/0,6/);
    assert.match(state.cancelled.question,/vēlāk/i);
  } else assert.match(state.retry.result,/Jaunās nodarbības dati saglabāti/);
  assert.equal(await p.evaluate(()=>localStorage.getItem('parabolas-darbnica.deletion-targets')),null);
};

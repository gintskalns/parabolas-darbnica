'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {openExerciseMenu} = require('./exercise_menu.cjs');

// Compare the serialized journal AND its interpretation. A compacted event
// history can have the same length after a spurious write to the review clock.
module.exports = ({pageFor,tile,side,saveAndWait,historyOf})=>{
  const bytes = p=>p.evaluate(()=>Object.fromEntries(Object.entries(localStorage)
    .filter(([k])=>k.startsWith(learningPrefix))));
  const journal = async p=>({
    raw:await p.evaluate(()=>learningStore.getItem(learningPrefix+'progress.v1')),
    progress:await historyOf(p)
  });
  const list = async p=>{
    if (!(await p.isVisible('#notebook[open]'))) {
      await openExerciseMenu(p);
      await p.click('#session-list');
    }
    await p.locator('#notebook[open] > summary').waitFor();
  };
  const entry = p=>p.locator('#work-list article[data-place=browser]')
    .getByRole('button',{name:'Turpināt darbu'});
  const view = p=>p.locator('#work-list article[data-place=browser]')
    .getByRole('button',{name:'Apskatīt darbu'});
  const attempt = p=>p.evaluate(()=>[activeId,activeWork().answer,activeWork().notes,activeWork().status]);
  const fresh = async p=>{
    const q = await p.context().newPage();
    q.setDefaultTimeout(7500);
    await q.goto(p.url());
    await p.close();
    return q;
  };

  for (const [label,old,answer] of [['A','0,5','1'],['B','1','0,5']]) {
    test('Journal '+label+' | viewing a saved tile leaves active evidence intact',async t=>{
      const writer = await pageFor(t,tile);
      assert.deepEqual(await writer.evaluate(()=>[practiceMode,...storyData(activeWork()).slice(0,2)]),
        ['practice',6,12]);
      await side(writer,old);
      const verdict = await writer.innerText('#tile-feedback');
      assert.match(verdict,old==='0,5'?/^Pareizi!/:/^Nepareizi/);
      const original = await journal(writer);
      await saveAndWait(writer,'#tile-save');
      const saved = await attempt(writer), device = await bytes(writer);
      assert.deepEqual(saved.slice(1),[old,'',old==='0,5'?'correct':'incorrect']);
      assert.equal(Object.keys(device).length,1);
      const p = await fresh(writer);
      assert.equal((await journal(p)).progress.order,0);
      assert.equal(await p.evaluate(()=>practiceMode),'practice');
      await side(p,answer);
      const current = await attempt(p);
      const traces = {};
      async function mark(name) {
        traces[name] = await journal(p);
        assert.deepEqual(await bytes(p),device);
      }
      await mark('start');
      const initial = traces.start.progress;
      assert.deepEqual(initial.events.map(e=>e.kind),label==='A'?['check','hint']:['check']);
      assert.equal(initial.order,initial.events.length);
      assert.equal(initial.events[0].variant,'6/12');
      await list(p);
      await mark('list');
      await view(p).click();
      assert.match(await p.innerText('#work-list'),/Iepriekšējie rezultāti netiks pievienoti šīs nodarbības progresam\./);
      assert.deepEqual(await attempt(p),current);
      await mark('preview');
      await entry(p).click();
      await p.click('#save-cancel');
      assert.deepEqual(await attempt(p),current);
      await mark('cancel');
      await entry(p).click();
      await p.click('#save-discard');
      const verify = async name=>{
        assert.deepEqual(await attempt(p),saved);
        assert.equal(await p.inputValue('#tile-side'),old);
        assert.equal(await p.innerText('#tile-feedback'),verdict);
        await mark(name);
      };
      await verify('open');
      await list(p);
      await entry(p).click();
      await verify('repeat');
      await p.reload();
      await verify('reload');
      const counts = Object.values(traces).map(({progress:s})=>[s.events.length,s.order]);
      t.diagnostic(label+' [length,order] start/list/preview/cancel/open/repeat/reload '+JSON.stringify(counts));
      if (process.env.MATHLAB_JOURNAL_TRACE) t.diagnostic('TRACE '+JSON.stringify({label,saved,verdict,
        original:original.progress.events,states:traces}));
      for (const [step,state] of Object.entries(traces)) {
        assert.deepEqual(state,traces.start,'journal changed at '+step);
      }
      // A real submission must still advance the journal exactly once.
      await side(p,'0.50');
      const updated = await historyOf(p);
      assert.equal(updated.order,initial.order+1);
      assert.equal(new Set(updated.events.map(e=>e.id)).size,updated.events.length);
      if (label==='A') assert.deepEqual(updated.events.map(e=>e.kind),['check','hint','check']);
      assert.deepEqual(await bytes(p),device);
      if (label==='B') {
        const [review] = initial.reviews;
        assert.equal(review.through,1);
        assert.equal(updated.events.length,1);
        assert.equal(updated.order,2);
        assert.deepEqual(updated.reviews,[{...review,through:2}]);
        await p.reload();
        assert.deepEqual(await historyOf(p),updated);
        await saveAndWait(p,'#tile-save');
        const copy = await attempt(p), both = await bytes(p);
        assert.notEqual(copy[0],saved[0]);
        assert.deepEqual(copy.slice(1),['0.50','','correct']);
        assert.equal(Object.keys(both).length,2);
        for (const [k,v] of Object.entries(device)) assert.equal(both[k],v);
        const q = await fresh(p);
        await list(q);
        const card = q.locator('#work-list article').filter({hasText:'0.50'});
        assert.match(await card.innerText(),/Pareizi!/);
        await card.getByRole('button',{name:'Turpināt darbu'}).click();
        assert.deepEqual(await attempt(q),copy);
        assert.deepEqual(await bytes(q),both);
        t.diagnostic('B: one event, order and through 1 -> 2, other review fields stable after reload');
      }
    });
  }

  test('Journal | the first notebook action never imports a saved check into an empty lesson',async t=>{
    const writer = await pageFor(t,tile,375);
    await side(writer,'0,5');
    await saveAndWait(writer,'#tile-save');
    const device = await bytes(writer);
    const p = await fresh(writer);
    const empty = await journal(p), draft = await attempt(p);
    assert.equal(empty.progress.order,0);
    await list(p);
    const card = p.locator('#work-list article[data-place=browser]');
    // Exercise the default action by position so the baseline fails on data,
    // even when the previous build has a different button label.
    const first = card.locator('button').first();
    const label = await first.innerText();
    await first.press('Enter');
    const after = await journal(p);
    t.diagnostic('Default action order '+empty.progress.order+' -> '+after.progress.order);
    assert.deepEqual(after,empty);
    assert.deepEqual(await attempt(p),draft);
    assert.deepEqual(await bytes(p),device);
    assert.equal(label,'Apskatīt darbu');
    assert.match(await card.locator('.work-preview').innerText(),/Malas garums — Pareizi!/);
    assert.match(await card.innerText(),/Turpinot atjaunosi šī darba progresu\./);
    assert.match(await card.innerText(),/0,5/);
    await card.getByRole('button',{name:'Aizvērt apskati'}).tap();
    assert.deepEqual(await attempt(p),draft);
    await list(p);
    await first.tap();
    await p.reload();
    assert.deepEqual(await attempt(p),draft);
    assert.deepEqual(await journal(p),empty);
    assert.deepEqual(await bytes(p),device);
  });

  test('Journal | a discriminant lesson survives viewing and continuing a tile',async t=>{
    const a = await pageFor(t,tile);
    await side(a,'0,5');
    await saveAndWait(a,'#tile-save');
    const p = await a.context().newPage();
    p.setDefaultTimeout(6000);
    await p.goto(a.url().split('#')[0]+'#practice-title');
    const panel = p.locator('#discriminant-practice');
    if (!await panel.evaluate(e=>e.open)) await panel.locator(':scope > summary').click();
    await p.fill('#student-discriminant','1');
    await p.press('#student-discriminant','Enter');
    const before = await journal(p), draft = await attempt(p), device = await bytes(p);
    assert.equal(before.progress.events[0].skill,'quadratic.discriminant');
    await list(p);
    await view(p).click();
    assert.deepEqual(await journal(p),before);
    await entry(p).click();
    await p.click('#save-cancel');
    assert.deepEqual(await attempt(p),draft);
    assert.equal(await p.inputValue('#student-discriminant'),'1');
    await entry(p).click();
    await p.click('#save-discard');
    assert.equal(await p.inputValue('#tile-side'),'0,5');
    assert.deepEqual(await journal(p),before);
    await p.reload();
    assert.deepEqual(await journal(p),before);
    assert.deepEqual(await bytes(p),device);
  });

  test('Journal | recheck the record and lesson after the unsaved work prompt',async t=>{
    const a = await pageFor(t,tile);
    await side(a,'0,5');
    await saveAndWait(a,'#tile-save');
    const device = await bytes(a), key = Object.keys(device)[0];
    for (const change of ['damaged','started','changed','removed']) {
      const p = await a.context().newPage();
      p.setDefaultTimeout(6000);
      await p.goto(a.url());
      await p.fill('#tile-side','9');
      const draft = await attempt(p);
      await list(p);
      await entry(p).click();
      await p.locator('#save-confirm[open]').waitFor();
      const raw = await p.evaluate(({key,change})=>{
        const journal = learningPrefix+'progress.v1';
        if (change==='damaged') sessionStorage.setItem(journal,'{');
        if (change==='started') sessionStorage.setItem(journal,JSON.stringify({...newEvidence(),order:3}));
        if (change==='changed') localStorage.setItem(key,localStorage.getItem(key)+' ');
        if (change==='removed') localStorage.removeItem(key);
        return sessionStorage.getItem(journal);
      },{key,change});
      await p.click('#save-discard');
      assert.equal(await p.evaluate(()=>sessionStorage.getItem(learningPrefix+'progress.v1')),raw,change);
      if (change==='changed' || change==='removed') assert.deepEqual(await attempt(p),draft);
      if (change==='changed') await p.evaluate(([k,v])=>localStorage.setItem(k,v),[key,device[key]]);
      await p.close();
    }
  });

  test('Journal | a missing or unrelated history stays read-only and retry starts fresh',async t=>{
    const a = await pageFor(t,tile);
    await side(a,'1');
    await saveAndWait(a,'#tile-save');
    const [key,original] = Object.entries(await bytes(a))[0];
    for (const change of ['missing','other','invalid']) {
      const row = JSON.parse(original);
      if (change==='missing') delete row.stepHistory;
      if (change==='other') row.stepHistory[0].variant='8/8';
      if (change==='invalid') row.stepHistory[0].steps.side='unknown';
      await a.evaluate(([k,v])=>localStorage.setItem(k,v),[key,JSON.stringify(row)]);
      const p = await a.context().newPage();
      p.setDefaultTimeout(6000);
      await p.goto(a.url());
      const empty = await journal(p);
      await list(p);
      await view(p).click();
      assert.match(await p.innerText('#work-list'),/Nav pieejama saglabāta soļu vēsture/);
      await entry(p).click();
      assert.deepEqual(await journal(p),empty);
      assert.equal(await p.inputValue('#tile-side'),'1');
      const saved = await attempt(p);
      await list(p);
      await p.getByRole('button',{name:'Risināt vēlreiz',exact:true}).click();
      assert.notEqual((await attempt(p))[0],saved[0]);
      assert.equal(await p.inputValue('#tile-side'),'');
      assert.deepEqual(await journal(p),empty);
      assert.equal((await bytes(p))[key],JSON.stringify(row));
      await p.close();
    }
  });

  test('Journal | explicit restoration in an empty lesson is idempotent',async t=>{
    const a = await pageFor(t,tile);
    await side(a,'0,25');
    await side(a,'0,5');
    await saveAndWait(a,'#tile-save');
    const before = await journal(a);
    const p = await fresh(a);
    await list(p);
    assert.equal((await journal(p)).progress.order,0);
    await view(p).click();
    assert.equal((await journal(p)).progress.order,0);
    await entry(p).click();
    assert.deepEqual(await journal(p),before);
    await list(p);
    await entry(p).click();
    await p.reload();
    assert.deepEqual(await journal(p),before);
  });

  test('Journal | different variant and mode switches do not import historical hints',async t=>{
    const a = await pageFor(t,tile);
    await openExerciseMenu(a);
    await a.click('#show-answer-only');
    await side(a,'1');
    await saveAndWait(a,'#tile-save');
    const saved = await attempt(a), device = await bytes(a);
    const p = await fresh(a);
    await openExerciseMenu(p);
    await p.click('#show-practice');
    await p.click('#tile-new');
    assert.notEqual(await p.evaluate(()=>pilotIdentity(activeWork()).variant),'6/12');
    await side(p,'999');
    const prior = await journal(p);
    await list(p);
    await entry(p).click();
    await p.click('#save-discard');
    assert.deepEqual(await attempt(p),saved);
    assert.equal(await p.evaluate(()=>practiceMode),'answer');
    for (const mode of ['practice','answer','practice']) {
      await openExerciseMenu(p);
      await p.click(mode==='practice'?'#show-practice':'#show-answer-only');
      assert.equal(await p.evaluate(()=>practiceMode),mode);
      assert.deepEqual(await journal(p),prior);
      assert.deepEqual(await attempt(p),saved);
    }
    await p.reload();
    assert.deepEqual(await journal(p),prior);
    await side(p,'0,5');
    const next = await historyOf(p);
    assert.equal(next.order,prior.progress.order+1);
    assert.equal(next.events.filter(e=>e.variant==='6/12').length,1);
    assert.deepEqual(await bytes(p),device);
  });

  if (process.env.MATHLAB_CHECK_UPGRADE==='1') {
    test('Journal | #150 roots retain distinct answers, notes, verdicts and IDs from Printers',async t=>{
      const p = await pageFor(t,'#prasme=rational.printer');
      const old = require('./save_history.cjs')(150);
      const cases = [['1; 2','ROOT-OK-150','correct'],['3; 4','ROOT-ERR-150','incorrect']];
      const rows = [];
      for (const [answer,note,grade] of cases) {
        const a = await p.context().newPage();
        a.setDefaultTimeout(7500);
        await a.route('**/index.html?analytics=off',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:old}));
        await a.goto(p.url().split('#')[0]+'#practice-title');
        await a.fill('#practice-notes',note);
        await a.fill('#practice-answer',answer);
        await a.click('#practice-check');
        await saveAndWait(a,'#save-work');
        const row = await attempt(a);
        assert.deepEqual(row.slice(1),[answer,note,grade]);
        rows.push(row);
        await a.close();
      }
      const device = await bytes(p);
      assert.equal(Object.keys(device).length,2);
      assert.notEqual(rows[0][0],rows[1][0]);
      // With the sheet already open, rendering a different record must
      // not manufacture a sheet/example event for the previous student.
      for (const [index,row] of rows.entries()) {
        if (index) {
          await p.click('#practice-hint > summary');
          assert.ok((await journal(p)).progress.order>0);
        }
        const original = await journal(p);
        await list(p);
        const card = p.locator('#work-list article').filter({hasText:row[2]});
        const draft = await attempt(p);
        await card.getByRole('button',{name:'Apskatīt darbu'}).click();
        assert.match(await card.innerText(),index?/Nepareizi/:/Pareizi!/);
        assert.deepEqual(await attempt(p),draft);
        assert.deepEqual(await journal(p),original);
        await card.getByRole('button',{name:'Turpināt darbu'}).click();
        for (const reload of [false,true]) {
          if (reload) await p.reload();
          assert.deepEqual(await attempt(p),row);
          assert.equal(await p.inputValue('#practice-notes'),row[2]);
          assert.equal(await p.inputValue('#practice-answer'),row[1]);
          assert.match(await p.innerText('#practice-feedback'),index?/^Nepareizi/:/^Pareizi!/);
          assert.equal(new URL(p.url()).hash,'#practice-title');
          assert.deepEqual(await journal(p),original);
          assert.deepEqual(await bytes(p),device);
        }
        t.diagnostic('Restored #150 '+JSON.stringify(row));
      }
    });
  }
};

// Compare an unchanged checkout with the prototype. Only test profiles are used.
// node tools/bread-journal.cjs /path/to/clean/index.html
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const tile=path=>pathToFileURL(path).href+'#prasme=rational.tile';
const base=tile(resolve(process.argv[2])), build=tile(resolve(__dirname,'../index.html'));
(async()=>{
  const browser=await chromium.launch();
  const issues=[];
  async function open(url) {
    const p=await browser.newPage({viewport:{width:1200,height:900}});
    p.setDefaultTimeout(6000);
    p.on('pageerror',e=>issues.push(e.message));
    p.on('request',r=>{if(/^https?:/.test(r.url()))issues.push('External request')});
    await p.goto(url);
    return p;
  }
  async function observe(p) {
    return p.evaluate(()=>({
      // Compare both the durable receipt and the current tab's event history.
      saved:[...learningStore.browserRecords().values()],
      journal:JSON.parse(learningStore.getItem(learningPrefix+'progress.v1')),
      draft:document.querySelector('#tile-side').value
    }));
  }
  try {
    const seed=await open(base);
    assert.equal(await seed.locator('#open-games').count(),0);
    await seed.fill('#tile-side','0,5');
    await seed.press('#tile-side','Enter');
    assert.equal(await seed.innerText('#tile-feedback'),'Pareizi!');
    // The base UI omits the notes field for tiles. Use its own draft API for this fixture.
    await seed.evaluate(()=>updateDraft({notes:'Terase 6 × 6 m, 144 flīzes. 6 / 12 = 0,5 m.'}));
    await seed.click('#tile-save');
    await seed.waitForSelector('#session-options[data-state=saved]');
    const state=await seed.evaluate(()=>({local:{...localStorage},tab:{...sessionStorage}}));
    const original=await observe(seed);
    assert.equal(original.saved.length,1);
    assert.deepEqual(original.saved[0].variantV1,[6,12,72]);
    assert.equal(original.saved[0].answer,'0,5');
    assert.equal(original.saved[0].status,'correct');
    assert.match(original.saved[0].notes,/144 flīzes/);
    assert.equal(original.journal.events.length,1);
    assert.equal(original.journal.events[0].rating,4);
    await seed.close();
    for(const url of [base,build]) {
      const p=await open(url);
      await p.evaluate(({local,tab})=>{
        Object.assign(localStorage,local);
        Object.assign(sessionStorage,tab);
      },state);
      await p.reload();
      await p.click('#tile-new');
      await p.fill('#tile-side','0,');
      const before=await observe(p);
      assert.deepEqual(before.saved,original.saved);
      assert.deepEqual(before.journal,original.journal);
      if(url===build) {
        await p.click('#open-games');
        await p.click('[data-start="1"]');
        await p.click('[data-action=turn]');
        await p.click('[data-action=games]');
        await p.click('[data-start="2"]');
        await p.click('#bread-accept');
        // A whole guided round must leave the workshop's unfinished work intact.
        const number=n=>p.click('#klaips-lab [data-num="'+n+'"]');
        for(let i=0;i<6;i++)await number(i);
        // Three independent answers complete this tray. Check all seven revealed values.
        for(const mean of [224,216]){
          await number(mean);await p.click('[data-cmd=next]');
        }
        await number(218);
        assert.match(await p.innerText('.mean-award'),/3 pēc kārtas/);
        const shown=await p.locator('.mean-log li').filter({hasText:'Atklāja spēle'}).locator('span:first-of-type').allTextContents();
        assert.deepEqual(shown.map(x=>parseInt(x,10)),[220,222,222,220,218,220,220]);
        await number(4);
        await number(2);
        await p.click('[data-cmd=B]');
        assert.match(await p.innerText('#bread-status'),/patstāvīgi/);
        await p.click('[data-start="3"]');
        if(await p.isVisible('#bread-accept'))await p.click('#bread-accept');
        await p.click('[data-mood="2"]');
        await p.click('[data-action="turnView"]');
        await p.click('[data-detail=hint] > summary');
      }
      await p.click('#exercise-theme');
      if(url===build){await p.click('[data-action=games]');await p.click('[data-action=back]');await p.waitForSelector('#open-games');}
      const after=await observe(p);
      assert.equal(after.draft,'0,');
      assert.deepEqual(after,before);
      console.log('PASS',url===build?'prototype':'control','draft 0, | 0,5 m | note intact | rating 4 | one check');
      await p.close();
    }
    assert.deepEqual(issues,[]);
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});

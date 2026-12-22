const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const {openExerciseMenu} = require('./exercise_menu.cjs');

const root = path.resolve(__dirname,'..');
const url = new URL(process.env.WORKSHOP_URL || pathToFileURL(path.join(root,'index.html')));
url.searchParams.set('analytics','off');
const skills = vm.runInNewContext(fs.readFileSync(path.join(root,'src/skills/practice-skills.js'),'utf8')+'\npracticeSkills');
const activities=vm.runInNewContext(fs.readFileSync(path.join(root,'src/skills/practice-skills.js'),'utf8')+'\nlinearActivities');
const catalogue=[...skills,...activities];
const investigationLinks=['#taisnes','#taisnes=noma','#taisnes=skrejiens','#taisnes=udens'];
test('Four graph activities complement the 25 graded catalogue destinations',()=>{
  assert.equal(new Set(catalogue.map(item=>item.href)).size,29);
  assert.equal(new Set(catalogue.map(item=>item.id)).size,29);
  assert.deepEqual(Array.from(activities,item=>item.href),investigationLinks);
  assert.deepEqual(Array.from(activities,item=>item.difficulty),[3,4,4,2]);
});
// The approved first-round ratings are independent of number precision and game stages.
const expectedLevels = {
  'quadratic.read-roots':2, 'quadratic.discriminant':2, 'quadratic.vertex':3,
  'quadratic.basket':3, 'quadratic.symmetry':4, 'quadratic.guess':5,
  'hyperbola.coefficient':1, 'hyperbola.sketch':2, 'hyperbola.asymptotes':3, 'hyperbola.intersections':4,
  'polynomial.value':2, 'polynomial.roots':3, 'polynomial.multiplicity':4,
  'polynomial.behavior':4, 'polynomial.construction':6,
  'rational.denominator-powers':3, 'rational.trip':3, 'rational.tile':4,
  'rational.roots-and-domain':5, 'rational.printer':5,
  'running.pace':3, 'running.week':5, 'running.reserve':5, 'running.climb':5, 'running.hill':5
};

test('Each exercise has a unique ID, link and approved difficulty', () => {
  assert.equal(new Set(skills.map(skill=>skill.href)).size,skills.length);
  assert.deepEqual(Array.from(skills,skill=>skill.id).sort(),Object.keys(expectedLevels).sort());
  for (const skill of skills) {
    assert.equal(skill.difficulty,expectedLevels[skill.id],skill.id);
    for (const tag of ['subjects','contexts','types']) {
      assert.ok(Array.isArray(skill[tag]),skill.id);
      if (tag!=='contexts') assert.ok(skill[tag].length,skill.id);
      assert.equal(new Set(skill[tag]).size,skill[tag].length,skill.id);
    }
  }
  const tile = skills.find(s=>s.id==='rational.tile');
  assert.ok(tile.subjects.includes('Ģeometrija') && tile.contexts.includes('Būvniecība'));
});

// Use this browser's Latvian collation on the original records, independent
// of the catalogue's comparator and the order currently shown on screen.
async function byName(page, records) {
  return page.evaluate(items=>items.sort((a,b)=>a.name.localeCompare(b.name,'lv')),records);
}

function checkOrder(actual,expected) {
  assert.deepEqual(actual,expected.map(skill=>skill.href));
}

for (const width of [375,1200]) for (const colorScheme of ['light','dark']) {
  test('Difficulty filter and exercise labels at '+width+' px '+colorScheme, async t => {
    const browser = await chromium.launch();
    t.after(()=>browser.close());
    const page = await browser.newPage({viewport:{width,height:812},colorScheme});
    page.setDefaultTimeout(5000);
    const el = selector => page.locator(selector);
    const press = key => page.keyboard.press(key);
    await page.goto(new URL('#prasme=polynomial.value',url).href);
    assert.equal(await el('html').getAttribute('data-theme'),colorScheme);
    assert.equal(await el('#poly-practice-formula').innerText(),'f(x) = x³ − x');
    assert.equal(await el('label[for="poly-answer"]').innerText(),'Cik ir f(−2)?');
    await el('#poly-answer').fill('−6');
    await press('Enter');
    const savedSet = () => page.evaluate(()=>JSON.parse(sessionStorage.getItem(learningPrefix+'polynomial')).sets.value);
    const originalSet = await savedSet();
    assert.equal(originalSet.set.length,4);
    const checkWork = async () => {
      assert.deepEqual(await savedSet(),originalSet);
      assert.equal(await el('#poly-answer').inputValue(),'−6');
      assert.equal(await el('#poly-feedback').innerText(),'Pareizi!');
      assert.equal(await el('#set-progress').innerText(),'Atrisināti 1 no 4');
      assert.equal(await el('#poly-next-skill').getAttribute('href'),'#prasme=polynomial.roots');
    };
    await checkWork();
    const menu = el('#skill-picker'), summary = el('#skill-picker > summary');
    const links = el('#skill-results a:visible'), search = el('#skill-search');
    const lower = el('#skill-from'), upper = el('#skill-to'), clear = el('#clear-skill-range');
    const grouping = el('#skill-group'), sorting = el('#skill-sort');
    const count = el('#skill-count'), message = el('#skill-message');
    const originalURL = page.url();
    const groups = () => el('#skill-results details').evaluateAll(nodes=>nodes.map(node=>[
      node.firstChild.firstChild.textContent.trim(),Number(node.querySelector('summary span').textContent),node.open
    ]));
    const checkRange = async (levels, first=levels[0], last=levels.at(-1)) => {
      for (const select of [lower,upper]) {
        assert.deepEqual(await select.evaluate(s=>Array.from(s.options,o=>+o.value)),levels);
      }
      assert.equal(await lower.inputValue(),String(first));
      assert.equal(await upper.inputValue(),String(last));
    };
    const toggle = async (key,value) => {
      const panel = el('[data-filter="'+key+'"]');
      await panel.locator('summary').click();
      const box = panel.getByRole('checkbox',{name:value,exact:true});
      await box.focus();
      await press('Space');
      assert.ok(await box.evaluate(e=>document.activeElement===e));
      await panel.locator('summary').click();
    };
    const fits = async () => assert.deepEqual(await menu.evaluate(root=>{
      const bad = [...root.querySelectorAll('a,summary,button,input,select')].filter(el=>{
        const r = el.getBoundingClientRect();
        return r.width && (r.left < -1 || r.right > innerWidth+1 || el.scrollWidth > el.clientWidth+1);
      }).map(el=>el.id || el.textContent);
      if (document.documentElement.scrollWidth>innerWidth) bad.push('page overflow');
      return bad;
    }),[]);
    await summary.focus();
    await press('Enter');
    await press('Tab');
    assert.equal(await el(':focus').getAttribute('id'),'skill-from');
    const all = [1,2,3,4,5,6];
    await checkRange(all);
    assert.deepEqual(await groups(),[
      ['Parabola',7,false],['Hiperbola',5,false],['Polinoms',6,true],
      ['Racionāla funkcija',6,false],['Lineārā funkcija',5,false]
    ]);
    await press('6');
    await checkRange(all,6,6);
    assert.equal(await links.count(),1);
    await search.fill('zzz999');
    assert.equal(await links.count(),0);
    assert.equal(await count.innerText(),'Vingrinājumi 0 no 29');
    assert.equal(await message.innerText(),'Nav atrasts neviens vingrinājums. Maini atlasi vai notīri filtrus.');
    assert.ok(await lower.isHidden() && await upper.isHidden() && await el('#skill-single').isHidden());
    await checkWork();
    await press('Tab');
    assert.equal(await el(':focus').getAttribute('id'),'clear-skill-range');
    await press('Enter');
    assert.equal(await count.innerText(),'Vingrinājumi 29 no 29');
    await checkRange(all);
    await checkWork();
    const more = el('#skill-more > summary');
    assert.ok(await grouping.isHidden());
    await more.press('Enter');
    assert.ok(await grouping.isVisible());
    for (const [queries,expected] of [
      [['hiperbola temps',' TEMPS   hiperbola ','hiperbola atrums','ātruma hiperbola',
        'hiperbola atrumu','sports fizika aprekin hiperbola'],['running.pace']],
      [['temps'],['running.pace','running.climb']],
      [['polinoms saknes','saknes polinoms'],['polynomial.roots','polynomial.multiplicity']],
      [['polinoma saknes'],['polynomial.roots']],
      [['hiperbola zzz999','polinoms temps'],[]]
    ]) {
      for (const query of queries) {
        await search.fill(query);
        assert.deepEqual(await links.evaluateAll(items=>items.map(a=>a.hash.split('=')[1])),expected,query);
      }
    }
    await search.fill('');
    await toggle('family','Hiperbola');
    await more.press('Space');
    assert.ok(await grouping.isHidden());
    assert.match(await el('#skill-active').innerText(),/Hiperbola/);
    await page.setViewportSize({width:width===375?1200:375,height:812});
    assert.equal(await count.innerText(),'Vingrinājumi 5 no 29');
    assert.ok(await grouping.isHidden());
    await page.setViewportSize({width,height:812});
    await more.press('Enter');
    await clear.click();
    const openGroups = async () => (await groups()).filter(g=>g[2]).map(g=>g[0]);
    const partial = ['Hiperbola','Polinoms'];
    await el('#skill-collapse').click();
    // Searching reveals matches without replacing the pupil's browsing layout.
    await search.fill('temps hiperbola');
    assert.deepEqual(await openGroups(),['Hiperbola']);
    assert.equal(await links.getAttribute('href'),'#prasme=running.pace');
    await el('#skill-collapse').click();
    await sorting.selectOption('name');
    assert.deepEqual(await openGroups(),[]);
    await search.fill('temps');
    assert.equal(await links.count(),2);
    await search.fill('');
    assert.deepEqual(await openGroups(),[]);
    await sorting.selectOption('course');
    for (const name of partial) await el('#skill-results summary').filter({hasText:name}).press('Enter');
    await search.fill('diskriminantu');
    assert.deepEqual(await openGroups(),['Parabola']);
    await el('#skill-results summary').press('Enter');
    await search.fill('zzz999');
    assert.equal(await links.count(),0);
    await clear.click();
    assert.deepEqual(await openGroups(),partial);
    await checkWork();
    for (const order of ['name','asc','desc','course']) {
      await sorting.selectOption(order);
      assert.deepEqual(await openGroups(),partial);
    }
    await toggle('family','Polinoms');
    assert.deepEqual(await openGroups(),['Polinoms']);
    await toggle('family','Polinoms');
    assert.deepEqual(await openGroups(),partial);
    await grouping.selectOption('subjects');
    await el('#skill-collapse').click();
    await grouping.selectOption('family');
    assert.deepEqual(await openGroups(),partial);
    await el('#skill-expand').click();
    await sorting.selectOption('name');
    assert.equal((await openGroups()).length,5);
    await grouping.selectOption('subjects');
    await el('#skill-expand').click();
    await grouping.selectOption('family');
    await sorting.selectOption('course');
    assert.equal(await links.count(),29);
    await fits();
    for (const selector of ['#practice-type','#poly-type']) {
      const options = await el(selector+' option').evaluateAll(items=>items.map(o=>[o.value,o.dataset.skill,o.label,o.getAttribute('aria-label')]));
      for (const [value,id,label,accessible] of options) {
        const skill = skills.find(s=>s.id===id);
        assert.equal(skill.exercise,value);
        assert.equal(accessible,'Grūtības pakāpe '+label);
        if (selector==='#poly-type') assert.ok(label.includes('Polinoms · '));
        assert.ok(label.startsWith(expectedLevels[id]+'/10 '),label);
        assert.ok((await el('#skill-picker a[href="'+skill.href+'"]').innerText()).startsWith(expectedLevels[id]+'/10 '));
      }
    }
    assert.equal(await el('#practice-type option[value=roots]').getAttribute('data-skill'),'quadratic.read-roots');
    assert.equal(await el('#poly-type option[value=roots]').getAttribute('data-skill'),'polynomial.roots');
    assert.deepEqual(await el('option[value=reserve]').evaluateAll(items=>items.map(o=>o.dataset.skill)),['running.reserve','running.reserve']);
    await el('#skill-collapse').click();
    await sorting.selectOption('asc');
    assert.equal(await links.count(),0);
    await el('#skill-results summary').first().press('Enter');
    assert.equal(await links.count(),7);

    // Every group contains distinct links. A multi-subject skill still counts once.
    for (const key of ['family','difficulty','subjects','contexts','types','all']) {
      await grouping.selectOption(key);
      if (key !== 'all') await el('#skill-expand').click();
      const lists = await el('#skill-results ul').evaluateAll(uls=>uls.map(ul=>Array.from(ul.querySelectorAll('a'),a=>a.hash)));
      for (const list of lists) assert.equal(new Set(list).size,list.length);
      assert.equal(new Set(lists.flat()).size,29);
      assert.equal(await count.innerText(),'Vingrinājumi 29 no 29');
      if (key==='difficulty') assert.deepEqual((await groups()).map(g=>g[0]),all.map(n=>'Grūtības pakāpe '+n+'/10'));
      if (key==='contexts') assert.ok((await groups()).some(g=>g[0]==='Bez praktiska konteksta'));
      if (key==='all') assert.ok(await el('#skill-actions').isHidden());
      await fits();
    }
    for (const order of ['name','asc','desc','course']) {
      const expected = order==='name' ? await byName(page,catalogue) : Array.from(catalogue);
      if (order==='asc') expected.sort((a,b)=>a.difficulty-b.difficulty);
      if (order==='desc') expected.sort((a,b)=>b.difficulty-a.difficulty);
      await sorting.selectOption(order);
      const actual = await links.evaluateAll(items=>items.map(a=>a.hash));
      checkOrder(actual,expected);
      if (order==='name') {
        const swapped = actual.slice();
        const i = swapped.indexOf('#prasme=running.week'), j = swapped.indexOf('#prasme=rational.denominator-powers');
        [swapped[i],swapped[j]] = [swapped[j],swapped[i]];
        assert.throws(()=>checkOrder(swapped,expected),assert.AssertionError);
      }
      await checkWork();
    }
    await grouping.selectOption('difficulty');
    await sorting.selectOption('desc');
    await toggle('family','Parabola');
    await checkRange([2,3,4,5]);
    await toggle('family','Hiperbola');
    assert.equal(await links.count(),12);
    await toggle('family','Parabola');
    await checkRange([1,2,3,4]);
    await toggle('family','Hiperbola');
    await checkRange(all);
    await lower.selectOption('3');
    await upper.selectOption('3');
    assert.deepEqual(await groups(),[['Grūtības pakāpe 3/10',8,true]]);
    await checkRange(all,3,3);
    await upper.selectOption('6');
    await checkRange(all,3,6);
    await lower.selectOption('6');
    await upper.selectOption('2');
    await checkRange(all,2,2);
    await lower.selectOption('4');
    await checkRange(all,4,4);
    await upper.selectOption('6');
    await toggle('family','Parabola');
    await checkRange([2,3,4,5],4,5);
    await clear.click();
    assert.equal(await grouping.inputValue(),'difficulty');
    assert.equal(await sorting.inputValue(),'desc');
    await lower.selectOption('6');
    await toggle('family','Lineārā funkcija');
    await checkRange([2,3,4,5]);
    assert.equal(await links.count(),5);
    assert.match(await message.innerText(),/Rādām visas pieejamās/);
    await clear.click();
    await checkRange(all);
    assert.equal(await links.count(),29);

    await search.fill('BŪVNIECĪBA');
    assert.deepEqual(await links.evaluateAll(items=>items.map(a=>a.hash)),['#prasme=rational.tile']);
    await search.fill('');
    await checkRange(all);
    await checkWork();

    // Insert a test-only future level, leaving a gap after six.
    await page.evaluate(()=>catalogueItems.push({...practiceSkills[0],id:'test.eight',difficulty:8,href:'#test-eight'}));
    await clear.click();
    await checkRange([...all,8]);
    await page.evaluate(()=>{catalogueItems.pop();});
    await clear.click();
    await checkRange(all);
    await lower.selectOption('3');
    await upper.selectOption('3');
    assert.equal(await count.innerText(),'Vingrinājumi 8 no 29');
    for (const text of await links.allInnerTexts()) assert.match(text,/^3\/10 /);
    assert.ok(await el('#skill-picker a[href="#prasme=hyperbola.coefficient"]').isHidden());
    await grouping.selectOption('family');
    for (const [key,value] of [['family','Hiperbola'],['subjects','Fizika'],['contexts','Sports'],['types','Aprēķins']])
      await toggle(key,value);
    await search.fill('TEMPS');
    assert.equal(await links.count(),1);
    assert.equal(await links.first().getAttribute('href'),'#prasme=running.pace');
    assert.equal(await el('#skill-single').innerText(),'Grūtības pakāpe 3/10');
    assert.equal(page.url(),originalURL);
    await checkWork();
    await fits();
    await grouping.selectOption('subjects');
    assert.deepEqual((await groups()).map(g=>g[0]),['Fizika','Matemātika']);
    assert.equal(await count.innerText(),'Vingrinājumi 1 no 29');
    assert.deepEqual(await links.evaluateAll(items=>items.map(a=>a.hash)),['#prasme=running.pace','#prasme=running.pace']);
    await links.first().press('Enter');
    await page.waitForURL(new URL('#prasme=running.pace',url).href);
    await page.waitForFunction(()=>document.activeElement.id==='practice-title');
    await summary.click();
    await links.last().click();
    for (const reload of [false,true]) {
      if (reload) await page.reload();
      await page.waitForFunction(()=>document.activeElement.id==='practice-title');
      await el('#run-pace').waitFor();
      assert.equal(await el('#practice-title-difficulty').innerText(),'Grūtības pakāpe 3/10');
      assert.equal(await el('#practice-title').innerText(),'Pulkstenis rāda ātrumu. Kāds ir temps?');
    }
    // Copied from the pre-change page with the original second precision setting.
    await page.goto(new URL('#prakse=saknes&grutiba=2&seed=3337952279',url).href);
    await el('#practice-difficulty').waitFor();
    await summary.click();
    assert.ok(await el('#skill-more').evaluate(panel=>!panel.open));
    assert.ok(await menu.evaluate(root=>{
      root.scrollIntoView({behavior:'instant'});
      const first = root.querySelector('#skill-results details[open] a');
      return first.textContent.includes('Parabola') && first.getBoundingClientRect().bottom<=innerHeight;
    }));
    await summary.click();
    assert.equal(await el('#practice-difficulty').inputValue(),'2');
    const formulas = ['−x² + 6x − 9','x² + 3,2x + 3,2','2x² + 2,4x','0,5x² + 2,2x + 2,5'];
    for (const [i,formula] of formulas.entries()) {
      await el('#practice-choice').selectOption({index:i});
      assert.equal(await el('#practice-function').innerText(),'y = '+formula);
    }
  });
}

function catalogueFixture(size) {
  const names = ['Čiekurs','Cukurs','Šķautne','Summa','Žogs','Zars','Vienādi','Vienādi'];
  return Array.from({length:size},(_,i)=>{
    const source = skills[i % skills.length];
    const id = 'sample.' + i;
    const name = names[i] ?? (i%2 ? 'Mērījums ' : 'Piemērs ') + i + ' · ' + [source.name,source.name,source.name].join(' ');
    return {...source, id, href:'#prasme='+id, name, difficulty:i%3 ? 6 : 8,
      subjects:i%4 ? ['Matemātika'] : ['Matemātika','Fizika']};
  });
}

// Two warm-ups, then five measurements per operation in the unified list.
async function measureCatalogue() {
  const byId = key=>document.getElementById('skill-'+key);
  const picker = byId('picker'), search = byId('search'), sort = byId('sort');
  const frame = ()=>new Promise(resolve=>requestAnimationFrame(resolve));
  const results = {open:[],search:[],sort:[]};
  // Start at a frame boundary and include rendering through the next frame.
  async function measure(key, action) {
    await frame();
    const start = performance.now();
    action();
    await frame();
    results[key].push(+(performance.now()-start).toFixed(1));
  }
  function change(field,value,event='change') {
    field.value = value;
    field.dispatchEvent(new Event(event,{bubbles:true}));
  }
  for (let i=0;i<7;i++) {
    picker.open = false;
    change(sort,'course');
    change(search,'','input');
    await measure('open',()=>picker.querySelector('summary').click());
    await measure('search',()=>change(search,'mērījums','input'));
    change(search,'','input');
    await measure('sort',()=>change(sort,'name'));
  }
  return Object.values(results).map(times=>{
    const sorted = times.slice(2).sort((a,b)=>a-b);
    return [sorted[2],sorted[4]];
  });
}

test('Large catalogue keeps all IDs, Latvian ordering and sparse levels', async t => {
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  t.diagnostic('Chromium '+browser.version()+' / Node '+process.version);
  for (const width of [375,1200]) for (const size of [100,250,500]) {
    const page = await browser.newPage({viewport:{width,height:812}});
    const el = selector=>page.locator(selector);
    const data = catalogueFixture(size);
    assert.equal(new Set(data.map(s=>s.id)).size,size);
    await page.goto(new URL('#prasme=quadratic.vertex',url).href);
    // Replace only this isolated page's records. Filter vocabulary comes from real skills.
    await page.evaluate(items=>{
      catalogueItems.splice(0,catalogueItems.length,...items);
      document.getElementById('clear-skill-range').click();
    },data);
    const summary = el('#skill-picker > summary'), group = el('#skill-group'), sort = el('#skill-sort');
    const search = el('#skill-search'), links = el('#skill-results a:visible');
    const hashes = ()=>links.evaluateAll(items=>items.map(a=>a.hash));
    const check = async expected=>{
      checkOrder(await hashes(),expected);
      assert.equal(await el('#skill-count').innerText(),'Vingrinājumi '+expected.length+' no '+size);
    };
    await summary.click();
    checkOrder(await hashes(),data.filter(s=>s.family==='parabola'));
    assert.deepEqual(await el('#skill-from option').evaluateAll(opts=>opts.map(o=>+o.value)),[6,8]);
    await el('#skill-more > summary').click();
    await group.selectOption('all');
    await check(data);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await search.pressSequentially('merijums');
    await check(data.filter(s=>s.name.startsWith('Mērījums')));
    await search.press('ControlOrMeta+a');
    await search.press('Backspace');
    await check(data);
    for (const [key,label] of [['family','Parabola'],['subjects','Fizika']]) {
      const panel = el('[data-filter="'+key+'"]');
      await panel.locator('summary').click();
      await panel.getByRole('checkbox',{name:label,exact:true}).check();
    }
    await el('#skill-from').selectOption('8');
    const subset = data.filter(s=>s.family==='parabola' && s.subjects.includes('Fizika') && s.difficulty===8);
    assert.ok(subset.length);
    await check(subset);
    await el('#clear-skill-range').click();
    await check(data);
    await group.selectOption('subjects');
    await el('#skill-collapse').click();
    assert.equal(await links.count(),0);
    await el('#skill-expand').click();
    const physics = data.filter(s=>s.subjects.includes('Fizika'));
    checkOrder(await hashes(),[...physics,...data]);
    assert.equal(await el('#skill-count').innerText(),'Vingrinājumi '+size+' no '+size);
    await group.selectOption('all');
    await sort.selectOption('name');
    await check(await byName(page,data));
    const sorted = await hashes();
    // Independently known C/Č, S/Š, Z/Ž and two identical names.
    for (const [first,second] of [[1,0],[3,2],[5,4],[6,7]]) {
      assert.ok(sorted.indexOf(data[first].href)<sorted.indexOf(data[second].href),data[first].name);
    }
    const times = await page.evaluate(measureCatalogue);
    t.diagnostic(width+'px n='+size+' open/search/sort ms (median,max) '+JSON.stringify(times));
    await check(await byName(page,data));
    await page.reload();
    assert.equal(await page.evaluate(()=>catalogueItems.length),29);
    await page.close();
  }
});

const targets = {
  'quadratic.discriminant':['Aprēķināt diskriminantu','Diskriminants un sakņu skaits','#student-discriminant'],
  'quadratic.vertex':['Noteikt parabolas virsotnes koordinātas','Atrodi virsotni','#vertex-practice-x'],
  'quadratic.read-roots':['Nolasīt parabolas saknes no grafika','Atrodi parabolas saknes','#practice-graph'],
};
const helpText = 'Pārbaudot saknes, atzīmētie punkti grafikā parādās pakāpeniski. Spēlē “Iemet bumbu grozā” redzams bumbas lidojums. Izvēloties “Izslēgta”, rezultātu redzi uzreiz. “Pēc ierīces” izmanto ierīces kustības iestatījumu.';

for (const width of [375,1200]) test('Skill links and motion controls at '+width+' px', async t => {
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  const page = await browser.newPage({viewport:{width,height:812},hasTouch:width===375,reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  await page.goto(url.href);
  const family = name => page.locator('.family-picker button[value="'+name+'"]');
  await family('polynomial').click();
  await page.locator('#show-explorer').click();
  const help = page.locator('#motion-help'), summary = help.locator('summary');
  const motion = page.locator('#motion');
  assert.equal(await motion.getAttribute('aria-details'),'motion-help');
  if (width===375) await summary.tap();
  else { await summary.focus(); await page.keyboard.press('Enter'); }
  assert.ok(await help.locator('p').isVisible());
  assert.equal(await help.locator('p').innerText(),helpText);
  assert.ok(await help.locator('p').evaluate(el=>{
    const box = el.getBoundingClientRect();
    return el.scrollWidth<=el.clientWidth+1 && box.left>=0 && box.right<=innerWidth;
  }));
  await summary.focus(); await page.keyboard.press('Space');
  assert.ok(await help.locator('p').isHidden());

  const formula = page.locator('#practice-function');
  const parabolaSkills = skills.filter(skill=>skill.family==='parabola' && skill.exercise==='roots');
  assert.deepEqual(Array.from(parabolaSkills,s=>s.id).sort(),Object.keys(targets).sort());
  async function visitSkills(expectedFormula) {
    for (const skill of parabolaSkills) {
      const [name,heading,field] = targets[skill.id];
      assert.equal(skill.name,name);
      await page.goto(new URL(skill.href,url).href);
      // Waiting for focus also waits for hash navigation and the guided view to finish.
      await page.waitForFunction(text=>document.activeElement?.firstChild.textContent.trim()===text,heading);
      assert.equal(await family('parabola').getAttribute('aria-pressed'),'true');
      assert.equal(await page.locator('#show-practice').getAttribute('aria-pressed'),'true');
      assert.equal(await page.locator('#practice-type').inputValue(),'roots');
      assert.ok(await page.locator(field).isVisible());
      assert.equal(await formula.innerText(),expectedFormula);
    }
  }
  await visitSkills('y = x² − 3x + 2');
  const mark = page.locator('#student-points g').first();
  const answer = page.locator('#practice-answer');
  const hit = 'Trāpījums! Sākumpunkts un grozs ir vienādā attālumā no simetrijas ass x = 4.';
  for (const mode of ['on','off','system']) {
    await openExerciseMenu(page);
    await motion.selectOption(mode);
    const enabled = mode==='on';
    assert.equal(await page.locator('html').getAttribute('data-motion'),enabled?'on':'off');
    await answer.fill('1');
    // Sample the actual CSS animation in the same frame the answer creates the mark.
    const fade = await page.evaluate(() => {
      document.querySelector('#practice-check').click();
      const el = document.querySelector('#student-points g');
      const [anim] = el.getAnimations();
      if (!anim) return [Number(getComputedStyle(el).opacity)];
      anim.pause();
      const duration = anim.effect.getComputedTiming().duration;
      const opacity = [0,0.5,1].map(f => {
        anim.currentTime = f*duration;
        return Number(getComputedStyle(el).opacity);
      });
      anim.finish();
      return opacity;
    });
    assert.equal(await mark.locator('text').textContent(),'(1; 0)');
    if (enabled) assert.ok(fade[0]===0 && fade[1]>0 && fade[1]<1 && fade[2]===1,JSON.stringify(fade));
    else assert.deepEqual(fade,[1]);
    await page.locator('#practice-type').selectOption('basket');
    await page.locator('#basket-p').selectOption('4');
    await page.locator('#basket-q').selectOption('6');
    const initial = await page.evaluate(() => {
      document.querySelector('#basket-form').requestSubmit();
      return {text:document.querySelector('#basket-result').innerText,
        x:document.querySelector('#basket-points circle:nth-of-type(2)').cx.baseVal.value};
    });
    assert.equal(initial.text,enabled?'':hit);
    if (enabled) await page.waitForFunction(start =>
      document.querySelector('#basket-result').textContent==='' &&
      document.querySelector('#basket-points circle:nth-of-type(2)').cx.baseVal.value>start,initial.x);
    await page.getByText(hit,{exact:true}).waitFor();
    await page.locator('#basket-lesson form[method="dialog"] button').click();
  }

  await page.locator('#new-exercise-set').click();
  const next = await formula.innerText();
  assert.notEqual(next,'y = x² − 3x + 2');
  await family('polynomial').click();
  await visitSkills(next);
  await page.reload();
  await page.waitForFunction(()=>document.activeElement.id==='practice-title');
  assert.equal(await formula.innerText(),next);
  await openExerciseMenu(page);

  await page.locator('#show-explorer').click();
  const animate = page.locator('#point-animation'), point = page.locator('#point-x');
  await animate.scrollIntoViewIfNeeded();
  assert.equal(await animate.getAttribute('aria-pressed'),'false');
  const before = await point.inputValue();
  await animate.click();
  await page.waitForFunction(x=>document.querySelector('#point-x').value!==x,before);
  await animate.click();
  assert.equal(await animate.getAttribute('aria-pressed'),'false');
});

const skillRoutes = [
  ['#discriminant-practice','parabola','roots','Diskriminants un sakņu skaits'],
  ['#vertex-practice','parabola','roots','Atrodi virsotni'],
  ['#practice-title','parabola','roots','Atrodi parabolas saknes'],
  ['#prasme=hyperbola.coefficient','hyperbola','point','Atrodi k pēc punkta'],
  ['#prasme=polynomial.value','polynomial','value','Aprēķini polinoma vērtību punktā'],
  ['#prasme=polynomial.roots','polynomial','roots','Kuri skaitļi ir polinoma saknes?'],
  ['#prasme=polynomial.multiplicity','polynomial','multiplicity','Nosaki saknes daudzkārtību'],
  ['#prasme=polynomial.behavior','polynomial','behavior','Vai grafiks šķērso x asi vai tai pieskaras?'],
  ['#prasme=polynomial.construction','polynomial','construction','Izveido polinomu pēc saknēm un punkta'],
  ['#prasme=rational.denominator-powers','rational','powers','Salīdzini pakāpes saucējā'],
  ['#prasme=rational.roots-and-domain','rational','domain','Atrodi saknes un izslēgto x vērtību'],
  ['#prasme=rational.trip','rational','trip','Cik skolēniem jābrauc ekskursijā?'],
  ['#prasme=rational.tile','rational','tile','Kāds ir vienas kvadrātveida bruģa plāksnes malas garums?'],
  ['#prasme=rational.printer','rational','printer','Cik stundās darbu paveiks otrais printeris?'],
  ['#prasme=hyperbola.sketch','hyperbola','point','Atrodi kļūdu grafikā'],
  ['#prasme=hyperbola.asymptotes','hyperbola','point','Pārbīdi hiperbolu'],
  ['#prasme=hyperbola.intersections','hyperbola','point','Hiperbolas un taisnes krustpunkti'],
  ['#prasme=running.pace','hyperbola','pace','Pulkstenis rāda ātrumu. Kāds ir temps?'],
  ['#prasme=running.reserve','polynomial','reserve','Kurā kilometrā Matīss ir priekšā plānam?'],
  ['#prasme=running.climb','rational','climb','Kāds temps vajadzīgs pēc kāpuma?'],
  ['#prasme=running.week','linear','week','Saliec Matīsa treniņu nedēļu'],
  ['#prasme=running.hill','parabola','hill','Kur palika kāpuma metri?'],
  ['#prasme=quadratic.guess','parabola','roots','Uzmini formulu pēc grafika'],
  ['#prasme=quadratic.basket','parabola','roots','Iemet bumbu grozā'],
  ['#prasme=quadratic.symmetry','parabola','symmetry','Simetrijas ass un zīmju intervāli']
];

for (const width of [375,1200]) test('Choose a skill across families at '+width+' px', async t => {
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  const context = await browser.newContext({viewport:{width,height:812},hasTouch:width===375});
  context.setDefaultTimeout(5000);
  const page = await context.newPage();
  await page.goto(url.href);
  const menu = page.locator('#skill-picker'), summary = menu.locator(':scope > summary');
  const links = menu.getByRole('link');
  assert.equal(await summary.locator('.catalogue-label').textContent(),'Uzdevumu katalogs');
  assert.equal(await summary.evaluate(el=>el.querySelector('span').lastChild.textContent.trim()),'Ko vēlies trenēt?');
  assert.equal(await menu.evaluate(el=>el.open),false);
  async function expand() {
    if (width===375) await summary.tap();
    else { await summary.focus(); await page.keyboard.press('Enter'); }
  }
  async function verifyRoute(view, [fragment,family,type,title],mode="practice") {
    await view.waitForFunction(text=>document.activeElement?.firstChild.textContent.trim()===text,title);
    assert.equal(new URL(view.url()).hash,fragment+(mode==='answer-only'?'&rezims=atbilde':''));
    assert.equal(await view.locator('.family-picker button[value="'+family+'"]').getAttribute('aria-pressed'),'true');
    assert.equal(await view.locator('#show-'+mode).getAttribute('aria-pressed'),'true',fragment);
    const selector = view.locator(family==='polynomial' && type!=='reserve'?'#poly-type':'#practice-type');
    assert.equal(await selector.inputValue(),type);
    const skill = skills.find(item=>item.href===fragment);
    const level = view.locator('#'+skill.target+'-difficulty');
    assert.ok(await level.isVisible(),fragment);
    assert.equal(await level.innerText(),'Grūtības pakāpe '+expectedLevels[skill.id]+'/10');
    const heading = view.locator(':focus');
    assert.ok(await heading.isVisible());
    assert.ok(await heading.evaluate(el=>{const box=el.getBoundingClientRect();return box.top>=-1 && box.bottom<=innerHeight+1;}));
    assert.equal(await view.locator('#skill-picker').evaluate(el=>el.open),false);
  }
  async function choose(index) {
    await expand();
    const [fragment] = skillRoutes[index];
    const link = menu.locator('a[href="'+fragment+'"]');
    if (width===375) await link.tap();
    else { await link.focus(); await page.keyboard.press('Enter'); }
    await verifyRoute(page,skillRoutes[index]);
  }
  await expand();
  await menu.locator('#skill-more > summary').click();
  await menu.locator('#skill-group').selectOption('all');
  assert.deepEqual((await links.evaluateAll(items=>items.map(a=>a.getAttribute('href')))).sort(),
    [...skillRoutes.map(([href])=>href),...investigationLinks].sort());
  const familyNames = {linear:'Lineārā funkcija',parabola:'Parabola', hyperbola:'Hiperbola', polynomial:'Polinoms', rational:'Racionāla funkcija'};
  for (const [index,skill] of skills.entries()) {
    const name = expectedLevels[skill.id] + '/10 ' + familyNames[skill.family] + ' · ' + skill.name;
    const link = menu.getByRole('link',{name:'Grūtības pakāpe '+name,exact:true});
    assert.equal(await links.nth(index).innerText(),name);
    assert.equal(await link.getAttribute('href'),skill.href);
    assert.ok(await link.evaluate(el=>el.getBoundingClientRect().right<=innerWidth+1));
  }
  await summary.click();
  const exercise = page.locator('#poly-choice'), formula = page.locator('#poly-practice-formula');
  async function polynomialSet() {
    const slot = await exercise.inputValue(), examples = [];
    for (let i=0;i<4;i++) {
      await exercise.selectOption({index:i});
      examples.push([await formula.innerText(),await page.locator('label[for="poly-answer"]').innerText()]);
    }
    await exercise.selectOption(slot);
    return examples;
  }
  await choose(4);
  const original = await polynomialSet();
  assert.deepEqual(original[0],['f(x) = x³ − x','Cik ir f(−2)?']);
  await page.locator('#poly-answer').fill('−6');
  await page.locator('#poly-answer').press('Enter');
  assert.equal(await page.locator('#poly-feedback').innerText(),'Pareizi!');
  assert.equal(await page.locator('#set-progress').innerText(),'Atrisināti 1 no 4');
  const back = page.getByRole('button',{name:'Atpakaļ uz uzdevumu sarakstu',exact:true});
  if (width === 375) await back.tap();
  else await back.press('Enter');
  assert.ok(await menu.evaluate(el=>el.open));
  assert.ok(await summary.evaluate(el=>document.activeElement===el));
  assert.equal(await menu.locator('#skill-group').inputValue(),'all');
  assert.equal(await page.locator('#poly-answer').inputValue(),'−6');
  assert.equal(await page.locator('#poly-feedback').innerText(),'Pareizi!');
  assert.equal(await page.locator('#set-progress').innerText(),'Atrisināti 1 no 4');
  await summary.click();
  await choose(3);
  await choose(4);
  assert.deepEqual(await polynomialSet(),original);
  assert.equal(await exercise.evaluate(el=>el.selectedIndex),0);
  assert.equal(await page.locator('#poly-answer').inputValue(),'−6');
  assert.equal(await page.locator('#set-progress').innerText(),'Atrisināti 1 no 4');
  // A copied skill URL also follows a change in the local exercise selector.
  await page.locator('#poly-type').selectOption('construction');
  assert.equal(new URL(page.url()).hash,'#prasme=polynomial.construction');
  await choose(4);
  assert.equal(await page.locator('#set-progress').innerText(),'Atrisināti 1 no 4');
  for (const index of [0,9,1,3,2]) await choose(index);


  for (const route of skillRoutes) {
    const direct = await context.newPage();
    await direct.goto(new URL(route[0],url).href);
    await verifyRoute(direct,route);
    await direct.reload();
    await verifyRoute(direct,route);
    await direct.close();
  }

  // This is a previously copied teacher link. Its four equations are fixed by the seed.
  await openExerciseMenu(page);
  await page.locator('#show-practice').click();
  await choose(4);
  const shared = new URL('#prakse=saknes&grutiba=1&seed=4821',url);
  await page.goto(shared.href);
  const choice = page.locator('#practice-choice');
  await choice.waitFor({state:'visible'});
  for (const [i,expected] of ['2x² + 12x + 18','−x² + 3x','−x² − 4x − 3','x² + 2x + 2'].entries()) {
    await choice.selectOption({index:i});
    assert.equal(await page.locator('#practice-function').innerText(),'y = '+expected);
  }
  assert.equal(new URL(page.url()).hash,shared.hash);
  await choose(4);
  await page.goto(shared.href);
  await choice.waitFor({state:'visible'});
  assert.equal(await page.locator('#practice-function').innerText(),'y = x² + 2x + 2');

  // The exceptions are independent of the application's panel-based routing.
  const fullOnly = new Set(['#discriminant-practice','#vertex-practice','#prasme=quadratic.guess',
    '#prasme=quadratic.basket','#prasme=hyperbola.sketch','#prasme=hyperbola.asymptotes',
    '#prasme=hyperbola.intersections']);
  for (const start of ['answer-only','explorer']) {
    await t.test('All 25 catalogue destinations from '+start,async()=>{
      await page.goto(url.href);
      await page.click('#show-'+start);
      await expand();
      await menu.locator('#skill-more > summary').click();
      await menu.locator('#skill-group').selectOption('all');
      const short = start==='answer-only';
      assert.equal(await menu.locator('.guided-badge:visible').count(),short ? 7 : 0);
      assert.equal(await links.count(),29);
      for (const href of investigationLinks) {
        const link=menu.locator('a[href="'+href+'"]');
        assert.equal(await link.locator('.explore-badge').innerText(),'Izpēte');
        await link.click();
        assert.equal(new URL(page.url()).hash,href);
        assert.equal(await page.locator('#show-explorer').getAttribute('aria-pressed'),'true');
        assert.ok(await page.isVisible('#lines-graph'));
        assert.equal(await page.getAttribute('#linear-explorer','data-example'),activities.find(a=>a.href===href).scene);
        await page.click('#show-'+start);
        await openExerciseMenu(page);
        await expand();
      }
      for (const route of skillRoutes) {
        const [fragment] = route;
        const guided = short && fullOnly.has(fragment);
        const link = menu.locator('a[href="'+fragment+'"]');
        assert.equal((await link.innerText()).includes('→ Risini pats'),guided,fragment);
        assert.equal((await link.getAttribute('aria-label')).includes('«Risini pats»'),guided,fragment);
        if (width===375) await link.tap();
        else await link.press('Enter');
        await verifyRoute(page,route,short && !guided ? 'answer-only' : 'practice');
        if (short && !guided) {
          assert.equal(await page.locator('.skill-support:visible, #practice-view [data-guided]:visible:not(#practice-type)').count(),0,fragment);
        }
        if (await page.locator('dialog[open]').count()) await page.keyboard.press('Escape');
        await openExerciseMenu(page);
        await page.click('#show-'+start);
        await expand();
      }
    });
  }
});

test('Catalogue preserves an attempt, search and explorer settings',async t=>{
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  const page = await browser.newPage({viewport:{width:375,height:812},hasTouch:true});
  page.setDefaultTimeout(5000);
  await page.goto(new URL('#practice-title',url).href);
  const el = selector=>page.locator(selector);
  const summary = el('#skill-picker > summary');
  await el('#practice-notes').fill('x₁ = 1');
  await el('#practice-answer').fill('1; 2');
  await el('#practice-check').tap();
  const work = ()=>page.evaluate(()=>['practice-function','practice-answer','practice-notes','practice-feedback','practice-curve']
    .map(id=>{const e=document.getElementById(id);return e.value ?? e.getAttribute('d') ?? e.innerText;}));
  const before = await work();
  assert.equal(before[3],'Pareizi!');
  assert.ok(before[4]);
  await summary.tap();
  await el('#skill-search').fill('temps');
  await el('#skill-results a[href="#prasme=running.pace"]').tap();
  assert.equal(await el('#practice-type').inputValue(),'pace');
  await el('#practice-view .back-to-catalogue').tap();
  assert.ok(await summary.evaluate(node=>document.activeElement===node));
  assert.equal(await el('#skill-search').inputValue(),'temps');
  await el('#skill-search').fill('');
  await el('#skill-expand').tap();
  await el('#skill-results a[href="#practice-title"]').tap();
  assert.deepEqual(await work(),before);
  await openExerciseMenu(page);
  await el('#show-explorer').tap();
  await el('#a').fill('2');
  await el('#a').press('Tab');
  const graph = ()=>el('#graph').evaluate(svg=>svg.innerHTML);
  const original = await graph();
  await summary.tap();
  assert.equal(await el('#session-save').isVisible(),false);
  assert.match(await el('#save-title').innerText(),/atvērsies režīmā «Risini pats»/);
  assert.equal(await graph(),original);
  await summary.tap();
  assert.equal(await el('#a').inputValue(),'2');
  assert.equal(await graph(),original);
});

for (const width of [375,1200]) test('Follow the five rational skills at '+width+' px', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width,height:812}});
  page.setDefaultTimeout(5000);
  const el = selector => page.locator(selector);
  const routes = skillRoutes.filter(([,family]) => family === 'rational');
  const menu = el('#skill-picker');
  const next = type => el('[data-next-rational="'+type+'"]');
  async function arrived(index) {
    const [hash,,type,title] = routes[index];
    await page.waitForFunction(text => document.activeElement?.textContent === text,title);
    assert.equal(new URL(page.url()).hash,hash);
    assert.equal(await el('#practice-type').inputValue(),type);
  }
  async function follow(index) {
    const link = next(routes[index][2]);
    assert.match(await link.innerText(),/^Nākamā prasme — /);
    assert.equal(await link.getAttribute('href'),routes[index+1][0]);
    await link.click();
    await arrived(index+1);
  }
  await page.goto(new URL(routes[0][0],url).href);
  await arrived(0);
  // Inspect the same event turn, before a queued toggle could replace the wrong group.
  const immediate = await menu.evaluate(picker => {
    picker.querySelector(':scope > summary').click();
    return [...picker.querySelectorAll('#skill-results details[open] a')].map(a=>a.hash);
  });
  assert.deepEqual(immediate,routes.map(([hash])=>hash));
  const links = menu.getByRole('link',{name:/^Grūtības pakāpe \d+\/10 Racionāla funkcija · /});
  assert.deepEqual(await links.evaluateAll(items => items.map(a => a.hash)),routes.map(([hash]) => hash));
  await menu.locator(':scope > summary').click();
  assert.ok(await next('powers').isHidden());
  const cells = el('#power-table input');
  for (const [i,value] of ['2','2','−1','1'].entries()) await cells.nth(i).fill(value);
  await el('#practice-check').click();
  await follow(0);

  const roots = el('#practice-answer'), excluded = el('#excluded-answer');
  const grade = el('#practice-feedback'), progress = el('#set-progress');
  assert.equal(await el('#domain-equation').innerText(),'y = x − 4/x');
  await roots.fill('−2; 2');
  await excluded.fill('2');
  await el('#practice-check').click();
  assert.match(await grade.innerText(),/Saknes ir pareizas. Pārbaudi izslēgto x vērtību/);
  assert.ok(await next('domain').isHidden());
  assert.equal(await progress.innerText(),'Atrisināti 0 no 4');
  await excluded.fill('0');
  await el('#practice-check').click();
  async function verifySavedRoots() {
    assert.equal(await roots.inputValue(),'−2; 2');
    assert.equal(await excluded.inputValue(),'0');
    assert.equal(await grade.innerText(),'Pareizi!');
    assert.equal(await progress.innerText(),'Atrisināti 1 no 4');
  }
  await verifySavedRoots();
  await follow(1);
  await menu.locator(':scope > summary').click();
  await menu.locator('a[href="'+routes[1][0]+'"]').click();
  await arrived(1);
  await verifySavedRoots();
  await page.reload();
  await arrived(1);
  await verifySavedRoots();
  await el('#practice-check').click();
  await verifySavedRoots();
  await follow(1);

  for (const [i,input,answer] of [[2,'trip-size','20'],[3,'tile-side','0,5'],[4,'printer-hours','12']]) {
    const type = routes[i][2];
    const action = i===4 ? el('#return-to-skills') : next(type);
    assert.ok(await action.isHidden());
    await el('#'+input).fill(answer);
    await el('#'+input).press('Enter');
    assert.ok(await action.isVisible());
    assert.ok(await el('#'+type+'-result figure svg').isVisible());
    assert.ok(await el('#'+type+'-limit').isVisible());
    if (i<4) await follow(i);
  }
  await el('#return-to-skills').click();
  assert.ok(await menu.evaluate(details => details.open));
  assert.ok(await menu.locator(':scope > summary').evaluate(el=>document.activeElement===el));
  await menu.locator(':scope > summary').click();
  await openExerciseMenu(page);
  await el('#practice-type').selectOption('domain');
  assert.equal(new URL(page.url()).hash,routes[1][0]);
  await page.reload();
  await arrived(1);
  await verifySavedRoots();
});

for (const width of [375,1200]) test('Follow the five polynomial skills at '+width+' px', async t => {
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  const page = await browser.newPage({viewport:{width,height:812},hasTouch:width===375});
  page.setDefaultTimeout(5000);
  const el = selector => page.locator(selector);
  const type = el('#poly-type'), formula = el('#poly-practice-formula');
  const feedback = el('#poly-feedback'), progress = el('#set-progress');
  const next = el('#poly-next-skill'), menu = el('#skill-picker');
  const check = el('#poly-value-form button[type=submit]');
  const names = ['value','roots','multiplicity','behavior','construction'];
  const href = kind => '#prasme=polynomial.'+kind;

  async function arrived(kind) {
    await page.waitForFunction(()=>document.activeElement?.id==='poly-practice-title');
    assert.equal(new URL(page.url()).hash,href(kind));
    assert.equal(await type.inputValue(),kind);
  }
  async function follow(kind) {
    assert.equal(await feedback.innerText(),'Pareizi!');
    assert.equal(await next.getAttribute('href'),href(kind));
    const label = skills.find(skill=>skill.href===href(kind)).name;
    assert.equal(await next.innerText(),'Nākamā prasme — '+label);
    await next.click();
    await arrived(kind);
  }
  async function choose(kind) {
    await menu.locator(':scope > summary').click();
    await menu.locator('a[href="'+href(kind)+'"]').click();
    await arrived(kind);
  }
  // Start with the value link that learners could copy before this sequence existed.
  await page.goto(new URL(href('value'),url).href);
  await arrived('value');
  assert.deepEqual(await menu.locator('a[href^="#prasme=polynomial."]').evaluateAll(
    links=>links.map(a=>a.hash)),names.map(href));
  assert.equal(await formula.innerText(),'f(x) = x³ − x');
  const value = el('#poly-answer');
  await value.fill('10'); await check.click();
  const hint = await feedback.innerText();
  assert.match(hint,/Nepareizi\..*\nIevieto −2 abās x vietās/);
  assert.ok(await next.isHidden());
  await choose('roots'); await choose('value'); await page.reload(); await arrived('value');
  assert.equal(await value.inputValue(),'10');
  assert.equal(await feedback.innerText(),hint);
  assert.equal(await progress.innerText(),'Atrisināti 0 no 4');
  await value.fill('−6'); await check.click();
  await follow('roots');
  assert.equal(await formula.innerText(),'f(x) = x³ − x');
  const roots = el('#poly-root-choices');
  for (const root of ['−1','0','1']) await roots.getByLabel(root,{exact:true}).check();
  await check.click(); await follow('multiplicity');
  const choices = el('#poly-multiplicities select');
  for (const [i,v] of ['1','2','touch','1','3','cross'].entries()) await choices.nth(i).selectOption(v);
  await check.click(); await follow('behavior');
  const groups = el('#poly-predictions fieldset');
  assert.deepEqual(await groups.locator('legend').allTextContents(),['Pie saknes x = −2','Pie saknes x = 1']);
  await groups.nth(0).getByLabel('Šķērso asi').check();
  await groups.nth(1).getByLabel('Pieskaras asij un paliek tajā pašā pusē').check();
  await check.click(); await follow('construction');
  await el('#poly-simple-factor').selectOption('(x + 2)');
  await el('#poly-double-factor').selectOption('(x − 1)²');
  await el('#poly-scale').fill('−2'); await check.click();
  assert.equal(await feedback.innerText(),'Pareizi!');
  assert.equal(await formula.innerText(),'f(x) = −2(x + 2)(x − 1)²');
  assert.ok(await next.isHidden());
  await choose('value'); await page.reload(); await arrived('value');
  assert.equal(await value.inputValue(),'−6');
  assert.equal(await feedback.innerText(),'Pareizi!');
  assert.equal(await progress.innerText(),'Atrisināti 1 no 4');
  await follow('roots'); await page.reload(); await arrived('roots');
  assert.deepEqual(await roots.locator('input:checked').evaluateAll(nodes=>nodes.map(n=>n.value)),['−1','0','1']);
  assert.equal(await feedback.innerText(),'Pareizi!');
  assert.equal(await progress.innerText(),'Atrisināti 1 no 4');
});

for (const width of [375,1200]) test('Follow the four hyperbola skills at '+width+' px', async t => {
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  const page = await browser.newPage({viewport:{width,height:812},hasTouch:width===375});
  page.setDefaultTimeout(5000);
  const el = selector => page.locator(selector);
  const menu = el('#skill-picker');
  const keys = ['coefficient','sketch','asymptotes','intersections'];
  const href = key => '#prasme=hyperbola.'+key;
  const next = exercise => el('[data-next-hyperbola="'+exercise+'"]');
  const headings = ['#practice-title','#sketch-title','#shift-title','#intersection-card > summary'];
  async function arrived(index) {
    await page.waitForFunction(selector=>document.activeElement?.matches(selector),headings[index]);
    assert.equal(new URL(page.url()).hash,href(keys[index]));
    assert.equal(await el('.family-picker button[value="hyperbola"]').getAttribute('aria-pressed'),'true');
    assert.equal(await el('#show-practice').getAttribute('aria-pressed'),'true');
  }
  async function choose(index) {
    await menu.locator(':scope > summary').click();
    await menu.locator('#skill-expand').click();
    await menu.locator('a[href="'+href(keys[index])+'"]').click();
    await arrived(index);
  }
  async function follow(exercise,index) {
    const link = next(exercise);
    assert.equal(await link.getAttribute('href'),href(keys[index]));
    const label = skills.find(skill=>skill.href===href(keys[index])).name;
    assert.equal(await link.innerText(),'Nākamā prasme — '+label);
    await link.click();
    await arrived(index);
  }
  await page.goto(url.href);
  assert.deepEqual(await menu.locator('a[href^="#prasme=hyperbola."]').evaluateAll(
    links=>links.map(a=>a.hash)),keys.map(href));
  await choose(0);
  assert.match(await el('#practice-scale').innerText(),/\(2; −3\)/);
  await el('#practice-answer').fill('−6');
  await el('#practice-check').click();
  assert.equal(await el('#practice-feedback').innerText(),'Pareizi!');
  assert.ok(await next('point').isHidden());
  const quadrants = el('#quadrant-pair'), quadrantCheck = el('#quadrant-question button');
  await quadrants.selectOption('I un III'); await quadrantCheck.click();
  assert.ok(await next('point').isHidden());
  await quadrants.selectOption('II un IV'); await quadrantCheck.click();
  assert.equal(await el('#quadrant-feedback').innerText(),'Pareizi!');
  assert.equal(await el('#set-progress').innerText(),'Atrisināti 1 no 4');
  await follow('point',1);

  const sketches = el('.sketch-pair label');
  const joined = sketches.filter({has:el('svg > g:last-child line')});
  assert.equal(await joined.count(),1);
  // Identify the correct drawing from its actual paths before repairing the other one.
  const wrongLetter = await joined.locator('input').inputValue();
  const correctLetter = wrongLetter==='A'?'B':'A';
  await el('#sketch-form input[value="'+correctLetter+'"]').check();
  await el('#sketch-form input[value="division"]').check();
  await el('#sketch-form button').click();
  assert.equal(await el('#sketch-feedback').innerText(),'Pareizi!');
  assert.ok(await next('sketch').isHidden());
  await el('#sketch-fix').selectOption('point'); await el('#sketch-repair button').click();
  assert.ok(await next('sketch').isHidden());
  await el('#sketch-fix').selectOption('remove'); await el('#sketch-repair button').click();
  assert.equal(await joined.count(),0);
  const branches = sketches.filter({has:el('input[value="'+wrongLetter+'"]')}).locator('svg > g:last-child path');
  assert.equal(await branches.count(),2);
  assert.ok(await branches.evaluateAll(([left,right])=>left.getBBox().x+left.getBBox().width<right.getBBox().x));
  await follow('sketch',2);

  assert.equal(await el('#shift-example option:checked').innerText(),'y = 2/(x − 1) + 3');
  await el('#shift-x').fill('1'); await el('#shift-y').fill('2');
  await el('#shift-form button').click();
  assert.ok(await next('shift').isHidden());
  await el('#shift-y').fill('3'); await el('#shift-form button').click();
  assert.equal(await el('#shift-verdict').innerText(),'Pareizi!');
  assert.deepEqual(await el('#shift-guides text').allTextContents(),['x = 1','y = 3']);
  await follow('shift',3);
  assert.equal(await el('dialog[open]').count(),0);
  assert.equal(await el('#intersection-equations').innerText(),'y = 4/x un y = −x + 5');
  await el('#intersection-guess').selectOption('2'); await el('#intersection-question button[type="submit"]').click();
  assert.match(await el('#intersection-result').innerText(),/^Pareizi!.*\(1; 4\).*\(4; 1\)/);
  assert.deepEqual(await el('#intersection-points text').allTextContents(),['(1; 4)','(4; 1)']);
  for (const [index,dialog] of [[1,'sketch'],[2,'shift']]) {
    await choose(index);
    await el('#'+dialog+'-lesson form[method="dialog"] button').click();
    await arrived(0);
  }
  await page.reload(); await arrived(0);
  assert.equal(await el('#practice-answer').inputValue(),'−6');
  assert.equal(await quadrants.inputValue(),'II un IV');
  assert.equal(await el('#quadrant-feedback').innerText(),'Pareizi!');
  assert.equal(await el('#set-progress').innerText(),'Atrisināti 1 no 4');
});

// Check the actual panels, including the three skills that share the roots view.
test('Study guides, review links and return to unfinished work',async t=>{
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  for (const width of [375,1200,320]) for (const colorScheme of ['light','dark']) {
    await t.test(width+' '+colorScheme,async t=>{
      const page = await browser.newPage({viewport:{width,height:900},colorScheme,hasTouch:true,reducedMotion:'reduce'});
      t.after(()=>page.close());
      page.setDefaultTimeout(5000);
      const errors = [];
      page.on('pageerror',err=>errors.push(err.message));
      const el = s=>page.locator(s);
      const guide = id=>el('.skill-support[data-skill="'+id+'"]');
      const find = id=>skills.find(s=>s.id===id);
      async function activate(control) {
        if (width<500) await control.tap();
        else { await control.focus(); await page.keyboard.press('Enter'); }
      }
      async function arrived(id) {
        const {target,href} = find(id);
        await page.waitForFunction(([target,href])=>{
          const node = document.getElementById(target);
          return location.hash===href && document.activeElement===(node.querySelector('summary')||node);
        },[target,href]);
        assert.ok(await guide(id).isVisible(),id);
      }
      async function visit(id) {
        await page.goto(new URL(find(id).href,url).href);
        await arrived(id);
      }
      async function open(id) {
        const box = guide(id), details = box.locator('details');
        assert.equal(await details.evaluate(e=>e.open),false,id);
        await activate(box.locator('summary'));
        assert.ok(await details.evaluate(e=>e.open),id);
        assert.ok(await box.getByText(find(id).note,{exact:true}).isVisible(),id);
        return box;
      }
      async function follow(box,id) {
        await activate(box.locator('a[href="'+find(id).href+'"]'));
        await arrived(id);
      }
      await page.goto(url.href);
      for (const skill of skills) {
        await visit(skill.id);
        const box = await open(skill.id);
        const edges = [...skill.before,skill.next,skill.related].filter(Boolean);
        assert.equal(await box.locator('.skill-name').count(),edges.length);
        for (const edge of edges) {
          const target = find(edge.id);
          const title = (await el('.family-picker button[value="'+target.family+'"]').innerText()).trim();
          const item = box.locator('.skill-name').filter({hasText:target.name});
          assert.equal(await item.innerText(),title+' · '+target.name+' '+target.difficulty+'/10');
          assert.equal(await item.getAttribute('href'),skill.afterSuccess && skill.next===edge ? null : target.href);
          assert.ok(await box.getByText(edge.why,{exact:true}).isVisible());
        }
        if (!skill.before.length) assert.ok(await box.getByText('Vari sākt šeit').isVisible());
        if (width!==1200) {
          const css = await page.addStyleTag({content:'html {font-size:21px!important}'});
          assert.deepEqual(await box.evaluate(e=>{
            const root = document.documentElement, container = e.closest('dialog') || root;
            return [root.scrollWidth-innerWidth,container.scrollWidth-container.clientWidth,e.scrollWidth-e.clientWidth];
          }),[0,0,0],skill.id);
          await css.evaluate(e=>e.remove());
        }
        await activate(box.locator('summary'));
        if (width===1200) assert.ok(await box.locator('summary').evaluate(s=>s===document.activeElement));
      }
      if (width===320) { assert.deepEqual(errors,[]); return; }

      // Navigate outside the active search and filter without altering either.
      await visit('polynomial.multiplicity');
      const field = el('#poly-multiplicities select').first();
      await field.selectOption({index:1});
      const draft = await field.inputValue();
      const picker = el('#skill-picker'), toggle = picker.locator(':scope > summary');
      await activate(toggle);
      await el('#skill-search').fill('daudzkārtību');
      await el('#skill-more > summary').click();
      await el('[data-filter=family] summary').click();
      await el('[data-filter=family] input[value="Polinoms"]').check();
      await el('#skill-sort').selectOption('name');
      await el('#skill-group').selectOption('difficulty');
      await el('#skill-collapse').click();
      const filters = ()=>picker.evaluate(e=>Array.from(e.querySelectorAll('input,select,details'),
        n=>[n.id,n.value,n.checked,n.open]));
      const initial = await filters();
      assert.equal(await picker.locator('a[href="#prasme=polynomial.roots"]').count(),0);
      await activate(toggle);
      await follow(await open('polynomial.multiplicity'),'polynomial.roots');
      await activate(guide('polynomial.roots').locator('.skill-resume'));
      await arrived('polynomial.multiplicity');
      assert.equal(await field.inputValue(),draft);
      assert.deepEqual(await filters(),initial);
      await activate(toggle);
      await el('#clear-skill-range').click();
      await el('#skill-group').selectOption('all');
      // Clicking an already active route must refocus the same heading.
      await activate(picker.locator('a[href="#prasme=polynomial.multiplicity"]'));
      await arrived('polynomial.multiplicity');
      assert.equal(await field.inputValue(),draft);

      await visit('polynomial.value');
      const answer = el('#poly-answer'), feedback = el('#poly-feedback'), progress = el('#set-progress');
      const formula = el('#poly-practice-formula');
      assert.equal(await formula.innerText(),'f(x) = x³ − x');
      for (const graded of [false,true]) {
        await answer.fill(graded?'−6':'−');
        if (graded) await answer.press('Enter');
        const status = await feedback.innerText();
        const slot = await el('#poly-choice').inputValue();
        if (graded) {
          assert.equal(status,'Pareizi!');
          await activate(el('#poly-next-skill'));
        } else {
          assert.ok(await el('#poly-next-skill').isHidden());
          assert.doesNotMatch(status,/Pareizi!|Nepareizi/);
          await activate(toggle);
          await activate(picker.locator('a[href="#prasme=polynomial.roots"]'));
        }
        await arrived('polynomial.roots');
        await page.goBack();
        await arrived('polynomial.value');
        assert.equal(await el('#poly-choice').inputValue(),slot);
        assert.equal(await formula.innerText(),'f(x) = x³ − x');
        assert.equal(await answer.inputValue(),graded?'−6':'−');
        assert.equal(await feedback.innerText(),status);
        assert.equal(await progress.innerText(),'Atrisināti '+Number(graded)+' no 4');
      }
      await visit('polynomial.roots');
      await follow(await open('polynomial.roots'),'rational.roots-and-domain');
      assert.equal(await el('#domain-equation').innerText(),'y = x − 4/x');
      await el('#practice-answer').fill('−2; 2');
      await el('#excluded-answer').fill('2');
      await activate(el('#practice-check'));
      const grade = el('#practice-feedback');
      await open('rational.roots-and-domain');
      assert.ok(await grade.isVisible());
      assert.match(await grade.innerText(),/Saknes ir pareizas. Pārbaudi izslēgto x vērtību/);
      await el('#excluded-answer').fill('0');
      await activate(el('#practice-check'));
      assert.equal(await grade.innerText(),'Pareizi!');

      await visit('quadratic.guess');
      await el('#guess-formula').fill('x² + 3');
      await follow(await open('quadratic.guess'),'quadratic.vertex');
      // Reproduce a delayed close between the history update and hashchange.
      await page.evaluate(()=>window.addEventListener('popstate',()=>{
        document.getElementById('guess-lesson').dispatchEvent(new Event('close'));
      },{once:true}));
      await page.goBack();
      await arrived('quadratic.guess');
      assert.equal(await el('#guess-formula').inputValue(),'x² + 3');
      await page.keyboard.press('Escape');
      // A second review must not break the first return path.
      await visit('hyperbola.asymptotes');
      await follow(await open('hyperbola.asymptotes'),'hyperbola.sketch');
      await follow(await open('hyperbola.sketch'),'hyperbola.coefficient');
      for (const id of ['hyperbola.sketch','hyperbola.asymptotes']) {
        await activate(el('.skill-resume:visible'));
        await arrived(id);
      }
      await page.keyboard.press('Escape');
      for (const [source,target] of [['running.pace','running.climb'],['running.week','running.reserve']]) {
        await visit(source);
        await follow(await open(source),target);
        await page.goBack();
        await arrived(source);
      }
      await page.goto(new URL('#prakse=saknes&grutiba=1&seed=0',url).href);
      await el('#practice-notes').fill('D = 1');
      await follow(await open('quadratic.read-roots'),'polynomial.roots');
      await page.goBack();
      await page.waitForFunction(()=>document.activeElement.id==='practice-title');
      assert.equal(new URL(page.url()).hash,'#prakse=saknes&grutiba=1&seed=0');
      assert.equal(await el('#practice-notes').inputValue(),'D = 1');
      await openExerciseMenu(page);
      await el('#show-answer-only').click();
      assert.equal(await el('.skill-support:visible').count(),0);
      assert.deepEqual(errors,[]);
    });
  }
});

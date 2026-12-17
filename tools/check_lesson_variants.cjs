const {openExerciseMenu} = require('./exercise_menu.cjs');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const url = pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?analytics=off';

// Screen coordinates include the viewport transform and any CSS resizing.
async function measure(page,id,i,j,axis) {
  return page.locator('#'+id+'-points').evaluate((points,{i,j,axis})=>{
    const svg = points.ownerSVGElement, bounds = svg.getBoundingClientRect();
    const dots = [...points.querySelectorAll('circle')];
    const center = dot=>new DOMPoint(dot.cx.baseVal.value,dot.cy.baseVal.value).matrixTransform(dot.getScreenCTM());
    const boxes = [...svg.querySelectorAll('text')].filter(el=>el.getBoundingClientRect().width>0)
      .map(el=>({label:el.textContent,box:el.getBoundingClientRect()}));
    const collisions = [];
    for (const [k,{label,box}] of boxes.entries()) {
      if (box.left<bounds.left-1 || box.right>bounds.right+1 || box.top<bounds.top-1 || box.bottom>bounds.bottom+1) collisions.push(label+' outside');
      for (const other of boxes.slice(0,k)) {
        const b = other.box;
        if (Math.min(box.right,b.right)-Math.max(box.left,b.left)>1 && Math.min(box.bottom,b.bottom)-Math.max(box.top,b.top)>1)
          collisions.push([label,other.label]);
      }
    }
    const ticks = [...svg.querySelectorAll('[data-axis="'+axis+'"]')].map(el=>Number(el.dataset.value));
    return {gap:Math.abs(center(dots[i])[axis]-center(dots[j])[axis]),ticks,collisions,
      titles:boxes.map(({label})=>label).filter(v=>/^[xy] ·/.test(v)),overflow:document.documentElement.scrollWidth>innerWidth};
  },{i,j,axis});
}

test('Applied graphs, keyboard, touch and lesson controls',async t=>{
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  for (const width of [375,1200,1280]) for (const colorScheme of ['light','dark']) await t.test(width+' '+colorScheme,async t=>{
    const page = await browser.newPage({viewport:{width,height:900},hasTouch:true,colorScheme,reducedMotion:'reduce'});
    page.on('dialog',dialog=>{
      if (dialog.type()==='confirm' && dialog.message().startsWith('Šajā skatā')) return dialog.accept();
      return dialog.dismiss();
    });
    t.after(()=>page.close());
    page.setDefaultTimeout(5000);
    // Keep each viewport's actions separate, including when another test
    // file imports this suite. Save a trace only for a failing case.
    const tracing = page.context().tracing;
    const steps = [];
    await tracing.start();
    try {
      await checkGraphs(t,page,width,colorScheme,step=>steps.push(step));
    } catch (error) {
      const details = [t.name,...steps.map((s,i)=>(i+1)+'. '+s),error.stack || String(error)].join('\n');
      console.error(details);
      try {
        const dir = fs.mkdtempSync(path.join(process.env.GRAPH_LOG_DIR || os.tmpdir(),'graphs-'+width+'-'+colorScheme+'-'));
        console.error('Graph failure evidence:',dir);
        fs.writeFileSync(path.join(dir,'failure.log'),details+'\n',{mode:0o600});
        await tracing.stop({path:path.join(dir,'trace.zip')});
      } catch (saveError) {
        console.error('Could not save all graph diagnostics',saveError);
      }
      throw error;
    }
    await tracing.stop();
  });

  async function checkGraphs(t,page,width,colorScheme,step) {
    const errors = [];
    page.on('pageerror',err=>errors.push(err.message));
    page.on('request',req=>{if (/^https?:/.test(req.url())) errors.push(req.url());});
    const l = selector=>page.locator(selector);
    const capture = async (target,name)=>{
      if (process.env.LESSON_CAPTURES) await target.screenshot({path:path.join(process.env.LESSON_CAPTURES,name+'-'+width+'-'+colorScheme+'.png')});
    };
    // Read the actual task data before interacting, so it survives a reload
    // or a timeout. The starter has no variantV1 and uses the default row.
    const tileVariant = async () => step('tile '+JSON.stringify(await page.evaluate(()=>storyData(activeWork()))));
    step('Open #prasme=rational.tile');
    await page.goto(url+'#prasme=rational.tile');
    await tileVariant();
    assert.equal(await l('html').getAttribute('data-motion'),'off');
    assert.equal(await l('html').getAttribute('data-theme'),colorScheme);
    const input = l('#tile-side');
    step('Submit 0,25 and check the area hint');
    await input.fill('0,25');
    await input.press('Enter');
    assert.match(await l('#tile-feedback').innerText(),/laukumu/);
    const snapshot = ()=>page.evaluate(()=>[activeWork().answer,activeWork().status,setProgress.textContent,JSON.stringify(activeWork().variantV1)]);
    const before = await snapshot();
    const help = l('#tile-help summary').first();
    step('Tap help and close with Enter');
    await help.tap();
    await help.press('Enter');
    assert.deepEqual(await snapshot(),before);
    await capture(l('#tile-practice'),'correction');
    step('Submit 0.5 and measure the tile graph');
    await input.fill('0.5');
    await input.press('Enter');
    const tile = await measure(page,'tile',3,9,'x');
    t.diagnostic('Tile '+JSON.stringify(tile));
    assert.ok(tile.gap>=30 && tile.titles.length===2 && !tile.overflow);
    assert.deepEqual(tile.collisions,[]);
    const solved = await snapshot();
    step('Tap the 6 × 6 point');
    await l('#tile-points circle').nth(3).tap();
    assert.equal(await l('#tile-plan span').count(),36);
    step('Select the 12 × 12 point with Enter');
    await l('#tile-points circle').nth(9).press('Enter');
    assert.equal(await l('#tile-plan span').count(),144);
    assert.deepEqual(await snapshot(),solved);
    await capture(l('#tile-result figure'),'tile');
    step('Request another tile exercise');
    await l('#tile-new').click();
    await tileVariant();
    assert.equal(await input.inputValue(),'');
    const row = await snapshot();
    assert.notEqual(row[3],solved[3]);
    step('Reload the exercise');
    await page.reload();
    await tileVariant();
    assert.deepEqual(await snapshot(),row);
    step('Click Mēģināt vēlreiz');
    await l('#tile-practice').getByText('Mēģināt vēlreiz',{exact:true}).click();
    assert.deepEqual(await snapshot(),row);

    step('Open the hyperbola train example');
    await openExerciseMenu(page);
    await l('.family-picker [value=hyperbola]').click();
    await l('#show-explorer').click();
    const card = l('#bucket-card');
    await card.locator(':scope > summary').click();
    await card.locator('.example-source').selectOption('library');
    await card.locator('[value=train]').check();
    const predict = async (card,value)=>{
      // The model includes the exercise ID and the displayed question.
      step('Predict '+value+' for '+await card.locator('.life-variant').getAttribute('data-model'));
      const field = card.locator('.life-variant input');
      await field.fill(value);
      await field.press('Enter');
      return card.locator('.life-variant [role=status]').innerText();
    };
    assert.match(await predict(card,'60'),/Nepareizi/);
    assert.equal(await predict(card,'80'),'Pareizi!');
    step('Open and measure the train graph');
    await l('#bucket-toggle').click();
    const trip = await measure(page,'bucket',0,1,'y');
    t.diagnostic('Drive '+JSON.stringify(trip));
    assert.ok(trip.gap>=12 && trip.titles.length===2 && !trip.overflow);
    assert.deepEqual(trip.collisions,[]);
    assert.deepEqual(trip.ticks,[0,0.5,1,1.5,2,2.5,3,3.5,4]);
    await capture(card.locator('figure'),'drive');
    step('Hide the train labels');
    await l('#train-labels input').uncheck();
    assert.equal(await l('#bucket-points text:visible').count(),0);
    assert.equal((await measure(page,'bucket',0,1,'y')).titles.length,2);
    step('Request another train exercise');
    await card.getByText('Jauns uzdevums',{exact:true}).click();
    assert.equal(await predict(card,'75'),'Pareizi!');
    await l('#bucket-toggle').click();
    assert.equal(await l('#bucket-title').textContent(),'150 km brauciens');

    step('Open the polynomial examples');
    await l('.family-picker [value=polynomial]').click();
    const cube = l('#cube-card');
    await cube.locator(':scope > summary').click();
    await cube.locator('.example-source').selectOption('library');
    for (const [id,y] of [['box','64'],['vessels','73']]) {
      step('Select '+id);
      await cube.locator('.example-choice').selectOption(id);
      assert.match(await predict(cube,'0'),/Nepareizi/);
      assert.equal(await predict(cube,y),'Pareizi!');
      step('Open the graph and select its last point with Enter');
      await cube.getByText('Parādīt piemēru grafikā',{exact:true}).click();
      await l('#cube-points circle').last().press('Enter');
      assert.ok((await l('#capacity-model').innerText()).includes(y+' L'));
      assert.equal(await l('#capacity-model .layer span').count(),id==='box'?16:0);
      assert.deepEqual((await measure(page,'cube',0,1,'x')).collisions,[]);
      if (id==='vessels') for (const [option,litres] of [['2,1',34],['1,1',31],['2,2',35]]) {
        step('Compare vessels '+option);
        await l('#vessel-comparison select').selectOption(option);
        assert.ok((await l('#capacity-model').innerText()).includes('= '+litres+' L'));
      }
      step('Request another '+id+' exercise');
      await cube.getByText('Jauns uzdevums',{exact:true}).click();
      assert.equal(await predict(cube,id==='box'?'27':'34'),'Pareizi!');
    }
    assert.deepEqual(errors,[]);
  }
});

test('Exact formulas, a reflected pair, shifted roots and an asymmetric hill',async t=>{
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  const page = await browser.newPage({viewport:{width:375,height:900},hasTouch:true,reducedMotion:'reduce'});
  page.on('dialog',dialog=>{
    if (dialog.type()==='confirm' && dialog.message().startsWith('Šajā skatā')) return dialog.accept();
    return dialog.dismiss();
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    let seed = 20261213;
    Math.random = ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
  });
  const l = s=>page.locator(s);
  await page.goto(url);
  await l('.family-picker [value=parabola]').click();
  await l('#show-practice').click();
  await l('#practice-type').selectOption('symmetry');
  const start = row=>page.evaluate(row=>startExercise(row),row);
  await start(['symmetry',1,1,-6]);
  const check = async (x,signs)=>{
    await l('#practice-answer').fill(x);
    for (const [i,s] of signs.entries()) await l('#sign-intervals select').nth(i).selectOption(s);
    await l('#practice-check').click();
    return l('#practice-feedback').innerText();
  };
  assert.match(await check('−0,5',['+','+','+']),/Nepareizi/);
  assert.equal(await l('#sign-strip text').filter({hasText:'!'}).count(),1);
  assert.equal(await check('-0.5',['+','−','+']),'Pareizi!');
  await l('#compare-sign').click();
  assert.equal(await check('−0,5',['−','+','−']),'Pareizi!');

  await l('#practice-type').selectOption('guess');
  const submit = async formula=>{
    await l('#guess-formula').fill(formula);
    await l('#guess-formula').press('Enter');
    return l('#guess-result').innerText();
  };
  const guessField = l('#guess-formula'), compare = l('#guess-compare');
  const edit = async formula=>{
    await guessField.fill(formula);
    assert.ok(await guessField.evaluate(el=>document.activeElement===el));
    assert.equal(await l('#guess-result').innerText(),'Atbilde mainīta. Pārbaudi vēlreiz.');
    assert.equal(await compare.locator('line,rect,[stroke-dasharray]').count(),0);
  };
  assert.equal(await submit('(x−2)²−1'),'Pareizi!');
  await edit('x²');
  assert.match(await submit('x²'),/Nepareizi/);
  await edit('x²−4x+3');
  assert.equal(await submit('x²−4x+3'),'Pareizi!');
  const fresh = await submit('x²−2x−1'), drawing = await compare.innerHTML();
  assert.match(await submit('2x²−2x−1'),/Nepareizi/);
  await edit('x²−2x−1');
  assert.equal(await compare.locator('path').count(),1);
  assert.equal(await submit('x²−2x−1'),fresh);
  assert.equal(await compare.innerHTML(),drawing);
  await edit('(x−2');
  assert.equal(await compare.locator('path').count(),0);
  await l('#guess-level').selectOption({index:1});
  assert.equal(await submit('2(x−2)²−1'),'Pareizi!');
  await guessField.press('Backspace');
  assert.equal(await l('#guess-result').innerText(),'Atbilde mainīta. Pārbaudi vēlreiz.');
  await l('#guess-level').selectOption({index:0});
  assert.doesNotMatch(await submit('(x−2'),/Nepareizi|Pareizi!/);
  assert.match(await submit('x²−4x+4'),/uz augšu.*x = 2.*0.*−1/);
  assert.equal(await l('#guess-compare path[stroke-dasharray]').count(),1);
  for (const spelling of ['(x−2)²−1','(x-2)^2-1','x²−4x+3']) assert.equal(await submit(spelling),'Pareizi!');
  assert.match(await submit('x²−4x+3.0000000000000001'),/Nepareizi/);
  for (const level of [0,1]) {
    await l('#guess-level').selectOption({index:level});
    const result = await page.evaluate(level=>{
      const history = [], seen = new Set();
      for (let i=0;i<100;i++) {
        const points = [...document.querySelectorAll('#guess-points text')].map(t=>t.textContent.match(/−?\d+/g).map(s=>Number(s.replace('−','-'))));
        const [[h,k],[x,y]] = points;
        const a = (y-k)/(x-h)**2;
        const id = [a,h,k].join(',');
        const help = document.getElementById('guess-help');
        const solution = help.querySelector('[data-solution]').textContent;
        const n = v => String(v).replace('-','−');
        if (x===h || !solution.includes('h = '+n(h)+' un k = '+n(k)) ||
            !solution.includes('÷ '+(x-h)**2+' = '+n(a)+'.') ||
            !solution.includes('f('+n(x)+') = '+n(a))) throw Error('Wrong worked values for '+id);
        const discussion = help.lastElementChild.textContent;
        if (discussion.includes('x²') || discussion.includes('(x')) throw Error('Discussion discloses a formula');
        // The separate example has vertex (3,0) and passes through (4,2).
        const other = help.firstElementChild.querySelectorAll('details')[1].textContent;
        if (!other.includes('(3; 0)') || !other.includes('(4; 2)') ||
            [a,-2*a*h,a*h*h+k].join(',')==='2,-12,18') throw Error('Example collision '+id);
        if (history.slice(-10).includes(id) || Math.abs(a)!==level+1) throw Error(id);
        history.push(id);
        seen.add(id);
        document.getElementById('guess-formula').value = (a<0?'-':'')+Math.abs(a)+'(x'+(h>0?'-':'+')+Math.abs(h)+')^2'+(k<0?'':'+')+k;
        document.getElementById('guess-form').requestSubmit();
        if (document.getElementById('guess-result').textContent!=='Pareizi!') throw Error(id);
        document.getElementById('guess-next').click();
      }
      return seen.size;
    },level);
    assert.equal(result,23);
    t.diagnostic('Level '+(level+1)+' distinct graphs '+result);
  }
  await page.keyboard.press('Escape');
  await page.goto(url+'#prasme=rational.roots-and-domain');
  const openDomainSteps = async row=>{
    await start(row);
    await l('#practice-solution > summary').click();
    await l('#practice-key strong').first().waitFor();
    const steps = await l('#practice-key').innerText();
    // Unicode letters matter here: the u in "sakņu" belongs to a Latvian word.
    const text = steps+' '+await l('#slant-controls').textContent()+' '+await l('[data-reference=domain]').textContent();
    assert.doesNotMatch(text,/(?<!\p{L})[uk](?!\p{L})|undefined|NaN|likvidē saucēju|izslēdz saucēja nulli/u);
    return steps;
  };
  const worked = await openDomainSteps(['domain',-4]);
  assert.match(worked,/x ≠ 0/);
  assert.ok(worked.includes('x · x − x · (4/x) = 0 · x'));
  assert.ok(worked.includes('x · (4/x) = 4 · (x/x) = 4 · 1 = 4'));
  assert.match(worked,/y = −2 − 4\/\(−2\) = −2 \+ 2 = 0/);
  assert.match(worked,/y = 2 − 4\/2 = 2 − 2 = 0/);
  const fine = l('#domain-fine-grid');
  const gridLines = ()=>l('#practice-grid').evaluate(grid=>{
    const visible = [...grid.children].filter(line=>getComputedStyle(line).display!=='none' && getComputedStyle(line).visibility==='visible');
    return ['x','y'].map(axis=>visible.filter(line=>line.getAttribute(axis+'1')===line.getAttribute(axis+'2')).length);
  });
  assert.equal(await fine.isChecked(),false);
  assert.deepEqual(await gridLines(),[17,17]);
  await fine.tap();
  assert.deepEqual(await gridLines(),[33,33]);
  assert.match(await l('#practice-scale').innerText(),/0,5/);
  await l('#show-slant').check();
  await l('#practice-show-grid').uncheck();
  assert.equal(await fine.isDisabled(),true);
  assert.deepEqual(await gridLines(),[0,0]);
  assert.equal(await l('#slant-line').getAttribute('visibility'),'visible');
  await l('#practice-show-grid').check();
  assert.deepEqual(await gridLines(),[33,33]);
  assert.equal(await l('#practice-key').innerText(),worked);
  assert.match(await openDomainSteps(['domain',-64,2]),/x = 2 − 8 = −6/);
  assert.deepEqual(await gridLines(),[49,49]);
  await fine.press('Space');
  assert.deepEqual(await gridLines(),[25,25]);
  const none = await openDomainSteps(['domain',4,-1]);
  assert.ok(none.includes('(x + 1)² = −4') && none.includes('reālu sakņu nav'));
  assert.equal(await l('#practice-marks text').count(),0);
  for (const [h,roots] of [[1,'−1; 3'],[2,'0; 4']]) {
    const steps = await openDomainSteps(['domain',-4,h]);
    assert.equal(await l('#domain-denominator').textContent(),'x − '+h);
    assert.ok(steps.includes('x ≠ '+h) && steps.includes('(x − '+h+')² = 4'));
    await l('#practice-answer').fill(roots);
    await l('#excluded-answer').fill('0');
    await l('#practice-check').click();
    assert.match(await l('#practice-feedback').innerText(),/Nepareizi/);
    await l('#excluded-answer').fill(String(h));
    await l('#practice-check').click();
    assert.equal(await l('#practice-feedback').innerText(),'Pareizi!');
    await l('#show-slant').check();
    assert.match(await l('#slant-note').innerText(),new RegExp('y = x − '+h));
    assert.equal(await l('#given-point circle').count(),2);
    assert.equal((await l('#practice-curve').getAttribute('d')).match(/M/g).length,2);
  }
  await start(['trip',150,3,9,10]);
  await l('#trip-size').fill('25');
  await l('#trip-size').press('Enter');
  for (const n of [21,22]) {
    await l('#trip-limit').fill(String(n));
    await l('#trip-limit').press('Enter');
    assert.match(await l('#trip-limit-feedback').innerText(),n===21?/Nepareizi/:/Pareizi!/);
  }
  await start(['printer',8,6]);
  for (const n of [2,24]) {
    await l('#printer-hours').fill(String(n));
    await l('#printer-hours').press('Enter');
    assert.match(await l('#printer-feedback').innerText(),n===2?/Nepareizi/:/Pareizi!/);
  }
  assert.equal(await l('#printer-marks .example-point-label').textContent(),'(24; 6)');
  await start(['hill',3,10]);
  const hill = l('#run-hill');
  await hill.locator('#hill-hint > summary').click();
  await hill.locator('#hill-worked > summary').click();
  assert.match(await hill.locator('#hill-worked').innerText(),/390 − 380 = 10 m.*380 − 300 = 80 m.*90 ÷ 3000 × 100 = 3 %/s);
  await hill.locator('#hill-preview > summary').click();
  await hill.locator('#hill-count').fill('3');
  assert.match(await hill.locator('figcaption').innerText(),/h\(3\).*390 m/);
  await hill.locator('#hill-compare').click();
  await hill.locator('#hill-height').fill('40');
  assert.match(await hill.locator('figcaption').innerText(),/340 m.*2 %/s);
  for (const [i,v] of [3,390,90,10,80,4.5].entries()) await hill.locator('[data-answer]').nth(i).fill(String(v));
  await hill.locator('[type=submit]').click();
  assert.ok(await hill.locator('#hill-height').isVisible());
  assert.equal(await hill.locator('#hill-height').inputValue(),'40');
  assert.equal(await hill.locator('[data-target] path, [data-curve] path').count(),2);
  assert.match(await hill.locator('[data-feedback]').innerText(),/Nepareizi/);
  await hill.locator('[data-answer]').last().fill('3');
  await hill.locator('[type=submit]').click();
  assert.equal(await hill.locator('[data-feedback]').innerText(),'Pareizi!');
  assert.match(await hill.locator('figcaption').innerText(),/3000.*3 %/);
  assert.deepEqual(errors,[]);
});

test('Inspect candidate points and compare the two simple and two double roots',async t=>{
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  const page = await browser.newPage({viewport:{width:375,height:900},hasTouch:true,reducedMotion:'reduce'});
  page.on('dialog',dialog=>{
    if (dialog.type()==='confirm' && dialog.message().startsWith('Šajā skatā')) return dialog.accept();
    return dialog.dismiss();
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url+'#prasme=polynomial.roots');
  const l = s=>page.locator(s);
  const check = l('#poly-value-form button');
  const steps = l('#poly-class .poly-root-steps');
  const grid = l('#poly-show-grid'), fine = l('#poly-fine-grid');
  const minor = l('#poly-grid .plot-grid-minor').first();
  assert.ok(await grid.isChecked() && !(await fine.isChecked()));
  assert.equal(await minor.evaluate(line=>getComputedStyle(line).display),'none');
  assert.deepEqual(await l('#poly-axes [data-axis=x]').allTextContents(),['−4','−3','−2','−1','0','1','2','3','4']);
  await l('#poly-class summary').last().press('Enter');
  assert.deepEqual(await steps.locator('tbody td:first-child').allTextContents(),[
    'f(−1) = (−1)³ − (−1) = −1 + 1 = 0','f(0) = 0³ − 0 = 0 + 0 = 0',
    'f(1) = 1³ − 1 = 1 − 1 = 0','f(2) = 2³ − 2 = 8 − 2 = 6'
  ]);
  assert.deepEqual(await steps.locator('tbody strong').allTextContents(),['Ir sakne','Ir sakne','Ir sakne','Nav sakne']);
  await fine.tap();
  assert.ok(await steps.isVisible());
  assert.notEqual(await minor.evaluate(line=>getComputedStyle(line).display),'none');
  // Compare the rendered grid spacing to one unit on each labelled axis.
  for (const axis of ['x','y']) {
    const spacing = await l('#poly-grid').evaluate((group,axis)=>{
      const position = node=>node.getBoundingClientRect()[axis];
      const labels = group.ownerSVGElement.querySelectorAll('[data-axis="'+axis+'"]');
      const unit = Math.abs(position(labels[1])-position(labels[0]));
      const lines = [...group.children].filter(line=>line.getAttribute(axis+'1')===line.getAttribute(axis+'2'));
      return lines.slice(1).map((line,i)=>Math.abs(position(line)-position(lines[i]))/unit);
    },axis);
    assert.ok(spacing.length>0 && spacing.every(n=>Math.abs(n-0.5)<0.001));
  }
  await l('#poly-choice').selectOption({index:1});
  const candidates = l('#poly-root-choices input');
  await candidates.nth(1).check();
  await check.click();
  await l('#poly-inspect button').nth(1).tap();
  await grid.press('Space');
  assert.ok(await fine.isDisabled());
  assert.equal(await minor.evaluate(line=>getComputedStyle(line).visibility),'hidden');
  assert.ok(await l('#poly-axes').isVisible() && await l('#poly-curve').isVisible());
  await grid.press('Space');
  assert.equal(await minor.evaluate(line=>getComputedStyle(line).visibility),'visible');
  assert.equal(await l('#poly-inspect p').innerText(),'(−1; −3)');
  assert.ok(await candidates.nth(1).isChecked());
  await candidates.nth(1).uncheck();
  for (const i of [0,3]) await candidates.nth(i).check();
  await check.click();
  assert.equal(await l('#poly-feedback').innerText(),'Pareizi!');
  await l('#poly-class summary').first().press('Enter');
  // The separate classroom example must not give away the active candidates.
  const discussion = await l('#poly-class').innerText();
  assert.match(discussion,/Sarakstā der 3 un 5.*Trūkst 4, jo g\(4\) = 0/);
  assert.doesNotMatch(discussion,/Sarakstā der −2 un 2|f\(0\) = 0/);
  await l('#poly-type').selectOption('behavior');
  assert.ok(await l('#poly-grid-controls').isHidden());
  assert.equal(await steps.count(),0);
  const groups = l('#poly-predictions fieldset');
  const checked = [];
  // The initial quartet consists of cubics. Find the controls in the other three.
  for (let group=1;group<4;group++) {
    await l('#new-exercise-set').click();
    const ids = await page.evaluate(()=>JSON.parse(sessionStorage.getItem(learningPrefix+'polynomial')).sets.behavior.set);
    for (const coeffs of [[1,0,-1],[1,0,-2,0,1]]) {
      const key = JSON.stringify([coeffs,[-1,1]]);
      if (!ids.includes(key)) continue;
      await l('#poly-choice').selectOption({index:ids.indexOf(key)});
      const simple = coeffs.length===3;
      const choice = simple ? 'cross' : 'touch';
      const other = simple ? 'touch' : 'cross';
      const formula = await l('#poly-practice-formula').innerText();
      assert.equal(formula,simple?'f(x) = x² − 1':'f(x) = x⁴ − 2x² + 1');
      await groups.first().locator('[value='+other+']').check();
      await groups.last().locator('[value='+choice+']').check();
      await check.click();
      await l('#poly-inspect button').first().press('Enter');
      assert.ok(await l('#near-axes').isVisible());
      assert.match(await l('#poly-inspect p').innerText(),simple?/Zīmes: \+ un −/:/Zīmes: \+ un \+/);
      assert.ok(await groups.last().locator('[value='+choice+']').isChecked());
      await groups.first().locator('[value='+choice+']').check();
      await check.click();
      assert.equal(await l('#poly-feedback').innerText(),'Pareizi!');
      await l('#poly-save').click();
      await page.waitForSelector('#session-options[data-state=saved]');
      checked.push(formula);
    }
  }
  assert.equal(checked.length,2);
  await page.reload();
  await l('#notebook > summary').click();
  await l('#notebook select').selectOption('all');
  for (const formula of checked) {
    await l('#notebook article').filter({hasText:formula}).getByRole('button',{name:'Atvērt mēģinājumu'}).click();
    assert.equal(await l('#poly-practice-formula').innerText(),formula);
    assert.equal(await l('#poly-feedback').innerText(),'Pareizi!');
    await l('#poly-return').click();
  }
  assert.deepEqual(errors,[]);
});

test('Reload at cycle boundaries, recent groups and unavailable storage',async t=>{
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  const page = await browser.newPage({viewport:{width:375,height:900},reducedMotion:'reduce'});
  page.on('dialog',dialog=>{
    if (dialog.type()==='confirm' && dialog.message().startsWith('Šajā skatā')) return dialog.accept();
    return dialog.dismiss();
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url+'#prasme=polynomial.roots');
  const l = s=>page.locator(s);
  for (const kind of ['roots','behavior']) {
    await l('#poly-type').selectOption(kind);
    const ids = ()=>page.evaluate(kind=>JSON.parse(sessionStorage.getItem(learningPrefix+'polynomial')).sets[kind].set,kind);
    const cycle = [await ids()];
    for (let i=0;i<3;i++) {
      await l('#new-exercise-set').click();
      cycle.push(await ids());
    }
    assert.equal(new Set(cycle.flat()).size,16);
    await page.reload();
    assert.deepEqual(await ids(),cycle[3]);
    await l('#new-exercise-set').click();
    assert.ok((await ids()).every(id=>!cycle.slice(2).flat().includes(id)));
  }
  await page.goto(url+'#prasme=rational.tile');
  const stream = await page.evaluate(()=>{
    for (let i=1;i<storyPools.tile.length;i++) document.getElementById('tile-new').click();
    return JSON.parse(sessionStorage.getItem(learningPrefix+'variants.v1.tile'));
  });
  await page.reload();
  await l('#tile-new').click();
  assert.ok(!stream.recent.includes(await page.evaluate(()=>JSON.stringify(activeWork().variantV1))));
  for (const key of ['domain','symmetry']) {
    await openExerciseMenu(page);
    if (key==='symmetry') await l('.family-picker [value=parabola]').click();
    await l('#practice-type').selectOption(key);
    const ids = ()=>page.evaluate(()=>series.set.map(String));
    const old = await ids();
    await l('#new-exercise-set').click();
    const previous = await ids();
    await page.reload();
    assert.deepEqual(await ids(),previous);
    await l('#new-exercise-set').click();
    assert.ok((await ids()).every(id=>![...old,...previous].includes(id)));
  }
  const offline = await browser.newPage();
  offline.on('pageerror',e=>errors.push(e.message));
  await offline.addInitScript(()=>Object.defineProperty(window,'sessionStorage',{get(){throw Error('Storage unavailable');}}));
  await offline.goto(url+'#prasme=rational.tile');
  const seen = new Set();
  for (let i=0;i<11;i++) {
    seen.add(await offline.locator('#tile-practice p').first().innerText());
    await offline.locator('#tile-new').click();
  }
  assert.equal(seen.size,11);
  assert.deepEqual(errors,[]);
});

test('43 and 05 keep exploration, solution access and grading separate',async t=>{
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  for (const width of [375,768,1200]) for (const colorScheme of ['light','dark']) {
    const page = await browser.newPage({viewport:{width,height:900},hasTouch:true,colorScheme,reducedMotion:'reduce'});
    page.setDefaultTimeout(5000);
    const failures = [], messages=[];
    page.on('request',req=>{if (!req.url().startsWith(url)) failures.push(req.url());});
    page.on('pageerror',err=>failures.push(err.message));
    let accept = false;
    page.on('dialog',d=>{messages.push(d.message());return accept?d.accept():d.dismiss();});
    const l = s=>page.locator(s);
    async function checkReveal(host,field) {
      await host.locator('summary').first().press('Enter');
      const solution = host.locator('details[data-solution]').first();
      const trigger = solution.locator('summary');
      const initial=messages.length;
      accept=false;
      await trigger.press('Enter');
      assert.equal(messages.length,initial+1);
      assert.match(messages.at(-1),/Atcelt/);
      assert.equal(await solution.getAttribute('open'),null);
      assert.ok(await trigger.evaluate(n=>document.activeElement===n));
      accept=true;
      await trigger.tap();
      assert.equal(await solution.getAttribute('open'),'');
      assert.ok(await solution.locator('li').count()>=5);
      // Explicitly check both transitions. A tap can leave focus on a different node.
      await trigger.focus();
      await trigger.press('Enter');
      assert.equal(await solution.getAttribute('open'),null);
      await trigger.press('Enter');
      assert.equal(messages.length,initial+2);
      assert.equal(await solution.getAttribute('open'),'');
      await trigger.press('Space');
      assert.equal(await solution.getAttribute('open'),null);
      assert.equal(await field.inputValue(),'');
    }
    await page.goto(url);
    await l('.family-picker [value=polynomial]').click();
    await l('#show-explorer').click();
    const card = l('#cube-card'), field=card.locator('.life-variant input');
    await card.locator(':scope > summary').tap();
    await card.locator('.example-source').selectOption('library');
    await card.locator('.example-choice').selectOption('vessels');
    await card.locator(':scope > button').click();
    const target = l('#capacity-model [data-target]');
    assert.equal(await target.getAttribute('aria-pressed'),'true');
    assert.match(await target.innerText(),/4 dm/);
    assert.doesNotMatch(await card.innerText(),/73 L|64 [ +]/);
    assert.doesNotMatch(await l('#cube-desc').textContent(),/73/);
    await checkReveal(card.locator('.life-variant'),field);
    const feedback=card.locator('.life-variant [role=status]');
    assert.equal(await feedback.innerText(),'');
    for (const raw of ['','bad','13']) {
      await field.fill(raw);
      await field.press('Enter');
      assert.equal(await feedback.getAttribute('data-state'),raw==='13'?'incorrect':'input');
    }
    assert.match(await feedback.innerText(),/13 L ir pareizi pie x = 2 dm.*x = 4 dm/);
    await l('#cube-points circle').first().press('Enter');
    assert.match(await l('#capacity-model').innerText(),/Salīdzinājums/);
    assert.equal(await target.getAttribute('aria-pressed'),'false');
    assert.equal(await field.inputValue(),'13');
    assert.match(await card.locator('.lesson-prompt').innerText(),/x = 4 dm/);
    await card.locator(':scope > button').click();
    await card.locator(':scope > button').click();
    assert.equal(await field.inputValue(),'13');
    assert.equal(await feedback.getAttribute('data-state'),'incorrect');
    await field.fill('73');
    await field.press('Enter');
    assert.equal(await feedback.innerText(),'Pareizi!');
    assert.match(await l('#capacity-steps').innerText(),/4³ = 64.*2 · 4 = 8.*64 \+ 8 \+ 1 = 73/s);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await card.getByText('Jauns uzdevums',{exact:true}).click();
    assert.equal(await field.inputValue(),'');
    assert.equal(await feedback.innerText(),'');
    assert.equal(await card.locator('.life-variant details[open]').count(),0);
    await l('.family-picker [value=parabola]').click();
    await l('#show-practice').click();
    await l('#practice-type').selectOption('guess');
    await checkReveal(l('#guess-help'),l('#guess-formula'));
    assert.equal(await l('#guess-result').innerText(),'');
    assert.ok(await l('#guess-lesson').evaluate(n=>n.scrollWidth<=n.clientWidth));
    assert.deepEqual(failures,[]);
    await page.close();
  }
});

const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const {openExerciseMenu} = require('./exercise_menu.cjs');

const url = new URL(process.env.WORKSHOP_URL || pathToFileURL(path.resolve(__dirname,'../index.html')));
url.searchParams.set('analytics','off');

for (const width of [375,1200]) test('Practice reference cards at '+width+' px', async t => {
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  const page = await browser.newPage({viewport:{width,height:812},hasTouch:width===375});
  page.on('dialog',dialog=>{
    if (dialog.type()==='confirm' && dialog.message().startsWith('Šajā skatā')) return dialog.accept();
    return dialog.dismiss();
  });
  page.setDefaultTimeout(5000);
  await page.goto(url.href);
  const el = selector => page.locator(selector);
  const mainFeedback = el('#practice-feedback'), polyFeedback = el('#poly-feedback');
  const answer = el('#practice-answer'), progress = el('#set-progress');
  const quadrants = el('#quadrant-pair'), quadrantFeedback = el('#quadrant-feedback');
  const polyType = el('#poly-type'), polyAnswer = el('#poly-answer');

  async function skill(fragment) {
    await el('#skill-picker > summary').click();
    await el('#skill-expand').click();
    await el('#skill-picker a[href="#prasme='+fragment+'"]').click();
    await page.waitForFunction(()=>!document.querySelector('#skill-picker').open);
  }
  async function checkReference(title, expectedSteps, inputs, feedback, card = el('[data-reference]:visible')) {
    const summary = card.locator(':scope > summary');
    assert.equal(await card.count(),1);
    assert.equal(await summary.innerText(),'Špikeris · '+title);
    const snapshot = async () => ({
      values:await inputs.evaluateAll(nodes=>nodes.map(n=>n.type==='radio'||n.type==='checkbox'?n.checked:n.value)),
      verdict:await feedback.innerText(), progress:await progress.innerText()
    });
    const before = await snapshot();
    if (await card.evaluate(e=>e.open)) await summary.click();
    if (width===375) await summary.tap();
    else { await summary.focus(); await page.keyboard.press('Enter'); }
    let example = card;
    if (await card.getAttribute('data-reference')==='domain') {
      example = card.locator('#domain-example');
      const current = card.locator('#domain-rewrite'), comparison = card.locator('#domain-comparison');
      const expand = async section=>{
        if (await section.evaluate(e=>e.open)) return;
        const toggle = section.locator(':scope > summary');
        if (width===375) await toggle.tap();
        else await toggle.press('Enter');
      };
      await expand(example);
      assert.match(await example.innerText(),/y = x \+ 4/);
      assert.equal(await example.locator('ol').first().locator('li').count(),4);
      // Check the numerator and denominator separately, including the factor of one.
      const fractions = section=>section.locator('mfrac').evaluateAll(nodes=>nodes.map(node=>
        [...node.children].map(term=>term.textContent.replace(/\s/g,''))));
      assert.deepEqual(await fractions(example),[['x−5','x−5'],['x−5','x−5'],['(x−5)(x+4)','x−5']]);
      assert.equal(await current.evaluate(e=>e.open),false);
      await expand(current);
      assert.deepEqual(await fractions(current),[['4','x'],['x','x'],['x²','x'],['x²','x'],['4','x'],
        ['x²−4','x'],['x²−2²','x'],['(x−2)(x+2)','x']]);
      assert.equal(await comparison.locator('table').isVisible(),false);
      await expand(comparison);
      assert.deepEqual(await comparison.locator('td').allTextContents(),['−2 un 2','−4','0','5']);
    }
    const steps = example.locator('ol').last().locator('li');
    assert.equal(await steps.count(),expectedSteps.length);
    for (const [i, expected] of expectedSteps.entries()) {
      assert.ok(await steps.nth(i).isVisible());
      assert.match(await steps.nth(i).innerText(),expected);
    }
    assert.ok(await card.evaluate(node=>[node,...node.querySelectorAll('p,summary,li')].every(el=>{
      const rect=el.getBoundingClientRect();
      return rect.left>=0 && rect.right<=innerWidth+1 && el.scrollWidth<=el.clientWidth+1;
    })));
    assert.deepEqual(await snapshot(),before);
    await summary.click();
    assert.ok(await steps.last().isHidden());
    assert.deepEqual(await snapshot(),before);
  }
  async function checkMain(value) {
    await answer.fill(value); await el('#practice-check').click();
    assert.equal(await mainFeedback.innerText(),'Pareizi!');
  }
  async function checkPoly() {
    await el('#poly-value-form button[type=submit]').click();
    assert.equal(await polyFeedback.innerText(),'Pareizi!');
  }
  await checkReference('saknes un virsotne',[/784 − 720 = 64/,/\(28 − 8\) \/ 4 = 5.*\(28 \+ 8\) \/ 4 = 9/,/V\(7; −8\)/],answer,mainFeedback,el('#practice-hint'));
  // Keep the original arithmetic on a target with neither root in common.
  await page.evaluate(()=>startExercise([1,-8,15]));
  await checkReference('saknes un virsotne',[/144 − 128 = 16/,/\(12 − 4\) \/ 4 = 2.*\(12 \+ 4\) \/ 4 = 4/,/V\(3; −2\)/],answer,mainFeedback,el('#practice-hint'));
  await skill('hyperbola.coefficient');
  assert.match(await el('#practice-scale').innerText(),/\(2; −3\)/);
  assert.ok(await quadrants.isHidden());
  await checkMain('−6');
  assert.equal(await progress.innerText(),'Atrisināti 1 no 4');
  const quadrantCheck = el('#quadrant-question button');
  await quadrants.selectOption('I un III'); await quadrantCheck.click();
  assert.equal(await quadrantFeedback.getAttribute('data-state'),'incorrect');
  assert.match(await quadrantFeedback.innerText(),/^Nepareizi\..*\n.*x un y zīmes/);
  await checkReference('koeficients k un hiperbolas zari',[/5 = k\/4/,/k = 5 · 4 = 20/,/y = −5.*III kvadrants/,/II kvadrantā.*IV kvadrantā/],el('#practice-answer,#quadrant-pair'),quadrantFeedback);
  await quadrants.selectOption('II un IV'); await quadrantCheck.click();
  assert.equal(await quadrantFeedback.innerText(),'Pareizi!');
  assert.equal(await quadrantFeedback.getAttribute('data-state'),'correct');
  assert.equal(await progress.innerText(),'Atrisināti 1 no 4');
  await el('#practice-choice').selectOption({index:1});
  assert.ok(await quadrants.isHidden());
  await checkMain('2');
  await quadrants.selectOption('I un III'); await quadrantCheck.click();
  assert.equal(await quadrantFeedback.innerText(),'Pareizi!');
  assert.equal(await progress.innerText(),'Atrisināti 2 no 4');

  await skill('polynomial.value');
  await polyAnswer.fill('−6'); await checkPoly();
  await checkReference('negatīva argumenta ievietošana',[/g\(−4\) = \(−4\)² \+ 5 · \(−4\)/,/5 · \(−4\) = −20/,/16 \+ \(−20\) = −4/],polyAnswer,polyFeedback);
  const rootTitle = 'reizinātāji, saknes un grafiks';
  const rootExample = [/x − 4 = 0.*4 ir divkārša/,/x \+ 5 = 0.*−5 ir vienkārša/,/pieskaras.*šķērso/];
  await polyType.selectOption('roots');
  const boxes = el('#poly-root-choices input');
  for (const i of [0,1,2]) await boxes.nth(i).check();
  await checkPoly(); await checkReference(rootTitle,rootExample,boxes,polyFeedback);
  await polyType.selectOption('behavior');
  const groups = el('#poly-predictions fieldset');
  await groups.nth(0).getByLabel('Šķērso asi').check();
  await groups.nth(1).getByLabel('Pieskaras asij un paliek tajā pašā pusē').check();
  await checkPoly();
  assert.deepEqual(await el('#poly-points text').allTextContents(),['(−2; 0)','(1; 0)']);
  await checkReference(rootTitle,rootExample,groups.locator('input'),polyFeedback);
  await polyType.selectOption('multiplicity');
  const choices = el('#poly-multiplicities select');
  for (const [i,v] of ['1','2','touch','1','3','cross'].entries()) await choices.nth(i).selectOption(v);
  await checkPoly(); await checkReference(rootTitle,rootExample,choices,polyFeedback);
  await polyType.selectOption('construction');
  await el('#poly-simple-factor').selectOption('(x + 2)');
  await el('#poly-double-factor').selectOption('(x − 1)²');
  await el('#poly-scale').fill('−2'); await checkPoly();
  await checkReference('no saknes līdz reizinātājam',[/g\(x\) = a\(x \+ 5\)\(x − 4\)²/,/30 = a · \(5 \+ 5\) · \(5 − 4\)²/,/a = 30 ÷ 10 = 3/],el('#poly-construction select,#poly-scale'),polyFeedback);

  await skill('rational.denominator-powers');
  const cells = el('#power-table input');
  for (const [i,v] of ['2','2','−1','1'].entries()) await cells.nth(i).fill(v);
  await el('#practice-check').click();
  assert.equal(await mainFeedback.innerText(),'Pareizi!');
  await checkReference('pāra un nepāra pakāpe saucējā',[/54 ÷ 9 = 6/,/54 ÷ \(−27\) = −2/,/54 ÷ 27 = 2/],cells,mainFeedback);
  await el('#practice-type').selectOption('domain');
  await el('#excluded-answer').fill('0'); await checkMain('−2; 2');
  await checkReference('saknes un izslēgtās x vērtības',[/x − 5 = 0.*5 ir izslēgtā vērtība/,/x \+ 4 = 0.*x = −4/,/0\/0.*0 \/ \(−9\) = 0/,/Vienīgā sakne ir −4.*Izslēgtā x vērtība/],el('#practice-answer,#excluded-answer'),mainFeedback);
  await openExerciseMenu(page);
  await el('#show-answer-only').click(); assert.equal(await el('[data-reference]:visible').count(),0);
  await el('#show-practice').click();

  await skill('hyperbola.coefficient'); await el('#practice-choice').selectOption({index:0});
  assert.equal(await answer.inputValue(),'−6');
  assert.equal(await quadrants.inputValue(),'II un IV');
  assert.equal(await quadrantFeedback.innerText(),'Pareizi!');
  await page.reload();
  await quadrants.waitFor();
  assert.equal(await quadrants.inputValue(),'II un IV');
  assert.equal(await quadrantFeedback.innerText(),'Pareizi!');
  assert.equal(await progress.innerText(),'Atrisināti 2 no 4');
  await skill('polynomial.value');
  assert.equal(await polyAnswer.inputValue(),'−6');
  assert.equal(await polyFeedback.innerText(),'Pareizi!');
  assert.equal(await progress.innerText(),'Atrisināti 1 no 4');
  await skill('rational.denominator-powers');
  assert.deepEqual(await cells.evaluateAll(nodes=>nodes.map(n=>n.value)),['2','2','−1','1']);
  assert.equal(await mainFeedback.innerText(),'Pareizi!');
  assert.equal(await progress.innerText(),'Atrisināti 1 no 4');
});

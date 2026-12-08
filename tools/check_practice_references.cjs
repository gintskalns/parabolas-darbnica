const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

const url = new URL(process.env.WORKSHOP_URL || pathToFileURL(path.resolve(__dirname,'../index.html')));
url.searchParams.set('analytics','off');

for (const width of [375,1200]) test('Practice reference cards at '+width+' px', async t => {
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  const page = await browser.newPage({viewport:{width,height:812},hasTouch:width===375});
  page.setDefaultTimeout(5000);
  await page.goto(url.href);
  const el = selector => page.locator(selector);
  const mainFeedback = el('#practice-feedback'), polyFeedback = el('#poly-feedback');
  const answer = el('#practice-answer'), progress = el('#set-progress');
  const quadrants = el('#quadrant-pair'), quadrantFeedback = el('#quadrant-feedback');
  const polyType = el('#poly-type'), polyAnswer = el('#poly-answer');

  async function skill(fragment) {
    await el('#skill-picker summary').click();
    await el('#skill-picker a[href="#prasme='+fragment+'"]').click();
    await page.waitForFunction(()=>!document.querySelector('#skill-picker').open);
  }
  async function checkReference(title, example, inputs, feedback) {
    const card = el('[data-reference]:visible'), summary = card.locator('summary');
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
    const paragraphs = card.locator('p');
    assert.equal(await paragraphs.count(),2);
    assert.ok(await paragraphs.first().isVisible());
    assert.match(await paragraphs.last().innerText(),example);
    assert.ok(await card.evaluate(node=>[node,...node.querySelectorAll('p,summary')].every(el=>{
      const rect=el.getBoundingClientRect();
      return rect.left>=0 && rect.right<=innerWidth+1 && el.scrollWidth<=el.clientWidth+1;
    })));
    assert.deepEqual(await snapshot(),before);
    await summary.click();
    assert.ok(await paragraphs.last().isHidden());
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
  await skill('hyperbola.coefficient');
  assert.match(await el('#practice-scale').innerText(),/\(2; −3\)/);
  assert.ok(await quadrants.isHidden());
  await checkMain('−6');
  assert.equal(await progress.innerText(),'Atrisināti 1 no 4');
  const quadrantCheck = el('#quadrant-question button');
  await quadrants.selectOption('I un III'); await quadrantCheck.click();
  assert.equal(await quadrantFeedback.getAttribute('data-state'),'incorrect');
  assert.match(await quadrantFeedback.innerText(),/^Nepareizi\..*\n.*x un y zīmes/);
  await checkReference('koeficients k un hiperbolas zari',/P\(4; 5\).*4 · 5 = 20/,el('#practice-answer,#quadrant-pair'),quadrantFeedback);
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
  await checkReference('negatīva argumenta ievietošana',/g\(−4\) = \(−4\)² \+ 5 · \(−4\) = 16 − 20 = −4/,polyAnswer,polyFeedback);
  const rootTitle = 'reizinātāji, saknes un grafiks';
  const rootExample = /\(x − 4\)²\(x \+ 5\).*4 ir divkārša.*pieskaras.*−5 ir vienkārša.*šķērso/;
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
  await checkReference('no saknes līdz reizinātājam',/g\(x\) = a\(x \+ 5\)\(x − 4\)².*a = 3/,el('#poly-construction select,#poly-scale'),polyFeedback);

  await skill('rational.denominator-powers');
  const cells = el('#power-table input');
  for (const [i,v] of ['2','2','−1','1'].entries()) await cells.nth(i).fill(v);
  await el('#practice-check').click();
  assert.equal(await mainFeedback.innerText(),'Pareizi!');
  await checkReference('pāra un nepāra pakāpe saucējā',/54\/x² abas vērtības ir 6.*54\/x³ tās ir −2 un 2/,cells,mainFeedback);
  await el('#practice-type').selectOption('domain');
  await el('#excluded-answer').fill('0'); await checkMain('−2; 2');
  await checkReference('saknes un izslēgtās x vērtības',/x = 5 nav atļauts.*vienīgā sakne ir −4/,el('#practice-answer,#excluded-answer'),mainFeedback);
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

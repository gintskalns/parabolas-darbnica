const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

const root = path.resolve(__dirname,'..');
const url = new URL(process.env.WORKSHOP_URL || pathToFileURL(path.join(root,'index.html')));
url.searchParams.set('analytics','off');
const skills = vm.runInNewContext(fs.readFileSync(path.join(root,'src/skills/practice-skills.js'),'utf8')+'\npracticeSkills');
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
  const parabolaSkills = skills.filter(skill=>skill.family==='parabola');
  assert.deepEqual(Array.from(parabolaSkills,s=>s.id).sort(),Object.keys(targets).sort());
  async function visitSkills(expectedFormula) {
    for (const skill of parabolaSkills) {
      const [name,heading,field] = targets[skill.id];
      assert.equal(skill.name,name);
      await page.goto(new URL(skill.href,url).href);
      // Waiting for focus also waits for hash navigation and the guided view to finish.
      await page.waitForFunction(text=>document.activeElement?.textContent.trim()===text,heading);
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
  ['#prasme=rational.denominator-powers','rational','powers','Salīdzini pakāpes saucējā']
];

for (const width of [375,1200]) test('Choose a skill across families at '+width+' px', async t => {
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  const context = await browser.newContext({viewport:{width,height:812},hasTouch:width===375});
  context.setDefaultTimeout(5000);
  const page = await context.newPage();
  await page.goto(url.href);
  const menu = page.locator('#skill-picker'), summary = menu.locator('summary');
  const links = menu.getByRole('link');
  assert.equal(await summary.innerText(),'Ko vēlies trenēt?');
  assert.equal(await menu.evaluate(el=>el.open),false);
  async function expand() {
    if (width===375) await summary.tap();
    else { await summary.focus(); await page.keyboard.press('Enter'); }
  }
  async function verifyRoute(view, [fragment,family,type,title]) {
    await view.waitForFunction(text=>document.activeElement?.textContent.trim()===text,title);
    assert.equal(new URL(view.url()).hash,fragment);
    assert.equal(await view.locator('.family-picker button[value="'+family+'"]').getAttribute('aria-pressed'),'true');
    assert.equal(await view.locator('#show-practice').getAttribute('aria-pressed'),'true');
    const selector = view.locator(family==='polynomial'?'#poly-type':'#practice-type');
    assert.equal(await selector.inputValue(),type);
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
  assert.deepEqual((await links.evaluateAll(items=>items.map(a=>a.getAttribute('href')))).sort(),
    skillRoutes.map(([href])=>href).sort());
  assert.deepEqual(await links.allTextContents(),Array.from(skills,s=>s.name));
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
  await choose(3);
  await choose(4);
  assert.deepEqual(await polynomialSet(),original);
  assert.equal(await exercise.evaluate(el=>el.selectedIndex),0);
  assert.equal(await page.locator('#poly-answer').inputValue(),'−6');
  assert.equal(await page.locator('#set-progress').innerText(),'Atrisināti 1 no 4');
  // The fragment still names the value exercise after manually changing the exercise type.
  await page.locator('#poly-type').selectOption('construction');
  await choose(4);
  assert.equal(await page.locator('#set-progress').innerText(),'Atrisināti 1 no 4');
  for (const index of [0,5,1,3,2]) await choose(index);
  await page.locator('#show-answer-only').click(); assert.ok(await menu.isHidden());
  await page.locator('#show-explorer').click(); assert.ok(await menu.isHidden());

  for (const route of skillRoutes) {
    const direct = await context.newPage();
    await direct.goto(new URL(route[0],url).href);
    await verifyRoute(direct,route);
    await direct.reload();
    await verifyRoute(direct,route);
    await direct.close();
  }

  // This is a previously copied teacher link. Its four equations are fixed by the seed.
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
});

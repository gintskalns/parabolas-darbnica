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
  assert.deepEqual(Array.from(skills,s=>s.id).sort(),Object.keys(targets).sort());
  async function visitSkills(expectedFormula) {
    for (const skill of skills) {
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

const assert = require('node:assert/strict');
const {test} = require('node:test');
const {chromium} = require('playwright');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const url = new URL(process.env.WORKSHOP_URL || pathToFileURL(path.resolve(__dirname,'..','index.html')));
url.searchParams.set('analytics','off');

for (const width of [375,1200]) test('Read a parabola and aim three shots at '+width+' px', async t => {
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  const page = await browser.newPage({viewport:{width,height:812}, reducedMotion:'reduce'});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url.href);
  const family = page.getByRole('button',{name:'Parabola',exact:true});
  await family.click();
  const practice = page.getByRole('button',{name:'Risini pats',exact:true});
  await practice.click();
  const picker = page.getByLabel('Vingrinājuma veids');
  async function close(dialog) {
    await dialog.getByRole('button',{name:'Atgriezties pie vingrinājumiem'}).click();
    assert.equal(await family.getAttribute('aria-pressed'),'true');
    assert.equal(await practice.getAttribute('aria-pressed'),'true');
  }
  await picker.selectOption('guess');
  const guess = page.locator('#guess-lesson'), field = guess.getByLabel('Tava formula');
  const answer = guess.getByRole('status');
  async function submit(formula) {
    await field.fill(formula);
    await guess.getByRole('button',{name:'Pārbaudīt'}).click();
    return answer.innerText();
  }
  // Recover graph coordinates independently from the displayed axis ticks.
  async function hits(id, coordinates) {
    return page.locator('#'+id+'-curve').evaluate((curve,coords)=>{
      function axisCoord(axis,v) {
        const ticks=[...curve.ownerSVGElement.querySelectorAll('[data-axis="'+axis+'"]')];
        const [a,b]=[ticks[0],ticks.at(-1)];
        const pos=t=>Number(t.getAttribute(axis))-(axis==='y'?5:0);
        return pos(a)+(v-Number(a.dataset.value))*(pos(b)-pos(a))/(Number(b.dataset.value)-Number(a.dataset.value));
      }
      return coords.map(([x,y])=>curve.isPointInStroke(new DOMPoint(axisCoord('x',x),axisCoord('y',y))));
    },coordinates);
  }
  assert.deepEqual(await hits('guess',[[1,0],[3,0],[2,-1],[0,3]]),[true,true,true,true]);
  for (const expected of [/uz augšu/,/Virsotne ir \(2; −1\)/,/x = 0 jāiegūst 3/])
    assert.match(await submit('x² − 4x + 2'),expected);
  for (const formula of ['x² − 4x + 3','3 − 4x + x²']) assert.equal(await submit(formula),'Pareizi!');
  await guess.getByRole('button',{name:'Nākamais grafiks'}).click();
  assert.equal(await field.inputValue(),''); assert.equal(await answer.innerText(),'');
  assert.deepEqual(await hits('guess',[[-1,0],[3,0],[1,4]]),[true,true,true]);
  assert.match(await submit('x²'),/uz leju/);
  assert.equal(await submit('−x² + 2x + 3'),'Pareizi!');
  await close(guess);

  await picker.selectOption('basket');
  const basket = page.locator('#basket-lesson'), result = basket.getByRole('status');
  async function shoot(p,q) {
    await basket.locator('#basket-p').selectOption(String(p));
    await basket.locator('#basket-q').selectOption(String(q));
    await basket.getByRole('button',{name:'Mest',exact:true}).click();
  }
  assert.equal(await page.locator('html').getAttribute('data-motion'),'off');
  await shoot(5,7);
  assert.match(await result.innerText(),/5,2 — 3,2 vienības par augstu/);
  assert.deepEqual(await hits('basket',[[0,2],[5,7],[8,5.2]]),[true,true,true]);
  await shoot(4,6);
  assert.match(await result.innerText(),/Trāpījums!.*vienādā attālumā.*x = 4/);
  assert.deepEqual(await hits('basket',[[0,2],[4,6],[8,2]]),[true,true,true]);
  if (width===375 && process.env.BASKET_SCREENSHOT) await page.screenshot({path:process.env.BASKET_SCREENSHOT});
  // Run an animated miss and a second throw to confirm recovery on another court.
  await close(basket);
  await page.locator('#motion').selectOption('on');
  await picker.selectOption('basket');
  for (const [level,p] of [[1,3],[2,5]]) {
    await basket.locator('#basket-level').selectOption({index:level});
    await shoot(p+1,7);
    await result.filter({hasText:/^Nepareizi\. Vari mēģināt vēlreiz\.\s+Garām!/}).waitFor();
    await shoot(p,6);
    await basket.getByText(/^Trāpījums!/).waitFor();
    assert.deepEqual(await hits('basket',[[0,2],[p,6],[2*p,2]]),[true,true,true]);
  }
  await close(basket);
  await page.reload(); await family.click(); await practice.click(); await picker.selectOption('basket');
  assert.deepEqual(await basket.locator('#basket-level option').allTextContents(),
    ['1. līmenis · trāpīts','2. līmenis · trāpīts','3. līmenis · trāpīts']);
  await close(basket);
  assert.deepEqual(errors,[]);
});

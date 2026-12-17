'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { workshopBrowser } = require('./workshop_browser.cjs');

const routes = new Map([
  ['rational.trip', 18], ['rational.printer', 20], ['running.week', 21],
  ['running.pace', 22], ['running.reserve', 23], ['running.climb', 24], ['running.hill', 26]
]);
const url = pathToFileURL(resolve(__dirname, '../index.html')).href + '?analytics=off#prasme=';

async function start(t, width, height, colorScheme) {
  const browser = await workshopBrowser();
  const p = await browser.newPage({ viewport: {width, height}, colorScheme, reducedMotion:'reduce' });
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(5000);
  t.after(async () => { await p.close(); assert.deepEqual(errors, []); });
  return p;
}

async function checkCard(p, number) {
  const guided = number === 25;
  const hero = p.locator(guided ? '#rc-mini' : '#exercise-hero .task-art');
  const field = p.locator(guided ? '#rc-answer' :
    '#practice-view > .rational-practice:visible > form input:visible').first();
  assert.equal(await hero.locator('use').getAttribute('href'), '#task-art-' + number);
  assert.ok(await hero.evaluate(s => s.getBBox().width > 0 && s.getBBox().height > 0));
  const box = await field.boundingBox();
  assert.ok(box && box.y > 0 && box.y + box.height <= p.viewportSize().height,
    'First response for ' + number + ' at ' + JSON.stringify(box));
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  assert.equal(await p.getAttribute('#exercise-menu','aria-expanded'), 'false');
  assert.ok(await p.isHidden('#workshop-header') && await p.isHidden('#task-entry'));
}

for (const [width, height, theme] of [[320,568,'light'],[375,667,'dark'],[1200,820,'light']]) {
  test('Illustrated tasks | first response and navigation at ' + width + ' ' + theme, async t => {
    const p = await start(t, width, height, theme);
    for (const [key, number] of routes) {
      await p.goto(url + key);
      await p.waitForFunction(number =>
        document.activeElement.id === 'practice-title' && window.scrollY === 0 &&
        document.querySelector('#exercise-hero use').getAttribute('href') === '#task-art-' + number, number);
      await checkCard(p, number);
      if (number === 24) {
        await p.click('[data-coach=checkpoint]');
        await checkCard(p,25);
        await p.keyboard.press('Escape');
        assert.equal(await p.evaluate(() => document.activeElement.dataset.coach), 'checkpoint');
      }
    }
    await p.goto(url + 'rational.tile');
    await p.waitForSelector('#tile-practice');
    await p.waitForSelector('#quick-family');
    assert.ok(await p.isVisible('#exercise-bar') && await p.isHidden('#workshop-header'));
    await p.click('#exercise-menu');
    assert.ok(await p.isVisible('#workshop-header') && await p.isHidden('#quick-family'));
    assert.ok(await p.isVisible('#exercise-selection'));
    assert.ok(await p.isVisible('#practice-view .activity-bar .back-to-catalogue'));
  });
}

test('Illustrated tasks | focus, theme, save and menu keep the same response', async t => {
  const p = await start(t, 375, 667, 'light');
  await p.goto(url + 'rational.printer');
  await p.waitForFunction(() => document.activeElement.id === 'practice-title');
  await p.keyboard.press('Tab');
  assert.equal(await p.evaluate(() => document.activeElement.id), 'printer-hours');
  const input = p.locator('#printer-hours');
  const top = () => input.evaluate(e => e.getBoundingClientRect().top + scrollY);
  const original = await top();
  await input.fill('12');
  assert.equal(await top(), original);
  assert.ok(await p.isVisible('.exercise-privacy'));
  await p.click('#exercise-theme');
  assert.equal(await p.getAttribute('html','data-theme'),'dark');
  await p.click('#exercise-menu');
  assert.equal(await p.getAttribute('#exercise-menu','aria-expanded'),'true');
  const collapse = p.getByRole('button', {name:'Sakļaut izvēlni', exact:true});
  assert.ok(await collapse.isVisible());
  assert.equal(await collapse.getAttribute('aria-describedby'), 'exercise-menu-help');
  assert.match(await p.innerText('#exercise-menu-help'), /Uzdevums paliks atvērts/);
  assert.ok(await p.isVisible('#appearance') && await p.isVisible('#session-list'));
  await collapse.click();
  assert.ok(await p.isHidden('#exercise-menu-help') && await p.isHidden('#workshop-header'));
  assert.equal(await p.getAttribute('#exercise-menu','aria-describedby'), null);
  assert.equal(await input.inputValue(),'12');
  await p.getByRole('button',{name:'Izvēlne',exact:true}).click();
  await p.keyboard.press('Escape');
  assert.equal(await p.getAttribute('#exercise-menu','aria-expanded'),'false');
  assert.equal(await input.inputValue(),'12');
  await input.press('Enter');
  assert.match(await p.innerText('#printer-feedback'), /Pareizi/);
  await p.click('#session-save');
  await p.waitForSelector('#session-options[data-state=saved]');
  await p.click('#exercise-menu');
  await p.click('#session-list');
  await p.locator('#work-list article').first().getByRole('button',{name:'Atvērt mēģinājumu'}).click();
  assert.equal(await p.getAttribute('#exercise-menu','aria-expanded'),'false');
  assert.equal(await input.inputValue(),'12');
  await p.click('#skill-picker > summary');
  await p.fill('#skill-search','Autobuss');
  await p.click('#skill-picker a[href="#prasme=rational.trip"]');
  await checkCard(p,18);
});

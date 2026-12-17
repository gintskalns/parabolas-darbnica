'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { workshopBrowser } = require('./workshop_browser.cjs');
const { openExerciseMenu } = require('./exercise_menu.cjs');
const { solutions } = require('./running_coach_cases.cjs');

async function visit(t, skill = 'week', width = 1100) {
  const browser = await workshopBrowser();
  const context = await browser.newContext({ viewport: { width, height: 820 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.setDefaultTimeout(5000);
  t.after(async () => {
    await context.close();
    assert.deepEqual(errors, []);
  });
  const url = pathToFileURL(resolve(__dirname, '../index.html'));
  await page.goto(url.href + '?analytics=off#prasme=running.' + skill);
  await page.locator('[data-coach="' + skill + '"]').waitFor();
  return page;
}
const data = (p) => p.evaluate(() => JSON.stringify([localStorage, sessionStorage]));
test('Guided running | solve every variant twice through the actual forms. Compare charts, axes and saved data', async (t) => {
  const p = await visit(t);
  const before = await data(p);
  await p.click('[data-coach=week]');
  const result = await p.evaluate((answers) => {
    const get = (id) => document.getElementById('rc-' + id);
    const two = (x) => String(x).padStart(2, '0');
    const current = () => +get('target').textContent.match(/(\d+)\. variants/)[1] - 1;
    const must = (condition, why) => {
      if (!condition)
        throw Error(
          get('kicker').textContent +
            ' ' +
            get('target').textContent +
            ' ' +
            get('step').textContent +
            ' ' +
            why +
            ' ' +
            get('feedback').textContent
        );
    };
    function submit(k, j, v, comma) {
      const inputs = get('inputs').querySelectorAll('input');
      if (inputs.length) {
        const values = Array.isArray(v) ? v : [v];
        must(inputs.length === values.length, 'input count');
        inputs.forEach((input, i) => {
          let value = String(values[i]);
          if (comma) value = value.replace('.', ',');
          if ((k === 1 && j === 0) || (k === 3 && (j === 2 || j === 4)))
            value = Math.floor(v / 60) + ':' + two(v % 60);
          if (k === 4) value = [Math.floor(v / 3600), Math.floor(v / 60) % 60, v % 60].map(two).join(':');
          input.value = value;
          input.dispatchEvent(new Event('input', { bubbles: true }));
        });
      } else {
        for (const n of Array.isArray(v) ? v : [v]) get('inputs').children[n].click();
      }
      get('answerForm').requestSubmit();
      must(get('results').children.length === j + 1, 'rejected');
    }
    let count = 0,
      steps = 0,
      points = 0;
    for (let k = 0; k < 6; k++) {
      get('switcher').children[k].click();
      const recent = [];
      for (let cycle = 0; cycle < 2; cycle++) {
        const seen = new Set();
        for (let n = 0; n < answers[k].length; n++) {
          const i = current();
          must(!seen.has(i) && !recent.includes(i), 'repeat');
          seen.add(i);
          recent.push(i);
          if (recent.length > 10) recent.shift();
          must(get('plot').hidden && !get('explain').open && !get('feedback').textContent, 'old feedback');
          const prompt = get('question').textContent;
          get('graph').click();
          must(get('graphTitle').textContent.endsWith(i + 1 + '. variants'), 'wrong graph variant');
          const slider = get('slider');
          for (const x of [+slider.min, (+slider.min + +slider.max) / 2, +slider.max]) {
            slider.value = x;
            slider.dispatchEvent(new Event('input', { bubbles: true }));
            const svg = get('chart'),
              dot = svg.querySelector('.reading');
            const cx = +dot.getAttribute('cx'),
              cy = +dot.getAttribute('cy');
            must(cx >= 55.99 && cx <= 434.01 && cy >= 31.99 && cy <= 178.01, 'dot outside plot');
            must(!/NaN|undefined|Infinity/.test(svg.outerHTML), 'invalid chart');
            must(svg.textContent.includes('x · ') && svg.textContent.includes('y · '), 'axis label');
            must(
              get('readout').textContent.startsWith('x = ') &&
                slider.getAttribute('aria-valuetext') === get('readout').textContent,
              'early disclosure'
            );
            points++;
          }
          must(get('question').textContent === prompt, 'slider changed question');
          get('graph').click();
          for (const [j, v] of answers[k][i].entries()) {
            submit(k, j, v, cycle === 0);
            steps++;
          }
          count++;
          must(get('answerForm').hidden && get('solution').children.length === answers[k][i].length, 'solution');
          must(
            ['total', 'right', 'solo'].every(
              (id) => Number(get(id).textContent) === n + 1 + cycle * answers[k].length
            ),
            'tally'
          );
          get('next').click();
        }
      }
    }
    return { count, steps, points };
  }, solutions);
  assert.deepEqual(result, { count: 320, steps: 1348, points: 960 });
  await p.click('#rc-close');
  assert.equal(await data(p), before);
});

test('Guided running | step assistance, corrections, KP22 and independent drafts', async (t) => {
  const p = await visit(t, 'climb', 375);
  const field = p.locator('#run-climb [data-answer]').first();
  await field.fill('19');
  const before = await data(p);
  const input = (s) => p.fill('#rc-answer', s);
  const attempt = async (s) => {
    await input(s);
    await p.press('#rc-answer', 'Enter');
  };
  const stats = () => p.locator('#run-coach dd').allTextContents();
  await p.click('[data-coach=climb]');
  await p.click('#rc-graph');
  assert.doesNotMatch(await p.innerText('#rc-readout'), /5:00|5:30/);
  await p.click('#rc-reveal');
  assert.match(await p.innerText('#rc-readout'), /5:30.*5:00/);
  await p.click('#rc-graph');
  for (const s of ['24', '132', '5,30']) await attempt(s);
  assert.match(await p.innerText('#rc-feedback'), /5:18/);
  for (const s of ['5,5', '120', '5:60']) await attempt(s);
  assert.deepEqual(await stats(), ['0', '0', '0']);
  await attempt('5:00');
  assert.deepEqual(await stats(), ['1', '1', '0']);
  await p.click('#rc-following');
  await attempt('10:38:24');
  await input('17:38');
  await p.click('#rc-next');
  await p.click('#rc-keep');
  await p.click('#rc-switcher button:first-child');
  await attempt('12');
  await attempt('360');
  await p.fill('#rc-answer', '2');
  await p.click('#rc-check');
  assert.deepEqual(await stats(), ['0', '0', '0']);
  await p.fill('#rc-answer2', '1');
  await p.click('#rc-check');
  assert.match(await p.innerText('#rc-feedback'), /270/);
  await p.fill('#rc-answer', '1');
  await p.fill('#rc-answer2', '2');
  await p.click('#rc-check');
  assert.deepEqual(await stats(), ['1', '1', '0']);
  await p.press('#rc-next', 'Escape');
  assert.equal(await field.inputValue(), '19');
  await p.click('[data-coach=checkpoint]');
  assert.equal(await p.inputValue('#rc-answer'), '17:38');
  await p.click('#rc-graph');
  assert.doesNotMatch(await p.innerText('#rc-readout'), /17:38:24/);
  await p.click('#rc-graph');
  await p.click('#rc-hint');
  await p.click('#rc-hint');
  await attempt('17:38:24');
  assert.deepEqual(await stats(), ['1', '1', '0']);
  await p.click('#rc-switcher button:last-child');
  for (const s of ['2', '380', '80', '80', '0', '5']) await attempt(s);
  assert.deepEqual(await stats(), ['1', '1', '1']);
  await attempt('4');
  await p.click('#rc-close');
  assert.equal(await data(p), before);
  await p.reload();
  await p.click('[data-coach=climb]');
  assert.deepEqual(await stats(), ['0', '0', '0']);
  assert.equal(await p.inputValue('#rc-answer'), '');
});

test('Guided running | blank after deletion and unavailable in answer-only mode', async (t) => {
  const p = await visit(t, 'hill');
  await openExerciseMenu(p);
  await p.click('#show-answer-only');
  assert.ok(await p.isHidden('[data-coach=hill]'));
  await openExerciseMenu(p);
  await p.click('#show-practice');
  await p.click('[data-coach=hill]');
  await p.fill('#rc-answer', '12345');
  await p.click('#rc-close');
  p.once('dialog', (dlg) => dlg.accept());
  await p.click('#clear-work');
  await p.waitForFunction(() => document.getElementById('clear-work-status').textContent.includes('dzēsti'));
  assert.equal(await p.locator('#rc-inputs input').count(), 0);
  await p.goto(p.url().split('#')[0] + '#prasme=running.week');
  await p.click('[data-coach=week]');
  await p.click('#rc-switcher button:last-child');
  assert.equal(await p.inputValue('#rc-answer'), '');
});

test('Guided running | changing a variant clears feedback and a peer clear retires the launchers', async (t) => {
  const page = await visit(t, 'pace');
  const other = await page.context().newPage();
  await page.click('[data-coach=pace]');
  for (const answer of ['6:00', '5,5', '11']) {
    await page.fill('#rc-answer', answer);
    await page.press('#rc-answer', 'Enter');
  }
  assert.equal(await page.innerText('#rc-total'), '1');
  assert.match(await page.innerText('#rc-receipt'), /Pamēģini/);
  await page.click('#rc-next');
  await page.click('#rc-change');
  assert.equal(await page.innerText('#rc-receipt'), '');
  assert.equal(await page.innerText('#rc-total'), '1');
  await page.fill('#rc-answer', '773');
  await other.goto(page.url());
  other.once('dialog', (dlg) => dlg.accept());
  await other.click('#clear-work');
  await page.locator('#run-coach').waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#rc-inputs input').count(), 0);
  assert.ok(await page.isDisabled('[data-coach=pace]'));
  assert.ok(await page.isVisible('#run-pace .rc-inactive'));
});

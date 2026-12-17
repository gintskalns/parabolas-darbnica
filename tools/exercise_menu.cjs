'use strict';
const assert = require('node:assert/strict');

// Some tests switch between the full workshop and an illustrated exercise.
// Reveal the same controls a student would, only when that menu is collapsed.
async function openExerciseMenu(page) {
  const toggle = page.locator('#exercise-menu');
  if (!await toggle.isVisible() || await toggle.getAttribute('aria-expanded') === 'true') return false;
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
  return true;
}

async function chooseTheme(page, theme) {
  const opened = await openExerciseMenu(page);
  await page.selectOption('#appearance', theme);
  if (opened) {
    const toggle = page.locator('#exercise-menu');
    await toggle.click();
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
  }
}

module.exports = { openExerciseMenu, chooseTheme };

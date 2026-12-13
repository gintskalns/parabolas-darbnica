// Reuse the process within a test file. Each newPage or newContext still
// creates an isolated profile. Chromium font settings require separate launches.
const {after} = require('node:test');
const {chromium} = require('playwright');
const launches = new Map();

function workshopBrowser(largeText = false) {
  if (!launches.has(largeText)) {
    const args = largeText ? ['--blink-settings=minimumFontSize=21'] : [];
    launches.set(largeText, chromium.launch({args}));
  }
  return launches.get(largeText);
}

after(async () => {
  for (const launch of launches.values()) await (await launch).close();
});

module.exports = {workshopBrowser};

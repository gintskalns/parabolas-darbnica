// Repeatable coefficient choices shared by the Node and Chromium property tests.
function seededIntegers(seed) {
  let state = seed;
  return (min, max) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return min + Math.floor(state / 2**32 * (max-min+1));
  };
}

module.exports = { seededIntegers };

function sameEquation(left, right) {
  return left.length === right.length && left.every((value, i) => value === right[i]);
}

function equationKey(coefficients) {
  return coefficients.join(',');
}

// @include core/draw-item.js

function newParabolas(random) {
  const centers = Array.from({length:21}, (_,i) => i - 10);
  // Katrā četriniekā ir visi trīs sakņu gadījumi. Režģa iedaļas rēķinām veselos skaitļos.
  const signs = [-1, 0, 1, Math.floor(random() * 3) - 1];
  // Jebkuras četras no šīm piecām vērtībām dod abus virzienus un dažādus platumus.
  const availableA = [...leadingCoefficients];
  return Array.from({length: initialSet.length}, () => {
    const a = drawItem(availableA, random);
    const center = drawItem(centers, random);
    const sign = drawItem(signs, random);
    // Zem x ass redzama viena vienība. Tur virsotni turam virs rāmja apakšmalas.
    const maxRadius = a * sign < 0 ? 3 : 5;
    const radius = 2 + Math.floor(random() * (maxRadius - 1));
    const b = -2 * a * center / ticksPerUnit;
    const c = a * (center ** 2 + sign * radius ** 2) / ticksPerUnit ** 2;
    return [a, b, c];
  });
}
function readLevel(value) {
  if (value === 2 || value === '2') return 2;
  if (value === 3 || value === '3') return 3;
  return 1;
}

function integerRootPairs() {
  const pairs = [];
  for (const a of [-2, -1, 1, 2]) {
    for (let left = -4; left < 4; left++) {
      for (let right = left + 1; right <= 4; right++) {
        const gap = right - left;
        const vertexY = -a * (gap / 2) ** 2;
        const b = -a * (left + right);
        const c = a * left * right;
        if (vertexY < -1 || vertexY > 4 || Math.abs(b) > 20 || Math.abs(c) > 20) continue;
        // The other root cases store the axis in ticks too. Half-unit axes use half ticks.
        const center = (left + right) * ticksPerUnit / 2;
        pairs.push({equation:[a,b,c], center, rootCase:-1, gap});
      }
    }
  }
  return pairs;
}

// Construct the remaining pools on the same fifth-unit grid as the graph.
// y = a((x − h)² + offset); negative, zero and positive offsets give 2, 1 and 0 roots.
function simplerParabolas() {
  const pools = {1:integerRootPairs(), 2:[]};
  for (const a of leadingCoefficients) {
    for (let center = -15; center <= 15; center++) {
      for (const offset of [-25,-16,-9,-4,0,4,9,16,25]) {
        const vertexY = a * offset / ticksPerUnit ** 2;
        if (vertexY < -1 || vertexY > 4) continue;
        const b = -2 * a * center / ticksPerUnit;
        const c = a * (center ** 2 + offset) / ticksPerUnit ** 2;
        if (!Number.isInteger(10 * b) || !Number.isInteger(10 * c)) continue;
        const candidate = {equation:[a,b,c], center, rootCase:Math.sign(offset)};
        pools[2].push(candidate);
        const integerDoubleOrNoRoots = offset > 0 || (offset === 0 && center % ticksPerUnit === 0);
        if (candidate.equation.every(Number.isInteger) && integerDoubleOrNoRoots) pools[1].push(candidate);
      }
    }
  }
  return pools;
}
const simplerPools = simplerParabolas();
const simplerEquationKeys = new Set(simplerPools[2].map(item => equationKey(item.equation)));
const integerEquationKeys = new Set(simplerPools[1].map(item => equationKey(item.equation)));
// Reuse the integer-root exercises. Keep both outer intervals visible on the graph.
const symmetryPool = simplerPools[1].filter(({rootCase,equation:[a,b,c]}) =>
  rootCase === -1 && [4,-4].every(x => a*x*x+b*x+c !== 0)).map(({equation}) => ['symmetry', ...equation]);
// The opposite curve is available separately. Each slot has a different root pair.
const initialSymmetry = [[1,-3,2],[-1,0,1],[1,1,-6],[-1,-3,-2]].map(c => ['symmetry', ...c]);
// Wider roots for the classroom comparison, in addition to the original pool.
symmetryPool.push(['symmetry',1,1,-6],['symmetry',-1,-1,6]);
const symmetrySeries = {set:initialSymmetry, solved:new Set()};
function validSymmetry(data) {
  return Array.isArray(data) && data.length === 4 && data[0]==='symmetry' && data.slice(1).every(Number.isInteger) && symmetryPool.some(item => sameEquation(item,data) || item.slice(1).every((n,i)=>n===-data[i+1]));
}
// Keep the last two sets out of the draw, even across a reload.
function balancedSet(target, pool, random = Math.random) {
  // Treat opposite curves as one comparison, even though their signs differ.
  const key = row=>row.slice(1).map(n=>n*Math.sign(row[1])).join(',');
  const recent = [...target.set,...(target.previous || [])].map(key);
  const available = pool.filter(task => !recent.includes(key(task)));
  const signs = [-1,-1,1,1];
  target.previous = target.set;
  return Array.from({length:4}, () => {
    const sign = drawItem(signs,random);
    const chosen = drawItem(available.filter(task => Math.sign(task[1]) === sign),random);
    for (let i=available.length-1;i>=0;i--) if (key(available[i])===key(chosen)) available.splice(i,1);
    return chosen;
  });
}
function newSymmetrySet(random) {
  return balancedSet(symmetrySeries,symmetryPool,random);
}
function fitsLevel(equation, level) {
  if (level === 3 || firstIntegerSet.some(c => sameEquation(c, equation))) return true;
  return (level === 1 ? integerEquationKeys : simplerEquationKeys).has(equationKey(equation));
}
function rootSetFromSeed(level, seed) {
  if (level === 1 && seed === 0) return firstIntegerSet;
  // Keep the 32-bit sequence and draw order stable for previously copied links.
  let state = seed;
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  }
  if (level === 3) return newParabolas(random);
  const available = simplerPools[level];
  const centers = new Set();
  const equations = [];
  for (const rootCase of [-1, 0, 1, drawItem([-1, 0, 1], random)]) {
    const choices = available.filter(item => {
      if (item.rootCase !== rootCase || centers.has(item.center)) return false;
      // Use the double-root slot to guarantee both opening directions and two widths.
      const a = item.equation[0], firstA = equations[0]?.[0];
      return equations.length !== 1 || (a * firstA < 0 && Math.abs(a) !== Math.abs(firstA));
    });
    // In level 1, give each eligible gap the same chance, regardless of its pool size.
    let eligible = choices;
    if (level === 1 && rootCase === -1) {
      const gap = drawItem([...new Set(choices.map(item => item.gap))], random);
      eligible = choices.filter(item => item.gap === gap);
    }
    const chosen = drawItem(eligible, random);
    equations.push(chosen.equation);
    centers.add(chosen.center);
  }
  return Array.from({length:equations.length}, () => drawItem(equations, random));
}
function nextRootSet(level, previous) {
  // Reject a whole candidate so reproducing it never needs the teacher's history.
  let seed = Math.floor(Math.random() * 0xffffffff) + 1;
  for (;;) {
    const set = rootSetFromSeed(level, seed);
    const repeats = set.some(c => previous.some(old => level === 3
      ? c[1] * old[0] === old[1] * c[0] : sameEquation(c, old)));
    if (!repeats) return {seed, set};
    seed = seed === 0xffffffff ? 1 : seed + 1;
  }
}

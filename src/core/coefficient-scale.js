// All three sliders use the same positions, −10 to 10 in tenths.
// Scale the two fixed decimals and each candidate to integers with one
// common power of ten. D changes by a square, so the test stays exact.
function coefficientKinds(coefficients, index) {
  const scale = Math.min(-1,...coefficients.filter((_,i)=>i!==index).map(d=>d.e));
  const terms = coefficients.map((d,i)=>i===index ? 0n : d.n*decimalPower(d.e-scale));
  const step = decimalPower(-1-scale);
  const kinds = [];
  for (let tick = -100; tick <= 100; tick++) {
    terms[index] = BigInt(tick)*step;
    const [a,b,c] = terms;
    if (!a) { kinds.push('other'); continue; }
    const D = b*b - 4n*a*c;
    if (D <= 0n) { kinds.push(D ? 'none' : 'double'); continue; }
    const radical = integerSquareRoot(D);
    kinds.push(radical*radical === D ? 'rational' : 'irrational');
  }
  return kinds;
}
function rationalStop(kind) {
  return kind === 'rational' || kind === 'double';
}
// The frame clock can cross more than one tick and reflect at ±10.
// Visit every newly displayed position in travel order, never the starting tick.
function firstRationalStop(kinds, from, direction, next) {
  let tick = Math.round(from*10);
  const end = Math.round(next.x*10);
  const turn = direction !== next.direction;
  const traverse = (limit,step) => {
    while (step*(limit-tick)>0) {
      tick += step;
      if (rationalStop(kinds[tick+100])) return tick;
    }
  };
  return (turn ? traverse(direction*100,direction) : undefined) ?? traverse(end,next.direction);
}

// Green marks are strictly two distinct rational roots. Compare against
// the exact field (possibly between ticks), not the rounded thumb.
function adjacentRationalTick(kinds, current, direction) {
  for (let tick = -100*direction; Math.abs(tick)<=100; tick+=direction) {
    if (kinds[100+tick] !== 'rational') continue;
    const delta = decimalAdd({n:BigInt(tick),e:-1},decimalTimes(current,-1n));
    if (delta.n*BigInt(direction)>0n) return tick;
  }
}

// A reduced fraction terminates exactly when only factors 2 and 5
// remain in the denominator. Never pass a rounded quotient to the graph.
function terminatingCoefficient(ratio) {
  let denominator = ratio.denominator;
  let {n,e} = ratio;
  for (const factor of [2n,5n]) {
    while (denominator%factor===0n) {
      denominator /= factor;
      n *= 10n/factor;
      e--;
    }
  }
  return denominator===1n ? decimalNormalize(n,e) : null;
}

// Solve D = 0 for ONE coefficient. A missing solution and an exact
// solution that cannot be entered into the decimal field are distinct.
function doubleRootTargets(coefficients,index) {
  const [a,b,c] = coefficients;
  if (index!==0 && !a.n) return {values:[],reason:'linear'};
  if (index===1) {
    const product = decimalTimes(decimalMultiply(a,c),4n);
    if (product.n<0n) return {values:[],reason:'negative'};
    const root = rationalRadical(product);
    if (!root) return {values:[],reason:'radical',product};
    return {values:root.n ? [decimalTimes(root,-1n),root] : [root]};
  }
  if (index===0) {
    if (!c.n && !b.n) return {values:[],reason:'any'};
    if (!c.n || !b.n) return {values:[],reason:'impossible'};
  }
  const ratio = exactQuotient(decimalMultiply(b,b),decimalTimes(index===2?a:c,4n));
  const result = terminatingCoefficient(ratio);
  return result ? {values:[result]} : {values:[],reason:'fraction',ratio};
}

function withinRootScale(value) {
  const magnitude = value.n<0n ? decimalTimes(value,-1n) : value;
  return decimalAdd(magnitude,{n:-10n,e:0}).n<=0n;
}

// Snap distances are visual only. Keep the chosen coefficient exact.
// A double root can share a thumb position with a green tick.
// Give it priority within half a step (3 and 3.025, for example).
function nearestScaleMark(kinds, doubles, position, radius, green) {
  let best, distance = radius;
  function consider(value,kind) {
    const gap = Math.abs(decimalNumber(value)-position);
    if (gap<=distance && (!best || gap<distance)) {
      best = {value,kind};
      distance = gap;
    }
  }
  for (const value of doubles) if (withinRootScale(value)) consider(value,'double');
  if (best && distance<=0.05) return best;
  if (green) {
    for (let i=0;i<kinds.length;i++) {
      if (kinds[i]==='rational') consider(decimalNormalize(BigInt(i-100),-1),'rational');
    }
  }
  return best;
}

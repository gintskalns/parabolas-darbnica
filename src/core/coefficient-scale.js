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

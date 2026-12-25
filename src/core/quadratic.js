function decimalAnalysis(texts){
 const coefficients=texts.map(parseDecimal);
 if(coefficients.some((v,i)=>!Number.isFinite(Number(texts[i]))||(v.n!==0n&&Number(texts[i])===0)))throw new RangeError(DECIMAL_LIMIT);
 const [a,b,c]=coefficients,D=decimalAdd(decimalMultiply(b,b),decimalTimes(decimalMultiply(a,c),-4n));
 return {coefficients,D,sign:D.n<0n?-1:D.n>0n?1:0};
}
function decimalVertex({coefficients:[a,b], D}) {
 return [decimalRatio(decimalTimes(b,-1n),decimalTimes(a,2n)),
         decimalRatio(decimalTimes(D,-1n),decimalTimes(a,4n))];
}
function decimalRoots(analysis){
 const {coefficients:[a,b,c],D,sign}=analysis;
 if(a.n===0n)return b.n===0n?[]:[decimalRatio(decimalTimes(c,-1n),b)];
 if(sign<0)return [];
 if(sign===0)return [decimalRatio(decimalTimes(b,-1n),decimalTimes(a,2n))];
 // Stabilā q formula ar mērogotu kvadrātsakni novērš D overflow/underflow.
 const scale=Math.max(...[a,b,c].filter(v=>v.n!==0n).map(decimalOrder));
 const half=Math.floor(decimalOrder(D)/2);
 const sqrt=Math.sqrt(decimalNumber({n:D.n,e:D.e-2*half}))*10**(half-scale);
 const bs=decimalNumber({n:b.n,e:b.e-scale}),q=-0.5*(bs+(b.n>=0n?1:-1)*sqrt);
 if(!Number.isFinite(q)||q===0)return [NaN,NaN];
 const qd=parseDecimal(String(q));qd.e+=scale;
 return [decimalRatio(qd,a),decimalRatio(c,qd)];
}
function exactPolynomialValue([a,b,c],x){
 return decimalAdd(decimalAdd(decimalMultiply(a,decimalMultiply(x,x)),decimalMultiply(b,x)),c);
}
function decimalPointValue(texts,xText){
 const {coefficients}=decimalAnalysis(texts),x=parseDecimal(xText);
 if(x.n!==0n&&Number(xText)===0)throw new RangeError(DECIMAL_LIMIT);
 return exactPolynomialValue(coefficients,x);
}
function decimalPoint(texts,xText){
 return decimalFinite(decimalPointValue(texts,xText));
}
// @section rational-roots
// Newton iteration with integer division. A decimal has a rational square root
// exactly when its significand is a square after making the exponent even.
function rationalRadical(D) {
  if (D.n === 0n) return D;
  const odd = Math.abs(D.e % 2);
  const n = D.n * (odd ? 10n : 1n);
  const root = integerSquareRoot(n);
  return root * root === n ? decimalNormalize(root, (D.e - odd) / 2) : null;
}
function integerSquareRoot(n) {
  if (n === 0n) return n;
  let root = 1n << BigInt(Math.ceil(n.toString(2).length / 2));
  for (;;) {
    const next = (root + n / root) / 2n;
    if (next >= root) break;
    root = next;
  }
  return root;
}
function exactQuotient(top, bottom) {
  const scale = top.e - bottom.e;
  let n = top.n * decimalPower(Math.max(0,scale));
  let d = bottom.n * decimalPower(Math.max(0,-scale));
  if (d < 0n) { n = -n; d = -d; }
  const gcd = decimalGcd(n < 0n ? -n : n, d);
  return {...decimalNormalize(n/gcd,0), denominator:d/gcd};
}
function rationalQuadraticRoots({coefficients:[a,b], sign}, radical) {
  const minusB = decimalTimes(b,-1n), divisor = decimalTimes(a,2n);
  const roots = [exactQuotient(decimalAdd(minusB,radical),divisor)];
  if (sign > 0) roots.push(exactQuotient(decimalAdd(minusB,decimalTimes(radical,-1n)),divisor));
  return roots;
}

// Called only for D > 0 and irrational √D. Remove the common decimal
// factor first, then halve the formula for even B. The divisor is positive.
function irrationalForm(coefficients) {
  const scale = Math.min(...coefficients.map(c => c.e));
  const terms = coefficients.map(c => c.n * decimalPower(c.e - scale));
  const gcd = terms.reduce((g,n) => decimalGcd(g,n < 0n ? -n : n),0n);
  const [a,b,c] = terms.map(n => n / (terms[0] < 0n ? -gcd : gcd));
  return b % 2n === 0n
    ? {center:-b/2n, radicand:b*b/4n - a*c, divisor:a, factor:decimalNormalize(gcd*2n,scale)}
    : {center:-b, radicand:b*b - 4n*a*c, divisor:2n*a, factor:decimalNormalize(gcd,scale)};
}

// Round (center ± √radicand) / divisor directly to units of 10^-places.
// The radical is never integral, so floor(-√n) = -floor(√n)-1.
// Do the subtraction before division to avoid cancellation near zero.
function irrationalUnits(form, places, rounding = true) {
  const scale = 2n * decimalPower(places);
  const root = integerSquareRoot(form.radicand * scale * scale);
  const denominator = 2n * form.divisor;
  return [-root - 1n, root].map(offset => {
    const n = form.center * scale + offset;
    if (!rounding) return (n < 0n ? n + 1n : n) / denominator;
    const shifted = n + form.divisor;
    return (shifted < 0n ? shifted - denominator + 1n : shifted) / denominator;
  });
}
function irrationalPractice(coefficients, requested = 4) {
  const form = irrationalForm(coefficients);
  const choices = [];
  for (let p = 2; p <= 16; p++) {
    // Never let one answer meet both tolerances, even across a rounding boundary.
    if (4n * form.radicand * decimalPower(2*p) > form.divisor**2n) choices.push(p);
    if (p >= 6 && choices.length) break;
  }
  if (!choices.length) throw new RangeError('Saknes ir pārāk tuvas, lai tās atšķirtu ar 16 cipariem aiz komata.');
  const places = choices.find(p => p >= requested) ?? choices.at(-1);
  return {form,choices,places,units:irrationalUnits(form,places)};
}

// Compare the two exact endpoints x ± ½·10^-p against a radical, without
// converting the submitted decimal or fraction to a binary floating point.
function matchesIrrational(value, practice, index) {
  const {form,places} = practice;
  const n = value.n * decimalPower(Math.max(value.e,0));
  const d = (value.denominator ?? 1n) * decimalPower(Math.max(-value.e,0));
  const scale = 2n * decimalPower(places);
  const center = (n * form.divisor - d * form.center) * scale * (index ? 1n : -1n);
  const margin = d * form.divisor;
  const squared = form.radicand * (scale*d)**2n;
  const low = center - margin, high = center + margin;
  return high > 0n && high*high > squared && (low <= 0n || low*low < squared);
}
function rootDecimal(units, places) {
  const digits = String(units < 0n ? -units : units).padStart(places + 1,'0');
  return (units < 0n ? '−' : '') + digits.slice(0,-places) + ',' + digits.slice(-places);
}
function exactIrrationalText({center,radicand,divisor}, index) {
  const sign = index ? '+' : '−';
  const numerator = (center ? String(center).replace('-','−') + ' ' + sign + ' ' : index ? '' : '−') + '√' + radicand;
  if (divisor === 1n) return numerator;
  return (center ? '(' + numerator + ')' : numerator) + '/' + divisor;
}

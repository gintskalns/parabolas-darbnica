const superscriptDigits = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const maxPolynomialDegree = 99;
function coefficientList(powers) {
 const degree = Math.max(0, ...[...powers.keys()].filter(power => powers.get(power).n !== 0n));
 const coefficients = Array.from({length:degree+1}, (_,i) => powers.get(degree-i) ?? parseDecimal('0'));
 if (!coefficients.every(c => Number.isFinite(decimalFinite(c)))) throw new Error(DECIMAL_LIMIT);
 return coefficients;
}

// Store P(x) and Q(1/x) separately, so like powers can be added exactly.
function readPowerSum(expression, degreeLimit = maxPolynomialDegree) {
 if (expression.endsWith('/')) throw new Error('Aiz dalīšanas zīmes ieraksti saucēju, piemēram, x vai x^2.');
 if (expression.endsWith('-')) throw new Error('Aiz mīnusa zīmes trūkst locekļa.');
 if (expression.endsWith('+')) throw new Error('Aiz plusa zīmes trūkst locekļa.');

 // Split only at term boundaries. Spaces inside a number must not join its digits.
 const terms = expression.split(/(?=[+-])/);
 const whole = new Map();
 const fractions = new Map();
 for (const term of terms) {
  const typed = term.trim().replace(/x2$/i, 'x^2').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g,
   digits => '^' + [...digits].map(digit => superscriptDigits.indexOf(digit)).join(''));
  const match = /^([+-]?)\s*(\d+(?:\.\d+)?|\.\d+)?\s*(?:(\/\s*)?(x)(?:\s*\^\s*(\d+))?)?$/i.exec(typed);
  if (typed.includes('/') && (!match || !match[2] || !match[3])) {
   throw new Error('Daļu raksti kā skaitli, dalītu ar x vai x pakāpi, piemēram, 2/x vai 2/x^3.');
  }
  if (!match || (!match[2] && !match[4])) {
   throw new Error('Pārbaudi locekli «' + term.trim() + '». Pakāpei lieto veselu skaitli no 0 līdz ' + degreeLimit + ', piemēram, x^' + Math.min(3,degreeLimit) + '.');
  }
  const [, sign, number, division, variable, exponent] = match;
  const power = variable ? Number(exponent ?? 1) : 0;
  if (degreeLimit === 2 && power > degreeLimit) throw new Error('Vienādojumā atbalstītas pakāpes līdz 2.');
  if (division && power === 0) throw new Error('Saucējā lieto pozitīvu x pakāpi. Ja saucējs ir 1, ieraksti tikai skaitītāju.');
  if (power > maxPolynomialDegree) throw new Error('Lielākā atbalstītā pakāpe ir ' + maxPolynomialDegree + '.');
  const coefficient = parseDecimal(sign + (number || '1'));
  const powers = division ? fractions : whole;
  powers.set(power, decimalAdd(powers.get(power) ?? parseDecimal('0'), coefficient));
 }
 return {coefficients:coefficientList(whole), reciprocal:fractions.size ? coefficientList(fractions) : null};
}

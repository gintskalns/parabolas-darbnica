const ticksPerUnit = 5;
function practiceExercise(coefficients) {
  const exercise = decimalAnalysis(coefficients);
  // Noapaļojumu līdz režģa iedaļai pieņemam tikai tad, ja precīza ievietošana dod nulli.
  exercise.roots = decimalRoots(exercise).map(root => {
    const gridRoot = Math.round(root * ticksPerUnit) / ticksPerUnit;
    return decimalPoint(coefficients, String(gridRoot)) === 0 ? gridRoot : root;
  });
  return exercise;
}
// @include core/quadratic.js#rational-roots
function exerciseForWork(work) {
  if (!work.own) return practiceExercise((work.symmetry ? work.symmetry.slice(1) : work.coefficients).map(String));
  const exercise = decimalAnalysis(work.coefficients);
  const [a,b,c] = exercise.coefficients;
  if (!a.n) throw new Error('Kvadrātfunkcijai vajadzīgs a ≠ 0.');
  let exactRoots = [];
  // With b = 0, x² = r exactly when c = −a·r.
  const radicand = b.n === 0n ? [2n,3n,5n].find(r => decimalSame(c,decimalTimes(a,-r))) : undefined;
  if (radicand !== undefined) {
    // The + branch of the quadratic formula changes sign when 2a is negative.
    exactRoots.push({radicand, negative:a.n < 0n}, {radicand, negative:a.n > 0n});
  } else if (exercise.sign >= 0) {
    const radical = rationalRadical(exercise.D);
    exactRoots = radical ? rationalQuadraticRoots(exercise, radical) : undefined;
  }
  if (!exactRoots || radicand !== undefined) {
    exercise.irrational = irrationalPractice(exercise.coefficients,work.rootPlaces);
  }
  // The graph uses floating-point coordinates. Grading compares exact values.
  const roots = !exactRoots ? decimalRoots(exercise) : exactRoots.map(r => r.radicand === undefined ? decimalRatio(r,{n:r.denominator,e:0}) :
    (r.negative ? -1 : 1) * Math.sqrt(Number(r.radicand)));
  const exactVertex = [exactQuotient(decimalTimes(b,-1n),decimalTimes(a,2n)),
    exactQuotient(decimalTimes(exercise.D,-1n),decimalTimes(a,4n))];
  if (![...roots,...decimalVertex(exercise)].every(Number.isFinite)) throw new RangeError(DECIMAL_LIMIT);
  return {...exercise, roots, exactRoots, exactVertex};
}
const leadingCoefficients = [-2, -1, 0.5, 1, 2];
const initialSet = [[1,-3,2], [0.5,1,0.5], [2,0,1], [-2,0,2]];
// Vecajos saglabātajos mēģinājumos vietas numurs attiecas uz sākotnējo komplektu.
const legacyInitialSet = [[1,-3,2], [1,2,1], [1,0,1], [1,-1.4,0.4]];
const practiceCoordinates = [-3,-2,-1,1,2,3];
const initialPoints = [[2,-3], [-2,-1], [-1,3], [2,2]];
const firstIntegerSet = [[1,-3,2], [1,2,1], [2,-4,4], [-2,0,2]];
// Seed zero identifies the familiar first level's fixed starter.
const rootsSeries = {set:firstIntegerSet, level:1, seed:0, solved:new Set()};

 function grade(task) {
  if (task.lesson === polynomialConstruction.task.lesson) return polynomialConstruction.assess(response()).status;
  if (task.lesson) return polynomialMultiplicity.assess(response(),behaviorAtRoots).status;
  if (task.behavior) {
   const selected = response().split(';');
   const roots = behaviorAtRoots(task);
   if (roots.some((_,i) => !Object.hasOwn(predictionLabels, selected[i]))) return 'invalid';
   return roots.every(({expected},i) => selected[i] === expected) ? 'correct' : 'incorrect';
  }
  if (task.candidates) {
   if (!response()) return 'invalid';
   const expected = rootsOf(task).map(exampleNumber).join('; ');
   return response() === expected ? 'correct' : 'incorrect';
  }
  const y = polynomialValue(task.coefficients, task.x);
  try { return practiceNumberEquals(parsePracticeNumber(response()), parseDecimal(String(y))) ? 'correct' : 'incorrect'; }
  catch { return 'invalid'; }
 }

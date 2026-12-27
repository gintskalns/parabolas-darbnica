 function rootsOf(task) {
  return task.candidates.filter(x => polynomialValue(task.coefficients, x) === 0);
 }
 function behaviorAtRoots(task) {
  const roots = rootsOf(task);
  // Sample on each side without reaching the neighboring root.
  const step = Math.min(1, Math.abs(roots[1]-roots[0])/2);
  return roots.map(root => {
   const left = polynomialValue(task.coefficients, root-step);
   const right = polynomialValue(task.coefficients, root+step);
   return {root, step, left, right, expected:Math.sign(left) === Math.sign(right) ? 'touch' : 'cross'};
  });
 }

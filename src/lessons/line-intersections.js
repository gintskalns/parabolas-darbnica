// Equating 4/x and −x + b gives x² − bx + 4 = 0. Its roots are nonzero.
function lineIntersections(b) {
  const analysis = decimalAnalysis(['1', String(-b), '4']);
  const roots = decimalRoots(analysis).sort((left, right) => left - right);
  const points = roots.map(x => ({x, y:4/x}));
  return {d:decimalNumber(analysis.D), points};
}

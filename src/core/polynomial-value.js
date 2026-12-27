function polynomialValue(coefficients, x) {
 return coefficients.reduce((sum, coefficient) => sum * x + coefficient, 0);
}

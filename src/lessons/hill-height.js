// Distances q and x are in kilometres, and the elevation is in metres.
function hillHeight([q,c], x) {
  return 300 + c*x*(2*q-x);
}

// h(x) = 300 + 2qc x − c x². Distance q is in km, elevation in metres.
function hillResults([q,c]) {
  const up = c*q*q, down = c*(4-q)**2;
  return [q,300+up,up,down,up-down,up/(10*q)];
}

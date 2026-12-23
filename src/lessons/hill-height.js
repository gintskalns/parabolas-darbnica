// Distances q and x are in kilometres, and the elevation is in metres.
function hillHeight([q,c], x) {
  return 300 + c*x*(2*q-x);
}

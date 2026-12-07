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

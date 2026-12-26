// Use the workshop's exact decimal parser. Thousandths and their pairwise
// products (at most 2 * 10^12) are safe integers, even for near-parallel lines.
const lineMath = (() => {
  function parse(text) {
    const source = text.trim().replace(/^y\s*=\s*/i,'').replace(/−/g,'-')
      .replace(/,/g,'.').replace(/(\d)\s*[*·]\s*(?=x)/gi,'$1');
    const invalid = 'Raksti taisni, piemēram, y = 2x − 3, vai skaitli.';
    if (!source || source.length>60 || /(?:x\s*\^?\s*\d|[²³⁰¹⁴⁵⁶⁷⁸⁹])/i.test(source)) throw new Error(invalid);
    let sum;
    try { sum = readPowerSum(source,1); } catch { throw new Error(invalid); }
    if (sum.reciprocal || sum.coefficients.length>2) throw new Error(invalid);
    const [B,K=0] = sum.coefficients.reverse().map(value => {
      if (value.e < -3 || Math.abs(decimalNumber(value))>1000) {
        throw new Error('Lieto k un b no −1000 līdz 1000 ar ne vairāk kā trim cipariem aiz komata.');
      }
      return Number(value.n * decimalPower(value.e+3));
    });
    return {K,B,k:K/1000,b:B/1000};
  }
  function ratio(n,d) {
    if (d<0) { n=-n; d=-d; }
    let a=Math.abs(n), b=d;
    while (b) [a,b]=[b,a%b];
    n/=a; d/=a;
    const label=1000000%d===0 ? number(n/d) : number(n)+'/'+number(d);
    return {value:n/d,label};
  }
  function meet(a,b) {
    const dk=a.K-b.K;
    if (!dk) return {kind:a.B===b.B ? 'coincident' : 'parallel'};
    const x=ratio(b.B-a.B,dk), y=ratio(a.K*b.B-b.K*a.B,dk*1000);
    return {kind:'point',x:x.value,y:y.value,label:'('+x.label+'; '+y.label+')'};
  }
  function number(value) {
    return String(Number(value.toFixed(7))).replace('.',',').replace('-','−');
  }
  function formula(k,b) {
    const slope=k===1 ? 'x' : k===-1 ? '−x' : number(k)+'x';
    return 'y = '+(!k ? number(b) : !b ? slope : slope+(b>0?' + ':' − ')+number(Math.abs(b)));
  }
  return {parse,meet,number,formula,ratio};
})();

const domainPool = [-1,-4,-9,-16,-25,-36,-49,-64,1,2,3,4,5,6,7,8]
  .flatMap(k => [domainTask(k),['domain',k,1],['domain',k,2],['domain',k,-1]]);
function validDomain(task) {
 return Array.isArray(task) && domainPool.some(item=>sameEquation(item,task));
}
function newDomainSet(random = Math.random) {
 // Vary k as well as the shift. Do not select the same k twice in one set.
 const recent = [...domainSeries.set,...(domainSeries.previous || [])];
 const choices = [...new Set(domainPool.map(([,k])=>k))].filter(k=>!recent.some(row=>row[1]===k));
 const signs = [-1,-1,1,1];
 domainSeries.previous = domainSeries.set;
 const ks = Array.from({length:4},()=>{
   const sign = drawItem(signs,random);
   const k = drawItem(choices.filter(n=>Math.sign(n)===sign),random);
   choices.splice(choices.indexOf(k),1);
   return k;
 });
 return ks.map((k,i)=>drawItem(domainPool.filter(row=>row[1]===k && (i<2 ? row.length===2 : row.length===3)),random));
}
function shiftedX(h) {
 return !h ? 'x' : 'x '+(h>0?'−':'+')+' '+Math.abs(h);
}
function domainTerms(k,h) {
 const expression = shiftedX(h);
 const factor = h ? '('+expression+')' : expression;
 const sign = k<0 ? ' − ' : ' + ';
 const fraction = Math.abs(k)+'/'+factor;
 return {expression,factor,sign,fraction};
}
function domainExpression(k,h=0) {
 const {expression,sign,fraction} = domainTerms(k,h);
 return expression+sign+fraction;
}
function domainRoots(k,h=0) { return k<0 ? [h-Math.sqrt(-k),h+Math.sqrt(-k)] : []; }

function polynomialText(coefficients,scientific=false,operand='x'){
 const terms=[];
 coefficients.forEach((coefficient,index)=>{
  if(coefficient.n===0n)return;
  const negative=coefficient.n<0n;
  const digits=(negative?-coefficient.n:coefficient.n).toString();
  const magnitude=workedDecimal({n:negative?-coefficient.n:coefficient.n,e:coefficient.e},scientific);
  const unit=coefficient.e===0&&digits==='1';
  const power=coefficients.length-1-index;
  const exponent=power>1?[...String(power)].map(digit=>superscriptDigits[Number(digit)]).join(''):'';
  const variable=power?operand+exponent:'';
  let separator='';
  if(variable&&!unit){
   if(operand!=='x')separator='·';
   else if(magnitude.includes(' × '))separator=' · ';
  }
  const term=(variable&&unit?'':magnitude)+separator+variable;
  terms.push((terms.length?(negative?' − ':' + '):(negative?'−':''))+term);
 });
 return terms.join('')||'0';
}

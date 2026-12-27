// Use the exact decimal for substitutions, even when its Number loses digits.
function workedDecimal(value,scientific=true){
 const digits=(value.n<0n?-value.n:value.n).toString();
 const order=digits.length-1+value.e,position=order+1;
 let magnitude;
 if(scientific&&(order<-6||order>=9)){
  const mantissa=digits.length===1?digits:digits[0]+'.'+digits.slice(1);
  magnitude=mantissa+' × 10^'+String(order).replace('-','−');
 }else if(value.e>=0)magnitude=digits+'0'.repeat(value.e);
 else if(position>0)magnitude=digits.slice(0,position)+'.'+digits.slice(position);
 else magnitude='0.'+'0'.repeat(-position)+digits;
 return (value.n<0n?'−':'')+magnitude;
}

// Ierobežota decimālā aritmētika: ne vairāk kā 160 ciparu un |eksponents| <= 400.
// Iekšējās pakāpes ir ierobežotas; netiek lietots epsilon vai displeja precizitāte.
const DECIMAL_LIMIT='Precīzais aprēķins pārsniedz skaitliskās robežas (līdz 160 ciparu rakstzīmēm, eksponents no −400 līdz 400 un attēlojamas nenulles vērtības).';
function decimalPower(n){if(!Number.isInteger(n)||n<0||n>4096)throw new RangeError(DECIMAL_LIMIT);return 10n**BigInt(n);}
function decimalNormalize(n,e){if(n===0n)return {n:0n,e:0};while(n%10n===0n){n/=10n;e++;}return {n,e};}
// Salīdzinām normalizētos decimālos skaitļus, nevis valueAsNumber noapaļojumu.
function decimalSame(a,b){return a.n===b.n&&a.e===b.e;}
function parseDecimal(text){
 if(text.length>256)throw new RangeError(DECIMAL_LIMIT);
 const m=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/.exec(text);
 if(!m)throw new RangeError(DECIMAL_LIMIT);
 const fraction=m[3]??m[4]??'',digits=(m[2]??'')+fraction,exponent=Number(m[5]??0);
 if(digits.length>160||!Number.isInteger(exponent)||Math.abs(exponent)>400)throw new RangeError(DECIMAL_LIMIT);
 return decimalNormalize((m[1]==='-'?-1n:1n)*BigInt(digits),exponent-fraction.length);
}
function decimalAdd(a,b){const e=Math.min(a.e,b.e);return decimalNormalize(a.n*decimalPower(a.e-e)+b.n*decimalPower(b.e-e),e);}
function decimalMultiply(a,b){return decimalNormalize(a.n*b.n,a.e+b.e);}
function decimalTimes(a,k){return decimalNormalize(a.n*k,a.e);}
function decimalNumber(a){return Number(a.n.toString()+'e'+a.e);}
function decimalOrder(a){return (a.n<0n?-a.n:a.n).toString().length-1+a.e;}
function decimalRaw(a){const v=decimalNumber(a);return Number.isFinite(v)&&(v!==0||a.n===0n)?String(v):a.n.toString()+'e'+a.e;}
function decimalFinite(a){const v=decimalNumber(a);return Number.isFinite(v)&&(v!==0||a.n===0n)?v:NaN;}
function decimalGcd(a,b){while(b!==0n){const t=a%b;a=b;b=t;}return a;}
// Dalījumiem ar galīgu decimālo pierakstu Number saņem precīzo virkni (piem., -7e-1).
function decimalRatio(a,b){
 if(b.n===0n)return NaN;
 let n=a.n,d=b.n,e=a.e-b.e;if(n===0n)return 0;
 const sign=(n<0n)!==(d<0n)?-1n:1n;n=n<0n?-n:n;d=d<0n?-d:d;
 const gcd=decimalGcd(n,d);n/=gcd;d/=gcd;
 let rest=d,twos=0,fives=0;
 while(rest%2n===0n){rest/=2n;twos++;}
 while(rest%5n===0n){rest/=5n;fives++;}
 if(rest===1n){const k=Math.max(twos,fives);return decimalFinite(decimalNormalize(sign*n*2n**BigInt(k-twos)*5n**BigInt(k-fives),e-k));}
 // Bezgalīgam dalījumam pietiek ar 40 nozīmīgajiem cipariem peldošā komata tuvinājumam.
 let order=n.toString().length-d.toString().length;
 if(order>=0?n<d*decimalPower(order):n*decimalPower(-order)<d)order--;
 const shift=39-order,q=shift>=0?n*decimalPower(shift)/d:n/(d*decimalPower(-shift));
 return decimalFinite(decimalNormalize(sign*q,e-shift));
}

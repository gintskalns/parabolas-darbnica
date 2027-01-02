// School arithmetic for the calculator: fractions, percent, powers, roots, angles, logarithms and one x.
// It knows nothing about any page or window.
//
// schoolMath.calculate(text,{radians,x,soft,complex}) → soft: the text continues a rounded answer
//   complex: i may be used and √(−4) is 2i. Without it nothing changes: √(−4) has no answer
//   {value,approx,exact,mixed,carry,note,complex} or throws a message for the pupil
//   value  decimal text, approx tells whether it was rounded
//   exact  an exact form worth showing (⟦13¦10⟧, 2√3, π), or ''
//   mixed  the same fraction as a mixed number, or ''
//   carry  text that continues the calculation without losing accuracy
//   kept   true when carry is exact although the answer itself is rounded: ³√(5)
//   note   for 560−37%: what the percentage itself was; for complex roots: which of the values this is
//   complex  the real and the imaginary part as text, when there is an imaginary one
//   unit   '°' when the answer is an angle in degrees, otherwise missing
// schoolMath.steps(text,{radians,x,complex}) → [{sign,text,why}] from the first line to the answer
//   why: not a next line but the check behind the line above, such as (1+i)² = 1+2i+i² = 2i after √(2i) = 1+i
// schoolMath.hasX(text), schoolMath.hasI(text)
// schoolMath.signSlip(text,complex,settled) → {meant,text} when another reading was probably meant, otherwise null
// schoolMath.otherUnit(text,{radians,x,complex}) → 'DEG' or 'RAD' when the other angle unit was probably meant, otherwise ''
// schoolMath.mistake(text,complex) → what is missing in a text that cannot be read
// ⟦a¦b⟧ in exact, mixed and steps means a fraction written with a bar.
const schoolMath=(()=>{
  const small='⁰¹²³⁴⁵⁶⁷⁸⁹',low='₀₁₂₃₄₅₆₇₈₉';
  const plain=(text,set)=>[...text].map(c=>set.indexOf(c)).join('');
  const raised=n=>[...String(n)].map(c=>c==='-'||c==='−'?'⁻':small[c]).join('');
  const stop=text=>{throw Error(text)};
  const big='Skaitlis ir par lielu.',tiny='Skaitlis ir par mazu.';

  /* ---------- values ----------
     [n,d]            exact fraction, d > 0
     {pi:[n,d]}       exact multiple of π
     {rt:[n,d],k}     exact multiple of √k, k > 1 without square factors
     number           rounded
     {re,im}          complex: two of the values above, im is never 0 */
  const abs=n=>n<0n?-n:n;
  const gcd=(a,b)=>{a=abs(a);b=abs(b);while(b)[a,b]=[b,a%b];return a};
  const cut=([n,d])=>{const g=gcd(n,d)||1n;return d<0n?[-n/g,-d/g]:[n/g,d/g]};
  const exact=Array.isArray,ratio=v=>{
    const a=Number(v[0]),b=Number(v[1]);
    if(Number.isFinite(a)&&Number.isFinite(b))return a/b;
    // Both parts can be too long for a double although the fraction is not.
    const drop=BigInt(Math.max(0,Math.min(abs(v[0]).toString().length,v[1].toString().length)-20));
    return Number(v[0]/10n**drop)/Number(v[1]/10n**drop);
  };
  const num=v=>exact(v)?ratio(v):v.pi?ratio(v.pi)*Math.PI:v.rt?ratio(v.rt)*Math.sqrt(Number(v.k)):v;
  const real=n=>Number.isFinite(n)?n:stop(big);
  const both=(a,b)=>exact(a)&&exact(b),sameRoot=(a,b)=>a.rt&&b.rt&&a.k===b.k;
  // pi() and surd() already turn a zero coefficient into [0n,1n]. A small nonzero one can underflow in num().
  const zero=v=>exact(v)?!v[0]:v===0,negative=v=>typeof v==='number'?v<0:(v.pi||v.rt||v)[0]<0n;
  const pi=v=>v[0]?{pi:v}:[0n,1n],surd=(v,k)=>!v[0]?[0n,1n]:k===1n?v:{rt:v,k};
  const minus=v=>exact(v)?[-v[0],v[1]]:v.pi?{pi:minus(v.pi)}:v.rt?{rt:minus(v.rt),k:v.k}:-v;
  const add=(a,b)=>both(a,b)?cut([a[0]*b[1]+b[0]*a[1],a[1]*b[1]]):a.pi&&b.pi?pi(add(a.pi,b.pi)):
    sameRoot(a,b)?surd(add(a.rt,b.rt),a.k):zero(a)?b:zero(b)?a:real(num(a)+num(b));
  const times=(a,b)=>both(a,b)?cut([a[0]*b[0],a[1]*b[1]]):a.pi&&exact(b)?pi(times(a.pi,b)):a.rt&&exact(b)?surd(times(a.rt,b),a.k):
    exact(a)&&(b.pi||b.rt)?times(b,a):a.rt&&b.rt?rootTimes(a,b):real(num(a)*num(b));
  const over=(a,b)=>zero(b)?stop('Ar nulli dalīt nedrīkst.'):both(a,b)?cut([a[0]*b[1],a[1]*b[0]]):
    a.pi&&exact(b)?pi(over(a.pi,b)):a.pi&&b.pi?over(a.pi,b.pi):a.rt&&exact(b)?surd(over(a.rt,b),a.k):
    // 1/√2 = √2/2
    b.rt&&(exact(a)||a.rt)?over(times(a,{rt:b.rt,k:b.k}),times({rt:b.rt,k:b.k},{rt:b.rt,k:b.k})):real(num(a)/num(b));
  function rootTimes(a,b){
    const r=times(a.rt,b.rt);
    if(a.k===b.k)return times(r,[a.k,1n]);
    const s=squares(a.k*b.k);
    return s?surd(times(r,[s[0],1n]),s[1]):real(num(a)*num(b));
  }
  // 12 = 2²·3 → [2,3]. Larger numbers would take too long for a key press.
  function squares(n){
    if(n>10n**12n)return null;
    let m=Number(n),c=1;
    for(let i=2;i*i<=m&&i<=1e4;i++)while(m%(i*i)===0){m/=i*i;c*=i}
    const w=Math.round(Math.sqrt(m));
    if(w>1&&w*w===m){c*=w;m=1}
    return [BigInt(c),BigInt(m)];
  }
  function whole(n,k){
    const x=BigInt(Math.round(Number(n)**(1/k)));
    for(const y of [x-1n,x,x+1n])if(y>=0n&&y**BigInt(k)===n)return y;
    return null;
  }
  function root(v,k){
    if(k%2===0&&negative(v))stop(k===2?'No negatīva skaitļa kvadrātsakni izvilkt nevar.':'No negatīva skaitļa šo sakni izvilkt nevar.');
    if(exact(v)&&abs(v[0])<10n**30n&&v[1]<10n**30n){
      const a=whole(abs(v[0]),k),b=whole(v[1],k);
      if(a!==null&&b!==null)return [v[0]<0n?-a:a,b];
      if(k===2){const s=squares(v[0]*v[1]);if(s)return surd(cut([s[0],v[1]]),s[1])}
    }
    const x=real(num(v));
    return k===2?Math.sqrt(x):k===3?Math.cbrt(x):x<0?-((-x)**(1/k)):x**(1/k);
  }
  function raise(a,b){
    if(zero(a)&&num(b)<=0)stop(zero(b)?'0 nulltajā pakāpē nav noteikts.':'Ar nulli dalīt nedrīkst.');
    if(exact(b)&&b[1]===1n){
      const k=abs(b[0]);
      if(a.rt&&k<=60n){
        const half=raise([a.k,1n],[k/2n,1n]),r=times(raise(a.rt,[k,1n]),half),v=k%2n?surd(r,a.k):r;
        return b[0]<0n?over([1n,1n],v):v;
      }
      if(!exact(a))return real(num(a)**Number(b[0]));
      const size=Math.max(abs(a[0]).toString().length,a[1].toString().length);
      if(k*BigInt(size)<=2000n){const [n,d]=[a[0]**k,a[1]**k];return b[0]<0n?cut([d,n]):[n,d]}
      return real(num(a)**Number(b[0]));
    }
    if(negative(a))stop('Negatīvu skaitli tā kāpināt nevar.');
    // 8^(1/3) is the cube root of 8.
    if(both(a,b)&&b[1]<=12n&&abs(b[0])<=24n)return root(raise(a,[b[0],1n]),Number(b[1]));
    return real(num(a)**num(b));
  }
  // The angles of the school table keep their exact values.
  const Q=(n,d=1)=>[BigInt(n),BigInt(d)],R=(k,d)=>({rt:Q(1,d),k:BigInt(k)});
  const sines={0:Q(0),30:Q(1,2),45:R(2,2),60:R(3,2),90:Q(1),120:R(3,2),135:R(2,2),150:Q(1,2)};
  const tangents={0:Q(0),30:R(3,3),45:Q(1),60:R(3,1),120:minus(R(3,1)),135:Q(-1),150:minus(R(3,3))};
  function angle(name,v,radians){
    let deg=radians?v.pi?times(v.pi,[180n,1n]):zero(v)?[0n,1n]:null:exact(v)?v:null;
    let x=radians?num(v):num(v)%360*Math.PI/180;
    if(deg){
      const turn=360n*deg[1];
      deg=cut([((deg[0]%turn)+turn)%turn,deg[1]]);
      if(name==='cos'){deg=cut([(deg[0]+90n*deg[1])%turn,deg[1]]);name='sin'}
      const key=deg[1]===1n?Number(deg[0]):-1;
      if(name==='tg'&&(key===90||key===270))stop('Šim leņķim tg nav noteikts.');
      const known=key<0?undefined:(name==='tg'?tangents:sines)[key%180];
      if(known!==undefined)return name==='sin'&&key>=180?minus(known):known;
      x=ratio(deg)*Math.PI/180;
    }
    return real(name==='sin'?Math.sin(x):name==='cos'?Math.cos(x):Math.tan(x));
  }
  const same=(a,b)=>both(a,b)?a[0]===b[0]&&a[1]===b[1]:!!sameRoot(a,b)&&same(a.rt,b.rt);
  function inverse(name,v,radians){
    const x=num(v);
    if(name!=='tg'&&Math.abs(x)>1)stop(name+'⁻¹ der skaitļiem no −1 līdz 1.');
    let known;
    const size=x<0?minus(v):v;
    for(const [deg,y] of Object.entries(name==='tg'?tangents:sines))if(deg<=90&&(exact(y)||y.rt)&&same(y,size))known=+deg;
    if(known!==undefined){
      if(x<0)known=-known;
      if(name==='cos')known=90-known;
      return radians?pi(cut([BigInt(known),180n])):[BigInt(known),1n];
    }
    const a=name==='sin'?Math.asin(x):name==='cos'?Math.acos(x):Math.atan(x);
    return radians?a:a*180/Math.PI;
  }
  function logarithm(v,base){
    if(zero(v)||negative(v))stop('Logaritms ir tikai pozitīviem skaitļiem.');
    if(!num(v))stop(tiny);
    if(exact(v)&&v[0]===v[1])return [0n,1n];
    if(!base)return v===Math.E?[1n,1n]:Math.log(real(num(v)));
    const x=base===10?Math.log10(num(v)):Math.log(num(v))/Math.log(base);
    // log₂ 8 is 3 and log₈ 2 is 1/3: check the candidate with whole numbers.
    if(exact(v)&&Math.abs(x)<400)for(let q=1n;q<=6n;q++){
      const p=BigInt(Math.round(x*Number(q))),power=BigInt(base)**abs(p),[n,d]=[v[0]**q,v[1]**q];
      if(p>0n?d===1n&&n===power:n===1n&&d===power)return cut([p,q]);
    }
    return real(x);
  }
  function factorial(v){
    if(!exact(v)||v[1]!==1n||v[0]<0n)stop('n! rēķina tikai veseliem skaitļiem no 0.');
    if(v[0]>200n)stop(big);
    let n=1n;for(let k=2n;k<=v[0];k++)n*=k;
    return [n,1n];
  }

  /* ---------- complex numbers ----------
     The functions above know only real numbers. These add a second part where there is one. */
  const cx=v=>v.im!==undefined,O=[0n,1n],I={re:O,im:[1n,1n]};
  const Re=v=>cx(v)?v.re:v,Im=v=>cx(v)?v.im:O;
  // Only like components can cancel. A large real part says nothing about the size of the imaginary part.
  // What is left of two nearly equal terms is a rounding leftover, not a part of the answer: (³√(i))³ is i.
  // Going on from a rounded answer, its typed digits are not exact either, so there more is left over.
  let loose=false;
  const join=(re,im)=>zero(im)?re:{re,im};
  function combine(a,b){
    const v=add(a,b);
    if(!loose&&typeof v!=='number')return v;
    if(both(a,b)){
      // In a continuation, compare fractions over a common denominator. Even 10^−400 stays exact.
      const x=a[0]*b[1],y=b[0]*a[1],scale=abs(x)>abs(y)?abs(x):abs(y);
      return abs(x+y)*1000000000n<=scale?O:v;
    }
    const scale=Math.max(Math.abs(num(a)),Math.abs(num(b)));
    return scale>0&&Number.isFinite(scale)&&Math.abs(num(v))<=(loose?1e-9:1e-13)*scale?O:v;
  }
  const neg=v=>cx(v)?{re:minus(v.re),im:minus(v.im)}:minus(v);
  const plus=(a,b)=>cx(a)||cx(b)?join(combine(Re(a),Re(b)),combine(Im(a),Im(b))):add(a,b);
  const mul=(a,b)=>cx(a)||cx(b)?join(combine(times(Re(a),Re(b)),minus(times(Im(a),Im(b)))),combine(times(Re(a),Im(b)),times(Im(a),Re(b)))):times(a,b);
  const size2=v=>add(times(v.re,v.re),times(v.im,v.im));
  // |a+bi|. The squares of very small or very large parts do not fit in a double, although the distance does.
  function distance(v){
    const m=Math.hypot(num(v.re),num(v.im));
    return !m||m>1e-150&&m<1e150?root(size2(v),2):real(m);
  }
  function div(a,b){
    if(!cx(b))return cx(a)?join(over(a.re,b),over(a.im,b)):over(a,b);
    const top=mul(a,{re:b.re,im:minus(b.im)}),d=size2(b);
    return join(over(Re(top),d),over(Im(top),d));
  }
  const realOnly=(...list)=>{if(list.some(cx))stop('Šī darbība te ir tikai reāliem skaitļiem, bez i.')};
  function power(a,b,complex){
    if(!cx(a)&&!cx(b)&&!(complex&&negative(a)&&exact(b)&&b[1]===2n))return raise(a,b);
    if(cx(b)){
      // a^(c+di) = a^c · (cos(d ln a) + i sin(d ln a)), so e^(iπ) is −1.
      if(cx(a)||num(a)<=0)stop('Ar i kāpinātājā te var būt tikai pozitīvs skaitlis, piemēram, e^(iπ).');
      const turn=a===Math.E?b.im:times(b.im,Math.log(num(a))),grow=zero(b.re)?[1n,1n]:raise(a,b.re);
      return join(times(grow,angle('cos',turn,true)),times(grow,angle('sin',turn,true)));
    }
    if(exact(b)&&b[1]===2n)return power(rootOf(a,2,true),[b[0],1n],true);
    if(!exact(b)||b[1]!==1n)stop('Kompleksu skaitli te kāpina tikai veselā pakāpē.');
    const k=abs(b[0]);
    let v=[1n,1n];
    if(zero(a.re)){
      // i, −1, −i, 1 and again from the start.
      const n=raise(a.im,[k,1n]);
      v=[n,{re:O,im:n},minus(n),{re:O,im:minus(n)}][Number(k%4n)];
    }else{
      if(k>400n)stop(big);
      for(let n=k,q=a;n;n/=2n){if(n%2n)v=mul(v,q);if(n>1n)q=mul(q,q)}
      real(num(Re(v)));real(num(Im(v)));
    }
    return b[0]<0n?div([1n,1n],v):v;
  }
  function rootOf(v,k,complex){
    if(!cx(v)&&!(complex&&k%2===0&&negative(v)))return root(v,k);
    if(!cx(v)&&k===2)return {re:O,im:root(minus(v),2)};
    if(k%2===0){
      const s=cx(v)?half(v):rootOf(v,2,true);
      return k===2?s:rootOf(s,k/2,true);
    }
    const x=num(v.re),y=num(v.im),m=Math.hypot(x,y)**(1/k),t=Math.atan2(y,x)/k,near=[m*Math.cos(t),m*Math.sin(t)];
    // ³√(−2+2i) is exactly 1+i: try the whole numbers next to the rounded answer.
    if(exact(v.re)&&exact(v.im)&&near.every(n=>Math.abs(n)<1e6)){
      const whole=join(...near.map(n=>[BigInt(Math.round(n)),1n]));
      if(cx(whole)){const p=power(whole,[BigInt(k),1n]);if(cx(p)&&same(p.re,v.re)&&same(p.im,v.im))return whole}
    }
    return join(...near);
  }
  // Scale only near the floating-point limits, where r + |a| can overflow or r/2 can vanish.
  function rootScale(v){
    const s=real(Math.max(Math.abs(num(v.re)),Math.abs(num(v.im))));
    return s>Number.MAX_VALUE/4||s>0&&s<1e-300?s:1;
  }
  // √(a+bi) = √((r+a)/2) ± i√((r−a)/2), where r = |a+bi|
  function half(v){
    const scale=rootScale(v),x=num(v.re),y=num(v.im),below=negative(v.im);
    const r=scale===1?distance(v):Math.hypot(x/scale,y/scale);
    if(exact(r)&&exact(v.re)){
      const [a,b]=[v.re,minus(v.re)].map(p=>root(over(add(r,p),[2n,1n]),2));
      return join(a,below?minus(b):b);
    }
    const m=num(r);
    // Both parts are smaller than a double can hold: ≈ 0, as for √ of a real number.
    if(!m)return 0;
    // Recover the smaller component from the original y so that scaling cannot erase it.
    const t=Math.sqrt(scale)*Math.sqrt((m+Math.abs(x)/scale)/2),u=Math.abs(y)/(2*t);
    return x>=0?join(t,below?-u:u):join(u,below?-t:t);
  }

  /* ---------- writing numbers ---------- */
  const comma=text=>text.replace('.',',').replace('-','−');
  function long(v){
    // A very large or very small number: 6,02 × 10²³
    let digits,power,approx=false;
    if(exact(v)){
      const n=abs(v[0]),d=v[1];
      power=n.toString().length-d.toString().length;
      const below=p=>p>=0?n<d*10n**BigInt(p):n*10n**BigInt(-p)<d;
      if(below(power))power--;
      const shift=8-power,top=shift>=0?n*10n**BigInt(shift):n,bottom=shift>=0?d:d*10n**BigInt(-shift);
      let m=(2n*top+bottom)/(2n*bottom);
      approx=top%bottom!==0n;
      if(m>=10n**9n){m/=10n;power++}
      digits=m.toString();
    }else{
      const [m,p]=Math.abs(num(v)).toExponential(8).split('e');
      digits=m.replace('.','');power=+p;approx=true;
    }
    const tail=digits.slice(1).replace(/0+$/,''),head=digits[0]+(tail?','+tail:''),sign=negative(v)?'−':'';
    return {value:sign+(head==='1'?'':head+'×')+'10^('+String(power).replace('-','−')+')',approx};
  }
  // Twelve digits in all, but never fewer than eight after the comma: 1/3 = 0,33333333333 and 1000/3 = 333,333333333.
  function decimal(v,least=8,most=12,component=false){
    const places=whole=>Math.max(least,most-whole);
    if(exact(v)){
      const n=abs(v[0]),tiny=n*10000n<v[1],after=tiny?least:places(String(n/v[1]).length);
      const scale=10n**BigInt(after),rounded=(2n*n*scale+v[1])/(2n*v[1]),approx=n*scale%v[1]!==0n;
      if(rounded>=scale*1000000000000n||approx&&tiny)return long(v);
      const digits=String(rounded%scale).padStart(after,'0').replace(/0+$/,'');
      return {value:(v[0]<0n&&rounded?'−':'')+rounded/scale+(digits?','+digits:''),approx};
    }
    const x=real(num(v));
    // A leftover like 0,0000000000000002 is a rounding error of the calculation, not an answer.
    if(x===0||typeof v==='number'&&!component&&Math.abs(x)<1e-13)return {value:'0',approx:true};
    if(Math.abs(x)>=1e12||Math.abs(x)<1e-4)return long(v);
    // A number like this is known to about fifteen digits, so a long one gets fewer places.
    const whole=String(Math.trunc(Math.abs(x))).length,after=Math.min(places(whole),14-whole);
    return {value:comma(x.toFixed(after).replace(/\.?0+$/,'').replace(/^-0$/,'0')),approx:true};
  }
  const bar=(a,b)=>'⟦'+a+'¦'+b+'⟧',sign=n=>n<0n?'−':'';
  const short=v=>abs(v[0])<1000000n&&v[1]<1000000n;
  // n√k/d, nπ/d or n/d with a fraction bar
  function form(v){
    const part=v.pi||v.rt||v,mark=v.pi?'π':v.rt?'√'+v.k:'',n=abs(part[0]);
    const top=mark?(n===1n?'':n)+mark:String(n);
    return sign(part[0])+(part[1]===1n?top:bar(top,part[1]));
  }
  const flat=text=>text.replace(/⟦([^¦⟧]*)¦([^⟧]*)⟧/g,'$1/$2').replace(/√(\d+)/g,'√($1)');
  // 3+2i from its two parts, already written as text. Nothing is written for 0 and for 1 before i.
  function pair(re,im,times=''){
    if(im==='0')return re;
    const minusSign=im[0]==='−',n=minusSign?im.slice(1):im,start=re==='0'?'':re;
    return start+(minusSign?'−':start?'+':'')+(n==='1'?'':n+(times&&n.includes('/')?times:''))+'i';
  }
  function answerOf(v,o){
    if(!cx(v))return answer(v,o);
    const a=answer(v.re,o,true),b=answer(v.im,o,true),all=[a,b].every(p=>p.exact||!p.approx);
    const parts=key=>[a,b].map(p=>p[key]||p.value),form=all&&(a.exact||b.exact)?pair(...parts('exact')):'';
    return {value:pair(a.value,b.value),approx:a.approx||b.approx,exact:form,mixed:'',
      carry:form?pair(...parts('exact').map(flat),'×'):pair(a.value,b.value),complex:[a.value,b.value]};
  }
  // Going on from a rounded answer, the last digits are not reliable any more: two fewer are shown.
  function answer(v,{fractions,soft},component=false){
    const {value,approx}=decimal(v,soft?6:8,soft?10:12,component),part=typeof v==='number'?null:v.pi||v.rt||v;
    const show=part&&short(part)&&!(v.rt&&v.k>999999n)&&(!exact(v)||v[1]>1n&&(fractions||approx));
    const exactForm=show?form(v):'';
    let mixed='';
    if(show&&exact(v)&&abs(v[0])>v[1])mixed=sign(v[0])+abs(v[0])/v[1]+' '+bar(abs(v[0])%v[1],v[1]);
    return {value,approx,exact:exactForm,mixed,carry:exactForm?flat(exactForm):value};
  }

  /* ---------- reading ---------- */
  const fraction='(\\d+(?:,\\d+)?)/(\\d+(?:,\\d+)?)';
  const names=/^(?:(sin|cos|tg|tan)(⁻¹)?|(ln|lg|log)([₀-₉]*)|([⁰¹²³⁴⁵⁶⁷⁸⁹]*)√|∛)/;
  const number=text=>cut([BigInt(text.replace(',','')),10n**BigInt(text.split(',')[1]?.length||0)]);
  const clean=source=>source.replace(/\*/g,'×').replace(/-/g,'−').replace(/\./g,',').replace(/X/g,'x');
  // «Pārbaudi skaitļus» does not help much. Read from the left and name the first thing that is missing.
  function mistake(source,complex=false){
    const text=clean(source).replace(/\s+/g,' ').trim(),open=[];
    const after={'+':'Pēc + trūkst skaitļa.','−':'Pēc − trūkst skaitļa.','×':'Pēc × trūkst skaitļa.','÷':'Pēc ÷ trūkst skaitļa.','/':'Trūkst saucēja.','^':'Trūkst kāpinātāja.','(':'Iekavās trūkst skaitļa.','|':'Modulī trūkst skaitļa.'};
    const missing=()=>after[last]||(/√|∛/.test(last)?'Zem saknes trūkst skaitļa.':'Pēc '+last+' trūkst skaitļa.');
    // «last» is the sign, bracket or function that still waits for a number; empty after a finished number.
    let at=0,last='start',name='';
    while(at<text.length){
      const rest=text.slice(at),c=text[at],number=/^(?:(?:\d+ (?=\d+\/))?\d+(?:,\d+)?|,\d+)/.exec(rest)?.[0],word=names.exec(rest)?.[0],all=/^[a-zāčēģīķļņšūž]+/i.exec(rest)?.[0];
      const own=name;name='';
      if(c===' '){at++;name=own;continue}
      if(number){
        at+=number.length;
        if(text[at]===',')return number.includes(',')||text[at+1]===','?'Skaitlī ir divi komati.':'Pēc komata trūkst cipara.';
        if(!last)return 'Pirms '+number+' trūkst darbības zīmes.';
        last='';
      }else if(c===',')return 'Pēc komata trūkst cipara.';
      else if(word){at+=word.length;name=last=word}
      else if(all&&all.replace(/sin|cos|tg|tan|ln|lg|log|[ex]/g,'').replace(complex?/i/g:'','')){
        return all==='pi'?'Pī raksti ar taustiņu π.':all==='sqrt'?'Sakni raksti ar taustiņu √.':'Kalkulators nepazīst «'+all+'».';
      }else if(/[πexi]/.test(c)){at++;last=''}
      else if(c==='('){at++;open.push(c);last=own||c}
      else if(c==='|'&&(last||open[open.length-1]!=='|')){at++;open.push(c);last=c}
      else if(c===')'||c==='|'){
        if(last&&last!=='start')return missing();
        if(open[open.length-1]!==(c===')'?'(':c))return open.length?'Trūkst zīmes, kas aizver moduli.':'Iekava ) ir lieka: tai nav pāra.';
        at++;open.pop();last='';
      }else if(/[+×÷\/^−]/.test(c)){
        if(last&&c!=='−'){
          if(/^[/^]$/.test(last))return missing();
          if(c==='/')return 'Trūkst skaitītāja.';
          return /^[+−×÷]$/.test(last)?'Starp '+last+' un '+c+' trūkst skaitļa.':'Pirms '+c+' trūkst skaitļa.';
        }
        at++;last=c;
      }else if(/[²³!%]/.test(c)){if(last)return 'Pirms '+c+' trūkst skaitļa.';at++}
      else return 'Kalkulators nepazīst zīmi «'+c+'».';
    }
    return last&&last!=='start'?missing():open.length?open.pop()==='('?'Trūkst iekavas ).':'Trūkst zīmes, kas aizver moduli.':'Pārbaudi skaitļus, darbības un iekavas.';
  }
  function read(source,complex=false){
    if(!source.trim())stop('Vispirms ievadi izteiksmi.');
    if(source.length>160)stop('Izteiksme ir par garu.');
    const fail=()=>stop(mistake(source,complex));
    // 2 1/2 is one number. Any other gap between digits is a slip.
    const text=clean(source).trim().replace(/(^|[^\d,/])(\d+) +(?=\d+\/\d)/g,'$1$2&').replace(/(\d) +(?=\d)/g,'$1#').replace(/\s/g,'');
    if(text.includes('#'))stop(/\d#\d+(?![\d/])/.test(text)?'Trūkst saucēja. Raksti 2 1/2 vai bez veselā 1/3.':mistake(source,complex));
    let at=0,bars=0,fractions=false;
    const literal=new RegExp('^(?:(\\d+)&)?'+fraction);
    // √2/2 is (√2)/2: a sign without brackets takes only the number next to it.
    function atom(alone=false,exponent=false){
      const c=text[at];
      if(c==='('){at++;const a=sum();if(text[at++]!==')')fail();return {t:'par',a}}
      if(c==='|'){at++;bars++;const a=sum();if(text[at++]!=='|')fail();bars--;return {t:'abs',a}}
      if(c==='π'){at++;return {t:'val',v:{pi:[1n,1n]},show:'π'}}
      if(c==='e'){at++;return {t:'val',v:Math.E,show:'e'}}
      if(c==='x'){at++;return {t:'x'}}
      if(c==='i'){
        if(!complex)stop('i vēl nav ieslēgts. Uzspied funkciju taustiņu i.');
        at++;return {t:'val',v:I,show:'i'};
      }
      const word=names.exec(text.slice(at));
      if(word){
        const [all,trig,back,log,base,index]=word;
        at+=all.length;
        if(trig)return {t:'fn',name:trig==='tan'?'tg':trig,back:!!back,a:atom(true)};
        if(log){
          const n=base?+plain(base,low):log==='ln'?0:10;
          if(base&&(log!=='log'||n<2||n>999))stop('Logaritma bāze ir vesels skaitlis no 2 līdz 999.');
          return {t:'log',name:log+base,base:n,a:atom(true)};
        }
        const k=all==='∛'?3:index?+plain(index,small):2;
        if(k<2||k>99)stop('Saknes pakāpe ir vesels skaitlis no 2 līdz 99.');
        return {t:'root',k,a:atom(true)};
      }
      // A fraction written with / holds together: 1/2 ÷ 3/4 is 2/3. Before a power it is an ordinary division.
      const f=literal.exec(text.slice(at));
      if(f&&!alone&&!/^[,\d]/.test(text.slice(at+f[0].length))){
        const after=text[at+f[0].length];
        if(/[²³^!]/.test(after||'')){
          if(f[1])stop('Jauktu skaitli liec iekavās: (2 1/2)².');
        }else{
          at+=f[0].length;fractions=true;
          const v=over(number(f[2]),number(f[3]));
          return {t:'val',v:f[1]?add(number(f[1]),v):v,show:(f[1]?f[1]+' ':'')+bar(f[2],f[3])};
        }
      }
      const token=/^(?:\d+(?:,\d+)?|,\d+)/.exec(text.slice(at))?.[0];
      if(!token)fail();
      at+=token.length;
      const n=number(token[0]===','?'0'+token:token),shown=token[0]===','?'0'+token:token;
      // 2i is one number, so 6÷2i divides by all of it. In 2i² the power still belongs to i alone.
      // In 2^2i only 2 is raised. Grouping the exponent explicitly, 2^(2i), includes i.
      if(complex&&!alone&&!exponent&&text[at]==='i'&&!/[²³^!%]/.test(text[at+1]||'')&&n[0]){at++;return {t:'val',v:{re:O,im:n},show:shown+'i'}}
      return {t:'val',v:n,show:shown};
    }
    function power(exponent=false){
      let a=atom(false,exponent);
      for(;;){
        const c=text[at];
        if(c==='²'||c==='³'){at++;a={t:'pow',a,b:{t:'val',v:[c==='²'?2n:3n,1n]},mark:c}}
        else if(c==='!'){at++;a={t:'fact',a}}
        else if(c==='%'){at++;a={t:'pct',a}}
        else break;
      }
      if(text[at]==='^'){at++;a={t:'pow',a,b:signed(()=>power(true))}}
      return a;
    }
    // −3² is −9: the power comes first, then the sign.
    function signed(next){if(text[at]==='−'){at++;return {t:'neg',a:signed(next)}}return next()}
    function product(){
      let a=signed(power);
      for(;;){
        const c=text[at];
        if(c==='×'||c==='÷'||c==='/'){at++;a={t:c==='×'?'×':'÷',a,b:signed(power)};if(c==='/')fractions=true}
        // 2√(9), 3π, 2x and 2(3+4) need no sign, exactly as on paper.
        else if(c&&(/[(πexi]/.test(c)||c==='|'&&!bars||names.test(text.slice(at))))a={t:'×',a,b:power(),quiet:true};
        else return a;
      }
    }
    function sum(){
      let a=product();
      while(text[at]==='+'||text[at]==='−'){const c=text[at++];a={t:c,a,b:product()}}
      return a;
    }
    const tree=sum();
    if(at!==text.length)fail();
    return {tree,fractions};
  }

  /* ---------- working out ---------- */
  function apply(n,a,b,o){
    switch(n.t){
      case 'par':return a;
      case 'neg':return neg(a);
      case 'abs':return cx(a)?distance(a):negative(a)?minus(a):a;
      case 'fact':realOnly(a);return factorial(a);
      case 'pct':return div(a,[100n,1n]);
      case 'fn':realOnly(a);return (n.back?inverse:angle)(n.name,a,o.radians);
      case 'log':realOnly(a);return logarithm(a,n.base);
      case 'root':{
        const v=rootOf(a,n.k,o.complex);
        // The third root of 8i has three values. The calculator takes the one with the smallest angle.
        n.many=n.k>2&&(cx(a)||cx(v));
        return v;
      }
      case 'pow':return power(a,b,o.complex);
      case '×':return mul(a,b);
      case '÷':return div(a,b);
      case '+':case '−':{
        // 560 − 37% takes 37% of 560, as every pocket calculator does.
        const part=n.b.t==='pct'||n.b.was==='pct'?mul(a,b):b;
        return plus(a,n.t==='+'?part:neg(part));
      }
    }
  }
  // (³√5)³ is 5 and (³√i)⁶ is i²: a power takes back a root of its own degree, so the rounded root is not needed.
  // The other way round this is not true: √((−3)²) is 3 and ³√((2i)³) is √3−i.
  const bare=n=>n.t==='par'?bare(n.a):n,rough=v=>cx(v)?rough(v.re)||rough(v.im):typeof v==='number';
  function takeBack(n,b,o){
    if(!exact(b)||b[1]!==1n)return null;
    const inner=[];
    let q=b[0],node=bare(n.a);
    while(node.t==='root'&&q%BigInt(node.k)===0n){q/=BigInt(node.k);inner.unshift(node.k);node=bare(node.a)}
    if(!inner.length)return null;
    // Odd real roots keep the sign. Check the first even root before cancellation,
    // including exact numbers too large or too small for floating point.
    const a=evaluate(node,o),even=inner.find(k=>k%2===0);
    const imaginary=cx(a)||!!even&&negative(a);
    if(imaginary&&!o.complex)stop(even===2?'No negatīva skaitļa kvadrātsakni izvilkt nevar.':'No negatīva skaitļa šo sakni izvilkt nevar.');
    n.rest=node;n.left=q;n.exponent=b[0];n.undone=imaginary&&bare(n.a).k>2;
    return {a,inner,v:q===1n?a:power(a,[q,1n],o.complex)};
  }
  // Keep the familiar steps (√4)² = 2² = 4 if all of them are exact.
  // An intermediate root can exceed the numeric range even when the answer fits.
  function cancelInSteps(n,o){
    const back=takeBack(n,evaluate(n.b,o),o);
    if(!back)return false;
    let v=back.a;
    try{
      for(const k of back.inner){
        v=rootOf(v,k,o.complex);
        if(rough(v))return true;
      }
      return !rough(back.v)&&rough(power(v,[n.exponent,1n],o.complex));
    }catch(error){
      if(error.message!==big)throw error;
      return true;
    }
  }
  function evaluate(n,o){
    if(n.t==='val')return n.v;
    if(n.t==='x')return o.x===undefined?stop('Ieraksti x vērtību.'):o.x;
    if(n.t==='pow'&&bare(n.a).t==='root'){
      const b=evaluate(n.b,o),back=takeBack(n,b,o);
      return back?back.v:power(evaluate(n.a,o),b,o.complex);
    }
    const a=evaluate(n.a,o),b=n.b&&evaluate(n.b,o);
    const v=apply(n,a,b,o);
    if((n.t==='+'||n.t==='−')&&n.b.t==='pct')o.note=line(n.b,o)+' no '+brief(a,o)+' = '+brief(mul(a,b),o);
    return v;
  }
  // What has to be said about the roots: the answer is one of several values, all of them lead to it, or one was chosen on the way.
  function remark(tree,o){
    if(o.note)return o.note;
    const top=bare(tree),count=n=>n?(n.many?1:0)+count(n.a)+count(n.b):0;
    if(top.many)return 'Šai saknei ir '+top.k+(top.k%10===1&&top.k%100!==11?' dažāda vērtība':' dažādas vērtības')+'. Te ir galvenā no tām.';
    // (³√(³√i))³ is ³√i again, so what holds for that root has to be said.
    if(top.left===1n&&count(top.rest))return remark(top.rest,o);
    const n=count(tree);
    if(top.undone&&!n){
      const k=bare(top.a).k,m=top.exponent;
      return (k===3?'Visas trīs kubsaknes':'Visas '+k+'. pakāpes saknes')+', kāpinot '+(m===3n?'kubā':m<0?'pakāpē −'+-m:m+'. pakāpē')+', dod šo pašu skaitli.';
    }
    return n>1?'Aprēķinā izmantotas galvenās saknes.':n?'Aprēķinā izmantota galvenā sakne.':'';
  }
  const xValue=(text,complex=false)=>{
    if(text===undefined||text===null||!String(text).trim())return undefined;
    const {tree}=read(String(text),complex);
    return evaluate(tree,{radians:false,complex});
  };
  function options(source,{radians=false,x,soft=false,complex=false}={}){
    const {tree,fractions}=read(source,complex);
    loose=soft;
    return {tree,o:{radians,soft,complex,x:xValue(x,complex),fractions:fractions||typeof x==='string'&&x.includes('/')}};
  }
  function calculate(source,settings){
    const {tree,o}=options(source,settings),v=evaluate(tree,o);
    const r=answerOf(v,o),unit=cx(v)?'':degrees(tree,o),root=kept(tree,r,o);
    return {...r,note:remark(tree,o),...(unit?{unit}:{}),...(root?{carry:root,kept:true}:{})};
  }
  // ³√(525i) goes on as ³√(525i) and not as its rounded value, so its cube is exactly 525i. With √5 this was always so.
  function kept(tree,r,o){
    const n=bare(tree);
    if(n.t!=='root'||o.soft||r.exact||!r.approx)return '';
    const a=evaluate(n.a,{...o});
    if(rough(a))return '';
    const inner=answerOf(a,o);
    return inner.approx&&!inner.exact?'':(n.k===2?'':raised(n.k))+'√('+inner.carry+')';
  }
  // sin⁻¹(0,5) is 30° and not just 30. So are 90−sin⁻¹(0,8) and 2×tg⁻¹(1), but not the sine of such an angle.
  function degrees(tree,o){
    const some=(n,test)=>!!n&&(test(n)||some(n.a,test)||some(n.b,test));
    const kind=n=>{
      if(n.t==='val'||n.t==='x')return 'number';
      const a=kind(n.a),b=n.b&&kind(n.b);
      if(n.t==='fn')return n.back?'angle':'number';
      if(/^(?:par|neg|abs)$/.test(n.t))return a;
      if(a==='number'&&(!b||b==='number'))return 'number';
      if(a==='other'||b==='other')return 'other';
      if(n.t==='+'||n.t==='−')return n.b.t==='pct'&&b==='angle'?'other':'angle';
      // ×π÷180 turns degrees into radians: what comes out is not in degrees any more.
      const turns=some(n.a,m=>!!m.v?.pi)||some(n.b,m=>!!m.v?.pi);
      return !turns&&a!==b&&(n.t==='×'||n.t==='÷'&&a==='angle')?'angle':'other';
    };
    return !o.radians&&kind(tree)==='angle'?'°':'';
  }
  // sin(π) in degrees or sin(30) in radians: most likely the other unit was meant. Returns it, or nothing.
  function otherUnit(source,settings){
    const {tree,o}=options(source,settings);
    // 0,5×180÷π is already an angle in degrees: there π stands below.
    const pi=n=>!!n&&(!!n.v?.pi||n.t==='x'&&!!o.x?.pi||pi(n.a)&&!(n.t==='÷'&&pi(n.b))||n.t!=='÷'&&pi(n.b));
    // Detect 180÷π before simplification, even when the two π factors cancel.
    const by180=n=>n.t==='par'||n.t==='neg'?by180(n.a):n.t==='×'?by180(n.a)||by180(n.b):n.show==='180';
    const converted=n=>!!n&&(n.t==='fn'&&n.back||n.t==='÷'&&by180(n.a)&&pi(n.b)||converted(n.a)||converted(n.b));
    const meant=n=>{
      if(!n)return false;
      if(n.t==='fn'&&!n.back&&!converted(n.a)){
        if(!o.radians){if(pi(n.a))return true}
        else if(!pi(n.a)){const v=evaluate(n.a,{...o});if(exact(v)&&v[1]===1n&&abs(v[0])>=10n)return true}
      }
      return meant(n.a)||meant(n.b);
    };
    return meant(tree)?o.radians?'DEG':'RAD':'';
  }

  /* ---------- showing the order of operations ---------- */
  // A value inside a line: a fraction when the pupil uses fractions, otherwise a short decimal.
  function brief(v,o,component=false){
    if(cx(v))return pair(brief(v.re,o,true),brief(v.im,o,true));
    if(typeof v!=='number'&&!exact(v)&&short(v.pi||v.rt))return form(v);
    const d=decimal(v,8,8,component);
    if(exact(v)&&v[1]>1n&&short(v)&&(o.fractions||d.approx))return form(v);
    if(d.approx)o.rounded=true;
    if(!d.approx||/\^/.test(d.value))return d.value;
    // Four places, and for a small number four digits: with 0,0006 instead of 0,0006091 the next line would not come out.
    const x=num(v);
    return comma(x.toFixed(x?Math.min(100,Math.max(4,3-Math.floor(Math.log10(Math.abs(x))))):4).replace(/\.?0+$/,''));
  }
  const rank={'+':1,'−':1,neg:1.5,'×':2,'÷':2,pow:3,fact:3,pct:3,fn:3,log:3,root:3,abs:3};
  function line(n,o,spot=''){
    if(n.via)return n.via;
    if(n.t==='val'){
      const text=n.show??brief(n.v,o);
      const wide=text!=='π'&&/[−√π⟦ ^×]|.i/.test(text);
      // 2+3i is a sum: it needs brackets wherever a sum would.
      if(cx(n.v)&&!zero(n.v.re)&&spot&&spot!=='plus')return '('+text+')';
      if(spot==='plus')return text[0]==='−'?'('+text+')':text;
      // A negative number after a sign, or anything but a plain number under a power, needs brackets.
      // So does 2√2, 2π or 3×10^(−5) under ÷: 1÷2√2 would mean half of √2.
      const product=spot==='divisor'&&/[√π×]|.i/.test(text)&&!/^(?:√\d+|π)$/.test(text)&&(text[0]!=='⟦'||/⟧./.test(text));
      return spot==='power'&&wide||product||spot&&spot!=='power'&&text[0]==='−'?'('+text+')':text;
    }
    if(n.t==='x')return 'x';
    if(n.t==='par')return '('+line(n.a,o)+')';
    if(n.t==='abs')return '|'+line(n.a,o)+'|';
    if(n.t==='neg')return '−'+line(n.a,o,'right');
    if(n.t==='fact')return line(n.a,o,'power')+'!';
    if(n.t==='pct')return line(n.a,o,'power')+'%';
    const inside=()=>n.a.t==='par'?line(n.a.a,o):line(n.a,o);
    if(n.t==='fn')return n.name+(n.back?'⁻¹':'')+'('+inside()+')';
    if(n.t==='log')return n.name+'('+inside()+')';
    if(n.t==='root')return (n.k===2?'':raised(n.k))+'√('+inside()+')';
    if(n.t==='pow')return line(n.a,o,'power')+(n.mark||'^('+(n.b.t==='par'?line(n.b.a,o):line(n.b,o))+')');
    // In 5−(−3)÷2 the negative number is the first one of the part on the right.
    const factor=/[×÷]/.test(n.t)&&(spot&&spot!=='power'||n.a.t==='val'&&cx(n.a.v)&&!zero(n.a.v.re));
    const a=line(n.a,o,factor?'right':''),b=line(n.b,o,n.t==='÷'?'divisor':n.t==='+'&&n.b.t==='val'&&cx(n.b.v)?'plus':'right');
    // In 2i² it is easy to miss that the square is for i alone, so the × is written: 2×i², 2×π².
    const lone=n.b.t==='pow'&&/^[πei]/.test(b);
    // 180³√5 looks like a cube root, so here too the × is written.
    const index=/^√/.test(b)&&(n.a.t==='pow'||/[²³]$|\^\([^()]*\)$/.test(a));
    if(n.quiet&&!lone&&!index&&!/^[\d(⟦]/.test(b)&&!/⟧$/.test(a)&&!/i$/.test(a))return a+b;
    return a+n.t+b;
  }
  // The lines between an operation and its answer, for fractions and roots.
  function between(n,a,b,o){
    if(cx(a)||b!==undefined&&cx(b)||o.complex&&n.t==='root'&&n.k===2&&negative(a))return withI(n,a,b,o);
    const frac=v=>exact(v)&&v[1]>1n&&short(v);
    const lines=[];
    // A rounded nothing is 0 too, so ask whether there is a second number at all.
    if(exact(a)&&(b===undefined||exact(b))&&short(a)&&(b===undefined||short(b))){
      if((n.t==='+'||n.t==='−')&&n.b.was!=='pct'&&o.fractions&&(frac(a)||frac(b))){
        const d=a[1]*b[1]/gcd(a[1],b[1]),x=a[0]*(d/a[1]),y=b[0]*(d/b[1]);
        if(a[1]!==b[1])lines.push(sign(x)+bar(abs(x),d)+n.t+(y<0n?'('+sign(y)+bar(abs(y),d)+')':bar(y,d)));
        const s=n.t==='+'?x+y:x-y;
        if(s&&gcd(s,d)>1n)lines.push(sign(s)+bar(abs(s),d));
      }
      if(n.t==='÷'&&b[0]&&o.fractions&&(frac(a)||frac(b))&&n.show!=='bar'){
        lines.push(form(a)+'×'+(b[0]<0n?'(−':'')+(b[0]===1n||b[0]===-1n?b[1]:bar(b[1],abs(b[0])))+(b[0]<0n?')':''));
        b=cut([b[1],b[0]]);n={t:'×'};
      }
      if(n.t==='×'&&o.fractions&&(frac(a)||frac(b))){
        const minusSign=(a[0]<0n)!==(b[0]<0n)?'−':'',[p,q,r,s]=[abs(a[0]),abs(b[0]),a[1],b[1]];
        lines.push(minusSign+bar(p+'×'+q,r===1n?s:s===1n?r:r+'×'+s));
        if(gcd(p*q,r*s)>1n)lines.push(minusSign+bar(p*q,r*s));
      }
      if(n.t==='pow'&&b[1]===1n){
        const k=abs(b[0]);
        if(k>=2n&&k<=99n&&b[0]>0n&&frac(a))lines.push((a[0]<0n&&k%2n?'−':'')+bar(abs(a[0])+raised(k),a[1]+raised(k)));
        if(b[0]<0n&&a[1]===1n&&k<=99n)lines.push(bar(1,(a[0]<0n?'('+sign(a[0])+abs(a[0])+')':a[0])+(k===1n?'':raised(k))));
      }
      if(n.t==='root'&&n.k===2&&a[0]>0n){
        const p=squares(a[0]),q=squares(a[1]);
        if(p&&q&&a[1]===1n&&p[0]>1n&&p[1]>1n)lines.push('√('+p[0]*p[0]+'×'+p[1]+')');
        if(p&&q&&a[1]>1n&&o.fractions){
          lines.push(bar('√'+a[0],'√'+a[1]));
          if(p[1]>1n&&q[1]===1n&&p[0]>1n)lines.push(bar(p[0]+'√'+p[1],q[0]));
          if(q[1]>1n)lines.push(bar('√('+a[0]+'×'+a[1]+')',a[1]));
        }
      }
    }
    return lines;
  }
  // The same for complex numbers: what matters is where i² = −1 comes in.
  // 2−2i+3i−3i² from the numbers and what stands after each of them.
  const sumOf=(list,o)=>list.filter(([v])=>!zero(v)).map(([v,mark],i)=>{
    const text=brief(v,o),below=text[0]==='−',size=below?text.slice(1):text;
    return (below?'−':i?'+':'')+(mark&&size==='1'?'':size+(mark==='i²'?'×':''))+mark;
  }).join('');
  // A number that is going to be raised: 2, i, (−2), (1+i).
  const baseOf=(v,o)=>{const text=brief(v,o);return /^(?:\d+(?:,\d+)?|i)$/.test(text)?text:'('+text+')'};
  // (p+qi)² as p²+2pqi+q²i²
  const squared=v=>{const p=Re(v),q=Im(v);return [[times(p,p),''],[times([2n,1n],times(p,q)),'i'],[times(q,q),'i²']]};
  /* A root, a logarithm and an angle are found by asking what gives this number.
     The answer is exact, so the question can be shown: lg(1000) = 3, because 10³ = 1000. */
  function because(n,a,v,main){
    const o={...main,rounded:false},whole=v=>cx(v)?whole(v.re)&&whole(v.im):typeof v!=='number',t=v=>brief(v,o);
    const up=k=>k>=0&&k<10?raised(k):'^('+(k<0?'−'+-k:k)+')';
    if(!whole(v)||cx(a)&&!whole(a))return '';
    let text='';
    if(n.t==='root'&&(n.k>2||cx(v)||exact(v))){
      const first=baseOf(v,o)+up(n.k),terms=n.k===2&&cx(v)?squared(v):null;
      const middle=terms&&terms.every(([p])=>whole(p))?sumOf(terms,o):'';
      text=first+' = '+(middle&&middle!==first?middle+' = ':'')+t(a);
    }else if(n.t==='log'&&exact(v)&&v[1]===1n)text=(n.base||'e')+up(Number(v[0]))+' = '+(a===Math.E?'e':t(a));
    else if(n.t==='fn'&&n.back)text=n.name+'('+t(v)+(o.radians?'':'°')+') = '+t(a);
    else if(n.t==='pow'&&cx(a)&&a.im[0]===1n&&a.im[1]===1n&&zero(a.re)&&num(n.b.v)===2)text='i² = −1';
    return o.rounded?'':text;
  }
  function withI(n,a,b,o){
    const t=v=>brief(v,o),held=text=>/^−|.[+−]/.test(text)?'('+text+')':text,sum=list=>sumOf(list,o);
    const base=v=>baseOf(v,o),square=v=>base(v)+'²',flatOnly=lines=>lines.some(text=>/⟦[^⟧]*⟦/.test(text))?[]:lines;
    if(n.t==='root'&&n.k===2&&cx(a)){
      // Without a whole answer the two parts come from r = |a+bi|.
      const s=rootOf(a,2,true);
      if(cx(s)&&typeof s.re!=='number'&&typeof s.im!=='number')return [];
      // At the limits the unscaled intermediate formula need not be representable.
      if(rootScale(a)!==1)return [];
      const r=distance(a),p=a.re,below=negative(p),q=t(below?minus(p):p),less=zero(p)?'':q;
      const halfOf=sign=>{const text=t(r)+(less&&sign+less);return '√('+(/⟦/.test(text)?'('+text+')÷2':bar(text,2))+')'};
      return [halfOf(below?'−':'+')+(negative(a.im)?'−':'+')+'i×'+halfOf(below?'+':'−')];
    }
    if(n.t==='root'&&n.k===2&&!cx(a))return num(a)===-1?[]:['√('+t(minus(a))+')×i'];
    if(n.t==='abs')return ['√('+(zero(a.re)?'':square(a.re)+'+')+square(a.im)+')','√('+t(size2(a))+')'];
    if(n.t==='×'&&cx(a)&&cx(b)){
      const parts=[[times(a.re,b.re),''],[times(a.re,b.im),'i'],[times(a.im,b.re),'i']],last=times(a.im,b.im);
      return [sum([...parts,[last,'i²']]),sum([...parts,[minus(last),'']])];
    }
    if(n.t==='÷'&&cx(b)){
      // Multiplying by the conjugate takes i out of the lower part.
      const other={re:b.re,im:minus(b.im)};
      return flatOnly([bar(held(t(a))+'×'+held(t(other)),held(t(b))+'×'+held(t(other))),num(size2(b))===1?t(mul(a,other)):bar(t(mul(a,other)),t(size2(b)))]);
    }
    if(n.t==='pow'&&!cx(a)){
      if(!zero(b.re)||a!==Math.E)return [];
      const [c,d]=['cos','sin'].map(name=>angle(name,b.im,true));
      return ['cos('+t(b.im)+')+i×sin('+t(b.im)+')',t(c)+'+i×'+held(t(d))];
    }
    if(n.t==='pow'&&exact(b)&&b[1]===1n&&b[0]>1n){
      const k=b[0];
      if(zero(a.re)){
        const lone=exact(a.im)&&a.im[0]===a.im[1],turns=k/4n,rest=Number(k%4n),tailI=['','i','i²','i³'][rest];
        if(lone&&k===2n)return [];
        if(lone&&k<5n)return k===3n?['i²×i','(−1)×i']:['i²×i²','(−1)×(−1)'];
        // (2i)³ = 2³×i³ = 8×(−i)
        if(!lone)return k<5n?[base(a.im)+raised(k)+'×i'+raised(k),held(t(raise(a.im,b)))+'×'+held(t(power(I,b)))]:[];
        return [(turns>1n?'(i⁴)^('+turns+')':'i⁴')+(tailI&&'×'+tailI),'1'+(tailI&&'×'+tailI)];
      }
      if(k===2n){
        const p=a.re,qi={re:O,im:a.im},parts=squared(a);
        return [square(p)+'+2×'+held(t(p))+'×'+held(t(qi))+'+'+square(qi),sum(parts),sum([parts[0],parts[1],[minus(parts[2][0]),'']])];
      }
    }
    // Higher powers go through the square: (1+i)⁴ = (1+i)²×(1+i)² = 2i×2i.
    if(n.t==='pow'&&exact(b)&&(b[0]===3n||b[0]===4n)&&b[1]===1n){
      const rest=b[0]===3n?[held(t(a)),held(t(a))]:[square(a),held(t(mul(a,a)))];
      return [square(a)+'×'+rest[0],held(t(mul(a,a)))+'×'+rest[1]].map(text=>text.replace(/\((\d*i)\)(?!²)/g,'$1'));
    }
    // A negative power is a division, and that one is shown as any other.
    if(n.t==='pow'&&exact(b)&&b[1]===1n&&b[0]<0n){
      const under=power(a,[-b[0],1n]),one=[1n,1n];
      return flatOnly([bar(1,b[0]===-1n?t(a):base(a)+raised(-b[0])),bar(1,t(under)),...(cx(under)?withI({t:'÷'},one,under,o):[])]);
    }
    return [];
  }
  const copy=n=>n.t==='val'||n.t==='x'?{...n}:{...n,a:copy(n.a),...(n.b?{b:copy(n.b)}:{})};
  function steps(source,settings){
    const {tree,o}=options(source,settings);
    const lines=[];
    let latest;
    const push=text=>{if(latest!==text)lines.push({sign:lines.length?o.rounded?'≈':'=':'',text});latest=text};
    // The reasons of one pass go under the line that shows its results, each of them once.
    let reasons=[];
    const explain=()=>{for(const text of reasons)if(!lines.some(l=>l.why&&l.text===text))lines.push({sign:'',text,why:true});reasons=[]};
    let top={t:'top',a:copy(tree)};
    push(line(top.a,o));
    if(JSON.stringify(tree,(_,v)=>typeof v==='bigint'?String(v):v).includes('"t":"x"')){
      const put=n=>{for(const k of ['a','b'])if(n[k])n[k].t==='x'?n[k]={t:'val',v:o.x===undefined?stop('Ieraksti x vērtību.'):o.x}:put(n[k])};
      put(top);
      // 2x becomes 2 × 4, and x² becomes (−4)².
      push(line(top.a,o));
    }
    // Signs and brackets around a finished number need no line of their own.
    const settle=n=>{
      for(const k of ['a','b'])if(n[k]){
        settle(n[k]);
        const c=n[k];
        if(c.t==='par'&&c.a.t==='val')n[k]={...c.a,was:c.was};
        else if(c.t==='neg'&&c.a.t==='val')n[k]={t:'val',v:neg(c.a.v),show:c.a.show&&c.a.show[0]!=='−'?'−'+c.a.show:undefined};
      }
    };
    settle(top);
    // Each pass reduces at least one operation, even in a long sum of single digits.
    for(let guard=0;guard<source.length&&top.a.t!=='val';guard++){
      const ready=[];
      const look=(n,depth)=>{
        if(n.t==='val')return;
        // (³√5)³: the power takes the root back in one step. Only its exponent may have to be worked out first.
        const root=n.t==='pow'&&bare(n.a),last=m=>m.t==='root'?last(bare(m.a)):m;
        if(root&&root.t==='root'&&last(root).t==='val'){
          if(cancelInSteps(n,{...o})){
            if(n.b.t==='val')ready.push({n,root,r:depth*10+rank.pow});else look(n.b,depth+1);
            return;
          }
        }
        const deeper=/^(par|abs|fn|log|root)$/.test(n.t);
        if(n.a)look(n.a,depth+(deeper?1:0));
        if(n.b)look(n.b,depth+(n.t==='pow'?1:0));
        // 37% waits for the number it is taken of.
        const percent=(n.t==='+'||n.t==='−')&&n.b.t==='pct'&&n.b.a.t==='val'&&n.a.t==='val';
        if(n.t==='pct'&&n.keep)return;
        if(percent||n.a.t==='val'&&(!n.b||n.b.t==='val'))ready.push({n,percent,r:depth*10+(percent?1:rank[n.t]||0)});
      };
      const mark=n=>{if((n.t==='+'||n.t==='−')&&n.b.t==='pct')n.b.keep=true;for(const k of ['a','b'])if(n[k])mark(n[k])};
      mark(top.a);look(top.a,0);
      if(!ready.length)break;
      const best=Math.max(...ready.map(x=>x.r)),now=ready.filter(x=>x.r===best);
      const work=now.map(({n,percent,root})=>{
        if(root){
          const own={...o,rounded:false},degree=['','','kvadrāts','kubs'][root.k]||root.k+'. pakāpe';
          const why=line(root,own)+' ir skaitlis, kura '+degree+' ir '+line(bare(root.a),own);
          if(!own.rounded)reasons.push(why);
          return {n,via:[],q:n.b.v[0]/BigInt(root.k),inner:bare(root.a)};
        }
        const a=n.a.v;
        if(percent){
          const part=div(mul(a,n.b.a.v),[100n,1n]);
          return {n,via:[brief(a,o)+n.t+(cx(part)||negative(part)?'('+brief(part,o)+')':brief(part,o))],v:plus(a,n.t==='+'?part:neg(part))};
        }
        const b=n.b?.v,v=apply(n,a,b,o);
        const why=because(n,a,v,o);
        if(why)reasons.push(why);
        return {n,via:between(n,a,b,o),v};
      });
      const rows=Math.max(...work.map(w=>w.via.length));
      for(let i=0;i<rows;i++){
        for(const w of work){
          const text=w.via[i]??w.via[w.via.length-1];
          if(text)w.n.via=wrap(top,w.n,text);
        }
        push(line(top.a,o));
      }
      for(const {n,v,q,inner} of work){
        if(inner){
          // What is left is the number itself or a lower power of it: (³√i)⁶ = i².
          for(const k of Object.keys(n))delete n[k];
          Object.assign(n,q===1n?inner:{t:'pow',a:inner.t==='root'?{t:'par',a:inner}:inner,b:{t:'val',v:[q,1n]},mark:{2:'²',3:'³'}[q]});
          continue;
        }
        delete n.via;delete n.a;delete n.b;n.t='val';n.v=v;delete n.show;delete n.quiet;
      }
      settle(top);
      // The last line shows the full answer.
      if(top.a.t!=='val'){push(line(top.a,o));explain()}
    }
    const r=answerOf(top.a.v,o),unit=cx(top.a.v)?'':degrees(tree,o);
    if(typeof top.a.v==='number'||r.approx&&!r.exact)o.rounded=true;
    push((r.exact||r.value)+unit);explain();
    if(r.mixed)push(r.mixed+unit);
    if(r.exact){if(r.approx)o.rounded=true;push(r.value+unit)}
    return lines;
  }
  // 5/10+8/10 in place of one factor still needs brackets around it.
  function wrap(top,node,text){
    let parent=null;
    const find=n=>{for(const k of ['a','b'])if(n[k]){if(n[k]===node)parent=[n,k];else find(n[k])}};
    find(top);
    const [p,k]=parent||[];
    if(!p||p.t==='top'||/^(par|abs|fn|log|root)$/.test(p.t))return text;
    const bare=text.replace(/⟦[^⟧]*⟧/g,'1').replace(/√\([^()]*\)/g,'1'),sums=/.[+−]/.test(bare),products=/[×÷]/.test(bare);
    return p.t==='pow'&&/[^\d]/.test(text)||sums&&(p.t==='×'||p.t==='÷'||p.t==='−'&&k==='b')||products&&p.t==='÷'&&k==='b'||k==='b'&&text[0]==='−'?'('+text+')':text;
  }
  const hasX=text=>/x/i.test(text);
  // The i in sin is a letter of its name.
  const hasI=text=>text.replace(/sin/g,'').includes('i');
  // What may have been meant instead: (−3)² for −3², (2i)² for 2i², (2π)² for 2π², 2^(2π) for 2^2π and sin(30)² for sin(30²).
  // Offer the other reading, never change it silently. «settled» is the beginning that ends with a function taken of a
  // finished power, as in 3 x² sin: about that one nothing is asked.
  function signSlip(text,complex=false,settled=''){
    // The gap in 1 1/2 stays: without it the offered line would say 11/2.
    const tight=text=>clean(text).replace(/(\d) +(?=\d)/g,'$1#').replace(/\s/g,'').replace(/#/g,' '),all=tight(text);
    return minusPower(all)||letterPower(all,complex)||longPower(all)||anglePower(all,tight(settled).length);
  }
  function minusPower(s){
    const sign=/(^|[(+−×÷|])−(\d+(?:,\d+)?|,\d+)(²|\^\d+(?![\d,\/πexi])|\^\(\d+\))/g;
    // After a closed bar the minus subtracts: |5|−3². In sin(−30²) the sine was meant to be squared, see anglePower.
    for(const m of s.matchAll(sign)){
      if(m[1]==='|'&&/[\d)πexiu!%²³|]/.test(s[m.index-1]||'')||m[1]==='('&&/(?:sin|cos|tg)$/.test(s.slice(0,m.index)))continue;
      const p=m[3]==='²'?2:+m[3].replace(/\D/g,'');
      if(p%2)continue;
      const from=m.index+m[1].length;
      return {typed:'−'+m[2]+m[3],meant:'(−'+m[2]+')'+m[3],text:s.slice(0,from)+'(−'+m[2]+')'+s.slice(from+1+m[2].length)};
    }
    return null;
  }
  // Keep the entire numeric coefficient, including a mixed number or a leading comma.
  const coefficient='(?:(?:\\d+ )?\\d+(?:,\\d+)?/)?(?:\\d+(?:,\\d+)?|,\\d+)';
  const letterPattern=new RegExp('(^|[(+−×÷|])(−?)('+coefficient+'[πei])([²³]|\\^−?\\d+(?![\\d,/πexi])|\\^\\(−?\\d+\\))','g');
  const longPattern=new RegExp('(\\d+(?:,\\d+)?|,\\d+|[πexi])\\^(−?(?:'+coefficient+'|[πexi])[πexi]+)(?![πexi²³!%^\\d])');
  function letterPower(s,complex){
    for(const m of s.matchAll(letterPattern)){
      if(/^1[πei]$/.test(m[3])||m[3].endsWith('i')&&!complex)continue;
      // In 5−2π² and |5|−2π² the minus subtracts, in −2π² it is a part of the number.
      const apart=m[1]==='|'&&/[\d)πexi!%²³]/.test(s[m.index-1]||'')?m[2].length:0;
      const own=m[2].slice(apart)+m[3],from=m.index+m[1].length+apart;
      return {typed:own+m[4],meant:'('+own+')'+m[4],text:s.slice(0,from)+'('+own+')'+s.slice(from+own.length)};
    }
    return null;
  }
  function longPower(s){
    const m=longPattern.exec(s);
    return m&&{typed:m[0],meant:m[1]+'^('+m[2]+')',text:s.slice(0,m.index)+m[1]+'^('+m[2]+')'+s.slice(m.index+m[0].length)};
  }
  function anglePower(s,settled){
    const number='(?:\\d+(?:,\\d+)?|,\\d+)',angle='(?:'+number+'π?|π)(?:[÷/]'+number+')?';
    const power=new RegExp('(sin|cos|tg)\\((−?'+angle+'|\\(−'+angle+'\\))([²³]|\\^\\(\\d+\\)|\\^\\d+(?![\\d,/πexi]))','g');
    for(let m;m=power.exec(s);){
      const from=m.index+m[1].length,rest=from+1+m[2].length,own=m[2].replace(/[()]/g,'');
      const typed=m[0]+(s[rest+m[3].length]===')'?')':'');
      if(m.index+typed.length===settled)continue;
      let end=rest,depth=1;
      while(end<s.length&&(depth+=s[end]==='('?1:s[end]===')'?-1:0))end++;
      // In tg(2²)³ the outer power would land on the small 2.
      if(/^[²³!%^]/.test(s.slice(end+1)))continue;
      return {typed,meant:m[1]+'('+own+')'+m[3],text:s.slice(0,from)+'('+own+')'+s.slice(rest,end)+s.slice(end+1)};
    }
    return null;
  }
  return {calculate,steps,hasX,hasI,signSlip,otherUnit,mistake,small,low,plain,flat,num:text=>num(xValue(text))};
})();

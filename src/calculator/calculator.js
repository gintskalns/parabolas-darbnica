// A small movable calculator. It knows nothing about the page around it.
//
// const c=mathCalculator.create({title,storageKey,theme,functions,onMore,onChange,topLimit,bottomLimit,opener});
//   theme      optional class name; the page sets the --mc-… colours for it
//   functions  optional; adds powers, roots, angles and logarithms behind a «√ x²» button
//   title      heading of the window
//   storageKey sessionStorage key for the place and the unfinished sum of this tab
//   onMore     optional; adds a «Vairāk» button and receives {expression,output}
//   onChange   optional; called with true or false when the window opens or closes
//   topLimit, bottomLimit  optional callbacks returning the usable vertical bounds
//   opener     optional; receives focus on close, even after a drop or a touch
// c.element, c.open(), c.close(), c.toggle(), c.insert(text), c.isOpen(), c.place(), c.destroy()
// calculate(text) and calculateMore(text,radians=false) return {value,approx} or throw a user message.
const mathCalculator=(()=>{
  // Parse only school arithmetic. Fractions stay exact until the final display,
  // so, for example, 0,1 + 0,2 and 1 ÷ 3 × 3 do not gain rounding errors.
  function calculate(source){
    const fail=()=>{throw Error('Pārbaudi skaitļus, darbības un iekavas.')};
    if(!source.trim())throw Error('Vispirms ievadi izteiksmi.');
    if(source.length>100||/\d\s+\d/.test(source))fail();
    const text=source.replace(/\s/g,'').replace(/[,]/g,'.').replace(/−/g,'-').replace(/×/g,'*').replace(/÷/g,'/');
    let at=0;
    function atom(){
      if(text[at]==='-'){at++;const [a,b]=atom();return [-a,b]}
      if(text[at]==='('){
        at++;const pair=sum();
        if(text[at++]!==')')fail();
        return pair;
      }
      const token=/^(?:\d+(?:\.\d+)?|\.\d+)/.exec(text.slice(at))?.[0];
      if(!token)fail();
      at+=token.length;
      const decimals=token.split('.')[1]?.length||0;
      return [BigInt(token.replace('.','')),10n**BigInt(decimals)];
    }
    function product(){
      let [a,b]=atom();
      while(text[at]==='*'||text[at]==='/'){
        const op=text[at++],[c,d]=atom();
        if(op==='/'&&!c)throw Error('Ar nulli dalīt nedrīkst.');
        if(op==='*'){a*=c;b*=d}else{a*=d;b*=c}
      }
      return [a,b];
    }
    function sum(){
      let [a,b]=product();
      while(text[at]==='+'||text[at]==='-'){
        const op=text[at++],[c,d]=product();
        a=a*d+(op==='+'?c:-c)*b;
        b*=d;
      }
      return [a,b];
    }
    const [n,d]=sum();
    if(at!==text.length)fail();
    const a=n<0n?-n:n,b=d<0n?-d:d,scale=100000000n;
    const approx=a*scale%b!==0n,rounded=(a*scale+b/2n)/b;
    if((a&&!rounded)||rounded>=scale*1000000000000n)throw Error('Rezultāts ir ārpus kalkulatora diapazona.');
    const digits=String(rounded%scale).padStart(8,'0').replace(/0+$/,'');
    const value=((n<0n)!==(d<0n)&&a?'−':'')+String(rounded/scale)+(digits?','+digits:'');
    return {value,approx};
  }

  const small='⁰¹²³⁴⁵⁶⁷⁸⁹',low='₀₁₂₃₄₅₆₇₈₉';
  const plain=(text,set)=>[...text].map(c=>set.indexOf(c)).join('');
  // The larger calculator also knows powers, roots, |x|, angles and logarithms. A value is an exact
  // fraction [n,d], an exact multiple of π {pi:[n,d]} or a rounded number. Anything built on a
  // rounded number stays marked ≈.
  function calculateMore(source,radians=false){
    const fail=()=>{throw Error('Pārbaudi skaitļus, darbības un iekavas.')};
    const stop=text=>{throw Error(text)};
    if(!source.trim())stop('Vispirms ievadi izteiksmi.');
    if(source.length>100||/\d\s+\d/.test(source))fail();
    const text=source.replace(/\s/g,'').replace(/,/g,'.').replace(/−/g,'-').replace(/×/g,'*').replace(/÷/g,'/');
    let at=0;
    const abs=n=>n<0n?-n:n;
    const cut=([n,d])=>{let a=abs(n),b=abs(d);while(b)[a,b]=[b,a%b];a||=1n;return d<0n?[-n/a,-d/a]:[n/a,d/a]};
    const exact=Array.isArray,ratio=v=>Number(v[0])/Number(v[1]);
    const num=v=>exact(v)?ratio(v):v.pi?ratio(v.pi)*Math.PI:v;
    const real=n=>Number.isFinite(n)?n:stop('Skaitlis ir par lielu.');
    const round=v=>v[0]?{pi:v}:[0n,1n];
    const both=(a,b)=>exact(a)&&exact(b);
    const negative=v=>num(v)<0,zero=v=>exact(v)?!v[0]:!num(v);
    const minus=v=>exact(v)?[-v[0],v[1]]:v.pi?{pi:minus(v.pi)}:-v;
    const add=(a,b)=>both(a,b)?cut([a[0]*b[1]+b[0]*a[1],a[1]*b[1]]):a.pi&&b.pi?round(add(a.pi,b.pi)):
      zero(a)?b:zero(b)?a:real(num(a)+num(b));
    const times=(a,b)=>both(a,b)?cut([a[0]*b[0],a[1]*b[1]]):a.pi&&exact(b)?round(times(a.pi,b)):b.pi&&exact(a)?times(b,a):real(num(a)*num(b));
    const over=(a,b)=>zero(b)?stop('Ar nulli dalīt nedrīkst.'):both(a,b)?cut([a[0]*b[1],a[1]*b[0]]):
      a.pi&&exact(b)?round(over(a.pi,b)):a.pi&&b.pi?over(a.pi,b.pi):real(num(a)/num(b));
    function raise(a,b){
      if(zero(a)&&num(b)<=0)stop(zero(b)?'0 nulltajā pakāpē nav noteikts.':'Ar nulli dalīt nedrīkst.');
      if(exact(b)&&b[1]===1n){
        if(!exact(a))return real(num(a)**Number(b[0]));
        const k=abs(b[0]),size=Math.max(abs(a[0]).toString().length,a[1].toString().length);
        if(k*BigInt(size)<=2000n){const [n,d]=[a[0]**k,a[1]**k];return b[0]<0n?cut([d,n]):[n,d]}
        return real(num(a)**Number(b[0]));
      }
      if(negative(a))stop('Negatīvu skaitli tā kāpināt nevar.');
      return real(num(a)**num(b));
    }
    // 25/4 has an exact root because both parts have one.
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
      }
      const x=num(v);
      return k===2?Math.sqrt(x):k===3?Math.cbrt(x):x<0?-((-x)**(1/k)):x**(1/k);
    }
    // Only these angles have a rational sine or tangent, so a table keeps them exact.
    const half=n=>cut([BigInt(n),2n]);
    const sines={0:0,30:1,90:2,150:1,180:0,210:-1,270:-2,330:-1},tangents={0:0,45:2,135:-2,180:0,225:2,315:-2};
    function angle(name,v){
      // The exact size in degrees, when there is one.
      let deg=radians?v.pi?times(v.pi,[180n,1n]):zero(v)?[0n,1n]:null:exact(v)?v:null;
      let x=radians?num(v):num(v)%360*Math.PI/180;
      if(deg){
        const turn=360n*deg[1];
        deg=cut([((deg[0]%turn)+turn)%turn,deg[1]]);
        if(name==='cos'){deg=cut([(deg[0]+90n*deg[1])%turn,deg[1]]);name='sin'}
        const key=deg[1]===1n?Number(deg[0]):-1;
        if(name==='tg'&&(key===90||key===270))stop('Šim leņķim tg nav noteikts.');
        const known=(name==='tg'?tangents:sines)[key];
        if(known!==undefined)return half(known);
        x=ratio(deg)*Math.PI/180;
      }
      return real(name==='sin'?Math.sin(x):name==='cos'?Math.cos(x):Math.tan(x));
    }
    function inverse(name,v){
      const x=num(v);
      if(name!=='tg'&&Math.abs(x)>1)stop(name+'⁻¹ der skaitļiem no −1 līdz 1.');
      const twice=exact(v)?ratio(times(v,[2n,1n])):NaN;
      const known={sin:{'-2':-90,'-1':-30,0:0,1:30,2:90},cos:{'-2':180,'-1':120,0:90,1:60,2:0},tg:{'-2':-45,0:0,2:45}}[name][twice];
      if(known!==undefined)return radians?round(cut([BigInt(known),180n])):[BigInt(known),1n];
      const a=name==='sin'?Math.asin(x):name==='cos'?Math.acos(x):Math.atan(x);
      return radians?a:a*180/Math.PI;
    }
    function logarithm(v,base){
      if(num(v)<=0)stop('Logaritms ir tikai pozitīviem skaitļiem.');
      if(exact(v)&&v[0]===v[1])return [0n,1n];
      if(!base)return Math.log(num(v));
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
      if(v[0]>200n)stop('Skaitlis ir par lielu.');
      let n=1n;for(let k=2n;k<=v[0];k++)n*=k;
      return [n,1n];
    }
    let bars=0;
    const names=/^(?:(sin|cos|tg|tan)(⁻¹)?|(ln|lg|log)([₀-₉]*)|([⁰¹²³⁴⁵⁶⁷⁸⁹]*)√|∛)/;
    function atom(){
      const c=text[at];
      if(c==='('){at++;const v=sum();if(text[at++]!==')')fail();return v}
      if(c==='|'){at++;bars++;const v=sum();if(text[at++]!=='|')fail();bars--;return negative(v)?minus(v):v}
      if(c==='π'){at++;return {pi:[1n,1n]}}
      if(c==='e'){at++;return Math.E}
      const word=names.exec(text.slice(at));
      if(word){
        const [all,trig,back,log,base,index]=word;
        at+=all.length;
        if(all==='∛')return root(atom(),3);
        if(trig)return (back?inverse:angle)(trig==='tan'?'tg':trig,atom());
        if(log){
          const n=base?+plain(base,low):10;
          if(base&&(log!=='log'||n<2||n>999))stop('Logaritma bāze ir vesels skaitlis no 2 līdz 999.');
          return logarithm(atom(),log==='ln'?0:n);
        }
        const n=index?+plain(index,small):2;
        if(n<2||n>99)stop('Saknes pakāpe ir vesels skaitlis no 2 līdz 99.');
        return root(atom(),n);
      }
      const token=/^(?:\d+(?:\.\d+)?|\.\d+)/.exec(text.slice(at))?.[0];
      if(!token)fail();
      at+=token.length;
      return cut([BigInt(token.replace('.','')),10n**BigInt(token.split('.')[1]?.length||0)]);
    }
    function power(){
      let v=atom();
      for(;;){
        const c=text[at];
        if(c==='²'||c==='³'){at++;v=raise(v,[c==='²'?2n:3n,1n])}
        else if(c==='!'){at++;v=factorial(v)}
        else break;
      }
      if(text[at]==='^'){at++;v=raise(v,signed(power))}
      return v;
    }
    // −3² is −9: the power comes first, then the sign.
    function signed(next){if(text[at]==='-'){at++;return minus(signed(next))}return next()}
    function product(){
      let v=signed(power);
      for(;;){
        const c=text[at];
        if(c==='*'||c==='/'){at++;const w=signed(power);v=c==='*'?times(v,w):over(v,w)}
        // 2√(9), 3π and 2(3+4) need no sign, exactly as on paper.
        else if(c&&(c==='('||c==='π'||c==='e'||c==='|'&&!bars||names.test(text.slice(at))))v=times(v,power());
        else return v;
      }
    }
    function sum(){
      let v=product();
      while(text[at]==='+'||text[at]==='-'){const c=text[at++],w=product();v=add(v,c==='+'?w:minus(w))}
      return v;
    }
    const v=sum();
    if(at!==text.length)fail();
    if(exact(v)){
      const n=abs(v[0]),scale=100000000n,rounded=(n*scale+v[1]/2n)/v[1];
      if(rounded>=scale*1000000000000n)stop('Skaitlis ir par lielu.');
      const digits=String(rounded%scale).padStart(8,'0').replace(/0+$/,'');
      return {value:(v[0]<0n&&rounded?'−':'')+rounded/scale+(digits?','+digits:''),approx:n*scale%v[1]!==0n};
    }
    const x=num(v);
    if(Math.abs(x)>=1e12)stop('Skaitlis ir par lielu.');
    // Eight decimals are shown, so a leftover like 0,0000000000000002 reads as zero.
    return {value:x.toFixed(8).replace(/\.?0+$/,'').replace(/^-0$/,'0').replace('.',',').replace('-','−'),approx:true};
  }

  // Three groups of seven keys; the eighth place always turns to the next group.
  const groups=[['Pakāpes un saknes',[['x²','²','Kvadrātā'],['xⁿ','^','Kāpināt pakāpē'],['√','√(','Kvadrātsakne'],['ⁿ√','root','Sakne ar pakāpi. Vispirms ievadi pakāpi'],
      ['1/x','flip','Apgrieztais skaitlis'],['|x|','bars','Modulis'],['π','π','Pī']]],
    ['Leņķi',[['sin','sin(','Sinuss'],['cos','cos(','Kosinuss'],['tg','tg(','Tangenss'],['π','π','Pī'],
      ['sin⁻¹','sin⁻¹(','Leņķis no sinusa'],['cos⁻¹','cos⁻¹(','Leņķis no kosinusa'],['tg⁻¹','tg⁻¹(','Leņķis no tangensa']]],
    ['Logaritmi',[['lg','lg(','Decimāllogaritms'],['ln','ln(','Naturālais logaritms'],['logₐ','base','Logaritms ar bāzi. Vispirms ievadi bāzi'],['e','e','Skaitlis e'],
      ['eˣ','e^(','e pakāpē'],['10ˣ','10^(','10 pakāpē'],['n!','!','Faktoriāls']]]];
  const angles=/sin|cos|tg|tan/;
  const keys=['C','(',')','⌫','7','8','9','÷','4','5','6','×','1','2','3','−','0',',','=','+'];
  const gap=6;
  function create({title='Kalkulators',storageKey='math.calculator.v1',theme='',functions=false,onMore,onChange,
    topLimit=()=>0,bottomLimit=()=>innerHeight,opener}={}){
    const box=document.createElement('section');
    box.className='mc-window '+theme;box.hidden=true;box.setAttribute('aria-label',title);
    box.innerHTML='<div class="mc-head"><button type="button" class="mc-grip"><i aria-hidden="true"></i><span></span></button>'+
      '<button type="button" class="mc-corner" aria-label="Pārlikt citā stūrī" title="Citā stūrī"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6"/></svg></button>'+
      '<button type="button" class="mc-fold">Sakļaut <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 15 7-7 7 7"/></svg></button></div>'+
      '<div class="mc-top">'+(functions?'<button type="button" class="mc-side mc-more-keys" aria-expanded="false"></button><button type="button" class="mc-unit" hidden></button>':
        onMore?'<button type="button" class="mc-side mc-more">Vairāk</button>':'')+
      '<div class="mc-display"><input type="text" inputmode="none" maxlength="100" autocomplete="off" spellcheck="false" aria-label="Izteiksme" placeholder="Ievadi darbību"><output aria-label="Rezultāts"></output></div></div>'+
      (functions?'<div class="mc-keys mc-extra" hidden></div>':'')+
      '<div class="mc-keys mc-basic"></div><span class="mc-say" role="status"></span>';
    const one=q=>box.querySelector(q),input=one('input'),output=one('output'),grip=one('.mc-grip');
    one('.mc-grip span').textContent=title;
    grip.setAttribute('aria-label',title+'. Velc vai lieto bultiņas, lai pārvietotu');
    // The place is kept as a share of the free space, so turning the phone keeps the same side.
    let at={x:1,y:1},result=null,drag=null,back=null;
    // Wide screens have room for the function keys from the start.
    let wide=functions&&innerWidth>=900,group=0,radians=false;
    const solveText=text=>functions?calculateMore(text,radians):calculate(text);
    const save=()=>{try{sessionStorage.setItem(storageKey,JSON.stringify({...at,text:input.value,done:!!result,wide,group,radians}))}catch{}};
    try{
      const old=JSON.parse(sessionStorage.getItem(storageKey));
      if(old&&[old.x,old.y].every(n=>Number.isFinite(n)&&n>=0&&n<=1))at={x:old.x,y:old.y};
      if(typeof old?.text==='string')input.value=old.text.slice(0,100);
      if(functions&&typeof old?.wide==='boolean')wide=old.wide;
      if(functions&&Number.isInteger(old?.group)&&groups[old.group])group=old.group;
      // Angles always start in degrees, so an answer in radians is not brought back.
      if(old?.done&&!(old.radians&&angles.test(input.value)))solve();
      else if(functions)say(hint());
    }catch{/* It also works without storage. */}
    function room(){
      let top=Math.max(gap,Math.ceil(topLimit())+gap),bottom=Math.min(innerHeight,Math.floor(bottomLimit()))-gap;
      // Measure the full content even if the previous viewport clipped it.
      const height=box.scrollHeight+2*box.clientTop;
      if(height>bottom-top){
        // Give up the reserved space first, then the margins, before scrolling.
        top=Math.max(0,Math.min(gap,Math.floor((innerHeight-height)/2)));
        bottom=innerHeight-top;
      }
      box.style.maxHeight=(bottom-top)+'px';
      box.classList.toggle('mc-scroll',height>innerHeight);
      return {left:gap,top,x:Math.max(0,document.documentElement.clientWidth-box.offsetWidth-2*gap),
        y:Math.max(0,bottom-top-box.offsetHeight)};
    }
    function place(){
      if(box.hidden)return;
      const r=room();
      box.style.left=r.left+at.x*r.x+'px';box.style.top=r.top+at.y*r.y+'px';
    }
    function moveTo(left,top){
      const r=room(),part=(n,start,size)=>size?Math.max(0,Math.min(1,(n-start)/size)):0;
      if(r.x)at.x=part(left,r.left,r.x);
      if(r.y)at.y=part(top,r.top,r.y);
      place();
    }
    // One tap goes round the corners: a way to move the window without dragging.
    function corner(){
      const order=[[1,1],[0,1],[0,0],[1,0]];
      const now=order.findIndex(([x,y])=>x===Math.round(at.x)&&y===Math.round(at.y));
      const exact=at.x===order[now][0]&&at.y===order[now][1];
      [at.x,at.y]=order[exact?(now+1)%4:now];place();save();
    }
    grip.addEventListener('pointerdown',e=>{
      if(e.button||!e.isPrimary)return;
      const r=box.getBoundingClientRect();
      drag={id:e.pointerId,dx:e.clientX-r.left,dy:e.clientY-r.top};
      grip.setPointerCapture(e.pointerId);box.classList.add('mc-moving');
    });
    grip.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId)moveTo(e.clientX-drag.dx,e.clientY-drag.dy)});
    // A finger lifted while moving starts a fling that swallows the next key. Cancel it during a move.
    grip.addEventListener('touchmove',e=>{if(drag&&e.cancelable)e.preventDefault()},{passive:false});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])grip.addEventListener(type,()=>{
      if(!drag)return;
      drag=null;box.classList.remove('mc-moving');save();
    });
    grip.addEventListener('keydown',e=>{
      const step={ArrowLeft:[-24,0],ArrowRight:[24,0],ArrowUp:[0,-24],ArrowDown:[0,24]}[e.key];
      if(!step)return;
      e.preventDefault();
      const r=box.getBoundingClientRect();moveTo(r.left+step[0],r.top+step[1]);save();
    });

    // While a root or a logarithm is being filled in, its small number is also said in full size.
    function hint(){
      const root=/([⁰¹²³⁴⁵⁶⁷⁸⁹]+)√\([^()]*$/.exec(input.value),log=/log([₀-₉]+)\([^()]*$/.exec(input.value);
      return root?plain(root[1],small)+'. pakāpes sakne':log?'Logaritms ar bāzi '+plain(log[1],low):'';
    }
    function say(text){
      output.textContent=text;box.classList.toggle('mc-hint',!!text);
      if(text)box.scrollTop=0;
    }
    function edit(){
      result=null;say(functions?hint():'');input.removeAttribute('aria-invalid');unit();save();
    }
    function put(text){
      if(text.length>input.maxLength){result=null;say('Izteiksme ir par garu.');return false}
      input.value=text;input.scrollLeft=input.scrollWidth;edit();return true;
    }
    function insert(text){
      const previous=result?.value;
      let old=input.value;
      if(previous!==undefined){
        const power=/^[\^²³!]/.test(text);
        // A negative answer needs brackets before it can be raised to a power.
        old=power&&previous[0]==='−'?'('+previous+')':power||/^[+−×÷]/.test(text)?previous:'';
      }
      // 5 and then 10ˣ is 5 × 10ˣ, not 510ˣ.
      if(functions&&/^\d/.test(text)&&(text.length>1?/[\d,)πe!²³]$/:/[)πe!²³]$/).test(old))old+='×';
      put(old+text);
    }
    // The last number, with its own minus sign: 7−|x| keeps 7, but −7 and 2×(−7 give −7.
    function last(text){return /(?:^|[(+−×÷^|*\/-])([−-]\d+(?:[,.]\d+)?)$/.exec(text)?.[1]||/\d+(?:[,.]\d+)?$/.exec(text)?.[0]||''}
    function special(name){
      const before=result?result.value:input.value,number=last(before),head=before.slice(0,before.length-number.length);
      if(name==='root'||name==='base'){
        const whole=!result&&/^\d+$/.test(number)?number:'';
        if(!whole){say(name==='root'?'Vispirms pakāpe: 5 ⁿ√ 32':'Vispirms bāze: 2 logₐ 8');return}
        const sign=/[)πe!²³]$/.test(head)?'×':'';
        put(head+sign+(name==='root'?[...whole].map(c=>small[c]).join('')+'√(':'log'+[...whole].map(c=>low[c]).join('')+'('));
        return;
      }
      if(!number){insert(name==='flip'?'1÷(':'|');return}
      if(name==='bars'){
        // An open bar is closed; otherwise the number just typed goes between two bars.
        put((head.match(/\|/g)?.length||0)%2?before+'|':head+'|'+number+'|');return;
      }
      const inner=/^[−-]/.test(number)?'('+number+')':number;
      put(head?head+'(1÷'+inner+')':'1÷'+inner);
    }
    function erase(text){
      if(!functions)return text.slice(0,-1);
      // A key that wrote several signs is taken back at once; the small number becomes a normal one again.
      const token=/(?:([⁰¹²³⁴⁵⁶⁷⁸⁹]+)√|log([₀-₉]+)|(?:sin|cos|tg)(?:⁻¹)?|lg|ln|√|e\^|10\^|1÷)\($/.exec(text);
      return token?text.slice(0,token.index)+(token[1]?plain(token[1],small):token[2]?plain(token[2],low):''):text.slice(0,-1);
    }
    function solve(){
      try{
        const missing=functions?(input.value.match(/\(/g)?.length||0)-(input.value.match(/\)/g)?.length||0):0;
        if(missing>0)input.value+=')'.repeat(missing);
        result=solveText(input.value);say('');output.textContent=(result.approx?'≈ ':'= ')+result.value;
        input.removeAttribute('aria-invalid');
      }catch(error){result=null;say('');output.textContent=error.message;input.setAttribute('aria-invalid','true')}
      box.scrollTop=0;unit();save();
    }
    // The angle unit is shown, and can be changed, whenever it matters for the answer.
    function unit(){
      const el=box.querySelector('.mc-unit');
      if(!el)return;
      el.hidden=!(wide&&group===1||angles.test(input.value));
      el.innerHTML=(radians?'RAD':'DEG')+'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4"/></svg>';
      el.setAttribute('aria-label',radians?'Leņķi radiānos. Pārslēgt uz grādiem':'Leņķi grādos. Pārslēgt uz radiāniem');
    }
    function press(key){
      if(key==='=')solve();
      else if(key==='C'||key==='⌫'){input.value=key==='C'?'':erase(input.value);edit()}
      else insert(key);
    }
    for(const key of keys){
      const el=document.createElement('button');el.type='button';el.textContent=key;el.dataset.key=key;
      el.className=key==='='?'mc-main':/[\d,]/.test(key)?'':'mc-op';
      if(key==='C'||key==='⌫')el.setAttribute('aria-label',key==='C'?'Notīrīt':'Dzēst pēdējo zīmi');
      el.onclick=()=>press(key);one('.mc-basic').append(el);
    }
    if(functions){
      const more=one('.mc-extra'),side=one('.mc-more-keys');
      const show=()=>{
        const [name,list]=groups[group];
        more.hidden=!wide;more.setAttribute('role','group');more.setAttribute('aria-label',name);
        more.replaceChildren();
        for(const [label,text,title] of list){
          const el=document.createElement('button');el.type='button';el.textContent=label;el.dataset.key=label;
          el.className='mc-fn';el.setAttribute('aria-label',title);el.title=title;
          el.onclick=()=>/^(root|base|flip|bars)$/.test(text)?special(text):insert(text);more.append(el);
        }
        const next=document.createElement('button');next.type='button';next.className='mc-next';
        next.innerHTML='<span>Vēl →</span><small>'+(group+1)+' no '+groups.length+'</small>';
        next.setAttribute('aria-label','Nākamā grupa: '+groups[(group+1)%groups.length][0]);
        next.onclick=()=>{group=(group+1)%groups.length;show();save();more.lastElementChild.focus({preventScroll:true})};
        more.append(next);
        side.innerHTML=wide?'<span>Mazāk</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 15 7-7 7 7"/></svg>':'<b aria-hidden="true">√<br>x²</b>';
        side.setAttribute('aria-label',wide?'Mazāk: paslēpt funkcijas':'Funkcijas');
        side.setAttribute('aria-expanded',String(wide));unit();place();
      };
      side.onclick=()=>{wide=!wide;show();save()};show();
      one('.mc-unit').onclick=()=>{
        radians=!radians;
        const again=result&&angles.test(input.value);
        if(angles.test(input.value))result=null;
        if(!result)say(radians?'Leņķi radiānos'+(again?'. Spied =':''):'Leņķi grādos'+(again?'. Spied =':''));
        unit();save();
      };
    }
    input.oninput=edit;
    // The physical keyboard works anywhere in the window.
    box.addEventListener('keydown',e=>{
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      const key={'*':'×','/':'÷','-':'−','.':',','Enter':'='}[e.key]||e.key;
      if(key==='='&&(e.target===input||e.key==='=')){e.preventDefault();solve();return}
      if(e.target===input){
        // Use the same shortcuts at the end of typed input, preserving normal selection edits.
        if(functions&&input.selectionStart===input.value.length){
          if(!result&&/^\d$/.test(key)&&/[)πe!²³]$/.test(input.value)){e.preventDefault();insert(key);return}
          if(key==='Backspace'&&erase(input.value)!==input.value.slice(0,-1)){e.preventDefault();press('⌫');return}
        }
        if(!result||key.length!==1)return;
        if(/[+−×÷]/.test(key)){e.preventDefault();insert(key)}else if(/[\d(,a-z√π|]/.test(key))input.select();
      }else if(/^[\d+−×÷(),]$/.test(key)||functions&&/^[\^|]$/.test(key)){e.preventDefault();insert(key)}
      else if(key==='Backspace'){e.preventDefault();press('⌫')}
    });
    function open(focus=true){
      if(!box.hidden)return;
      back=opener||document.activeElement;box.hidden=false;box.scrollTop=0;place();onChange?.(true);
      if(focus)input.focus({preventScroll:true});
      document.addEventListener('keydown',escape);
    }
    // Dragging or tapping elsewhere may have moved focus outside the window.
    function escape(e){
      if(e.key==='Escape'&&!e.defaultPrevented&&box.getClientRects().length){e.preventDefault();close()}
    }
    function close(){
      if(box.hidden)return;
      document.removeEventListener('keydown',escape);
      box.hidden=true;onChange?.(false);
      if(back?.isConnected)back.focus({preventScroll:true});
    }
    one('.mc-corner').onclick=corner;one('.mc-fold').onclick=close;
    if(onMore)one('.mc-more').onclick=()=>{const state={expression:input.value,output:output.textContent};close();onMore(state)};
    const observer=new ResizeObserver(place);
    observer.observe(box);
    observer.observe(one('.mc-top'));
    addEventListener('resize',place);
    addEventListener('scroll',place,{passive:true});
    return {element:box,open,close,insert,place,isOpen:()=>!box.hidden,toggle:()=>box.hidden?open():close(),
      needsPlus:()=>!result&&/[\d)]\s*$/.test(input.value),
      destroy(){document.removeEventListener('keydown',escape);observer.disconnect();removeEventListener('resize',place);removeEventListener('scroll',place);box.remove()}};
  }
  return {calculate,calculateMore,create};
})();

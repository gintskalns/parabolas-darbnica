// A small movable calculator. It knows nothing about the page around it.
//
// const c=mathCalculator.create({title,storageKey,theme,functions,page,onMore,onChange,topLimit,bottomLimit,start,opener});
//   theme      optional class name; the page sets the --mc-… colours for it
//   functions  optional; adds four groups of function keys, worked steps and a history. Needs schoolMath (math.js)
//   page       optional links to the page around the calculator, used with functions:
//              numbers() → [{label,text,formula}] to take, answers() → [{label,put(result)}] to fill in,
//              graph(text) → '' or a message when the page cannot draw it
//   title      heading of the window
//   storageKey sessionStorage key for the place and the unfinished sum of this tab
//   onMore     optional; adds a «Vairāk» button and receives {expression,output}
//   onChange   optional; called with true or false when the window opens or closes
//   topLimit, bottomLimit  optional callbacks: bounds for automatic places. They give way when the keys
//              do not fit, and a pupil may drag the window anywhere on the screen
//   start      optional {x,y} from 0 to 1: where the window opens first
//   opener     optional; receives focus on close, even after a drop or a touch
// c.element, c.open(), c.close(), c.toggle(), c.insert(text), c.isOpen(), c.place(), c.destroy()
// calculate(text) returns {value,approx} or throws a user message.
const mathCalculator=(()=>{
  // Parse only school arithmetic. Fractions stay exact until the final display,
  // so, for example, 0,1 + 0,2 and 1 ÷ 3 × 3 do not gain rounding errors.
  function calculate(source){
    // With math.js on the page the message says what exactly is missing.
    const fail=()=>{throw Error(typeof schoolMath==='undefined'?'Pārbaudi skaitļus, darbības un iekavas.':schoolMath.mistake(source))};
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
    // Twelve digits in all, but never fewer than eight after the comma, like schoolMath.
    const a=n<0n?-n:n,b=d<0n?-d:d,places=a*10000n<b?8:Math.max(8,12-String(a/b).length),scale=10n**BigInt(places);
    const approx=a*scale%b!==0n,rounded=(a*scale+b/2n)/b;
    if((a&&!rounded)||rounded>=scale*1000000000000n)throw Error('Rezultāts ir ārpus kalkulatora diapazona.');
    const digits=String(rounded%scale).padStart(places,'0').replace(/0+$/,'');
    const value=((n<0n)!==(d<0n)&&a?'−':'')+String(rounded/scale)+(digits?','+digits:'');
    return {value,approx};
  }

  const small='⁰¹²³⁴⁵⁶⁷⁸⁹',low='₀₁₂₃₄₅₆₇₈₉';
  const plain=(text,set)=>[...text].map(c=>set.indexOf(c)).join('');

  // Four groups of seven keys; the eighth place always turns to the next group.
  const groups=[['Daļas, procenti, x un i',[['a/b','frac','Daļsvītra. Vispirms ievadi skaitītāju'],['1½','mixed','Jaukts skaitlis. Veselos var izlaist'],['%','percent','Procenti'],
      ['+/−','sign','Mainīt skaitļa zīmi'],['|x|','bars','Modulis'],['x','x','Mainīgais x'],['i','i','Imaginārā vienība i']]],
    ['Pakāpes un saknes',[['x²','²','Kvadrātā'],['x³','³','Kubā'],['xⁿ','^','Kāpināt pakāpē'],['√','√(','Kvadrātsakne'],['³√','³√(','Kubsakne'],
      ['ⁿ√','root','Sakne ar pakāpi. Vispirms ievadi pakāpi'],['×10ⁿ','×10^(','Reiz desmit pakāpē']]],
    ['Leņķi',[['sin','sin(','Sinuss'],['cos','cos(','Kosinuss'],['tg','tg(','Tangenss'],['π','π','Pī'],
      ['sin⁻¹','sin⁻¹(','Leņķis no sinusa'],['cos⁻¹','cos⁻¹(','Leņķis no kosinusa'],['tg⁻¹','tg⁻¹(','Leņķis no tangensa']]],
    ['Logaritmi',[['lg','lg(','Decimāllogaritms'],['ln','ln(','Naturālais logaritms'],['logₐ','base','Logaritms ar bāzi. Vispirms ievadi bāzi'],['e','e','Skaitlis e'],
      ['eˣ','e^(','e pakāpē'],['10ˣ','10^(','10 pakāpē'],['n!','!','Faktoriāls']]]];
  const angles=/sin|cos|tg|tan/;
  // A function key with nothing in its bracket yet.
  const empty=/(?:√|(?:sin|cos|tg)(?:⁻¹)?|lg|ln|e\^|10\^)\($/;
  const special=/^(?:root|base|bars|frac|mixed|percent|sign)$/;

  // Fractions with a bar, raised powers and air around the signs. The text is escaped first.
  function pretty(text){
    const one=t=>t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
      .replace(/\^\(([^()]*)\)/g,'<sup>$1</sup>').replace(/\^(−?(?:\d+(?:,\d+)?|,\d+|[xπei]))/g,'<sup>$1</sup>')
      .replace(/√\((\d+(?:,\d+)?|x)\)/g,'√$1').replace(/√(\d+(?:,\d+)?|x)/g,'√<u>$1</u>')
      .replace(/([\d)!%²³πexiu>|⁰¹⁴⁵⁶⁷⁸⁹]) ?([+−×÷])(?![^<]*<\/sup>)/g,'$1 $2 ')
      // Books write the imaginary unit in italics. The i in sin stays.
      .replace(/(^|[^\w<\/]|\d)i(?![a-zA-Z])/g,'$1<em>i</em>');
    return text.replace(/(^|[^\d,/])((?:\d+ )?)(\d+(?:,\d+)?)\/(\d+(?:,\d+)?)(?![\d,/²³^])/g,'$1$2⟦$3¦$4⟧')
      .split(/(⟦[^⟧]*⟧)/).map((part,i,all)=>{
        const f=/^⟦([^¦]*)¦([^⟧]*)⟧$/.exec(part);
        if(f)return '<span class="mc-bar"><span>'+one(f[1])+'</span><span>'+one(f[2])+'</span></span>';
        // A sign right after a fraction is a sign between two numbers.
        const t=i&&all[i-1][0]==='⟦'?part.replace(/^([+−×÷])/,' $1 '):part;
        return one(t);
      }).join('');
  }
  // Drawn with large dots: in a hurry the ÷ of many fonts looks like +.
  const divide='<svg class="mc-divide" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h18"/><circle cx="12" cy="4" r="2.9"/><circle cx="12" cy="20" r="2.9"/></svg>';
  const keys=['C','(',')','⌫','7','8','9','÷','4','5','6','×','1','2','3','−','0',',','=','+'];
  const gap=6;
  // What a button is for. Shown under the mouse, at the keyboard focus and, for the guess, after a tap.
  const tips={
    guess:'<b>Minējums</b><p>Vispirms pats uzmini atbildi. Kalkulators parādīs, cik tuvu trāpīji.</p>'+
      '<p>1. Ieraksti darbību.<br>2. Spied «=» vai «Minējums».<br>3. Ieraksti minējumu un spied «=».</p>'+
      '<p><b>Labi der:</b> reizināšanai, dalīšanai, daļām, procentiem un saknēm. Piemēram, 19 × 21 ir apmēram 20 × 20 = 400.</p>'+
      '<p><b>Mazāk der:</b> sin, cos, tg un logaritmiem, jo tos galvā uzminēt ir grūti.</p>',
    frac:'<b>Daļa a/b</b><p>Skaitītājs, a/b, saucējs. Spied 1 a/b 3, un būs '+pretty('1/3')+'. Spied 5 a/b 3, un būs '+pretty('5/3')+'.</p>',
    bars:'<b>Modulis |x|</b><p>Skaitļa attālums līdz nullei: |−5| = 5.</p><p>Uzspied pēc skaitļa vai iekavām, un svītras būs abās pusēs.</p>'+
      '<p>Garākai izteiksmei uzspied vispirms, tad ieraksti to un uzspied vēlreiz.</p>',
    mixed:'<b>Jaukts skaitlis 1½</b><p>Lai ievadītu '+pretty('2 1/2')+', spied 2, 1½, 1, a/b, 2.</p>'+
      '<p>Ja veselā skaitļa nav, sāc ar 1½ vai uzreiz ar skaitītāju: 1½, 5, a/b, 3 ir '+pretty('5/3')+'.</p>',
    steps:'<b>Kā iznāca?</b><p>Parāda pēdējo aprēķinu pa soļiem.</p>',
    past:'<b>Vēsture</b><p>Tavi pēdējie 12 aprēķini. Uzspied uz aprēķina, lai to atvērtu vēlreiz.</p>',
    page:'<b>No lapas</b><p>Paņem skaitļus no atvērtā uzdevuma un ieliek rezultātu atbildes laukā.</p>',
    unit:'<b>DEG un RAD</b><p>DEG: leņķi grādos. RAD: leņķi radiānos. 180° ir π radiāni.</p><p>Tas ietekmē tikai sin, cos un tg.</p>',
    graph:'<b>Grafiks</b><p>Uzzīmē šo izteiksmi lapas grafikā.</p>',
    i:'<b>Imaginārā vienība <em>i</em></b><p>Reāla skaitļa kvadrāts nekad nav negatīvs, tāpēc starp reālajiem skaitļiem √(−4) nav.</p>'+
      '<p>Matemātiķi ieviesa jaunu skaitli <em>i</em>, kura kvadrāts ir −1. Ar to √(−4) = 2<em>i</em>, jo <span>(2<em>i</em>)² = −4.</span></p>'+
      '<p>Skaitli 3 + 2<em>i</em> sauc par kompleksu: 3 ir reālā daļa, 2 ir imaginārā daļa.</p>'
  };
  // One sign at a time: a new sign replaces the last one, and only a minus can start a number.
  function beforeSign(old,sign){
    if(!/^[+−×÷]$/.test(sign))return old;
    const rest=old.replace(sign==='−'?/[+−-]$/:/[+−×÷*/-]+$/,'');
    return sign==='−'||rest&&!/[(^]$/.test(rest)?rest:null;
  }
  // Hold ⌫ to keep erasing. The click that ends a hold is not one more press.
  function repeat(el,action){
    let timer=0,held=false;
    const stop=()=>{clearTimeout(timer);timer=0};
    const again=()=>{held=true;action();timer=setTimeout(again,90)};
    el.addEventListener('pointerdown',e=>{
      stop();held=false;
      if(!e.button&&e.isPrimary)timer=setTimeout(again,450);
    });
    for(const type of ['pointerup','pointercancel','pointerleave'])el.addEventListener(type,stop);
    el.addEventListener('contextmenu',e=>e.preventDefault());
    el.onclick=e=>{
      stop();
      const skip=held&&e.detail;held=false;
      if(!skip)action();
    };
  }
  function create({title='Kalkulators',storageKey='math.calculator.v1',theme='',functions=false,page,onMore,onChange,
    topLimit=()=>0,bottomLimit=()=>innerHeight,start={x:1,y:1},opener}={}){
    const box=document.createElement('section');
    box.className='mc-window '+theme+(functions?' mc-full':'');box.hidden=true;box.setAttribute('aria-label',title);
    const field=(cls,label,hint='')=>'<input type="text" class="'+cls+'" inputmode="none" maxlength="100" autocomplete="off" spellcheck="false" aria-label="'+label+'" placeholder="'+hint+'">';
    box.innerHTML='<div class="mc-head"><button type="button" class="mc-grip"><i aria-hidden="true"></i><span></span></button>'+
      (functions?'<button type="button" class="mc-size"></button>':'')+
      '<button type="button" class="mc-fold">Sakļaut <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 15 7-7 7 7"/></svg></button></div>'+
      '<div class="mc-top">'+(functions?'<button type="button" class="mc-side mc-more-keys" aria-expanded="false"></button><button type="button" class="mc-unit" hidden></button>':
        onMore?'<button type="button" class="mc-side mc-more">Vairāk</button>':'')+
      '<div class="mc-display">'+field('mc-input','Izteiksme','Ievadi darbību')+'<output aria-label="Rezultāts"></output></div></div>'+
      (functions?'<div class="mc-aux" hidden><label><span></span>'+field('mc-second','x vērtība')+'</label><button type="button" class="mc-graph" hidden>Grafiks</button></div>'+
        '<button type="button" class="mc-note" hidden></button>'+
        '<div class="mc-tools"><button type="button" data-tool="steps">Kā iznāca?</button><button type="button" data-tool="past">Vēsture</button>'+
        (page?'<button type="button" data-tool="page">No lapas</button>':'')+'<button type="button" data-tool="guess" aria-pressed="false">Minējums <span aria-hidden="true"></span></button></div>'+
        '<div class="mc-panel" role="region" tabindex="-1" hidden></div><div class="mc-keys mc-extra" hidden></div>'+
        '<div class="mc-panes" hidden></div><div class="mc-tip" role="tooltip" hidden></div>':'')+
      '<div class="mc-keys mc-basic"></div><span class="mc-say" role="status"></span><span class="mc-probe" aria-hidden="true">Kalkulators Minējums</span>';
    const one=q=>box.querySelector(q),input=one('.mc-input'),output=one('output'),grip=one('.mc-grip');
    const second=one('.mc-second'),aux=one('.mc-aux'),note=one('.mc-note'),panel=one('.mc-panel');
    one('.mc-grip span').textContent=title;
    grip.setAttribute('aria-label',title+'. Velc vai lieto bultiņas, lai pārvietotu. Uzspied, lai pārliktu citā stūrī');
    grip.title='Velc, lai pārvietotu. Uzspied, lai pārliktu citā stūrī';
    // The place is kept as a share of the free space, so turning the phone keeps the same side.
    // A place chosen by dragging is free: it uses the whole screen, also above the instructions.
    let at={x:start.x,y:start.y,free:false},result=null,drag=null,back=null;
    // Wide screens have room for the function keys from the start.
    let wide=functions&&innerWidth>=900,group=0,radians=false;
    // Complex numbers are off until the pupil asks for them. The first complex answer comes with a sentence about its parts.
    let complex=false,met=false;
    // «Izvērst»: every function key at once. A wide screen also keeps the steps, the history and the page beside them.
    let big=false;
    // A phone can enlarge the text without telling the style sheet. The window grows by the same share.
    let zoom=1;
    const fits=()=>functions&&(innerWidth>=700*zoom?innerHeight>=600:innerWidth>=375&&innerHeight>=640);
    const large=()=>big&&fits(),panes=()=>large()&&innerWidth>=700*zoom;
    // The second line holds the value of x, or the pupil's own guess. The keys write into the line used last.
    let line=input,asked=false,folded=false,second_='',xText='',guessing=false,past=[],soft='',fresh=false,loose=null;
    // The answer a function key has just replaced, and a text with a × that a key added.
    let prior=null,glued='';
    // What the last keys did: a sign set right after «(», the text before a sign, a number made with ×10ⁿ, and signs written in front of the key's own.
    let flipped=null,turnedBy=null,power10=null,written=[],taking='';
    // Where the pupil has put the cursor: the part to the right of it, and whether a selection goes away.
    let tail='',aimed=false,all=false,removed=false;
    const hasX=()=>functions&&schoolMath.hasX(input.value);
    const save=()=>{try{sessionStorage.setItem(storageKey,JSON.stringify({...at,text:input.value,done:!!result,wide,big,group,radians,...(functions?{xText,guessing,past,soft,complex,met}:{})}))}catch{}};
    try{
      const old=JSON.parse(sessionStorage.getItem(storageKey));
      if(old&&[old.x,old.y].every(n=>Number.isFinite(n)&&n>=0&&n<=1))at={x:old.x,y:old.y,free:old.free===true};
      if(typeof old?.text==='string')input.value=old.text.slice(0,100);
      if(functions&&typeof old?.wide==='boolean')wide=old.wide;
      if(functions)big=old?.big===true;
      if(functions&&Number.isInteger(old?.group)&&groups[old.group])group=old.group;
      if(functions){
        if(typeof old?.xText==='string')xText=old.xText.slice(0,100);
        guessing=old?.guessing===true;complex=old?.complex===true;met=old?.met===true;
        if(typeof old?.soft==='string')soft=old.soft;
        if(Array.isArray(old?.past))past=old.past.filter(r=>r&&['text','x','sign','shown'].every(k=>typeof r[k]==='string'&&r[k].length<200)).slice(0,12);
        if(hasX()){asked=!!old?.done;ask('x')}
      }
      // Angles always start in degrees, so an answer in radians is not brought back.
      if(old?.done&&!(old.radians&&angles.test(input.value))&&(!hasX()||xText))finish(work());
      else if(functions)say(hint());
    }catch{/* It also works without storage. */}
    function room(){
      let top=at.free?gap:Math.max(gap,Math.ceil(topLimit())+gap),bottom=(at.free?innerHeight:Math.min(innerHeight,Math.floor(bottomLimit())))-gap;
      if(functions)box.classList.toggle('mc-tight',innerHeight<620);
      // Measure the full content even if the previous viewport clipped it.
      box.style.maxHeight='none';
      const need=box.offsetHeight;
      // All keys matter more than what lies under the window: use the space below, the space above, then the margins.
      if(bottom-top<need)bottom=innerHeight-gap;
      if(bottom-top<need)top=Math.max(gap,bottom-need);
      if(bottom-top<need){top=Math.max(0,Math.min(gap,Math.floor((innerHeight-need)/2)));bottom=innerHeight-top}
      box.style.maxHeight=(bottom-top)+'px';
      box.classList.toggle('mc-scroll',need>innerHeight);
      return {left:gap,top,x:Math.max(0,document.documentElement.clientWidth-box.offsetWidth-2*gap),
        y:Math.max(0,bottom-top-box.offsetHeight)};
    }
    function measure(){
      if(box.hidden)return;
      const probe=one('.mc-probe'),pen=document.createElement('canvas').getContext('2d');
      pen.font='700 16px system-ui';
      const next=Math.max(1,Math.min(2,Math.round(probe.getBoundingClientRect().width/pen.measureText(probe.textContent).width*50)/50));
      if(next!==zoom){zoom=next;box.style.setProperty('--mc-zoom',zoom);resized?.()}
      // Where the screen is too narrow to grow, a label gets smaller, but never smaller than without the enlargement.
      const labels=[...box.querySelectorAll('button')].filter(el=>el.getClientRects().length);
      for(const el of labels)el.style.fontSize='';
      // Some browsers report the enlarged size and some the one from the style sheet.
      const told=parseFloat(getComputedStyle(probe).fontSize)/16;
      const span=document.createRange(),need=el=>{span.selectNodeContents(el);return Math.max(el.scrollWidth>el.clientWidth+1?el.scrollWidth:0,el.matches('.mc-fn')?span.getBoundingClientRect().width+6:0)};
      for(const [el,part,size] of labels.map(el=>[el,el.clientWidth/need(el)]).filter(([,part])=>part<1).map(([el,part])=>[el,part,parseFloat(getComputedStyle(el).fontSize)/told])){
        // Wide function labels like cos⁻¹ may already need the 1.15 allowance at normal text size.
        const limit=el.matches('.mc-fn,.mc-next')?zoom*1.15:Math.max(zoom,1.15);
        el.style.fontSize=Math.max(Math.floor(size/limit*10)/10,Math.floor(size*part*10-3)/10)+'px';
      }
    }
    function place(){
      if(box.hidden)return;
      const r=room();
      box.style.left=r.left+at.x*r.x+'px';box.style.top=r.top+at.y*r.y+'px';
    }
    function moveTo(left,top){
      at.free=true;
      const r=room(),part=(n,start,size)=>size?Math.max(0,Math.min(1,(n-start)/size)):0;
      if(r.x)at.x=part(left,r.left,r.x);
      if(r.y)at.y=part(top,r.top,r.y);
      place();
    }
    // One tap on the title goes round the corners: a way to move the window without dragging.
    let moved=false,resized,outside;
    function corner(){
      const order=[[1,1],[0,1],[0,0],[1,0]];
      const now=order.findIndex(([x,y])=>x===Math.round(at.x)&&y===Math.round(at.y));
      const exact=!at.free&&at.x===order[now][0]&&at.y===order[now][1];
      at.free=false;
      // Skip a corner that is the same place, for example when the window is as tall as the screen.
      const from=box.style.left+box.style.top;
      for(let i=exact?1:0;i<5;i++){
        [at.x,at.y]=order[(now+i)%4];place();
        if(box.style.left+box.style.top!==from)break;
      }
      save();
    }
    grip.addEventListener('pointerdown',e=>{
      if(e.button||!e.isPrimary)return;
      const r=box.getBoundingClientRect();
      drag={id:e.pointerId,dx:e.clientX-r.left,dy:e.clientY-r.top,x:e.clientX,y:e.clientY};moved=false;
      grip.setPointerCapture(e.pointerId);
    });
    grip.addEventListener('pointermove',e=>{
      if(drag?.id!==e.pointerId)return;
      if(!moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;
      moved=true;box.classList.add('mc-moving');moveTo(e.clientX-drag.dx,e.clientY-drag.dy);
    });
    grip.addEventListener('click',e=>{if(!moved||!e.detail)corner();moved=false});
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

    // What is being filled in right now: the small number of a root, the bottom of a fraction, …
    function hint(){
      const full=line===input&&taken(line.value);
      const named=text=>text.slice(part(text+')'))+')';
      if(full)return 'Ieraksti skaitli vai spied =, lai būtu '+named(full);
      // 30 sin − reads 30 × sin(−…), but sin(30) − … may have been meant.
      const early=line===input&&line.value.endsWith('(−')&&taken(line.value.slice(0,-1));
      if(early)return 'Ja gribi '+named(early)+' − …, spied ⌫ un =';
      const text=line.value,index=/([⁰¹²³⁴⁵⁶⁷⁸⁹]+)√\([^()]*$/.exec(text),root=index&&scan(text.slice(0,index.index)).begin&&index,log=/log([₀-₉]+)\([^()]*$/.exec(text);
      const digits=/\d+$/.exec(text),top=digits&&(/\d \d+$/.test(text)||text.slice(0,digits.index)===loose);
      return /\d\/$/.test(text)?'Tagad saucējs.':/\d $/.test(text)?'Veseli ir. Tagad skaitītājs.':top?'Tagad a/b un saucējs.':
        functions&&openBar(text)?/[\d)πxei²³!%]$/.test(text)?'Tagad |x|, lai aizvērtu moduli.':/\|$/.test(text)?'Modulis atvērts. Ieraksti skaitli.':'':
        root?plain(root[1],small)+'. pakāpes sakne':log?'Logaritms ar bāzi '+plain(log[1],low):'';
    }
    // A long number gets smaller letters instead of leaving the display. Slightly smaller letters also keep
    // the exact and the decimal form in one line, so the keys do not move.
    function fit(){
      const forms=[...output.querySelectorAll('.mc-form')],room=output.clientWidth;
      for(const el of forms){el.style.fontSize='';el.classList.remove('mc-two')}
      if(!room||!forms.length)return;
      // A long complex answer first puts its imaginary part on a second line. Only then do the letters get smaller.
      for(const el of forms)if(el.querySelector('.mc-im')&&(el.offsetWidth+10)*.8>room)el.classList.add('mc-two');
      const wide=forms.map(el=>el.offsetWidth+10),all=wide.reduce((a,b)=>a+b),need=all*.78<=room?all:Math.max(...wide);
      if(need>room)for(const el of forms)el.style.fontSize=Math.floor(room/need*98)+'%';
    }
    // The display gets narrower with the window, the angle key or a turned phone, also long after «=».
    const watch=new ResizeObserver(fit);
    watch.observe(input);
    function say(text){
      output.textContent=text;box.classList.toggle('mc-hint',!!text);
      if(text)box.scrollTop=0;
    }
    function edit(){
      result=null;say(functions?hint():'');input.removeAttribute('aria-invalid');
      if(functions){
        if(soft&&!input.value.includes(soft))soft='';
        // What a key knew about the text it wrote is worth nothing once that text is gone.
        const now=line===input?headText():input.value;
        if(now!==flipped?.text)flipped=null;
        if(now!==turnedBy?.text)turnedBy=null;
        if(power10&&!input.value.startsWith(power10.text))power10=null;
        if(taking&&!input.value.startsWith(taking))taking='';
        // Keep generated prefixes while the pupil enters and erases their exponents.
        written=written.filter(key=>key.line.value.startsWith(key.text));
        question(false);shut();refresh('steps','page');
        asked=false;
        if(hasX()){if(second_!=='x'||innerHeight<620)ask('x')}else ask('');
        guide();
      }
      unit();save();
    }
    // x keeps its value while the expression changes; a guess belongs to one expression only.
    function ask(kind,focus=false){
      second_=kind;
      // On a low screen x is asked only after «=», and then in the place of the function keys.
      const late=innerHeight<620&&!focus&&kind==='x'&&!asked;
      aux.hidden=!kind||late;
      folded=!aux.hidden&&innerHeight<620&&innerWidth<560;face();
      if(!kind){line=input;mark();place();return}
      const x=kind==='x';
      aux.querySelector('span').textContent=x?'x =':'Mans minējums';
      second.setAttribute('aria-label',x?'x vērtība':'Mans minējums');
      second.value=x?xText:'';fresh=x;
      one('.mc-graph').hidden=!x||!page?.graph;
      if(focus){line=second;second.focus({preventScroll:true})}
      mark();place();
    }
    // The function keys are there when the pupil wants them and nothing else needs their place.
    function face(){
      const more=one('.mc-extra'),side=one('.mc-more-keys'),on=large()||wide&&!folded;
      if(!more||!side)return;
      side.hidden=large();
      more.hidden=!on||!panel.hidden;
      side.innerHTML=on?'<span>Mazāk</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 15 7-7 7 7"/></svg>':'<b aria-hidden="true">√<br>a/b</b>';
      side.setAttribute('aria-label',on?'Mazāk: paslēpt funkcijas':'Funkcijas');
      side.setAttribute('aria-expanded',String(on));
    }
    function mark(){for(const el of [input,second])el?.classList.toggle('mc-active',el===line&&!!second_)}
    // With «Minējums» on, every step says which key comes next.
    const askGuess='Ieraksti minējumu un spied =';
    function ready(){
      const text=input.value.trim();
      if(!guessing||result||second_==='guess'||/^[−-]?[\d,]*$/.test(text)||hasX()&&!xText)return false;
      try{return !schoolMath.calculate(text+closing(text),{radians,complex,x:hasX()?xText:undefined}).complex}catch{return false}
    }
    function guide(){if(functions&&!hint()&&ready())say('Tagad spied = un tad ieraksti minējumu.')}
    function changed(){
      fresh=false;second.removeAttribute('aria-invalid');
      if(second_==='x'){xText=second.value.trim();result=null;question(false);shut();refresh('steps','page');say(hint());guide()}
      else if(second_==='guess')say(second.value.trim()?'Tagad spied =, lai salīdzinātu.':askGuess);
      save();
    }
    // The keys write where the pupil has put the cursor, like the physical keyboard does.
    function atCursor(run){
      const v=line.value;
      let a=line.selectionStart,b=line.selectionEnd;
      removed=false;tail='';
      // A finger can put the cursor inside «sin(». The name stays whole: the key writes before or after it.
      if(functions&&a===b)for(const name of v.matchAll(/(?:[⁰¹²³⁴⁵⁶⁷⁸⁹]*√|(?:sin|cos|tg)(?:⁻¹)?|lg|ln|log[₀-₉]+|\^)\(/g)){
        const end=name.index+name[0].length,from=end-(scan(v.slice(0,name.index)).begin?name[0]:name[0].replace(/^[⁰¹²³⁴⁵⁶⁷⁸⁹]+/,'')).length;
        if(from<a&&a<end)a=b=a-from<end-a?from:end;
      }
      if(aimed&&!(line===second&&fresh)&&(b-a<v.length||all)&&a<v.length){
        tail=v.slice(b);
        if(b>a){line.value=v.slice(0,a)+tail;removed=true}
      }
      try{return run()}finally{aimed=!!tail;all=false;tail=''}
    }
    const headText=()=>line.value.slice(0,line.value.length-tail.length);
    const answered=()=>line===input&&result&&!tail;
    const first=example=>say('Vispirms skaitlis: '+example);
    function put(text){
      if(text.length+tail.length>line.maxLength){result=null;say('Izteiksme ir par garu.');return false}
      line.value=text+tail;
      if(tail){line.focus({preventScroll:true});line.setSelectionRange(text.length,text.length)}else line.scrollLeft=line.scrollWidth;
      if(line===input)edit();else changed();
      return true;
    }
    // The text a key adds to: the last answer, the old value of x that is being replaced, or the line itself.
    function before(){
      return answered()?result.carry??result.value:headText();
    }
    const rounded=()=>result.approx&&!result.exact&&!result.kept;
    // 3+2i needs brackets before a sign or a ×. ³√(1+2i) has its own.
    const twoTerms=text=>result.complex&&!result.kept&&!/^−?[^+−]*$/.test(text);
    // Where the last whole part begins: a number, x, a bracket with its function, a modulus, with any powers. −1 if there is none.
    function part(text){
      for(let i=text.length;;){
        while(/[²³!%]$/.test(text.slice(0,i)))i--;
        const rest=text.slice(0,i);
        let j=-1;
        if(rest.endsWith(')')){
          j=opened(rest);
          const name=/(?:[⁰¹²³⁴⁵⁶⁷⁸⁹]*√|(?:sin|cos|tg)(?:⁻¹)?|lg|ln|log[₀-₉]+)$/.exec(rest.slice(0,Math.max(0,j)));
          if(name){
            j=name.index;
            // In 9²√(4) the small number is a power of 9 and not the degree of the root.
            if(!scan(rest.slice(0,j)).begin)j+=/^[⁰¹²³⁴⁵⁶⁷⁸⁹]*/.exec(name[0])[0].length;
          }
        }else if(rest.endsWith('|')){
          j=opened(rest);
        }else j=whole.exec(rest)?.index??-1;
        if(j<0)return -1;
        // 5×10³ from the key ×10ⁿ is one number for what follows.
        if(power10&&j===power10.text.length-4&&text.startsWith(power10.text))return power10.at;
        if(rest[j-1]!=='^')return j;
        i=j-1;
      }
    }
    // The inside of a bracket that spans the whole text, or nothing.
    function inside(text){
      if(text[0]!=='('||!text.endsWith(')'))return '';
      let depth=0;
      for(let i=0;i<text.length;i++){
        if(text[i]==='(')depth++;else if(text[i]===')'&&!--depth&&i<text.length-1)return '';
      }
      return text.slice(1,-1);
    }
    // One reader for everything that is open: which mark closes which, what is still missing, and whether a number
    // may start at the end. A bar opens only where a number may start, so the minus in |5|−|3| subtracts.
    function scan(text){
      const open=[],pair=[];
      let begin=true;
      for(let i=0;i<text.length;i++){
        const c=text[i],top=text[open[open.length-1]];
        if(c==='('||c==='|'&&(begin||top!=='|')){open.push(i);begin=true}
        else if(c==='|'){pair[i]=open.pop();begin=false}
        else if(c===')'){
          while(open.length&&text[open[open.length-1]]==='|')open.pop();
          if(open.length)pair[i]=open.pop();
          begin=false;
        }else if(c!==' ')begin=/[+−×÷^*\/-]/.test(c);
      }
      return {begin,pair,closers:open.reverse().map(i=>text[i]==='('?')':'|').join('')};
    }
    function openBar(text){return scan(text).closers[0]==='|'}
    // Where the bracket or the bar opens that the last sign closes.
    function opened(text){return scan(text).pair[text.length-1]??-1}
    // What is still open is closed by «=», the inner one first: in (|√(9 the root closes before the bar.
    function closing(text){
      const {begin,closers}=scan(text);
      return begin&&text.endsWith('|')?closers.slice(1):closers;
    }
    const number='(?:\\d+ (?=\\d+\\/))?\\d+(?:[,.]\\d+)?(?:\\/\\d+(?:[,.]\\d+)?)?$';
    const signed=new RegExp('(?:^|[(+−×÷^|*\\/-])([−-]'+number.slice(0,-1)+')$'),unsigned=new RegExp(number);
    const whole=new RegExp('(?:'+number.slice(0,-1)+')?[xπei]$|'+number);
    // The last number, with its own minus sign: 7−|x| keeps 7, but −7 and 2×(−7 give −7.
    function last(text){
      const own=signed.exec(text)?.[1];
      return own&&scan(text.slice(0,-own.length)).begin?own:unsigned.exec(text)?.[0]||'';
    }
    // A leading decimal comma belongs to the coefficient too: ,5π means 0,5π.
    const coefficient='(?:(?:\\d+ )?\\d+(?:[,.]\\d+)?/)?(?:\\d+(?:[,.]\\d+)?|[,.]\\d+)';
    const exponentPart=new RegExp('\\^([−-]?(?:'+coefficient+'|[πexi]))$'),multiple=new RegExp(coefficient+'[πei]$');
    const divisor=new RegExp('÷[−-]?'+coefficient+'$');
    const insert=text=>atCursor(()=>type(text)),use=name=>atCursor(()=>apply(name));
    function type(text){
      const power=/^(?:[\^²!%]|³(?!√))/.test(text),joins=power||/^[+−×÷]/.test(text);
      const after=answered();
      let old=before();
      // 9 √ + 1 is √9 + 1: what can only follow a finished number closes the empty root. A minus can also start a number, as in 2sin(−30).
      const full=!after&&!tail&&line===input&&(power||/^[+−×÷)]$/.test(text))&&take(old,text);
      if(full){
        old=full+')';
        // In (1 + 9 √) the pupil closes the bracket in front. The one of the root was written by its key.
        if(text===')'){put(old+(closing(old)[0]===')'?')':''));return}
      }
      // A power needs something to stand on. In front of √ a lone ³ would even turn it into ³√.
      if(functions&&!after&&power&&scan(old).begin){first({'²':'5 x²','³':'5 x³','^':'2 xⁿ 3','!':'5 n!','%':'20 %'}[text[0]]);return}
      // (5 +/− x² is (−5)², just as it is without the bracket in front.
      if(!after&&old===flipped?.text&&(power&&text!=='%'||empty.test(text)))old=old.slice(0,flipped.at)+'('+old.slice(flipped.at)+')';
      // With the exponent closed, the next power belongs to all of it: (10³)², not 10⁹.
      let group;
      if(!after&&power&&text!=='%'&&old.endsWith(')')&&old[opened(old)-1]==='^'){
        const i=part(old);
        if(i>=0){
          // Backspace must restore both the text and which exponent was closed by a key.
          group={text:old,keys:written.slice(),power10,turnedBy};
          old=old.slice(0,i)+'('+old.slice(i)+')';
        }
      }
      if(/^[+−×÷]$/.test(text)&&/^[+−×÷]/.test(tail))tail=tail.slice(1);
      if(after){
        old=joins?old:'';
        soft=old&&functions&&rounded()?old:'';
        // A negative answer or a fraction needs brackets before it can be raised to a power.
        // So does 3+2i before it is multiplied or divided.
        if(power&&(functions?!/^\d+(?:,\d+)?$/.test(old):old[0]==='−')||/^[×÷]/.test(text)&&twoTerms(old))old='('+old+')';
      }else if(line===second&&fresh&&!joins)old='';
      else if(functions&&power&&text!=='%'){
        const n=last(old);
        if(n.includes('/'))old=old.slice(0,old.length-n.length)+'('+n+')';
      }
      if(!after)old=beforeSign(old,text);
      // Replacing an operator is fine, but an opening absolute value bar still needs an operand.
      if(old===null||functions&&/^[+×÷]$/.test(text)&&scan(old).begin){if(functions)first('5 '+text+' 3');return}
      // 30 sin − can still go back to sin(30) with ⌫, so keep what is known about the empty bracket.
      if(text!=='−'||!empty.test(old)){prior=after&&!joins&&empty.test(text)?{name:text,value:result.carry??result.value,approx:rounded()}:null;glued=''}
      const start=after?null:old;
      let split='',exponent=null;
      if(functions){
        // 2i² could be read as (2i)². The key writes what is calculated: 2×i². The same for π and e.
        if(!after&&power&&!/[!%]/.test(text)&&/[\d)πexi!%²³][πei]$/.test(old)){old=old.slice(0,-1)+'×'+old.slice(-1);split=text}
        // After 2 xⁿ 2 the key π belongs to the exponent: 2^(2π). Without the brackets it would be 2²×π.
        if(!after&&/^[πexi]$/.test(text)){
          const own=exponentPart.exec(old)?.[1],key=written.find(key=>key.exponent&&key.line===line&&key.text===old);
          if(own){old=old.slice(0,-own.length)+'('+own;exponent=true}
          // The bracket was written by a key, so the next letter goes inside too: e^(2πx).
          else if(key||old===turnedBy?.text&&old.endsWith(')')&&old[opened(old)-1]==='^'){old=old.slice(0,-1);exponent=key||turnedBy}
          if(exponent){if(old.endsWith(text))old+='×';text+=')'}
        }
        const digit=/^\d/.test(text),long=digit&&text.length>1||/^(?:³√|e\^)/.test(text);
        // 5 and then 10ˣ is 5 × 10ˣ, not 510ˣ. In 5 × eˣ it is clear that the power is for e alone.
        const bar=old.endsWith('|')&&!scan(old).begin;
        if(digit&&(bar||/[)πexi!%²³]$/.test(old))||long&&(bar||/[\d,)πexi!%²³]$/.test(old))){old+='×';if(empty.test(text))glued=old+text}
        // In 6÷−3 the minus belongs to the divisor, just as when ± wrote (−3).
        let at=Math.max(0,part(old));
        if(old[at-2]==='÷'&&/[−-]/.test(old[at-1]))at--;
        const closedPower=old.endsWith(')')&&old[opened(old)-1]==='^';
        const beforeI=!exponent&&text==='i'&&divisor.exec(old);
        if(text==='×10^('){
          if(!/[\d)πexi!%²³|]$/.test(old))text='10^(';
          else{
            // 6 ÷ 3×10² divides by the whole number, so it gets brackets there.
            const wrap=old[at-1]==='÷';
            if(wrap)old=old.slice(0,at)+'('+old.slice(at);
            power10={text:old+text,at,wrap};
          }
        }else if(beforeI){
          // 2i is one number too: 6÷(2i).
          at=beforeI.index+1;
          old=old.slice(0,at)+'('+old.slice(at);text='i)';
        }else if(!exponent&&/^(?:[πexi(]|[a-z√])/.test(text)&&(old[at-1]==='÷'||/^√/.test(text)&&(/[²³]$/.test(old)||closedPower)||/\^−?[\d ,\/]*[\dπexi]$/.test(old)||/^[πexi]$/.test(text)&&(old.endsWith(text)||closedPower))){
          // 10÷2π could be read in two ways. A written × shows what is calculated: 10÷2×π. So it does in 2^3×√(4) and π×π,
          // and in 180³×√(5), because 180³√(5) looks like a cube root.
          old+='×';if(empty.test(text))glued=old+text;
        }
        if(text===')'&&power10?.wrap&&old.startsWith(power10.text)&&opened(old+text)===power10.text.length-1)text='))';
        // What the key wrote in front of its own sign goes away together with it.
        if(start!==null&&(group||old!==start||text==='))'))written.push({line,text:old+text,start,power:split,exponent,group});
      }
      put(old+text);
    }
    const bare='Bez veselā. Ievadi skaitītāju, tad a/b.';
    function apply(name){
      if(tail&&(name==='sign'||name==='bars')){
        // The cursor can be in the middle of a number, or in front of the number whose sign has to change.
        if(/[\d,]$/.test(headText()))tail=tail.replace(/^[\d,]+/,'');
        else if(part(headText())<0){
          const prefix=headText(),full=line.value;
          // A caret just before the unary minus also targets the number following it.
          const front=prefix.length+Number(scan(prefix).begin&&/^[−-]/.test(tail));
          let end=full.length;
          while(end>front&&part(full.slice(0,end))!==front)end--;
          // In 2^4 or 2/4 the part in front belongs to the same whole, so take the number alone.
          tail=full.slice(end>front?end:front+/^[\d,]*/.exec(full.slice(front))[0].length);
        }
      }
      const text=line===second&&fresh&&name!=='sign'?'':before(),n=last(text),head=text.slice(0,text.length-n.length);
      const own=n.replace(/^[−-]/,''),minus=n.slice(0,n.length-own.length);
      const soFar=/[)πexi!%²³]$/.test(head)?'×':'';
      if(name==='root'||name==='base'){
        const index=!answered()&&/^\d+$/.test(own)?own:'';
        if(!index){say(name==='root'?'Vispirms pakāpe: 5 ⁿ√ 32':'Vispirms bāze: 2 logₐ 8');return}
        put(head+minus+soFar+(name==='root'?[...index].map(c=>small[c]).join('')+'√(':'log'+[...index].map(c=>low[c]).join('')+'('));
      }else if(name==='frac'){
        const full=!answered()&&!tail&&line===input&&take(text);
        if(own.includes('/'))say('Saucējs jau ir. Tālāk + − × ÷ vai =');
        else if(full)put(full+')/');
        else if(n||/[)πxi²³|]$/.test(text)){
          const all=answered(),two=all&&twoTerms(text);
          if(all&&rounded())soft=text;
          put((two?'('+text+')':text)+'/');
        }
        else say(/\d\/$/.test(text)?'Tagad saucējs.':'Vispirms skaitītājs: 1 a/b 2');
      }else if(name==='mixed'){
        // The key steps through whole, numerator and denominator. Without a whole part it starts at the numerator.
        if(answered()){put('');loose='';say(bare)}
        else if(own.includes('/'))say('Saucējs jau ir. Tālāk + − × ÷ vai =');
        else if(/^\d+$/.test(own))put(text+(/\d $/.test(head)||head+minus===loose?'/':' '));
        else if(n)say('Veselajiem jābūt veselam skaitlim.');
        else if(/\d[ \/]$/.test(text))say(hint());
        else if(/[)πexi!%²³]$/.test(text))say('Vispirms izvēlies darbību: + − × ÷');
        else{loose=text;say(bare)}
      }else if(name==='percent'){
        if(n||/\)$/.test(text))type('%');else say('Vispirms skaitlis: 20 %');
      }else if(answered()&&(name==='sign'||name==='bars')){
        // An answer such as −2√3 is one number, although it has several parts.
        const signed=twoTerms(text)?'(−('+text+'))':'('+(/^[−-]/.test(text)?text.slice(1):'−'+text)+')';
        if(name==='sign')turnedBy={text:signed,back:input.value,power10,answer:result,soft,radians,complex};
        if(rounded())soft=result.complex?text:text.replace(/^−/,'');
        put(name==='bars'?'|'+text+'|':signed);
      }else if(name==='sign'){
        // Brackets keep the sign with its number: (−3)² is 9. Only a sign of the whole bracket is taken away: (−5+3) becomes (−(−5+3)).
        // The same key takes back the sign it has just set.
        if(text===turnedBy?.text){
          const turn=turnedBy;
          turnedBy=null;power10=turn.power10;
          put(turn.back);
          // Undoing a sign on an answer also restores what the next key will act on.
          // A change from degrees to radians requires a fresh calculation.
          if(turn.answer&&turn.complex===complex&&(turn.radians===radians||!angles.test(turn.back))){soft=turn.soft;finish(turn.answer);refresh();save()}
          return;
        }
        const set=signed=>{turnedBy={text:signed,back:text,power10:ten};put(signed)},ten=power10;
        // In 2^3 it is the 3 that was just written: 2^(−3). An exponent closed with «)» is finished, so the sign is for the whole.
        const power=/\^([\d,\/]+)$/.exec(text),i=power?text.length-power[1].length:part(text);
        const front=i<0?text:text.slice(0,i),operand=i<0?'':text.slice(i),core=inside(operand);
        if(/^[−-]./.test(core)&&part(core.slice(1))===0)put(front+(/[\d,)πxei]$/.test(front)?'('+core.slice(1)+')':core.slice(1)));
        else if(power)set(front+'(−'+operand+')');
        else if(minus)put(head+own);
        else if(/\($/.test(front)&&operand){
          // (4,7×10² stays one number with its sign.
          if(ten?.at===i)power10={...ten,text:front+'−'+ten.text.slice(i),at:i+1};
          flipped={text:front+'−'+operand,at:front.length};set(flipped.text);
        }
        else if(operand)set(front+'(−'+(/^[\d,]+i$/.test(core)?core:operand)+')');
        else put(text+'(−');
      }else{
        // An open bar is closed; otherwise the last whole part goes between two bars, without spare brackets.
        if(openBar(text)&&!/[|+−×÷(^\/ ]$/.test(text)){put(text+'|');return}
        if(!openBar(text)&&text.endsWith('|')&&!tail){say('Modulis jau ir. Tālāk + − × ÷ vai =');return}
        let i=part(text);
        if(i<0||openBar(text)){put(text+'|');return}
        if(/[−-]/.test(text[i-1])&&scan(text.slice(0,i-1)).begin)i--;
        put(text.slice(0,i)+'|'+(inside(text.slice(i))||text.slice(i))+'|');
      }
    }
    // With look=true it only tells what would be left.
    function erase(text,look=false){
      if(!functions)return text.slice(0,-1);
      const key=written.find(key=>key.line===line&&key.text===text);
      if(key){
        if(look)return key.group?.text??key.start;
        if(key.group){
          written=key.group.keys;power10=key.group.power10;turnedBy=key.group.turnedBy;
          return key.group.text;
        }
        // The bracket is there again, and it still belongs to the key that wrote it.
        if(key.exponent?.start)written.push(key.exponent);else if(key.exponent?.back)turnedBy=key.exponent;
        return key.start;
      }
      // A key that wrote several signs is taken back at once; the small number becomes a normal one again.
      const token=/(?:³√|([⁰¹²³⁴⁵⁶⁷⁸⁹]+)√|log([₀-₉]+)|(?:sin|cos|tg)(?:⁻¹)?|lg|ln|√|e\^|×10\^|10\^)\($/.exec(text);
      if(!token)return text.slice(0,-1);
      // 9²√( goes back to 9².
      if(/^[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(token[0])&&!scan(text.slice(0,token.index)).begin)return text.slice(0,-2);
      return text.slice(0,token.index)+(token[1]?plain(token[1],small):token[2]?plain(token[2],low):'');
    }
    // 9 and then √ reads 9 × √…, for 2√9. With nothing under the root «=» takes the part in front, or the last answer.
    function taken(text,sign){
      if(!functions||!empty.test(text))return '';
      let name=empty.exec(text)[0],head=text.slice(0,-name.length);
      if(name==='√('){
        // The small number is the degree of the root only at the start or after a sign: 9² and then √ is a power.
        const index=/[⁰¹²³⁴⁵⁶⁷⁸⁹]+$/.exec(head);
        if(index&&scan(head.slice(0,index.index)).begin){
          if(index[0]!=='³')return '';
          name='³√(';head=head.slice(0,-1);
        }
      }
      // Decide what minus means only after distinguishing a preceding cube from a cube root.
      if(sign==='−'&&name!=='√('&&name!=='lg('&&name!=='ln(')return '';
      if(prior&&text===prior.name)return text+prior.value;
      // The keys ³√ and 10ˣ wrote this × themselves.
      if(text===glued)head=head.slice(0,-1);
      const i=part(head);
      return i<0?'':head.slice(0,i)+name+(inside(head.slice(i))||head.slice(i));
    }
    function take(text,sign){
      const full=taken(text,sign);
      if(full&&text===prior?.name&&prior.approx)soft=prior.value;
      // The next key may close sin(3²) before =, as in 3 x² sin + 1.
      if(full)taking=full+')';
      return full;
    }
    function work(){
      const full=take(input.value);
      if(full)input.value=full;
      if(functions){const end=closing(input.value);if(end)input.value+=end}
      aimed=false;
      if(!functions)return calculate(input.value);
      const going=Boolean(soft&&input.value.includes(soft)&&input.value!==soft);
      const r=schoolMath.calculate(input.value,{radians,complex,x:hasX()?xText:undefined,soft:going});
      // Going on from a rounded answer gives a rounded answer.
      if(going)r.approx=r.soft=true;
      return r;
    }
    function shown(r){
      const forms=[...new Set([r.exact,r.mixed].filter(Boolean))].map(t=>['=',t]);
      return [...forms,[r.approx?'≈':'=',r.value]].map(([sign,t])=>[sign,t+(r.unit||'')]);
    }
    // On a low phone the question takes a part of the row of tools, so their labels are measured again.
    function question(on){
      if(note.hidden!==on)return;
      note.hidden=!on;
      if(box.classList.contains('mc-tight'))measure();
    }
    // After 2 i x² the line says 2×i². Whoever wanted the square of 2i gets it with one press.
    function meantAll(){
      const key=written.find(key=>key.power&&key.line===input&&input.value.startsWith(key.text)),own=key&&multiple.exec(key.start)?.[0];
      if(!own||own.slice(0,-1)==='1')return null;
      let head=key.start.slice(0,-own.length),sign='';
      if(/[−-]$/.test(head)&&scan(head.slice(0,-1)).begin){sign='−';head=head.slice(0,-1)}
      const rest=input.value.slice(key.text.length-key.power.length),n=/^(?:[²³]|\^(?:\([^()]*\)|[−\d,]+))/.exec(rest)?.[0];
      return n?{meant:'('+sign+own+')'+n,text:head+'('+sign+own+')'+rest}:null;
    }
    // 3+2i in two pieces: the last sign outside fractions and brackets stands between them.
    function twoParts(t){
      let depth=0,at=0;
      [...t].forEach((c,i)=>{if(/[⟦(]/.test(c))depth++;else if(/[⟧)]/.test(c))depth--;else if(i&&!depth&&/[+−]/.test(c))at=i});
      return at?pretty(t.slice(0,at))+'<span class="mc-im"> '+t[at]+' '+pretty(t.slice(at+1))+'</span>':pretty(t);
    }
    function finish(r,comment=''){
      result=r;say('');input.removeAttribute('aria-invalid');
      if(functions){
        output.innerHTML=shown(r).map(([sign,t])=>'<span class="mc-form">'+sign+' '+(r.complex?twoParts(t):pretty(t))+'</span>').join(' ')+
          [r.note&&pretty(r.note),comment].filter(Boolean).map(t=>'<small>'+t+'</small>').join('');
        fit();
        // 2 x² sin is the sine of 2²: there the power was there first, so nothing is asked.
        let slip=meantAll()||schoolMath.signSlip(input.value,complex,input.value.startsWith(taking)?taking:'');
        if(slip&&slip.text.length>input.maxLength)slip=null;
        const other=!slip&&angles.test(input.value)&&schoolMath.otherUnit(input.value,{radians,x:hasX()?xText:undefined,complex});
        if(slip){note.innerHTML='Vai domāji <span>'+pretty(slip.meant)+'</span>? Labot';note.onclick=()=>{line=input;put(slip.text);solve();input.focus({preventScroll:true})}}
        else if(other){note.textContent='Leņķis '+(other==='RAD'?'radiānos':'grādos')+'? Pārslēgt';note.onclick=()=>{line=input;radians=other==='RAD';shut();result=null;solve();input.focus({preventScroll:true})}}
        question(!!slip||!!other);
      }else{output.innerHTML='<span class="mc-form">'+(r.approx?'≈ ':'= ')+r.value+'</span>';fit()}
      const spoken=functions?shown(r).map(([sign,t])=>(sign==='≈'?'aptuveni ':'')+schoolMath.flat(t)).join(' jeb '):'';
      one('.mc-say').textContent=spoken&&'Rezultāts '+spoken+(comment?'. '+comment.replace(/<[^>]*>/g,''):'');
    }
    function wrong(error,where=input){
      result=null;say('');output.textContent=error.message;where.setAttribute('aria-invalid','true');
      box.classList.add('mc-hint');
    }
    function needsI(row){
      try{return schoolMath.calculate(row.text,{radians,x:row.x||undefined}).value!==result.value}catch{return true}
    }
    function firstTime(r){
      if(!r.complex||met)return '';
      met=true;
      const [re,im]=r.complex;
      if(!r.approx)return 'Komplekss skaitlis: reālā daļa ir '+re+', imaginārā daļa ir '+im+'.';
      return 'Komplekss skaitlis: '+(re==='0'?'reālā daļa ir 0, ':'bez <em>i</em> ir reālā daļa, ')+'pie <em>i</em> ir imaginārā daļa.';
    }
    // How close was the guess? Rounded words are enough: the number shows the rest.
    function judge(text,r){
      let g;
      try{g=schoolMath.num(text)}catch{return 'Minējumu nevarēja nolasīt.'}
      if(g===undefined||Number.isNaN(g))return '';
      const v=schoolMath.num(r.exact?schoolMath.flat(r.exact):r.value),off=Math.abs(g-v);
      const size=n=>{const t=schoolMath.calculate(String(+n.toPrecision(3)).replace('-','−').replace(/e.*/,'')).value;return t};
      if(off<1e-9)return 'Tavs minējums ir precīzs!';
      const part=v?off/Math.abs(v)*100:Infinity;
      const word=part<=3?'Gandrīz precīzi!':part<=10?'Ļoti tuvu!':part<=30?'Tuvu.':'Vēl tālu. Pirms rēķināšanas noapaļo skaitļus.';
      return 'Minēji '+text.replace(/</g,'&lt;')+(part<1000?', kļūda '+(part<1?'mazāka par 1':size(part))+' %. ':'. ')+word;
    }
    function solve(){
      const start=input.value.trim();
      if(functions){
        shut();
        if(start&&hasX()&&second_!=='guess'){
          asked=true;ask('x');
          if(!xText){line=second;mark();second.focus({preventScroll:true});say('Ieraksti x vērtību un spied =');return}
        }
        if(start&&guessing&&second_!=='guess'){
          let r;
          try{r=work()}catch(error){wrong(error);unit();save();return}
          // A complex answer has two parts, so there is nothing to be near to.
          if(!r.complex){
            input.removeAttribute('aria-invalid');result=null;
            ask('guess',true);say(askGuess);return;
          }
        }
      }
      const guess=second_==='guess'?second.value.trim():null;
      try{
        const r=work();
        finish(r,guess?judge(guess,r):firstTime(r));
        if(functions){
          // «√3 = √3» says nothing: there the number is worth more than the exact form.
          const form=r.exact&&schoolMath.flat(r.exact)!==input.value?r.exact:'';
          const row={text:input.value,x:hasX()?xText:'',sign:form||!r.approx?'=':'≈',shown:(form||r.value)+(r.unit||'')};
          // The same trigonometric expression can have two different answers.
          if(angles.test(row.text))row.radians=radians;
          if(r.soft)row.soft=soft;
          // √(−4) has an answer only with i, so the line remembers that.
          if(complex&&needsI(row))row.complex=true;
          past=[row,...past.filter(p=>p.text!==row.text||p.x!==row.x||p.radians!==row.radians)].slice(0,12);
        }
      }catch(error){wrong(error)}
      if(guess!==null)ask(hasX()?'x':'');
      fresh=true;
      for(const el of [input,second])if(el)el.scrollLeft=el.scrollWidth;
      box.scrollTop=0;unit();refresh();place();save();
    }
    // The angle unit is shown, and can be changed, whenever it matters for the answer.
    function unit(){
      const el=one('.mc-unit');
      if(!el)return;
      el.hidden=!(large()||wide&&group===2||angles.test(input.value));
      el.innerHTML=(radians?'RAD':'DEG')+'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4"/></svg>';
      el.setAttribute('aria-label',radians?'Leņķi radiānos. Pārslēgt uz grādiem':'Leņķi grādos. Pārslēgt uz radiāniem');
    }
    function press(key){
      if(key==='=')solve();
      else if(key==='C'||key==='⌫'){
        if(key==='C'){
          if(line===second&&!second.value){line=input;mark()}
          loose=null;aimed=false;put('');return;
        }
        atCursor(()=>{
          const rest=removed?headText():erase(line===second&&fresh?'':headText());
          if(loose!==null&&rest.length<=loose.length)loose=null;
          put(rest);
        });
      }else insert(key);
    }
    for(const key of keys){
      const el=document.createElement('button');el.type='button';el.textContent=key;el.dataset.key=key;
      el.className=key==='='?'mc-main':/[\d,]/.test(key)?'':'mc-op';
      if(key==='C'||key==='⌫')el.setAttribute('aria-label',key==='C'?'Notīrīt':'Dzēst pēdējo zīmi');
      if(key==='÷'){el.innerHTML=divide;el.setAttribute('aria-label',key)}
      if(key==='⌫')repeat(el,()=>press(key));else el.onclick=()=>press(key);
      one('.mc-basic').append(el);
    }

    /* Worked steps, history and the page share the place of the keys, so the window does not grow. */
    function shut(){
      if(!panel||panel.hidden)return;
      panel.hidden=true;one('.mc-basic').hidden=false;face();
      for(const el of box.querySelectorAll('[data-tool][aria-expanded]'))el.setAttribute('aria-expanded','false');
    }
    // The way back to the keys, for a finger that does not know that «Vēsture» closes with the same button.
    function toKeys(){
      const tool=one('[data-tool][aria-expanded=true]');
      shut();tool?.focus({preventScroll:true});
    }
    let into=panel;
    const make=(tag,html,parent=into)=>{const el=document.createElement(tag);el.innerHTML=html;if(tag==='button')el.type='button';parent.append(el);return el};
    const views={
      steps(){
        if(!result){make('p','Vispirms aprēķini ar «=». Tad te būs redzams, kā iznāca atbilde.');return}
        let rows;
        try{rows=schoolMath.steps(input.value,{radians,complex,x:hasX()?xText:undefined,soft:result.soft})}catch{rows=[]}
        // √(5) and √5 are drawn alike, so a line that only drops the brackets would repeat the one above.
        let above='';
        rows=rows.map(row=>({...row,html:pretty(row.text)})).filter(({why,html})=>why||html!==above&&(above=html,true));
        if(rows.length<2){make('p','Te ir tikai viens skaitlis, tāpēc soļu nav.');return}
        if(hasX())make('p','Ievieto x = <b>'+pretty(xText)+'</b>');
        const list=make('ol','');
        for(const {sign,html,why} of rows)make('li','<i>'+sign+'</i><span>'+(why?'jo ':'')+html+'</span>',list).className=why?'mc-why':'';
        if(result.note)make('p',pretty(result.note));
      },
      past(){
        if(!past.length){make('p','Te krāsies tavi pēdējie aprēķini.');return}
        for(const row of past){
          const el=make('button','<span>'+pretty(row.text)+(row.x?', x = '+pretty(row.x):'')+(row.radians?' <small>RAD</small>':'')+'</span><b>'+row.sign+' '+pretty(row.shown)+'</b>');
          el.className='mc-row';el.setAttribute('aria-label',row.text+(row.radians?', radiānos':'')+' '+row.sign+' '+schoolMath.flat(row.shown)+'. Atvērt');
          el.onclick=()=>{
            if(typeof row.radians==='boolean')radians=row.radians;
            if(row.complex===true&&!complex){complex=true;mode()}
            line=input;soft=typeof row.soft==='string'?row.soft:'';xText=row.x;input.value=row.text;edit();
            if(row.x){asked=true;ask('x')}
            try{finish(work())}catch(error){wrong(error)}
            unit();save();refresh();input.focus({preventScroll:true});
          };
        }
        const clear=make('button','Notīrīt vēsturi');clear.className='mc-clear';
        const host=into;
        clear.onclick=()=>{past=[];save();draw('past',host);host.focus({preventScroll:true})};
      },
      page(){
        const numbers=page.numbers?.()||[],answers=page.answers?.()||[];
        if(!numbers.length&&!answers.length){make('p','Šajā lapas daļā nav skaitļu, ko paņemt.');return}
        if(numbers.length){
          make('h4','Paņemt skaitli');
          const row=make('div','');row.className='mc-chips';
          for(const n of numbers){
            const el=make('button','<i>'+n.label+'</i> = '+pretty(n.text),row);
            el.onclick=()=>{
              shut();
              if(n.formula){line=input;soft='';put(n.text);asked=true;ask('x');input.focus({preventScroll:true});return}
              const old=line===input&&result||line===second&&fresh?'':line.value;
              if(/[\d,)πexi!%²³]$/.test(old)){say('Vispirms izvēlies darbību: + − × ÷');return}
              if(line===input&&result)line.value='';
              put(old+(old&&n.text[0]==='−'?'('+n.text+')':n.text));
            };
          }
        }
        if(answers.length){
          make('h4','Ielikt atbildē');
          if(!result){make('p','Vispirms aprēķini ar «=».');return}
          if(result.complex){make('p','Uzdevumi te gaida reālu skaitli, tāpēc atbildi ar <em>i</em> ielikt nevar.');return}
          for(const a of answers){
            const el=make('button','<span>'+a.label+'</span><b>← '+pretty(result.exact&&!/[√π]/.test(result.exact)?result.exact:result.value)+'</b>');el.className='mc-row';
            el.onclick=()=>{const said=a.put(result)||'Ielikts laukā «'+a.label+'».';shut();one('.mc-say').textContent=said;output.insertAdjacentHTML('beforeend','<small>✓ Ielikts atbildē</small>')};
          }
        }
      }
    };
    const draw=(tool,host)=>{
      into=host;host.replaceChildren();views[tool]();into=panel;
      if(host!==panel)return;
      const el=make('button','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H5m6-6-6 6 6 6"/></svg>Atpakaļ uz taustiņiem');
      el.className='mc-back';el.onclick=toKeys;
    };
    // The answers beside the keys follow every new result, and the page itself when the pupil comes back to the window.
    function refresh(...tools){
      if(!panes())return;
      for(const host of box.querySelectorAll('.mc-pane>div'))if(!tools.length||tools.includes(host.dataset.view))draw(host.dataset.view,host);
    }
    const tip=one('.mc-tip');
    let tipped=null,timer=0;
    function untip(){
      clearTimeout(timer);
      if(!tipped)return;
      const el=tipped,inside=tip.contains(document.activeElement);
      el.removeAttribute('aria-describedby');tipped=null;tip.hidden=true;
      if(inside)el.focus({preventScroll:true});
    }
    // A tap on the explanation itself is for its buttons.
    const away=e=>{if(!tip.contains(e.target))untip()};
    function explain(el,name,touch=false,choices=[],more=''){
      untip();
      tip.innerHTML=tips[name]+more;tip.setAttribute('role',choices.length?'dialog':'tooltip');
      if(choices.length){
        tip.setAttribute('aria-label',tip.querySelector('b').textContent);
        const row=make('div','',tip);row.className='mc-choice';
        for(const [label,run] of choices)make('button',label,row).onclick=()=>{untip();run?.()};
      }else tip.removeAttribute('aria-label');
      tip.id=storageKey.replace(/\W/g,'-')+'-tip';tip.classList.toggle('mc-through',touch);
      tip.hidden=false;tipped=el;el.setAttribute('aria-describedby',tip.id);
      const r=el.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
      const above=r.top-h-8,top=above>=gap?above:r.bottom+8;
      tip.style.left=Math.max(gap,Math.min(r.left+r.width/2-w/2,document.documentElement.clientWidth-w-gap))+'px';
      tip.style.top=Math.max(gap,Math.min(top,innerHeight-h-gap))+'px';
    }
    function helped(el,name){
      const later=(run,time)=>{clearTimeout(timer);timer=setTimeout(run,time)};
      el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){if(tipped===el)clearTimeout(timer);else later(()=>explain(el,name),450)}});
      el.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')later(untip,tipped===el?160:0)});
      el.addEventListener('focus',()=>{if(el.matches(':focus-visible'))explain(el,name)});
      // The focus may leave this button while the explanation of another one is open, for example that of i.
      el.addEventListener('blur',()=>{if(tipped===el)untip()});
    }
    /* i is switched on by the pupil, after an explanation. Without it the calculator works as if i did not exist. */
    function mode(){
      const el=one('[data-key=i]');
      if(!el)return;
      el.classList.toggle('mc-off',!complex);
      el.setAttribute('aria-label',complex?'Imaginārā vienība i':'Imaginārā vienība i. Nav ieslēgta. Uzspied, lai uzzinātu vairāk');
    }
    function setI(on){
      const need=!on&&(schoolMath.hasI(input.value)||result&&needsI({text:input.value,x:hasX()?xText:''}));
      complex=on;met=false;mode();
      if(need)edit();
      const again=on&&!result&&input.value.trim();
      if(need||!result)say(on?'Ieslēgts.'+(again?' Spied =':' Tagad taustiņš i raksta i.'):'Kompleksie skaitļi izslēgti.');
      else{output.querySelector('.mc-i')?.remove();output.insertAdjacentHTML('beforeend','<small class="mc-i">Kompleksie skaitļi '+(on?'ieslēgti':'izslēgti')+'.</small>')}
      input.removeAttribute('aria-invalid');save();
    }
    function offer(el,focus=false){
      const again=matchMedia('(hover:hover)').matches?'uzbrauc ar peli uz':'turi nospiestu';
      explain(el,'i',false,complex?[['Izslēgt <em>i</em>',()=>setI(false)]]:[['Ieslēgt',()=>setI(true)],['Ne tagad']],complex?'':'<p>Lai vēlāk izslēgtu, '+again+' <em>i</em>.</p>');
      if(focus)tip.querySelector('button').focus({preventScroll:true});
    }
    function pressI(focus=true){
      const el=one('[data-key=i]');
      if(complex){untip();insert('i')}else offer(el?.getClientRects().length?el:one('.mc-display'),focus);
    }
    // The key writes i. A mouse resting on it, a long press or the context menu key shows the explanation again.
    function imagine(el){
      let wait=0,held=false;
      const stop=()=>clearTimeout(wait),later=(run,time)=>{clearTimeout(timer);timer=setTimeout(run,time)};
      el.addEventListener('pointerdown',e=>{held=false;stop();if(e.pointerType!=='mouse')wait=setTimeout(()=>{held=true;offer(el)},500)});
      for(const type of ['pointerup','pointercancel','pointerleave'])el.addEventListener(type,stop);
      el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){if(tipped===el)clearTimeout(timer);else later(()=>offer(el),450)}});
      el.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')later(untip,tipped===el?160:0)});
      el.addEventListener('contextmenu',e=>{e.preventDefault();stop();if(e.pointerType!=='touch')offer(el,true)});
      el.onclick=e=>{const skip=held&&e.detail;held=false;if(!skip)pressI(!e.detail)};
      mode();
    }
    let show;
    if(functions){
      tip.addEventListener('pointerenter',()=>clearTimeout(timer));tip.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')untip()});
      document.addEventListener('pointerdown',away,true);
      helped(one('.mc-unit'),'unit');helped(one('.mc-graph'),'graph');
      for(const el of box.querySelectorAll('[data-tool]'))helped(el,el.dataset.tool);
      const more=one('.mc-extra'),side=one('.mc-more-keys'),basic=one('.mc-basic'),size=one('.mc-size'),shelf=one('.mc-panes');
      for(const [view,name] of [['steps','Kā iznāca?'],['past','Vēsture'],...(page?[['page','No lapas']]:[])]){
        const part=make('section','<h4>'+name+'</h4><div role="region" tabindex="0" aria-label="'+name+'" data-view="'+view+'"></div>',shelf);
        part.className='mc-pane';
      }
      show=()=>{
        const all=large(),list=all?groups.flatMap(g=>g[1]):groups[group][1],name=all?'Visas funkcijas':groups[group][0];
        shut();untip();more.setAttribute('role','group');more.setAttribute('aria-label',name);
        box.classList.toggle('mc-big',all);box.classList.toggle('mc-beside',panes());shelf.hidden=!panes();
        size.hidden=!fits();size.setAttribute('aria-pressed',String(all));
        size.title=all?'Samazināt':'Izvērst: visas funkcijas reizē';size.setAttribute('aria-label',size.title);
        size.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(all?'M10 4v6H4M14 20v-6h6M10 10 4 4M14 14l6 6':'M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6')+'"/></svg>';
        more.replaceChildren();
        for(const [label,text,title] of list){
          const el=document.createElement('button');el.type='button';el.dataset.key=label;
          // Some phones draw ˣ from another font, small and far away.
          if(label.endsWith('ˣ'))el.innerHTML=label.slice(0,-1)+'<sup>x</sup>';else el.textContent=label;
          el.className='mc-fn';el.setAttribute('aria-label',title);if(tips[text]&&text!=='i')helped(el,text);else el.title=title;
          more.append(el);
          if(text==='i'){el.innerHTML='<em>i</em>';el.removeAttribute('title');imagine(el)}
          else el.onclick=()=>special.test(text)?use(text):insert(text);
        }
        const next=document.createElement('button');next.type='button';next.className='mc-next';
        next.innerHTML='<span>Vēl →</span><small>'+(group+1)+' no '+groups.length+'</small>';
        next.setAttribute('aria-label','Nākamā grupa: '+groups[(group+1)%groups.length][0]);
        next.onclick=()=>{group=(group+1)%groups.length;show();save();more.lastElementChild.focus({preventScroll:true})};
        if(!all)more.append(next);
        face();unit();refresh();measure();place();
      };
      size.onclick=()=>{big=!big;show();save()};
      let was=[fits(),large(),panes()].join();
      addEventListener('resize',resized=()=>{const now=[fits(),large(),panes()].join();if(now!==was){was=now;show()}});
      // The page moved on: another task or a new answer field.
      // A press on a button of the list makes the field lose focus and report its change. Draw the list again only
      // after the button is let go, otherwise the press has nothing to end on.
      const again=()=>{if(box.matches(':active'))setTimeout(again,60);else refresh('page')};
      outside=e=>{if(!box.hidden&&panes()&&!box.contains(e.target))setTimeout(again,60)};
      for(const type of ['click','change'])document.addEventListener(type,outside);
      side.onclick=()=>{if(folded){folded=false;wide=true}else wide=!wide;show();save()};show();
      one('.mc-unit').onclick=()=>{
        radians=!radians;
        const again=result&&angles.test(input.value);
        if(angles.test(input.value)){result=null;question(false);refresh('steps','page')}
        shut();
        if(!result)say(radians?'Leņķi radiānos'+(again?'. Spied =':''):'Leņķi grādos'+(again?'. Spied =':''));
        unit();save();
      };
      const pressed=()=>{
        const el=one('[data-tool=guess]');
        el.setAttribute('aria-pressed',String(guessing));el.querySelector('span').textContent=guessing?'(ieslēgts)':'(izslēgts)';
      };
      pressed();
      for(const el of box.querySelectorAll('[data-tool]')){
        const tool=el.dataset.tool;
        if(tool==='guess'){
          let touch=false;
          el.addEventListener('pointerdown',e=>{touch=e.pointerType!=='mouse'});
          el.onclick=()=>{
            // The expression is there: go straight to the guess instead of switching off.
            const was=guessing;guessing=true;
            if(ready()){pressed();shut();untip();ask('guess',true);say(askGuess);save();return}
            guessing=!was;pressed();shut();
            if(second_==='guess')ask(hasX()?'x':'');
            if(!result)say(guessing?'Ieraksti darbību un spied =. Tad varēsi minēt.':'Minējums izslēgts.'+(input.value?' Spied =, lai redzētu atbildi.':''));
            save();
            // A finger cannot hover, so the explanation comes with the tap and goes with the next one.
            if(guessing&&touch)explain(el,'guess',true);else if(touch)untip();
          };
          continue;
        }
        el.setAttribute('aria-expanded','false');
        el.onclick=()=>{
          const open=el.getAttribute('aria-expanded')==='true';
          shut();
          if(open)return;
          // Side by side on a low, wide screen; otherwise the function keys give their place too.
          const beside=basic.offsetLeft>40;
          const height=basic.offsetHeight+(beside||!more.offsetHeight?0:more.offsetHeight+5);
          draw(tool,panel);
          panel.style.height=height+'px';panel.scrollTop=0;
          panel.hidden=false;basic.hidden=more.hidden=true;
          panel.setAttribute('aria-label',el.textContent);el.setAttribute('aria-expanded','true');place();
        };
      }
      if(page?.graph)one('.mc-graph').onclick=()=>{
        const imaginary=result?.complex||schoolMath.hasI(input.value)||hasX()&&schoolMath.hasI(xText);
        const problem=imaginary?'Grafikā var zīmēt tikai reālus skaitļus, bez i.':page.graph(input.value);
        if(problem)say(problem);
      };
      second.oninput=changed;
      for(const el of [input,second])el.addEventListener('focus',()=>{line=el;mark()});
    }
    input.oninput=edit;
    // Remember the cursor only when the pupil has moved it; otherwise the keys always add at the end.
    for(const el of [input,second])for(const type of ['click','keyup','select'])el?.addEventListener(type,()=>{
      aimed=el===line&&el.selectionStart<el.value.length;
      // Tab selects everything too, but only a selection made by hand is replaced.
      const every=aimed&&el.selectionStart===0&&el.selectionEnd===el.value.length;
      all=every&&(all||type==='click');
    });
    // The physical keyboard works anywhere in the window.
    box.addEventListener('keydown',e=>{
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      const typing=e.target===input||e.target===second;
      const key={'*':'×','/':functions&&!typing?'/':'÷','-':'−','.':',','Enter':'='}[e.key]||e.key;
      if(key==='='&&(typing||e.key==='=')){e.preventDefault();solve();return}
      if(typing){
        // Use the same shortcuts at the end of typed input, preserving normal selection edits.
        if(functions&&e.target.selectionStart===e.target.value.length){
          if(!result&&/^\d$/.test(key)&&(/[)πexi!%²³]$/.test(e.target.value)||e.target.value.endsWith('|')&&!scan(e.target.value).begin)){e.preventDefault();insert(key);return}
          if(key==='Backspace'&&erase(e.target.value,true)!==e.target.value.slice(0,-1)){e.preventDefault();press('⌫');return}
        }
        if(e.target===second||!result||key.length!==1)return;
        if(/[+−×÷]/.test(key)){e.preventDefault();insert(key)}else if(/[\d(,a-z√π|]/.test(key))input.select();
      }else if(functions&&key==='i'){e.preventDefault();pressI()}
      else if(/^[\d+−×÷(),]$/.test(key)||functions&&/^[\^|x]$/.test(key)){e.preventDefault();insert(key)}
      else if(functions&&key==='/'){e.preventDefault();use('frac')}
      else if(functions&&key==='%'){e.preventDefault();use('percent')}
      else if(key==='Backspace'){e.preventDefault();press('⌫')}
    });
    function open(focus=true){
      if(!box.hidden)return;
      back=opener||document.activeElement;box.hidden=false;box.scrollTop=0;refresh();measure();place();onChange?.(true);
      if(focus)line.focus({preventScroll:true});
      document.addEventListener('keydown',escape);
    }
    // Dragging or tapping elsewhere may have moved focus outside the window.
    function escape(e){
      if(e.key==='Escape'&&!e.defaultPrevented&&box.getClientRects().length){e.preventDefault();if(tipped)untip();else if(panel&&!panel.hidden)shut();else close()}
    }
    function close(){
      if(box.hidden)return;
      document.removeEventListener('keydown',escape);
      shut();untip();box.hidden=true;onChange?.(false);
      if(back?.isConnected)back.focus({preventScroll:true});
    }
    one('.mc-fold').onclick=close;
    if(onMore)one('.mc-more').onclick=()=>{const state={expression:input.value,output:output.textContent};close();onMore(state)};
    const observer=new ResizeObserver(place);
    observer.observe(box);
    observer.observe(one('.mc-top'));
    const letters=new ResizeObserver(()=>{measure();fit();place()});
    letters.observe(one('.mc-probe'));
    const turned=()=>{measure();place()};
    addEventListener('resize',turned);
    addEventListener('scroll',place,{passive:true});
    return {element:box,open,close,insert,place,isOpen:()=>!box.hidden,toggle:()=>box.hidden?open():panel&&!panel.hidden?toKeys():close(),
      needsPlus:()=>!result&&/[\d)]\s*$/.test(input.value),
      destroy(){document.removeEventListener('keydown',escape);observer.disconnect();letters.disconnect();watch.disconnect();removeEventListener('resize',turned);removeEventListener('scroll',place);removeEventListener('resize',resized);for(const type of ['click','change'])document.removeEventListener(type,outside);document.removeEventListener('pointerdown',away,true);box.remove()}};
  }
  return {calculate,create,pretty,beforeSign,repeat,divide};
})();

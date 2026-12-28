// A private draft for one order. The oven receives only a fully checked plan.
const breadFormulas=(()=>{
  const {evaluate,valid,settings}=breadBatches;
  const fmt=n=>String(n).replace('.',',').replace('-','−');
  const sign=n=>(n>0?'+':'')+fmt(n);
  const band=n=>fmt(n-1)+'–'+fmt(n+1);
  const titles=['Ventilators','Siltums','Lūka','Tvaiks'];
  const spread=a=>Math.max(...a)-Math.min(...a);
  const average=a=>a.reduce((sum,n)=>sum+n,0)/a.length;
  // Accept both Latvian commas and decimal points. Empty text is never zero.
  function read(text){
    const value=String(text).trim().replace(',','.');
    return /^\d{1,3}(?:\.\d{1,4})?$/.test(value)?Number(value):null;
  }
  // Order the unknowns by dependency: v affects both T and D, L affects D and M.
  // Never require one specific solution when several settings meet the order.
  function check(order,p,step,input){
    // A calculation can be correct even if the chosen setting misses the target.
    // Return a proposal only. The pupil approves it with the labelled Next button.
    const no=text=>({ok:false,correct:false,text});
    const yes=text=>({ok:true,correct:true,text});
    const suggest=(text,note,value,label)=>({ok:false,correct:true,text,note,change:{value,label}});
    const v=p.speed/4,n=read(input);
    if(step===0){
      if(!Number.isInteger(p.speed)||p.speed<0||p.speed>3)return no('Vispirms izvēlies ventilatora stiprumu.');
      const gap=spread(order.temps)*(1-v);
      if(n===null)return no('Ieraksti temperatūru starpību. Vari lietot arī decimāldaļas, piemēram, 3,5.');
      if(n!==gap)return no('Vispirms aprēķini 1 − '+fmt(v)+' = '+fmt(1-v)+'. Tad reizini ar '+fmt(spread(order.temps))+'.');
      const praise='Pareizi aprēķināji! Starpība ir '+fmt(gap)+' °C.';
      if(gap>4){
        const width=spread(order.temps);
        const speed=[1,2,3].find(s=>width*(1-s/4)<=4);
        if(speed===undefined)return no('Šim pasūtījumam nepietiek pat ar stiprāko vēju.');
        const label=speed*25+' %';
        return suggest(praise,'Vajag ne vairāk kā 4 °C. Ar '+label+' vēju sanāks '+
          fmt(width)+' × '+fmt(1-speed/4)+' = '+fmt(width*(1-speed/4))+' °C.',speed,'Tālāk ar '+label+' →');
      }
      return yes(praise+' Tagad vari pielāgot siltumu.');
    }
    if(step===1){
      if(!Number.isInteger(p.shift)||p.shift< -4||p.shift>4)return no('Izvēlies, par cik grādiem mainīsi siltumu.');
      const r=evaluate(order,{...p,vent:16,steam:0}),cold=Math.min(...r.temps),hot=Math.max(...r.temps);
      if(cold<218)return no('Vēsākajā vietā sanāk '+fmt(cold)+' °C. Palielini siltumu, lai tur būtu vismaz 218 °C.');
      if(hot>222)return no('Karstākajā vietā sanāk '+fmt(hot)+' °C. Samazini siltumu, lai nepārsniegtu 222 °C.');
      return yes('No '+fmt(cold)+' līdz '+fmt(hot)+' °C. Visi pieci ir vajadzīgajā joslā!');
    }
    if(step===2){
      if(!Number.isInteger(n)||n<4||n>20)return no('Ieraksti veselu lūkas atvēršanas minūti no 4 līdz 20.');
      const d=(20-n)*(1+v);
      if(Math.abs(d-order.dry)>1)return no('D = '+(20-n)+' × '+fmt(1+v)+' = '+fmt(d)+'. '+
        (d<order.dry?'Garoziņa vēl mīksta. Atver lūku agrāk.':'Garoziņa par sausu. Atver lūku vēlāk.'));
      // A perfectly dry crust can still leave too little time in steam.
      if(n<order.wet-1||n-2>order.wet+1)return no('D = '+fmt(d)+' der, bet, sākot tvaiku 0.–2. minūtē, tā ilgums būs '+(n-2)+'–'+n+' min. Vajag '+band(order.wet)+' min. Atver lūku '+(n<order.wet-1?'vēlāk.':'agrāk.'));
      return yes('D = '+(20-n)+' × '+fmt(1+v)+' = '+fmt(d)+'. Garoziņa izdosies, un tvaikam pietiks laika.');
    }
    if(!Number.isInteger(p.steam)||p.steam<0||p.steam>2)return no('Izvēlies, kad ieslēgsi tvaiku.');
    if(n===null||!Number.isInteger(n))return no('Ieraksti tvaikā pavadīto pilno minūšu skaitu.');
    if(n!==p.vent-p.steam)return no('No lūkas atvēršanas minūtes atņem tvaika sākuma minūti. Aprēķini '+p.vent+' − '+p.steam+'.');
    const praise='Pareizi aprēķināji! Tvaikā '+n+' min.';
    if(Math.abs(n-order.wet)>1){
      // Prefer the nearest start that also keeps every other requirement satisfied.
      const steam=[0,1,2].sort((a,b)=>Math.abs(a-p.steam)-Math.abs(b-p.steam)).find(start=>{
        const adjusted={...p,steam:start};
        return valid(adjusted)&&evaluate(order,adjusted).total===100;
      });
      if(steam!==undefined){
        const when=steam===0?'uzreiz':steam+'. minūtē';
        return suggest(praise,'Vajag '+band(order.wet)+' min. Sākot '+when+', sanāks '+
          p.vent+' − '+steam+' = '+(p.vent-steam)+' min.',steam,'Sākt '+when+' un pārskatīt plānu →');
      }
    }
    return valid(p)&&evaluate(order,p).total===100?yes(praise+' Visi četri iestatījumi der!'):no('Pārbaudi iepriekšējo soļu iestatījumus.');
  }
  const action=(key,title,primary=false)=>'<button type="button" data-bp="'+key+'"'+(primary?' class="bf-primary"':'')+'>'+title+'</button>';
  // Keep the worksheet separate from the oven settings and the saved score.
  function newDraft(){
    return {step:0,passed:false,plan:{speed:null,shift:null,vent:null,steam:null},values:['','','','']};
  }
  // Every letter in a formula is named beside it. Never assume the pupil knows the notation.
  const terms={
    dT:['ΔT','starpība starp karstāko un vēsāko vietu, °C. Δ lasa «delta»'],
    v:['v','<b>v</b>ējš kā daļa no 1. Piemēram, 25 % ir 0,25'],
    T:['T','jaunā <b>t</b>emperatūra vienā vietā, °C'],
    T0:['T₀','tās pašas vietas temperatūra sākumā. Lasa «T nulle»'],
    s:['s','<b>s</b>iltuma maiņa grādos, visiem pieciem vienāda'],
    D:['D','apžūšanas rādītājs. Jo lielāks D, jo sausāka garoziņa'],
    L:['L','minūte, kurā atver <b>l</b>ūku'],
    open:['20 − L','cik minūtes lūka ir vaļā, jo viss cepiens ir 20 min'],
    air:['1 + v','cik reižu ātrāk žūst ar vēju'],
    M:['M','cik <b>m</b>inūtes rausīši ir tvaikā'],
    P:['P','minūte, kurā <b>p</b>ūķēns sāk dot tvaiku'],
    Tvid:['Tvid','piecu temperatūru vidējais pēc siltuma maiņas, °C'],
    B:['B','cik minūtes cep pavisam'],
    Q:['Q','izcepšanas rādītājs. Tam jābūt 390–410']
  };
  const legend=(keys,extra={})=>'<div class="bp-terms"><b>Ko nozīmē burti?</b><dl>'+keys.map(k=>{
    const [name,text]=extra[k]??terms[k];
    return '<div><dt>'+name+'</dt><dd>'+text+'</dd></div>';
  }).join('')+'</dl></div>';
  // Keep the five dots on one fixed axis throughout a drag. A second row
  // separates close readings without changing their horizontal positions.
  function scale(from,to,gap,names){
    const margin=gap?1:4.5;
    const lo=Math.min(...from,218)-margin,hi=Math.max(...from,222)+margin;
    const x=t=>14+(t-lo)*292/(hi-lo);
    const rows=[];
    const dots=to.map((t,i)=>{
      let row=0;
      while(rows[row]?.some(a=>Math.abs(a-x(t))<13))row++;
      (rows[row]??=[]).push(x(t));
      return '<circle cx="'+x(t)+'" cy="'+(59-row*12)+'" r="5"><title>'+names[i]+'</title></circle>';
    }).join('');
    const a=x(Math.min(...to)),b=x(Math.max(...to));
    return '<svg class="bp-pic" viewBox="0 0 320 88" role="img" aria-label="Pieci rausīši. Pārtrauktā līnija rāda sākumu. Mērķis ir 218–222 °C.">'+
      '<rect class="bp-band" x="'+x(218)+'" y="23" width="'+(x(222)-x(218))+'" height="44" rx="4"/>'+
      '<path class="bp-axis" d="M8 67H312"/><text x="'+x(218)+'" y="83">218°</text><text x="'+x(222)+'" y="83">222°</text>'+
      '<g class="bp-was">'+from.map(t=>'<circle cx="'+x(t)+'" cy="59" r="7"/>').join('')+'</g><g class="bp-now">'+dots+'</g>'+
      (gap?'<path class="bp-mark" d="M'+a+' 21V15H'+b+'V21"/><text x="'+(a+b)/2+'" y="11">ΔT</text>':
        '<text x="160" y="13">visi pieci kustas kopā</text>')+'</svg>';
  }
  // The timeline uses the same inner width as the travel of the slider thumb.
  // L can start at minute 4. The first four minutes still belong on the axis.
  function timeline(P,L,B,steam){
    const pos=m=>100*m/B+'%';
    const mark=(m,label)=>'<b style="left:'+pos(m)+'">'+label+'</b>';
    const segment=(a,b,cls,label)=>'<span class="'+cls+'" style="left:'+pos(a)+';width:'+pos(b-a)+'">'+
      (b-a>=B/3?label:'')+'</span>';
    return '<div class="bp-time" role="img" aria-label="Cepiens '+B+' min. Lūka atveras '+L+'. minūtē.">'+
      segment(P,L,'bp-wet',steam?'tvaiks · M':'tvaiks')+segment(L,B,'bp-dry',steam?'lūka vaļā':B+' − L')+
      (steam?mark(P,'P'):'')+mark(L,'L')+
      [0,5,10,15,B].filter(m=>m===B||B-m>=3).map(m=>'<small style="left:'+pos(m)+'">'+m+'</small>').join('')+'</div>';
  }
  const limits={speed:[0,3,'Vējš v'],shift:[-4,4,'Siltums s'],vent:[4,20,'Lūka L'],steam:[0,2,'Tvaika sākums P']};
  function reading(key,n){
    if(key==='speed')return n*25+' % · v = '+fmt(n/4);
    if(key==='shift')return sign(n)+' °C';
    return n+'. minūte';
  }
  function picture(key,order,names,p){
    if(key==='vent'||key==='steam')return timeline(key==='steam'?p.steam:0,p.vent,p.B??20,key==='steam');
    const avg=average(order.temps),mid=order.temps.map(t=>avg+(t-avg)*(1-p.speed/4));
    return key==='speed'?scale(order.temps,mid,true,names):scale(mid,mid.map(t=>t+p.shift),false,names);
  }
  function control(key,order,names,p,number){
    const [min,limit,label]=limits[key],hatch=key==='vent',max=hatch?p.B??20:limit;
    // A partially typed number may be outside the range. Clamp only the drawing.
    const value=Math.round(Math.max(min,Math.min(max,p[key])));
    const shown=reading(key,value);
    const nudge=(n,title)=>'<button type="button" data-nudge="'+n+'" aria-label="'+label+' '+title+'">'+(n<0?'−':'+')+'</button>';
    const range='<input type="range" data-slide="'+key+'"'+(number?' data-number="'+number+'"':'')+
      ' min="'+min+'" max="'+max+'" step="1" value="'+value+'" aria-label="'+label+'" aria-valuetext="'+shown+'">';
    const readout='<div class="bp-read"><b>'+label+'</b><output>'+shown+'</output></div>';
    return '<div class="bp-slide">'+(hatch?'':readout)+
      '<div class="bw-slide">'+nudge(-1,'mazāk')+(hatch?readout:range)+nudge(1,'vairāk')+'</div>'+
      (hatch?'<div class="bp-track" style="--start:'+100*min/max+'%">'+range+'</div>':'')+
      '<div class="bp-picture">'+picture(key,order,names,{...p,[key]:value})+'</div></div>';
  }
  function refreshSlider(host,order,names,p){
    const slider=host.querySelector('[data-slide]'),key=slider.dataset.slide;
    slider.value=p[key];
    const label=reading(key,slider.valueAsNumber);
    slider.setAttribute('aria-valuetext',label);
    host.querySelector('.bp-read output').textContent=label;
    host.querySelector('.bp-picture').innerHTML=picture(key,order,names,{...p,[key]:slider.valueAsNumber});
  }
  function nudge(host,direction){
    const slider=host.querySelector('[data-slide]'),before=slider.value;
    if(direction>0)slider.stepUp();else slider.stepDown();
    if(slider.value!==before)slider.dispatchEvent(new Event('input',{bubbles:true}));
  }
  function example(order,names,speed){
    const avg=average(order.temps),high=Math.max(...order.temps),factor=1-speed/4;
    return names[order.temps.indexOf(high)]+': '+avg+' + ('+high+' − '+avg+') × '+fmt(factor)+' + s = '+fmt(avg+(high-avg)*factor)+' + s';
  }
  function create(host,{order,badge,names,pic,number,back,graph,apply,exit,draft=newDraft(),practice='',leave='Atgriezties pie krāsns',guide}){
    if(order.timed)return timed(host,{order,badge,names,pic,number,back,graph,apply,exit,draft,practice,leave,guide});
    const {plan,values}=draft;
    let step=draft.step,change=null;
    const keys=['speed','shift','vent','steam'];
    const low=Math.min(...order.temps),high=Math.max(...order.temps),avg=average(order.temps);
    const one=q=>host.querySelector(q);
    const line=(name,value)=>'<div class="bp-line"><span>'+name+'</span><b>'+value+'</b></div>';
    const slider=()=>control(keys[step],order,names,{...plan,vent:read(values[2])??16});
    const field=(title,unit)=>'<label class="bp-field"><span>'+title+'</span><input id="bp-number" type="text" inputmode="'+(step===0?'decimal':'numeric')+'" autocomplete="off" maxlength="8" aria-describedby="bp-message"><b>'+unit+'</b></label>';
    function rail(){
      const settingsText=[plan.speed*25+' %',sign(plan.shift)+' °C',plan.vent+' min',plan.steam+' min'];
      return '<div class="bp-rail" aria-label="Plāna soļi">'+titles.map((title,j)=>{
        const done=j<step||(j===step&&draft.passed);
        const next=j===step+1&&draft.passed;
        const value=j===step&&change?(j===0?'ΔT ':'M ')+fmt(read(values[j]))+(j===0?' °C':' min'):settingsText[j];
        const target=next&&change?'Ar '+change.value*25+' % vēju →':(j+1)+'. solis'+(next?' →':'');
        const control=next?'data-forward aria-describedby="bp-message"':'data-edit="'+j+'"'+(j<step?'':' disabled');
        return '<button type="button" '+control+(j===step?' aria-current="step"':'')+
          (done?' data-ready="true"':'')+'><span>'+title+'</span><strong>'+(done?'✓ '+value:target)+'</strong></button>';
      }).join('')+'</div>';
    }
    function shelf(){
      const final=step===4;
      // Do not leak later answers. Show only temperatures already justified by a calculation.
      const temps=step===0?order.temps:evaluate(order,{speed:plan.speed,shift:step===1?0:plan.shift,steam:0,vent:16}).temps;
      const desc=final?'Pārbaudītais plāns':step>=2?'Pēc siltuma maiņas':step===1?'Ventilators · '+plan.speed*25+' %':'Sākuma temperatūras';
      return '<div class="bp-tray"><div class="bp-receipt"><strong>'+desc+'</strong><span>Visiem 218–222 °C</span></div>'+
        '<div class="bp-buns">'+temps.map((t,i)=>'<div><span>'+pic(t)+'</span><b>'+names[i]+'</b><strong>'+fmt(t)+'°</strong></div>').join('')+'</div></div>';
    }
    const calculation=()=>step===0?(high-low)+' × (1 − '+fmt(plan.speed/4)+') = ?':
      plan.vent+' − '+plan.steam+' = ?';
    function question(){
      const v=plan.speed/4,c=1-v;
      if(step===0)return {
        title:'Kā satuvināt temperatūras?',
        task:'Izvēlies ventilatora stiprumu v un aprēķini jauno starpību ΔT. Tai jābūt ne lielākai par 4 °C, jo 222 − 218 = 4.',
        rule:'ΔT = (karstākā − vēsākā) × (1 − v)',
        work:line('Sākumā',high+' − '+low+' = '+(high-low)+' °C')+
          line('Jaunā starpība',calculation()),
        terms:legend(['dT','v']),
        answer:slider()+field('Starpība ΔT','°C'),
        help:'v ir ventilatora stiprums, kas izteikts kā daļa no 1. Piemēram, 25 % = 0,25. Atņem šo daļu no 1, tad reizini ar sākuma starpību. Siltuma regulators viens pats starpību nemaina.'
      };
      if(step===1){
        const a=avg+(low-avg)*c,b=avg+(high-avg)*c;
        return {
          title:'Par cik grādiem mainīsi siltumu?',
          task:'Augšā redzi temperatūras pēc ventilatora iestatīšanas. Maini siltumu s visiem vienādi, lai temperatūra katrā vietā būtu 218–222 °C.',
          rule:breadBatches.temperatureRule,
          work:line('Piemērs',example(order,names,plan.speed))+
            line('Vēsākā vieta',fmt(a)+' + s ≥ 218')+line('Karstākā vieta',fmt(b)+' + s ≤ 222'),
          terms:legend(['T','avg','T0','v','s'],{avg:['vidējā','piecu sākuma temperatūru vidējais, šeit '+avg+' °C'],v:['v','<b>v</b>ējš, tavā plānā '+fmt(v)]})+
            '<p class="bp-say">Vējš saīsina attālumu līdz vidējai. Siltums pārbīda visus kopā.</p>',
          answer:slider(),
          help:'T₀ ir vietas sākuma temperatūra. Saskaiti visu piecu vietu sākuma temperatūras un dali summu ar 5. ('+order.temps.join(' + ')+') ÷ 5 = '+avg+' °C. Pēc ventilatora ieslēgšanas, pirms maini siltumu, robežas ir '+
            avg+' + ('+low+' − '+avg+') × '+fmt(c)+' = '+fmt(a)+' °C un '+avg+' + ('+high+' − '+avg+') × '+fmt(c)+' = '+fmt(b)+' °C. Abiem pieskaiti vienu un to pašu s.'
        };
      }
      if(step===2)return {
        title:'Kad atvērsi lūku?',
        task:'Atrodi veselu minūti L, lai apžūšanas rādītājs D būtu '+band(order.dry)+'. Atstāj arī '+band(order.wet)+' minūtes tvaikam.',
        rule:'D = (20 − L) × (1 + v)',
        work:line('Vēja ietekme','1 + '+fmt(v)+' = '+fmt(1+v))+line('Mērķis',(order.dry-1)+' ≤ (20 − L) × '+fmt(1+v)+' ≤ '+(order.dry+1)),
        terms:legend(['D','L','open','v','air'],{v:['v','<b>v</b>ējš, tavā plānā '+fmt(v)]}),
        answer:slider()+field('Lūkas atvēršana L','min'),
        help:'Izsaki L = 20 − D ÷ '+fmt(1+v)+'. D vietā izmēģini mērķa vidu '+order.dry+'. Ja rodas daļskaitlis, pārbaudi tuvākās veselās minūtes. Tvaiku varēs sākt 0., 1. vai 2. minūtē.'
      };
      return {
        title:'Kad ieslēgsi tvaiku?',
        task:'Tvaikā jāpavada '+band(order.wet)+' minūtes. Izvēlies sākumu P un aprēķini ilgumu M.',
        rule:'M = L − P',
        work:line('Lūka atveras',plan.vent+'. minūtē')+line('Tvaikā',calculation()),
        terms:legend(['M','L','P'],{L:['L','minūte, kurā atver <b>l</b>ūku, tavā plānā '+plan.vent]}),
        answer:slider()+field('Ilgums M','min'),
        help:'0 nozīmē uzreiz. Lūkas atvēršanas brīdī tvaiks beidzas. Jo vēlāk pūķēns sāk dot tvaiku, jo īsāks ir tvaika posms.'
      };
    }
    function summary(){
      const r=evaluate(order,plan);
      const intro=practice?'<h4>Treniņš izdevās!</h4><p>Visas prasības izpildītas. Tavi cepieni un punkti paliek nemainīti.</p>':
        '<h4>Plāns gatavs cepienam!</h4><p>Aprēķini der visām prasībām. Pārnes iestatījumus uz krāsni un sāc cepienu.</p>';
      return '<div class="bp-paper">'+intro+
        line('Temperatūra',fmt(Math.min(...r.temps))+'–'+fmt(Math.max(...r.temps))+' °C · visi pieci')+
        line('Apžūšana D','(20 − '+plan.vent+') × '+fmt(1+plan.speed/4)+' = '+fmt(r.dry))+
        line('Tvaikā M',plan.vent+' − '+plan.steam+' = '+r.wet+' min')+
        legend(['D','M','L','P','v'])+
        '<div class="bp-end">'+action('plot','Apskatīt grafikos')+(practice?action('exit',leave+' →',true):action('use','Pārnest uz krāsni →',true))+'</div></div>';
    }
    // The row above the game names the same button that the pupil sees here.
    function tell(){
      const tasks=['Aprēķini starpību ΔT','Izvēlies siltumu s','Aprēķini lūkas minūti L','Aprēķini ilgumu M'];
      const button=one('.bp-end .bf-primary');
      guide?.({what:tasks[step],press:button.textContent.replace(/ →$/,''),done:draft.passed||step===4});
    }
    function render(focus=false){
      if(step===2&&values[2]==='')values[2]='16';
      if([0,1,3].includes(step))plan[keys[step]]??=0;
      const q=step<4?question():null;
      host.innerHTML='<div class="bp-head"><div><small>'+order.name+' · '+(practice?'Treniņš · '+practice:number+'. cepiens')+'</small><h3 tabindex="-1">Risini ar formulām</h3></div>'+
        action('back','← Atpakaļ')+'</div>'+rail()+shelf()+
        (q?'<div class="bp-paper"><h4>'+q.title+'</h4><p>'+q.task+'</p><div class="bp-grid">'+
          '<div><div class="bp-math"><strong>'+q.rule+'</strong>'+q.work+'</div>'+q.terms+'</div><div class="bp-solve">'+q.answer+'</div></div>'+
          '<div class="bp-end"><div id="bp-message" role="status" aria-atomic="true"></div>'+action('check','Pārbaudīt',true)+'</div></div>'+
          '<details class="bp-hint"><summary>Špikeris · kā rēķināt?</summary><p>'+q.help+'</p></details>':summary())+
        '<div class="bp-foot">'+(practice?'Treniņš nemaina cepienus un punktus. ':'Plāns krāsnī mainās tikai pēc pārnešanas. ')+(step>0?'Izvēlies pabeigtu soli, lai to mainītu.':'')+'</div>';
      if(one('#bp-number'))one('#bp-number').value=values[step];
      if(!draft.passed)tell();
      if(focus){
        one('h3').focus({preventScroll:true});
        one('.bp-head').scrollIntoView({block:'start'});
      }
    }
    function verify(focus=true){
      const raw=step===0?String(values[step]??'').replace(/\s*°\s*C?\s*$/i,''):values[step];
      const result=step===0&&plan.speed==null?{correct:false,text:'Vispirms izvēlies vēju.'}:
        one('#bp-number')&&read(raw)===null?{correct:false,text:'Vispirms ieraksti skaitli.'}:check(order,plan,step,raw);
      const msg=one('#bp-message');
      msg.dataset.correct=String(result.correct);
      msg.textContent=(result.correct?'✓ ':'')+result.text;
      if(!result.correct)return;
      change=result.change??null;
      if(change){
        const note=document.createElement('span');
        note.textContent=result.note;
        msg.append(note);
      }
      if(step===2)plan.vent=read(values[step]);
      if(step===0||step===3){
        const line=one('.bp-math .bp-line:last-child b');
        line.textContent=line.textContent.replace('?',fmt(read(raw))+(step===0?' °C':' min'));
      }
      draft.passed=true;
      one('.bp-rail').outerHTML=rail();
      // Keep the slider live. Moving it invalidates only this draft answer.
      const button=one('[data-bp=check]');
      button.dataset.bp='next';
      button.textContent=change?.label??(step===3?'Pārskatīt plānu →':'Tālāk →');
      button.setAttribute('aria-describedby','bp-message');
      tell();
      if(focus){
        button.focus({preventScroll:true});
        one('.bp-end').scrollIntoView({block:'nearest'});
      }
    }
    function advance(){
      if(!draft.passed||step>=4)return;
      if(change){
        plan[keys[step]]=change.value;
        // Never attach an old answer to the new setting when the pupil goes back.
        values[step]='';
      }
      showStep(step+1);
    }
    function showStep(index){
      step=draft.step=index;
      draft.passed=false;
      change=null;
      render(true);
    }
    function revise(){
      // Do not replace the input during a drag or a keyboard adjustment.
      if(draft.passed){
        draft.passed=false;change=null;
        one('.bp-rail').outerHTML=rail();
        one('[data-bp=next]').outerHTML=action('check','Pārbaudīt',true);
        tell();
      }
      if(step===0||step===3)one('.bp-math .bp-line:last-child b').textContent=calculation();
      one('#bp-message').textContent='';
      delete one('#bp-message').dataset.correct;
    }
    host.oninput=e=>{
      if(e.target.dataset.slide){
        const n=e.target.valueAsNumber;
        if(step!==2)plan[keys[step]]=n;
        values[step]=step===2?String(n):'';
        if(one('#bp-number'))one('#bp-number').value=values[step];
      }else if(e.target.id==='bp-number')values[step]=e.target.value;
      else return;
      if(step===2||e.target.dataset.slide)refreshSlider(host,order,names,{...plan,vent:read(values[2])??16});
      revise();
    };
    host.onkeydown=e=>{
      if(e.target.id==='bp-number'&&e.key==='Enter'&&!e.repeat){
        e.preventDefault();verify();
      }
    };
    host.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled)return;
      const d=b.dataset;
      if(d.bp==='back'){back();return;}
      if(d.edit!=null){
        const index=Number(d.edit);
        for(let j=index+1;j<4;j++){plan[keys[j]]=null;values[j]='';}
        showStep(index);
      }else if(d.nudge){
        nudge(host,+d.nudge);
      }else if(d.bp==='check')verify();
      else if(d.bp==='next'||d.forward!=null)advance();
      else if(step===4&&valid(plan)&&evaluate(order,plan).total===100){
        if(d.bp==='use'&&!practice)apply(settings(plan));
        if(d.bp==='exit'&&practice)exit();
        if(d.bp==='plot')graph(settings(plan));
      }
    };
    // Returning from a chart must retain a confirmed calculation and its Next button.
    return ()=>{render(true);if(draft.passed)verify(false);};
  }
  // Keep the original four-step solver intact. Each of the two new paths has its own draft.
  function timed(host,{order,badge,names,pic,number,back,graph,apply,exit,draft=newDraft(),practice='',leave='Atpakaļ pie cepiena',guide}){
    const one=q=>host.querySelector(q),avg=average(order.temps);
    const cards=['400','÷ (Tvid − 200)','−','D','÷ (1 + v)'];
    const paths=[['Starpība','Siltums','Laiks','Lūka','Tvaiks'],['Saliec','Ievieto','Pārbaudi']];
    const book=draft.clock??={mode:0,plans:paths.map(()=>({step:0,entries:{},parts:[],help:false,ok:false}))};
    let d;
    // The heat slider alone accepts a signed value. Answer boxes use the original parser.
    const value=k=>{
      const raw=d.entries[k];
      if(k==='s')return Number(raw);
      return read(['T','span'].includes(k)?String(raw).replace(/\s*°\s*C?\s*$/i,''):raw);
    };
    const pick=(key,label,list)=>'<label>'+label+'<select data-number="'+key+'">'+list.map(([n,s])=>
      '<option value="'+n+'"'+(String(n)===d.entries[key]?' selected':'')+'>'+s+'</option>').join('')+'</select></label>';
    const wind=()=>pick('speed','Vējš',[['','Izvēlies'],[0,'0 %'],[1,'25 %'],[2,'50 %'],[3,'75 %']]);
    const shift=()=>pick('s','Siltums s',Array.from({length:9},(_,i)=>[i-4,sign(i-4)+' °C']));
    const field=(k,label)=>'<label class="bp-field"><span>'+label+'</span><input data-number="'+k+'" inputmode="decimal" maxlength="9" autocomplete="off"></label>';
    const plan=()=>({speed:+(d.entries.speed??0),shift:+(d.entries.s??-4),B:value('B')??20,vent:value('L')??16,steam:value('P')??0});
    const tray=p=>evaluate(order,{speed:p.speed,shift:p.shift,steam:0,vent:16,B:20});
    const button=(key,title)=>'<button type="button" data-bh="'+key+'">'+title+'</button>';
    const rule='L = 400 ÷ (Tvid − 200) − D ÷ (1 + v)';
    const target='M = '+band(order.wet)+' min · D = '+band(order.dry)+' · Q = 390–410';
    const checkFields=()=>field('Q','Izcepšana Q')+field('dry','Apžūšana D')+field('wet','Tvaikā M (min)');
    // The total bake time B and dose Q remain a calculation, not a setting.
    const controls=[
      {key:'speed',entry:'speed',answer:'span'},
      {key:'shift',entry:'s',answer:'T'},
      null,
      {key:'vent',entry:'L',answer:'dry'},
      {key:'steam',entry:'P',answer:'wet'}
    ];
    function content(){
      const p=plan(),r=tray(p),v=p.speed/4;
      const eq=t=>'<div class="bh-rule">'+t+'</div>'+meaning();
      const slider=()=>control(controls[d.step].key,order,names,p,controls[d.step].entry);
      if(book.mode===1){
        if(!d.step)return ['Saliec lūkas formulu','Pieskaries kartītēm pēc kārtas. No visa cepšanas laika atņem apžūšanai vajadzīgās minūtes.',
          eq('L = '+cards.map((_,j)=>cards[d.parts[j]]??'▢').join(' '))+
          '<div class="bh-cards">'+[3,1,0,4,2].filter(j=>!d.parts.includes(j)).map(j=>button(j,cards[j])).join('')+
          (d.parts.length?button('undo','↶ Atcelt pēdējo'):'')+'</div>',rule];
        if(d.step===1)return ['Ievieto savus skaitļus','Izvēlies vēju un siltumu, lai visiem būtu 218–222 °C. Lai iegūtu Tvid, pie sākuma vidējās temperatūras '+avg+' °C pieskaiti s. Ievadi v kā decimāldaļu un izvēlies apžūšanas mērķi D no 11 līdz 13. B un L noapaļo katru atsevišķi līdz veselai minūtei. Tvaiku sāc 0.–2. minūtē.',
          eq(rule)+'<div class="bh-fields">'+wind()+shift()+field('v','Vējš v')+field('T','Tvid (°C)')+field('aim','Mērķis D')+
          field('B','Laiks B (min)')+field('L','Lūka L (min)')+field('P','Tvaika sākums P (min)')+'</div>',
          'Sākuma vidējā ir '+avg+' °C. Pieskaiti s. Pirmais dalījums dod B. No nenoapaļotā rezultāta atņem otro dalījumu. Piemēram, 75 % ir 0,75.'];
        return ['Pārbaudi noapaļoto plānu','Izmanto veselās minūtes. Pēc noapaļošanas īstā apžūšana var atšķirties no izvēlētā mērķa.',
          eq('B = '+p.B+' · L = '+p.vent+' · P = '+p.steam+' · Tvid = '+r.mean+' · v = '+fmt(v))+
          '<div class="bh-fields">'+checkFields()+'</div>','Q = (Tvid − 200) × B. D = (B − L) × (1 + v). M = L − P.'];
      }
      switch(d.step){
        case 0:return ['1. Cik tuvu būs temperatūras?','Izvēlies vēju, lai starpība nepārsniegtu 4 °C. Aprēķini to.',
          eq('ΔT = ('+Math.max(...order.temps)+' − '+Math.min(...order.temps)+') × (1 − v)')+
          slider()+'<div class="bh-fields">'+field('span','Starpība ΔT (°C)')+'</div>','Dalot procentus ar 100, iegūsti v. Piemēram, 50 % ir 0,5.'];
        case 1:return ['2. Atrodi siltumu','Vējš saglabā vidējo. Saskaiti piecas sākuma temperatūras, dali summu ar 5 un pieskaiti siltuma izmaiņu s.',
          eq('Tvid = '+avg+' + s')+'<p class="bp-example">'+example(order,names,p.speed)+'</p>'+slider()+'<div class="bh-fields">'+field('T','Tvid (°C)')+'</div>','Pieskaiti s gan vēsākajam, gan karstākajam. Abiem jābūt joslā.'];
        case 2:return ['3. Cik minūtes cept?','Aprēķini laiku B un noapaļo līdz veselai minūtei. Pārbaudi izcepšanu Q.',
          eq('B = 400 ÷ ('+r.mean+' − 200) · Q = ('+r.mean+' − 200) × B')+'<div class="bh-fields">'+field('B','Laiks B (16–24 min)')+field('Q','Izcepšana Q')+'</div>','Vispirms aprēķini iekavas. Karstākā krāsnī cep īsāk. Q jāiekļaujas 390–410.'];
        case 3:return ['4. Kad atvērt lūku?','Izvēlies veselu minūti L un aprēķini D. Atstāj vietu arī tvaikam.',
          eq('D = ('+p.B+' − L) × '+fmt(1+v))+slider()+'<div class="bh-fields">'+field('L','Lūka L (min)')+field('dry','Apžūšana D')+'</div>','Izmēģini L = '+p.B+' − 12 ÷ '+fmt(1+v)+'. Pārbaudi tuvāko veselo minūti.'];
        case 4:return ['5. Kad pūķim sākt pūst?','Izvēlies sākumu P no 0 līdz 2 un aprēķini ilgumu M.',
          eq('M = '+p.vent+' − P')+slider()+'<div class="bh-fields">'+field('P','Sākums P (min)')+field('wet','Tvaikā M (min)')+'</div>','No lūkas minūtes atņem vajadzīgo tvaika ilgumu. Nulle nozīmē uzreiz.'];
      }
    }
    // Naming the letters is part of the task, so it never counts as help.
    function meaning(summary=false){
      const more={open:['B − L','cik minūtes lūka ir vaļā']};
      if(summary||book.mode===1&&d.step===2)return legend(['Q','D','M','B','L','P','Tvid','v']);
      if(book.mode===1)return legend(d.step?['L','Tvid','D','v','B','s','P']:['L','Tvid','D','v']);
      const steps=[['dT','v'],['Tvid','s','v'],['B','Q','Tvid'],['D','B','L','open','v','air'],['M','P','L']];
      return legend(steps[d.step],more);
    }
    function check(){
      const p=plan(),r=tray(p),v=p.speed/4,raw=400/(r.mean-200),combined=book.mode===1;
      const error=(message,right=false)=>[message,right];
      if(combined&&d.step===0)return d.parts.length===5&&d.parts.every((n,i)=>n===i)?null:error('Sāc ar cepšanas laiku. Tad atņem apžūšanas laiku.');
      if([...host.querySelectorAll('input')].some(el=>value(el.dataset.number)===null))return error('Aizpildi katru rūtiņu ar skaitli.');
      if(!combined&&d.step===0){
        if(value('span')!==spread(r.temps))return error('Pārbaudi, par kādu daļu vējš samazina starpību.');
        return spread(r.temps)<=4?null:error('Aprēķins pareizs. Josla ir tikai 4 °C plata. Izvēlies stiprāku vēju.',true);
      }
      if(combined&&d.step===1&&value('v')!==v)return error('Izsaki izvēlēto vēju kā decimāldaļu.');
      if(value('T')!==r.mean)return error('Pieskaiti s sākuma vidējai temperatūrai '+avg+' °C.');
      if(r.smiles!==5)return error('Vidējā aprēķināta pareizi. Pārbaudi abus galus, visiem vajag 218–222 °C.',true);
      if(!combined&&d.step===1)return null;
      if(p.B!==Math.round(raw))return error('Dali 400 ar temperatūras pārsniegumu virs 200 °C un noapaļo.');
      if(!combined||d.step===2){
        if(value('Q')!==breadBatches.dose(r.mean,p.B))return error('Pārbaudi Q ar veselo cepšanas minūšu skaitu.');
        if(!combined&&d.step===2)return null;
      }
      if(combined&&d.step===1){
        const aim=value('aim');
        if(Math.abs(aim-order.dry)>1)return error('Izvēlies D no 11 līdz 13.');
        if(p.vent!==Math.round(raw-aim/(1+v)))return error('Atņem abus dalījumus. Noapaļo L tikai beigās.');
      }
      if(!Number.isInteger(p.vent)||p.vent>p.B||p.vent<4)return error('Lūkai vajag veselu minūti no 4 līdz B.');
      const dry=(p.B-p.vent)*(1+v);
      if((!combined||d.step===2)&&value('dry')!==dry)return error('Pārbaudi D ar veselo lūkas minūti un savu vēju.');
      if(Math.abs(dry-order.dry)>1)return error('Pēc noapaļošanas D ir ārpus joslas. Maini lūkas laiku vai apžūšanas mērķi.');
      if(p.vent<order.wet-1||p.vent>order.wet+3)return error('Ar šo lūkas laiku tvaika ilgums nederēs. Maini siltumu vai vēju un pārrēķini.');
      if(!combined&&d.step===3)return null;
      if(!valid(p)||p.steam>2)return error('Izvēlies 0, 1 vai 2 veselas minūtes tvaika sākumam.');
      if(combined&&d.step===1)return null;
      if(value('wet')!==p.vent-p.steam)return error('Pārbaudi, cik minūtes pagāja no P līdz L.');
      if(evaluate(order,p).total!==100)return error('Tvaika ilgums ir ārpus joslas. Maini P un pārbaudi vēlreiz.');
      return null;
    }
    function render(focus){
      const combined=book.mode===1,steps=paths[book.mode];
      d=book.plans[book.mode];
      const key=controls[d.step]?.entry;
      if(!combined&&key&&d.entries[key]==null)d.entries[key]=key==='L'?'16':'0';
      const p=plan(),done=d.step===steps.length;
      const preview=d.step>0;
      const temps=preview?tray({...p,shift:!combined&&d.step===1?0:p.shift}).temps:order.temps;
      const summary=()=>{
        const r=evaluate(order,p);
        return '<div class="bp-paper">'+(combined&&d.earned?'<div class="bh-gold">★ Meistara formula</div>':'')+
          '<h4>Plāns gatavs · '+r.total+' / 100</h4><p>Vējš '+p.speed*25+' % · siltums '+sign(p.shift)+' °C · vidēji '+r.mean+' °C</p>'+
          '<div class="bh-rule">B = '+p.B+' min · L = '+p.vent+' min · P = '+p.steam+' min</div>'+
          '<p>Q = '+r.Q+' · D = '+fmt(r.dry)+' · M = '+r.wet+' min</p>'+meaning(true)+
          '<div class="bp-end">'+action('plot','Pētīt grafikus')+(practice?action('exit',leave+' →',true):action('use','Pārnest uz krāsni →',true))+'</div></div>';
      };
      const paper=()=>{
        const [title,how,work,hint]=content();
        return '<div class="bp-paper"><h4>'+title+'</h4><p>'+how+'</p>'+work+
          '<div class="bp-end"><div id="bp-message" role="status"></div>'+action('check','Pārbaudīt',true)+action('next','Tālāk →',true)+'</div></div>'+
          '<details class="bp-hint"><summary>Špikeris · kā rēķināt?'+(combined?' · ar palīdzību':'')+'</summary><p>'+hint+'</p></details>';
      };
      host.innerHTML='<div class="bp-head"><div><small>'+order.name+' · '+(practice?'Treniņš':number+'. cepiens')+'</small><h3 tabindex="-1">Risini ar formulām</h3></div>'+action('back','← Atpakaļ')+'</div>'+
        '<div class="bh-modes">'+['Soli pa solim','Viena formula'].map((t,j)=>'<button data-method="'+j+'" type="button" aria-pressed="'+(book.mode===j)+'">'+t+'</button>').join('')+'</div>'+
        '<div class="bh-steps">'+steps.map((s,i)=>'<button type="button" data-part="'+i+'"'+(i>d.step?' disabled':i===d.step?' aria-current="step"':'')+'>'+(i<d.step?'✓ ':i+1+'. ')+s+'</button>').join('')+'</div>'+
        '<div class="bp-tray"><div class="bp-receipt"><strong>'+(preview?'Pēc izmaiņām':'Sākumā')+' · 218–222 °C</strong><span>'+target+'</span></div>'+
        '<div class="bp-buns">'+temps.map((t,i)=>'<div><span>'+pic(t)+'</span><b>'+names[i]+'</b><strong>'+fmt(t)+'°</strong></div>').join('')+'</div></div>'+
        (done?summary():paper())+'<div class="bp-foot">'+(combined?(d.help?'Šajā plānā izmantots špikeris. ':'Saliec un aprēķini bez špikera, lai iegūtu «Meistara formulu». '):'')+
        'Tas ir spēles likums, nevis maizes recepte. '+(practice?'Treniņš nemaina cepienus.':'Plāns mainās tikai pēc pārnešanas.')+'</div>';
      if(!done){
        for(const el of host.querySelectorAll('input:not([type=range])'))el.value=d.entries[el.dataset.number]??'';
        one('details summary').onclick=()=>{
          if(!one('details').open){d.help=true;badge('miss');}
        };
        buttons();
        if(d.ok)one('#bp-message').textContent='✓ Pareizi! Vari turpināt.';
      }else guide?.({what:'',press:practice?leave:'Pārnest uz krāsni',done:true});
      if(focus){
        const el=one(focus===true?'h3':focus)||one('h3');
        el.focus({preventScroll:true});el.scrollIntoView({block:'nearest'});
      }
    }
    function buttons(){
      one('[data-bp=next]').hidden=!d.ok;
      one('[data-bp=check]').hidden=d.ok;
      one('#bp-message').dataset.correct=d.ok;
      const what=book.mode===1?['Saliec formulu no kartītēm','Ievieto skaitļus formulā','Aprēķini Q, D un M']:
        ['Aprēķini starpību ΔT','Izvēlies siltumu s un aprēķini Tvid','Aprēķini laiku B un izcepšanu Q','Izvēlies lūkas minūti L un aprēķini D','Aprēķini ilgumu M'];
      guide?.({what:what[d.step],press:d.ok?'Tālāk':'Pārbaudīt',done:d.ok});
    }
    function verify(){
      // Incomplete work is not a submitted answer and cannot cost mastery.
      const missing=one('select[data-number=speed]')&&!d.entries.speed?'Vispirms izvēlies vēju.':
        [...host.querySelectorAll('input')].some(el=>value(el.dataset.number)===null)?'Vispirms ieraksti skaitli.':
        book.mode===1&&d.step===0&&d.parts.length===0?'Vispirms saliec formulu.':'';
      if(missing){one('#bp-message').textContent=missing;return}
      const issue=check();
      if(issue&&!issue[1])badge('miss');
      d.ok=!issue;buttons();
      const msg=one('#bp-message');
      msg.dataset.correct=d.ok||issue[1];
      msg.textContent=d.ok?'✓ Pareizi! Vari turpināt.':issue[0];
      if(d.ok)one('[data-bp=next]').focus({preventScroll:true});
      one('.bp-end').scrollIntoView({block:'nearest'});
    }
    host.oninput=e=>{
      const el=e.target,k=el.dataset.number;
      if(!k)return;
      d.entries[k]=el.value;
      if(!book.mode&&k===controls[d.step]?.entry){
        // A changed setting makes the previous calculated number stale.
        const {answer}=controls[d.step];
        d.entries[answer]='';
        one('[data-number="'+answer+'"]').value='';
        const twin=one('input:not([type=range])[data-number="'+k+'"]');
        if(twin&&el.dataset.slide)twin.value=el.value;
        refreshSlider(host,order,names,plan());
      }
      d.ok=false;buttons();one('#bp-message').textContent='';
      if(el.tagName==='SELECT')render('[data-number="'+k+'"]');
    };
    host.onkeydown=e=>{
      if(e.key==='Enter'&&e.target.tagName==='INPUT'&&!e.repeat){e.preventDefault();verify();}
    };
    host.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled)return;
      if(b.dataset.nudge)return nudge(host,+b.dataset.nudge);
      const {bp,method,part,bh}=b.dataset;
      if(bp==='back')return back();
      if(method!=null){book.mode=+method;return render('[data-method="'+method+'"]');}
      if(part!=null){d.step=+part;d.ok=false;return render('[data-part="'+part+'"]');}
      if(bh!=null){
        if(bh==='undo')d.parts.pop();else d.parts.push(+bh);
        d.ok=false;return render(d.parts.length===5?'[data-bp=check]':'[data-bh]');
      }
      if(bp==='check')return verify();
      if(bp==='next'&&d.ok){
        d.step++;d.ok=false;
        if(book.mode===1&&d.step===paths[book.mode].length)d.earned=badge('solve');
        return render(true);
      }
      if(d.step!==paths[book.mode].length)return;
      const result=plan();
      if(book.mode===1&&d.earned)result.master=true;
      if(bp==='plot')graph(result);
      if(bp==='use'&&!practice)apply(result);
      if(bp==='exit')exit();
    };
    return ()=>render(true);
  }
  // Each solved pair places its own point. Draw the curve only after all five checks.
  function secret(host){
    const solved=new Set();
    host.innerHTML='<p>Ja temperatūra pieaug par vienu grādu, cepienu saīsina par minūti. Aprēķini Q = (Tvid − 200) × B un atliec punktus.</p>'+
      legend(['Q','Tvid','B'])+
      '<div class="bh-plot"><div>'+Array.from({length:5},(_,i)=>
        '<label>'+ (218+i)+'° · '+(22-i)+' min<input inputmode="numeric" maxlength="3" aria-label="Q, ja '+(218+i)+' °C un '+(22-i)+' minūtes">'+
        '<button type="button" data-qpoint="'+i+'">Atlikt</button></label>').join('')+'</div><div class="bh-chart"></div></div><div role="status"></div>';
    const msg=host.querySelector('[role=status]');
    function draw(){
      const x=i=>44+53*i,y=q=>166-(q-395)*27;
      const path=Array.from({length:41},(_,j)=>(j?'L':'M')+x(j/10)+' '+y(400-(j/10-2)**2)).join('');
      host.querySelector('.bh-chart').innerHTML='<svg viewBox="0 0 285 200" role="img" aria-label="Izcepšana Q atkarībā no temperatūras. Atlikti '+solved.size+' punkti no 5.">'+
        '<text x="12" y="16">Q</text>'+Array.from({length:5},(_,i)=>'<path d="M37 '+y(396+i)+'H270" stroke="#b1cdc4"/><text x="4" y="'+(y(396+i)+4)+'">'+(396+i)+'</text><text x="'+x(i)+'" y="182" text-anchor="middle">'+(218+i)+'°</text>').join('')+
        '<path d="M36 19V166H269" fill="none" stroke="#194c49"/>'+
        (solved.size===5?'<path d="'+path+'" fill="none" stroke="#087e6b" stroke-width="3"/>':'')+
        [...solved].map(i=>'<circle cx="'+x(i)+'" cy="'+y(breadBatches.dose(218+i,22-i))+'" r="5" fill="#af4607"/>').join('')+'</svg>';
    }
    function place(i){
      const el=host.querySelectorAll('input')[i],q=breadBatches.dose(218+i,22-i);
      if(read(el.value)!==q){msg.textContent='Pārbaudi reizinājumu '+(18+i)+' × '+(22-i)+'.';return;}
      el.disabled=true;el.nextElementSibling.disabled=true;el.nextElementSibling.textContent='✓';
      solved.add(i);draw();
      msg.innerHTML=solved.size<5?'Pareizi! Atlikti '+solved.size+' no 5.':'<b>Florence · «Kāpēc nekad nesanāk vairāk par 400?»</b><details><summary>Atklāt noslēpumu</summary><p>k ir novirze no 220 °C. (20 − k) × (20 + k) = 400 − k². Kvadrāts nevar būt negatīvs. Visvairāk iegūst pie k = 0.</p></details>';
      host.querySelector('input:not(:disabled),[role=status] summary')?.focus();
    }
    host.querySelectorAll('button').forEach((b,i)=>{
      b.onclick=()=>place(i);
      b.previousElementSibling.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();place(i);}};
    });
    draw();
  }
  return {create,check,read,newDraft,secret,legend};
})();

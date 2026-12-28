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
  function create(host,{order,badge,names,pic,number,back,graph,apply,exit,draft=newDraft(),practice=''}){
    if(order.timed)return timed(host,{order,badge,names,pic,number,back,graph,apply,exit,draft,practice});
    const {plan,values}=draft;
    let step=draft.step,change=null;
    const keys=['speed','shift','vent','steam'];
    const low=Math.min(...order.temps),high=Math.max(...order.temps),avg=average(order.temps);
    const one=q=>host.querySelector(q);
    const line=(name,value)=>'<div class="bp-line"><span>'+name+'</span><b>'+value+'</b></div>';
    const option=(value,label)=>'<button type="button" data-setting="'+value+'" aria-pressed="'+(value===plan[keys[step]])+'">'+label+'</button>';
    const choices=(label,items)=>'<div class="bp-options" role="group" aria-label="'+label+'">'+items.join('')+'</div>';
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
    function question(){
      const v=plan.speed/4,c=1-v;
      if(step===0)return {
        title:'Kā satuvināt temperatūras?',
        task:'Izvēlies ventilatora stiprumu v un aprēķini jauno starpību ΔT. Tai jābūt ne lielākai par 4 °C, jo 222 − 218 = 4.',
        rule:'ΔT = (karstākā − vēsākā) × (1 − v)',
        work:line('Sākumā',high+' − '+low+' = '+(high-low)+' °C')+
          line('Jaunā starpība',(high-low)+' × (1 − '+(plan.speed===null?'v':fmt(v))+') = ?'),
        answer:choices('Ventilatora stiprums',[0,1,2,3].map(n=>option(n,n*25+' %')))+field('Starpība ΔT','°C'),
        help:'v ir ventilatora stiprums, kas izteikts kā daļa no 1. Piemēram, 25 % = 0,25. Atņem šo daļu no 1, tad reizini ar sākuma starpību. Siltuma regulators viens pats starpību nemaina.'
      };
      if(step===1){
        const a=avg+(low-avg)*c,b=avg+(high-avg)*c;
        return {
          title:'Par cik grādiem mainīsi siltumu?',
          task:'Augšā redzi temperatūras pēc ventilatora iestatīšanas. Maini siltumu s visiem vienādi, lai temperatūra katrā vietā būtu 218–222 °C.',
          rule:breadBatches.temperatureRule,
          work:line('Vēsākā vieta',fmt(a)+' + s ≥ 218')+line('Karstākā vieta',fmt(b)+' + s ≤ 222'),
          answer:choices('Siltuma maiņa s grādos',Array.from({length:9},(_,j)=>option(j-4,sign(j-4)+'°'))),
          help:'T₀ ir vietas sākuma temperatūra. Saskaiti visu piecu vietu sākuma temperatūras un dali summu ar 5. ('+order.temps.join(' + ')+') ÷ 5 = '+avg+' °C. Pēc ventilatora ieslēgšanas, pirms maini siltumu, robežas ir '+
            avg+' + ('+low+' − '+avg+') × '+fmt(c)+' = '+fmt(a)+' °C un '+avg+' + ('+high+' − '+avg+') × '+fmt(c)+' = '+fmt(b)+' °C. Abiem pieskaiti vienu un to pašu s.'
        };
      }
      if(step===2)return {
        title:'Kad atvērsi lūku?',
        task:'Atrodi veselu minūti L, lai apžūšanas rādītājs D būtu '+band(order.dry)+'. Atstāj arī '+band(order.wet)+' minūtes tvaikam.',
        rule:'D = (20 − L) × (1 + v)',
        work:line('Vēja ietekme','1 + '+fmt(v)+' = '+fmt(1+v))+line('Mērķis',(order.dry-1)+' ≤ (20 − L) × '+fmt(1+v)+' ≤ '+(order.dry+1)),
        answer:field('Lūkas atvēršana L','min'),
        help:'Izsaki L = 20 − D ÷ '+fmt(1+v)+'. D vietā izmēģini mērķa vidu '+order.dry+'. Ja rodas daļskaitlis, pārbaudi tuvākās veselās minūtes. Tvaiku varēs sākt 0., 1. vai 2. minūtē.'
      };
      return {
        title:'Kad ieslēgsi tvaiku?',
        task:'Tvaikā jāpavada '+band(order.wet)+' minūtes. Izvēlies sākumu P un aprēķini ilgumu M.',
        rule:'M = L − P',
        work:line('Lūka atveras',plan.vent+'. minūtē')+line('Tvaikā',plan.vent+' − '+(plan.steam===null?'P':plan.steam)+' = ?'),
        answer:choices('Tvaika sākums',[0,1,2].map(n=>option(n,n+' min')))+field('Ilgums M','min'),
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
        '<div class="bp-end">'+action('plot','Apskatīt grafikos')+(practice?action('exit','Atgriezties pie krāsns →',true):action('use','Pārnest uz krāsni →',true))+'</div></div>';
    }
    function render(focus=false){
      const q=step<4?question():null;
      host.innerHTML='<div class="bp-head"><div><small>'+order.name+' · '+(practice?'Treniņš · '+practice:number+'. cepiens')+'</small><h3 tabindex="-1">Risini ar formulām</h3></div>'+
        action('back','← Atpakaļ')+'</div>'+rail()+shelf()+
        (q?'<div class="bp-paper"><h4>'+q.title+'</h4><p>'+q.task+'</p><div class="bp-grid">'+
          '<div class="bp-math"><strong>'+q.rule+'</strong>'+q.work+'</div><div class="bp-solve">'+q.answer+'</div></div>'+
          '<div class="bp-end"><div id="bp-message" role="status" aria-atomic="true"></div>'+action('check','Pārbaudīt',true)+'</div></div>'+
          '<details class="bp-hint"><summary>Špikeris · kā rēķināt?</summary><p>'+q.help+'</p></details>':summary())+
        '<div class="bp-foot">'+(practice?'Treniņš nemaina cepienus un punktus. ':'Plāns krāsnī mainās tikai pēc pārnešanas. ')+(step>0?'Izvēlies pabeigtu soli, lai to mainītu.':'')+'</div>';
      if(one('input'))one('input').value=values[step];
      if(focus){
        one('h3').focus({preventScroll:true});
        one('.bp-head').scrollIntoView({block:'start'});
      }
    }
    function verify(focus=true){
      const raw=step===0?String(values[step]??'').replace(/\s*°\s*C?\s*$/i,''):values[step];
      const result=step===0&&plan.speed==null?{correct:false,text:'Vispirms izvēlies vēju.'}:
        one('input')&&read(raw)===null?{correct:false,text:'Vispirms ieraksti skaitli.'}:check(order,plan,step,raw);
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
      // A different choice is still possible while the original calculation is visible.
      for(const el of host.querySelectorAll('.bp-solve input, .bp-solve button'))el.disabled=!change||el.tagName==='INPUT';
      const button=one('[data-bp=check]');
      button.dataset.bp='next';
      button.textContent=change?.label??(step===3?'Pārskatīt plānu →':'Tālāk →');
      button.setAttribute('aria-describedby','bp-message');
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
    host.oninput=e=>{
      if(e.target.id!=='bp-number')return;
      values[step]=e.target.value;
      one('#bp-message').textContent='';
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
      }else if(d.setting!=null){
        const n=Number(d.setting);
        if(n===plan[keys[step]])return;
        plan[keys[step]]=n;values[step]='';draft.passed=false;change=null;
        render();
        one('[data-setting="'+n+'"]').focus({preventScroll:true});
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
  function timed(host,{order,badge,names,pic,number,back,graph,apply,exit,draft=newDraft(),practice=''}){
    const one=q=>host.querySelector(q),avg=average(order.temps);
    const cards=['400','÷ (Tvid − 200)','−','D','÷ (1 + v)'];
    const paths=[['Starpība','Siltums','Laiks','Lūka','Tvaiks'],['Saliec','Ievieto','Pārbaudi']];
    const book=draft.clock??={mode:0,plans:paths.map(()=>({step:0,entries:{},parts:[],help:false,ok:false}))};
    let d;
    const value=k=>read(['T','span'].includes(k)?String(d.entries[k]).replace(/\s*°\s*C?\s*$/i,''):d.entries[k]);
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
    function content(){
      const p=plan(),r=tray(p),v=p.speed/4;
      const eq=t=>'<div class="bh-rule">'+t+'</div>';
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
          '<div class="bh-fields">'+wind()+field('span','Starpība ΔT (°C)')+'</div>','Dalot procentus ar 100, iegūsti v. Piemēram, 50 % ir 0,5.'];
        case 1:return ['2. Atrodi siltumu','Vējš saglabā vidējo. Saskaiti piecas sākuma temperatūras, dali summu ar 5 un pieskaiti siltuma izmaiņu s.',
          eq('Tvid = '+avg+' + s')+'<div class="bh-fields">'+shift()+field('T','Tvid (°C)')+'</div>','Pieskaiti s gan vēsākajam, gan karstākajam. Abiem jābūt joslā.'];
        case 2:return ['3. Cik minūtes cept?','Aprēķini laiku B un noapaļo līdz veselai minūtei. Pārbaudi izcepšanu Q.',
          eq('B = 400 ÷ ('+r.mean+' − 200) · Q = ('+r.mean+' − 200) × B')+'<div class="bh-fields">'+field('B','Laiks B (16–24 min)')+field('Q','Izcepšana Q')+'</div>','Vispirms aprēķini iekavas. Karstākā krāsnī cep īsāk. Q jāiekļaujas 390–410.'];
        case 3:return ['4. Kad atvērt lūku?','Izvēlies veselu minūti L un aprēķini D. Atstāj vietu arī tvaikam.',
          eq('D = ('+p.B+' − L) × '+fmt(1+v))+'<div class="bh-fields">'+field('L','Lūka L (min)')+field('dry','Apžūšana D')+'</div>','Izmēģini L = '+p.B+' − 12 ÷ '+fmt(1+v)+'. Pārbaudi tuvāko veselo minūti.'];
        case 4:return ['5. Kad pūķim sākt pūst?','Izvēlies sākumu P no 0 līdz 2 un aprēķini ilgumu M.',
          eq('M = '+p.vent+' − P')+'<div class="bh-fields">'+field('P','Sākums P (min)')+field('wet','Tvaikā M (min)')+'</div>','No lūkas minūtes atņem vajadzīgo tvaika ilgumu. Nulle nozīmē uzreiz.'];
      }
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
      const p=plan(),done=d.step===steps.length;
      const preview=d.step>0;
      const temps=preview?tray({...p,shift:!combined&&d.step===1?0:p.shift}).temps:order.temps;
      const summary=()=>{
        const r=evaluate(order,p);
        return '<div class="bp-paper">'+(combined&&d.earned?'<div class="bh-gold">★ Meistara formula</div>':'')+
          '<h4>Plāns gatavs · '+r.total+' / 100</h4><p>Vējš '+p.speed*25+' % · siltums '+sign(p.shift)+' °C · vidēji '+r.mean+' °C</p>'+
          '<div class="bh-rule">B = '+p.B+' min · L = '+p.vent+' min · P = '+p.steam+' min</div>'+
          '<p>Q = '+r.Q+' · D = '+fmt(r.dry)+' · M = '+r.wet+' min</p>'+
          '<div class="bp-end">'+action('plot','Pētīt grafikus')+(practice?action('exit','Atpakaļ pie cepiena',true):action('use','Pārnest uz krāsni →',true))+'</div></div>';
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
        for(const el of host.querySelectorAll('input'))el.value=d.entries[el.dataset.number]??'';
        one('details summary').onclick=()=>{
          if(!one('details').open){d.help=true;badge('miss');}
        };
        buttons();
        if(d.ok)one('#bp-message').textContent='✓ Pareizi! Vari turpināt.';
      }
      if(focus){
        const el=one(focus===true?'h3':focus)||one('h3');
        el.focus({preventScroll:true});el.scrollIntoView({block:'nearest'});
      }
    }
    function buttons(){
      one('[data-bp=next]').hidden=!d.ok;
      one('[data-bp=check]').hidden=d.ok;
      one('#bp-message').dataset.correct=d.ok;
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
      d.entries[k]=el.value;d.ok=false;buttons();one('#bp-message').textContent='';
      if(el.tagName==='SELECT')render('[data-number="'+k+'"]');
    };
    host.onkeydown=e=>{
      if(e.key==='Enter'&&e.target.tagName==='INPUT'&&!e.repeat){e.preventDefault();verify();}
    };
    host.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled)return;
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
  return {create,check,read,newDraft,secret};
})();

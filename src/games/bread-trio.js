// The fourth level-3 tab keeps one three-bake journal per recipe in this browser tab.
const breadTrio=(()=>{
  const {recipes,initial,valid,settings,evaluate}=breadBatches;
  const storeKey='mathlab.klaips.tris.v1';
  const empty=order=>({plan:initial(order),bakes:[],forecasts:[],pending:null,phase:'plan',time:0});
  const fresh=()=>({order:0,rounds:recipes.map(empty),records:recipes.map(()=>({best:null,done:false}))});
  // Replaying clears only these three attempts. A completed order stays completed.
  function record(game,i){
    const row=game.records[i],round=game.rounds[i];
    for(const plan of round.bakes)row.best=Math.max(row.best??0,evaluate(recipes[i],plan).total);
    if(round.bakes.length===3||row.best===100)row.done=true;
  }
  const completed=m=>(m.trio??=load()).records.some(r=>r.done);
  // Worksheet drafts follow the current order across views, never the saved journal.
  const drafts=new WeakMap();
  const fmt=n=>String(n).replace('.',',');
  const sign=n=>n>0?'+'+n:n<0?'−'+(-n):'0';
  const minute=n=>n===0?'uzreiz':n+'. minūtē';
  const band=n=>(n-1)+'–'+(n+1);
  const speedNames=['Izslēgts','Vājš','Vidējs','Stiprs'];
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  function load(){
    const state=fresh();
    try{
      const data=JSON.parse(sessionStorage.getItem(storeKey));
      if(!data||!Array.isArray(data.rounds))return state;
      if(Number.isInteger(data.order)&&recipes[data.order])state.order=data.order;
      recipes.forEach((order,i)=>{
        const v=data.rounds[i],saved=data.records?.[i];
        const safe=p=>valid(p)&&(order.timed||p.vent<=20);
        const restore=p=>order.timed?{B:20,...settings(p)}:settings({...p,B:undefined});
        if(!v||!safe(v.plan)||!Array.isArray(v.bakes)||v.bakes.length>3||!v.bakes.every(safe))return;
        if(Number.isInteger(saved?.best)&&saved.best>=0&&saved.best<=100)
          state.records[i]={best:saved.best,done:saved.done===true};
        const bakes=v.bakes.map(restore);
        const phase=bakes.length===3||(v.phase==='result'&&bakes.length)?'result':
          ['running','paused'].includes(v.phase)&&bakes.length<3?'paused':'plan';
        const forecasts=bakes.map((_,j)=>breadLab.readGuess(v.forecasts?.[j]));
        const plan=restore(v.plan);
        const time=phase==='paused'&&Number.isFinite(v.time)?clamp(v.time,0,(plan.B??20)-.01):0;
        const round=state.rounds[i]={bakes,forecasts,pending:phase==='result'?null:breadLab.readGuess(v.pending),plan,phase,time};
        if(phase==='paused'&&Number.isFinite(v.wipeAt)&&v.wipeAt>=plan.steam&&v.wipeAt<plan.vent&&v.wipeAt<=time)
          round.wipeAt=v.wipeAt;
        Object.defineProperty(state,'resumed',{value:true,configurable:true});
        record(state,i);
      });
    }catch{ /* Storage may be disabled for local files. Keep the in-memory journal. */ }
    return state;
  }
  function save(state){
    try{sessionStorage.setItem(storeKey,JSON.stringify(state));return true;}catch{return false;}
  }
  // Explain each missed target independently, using exactly the values that earned the score.
  function advice(order,p,r){
    const low=Math.min(...r.temps),high=Math.max(...r.temps),gap=high-low;
    const heat=gap>4?'Starpība '+fmt(gap)+' °C, vajag ne vairāk kā 4 °C. Pamēģini stiprāku vēju.':
      'Temperatūra '+fmt(low)+'–'+fmt(high)+' °C, vajag 218–222 °C. '+
      (high>222?'Samazini siltumu par '+fmt(high-222):'Palielini siltumu par '+fmt(218-low))+' °C.';
    // Show each actual deduction, including the zero floor.
    const maxRise=order.timed?20:25;
    const durationLoss=Math.min(maxRise,5*Math.max(0,Math.abs(r.wet-order.wet)-1));
    const startLoss=maxRise-r.rise-durationLoss;
    const wet=(durationLoss?'Tvaikā '+r.wet+' min, vajag '+band(order.wet)+' min (−'+durationLoss+' p.).':
        '✓ Tvaikā '+r.wet+' min.')+' '+
      (p.steam<=2?'✓ Sākums '+minute(p.steam)+'.':
        'Sākums '+p.steam+'. minūtē, vajag līdz 2. minūtei'+(startLoss?' (−'+startLoss+' p.).':' (jau 0 p.).'));
    const dry='Apžūšana '+fmt(r.dry)+', vajag '+band(order.dry)+'. '+
      (r.dry>order.dry+1?'Atver lūku vēlāk.':'Atver lūku agrāk.');
    const time='Q = '+r.Q+', vajag 390–410. '+(r.Q>410?'Saīsini cepienu.':'Pagarini cepienu.');
    return {heat,wet,dry,time};
  }
  function mount(host,state,{names,pic,quote,brief}){
    const game=state.moods.trio??=load();
    host.replaceChildren(host.querySelector('.b-defs'));
    const root=document.createElement('section');
    root.className='bt bs bw bf';root.setAttribute('aria-label','Trīs cepieni');host.append(root);
    const live=document.createElement('div');live.className='rg-sr';live.setAttribute('role','status');
    live.setAttribute('aria-atomic','true');host.append(live);
    const say=message=>{live.textContent=message;};
    const one=q=>root.querySelector(q),all=q=>[...root.querySelectorAll(q)];
    const reduced=()=>!state.options.animate||document.documentElement.dataset.motion!=='on'||matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cmd=(key,label,primary=false)=>'<button type="button" data-bt="'+key+'"'+(primary?' class="bf-primary"':'')+'>'+label+'</button>';
    let order,round,p,r,history=state.moods.trioHistory??null,lastFrame=-1,lastMinute=-1,phase='',pane,markers,rolls,dir=1,cacheOK=true;
    const clock=breadSteam.ovenClock(reduced,run);
    // Keep elapsed time and locks out of the mathematical plan and forecast.
    const timelineState=()=>({...p,mode:round.phase,time:round.time});
    let closeLab=null,chosen=null;
    const baking=()=>['running','paused'].includes(round.phase);
    const reporting=()=>history!==null||round.phase==='result';
    function persist(){
      cacheOK=save(game);
      const n=one('.bt-storage');
      if(n)n.textContent=cacheOK?'Rezultāti saglabājas šajā pārlūka cilnē.':'Pārlūks neļauj saglabāt. Rezultāti paliek līdz pārlādei.';
    }
    function bar(){
      const slots=[0,1,2].map(i=>{
        const plan=round.bakes[i],active=history!==null?history:round.bakes.length-Number(round.phase==='result');
        return '<button type="button" data-bake="'+i+'"'+(i===active?' aria-current="step"':'')+
          (baking()||!plan?' disabled':'')+'><span>'+(i+1)+'. cepiens</span><strong>'+
          (plan?evaluate(order,plan).total+' p.':i===active?(baking()?'Krāsnī':'Tagad'):'—')+'</strong></button>';
      }).join('');
      return '<div class="bt-order"><label>Florences pasūtījums<select aria-label="Florences pasūtījums"'+(baking()?' disabled':'')+'>'+
        recipes.map((rec,i)=>'<option value="'+i+'"'+(game.order===i?' selected':'')+'>'+rec.name+(game.records[i].best==null?'':' · '+game.records[i].best+' p.')+(game.records[i].done?' ✓':'')+'</option>').join('')+
        '</select></label><div class="bt-slots" role="group" aria-label="Mani cepieni">'+slots+'</div></div>'+
        '<div class="bt-goal"><b>Visi pieci 218–222 °C</b><span>Tvaikā '+band(order.wet)+' min</span><span>Apžūšana '+band(order.dry)+'</span>'+(order.timed?'<span>Izcepšana 390–410</span>':'')+'</div>';
    }
    function controls(){
      const adjust=(key,title,max)=>'<div class="bt-dial"><label for="bt-'+key+'">'+title+' <b data-reading="'+key+'"></b></label>'+
        '<div class="bw-slide"><button type="button" data-adjust="'+key+'" data-by="-1" aria-label="'+
        (max===24?'Saīsināt cepienu':max===3?'Samazināt vēju':'Samazināt siltumu')+'">−</button>'+
        '<input type="range" min="'+(max===24?16:max===3?0:-4)+'" max="'+max+'" step="1" id="bt-'+key+'" value="'+p[key]+'">'+
        '<button type="button" data-adjust="'+key+'" data-by="1" aria-label="'+(max===24?'Pagarināt cepienu':max===3?'Pastiprināt vēju':'Palielināt siltumu')+'">+</button></div></div>';
      return '<div class="bt-dials">'+adjust('shift','Siltums',4)+adjust('speed','Ventilators',3)+'</div>'+
        (order.timed?'<div class="bh-clock">'+adjust('B','Cepšanas laiks B',24)+'<div class="bh-read" role="status"></div></div>':'');
    }
    // Once all six orders are baked, the bakery page takes over. It names an unfinished part or the evening.
    const allDone=()=>game.records.every(x=>x.done);
    const forward=()=>allDone()?'Uz maiznīcu':'Tālāk: '+recipes[following()].name;
    const bakeryButton=primary=>'<button type="button" data-action="games"'+
      (primary?' class="bf-primary" data-primary':'')+'>Uz maiznīcu →</button>';
    function onward(){
      return allDone()?bakeryButton(true):
        '<button type="button" class="bf-primary" data-primary data-bt="other">'+forward()+' →</button>';
    }
    function following(){
      for(let j=1;j<recipes.length;j++){
        const i=(game.order+j)%recipes.length;
        if(!game.records[i].done)return i;
      }
      return (game.order+1)%recipes.length;
    }
    // This order completes the sixth part, so the other five decide whether the whole game is done.
    function orderResult(best,whole){
      const count=game.records.filter(x=>x.done).length;
      return '<section class="ov-result" tabindex="-1" aria-label="Pasūtījuma rezultāts"><h3>'+order.name+' · '+best+' p.</h3>'+
        '<strong>'+(count===recipes.length?'Visi '+count+' pasūtījumi izcepti!':'Izcepti '+count+' no '+recipes.length+' pasūtījumiem')+'</strong>'+
        (whole?'<p class="bt-whole">Visas 6 daļas pabeigtas! Maiznīcā jau vakars.'+(count<recipes.length?' Ja gribi, izcep arī pārējos pasūtījumus.':'')+'</p>':'')+
        '<div class="b-row">'+onward()+
        (whole&&count<recipes.length?bakeryButton(false):'')+
        cmd('again','Cept vēlreiz · jauna sērija')+'</div></section>';
    }
    function results(){
      const index=history??round.bakes.length-1,done=round.bakes.length===3;
      const best=game.records[game.order].best;
      // A perfect bake can finish the last order before the third attempt.
      const whole=breadBakery.update(null).slice(0,5).every(Boolean);
      const showResult=done||r.total===100&&(allDone()||whole);
      const tips=advice(order,p,r);
      const stat=(label,value,max,summary)=>'<div data-met="'+(value===max)+'"><span>'+label+'</span><b>'+value+' / '+max+'</b><meter min="0" max="'+max+
        '" value="'+value+'" aria-label="'+label+'"></meter><small>'+(value===max?'✓':summary)+'</small></div>';
      return '<div class="bt-score"><div><h3 tabindex="-1">'+(index+1)+'. cepiens · '+r.total+' / 100</h3>'+
        '<span>'+(r.total===100?'Visas prasības izpildītas!':'Līdz 100 pietrūkst '+(100-r.total)+' p.')+
        (done?' Labākais rezultāts '+best+' p.':r.total===100?' Daļa pabeigta. Vari cept vēl vai doties uz sākumu.':'')+'</span></div>'+
        '</div>'+(showResult&&history===null?orderResult(best,whole):'')+
        '<div class="bt-marks" aria-label="Pasūtījuma prasību izpilde">'+stat('Temperatūra',r.heat,order.timed?40:50,tips.heat)+
        (order.timed?stat('Izcepšana',r.bake,20,tips.time):'')+
        stat('Uzbriešana',r.rise,order.timed?20:25,tips.wet)+stat('Garoziņa',r.crust,order.timed?20:25,tips.dry)+'</div>'+
        (order.timed&&r.total===100?
          (order.timed==='feast'?'<div class="bh-time"><b>Īsākais cepiens</b> '+(p.B===19?'✓ 19 minūtēs!':'Vai vari saglabāt 100 punktus un cept īsāk par '+r.B+' minūtēm?')+'</div>':'')+
          '<details class="bh-secret"><summary>Parabolas noslēpums · pēc izvēles</summary><div></div></details>':'')+
        breadLab.feedback(round.forecasts[index],order,p,r)+
        (history===null?breadLab.invite(order,r,names,pic)+
          (done?'':'<div class="bl-actions bt-next">'+
            (r.total===100&&!showResult?onward():'')+
            cmd('next','Gatavot '+(index+2)+'. cepienu →',r.total!==100)+
            cmd('repeat','Cept vēlreiz ar šo plānu · '+(index+2)+'. cepiens')+'</div>'):
          cmd('return',round.phase==='plan'?'Atpakaļ pie plāna':'Atpakaļ pie rezultāta',true))+
        (done&&history===null?breadLab.comparison(order,round.bakes):'')+
        (r.total===100?'<div class="bt-feedback"><b>Florence</b> Pasūtījums izpildīts! Visi pieci smaida, un garoziņa ir tieši tāda, kādu vēlējos.</div>':'')+
        '<div class="bt-recap">Siltums '+sign(p.shift)+' °C · vējš '+p.speed*25+' % · tvaiks '+minute(p.steam)+' · lūka '+minute(p.vent)+(order.timed?' · B = '+p.B+' min · Q = ('+r.mean+' − 200) × '+p.B+' = '+r.Q:'')+'</div>';
    }
    function guide(){
      return '<div class="bt-foot"><details><summary>Kā iegūt 100 punktus?</summary>'+
        (order.timed?
        '<p><b>Temperatūra · 40 p.</b> Katram ir 8 punkti. Katrs grāds ārpus 218–222 °C joslas atņem 4 punktus.</p>'+
        '<p><b>Izcepšana · 20 p.</b> Q = (Tvid − 200) × B. Katra vienība ārpus 390–410 atņem 1 punktu. Karstākā krāsnī cep īsāk, vēsākā ilgāk. Tas ir spēles likums, nevis maizes recepte.</p>'+
        '<p><b>Uzbriešana · 20 p.</b> M = L − P. Katra minūte ārpus joslas un katra tvaika sākuma minūte pēc 2. minūtes atņem 5 punktus.</p>'+
        '<p><b>Garoziņa · 20 p.</b> D = (B − L) × (1 + v). Katra vienība ārpus joslas atņem 4 punktus. Saīsinot cepienu, lūka un tvaiks vajadzības gadījumā pārvietojas agrāk.</p>':
        '<p><b>Temperatūra · 50 p.</b> Par katru vietu 218–222 °C joslā saņem 10 punktus. Katrs grāds ārpus joslas atņem 4 punktus, pusgrāds atņem 2. Regulators maina siltumu visai plātij. Ventilators samazina atšķirības.</p>'+
        '<p><b>Uzbriešana · 25 p.</b> Sāc dot tvaiku 0.–2. minūtē. 0 nozīmē uzreiz. Tvaika ilgums ir laiks starp abām atzīmēm. Katru minūti ārpus vajadzīgā ilguma un katru nokavēto sākuma minūti zaudē 5 punktus.</p>'+
        '<p><b>Garoziņa · 25 p.</b> Apžūšana ir spēles rādītājs. Reizini minūtes pēc lūkas atvēršanas ar 1, 1,25, 1,5 vai 1,75 atbilstoši vējam (0, 25, 50 vai 75 %). Katra vienība ārpus mērķa maksā 4 punktus.</p>')+
        '<p>Katrs vērtējums apstājas pie nulles. Laika skalā atzīmes šķir vismaz 4 minūtes. Pēc cepiena pieskaries tā numuram, lai apskatītu rezultātu. Visi trīs cepieni sākas ar vienu un to pašu krāsni.</p>'+
        '<p>Temperatūra raksturo vietu krāsnī pie rausīša. Spēles laiki un punkti ir mācību piemērs.</p></details>'+
        cmd('reset','Sākt no jauna')+'</div><div class="bt-confirm" hidden>Dzēst šī pasūtījuma mēģinājumus? '+cmd('cancel','Saglabāt')+
        cmd('confirm','Sākt no jauna')+'</div><div class="bt-storage"></div>';
    }
    // The same tools stay in the same place before, during and after a bake.
    function tools(){
      return '<div class="bl-voice"><div></div>'+cmd('lab','Pētīt grafikus')+
        cmd('formulas','Risināt ar formulām')+'</div>'+(!reporting()&&!baking()?'<div class="bl-note"></div>':'');
    }
    function openLab(formulas=false,invited=false){
      if(closeLab)return;
      const n=round.bakes.length;
      const practice=baking()?'cepiens apturēts':history!==null?(history+1)+'. cepiena rezultāts':
        n>=3?'visi trīs cepieni pabeigti':'';
      // Pausing preserves the clock, the wiped glass and the settings of the actual bake.
      if(baking()&&!pause())return;
      const oven=Array.from(root.childNodes),{view:previous,won}=root.dataset;
      // A practice run has its own worksheet, even if a finished plan was already sent to the oven.
      const key=baking()?round.plan:history===null?round:round.bakes[history];
      if(!drafts.has(key))drafts.set(key,breadFormulas.newDraft());
      function back(){
        closeLab();closeLab=null;
        state.moods.trioPage.lab=state.moods.trioPage.sheet=null;
        root.replaceChildren(...oven);
        root.dataset.view=previous;root.dataset.won=won;
        voice();
        root.dispatchEvent(new CustomEvent('breadprogress',{bubbles:true}));
        const focus=one(invited?'[data-bt=investigate]':baking()?'[data-bt=pause]':formulas?'[data-bt=formulas]':'[data-bt=lab]');
        focus.focus({preventScroll:true});
        focus.scrollIntoView({block:'nearest'});
      }
      const badge=event=>order.timed&&!practice&&breadSeason.merit(state.moods.mystery,'master'+game.order,event);
      // A training run must offer a way on, not only the way back at the top.
      const finished=!baking()&&history===null&&n>=3;
      const leave=baking()?'Atpakaļ pie cepiena':finished?forward():'Atpakaļ pie rezultāta';
      state.moods.trioPage.lab={leave:practice?leave:null};
      root.dispatchEvent(new CustomEvent('breadprogress',{bubbles:true}));
      closeLab=breadLab.mount(root,{order,badge,start:p,ref:history===null?round.bakes.at(-1)??p:p,
        referenceNumber:history===null?n:history+1,names,pic,quote,chosen:invited?breadLab.lead(r):chosen,
        number:n+1,pending:round.pending,say,formulas,practice,draft:drafts.get(key),back,leave,
        onLeave:()=>{
          if(!finished)return back();
          // Share the result page's actions. Practice never writes a plan.
          if(allDone()){back();one('.ov-result [data-action=games]').click();}
          else nextOrder();
        },
        guide:sheet=>{
          state.moods.trioPage.sheet=sheet;
          root.dispatchEvent(new CustomEvent('breadprogress',{bubbles:true}));
        },
        apply:(plan,guess)=>{
          if(practice||baking()||history!==null||round.bakes.length>=3)return;
          round.plan=plan;round.pending=guess;round.phase='plan';round.time=0;
          view('[data-bt=bake]');
          say('Iestatījumi pārnesti. Sāc cepienu, kad esi gatavs.');
        }});
    }
    function nextOrder(){
      game.order=following();
      history=null;view('select');
    }
    function view(focus=false){
      closeLab?.();closeLab=null;chosen=null;
      clock.stop();
      order=recipes[game.order];round=game.rounds[game.order];
      p=reporting()?round.bakes[history??round.bakes.length-1]:round.plan;
      r=evaluate(order,p);
      phase='';lastFrame=lastMinute=-1;dir=p.speed===3?-1:1;
      pane=markers=null;
      root.dataset.motion=!reduced();root.dataset.still=reduced()||reporting();root.dataset.speed=p.speed;
      root.dataset.view=reporting()?'result':baking()?'bake':'plan';
      root.dataset.won=reporting()&&r.total===100;
      state.moods.trioPage={past:history,lab:null,sheet:null,forward:forward(),latestPerfect:reporting()&&r.total===100,perfect:round.bakes.some(plan=>evaluate(order,plan).total===100)};
      root.dispatchEvent(new CustomEvent('breadprogress',{bubbles:true}));
      const shelf='<div class="bt-labels">'+names.map((n,j)=>'<div><span class="bt-reading"><span>'+n+'</span><b></b></span><em class="bl-quote"><span></span><button type="button" data-bubble="'+j+'"></button></em></div>').join('')+
        '<p class="bt-selected"></p></div>';
      root.classList.toggle('bh-timed',!!order.timed);
      root.innerHTML=bar()+(order.timed?'<div class="bh-gold" '+(p.master?'':'hidden')+'>★ Meistara formula</div>':'')+breadSteam.ovenView(names,shelf)+tools()+
        (reporting()?results():
          (baking()?'<div class="bt-transport">'+cmd('pause','Pauze',true)+cmd('wipe','Noslaucīt stiklu')+cmd('finish','Līdz beigām')+'</div>':controls())+
          '<div class="bt-clock">'+breadSteam.timeline(order.timed?24:20)+'</div>'+
          '<div class="bt-active"><div><b>Pūķēns</b> <span></span></div>'+
          (baking()?'':cmd('bake','Sākt '+(round.bakes.length+1)+'. cepienu',true))+'</div>')+
        (baking()?'<details class="bt-help"><summary>Špikeris · Tvaiks un apžūšana</summary>'+
          '<p><strong></strong>Laiks tvaikā ir lūkas atvēršanas laiks mīnus tvaika sākums. Atstāj vismaz 4 minūtes starp abām atzīmēm.</p>'+
          '<p><strong></strong>Apžūšanai atlikušās minūtes reizini ar 1 + ventilatora stiprums decimāldaļā. Sāc dot tvaiku pirmajās 2 minūtēs, lai nezaudētu punktus par uzbriešanu.</p>'+
          '<p>Atzīmi vari pārbīdīt uz nākamo minūti, kamēr nav parādījusies slēdzene. Pārvelc pār stiklu, lai to noslaucītu. Līdz lūkas atvēršanai tas atkal aizsvīdīs.</p></details>':
          '<details class="bt-notes"><summary>Krāsns piezīmes · ventilators, tvaiks un lūka</summary><div></div></details>'+guide());
      one('.bs-window').insertAdjacentHTML('beforeend','<div class="bt-breeze">'+breadWind.streams()+'</div>'+
        '<button type="button" class="bt-fan" aria-label="Mainīt ventilatora stiprumu"'+(root.dataset.view!=='plan'?' disabled':'')+'>'+breadWind.fan()+'</button>');
      // A dusting of flour on the painted snout only after the five smiles.
      if(reporting()&&r.smiles===5){
        one('.bs-nook').insertAdjacentHTML('beforeend',
          '<svg class="bt-flour" aria-hidden="true" viewBox="0 0 265 199" preserveAspectRatio="xMidYMax meet" fill="#fffbed">'+
          '<path d="M179 109Q171 103 162 108Q154 113 148 105Q151 121 166 117L179 112Q193 117 202 108L208 99Q200 107 191 104Q186 102 179 109"/>'+
          '<circle cx="158" cy="102" r="3"/><circle cx="151" cy="99" r="1.5"/><circle cx="187" cy="99" r="2"/></svg>');
      }
      rolls=all('.bs-roll');
      if(!reporting()){
        markers=breadSteam.bindTimeline(root,p,change,timelineState);
        if(baking()){
          pane=breadSteam.glass(one('.bs-glass'),()=>{
            one('.bt-active span').textContent='Tvaiks paliek krāsnī, tāpēc stikls atkal aizsvīst. Vari to noslaucīt vēlreiz!';
          });
          if(round.wipeAt!=null)pane.resumeWipe(round.wipeAt);
        }
      }
      if(root.dataset.view==='plan'){
        all('.bs-roll').forEach((bun,i)=>{
          bun.setAttribute('role','button');bun.tabIndex=0;bun.dataset.talk=i;
          bun.onkeydown=e=>{
            if(e.key===' '||e.key==='Enter'){e.preventDefault();bun.click();}
          };
        });
        for(const key of (order.timed?['shift','speed','B']:['shift','speed']))one('#bt-'+key).oninput=e=>change(key,e.target.valueAsNumber);
      }
      if(one('.bh-secret'))breadFormulas.secret(one('.bh-secret div'));
      one('select').onchange=e=>{if(!baking()){game.order=Number(e.target.value);history=null;view('select');}};
      update();paint(true);persist();
      if(focus){
        const el=one(focus);
        if(el){el.focus({preventScroll:true});el.scrollIntoView({block:'nearest'});}
      }
      if(reporting()){
        say(one('.bt-score').innerText+' '+one('.bt-marks').innerText);
        if(one('.ov-result')){
          const box=one('.ov-result');
          if(focus)box.focus({preventScroll:true});
          box.scrollIntoView({block:'center',behavior:'instant'});
        }else if(focus){
          // Keep the baked rolls, points and the pupil's next question together.
          const room=one('.bs-roll').getBoundingClientRect().top-inset();
          const overflow=(one('.bl-letter')||one('.bt-marks')).getBoundingClientRect().bottom+4-innerHeight;
          window.scrollBy({top:Math.min(room,Math.max(0,overflow)),behavior:'instant'});
        }
      }
      if(round.phase==='running'&&!reporting())clock.start(round.time);
    }
    function update(){
      r=evaluate(order,p);
      root.dataset.speed=p.speed;
      one('.bt-fan').setAttribute('aria-label','Ventilators '+(p.speed*25)+' %. Mainīt stiprumu.');
      all('.bt-labels div').forEach((item,i)=>{
        const t=r.temps[i];
        item.dataset.zone=t>222?'hot':t<218?'cold':'ok';
        item.querySelector('b').textContent=(t>222?'↑ ':t<218?'↓ ':'✓ ')+fmt(t)+'°';
        item.querySelector('.bl-quote span').textContent=quote(t);
        const bubble=item.querySelector('[data-bubble]');
        bubble.textContent=brief(t);
        bubble.setAttribute('aria-label',names[i]+' · '+quote(t));
        item.title=names[i]+' · '+fmt(t)+' °C'+(reporting()?' · '+r.rolls[i]+' / '+(order.timed?8:10)+' p.':'');
      });
      voice();
      if(!baking())one('.bt-notes>div').innerHTML=['speed','steam','vent'].map(key=>breadLab.notes(order,p,r,key)).join('');
      if(reporting())return;
      markers();
      if(baking())return;
      const note=one('.bl-note');
      note.hidden=!round.pending;
      if(round.pending)note.textContent='Mans minējums · '+breadLab.guessText(round.pending)+
        (breadLab.same(round.pending.plan,p)?'.':' · Iestatījumi mainījās. Vari atjaunot minējumu laboratorijā.');
      for(const key of (order.timed?['shift','speed','B']:['shift','speed'])){
        const field=one('#bt-'+key),text=key==='B'?p.B+' min':key==='shift'?sign(p.shift)+' °C':speedNames[p.speed]+' · '+p.speed*25+' %';
        field.value=p[key];field.setAttribute('aria-valuetext',text);
        one('[data-reading="'+key+'"]').textContent=text;
        for(const node of all('[data-adjust="'+key+'"]')){
          const next=p[key]+Number(node.dataset.by);
          node.setAttribute('aria-disabled',String(next<+field.min||next>+field.max));
        }
      }
      if(order.timed){
        one('.bh-gold').hidden=!p.master;
        one('.bh-read').innerHTML='<b>Q = ('+r.mean+' − 200) × '+p.B+' = '+r.Q+'</b> · '+
          (r.bake===20?'✓ 390–410':r.Q>410?'Vajag mazāk par '+r.Q+'. Saīsini laiku.':'Vajag vairāk par '+r.Q+'. Pagarini laiku.')+
          '<small>Tvid ir piecu rausīšu vidējā temperatūra. Tas ir spēles likums, nevis maizes recepte.</small>';
      }
      const minutes=(p.B??20)-p.vent;
      one('.bt-active span').textContent='Dod tvaiku pirmajās 2 minūtēs. Tvaikā '+r.wet+' min. Apžūšana '+minutes+' × '+fmt(1+p.speed/4)+' = '+fmt(r.dry)+'.';
    }
    function voice(){
      const i=chosen??breadLab.lead(r);
      one('.bt-selected').textContent=names[i]+' · «'+quote(r.temps[i])+'»';
      all('.bt-labels div').forEach((el,j)=>{
        el.classList.toggle('bt-chosen',i===j);
        el.querySelector('button').setAttribute('aria-pressed',String(i===j));
      });
      const prompt=one('.bl-voice div');
      if(baking()){
        prompt.innerHTML='<b>Treniņš</b><small>Treniņa laikā cepiena laiks apstājas.</small>';
        return;
      }
      if(history!==null||round.bakes.length>=3){
        prompt.innerHTML='<b>Treniņš</b><small>Cepieni un punkti nemainīsies.</small>';
        return;
      }
      const draft=drafts.get(round);
      const resume=draft&&(draft.step>0||draft.plan.speed!==null);
      const hint=order.timed?'Izpēti grafikus vai izvēlies vienu no diviem formulu ceļiem.':resume?(draft.step===4?'Pārskati aprēķināto plānu.':'Turpini aprēķinu no '+(draft.step+1)+'. soļa.'):
        reporting()?'Izpēti rezultātu vai aprēķini nākamo plānu.':'Izvēlies rausīti vai aprēķini visu plānu.';
      prompt.innerHTML='<b>'+(reporting()?(round.bakes.length+1)+'. cepiena plāns':names[i])+'</b><small>'+hint+'</small>';
      if(reporting())return;
      all('.bs-roll').forEach((bun,j)=>{
        bun.setAttribute('aria-pressed',String(i===j));
        bun.setAttribute('aria-label',names[j]+', '+fmt(r.temps[j])+' °C. '+quote(r.temps[j]));
      });
    }
    function change(key,n){
      if(history!==null||closeLab)return;
      // Only a future event can move. Check the actual clock even between two frames.
      if(baking()){
        if(key!=='vent'&&key!=='steam')return;
        if(round.phase==='running'&&!syncTime())return;
        const next=clamp(Math.round(n),...breadSteam.bounds(timelineState(),key));
        if(next===p[key])return;
        delete p.master;
        p[key]=next;
        r=evaluate(order,p);
        const gold=one('.bh-gold');
        if(gold)gold.hidden=true;
        paint(true);
        return;
      }
      if(round.phase!=='plan')return;
      const limits=key==='B'?[16,24]:key==='shift'?[-4,4]:key==='speed'?[0,3]:breadSteam.bounds(p,key);
      const next=clamp(Math.round(n),...limits);
      if(next===p[key])return;
      if(key==='speed')dir=next===3?-1:next===0?1:Math.sign(next-p.speed);
      delete p.master;
      p[key]=next;if(key==='B')breadBatches.fitClock(p);
      update();paint(true);persist();
      say('Siltums '+sign(p.shift)+' °C. Vējš '+p.speed*25+' %. Tvaikā '+r.wet+' min. Temperatūras '+r.temps.map(fmt).join(', ')+' °C.');
    }
    function paint(force=false){
      const ended=reporting(),t=ended?(p.B??20):round.time,active=baking();
      const stage=ended?'done':!active?'ready':t<p.steam?'warm':t<p.vent?'wet':'dry';
      const changed=stage!==phase;
      const minute=Math.floor(t),mark=reduced()?minute:Math.floor(t*16);
      if(!force&&!changed&&mark===lastFrame)return;
      lastFrame=mark;phase=stage;
      // Rewriting an unchanged attribute or label restyles the whole page on every frame.
      const state={phase:stage,mode:round.phase,still:String(reduced()||ended)};
      for(const k in state)if(root.dataset[k]!==state[k])root.dataset[k]=state[k];
      const shownTime=reduced()?minute:t;
      if(force||changed||minute!==lastMinute){
        lastMinute=minute;
        one('.bs-display strong').textContent=minute+' / '+(p.B??20)+' min';
        one('.bs-display span').textContent={ready:'Pirms cepiena',warm:'Silst',wet:'Tvaiks',dry:'Lūka vaļā',done:'Izcepts!'}[stage];
        if(active){markers();persist();}
      }
      if(!ended)one('.bs-needle').style.left=shownTime*100/(order.timed?24:20)+'%';
      if(active){
        pane.show(shownTime,p);
        const pause=one('[data-bt=pause]'),label=round.phase==='paused'?'Turpināt':'Pauze';
        if(pause.textContent!==label)pause.textContent=label;
        const wipe=one('[data-bt=wipe]');
        if(wipe.hidden!==(stage!=='wet'))wipe.hidden=stage!=='wet';
        if(changed||force){
          const msg={warm:'Vēl silstam. Tvaiks sāksies '+p.steam+'. minūtē. Abas atzīmes vēl vari pārvietot.',
            wet:'Pārvelc pār stiklu, lai to noslaucītu. Lūku vēl vari pārvietot.',
            dry:'Lūka atvērās '+p.vent+'. minūtē. Stikls kļūst dzidrs, un garoziņa turpina apbrūnēt.'}[stage];
          const [wet,dry]=all('.bt-help strong');
          wet.textContent='Tvaikā · '+p.vent+' − '+p.steam+' = '+r.wet+' min';
          dry.textContent='Apžūšana · ('+(p.B??20)+' − '+p.vent+') × '+fmt(1+p.speed/4)+' = '+fmt(r.dry);
          const info=msg+' Tvaikā '+r.wet+' min. Apžūšana '+fmt(r.dry)+'.';
          one('.bt-active span').textContent=info;say(info);
          root.dispatchEvent(new CustomEvent('breadprogress',{bubbles:true}));
        }
      }
      // Keep each temperature face throughout the bake. The last frame and
      // the result use the same height and tint, even when the hatch opens late.
      const end=p.B??20,progress=shownTime/end;
      const drying=Math.max(0,shownTime-p.vent)*(1+p.speed/4);
      const tint=clamp(1+(order.dry-drying)*.018,.83,1.12)+.28*(1-progress);
      // Interpolate scores for steam minutes already elapsed. Start with the
      // shortest legal interval and freeze the height when the hatch opens.
      const wet=clamp(shownTime-p.steam,0,r.wet);
      const height=minutes=>{
        const points=minutes===r.wet?r.rise:evaluate(order,{...p,vent:p.steam+minutes}).rise;
        return .76+.24*points/(order.timed?20:25);
      };
      const lo=Math.max(4,Math.floor(wet)),base=height(lo);
      const lift=wet<4 ? .54+(base-.54)*(1-(1-wet/4)**2):
        base+(height(Math.ceil(wet))-base)*(wet-lo);
      rolls.forEach((bun,i)=>{
        if(bun.dataset.temp!==String(r.temps[i])){
          bun.dataset.temp=r.temps[i];bun.innerHTML=pic(r.temps[i]);
        }
        if(!active&&!ended)return;
        bun.style.transform='scaleY('+lift+')';
        bun.style.filter='brightness('+tint+') saturate('+(.25+.75*progress)+') drop-shadow(0 3px 2px #87381640)';
        if(ended)bun.setAttribute('aria-label',names[i]+', '+fmt(r.temps[i])+' °C, '+r.rolls[i]+' punkti no '+(order.timed?8:10));
      });
    }
    function finish(){
      if(!baking()||round.bakes.length>=3)return;
      clock.stop();delete round.wipeAt;
      round.forecasts.push(round.pending);round.pending=null;
      round.bakes.push(settings(round.plan));
      record(game,game.order);
      if(game.records[game.order].done)root.dispatchEvent(new CustomEvent('breadcompleted',{bubbles:true}));
      drafts.delete(round.plan);
      drafts.delete(round);
      round.phase='result';round.time=0;history=null;
      view('.bt-score h3');
    }
    function syncTime(){
      round.time=Math.max(round.time,clock.now());
      if(round.time>=(p.B??20)){finish();return false;}
      paint();return true;
    }
    function run(){
      return root.isConnected&&round.phase==='running'&&syncTime();
    }
    function pause(){
      if(round.phase!=='running')return true;
      clock.stop();
      if(!syncTime())return false;
      round.phase='paused';paint(true);
      return true;
    }
    const inset=()=>(document.querySelector('#bread-game .bd-strip')?.offsetHeight||0)+10;
    function begin(){
      delete round.wipeAt;
      round.phase='running';round.time=0;view('[data-bt=pause]');
      const room=one('.bs-oven').getBoundingClientRect().top-inset();
      const overflow=one('.bt-clock').getBoundingClientRect().bottom+10-innerHeight;
      window.scrollBy({top:Math.min(room,Math.max(0,overflow)),behavior:'instant'});
    }
    function visibility(){if(document.hidden)pause();}
    root.onclick=e=>{
      const talk=e.target.closest('[data-talk],[data-bubble]');
      if(talk){chosen=Number(talk.dataset.talk??talk.dataset.bubble);voice();say(names[chosen]+' · '+quote(r.temps[chosen]));return;}
      const b=e.target.closest('button');
      if(!b||b.disabled)return;
      const k=b.dataset.bt;
      if(k==='investigate'){openLab(false,true);one('.bl-speech').scrollIntoView({block:'start',behavior:'instant'});return}
      if(k==='lab'||k==='formulas'){openLab(k==='formulas');return;}
      if(b.dataset.rank!=null){
        one('.bl-explain').textContent=breadLab.reflect(order,round.bakes,Number(b.dataset.rank));return;
      }
      if(b.dataset.adjust){const key=b.dataset.adjust;change(key,p[key]+Number(b.dataset.by));return;}
      if(b.classList.contains('bt-fan')){change('speed',p.speed+dir);return;}
      if(b.dataset.bake!=null&&!baking()){
        const i=Number(b.dataset.bake);
        if(round.bakes[i]){
          history=round.phase==='result'&&i===round.bakes.length-1?null:i;
          view('.bt-score h3');
        }
        return;
      }
      if(k==='bake'&&round.phase==='plan'&&history===null&&round.bakes.length<3){
        breadSteam.guardRepeat(e);begin();
      }else if(k==='repeat'&&round.phase==='result'&&round.bakes.length<3&&history===null){
        breadSteam.guardRepeat(e);
        // Reusing the last plan spends exactly one further attempt.
        round.plan=settings(round.bakes.at(-1));round.pending=null;begin();
      }else if(k==='pause'&&baking()){
        if(round.phase==='running')pause();
        else{
          round.phase='running';paint(true);clock.start(round.time);
        }
      }else if(k==='wipe'&&baking()){
        if(round.phase==='running'&&!syncTime())return;
        if(phase==='wet'){pane.clean();round.wipeAt=round.time;persist();}
      }else if(k==='finish')finish();
      else if(k==='return'){history=null;view(round.phase==='result'?'.bt-score h3':'#bt-shift');}
      else if(k==='next'&&round.phase==='result'&&round.bakes.length<3){
        breadSteam.guardRepeat(e);
        round.phase='plan';round.time=0;history=null;view('#bt-shift');
      }else if(k==='other'){
        nextOrder();
      }else if(k==='again'&&reporting()&&history===null&&(round.bakes.length===3||r.total===100)){
        game.rounds[game.order]={...empty(order),plan:settings(round.bakes.at(-1))};
        history=null;view('#bt-shift');
      }else if(k==='reset'){
        if(!round.bakes.length){game.rounds[game.order]=empty(order);view('#bt-shift');}
        else{one('.bt-confirm').hidden=false;one('[data-bt=cancel]').focus();}
      }else if(k==='cancel'){one('.bt-confirm').hidden=true;one('[data-bt=reset]').focus();}
      else if(k==='confirm'){game.rounds[game.order]=empty(order);history=null;view('select');}
    };
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pagehide',pause);
    state.moods.openLab=openLab;
    view();
    if(['?skats=lab','?skats=formulas'].includes(location.search)&&!state.moods.labSeen){
      state.moods.labSeen=true;
      openLab(location.search==='?skats=formulas');
    }
    return ()=>{
      state.moods.trioHistory=history;
      closeLab?.();
      clock.stop();window.removeEventListener('pagehide',pause);
      if(round.phase==='running')round.phase='paused';
      persist();document.removeEventListener('visibilitychange',visibility);
    };
  }
  return {mount,completed};
})();

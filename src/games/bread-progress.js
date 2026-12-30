// The bar describes this attempt. Only the six best whole-step counts are stored.
const breadProgress=(()=>{
  const names=['Ietilpība','Vienmērība','Kur palika piektais?','Pieci reizē','Plāts un grafiks','Trīs cepieni'];
  const list=(n,f)=>Array.from({length:n},(_,i)=>f(i));
  const steps=[list(5,i=>(i+1)+'. forma'),['Aprēķini','Salīdzini','Izlem'],
    ['Pazudušais','Viens grāds','Melis','Divi pazuduši'],['Pierādi','Vējš','Tvaiks','Sviras','Pārgriez'],
    list(3,i=>(i+1)+'. krāsns'),list(3,i=>(i+1)+'. cepiens')];
  const limits=steps.map(a=>a.length);
  const count=a=>a.filter(Boolean).length;
  const bits=n=>count(list(5,i=>n&(1<<i)));
  const label=(title,n,max)=>title+' '+n+' no '+max;
  const run=({clean,streak})=>3-streak<=5-clean?label('Pēc kārtas',Math.min(3,streak),3):label('Kopā',Math.min(5,clean),5);
  const deviation=(k,plot)=>'par cik grādiem tālākais '+k+(plot?(k==='A'?' aplis':' rombs'):' punkts')+' ir no 220 °C.';
  const press=title=>'Spied «'+title+'».';
  const ask=(text,target)=>({text,target});
  const go=(title,target)=>ask(press(title),target);
  const id=i=>(i<5?'A':'B')+(1+i%5);

  function pack(s){
    const placed=s.pieces.map(p=>p.x>=0),n=count(placed);
    const i=placed[s.index]?placed.indexOf(false):s.index;
    const next=s.same?ask('Noliec formas uz galda un saliec citādi.','[data-action=table]'):
      n===5?ask('Visas piecas ietilpst! '+press('Tālāk · Vienmērība'),'[data-start="2"]'):
      placed[s.index]?ask('Uz galda vēl ir '+(i+1)+'. forma. Izvēlies to un atrodi tai vietu.','#bread-table [data-piece="'+i+'"]'):
      ask('Novieto '+(i+1)+'. formu uz plāts. Ja neietilpst, pārkārto pārējās.','.pack-board');
    return {title:label('Uz plāts',n,5),value:n,active:i,mask:placed,...next};
  }
  function tiles(s,stats){
    const t=s.tiles,i=t.step,n=t.slots.filter(k=>k!==null).length;
    let value=i>=13?3:i>=12?2:i>=10?1:i===9&&t.solved?1:0;
    let detail='',fraction=0,next;
    if(s.solved||s.revealed||i===13){
      value=s.solved?3:value;next=go('Tālāk · Lēmums','[data-start="3"]');
    }else if(!s.guided){
      value=Number(!!s.checked.A&&!!s.checked.B);
      next=ask('Ievadi abas novirzes un izvēlies izkārtojumu.','.b-fields');
    }else if(i===0&&n<6){
      detail=label('Skaitļi',n,6);fraction=n/12;
      next=ask('Savāc visus sešus A1 skaitļus. Pieskaries katram.','.rack');
    }else if(i<10){
      detail=run(stats);
      if(!value)fraction=Math.min(.94,Math.max(stats.streak/3,stats.clean/5,(i+Number(t.solved))/10));
      next=t.solved?go(i===9?'Salīdzināt':i===4?'Izkārtojums B':'Tālāk uz '+id(i+1),'[data-cmd=next]'):
        ask('Izdali '+id(i)+' summu ar 6 un izvēlies atbildi.','.choice');
    }else if(i<12){
      detail=label('Izkārtojumi',i-10,2);fraction=(i-10)/2;
      next=ask('Izvēlies, '+deviation(i===10?'A':'B',s.options.plot),'.choice');
    }else next=ask('Kur novirze ir mazāka? Izvēlies A vai B.','.finish');
    return {title:steps[1][Math.min(2,value)],value,detail,fraction,...next};
  }
  const who=['Pipars','Poga','Magone','Ūsa','Rūdis'];
  const whose=['Pipara','Pogas','Magones','Ūsas','Rūda'];
  function mystery(m,c){
    const s=m.mystery,k=c.caseIndex,task=c.task;
    const title=m.thermometer?'Rausīšu termometrs':s.stage==='archive'?'Lietu arhīvs':
      k<0?'Arhīvs · '+c.caseName:label('Lieta',k+1,4);
    const mask=list(4,i=>!!(s.finished&(1<<i)));
    const extra=m.thermometer||k<0||s.stage==='archive';
    let detail='',fraction=0,next;
    const slider='.slider';
    if(m.thermometer)next=ask('Maini temperatūru un salīdzini sejiņas. Tad spied «Atpakaļ pie lietas».','[data-case=back]');
    else if(s.stage==='archive')next=ask('Izvēlies lietu, kuru izmeklēsi.','.file-list');
    else if(!s.num&&s.rdChart)next=s.stage==='won'?go('Nākamā lieta','[data-case=rd-next]'):
      ask('Izvēlies trūkstošo temperatūru zem grafika.','.rd-tiles');
    else if(s.stage==='won'){
      next=s.num===4&&s.finished===15&&!s.returnCase?go('Uz «Pieci reizē»','[data-action=toFive]'):
        go(s.returnCase?'Turpināt':s.finished===15&&(s.num===4||k<0)?'Nākamā lieta · Arhīvs':'Nākamā lieta','[data-case=next]');
    }else if(s.stage==='hunt'){
      const left=task.visible.filter(i=>!(s.found&(1<<i)));
      detail=label('Atzīmēti',bits(s.found),4);fraction=bits(s.found)/8;
      next=!left.length?go('Uz aprēķiniem','[data-case=continue]'):
        left.some(i=>task.temp[i]+s.shift===220)?ask('Pieskaries rausītim, kurš saka «Nevienu nost!».','.pan'):
        s.found===0?ask('Bīdi regulatoru, līdz kāds saka «Nevienu nost!».',slider):
        ask('Bīdi regulatoru, līdz to pašu saka '+(left.length>2?'cits rausītis':left.map(i=>who[i]).join(' vai '))+'.',slider);
    }else if(s.stage==='calc'){
      const i=task.visible.filter(i=>task.temp[i]!==220)[s.calc],d=220-task.temp[i];
      detail=label('Aprēķini',s.calc,2);fraction=.5+s.calc/6;
      next=ask('Atcel izmaiņu '+(d<0?'−':'+')+Math.abs(d)+' °C. Izvēlies pretējo skaitli.','.mc-answers');
    }else if(s.stage==='probe'){
      const left=task.visible.filter(i=>!(s.solved&(1<<i)));
      detail=label('Rausīši',bits(s.solved),4);fraction=bits(s.solved)/5;
      if(c.ready)next=left.length?ask('Izvēlies '+whose[left[0]]+' sākuma temperatūru.','.case-person:nth-child('+(task.visible.indexOf(left[0])+1)+') .pair-answers'):
        go('Pie durvīm','[data-case=door]');
      else next=ask(s.turn?'Izvēlies citu izmaiņu un spied «Pagriezt vēlreiz».':'Izvēlies izmaiņu ar regulatoru un spied «Pagriezt».',s.shift&&s.shift!==s.turn?'[data-case=probe]':slider);
    }else if(s.stage==='door'){
      fraction=.8;detail=label('Rausīši',4,4);
      next=ask('Izvēlies, cik grādu bija pirms pagrieziena.','.mc-answers');
    }else if(s.stage==='liar'){
      next=s.shift?ask('Pieskaries tam, kurš runā otrādi.','.suspects'):ask('Bīdi regulatoru un salīdzini teikumus.',slider);
    }else if(s.stage==='mirror'){
      fraction=.5;next=ask('Atrodi skaitli tieši zem atspulga un izvēlies to.','.real-choices');
    }else if(s.formula)next=ask('Aizpildi rūtiņas un spied «Pārbaudīt formulu».','.detect-eq');
    else if(task.second===null){
      fraction=.84;
      next=ask('Līdzsvaro dēli ar groziņu. Tad spied «'+(s.num?'Atlaid dēli!':'Pārbaudīt')+'».','.leveler');
    }else{
      if(s.basket-s.second===task.gap)fraction=.5;
      next=ask(breadSeason.pairStep(s,task,who),'.leveler');
    }
    return {title,detail,mask,value:count(mask),active:k,extra,fraction,...next};
  }
  function five(m,c){
    const g=m.rudisFive||m.five,step=g.step;
    let active=0,detail='',fraction=0,next;
    const advance=(name,cmd)=>go(name,'[data-five='+cmd+']');
    if(step==='rope'||step==='try'){
      const p=c.proof||{knots:0},n=c.evidence?2+Number(p.change===2)+Number(c.proven):bits(p.knots);
      detail=label('Pierādījumi',n,4);fraction=n/4;
      if(c.proven)next=go(m.rudisFive?'Izmēģināt ventilatoru':'Vēja burvestība','[data-rd=continue]');
      else if(c.evidence)next=ask((p.change===2?'Vai virve var ietilpt joslā?':'Kas notika ar virves garumu?')+' Izvēlies atbildi.','.rd-test');
      else if(p.route===2)next=ask('Ieraksti virves garumu un joslas platumu.','#rd-rule');
      else next=ask('Bīdi siltumu, līdz virves '+(p.knots&1?'labais gals ir pie 222°.':'kreisais gals ir pie 218°.'),'.rd-scale');
    }else if(step==='wind'){
      active=1;
      const w=c.wind,s=m.mystery,covered=m.rudisFive&&s.rdPlan&&s.rdChecked!==s.rdChoice;
      if(covered)next=ask('Aprēķini vēja ietekmi un pārbaudi aprēķinu.','.rd-towel');
      else{
        detail=label('Smaida',w.smiles,5);fraction=w.won?1:w.smiles/6;
        next=w.won?(m.rudisFive?go('Nākamais stāsts: Tvaika pūķis','[data-rd=continue]'):advance('Tvaika pūķis','showSteam')):
          ask(w.smiles===5?(g.wind.rustic?'Visi smaida! Pastiprini vēju, lai garoza būtu bieza.':'Visi smaida! Samazini vēju, lai garoziņa būtu plāna.'):
            g.wind.rustic?'Panāc piecus smaidus un biezu garozu.':'Iestati vēju un siltumu: pieci smaidi un plāna garoziņa.',m.rudisFive?'.rd-speeds':'.bw-knobs');
      }
    }else if(step==='steam'){
      active=2;
      const mode=g.steam.mode;
      fraction=c.steamWon?1:mode==='ready'?0:.5;
      next=c.steamWon?advance('Tālāk · Sviras','showLevers'):
        mode==='running'?(g.steam.time<g.steam.vent?
          ask('Līdz lūkas atvēršanai vari mainīt tās laiku.','[data-pin=vent]'):
          ask('Lūka vaļā. Vēro, kā brūnē garoziņa.','.bs-window')):
        mode==='paused'?advance('Turpināt','steamRun'):
        mode==='done'&&g.steam.failures>=2?ask('Mēģini vēlreiz vai spied «Parādīt risinājumu».','[data-five=steamSolve]'):
        g.steam.solution?advance('Sākt cepšanu','steamRun'):
        ask('Iestati tvaiku un lūku. Tad spied «'+(mode==='done'?'Cept vēlreiz':'Sākt cepšanu')+'».','.bs-tools');
    }else if(step==='lever'){
      active=3;
      fraction=g.lv.won?1:g.lv.i<0?0:.5;
      next=g.lv.won?advance('Vai var bez grādu maiņas?','zero'):
        g.lv.hints===5?advance('Cep!','bake'):
        breadLevers.available(g.lv)?ask('Mēģini vēlreiz vai spied «Parādīt risinājumu».','[data-five=lvsolve]'):
        g.lv.i<0?ask('Izvēlies vienu sviru: Mēness, Zvaigzne vai Atslēga.','.lv-keys'):
        ask('Iestati abus skaitļus un spied «Cep!».','.lv-dial');
    }else{
      active=4;
      const found=g.card.hidden.filter(i=>g.cut.has(i)).length;
      detail=label('Slēpēji',found,2);fraction=g.answered?1:(found+Number(step==='compare'))/4;
      next=g.answered?go('Uz «Plāts un grafiks»','[data-action=toTray]'):
        step==='turn'?advance('Pagriezt plāti par 180°','rotate'):
        step==='smiles'?advance('Pārgriez','offer'):
        step==='offer'?ask('Spied «Pārgriezt vienu» vai «Pasniegt».','.bf-actions'):
        step==='compare'?g.card.hidden.includes(g.selected)?ask('Kas mainījās visvairāk? Izvēlies atbildi.','.bf-quiz'):advance('Atpakaļ pie slēpēja','returnHidden'):
        found===2?advance('Pagriez plāti pusceļā','sliceTurn'):
        ask(g.cut.size?'Pieskaries citam klaipam un salīdzini tā galus.':'Pieskaries klaipam, ko pārgriezt.','.rg-tray');
    }
    return {title:steps[3][active]+' · '+(active+1)+' no 5',value:active+Number(fraction===1),fraction:fraction%1,detail,...next};
  }
  function oven(s,c){
    const o=s.oven,t=s.turn,n=t.question||0,p=c.tin;
    const mask=o.best.map(v=>v>0),active=o.slot;
    let detail='',fraction=0,next;
    if(o.score!=null){
      if(o.score===0&&!o.extra)next=go('Uzlabot','[data-action=improve]');
      else if(o.best.includes(null))next=go('Nākamā krāsns','[data-action=nextOven]');
      else if(o.best.includes(0)){
        const k=o.best.indexOf(0);
        next=go('Atkārtot '+(k+1)+'. krāsni','[data-repeat-oven="'+k+'"]');
      }else next=go('Uz «Trīs cepieni»','[data-action=toTrio]');
    }else if(!t.enabled){
      if(t.auto||t.clean+t.corrected===10){
        fraction=.5+n/8;detail=label('Atbildes',n,4);
        next=n<2?ask('Ieraksti, '+deviation(n?'B':'A',s.options.plot),'#turn-distance'):
          ask(n===2?'Kur siltums sadalās vienmērīgāk? Izvēlies atbildi.':'Izlem, ko darīt Jānim: griezt plāti vai nē.','.turn-ask .b-row');
      }else next=ask('Izpēti grafiku un aizpildi atbildes.','.b-fields');
    }else{
      detail=run(t);fraction=Math.min(.5,Math.max(t.streak/6,t.clean/10,(t.corrected+t.clean)/20));
      const name=p.id;
      if(p.step==='collect')next=ask('Savāc sešus '+name+' skaitļus '+(!p.moving?'bez pagrieziena.':p.h?'pēc pagrieziena.':'pirms pagrieziena.'),'.turn-sources');
      else if(p.step==='divide')next=ask('Izdali '+name+' summu ar 6 un izvēlies atbildi.','.choice');
      else if(p.step==='combine')next=ask('Saskaiti abus '+name+' vidējos un dali ar 2.','.choice');
      else if(p.step==='turn')next=go(p.h?'Atpakaļ uz sākumu':'Pagriezt plāti par 180°','[data-action=otherHalf]');
      else next=c.more?go('Tālāk uz '+c.more.series+(c.more.index+1),'[data-action=nextTin]'):
        go('Salīdzināt A un B','#klaips-lab [data-action=turnView]');
    }
    return {title:o.extra?'Papildu krāsns':label('Krāsns',active+1,3),active,mask,value:count(mask),extra:o.extra,detail,fraction,...next};
  }
  function bakes(m){
    const game=m.trio,round=game.rounds[game.order],n=round.bakes.length;
    const mode=round.phase,view=m.trioPage;
    const index=view?.past??(mode==='result'?n-1:n);
    const value=view?.perfect?3:n;
    const sheet=view?.sheet;
    const next=sheet?(sheet.done?go(sheet.press,'.bp-end .bf-primary:not([hidden])'):
        ask(sheet.what+' un spied «Pārbaudīt».','[data-bp=check]')):
      view?.lab?ask('Maini slīdņus un vēro sejiņas. Tad spied «'+(view.lab.leave??'Pārnest uz krāsni')+'».',view.lab.leave?'[data-bl=leave]':'[data-bl=apply]'):
      view?.past!=null?go(mode==='plan'?'Atpakaļ pie plāna':'Atpakaļ pie rezultāta','[data-bt=return]'):
      mode==='plan'?ask('Iestati krāsni un spied «Sākt '+(n+1)+'. cepienu».','[data-bt=bake]'):
      mode==='running'&&round.time<round.plan.steam?ask('Velc tvaika vai lūkas atzīmi, kamēr tā vēl nav aizslēgta.','[data-pin=steam]'):
      mode==='running'&&round.time<round.plan.vent?ask('Noslauki stiklu. Ja vajag, pārbīdi lūkas atzīmi.','[data-pin=vent]'):
      mode==='running'?ask('Lūka atvērta. Vēro garoziņu vai spied «Līdz beigām».','[data-bt=finish]'):
      mode==='paused'?go('Turpināt','[data-bt=pause]'):
      view?.latestPerfect||n===3?ask((view.perfect?'Pasūtījums izpildīts! ':'Trīs cepieni pabeigti! ')+press(view.forward),
        '.bt .bf-primary:is([data-bt=other],[data-action=games])'):
      go('Gatavot '+(n+1)+'. cepienu','[data-bt=next]');
    return {title:label('Cepiens',index+1,3),value,fraction:['paused','running'].includes(mode)?.5:0,...next};
  }
  // Compute a description from data alone. No DOM, storage, clock or game mutations.
  function describe(s,c={}){
    const m=s.moods,part=s.level<3?s.level-1:m.mode+2;
    const current=[()=>pack(s),()=>tiles(s,c.stats),()=>mystery(m,c),()=>five(m,c),()=>oven(s,c),()=>bakes(m)][part]();
    return {part,active:current.value,detail:'',fraction:0,...current};
  }
  function facts(s){
    if(s.level===2)return {stats:breadTiles.progress(s.tiles.rows)};
    const m=s.moods;
    if(!m)return {};
    const a=m.mystery;
    if(m.mode===0){
      const task=a.num?breadSeason.cases()[a.num]:breadSeason.firstCase(a);
      return {task,caseName:breadSeason.caseName(task),caseIndex:breadSeason.path.indexOf(a.num),ready:breadSeason.discriminates(task,a.turn)};
    }
    if(m.mode===2)return {tin:breadTurn.phase(s),more:breadTurn.next(s)};
    if(m.mode!==1)return {};
    const g=m.rudisFive||m.five;
    if(g.step==='wind')return {wind:breadWind.evaluate(g.wind)};
    if(g.step==='steam')return {steamWon:breadSteam.won(g.steam)};
    if(g.step!=='rope')return {};
    const p=m.rudisFive?{knots:a.rdKnots,route:a.rdRoute,length:a.rdSpan,band:a.rdBand,change:a.rdChange,enough:a.rdEnough}:g.savedProof;
    const base=g.card.start.tins.map(t=>t.before.avg),size=Math.max(...base)-Math.min(...base);
    return {proof:p,evidence:p.knots===3||p.length===size&&p.band===4,proven:breadRudis.proven(p,size)};
  }
  const key='klaips.progress.v1';
  const empty=()=>limits.map(()=>0);
  function read(area){
    try{
      const data=JSON.parse(window[area].getItem(key));
      if(Array.isArray(data)&&data.length===6&&data.every((n,i)=>Number.isInteger(n)&&n>=0&&n<=limits[i]))return data;
    }catch{}
    return empty();
  }
  let best=empty(),last='',latest,focused,timeout;
  const merge=a=>{best=best.map((n,i)=>Math.max(n,a[i]))};
  function save(device=breadTools.deviceOn()){
    // The existing device opt-in is the authority, even after another tab deletes it.
    if(device)merge(read('localStorage'));
    for(const area of device?['localStorage','sessionStorage']:['sessionStorage']){
      try{window[area].setItem(key,JSON.stringify(best))}catch{}
    }
  }
  function forget(){
    try{localStorage.removeItem(key)}catch{}
  }
  function clear(){
    best=empty();latest=null;last='';forget();
    try{sessionStorage.removeItem(key)}catch{}
  }
  function load(lights){
    best=read('sessionStorage');
    if(breadTools.deviceOn())merge(read('localStorage'));
    merge(lights.map((on,i)=>on?limits[i]:0));
    if(best.some(Boolean))save();
  }
  const header='<button type="button" class="pg-bar" aria-haspopup="dialog" aria-controls="pg-panel"></button>'+
    '<div class="bd-strip"><button type="button" class="pg-now"><b>Tagad</b><span></span><u>Kur?</u></button></div>';
  function bars(part,n,current,mask,fraction=0){
    return '<span class="pg-bars" aria-hidden="true">'+list(limits[part],i=>{
      const done=mask?mask[i]:i<n;
      const active=!done&&i===current;
      return '<i class="'+(done?'pg-full':active?'pg-here':'')+'">'+
        (active?'<meter min="0" max="1" value="'+Math.max(.09,fraction)+'"></meter>':'')+'</i>';
    }).join('')+'</span>';
  }
  function update(host,s,lights){
    const button=host.querySelector('.pg-bar');
    if(!s||!button){last='';latest=null;return}
    const d=describe(s,facts(s));
    const {part,title,detail,extra,value,active,mask,fraction,text,target}=d;
    const high=lights.map((on,i)=>on?limits[i]:i===part&&!extra?Math.min(value,limits[i]-1):0);
    if(!last||high.some((v,i)=>v>best[i])){merge(high);save()}
    latest={d,lights,ovens:s.oven?.best};
    const all=count(lights);
    const aria=title+(detail?', '+detail:'')+'. Pabeigtas '+all+' no 6 daļām. '+breadGrains.spoken()+'. Atvērt progresu.';
    const html='<span class="pg-line"><b>'+title+'</b><span>'+detail+'</span><em class="pg-gold" aria-hidden="true">'+breadGrains.badge()+'</em><b>Daļas '+all+' no 6</b></span>'+
      bars(part,value,extra?-1:active,mask,fraction);
    const fill=[fraction,active,mask,value].join(':');
    if(button.getAttribute('aria-label')!==aria||button.dataset.fill!==fill){
      button.setAttribute('aria-label',aria);button.dataset.fill=fill;button.innerHTML=html;
    }
    const now=host.querySelector('.pg-now');
    if(now.querySelector('span').textContent!==text){
      now.querySelector('span').textContent=text;
      now.classList.toggle('pg-long',text.length>58);
    }
    now.lastElementChild.hidden=!target;now.disabled=!target;
    if(text!==last){
      unmark();last=text;
      const region=document.getElementById('pg-live');
      if(region.textContent!==text)region.textContent=text;
    }
  }
  function unmark(){
    clearTimeout(timeout);focused?.classList.remove('pg-focus');focused=null;
  }
  function locate(host){
    unmark();
    const target=latest?.d.target;
    if(!target)return;
    const el=[...host.querySelectorAll(target)].find(e=>e.getClientRects().length&&!e.disabled);
    if(!el)return;
    el.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    focused=el;el.classList.add('pg-focus');timeout=setTimeout(unmark,2500);
  }
  function panelHTML({d,lights,ovens}){
    const p=d.part,all=count(lights);
    const rows=steps[p].map((name,i)=>{
      const done=i<best[p],active=!d.extra&&i===d.active;
      const complete=p===4&&!lights[p]&&ovens?.some(n=>n>0)?ovens[i]>0:done;
      const state=complete?'Pabeigts':p===4&&ovens?.[i]===0?'Atkārto, lai iegūtu zvaigzni':active?'Tagad':'Vēl priekšā';
      return '<li'+(active?' class="pg-current" aria-current="step"':'')+'><i aria-hidden="true">'+(complete?'✓':active?'●':i+1)+'</i>'+
        '<span>'+(p===2&&!complete&&!active?'?':name)+'</span><b>'+state+'</b></li>';
    }).join('');
    const parts=names.map((name,i)=>{
      const mark=lights[i]?breadTools.label(i):'';
      const status=lights[i]?'Pabeigts'+(mark?' '+mark:''):p===i?'Tagad':best[i]?'Iesākts':'Vēl nav sākts';
      return '<li><div class="pg-icon" aria-hidden="true">'+breadTools.icon(i)+'</div><div><b>'+name+'</b>'+
        bars(i,best[i])+'<span>'+status+'</span><span class="gr-count">Graudi · '+breadGrains.count(i)+'</span></div><b>'+best[i]+' no '+limits[i]+'</b></li>';
    }).join('');
    return '<header><h2 id="pg-title">Tavs progress</h2><button type="button">Aizvērt</button></header>'+
      '<h3>'+names[p]+'<small>'+best[p]+' no '+limits[p]+'</small></h3><ol>'+rows+'</ol>'+
      '<h3>Visa spēle<small>'+all+' no 6 daļām</small></h3><ul>'+parts+'</ul>';
  }
  function connect(host,back){
    const panel=document.createElement('dialog');
    panel.id='pg-panel';panel.setAttribute('aria-labelledby','pg-title');
    host.after(panel);
    panel.insertAdjacentHTML('afterend','<div id="pg-live" role="status" aria-atomic="true" class="game-reader-title"></div>');
    panel.oncancel=e=>{e.preventDefault();back()};
    panel.onclick=e=>{
      const r=panel.getBoundingClientRect();
      if(e.target.closest('button')||e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)back();
    };
    return {
      show(){
        if(!latest)return;
        panel.innerHTML=panelHTML(latest);panel.showModal();panel.scrollTop=0;
        panel.querySelector('button').focus({preventScroll:true});
      },
      hide(){
        unmark();
        if(panel.open){
          panel.close();panel.replaceChildren();
          host.querySelector('.pg-bar')?.focus({preventScroll:true});
        }
      }
    };
  }
  return {describe,header,load,save,forget,clear,connect,update,locate};
})();

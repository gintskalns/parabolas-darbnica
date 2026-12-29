// The oven series survives reloads in this tab, independently of the workshop.
const breadGame = (() => {
  const {escape,button,toggle,art,loaf,pos,tray,graph,plan,shown,fmt}=breadViews;
  const {help,detail,panel,verdict}=breadLessons;
  const host=document.getElementById('bread-game'), entry=document.getElementById('open-games');
  const menu=document.getElementById('exercise-menu'), menuHelp=document.getElementById('exercise-menu-help');
  const dialog=document.getElementById('bread-dialog');
  // Keep the live region mounted while the selected tray or feedback changes.
  const live=document.getElementById('bread-live');
  const progressPanel=breadProgress.connect(host,()=>history.back());
  const levels=['Spēles','Ietilpība','Vienmērība','Lēmums'];
  const desk=breadDesk.connect(()=>s.level+'. līmenis · '+routes[view()]+' · '+host.querySelector('.pg-line b').textContent,()=>s);
  const stages=[], reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let stopExperiment, s, previous, cursor, drag, pending, lastLevel=1;
  function fresh(level,old,retry=false) {
    const history=old?.history || [], round=old?old.round+Number(!retry):0;
    const map=level===1?null:retry?old.map:breadMath.nextMap(history);
    const options=old?.options || {numbers:true,color:true,steps:false,plot:true,band:true,animate:true,
      mainGrid:true,mainFine:false,ownGrid:true,ownFine:false,exampleGrid:true,exampleFine:false};
    return {
      helped:new Set(),known:retry&&level>1?new Set([...old.known,...(old.tiles||old.turn).rows.filter(r=>r.auto||r.done).map(r=>r.label)]):new Set(),
      oven:level===3?{slot:0,card:0,best:[null,null,null]}:null,
      level,round,history,map,options,result:map && breadMath.compare(map,level),
      guided:level===2 && (old?.guided??true),tiles:level===2?breadTiles.fresh(old):null,
      moods:level===3?breadMoods.fresh(old?.moods,!!old && !retry):null,
      turn:level===3?breadTurn.fresh(old?.turn,old?.round):null,
      ...breadMath.board(round),index:level===1?4:0,
      first:old?.first,found:old?.found || new Set(),series:'A',active:'A',half:0,tab:'tray',example:0,
      pred:{A:Array(5).fill(''),B:Array(5).fill('')},notes:'',answer:{A:'',B:'',best:'',plan:''},
      open:new Set(),bounds:{},checked:{},message:'',invalid:'',attempts:retry?old.attempts:0,
      assisted:retry && old.assisted,seen:retry && old.seen,solved:false,revealed:false,
      achievement:retry?old.achievement:'',wins:old?.wins || 0
    };
  }
  function status(g) {
    return g.achievement || (g.seen?'Risinājums apskatīts':g.assisted?'Izmantots mājiens':'Iesākts');
  }
  function progress(g) {
    if (!g) return 'Vēl nav sākts';
    return status(g)+' · '+(g.level===1?g.found.size===2?'Abi izkārtojumi atrasti!':g.found.size?'Atrasts 1 no 2 izkārtojumiem':'Atrodi pirmo izkārtojumu':'Uzvaras '+g.wins);
  }
  function action(name,label,attr='') {
    return button(label,`data-action="${name}" ${attr}`);
  }
  function catalogue() {
    // Migrate only real, validated level-3 drafts. Never infer the first two levels.
    let third=stages[3];
    if(!third&&hasProgress()){
      const candidate=resumeTray();
      const m=candidate.moods;
      const parts=breadBakery.update(candidate,true);
      if(candidate.restored||m.mystery.lastPart>=0||m.mystery.resumed||m.five.resumed||
          m.trio.resumed||parts.slice(2).some(Boolean)){
        third=stages[3]=candidate;
        if(m.mystery.lastPart<0)m.mode=candidate.restored?2:m.five.resumed?1:m.trio.resumed?3:0;
      }
    }
    const started=[false,!!stages[1],!!stages[2],!!third];
    return `<div class="sakums">
      ${breadBakery.house(levels,started)}
      <section class="gr-card" aria-label="Zelta vārpas"></section>
      <div class="mz-foot">
        ${breadTools.settings()}
        ${action('restartGame','Sākt spēli no jauna')}
        <details><summary>Par spēli</summary>
        <p><strong>Jāni, kur liksi piekto klaipu?</strong> Maiznīcā «Raganas Florence» uz plāts jau ir četras baltmaizes formas. Piektā vēl stāv uz galda. Palīdzi Jānim izcept visus piecus klaipus vienā cepienā.</p>
        <p class="b-sub">Ģeometrija · matricas · vidējā vērtība<br>1. un 2. līmenis aizņem 2–5 minūtes. 3. līmenī ir četras daļas, un vari apstāties pēc katras.</p>
        <p class="b-sub">Progress paliek, kamēr šī cilne ir atvērta. 1. un 2. līmenis pēc pārlādes sākas no jauna. Spēle neveido ierakstus mācību žurnālā.</p>
        </details>
      </div></div>`;
  }
  window.addEventListener('resize',()=>breadBakery.fit(host));
  window.addEventListener('storage',e=>{if(!host.hidden)breadGrains.changed(e)});
  function options() {
    return panel(s,'visual','Vizuālā palīdzība',`<div class="b-controls">
      ${s.guided?'':toggle(s,'numbers','Rādīt formu numurus')}
      ${s.level>1?toggle(s,'color','Rādīt temperatūru krāsu karti')+
      toggle(s,'steps','Rādīt aprēķina starpsoļus')+toggle(s,'plot','Rādīt temperatūras grafiku')+
      toggle(s,'band','Rādīt pieļaujamo temperatūras joslu',!s.options.plot):''}
      ${s.level===3?toggle(s,'animate','Rādīt plāts pagrieziena animāciju')+'<small>Ja kustība ir izslēgta ierīcē vai izvēlnē, plāts maina vietu uzreiz.</small>':''}
    </div>`);
  }
  function feedback() {
    return `<p id="bread-feedback" role="status" aria-atomic="true" class="${s.invalid?'b-error':s.message?'b-good':''}">${s.message}</p>`;
  }
  function packing() {
    const n=s.pieces.filter(p=>p.x>=0).length, selected=s.pieces[s.index];
    const complete=n===5, again=s.found.size===1&&!complete;
    const table=s.pieces.map((p,i)=>p.x<0?button(`<svg viewBox="0 0 ${p.v?'200 300':'300 200'}" aria-hidden="true">${loaf({...p,x:0},i,i===s.index,s)}</svg>`,
      `data-piece="${i}" data-orientation="${p.v?'upright':'flat'}" aria-label="Forma ${i+1} uz galda, ${p.v?'vertikāli':'horizontāli'}"`,i===s.index):'').join('');
    const prompt=s.same?'':complete?'<strong>Visi pieci klaipi ietilpst!</strong> 30 rūtiņas ÷ 6 = 5 formas':
      again?'Saliec piecus klaipus citādi nekā pirmajā reizē.':'';
    const next=button('Tālāk · Vienmērība','data-start="2"');
    return `<div class="b-pack" data-count="${n}">
      <div class="pack-goal"${s.same?' hidden':''}>${prompt}${again?'<div class="pack-first" aria-label="Pirmais izkārtojums">'+tray(s,s.first,false)+'</div>':''}</div>
      <div class="pack-board">${tray(s)}</div>
      <div class="pack-tools">
        <p id="bread-feedback" role="status" class="${s.invalid?'b-error':''}">${s.invalid||s.same?s.message:''}</p>
        ${complete&&!s.same?`<div class="pack-next">${next}${s.found.size<2?action('bonus','Atrodi otru izkārtojumu')+'<small>2. līmenī redzēsi abus</small>':''}</div>`:
        `<div class="pack-shelf"><div id="bread-table"${s.same?' hidden':''}><strong>Uz galda</strong><div class="b-row">${table||'Visas formas ir uz plāts.'}</div></div>
        <div class="pack-buttons">${action('turn','↻ Pagriezt')}${action('undo','↶ Atsaukt',s.undo.length?'':'disabled')}${action('table','Uz galda',selected.x<0?'disabled':'')}</div></div>
        ${s.revealed?next:''}`}
      </div>
      <div class="pack-notes">
        <p class="b-sub">Plāts 48 × 40 cm · rūtiņa 8 × 8 cm. Forma ir 20 × 12 cm. Apkārt tai ir 2 cm brīva josla. Joslu malas drīkst saskarties.</p>
        ${panel(s,'keys','Kā spēlēt ar tastatūru?', '<p>Ar Tab atrodi formu. Ar Enter izvēlies. Bultas maina vietas kontūru, Enter novieto un Esc atceļ. R pagriež, Delete noliek uz galda.</p>')}
      </div></div>`;
  }
  function numberInput(key) {
    const id=key==='A'?'bread-da':'bread-db';
    return `<label class="b-field ${s.active===key?'b-target':''}" data-field="${key}">
      D(${key}) (°C) <span>${s.checked[key]?'✓ Pareizi':''}</span>
      <input id="${id}" data-answer="${key}" type="text" inputmode="decimal" autocomplete="off" maxlength="24"
        value="${escape(s.answer[key])}" aria-invalid="${s.invalid===key}" aria-describedby="bread-feedback"></label>`;
  }
  function choice(key,title,keys) {
    return `<fieldset data-field="${key}"><legend>${title} <span>${s.checked[key]?'✓ Pareizi':''}</span></legend>
      <div class="b-row">${keys.map(k=>button(k==='equal'?'Vienādi':plan(s,k),`data-choice="${key}" value="${k}" aria-invalid="${s.invalid===key}"`,s.answer[key]===k)).join('')}</div></fieldset>`;
  }
  function targetLabel() {
    if (s.level===3) {
      const id=s.series+(s.index+1);
      if(shown(s))return '<strong>'+id+' · '+fmt(s.result[s.series].forms[s.index].mean)+' °C</strong>';
      if (s.series==='B') return '<strong>'+id+' · Visu cepšanas laiku</strong> · Vidējo aprēķini vienreiz no sešiem izceltajiem mērījumiem.';
      const location=breadViews.ovenPosition(s,s.half);
      return '<strong>'+id+' · '+(s.half?'Pēc pagrieziena':'Pirms pagrieziena')+'</strong> · '+
        (s.half?'Tā pati forma tagad ir '+location+'.':'Forma ir '+location+'. Apskati mērījumus un izvēlies «Pēc pagrieziena».');
    }
    const other=s.series!==s.active;
    return `<strong>${other?'Salīdzinājums':'Tavs uzdevums'} · ${s.series}${s.index+1}</strong> · jāatrod D(${s.active})`;
  }
  // The clock is an example of two equal durations. Only A changes position.
  function bakingTime() {
    const moving=s.series==='A', id=s.series+(s.index+1);
    const result=h=>turnGuided()?breadTurn.timeResult(s,h):'';
    const intro='<div class="b-clock-copy"><strong>Cepšanas piemērs · 20 minūtes</strong><span>'+
      (moving?'Pēc 10 minūtēm Jānis pagriež plāti par 180°. Izseko formai '+id+' abās vietās.':
        'Jānis plāti nepagriež. Šajā piemērā temperatūra katrā krāsns vietā visu laiku ir nemainīga.')+'</span></div>';
    if (!moving) return '<div class="b-clock">'+intro+
      '<div class="b-still">'+breadViews.timeTray(s,0)+'<div><b>0–20 min · Bez pagrieziena</b><span>'+id+' visu laiku paliek '+breadViews.ovenPosition(s,0)+'.</span>'+result(0)+'</div></div></div>';
    const step=h=>button(breadViews.timeTray(s,h)+'<span><b>'+(h?'10–20 min':'0–10 min')+
      '</b>'+(h?'Pēc pagrieziena':'Pirms pagrieziena')+result(h)+'</span>','data-half="'+h+'" aria-controls="bread-tray"',s.half===h);
    return '<div class="b-clock">'+intro+'<div class="b-moments" role="group" aria-label="Divas vienādi ilgas cepšanas daļas">'+
      step(0)+'<span aria-hidden="true">↻</span>'+step(1)+'</div></div>';
  }
  // Only the worksheet is stored here. The other games own their own saves.
  const ovenKey='klaips.ovens.v1', route=[0,2,4];
  function selectCard(g,i){
    g.map=breadMath.maps[i];g.result=breadMath.compare(g.map,3);
  }
  function saveTray(){
    if(!s?.oven||tasting())return;
    const {oven,round,series,half,index,solved,seen,revealed,assisted,achievement,wins,known,helped,answer,checked,attempts,turn}=s;
    const numeric=n=>/^[0-9., +−-]{0,20}$/.test(n)?n:'';
    try{sessionStorage.setItem(ovenKey,JSON.stringify({
      oven,round,series,half,index,solved,seen,revealed,assisted,achievement,wins,known:[...known],helped:[...helped],
      answer:{...answer,A:numeric(answer.A),B:numeric(answer.B)},checked,attempts,
      pred:{A:s.pred.A.map(numeric),B:s.pred.B.map(numeric)},turn:{...turn,history:turn.history.slice(0,12),distance:'',error:''}
    }))}catch{} // In private mode the in-memory game still works.
  }
  function resumeTray(){
    const g=readTray();
    // Load the validated order records before collecting past awards silently.
    breadTrio.completed(g.moods);
    breadGrains.collect(g);
    return g;
  }
  function readTray(){
    const g=fresh(3);
    if(g.moods.mystery.rdBake&&g.moods.mystery.lastPart===1)breadRudis.navigate(g.moods,'rd-transfer');
    try{
      const data=JSON.parse(sessionStorage.getItem(ovenKey));
      if(!data)return g;
      const {oven:o,turn:t}=data;
      // Never interpolate arbitrary stored markup or restore executable state.
      if(/[<>&']|\\"/.test(JSON.stringify(data))||!Number.isInteger(o.card)||!breadMath.maps[o.card]||
         ![0,1,2].includes(o.slot)||o.best.length!==3||!o.best.every(x=>x===null||[0,1,2,3].includes(x))||
         !['A','B'].includes(data.series)||![0,1].includes(data.half)||![0,1,2,3,4].includes(data.index)||
         ![t.A,t.B].every(a=>a.length===5&&a.every(x=>x.parts.every(p=>p.slots.length===6)))||
         o.cards!=null&&(!Array.isArray(o.cards)||o.cards.length!==3||!o.cards.every(i=>Number.isInteger(i)&&breadMath.maps[i]))||
         !Array.isArray(t.rows)||!Array.isArray(t.history))return g;
      selectCard(g,o.card);
      for(const k of ['oven','turn','round','series','half','index','solved','seen','revealed','assisted','achievement','wins','answer','checked','attempts'])g[k]=data[k];
      for(const key of ['A','B'])if(data.pred?.[key]?.length===5)g.pred[key]=data.pred[key].map(n=>typeof n==='string'?n:'');
      g.known=new Set(data.known);g.helped=new Set(data.helped);g.restored=true;
      if(g.revealed)g.open.add('solution');
      if(!t.enabled)g.tab='plot';
      return g;
    }catch{return fresh(3)}
  }
  function beginOven(mode){
    const old=s,o=old.oven,retry=mode==='retry',advance=mode==='next';
    const repeat=Number.isInteger(mode);
    const slot=repeat?mode:advance?o.best.indexOf(null):o.slot;
    const source=repeat?(o.cards?.[slot]??route[slot]):o.card;
    const best=breadMath.compare(breadMath.maps[source],3).best;
    const cards=breadMath.maps.map((m,i)=>i).filter(i=>breadMath.compare(breadMath.maps[i],3).best===best);
    const card=retry?o.card:advance?route[slot]:(repeat||mode==='improve')?cards[(cards.indexOf(source)+1)%cards.length]:(o.card+1)%breadMath.maps.length;
    s=stages[3]=fresh(3,old,retry);
    s.moods=old.moods;
    s.oven={slot,card,best:o.best,cards:o.cards,extra:mode==='extra'||(!advance&&!repeat&&o.extra),mistake:retry&&o.mistake};
    selectCard(s,card);
    s.turn.enabled=true;
    if(!retry){s.turn.streak=old.turn.streak;s.series='B';}
    render('#bread-title',true);
  }
  function gradeOven(){
    const o=s.oven;
    if(!o||o.score!=null)return;
    o.score=s.seen?0:s.assisted?1:o.mistake||s.turn.errors?2:3;
    if(!o.extra){
      o.best[o.slot]=Math.max(o.best[o.slot]??0,o.score);
      (o.cards??=route.slice())[o.slot]=o.card;
    }
    if(!o.score)s.turn.streak=0;
  }
  function ovenPath(){
    const o=s.oven,step=o.score!=null?3:s.turn.question>=3?2:compared()?1:0;
    return '<div class="ov-path"><strong>'+(o.extra?'Papildu krāsns · Karte '+(o.card+1):'Krāsns '+(o.slot+1)+' no 3')+'</strong>'+
      ['Aprēķini','Salīdzini','Izlem'].map((x,i)=>'<span '+(step===i?'aria-current="step"':'')+'>'+(i<step?'✓':i+1)+' '+x+'</span>').join('')+'</div>';
  }
  function ovenResult(){
    const {slot,extra,score,best}=s.oven,{A,B}=s.result;
    if(score==null)return '';
    const done=best.every(n=>n!=null);
    const text=A.D===B.D?'Abi plāni ir vienlīdz labi, tāpēc Jānis plāti negriež.':
      A.D<B.D?'Griezt ir vērts! Lielākā novirze sarūk no '+B.D+' °C uz '+A.D+' °C.':
      'Negriezt! Griežot novirze pieaugtu no '+B.D+' °C uz '+A.D+' °C.';
    const next=done?action('toTrio','Uz «Trīs cepieni» →','data-primary'):action('nextOven','Nākamā krāsns →','data-primary');
    return '<section class="ov-result" tabindex="-1" aria-label="Krāsns rezultāts">'+ovenPath()+
      '<h2>'+(extra?'Papildu krāsns':(slot+1)+'. krāsns')+' atrisināta! '+breadTurn.stars(score)+'</h2>'+
      '<small>'+breadTurn.reason(score)+(!extra&&best[slot]>score?' Labākais rezultāts '+breadTurn.stars(best[slot]):'')+'</small><p>'+text+'</p>'+
      (done?(breadBakery.update(s)[4]?'<b>Visas trīs krāsnis atrisinātas!</b> Plāti ir vērts griezt tikai tad, ja tas samazina lielāko novirzi.':
        '<b>Katrā krāsnī iegūsti vismaz vienu zvaigzni.</b>')+
        '<div class="ov-total">'+best.map((n,i)=>'<span>'+(i+1)+'. '+breadTurn.stars(n)+
          (n===0?button('Atkārtot '+(i+1)+'. krāsni','data-repeat-oven="'+i+'"'):'')+'</span>').join('')+'</div>':'')+
      '<div class="b-row">'+next+(done?action('extraOven','Vēl viena krāsns'):action('games','Pietiek šodienai'))+
      (score<3?action('improve','Uzlabot'):'')+'</div></section>';
  }
  function centerResult(){
    const box=host.querySelector('.ov-result');
    if(box){box.focus({preventScroll:true});box.scrollIntoView({block:'center',behavior:'instant'})}
  }
  function ovenMiss(){if(s.oven){s.oven.mistake=true;s.turn.streak=0}}
  function turnGuided(){
    return s?.level===3 && s.moods.mode===2 && s.turn.enabled;
  }
  // Keep the four earned results separate from predictions and the unrevealed worksheet.
  const compared=()=>s?.level===3&&(s.turn.auto||s.turn.clean+s.turn.corrected===10);
  const graphKeys=['A','B','best','plan'];
  function decision(){
    const t=s.turn,n=t.question||0,key=graphKeys[n],r=s.result;
    const prompts=s.options.plot?['Par cik grādiem tālākais A aplis ir no 220 °C līnijas?',
      'Par cik grādiem tālākais B rombs ir no 220 °C līnijas?',
      'Kur siltums sadalās vienmērīgāk?','Ko darīt Jānim?']:['Cik grādu no 220 °C atšķiras tālākā A vērtība?','Cik grādu no 220 °C atšķiras tālākā B vērtība?','Kur siltums sadalās vienmērīgāk?','Ko darīt Jānim?'];
    const labels=['○ A · '+fmt(r.A.D)+' °C','◇ B · '+fmt(r.B.D)+' °C',
      r.best==='equal'?'Vienādi':'Vienmērīgāk · '+r.best,plan(s,r.plan)];
    const prompt=key?prompts[n]:'Pareizi! D(A) = '+fmt(r.A.D)+' °C · D(B) = '+fmt(r.B.D)+' °C.';
    const input=n<2?'<label data-field="'+key+'"><input id="turn-distance" aria-labelledby="bread-selection" inputmode="decimal" maxlength="12" value="'+
      escape(t.distance||'')+'" aria-invalid="'+!!t.error+'"> °C</label>'+action('judge','Pārbaudīt'):
      !key?'':(n===2?['A','B','equal']:['A','B']).map(k=>action('judge',k==='equal'?'Vienādi':plan(s,k),'value="'+k+'"')).join('');
    const forecast=['A','B'].map(k=>'<div class="b-row">'+k+' · '+s.pred[k].map((v,i)=>button(escape(v)||'–','data-pick="'+k+i+'p" aria-label="'+k+(i+1)+' · mana prognoze"')).join('')+'</div>').join('');
    return '<section class="turn-decision"><div class="turn-data" data-plot="'+s.options.plot+'">'+graph(s)+'</div><div class="turn-ask">'+
      '<div class="turn-known">'+labels.slice(0,n).map(x=>'<b>✓ '+x+'</b>').join('')+'</div>'+
      '<strong tabindex="-1" id="bread-selection">'+prompt+'</strong><div class="b-row">'+input+'</div>'+
      '<p id="bread-feedback" role="status" class="'+(t.error?'b-error':'b-good')+'">'+(t.error||(key?'':'Pareizi! '+status(s)+'.'))+'</p></div></section>'+
      '<details data-detail="mywork" '+(s.open.has('mywork')?'open':'')+'><summary>Mani aprēķini</summary>'+forecast+
      '<label>'+s.series+(s.index+1)+' · Mans vidējais (°C)<input id="bread-mean" value="'+escape(s.pred[s.series][s.index])+'" maxlength="24"></label>'+
      '<p id="bread-mean-error"></p><label>Vieta starpaprēķinam<textarea id="bread-notes" maxlength="2000">'+escape(s.notes)+'</textarea></label></details>';
  }
  function judge(value){
    const t=s.turn,n=t.question||0,key=graphKeys[n],r=s.result;
    if(!key || !compared())return;
    const raw=n<2?host.querySelector('#turn-distance').value.replace(/\s*°\s*C?\s*$/i,''):value;
    const correct=n<2?breadMath.number(raw)===r[key].D:raw===r[key];
    t.error='';
    if(n<2&&breadMath.number(raw)===null)t.error='Vispirms ieraksti skaitli.';
    else if(!correct){
      ovenMiss();s.attempts++;
      t.error=n<2&&!s.options.plot?'Salīdzini lielāko un mazāko temperatūru ar 220 °C. Ņem lielāko attālumu.':n<2?'Saskaiti grādus no 220 °C līnijas līdz augstākajam un zemākajam '+(n?'rombam':'aplim')+'. Ņem lielāko.':
        n===3&&r.best==='equal'?'Abi ir vienlīdz labi. Kurā plānā Jānim ir mazāk darba?':'Salīdzini abus attālumus. Mazāks attālums nozīmē vienmērīgāku siltumu.';
    }else{
      s.answer[key]=raw;s.checked[key]=true;
      t.question=n+1;t.distance='';
      if(n===3){s.attempts++;win()}
    }
    render('#bread-selection');
    if(s.solved){centerResult();return}
    const target=host.querySelector('#turn-distance,.turn-ask button');
    if(target){target.focus({preventScroll:true});if(t.error&&n<2)target.select()}
    host.querySelector('.turn-decision').scrollIntoView({block:'nearest',behavior:'instant'});
  }
  function turnView(){
    const guided=turnGuided();
    const toggle=action('turnView',guided?(s.options.plot?'Grafiks un atbildes →':'Uz atbildēm →'):'← Rēķināt rūtiņās');
    if(!guided&&compared())return '<div class="turn-back">'+toggle+'</div>'+decision()+breadTurn.summary(s);
    if(!guided)return '<div class="turn-back">'+toggle+'</div>'+breadTurn.summary(s)+temperature();
    const plans=['A','B'].map(k=>button(plan(s,k),'data-series="'+k+'"',s.series===k)).join('');
    return '<div class="turn-head b-row b-between"><div class="b-row">'+plans+'</div>'+toggle+'</div>'+
      bakingTime()+breadTurn.view(s);
  }
  function temperature() {
    const turn=s.level===3, key=s.series, index=s.index, half=s.half;
    const review=turn&&shown(s);
    const prediction=s.pred[key][index];
    const task=`<div class="lesson-prompt b-task" id="bread-task">
      <strong id="bread-goal">Tavs uzdevums · ${turn?'A ar pagriezienu · ':''}D(${s.active}) (°C)</strong>
      ${turn?'Plāti A cepšanas vidū pagriež par 180°. Plāti B atstāj mierā. Katrai A formai atrodi vidējo temperatūru visā cepšanas laikā un tad lielāko novirzi D(A). Ja abiem plāniem novirzes ir vienādas, izvēlies plānu ar mazāk darbībām.':
        'Kuras formas vidējā temperatūra visvairāk atšķiras no 220 °C? Atrodi lielāko novirzi grādos gan A, gan B izkārtojumam.'}
      <p class="b-sub">Mērķis 220 °C · pieļaujami 218–222 °C. D ir lielākais attālums no mērķa. Katrai formai ir seši mērījumi.</p>
      <div class="b-fields">${numberInput('A')}${turn?'':numberInput('B')}
        ${choice('best','Kur siltums sadalās vienmērīgāk?',turn?['A','B','equal']:['A','B'])}
        ${turn?choice('plan','Ko darīt Jānim?',['A','B']):''}${action('check','Pārbaudīt')}</div>
      ${feedback()}
    </div>`;
    // Keep the tray in reach on a narrow phone. The complete task stays next to its answers.
    return `<div class="b-temperature">
    ${review?'':`<div class="b-mobile-goal">${turn?'Izseko vienai formai. Vai ir vērts pagriezt plāti?':'Atrodi lielāko novirzi abos izkārtojumos.'}
      Mērķis 220 °C · pieļaujami 218–222 °C.
      ${action('answer','Uz atbildi ↓')}</div>`}
    <div class="b-row b-between">
      <div class="b-row"><strong>Apskati</strong>${['A','B'].map(k=>button(plan(s,k),`data-series="${k}"`,key===k)).join('')}</div>
      ${s.options.plot?`<div class="b-row b-tabs">${button('Plāts','data-tab="tray"',s.tab==='tray')}${button('Grafiks','data-tab="plot"',s.tab==='plot')}</div>`:''}
    </div>
    ${turn?bakingTime():''}
    <p id="bread-selection" aria-live="polite">${targetLabel()}</p>
    <div class="b-pair b-inspect ${s.options.plot?'b-show-'+s.tab:'b-no-plot'}">
      <section class="b-map">
        ${tray(s)}
        <p class="b-sub">${key}${index+1} · ${s.result[key].forms[index].halves[half].values.join(' · ')} °C</p>
        ${s.options.color?'<p class="b-key"><span>Zem 218</span><span>218–222</span><span>Virs 222 °C</span></p>':''}
        ${turn && key==='A'?'<p class="b-sub">Griežas plāts ar visām piecām formām. Karstās un vēsās vietas krāsnī paliek turpat.</p>':''}
      </section>
      ${s.options.plot?`<section class="b-graph">${graph(s)}</section>`:''}
    </div>
    ${review?'<details data-detail="mywork" '+(s.open.has('mywork')?'open':'')+'><summary>Mani aprēķini</summary>':''}
    <div class="b-pair">
      <section>
        <label><strong>${key}${index+1} · Mans vidējais (°C)</strong>${turn?' visā cepšanas laikā':''}
          <input id="bread-mean" inputmode="decimal" type="text" autocomplete="off" maxlength="24" value="${escape(prediction)}"></label>
        <p id="bread-mean-error" role="status">${prediction.trim() && breadMath.number(prediction)===null?'Pārbaudi skaitļa pierakstu.':''}</p>
        <p class="b-sub">${turn?(key==='A'?'Saskaiti vienas formas vidējās temperatūras pirms un pēc pagrieziena. Summu dali ar 2, jo abas daļas ilgst 10 minūtes.':'Saskaiti sešus mērījumus un dali ar 6. Šis vidējais der visām 20 minūtēm.'):'Saskaiti izvēlētās formas sešus mērījumus un dali summu ar 6. Jo tālāk punkts no 220 °C līnijas, jo lielāka novirze.'}</p>
      </section>
      <label>Vieta starpaprēķinam<textarea id="bread-notes" maxlength="2000" rows="3">${escape(s.notes)}</textarea></label>
    </div>
    ${review?'</details>':''}
    <div id="bread-steps">${s.options.steps || shown(s)?detail(s):''}</div>
    ${review?feedback():task}</div>
    ${shown(s)?`<p class="b-good">${verdict(s)} D(A) = ${fmt(s.result.A.D)} °C · D(B) = ${fmt(s.result.B.D)} °C.</p>`:''}`;
  }
  function tasting() {
    return s?.level===3 && s.moods.mode!==2;
  }
  function levelView() {
    const experiment=tasting();
    const round=(s.round+1)+'. kārta';
    const trio=s.moods?.mode===3;
    const skin=s.level<3?(s.level===2&&!s.guided?' mz-board mz-plot':' mz-board'):
      ' mz-case'+['',' mz-five',' mz-tray',' mz-oven'][s.moods.mode];
    const linked=s.moods?.mode===1&&s.moods.rudisFive;
    const statusLine=s.same?'Atrasts 1 no 2 izkārtojumiem':trio?'Trīs mēģinājumi. Vai izcepsi 100 punktu vērtus rausīšus?':experiment?(s.moods.mode===1?'Pieci izaicinājumi vienā ceptuvē':s.moods.thermometer?'Rausīšu termometrs':'Florences detektīvu sezona'):
      s.level===3?status(s)+' · Uzvaras '+s.wins:
      progress(s)+' · '+round+(s.guided?(s.attempts?' · Gala izvēles mēģinājumi '+s.attempts:''):s.level>1?' · mēģinājumi '+s.attempts:'');
    const sign='<i class="mz-sign" aria-hidden="true"></i>';
    return `<nav class="b-row b-between">${navigation()}</nav>
      ${breadProgress.header}
      <section class="card b-card${skin}${s.level===1?' pack-card':''}${s.guided?' b-assisted':experiment?' b-tasting':turnGuided()?' b-assisted turn-card':''}">
        <div class="b-hero"><div><div class="exercise-kicker">Piektais klaips / ${s.level}. līmenis</div>
          <h1 id="bread-title" tabindex="-1">${levels[s.level]}${s.level===2?sign:''}</h1>
          <small id="bread-status">${statusLine}</small></div>${s.level===1?sign:s.level===2?'':art()}</div>
        ${s.level===3&&!experiment?'<h2 class="pg-reader">Plāts un grafiks</h2>':''}
        ${experiment?'<h2 class="game-reader-title">'+(trio?'Trīs cepieni':s.moods.mode?'Pieci reizē':'Kur palika piektais?')+'</h2>':''}
        ${s.moods?breadMoods.tabs(s.moods):''}
        ${s.level===1?packing():s.guided?breadTiles.view(s):experiment?breadMoods.view():s.level===3?(ovenResult()||ovenPath())+turnView():temperature()}
        ${experiment&&!trio?'<div role="status" class="game-reader-title" id="bread-unlocked"></div>'+breadSeason.book(s.moods.mystery):''}
        ${linked?'<div class="b-row b-end rd-ordinary"><button type="button" data-case="rd-exit">Atvērt citas «Pieci reizē» kārtas</button></div>':experiment&&(!s.moods.mode||trio)?'':experiment?`<div class="b-row b-end">${action('resetExperiment','Atiestatīt')}${action('new','Jauna kārta')}</div>`:`
        <div class="${s.level===2?'b-modes':'b-row b-end'}">
          ${s.level===2?action('switchView',s.guided?'Plāts un grafiks':'Spēlēt ar rūtiņām'):''}
          ${s.level===3?'<details data-detail="more"><summary>Vairāk</summary><div class="b-row">'+action('retry','Mēģināt vēlreiz')+action('new','Cita krāsns')+'</div></details>':`<div class="b-row">${action('retry','Mēģināt vēlreiz')}${action('new','Jauna kārta')}
          </div>`}
        </div>
        ${options()}${help(s,s.level<3&&s.seen&&!breadBakery.update(s)[s.level-1])}
        <p class="b-sub">Plāts izmēri un temperatūras ir mācību piemērs. Sešu mērījumu vidējais ir vienkāršots rādītājs. Ar to vien nevar noteikt maizes gatavību vai garozas krāsu.</p>`}
      </section>`;
  }

  // Atjaunojot vadīklas, saglabājam tastatūras fokusu un skatījuma vietu.
  function focusKey(node) {
    if (!node || !host.contains(node)) return '';
    if (node.id) return '#'+node.id;
    if (node.matches('summary')) return '[data-detail="'+node.parentElement.dataset.detail+'"] > summary';
    const name=Object.keys(node.dataset)[0];
    return name?'[data-'+name+'="'+node.dataset[name]+'"]'+(name==='choice'?'[value="'+node.value+'"]':''):'';
  }
  function render(focus='',scroll=false) {
    stopExperiment?.();stopExperiment=null;
    cancelTileDrag();
    cursor=drag=null;
    const selector=focus || focusKey(document.activeElement);
    if(s && (s.guided||turnGuided()) && [...s.open].some(isHint))breadTiles.remember(s);
    saveTray();
    if(s?.moods){
      // Keep the last part alongside the existing investigation, not in the lights.
      const m=s.moods;
      if(m.mystery.lastPart!==m.mode){
        m.mystery.lastPart=m.mode;
        breadSeason.save(m.mystery);
      }
    }
    host.innerHTML=s?levelView():catalogue();
    desk.mount(host);
    breadGrains.draw();
    // Only requesting a hint counts as help in the new rounds.
    if(tasting())stopExperiment=breadMoods.mount(host,s,()=>{});
    if(s?.level===2&&shown(s)){
      const result=host.querySelector('#bread-feedback')||host.querySelector('.b-modes');
      result.insertAdjacentHTML(result.id?'afterend':'beforebegin',button('Tālāk · Lēmums','data-start="3"'));
    }
    markTabs();
    live.textContent=!s?'Piektais klaips':tasting()?breadMoods.message(s):turnGuided()?breadTurn.message(s):s.guided?breadTiles.message(s):s.message || (s.level===1?'Izvēlēta forma '+(s.index+1):
      host.querySelector('#bread-selection').textContent+'. '+s.result[s.series].forms[s.index].halves[s.half].values.join(', ')+' °C');
    const target=selector && host.querySelector(selector);
    if (target) target.focus({preventScroll:true});
    if(scroll&&s)host.querySelector('nav').scrollIntoView({block:'start',behavior:'instant'});
    else if(scroll)window.scrollTo(0,0);
    if(!s){breadBakery.fit(host);breadTools.refresh()}
    // Keep the prompt and all six readings together when entering a small tray.
  }

  function markTabs(){
    const lights=breadBakery.update(s),done=lights.slice(2);
    breadProgress.update(host,s,lights);
    desk.refresh();
    breadTools.announce(host);
    breadGrains.announce(host,s);
    if(!s?.oven)return;
    host.querySelectorAll('.b-mood-tabs [data-mood]').forEach((el,i)=>{
      if(done[i]&&!el.hasAttribute('data-done')){
        el.setAttribute('data-done','');el.prepend('✓ ');
      }
    });
  }
  host.addEventListener('click',()=>queueMicrotask(markTabs));
  host.addEventListener('change',()=>queueMicrotask(markTabs));
  // The last bake signals completion just before its result replaces the oven.
  host.addEventListener('change',e=>{
    if(e.target.id==='tool-save')breadTools.optIn(e.target.checked);
  });
  function displayMenu(open) {
    menu.setAttribute('aria-expanded',String(open));
    menu.querySelector('span').textContent=open?'Sakļaut izvēlni':'Izvēlne';
    menuHelp.hidden=!open;
    workshop.classList.toggle('story-compact',!open);
    if (open) menu.setAttribute('aria-describedby',menuHelp.id);
    else menu.removeAttribute('aria-describedby');
  }
  function leave() {
    progressPanel.hide();
    breadTools.hide();
    stopExperiment?.();stopExperiment=null;
    if (!previous) return;
    cancelTileDrag();
    host.hidden=true;
    host.replaceChildren();
    live.textContent='';
    workshop.classList.remove('bread-mode');
    displayMenu(previous.open);
    entry.focus({preventScroll:true});
    window.scrollTo(0,previous.y);
    previous=null;current=null;
    s=null;
  }
  const progressKeys=[ovenKey,'bread.detective.session.v1','klaips.five.steps.v1','mathlab.klaips.tris.v1'];
  function reset() {
    if (dialog.open) dialog.close();
    leave();
    clearGame();
  }
  function clearGame(){
    breadBakery.clear();
    paused=false;
    try{for(const key of progressKeys)sessionStorage.removeItem(key)}catch{}
    offsets.clear();casePages.clear();prompts.clear();
    stages.length=0;
    pending=drag=cursor=null;
    lastLevel=1;
  }
  function hasProgress(){
    try{return progressKeys.some(key=>sessionStorage.getItem(key)!==null)}catch{return false}
  }
  // Store the route only. Answers, scores and drafts belong to the game, not to the URL.
  const routes={
    home:'Sākums',pack:'Ietilpība',tiles:'Vienmērība',plot:'Plāts un grafiks',
    cases:'Kur palika piektais?',archive:'Lietu arhīvs',thermometer:'Termometrs',
    rudis:'Rūda grafiks',five:'Pieci reizē',linked:'Palīdzi Pogai',
    tray:'Plāts un grafiks',answers:'Grafiks un atbildes',oven:'Trīs cepieni',
    lab:'Grafiki',formulas:'Formulas'
  };
  const views3=['cases','five','tray','oven'];
  const offsets=new Map(),prompts=new Map(),casePages=new Map();
  let current=null,serial=0,restoring=false,paused=false;
  const gameEntry=()=>location.hash==='#speles'?history.state?.bread:null;
  function view(){
    if(!s)return 'home';
    if(s.level===1)return 'pack';
    if(s.level===2)return s.guided?'tiles':'plot';
    const m=s.moods;
    if(m.mode===3&&host.querySelector('.bt[data-view="lab"]'))
      return host.querySelector('.bt .bp:not([hidden])')?'formulas':'lab';
    if(m.mode===2&&!s.turn.enabled)return 'answers';
    if(m.mode===1&&m.rudisFive)return 'linked';
    if(m.mode===0){
      if(m.thermometer)return 'thermometer';
      if(m.mystery.stage==='archive')return 'archive';
      if(!m.mystery.num&&m.mystery.rdChart)return 'rudis';
    }
    return views3[m.mode];
  }
  function navigation(){
    const prev=current?.prev;
    return prev&&prev!=='home'?
      action('previous','← '+routes[prev])+action('games','⌂ Sākums'):
      action('games','← Sākums');
  }
  function record(id,replace=false,modal=false,card=null){
    const from=current;
    current={id,prev:from?.id,depth:from?from.depth+1:0,key:Date.now()+'-'+(++serial),modal,card};
    if(modal==='tool')current.origin=card;
    const data={...history.state,bread:current};
    if(replace)history.replaceState(data,'');
    else history.pushState(data,'');
    history.scrollRestoration='manual';
    offsets.set(current.key,scrollY);
    if(modal===true)prompts.set(current.key,{fn:pending,underneath});
    if(s&&!modal)host.querySelector('nav').innerHTML=navigation();
  }
  // A card owns one history entry. Paging changes that entry, never the underlying game.
  breadTools.connect(i=>{
    current={...current,card:i};
    history.replaceState({...history.state,bread:current},'');
    breadTools.show(i);
  },()=>history.back());
  function remember(){
    if(current&&!restoring)offsets.set(current.key,scrollY);
  }
  window.addEventListener('scroll',remember,{passive:true});
  // Remember the outgoing position before a nested game replaces its controls.
  host.addEventListener('click',event=>{
    if(!current)return;
    remember();
    const b=event.target.closest('button');
    if(!b)return;
    const d=b.dataset;
    if(current.id==='cases'&&d.case==='next'&&s?.moods)
      casePages.set(current.key,breadSeason.ticket(s.moods.mystery));
    if(current.id==='linked'&&s?.moods)s.moods.lastLinked=s.moods.rudisFive;
    if(current.modal==='reset'&&d.bt!=='confirm'&&d.bt!=='cancel'){
      event.preventDefault();event.stopImmediatePropagation();history.back();return;
    }
    if(d.bl==='back'||d.bp==='back'||d.case==='back'||
        (d.case==='rd-classic'&&current.prev==='cases')||
        (d.case==='rd-chart'&&current.prev==='rudis')||
        (d.action==='turnView'&&current.id==='answers'&&current.prev==='tray')){
      event.stopImmediatePropagation();event.preventDefault();history.back();
    }
  },true);
  function openGames(){
    if(previous)return;
    breadGrains.load();
    previous={open:menu.getAttribute('aria-expanded')==='true',y:history.state?.gamesY??scrollY};
    workshop.classList.add('bread-mode');
    displayMenu(false);
    host.hidden=false;
    current=gameEntry()||null;
    if(location.hash==='#speles'&&!current)record('home',true);
    if(current&&current.id!=='home'){
      if(['pack','tiles','plot'].includes(current.id)&&!stages[current.id==='pack'?1:2]){
        // These drafts deliberately expire on reload. Reuse the original home entry.
        render('#bread-title',true);
        history.go(-current.depth);
      }else restore(current);
    }else render('#bread-title',true);
  }
  entry.addEventListener('click',()=>{
    history.pushState({gamesFrom:location.href,gamesY:scrollY},'','#speles');
    openGames();
  });
  function returnToWorkshop(){
    if(location.hash==='#speles'){
      if(history.state?.gamesFrom){history.go(-1-(current?.depth||0));return}
      history.replaceState(null,'',location.pathname+location.search);
      history.scrollRestoration='auto';
    }
    leave();
  }
  function home(){
    if(current?.depth){history.go(-current.depth);return}
    s=null;render('[data-start="'+lastLevel+'"]',true);
    pauseNotice();
  }
  function pauseNotice(){
    if(paused)host.querySelector('#bread-title').insertAdjacentHTML('afterend','<p role="status">Vieta saglabāsies, kamēr šī cilne ir atvērta.</p>');
    paused=false;
  }
  function restore(target){
    restoring=true;
    const old=current;
    current=target;
    if(old?.modal==='tool')breadTools.hide();
    if(old?.modal==='progress')progressPanel.hide();
    if(dialog.open){dialog.close();pending=null;}
    const id=target.id;
    // On Forward, keep the award notice and the original focus target mounted.
    const reuseView=['progress','tool'].includes(target.modal)&&old?.id===id&&host.querySelector('#bread-title');
    if(old?.modal==='reset'){
      const box=host.querySelector('.bt-confirm');
      if(box)box.hidden=true;
    }
    if(target.modal==='reset'&&host.querySelector('.bt-confirm')){
      host.querySelector('.bt-confirm').hidden=false;
    }else if(target.modal&&prompts.has(target.key)){
      ({fn:pending,underneath}=prompts.get(target.key));
      dialog.showModal();
    }else if(!reuseView&&(!old?.modal||old.id!==id)){
      if(id==='home'){
        s=null;render('[data-start="'+lastLevel+'"]',true);
        pauseNotice();
      }else{
        lastLevel=id==='pack'?1:['tiles','plot'].includes(id)?2:3;
        s=stages[lastLevel]??=(lastLevel===3?resumeTray():fresh(lastLevel));
        if(lastLevel===2)s.guided=id==='tiles';
        if(lastLevel===3){
          const m=s.moods;
          m.mode=['oven','lab','formulas'].includes(id)?3:['tray','answers'].includes(id)?2:['five','linked'].includes(id)?1:0;
          m.thermometer=id==='thermometer';
          if(m.mode===2)s.turn.enabled=id==='tray';
          if(id==='linked')m.rudisFive=m.rudisFive||m.lastLinked;
          if(id==='five')m.rudisFive=null;
          if(m.mode===0){
            // Restore only the investigation. Never rewind medals or earned stars.
            if(id==='archive'){
              if(old?.id==='cases')casePages.set(old.key,breadSeason.ticket(m.mystery));
              m.mystery.stage='archive';
            }
            else if(m.mystery.stage==='archive'){
              const snapshot=casePages.get(target.key);
              if(snapshot)Object.assign(m.mystery,snapshot);
              else m.mystery.stage='won';
            }
            if(!m.mystery.num&&!m.thermometer)m.mystery.rdChart=id==='rudis';
          }
        }
        render('#bread-title');
        if(id==='lab'||id==='formulas')s.moods.openLab(id==='formulas');
      }
    }
    if(target.modal==='tool'&&Number.isInteger(target.card)&&target.card>=0&&target.card<9){
      const source=[...host.querySelectorAll('[data-tool]')].find(el=>Number(el.dataset.tool)===target.origin&&el.getClientRects().length);
      breadTools.show(target.card,source);
    }
    if(target.modal==='progress')progressPanel.show();
    const y=offsets.get(target.key)??0;
    window.scrollTo(0,y);
    restoring=false;
    requestAnimationFrame(()=>{if(current===target)window.scrollTo(0,y)});
  }
  window.addEventListener('popstate',()=>{
    if(location.hash!=='#speles'){
      // The file-only ?skats previews start directly at a level without the #speles route.
      if(previous&&!location.hash&&location.search.startsWith('?skats=')&&
         [current?.modal,history.state?.bread?.modal].some(m=>m==='tool'||m==='progress')&&history.state?.bread)restore(history.state.bread);
      return;
    }
    if(!previous)openGames();
    else if(gameEntry())restore(gameEntry());
  });
  menu.addEventListener('click',event=>{
    if (!previous) return;
    event.stopImmediatePropagation();
    displayMenu(menu.getAttribute('aria-expanded')!=='true');
  },true);
  window.addEventListener('hashchange',()=>{
    if(location.hash==='#speles')openGames();
    else if(previous){if(dialog.open)dialog.close();leave()}
  });
  function confirmAction(question,text,label,fn) {
    if (dialog.open) return;
    pending=fn;
    dialog.querySelector('h2').textContent=question;
    dialog.querySelector('p').textContent=text;
    dialog.querySelector('#bread-accept').textContent=label;
    if(current){underneath=current;record(current.id,false,true)}
    dialog.showModal();
    dialog.querySelector('#bread-cancel').focus();
  }

  // Tab arī pēdējā pogā paliek šajā dialogā, nevis pāriet uz pārlūka adreses joslu.
  dialog.addEventListener('keydown',event=>{
    if (event.key!=='Tab') return;
    event.preventDefault();
    const cancel=dialog.querySelector('#bread-cancel'), accept=dialog.querySelector('#bread-accept');
    (document.activeElement===cancel?accept:cancel).focus();
  });
  // Dialog entries let a system Back dismiss only the confirmation.
  let underneath;
  function dismiss(accept=false){
    const fn=pending;
    pending=null;dialog.close();
    if(accept&&fn)fn();
    if(!current?.modal)return;
    if(view()===current.id)history.back();
    else{
      current=underneath;
      record(view(),true);
    }
  }
  dialog.querySelector('#bread-cancel').onclick=()=>dismiss();
  dialog.querySelector('#bread-accept').onclick=()=>dismiss(true);
  dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
  function start(level,preview=false) {
    const open=()=>{
      // Only replaying from the bakery replaces a solved round. History restores it as-is.
      if(!s&&level<3&&stages[level]?.solved)stages[level]=fresh(level,stages[level]);
      lastLevel=level;
      s=stages[level]??=(level===3?resumeTray():fresh(level));
      if(level===3&&!preview)s.moods.mode=breadBakery.next(s);
      render('#bread-title',true);
    };
    const puzzle=stages[1];
    if (level>1 && puzzle && !puzzle.seen && !puzzle.found.size)
      confirmAction('Vai apskatīt abus izkārtojumus?','Nākamajā līmenī būs redzami abi plāts izkārtojumi. Apskate nedod otru atradumu.','Turpināt',open);
    else open();
  }
  function win() {
    s.solved=true;gradeOven();
    if (!s.achievement && !s.seen) {
      s.achievement=s.assisted?'Atrisināts ar mājienu':'Atrisināts patstāvīgi';
      s.wins++;
    }
  }
  function reveal() {
    s.seen=s.revealed=true;
    gradeOven();s.open.add('solution');
    render('[data-detail="solution"] > summary');
    if(s.oven){centerResult();return}
    host.querySelector('[data-detail="solution"]').scrollIntoView({block:'start'});
  }
  function move(action,x,y) {
    s.message=breadMath.move(s,action,x,y);
    s.invalid=s.message?'move':'';
    const n=s.pieces.filter(p=>p.x>=0).length;
    if (!s.invalid) {
      s.solved=false;s.same=false;
      s.message=`Uz plāts ${n} no 5. Brīvas rūtiņas · ${30-n*6}.`;
      if (n===5) {
        const id=breadMath.signature(s.pieces),known=s.found.has(id);
        s.first??=s.pieces.map(p=>({...p}));
        s.same=known&&s.found.size===1;
        s.found.add(id);
        if(!s.same)win();
        s.message=s.same?'Šis ir tas pats izkārtojums. Noliec formas uz galda un saliec citādi.':'Visi pieci klaipi ietilpst! '+progress(s);
      }
    }
    render(s.solved?'[data-start="2"]':'[data-piece="'+s.index+'"]',s.solved||s.same);
    if(innerWidth<=740&&host.querySelector('nav').getBoundingClientRect().top<0)
      host.querySelector('nav').scrollIntoView({block:'start',behavior:'instant'});
  }
  function check() {
    const grade=breadMath.grade(s.level,s.result,s.answer,s.active);
    s.attempts++;
    Object.assign(s.bounds,grade.bounds);
    Object.assign(s.checked,grade.checked);
    s.invalid=grade.key || '';
    if (!grade.error) win();else ovenMiss();
    s.message=grade.error || 'Pareizi! '+status(s)+'.';
    render(grade.error?'[data-field="'+grade.key+'"] :is(input,button)':'[data-action="check"]');
    if(s.solved)centerResult();
    if(s.level===2&&s.solved)host.querySelector('[data-start]').scrollIntoView({block:'nearest'});
  }
  function refreshGraphs() {
    for (const fig of host.querySelectorAll('[data-graph]:not([data-graph="example"])'))
      fig.outerHTML=graph(s,fig.dataset.graph);
    const steps=host.querySelector('#bread-steps');
    if (steps && (s.options.steps || shown(s))) steps.innerHTML=detail(s);
    host.querySelectorAll('details .b-calc').forEach(calc=>{calc.outerHTML=detail(s)});
  }
  function edit(key,value) {
    s.answer[key]=value;
    s.invalid=s.message='';
    delete s.checked[key];
    delete s.bounds[key];
    host.querySelector('#bread-feedback').textContent='';
    host.querySelector('[data-field="'+key+'"] span').textContent='';
    host.querySelectorAll('[aria-invalid=true]').forEach(el=>el.setAttribute('aria-invalid','false'));
    refreshGraphs();
  }
  host.addEventListener('input',event=>{
    const el=event.target;
    if(el.id==='turn-distance'){s.turn.distance=el.value;return}
    if (el.id==='bread-mean') {
      s.pred[s.series][s.index]=el.value;
      host.querySelector('#bread-mean-error').textContent=el.value.trim() && breadMath.number(el.value)===null?'Pārbaudi skaitļa pierakstu.':'';
      refreshGraphs();
    } else if (el.id==='bread-notes') s.notes=el.value;
    else if (el.dataset.answer) edit(el.dataset.answer,el.value);
    if(el.id==='bread-mean'||el.dataset.answer)saveTray();
  });
  host.addEventListener('focusin',event=>{
    const key=event.target.dataset.answer;
    if (!key || s.active===key) return;
    s.active=key;
    host.querySelector('#bread-goal').textContent='Tavs uzdevums · D('+key+') (°C)';
    host.querySelector('#bread-selection').innerHTML=targetLabel();
    refreshGraphs();
    host.querySelectorAll('.b-field').forEach(el=>el.classList.toggle('b-target',el.dataset.field===key));
  });
  host.addEventListener('change',event=>{
    const key=event.target.dataset.option;
    if (!key) return;
    s.options[key]=event.target.checked;
    if (key==='plot') s.tab=s.options.plot?'plot':'tray';
    render();
  });
  const isHint=key=>['hint','symbols','formula','example','math'].includes(key);
  host.addEventListener('toggle',event=>{
    const el=event.target, key=el.dataset.detail;
    if (!s || !key || !el.isConnected) return;
    if (el.open) {
      s.open.add(key);
      if(isHint(key)&&(s.guided||turnGuided()))breadTiles.remember(s);
      if (isHint(key) && !shown(s)) {
        s.assisted=true;
        if(s.oven){s.turn.streak=0;saveTray();const bar=host.querySelector('.mean-goal');if(bar)bar.outerHTML=breadTiles.goalMeter(s.turn,true)}
        const label=host.querySelector('#bread-status');
        label.textContent=label.textContent.replace('Iesākts','Izmantots mājiens');
      }
    } else s.open.delete(key);
  },true);
  function select(index,series=s.series,forecast=false) {
    if (s.guided) s.tiles.inspected=true;
    if (s.level===1&&!s.same) s.invalid=s.message='';
    s.index=index;
    s.series=series;
    if(forecast&&s.level===3&&shown(s))s.open.add('mywork');
    render(forecast?'#bread-mean':'');
    if (forecast) host.querySelector('#bread-mean').scrollIntoView({block:'nearest'});
  }
  function changeHalf(half) {
    if (s.level!==3 || s.series!=='A' || s.half===half) return;
    const turning=s.options.animate && !reduce.matches && document.documentElement.dataset.motion==='on';
    s.half=half;
    render(turnGuided()?'[data-half="'+half+'"]':'');
    if (turning) {
      const layer=host.querySelector('#bread-tray .b-pans');
      const angle=half?-180:180;
      // Only the tins turn. Keep the numbers upright and the corners inside the oven.
      const timing=breadFive.rotateLayer(layer,angle);
      layer.querySelectorAll('text').forEach(label=>label.animate(
        [{transform:'rotate('+(-angle)+'deg)'},{transform:'rotate(0deg)'}],timing));
      host.querySelector('.turn-sources')?.animate([{opacity:0},{opacity:0,offset:.75},{opacity:1}],timing);
    }
  }
  function tileMove(node,slot) {
    if(!(s?.guided || turnGuided()) || !host.contains(node))return;
    const selector=turnGuided()?breadTurn.play(s,node,slot):breadTiles.play(s,node,slot,win);
    if(!selector)return;
    render(selector);
    if(s.level===2&&s.solved){host.querySelector('[data-start]').scrollIntoView({block:'nearest'});return}
    const control=host.querySelector(selector);
    if(control){
      const box=control.getBoundingClientRect();
      if(box.bottom>innerHeight || box.top<0)control.scrollIntoView({block:'nearest'});
    }
  }
  const cancelTileDrag=breadTiles.bind(host,tileMove,message=>{live.textContent=message;});
  const actions={
    turnView:()=>{
      s.turn.enabled=!s.turn.enabled;
      if(!s.turn.enabled && s.options.plot)s.tab='plot';
      render('.turn-head [data-action="turnView"],.turn-back [data-action="turnView"]',true);
    },
    otherHalf:()=>{
      changeHalf(1-s.half);
      host.querySelector('#klaips-lab [data-num]')?.focus({preventScroll:true});
      const work=host.querySelector('#klaips-lab .split');
      (work&&work.offsetHeight<innerHeight?work:host.querySelector('.b-clock')).scrollIntoView({block:'nearest'});
    },
    nextTin:()=>{
      const next=breadTurn.next(s);
      if(!next)return;
      s.half=0;
      s.index=next.index;
      s.series=next.series;
      render('#klaips-lab [data-num],#klaips-lab .action');
      host.querySelector('.b-clock').scrollIntoView({block:'nearest'});
    },
    resetExperiment:()=>{
      s.moods=breadMoods.fresh(s.moods);
      s.open.delete('moods');
      render('[data-mood="'+s.moods.mode+'"]',true);
    },
    division:()=>{
      const t=turnGuided()?breadTurn.active(s):s.tiles;
      t.showDivision=!t.showDivision;
      if(t.showDivision)breadTiles.remember(s);
      if(t.showDivision && !shown(s)){s.assisted=true;if(s.oven)s.turn.streak=0}
      render('[data-action="division"]');
      if(t.showDivision)host.querySelector('#bread-mental').scrollIntoView({block:'nearest'});
    },
    switchView:()=>{
      s.guided=!s.guided;
      if (s.guided) {
        s.tiles.inspected=false;
        breadTiles.selectTask(s);
      }
      render('#bread-title',true);
    },
    back:returnToWorkshop,previous:()=>history.back(),
    answer:()=>host.querySelector('#bread-task input[data-answer="'+s.active+'"]').focus(),
    return:()=>{
      s.open.delete('solution');
      render(s.guided?'#bread-title':s.level===1?'[data-piece="'+s.index+'"]':'[data-series="'+s.series+'"]');
      host.querySelector('.b-card').scrollIntoView({block:'start'});
    },
    pauseCases:()=>{
      paused=true;home();
    },
    games:home,
    jump:()=>{
      const next=host.querySelector('.galvena');
      next.focus({preventScroll:true});
      next.scrollIntoView({block:'center',behavior:reduce.matches?'instant':'smooth'});
    },
    restartGame:()=>confirmAction('Vai sākt spēli no jauna?',
      'Pazudīs iesāktās kārtas, visi darbarīki, graudi un vārpas, arī šajā ierīcē saglabātie. Pārējā laboratorija nemainīsies.',
      'Sākt no jauna',()=>{clearGame();render('#bread-title',true)}),
    nextOven:()=>beginOven('next'),improve:()=>beginOven('improve'),extraOven:()=>beginOven('extra'),
    toFive:()=>{s.moods.rudisFive=null;s.moods.mode=1;render('[data-mood="1"]',true)},
    toTray:()=>{s.moods.mode=2;render('[data-mood="2"]',true);centerResult()},
    toTrio:()=>{s.moods.mode=3;render('[data-mood="3"]',true)},
    retry:()=>{if(s.oven)return beginOven('retry');s=stages[s.level]=fresh(s.level,s,true);render('#bread-title',true)},
    new:()=>{
      if(s.oven&&!tasting()){
        if(s.oven.score!=null)return beginOven('extra');
        return confirmAction('Šī krāsns vēl nav pabeigta. Tiešām sākt citu?',
          'Iesāktie aprēķini tiks aizstāti. Iegūtās zvaigznes paliks.','Cita krāsns',()=>beginOven('extra'));
      }
      if(tasting())s.moods=breadMoods.fresh(s.moods,true);
      else s=stages[s.level]=fresh(s.level,s);
      render('#bread-title',true);
    },
    bonus:()=>{s=stages[1]=fresh(1,s,true);render('#bread-title',true);},
    turn:()=>move('turn'),table:()=>move('table'),undo:()=>move('undo'),check,
    reveal:()=>s.seen?reveal():confirmAction('Vai parādīt risinājumu?',
      s.achievement?'Jau iegūtais panākums saglabāsies. Redzēsi abus izkārtojumus.':
      'Atsegšana nedod uzvaru. Šajā kārtā arī pēc atkārtota mēģinājuma vairs nevarēsi iegūt statusu «Atrisināts patstāvīgi».',
      'Parādīt risinājumu',reveal)
  };
  host.addEventListener('click',e=>{
    const el=e.target.closest('button,[data-piece],[data-x],[data-dot],[data-cell]');
    if (!el) return;
    const d=el.dataset;
    if(d.grainSave!==undefined){breadTools.optIn(true);return}
    if(el.classList.contains('pg-bar')){
      if(!current)record(view(),true);
      record(view(),false,'progress');progressPanel.show();return;
    }
    if(el.classList.contains('pg-now')){breadProgress.locate(host);return}
    if(el.classList.contains('visi')){breadTools.toggleWall(el);return}
    if(d.tool!==undefined){
      if(!current)record(view(),true);
      record(view(),false,'tool',Number(d.tool));
      breadTools.show(current.card,el);
      return;
    }
    if(s?.moods && d.case){
      if(d.case==='practice'){
        breadSeason.practice(s.moods,Number(d.i));
        render('#gradi-rausi h3');
        host.querySelector('#gradi-rausi').scrollIntoView({block:'start'});
        return;
      }
      if(d.case.startsWith('rd-')){
        if(!breadRudis.navigate(s.moods,d.case))return;
        render('#gradi-rausi h3');
        const top=host.querySelector('.b-mood-tabs');
        if(top.getBoundingClientRect().top<0)top.scrollIntoView({block:'start'});
        return;
      }
      if(d.case==='repair'||d.case==='back'){
        s.moods.thermometer=d.case==='repair';
        render(s.moods.thermometer?'#rg-knob':'[data-mood="0"]',true);
      }
      return;
    }
    if (s?.moods && d.mood!==undefined) {
      s.moods.thermometer=false;
      s.moods.mode=Number(d.mood);
      render('[data-mood="'+d.mood+'"]',true);
    }
    else if ((s?.guided || turnGuided()) && d.method) {
      const t=turnGuided()?breadTurn.active(s):s.tiles;
      t.method=d.method;
      render('[data-method="'+d.method+'"]');
    }
    else if ((s?.guided || turnGuided()) && (d.num!==undefined || d.cmd)) tileMove(el);
    else if (d.repeatOven!==undefined)beginOven(Number(d.repeatOven));
    else if (d.action==='judge')judge(el.value);
    else if (d.action) actions[d.action]();
    else if (d.start) start(+d.start);
    else if (d.tab) {s.tab=d.tab;render();}
    else if (d.choice) {edit(d.choice,el.value);render();}
    else if (d.series) select(s.index,d.series);
    else if (d.half) changeHalf(+d.half);
    else if (d.example) {s.example=+d.example;render();}
    else if (d.dot || d.pick) {
      const [key,i,type]=d.dot || d.pick;
      select(+i,key,type==='p' && !!d.dot);
    } else if (d.x) select(+d.x);
    else if (d.piece) select(+d.piece);
    else if (d.cell && s.level===1 && el.closest('#bread-tray')) move('place',+d.cell%6,Math.floor(+d.cell/6));
  });

  // Level renderers and nested panels have now finished processing the click.
  host.addEventListener('click',()=>{
    if(!current||restoring||dialog.open||current.modal==='progress')return;
    if(current.modal==='reset'){history.back();return}
    if(host.querySelector('.bt-confirm:not([hidden])')){record('oven',false,'reset');return}
    const id=view();
    if(id!==current.id)record(id);
  });
  // Uz plāts rādām kandidātu. Pašas formas mainām tikai pēc derīga gājiena.
  function preview(x,y,index) {
    const ghost=host.querySelector('#bread-ghost'), p=s.pieces[index];
    const invalid=breadMath.conflict(s.pieces,index,{x,y,v:p.v});
    const color=invalid?'var(--error-text)':'var(--accent)';
    for (const [k,v] of Object.entries({x:x*100,y:y*100,width:p.v?200:300,height:p.v?300:200,
      visibility:'visible',stroke:color,fill:color,'fill-opacity':.25})) ghost.setAttribute(k,v);
  }
  function cellAt(e) {
    const svg=host.querySelector('#bread-tray');
    // Invert the rendered SVG transform, including borders and phone scaling.
    const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    return {x:Math.floor(point.x/100),y:Math.floor(point.y/100)};
  }
  host.addEventListener('pointerdown',e=>{
    const el=e.target.closest('[data-piece]');
    if (s?.level!==1 || !el || e.button!==0 || !e.isPrimary) return;
    const index=+el.dataset.piece, p=s.pieces[index], at=cellAt(e);
    drag={index,id:e.pointerId,x:e.clientX,y:e.clientY,dx:p.x<0?0:at.x-p.x,dy:p.x<0?0:at.y-p.y};
    el.setPointerCapture(e.pointerId);
  });
  host.addEventListener('pointermove',e=>{
    if (s?.level!==1) return;
    if (!drag) {
      if (e.target.closest('#bread-tray') && !cursor && e.pointerType==='mouse') {
        const {x,y}=cellAt(e);
        preview(x,y,s.index);
      } else if (!cursor) host.querySelector('#bread-ghost').setAttribute('visibility','hidden');
      return;
    }
    if (drag.id!==e.pointerId || Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6) return;
    drag.moved=true;
    const {x,y}=cellAt(e);
    preview(x-drag.dx,y-drag.dy,drag.index);
  });
  host.addEventListener('pointerleave',()=>{
    if (!drag && !cursor) host.querySelector('#bread-ghost')?.setAttribute('visibility','hidden');
  });
  host.addEventListener('pointercancel',()=>{
    drag=null;
    host.querySelector('#bread-ghost')?.setAttribute('visibility','hidden');
  });
  host.addEventListener('pointerup',e=>{
    if (!drag || drag.id!==e.pointerId) return;
    const start=drag;
    drag=null;
    if (!start.moved) return;
    s.index=start.index;
    const {x,y}=cellAt(e);
    if (document.elementFromPoint(e.clientX,e.clientY)?.closest('#bread-table')) move('table');
    else move('place',x-start.dx,y-start.dy);
  });
  host.addEventListener('keydown',e=>{
    if (!s || e.altKey || e.ctrlKey || e.metaKey) return;
    if(e.key==='Enter'&&e.target.id==='turn-distance'){e.preventDefault();judge();return}
    if (e.key==='Enter' && e.target.dataset.answer) {e.preventDefault();check();return;}
    const target=e.target.closest('[data-piece],[data-x],[data-dot]');
    if (!target) return;
    if (s.level===1) {
      const index=+target.dataset.piece, p=s.pieces[index];
      const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[e.key];
      if (delta) {
        e.preventDefault();
        if (!cursor || cursor.index!==index) cursor={index,x:Math.max(p.x,0),y:p.y};
        cursor.x=Math.max(0,Math.min(5,cursor.x+delta[0]));
        cursor.y=Math.max(0,Math.min(4,cursor.y+delta[1]));
        preview(cursor.x,cursor.y,index);
        live.textContent='Forma '+(index+1)+' · '+pos(cursor);
        host.querySelector('#bread-feedback').textContent=live.textContent;
        return;
      }
      if (e.key==='Escape') {e.preventDefault();drag=null;render();return;}
      if (e.key==='Delete' || e.key.toLowerCase()==='r') {e.preventDefault();s.index=index;move(e.key==='Delete'?'table':'turn');return;}
      if (cursor && cursor.index===index && e.key==='Enter') {
        e.preventDefault();s.index=index;move('place',cursor.x,cursor.y);return;
      }
    }
    if (target.tagName!=='BUTTON' && ['Enter',' '].includes(e.key)) {
      e.preventDefault();target.dispatchEvent(new MouseEvent('click',{bubbles:true}));
    }
  });
  // Listen after each control has handled its input. Refresh the strip in place
  // so dragging a slider never replaces the focused control.
  for(const event of ['input','pointerup','keyup','breadprogress','breadcompleted']){
    host.addEventListener(event,()=>queueMicrotask(markTabs));
  }
  function openLocalPreview(showTray=false,showWind=false,showSteam=false,showTrio=false){
    openGames();
    if(location.search==='?skats=vienmeriba'){start(2);host.querySelector('#bread-title').blur();return;}
    const preview=stages[3]=resumeTray();
    if(location.search==='?skats=rudis'&&!preview.moods.mystery.num){
      const journal=preview.moods.mystery;
      if((journal.rdStep||journal.rdBake)&&journal.stage==='won')breadRudis.navigate(preview.moods,'rd-transfer');
      else if(!journal.rdNormal||journal.rdChart)breadRudis.navigate(preview.moods,'rd-chart');
    }
    if(showTray)preview.moods.mode=2;
    if(showTrio)preview.moods.mode=3;
    if(showWind||showSteam)preview.moods.rudisFive=null;
    if(showWind){preview.moods.mode=1;preview.moods.five.step='wind';}
    if(showSteam){preview.moods.mode=1;preview.moods.five.step='steam';}
    if(!preview.restored)preview.series=showTray?'B':'A';
    start(3,true);
    // On a fresh local load there is no previous focus to restore.
    host.querySelector('#bread-title').blur();
    if(location.search==='?skats=rudis'){
      const controls=host.querySelector('.rd-tiles:not([hidden]),.rd-adjust,.rd-actions');
      if(controls&&controls.getBoundingClientRect().bottom>innerHeight)
        host.querySelector('.b-mood-tabs').scrollIntoView({block:'start'});
    }
    if(showSteam){
      // Leave space for the sticky instruction and calculator on short phones.
      const strip=host.querySelector('.bd-strip'),title=host.querySelector('.bf h3');
      history.scrollRestoration='manual';
      const inset=(strip?.offsetHeight||0)+8;
      const room=title.getBoundingClientRect().top-inset;
      const tabs=host.querySelector('.b-mood-tabs').getBoundingClientRect().top-inset;
      const overflow=host.querySelector('.bs-response').getBoundingClientRect().bottom-innerHeight+10;
      if(overflow>0&&room>0)window.scrollBy({top:overflow>tabs?room:overflow,behavior:'instant'});
    }
    if(showTrio){
      history.scrollRestoration='manual';
      const tray=host.querySelector('.bt'),strip=host.querySelector('.bd-strip');
      const inset=(strip?.offsetHeight||0)+10;
      const end=tray.querySelector('.bt-active,.bt-marks');
      const overflow=end?end.getBoundingClientRect().bottom+10-innerHeight:0;
      if(overflow>0){
        const start=tray.querySelector(tray.dataset.view==='plan'?'.bt-goal':'.bs-oven')||tray;
        window.scrollBy({top:Math.min(overflow,Math.max(0,start.getBoundingClientRect().top-inset)),behavior:'instant'});
      }
    }
    // On small local previews keep the first tray and its heat dial together.
    const dial=host.querySelector('#rausu-lieta[data-stage="hunt"] .slider');
    if(dial&&host.querySelector('[data-case=ledger]')){
      const top=host.querySelector('.b-mood-tabs').getBoundingClientRect().top;
      const delta=dial.getBoundingClientRect().bottom-innerHeight+10;
      if(delta>0)window.scrollBy(0,Math.min(delta,Math.max(0,top-4)));
    }
    if(!showTray)return;
    if(preview.oven.score!=null){centerResult();return}
    if(!preview.turn.enabled)return;
    // On short screens keep the time selector and the drop targets in view together.
    const top=host.querySelector('.turn-head').getBoundingClientRect().top;
    const bottom=host.querySelector('#klaips-lab .split').getBoundingClientRect().bottom;
    if(bottom>innerHeight)window.scrollBy(0,Math.min(top-12,bottom-innerHeight+14));
  }
  return {reset,openGames,openLocalPreview};
})();

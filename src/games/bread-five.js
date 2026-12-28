// The five challenges have their own deck. Other views keep the workshop's 13-map history.
const breadFive=(()=>{
  const mean=v=>v.reduce((sum,n)=>sum+n,0)/v.length;
  const span=v=>Math.max(...v)-Math.min(...v);
  const gap=v=>Math.abs(v[0]-v[2]);
  const fmt=n=>String(n).replace('.',',');
  const deg=n=>fmt(n)+' °C';
  const signed=n=>n<0?'−'+fmt(-n):n>0?'+'+fmt(n):'0';
  function plan(map,key){
    const tins=breadMath.layouts[key].map(shape=>{
      const cells=breadMath.cells(shape);
      // Preserve the slice's identity, including when its physical end moves to the other side.
      function slices(turned){
        const values=cells.map(i=>turned?(map[i]+map[breadMath.rotate(i)])/2:map[i]);
        const parts=[0,1,2].map(j=>mean(shape.v?[values[2*j],values[2*j+1]]:[values[j],values[j+3]]));
        return {parts,avg:mean(values),gap:gap(parts)};
      }
      return {cells,before:slices(false),after:slices(true)};
    });
    const spread=span(tins.map(t=>t.before.avg));
    return {key,tins,spread};
  }
  function card(map){
    const both=['A','B'].map(k=>plan(map,k));
    const start=both.find(p=>p.spread>4);
    if(!start)return null;
    const lazy=both.find(p=>p!==start);
    // The two most uneven loaves are the ones to investigate. No new grading threshold.
    const hidden=lazy.tins.map((t,i)=>i).sort((a,b)=>lazy.tins[b].before.gap-lazy.tins[a].before.gap).slice(0,2);
    return {map,start,lazy,hidden};
  }
  const deck=breadMath.maps.map(card).filter(Boolean);
  function fresh(previous,advance){
    const index=(previous?.index??0)+Number(!!advance);
    return {mistake:false,requested:false,restoreProof:!previous,index,card:deck[index%deck.length],step:['wind','steam'].includes(previous?.step)?previous.step:'try',shift:0,attempts:new Set(),ends:new Set(),
      feedback:'',wrong:0,cut:new Set(),selected:null,bite:false,question:null,answered:false,tip:false};
  }
  // A separate score never grants notebook pages or changes the gold rules.
  const key='klaips.five.steps.v1';
  function checkpoint(g){
    try{
      const {index,step,selected,question,answered,requested,mistake,wind,steam,lv}=g;
      sessionStorage.setItem(key,JSON.stringify({index,step,selected,question,answered,requested,mistake,
        cut:[...g.cut],wind,steam,lv,best:g.best||0}));
    }catch{}
  }
  function resume(){
    const g=fresh();
    try{
      const d=JSON.parse(sessionStorage.getItem(key));
      if(!d||!Number.isSafeInteger(d.index)||d.index<0||!Array.isArray(d.cut)||
        !['rope','wind','steam','lever','turn','smiles','offer','cut','compare'].includes(d.step))return g;
      const card=deck[d.index%deck.length],tin=i=>Number.isInteger(i)&&i>=0&&i<5;
      if(!d.cut.every(tin)||d.selected!=null&&!tin(d.selected)||d.question!=null&&!tin(d.question)||
         d.step==='compare'&&!tin(d.selected))return g;
      // Reconstruct the card and recipe from trusted data. Only restore input fields.
      const copy=(target,src,keys)=>{
        for(const k of keys)if(Number.isInteger(src?.[k])&&Math.abs(src[k])<=1000)target[k]=src[k];
        return target;
      };
      if(d.wind)g.wind=copy(breadWind.create(d.index,card.start),d.wind,['shift','speed']);
      if(d.steam)g.steam=breadSteam.restore(d.index,d.steam);
      if(d.lv&&[-1,0,1,2].includes(d.lv.i)){
        g.lv=breadLevers.restore(d.index,card.start,d.lv);
      }else if(d.step==='lever')return fresh();
      return Object.assign(g,{resumed:true,index:d.index,card,step:d.step==='rope'?'try':d.step,cut:new Set(d.cut),
        selected:d.selected,question:d.question,answered:d.step==='compare'&&d.answered===true,
        requested:d.requested===true||!!g.lv?.hints,mistake:d.mistake===true,best:[1,2,3].includes(d.best)?d.best:0});
    }catch{return fresh()}
  }
  const cutting=g=>['offer','cut','compare'].includes(g.step);
  const levers=g=>['lever','turn','smiles'].includes(g.step);
  const message=g=>g.step==='steam'?'Pieci reizē. Tvaika pūķis.':g.step==='wind'?'Pieci reizē. Vēja burvestība.':levers(g)?'Pieci reizē. Sviras.':'Pieci reizē. '+(cutting(g)?'Pārgriez. Vai der viss klaips?':'Pierādi. Vai ar vienu regulatoru pietiek visiem?');
  // Shared with the original 180° tray turn. The oven stays fixed behind the moving layer.
  function rotateLayer(layer,angle){
    const timing={duration:720,easing:'ease-in-out'};
    layer.animate([1,.64,.78,.64,1].map((scale,j)=>({
      transform:'rotate('+angle*(1-j/4)+'deg) scale('+scale+')'
    })),timing);
    return timing;
  }
  function mount(root,s,onHelp,{names,drawings,level,zone}){
    // The transferred tray has its own cursor. The independent challenge stays intact.
    const g=s.moods.rudisFive||s.moods.five;
    const journal=s.moods.mystery;
    // Keep an unfinished standalone proof separate from the detective's tray.
    if(g!==s.moods.rudisFive&&!g.started){
      g.best=Math.max(g.best||0,s.moods.bestFive||0);
      if(g.restoreProof&&g.step==='try'&&journal.soloIndex>=0){
        g.index=journal.soloIndex;g.card=deck[g.index%deck.length];
        g.step='rope';g.resuming=true;g.route=journal.soloRoute;
        for(let i=-4;i<=4;i++)if(journal.soloTrials&(1<<(i+4)))g.attempts.add(i);
      }else if(journal.soloIndex>=0){journal.soloIndex=-1;breadSeason.save(journal)}
      g.started=true;
    }
    const {start,lazy,hidden,map}=g.card;
    const one=q=>root.querySelector(q);
    const all=q=>[...root.querySelectorAll(q)];
    const pic=t=>drawings[level(t)];
    const still=()=>!s.options.animate || document.documentElement.dataset.motion!=='on' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches;
    const defs=one('.b-defs');
    root.replaceChildren(defs);
    const panel=document.createElement('section');
    panel.className='bf';
    const usedHelp=()=>{
      if(!['wind','steam'].includes(g.step))g.requested=true;
      breadSeason.helpCard(journal,g.index);onHelp()};
    // A worked steam or fan example counts even if immediately closed.
    panel.addEventListener('click',e=>{
      const summary=e.target.closest('summary');
      if(summary&&!summary.parentElement.open&&summary.textContent.includes('Špikeris'))usedHelp();
    },true);
    root.append(panel);
    const linked=g===s.moods.rudisFive;
    function saveSteps(){
      if(!panel.isConnected)return;
      if(!linked){checkpoint(g);return;}
      if((g.step==='steam'||g.step==='lever')&&g.steam){
        const {steam,vent,mode,time,wipeAt,failures,solution}=g.steam;
        journal.rdBake={index:g.index,steam,vent,mode,time,wipeAt,failures,solution};
        if(g.step==='lever')journal.rdBake.lv=g.lv;
        breadSeason.save(journal);
      }else if(g.step!=='steam'&&journal.rdBake){
        journal.rdBake=null;breadSeason.save(journal);
      }
    }
    // The oven saves after its own state changes, including touch drags and automatic completion.
    for(const type of ['click','input','change'])panel.addEventListener(type,()=>{
      if(g.step!=='steam')queueMicrotask(saveSteps);
    },true);
    const live=document.createElement('div');
    live.className='rg-sr';live.setAttribute('role','status');live.setAttribute('aria-atomic','true');
    root.append(live);
    let idle;
    const say=text=>{live.textContent=text;};
    const btn=(cmd,caption,primary=false)=>'<button type="button" data-five="'+cmd+'"'+(primary?' class="bf-primary"':'')+'>'+caption+'</button>';
    const heading=(title,desc)=>'<div class="bf-kicker"><span>'+(cutting(g)?'5 / 5 · Pārgriez':levers(g)?'4 / 5 · Sviras':g.step==='steam'?(g===s.moods.rudisFive?'Turpinājums':'3 / 5 · Pieci reizē'):g.step==='wind'?'2 / 5 · Pieci reizē':'1 / 5 · Pierādi')+
      '</span><span>Karte '+(g.index+1)+'</span></div><h3 tabindex="-1">'+title+'</h3><div class="bf-intro">'+desc+'</div>';
    const found=()=>hidden.filter(i=>g.cut.has(i));
    const heatWord=t=>zone(t)==='in'?'Smaida':t>222?'Par karstu':'Par vēsu';
    function loaves(list,selectable=false){
      return '<div class="rg-tray">'+list.map((t,i)=>{
        const tag=selectable?'button':'div';
        const mark=g.cut.has(i)?(hidden.includes(i)?'Atrasts!':'Skatīts'):heatWord(t);
        const talking=[list.indexOf(Math.min(...list)),list.indexOf(Math.max(...list))].includes(i);
        const line=t<=215?'Brrr!':t<218?'Man salst!':t>=225?'Es svīstu!':t>222?'Karsti!':t===220?'Izcili!':'Labi!';
        const speech=talking && !selectable?'<em class="bf-talk">'+line+'</em>':'';
        const attr=selectable?' type="button" data-loaf="'+i+'" aria-pressed="'+(g.selected===i)+'"':'';
        // Tighten only the empty border of the artwork in the shared tray.
        const bun=pic(t).replace('0 0 184 127','6 2 172 123');
        return '<'+tag+attr+' class="rg-loaf" data-region="'+zone(t)+'">'+speech+'<span>'+names[i]+'</span>'+bun+
          '<b>'+fmt(t)+'°</b><small>'+mark+'</small></'+tag+'>';
      }).join('')+'</div>';
    }
    function offerHint(){
      const hints={
        rope:one('.rd-test')?.hidden?'Savieto kreiso mezglu ar 218°, pēc tam labo ar 222°.':'Salīdzini abu galu starpību ar joslas platumu.',
        length:'No lielākā skaitļa atņem mazāko. Salīdzini abus galus, nevis attālumu līdz 220°.',
        turn:'Satver plāts rokturi ar klikšķi vai Enter. Skaties, kurp aizceļo katrs klaips.',
        smiles:'Apskati Jāņa otro plāti. Arī tad, ja vidējais der, abi gali var atšķirties.',
        offer:'Izvēlies vienu klaipu vai ļauj pircējam nogaršot galu.',
        cut:found().length===2?'Abi slēpēji atrasti. Pamēģini izcept tos ar pagriezienu.':'Izpēti vēl nepārbaudītos klaipus. Salīdzini pirmo un trešo šķēli.',
        compare:'Aplūko viena slēpēja galus. Par cik grādiem saruka attālums starp tiem? Salīdzini ar vidējā izmaiņu.'
      };
      return '<div class="bf-help"><button type="button" data-five="hint" aria-expanded="'+g.tip+'">'+
        (g.tip?'Paslēpt mājienu':'Vajag mājienu?')+'</button><span id="bf-tip">'+(g.tip?hints[g.step]:'')+'</span></div>';
    }
    function activity(){
      clearTimeout(idle);
      if(g===s.moods.rudisFive||g.step==='steam'||g.step==='wind'||g.step==='rope'||g.tip||g.answered||g.lv?.won&&g.step==='lever')return;
      idle=setTimeout(()=>{
        if(!panel.isConnected)return;
        const tip=one('#bf-tip');if(!tip)return;
        tip.textContent='Ja vēlies, atver mājienu.';
        say(tip.textContent);
      },60000);
    }
    function oven(plan,turned){
      const spots=map.map(t=>'<span style="--heat:'+Math.abs(t-220)/12+'" class="'+(t>220?'hot':'cool')+'">'+t+'</span>').join('');
      const characters=plan.tins.map((tin,i)=>{
        const positions=turned?tin.cells.map(breadMath.rotate):tin.cells;
        const origin=Math.min(...positions),x=origin%6,y=Math.floor(origin/6);
        const w=breadMath.layouts[plan.key][i].v?2:3;
        const side=w===3?'wide':y===0?'top':'bottom';
        return '<div class="bf-tin" data-side="'+side+'" style="grid-area:'+(y+1)+' / '+(x+1)+' / span '+(6/w)+' / span '+w+
          '"><div class="bf-rider">'+pic((turned?tin.after:tin.before).avg)+'<b>'+names[i]+'</b></div></div>';
      }).join('');
      return '<div class="bf-oven"><div class="bf-grid" aria-hidden="true">'+spots+'</div><div class="bf-pans">'+characters+'</div></div>';
    }
    function turnView(){
      const turned=g.step==='smiles';
      const faces=start.tins.map(t=>(turned?t.after:t.before).avg);
      return (turned?heading('Pieci smaidi!','Pirmās 10 minūtes katrs cepās vienā vietā, nākamās 10 minūtes — pretējā.'):
        heading('Vai to var izdarīt, nepārbīdot nevienu grādu?','Abi iestatījumi atkal ir uz nulles.'))+'<div class="bf-furnace">'+oven(start,turned)+'<div class="bf-instruction">'+
        (turned?'<b>Visi pieci ir no 218 līdz 222 °C.</b><p>Vidējie der. Bet vai der viss klaips?</p>'+btn('offer','Pārgriez →',true):
        '<b>Temperatūras izmaiņa atkal ir 0 °C.</b><p>Pēc 10 no 20 minūtēm pagriez plāti. Krāsns karstās vietas paliks turpat.</p>'+
        btn('rotate','↻ Pagriezt plāti par 180°',true))+'</div></div>'+
        (turned?loaves(faces)+'<p class="bf-note">Pagrieziens izlīdzina to, ko citādi labo divas sviras.</p>':'')+(g.lv?.won?breadLevers.why(g.lv,start.key):'');
    }
    function turnAnimation(){
      const layer=one('.bf-pans');
      if(!layer || still() || !layer.animate)return;
      const timing=rotateLayer(layer,-180);
      all('.bf-rider').forEach(el=>el.animate([{transform:'rotate(180deg)'},{transform:'rotate(0deg)'}],timing));
    }
    function slices(tin,i){
      const after=g.step==='compare',r=after?tin.after:tin.before,was=tin.before;
      const tricky=hidden.includes(i);
      const first=was.parts[0],last=was.parts[2];
      const line=tricky?(Math.abs(first-220)>Math.abs(last-220)?first:last)>220?'Man karsti!':'Man auksti!':'Es taču teicu, ka esmu vienāds!';
      const diff=r.avg-was.avg;
      const change=diff===0?'Vidējais palika tāds pats.':'Vidējais '+(diff>0?'pieauga':'samazinājās')+' par '+deg(Math.abs(diff))+'.';
      const ends=r.gap===was.gap?'Galu starpība nemainījās':r.gap>was.gap?'Galu starpība pieauga':'Galu starpība saruka';
      const now=after?change+' '+ends+' ('+deg(was.gap)+' → '+deg(r.gap)+').':
        (g.bite?'Pircējs pagaršoja galu. ':'')+'«'+line+'»';
      const outside=r.parts.filter(v=>zone(v)!=='in');
      return '<div class="bf-cut"><div class="bf-slice-title"><strong>'+names[i]+'</strong><span>Vidējais · '+
        (after?deg(was.avg)+' → ':'')+'<b>'+deg(r.avg)+'</b></span></div><div class="bf-slices">'+
        r.parts.map((v,j)=>'<div class="bf-piece" data-region="'+zone(v)+'" data-face="'+level(v)+'"><small>'+
          ['Pirmais gals','Vidus','Otrs gals'][j]+'</small>'+pic(v)+'<strong>'+(after?'<span>'+fmt(was.parts[j])+'° → </span>':'')+fmt(v)+'°</strong></div>').join('')+
        '</div><div class="bf-note">'+now+(after?'': ' Galu starpība · '+deg(was.gap)+'.')+'</div>'+
        (tricky && span(was.parts)!==was.gap?'<div class="bf-limit">Pirms pagrieziena visaukstākais bija vidus. No tā līdz karstākajam galam bija '+deg(span(was.parts))+'.</div>':'')+
        (after?'<div class="bf-limit">'+(tricky?'Gali tagad ir gandrīz vienādi. ':'')+
          (outside.length?[...new Set(outside)].map(deg).join(' un ')+' vēl ir ārpus 218–222 °C joslas.':'Visas šķēles ir joslā.')+'</div>':'')+'</div>';
    }
    function comparison(){
      const i=g.selected,t=lazy.tins[i];
      if(g.answered){
        const score=g.requested?1:g.mistake?2:3;
        s.moods.bestFive=g.best=Math.max(score,g.best||0);
        return '<section class="bf-finish ov-result" tabindex="-1" aria-label="Pieci reizē rezultāts">'+
          '<div class="ov-path">✓ 1 Pierādi　✓ 2 Vējš　✓ 3 Tvaiks　✓ 4 Sviras　✓ 5 Pārgriez</div>'+
          '<h3>Abi slēpēji atrasti! '+breadTurn.stars(score)+'</h3><small>'+breadTurn.reason(score)+'</small>'+
          '<p>Vidējā temperatūra var paslēpt karstu un vēsu galu. Salīdzini abus galus!</p>'+
          '<div class="b-row"><button type="button" data-primary data-action="toTray">Uz «Plāts un grafiks» →</button>'+
          '<button type="button" data-action="new">Vēl viena karte</button></div></section>';
      }
      if(!hidden.includes(i))return '<div class="bf-actions">'+btn('returnHidden','Atpakaļ pie slēpēja')+'</div>';
      return '<div class="bf-quiz"><h4>Kas mainījās visvairāk?</h4><div class="bf-actions">'+
        btn('ends','Starpība starp galiem')+btn('avg','Vidējā temperatūra')+btn('same','Nekas')+'</div>'+
        (g.wrong?'<p class="bf-note">Vidējā izmaiņa · '+deg(Math.abs(t.after.avg-t.before.avg))+
        '. Galu starpības izmaiņa · '+deg(Math.abs(t.after.gap-t.before.gap))+'. Salīdzini abus skaitļus.</p>':'')+'</div>';
    }
    function cutView(){
      const offer=g.step==='offer',after=g.step==='compare',n=found().length,selected=g.selected;
      const list=lazy.tins.map(t=>(after?t.after:t.before).avg);
      const title=offer?'Kuri divi ir slēpēji?':after?'Ko izmainīja pagrieziens?':
        n===2?'Abi slēpēji atrasti!':n===1?'Vai ir vēl kāds?':'Kuru klaipu pārgriezīsi?';
      const intro=offer?'Divi rausīši slēpj ļoti atšķirīgus galus. Atrodi abus slēpējus.':
        after?'Izvēlies klaipu, lai salīdzinātu tās pašas šķēles pirms un pēc plāts pagrieziena.':
        n===2?'Tagad pagriez plāti un skaties, kas notiek ar galiem.':'Pieskaries klaipam. Meklē galus ar ļoti atšķirīgu temperatūru. Atrasti '+n+' no 2.';
      const buttons=offer?'<div class="bf-actions">'+btn('serve','Pasniegt')+btn('choose','Pārgriezt vienu',true)+'</div>':
        after?comparison():n===2?'<div class="bf-actions">'+btn('sliceTurn','↻ Pagriez plāti pusceļā',true)+'</div>':'';
      return heading(title,intro)+loaves(list,!offer)+(selected===null?'':slices(lazy.tins[selected],selected))+buttons;
    }
    let stopSteam;
    function render(focus){
      stopSteam?.();stopSteam=null;

      if(g.step==='try')g.step='rope';
      panel.dataset.phase=g.step;
      saveSteps();
      const nextOrder=root.closest('.b-tasting')?.querySelector('[data-action="new"]');
      if(nextOrder&& !panel.contains(nextOrder)){
        nextOrder.parentElement.hidden=!!g.answered;
        if(g.answered)nextOrder.removeAttribute('data-action');
      }
      if(nextOrder&&!panel.contains(nextOrder))nextOrder.textContent=['wind','steam'].includes(g.step)?'Cits pasūtījums':'Jauna kārta';
      if(g.step==='rope'||g===s.moods.rudisFive&&g.step==='wind'){
        breadRudis.mountFive(panel,s.moods.mystery,g,{pic,names,advance,linked:g===s.moods.rudisFive});
        if(g.step==='rope'&&g!==s.moods.rudisFive)panel.insertAdjacentHTML('beforeend',offerHint());
        if(focus){
          one('h3').focus({preventScroll:true});
          if(panel.getBoundingClientRect().top<0)panel.scrollIntoView({block:'start'});
        }
        say(one('h3').textContent);
        return;
      }
      if(g.step==='steam'){
        g.steam??=breadSteam.create(g.index);
        stopSteam=breadSteam.mount(panel,g.steam,{heading,btn,pic,names,still,say,usedHelp,save:saveSteps});
        if(g===s.moods.rudisFive)one('.bs-oven').insertAdjacentHTML('afterend',
          '<div class="rd-names">'+names.map(n=>'<b>'+n+'</b>').join('')+'</div><p class="rd-batch">Jauna partija. Tie paši pieci, tikai vēl mīkla.</p>');
      }else if(g.step==='wind'){
        g.wind??=breadWind.create(g.index,start);
        breadWind.mount(panel,g.wind,{heading,btn,pic,names,still,say});
      }else panel.innerHTML=g.step==='lever'?breadLevers.view(g,heading,btn,pic):(cutting(g)?cutView():turnView())+
        (g.answered?'':offerHint())+'<div class="bf-caption">Sejiņas rāda spēles temperatūras. Tās nenosaka maizes gatavību.</div>';
      const completed=g.step==='lever'&&g.lv.won?7:g.step==='compare'&&g.answered?8:0;
      if(completed){
        const feedback=breadSeason.note(journal,completed);
        const here=one(completed===7?'.lv-note':'.bf-finish');
        if(feedback)here.insertAdjacentHTML('beforeend','<span class="merit-help" role="status">'+feedback+'</span>');
        if(completed===7&&g.lv.gold)here.insertAdjacentHTML('beforeend','<span class="rd-badge">★ Atrisināts ar pirmo mēģinājumu</span>');
      }
      saveSteps();
      const guide=one('.lv-guide');
      if(guide)guide.ontoggle=()=>{if(guide.isConnected)g.lv.guide=guide.open;};
      if(focus){
        const el=one(focus)||one('h3');
        el.focus({preventScroll:true});
        const r=el.getBoundingClientRect();
        if(r.top<0||r.bottom>innerHeight)el.scrollIntoView({block:'nearest'});
      }
      say([one('h3').textContent,one('.bf-intro').textContent,one('.bf-note')?.textContent,
        one('.bf-finish')?.textContent,one('.bf-quiz')?.innerText].filter(Boolean).join(' '));
      activity();
    }
    function advance(step,focus='h3'){
      g.tip=false;g.wrong=0;g.step=step;g.feedback='';
      render(focus);
    }
    function reveal(i,bite=false){
      g.bite=bite;g.selected=i;g.wrong=0;
      if(hidden.includes(i)&&!g.cut.has(i))g.question=i;
      g.cut.add(i);
      advance(g.step==='compare'?'compare':'cut','[data-loaf="'+i+'"]');
      const area=one('.bf-cut');
      if(area.getBoundingClientRect().bottom>innerHeight)area.scrollIntoView({block:'nearest'});
    }
    panel.addEventListener('click',event=>{
      const button=event.target.closest('button');
      if(!button)return;
      activity();
      const {five:cmd,loaf}=button.dataset;
      if(loaf!==undefined){reveal(+loaf);return;}
      if(g.step==='wind'&&cmd==='windBack'){
        Object.assign(g,fresh({index:g.index},false),{wind:undefined,steam:undefined,savedProof:null});
        advance('try');return;
      }
      if(cmd==='showSteam'&&g.step==='wind'&&breadWind.evaluate(g.wind).won){advance('steam');return;}
      if(cmd==='steamBack'&&g.step==='steam'){advance('wind');return;}
      if(cmd==='showLevers'&&g.step==='steam'&&breadSteam.won(g.steam)){
        g.lv=breadLevers.create(g.index,start);
        g.lv.guide=g.index===0&&!s.moods.mystery.guideSeen;
        s.moods.mystery.guideSeen=true;breadSeason.save(s.moods.mystery);advance('lever');return;
      }
      if(g.step==='lever'){
        const l=g.lv;
        if(cmd?.startsWith('key')){
          const i=Number(cmd.slice(3));
          if(i!==l.i){
            if(l.hints===5)l.hints=1;
            l.i=i;l.pair=l.all=0;l.revealed=false;
          }
          render('[data-five="'+cmd+'"]');
          // Fit the tray and controls when choosing a lever. Never scroll on a miss.
          const top=one('.lv-tray').getBoundingClientRect().top;
          const bottom=one('[data-five=bake]').getBoundingClientRect().bottom;
          if(top<0||bottom>innerHeight){
            const space=innerHeight-(bottom-top);
            window.scrollBy({top:top-Math.min(72,space-4),behavior:'instant'});
          }
          say(one('.lv-note').textContent);return;
        }
        if(cmd==='lvhint'||(cmd==='lvsolve'&&breadLevers.available(l))){
          usedHelp();
          if(cmd==='lvsolve')breadLevers.solve(l);
          else l.hints=1;
          render('.lv-steps');
          say(one('.lv-steps').innerText);return;
        }
        if(cmd==='bake'){
          breadLevers.bake(l);
          if(!l.won&&l.i>=0)g.mistake=true;
          if(l.won){
            l.gold=breadSeason.cardMark(journal,g.index,'lever','solve');
            if(l.gold)journal.leverGold=true;
            breadSeason.award(journal,7,g.index);
          }else if(l.i>=0)breadSeason.cardMark(journal,g.index,'lever','miss');
          render(l.won?'[data-five=zero]':'[data-five=bake]');
          say(one('.lv-note').textContent);return;
        }
        if(cmd==='zero'&&l.won||cmd==='skip'&&g.index>=2){
          l.pair=l.all=g.shift=0;advance('turn');return;
        }
        return;
      }
      if(cmd==='hint'){
        g.tip=!g.tip;
        if(g.tip)usedHelp();
        one('.bf-help').outerHTML=offerHint();
        one('[data-five=hint]').focus({preventScroll:true});
        say(one('#bf-tip').textContent);activity();return;
      }
      if(cmd==='rotate'){advance('smiles');turnAnimation();}
      if(cmd==='offer')advance('offer');
      if(cmd==='serve')reveal(hidden[0],true);
      if(cmd==='choose')advance('cut','[data-loaf="0"]');
      if(cmd==='sliceTurn' && found().length===2){
        g.bite=false;
        // The last discovery stays relevant even after inspecting a normal loaf.
        g.selected=g.question??found().at(-1);
        advance('compare','[data-loaf="'+g.selected+'"]');
        one('.bf-quiz').scrollIntoView({block:'nearest',behavior:'instant'});
        if(!still())all('.bf-piece').forEach((el,j)=>el.animate(
          [{transform:'translateY(7px)',opacity:.55},{transform:'none',opacity:1}],{duration:320,delay:70*j}));
      }
      if(cmd==='returnHidden')reveal(g.question);
      if(cmd==='ends'&&hidden.includes(g.selected)){
        breadSeason.award(s.moods.mystery,8,g.index,g.selected);
        g.answered=true;advance('compare','.bf-finish');
      }
      if(cmd==='avg'||cmd==='same'){g.mistake=true;g.wrong=1;render('[data-five="'+cmd+'"]');}
    });
    panel.addEventListener('input',e=>{
      if(e.target.dataset.dial){
        const l=g.lv,n=e.target.valueAsNumber;
        l[e.target.dataset.dial]=n;l.revealed=false;
        // A manual change invalidates the “already set” message, never the help record.
        if(l.hints===5){
          l.hints=1;
          one('.lv-help').innerHTML=breadLevers.help(g,btn);
        }
        e.target.nextElementSibling.textContent=signed(n)+'°';
        one('.lv-tray').innerHTML=breadLevers.tray(l,pic);
        say(one('.lv-note').textContent);activity();return;
      }
    });
    render();
    return ()=>{stopSteam?.();clearTimeout(idle);};
  }
  return {fresh,resume,clear:()=>{try{sessionStorage.removeItem(key)}catch{}},card,deck,mount,message,rotateLayer};
})();

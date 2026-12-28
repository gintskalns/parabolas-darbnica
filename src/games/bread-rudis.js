// A guided route through the first detective case and the matching five-bun tray.
// The detective owns the result and the album. The wind challenge owns grading.
const breadRudis=(()=>{
  const center=220,lo=218,hi=222;
  const fmt=n=>String(n).replace('.',',').replace('-','−');
  const sign=n=>(n>0?'+':'')+fmt(n);
  const clamp=n=>Math.max(-4,Math.min(4,n));
  const sum=a=>a.reduce((total,t)=>total+t,0);
  const span=a=>Math.max(...a)-Math.min(...a);
  const save=s=>breadSeason.save(s);
  function cardFor(task){
    // Name order matters. A mirrored tray with the same five numbers is different.
    return breadFive.deck.findIndex(c=>c.start.tins.length===task.temp.length&&c.start.tins.every((tin,i)=>tin.before.avg===task.temp[i]));
  }
  function navigate(m,action){
    const s=m.mystery;
    if(s.num!==0)return false;
    if(action==='rd-transfer'){
      const task=breadSeason.firstCase(s);
      if(s.stage!=='won'||!breadSeason.matches(task,s.basket,0))return false;
      const index=cardFor(task);
      if(index<0)return false;
      if(!m.rudisFive){
        const g=breadFive.fresh({index});
        g.wind=breadWind.create(index,g.card.start);
        g.step=s.rdStep===2?'wind':'rope';
        g.wind.shift=s.rdHeat;
        g.wind.speed=g.step==='wind'||s.rdBake?s.rdFan:0;
        if(s.rdBake?.index===index){
          g.step='steam';g.steam=breadSteam.restore(index,s.rdBake);
          if(s.rdBake.lv){
            g.step='lever';g.lv=s.rdBake.lv;
            g.requested=!!g.lv.hints;g.mistake=g.lv.misses.some(n=>n>0);
          }
        }
        m.rudisFive=g;
      }
      // Remember whether the pupil came from the album or the graph.
      m.mode=1;
    }else if(action==='rd-exit'){
      m.rudisFive=null;s.rdStep=0;m.mode=1;
    }else if(action==='rd-restart'||action==='rd-next'){
      if(s.stage!=='won')return false;
      m.mode=0;m.rudisFive=null;breadSeason.reopen(s,action==='rd-next');
    }else if(['rd-chart','rd-classic'].includes(action)){
      m.mode=0;s.rdChart=action!=='rd-classic';s.rdStep=0;
      s.rdNormal=!s.rdChart;
    }else return false;
    m.thermometer=false;
    save(s);
    return true;
  }
  const link=(route,title,primary=false)=>'<button type="button" data-case="rd-'+route+'"'+
    (primary?' class="rd-next"':'')+'>'+title+'</button>';
  const control=(name,label,attrs='')=>'<button type="button" data-rd="'+name+'" '+attrs+'>'+label+'</button>';
  const slot=(value,missing)=>'<strong '+(missing?'class="rd-slot" data-rd-slot':'')+'>'+(value===null?'?':fmt(value)+'°')+'</strong>';
  function frame(parent,s,step,title,body,footer){
    const view=document.createElement('section');
    view.className='rd';view.dataset.part=step;
    view.innerHTML='<div class="rd-kicker">'+step+' / 3 · '+['Kur palika piektais?','Pieci reizē · Pierādi','Pieci reizē · Vēja burvestība'][step-1]+'</div>'+
      '<h3 tabindex="-1">'+title+'</h3><div class="rd-shelf" role="list" aria-label="Plāts"></div>'+
      '<div class="rd-tools"><b class="rd-goal"></b>'+control('formula','Risināt ar formulām','class="rd-gold" aria-controls="rd-rule"')+'</div>'+
      '<div id="rd-rule" hidden></div>'+body+
      '<div class="rd-reply" role="status" aria-atomic="true"></div>'+
      '<div class="rd-actions">'+footer+'</div>';
    parent.replaceChildren(view);
    const one=q=>view.querySelector(q);
    const reply=one('.rd-reply'),rule=one('#rd-rule'),toggle=one('[data-rd=formula]');
    function displayFormula(){
      rule.hidden=!s.rdFormula;
      toggle.setAttribute('aria-expanded',String(s.rdFormula));
      toggle.textContent=s.rdFormula?'Paslēpt formulu':'Risināt ar formulām';
    }
    toggle.onclick=()=>{s.rdFormula=!s.rdFormula;displayFormula();save(s);};
    displayFormula();
    function feedback(ok,text){
      reply.dataset.ok=ok;
      if(reply.textContent!==text)reply.textContent=text;
      if(view.contains(document.activeElement)&&!document.activeElement.matches('input,.rd-scale'))reply.scrollIntoView({block:'nearest'});
    }
    function shelf(values,{names,pic,crumbs},missing=-1){
      one('.rd-shelf').innerHTML=values.map((t,i)=>{
        const absent=i===missing;
        const drawing=absent?crumbs:pic(t);
        const label=names[i]+(absent?', meklējam':', '+fmt(t)+' °C, '+(t<lo?'par vēsu':t>hi?'par karstu':'smaida'));
        return '<div class="rd-bun" role="listitem" aria-label="'+label+'" '+(absent?'data-rd-slot':'')+'>'+
          drawing.replace('0 0 184 127','6 2 172 123')+'<span>'+names[i]+'</span>'+slot(t,absent)+'</div>';
      }).join('');
    }
    return {view,one,feedback,rule,shelf};
  }
  // Move the existing bun from its reflection to its own seat. No timer gates play.
  function jump(s,picture,shelf){
    if(!s.rdJump)return;
    s.rdJump=false;save(s);
    if(document.documentElement.dataset.motion!=='on'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const bun=shelf.lastElementChild.querySelector('svg');
    const a=picture.getBoundingClientRect(),b=bun.getBoundingClientRect();
    const x=a.x+a.width/2-b.x-b.width/2,y=a.y+a.height/2-b.y-b.height/2;
    const anim=bun.animate([{transform:'translate('+x+'px,'+y+'px) scale(.5)',opacity:0},
      {transform:'translate('+x+'px,'+y+'px) scale(.72)',opacity:1,offset:.36},
      {transform:'translate('+x/2+'px,'+(y/2-35)+'px) scale(.92)',offset:.68},
      {transform:'translateY(3px) scaleY(.95)',offset:.93},{transform:'none'}],{duration:1950,easing:'ease-in-out'});
    const skip=document.createElement('button');skip.type='button';skip.textContent='Izlaist ainu';
    skip.onclick=()=>anim.finish();picture.after(skip);anim.onfinish=()=>skip.remove();
  }
  function receipt(s){
    return (s.rdFirst?'<strong class="rd-badge">★ Atrasts ar pirmo mēģinājumu</strong> ':'')+
      'Svaru pārbaudes · '+s.tries+'　Grafika minējumi · '+s.rdTries;
  }
  // A group is made of one-degree blocks. Select two opposite groups or drag one onto another.
  function blocks(box,temps,names){
    let values,selected=-1,drag,ignore=false;
    const row=box.querySelector('.rd-block-row'),msg=box.querySelector('[role=status]');
    function render(message,focus){
      const net=sum(values.filter(Number.isFinite));
      row.innerHTML=values.map((v,i)=>v===null?'':v===0?'<span>'+names[i]+'<br>0°</span>':
        '<button type="button" data-block="'+i+'" data-side="'+(v<0?'minus':'plus')+'" aria-pressed="'+(i===selected)+'">'+
        names[i]+'<strong>'+sign(v)+'°</strong><span aria-hidden="true">'+'<i></i>'.repeat(Math.abs(v))+'</span></button>').join('');
      msg.textContent=message+' Kopā '+sign(net)+' °C.';
      if(focus)(row.querySelector('[aria-pressed=true]')||row.querySelector('button')||box.querySelector('[data-rd=restore]')).focus({preventScroll:true});
    }
    function reset(){
      values=temps.map(t=>t===null?null:t-center);selected=-1;
      render('Katrs klucītis ir 1 °C.');
    }
    function join(i,j){
      if(i<0||i===j||!values[i]||!values[j]||values[i]*values[j]>0){
        selected=selected===j?-1:j;return render(selected<0?'Atcelts.':'Izvēlies pretējo zīmi.',true);
      }
      const n=Math.min(Math.abs(values[i]),Math.abs(values[j]));
      values[i]-=Math.sign(values[i])*n;values[j]-=Math.sign(values[j])*n;selected=-1;
      render('Pazuda '+n+' pretēju klucīšu '+(n===1?'pāris.':'pāri.'),true);
    }
    row.onclick=e=>{
      const b=e.target.closest('button');
      if(b&&(!ignore||!e.detail))join(selected,+b.dataset.block);
      ignore=false;
    };
    row.onpointerdown=e=>{
      const b=e.target.closest('button');
      if(!b||e.button!==0||!e.isPrimary)return;
      ignore=false;drag={id:e.pointerId,x:e.clientX,y:e.clientY,b};
      row.setPointerCapture(e.pointerId);
    };
    row.onpointermove=e=>{
      if(!drag||e.pointerId!==drag.id)return;
      const x=e.clientX-drag.x,y=e.clientY-drag.y;
      if(Math.hypot(x,y)>6){
        ignore=true;
        drag.b.style.cssText='z-index:2;pointer-events:none;transform:translate('+x+'px,'+y+'px)';
      }
    };
    row.onpointercancel=row.onpointerup=row.onlostpointercapture=e=>{
      if(!drag||e.pointerId!==drag.id)return;
      const b=drag.b,i=+b.dataset.block;
      const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-block]');
      b.style.cssText='';drag=null;
      if(e.type==='pointerup'){
        if(!ignore)join(selected,i);
        else if(target&&row.contains(target))join(i,+target.dataset.block);
        ignore=true;
      }
    };
    box.querySelector('[data-rd=restore]').onclick=reset;
    reset();
  }
  function decimalProof(box,s,index){
    const inputs=[...box.querySelectorAll('input')],msg=box.querySelector('[role=status]');
    const check=()=>{
      const [shift,cold,hot,length]=inputs.map(el=>number(el.value));
      const equal=(a,b)=>a!==null&&Math.abs(a-b)<1e-10;
      let text;
      if(shift===null||Math.abs(shift)>4)text='Izvēlies skaitli no −4 līdz +4. Drīkst lietot komatu.';
      else if(!equal(cold,216+shift)||!equal(hot,224+shift))text='Pieskaiti s abiem galiem. Pārbaudi arī zīmi.';
      else if(!equal(length,hot-cold))text='Atņem vēsāko temperatūru no karstākās.';
      else{
        s.halfSolved=true;
        const earned=breadSeason.cardMark(s,index,'half','solve');
        if(earned)s.halfProof=true;
        breadSeason.award(s,6,index);
        text='✓ '+fmt(hot)+' − '+fmt(cold)+' = 8. Abiem pieskaitītais s atceļas.'+(earned?' Zelta maliņa ir burtnīcas 6. lapā!':'');
      }
      if(!text.startsWith('✓'))breadSeason.cardMark(s,index,'half','miss');
      msg.textContent=text;msg.scrollIntoView({block:'nearest'});
    };
    box.querySelector('button').onclick=check;
    box.onkeydown=e=>{if(e.key==='Enter'&&e.target.matches('input'))check()};
  }
  function extra(){
    return '<details class="rd-extra" hidden><summary>Pipara pusgrāds · pēc izvēles</summary>'+
      '<p>Pipars · «Regulators lec pa veselam grādam. Bet ja nu +1,5 izglābtu mūs abus?»</p>'+
      '<div>'+['Izvēlies s (−4 līdz +4)','Poga · 216 + s','Pipars · 224 + s','Virves garums'].map((name,i)=>
        '<label>'+name+'<input class="rd-field" inputmode="'+(i?'decimal':'text')+'" autocomplete="off"></label>').join('')+'</div>'+
      control('half-check','Pārbaudīt pusgrādu')+'<p role="status"></p></details>';
  }
  function mountCase(container,s,task,art){
    const parent=document.createElement('div');container.append(parent);
    const {view,one,feedback,rule,shelf}=frame(parent,s,1,'Cik grādu bija Rūdim?',
      '<div class="rd-bars" role="img"></div>'+
      '<div class="rd-prompt">Ievelc skaitli rūtiņā ar «?» vai pieskaries tam.</div>'+
      '<div class="rd-tiles" role="group" aria-label="Temperatūra piektajā vietā">'+
      Array.from({length:9},(_,i)=>216+i).map(n=>control('tile',n+' °C','data-deg="'+n+'"')).join('')+'</div>',
      '<details class="rd-more"><summary>Vairāk</summary>'+link('classic','← Pie detektīviem')+link('restart','Izmeklēt no sākuma')+'</details>'+link('transfer','Palīdzi Pogai →')+link('next','Nākamā lieta →',true)+'<button type="button" data-action="pauseCases">Pietiek šodienai</button>');
    view.append(one('[data-rd=formula]'),rule);
    one('.rd-kicker').textContent=s.alternate?'Patstāvīgi · jauna plāts':'Lieta 1 no 4 · Pazudušais';
    const {first,visible,temp}=task;
    const known=visible.map(i=>temp[i]);
    one('.rd-reply').insertAdjacentHTML('afterend','<details class="rd-blocks"><summary>Saliec novirzes · klucīši</summary>'+
      '<p>Uzvelc pozitīvos klucīšus uz negatīvajiem vai izvēlies abas grupas pēc kārtas. Viena pretēju zīmju pāra summa ir nulle.</p>'+
      '<div class="rd-block-row"></div><p role="status"></p>'+control('restore','Atlikt klucīšus vietā')+'</details>');
    blocks(one('.rd-blocks'),temp.map((t,i)=>i===first?null:t),art.names);
    const bars=one('.rd-bars'),next=one('[data-case=rd-transfer]');
    const classic=one('[data-case=rd-classic]');
    const tiles=[...view.querySelectorAll('[data-deg]')];
    function paint(){
      const found=s.stage==='won',guess=found?task.answer:s.rdGuess||null;
      // The unplaced fifth item never contributes to a bar or the displayed sum.
      const values=temp.map((t,i)=>i===first?guess:t);
      const deviations=values.map(t=>t===null?null:t-center);
      const difference=sum(deviations.filter(n=>n!==null));
      shelf(values,art,found?-1:first);
      one('.rd-goal').textContent='Mērķis · vidēji 220 °C. Grafikā redzi novirzes.';
      // Keep the equality true even after the pupil tests an incorrect value.
      const wrong=guess!==null&&!found;
      rule.innerHTML='<p class="rd-guide">Saskaiti četru redzamo rausīšu sākuma temperatūras. No visu piecu summas (5 × 220 °C) atņem šo summu, lai atrastu Rūda temperatūru.</p>'+
        '<span>'+temp.length+' × '+center+' − ('+known.join(' + ')+')</span>'+
        '<span class="rd-result">'+(wrong?'≠':'=')+' <b data-rd-slot data-wrong="'+wrong+'">'+(guess??'?')+'</b> °C</span>';
      bars.setAttribute('aria-label','Novirzes no 220 °C. '+deviations.map((d,i)=>art.names[i]+' '+(d===null?'nav zināms':sign(d)+' °C')).join(', '));
      bars.innerHTML=deviations.map((d,i)=>{
        const side=d<0?'top':'bottom',height=Math.abs(d)*10;
        const bar=d===null?'<b class="rd-empty">?</b>':'<i style="'+side+':50%;height:'+Math.max(3,height)+'px"></i>'+
          '<b style="'+side+':calc(50% + '+(height+2)+'px)">'+sign(d)+'</b>';
        return '<div data-side="'+(d<0?'cold':d>0?'hot':'zero')+'" '+(i===first&&!found?'data-rd-slot':'')+'>'+bar+'</div>';
      }).join('');
      bars.insertAdjacentHTML('beforeend','<span class="rd-zero">220°</span>');
      one('.rd-blocks').hidden=found;
      const more=one('.rd-more');
      if(found)more.append(classic);else more.before(classic);
      more.hidden=!found;next.hidden=!found;
      one('[data-case=rd-next]').hidden=one('[data-action=pauseCases]').hidden=!found;
      one('[data-case=rd-restart]').hidden=!found;
      if(found){
        bars.hidden=true;
        bars.insertAdjacentHTML('beforebegin','<div class="rd-mirror"><div class="rd-reflection">'+art.mirror+'</div><strong>Poga · «Vidēji ir 220 °C. Kāpēc es vēl salstu?»</strong></div>');
      }
      let recap=one('.rd-recap');
      if(found&&!recap)one('.rd-actions').insertAdjacentHTML('beforebegin','<div class="rd-recap">'+receipt(s)+(s.pages&1&&breadSeason.note(s,1)?' · '+breadSeason.note(s,1):'')+'</div>');
      classic.textContent=found?'Lietas iznākums un albums':'← Meklēt ar regulatoru';
      one('.rd-tiles').hidden=found;
      one('.rd-prompt').hidden=found;
      tiles.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.deg)===guess)));
      if(found)jump(s,one('.rd-reflection'),one('.rd-shelf'));
      feedback(found,found?'✓ Pareizi! Rūdis '+(s.alternate?'uz palodzes':'pie spoguļa')+' · «'+art.quote(task.answer)+'»':
        guess===null?'Saskaiti četru stabiņu novirzes ar to zīmēm. Kāda temperatūra vajadzīga Rūdim, lai visu piecu noviržu summa būtu 0 °C?':
        'Noviržu summa ir '+sign(difference)+' °C. '+(s.rdTries<2?'':difference<0?'Pietrūkst '+fmt(-difference)+' °C. Izvēlies lielāku skaitli.':'Par '+fmt(difference)+' °C vairāk. Izvēlies mazāku skaitli.'));
    }
    function choose(n){
      if(s.stage==='won')return;
      breadSeason.guessRudis(s,n);
      paint();
      if(s.stage!=='won')one('.rd-reply').scrollIntoView({block:'nearest'});
      if(s.stage==='won'){
        one('[data-case=rd-next]').focus({preventScroll:true});
        one('.rd-actions').scrollIntoView({block:'nearest'});
      }
    }
    paint();
    return bindTiles(view,tiles,choose);
  }

  // Pointer capture keeps a moving tile attached to a finger. A tap and Enter use
  // the normal button click. A cancelled drag is never graded as an answer.
  function bindTiles(view,tiles,choose){
    let drag=null,suppress=false;
    const target=e=>{
      const slot=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-rd-slot]');
      return slot&&view.contains(slot);
    };
    for(const button of tiles){
      const value=Number(button.dataset.deg);
      button.onclick=e=>{if(!e.detail||!suppress)choose(value);suppress=false;};
      button.onpointerdown=e=>{
        if(e.button!==0||!e.isPrimary||drag)return;
        suppress=false;drag={id:e.pointerId,x:e.clientX,y:e.clientY,value};
        button.setPointerCapture(e.pointerId);
      };
      button.onpointermove=e=>{
        if(drag?.id!==e.pointerId)return;
        if(!drag.tile){
          if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
          drag.tile=document.createElement('span');
          drag.tile.className='rd-float';drag.tile.textContent=button.textContent;
          drag.tile.setAttribute('aria-hidden','true');view.append(drag.tile);
        }
        const rect=view.getBoundingClientRect();
        drag.tile.style.left=Math.max(36,Math.min(rect.width-36,e.clientX-rect.left))+'px';
        drag.tile.style.top=(e.clientY-rect.top)+'px';
        view.classList.toggle('rd-over',Boolean(target(e)));
      };
      button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{
        if(drag?.id!==e.pointerId)return;
        const moved=Boolean(drag.tile);
        drag.tile?.remove();drag=null;
        view.classList.remove('rd-over');suppress=moved||e.type==='pointercancel';
        if(moved&&e.type==='pointerup'&&target(e))choose(value);
      };
    }
    return ()=>{drag?.tile?.remove();drag=null;};
  }

  // 212...228 covers every endpoint of this tray at all nine heat settings.
  function scale(){
    const ticks=[212,lo,center,hi,228].map(n=>'<span style="left:'+((n-212)/16*100)+'%">'+n+'°</span>').join('');
    return '<div class="rd-scale" role="slider" tabindex="0" aria-label="Virve · maini siltumu visiem pieciem" aria-valuemin="-4" aria-valuemax="4">'+
      '<div class="rd-track"><div class="rd-band"></div><div class="rd-cord"></div><b class="rd-low"></b><b class="rd-high"></b>'+
      '<div class="rd-axis">'+ticks+'</div></div></div>'+
      '<div class="rd-adjust"><label for="rd-heat">Siltums <output for="rd-heat"></output></label>'+
      control('minus','−','aria-label="Samazināt siltumu"')+'<input id="rd-heat" type="range" min="-4" max="4" step="1">'+
      control('plus','+','aria-label="Palielināt siltumu"')+'</div>';
  }
  function bindScale(one,w,paint,settle=()=>{}){
    const rope=one('.rd-scale'),slider=one('#rd-heat');
    let drag=null,wait;
    const stop=()=>{clearTimeout(wait);if(rope.isConnected&&rope.offsetWidth)settle()};
    const pause=()=>{clearTimeout(wait);wait=setTimeout(stop,460)};
    function set(n){
      const adjusted=clamp(n);
      if(w.shift===adjusted)return;
      w.shift=adjusted;paint();pause();
    }
    slider.oninput=()=>set(slider.valueAsNumber);
    // A slow continuous drag can stay within a single rounded degree. Measure
    // inactivity from the latest physical movement, even when the value is unchanged.
    slider.onpointermove=e=>{if(e.buttons&1)pause()};
    slider.onpointerup=stop;
    slider.onkeyup=stop;
    slider.onpointercancel=()=>clearTimeout(wait);
    for(const by of [-1,1]){
      const button=one(by<0?'[data-rd=minus]':'[data-rd=plus]');
      button.onclick=()=>{set(w.shift+by);stop();if(button.disabled)slider.focus({preventScroll:true});};
    }
    rope.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      drag={x:e.clientX,id:e.pointerId,from:w.shift,width:one('.rd-track').getBoundingClientRect().width};
      rope.setPointerCapture(e.pointerId);
      rope.focus({preventScroll:true});
    };
    rope.onpointermove=e=>{
      if(drag?.id!==e.pointerId)return;
      set(drag.from+Math.round(16*(e.clientX-drag.x)/drag.width));
      pause();
    };
    rope.onpointerup=()=>{if(drag)stop();drag=null};
    rope.onpointercancel=()=>{drag=null;clearTimeout(wait)};
    rope.onkeyup=()=>stop();
    rope.onkeydown=e=>{
      const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:1,ArrowDown:-1,Home:-8,End:8};
      if(!Object.hasOwn(delta,e.key))return;
      e.preventDefault();set(w.shift+delta[e.key]);
    };
  }
  function setScale(one,w,values){
    const low=Math.min(...values),high=Math.max(...values);
    const track=one('.rd-track'),rope=one('.rd-scale'),slider=one('#rd-heat');
    track.style.setProperty('--from',(low-212)*6.25+'%');
    track.style.setProperty('--to',(high-212)*6.25+'%');
    one('.rd-low').textContent=fmt(low)+'°';
    one('.rd-high').textContent=fmt(high)+'°';
    rope.setAttribute('aria-valuenow',String(w.shift));
    rope.setAttribute('aria-valuetext','Siltums '+sign(w.shift)+' °C. Virve no '+fmt(low)+' līdz '+fmt(high)+' °C.');
    slider.value=w.shift;slider.setAttribute('aria-valuetext',sign(w.shift)+' °C');
    one('output').textContent=sign(w.shift)+' °C';
    one('[data-rd=minus]').disabled=w.shift===-4;
    one('[data-rd=plus]').disabled=w.shift===4;
  }
  // One condition for page 6 and for continuing, in both entrances.
  const proven=(p,size)=> (p.knots===3||p.length===size&&p.band===hi-lo)&&
    p.change===2&&p.enough===2&&size>hi-lo;
  const fields={knots:'Knots',length:'Span',band:'Band',change:'Change',enough:'Enough',route:'Route',shift:'Heat'};
  function mountProof(panel,s,g,{pic,names,advance,linked}){
    const key=linked?'rd':'solo';
    const base=g.card.start.tins.map(t=>t.before.avg),size=span(base);
    const min=Math.min(...base),max=Math.max(...base);
    const p=Object.fromEntries(Object.entries(fields).map(([field,k])=>[field,s[key+k]]));
    // The old two routes share their saved fields. The route now just opens the equations.
    if(!linked){
      if(!g.resuming)Object.assign(p,g.savedProof||{knots:0,length:-1,band:-1,change:0,enough:0,shift:0,route:1});
      g.savedProof=p;g.resuming=false;
    }else{
      s.rdStep=1;s.rdProof||=2;
    }
    const group=(id,items)=>'<div class="rd-options" role="group" aria-labelledby="rd-query">'+
      items.map((item,i)=>control(id,item,'data-proof-choice="'+(i+1)+'"')).join('')+'</div>';
    const {view,one,feedback,rule,shelf}=frame(panel,s,2,'Mēģini ielikt visu virvi zaļajā joslā.',
      scale()+'<div class="rd-pins"><span></span><span></span></div>'+
      '<div class="rd-math"></div><div class="rd-test"><strong id="rd-query" tabindex="-1"></strong>'+
      group('change',['Kļuva īsāka','Palika tāda pati','Kļuva garāka'])+group('enough',['Jā, ietilps','Nē, neietilps'])+'</div>',
      (linked?link('chart','← Pie Rūda'):'')+control('continue',linked?'Izmēģināt ventilatoru →':'Vēja burvestība →','class="rd-next"'));
    if(!linked)one('.rd-kicker').textContent='1 / 5 · Pierādi · Karte '+(g.index+1);
    const next=one('[data-rd=continue]'),toggle=one('[data-rd=formula]');
    one('.rd-goal').textContent='Josla 218–222 °C';
    one('.rd-actions').insertAdjacentHTML('afterend',extra());
    decimalProof(one('.rd-extra'),s,g.index);
    const label=v=>names.filter((_,i)=>base[i]===v).join(' un ');
    const cold=label(min),hot=label(max);
    const field=(id,name,a,b)=>'<label>'+name+' · '+a+' − '+b+' = <input class="rd-field" aria-label="'+name+'" id="rd-'+id+'" inputmode="numeric" maxlength="2" autocomplete="off" placeholder="?"><span aria-live="polite"></span></label>';
    rule.innerHTML='<p class="rd-guide">Virves garums ir starpība starp karstākā un vēsākā rausīša sākuma temperatūru. Joslas platums ir starpība starp 222 °C un 218 °C.</p>'+field('length','Virve',max,min)+field('band','Josla',hi,lo);
    const groups=view.querySelectorAll('.rd-options');
    const diff=n=>(max+n)+' − '+(min+n)+' = '+size+' °C';
    function paint(){
      const low=min+p.shift,high=max+p.shift,list=base.map(t=>t+p.shift);
      if(low===lo)p.knots|=1;
      if(high===hi)p.knots|=2;
      shelf(list,{names,pic});setScale(one,p,list);
      const pins=one('.rd-pins').children;
      [cold+' pie 218°',hot+' pie 222°'].forEach((label,i)=>{
        const earned=!!(p.knots&(1<<i));
        pins[i].classList.toggle('bf-ok',earned);pins[i].textContent=(earned?'✓ ':'')+label;
      });
      const evidence=p.knots===3||p.length===size&&p.band===hi-lo;
      const yes=proven(p,size),numbers=p.route===2;
      rule.hidden=!numbers;
      toggle.setAttribute('aria-expanded',String(numbers));
      toggle.textContent=numbers?'Paslēpt formulas':'Risināt ar formulām';
      for(const [id,n] of [['length',size],['band',hi-lo]]){
        const el=one('#rd-'+id),right=p[id]===n;
        el.nextElementSibling.textContent=right?'✓':'';
        el.setAttribute('aria-invalid',String(p[id]>=0&&!right));
      }
      one('.rd-math').textContent=evidence?diff(p.shift):'';
      one('.rd-test').hidden=!evidence||yes;
      groups[0].hidden=p.change===2;groups[1].hidden=p.change!==2;
      one('#rd-query').textContent=p.change===2?'Virve ir '+size+' °C gara, josla ir 4 °C plata. Vai virve var ietilpt?':'Kas notika ar virves garumu, kad mainīji siltumu?';
      const moved=p.shift||lo-min;
      let message;
      if(yes)message='✓ Pierādīts! Ar siltumu vien nepietiek. Virvi var saīsināt vējš.';
      else if(evidence&&p.change===2&&p.enough===1)message='Pamēģini! Kad '+cold+' ir pie 218°, '+hot+' ir pie '+(lo+size)+'°.';
      else if(evidence&&p.change&&p.change!==2)message='Sākumā '+diff(0)+'. Pēc '+sign(moved)+' °C arī '+diff(moved)+'.';
      else if(numbers&&!evidence)message=p.length>=0&&p.length!==size?'Virves garums atšķiras par '+Math.abs(p.length-size)+' °C. Atņem vēsāko no karstākā.':
        p.band>=0&&p.band!==hi-lo?'Joslas platums atšķiras par '+Math.abs(p.band-(hi-lo))+' °C. Atņem 218 no 222.':'Ieraksti abas starpības.';
      else{
        const details=[low<lo?cold+' ir par '+(lo-low)+' °C par vēsu':cold+' ir joslā',
          high>hi?hot+' ir par '+(high-hi)+' °C par karstu':hot+' ir joslā'];
        message=details.join(', ')+'.'+(evidence?'':!(p.knots&1)?' Pieliec kreiso galu pie 218°.':' Pieliec labo galu pie 222°.');
      }
      for(const [field,k] of Object.entries(fields))s[key+k]=p[field];
      if(!linked)s.soloIndex=g.index;
      panel.dispatchEvent(new CustomEvent('breadprogress',{bubbles:true}));
      if(yes&&(!(s.pages&32)||s.helpPages&32))breadSeason.award(s,6,g.index);else save(s);
      if(yes&&breadSeason.note(s,6))message+=' '+breadSeason.note(s,6);
      one('.rd-extra').hidden=!yes;next.hidden=!yes;
      feedback(yes,message);
      if(view.contains(document.activeElement)&&one('.rd-reply').getBoundingClientRect().bottom>innerHeight)
        one('.rd-reply').scrollIntoView({block:'nearest',behavior:'instant'});
    }
    for(const id of ['length','band']){
      const el=one('#rd-'+id);
      el.value=p[id]<0?'':String(p[id]);
      // Count submitted fields, not the first digit of a multi-digit answer.
      el.onchange=()=>{if(p[id]>=0&&p[id]!== (id==='length'?size:hi-lo))g.mistake=true};
      el.oninput=()=>{p[id]=/^\d{1,2}$/.test(el.value)?Number(el.value):-1;paint()};
    }
    toggle.onclick=()=>{p.route=p.route===2?1:2;paint();one(p.route===2?'#rd-length':'.rd-scale').focus({preventScroll:true})};
    for(const button of view.querySelectorAll('[data-proof-choice]'))button.onclick=()=>{
      const k=button.dataset.rd;
      p[k]=Number(button.dataset.proofChoice);
      if(p[k]!==2)g.mistake=true;
      if(k==='change')p.enough=0;
      paint();
      if(p[k]===2)(next.hidden?one('#rd-query'):next).focus();
    };
    bindScale(one,p,paint);
    next.onclick=()=>{
      if(!proven(p,size))return;
      if(linked)g.wind.shift=p.shift;
      else{s.soloIndex=-1;save(s);g.shift=0}
      advance('wind');
    };
    paint();
    if(one('.rd-reply').getBoundingClientRect().bottom>innerHeight)view.scrollIntoView({block:'start',behavior:'instant'});
  }
  // Magnitudes are deliberately strict: 50 alone is not the fraction 0.5.
  function number(raw){
    const t=raw.trim().replace(',','.').replace('−','-');
    return /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(t)&&Number.isFinite(+t)?+t:null;
  }
  function factor(raw){
    const t=raw.trim();
    if(t.endsWith('%')){const n=number(t.slice(0,-1));return n===null?null:n/100}
    if(!t.includes('/'))return number(t);
    const parts=t.split('/').map(number);
    return parts.length===2&&parts[0]!==null&&parts[1]>0?parts[0]/parts[1]:null;
  }
  // Draw only the four reachable fan settings using the same sampler as the laboratory.
  function windGraph(box,w,names,pick){
    let series=0,shown=false,forecast=null;
    const one=q=>box.querySelector(q);
    box.innerHTML='<summary>Piecas līnijas · prognozē virves galus</summary>'+
      '<p>Izvēlies vēju. Ja vēlies, pirms grafika atklāšanas prognozē abus galus pie pašreizējā siltuma.</p>'+
      '<div class="rd-predict"><label>Vējš <select>'+[0,1,2,3].map(i=>'<option value="'+i+'">'+i*25+' %</option>').join('')+
      '</select></label><label>Vēsākais (°C)<input class="rd-field" inputmode="decimal"></label>'+
      '<label>Karstākais (°C)<input class="rd-field" inputmode="decimal"></label>'+control('plot','Atklāt grafiku')+'</div>'+
      '<p class="rd-compare" role="status"></p><div class="rd-chart" hidden><b>Temperatūra (°C)</b><div class="rd-graph"></div>'+
      '<div class="rd-legend">'+names.map((n,j)=>'<button type="button" data-rdline="'+j+'" style="--line:'+breadLab.colors[j]+'">'+n+'</button>').join('')+'</div></div>';
    const graph=one('.rd-graph'),select=one('select'),reply=one('.rd-compare');
    const order={temps:w.base,wet:12,dry:12};
    function draw(){
      if(!box.open||box.hidden||!shown)return;
      const p={...breadBatches.initial(),speed:w.speed,shift:w.shift};
      const temps=breadBatches.evaluate(order,p).temps;
      const plot=breadLab.graph(order,p,0,series,graph.clientWidth);
      graph.innerHTML=plot.html;
      graph.onclick=e=>{
        const dot=e.target.closest('circle');
        if(!dot)return;
        const i=Math.round((Number(dot.getAttribute('cx'))-plot.left)*3/(plot.end-plot.left));
        series=+dot.dataset.series;pick(i);draw();
      };
      box.querySelectorAll('[data-rdline]').forEach((el,j)=>{
        el.setAttribute('aria-pressed',String(j===series));
        el.textContent=names[j]+' '+fmt(temps[j])+'°';
        el.onclick=()=>{series=j;draw()};
      });
      const ends=[Math.min(...temps),Math.max(...temps)];
      const compare=forecast&&forecast.speed===w.speed&&forecast.shift===w.shift;
      reply.textContent='Vējš '+w.speed*25+' % · siltums '+sign(w.shift)+' °C · gali '+ends.map(fmt).join(' un ')+' °C.'+
        (compare?(ends.every((v,i)=>v===forecast.ends[i])?' ✓ Abi gali prognozēti pareizi!':' Tava prognoze bija '+forecast.ends.map(fmt).join(' un ')+' °C.'):'');
    }
    function hide(){shown=false;one('.rd-chart').hidden=true;reply.textContent='';}
    select.onchange=hide;
    one('[data-rd=plot]').onclick=()=>{
      const ends=[...box.querySelectorAll('input')].map(el=>el.value.trim());
      const speed=Number(select.value);
      if(ends.some(Boolean)&&ends.some(v=>number(v)===null)){reply.textContent='Ievadi abus galus vai atstāj abas rūtiņas tukšas.';return;}
      forecast=ends.some(Boolean)?{ends:ends.map(number),speed,shift:w.shift}:null;
      shown=true;one('.rd-chart').hidden=false;
      pick(speed);draw();
      reply.scrollIntoView({block:'nearest'});
    };
    box.ontoggle=draw;
    return covered=>{
      box.hidden=covered;
      if(covered)hide();
      else if(shown){select.value=String(w.speed);draw();}
    };
  }
  function mountFive(panel,s,g,ui){
    if(g.step==='rope')return mountProof(panel,s,g,ui);
    const {pic,names,advance}=ui,w=g.wind,size=span(w.base);
    s.rdStep=2;w.speed=s.rdFan;
    const {view,one,feedback,rule,shelf}=frame(panel,s,3,'Kāds ir vājākais vējš, lai visi pieci smaidītu?',
      '<div class="rd-pair">'+control('try','Izmēģināt')+control('plan','Vispirms aprēķināt')+'</div>'+
      '<div class="rd-prompt">ΔT ir virves garums. Florence lūdz piecus smaidus un plānu garoziņu.</div>'+
      '<div class="rd-speeds" role="group" aria-label="Ventilatora stiprums">'+[0,1,2,3].map(i=>control('fan',i*25+' %','data-speed="'+i+'"')).join('')+'</div>'+
      '<div class="rd-towel"><strong>Ventilators zem dvieļa</strong><div>'+size+' × (1 − <input class="rd-field" aria-label="Vēja daļa" id="rd-factor" maxlength="16" placeholder="v">) = '+
      '<input class="rd-field" inputmode="decimal" aria-label="Jaunais virves garums" id="rd-gap" maxlength="8" placeholder="?"> °C</div>'+
      control('check','Pārbaudīt aprēķinu')+'</div><div class="rd-live">'+scale()+'</div>',
      control('back','← Pie virves')+link('next','Nākamā lieta')+control('continue','Nākamais stāsts: Tvaika pūķis','class="rd-next"'));
    const fans=[...view.querySelectorAll('button[data-speed]')],next=one('[data-rd=continue]');
    one('.rd-actions').insertAdjacentHTML('beforebegin','<div class="rd-finish" hidden></div>');
    one('.rd-actions').insertAdjacentHTML('afterend','<details class="rd-lines"></details>');
    const plot=windGraph(one('.rd-lines'),w,names,i=>{
      s.rdPlan=false;
      if(i===2){s.rdTested=true;breadSeason.cardMark(s,g.index,'wind','miss');}
      w.speed=i;paint();
    });
    function paint(error=''){
      const covered=s.rdPlan&&s.rdChecked!==s.rdChoice;
      const r=breadWind.evaluate(w),ok=!covered&&r.won;
      const chosen=s.rdPlan?s.rdChoice:w.speed;
      shelf(covered?w.base.map(t=>t+w.shift):r.temps,{names,pic});
      one('.rd-goal').textContent=covered?'Pirms vēja · siltums '+sign(w.shift)+' °C':'Josla 218–222 °C · Smaida '+r.smiles+' no 5';
      one('.rd-towel').hidden=!covered;one('.rd-live').hidden=covered;
      if(!covered)setScale(one,w,r.temps);
      rule.innerHTML='<p class="rd-guide">'+(covered?'Ventilatora stiprumu procentos dali ar 100. Rezultātu ievadi pirmajā rūtiņā, bet jauno starpību grādos ievadi otrajā.':'No augstākās sākuma temperatūras atņem zemāko. Iegūto starpību reizini ar atlikumu iekavās.')+'</p>ΔT = '+size+' × (1 − '+(covered?'▢':fmt(w.speed/4))+') = '+(covered?'▢':fmt(r.spread))+' °C';
      fans.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===chosen)));
      one('[data-rd=try]').setAttribute('aria-pressed',String(!s.rdPlan));
      one('[data-rd=plan]').setAttribute('aria-pressed',String(s.rdPlan));
      next.hidden=!ok;one('[data-case=rd-next]').hidden=!ok;
      const finish=one('.rd-finish');finish.hidden=!ok;
      one('.rd-cord').classList.toggle('rd-crown',ok&&s.rdGilt);
      if(ok)finish.innerHTML=(s.rdGilt?'<strong class="rd-badge">★ Aprēķināts pirms vēja</strong> ':'')+
        '✓ Pieci smaidi un plāna garoziņa!<br>Burtnīca · 6. lapa · Regulators pārbīda virvi, vējš to saīsina.';
      let msg;
      if(covered)msg=error||'Izvēlies vēju un aprēķini jauno virves garumu.';
      else if(s.rdPlan)msg=[
        'Aprēķins pareizs. Bez vēja virve paliek 8 °C gara.',
        'Aprēķins pareizs. 6 °C virve joslā vēl neietilpst.',
        ok?'Aprēķins pareizs, un pasūtījums izpildīts!':'Aprēķins pareizs. Virve ir pietiekami īsa, tagad pārbīdi to joslā.',
        w.shift?'Aprēķins pareizs, bet garoziņa ir bieza.':'Aprēķins pareizs, un visi pieci smaida. Bet garoziņa ir bieza, un Florence lūdza plānu.'
      ][w.speed];
      else msg=ok?'Pasūtījums izpildīts!':!r.crustOK?'Garoziņa ir bieza. Vai der arī vājāks vējš?':
        r.spread>hi-lo?'Virve ir '+fmt(r.spread)+' °C gara. Pamēģini stiprāku vēju.':
        w.shift>0?'Samazini siltumu, lai labais gals būtu joslā.':'Palielini siltumu, lai kreisais gals būtu joslā.';
      feedback(ok||s.rdPlan&&!covered,msg);
      plot(covered);
      s.rdHeat=w.shift;s.rdFan=w.speed;save(s);
      panel.dispatchEvent(new CustomEvent('breadprogress',{bubbles:true}));
      if(ok&&view.contains(document.activeElement))next.scrollIntoView({block:'nearest'});
    }
    function cover(i){
      s.rdChoice=i;s.rdChecked=-1;one('#rd-factor').value=one('#rd-gap').value='';paint();
    }
    bindScale(one,w,()=>paint());
    one('[data-rd=plan]').onclick=()=>{s.rdPlan=true;cover(w.speed)};
    one('[data-rd=try]').onclick=()=>{s.rdPlan=false;paint()};
    fans.forEach((b,i)=>b.onclick=()=>{
      if(s.rdPlan)return cover(i);
      if(i===2){s.rdTested=true;breadSeason.cardMark(s,g.index,'wind','miss');}
      w.speed=i;paint();
    });
    const wrongWind=text=>{breadSeason.cardMark(s,g.index,'wind','miss');paint(text)};
    const check=()=>{
      const i=s.rdChoice;
      if(factor(one('#rd-factor').value)!==i/4)return wrongWind('Pārvērt izvēlētos procentus daļā no viena veselā.');
      if(number(one('#rd-gap').value)!==size*(1-i/4))return wrongWind('Vispirms atņem vēja daļu no 1, tad reizini ar sākuma garumu.');
      if(i===2&&!s.rdTested&&breadSeason.cardMark(s,g.index,'wind','solve'))s.rdGilt=true;
      w.speed=i;s.rdChecked=i;paint();fans[i].focus({preventScroll:true});
    };
    one('[data-rd=check]').onclick=check;
    one('.rd-towel').onkeydown=e=>{if(e.key==='Enter'&&e.target.matches('input'))check()};
    one('[data-rd=back]').onclick=()=>advance('rope');
    next.onclick=()=>{if(next.hidden||!breadWind.evaluate(w).won)return;s.rdStep=0;save(s);advance('steam')};
    paint();
  }
  return {receipt,cardFor,navigate,mountCase,mountFive,jump,proven,number,factor};
})();

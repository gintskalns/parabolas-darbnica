// Optional practice uses only numbers the pupil has already uncovered.
const breadPractice=(()=>{
  // Each prompt describes one step, not the whole solution. No answer is evaluated.
  const plus=['Apvienot visus mērījumus vienā summā','+','Katru mērījumu pieskaita vienu reizi, arī tad, ja skaitļi atkārtojas.','Vai visi mērījumi nonāks vienā kopējā summā?'];
  const average=['No summas un mērījumu skaita iegūt vidējo','÷','Sadali kopējo summu tik vienādās daļās, cik bija mērījumu.','Iedomājies, ka summa jāsadala vienādi starp visiem.'];
  const span=['Atrast, par cik grādiem karstākais atšķiras no vēsākā','−','No augstākās temperatūras atņem zemāko.','Meklē attālumu starp diviem punktiem uz skalas.'];
  const total=['No vidējās temperatūras iegūt visu piecu temperatūru summu','×','Vidējā temperatūra jāņem tik reižu, cik ir rausīšu.','Kā vienā darbībā aizstāt viena skaitļa atkārtotu saskaitīšanu?'];
  const missing=['No visu piecu summas atrast Rūda temperatūru, ja četru summa zināma','−','No visas summas atņem jau zināmo daļu. Paliks pazudušā rausīša temperatūra.','Tev ir veselais un viena tā daļa. Vajag atlikušo daļu.'];
  const addRolls=['Iegūt četru redzamo rausīšu sākuma temperatūru summu','+','Katru no četrām sākuma temperatūrām pieskaiti vienu reizi.','Meklē kopējo temperatūru summu. Regulatora atzīmes ir izmaiņas.'];
  const offset=['No temperatūras un regulatora izmaiņas iegūt sākuma temperatūru','−','Atņem regulatora izmaiņu ar tās zīmi. Atņemot negatīvu skaitli, temperatūra pieaug.','Domā, kā atcelt regulatora izmaiņu ar visu tās zīmi.'];
  const fan=['No sākuma starpības un atlikušās daļas iegūt jauno starpību','×','Reizini sākuma starpību ar daļu, kas paliek pēc ventilatora ieslēgšanas.','Tev jāatrod noteikta daļa no sākuma starpības.'];
  function goals(mode){
    switch(mode){
      case 'pack':return [
        ['No plāts garuma un platuma iegūt rūtiņu skaitu','×','Katrā rindā ir tikpat daudz rūtiņu. Reizini rindas garumu ar rindu skaitu.','Padomā, cik reižu atkārtojas viena rinda.'],
        ['Noteikt, cik vienāda izmēra formu pietiek visām rūtiņām','÷','Dali plāts rūtiņu skaitu ar vienas formas rūtiņu skaitu.','Cik vienādu grupu var izveidot no visām rūtiņām?']];
      case 'first':return [addRolls,total,missing];
      case 'undo':return [offset,addRolls,total,missing];
      case 'pair':return [
        ['No visu piecu summas un trīs zināmo summas atrast abu pazudušo summu','−','No visas summas atņem trīs zināmo temperatūru summu.','Kā atdalīt zināmo daļu no veselā?'],
        ['No abu summas iegūt divkāršu vēsākā temperatūru','−','Siltākā temperatūra ietver arī starpību. To atņem vienreiz.','Kā noņemt tikai siltākā papildu grādus?'],
        ['No divkāršas vērtības iegūt vēsākā rausīša temperatūru','÷','Sadali divās vienādās daļās.','Meklē pusi no divkāršās vērtības.']];
      case 'mirror':return [['No divkārša viduspunkta un atspulga iegūt īsto temperatūru','−','Atspulgs un īstā temperatūra kopā veido divkāršu viduspunkta vērtību.','No pāra summas vajag atrast otru skaitli.'],offset];
      case 'marks':return [['Apvienot regulatora atzīmes ar to zīmēm','+','Pieskaiti katru izmaiņu, saglabājot tās zīmi.','Atzīmes ar pretējām zīmēm var viena otru dzēst.'],offset];
      case 'heat':return [span,fan,average,total];
      case 'oven':return [span,['No lūkas atvēršanas un tvaika sākuma laika iegūt tvaika ilgumu','−','No beigu laika atņem sākuma laiku.','Vajag posma garumu starp diviem laikiem.'],fan,total];
      case 'means':return [['Apvienot abu cepšanas posmu vidējās temperatūras pirms dalīšanas','+','Abus vienāda ilguma posmus ņem vērā vienādi. Saskaiti abus vidējos.','Vajag abu vidējo summu.'],average,span];
      case 'divide':return [average,plus,span];
      default:return [plus,average,span];
    }
  }

  // A fresh mini problem starts only once the calculator and saved work are closed.
  function problem(index,random=Math.random){
    const pick=n=>Math.floor(random()*n);
    const a=214+pick(6),b=221+pick(6),count=3+pick(4),temp=216+pick(9);
    switch(index%5){
      case 0:return {text:'Pogai ir '+a+' °C, Piparam '+b+' °C. Par cik grādiem Pipars ir siltāks?',answer:b-a};
      case 1:return {text:'Magonei ir '+a+' °C, Piparam '+b+' °C. Kāda ir abu temperatūru summa?',answer:a+b};
      case 2:return {text:'Rūdim ir '+temp+' °C, Pogai '+(temp+4)+' °C. Kāda ir abu vidējā temperatūra?',answer:temp+2};
      case 3:return {text:'Kopā ir '+count+' mērījumi. To summa ir '+(count*temp)+' °C. Kāda ir vidējā temperatūra?',answer:temp};
      default:return {text:'Plāts ar '+count+' rausīšiem. Vidējā temperatūra ir '+temp+' °C. Kāda ir temperatūru summa?',answer:count*temp};
    }
  }

  // Only fully visible, named readings qualify. Exclude guesses, possible answers,
  // dial marks, unfinished slips, and the vacant space on the chart.
  const sources=[
    ['.ledger .slip strong','b'],['.rd-bun:not([data-rd-slot]) > strong','span'],
    ['.bt-reading > b','span'],['.bp-buns > div > strong','b'],
    ['.bl-shelf [data-roll] > strong','b'],['.rg-tray .rg-loaf > b','span'],
    ['.case-person .pair-answers > b',null]
  ];
  function read(host,s){
    const card=host.querySelector('.b-card');
    const parts=[];
    for(const [selector,label] of sources){
      for(const node of card.querySelectorAll(selector)){
        if(!node.getClientRects().length)continue;
        const match=node.textContent.trim().match(/^[✓↓↑]?\s*(\d{3}(?:[.,]\d+)?)\s*°(?:C)?$/);
        if(!match)continue;
        const name=label?node.parentElement.querySelector(label):node.closest('.case-person').querySelector('.case-talk b');
        if(!name)continue;
        parts.push({node,name:name.textContent,value:match[1].replace('.',','),bun:true});
      }
    }
    const phase=card.querySelector('#klaips-lab')?.dataset.phase;
    let mode='sum',info='';
    if(s.level===1)mode='pack';
    else if(s.level===3&&s.moods.mode!==2){
      const m=s.moods,stage=m.mystery.stage;
      if(m.mode===3)mode='oven';
      else if(m.mode===1||m.thermometer)mode='heat';
      else if(!m.mystery.num){
        mode=stage==='calc'?'undo':'first';
        if(!parts.length)info=stage==='hunt'?'Atzīmē četrus rausīšus un aprēķini viņu sākuma temperatūras. Tad tās varēsi ievilkt te.':'Kad atradīsi sākuma temperatūru, varēsi to ievilkt te.';
      }else if(card.querySelector('.two-goals'))mode='pair';
      else mode=stage==='mirror'?'mirror':'marks';
    }else{
      // Six readings for the selected tin, never its hidden mean.
      let readings=[];
      if(s.level===2&&s.guided){
        const i=s.tiles.step;
        if(i<10)readings=s.result[i<5?'A':'B'].forms[i%5].halves[0].values;
      }else if(s.level===3&&phase){
        const step=breadTurn.phase(s);
        if(phase==='combine'){
          mode='means';
          readings=step.f.halves.map(r=>r.mean);
        }else readings=step.reading.values;
      }else if(s.options.numbers)readings=s.result[s.series].forms[s.index].halves[s.half]?.values||[];
      if(phase==='divide'||phase==='mean')mode='divide';
      readings.forEach((v,i)=>parts.push({name:mode==='means'?(i?'Pēc':'Pirms'):(i+1)+'.',value:String(v).replace('.',',')}));
    }
    return {parts,mode,info};
  }

  function connect({state,panel,toggle,one,reveal,insert,pad,needsPlus}){
    const think=one('#bd-think'),check=one('#bd-check'),goalsBox=one('#bd-goal'),why=one('#bd-why');
    const mental=one('#bd-mental'),challenge=one('#bd-challenge'),problemText=one('#bd-problem');
    const guess=one('#bd-guess'),judge=one('#bd-judge'),next=one('#bd-next'),feedback=one('#bd-feedback');
    const tray=one('#bd-readings'),display=one('.bd-display'),expression=one('#bd-expression');
    const signs=check.querySelectorAll('.bd-operation button'),options=one('.bd-picks');
    let host,mode='',signature='',quiz=null,drag=null,round=0;
    const locked=()=>!challenge.hidden;
    let selected=0;
    function prompt(){
      const steps=goals(mode);
      one('#bd-index').textContent='Ko gribi aprēķināt? · '+(selected+1)+' no '+steps.length;
      goalsBox.textContent=steps[selected][0];
      why.textContent='Izvēlies zīmi. Pārbaudīšu tikai darbību.';
      delete why.dataset.right;
      signs.forEach(b=>b.setAttribute('aria-pressed','false'));
    }
    function reasoning(current){
      if(mode===current)return;
      mode=current;
      selected=0;
      prompt();
    }
    function showThinking(show){
      check.hidden=!show;think.setAttribute('aria-expanded',String(show));
      if(show)prompt();
    }
    think.onclick=()=>showThinking(check.hidden);
    for(const [id,n] of [['#bd-next-goal',1],['#bd-prev-goal',-1]]){
      one(id).onclick=()=>{const size=goals(mode).length;selected=(selected+n+size)%size;prompt()};
    }
    for(const button of signs)button.onclick=()=>{
      const [,op,yes,no]=goals(mode)[selected];
      const ok=button.textContent===op;
      signs.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
      why.textContent=ok?'✓ Pareiza darbība! '+yes:'Padomā vēl. '+no;
      why.dataset.right=String(ok);
    };

    function begin(){
      quiz=problem(round++);
      showThinking(false);
      for(const el of [one('.bd-grid'),one('.bd-foot'),one('#bd-privacy'),options,think])el.hidden=true;
      challenge.hidden=false;mental.setAttribute('aria-expanded','true');
      mental.hidden=true;
      expression.disabled=true;
      problemText.textContent=quiz.text;
      guess.disabled=false;guess.value='';
      judge.hidden=false;next.hidden=true;
      delete feedback.dataset.right;
      feedback.textContent='Kalkulators šajā kārtā ir izslēgts. Izvēloties «Iziet», nepabeigtā kārta beigsies bez balvas.';
      guess.focus({preventScroll:true});
    }
    function exit(){
      quiz=null;
      challenge.hidden=true;mental.setAttribute('aria-expanded','false');
      mental.hidden=false;
      expression.disabled=false;
      for(const el of [one('.bd-grid'),one('.bd-foot'),one('#bd-privacy'),options,think])el.hidden=false;
      mental.focus({preventScroll:true});
      refresh();
    }
    mental.onclick=()=>locked()?exit():begin();
    one('#bd-exit').onclick=exit;
    next.onclick=begin;
    guess.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();judge.click()}};
    judge.onclick=()=>{
      if(!locked()||!quiz||guess.disabled)return;
      const text=guess.value.trim().replace(',','.');
      feedback.dataset.right='false';
      if(!/^\d+(?:\.\d+)?$/.test(text)){feedback.textContent='Ievadi skaitli bez mērvienības.';return}
      if(Number(text)!==quiz.answer){
        quiz.missed=true;
        feedback.textContent='Vēl nesanāca. Pārlasi jautājumu un mēģini vēlreiz.';
        guess.focus();guess.select();return;
      }
      // Lock before awarding. Repeated taps or Enter cannot earn a second grain.
      guess.disabled=true;judge.hidden=true;next.hidden=false;
      feedback.dataset.right='true';
      if(quiz.missed){
        feedback.textContent='Pareizi! Zelta graudu dod par pirmo mēģinājumu.';
        next.focus({preventScroll:true});return;
      }
      feedback.textContent=breadGrains.practice();
      breadGrains.draw();
      next.focus({preventScroll:true});
    };

    function chips({parts,info}){
      const id=JSON.stringify([info,parts.map(p=>[p.name,p.value])]);
      if(id===signature)return;
      signature=id;
      tray.replaceChildren();tray.hidden=!parts.length&&!info;
      if(tray.hidden)return;
      const note=document.createElement('div');
      note.textContent=info||'Ievelc skaitli displejā vai pieskaries tam. Starp skaitļiem pievienošu «+».';
      tray.append(note);
      if(!parts.length)return;
      const row=document.createElement('div');row.className='bd-chips';
      for(const {value,name,bun} of parts){
        const btn=document.createElement('button');btn.type='button';
        btn.dataset.bdHeat=value;
        btn.setAttribute('aria-label',(bun?name:name+' mērījums')+' · ievietot '+value+' °C');
        if(bun)btn.innerHTML=breadMoods.icon(Number(value.replace(',','.')));
        const label=document.createElement('span');label.textContent=name;
        const degree=document.createElement('strong');degree.textContent=value+'°';
        btn.append(label,degree);
        btn.onclick=()=>transfer(value);
        row.append(btn);
      }
      tray.append(row);
    }
    function refresh(){
      if(!host||!panel.isConnected||!state()||locked())return;
      if(panel.hidden&&(state().level!==3||state().moods.mode===2))return;
      const data=read(host,state());
      for(const {node,value} of data.parts){
        if(!node)continue;
        if(!node.hasAttribute('data-bd-heat')&&getComputedStyle(node).display==='inline')node.classList.add('bd-inline');
        if(node.dataset.bdHeat!==value){
          node.dataset.bdHeat=value;
          node.title='Velc uz «Aprēķini» vai kalkulatora displeju';
        }
      }
      if(panel.hidden)return;
      reasoning(data.mode);
      chips(data);
    }
    function transfer(value){
      if(locked())return;
      // Numbers go to the small window unless the full notebook is already open.
      if(panel.hidden){pad.open(false);pad.insert((pad.needsPlus()?'+':'')+value);return}
      const fromGame=one('#bd-calc').hidden;
      reveal('bd-calc');
      insert((needsPlus()?'+':'')+value);
      if(fromGame||display.getBoundingClientRect().top<toggle.getBoundingClientRect().bottom||
         display.getBoundingClientRect().bottom>innerHeight)display.scrollIntoView({block:'center',behavior:'instant'});
    }
    // A real temperature label or its miniature can be dragged. The pinned
    // calculator button is a second drop target on screens shorter than the tray.
    function start(e){
      if(locked()||drag||e.button!==0||!e.isPrimary)return;
      // On narrow screens the browser may aim a touch at a nearby speech
      // button even when the finger is directly over the temperature.
      const touch=e.pointerType==='touch';
      const src=e.target.closest('[data-bd-heat]')||
        (touch&&document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-bd-heat]'));
      if(!src)return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,src,touch,value:src.dataset.bdHeat};
    }
    function destination(e){
      const at=document.elementFromPoint(e.clientX,e.clientY);
      return at&&(pad.element.contains(at)||display.contains(at)||toggle.contains(at)||one('#bd-calc').contains(at)&&!tray.contains(at));
    }
    function move(e){
      if(!drag||e.pointerId!==drag.id)return;
      if(!drag.ghost){
        if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
        drag.src.setPointerCapture(e.pointerId);
        const ghost=document.createElement('span');ghost.className='bd-floating';
        ghost.textContent=drag.value+' °C';ghost.setAttribute('aria-hidden','true');
        host.append(ghost);drag.ghost=ghost;
        toggle.classList.add('bd-drop');display.classList.add('bd-drop');pad.element.classList.add('mc-drop');
      }
      drag.ghost.style.left=Math.max(42,Math.min(innerWidth-42,e.clientX))+'px';
      drag.ghost.style.top=Math.max(44,e.clientY)+'px';
      for(const el of [toggle,display])el.classList.toggle('bd-over',!!destination(e));
      pad.element.classList.toggle('mc-over',!!destination(e));
    }
    function finish(e){
      if(!drag||e&&e.pointerId!==drag.id)return;
      const last=drag;drag=null;
      // Some touchscreens omit the first click after a drag. Use pointerup
      // for a tap on a calculator chip, keeping native clicks for keyboards.
      const chipTap=!last.ghost&&e?.type==='pointerup'&&(e.pointerType==='touch'&&tray.contains(last.src)||
        pad.isOpen()&&!tray.contains(last.src))&&last.src.contains(document.elementFromPoint(e.clientX,e.clientY));
      if(!last.ghost&&!chipTap)return;
      last.ghost?.remove();
      for(const el of [toggle,display])el.classList.remove('bd-drop','bd-over');
      pad.element.classList.remove('mc-drop','mc-over');
      if(e?.type!=='pointerup')return;
      // Do not also activate the loaf (or add the same reading twice).
      const clear=()=>{
        host.removeEventListener('click',stop,true);
        host.removeEventListener('pointerdown',clear,true);
      };
      const stop=event=>{
        clear();
        if(!event.detail)return;
        event.preventDefault();event.stopImmediatePropagation();
      };
      host.addEventListener('click',stop,true);
      host.addEventListener('pointerdown',clear,true);
      if((chipTap||destination(e))&&last.src.isConnected&&last.src.dataset.bdHeat===last.value)transfer(last.value);
    }
    function mount(container){
      if(host){finish();return}
      host=container;
      host.addEventListener('pointerdown',start);
      host.addEventListener('pointermove',move);
      // A quick drop can start a fling that swallows the next tap on «Vairāk».
      // Cancel only the active one-finger drag, leaving taps and page scrolling alone.
      host.addEventListener('touchmove',e=>{
        if(drag?.ghost&&drag.touch&&e.cancelable&&e.touches.length===1)e.preventDefault();
      },{passive:false});
      host.addEventListener('pointerup',finish);
      host.addEventListener('pointercancel',finish);
      // A touch first captures the child label. Moving capture to its button
      // releases that child, but does not end the drag.
      host.addEventListener('lostpointercapture',e=>{if(e.target===drag?.src)finish(e)});
      window.addEventListener('blur',()=>finish());
      window.addEventListener('keydown',e=>{if(e.key==='Escape')finish()});
    }
    return {mount,refresh,locked};
  }
  return {connect,goals,problem};
})();

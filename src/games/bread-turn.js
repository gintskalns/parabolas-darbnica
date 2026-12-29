// Each physical tin keeps its own unfinished calculation when the pupil looks elsewhere.
const breadTurn=(()=>{
  const {draft,collect,landing,sumBar,title,arrow,choices,hint,target,divisionToggle,divisionPanel}=breadTiles;
  const {tray,button,fmt,ovenPosition}=breadViews;
  const makeTin=moving=>({parts:moving?[draft(),draft()]:[draft()],overall:moving?draft():null});
  // Each round gets a fresh pair of counters. Only keep previous answers in this tab.
  function fresh(previous,round){
    const history=previous?.history.slice()||[];
    if(previous?.rows.length)history.unshift({round:round+1,rows:previous.rows});
    return {enabled:previous?.enabled??true,history,rows:[],clean:0,corrected:0,errors:0,auto:0,streak:0,
      A:Array.from({length:5},()=>makeTin(true)),B:Array.from({length:5},()=>makeTin(false))};
  }
  const finished=tin=>(tin.overall || tin.parts[0]).solved;
  const progress=({turn:t})=>'Aprēķinātie vidējie · '+(t.clean+t.corrected)+' no 10'+(t.auto?' · Spēle atklāja '+t.auto:'');
  function rowFor(t,label){
    let row=t.rows.find(r=>r.label===label);
    if(!row){
      row={label,steps:[[],[],[]],errors:0,done:false,auto:false};
      t.rows.push(row);
    }
    return row;
  }
  function reveal(s){
    const t=s.turn;
    if(s.seen||t.clean<5 && t.streak<3)return;
    for(const key of ['A','B'])t[key].forEach((tin,i)=>{
      if(finished(tin))return;
      const row=rowFor(t,key+(i+1)), f=s.result[key].forms[i];
      // Keep any earlier attempts. The other means are shown as game-provided values.
      row.auto=tin.auto=true;t.auto++;
      const solve=(d,j,mean)=>{
        if(d.solved)return;
        d.solved=true;d.auto=true;d.showDivision=false;d.hint='';d.miss=null;
        row.steps[j].push({n:mean,auto:true});
      };
      tin.parts.forEach((d,j)=>solve(d,j,f.halves[j].mean));
      if(tin.overall)solve(tin.overall,2,f.mean);
    });
  }
  // Record submissions in the phase where they happened, even when a pupil switches tins.
  function submit(s,p,n,correct){
    const t=s.turn,row=rowFor(t,p.id);
    breadTiles.credit(s,row);
    row.steps[p.step==='combine'?2:p.h].push({n});
    if(n!==correct){
      row.errors++;t.errors++;t.streak=0;
      return;
    }
    if(!finished(tinFor(s)))return;
    row.done=true;
    if(row.errors||row.helped||row.known){t.corrected++;t.streak=0;}
    else {t.clean++;t.streak=Math.min(3,t.streak+1);}
    reveal(s);
  }
  function logRows(rows){
    if(!rows.length)return '<p>Te redzēsi savas atbildes un labojumus pēc pirmā aprēķina.</p>';
    return '<ol class="mean-log">'+rows.map(row=>{
      const labels=row.label.startsWith('A')?['Pirms','Pēc','Kopā']:['20 min'];
      const values=labels.map((title,i)=>{
        const list=row.steps[i];
        if(!list.length)return '';
        return '<span>'+title+' · '+list.map(g=>(g.auto?'◆ ':'')+fmt(g.n)).join(' → ')+' °C</span>';
      }).join('');
      const status=row.auto?'Atklāja spēle':!row.done?'Vēl risini':row.helped?'Ar mājienu':row.known?'Iepriekš parādīts':row.errors?'Pēc labojuma':'Ar pirmo reizi';
      return '<li><b>'+row.label+'</b><div class="turn-guesses">'+values+'</div><span>'+status+'</span></li>';
    }).join('')+'</ol>';
  }
  const log=s=>breadTiles.historyView(s,s.turn,s.turn,logRows);
  function goal(s){
    const t=s.turn;
    if(t.auto){
      const reason=t.streak>=3?'3 formas pēc kārtas':'5 formas kopā';
      return '<div class="mean-award"><span aria-hidden="true">★</span><div><b>'+reason+' bez kļūdām un mājieniem!</b> Spēle atklāja pārējo formu vidējās temperatūras. Salīdzini A un B un izlem, vai plāti pagriezt.</div></div>';
    }
    if(t.clean+t.corrected===10)return '<div class="mean-award"><b>'+(t.clean===10?'Visas 10 formas aprēķināji pats!':'Pabeigtas visas 10 formas.')+'</b></div>';
    return breadTiles.goalMeter(t,true);
  }
  function summary(s){
    return '<section id="klaips-lab" class="turn-summary" aria-label="Aprēķinu statistika">'+
      (s.turn.auto?goal(s):'')+log(s)+'</section>';
  }
  const tinFor=s=>s.turn[s.series][s.index];
  const phase=s=>{
    const tin=tinFor(s), moving=s.series==='A', h=moving?s.half:0;
    const f=s.result[s.series].forms[s.index], reading=f.halves[h], part=tin.parts[h];
    const combine=moving && tin.parts.every(p=>p.solved);
    const t=combine?tin.overall:part;
    const step=finished(tin)?'done':combine?'combine':part.solved?'turn':part.slots.includes(null)?'collect':'divide';
    return {f,reading,h,t,step,moving,id:s.series+(s.index+1)};
  };
  function timeResult(s,h){
    const part=tinFor(s).parts[h];
    return part.solved?'<strong class="turn-value">'+(part.auto?'◆ ':'✓ ')+fmt(s.result[s.series].forms[s.index].halves[h].mean)+' °C</strong>':'';
  }

  // Match the fixed oven grid. The order of a tin's own six cells reverses at 180°.
  function sources(s,{reading,t,id}){
    const indices=reading.indices.map((cell,k)=>({cell,k})).sort((a,b)=>a.cell-b.cell);
    return '<div class="turn-sources" role="group" aria-label="'+id+' · Mērījumi grādos">'+
      indices.map(({cell,k},i)=>{
        const n=reading.values[k], used=t.slots.includes(k);
        const shade=!s.options.color?'':n<218?'chill':n>222?'hot':'just';
        const style='style="grid-area:'+(Math.floor(cell/6)+1)+' / '+(cell%6+1)+'"';
        if(used)return '<span class="piece used" '+style+' aria-label="Pievienots '+n+'">✓</span>';
        return '<button type="button" class="piece '+shade+'" '+style+' data-num="'+k+'" aria-label="Pievienot '+n+' grādus, mērījums '+(i+1)+'">'+n+'</button>';
      }).join('')+'</div>';
  }
  function options(s,p){
    const both=p.step==='combine', mean=both?p.f.mean:p.reading.mean;
    const seed=s.round+s.index*2+(both?2:p.h)+(p.moving?0:3);
    const gap=both?1:2, offset=(seed+1)%3;
    const values=[0,1,2].map(i=>mean+(i-offset)*gap);
    return choices(p.t,seed%2?values.reverse():values)+hint(p.t);
  }
  function question(s,p){
    const {id,moving,h,step}=p;
    const when=moving?(h?'Pēc pagrieziena':'Pirms pagrieziena'):'Bez pagrieziena';
    if(step==='collect')return title(id,when+' · savāc 6 mērījumus',
      (moving?(h?'Tā pati forma tagad ir ':'Forma ir ')+ovenPosition(s,h)+'. ':'')+
      'Ievelc izceltos skaitļus rūtiņās vai pieskaries tiem.');
    if(step==='divide')return title(id,'Kāda ir vidējā temperatūra'+(moving?(h?' pēc pagrieziena':' pirms pagrieziena'):'')+'?',
      'Saskaiti šīs formas sešus mērījumus un dali summu ar 6. Ievelc atbildi rūtiņā.');
    if(step==='turn')return title(id,'Pareizi! '+fmt(p.reading.mean)+' °C',
      h?'Vēl vajag pirmo 10 minūšu vidējo. Atgriezies pie sākuma.':'Pēc 10 minūtēm pagriez plāti un seko formai '+id+'.');
    if(step==='combine')return title(id,'Kāda ir vidējā temperatūra visās 20 minūtēs?',
      'Saskaiti šīs formas vidējās temperatūras pirms un pēc pagrieziena. Dali summu ar 2, jo katrā vietā forma cepās 10 minūtes.');
    const change=p.f.halves[1].mean-p.f.halves[0].mean;
    const effect=change===0?'Forma mainīja vietu, bet abās vietās vidējā temperatūra bija vienāda.':
      'Pēc pagrieziena '+id+' nonāca par '+fmt(Math.abs(change))+' °C '+(change<0?'vēsākā':'karstākā')+
      ' vietā. Visu 20 minūšu vidējā temperatūra ir par '+fmt(Math.abs(change)/2)+' °C '+(change<0?'zemāka':'augstāka')+' nekā pirmajās 10 minūtēs.';
    return title(id,(tinFor(s).auto?'Spēle atklāja · ':'Pareizi! ')+fmt(p.f.mean)+' °C visā cepšanas laikā',
      moving?effect:'Plāts palika uz vietas. Viens aprēķins der visām 20 minūtēm.');
  }
  const calculation=r=>r.total+' ÷ 6 = '+fmt(r.mean)+' °C';
  function working(p){
    return '<div class="turn-work">'+p.f.halves.slice(0,p.moving?2:1).map((r,i)=>
      '<div><span>'+(p.moving?(i?'10–20':'0–10'):'0–20')+' min</span><b>'+calculation(r)+'</b></div>'
    ).join('')+'</div>';
  }
  // One turned tin shows the idea. A tin without a turn needs one mean instead of
  // three, so offer those first and return to the remaining turned tins last.
  function next(s){
    const order=[...Array(5).keys()].map(n=>({series:'B',index:s.series==='B'?(s.index+1+n)%5:n}))
      .concat([...Array(5).keys()].map(n=>({series:'A',index:s.series==='A'?(s.index+1+n)%5:n})));
    return order.find(t=>!finished(s.turn[t.series][t.index]))||null;
  }
  function rhs(s,p){
    const {reading:r,t,step,f,moving,h}=p;
    if(step==='collect'){
      const bar=s.turn.collected?sumBar(t,r):'<div class="row bar">Savāc visus sešus mērījumus. Secība nav svarīga.</div>';
      return landing(t,r)+(s.turn.collected&&t.slots.every(k=>k===null)?
        '<button type="button" class="action" data-cmd="rest">Savākt visus 6</button>':bar);
    }
    if(step==='divide')return '<div class="turn-add">'+t.slots.map(k=>r.values[k]).join(' + ')+' = <b>'+r.total+'</b></div>'+
      '<div class="sum">'+r.total+' ÷ 6 = '+target+' °C</div>'+options(s,p)+divisionToggle(t);
    if(step==='turn')return '<div class="result fresh">'+calculation(r)+'</div><p class="helper">'+
      (h?'Atrodi formu '+p.id+' pirms pagrieziena.':'Krāsns karstās vietas paliks turpat. Pārvietosies visas piecas formas.')+
      '</p><button type="button" class="action" data-action="otherHalf">'+(h?'← Atpakaļ uz sākumu':'↻ Pagriezt plāti par 180°')+'</button>';
    const [a,b]=f.halves;
    const expression='('+fmt(a.mean)+' + '+fmt(b.mean)+') ÷ 2';
    if(step==='combine')return working(p)+'<div class="sum"><span>'+expression+' =</span> '+target+' °C</div>'+
      options(s,p)+(s.options.steps?'<p class="helper">'+fmt(a.mean)+' + '+fmt(b.mean)+' = '+fmt(a.mean+b.mean)+'</p>':'');
    const more=next(s);
    return working(p)+(moving?'<div class="result">'+expression+' = '+fmt(f.mean)+' °C</div>':'')+
      '<div class="turn-bun fresh">'+breadMoods.badge(f.mean)+
      '<span class="turn-quote">'+breadMoods.states[breadMoods.level(f.mean)][2]+'</span><b>'+
      (f.mean===220?'Tieši mērķī!':fmt(f.d)+' °C '+(f.mean>220?'virs':'zem')+' 220 °C')+'</b></div>'+
      (more?'<button type="button" class="action" data-action="nextTin">Tālāk uz '+more.series+(more.index+1)+' →</button>':
        '<button type="button" class="action" data-action="turnView">Salīdzināt A un B →</button>');
  }
  function view(s){
    const p=phase(s), picking=p.step==='collect';
    const slots=p.t.slots.filter(k=>k!==null);
    const steps=picking && slots.length && s.options.steps?'<div class="turn-add">'+slots.map(k=>p.reading.values[k]).join(' + ')+' = '+
      slots.reduce((sum,k)=>sum+p.reading.values[k],0)+' °C</div>':'';
    return '<section id="klaips-lab" class="turn-lab" data-phase="'+p.step+'" aria-label="Lēmums ar skaitļu rūtiņām">'+
      goal(s)+dots(s)+'<div id="turn-question">'+question(s,p)+'</div><div class="split">'+
      '<div class="half">'+tray(s,s.pieces,true,picking?sources(s,p):'')+'</div>'+arrow+
      '<div class="half">'+rhs(s,p)+steps+'</div></div>'+
      (p.step==='divide'?divisionPanel(p.t,p.reading.total):'')+
      log(s)+'<span id="kl-ghost" aria-hidden="true" hidden></span></section>';
  }
  function play(s,el,slot){
    const p=phase(s), {step,t}=p, n=Number(el.dataset.num);
    const focus='#klaips-lab ';
    if(step==='collect'){
      collect(t,el.dataset.cmd,n,slot);
      if(!t.slots.includes(null))s.turn.collected=true;
      return focus+'[data-num]';
    }
    if(!['divide','combine'].includes(step))return '';
    const combine=step==='combine', correct=combine?p.f.mean:p.reading.mean, divisor=combine?2:6;
    if(n!==correct){
      submit(s,p,n,correct);
      t.miss=n;
      t.hint=fmt(n)+' × '+divisor+' = '+fmt(n*divisor)+'. '+(n<correct?'Pamēģini lielāku skaitli.':'Pamēģini mazāku skaitli.');
      return focus+'[data-num="'+n+'"]';
    }
    t.hint='';t.miss=null;t.solved=true;t.showDivision=false;
    submit(s,p,n,correct);
    // Keep an explicit prediction for comparison. Fill only a blank cell.
    if(finished(tinFor(s))&&!s.pred[s.series][s.index].trim())s.pred[s.series][s.index]=fmt(p.f.mean);
    return focus+':is([data-num],.action)';
  }
  function message(s){
    const p=phase(s);
    if(p.t.hint)return p.t.hint;
    if(p.step==='collect'){
      const chosen=p.t.slots.filter(k=>k!==null);
      return p.id+' · '+(p.moving?p.h?'Pēc pagrieziena. ':'Pirms pagrieziena. ':'Bez pagrieziena. ')+
        'Savākti '+chosen.length+' no 6. Summa '+chosen.reduce((sum,k)=>sum+p.reading.values[k],0)+' °C.';
    }
    if(p.step==='divide')return p.id+' · '+p.reading.total+' dalīts ar 6. Kāda ir vidējā temperatūra?';
    if(p.step==='combine')return p.id+' · Atrodi vidējo no '+p.f.halves.map(r=>fmt(r.mean)).join(' un ')+' grādiem.';
    if(s.turn.auto)return p.id+' · '+fmt(p.f.mean)+' °C. Pārējās temperatūras atklātas. Salīdzini rezultātus.';
    return p.id+' · Pareizi! '+fmt(p.step==='done'?p.f.mean:p.reading.mean)+' °C.';
  }
  function dots(s){
    const tin=tinFor(s);
    if(!tin.overall)return '';
    return '<div class="ov-dots" role="status"><b>A'+(s.index+1)+'</b>'+
      [...tin.parts,tin.overall].map((p,i)=>'<span data-filled="'+p.solved+'">'+(p.solved?'●':'○')+' '+['Pirms','Pēc','Kopā'][i]+'</span>').join('')+'</div>';
  }
  const stars=n=>n?'<span class="ov-stars" role="img" aria-label="'+n+' no 3 zvaigznēm">'+'★'.repeat(n)+'</span>':'<b>Ar palīdzību</b>';
  const reason=n=>['Apskatīji risinājumu. Šoreiz bez zvaigznēm.','Izmantoji mājienu.','Izlaboji kļūdu bez mājiena.','Bez kļūdām un mājieniem!'][n];
  return {phase,stars,reason,fresh,view,summary,timeResult,play,message,next,progress,active:s=>phase(s).t};
})();

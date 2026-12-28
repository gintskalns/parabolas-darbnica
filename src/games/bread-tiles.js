// Both guided levels use the same tiles, drag targets and mental division help.
// Each slot holds a measurement index. Two readings of 226 are two separate tiles.
const breadTiles = (() => {
  const {graph,fmt,escape}=breadViews;
  const draft=()=>({slots:Array(6).fill(null),solved:false,hint:'',miss:null,method:'near',showDivision:false});
  // A task is one submitted mean, not a reading, a hint or an aborted drag.
  // Keep the submitted values so a pupil can retrace a correction.
  // Assistance belongs to one tin, including all of its measurements.
  function remember(s) {
    if(!s?.tiles && !s?.turn)return;
    const label=s.tiles?(s.tiles.step<10?form(s,s.tiles.step).label:null):s.series+(s.index+1);
    if(label&&!((s.tiles||s.turn).rows.some(r=>r.label===label&&(r.done||r.auto))))s.helped.add(label);
  }
  function credit(s,row){
    row.helped=!!s.helped?.has(row.label);
    row.known=!!s.seen||!!s.known?.has(row.label);
  }
  function fresh(previous){
    const history=previous?.tiles?.history.slice()||[];
    if(previous?.tiles?.rows.length){
      history.unshift({round:previous.round+1,rows:previous.tiles.rows});
    }
    return {...draft(),step:0,manual:null,inspected:false,answers:{A:'',B:'',best:''},rows:[],history};
  }
  function progress(rows){
    let clean=0,streak=0,corrected=0,errors=0,auto=0;
    for(const row of rows){
      if(row.auto){auto++;continue;}
      errors+=row.guesses.length-Number(row.done);
      if(row.done&&!row.helped&&!row.known&&row.guesses.length===1){clean++;streak++;}
      else {streak=0;if(row.done)corrected++;}
    }
    return {clean,streak,corrected,errors,auto};
  }
  function record(s,t,i,f,n){
    const row=t.rows[i]??={label:f.label,guesses:[],done:false};
    credit(s,row);
    row.guesses.push(n);
    row.done=n===f.mean;
  }
  function unlock(s){
    const t=s.tiles,{clean,streak}=progress(t.rows);
    if(s.seen||t.step===9 || (clean<5&&streak<3))return;
    // Earned automation counts neither as a hint nor as additional pupil work.
    t.manual=t.step+1;
    for(let i=t.manual;i<10;i++){
      const f=form(s,i);
      t.rows.push({label:f.label,auto:true,mean:f.mean});
    }
    t.step=10;t.solved=false;t.inspected=false;
  }
  function meter(label,n,goal){
    return '<div class="goal-count"><span>'+label+' <b>'+n+' / '+goal+'</b></span><div aria-hidden="true">'+
      Array.from({length:goal},(_,i)=>'<i'+(i<n?' class="filled"':'')+'></i>').join('')+'</div></div>';
  }
  function unlocked(s,p){
    const last=form(s,s.tiles.manual-1);
    const reason=p.streak>=3?'3 pēc kārtas':'5 kopā';
    return '<b>Izdevās! '+reason+' bez kļūdām un mājieniem.</b> '+last.label+' · '+total(last.values)+' ÷ 6 = '+last.mean+
      ' °C. Pārējās vidējās temperatūras atklāja spēle.';
  }
  function goal(s,p){
    if(p.auto)return '<div class="mean-award"><span aria-hidden="true">★</span><div>'+unlocked(s,p)+'</div></div>';
    if(s.tiles.step>=10)return '<div class="mean-award"><b>'+(p.clean===10?'Visas 10 vidējās temperatūras aprēķināji pats!':'Pabeigtas visas 10 formas.')+'</b></div>';
    return goalMeter(p);
  }
  // The turning tray counts a complete tin, including both halves and their mean.
  function goalMeter(p,turn=false){
    return '<section class="mean-goal" aria-label="Kā atklāt pārējās temperatūras">'+
      '<div class="goal-rules"><strong>Kā atklāt pārējās temperatūras?</strong> '+
      (turn&&p.streak===3?'Virkne turpinās! Aprēķini vēl vienu formu bez kļūdas un mājiena.':'Aprēķini pats, bez kļūdām un mājieniem, 5 formas kopā vai 3 pēc kārtas. Pārējās atklāsies pašas.')+
      (turn?' A formai vajag 3 aprēķinus, B formai vienu. Virkne pāriet uz nākamo krāsni.':'')+'</div>'+
      '<div class="goal-bars">'+meter('Kopā',p.clean,5)+'<span>vai</span>'+meter('Pēc kārtas',p.streak,3)+'</div></section>';
  }
  const statusOf=row=>!row?'':row.auto?'Atklāja spēle':!row.done?'Vēl risini':row.helped?'Ar mājienu':row.known?'Iepriekš parādīts':row.guesses.length===1?'Ar pirmo reizi':'Pēc labojuma';
  function historyRows(rows){
    if(!rows.length)return '<p>Te redzēsi savas atbildes, tiklīdz aprēķināsi pirmo vidējo temperatūru.</p>';
    return '<ol class="mean-log">'+rows.map(row=>{
      const values=row.auto?fmt(row.mean):row.guesses.map(n=>fmt(n)).join(' → ');
      return '<li><b>'+row.label+'</b><span>'+values+' °C</span><span>'+statusOf(row)+'</span></li>';
    }).join('')+'</ol>';
  }
  function historyView(s,p,t=s.tiles,renderRows=historyRows){
    return '<details class="mean-history" data-detail="mean-history" '+(s.open.has('mean-history')?'open':'')+'>'+
      '<summary>Mani aprēķini <span>✓ Uzreiz '+p.clean+'　↻ Pēc labojuma '+t.rows.filter(r=>r.done&&!r.auto&&!r.helped&&!r.known&&(r.errors||r.guesses?.length>1)).length+'　Ar mājienu '+t.rows.filter(r=>r.done&&r.helped).length+'　◆ Spēle '+p.auto+'</span></summary>'+
      '<div class="mean-log-body"><strong>'+(s.turn?'Šajā krāsnī':'Šajā kārtā')+' kļūdainu atbilžu skaits · '+p.errors+'</strong>'+
      renderRows(t.rows)+t.history.map((item,i)=>'<details><summary>'+item.round+'. kārta · '+(i===0?'iepriekšējais mēģinājums':'agrāks mēģinājums')+
      '</summary>'+renderRows(item.rows)+'</details>').join('')+
      '<p>Kļūda, mājiens vai jau parādīta atbilde pārtrauc virkni. Patstāvīgi atrisināto uzdevumu skaits nesamazinās. '+(s.turn?'Nākamajā krāsnī virkne turpinās. Kopējo skaitu rēķina katrai krāsnij atsevišķi.':'Sākot kārtu no jauna, abi skaitītāji sākas no nulles.')+'</p></div></details>';
  }
  const total=values=>values.reduce((sum,n)=>sum+n,0);
  const filled=t=>t.slots.filter(index=>index!==null);
  const collecting=t=>t.step===0 && t.slots.includes(null);
  const earned=t=>Math.min(10,t.step+Number(t.solved));
  const series=i=>i<5?'A':'B';
  function form(s,i){
    const key=series(i), j=i%5, f=s.result[key].forms[j];
    return {label:key+(j+1),values:f.halves[0].values,mean:f.mean,delta:f.d,
      w:breadMath.layouts[key][j].v?2:3};
  }
  function selectTask(s){
    const t=s.tiles;
    if(t.step<10){s.index=t.step%5;s.series=series(t.step);}
    else if(!t.inspected){s.index=0;s.series=t.step===11?'B':'A';}
  }
  const heading = tag => (id,name,tip) => '<div class="question"><span class="tag">'+id+'</span><'+tag+'>'+name+'</'+tag+'></div><div class="helper">'+tip+'</div>';
  const title=heading('h2');
  const arrow = '<svg class="arrow" aria-hidden="true" viewBox="0 0 32 32"><path d="M3 16H28M18 6L28 16L18 26" stroke="currentColor" fill="none" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function bun(done,active,mean) {
    const mood=!done?(active?'awake':'sleep'):mean>222?'hot':mean<218?'cold':'happy';
    return '<i class="mz-bun '+mood+'" aria-hidden="true"></i>';
  }

  function shelves(s){
    const t=s.tiles;
    return '<div class="bakes" role="group" aria-label="Formu vidējās temperatūras grādos">'+[0,5].map(offset=>
      '<div class="shelf"><strong>'+(offset?'B':'A')+'</strong>'+Array.from({length:5},(_,k)=>{
        const i=k+offset, f=form(s,i), done=i<earned(t), active=i===t.step;
        const byStudent=done&&(t.manual===null||i<t.manual);
        const inspect=t.step>=10;
        const row=t.rows[i];
        const label=f.label+(done?' · '+fmt(f.mean)+' °C · '+statusOf(row):'');
        const mark=done?(byStudent?(row.guesses.length===1?'✓':'↻'):'◆'):'';
        const content='<span class="bun-top">'+bun(done,active,f.mean)+(mark?'<span class="bun-mark" aria-hidden="true">'+mark+'</span>':'')+'</span>'+
          '<span>'+(done?fmt(f.mean)+'°':active?f.label:'·')+'</span>';
        const attrs='aria-label="'+label+'"';
        const selected=t.inspected && s.series===series(i) && s.index===k;
        return '<div class="bun '+(active?'current':'')+(active&&done?' fresh':'')+'">'+
          (inspect?'<button type="button" data-pick="'+series(i)+k+'" '+attrs+' aria-pressed="'+selected+'">'+content+'</button>':
            '<span class="bun" role="img" '+attrs+'>'+content+'</span>')+'</div>';
      }).join('')+'</div>').join('')+'</div>';
  }
  function hint(t){
    return '<div class="help" role="alert">'+escape(t.hint)+'</div>';
  }
  function tray(s,f){
    const t=s.tiles;
    return '<div class="half"><div class="caption">'+f.label+' · Mērījumi (°C)</div><div class="rack oven '+(f.w===2?'tall':'')+'">'+
      f.values.map((n,k)=>{
        const shade=!s.options.color?'':n>222?'hot':n<218?'chill':'just';
        if(t.slots.includes(k))return '<span class="piece used" aria-label="Pievienots '+n+'">✓</span>';
        return '<button type="button" class="piece '+shade+'" data-num="'+k+'" aria-label="Pievienot '+n+' grādus, mērījums '+(k+1)+'">'+n+'</button>';
      }).join('')+'</div></div>';
  }
  const button = (cmd,label,light=false) => '<button type="button" class="'+(light?'small':'action')+'" data-cmd="'+cmd+'">'+label+'</button>';
  function landing(t,f){
    return '<div class="caption">Savākti '+filled(t).length+' no 6</div><div class="rack landing" data-zone="true">'+
      t.slots.map((k,i)=>k===null?'<span class="square" data-drop="'+i+'"></span>':'<span class="square filled">'+f.values[k]+'</span>').join('')+
      '</div>';
  }
  function sumBar(t,f){
    const count=filled(t).length, sum=total(filled(t).map(k=>f.values[k]));
    return '<div class="row bar"><span>Summa <b>'+sum+' °C</b></span>'+
      (count>0 && count<5 ?button('rest','Salikt pārējos',true):'<span>'+(count===0?'Secība nav svarīga':count===5?'Vēl viens!':'Vēl '+(6-count))+'</span>')+'</div>';
  }
  function collectView(s,f){
    return title(f.label,'Savāc sešus mērījumus','Ievelc skaitļus rūtiņās vai pieskaries tiem. Spēle saskaitīs šīs formas sešus mērījumus.')+
      '<div class="split">'+tray(s,f)+arrow+'<div class="half">'+landing(s.tiles,f)+'</div></div>'+sumBar(s.tiles,f);
  }
  const target = '<span class="square" data-drop="0" aria-label="Atbilde">?</span>';
  const choices = (t,numbers,compact=false) => '<div class="choice'+(compact?' compact':'')+'">'+numbers.map(n=>
    '<button type="button" class="piece'+(t.miss===n?' miss':'')+'" data-num="'+n+'">'+fmt(n)+'</button>').join('')+'</div>';
  function ruler(s,f){
    const t=s.tiles;
    return '<div class="scale '+(s.options.band?'':'no-band')+'" aria-label="Mērķis 220 grādi, pieļaujami 218 līdz 222 grādi"><div class="track"></div>'+
      [216,218,220,222,224].map(n=>'<span class="tick '+(n===220?'mid':'')+'" style="left:'+((n-214)*100/12)+'%">'+n+'</span>').join('')+
      '<span class="marker '+(t.step>=5?'rhom':'')+'" style="left:'+((f.mean-214)*100/12)+'%">'+f.mean+'°</span></div>';
  }
  // All round totals are multiples of six. Use a nearby benchmark even for
  // a mean of exactly 220, so the final calculation still belongs to the pupil.
  function divisionHelp(sum,method){
    const base=sum===1320?210:220, targetSum=6*base;
    const diff=Math.abs(sum-targetSum), smaller=sum<targetSum;
    const tens=Math.floor((sum-1200)/60)*60;
    const parts=[1200,tens,sum-1200-tens].filter(Boolean);
    const half=sum/2, rest=half-600;
    const methods={
      near:{
        label:'No '+base,
        tip:'6 × '+base+' = '+targetSum+'. Izdali starpību ar 6 un '+(smaller?'atņem rezultātu no '+base:'pieskaiti rezultātu skaitlim '+base)+'.',
        steps:[Math.max(sum,targetSum)+' − '+Math.min(sum,targetSum)+' = '+diff,
          diff+' ÷ 6 = '+diff/6, base+(smaller?' − ':' + ')+diff/6+' = ?']
      },
      parts:{
        label:'Pa daļām',
        tip:sum+' = '+parts.join(' + ')+'. Katru daļu izdali ar 6, tad saskaiti rezultātus.',
        steps:[...parts.map(n=>n+' ÷ 6 = '+n/6),parts.map(n=>n/6).join(' + ')+' = ?']
      },
      half:{
        label:'Uz pusēm',
        tip:'6 = 2 × 3. Vispirms izdali ar 2, tad iegūto skaitli izdali ar 3.',
        steps:[sum+' ÷ 2 = '+half,half+' = 600 + '+rest,'600 ÷ 3 = 200','200 + ('+rest+' ÷ 3) = ?']
      }
    };
    const current=methods[method];
    return '<div class="mental-options" role="group" aria-label="Dalīšanas paņēmiens">'+
      Object.entries(methods).map(([id,item])=>'<button type="button" data-method="'+id+
        '" aria-pressed="'+(method===id)+'">'+item.label+'</button>').join('')+
      '</div><div class="mental-example" aria-live="polite" aria-atomic="true"><p>'+current.tip+
      '</p><div class="mental-steps">'+current.steps.map(step=>'<span>'+step+'</span>').join('')+'</div></div>';
  }
  function divisionToggle(t){
    return '<button type="button" class="mental-toggle" data-action="division" aria-controls="bread-mental" aria-expanded="'+t.showDivision+'">'+
      '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">'+
      '<path d="M9 17c0-3-4-4-4-8a7 7 0 1 1 14 0c0 4-4 5-4 8ZM9 20h6m-5 2h4M12 17v-6m-3-3 3 3 3-3"/></svg>'+
      '<span>Kā galvā dalīt ar 6?</span></button>';
  }
  function divisionPanel(t,sum){
    return '<section id="bread-mental" aria-label="Dalīšana galvā" '+(t.showDivision?'':'hidden')+'>'+
      (t.showDivision?divisionHelp(sum,t.method):'')+'</section>';
  }
  // Only reflect a submitted value. Before the first try all six parts are unknown.
  function divider(t,f){
    const value=t.solved?f.mean:t.miss;
    const remainder=value==null?0:total(f.values)-6*value;
    const pieces=[[23,-36],[42,0],[23,35],[-23,35],[-42,0],[-23,-36]];
    const cells=pieces.map(([x,y])=>'<text x="'+(134+x)+'" y="'+(84+y)+'">'+(value??'?')+'</text>').join('');
    const extra=remainder?'<span class="mz-rest">'+(remainder>0?'palieku!'+bun(true,false,220):'trūkst<i class="mz-missing"></i>')+
      '<b>'+Math.abs(remainder)+'</b></span>':'';
    return '<div class="mz-wheel" aria-hidden="true"><svg viewBox="0 0 268 158">'+cells+'</svg>'+extra+'</div>';
  }
  function meanView(s,f){
    const t=s.tiles;
    const sum=total(f.values), m=f.mean, i=t.step;
    const prompt=t.solved?title(f.label,'Klaips gatavs!',f.delta<=2?'Vidējā temperatūra ir pieļaujamajā joslā no 218 līdz 222 °C.':'Vidējā temperatūra ir ārpus pieļaujamās joslas no 218 līdz 222 °C.'):
      title(f.label,'Kāda ir vidējā temperatūra?','Dali šīs formas sešu mērījumu summu ar 6. Ievelc atbildi vai pieskaries tai.');
    // Vary both the numerical rank and the position of the correct tile.
    const rank=(i+1+s.round)%3, low=m-2*rank;
    const opts=[low,low+2,low+4];
    if((i+s.round)%2)opts.reverse();
    const rhs=t.solved?'<div class="result fresh">'+sum+' ÷ 6 = '+m+' °C</div>'+ruler(s,f)+
      '<div class="helper">'+(f.delta===0?'Tieši mērķī!':f.delta+' °C '+(m>220?'virs':'zem')+' 220 °C')+'</div>':
      '<div class="sum">'+sum+' ÷ 6 = '+target+' °C</div>'+choices(t,opts)+hint(t)+divisionToggle(t);
    return prompt+'<div class="mz-reading">'+f.label+' · Mērījumi (°C) · '+f.values.join(', ')+'</div>'+
      divider(t,f)+'<div class="mz-division">'+rhs+'</div>'+
      (t.solved?'':divisionPanel(t,sum))+
      (s.options.steps?'<div class="b-calc step-math">'+f.values.join(' + ')+' = '+sum+' °C</div>':'')+
      (t.solved?'<div class="row bar"><b>'+earned(t)+' no 10</b>'+button('next',i===9?'Salīdzināt →':i===4?'Izkārtojums B →':'Tālāk uz '+form(s,i+1).label+' →')+'</div>':'');
  }

  function compareView(s){
    const t=s.tiles,{A,B,best}=s.result;
    if(t.step===13){
      const why=best==='equal'?'Abos izkārtojumos lielākā novirze ir vienāda.':
        'Izkārtojumā '+best+' siltums sadalās vienmērīgāk.';
      const accepted=[A,B].every(r=>r.ok)?'Abos izkārtojumos visas formas ir pieļaujamajā joslā.':
        'Tikai '+best+' izkārtojumā visas piecas vidējās temperatūras ir robežās no 218 līdz 222 °C.';
      return title('✓','Abi izkārtojumi pārbaudīti!',accepted)+
        '<div class="mz-conclusion"><div class="large fresh">'+bun(true,false)+'</div><div class="result">'+why+'</div></div>'+
        '<div class="note">Lielākā novirze no 220 °C</div><div class="summary"><span>○ A · '+A.D+' °C</span><span>◇ B · '+B.D+' °C</span></div>'+
        '<p class="b-good" id="bread-feedback">Pareizi! '+escape(s.achievement||'Risinājums apskatīts')+'.</p>';
    }
    const key=t.step===10?'A':'B',last=t.step===12;
    const prompt=last?title('A/B','Kur siltums sadalās vienmērīgāk?',
        'Izvēlies mazāko novirzi. Ja tās ir vienādas, der abi izkārtojumi.'):
      title(key,'Cik grādu līdz tālākajam punktam?',s.options.plot?
        'Sāc no 220 °C līnijas. Atrodi tālāko '+(key==='A'?'apli':'rombu')+' un ievelc atbildi.':
        'Atrodi '+key+' rindā vidējo temperatūru, kas ir vistālāk no 220 °C.');
    const question=last?'<div class="finish">'+button('A','A · '+t.answers.A+' °C',true)+button('B','B · '+t.answers.B+' °C',true)+'</div>':
      '<div class="sum">'+key+' '+target+' °C</div>'+choices(t,[0,1,2,3,4],true);
    const f=s.result[s.series].forms[s.index];
    const note=t.inspected?'<div class="plot-note">'+s.series+(s.index+1)+' · '+f.mean+' °C'+
      (s.options.steps?' · ('+f.halves[0].values.join(' + ')+') ÷ 6':'')+'</div>':'';
    return prompt+'<div class="'+(s.options.plot?'mini-view':'')+'">'+
      (s.options.plot?graph(s,'tiles'):shelves(s))+
      '<div class="question-side">'+question+hint(t)+note+'</div></div>';
  }
  function view(s){
    const t=s.tiles, i=t.step;
    const content=i>=10?compareView(s):collecting(t)?collectView(s,form(s,0)):meanView(s,form(s,i));
    const stats=progress(t.rows);
    const showShelf=i<10 || s.options.plot || i===13;
    const phase=i===13?'result':i>=10?'compare':collecting(t)?'collect':t.solved?'solved':'mean';
    return '<section id="klaips-lab" data-phase="'+phase+'" aria-label="Vienmērība ar skaitļu rūtiņām">'+
      goal(s,stats)+content+(showShelf?shelves(s):'')+historyView(s,stats)+'<span id="kl-ghost" aria-hidden="true" hidden></span></section>';
  }
  function message(s){
    const t=s.tiles;
    if(t.hint)return t.hint;
    if(t.step===10&&t.manual!==null&&!t.inspected)return unlocked(s,progress(t.rows)).replace(/<\/?b>/g,'')+' Atrodi lielāko novirzi izkārtojumam A.';
    if(collecting(t)){
      const sum=total(filled(t).map(k=>form(s,0).values[k]));
      return 'Savākti '+filled(t).length+' no 6. Summa '+sum+' °C.';
    }
    if(t.step<10){
      const f=form(s,t.step);
      return f.label+(t.solved?' · Pareizi! '+f.mean+' °C. Novirze '+f.delta+' °C.':
        ' · Summa '+total(f.values)+'. Kāda ir vidējā temperatūra?');
    }
    if(t.step===13)return 'Pareizi! '+breadLessons.verdict(s);
    if(t.step===12)return 'Kurš izkārtojums ir vienmērīgāks?';
    return 'Atrodi lielāko novirzi no 220 °C izkārtojumam '+(t.step===10?'A.':'B.');
  }

  // Use indices so that equal temperatures can be collected once each, in any order.
  function collect(t,cmd,n,slot){
    const add=(k,pos)=>{
      if(Number.isInteger(k) && k>=0 && k<6 && !t.slots.includes(k) && t.slots[pos]===null)t.slots[pos]=k;
    };
    if(cmd==='rest'){
      for(let k=0;k<6;k++)add(k,t.slots.indexOf(null));
    }else add(n,slot??t.slots.indexOf(null));
  }
  // Steps 0–9 are the ten means. Steps 10 and 11 ask for distances, 12 for the final choice.
  function play(s,el,slot,win){
    const t=s.tiles,cmd=el.dataset.cmd,n=Number(el.dataset.num),i=t.step;
    t.hint='';t.miss=null;
    if(collecting(t)){
      collect(t,cmd,n,slot);
    }else if(i<10 && !t.solved){
      if(!Number.isFinite(n))return;
      const f=form(s,i);
      record(s,t,i,f,n);
      if(n!==f.mean){
        t.miss=n;
        t.hint=n+' × 6 = '+(n*6)+'. '+(n<f.mean?'Pamēģini lielāku skaitli.':'Pamēģini mazāku skaitli.')+
          (t.rows[i].guesses.length===1&&i>0&&progress(t.rows.slice(0,i)).streak?' Virkne sākas no jauna. Kopskaits saglabājas.':'');
      }else{
        t.solved=true;
        t.showDivision=false;
        unlock(s);
      }
    }else if(i<10 && t.solved){
      if(cmd!=='next')return;
      t.step++;
      t.solved=false;
      t.inspected=false;
    }else if(i===10||i===11){
      const key=i===10?'A':'B';
      if(n!==s.result[key].D){
        t.miss=n;
        t.hint=n<s.result[key].D?'Ir vēl tālāka temperatūra. Skaties abpus 220 °C.':
          s.options.plot?'Sāc no 220 °C. Viena iedaļa ir 2 °C.':'Salīdzini attālumus līdz 220 °C.';
      }else{
        t.answers[key]=String(n);
        t.step++;
        t.inspected=false;
      }
    }else if(i===12 && (cmd==='A'||cmd==='B')){
      // Use the same grader and victory bookkeeping as the full exercise, including ties.
      t.answers.best=cmd;
      s.attempts++;
      const result=breadMath.grade(2,s.result,t.answers,'A');
      if(result.error)t.hint=result.error;
      else{t.step=13;win();}
    }
    selectTask(s);
    return t.hint?'#klaips-lab '+(cmd?'[data-cmd="'+cmd+'"]':'[data-num="'+n+'"]'):
      t.step===13?'[data-start="3"]':'#klaips-lab :is([data-num],[data-cmd])';
  }
  // Delegate events to the permanent game container so rerendering never adds listeners.
  function bind(scene,submit,say){
    let dragging=null,ghost=null,root=null;
    function nearest(x,y){
      let best=null,dist=Infinity;
      for(const box of scene.querySelectorAll('#klaips-lab [data-drop]')){
        const r=box.getBoundingClientRect();
        const d=Math.hypot(x-r.left-r.width/2,y-r.top-r.height/2);
        if(d<dist&&d<=Math.max(r.width,r.height)*.87+9){dist=d;best=box}
      }
      if(!best&&scene.querySelector('#klaips-lab [data-zone]')){
        const zone=scene.querySelector('[data-zone]').getBoundingClientRect();
        if(x>=zone.left&&x<=zone.right&&y>=zone.top&&y<=zone.bottom)best=scene.querySelector('[data-drop]');
      }
      return best;
    }
    let blocked=null;
    function cancel(){
      if(!dragging)return;
      const {source,id,moved}=dragging;
      if(moved)blocked=source;
      dragging=null;ghost.hidden=true;source.classList.remove('flying');
      scene.querySelector('.lit')?.classList.remove('lit');
      if(source.hasPointerCapture(id))source.releasePointerCapture(id);
    }
    // Ignore a synthetic click after a drag, even if the drag was cancelled with Escape.
    scene.addEventListener('click',e=>{
      if(e.detail>0&&blocked&&blocked.contains(e.target)){e.preventDefault();e.stopImmediatePropagation()}
      blocked=null;
    },true);
    scene.addEventListener('pointerdown',e=>{
      const source=e.target.closest('#klaips-lab button[data-num]');
      if(!source||e.button!==0||!e.isPrimary||dragging)return;
      blocked=null;
      root=source.closest('#klaips-lab');
      ghost=root.querySelector('#kl-ghost');
      dragging={source,id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
      source.setPointerCapture(e.pointerId);
    });
    // A quick tile drag can look like a fling. Cancel that gesture only on number
    // tiles so the browser still dispatches the next tap on "Salikt pārējos".
    scene.addEventListener('touchmove',e=>{
      if(e.cancelable && e.touches.length===1 && e.target.closest('.turn-lab button[data-num]'))e.preventDefault();
    },{passive:false});
    scene.addEventListener('pointermove',e=>{
      const d=dragging;
      if(!d||e.pointerId!==d.id)return;
      if(!d.source.isConnected){cancel();return;}
      if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<6)return;
      const r=root.getBoundingClientRect();
      if(!d.moved){
        d.moved=true;d.source.classList.add('flying');
        ghost.textContent=d.source.textContent;ghost.style.width=d.source.offsetWidth+'px';ghost.hidden=false;
      }
      ghost.style.left=Math.max(32,Math.min(r.width-32,e.clientX-r.left))+'px';
      ghost.style.top=Math.max(32,Math.min(r.height-32,e.clientY-r.top))+'px';
      scene.querySelector('.lit')?.classList.remove('lit');
      nearest(e.clientX,e.clientY)?.classList.add('lit');
    });
    scene.addEventListener('pointerup',e=>{
      const d=dragging;
      if(!d||e.pointerId!==d.id)return;
      const dest=d.moved?nearest(e.clientX,e.clientY):null;
      cancel();
      if(!d.moved)return;
      if(dest)submit(d.source,Number(dest.dataset.drop));
      else say('Skaitlis atgriezās vietā. Vari arī tam pieskarties.');
    });
    for(const name of ['pointercancel','lostpointercapture'])scene.addEventListener(name,e=>{if(dragging?.id===e.pointerId)cancel()});
    window.addEventListener('keydown',e=>{if(e.key==='Escape')cancel()});
    window.addEventListener('blur',cancel);
    return cancel;
  }
  return {remember,credit,fresh,view,selectTask,bind,play,message,progress,goalMeter,historyView,draft,collect,landing,sumBar,title:heading('h3'),arrow,
    choices,hint,target,divisionToggle,divisionPanel};
})();

// The plan table is derived from the same workshop engine as the guided tray.
const breadSeason=(()=>{
  function plans(){
    return breadMath.maps.flatMap((map,index)=>{
      const result=breadMath.compare(map,3);
      return [0,1,2].map(plan=>[index+1,plan,breadMoods.temperatures(result,plan)])
        .filter(row=>row[2].some(t=>t!==220));
    });
  }
  const ids=[0,1,2,3,4];
  const titles=['','Pazudušais','Atzīmes','Viens grāds','Melis','Divi pazuduši','Lielā lieta'];
  // Rows specify type, card, plan index, missing bun, optional second bun and liar.
  const season=[
    [1,1,0,4], [2,2,2,0], [3,5,1,0], [4,2,0,4,null,2], [5,1,0,4,1],
    [3,9,0,4], [4,4,2,3,null,2], [2,10,0,3], [5,3,2,3,0], [6,12,2,0,1,3]
  ];
  // Keep the original deck indices as stable keys for medals and saved sessions.
  const path=[0,2,3,4];
  const initial=t=>t.kind===3?'probe':t.liar!==null?'liar':t.kind===1?'hunt':'balance';
  const discriminates=(task,d)=>!!d&&task.temp.every(t=>possible(t,d).length===1);
  const positionName=s=>s.alternate?'Patstāvīgi · jauna plāts':path.includes(s.num)?'Lieta '+(path.indexOf(s.num)+1)+' no 4':'Arhīvs · Nr. '+(s.num+1);
  const completed=s=>s.finished===15;
  const medal=s=>s.pages===255?'★ Galvenais detektīvs':completed(s)?'★ Ceptuves detektīva zīme':'';
  // A case keeps its original identity in work, including on a second visit.
  function archiveIds(kind){
    return cases().flatMap((t,i)=>!path.includes(i)&&t.kind===kind&&
      (!([3,4].includes(kind))||t.answer!==220)?[i]:[]);
  }
  function another(s,kind,exclude=-1){
    const choices=archiveIds(kind).filter(n=>n!==exclude);
    const start=choices.indexOf(s['last'+kind])+1;
    const queue=choices.slice(start).concat(choices.slice(0,start));
    return queue.find(n=>!s.work['case'+n])??queue[0];
  }
  const pauseButton='<button type="button" data-action="pauseCases">Pietiek šodienai</button>';
  function make(kind,temp,first,second=null,liar=null){
    if(second!==null&&temp[first]<temp[second])[first,second]=[second,first];
    const visible=ids.filter(i=>i!==first&&i!==second);
    const marks=visible.map(i=>220-temp[i]);
    const sum=marks.reduce((a,b)=>a+b,0)+(5-visible.length)*220;
    const gap=second===null?0:temp[first]-temp[second];
    const answer=second===null?sum:(sum+gap)/2;
    return {kind,temp,first,second,liar,visible,marks,sum,gap,answer,other:sum-answer};
  }
  const signature=t=>[t.kind,...t.temp,t.first,t.second,t.liar].join('/');
  let cached;
  function cases(){
    if(cached)return cached;
    const rows=plans();
    const deck=season.map(([kind,map,plan,...ids])=>make(kind,rows.find(r=>r[0]===map&&r[1]===plan)[2],...ids));
    // Fold equivalent maps before scheduling. After the fixed season, alternate
    // question types and consume each distinct presentation only once.
    const distinct=[...new Map(rows.map(r=>[r[2].join(),r[2]])).values()];
    const seen=new Set(deck.map(signature)),queues=[[],[],[],[]];
    function put(t){
      const sig=signature(t);if(seen.has(sig)||t.gap===8)return;
      seen.add(sig);queues[t.kind-2].push(t);
    }
    for(let n=0;n<distinct.length*5;n++){
      const v=distinct[n%distinct.length],i=(n+Math.floor(n/distinct.length))%5;
      for(const kind of [2,3])put(make(kind,v,i));
      for(const j of ids)if(v[i]>v[j])put(make(5,v,i,j));
    }
    for(let offset=1;offset<=4;offset++)for(const v of distinct)for(const i of ids){
      put(make(4,v,i,null,(i+offset)%5));
    }
    // A second liar identity supplies fresh interleaved puzzles when the single
    // missing-bun queues run out. Stop before repeating a question type.
    let turn=0;
    for(;;){
      const choices=[0,1,2,3].map(n=>(turn+n)%4).filter(n=>queues[n].length&&deck.at(-1).kind!==n+2);
      if(!choices.length)break;
      const n=choices[0];
      const j=queues[n].findIndex(x=>String(x.temp)!==String(deck.at(-1).temp));
      deck.push(queues[n].splice(Math.max(0,j),1)[0]);turn=(n+1)%4;
    }
    cached=deck;return deck;
  }
  const voice=(t,d,mirror=false)=>mirror?8-breadMoods.level(t+d):breadMoods.level(t+d);
  const candidates=t=>Array.from({length:9},(_,i)=>216+i).filter(n=>voice(n,0)===voice(t,0));
  const possible=(t,d)=>candidates(t).filter(n=>voice(n,d)===voice(t,d));
  const matches=(task,x,y)=>task.second===null?x===task.sum:x+y===task.sum&&x-y===task.gap;
  const basketNames=['Piparu','Pogu','Magoni','Ūsu','Rūdi'];
  const ownerNames=['Pipara','Pogas','Magones','Ūsas','Rūda'];
  // The progress banner and the board must give the same next action, including in the archive.
  function pairStep(s,task,names){
    const gap=s.basket-s.second,first=names[task.first],second=names[task.second];
    if(gap===task.gap)return s.tied?'Kustini abus grozus kopā un spied «Atlaid dēli!».':
      'Starpība der! Spied «Sasiet ar '+task.gap+'\u00a0°C virvi».';
    if(gap<task.gap&&s.basket===224)return first+' ir malā. Tagad velc '+basketNames[task.second]+' pa kreisi.';
    if(gap<task.gap&&s.second===216)return second+' ir malā. Tagad velc '+basketNames[task.first]+' pa labi.';
    return 'Velc abus grozus, līdz '+first+' ir par '+task.gap+'\u00a0°C siltāks nekā '+second+'.';
  }
  function startBaskets(task,n){
    const choices=[217,223,220,218,222,219,221];
    const x=n?choices.slice(n%4).find(t=>t!==task.answer):220;
    const y=choices.find(t=>t!==task.other&&t!==x&&t+x!==task.sum);
    return [x,y];
  }
  // Page numbers 1–8 share a notebook between the mystery and the three challenges.
  const secrets=[
    ['Pirmā pazušana','Tikai viens teikums nosauc precīzu skaitli: 220.'],
    ['Jāņa atzīmes','Saskaiti atzīmes, un tu zini, cik tālu no 220 ir piektais.'],
    ['Viens regulatora pagrieziens','Viens grāds var pastāstīt vairāk nekā četri.'],
    ['Kāda lieta par meli','Pie 220 pat melis pasaka patiesību.'],
    ['Divi tukši grozi','Summa un starpība kopā atklāj divus nezināmos.'],
    ['Pieci reizē · Pierādi','Regulators virvi pārbīda, bet neīsina.'],
    ['Pieci reizē · Sviras','Svira palīdz tad, ja tās abiem rausīšiem vajag vienu un to pašu virzienu.'],
    ['Pieci reizē · Pārgriez','Vidējais var smaidīt, kamēr viens gals svilst.']
  ];
  const places=['Dvielis','Skatlogs','Lete','Spogulis','Palodze'];
  const tally=bits=>bits.toString(2).split('1').length-1;
  const placeBit=(i,t)=>1<<(5*i+breadMoods.level(t)-2);
  function example(s,n){
    const {names,states}=breadMoods;
    const sign=x=>x<0?'−'+(-x):x?'+'+x:'0';
    const decimal=x=>String(x).replace('.',',');
    if(n<=5){
      const index=s['paper'+n]??n-1;
      const t=cases()[index]?.kind===n?cases()[index]:cases()[n-1],who=names[t.first];
      if(n===1){
        const i=t.visible.find(j=>t.temp[j]===220);
        return names[i]+' pie 220 °C teica «'+states[4][2]+'»';
      }
      if(n===2)return 'Saskaiti četras regulatora atzīmes ar to zīmēm. '+t.marks.map(m=>m<0?'('+sign(m)+')':String(m)).join(' + ')+
        ' = '+sign(t.answer-220)+'. '+who+' · 220 + ('+sign(t.answer-220)+') = '+t.answer+' °C.';
      if(n===3){
        const d=s.probeStep,i=t.visible.find(j=>candidates(t.temp[j]).length===2&&voice(t.temp[j],0)!==voice(t.temp[j],d))??t.visible[0];
        const v=t.temp[i];
        return names[i]+' pirms pagrieziena teica «'+states[voice(v,0)][2]+'» Pēc '+sign(d)+' °C — «'+states[voice(v,d)][2]+'» Sākumā bija '+v+' °C.';
      }
      if(n===4)return names[t.liar]+' meloja, bet '+t.temp[t.liar]+' '+sign(220-t.temp[t.liar])+' = 220 °C. Spogulī 220 paliek 220.';
      return who+' un '+names[t.second]+' kopā deva '+t.sum+' °C. '+who+' bija par '+t.gap+' °C siltāks. ('+t.sum+' + '+t.gap+') ÷ 2 = '+t.answer+' °C, un '+t.answer+' − '+t.gap+' = '+t.other+' °C.';
    }
    const index=n===6?s.ropeCard:n===7?s.leverCard:s.sliceCard;
    const card=breadFive.deck[index%breadFive.deck.length],prefix=(index+1)+'. karte · ';
    if(n===6){
      const v=card.start.tins.map(t=>t.before.avg);
      return prefix+Math.max(...v)+' − '+Math.min(...v)+' = '+card.start.spread+' °C. Virve bija garāka par joslu (222 − 218 = 4 °C).';
    }
    if(n===7){
      const l=breadLevers.create(index,card.start);
      return prefix+'Visi pieci '+sign(l.k)+' °C. '+l.good.map(i=>names[i]).join(' un ')+' vēl '+sign(l.s)+' °C. Iznāca '+breadLevers.heat(l.v,l.good,l.k,l.s).join(', ')+' °C.';
    }
    const tin=card.lazy.tins[s.sliceBun];
    return prefix+names[s.sliceBun]+' · vidējais '+decimal(tin.before.avg)+' °C, gali '+decimal(tin.before.parts[0])+' un '+decimal(tin.before.parts[2])+' °C. Pēc pagrieziena galu starpība saruka no '+decimal(tin.before.gap)+' līdz '+decimal(tin.after.gap)+' °C.';
  }
  function album(s){
    const row=(name,i)=>'<tr><th scope="row">'+name+'</th>'+ids.map(j=>{
      const hit=!!(s.seenPlaces&(1<<(j*5+i))),na=i===2&&j===2;
      return '<td class="'+(na?'na':hit?'hit':'')+'"><span aria-hidden="true">'+(na?'—':hit?'✓':'·')+'</span><span class="game-reader-title">'+(na?'Nav iespējams':hit?'Atrasts':'Vēl jāatrod')+'</span></td>';
    }).join('')+'</tr>';
    return '<div class="detective-album"><table><caption>Kurš kur slēpās · '+tally(s.seenPlaces)+'/24</caption>'+
      '<thead><tr><th scope="col">Vieta</th>'+breadMoods.names.map(name=>'<th scope="col">'+name+'</th>').join('')+
      '</tr></thead><tbody>'+places.map(row).join('')+'</tbody></table><small>✓ Atrasts　· Vēl jāatrod　— Magone uz letes neslēpjas.</small></div>';
  }
  function book(s){
    const complete=medal(s);
    const rows=secrets.map(([cue,lesson],i)=>{
      const open=!!(s.pages&(1<<i));
      return '<li '+(open&&(i===5&&s.halfProof||i===6&&s.leverGold)?'class="rd-master" ':'')+'data-page="'+(i+1)+'" data-open="'+open+'"><span class="seal">'+(i+1)+'</span><div>'+
        (open?'<strong>'+lesson+'</strong>'+((s.helpPages&(1<<i))?'<span class="merit-help">Ar palīdzību</span><button type="button" class="page-retry" data-case="practice" data-i="'+(i+1)+'">Atrisināt patstāvīgi</button>':'')+'<p>'+example(s,i+1)+'</p>'+(i===5&&(s.halfProof||s.halfSolved)?'<b>'+(s.halfProof?'★ ':'')+'Der jebkuram skaitlim: (224 + s) − (216 + s) = 8</b>':''):'<small>Aizzīmogots</small><br>'+cue)+'</div></li>';
    });
    return '<details id="bread-book"><summary><span>Florences noslēpumu burtnīca · '+tally(s.pages)+'/8'+
      (complete?'<strong class="detective-medal" title="Ceptuves detektīva zīme">'+complete+'</strong>':'')+
      '</span></summary><ol>'+rows.join('')+'</ol>'+album(s)+'</details>';
  }
  // Assistance belongs to the whole case or card. A mistake only affects its own award.
  // A solved task cannot be submitted again for a first-try reward.
  const cardId=index=>index%breadFive.deck.length;
  const assisted=(s,index)=>!!(s.helpCards&(1<<cardId(index)));
  function helpCard(s,index){s.helpCards|=1<<cardId(index);save(s);}
  function merit(s,key,event,helped=false){
    const previous=s.work[key];
    if(previous==='gold'||previous==='done')return false;
    const earned=event==='solve'&&!previous&&!helped;
    s.work[key]=event==='solve'?(earned?'gold':'done'):'miss';
    save(s);
    return earned;
  }
  function cardMark(s,index,task,event){
    return merit(s,task+cardId(index),event,assisted(s,index));
  }
  const note=(s,n)=>s.upgraded===n?'Tagad jau patstāvīgi!':s.helpPages&(1<<(n-1))?'Ar palīdzību':'';
  function award(s,n,index=0,bun=0){
    // Retain original examples and never downgrade an earned page.
    if(!n){save(s);return;}
    const bit=1<<(n-1),first=!(s.pages&bit),helped=n<=5?s.caseHelp:assisted(s,index);
    const previous=n===6?s.ropeCard:n===7?s.leverCard:s.sliceCard;
    const eligible=n===1||(n<=5
      ?s.num!==(s['paper'+n]??n-1)&&cases()[s.num]?.kind===n
      :cardId(previous)!==cardId(index));
    s.upgraded=0;
    if(first){
      if(n>=2&&n<=5&&cases()[s.num]?.kind===n)s['paper'+n]=s.num;
      if(n===3)s.probeStep=s.turn;
      if(n===6)s.ropeCard=index;
      if(n===7)s.leverCard=index;
      if(n===8){s.sliceCard=index;s.sliceBun=bun;}
      s.pages|=bit;
      if(helped)s.helpPages|=bit;
    }else if(!helped&&eligible&&(s.helpPages&bit)){
      s.helpPages&=~bit;s.upgraded=n;
    }
    save(s);
    const el=document.getElementById('bread-book');
    if(!el)return;
    const open=el.open;
    el.outerHTML=book(s);
    document.getElementById('bread-book').open=open;
    const live=document.getElementById('bread-unlocked');
    if(live&&(first||s.upgraded))live.textContent=(first?'Burtnīcā atvērta '+n+'. lapa. ':'')+note(s,n)+(first&&s.pages===255?' ★ Galvenais detektīvs!':'');
  }
  // The graph is another way to solve the first case. Both routes use the same album.
  const trail=()=>({rdBake:null,rdChart:false,rdNormal:false,rdLedger:false,rdTries:0,rdErrors:0,rdFirst:false,rdFormula:false,rdGuess:0,rdStep:0,rdProof:0,rdHeat:0,rdFan:0,rdJump:false,rdRoute:0,rdKnots:0,rdSpan:-1,rdBand:-1,rdChange:0,rdEnough:0,rdPlan:false,rdTested:false,rdGilt:false,rdChoice:0,rdChecked:-1});
  const defaults=()=>({...trail(),version:2,lastPart:-1,alternate:false,finished:0,returnCase:null,last2:-1,last3:-1,last4:-1,last5:-1,last6:-1,paper2:1,paper3:2,paper4:3,paper5:4,confirmed:false,tied:false,formula:false,sumField:-1,coldField:-1,hotField:-1,work:{},caseHelp:false,caseFirst:false,helpCards:0,helpPages:0,upgraded:0,halfSolved:false,leverGold:false,halfProof:false,soloIndex:-1,soloKnots:0,soloHeat:0,soloRoute:0,soloSpan:-1,soloBand:-1,soloChange:0,soloEnough:0,soloTrials:0,pages:0,seenPlaces:0,probeStep:0,ropeCard:0,leverCard:0,sliceCard:0,sliceBun:0,second:223,turn:0,active:0,solved:0,liarGuess:-1,tries:0,released:false,gold:0,guideSeen:false,guideTarget:-1,lastMark:-1,savedHint:0,num:0,stage:'hunt',found:0,shift:0,heard:0,calc:0,basket:220,open:false,card:-1,stamps:0});
  // Use only this tab. The learning journal never consumes mystery state.
  const key='bread.detective.session.v1';
  function save(s){
    try{sessionStorage.setItem(key,JSON.stringify(s));}catch{/* Storage is optional. */}
  }
  function fresh(){
    const s=defaults();
    try{
      const data=JSON.parse(sessionStorage.getItem(key));
      if(!data||!Number.isInteger(data.num)||data.num<0)return s;
      const legacy=!data.work;
      if(!legacy)for(const [id,value] of Object.entries(data.work)){
        if(/^(case|lever|half|wind|master)\d+$/.test(id)&&['done','miss','gold'].includes(value))s.work[id]=value;
      }
      for(const field of Object.keys(s)){
        const value=data[field];
        if(typeof s[field]==='boolean'&&typeof value==='boolean'||typeof s[field]==='number'&&Number.isSafeInteger(value))s[field]=value;
      }
      if(['hunt','calc','balance','choose','won','probe','liar','truth','mirror','door','archive'].includes(data.stage))s.stage=data.stage;
      if(s.pages<0||s.pages>255||s.seenPlaces<0||s.seenPlaces>=1<<25||Math.abs(s.probeStep)>4||
        Math.min(s.ropeCard,s.leverCard,s.sliceCard,s.sliceBun)<0||s.sliceBun>4)return defaults();
      s.helpPages&=s.pages;
      if(legacy){
        // Keep historical awards. A historic page alone does not establish help.
        if(s.stage==='won'||(s.pages&1)||s.rdGuess===222)s.work['case'+(s.stage==='won'?s.num:0)]='done';
        if(s.pages&1)s.work.case0='done';
        if(s.stage!=='won'&&s.savedHint>0)s.caseHelp=true;
        s.caseFirst=s.num===0?s.rdFirst:s.stage==='won'&&s.tries===1;
        if(s.halfProof)s.halfSolved=true;
      }
      // A removed pair or a re-ordered follow-up needs a fresh clue, never a blank album.
      if(s.num>=cases().length||legacy&&s.num>=8){
        s.num=Math.min(s.num,cases().length-1);
        const t=cases()[s.num];
        Object.assign(s,{stage:initial(t),tries:0,shift:0,turn:0,active:0,solved:0,released:false,savedHint:0,caseHelp:false});
        [s.basket,s.second]=startBaskets(t,s.num);
      }
      // A damaged optional worksheet must not invalidate the detective journal.
      if(s.soloIndex<0||s.soloIndex>10000||s.soloKnots<0||s.soloKnots>3||Math.abs(s.soloHeat)>4)s.soloIndex=-1;
      if(!s.num&&data.rdTries===undefined&&s.rdGuess){
        // Earlier sessions counted chart answers as scale checks.
        s.rdTries=Math.max(1,s.tries);s.tries=0;
        s.rdErrors=Math.max(0,s.rdTries-Number(s.stage==='won'));
        s.rdFirst=s.stage==='won'&&!s.rdErrors;
      }
      if(s.num!==0||s.rdGuess!==0&&(s.rdGuess<216||s.rdGuess>224)||![0,1,2].includes(s.rdStep)||
        ![0,1,2].includes(s.rdProof)||Math.abs(s.rdHeat)>4||s.rdFan<0||s.rdFan>3||
        (s.rdStep&&s.stage!=='won')||(s.rdChoice<0||s.rdChoice>3||s.rdChecked< -1||s.rdChecked>3||s.rdKnots<0||s.rdKnots>3))Object.assign(s,trail());
      // Old page stamps stay open. Old guesses alone are not new proof.
      if(s.rdStep===2&&(!s.rdProof||!breadRudis.proven({knots:s.rdKnots,length:s.rdSpan,band:s.rdBand,change:s.rdChange,enough:s.rdEnough},8)))s.rdStep=1;
      const t=cases()[s.num];
      if(data.version!==2){
        // The previous season ran in deck order. Never guess whether an old page used help.
        path.forEach((id,j)=>{
          if(id<s.num||id===s.num&&s.stage==='won'||['gold','done'].includes(s.work['case'+id]))s.finished|=1<<j;
        });
        if(s.pages===255)s.finished=15;
        if(s.stage==='choose'){s.stage='balance';s.confirmed=true;}
        if(s.stage==='truth')s.stage=t.kind===4?'mirror':'balance';
        if(s.stage==='balance'&&t.kind===4)s.stage='mirror';
        if(s.stage==='balance'&&t.kind===3)s.stage=discriminates(t,s.turn)?'door':'probe';
        if(s.savedHint&&s.stage!=='won')s.caseHelp=true;
        if(data.stage!==s.stage)s.savedHint=0;
        s.version=2;
      }
      if(data.returnCase&&Number.isInteger(data.returnCase.num)&&cases()[data.returnCase.num]&&
        validStep(cases()[data.returnCase.num],data.returnCase.stage))s.returnCase=ticket(data.returnCase);
      if(s.finished<0||s.finished>15)return defaults();
      if(!validStep(t,s.stage)||s.stage==='archive'&&!completed(s))s.stage=initial(t);
      if(s.tied&&(t.second===null||s.basket-s.second!==t.gap))s.tied=false;
      if(Math.abs(s.second-220)>4||Math.abs(s.turn)>4||s.active<0||s.active>1||s.solved<0||s.solved>31)return defaults();
      if(s.card>8||s.card< -1||s.calc<0||s.calc>2||s.stage==='calc'&&(s.num||s.calc>1)||Math.abs(s.shift)>4||Math.abs(s.basket-220)>4)return defaults();
      if(![0,1,2,3].includes(s.lastPart))s.lastPart=-1;
      // The detective's continuation belongs to this solved case, never to the independent tray.
      if(!s.num&&s.stage==='won'&&!s.rdStep&&data.rdBake){
        const index=breadRudis.cardFor(firstCase(s));
        if(index>=0&&data.rdBake.index===index){
          s.rdBake={index,...breadSteam.restore(index,data.rdBake)};
          if(data.rdBake.lv&&breadSteam.won(s.rdBake))
            s.rdBake.lv=breadLevers.restore(index,breadFive.deck[index].start,data.rdBake.lv);
        }
      }
      Object.defineProperty(s,'resumed',{value:true});
    }catch{return defaults()}
    return s;
  }
  function record(s,task){
    if((!s.num&&s.rdErrors)||s.tries>1)merit(s,'case'+s.num,'miss');
    s.caseFirst=merit(s,'case'+s.num,'solve',s.caseHelp);
    if(!s.num){s.rdFirst=s.caseFirst;s.rdJump=true;}
    for(const t of task.second===null?[task.answer]:[task.answer,task.other]){
      const k=breadMoods.level(t);
      s.heard|=1<<k;s.stamps|=1<<(k-2);
      if(s.caseFirst)s.gold|=1<<(k-2);
    }
    s.seenPlaces|=placeBit(task.first,task.answer);
    if(task.second!==null)s.seenPlaces|=placeBit(task.second,task.other);
    s.stage='won';s.savedHint=0;
    const step=path.indexOf(s.num);
    if(step!==-1)s.finished|=1<<step;
    const investigated=task.visible.every(i=>s.found&(1<<i));
    award(s,!s.num&&!investigated?0:task.kind<=5?task.kind:0);
  }
  // Notebook practice uses a different, existing five-bun tray, but keeps the
  // same first-case award key. Replaying a known case cannot mint a new star.
  function firstCase(s){
    if(!s.alternate)return cases()[0];
    const tray=breadFive.deck[4].start.tins.map(t=>t.before.avg);
    return make(1,tray,4);
  }
  function guessRudis(s,n){
    if(s.num!==0||!s.rdChart||s.stage==='won'||!Number.isInteger(n)||n<216||n>224)return;
    const task=firstCase(s);
    s.rdTries++;s.rdGuess=n;
    if(matches(task,n,0)){
      s.basket=n;
      record(s,task);
    }else {s.rdErrors++;merit(s,'case0','miss');}
  }
  const stepsByKind=[[],['hunt','calc','balance'],['balance'],['probe','door'],['liar','mirror'],['balance'],['liar','balance']];
  const validStep=(t,stage)=>stage==='won'||stage==='archive'||stepsByKind[t.kind].includes(stage);
  // Only transient investigation fields travel back from a notebook detour.
  // Restoring an old copy of the complete session would lose new rewards.
  function ticket(s){
    const allowed=['num','caseHelp','caseFirst','found','calc','tries','released','shift','lastMark','guideTarget',
      'savedHint','active','card','turn','solved','open','tied','formula','sumField','coldField','hotField',
      'confirmed','alternate','basket','second',...Object.keys(trail())];
    const base=defaults(),copy={stage:s.stage};
    for(const k of allowed)copy[k]=typeof s[k]==='boolean'&&typeof base[k]==='boolean'||Number.isSafeInteger(s[k])?s[k]:base[k];
    return copy;
  }
  function begin(s,num){
    const t=cases()[num];
    if(!path.includes(num))s['last'+t.kind]=num;
    Object.assign(s,trail(),{alternate:false,confirmed:false,caseHelp:false,caseFirst:false,upgraded:0,num,stage:initial(t),found:0,calc:0,tries:0,
      released:false,shift:0,lastMark:-1,guideTarget:-1,savedHint:0,active:0,card:-1,turn:0,solved:0,open:false,rdNormal:true,
      tied:false,formula:false,sumField:-1,coldField:-1,hotField:-1});
    [s.basket,s.second]=startBaskets(t,num);
    save(s);
  }
  function nextCase(s){
    if(s.returnCase){
      const resume=s.returnCase;s.returnCase=null;Object.assign(s,resume,{upgraded:0});
      if(s.stage!=='won'){save(s);return;}
    }
    const idx=path.indexOf(s.num);
    if(completed(s)&&(idx<0||idx===3)){s.stage='archive';s.savedHint=0;s.upgraded=0;save(s);return;}
    begin(s,idx>=0&&idx<3?path[idx+1]:path.find((n,j)=>!(s.finished&(1<<j)))??0);
  }
  function reopen(s,next=false){if(next)nextCase(s);else begin(s,0);}
  function practice(m,n){
    const s=m.mystery;
    if(!(s.helpPages&(1<<(n-1))))return;
    m.thermometer=false;m.rudisFive=null;
    if(n<=5){
      const id=n===1?0:another(s,n,s['paper'+n]);
      if(!s.returnCase&&s.num!==id)s.returnCase=ticket(s);
      begin(s,id);s.alternate=n===1;save(s);m.mode=0;
    }else{
      const prior=cardId(n===6?s.ropeCard:n===7?s.leverCard:s.sliceCard);
      const alternatives=breadFive.deck.map((_,j)=>cardId(prior+1+j)).filter(i=>i!==prior);
      const index=alternatives.find(i=>!assisted(s,i))??alternatives[0];
      const g=breadFive.fresh({index});
      if(n===7){g.step='lever';g.lv=breadLevers.create(index,g.card.start);}
      if(n===8)g.step='offer';
      m.five=g;m.mode=1;
    }
  }
  function mount(container,state,onHelp,{names,states:moods,level,face,svg}){
  const order=cases(),s=state.mystery;
  container.replaceChildren(container.querySelector('.b-defs'));
  container.setAttribute('aria-label','Kur palika piektais?');
  const crumbs=face(9);

  const root=document.createElement('div');
  root.id='rausu-lieta';
  root.innerHTML='<section class="mk"><div class="mk-content"></div><div class="mk-live" role="status" aria-atomic="true"></div></section>';
  container.append(root);
  const q=x=>root.querySelector(x), all=x=>[...root.querySelectorAll(x)];
  const page=q('.mk-content'),say=t=>{q('.mk-live').textContent=t};
  const indices=[0,1,2,3,4], degrees=Array.from({length:9},(_,i)=>216+i);
  const signed=n=>n<0?'−'+(-n):n>0?'+'+n:'0';
  const clamp=(n,a,b)=>Math.max(a,Math.min(n,b)), count=mask=>mask.toString(2).split('1').length-1;
  const btn=(act,html,cn='',i='',attrs='')=>'<button type="button" class="cursor-interaction '+cn+'" data-case="'+act+'" data-i="'+i+'" '+attrs+'>'+html+'</button>';
  const pressed=on=>'aria-pressed="'+on+'"';
  let task,double,temp, missing, visible, answer, exercises, hint=s.savedHint, timer;
  const marked=i=>Boolean(s.found&(1<<i)), known=k=>Boolean(s.heard&(1<<k));
  function setup(){
    task=s.num?order[s.num]:firstCase(s);double=task.second!==null;
    temp=task.temp;missing=task.first;visible=task.visible;answer=task.answer;
    exercises=visible.filter(i=>temp[i]!==220).slice(0,2);
  }
  const silhouette=svg('<path d="M17 92Q17 29 92 29Q167 29 167 92Q166 117 92 117Q18 117 17 92Z" fill="var(--muted)"/><text x="92" y="95" text-anchor="middle" fill="var(--paper)" font-weight="800" font-size="63">?</text>');
  function route(){
    return stepsByKind[task.kind];
  }
  function steps(){
    const labels={hunt:'Atzīmes',calc:'Aprēķini',balance:double?'Divi grozi':'Svari',probe:'Teikumi',door:'Aiz durvīm',liar:'Melis',mirror:'Spogulis'};
    const stages=route(),current=stages.indexOf(s.stage);
    if(stages.length===1)return '';
    return '<ol class="case-steps" aria-label="Izmeklēšanas soļi">'+stages.map((step,i)=>
      '<li '+(i===current?'aria-current="step"':i<current?'class="done"':'')+'><span aria-hidden="true">'+
      (i<current?'✓':i+1)+'</span>'+labels[step]+'</li>').join('')+'</ol>';
  }
  const story=()=>'<div class="tag">'+positionName(s)+' · '+titles[task.kind]+'</div>';
  function heading(title,note='Visu piecu vidējais bija tieši <b>220 °C.</b> <i>— Jānis</i>'){
    return '<div class="cap"><div>'+story()+'<h3>'+title+'</h3></div><div class="note">'+note+'</div></div>';
  }
  function info(text='',error=false){
    const el=q('.mc-feedback');
    if(el){el.textContent=text;el.classList.toggle('err',error)}
    if(text){say(text);requestAnimationFrame(keepVisible);}
  }
  const feedback='<div class="mc-feedback"></div>';
  const incomplete=()=>!s.num&&s.calc<2&&s.stage!=='won';
  function gallery(full=false){
    return moods.map(([range,name,quote],k)=>full||known(k)?
      incomplete()?btn('card',face(k)+'<span>'+name+'</span>','',k,pressed(s.card===k)+' aria-label="'+name+'. '+quote+'"'):
      btn(full?'thermo':'card',face(k)+'<span>'+range+'°</span>','',k,pressed(full?level(s.thermo)===k:s.card===k)+' aria-label="'+range+' °C. '+name+'. '+quote+'"'):
      btn('locked',silhouette+'<span>?</span>','',k,'disabled aria-label="Vēl nedzirdēta noskaņa"')).join('');
  }
  function evidence(){
    if(!q('.materials'))return;
    q('.materials summary').textContent='Lietas materiāli · '+count(s.heard)+' no 9 noskaņām';
    q('.materials .collection').innerHTML=gallery();
    const k=s.card;
    q('.evidence').innerHTML=k>=0&&known(k)?face(k)+'<div><b>'+moods[k][1]+(incomplete()?'':' · '+moods[k][0]+' °C')+'</b><div>«'+moods[k][2]+'»</div></div>':'Pieskaries atklātajai sejai, lai pārlasītu teikumu.';
  }
  function materials(){
    page.insertAdjacentHTML('beforeend','<details class="materials" '+(s.open?'open':'')+'><summary class="cursor-interaction"></summary>'+((s.num||s.stage==='won')?btn('repair','Atvērt termometru · 9 noskaņas','link'):'')+'<div class="collection"></div><div class="evidence"></div></details>');
    evidence();
    q('.materials').ontoggle=e=>{
      if(!e.target.isConnected||s.open===e.target.open)return;
      s.open=e.target.open;save(s);
    };
  }
  function adjust(label,value,absolute=false){
    const a=absolute?212:-4,b=absolute?228:4;
    return '<div class="reader"><label for="mk-adjust">'+label+'</label><b id="readout"></b></div>'+
      '<div class="slider">'+btn('minus','−','',-1,'aria-label="Samazināt par vienu grādu"')+
      '<div class="track"><input type="range" min="'+a+'" max="'+b+'" value="'+value+'" step="1" id="mk-adjust" class="cursor-interaction"><div class="ticks" aria-hidden="true">'+
      (absolute?[212,216,220,224,228]:[-4,-2,0,2,4].map(signed)).map(x=>'<span>'+x+'</span>').join('')+'</div></div>'+
      btn('plus','+','',1,'aria-label="Palielināt par vienu grādu"')+'</div>';
  }
  function read(value,absolute=false){
    const input=q('#mk-adjust');
    if(input.valueAsNumber!==value)input.value=value;
    q('#readout').textContent=(absolute?value:signed(value))+' °C';
    input.setAttribute('aria-valuetext',q('#readout').textContent);
    q('[data-case=minus]').disabled=value===+input.min;
    q('[data-case=plus]').disabled=value===+input.max;
  }
  const hintButton=()=>btn('hint','Mājiens','link');
  // Florence guides one discovery at a time. Keep her target while the dial moves,
  // even when a different bun crosses 220 °C along the way.
  const florence='<svg class="baker" aria-hidden="true" viewBox="0 0 64 64">'+
    '<path fill="#623625" d="M8 32Q1 52 15 56L24 53H42L51 56Q64 51 56 29Z"/>'+
    '<path fill="#268378" stroke="#154840" stroke-width="2" d="M10 62Q13 48 32 48T54 62"/>'+
    '<path fill="#fff5ce" d="m22 50 10 5 10-5-3 10-7-5-7 5z"/>'+
    '<ellipse cx="32" cy="35" rx="20" ry="18" fill="#ffcf96" stroke="#623625" stroke-width="2"/>'+
    '<path fill="#914c2a" d="M11 40Q15 35 17 28Q24 35 38 25Q43 30 53 33L50 21H11Z"/>'+
    '<g fill="#4a281d"><circle cx="24" cy="36" r="2"/><circle cx="40" cy="36" r="2"/></g>'+
    '<path d="M27 42q5 7 10 0" fill="none" stroke="#713821" stroke-linecap="round" stroke-width="2"/>'+
    '<path d="M18 41h3m22 0h3" stroke="#ec8251" stroke-width="4" stroke-linecap="round"/>'+
    '<path fill="#175f59" stroke="#133d39" stroke-width="2" d="M14 24 24 7Q28 0 49 6L40 10 51 24Q69 30 45 29L8 27Q-3 25 14 24Z"/>'+
    '<path fill="#f3a448" d="M17 18Q31 22 46 17L49 23Q31 27 14 23Z"/>'+
    '<path fill="#ffe694" d="m34 13 2 5 6 1-5 3 2 6-5-4-5 3 2-5-5-4h6Z"/></svg>';
  function huntGuide(){
    const left=visible.filter(i=>!marked(i));
    const guide=q('.hunt-guide'),button=q('[data-case=hint]');
    const done=!left.length;
    const full=hint===2&&!done;
    if(!hint||done)s.guideTarget=-1;
    else if(!left.includes(s.guideTarget)){
      // Start with a bun already at the target, otherwise try the smallest adjustment from zero.
      s.guideTarget=left.find(i=>temp[i]+s.shift===220)??
        [...left].sort((a,b)=>Math.abs(temp[a]-220)-Math.abs(temp[b]-220))[0];
    }
    const i=s.guideTarget;
    const goal=i<0?null:220-temp[i],ready=goal===s.shift;
    let message='';
    if(hint&&!done){
      const direction=s.shift<goal?'pa labi, lai kļūtu siltāk':'pa kreisi, lai kļūtu vēsāk';
      const press='Spied uz vārda <b>«'+names[i]+'»</b>.';
      if(ready)message=(full?'Regulators rāda <b>'+signed(goal)+' °C</b>. ':'Ieklausies! «'+moods[4][2]+'» ')+press;
      else if(full)message='Bīdi regulatoru '+(s.shift<goal?'pa labi':'pa kreisi')+' līdz <b>'+signed(goal)+' °C</b>. '+press;
      else message='Skaties, ko saka <b>'+names[i]+'</b>. Bīdi regulatoru '+direction+'.';
    }
    // Update the text in place so the focused button survives a hint or a keypress.
    if(guide.innerHTML!==message)guide.innerHTML=message;
    q('.last-mark').textContent=visible.includes(s.lastMark)&&marked(s.lastMark)?'✓ '+names[s.lastMark]+' '+signed(220-temp[s.lastMark])+'°':'';
    button.hidden=done;
    button.textContent=['Mājiens','Parādi, kā','Bez mājiena'][hint];
    button.classList.remove('offer');
    all('.loaf').forEach(el=>{
      const target=full&&+el.dataset.i===i;
      el.classList.toggle('guided',target);
      el.classList.toggle('ready',target&&ready);
      if(!marked(+el.dataset.i)){
        el.querySelector('.stamp').textContent=target?(ready?'Spied te!':'Mērķis '+signed(goal)+'°'):'Atzīmēt';
      }
      if(target)el.setAttribute('aria-describedby','florence-message');
      else el.removeAttribute('aria-describedby');
    });
    all('.ticks span').forEach((tick,j)=>tick.classList.toggle('aim',full&&goal===2*j-4));
    const counter=q('.progress-label');
    const n=count(s.found);
    if(counter.dataset.count!==String(n)){
      counter.dataset.count=n;
      counter.innerHTML='<b>Atzīmēti '+n+' no 4</b>'+
        (left.length&&s.found?'<span>Vēl jāatzīmē · '+left.map(j=>names[j]).join(', ')+'</span>':'');
    }
  }
  function hunt(){
    page.innerHTML=heading('Atzīmē četrus rausīšus pa vienam')+
      '<div class="florence">'+florence+'<div><div class="guide-name">Florence <span class="last-mark"></span></div>'+
      '<div class="case-instruction hunt-guide" id="florence-message"></div></div>'+
      btn('hint','Mājiens','guide-help','','aria-controls="florence-message"')+'</div>'+
      '<div class="pan">'+visible.map(i=>btn('mark','','loaf',i)).join('')+
      '<div class="absent"><span class="quote">Kur es paliku?</span>'+crumbs+'<span class="ticket">'+names[missing]+'</span><span class="stamp">Pazudis</span></div></div>'+
      adjust('Siltuma regulators',s.shift)+feedback+'<div class="mc-footer"><div class="progress-label" role="status" aria-atomic="true"></div>'+
      btn('continue','Uz aprēķiniem →','main')+'</div>';
    hint=clamp(hint,0,2);
    updateHunt();
  }
  function updateHunt(){
    const before=s.heard;
    all('.loaf').forEach(el=>{
      const i=+el.dataset.i,t=temp[i]+s.shift,k=level(t);
      s.heard|=1<<k;
      const stamp=marked(i)?'✓ Pie '+signed(220-temp[i])+'°':'Atzīmēt';
      el.classList.toggle('new',marked(i)&&!el.classList.contains('found'));
      el.classList.toggle('found',marked(i));
      el.setAttribute('aria-label',names[i]+'. '+moods[k][2]+' '+stamp);
      el.setAttribute('aria-pressed',String(marked(i)));
      el.innerHTML='<span class="quote">'+moods[k][2]+'</span>'+face(k)+'<span class="ticket">'+names[i]+'</span><span class="stamp">'+stamp+'</span>';
    });
    read(s.shift);
    huntGuide();
    q('[data-case=continue]').hidden=count(s.found)!==visible.length;
    if(before!==s.heard)evidence();
  }
  function mark(i){
    if(marked(i)){info(names[i]+' jau ir pierakstos. Regulatora atzīme bija '+signed(220-temp[i])+' °C.');return}
    const delta=temp[i]+s.shift-220;
    if(delta!==0){
      mistake();
      info(names[i]+' vēl nav pie 220 °C. '+(delta<0?'Pagriez regulatoru pa labi, lai kļūtu siltāk.':'Pagriez regulatoru pa kreisi, lai kļūtu vēsāk.'),true);return;
    }
    s.found|=1<<i;s.lastMark=i;
    updateHunt();
    info();
    say(names[i]+' · atzīme '+signed(s.shift)+' °C. '+q('.hunt-guide').textContent);
    if(count(s.found)===4){
      const next=q('[data-case=continue]');
      next.focus({preventScroll:true});
      next.scrollIntoView({block:'nearest',behavior:'instant'});
    }
  }
  function ledger(done){
    return '<div class="ledger">'+visible.map(i=>{
      const solved=done||exercises.indexOf(i)>=0&&exercises.indexOf(i)<s.calc;
      return '<div class="slip'+(!done&&exercises[s.calc]===i?' current':'')+'">'+face(solved?level(temp[i]):4)+'<b>'+names[i]+'</b>'+
        '<span>Reg. '+signed(220-temp[i])+'°</span><strong>'+(solved?temp[i]+' °C':'?')+'</strong></div>';
    }).join('')+'</div>';
  }
  function calculate(){
    const i=exercises[s.calc],d=220-temp[i];
    page.innerHTML=heading(names[i]+' · cik grādu bija sākumā?','Regulatora atzīme rāda, par cik grādiem mainīji siltumu līdz <b>220 °C.</b>')+
      ledger(false)+'<div class="tag">Aprēķins '+(s.calc+1)+' no 2</div>'+
      '<div class="case-instruction">Atcel izmaiņu '+signed(d)+' °C, ievelkot vai izvēloties pretējo skaitli.</div><div class="math">220 <span class="drop" aria-label="Izmaiņa">?</span> <span>= ? °C</span></div>'+
      '<div class="mc-answers">'+(s.calc?[0,-4,4]:[-4,4,0]).map(n=>btn('undo',signed(n),'tile',n,'aria-label="'+signed(n)+' grādi"')).join('')+'</div>'+
      feedback+'<div class="mc-footer">'+hintButton()+'</div>';
  }
  function undo(n){
    const i=exercises[s.calc];
    if(220+n!==temp[i]){
      mistake();
      info(n===0?'Regulators bija pakustināts. Ar nulli nekas nemainīsies.':'Tā tu vēlreiz maini siltumu tajā pašā virzienā. Pamēģini pretējo zīmi.',true);return;
    }
    const result=names[i]+' · sākumā 220 '+(n>0?'+ ':'− ')+Math.abs(n)+' = '+temp[i]+' °C.';
    s.calc++;
    if(s.calc===2){s.formula=s.rdLedger;go('balance');}else go('calc');
    info(result+(s.calc===2?' Jānis aprēķināja arī pārējās divas temperatūras.':''));
  }
  const basket='<svg viewBox="0 0 64 40" aria-hidden="true"><path d="M16 20Q16 -9 32 9Q48 -9 48 20" fill="none" stroke="#98512b" stroke-width="4"/><path d="M4 16H60L53 36H11Z" fill="#e69f4c" stroke="#7b4123" stroke-width="2.4"/><path d="M7 23H57M10 30H55M16 17L21 36M48 17L43 36M32 17V36" stroke="#ae632e" fill="none" stroke-width="2.6"/><rect x="2" y="12" width="60" height="7" rx="3" fill="#ffd18a" stroke="#834018" stroke-width="2"/></svg>';
  const position=t=>(t-215.5)*100/9+'%';
  function board(){
    const stack=Math.max(...degrees.map(t=>visible.filter(i=>temp[i]===t).length));
    return '<div class="leveler '+['','','stacked','triple'][stack]+'"><div class="pivot"></div><div class="beam" aria-hidden="true">'+degrees.map(t=>
      '<span class="tick'+(t===220?' mid':'')+'" style="left:'+position(t)+'"><span class="weights">'+visible.filter(i=>temp[i]===t).map(i=>face(level(temp[i]))).join('')+'</span>'+t+'</span>').join('')+
      (double?'<div class="twine" hidden></div>':'')+
      '<div class="basket-cross">'+basket+(double?'<b>'+names[missing]+'</b>':'')+'</div>'+
      (double?'<div class="basket-cross second">'+basket+'<b>'+names[task.second]+'</b></div>':'')+'</div>'+
      '<input class="cursor-interaction" aria-label="Groziņa vieta uz svariem" type="range" min="216" max="224" step="1" value="'+s.basket+'" id="mk-basket">'+
      '<div class="scale-label"></div></div>';
  }
  function goals(delta,locked){
    const gap=s.basket-s.second,ok=gap===task.gap;
    const label=q('.gap-goal'),balance=q('.sum-goal'),tie=q('[data-case=tie]');
    label.textContent=(ok?'✓ ':'')+names[missing]+' par '+task.gap+'\u00a0°C siltāks · tagad '+(gap?'par '+Math.abs(gap)+'\u00a0°C '+(gap>0?'siltāks':'vēsāks'):'vienādi');
    label.dataset.met=ok;
    balance.textContent=locked?'Līdzsvars vēl nav pārbaudīts':delta?'Dēlis vēl nav līdzsvarā':'✓ Dēlis ir līdzsvarā';
    balance.dataset.met=!locked&&!delta;
    const check=q('[data-case=check]');
    // Only the rope requires the right gap. Releasing tests both conditions.
    check.classList.toggle('main',ok&&s.tied);
    tie.disabled=!ok;tie.classList.toggle('main',ok&&!s.tied);
    tie.textContent=s.tied?'Atsiet virvi':'Sasiet ar '+task.gap+'\u00a0°C virvi';
    const rope=q('.twine');
    rope.hidden=!s.tied;rope.style.left=position(s.second);rope.style.width=task.gap*100/9+'%';
    q('.board-action').textContent=pairStep(s,task,names);
  }
  function scaleState(){
    const locked=s.num>0&&!s.released;
    const delta=s.basket+(double?s.second:0)-task.sum;
    const tilt=locked?0:clamp(delta*1.6,-4.5,4.5);
    q('.beam').style.transform='rotate('+tilt+'deg)';
    q('.leveler').classList.toggle('latched',locked);
    q('.basket-cross').style.left=position(s.basket);
    if(double){
      goals(delta,locked);
      q('.second').style.left=position(s.second);
      q('.leveler').classList.add('two');
      q('.leveler').classList.toggle('near',Math.abs(s.basket-s.second)<=2);
      all('.basket-cross').forEach((el,j)=>el.classList.toggle('current',s.active===j));
      all('[data-case=basket]').forEach((el,j)=>{
        el.textContent=names[j?task.second:missing]+' · '+(j?s.second:s.basket)+'°';
        el.setAttribute('aria-pressed',String(j===s.active));
      });
    }
    const msg=locked?'Dēlis noķīlēts':tilt===0?'Līdzsvars!':tilt<0?'Kreisā puse zemāk':'Labā puse zemāk';
    q('.attempts').textContent=(s.num?'Atlaišanas reizes · ':'Svaru pārbaudes · ')+s.tries;
    q('.scale-label').textContent=msg;
    const input=q('#mk-basket');
    const x=double&&s.active?s.second:s.basket;
    input.setAttribute('aria-label',names[s.active&&double?task.second:missing]+' · groziņa vieta uz svariem');
    input.min=s.tied&&!s.active?216+task.gap:216;
    input.max=s.tied&&s.active?224-task.gap:224;
    input.style.width=(s.tied?(9-task.gap)*100/9:100)+'%';
    input.style.left=(s.tied&&!s.active?task.gap*100/9:0)+'%';
    if(input.valueAsNumber!==x)input.value=x;
    input.setAttribute('aria-valuetext',x+' °C. '+msg);
    q('.scale-control output').textContent=x+' °C';
    q('[data-case=left]').disabled=x===+input.min;
    q('[data-case=right]').disabled=x===+input.max;
    q('[data-case=check]').textContent=s.num?'Atlaid dēli!':'Pārbaudīt';
  }
  function heard(i,d){
    const k=voice(temp[i],d,i===task.liar);
    s.heard|=1<<k;return k;
  }
  function voices(i,shift){
    const k=heard(i,0),now=heard(i,shift);
    return '<div class="case-talk"><div>'+face(shift?now:k)+'<b>'+names[i]+'</b></div>'+
      '<div><small>Pie 0°</small>'+moods[k][2]+'</div>'+
      (shift?'<div><small>Pie '+signed(shift)+'°</small>'+moods[now][2]+'</div>':'<div class="unsaid">?</div>')+'</div>';
  }
  function probe(){
    const ready=discriminates(task,s.turn);
    const comparison=visible.map(i=>{
      const opts=candidates(temp[i]),correct=!!(s.solved&(1<<i));
      return '<div class="case-person">'+voices(i,s.turn)+(ready?'<div class="pair-answers">'+
        (correct?'<b>✓ '+temp[i]+' °C</b>':opts.map(t=>btn('guess',t+'°','',i*1000+t,'aria-label="'+names[i]+' sākumā '+t+' °C"')).join(''))+
        '</div>':'')+'</div>';
    }).join('');
    const complete=ready&&visible.every(i=>s.solved&(1<<i));
    page.innerHTML=heading('Ko atklāj viens pagrieziens?','Atrodi vienu pagriezienu, kas atklāj visus.')+
      '<div class="case-instruction">'+(complete?'Spied «Pie durvīm», lai uzzinātu, ko saka pazudušais.':ready?'Pie katra rausīša izvēlies sākuma temperatūru.':'Pagriez regulatoru un salīdzini teikumus.')+'</div>'+
      '<div class="witnesses">'+comparison+'</div>'+(!ready?adjust('Izvēlies izmaiņu',s.shift):'')+feedback+
      '<div class="mc-footer">'+hintButton()+(ready?(complete?btn('door','Pie durvīm →','main'):''):btn('probe',s.turn?'Pagriezt vēlreiz':'Pagriezt','main'))+'</div>';
    if(!ready)read(s.shift);
    if(complete)q('[data-case=hint]').hidden=true;
    if(s.turn&&!ready)info(unclearMessage());
  }
  function unclearMessage(){
    const uncertain=visible.filter(i=>possible(temp[i],s.turn).length>1);
    return 'Pie '+signed(s.turn)+' °C divi varianti vēl paliek · '+(uncertain.map(i=>names[i]).join(' un ')||'rausītis aiz durvīm')+'.';
  }
  function door(){
    const before=moods[heard(missing,0)][2],after=moods[heard(missing,s.turn)][2];
    page.innerHTML=heading('Aiz durvīm atsaucas '+names[missing]+'!','Tas pats pagrieziens · <b>'+signed(s.turn)+' °C</b>')+
      '<div class="door-row"><div class="bakery-door" aria-hidden="true"><span>?</span></div><div class="spoken">'+
      '<div><b>Pirms pagrieziena</b>«'+before+'»</div><div><b>Pēc '+signed(s.turn)+' °C</b>«'+after+'»</div></div></div>'+
      '<div class="case-instruction">Izvēlies temperatūru pirms pagrieziena.</div><div class="mc-answers">'+
      candidates(answer).map(n=>btn('solve',n+' °C','',n)).join('')+'</div>'+feedback+hintButton();
  }
  function liarRows(){
    return visible.map(i=>btn('suspect',voices(i,s.shift),'case-suspect',i)).join('');
  }
  const liarAction=()=>s.shift?'Pieskaries tam, kurš runā otrādi.':'Pagriez regulatoru un salīdzini teikumus.';
  function liar(){
    page.innerHTML=heading('Kurš no viņiem melo?','Viens te visu stāsta otrādi.')+
      '<div class="case-instruction">'+liarAction()+'</div><div class="suspects">'+liarRows()+'</div>'+adjust('Siltuma regulators',s.shift)+feedback+hintButton();
    read(s.shift);
  }
  function suspect(i){
    if(!s.shift){info('Vispirms pagriez regulatoru un salīdzini abus teikumus.',true);return;}
    if(i===task.liar){
      if(voice(temp[i],0)===voice(temp[i],s.shift)){
        info('Abi teikumi sakrīt. Pamēģini lielāku izmaiņu, lai iegūtu pierādījumu.',true);return;
      }
      go(double?'balance':'mirror');return;
    }
    mistake();
    const a=heard(i,0),b=heard(i,s.shift);
    info(names[i]+' runā godīgi. «'+moods[a][2]+'» → «'+moods[b][2]+'» '+
      (a===b?'Abas temperatūras ir vienā intervālā.':s.shift>0?'Kļuva siltāk, un arī teikums liecina par lielāku siltumu.':'Kļuva vēsāk, un arī teikums liecina par mazāku siltumu.'),true);
  }
  function mirror(){
    const reflection=440-answer;
    const ticks=(flip)=>degrees.map(t=>'<span class="'+(t===220?'axis':flip&&440-t===reflection?'reflected':'')+'">'+(flip?440-t:t)+'</span>').join('');
    page.innerHTML=heading('Kurš skaitlis paslēpies spogulī?',names[task.liar]+' meloja. Spogulī redzami <b>'+reflection+' °C</b>.')+
      '<div class="looking-glass"><div class="glass-face">'+face(level(reflection))+'<b>'+names[missing]+' · '+reflection+' °C</b></div>'+
      '<b>Atspulgs (°C)</b><div class="ticks-real">'+ticks(true)+'</div><div class="glass-edge"></div>'+
      '<div class="ticks-real">'+ticks(false)+'</div><b>Īstā temperatūra (°C)</b></div>'+
      '<div class="case-instruction">Atrodi īsto temperatūru tieši zem atspulga un izvēlies to.</div>'+
      '<div class="mc-answers real-choices">'+degrees.map(n=>btn('solve',n+'°','',n)).join('')+'</div>'+feedback+hintButton();
  }
  function notes(){
    if(task.kind===1||task.kind===3)return ledger(true);
    return '<div class="tag">Jāņa pieraksti · izmaiņa līdz 220 °C</div><div class="ledger" style="grid-template-columns:repeat('+visible.length+',minmax(0,1fr))">'+
      visible.map((i,j)=>'<div class="slip">'+face(4)+'<b>'+names[i]+'</b><strong>'+signed(task.marks[j])+'°</strong></div>').join('')+'</div>';
  }
  function noteForTwo(){
    const partner=['Pipars','Poga','Magone','Ūsa','Rūdis'][task.second];
    return 'Visu piecu vidējais bija 220\u00a0°C. '+names[missing]+' bija par <b>'+task.gap+'\u00a0°C</b> siltāks nekā '+partner+'.';
  }
  function baskets(){
    return double?'<div class="mc-answers b-switch">'+[missing,task.second].map((i,j)=>btn('basket',names[i]+' · '+(j?s.second:s.basket)+'°','',j,pressed(s.active===j))).join('')+'</div>':'';
  }
  // Explain the sum using only known readings. Positions on the board are guesses.
  function pairEquation(){
    const cold=names[task.second],hot=names[missing],gap=task.gap;
    const owner=ownerNames[task.second];
    const warmer=['Piparam','Pogai','Magonei','Ūsai','Rūdim'][missing];
    const readings=visible.map(i=>temp[i]),known=readings.reduce((a,b)=>a+b,0);
    const total=temp.length*220;
    const carry=k=>'<b data-from="'+k+'">'+(s[k]<0?'?':s[k])+'</b>';
    const row=(n,k,title,operation)=>'<li><label><span><b>'+n+'</b>'+title+'</span>'+
      '<span class="pair-op">'+operation+' = <input inputmode="numeric" maxlength="4" data-answer-key="'+k+'" value="'+
      (s[k]<0?'':s[k])+'" aria-describedby="pair-'+k+'"> °C</span></label>'+
      '<small id="pair-'+k+'" hidden></small></li>';
    return '<div class="detect-eq pair-math" id="rd-ledger" '+(s.formula?'':'hidden')+'>'+
      '<section class="pair-reason"><section><h4 tabindex="-1">Kāda ir abu temperatūru summa?</h4>'+
      'Visu piecu vidējais ir 220 °C. Reizini to ar 5.<strong>'+temp.length+' × 220 = '+total+' °C</strong>'+
      'Saskaiti trīs redzamo rausīšu sākuma temperatūras.<strong>'+visible.map(i=>names[i]+'\u00a0'+temp[i]).join(' + ')+' =\u00a0'+known+'\u00a0°C</strong>'+
      'Atņem zināmo summu. Paliek '+cold+' un '+hot+'.<strong>'+total+' − '+known+' = '+task.sum+' °C</strong></section>'+
      '<section><h4>Kāpēc jāatņem '+gap+' °C?</h4>'+
      '<div class="pair-bars"><b>'+cold+'</b><span>Viena daļa</span><b>'+hot+'</b><span>Tikpat</span><em>+ '+gap+' °C</em></div>'+
      'Tikai '+warmer+' ir papildu '+gap+' °C. No abu summas atņem '+gap+' °C. Paliek divas vienādas daļas. <b>Dali ar 2, lai atrastu '+owner+' temperatūru.</b></section></section>'+
      '<h4>Aprēķini soli pa solim</h4>Skaitļi pie groziem ir minējumi. Ierakstītais skaitlis parādīsies nākamajā rindā.'+
      '<ol>'+row(1,'sumField','Divas vienādas daļas kopā',task.sum+' − '+gap)+
      row(2,'coldField',cold+' · viena daļa',carry('sumField')+' ÷ 2')+
      row(3,'hotField',hot+' · par '+gap+' °C vairāk',carry('coldField')+' + '+gap)+'</ol>'+
      btn('calculate','Pārbaudīt formulu','main')+'</div>';
  }
  function equation(){
    if(double)return pairEquation();
    const known=visible.map(i=>temp[i]).join(' + ');
    const guide='Saskaiti Pipara, Pogas, Magones un Ūsas sākuma temperatūras. Atņem šo summu no 5 × 220 = 1100 °C un ieraksti Rūda sākuma temperatūru.';
    return '<div class="detect-eq" id="rd-ledger" '+(s.formula?'':'hidden')+'><p class="rd-guide">'+guide+'</p><b>'+names[missing]+' = 1100 − ('+known+')</b>'+
      '<div><label>'+names[missing]+' = <input inputmode="numeric" maxlength="4" data-answer-key="hotField" value="'+(s.hotField<0?'':s.hotField)+'"></label>'+
      btn('calculate','Pārbaudīt formulu','main')+'</div></div>';
  }
  function pairFeedback(key){
    for(const input of all('.pair-math input')){
      const k=input.dataset.answerKey,note=q('#pair-'+k);
      input.removeAttribute('aria-invalid');
      note.hidden=true;
      if(k!==key)continue;
      // The earlier rows are already right here, so their numbers are the pupil's own.
      const operation=k==='sumField'?task.sum+' − '+task.gap:k==='coldField'?s.sumField+' ÷ 2':s.coldField+' + '+task.gap;
      const halved=s[k]*2===task.sum;
      const text=s[k]<0?'Aprēķini '+operation+' un ieraksti skaitli.':
        k==='sumField'?(halved?'Tu jau dalīji ar 2. Vispirms no '+task.sum+' atņem '+task.gap+'.':'No '+task.sum+' atņem tikai papildu '+task.gap+' °C.'):
        k==='coldField'?(halved?'Tu dalīji '+task.sum+'. Dali pirmās rindas rezultātu: '+operation+'.':'Dali pirmās rindas rezultātu ar 2, lai iegūtu vienu daļu.'):
        'Otrās rindas rezultātam pieskaiti '+task.gap+' °C.';
      note.textContent=text;note.hidden=false;input.setAttribute('aria-invalid','true');
      input.focus({preventScroll:true});input.closest('li').scrollIntoView({block:'nearest'});
      say(text);
    }
  }
  function balance(){
    const title=double?'Kur likt abus grozus?':names[missing]+' · cik grādu bija sākumā?';
    page.innerHTML=heading(title,double?noteForTwo():undefined)+
      (double?'<div class="two-goals"><b class="gap-goal"></b><b class="sum-goal"></b></div>':notes())+
      '<div class="case-instruction board-action'+(double?' pair-action':'')+'">'+(s.num?'Pārvieto grozu un atlaid dēli.':'Velc groziņu, līdz dēlis stāv taisni.')+'</div>'+
      baskets()+board()+'<div class="scale-control">'+btn('left','−','',-1,'aria-label="Groziņu pa kreisi"')+
      '<output for="mk-basket"></output>'+btn('right','+','',1,'aria-label="Groziņu pa labi"')+'</div>'+
      '<div class="mc-footer">'+(double?btn('tie','Sasiet'):'')+btn('check','Pārbaudīt','main')+'</div>'+
      feedback+'<div class="mc-footer"><span class="attempts sub"></span>'+hintButton()+'</div>'+
      (double||!s.num?'<div class="rd-entry">'+btn('equation',s.formula?'Paslēpt formulu':'Risināt ar formulām','rd-gold','','aria-expanded="'+s.formula+'"')+
        (!s.num?btn('rd-chart','Atrodi Rūdi grafikā →','link'):'')+'</div>'+equation():'');
    scaleState();
    if(double)bindBaskets();
  }
  function bindBaskets(){
    const field=q('.leveler.two'),input=q('#mk-basket');
    let grab=null;
    field.onpointerdown=e=>{
      const target=e.target.closest('.basket-cross');
      if(!target||grab||e.button!==0||!e.isPrimary)return;
      e.preventDefault();
      s.active=Number(target.classList.contains('second'));
      scaleState();focus('#mk-basket');offer();
      // Measure from the grab point so even an off-centre tap only selects the basket.
      grab={id:e.pointerId,x:e.clientX,from:input.valueAsNumber,step:q('.beam').offsetWidth/degrees.length};
      field.setPointerCapture(e.pointerId);
    };
    field.onpointermove=e=>{
      if(e.pointerId!==grab?.id)return;
      const n=grab.from+Math.round((e.clientX-grab.x)/grab.step);
      // Reuse the range limits, tied movement and progress updates used by the keyboard.
      const prev=input.valueAsNumber;
      input.value=n;
      if(input.valueAsNumber!==prev)input.dispatchEvent(new Event('input',{bubbles:true}));
    };
    field.onpointerup=field.onpointercancel=field.onlostpointercapture=e=>{
      if(e.target===field&&e.pointerId===grab?.id)grab=null;
    };
  }
  function release(){
    const delta=s.basket+(double?s.second:0)-task.sum;
    if(!s.confirmed||!matches(task,s.basket,s.second))s.tries++;
    s.confirmed=false;s.released=true;scaleState();
    if(matches(task,s.basket,s.second)){finish();return}
    mistake();
    const gap=s.basket-s.second;
    if(double&&gap!==task.gap){
      const status=delta?q('.scale-label').textContent+'. ':'Dēlis ir līdzsvarā. ';
      const reason=gap<0?'Grozi ir samainīti vietām. ':gap<task.gap?'Starpība ir par mazu. ':'Starpība ir par lielu. ';
      const right=gap<task.gap?task.first:task.second;
      const left=gap<task.gap?task.second:task.first;
      // At an endpoint only the other basket can move in the required direction.
      const tip=gap<task.gap&&(s.basket===224||s.second===216)?pairStep(s,task,names):
        'Velc '+basketNames[right]+' pa labi vai '+basketNames[left]+' pa kreisi.';
      info((s.tries>=3?'Florence · ':'')+status+reason+tip,true);
      return;
    }
    const direction=delta>0?'pa kreisi':'pa labi';
    const status=(double?'Starpība der. ':'')+(delta?q('.scale-label').textContent+'. ':'Dēlis ir līdzsvarā. ');
    const tip=(double?(s.tied?'Kustini abus grozus ':'Sasien grozus un kustini abus '):'Pārvieto grozu ')+direction+'.';
    info((double&&s.tries>=3?'Florence · ':'')+status+tip,true);
  }
  function finish(){
    record(s,task);
    go('won');
  }
  function mistake(){
    if(!s.num)s.rdErrors++;
    merit(s,'case'+s.num,'miss');
  }
  // Explain the current observation, including the last committed turn.
  function voiceHints(i,d,doorStep){
    const t=temp[i],opts=candidates(t),name=names[i],change=signed(d);
    const quote=n=>'«'+moods[voice(n,0)][2]+'»';
    if(opts.length===1)return [name+' saka '+quote(t),'Šim teikumam atbilst tikai viens skaitlis.','Meklē viduspunktu.',name+' · '+t+' °C.'];
    const [a,b]=opts,same=voice(t,0)===voice(t,d);
    const compare='No '+a+' sanāk '+(a+d)+', no '+b+' sanāk '+(b+d)+'.';
    const prompt=doorStep?name+' pirms un pēc '+change+(same?' saka vienu un to pašu. ':' saka atšķirīgus teikumus. ')+compare+' Kurā gadījumā teikums '+(same?'nemainītos?':'mainītos?'):
      name+' tagad saka '+quote(t+d)+(t+d===220?' Tieši 220 °C.':'')+' Cik bija pirms '+change+'?';
    return [prompt,compare+' Salīdzini ar teikumu pēc '+change+'.',
      'Pie '+(a+d)+' °C dzirdams '+quote(a+d)+' Pie '+(b+d)+' °C dzirdams '+quote(b+d),
      name+' · '+t+' °C. Pēc '+change+' sanāk '+(t+d)+' °C.'];
  }
  function probeHints(){
    if(discriminates(task,s.turn)){
      const i=visible.find(i=>!(s.solved&(1<<i)));
      return i===undefined?Array(4).fill('Visi četri atrasti. Spied «Pie durvīm».'):voiceHints(i,s.turn,false);
    }
    const d=s.turn,missingClue=visible.filter(i=>possible(temp[i],d).length>1);
    const i=missingClue[0]??missing,t=temp[i],[a,b]=candidates(t);
    const who=missingClue.map(i=>names[i]).join(' un ')||'Aiz durvīm';
    const test=voice(a,1)===voice(a,0)?'pirmais':'otrais';
    return [(d?who+' · '+signed(d)+' °C. ':'')+names[i]+' saka «'+moods[level(t)][2]+'» gan pie '+a+', gan pie '+b+' °C. Kurš pagrieziens tos izšķirtu?',
      (d?'Tu pagriezi par '+signed(d)+'. No '+a+' sanāk '+(a+d)+', no '+b+' sanāk '+(b+d)+'. Abos gadījumos teikums ir vienāds. ':'')+'Vajag soli, pēc kura robežu pārkāpj tikai viens skaitlis.',
      'Pamēģini +1. No '+a+' sanāk '+(a+1)+', no '+b+' sanāk '+(b+1)+'. To pašu teikumu saglabā '+test+' skaitlis.',
      'Izvēlies +1 un spied «Pagriezt». '+visible.map(i=>names[i]+' · '+temp[i]+' °C').join(', ')+'.'];
  }
  function pairHints(){
    // While the worksheet is open, help with the sums instead of the baskets.
    if(s.formula)return [
      'Abu temperatūru summa ir '+task.sum+' °C. Atņem '+ownerNames[missing]+' papildu '+task.gap+' °C.',
      'Paliek divas vienādas daļas. Dali rezultātu ar 2. Tā ir '+ownerNames[task.second]+' temperatūra.',
      names[missing]+' ir par '+task.gap+' °C siltāks. Pieskaiti '+task.gap+' °C pie '+ownerNames[task.second]+' temperatūras.',
      task.sum+' − '+task.gap+' = '+(task.sum-task.gap)+'. '+(task.sum-task.gap)+' ÷ 2 = '+task.other+' °C, tā ir '+ownerNames[task.second]+' temperatūra. '+
        task.other+' + '+task.gap+' = '+answer+' °C, tā ir '+ownerNames[missing]+' temperatūra.'];
    const a=names[missing],b=names[task.second],gap=s.basket-s.second,delta=s.basket+s.second-task.sum;
    const diff=gap===0?'abi ir vienādi':'viņš ir par '+Math.abs(gap)+' °C '+(gap>0?'siltāks':'vēsāks');
    const move=delta?'Kustini abus '+(delta>0?'pa kreisi.':'pa labi.'):'Atlaid dēli!';
    const tilt=delta?(delta>0?'Labā':'Kreisā')+' puse '+(s.released?'ir':'būs')+' zemāk. ':'';
    const tie=s.tied?'Virve saglabā starpību. ':'Sasien grozus. ';
    const sum=440-task.sum;
    const terms=visible.map(i=>temp[i]-220).map((n,j)=>j?(n<0?' − ':' + ')+Math.abs(n):String(n)).join('');
    return [gap===task.gap?tie+tilt+move:a+' · mērķis ir par '+task.gap+' °C siltāks nekā '+b+'. Tagad '+diff+'. '+(gap<task.gap?'Bīdi siltāko pa labi vai vēsāko pa kreisi.':'Tuvini grozus.'),
      gap===task.gap?tie+tilt+move:'Vispirms panāc '+task.gap+' °C starpību un sasien grozus ar virvi.',
      'Saskaiti trīs redzamo rausīšu novirzes no 220 °C ar to zīmēm. '+terms+' = '+sum+' °C. Groziem kopā jāatsver šī novirze ('+signed(-sum)+' °C).',
      b+' · ('+task.sum+' − '+task.gap+') ÷ 2 = '+task.other+' °C. '+a+' · '+answer+' °C.'];
  }
  function hints(){
    const solved=names[missing]+' · '+answer+' °C.';
    if(s.stage==='calc'){
      const i=exercises[s.calc];
      return ['Apskati atzīmi pie vārda '+names[i]+'.','Lai atgrieztos, ej tikpat soļu pretējā virzienā.','No 220 atņem regulatora atzīmi.',names[i]+' · 220 − ('+signed(220-temp[i])+') = '+temp[i]+' °C. Izvēlies '+signed(temp[i]-220)+'.'];
    }
    if(s.stage==='probe')return probeHints();
    if(s.stage==='door')return voiceHints(missing,s.turn,true);
    if(s.stage==='liar'){
      const seen=s.shift&&voice(temp[task.liar],s.shift)!==voice(temp[task.liar],0);
      const n=visible.length-1,change=seen?signed(s.shift):'+4';
      return [(seen?'Pie '+change+' °C ':'Pagriez uz +4. ')+(n===3?'Trīs':'Divi')+' rausīši kļūst '+(seen&&s.shift<0?'vēsāki':'siltāki')+'. Kurš runā otrādi?',
        'Salīdzini pirmo teikumu ar otro katrā rindā.','Meklē to, kuram pie '+change+' °C šķiet, ka kļuvis '+(seen&&s.shift<0?'siltāk.':'aukstāk.'),
        (seen?'':'Pagriez uz +4. ')+names[task.liar]+' melo. Pieskaries šim rausītim.'];
    }
    if(s.stage==='mirror'){
      const v=440-answer,side=v>220?'virs':'zem';
      return ['220 spogulī paliek 220. Par cik grādiem '+v+' ir '+side+' tā?',
        'Spogulis apmaina puses. '+Math.abs(v-220)+' °C '+side+' kļūst par '+Math.abs(v-220)+' °C '+(v>220?'zem':'virs')+' 220.',
        'Atrodi vienādu attālumu abās skalās.',solved+' 440 − '+v+' = '+answer+'.'];
    }
    if(double)return pairHints();
    if(task.kind===1)return ['Pipars ir 4 grādus virs 220, Poga 4 grādus zem. Viņi viens otru atsver. Kas paliek neatsvērts?',
      'Paliek Magone, '+(220-temp[2])+' grādus zem 220. Kur jābūt Rūdim, lai viņu atsvērtu?',
      'Ūsa ir tieši vidū. Atliec tikpat grādu otrā pusē.',solved+' 1100 − ('+visible.map(i=>temp[i]).join(' + ')+') = '+answer+'.'];
    const nonzero=visible.filter(i=>temp[i]!==220);
    const pair=nonzero.some(i=>nonzero.some(j=>temp[i]+temp[j]===440));
    return [pair?'Kuras pretējās atzīmes dzēšas?':'Atzīmes, kas nav nulle · '+nonzero.map(i=>names[i]+' '+signed(220-temp[i])).join(', ')+'.',
      'Saskaiti četru redzamo rausīšu regulatora atzīmes ar visām plusa un mīnusa zīmēm.','Pieskaiti šo summu pie 220 °C, lai iegūtu pazudušā rausīša sākuma temperatūru.',solved+' 220 + ('+signed(answer-220)+') = '+answer+'.'];
  }
  function offer(){
    if(hint&&q('.mc-clue'))q('.mc-clue').textContent=hints()[hint-1];
    s.savedHint=hint;save(s);
    clearTimeout(timer);
    if(!q('[data-case=hint]')||hint>=3||s.stage==='hunt'&&hint)return;
    const el=q('[data-case=hint]');
    timer=setTimeout(()=>{if(el.isConnected&&!el.hidden){el.textContent='Vajag mājienu?';el.classList.add('offer')}},60000);
  }
  function help(){
    if(s.stage==='hunt'){
      hint=(hint+1)%3;
      info();huntGuide();say(q('.hunt-guide').textContent);
      return;
    }
    const list=hints(),el=q('[data-case=hint]');
    hint=Math.min(4,hint+1);
    el.textContent=hint>=3?'Parādīt risinājumu':'Nākamais mājiens · '+hint+'/3';
    el.classList.remove('offer');
    const box=q('.mc-clue');box.textContent=list[hint-1];say(box.textContent);
  }
  // The missing bun appears in a different part of the bakery for each mood.
  const places=[
    ['Zem dvieļa pie krāsns','No rūtainā dvieļa apakšas spraucas laukā degungals. Kāds te iekārtojies uz snaudu!'],
    ['Ceptuves skatlogā','Pircēji māj ar roku. Mūsu modelis pozē starp kruasāniem!'],
    ['Uz letes','Pie letes jau gaida rinda pēc autogrāfa. Kāds sev piešķīris goda nosaukumu!'],
    ['Pie spoguļa','Pēdas ved pie spoguļa. Izrādās, perfektu piemiegšanu vajag kārtīgi izmēģināt!'],
    ['Uz palodzes','Vējš šķirsta recepšu grāmatu. Pie atvērtā loga kāds ķer vēju aiz ausīm!']
  ];
  // The viewer sees the back of the bun. Only the glass shows the wink.
  // Reuse the same three cuts and crust as the front-facing bakery drawings.
  const bunBack='<g class="mirror-back">'+
    '<ellipse cx="106" cy="174" rx="76" ry="7" fill="#723719" opacity=".23"/>'+
    '<use href="#b-rudis-back"/></g>';
  function scene(k){
    const loaf=(x,y,w,flip=false)=>'<g transform="translate('+(flip?x+w:x)+' '+y+') scale('+(flip?-w/184:w/184)+' '+w/184+')">'+face(k).split('aria-hidden="true">')[1].slice(0,-6)+'</g>';
    const sky='<rect x="20" y="12" width="280" height="141" rx="8" fill="#b9e5e6" stroke="#97512c" stroke-width="8"/><circle cx="221" cy="51" r="25" fill="#ffe59a"/><path d="M22 89L56 61L102 104L131 77L173 124L212 96L258 119L296 74V152H22Z" fill="#8db7aa"/><path d="M160 12V151M22 80H298" stroke="#fff1d2" stroke-width="8"/>';
    const board='<path d="M0 148H320V210H0Z" fill="#d98944"/><path d="M0 155H320M0 182H320M75 155V182M271 180V210" stroke="#ba6c36" stroke-width="2"/><ellipse cx="153" cy="166" rx="109" ry="15" fill="#a7522a" opacity=".3"/>';
    const spark='<path d="M47 22Q47 37 34 39Q47 40 47 55Q50 40 63 39Q50 37 47 22M266 68Q266 80 255 81Q266 82 266 94Q269 82 278 81Q269 80 266 68" fill="#fffdf3"/>';
    const art=[
      '<rect x="6" y="12" width="150" height="133" rx="20" fill="#7e4032"/><path d="M23 144V84A58 58 0 0 1 139 84V144Z" fill="#4a2720"/><path d="M43 137Q22 122 67 71Q61 112 88 99Q109 78 100 59Q157 119 111 137" fill="#ef702a"/><path d="M56 133Q44 111 76 90Q70 115 102 105Q112 124 98 133" fill="#ffc756"/>'+board+loaf(95,42,197)+'<path d="M52 157Q68 145 94 63Q116 18 204 45Q229 53 239 70Q143 40 145 163Z" fill="#fff3c9" stroke="#b58343" stroke-width="3"/><path d="M74 152Q112 38 138 43M98 157Q124 61 151 44M91 96L149 105M85 114L143 124" fill="none" stroke="#a83c25" stroke-width="7" opacity=".9"/>',
      sky+board+'<path d="M0 0H320V37Q297 67 274 37Q250 67 228 37Q206 67 183 37Q160 67 137 37Q115 67 91 37Q69 67 46 37Q22 67 0 37" fill="#fff1ce"/><path d="M0 0H46V37Q22 67 0 37M91 0H137V37Q115 67 91 37M183 0H228V37Q206 67 183 37M274 0H320V37Q297 67 274 37" fill="#bb5035"/><g fill="#e69f46" stroke="#9e552d" stroke-width="3"><path d="M5 163Q10 89 73 113Q94 128 83 165Q65 123 5 163M235 163Q242 89 297 113Q322 128 315 165Q285 126 235 163"/></g><path d="M27 117L38 141M56 110L53 138M260 115L270 139M294 115L283 139" stroke="#ab5f28" stroke-width="5"/>'+loaf(64,46,192)+'<path d="M42 70L13 116M53 75L30 110M305 48L270 103" stroke="#fff" stroke-width="7" opacity=".65"/>',
      '<path d="M0 21Q160 78 320 21" stroke="#885531" stroke-width="3" fill="none"/><path d="M13 26L49 36L24 69ZM70 40L103 46L81 72ZM213 47L246 40L237 74ZM267 36L304 26L295 69Z" fill="#16766a"/>'+board+loaf(55,20,210)+'<path d="M130 42L123 14L145 26L160 6L177 26L196 14L189 42Z" stroke="#b37223" stroke-width="3" fill="#ffc737"/><rect x="74" y="153" width="172" height="42" rx="6" fill="#16564d" stroke="#ffdc90" stroke-width="4"/><text x="160" y="180" text-anchor="middle" fill="#fff2d6" font-size="19" font-weight="700">Dienas rausis</text>',
      '<rect x="136" y="10" width="166" height="169" rx="81" fill="#b8dbdb" stroke="#985220" stroke-width="12"/><rect x="136" y="10" width="166" height="169" rx="81" fill="none" stroke="#ffd574" stroke-width="5"/><g class="mirror-reflection" opacity=".89">'+loaf(139,37,158,true)+'</g><path d="M204 31L167 77M217 33L184 74M281 90L243 139" stroke="white" opacity=".4" stroke-width="7"/>'+board+bunBack+'<g transform="translate(255 179) rotate(-17)"><rect x="-47" y="-10" width="94" height="10" rx="5" fill="#964936"/><path d="M-39 0V10M-30 0V10M-21 0V10M-12 0V10M-3 0V10M6 0V10M15 0V10M24 0V10M33 0V10" stroke="#964936" stroke-width="5"/></g>',
      sky+'<path d="M19 11L109 45V165L19 152ZM302 11L251 44V156L302 152Z" fill="#b5d3c8" stroke="#a65c31" stroke-width="7"/><path d="M0 149H320V182H0Z" fill="#fffaf0" stroke="#ae784c" stroke-width="3"/><path d="M2 183H320V210H2" fill="#efae6e"/>'+loaf(58,35,194)+'<path d="M6 98Q73 104 73 83Q73 70 60 75M-4 114H89M296 57H243Q221 56 231 42Q237 34 245 42" stroke="#fffdf5" fill="none" stroke-width="5" stroke-linecap="round"/><path d="M208 157Q241 145 266 168Q291 145 318 155L308 194Q286 185 260 195Q241 184 201 189Z" fill="#fff8d4" stroke="#986334" stroke-width="3"/><path d="M266 168L260 195M223 166L249 170M220 174L246 178M279 172L300 165" stroke="#c18954" stroke-width="3"/>'
    ];
    return '<svg viewBox="0 0 320 210" role="img" aria-label="'+places[k-2][0]+(k===5?' · Rausītis pagriezies ar muguru pret tevi. Spogulī viņš piemiedz ar aci.':'')+'"><rect width="320" height="210" fill="#f3c987"/>'+art[k-2]+spark+'</svg>';
  }
  if(!s.num&&s.rdChart){
    root.remove();
    const first=firstCase(s);
    return breadRudis.mountCase(container,s,first,{
      names,crumbs,pic:t=>face(level(t)),quote:t=>moods[level(t)][2],mirror:scene(level(first.answer))
    });
  }
  function archive(){
    const choices=['Salīdzini atzīmes un līdzsvaro dēli.','Atpazīsti balsi aiz durvīm.','Atrodi meli un ieskaties spogulī.','Sasien grozus un atrodi līdzsvaru.','Atmasko meli un savieno grozus.'];
    page.innerHTML='<div class="tag">Sezona pabeigta · 4 no 4</div><div class="file-title"><h3 tabindex="-1">Lietu arhīvs</h3><span class="detective-medal">'+medal(s)+'</span></div>'+
      '<div class="case-instruction">Izvēlies, kuru lietu izmeklēsi tālāk.</div><div class="file-list">'+
      choices.map((msg,i)=>btn('file','<span class="file-seal">'+['±','1°','↔','Δ','★'][i]+'</span><span><b>'+titles[i+2]+'</b><small>'+msg+'</small></span><span aria-hidden="true">→</span>','',i+2)).join('')+'</div>'+
      '<div class="mc-footer">'+btn('again','Izspēlēt sezonu vēlreiz','link')+pauseButton+'</div>';
  }
  function won(){
    const k=level(answer),[where,line]=places[k-2];
    page.innerHTML='<div class="tag">'+positionName(s)+' · atrisināta · '+answer+(double?' un '+task.other:'')+' °C</div>'+
      '<div class="found-scene"><div class="picture">'+scene(k)+'</div><div><h3>Te ir '+names[missing]+'!</h3><div class="location">'+where+'</div><blockquote>«'+moods[k][2]+'»</blockquote><div>'+line+'</div></div></div>'+
      (double?'<div class="found-scene"><div class="picture">'+scene(level(task.other))+'</div><div><h3>Te ir '+names[task.second]+'!</h3><div class="location">'+places[level(task.other)-2][0]+'</div><blockquote>«'+moods[level(task.other)][2]+'»</blockquote></div></div>':'')+
      '<div class="mc-feedback"><b>Līdzsvars!</b> '+visible.map(i=>temp[i]).join(' + ')+' + <b>'+answer+(double?' + '+task.other:'')+'</b> = 1100. Visu piecu vidējais tiešām bija 220 °C!</div>'+
      (s.num===0?'<div class="rd-entry"><span>Poga · «Vidēji ir 220 °C. Kāpēc es vēl salstu?»</span>'+
        btn('rd-transfer','Palīdzi Pogai →','link')+'<details class="rd-more"><summary>Vairāk</summary>'+btn('rd-restart','Izmeklēt no sākuma','link')+'</details>'+'</div>':'')+
      (task.kind<=5&&note(s,task.kind)?'<div class="merit-help" role="status">'+note(s,task.kind)+'</div>':'')+
      '<div class="tag">Ceptuves albums · '+count(s.stamps)+' no 5 vietām</div><div class="stamps">'+
      places.map((name,i)=>s.stamps&(1<<i)?
        '<div class="postcard revealed'+(s.gold&(1<<i)?' golden':'')+(i===k-2?' current':'')+'">'+scene(i+2)+'<span>'+(s.gold&(1<<i)?'★ ':'')+name[0]+'</span></div>':
        '<div class="postcard" aria-label="Neatklāta vieta">?</div>').join('')+'</div>'+
      '<details class="album-fold"><summary>Kurš kur slēpās · '+tally(s.seenPlaces)+'/24</summary>'+album(s)+'</details>'+
      '<div class="sub">'+(s.num?(s.stage==='won'&&[3,4].includes(task.kind)?'Atrasts!':'Atlaišanas reizes · '+s.tries)+(s.caseFirst?' · Zelta maliņa!':''):breadRudis.receipt(s))+'</div><div class="mc-footer">'+btn('repair',s.num===0?'Termometrs salabots! Izmēģini':'Apskatīt termometru','link')+
      (s.num===4&&completed(s)&&!s.returnCase?'<button type="button" class="main" data-action="toFive">Uz «Pieci reizē» →</button>'+btn('next','Lietu arhīvs'):btn('next',s.returnCase?'Turpināt →':completed(s)&&(s.num===4||!path.includes(s.num))?'Nākamā lieta · Arhīvs →':'Nākamā lieta →','main'))+pauseButton+'</div>';
    const ending=q('.mc-footer');
    q('.mc-feedback').after(ending);
    if(completed(s))ending.insertAdjacentHTML('beforebegin','<div class="detective-medal">'+medal(s)+'</div>');
    if(!s.num){
      const picture=q('.picture');
      const shelf=document.createElement('div');shelf.className='rd-shelf';
      shelf.innerHTML=names.map((name,i)=>'<div class="rd-bun">'+face(level(temp[i]))+'<span>'+name+'</span></div>').join('');
      q('.found-scene').after(shelf);
      breadRudis.jump(s,picture,shelf);
    }
  }
  function draw(){
    root.dataset.stage=s.stage;
    if(s.stage==='archive'){archive();save(s);return;}
    ({hunt,calc:calculate,balance,door,won,probe,liar,mirror})[s.stage]();
    if(s.stage!=='won'){
      if(s.num===0&&s.stage!=='balance'){
        // Only values already written on a completed ledger slip may fill the formula.
        const cells=visible.map(i=>s.calc===2||exercises.slice(0,s.calc).includes(i)?temp[i]:'▢');
        const guide=s.stage==='hunt'?
          'Rūtiņas aizpildīsies pašas pēc aprēķiniem. Tad varēsi vilkt temperatūras uz pogu «Aprēķini».':
          'No 220 °C atņem regulatora atzīmi. Ja tā ir negatīva, grādi jāpieskaita.';
        const panel='<div class="rd-entry">'+btn('ledger',s.rdLedger?'Paslēpt formulu':'Risināt ar formulām','rd-gold','','aria-expanded="'+s.rdLedger+'" aria-controls="rd-ledger"')+
          (s.calc===2?btn('rd-chart','Atrodi Rūdi grafikā →','link'):'')+
          '</div><div id="rd-ledger" '+(s.rdLedger?'':'hidden')+'>'+
          '<p class="rd-guide"><strong>Iekavās saskaiti Pipara, Pogas, Magones un Ūsas sākuma temperatūras.</strong> '+guide+'</p>'+
          '5 × 220 − ('+cells.join(' + ')+') = ▢'+
          '<p class="rd-guide">No visu piecu summas (5 × 220 °C) atņem četru summu. Iegūsi Rūda sākuma temperatūru.</p></div>';
        page.insertAdjacentHTML('beforeend',panel);
      }
      q('.cap').insertAdjacentHTML('afterend',steps());
      if(s.stage!=='hunt'){
        q('.mc-feedback').insertAdjacentHTML('afterend','<div class="mc-clue"></div>');
        if(hint>0){hint=Math.min(4,hint)-1;help();}
      }
    }
    materials();offer();
    if(s.stage!=='won')requestAnimationFrame(keepVisible);
  }
  // Keep the action and its response together without moving a slider mid-drag.
  function keepVisible(){
    if(!root.isConnected||['won','archive'].includes(s.stage))return;
    const prompt=q('.hunt-guide:not(:empty)');
    // Keep both rows visible on entry. Scroll the controls together after interaction.
    const bar=root.closest('#bread-game')?.querySelector('.pg-bar');
    if(!prompt&&s.stage==='hunt'&&!s.found&&bar?.getBoundingClientRect().top>=0)return;
    const fields=q('.detect-eq:not([hidden])');
    const parts=fields&&fields.contains(document.activeElement)?[fields,q('.mc-feedback')]:
      [prompt,...all('.pan,.slider,.witnesses,.suspects,.leveler,.mc-answers,.mc-clue:not(:empty),.mc-feedback:not(:empty),[data-case=check],[data-case=probe],[data-case=door],[data-case=continue]:not([hidden])')];
    const boxes=parts.filter(el=>el&&el.offsetHeight).map(el=>el.getBoundingClientRect());
    if(!boxes.length)return;
    const top=Math.min(...boxes.map(b=>b.top)),bottom=Math.max(...boxes.map(b=>b.bottom));
    const edge=(bar?.nextElementSibling.offsetHeight||0)+4;
    if(bottom-top>innerHeight-edge-4)return;
    const by=top<edge?top-edge:bottom>innerHeight-4?bottom-innerHeight+4:0;
    if(Math.abs(by)>0.5)window.scrollBy({top:by,behavior:'instant'});
  }
  function focus(selector){
    const target=q(selector);if(target&&!target.disabled)target.focus({preventScroll:true});
  }
  function go(stage){
    s.stage=stage;hint=0;draw();
    // A stage change can start below the fold on a phone. Keep its instructions in view.
    if(root.getBoundingClientRect().top<0)root.scrollIntoView({block:'start',behavior:'instant'});
    say([q('.cap .tag'),q('.mk-content h3'),].filter(Boolean).map(el=>el.textContent).concat(q('.spoken')?.textContent||'').join('. '));
    focus(({archive:'h3',probe:'#mk-adjust',liar:'#mk-adjust',mirror:'[data-case=solve]',hunt:'.loaf',calc:'.tile',balance:'#mk-basket',door:'[data-case=solve]',won:'[data-case=next]'})[stage]);
  }
  function adjustTo(value){
    const input=q('#mk-adjust')||q('#mk-basket');
    if(!input)return;
    const n=clamp(value,+input.min,+input.max);
    if(s.stage==='hunt'){
      s.shift=n;updateHunt();info();
      say(signed(n)+' °C. '+(hint?q('.hunt-guide').textContent:visible.map(i=>names[i]+'. '+moods[level(temp[i]+n)][2]).join(' ')));
    }else if(s.stage==='probe'||s.stage==='liar'){
      s.shift=n;read(n);info(s.stage==='probe'&&s.turn?unclearMessage():'');
      if(s.stage==='liar'){q('.case-instruction').textContent=liarAction();q('.suspects').innerHTML=liarRows();evidence();}
    }else if(s.stage==='balance'){
      if(double&&s.active){s.second=n;if(s.tied)s.basket=n+task.gap;}
      else{s.basket=n;if(s.tied)s.second=n-task.gap;}
      s.released=false;scaleState();info();say(n+' °C. '+q('.scale-label').textContent);
    }
    offer();
  }
  root.addEventListener('input',e=>{if(e.target.type==='range')adjustTo(e.target.valueAsNumber);
    const k=e.target.dataset.answerKey;
    if(k){
      s[k]=/^\d+$/.test(e.target.value)?Number(e.target.value):-1;
      if(double){
        // Carry the pupil's own work forward. Never fill an answer for them.
        const next=q('[data-from="'+k+'"]');
        if(next)next.textContent=s[k]<0?'?':s[k];
        pairFeedback();
      }
      save(s);
    }
  });
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b||!root.contains(b)||b.disabled)return;
    const a=b.dataset.case,i=+b.dataset.i;
    if(a==='ledger'){
      s.rdLedger=!s.rdLedger;
      b.textContent=s.rdLedger?'Paslēpt formulu':'Risināt ar formulām';
      b.setAttribute('aria-expanded',s.rdLedger);q('#rd-ledger').hidden=!s.rdLedger;
      save(s);return;
    }
    if(['minus','plus','left','right'].includes(a)){
      const range=q('input[type=range]');
      adjustTo(range.valueAsNumber+i);
      if(b.disabled)focus('input[type=range]');
      return;
    }else if(a==='card'){
      s.card=i;evidence();say(q('.evidence').textContent);focus('[data-case=card][data-i="'+i+'"]');
    }else if(a==='mark'){
      mark(i);
    }else if(a==='continue'&&count(s.found)===4){
      if(s.calc<2&&s.num===0)go('calc');else go('balance');
    }else if(a==='undo'){
      if(e.detail&&suppress){suppress=false;return}
      undo(i);
    }else if(a==='probe'){
      if(!s.shift){info((s.turn?unclearMessage()+' ':'')+'Izvēlies izmaiņu, kas atšķiras no nulles.',true);return;}
      s.turn=s.shift;s.solved=0;hint=0;draw();
      say(q('.mc-feedback').textContent||'Salīdzini teikumus un izvēlies sākuma temperatūras.');
      focus(q('[data-case=guess]')?'[data-case=guess]':'#mk-adjust');
    }else if(a==='guess'){
      const id=Math.floor(i/1000);
      if(temp[id]===i%1000){
        s.solved|=1<<id;hint=0;draw();say(names[id]+' · pareizi!');
        focus(q('[data-case=guess]')?'[data-case=guess]':'[data-case=door]');
      }else {mistake();info(names[id]+' pie '+signed(s.turn)+'° teiktu «'+moods[voice(i%1000,s.turn)][2]+'» Pārbaudi abus teikumus.',true);}
    }else if(a==='suspect'){
      suspect(i);
    }else if(a==='door'){
      go('door');
    }else if(a==='solve'){
      if(i===answer)finish();else{mistake();info(s.stage==='door'?'Salīdzini, ko viņš teiktu pēc pagrieziena.':'Salīdzini abus attālumus no 220 °C.',true);}
    }else if(a==='tie'){
      if(s.basket-s.second===task.gap){s.tied=!s.tied;scaleState();info(s.tied?'Virve tur abus grozus vienādā attālumā.':'Grozi atkal kustas atsevišķi.');}
    }else if(a==='equation'){
      s.formula=!s.formula;b.setAttribute('aria-expanded',s.formula);
      b.textContent=s.formula?'Paslēpt formulu':'Risināt ar formulām';q('.detect-eq').hidden=!s.formula;
      if(s.formula){
        focus(double?'.pair-reason h4':'.detect-eq input');
        q('.detect-eq').scrollIntoView({block:double?'start':'nearest'});
      }
    }else if(a==='calculate'){
      const wrong=double&&s.sumField!==task.sum-task.gap?'sumField':double&&s.coldField!==task.other?'coldField':s.hotField!==answer?'hotField':'';
      if(wrong){
        // An empty box is unfinished work, not a wrong answer.
        if(!double||s[wrong]>=0)mistake();
        if(double)pairFeedback(wrong);
        else{info('Pārbaudi iezīmēto rūtiņu.',true);focus('[data-answer-key="'+wrong+'"]');}
      }
      else{s.basket=answer;if(double)s.second=task.other;finish();}
    }else if(a==='basket'){
      s.active=i;scaleState();focus('#mk-basket');
    }else if(a==='check'){
      release();
    }else if(a==='repair'){
      if(!b.closest('.materials'))state.t=answer;
    }else if(a==='next'){
      state.rudisFive=null;
      nextCase(s);setup();go(s.stage);
    }else if(a==='file'||a==='again'){
      begin(s,a==='again'?0:another(s,i));setup();go(s.stage);
    }else if(a==='hint'){
      if(s.stage!=='hunt'||hint!==2){s.caseHelp=true;onHelp();}
      help();
    }
    offer();
    if(b.closest('.materials')===null&&!['repair','next','rd-chart','rd-transfer','rd-restart'].includes(a))requestAnimationFrame(keepVisible);
  });
  // A tap, Enter, and a drop all use the same arithmetic check.
  let drag=null,suppress=false;
  root.addEventListener('pointerdown',e=>{
    const b=e.target.closest('.tile');
    if(!b||e.button!==0||!e.isPrimary||drag)return;
    suppress=false;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,b,n:+b.dataset.i};
    b.setPointerCapture(e.pointerId);
  });
  function inside(e){
    const box=q('.drop')?.getBoundingClientRect();
    return box&&e.clientX>=box.left-6&&e.clientX<=box.right+6&&e.clientY>=box.top-6&&e.clientY<=box.bottom+6;
  }
  root.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(!drag.ghost&&Math.hypot(drag.x-e.clientX,drag.y-e.clientY)<5)return;
    if(!drag.ghost){
      drag.ghost=document.createElement('span');
      drag.ghost.className='ghost';drag.ghost.textContent=signed(drag.n);drag.ghost.setAttribute('aria-hidden','true');
      q('.mk').appendChild(drag.ghost);
    }
    const box=q('.mk').getBoundingClientRect();
    drag.ghost.style.left=clamp(e.clientX-box.left,37,box.width-37)+'px';
    drag.ghost.style.top=clamp(e.clientY-box.top,35,box.height-35)+'px';
    q('.drop')?.classList.toggle('over',Boolean(inside(e)));
  });
  function endDrag(e){
    if(!drag||drag.id!==e.pointerId)return;
    const d=drag;drag=null;
    if(!d.ghost)return;
    d.ghost.remove();q('.drop')?.classList.remove('over');
    suppress=true;
    if(e.type==='pointerup'&&inside(e)){undo(d.n);offer();}
  }
  root.addEventListener('pointerup',endDrag);
  root.addEventListener('pointercancel',endDrag);
  root.addEventListener('lostpointercapture',endDrag);
  setup();draw();
  return ()=>{clearTimeout(timer);};
  }
  return {completed,ticket,firstCase,path,discriminates,caseName:task=>titles[task.kind],practice,archiveIds,nextCase,medal,fresh,mount,plans,save,reopen,award,book,merit,helpCard,cardMark,note,guessRudis,placeBit,make,cases,voice,possible,matches,pairStep,startBaskets,signature};
})();

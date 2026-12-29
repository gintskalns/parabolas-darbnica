// The second hand acts on exactly one pair. All decisions use the starting tray.
const breadLevers=(()=>{
  const signs=['☾ Mēness','✦ Zvaigzne','Atslēga'];
  const labels=['Pipars','Poga','Magone','Ūsa','Rūdis'];
  const accusative=['Piparu','Pogu','Magoni','Ūsu','Rūdi'];
  const dative=['Piparam','Pogai','Magonei','Ūsam','Rūdim'];
  const levers=['Mēness','Zvaigzne','Atslēga'];
  const sign=n=>n<0?'− '+(-n):'+ '+n;
  const both=pair=>pair.map(i=>labels[i]).join(' un ');
  const safe=t=>t>=218&&t<=222;
  function choices(key){
    return key==='A'?[[0,4],[1,2],[0,1],[0,2],[1,4]]:[[0,4],[2,3],[3,4],[0,3],[2,4]];
  }
  const heat=(v,pair,k,s)=>v.map((t,i)=>t+k+(pair.includes(i)?s:0));
  const terms=key=>key==='A'?[0,1,2,4]:[0,2,3,4];
  function invariant(v,key){
    const [a,b,c,d]=terms(key).map(i=>v[i]);
    return a-b-c+d;
  }
  function create(index,start){
    const pairs=choices(start.key), v=start.tins.map(t=>t.before.avg);
    const good=pairs[Math.floor(index/8)%2];
    const menu=[pairs[2+index%3],pairs[2+(index+1)%3]];
    menu.splice((index*2+Math.floor(index/3))%3,0,good);
    const target=good.reduce((a,b)=>Math.abs(v[a]-220)>=Math.abs(v[b]-220)?a:b);
    const k=v[target]>220?2:-2;
    return {v,menu,good,target,k,s:-2*k,i:-1,misses:[0,0,0],all:0,pair:0,bakes:0,hints:0,revealed:false,won:false,guide:index===0};
  }
  function operation(t,i,pair,k,s){
    return t+' '+sign(k)+(pair.includes(i)?' '+sign(s):'');
  }
  // Former hint levels 1–4 now open one guide. Level 5 means the plan is set.
  const available=l=>l.hints>0||l.misses.reduce((a,b)=>a+b,0)>=2;
  function solve(l){
    l.i=l.menu.indexOf(l.good);
    l.all=l.k;l.pair=l.s;l.hints=5;l.revealed=false;
  }
  function restore(index,start,data){
    const l=create(index,start);
    if(!data||![-1,0,1,2].includes(data.i))return l;
    l.i=data.i;
    for(const k of ['all','pair'])if(Number.isInteger(data[k])&&Math.abs(data[k])<=4)l[k]=data[k];
    for(const k of ['revealed','won','guide','gold'])l[k]=data[k]===true;
    if(Array.isArray(data.misses)&&data.misses.length===3&&data.misses.every(n=>Number.isSafeInteger(n)&&n>=0))
      l.misses=data.misses;
    if(Number.isSafeInteger(data.bakes)&&data.bakes>0)l.bakes=data.bakes;
    if(Number.isInteger(data.hints)&&data.hints>=1&&data.hints<=5)l.hints=data.hints===5?5:1;
    if(l.hints===5&&!l.won)solve(l);
    return l;
  }
  function hints(l){
    // Show one counterexample without naming the correct lever.
    const rejected=l.menu.map((_,n)=>({n,pair:blocked(l,n)})).filter(item=>item.pair);
    const {n,pair:{i,j,gap}}=rejected.sort((a,b)=>b.pair.gap-a.pair.gap)[0];
    return [
      'Svira. Rausīši, kas mainās kopā, nedrīkst atšķirties vairāk par 4 °C, jo josla ir 4 °C plata. Pārbaudi abus atzīmētos un trīs pārējos. Piemēram, '+levers[n]+' neder: '+labels[i]+' '+l.v[i]+'° un '+labels[j]+' '+l.v[j]+'°, starpība '+gap+' °C.',
      'Visi pieci · k. Skaties tikai uz trim neatzīmētajiem. Vēsākajam jātiek līdz 218, karstākais nedrīkst pārsniegt 222.',
      'Svira · s. Tagad skaties uz abiem atzīmētajiem. Pieskaiti viņiem k un meklē s, lai arī abi ir joslā.'
    ];
  }
  function solution(l){
    const {v,good,k,s,target}=l;
    const other=good.find(i=>i!==target),rest=v.filter((_,i)=>!good.includes(i));
    const min=Math.min(...rest),max=Math.max(...rest),step=sign(s).replace(' ','');
    const up=k>0,now=v[target]+k;
    return [
      levers[l.menu.indexOf(good)]+' maina '+good.map(i=>accusative[i]).join(' un ')+'. Starpība starp viņiem ir '+Math.abs(v[target]-v[other])+' °C, starp pārējiem trim '+(max-min)+' °C. Abas grupas ietilpst joslā.',
      'Pārējie trīs. '+(up?
        'Vēsākajam ('+min+'°) jāpieliek vismaz '+k+', lai būtu 218°. Karstākajam ('+max+'°) drīkst pielikt ne vairāk kā '+k+', lai nepārsniegtu 222°.':
        'Karstākajam ('+max+'°) jāatņem vismaz '+-k+', lai būtu 222°. Vēsākajam ('+min+'°) drīkst atņemt ne vairāk kā '+-k+', lai nebūtu zem 218°.')+
        ' Tātad «Visi pieci» ir '+sign(k).replace(' ','')+'.',
      dative[target]+' tagad ir '+v[target]+' '+sign(k)+' = '+now+'°. '+(s<0?
        'Jāatņem vismaz '+(now-222)+', lai būtu 222°. Svira vairāk par 4 neatņem, tātad tā ir ':
        'Jāpieliek vismaz '+(218-now)+', lai būtu 218°. Svira vairāk par 4 nepieliek, tātad tā ir ')+step+'. '+
        dative[other]+': '+operation(v[other],other,good,k,s)+' = '+(v[other]+k+s)+'°.'
    ];
  }
  // The same two steps in symbols, for pupils who already solve inequalities.
  function notation(l){
    const {v,good,k,s,target}=l;
    const rest=v.filter((_,i)=>!good.includes(i)),step=n=>sign(n).replace(' ','');
    return [
      Math.min(...rest)+' + k ≥ 218 un '+Math.max(...rest)+' + k ≤ 222, tāpēc k = '+step(k)+'.',
      v[target]+' '+sign(k)+' + s '+(s>0?'≥ 218':'≤ 222')+' un s ir no −4 līdz +4, tāpēc s = '+step(s)+'.'
    ];
  }
  function why(l,key){
    const ids=terms(key);
    const eq=values=>ids.map((i,j)=>(j===0?'':j===3?' + ':' − ')+values[i]).join('');
    return '<details class="lv-why"><summary>Kāpēc pārējās sviras nepalīdz?</summary><p>Saskaiti divu rausīšu sākuma temperatūras ('+labels[ids[0]]+' un '+labels[ids[3]]+'). Atņem otras grupas ('+labels[ids[1]]+' un '+labels[ids[2]]+') summu.</p><p>'+eq(labels)+' = '+eq(l.v)+' = <b>'+invariant(l.v,key)+'</b>.</p>'+
      '<p>Kopējais regulators maina divus saskaitāmos un divus atņemamos vienādi. Abas nederīgās sviras maina pa vienam no katras grupas. Pārbaudes skaitlis paliek tas pats.</p>'+
      '<p>Divi smaidoši pāri var atšķirties ne vairāk kā par 222 + 222 − 218 − 218 = 8. Tāpēc skaitlim jābūt starp −8 un +8.</p></details>';
  }
  // Buns on the same side of the lever selection always move together.
  function blocked(l,index=l.i){
    const pair=l.menu[index];
    if(!pair)return null;
    let worst=null;
    for(let i=0;i<5;i++)for(let j=i+1;j<5;j++){
      const gap=Math.abs(l.v[i]-l.v[j]);
      if(pair.includes(i)===pair.includes(j)&&gap>(worst?.gap??4))worst={i,j,gap};
    }
    return worst;
  }
  function advice(l){
    const stuck=blocked(l);
    if(stuck){
      const {i,j,gap}=stuck;
      return 'Ar '+['Mēnesi','Zvaigzni','Atslēgu'][l.i]+' neizdosies. '+labels[i]+' un '+labels[j]+' mainās vienādi, un starpība paliek '+gap+' °C. Izvēlies citu sviru.';
    }
    if(l.all!==l.k)return levers[l.i]+' der! Vispirms sakārto trīs neatzīmētos ar «Visi pieci».';
    return levers[l.i]+' un «Visi pieci» der! Tagad maini tikai «'+signs[l.i]+' · s».';
  }
  function report(l,val){
    const notes=val.map((t,i)=>safe(t)?'':dative[i]+(t<218?' pietrūkst '+(218-t)+' °C.':' ir par '+(t-222)+' °C par daudz.')).filter(Boolean);
    return '<div>Smaida '+val.filter(safe).length+' no 5. '+notes.join(' ')+'</div><div><b>Florence · </b>'+advice(l)+'</div>';
  }
  function bake(l){
    if(l.i<0||l.won)return;
    l.bakes++;l.revealed=true;
    l.won=heat(l.v,l.menu[l.i],l.all,l.pair).every(safe);
    if(!l.won)l.misses[l.i]++;
  }
  function tray(l,pic){
    const pair=l.menu[l.i]||[], val=heat(l.v,pair,l.all,l.pair);
    const result=l.revealed&&!l.won?report(l,val):'';
    const show=l.i<0||l.revealed;
    return '<div class="rg-tray">'+l.v.map((t,i)=>{
      const on=pair.includes(i);
      const eq=operation(t,i,pair,l.all,l.pair);
      return '<div class="rg-loaf '+(on?'lv-pick':'')+'"><span>'+labels[i]+'</span>'+
        (show?pic(val[i]):'<div class="lv-cover" aria-hidden="true">?</div>')+
        '<div class="lv-eq">'+(l.i<0?'':eq+' = ')+(show?val[i]+'°':'?')+'</div></div>';
    }).join('')+'</div><div class="lv-note">'+(l.won?'Visi pieci smaida!':result||(!pair.length?'Izvēlies sviru un apskati tās pāri.':signs[l.i]+' maina divus — '+both(pair)+'.'))+'</div>';
  }
  const keyIcon='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="7" cy="8" r="5"/><path d="M11 12L21 22M14 15L18 11M18 19L22 15"/></svg> ';
  function help(g,btn){
    const l=g.lv;
    const solved=l.hints===5;
    const guide=l.hints?'<div class="lv-steps" tabindex="-1"><ol>'+
      (solved?solution(l):hints(l)).map(t=>'<li>'+t+'</li>').join('')+'</ol>'+
      (solved?'<strong>Skaitļi jau iestatīti. Spied «Cep!».</strong><details class="lv-notation"><summary>Tas pats ar k un s</summary>'+
        notation(l).map(t=>'<p>'+t+'</p>').join('')+'</details>':'')+'</div>':'';
    return '<div class="lv-actions">'+(l.i<0?'':btn('bake','Cep!',true))+
       (available(l)&&!solved?btn('lvsolve','Parādīt risinājumu'):'')+'</div>'+
       '<div class="bf-actions"><span>Cepieni · '+l.bakes+'</span>'+(g.index>=2?btn('skip','Zinu, kā'):'')+
       (!l.hints?btn('lvhint','Špikeris · Kā atrisināt?')+'<span id="bf-tip"></span>':'')+'</div>'+guide;
  }
  function view(g,heading,btn,pic){
    const l=g.lv;
    const dial=(key,title)=>'<label class="lv-dial">'+title+'<input type="range" min="-4" max="4" step="1" value="'+l[key]+'" data-dial="'+key+'"><output>'+sign(l[key])+'°</output></label>';
    return heading('Florences burvju krāsns','Izvēlies sviru un panāc, lai visi pieci būtu 218–222 °C joslā.')+
      '<details class="lv-guide" '+(l.guide?'open':'')+'><summary>Kā spēlēt</summary><ol>'+
      '<li>Mērķis ir visiem pieciem sasniegt 218–222 °C.</li><li>«Visi pieci» maina katru rausi par vienādu grādu skaitu.</li>'+
      '<li>Izvēlies vienu slēpto sviru. Tā papildus maina tikai divus atzīmētos rausīšus.</li>'+
      '<li>Izrēķini darbību zem katra rausīša un tikai tad spied «Cep!»</li></ol>'+
      '<p>Piemērs ar 219°, visiem +1 un sviru −3. Tad 219 + 1 − 3 = 217, un tas ir par vēsu.</p></details>'+
      '<div class="lv-tray">'+tray(l,pic)+'</div>'+
      (l.won?'<div class="bf-actions">'+btn('zero','Vai var bez grādu maiņas? →',true)+'</div>'+why(l,g.card.start.key):
       '<div class="lv-keys">'+signs.map((title,i)=>'<button type="button" data-five="key'+i+'" aria-pressed="'+(l.i===i)+'">'+(i===2?keyIcon:'')+title+'</button>').join('')+'</div>'+
       (l.i<0?'':dial('all','Visi pieci · k')+dial('pair',signs[l.i]+' · s'))+
       '<div class="lv-help">'+help(g,btn)+'</div>');
  }
  return {blocked,create,restore,available,solve,advice,solution,notation,help,choices,hints,why,tray,view,bake,heat,invariant};
})();

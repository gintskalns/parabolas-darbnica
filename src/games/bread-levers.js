// The second hand acts on exactly one pair. All decisions use the starting tray.
const breadLevers=(()=>{
  const signs=['☾ Mēness','✦ Zvaigzne','Atslēga'];
  const labels=['Pipars','Poga','Magone','Ūsa','Rūdis'];
  const accusative=['Piparu','Pogu','Magoni','Ūsu','Rūdi'];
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
  function hints(l){
    const {v,good,k,s,menu,target}=l;
    const hot=v.indexOf(224),cold=v.indexOf(216);
    const rest=v.map((t,i)=>i).filter(i=>!good.includes(i));
    const min=rest.reduce((a,b)=>v[a]<v[b]?a:b),max=rest.reduce((a,b)=>v[a]>v[b]?a:b);
    return [
      accusative[hot]+' vajag atdzesēt, bet '+accusative[cold]+' sasildīt. Kopējais regulators abus maina vienādi.',
      'Meklē pāri, kas drīkst mainīties vienā virzienā. Kurš vēl, tāpat kā '+labels[target]+', drīkst mazliet '+(s>0?'sasilt':'atdzist')+'?',
      signs[menu.indexOf(good)]+' maina pāri '+both(good)+'. Pārējiem der tikai kopējais k. '+labels[min]+' → '+v[min]+' + k ≥ 218. '+labels[max]+' → '+v[max]+' + k ≤ 222. Kurš k der abiem?',
      labels[target]+' → '+v[target]+' + k + s '+(s>0?'≥ 218':'≤ 222')+'. Ievieto atrasto k. Sviras s robežas ir no −4 līdz +4.',
      'Visi pieci '+sign(k)+', '+signs[menu.indexOf(good)]+' '+sign(s)+'. '+heat(v,good,k,s).map((t,i)=>labels[i]+' → '+operation(v[i],i,good,k,s)+' = '+t+' °C').join('. ')+'.'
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
  function blocked(l){
    const pair=l.menu[l.i];
    if(!pair)return null;
    let worst=null;
    for(let i=0;i<5;i++)for(let j=i+1;j<5;j++){
      const gap=Math.abs(l.v[i]-l.v[j]);
      if(pair.includes(i)===pair.includes(j)&&gap>(worst?.gap??4))worst={i,j,gap};
    }
    return worst;
  }
  function report(l,val){
    const who=['Piparam','Pogai','Magonei','Ūsam','Rūdim'];
    const notes=val.map((t,i)=>safe(t)?'':who[i]+(t<218?' pietrūkst '+(218-t)+' °C.':' ir par '+(t-222)+' °C par daudz.')).filter(Boolean);
    const stuck=blocked(l);
    if(stuck&&l.misses[l.i]>=2){
      const {i,j,gap}=stuck;
      notes.push('Florence · Ar '+['Mēnesi','Zvaigzni','Atslēgu'][l.i]+' '+labels[i]+' un '+labels[j]+' vienmēr mainās vienādi. Starpība paliek '+gap+' °C, bet josla ir 4 °C plata. Pamēģini citu sviru.');
    }
    return 'Smaida '+val.filter(safe).length+' no 5. '+notes.join(' ');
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
       '<div class="bf-actions"><span>Cepieni · '+l.bakes+'</span>'+(l.i<0?'':btn('bake','Cep!',true))+(g.index>=2?btn('skip','Zinu, kā'):'')+'</div>'+
       '<div class="lv-tips">'+hints(l).slice(0,l.hints).map((t,i)=>'<p><b>'+(i+1)+'.</b> '+t+'</p>').join('')+
       (l.hints<5?btn('lvhint',['Špikeris · Kāpēc nepietiek ar vienu?','Kā meklēt sviru?','Kā atrast k?','Kā atrast s?','Parādīt risinājumu'][l.hints]):'')+'<span id="bf-tip"></span></div>');
  }
  return {blocked,create,choices,hints,why,tray,view,bake,heat,invariant};
})();

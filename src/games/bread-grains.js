// Grain IDs describe achievements, never the number of times a button was pressed.
const breadGrains=(()=>{
  const key='klaips.graudi.v2',legacy='klaips.graudi.v1',origin='klaips.graudi.start';
  const parts=[['pack'],['tiles'],['case0','case2','case3','case4'],['half','wind','lever'],
    ['oven0','oven1','oven2'],['order0','order1','order2','order3','order4','order5']];
  const valid=new Set(parts.flat()),jobs=new Set();
  let mental=0,start=0; // Saves from before the first restart share start 0.
  const total=()=>jobs.size+mental;
  function earned(g){
    if(!g)return [];
    if(g.level<3)return g.solved===true&&!g.seen&&g.assisted===false?parts[g.level-1]:[];
    const m=g.moods,work=m.mystery.work;
    const gold=Object.keys(work).filter(id=>work[id]==='gold');
    return [
      ...parts[2].filter(id=>gold.includes(id)),
      ...parts[3].filter(kind=>gold.some(id=>id.startsWith(kind)&&/^\d+$/.test(id.slice(kind.length)))),
      ...parts[4].filter((_,i)=>g.oven.best[i]===3),
      ...parts[5].filter((_,i)=>m.trio?.records[i]?.best===100)
    ];
  }
  const validStart=n=>Number.isSafeInteger(n)&&n>=0&&n<=Date.now();
  function setStart(n){
    start=n;
    try{sessionStorage.setItem(origin,String(n))}catch{}
  }
  function parse(raw){
    try{
      const data=JSON.parse(raw);
      if(!Array.isArray(data?.jobs)||!data.jobs.every(id=>valid.has(id))||
         !Number.isInteger(data.mental)||data.mental<0||data.mental>9||
         !validStart(data.start===undefined?0:data.start))return;
      return data;
    }catch{}
  }
  function merge(area){
    try{
      const data=parse(window[area].getItem(key));
      if(!data)return;
      if(area==='localStorage'&&(data.start??0)!==start){
        // Only a new, empty tab can join a game started elsewhere.
        if(start||total())return;
        setStart(data.start);
      }
      for(const id of data.jobs)jobs.add(id);
      mental=Math.max(mental,data.mental);
    }catch{} // Missing or inaccessible storage must not interrupt a round.
  }
  function write(){
    if(!total()&&!start)return;
    const list={jobs:[...jobs].sort(),mental};
    if(total())try{sessionStorage.setItem(key,JSON.stringify(list))}catch{}
    if(!breadTools.deviceOn())return;
    try{
      const old=localStorage.getItem(key);
      if(parse(old)?.start>start)return;
      // Protect even an empty game as soon as the player opts back in.
      const data=JSON.stringify(start?{...list,start}:list);
      if(old!==data)localStorage.setItem(key,data);
    }catch{}
  }
  function sync(){
    if(breadTools.deviceOn())merge('localStorage');
    write();
  }
  // A second tab may have earned a different grain. Never recreate deleted data.
  function changed(e){
    if(e.key!==key||!e.newValue||!breadTools.deviceOn())return;
    sync();
    draw();
  }
  function load(){
    try{
      const n=Number(sessionStorage.getItem(origin));
      if(validStart(n))start=n;
    }catch{}
    merge('sessionStorage');
    try{
      const n=sessionStorage.getItem(legacy);
      if(/^\d+$/.test(n)&&Number.isSafeInteger(Number(n)))mental=Math.max(mental,Math.min(9,Number(n)));
    }catch{}
    if(breadTools.deviceOn())merge('localStorage');
    // Independent badges can seed legacy games, never a restarted game.
    if(!start)for(const i of [0,1])if(breadTools.label(i)==='patstāvīgi')jobs.add(parts[i][0]);
    write();
  }
  function forget(){
    try{localStorage.removeItem(key)}catch{}
  }
  function clear(){
    jobs.clear();mental=0;
    setStart(Date.now());
    for(const id of [legacy,key])try{sessionStorage.removeItem(id)}catch{}
    forget();
  }
  function collect(g){
    const candidates=earned(g);
    if(!candidates.some(id=>!jobs.has(id)))return false;
    if(breadTools.deviceOn())merge('localStorage');
    const before=jobs.size;
    for(const id of candidates)jobs.add(id);
    write();
    return jobs.size>before;
  }
  function practice(){
    if(breadTools.deviceOn())merge('localStorage');
    if(mental<9){
      mental++;
      // Keep older copies of the mental exercise compatible in this tab only.
      try{sessionStorage.setItem(legacy,String(mental))}catch{}
    }
    write();
    return mental===9?'Galvā nopelnīti visi 9 graudi. Pārējie gaida spēles darbos.':
      total()%3?'✓ Pareizi! Nopelnīji zelta graudu. Līdz vārpai vēl '+(3-total()%3)+'.':
      '✓ Pareizi! Trīs zelta graudi pārtapuši vārpā. Vārpu skaits · '+total()/3+'.';
  }
  function count(i){
    const ids=parts[i];
    return ids.filter(id=>jobs.has(id)).length+' no '+ids.length;
  }
  function card(){
    const n=Math.floor(total()/3),left=total()%3;
    const message=n>=5?'Visas piecas vārpas savāktas!':
      'Līdz nākamajai vārpai vēl '+(left===2?'1 grauds.':(3-left)+' graudi.');
    const extra=n>5?'<strong>Krājumā vēl '+(n-5)+(n===6?' vārpa':' vārpas')+'</strong>':'';
    const slots=(size,on)=>Array.from({length:size},(_,i)=>'<i'+(i<on?'':' class="gr-empty"')+'></i>').join('');
    return '<div class="gr-title"><b>Zelta vārpas</b><span>Vārpas · '+n+'</span></div>'+
      '<div class="gr-ears" aria-hidden="true">'+slots(5,n)+'</div>'+
      '<div class="gr-row"><div class="gr-seeds" aria-hidden="true">'+slots(3,left)+'</div>'+
      '<div><b>Graudi · '+left+'/3</b><span>'+message+'</span>'+extra+'</div></div>'+
      (n&&!breadTools.deviceOn()?'<div class="gr-save">Vārpas pazudīs, kad aizvērsi lapu.'+
        (breadTools.canSave()?'<button type="button" data-grain-save="">Saglabāt šajā ierīcē</button>':
          '<span>Šis pārlūks neļauj saglabāt.</span>')+'</div>':'');
  }
  // The same count beside «Daļas», so the harvest is in view during every task.
  function badge(){
    const ears=Math.floor(total()/3);
    return (ears?'<i class="pg-ear"></i>'+ears+' ':'')+'<i class="pg-grain"></i>'+total()%3+'/3';
  }
  const spoken=()=>'Zelta vārpas '+Math.floor(total()/3)+', graudi '+total()%3+' no 3';
  function draw(){
    const strip=document.querySelector('#bread-game .pg-gold');
    if(strip&&strip.innerHTML!==badge()){
      strip.innerHTML=badge();
      strip.classList.remove('pg-new');void strip.offsetWidth;strip.classList.add('pg-new');
      const bar=strip.closest('.pg-bar');
      bar.setAttribute('aria-label',bar.getAttribute('aria-label').replace(/Zelta vārpas \d+, graudi \d no 3/,spoken()));
    }
    const medal=document.querySelector('#bd-panel .bd-medal');
    const ears=Math.floor(total()/3);
    if(medal)medal.textContent=(ears?'Vārpas · '+ears+'   ':'')+'Graudi · '+total()%3+'/3';
    for(const el of document.querySelectorAll('#bread-game .gr-card')){
      const html=card();
      if(el.innerHTML!==html)el.innerHTML=html;
    }
  }
  // Restoring a saved round never shows a new prize.
  function announce(host,g){
    if(!collect(g))return;
    draw();
    const part=g.level<3?g.level-1:g.moods.mode+2;
    const anchor=host.querySelector('.jauns')||host.querySelector('.rd-extra[open]:not([hidden]) [role=status]')||
      host.querySelector(['.pack-next','[data-start="3"]','.mc-footer,.rd-actions',
        '.rd-actions,.lv-note,.bf-finish','.ov-result','.ov-result,.bt-next'][part])||host.querySelector('.b-card');
    const rest=total()%3;
    host.querySelector('.gr-win')?.remove();
    const score=host.querySelector('.bt-score>div');
    const near=score||host.querySelector('.jauns>span:not([aria-hidden])');
    (near||anchor)?.insertAdjacentHTML(near?'beforeend':'afterend',
      '<span class="gr-win'+(near?' gr-in':'')+'" role="status"><i aria-hidden="true"></i>+1 zelta grauds. '+
      (rest?'Līdz vārpai vēl '+(3-rest)+'.':'Nopelnīta vārpa!')+'</span>');
    // The score was positioned before the reward appeared. Include the next action.
    if(score)host.querySelector('.bf-primary[data-primary]')?.scrollIntoView({block:'nearest',behavior:'instant'});
  }
  return {load,sync,changed,forget,clear,collect,practice,count,total,badge,spoken,draw,announce};
})();

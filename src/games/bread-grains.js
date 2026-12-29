// Grain IDs describe achievements, never the number of times a button was pressed.
const breadGrains=(()=>{
  const key='klaips.graudi.v2',legacy='klaips.graudi.v1';
  const parts=[['pack'],['tiles'],['case0','case2','case3','case4'],['half','wind','lever'],
    ['oven0','oven1','oven2'],['order0','order1','order2','order3','order4','order5']];
  const valid=new Set(parts.flat()),jobs=new Set();
  let mental=0;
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
  function merge(area){
    try{
      const data=JSON.parse(window[area].getItem(key));
      if(!Array.isArray(data?.jobs)||!data.jobs.every(id=>valid.has(id))||
         !Number.isInteger(data.mental)||data.mental<0||data.mental>9)return;
      for(const id of data.jobs)jobs.add(id);
      mental=Math.max(mental,data.mental);
    }catch{} // Missing or inaccessible storage must not interrupt a round.
  }
  function write(){
    if(!total())return;
    const data=JSON.stringify({jobs:[...jobs].sort(),mental});
    const areas=breadTools.deviceOn()?['sessionStorage','localStorage']:['sessionStorage'];
    for(const area of areas){
      try{if(window[area].getItem(key)!==data)window[area].setItem(key,data)}catch{}
    }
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
    merge('sessionStorage');
    try{
      const n=sessionStorage.getItem(legacy);
      if(/^\d+$/.test(n)&&Number.isSafeInteger(Number(n)))mental=Math.max(mental,Math.min(9,Number(n)));
    }catch{}
    // The first two drafts expire on reload. Only the independent badge proves a win.
    for(const i of [0,1])if(breadTools.label(i)==='patstāvīgi')jobs.add(parts[i][0]);
    sync();
  }
  function forget(){
    try{localStorage.removeItem(key)}catch{}
  }
  function clear(){
    jobs.clear();mental=0;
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
  function draw(){
    for(const el of document.querySelectorAll('#bread-game .gr-card')){
      const html=card();
      if(el.innerHTML!==html)el.innerHTML=html;
    }
  }
  // Append below the controls. Restoring a saved round never shows a new prize.
  function announce(host,g){
    if(!collect(g))return;
    draw();
    const part=g.level<3?g.level-1:g.moods.mode+2;
    const anchor=host.querySelector('.jauns')||host.querySelector('.rd-extra[open]:not([hidden]) [role=status]')||
      host.querySelector(['.pack-next','[data-start="3"]','.mc-footer,.rd-actions',
        '.rd-actions,.lv-note,.bf-finish','.ov-result','.ov-result,.bt-next'][part])||host.querySelector('.b-card');
    const rest=total()%3;
    host.querySelector('.gr-win')?.remove();
    anchor?.insertAdjacentHTML('afterend','<div class="gr-win" role="status"><i aria-hidden="true"></i>+1 zelta grauds. '+
      (rest?'Līdz vārpai vēl '+(3-rest)+'.':'Nopelnīta vārpa!')+'</div>');
  }
  return {load,sync,changed,forget,clear,collect,practice,count,total,draw,announce};
})();

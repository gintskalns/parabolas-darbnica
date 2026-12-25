// The same six facts light the bakery and mark the four tabs.
// Keep the existing six flags compatible with pre-collection sessions.
const breadBakery=(()=>{
  const key='klaips.parts.v1';
  const empty=()=>Array(6).fill(false);
  function load(){
    try{
      const data=JSON.parse(sessionStorage.getItem(key));
      if(Array.isArray(data)&&data.length===6&&data.every(x=>typeof x==='boolean'))return data;
    }catch{} // A blocked tab still keeps its earned lights while the page is open.
    return empty();
  }
  function persist(){
    try{sessionStorage.setItem(key,JSON.stringify(earned))}catch{}
  }
  let earned=breadTools.load(load());
  if(earned.some(Boolean))persist();
  function update(g,silent=false){
    if(!g)return earned;
    const m=g.moods;
    const now=m?[false,false,breadSeason.completed(m.mystery),
      !!(m.five.answered||m.five.best||m.bestFive),
      g.oven.best.every(stars=>stars>0),breadTrio.completed(m)]:
      [g.level===1&&g.solved&&!g.seen,g.level===2&&g.solved&&!g.seen];
    const next=breadTools.award(g,now,silent);
    if(next.some((value,i)=>value!==earned[i])){
      earned=next;
      persist();
    }
    return earned;
  }
  function clear(){
    earned=empty();breadTools.clear();
    try{sessionStorage.removeItem(key)}catch{}
  }
  function next(g){
    const done=update(g,true).slice(2);
    const last=g.moods.mystery.lastPart;
    const start=[0,1,2,3].includes(last)?last:g.moods.mode;
    for(let i=0;i<4;i++){
      const part=(start+i)%4;
      if(!done[part])return part;
    }
    return 0;
  }
  const descriptions=['','Jāni, kur liksi piekto klaipu? Saliec piecas formas uz plāts.',
    'Ievelc skaitļus rūtiņās un salīdzini abus izkārtojumus.',
    'Atrodi pazudušo rausīti, atmasko meli un izcep piecus smaidīgus rausīšus.'];
  function house(levels,started){
    const count=earned.slice(2).filter(Boolean).length;
    const done=[false,earned[0],earned[1],count===4];
    const primary=done.findIndex((value,i)=>i>0&&!value);
    const evening=primary<0;
    const floors=[3,2,1].map(level=>{
      const lit=done[level], title=levels[level];
      const label=lit?'Spēlēt vēlreiz':started[level]||level===3&&count?'Turpināt':'Sākt';
      return `<section class="stavs${lit?' gatavs':''}">
        <svg viewBox="-4 0 164 144" aria-hidden="true"><use href="#mz-stavs${level}-${lit?'gatavs':'sakums'}" x="-4" y="0" width="164" height="144"></use></svg>
        <div><h2>${level}. ${title}</h2><p>${descriptions[level]}</p>
        ${level===3&&count?'<small>'+count+' no 4 daļām</small>':''}
        <button type="button" class="${level===primary?'galvena':''}" data-start="${level}" aria-label="${label} · ${title}">${label}</button></div>
      </section>`;
    }).join('');
    return `<nav class="augsa"><button type="button" data-action="back">← Atpakaļ uz darbnīcu</button>
        <h1 id="bread-title" tabindex="-1">Piektais klaips</h1></nav>
      ${evening?'':'<button type="button" class="nakamais" hidden data-action="jump">'+(primary===1&&!started[1]?'Sāc':'Turpini')+' ar '+primary+'. līmeni ↓</button>'}
      <div class="maja${evening?' vakars':''}${count?' velak':''}">
        ${document.getElementById('bread-house-art').innerHTML}
        ${floors}
      </div>
      ${breadTools.wall()}`;
  }
  // Measure without the jump button so it cannot push its own target off screen.
  function fit(host){
    const jump=host.querySelector('.nakamais'),target=host.querySelector('.galvena');
    if(!jump||!target)return;
    const bottom=target.getBoundingClientRect().bottom+scrollY-jump.offsetHeight;
    jump.hidden=bottom<=innerHeight;
  }
  return {update,next,clear,house,fit};
})();

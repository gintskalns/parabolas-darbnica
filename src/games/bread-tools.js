// The reference supplies the copy and drawings. Only numeric indices appear in locked SVG links.
const breadTools=(()=>{
const DARBARIKI=[
 {
  "id": "lize",
  "nosaukums": "Lize",
  "paskaidrojums": "maizes lāpsta",
  "loma": "balva",
  "dala": "Ietilpība",
  "poga": null,
  "kamLieto": "Ar garo kātu klaipus iebīda karstā krāsnī un izņem ārā, neapdedzinot rokas.",
  "noVestures": "Latvijā rupjmaizes kukuļus veidoja tieši uz lizes. Apakšā lika kļavu lapas un tad kukuli ātri iešāva krāsnī.",
  "sadala": "Matemātikā",
  "saikne": "Cik klaipu ietilpst krāsnī vienā reizē? To pašu tu rēķini ar plāti un rūtiņām.",
  "mikla": "Garš kāts, bet tā nav slota. Sniedzas karstā krāsnī, bet rokas neapdedzina.",
  "kaIegut": "1. līmenis, «Ietilpība». Atrodi pirmo derīgo izkārtojumu."
 },
 {
  "id": "dalitajs",
  "nosaukums": "Mīklas dalītājs",
  "paskaidrojums": null,
  "loma": "balva",
  "dala": "Vienmērība",
  "poga": null,
  "kamLieto": "Ar vienu spiedienu sadala mīklu vienādos gabalos, lai visi klaipi izceptos reizē.",
  "noVestures": "1895. gadā Džeimss Makejs no Čikāgas saņēma ASV patentu mīklas dalīšanas mašīnai.",
  "sadala": "Matemātikā",
  "saikne": "Vidējais aritmētiskais: sešus mērījumus saskaita un sadala sešās vienādās daļās. Piemēram, 1344 ÷ 6 = 224 °C.",
  "mikla": "Viens spiediens, un no viena lielā kļūst seši vienādi.",
  "kaIegut": "2. līmenis, «Vienmērība». Pareizi izlem, kurā izkārtojumā siltums ir vienmērīgāks."
 },
 {
  "id": "veltnis",
  "nosaukums": "Veltnis",
  "paskaidrojums": null,
  "loma": "balva",
  "dala": "Kur palika piektais?",
  "poga": null,
  "kamLieto": "Izrullē mīklu plānu un visur vienādi biezu.",
  "noVestures": "Pie Romas, Červeteri, ir etrusku kapenes no 4. gadsimta pirms mūsu ēras. Uz to sienām starp mājas lietām saskata arī mīklas dēli un veltni.",
  "sadala": "Matemātikā",
  "saikne": "Vienā apgriezienā veltnis noripo π · d. Ja tā diametrs ir 6 cm, tie ir aptuveni 19 cm.",
  "mikla": "Ripo, bet tas nav ritenis. Kur pārripo, tur viss kļūst plāns.",
  "kaIegut": "3. līmenis, «Kur palika piektais?». Atrisini visas četras lietas."
 },
 {
  "id": "siets",
  "nosaukums": "Siets",
  "paskaidrojums": null,
  "loma": "balva",
  "dala": "Pieci reizē",
  "poga": null,
  "kamLieto": "Izsijā miltus: kunkuļi paliek sietā, un milti kļūst gaisīgi.",
  "noVestures": "Romiešu rakstnieks Plīnijs Vecākais stāstīja, ka pirmie sietus no zirgu astriem lietoja galli.",
  "sadala": "Matemātikā",
  "saikne": "Eratostena siets: sāc ar 2 un izsvītro katra pirmskaitļa lielākos daudzkārtņus. Paliek tikai pirmskaitļi: 2, 3, 5, 7, 11, 13…",
  "mikla": "Pilns ar caurumiem, tomēr kunkuļus noķer.",
  "kaIegut": "3. līmenis, «Pieci reizē». Tiec līdz solim «Pārgriez» un atbildi uz pēdējo jautājumu."
 },
 {
  "id": "svari",
  "nosaukums": "Svari",
  "paskaidrojums": null,
  "loma": "balva",
  "dala": "Plāts un grafiks",
  "poga": null,
  "kamLieto": "Nosver miltus un mīklu, lai visi klaipi būtu vienādi smagi.",
  "noVestures": "Svērt prata jau pirms aptuveni 5000 gadiem Ēģiptē un Mezopotāmijā, senā zemē tagadējās Irākas teritorijā.",
  "sadala": "Matemātikā",
  "saikne": "Svari ir kā vienādojums: abās pusēs dari vienu un to pašu. Ja x + 2 = 5, no abām pusēm atņem 2, un x = 3.",
  "mikla": "Divi šķīvji, bet neviens neēd. Nomierinās tikai tad, kad abiem ir vienādi.",
  "kaIegut": "3. līmenis, «Plāts un grafiks». Pareizi izlem par visām trim krāsnīm."
 },
 {
  "id": "termometrs",
  "nosaukums": "Krāsns termometrs",
  "paskaidrojums": null,
  "loma": "balva",
  "dala": "Trīs cepieni",
  "poga": null,
  "kamLieto": "Rāda, cik karsta ir krāsns. Mūsu mērķis ir 220 °C, bet der viss no 218 līdz 222 °C.",
  "noVestures": "1742. gadā Anderss Celsijs skalu izdomāja otrādi: ūdens vārījās pie 0 grādiem un sasala pie 100. Vēlāk skalu apgrieza.",
  "sadala": "Matemātikā",
  "saikne": "Celsija grādus Fārenheita grādos pārvērš lineāra funkcija F = 1,8 · C + 32. 220 °C ir 428 °F.",
  "mikla": "Stāv pašā karstumā, bet pats necepas. Par grādiem zina vairāk nekā tu.",
  "kaIegut": "3. līmenis, «Trīs cepieni». Iegūsti 100 punktus vai izcep visus trīs cepienus."
 },
 {
  "id": "putotajs",
  "nosaukums": "Putotājs",
  "paskaidrojums": null,
  "loma": "paligs",
  "dala": null,
  "poga": "Mājiens",
  "kamLieto": "Sakuļ olas vai krējumu un ieputo tajā gaisu.",
  "noVestures": "Līdz pat 19. gadsimtam daudzi pavāri putoja ar bērza vai kārkla zariņiem.",
  "sadala": "Spēlē",
  "saikne": "Iekustina domu: parāda nākamo soli, bet ne gatavu atbildi.",
  "mikla": null
 },
 {
  "id": "abrkasis",
  "nosaukums": "Abrkasis",
  "paskaidrojums": "mīklas skrāpis",
  "loma": "paligs",
  "dala": null,
  "poga": "Atsaukt",
  "kamLieto": "Nokasa mīklas paliekas no abras. Abra ir garens koka trauks mīklas iejaukšanai.",
  "noVestures": "Par abrkasi dažviet sauca arī mazo kukulīti no šīm paliekām. Krāsnī to ielika pēdējo, izņēma pirmo un deva bērniem.",
  "sadala": "Spēlē",
  "saikne": "Pēdējais iekšā, pirmais ārā. Tieši tā strādā «Atsaukt»: vispirms atceļ pašu pēdējo gājienu.",
  "mikla": null
 },
 {
  "id": "receptes",
  "nosaukums": "Recepšu grāmata",
  "paskaidrojums": null,
  "loma": "paligs",
  "dala": null,
  "poga": "Špikeris",
  "kamLieto": "Glabā pārbaudītas receptes: sastāvdaļas, daudzumus un darbu secību.",
  "noVestures": "Senākās zināmās receptes ierakstītas māla plāksnēs Babilonijā 18. gadsimtā pirms mūsu ēras. Daudzumu tajās gandrīz nav.",
  "sadala": "Matemātikā",
  "saikne": "Recepte ir proporcija: ja divkāršo miltus, divkāršo arī ūdeni un visu pārējo.",
  "mikla": null
 }
];
  // A missing entry is locked. The empty label is for old progress and the thermometer.
  const key='klaips.tools.v1', labels=['','ar palīdzību','patstāvīgi'];
  const names=DARBARIKI.slice(0,6).map(d=>d.nosaukums);
  const card=document.getElementById('bread-tool-card');
  let badges={},device=null,blocked=false,expanded=false,notice=null;
  function read(area){
    let raw;
    try{raw=window[area].getItem(key)}
    catch{if(area==='localStorage')blocked=true;return null}
    if(raw===null)return null;
    try{
      const data=JSON.parse(raw);
      if(!data||typeof data!=='object'||Array.isArray(data))return null;
      for(const [name,value] of Object.entries(data)){
        if(!names.includes(name)||!labels.includes(value)||name===names[5]&&value)return null;
      }
      return data;
    }catch{return null}
  }
  function merge(other){
    for(const [name,label] of Object.entries(other||{})){
      if(labels.indexOf(label)>labels.indexOf(badges[name]))badges[name]=label;
    }
  }
  function saveTab(){
    try{sessionStorage.setItem(key,JSON.stringify(badges))}catch{}
  }
  // Explicit opt-in is the only path allowed to create the device key.
  function saveDevice(optIn=false){
    device=read('localStorage');
    if(blocked||(!device&&!optIn))return;
    merge(device);
    try{
      localStorage.setItem(key,JSON.stringify(badges));
      device={...badges};
    }catch{blocked=true;device=null}
  }
  function forgetDevice(){
    breadProgress.forget();
    breadGrains.forget();
    try{localStorage.removeItem(key)}catch{blocked=true}
    device=null;
  }
  function clear(){
    badges={};notice=null;expanded=false;breadProgress.clear();
    breadGrains.clear();
    try{sessionStorage.removeItem(key)}catch{}
    forgetDevice();
  }
  const lights=()=>names.map(n=>Object.hasOwn(badges,n));
  function load(flags){
    merge(read('sessionStorage'));
    flags.forEach((on,i)=>{if(on)badges[names[i]]??=''});
    device=read('localStorage');
    merge(device);
    if(Object.keys(badges).length)saveTab();
    return lights();
  }
  function merit(g,i){
    if(i<2)return g.assisted?1:2;
    const book=g.moods.mystery;
    // Main cases use notebook pages 1, 3, 4 and 5. Page 2 is an archive case.
    if(i===2){
      const mainPages=0b11101;
      if(!(book.pages&1))return 0;
      return book.helpPages&mainPages?1:2;
    }
    if(i===3){
      const cutPage=1<<7;
      if(!(book.pages&cutPage))return 0;
      return book.helpPages&cutPage?1:2;
    }
    if(i===4)return g.oven.best.every(n=>n>=2)?2:1;
    return 0;
  }
  function award(g,completed,silent){
    let changed=false;
    completed.forEach((done,i)=>{
      if(!done)return;
      const name=names[i],old=labels.indexOf(badges[name]),rank=merit(g,i);
      if(rank<=old)return;
      badges[name]=labels[rank];
      if(old<0&&!silent)notice=i;
      changed=true;
    });
    if(changed){
      saveDevice();
      saveTab();
    }
    return lights();
  }
  const unlocked=i=>i>=6||Object.hasOwn(badges,names[i]);
  function outline(i){
    return `<svg viewBox="-32 -4 64 68" aria-hidden="true"><use href="#tool-${i}-kontura" x="-32" y="-4" width="64" height="68"></use></svg>`;
  }
  // The card and the small icon have different crops. Both use the same linear scale.
  function dial(small){
    const box=small?'0 0 400 400':'0 0 780 520';
    const center=small?'198 177':'326 234';
    const angle=c=>(c-200)*1.3;
    let marks='';
    for(let c=100;c<=300;c+=10){
      const a=angle(c),major=c%50===0;
      marks+=`<path transform="rotate(${a})" d="M0 -144V${major?-119:-130}" stroke="#49301b" stroke-width="${major?6:small?4:3}"/>`;
      if(major&&!small){
        const rad=a*Math.PI/180;
        marks+=`<text x="${91*Math.sin(rad)}" y="${8-91*Math.cos(rad)}">${c}</text>`;
      }
    }
    return `<svg viewBox="${box}" aria-hidden="true"><g transform="translate(${center})" text-anchor="middle" fill="#40291a" font-family="system-ui,sans-serif" font-size="24" font-weight="700">
      ${marks}
      <path transform="rotate(${angle(220)})" d="M-7 16L-3 -116L0 -144L3 -116L7 16Z" fill="#b33416"/>
      <circle r="12" fill="#492612"/><circle r="6" fill="#de9748"/>
      ${small?'':'<text y="107" font-size="28">220 °C</text>'}
    </g></svg>`;
  }
  function toolIcon(i){
    return `<i class="mz-icon" data-icon="${i}" aria-hidden="true">${i===5?dial(true):''}</i>`;
  }
  function icon(i){
    return unlocked(i)?toolIcon(i):outline(i);
  }
  function illustration(i){
    return unlocked(i)?`<div data-photo="${i}" aria-hidden="true">${i===5?dial(false):''}</div>`:outline(i);
  }
  function tile(i,small){
    const name=unlocked(i)?DARBARIKI[i].nosaukums:'Vēl nenopelnīts darbarīks '+(i+1);
    const short=unlocked(i)?({1:'Dalītājs',5:'Termometrs',8:'Receptes'}[i]||name):'Kas tas ir?';
    // The accessible name begins with the visible label, including the riddle.
    const label=small||short===name?name:short+' · '+name;
    const image=icon(i);
    return `<button type="button" data-tool="${i}" aria-label="${label}" class="${unlocked(i)?'':'slegts'}">${small?image:'<span>'+image+'</span><b>'+short+'</b>'}</button>`;
  }
  function intro(){
    const n=Object.keys(badges).length,count=Object.keys(device||{}).length;
    if(count)return 'Šajā ierīcē saglabāti darbarīki: '+count+'. Ja tie nav tavi, sāc spēli no jauna.';
    if(n===6)return 'Visi seši darbarīki ir tavi. Pieskaries un izlasi to stāstus.';
    return n?'Pieskaries darbarīkam un izlasi tā stāstu. Pieskaries kontūrai un uzzini, kā to iegūt.':
      'Katra pabeigta daļa dod vienu darbarīku. Pieskaries kontūrai un uzzini, kā to iegūt.';
  }
  function wall(){
    const n=Object.keys(badges).length;
    return `<section class="siena${n===6?' vakars':''}${expanded?' expanded':''}" aria-labelledby="skaits">
      <div class="rinda"><h2 id="skaits" class="${n===6?'vakara':''}" tabindex="-1">${n===6?'Vakars. Viss izcepts!':'Darbarīku siena · '+n+' no 6'}</h2>
      <button type="button" class="visi" aria-expanded="${expanded}" aria-controls="tool-grid">${expanded?'Rādīt mazāk':'Visi deviņi'}</button></div>
      <p id="tool-intro">${intro()}</p>
      <div class="delis">${names.map((_,i)=>tile(i,true)).join('')}</div>
      <div class="devini" id="tool-grid">${names.map((_,i)=>tile(i,false)).join('')}
        <h3>Trīs palīgi, kas vienmēr ir pa rokai</h3>${[6,7,8].map(i=>tile(i,false)).join('')}</div></section>`;
  }
  function toggleWall(button){
    expanded=button.closest('.siena').classList.toggle('expanded');
    button.setAttribute('aria-expanded',expanded);
    button.textContent=expanded?'Rādīt mazāk':'Visi deviņi';
  }
  function settings(){
    return `<label><input id="tool-save" type="checkbox" autocomplete="off" aria-describedby="tool-storage">Saglabāt darbarīkus, vārpas un progresu šajā ierīcē</label>
      <p id="tool-storage" role="status"></p>`;
  }
  function refresh(){
    device=read('localStorage');
    const toggle=document.getElementById('tool-save');
    if(!toggle)return;
    toggle.checked=!!device&&!blocked;
    toggle.disabled=blocked;
    document.getElementById('tool-intro').textContent=intro();
    document.getElementById('tool-storage').textContent=blocked?'Šis pārlūks neļauj saglabāt.':
      'Skolas datorā atstāj izslēgtu. Saglabājas darbarīki, vārpas un labākais progress. Iesāktā kārta paliek cilnē.';
  }
  function optIn(on){
    if(on){saveDevice(true);saveTab();breadProgress.save();breadGrains.sync()}
    else forgetDevice();
    refresh();
    breadGrains.draw();
  }
  window.addEventListener('storage',e=>{
    if(e.key===key||e.key===null){refresh();breadGrains.draw()}
  });
  // Insert after the result controls, so even a short phone keeps the next action in place.
  function announce(host){
    if(notice===null)return;
    const i=notice;
    notice=null;
    const anchor=host.querySelector(['.pack-next','[data-start="3"]','.detective-medal + .mc-footer',
      '.bf-finish','.ov-result','.ov-result, .bl-actions'][i])||host.querySelector('.b-card');
    if(!anchor)return;
    host.querySelector('.jauns')?.remove();
    anchor.insertAdjacentHTML('afterend',`<div class="jauns" role="status">${toolIcon(i)}<span>Jauns darbarīks: ${names[i]}</span><button type="button" data-tool="${i}">Apskatīt</button></div>`);
  }

  let index=0,opener=null;
  function show(i,source){
    if(source)opener=source;
    index=i;
    const d=DARBARIKI[i],label=badges[d.nosaukums];
    const role=i>5?'Palīgs · spēlē meklē pogu «'+d.poga+'»':'Balva par «'+d.dala+'»'+(label?' · '+label:'');
    const tip=i===2||i===3?'Burtnīcā pie lapas nospied “Atrisināt patstāvīgi”.':
      'Atrisini šo daļu vēlreiz bez mājiena, un te būs “patstāvīgi”.';
    card.querySelector('.attels').innerHTML=illustration(i);
    const content=card.querySelector('.saturs');
    if(unlocked(i)){
      content.innerHTML=`<div><div class="loma">${role}</div><h2 id="tool-heading" tabindex="-1">${d.nosaukums}${d.paskaidrojums?' <small>'+d.paskaidrojums+'</small>':''}</h2></div>`+
        [['Kam lieto',d.kamLieto],['No vēstures',d.noVestures],[d.sadala,d.saikne]]
          .map(([title,text])=>'<div><h3>'+title+'</h3><p>'+text+'</p></div>').join('')+
        (label===labels[1]?'<p>'+tip+'</p>':'');
    }else{
      content.innerHTML=`<h2 id="tool-heading" tabindex="-1">Kas tas varētu būt?</h2><p class="mikla">${d.mikla}</p><div><h3>Kā to iegūt</h3><p>${d.kaIegut}</p></div>`;
    }
    if(!card.open)card.showModal();
    content.scrollTop=0;
    content.querySelector('h2').focus({preventScroll:true});
  }
  function hide(){
    if(!card.open)return;
    card.close();
    card.querySelector('.saturs').replaceChildren();
    card.querySelector('.attels').replaceChildren();
    const target=opener?.isConnected&&opener.getClientRects().length?opener:
      document.getElementById('skaits')||document.getElementById('bread-title');
    target?.focus({preventScroll:true});
    opener=null;
  }
  function connect(turn,close){
    card.addEventListener('cancel',e=>{e.preventDefault();close()});
    card.addEventListener('click',e=>{
      const dir=e.target.closest('button')?.dataset.k;
      if(dir==='x')close();
      else if(dir)turn((index+Number(dir)+9)%9);
    });
    card.addEventListener('keydown',e=>{
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
        e.preventDefault();turn((index+(e.key==='ArrowRight'?1:8))%9);
      }
      const buttons=card.querySelectorAll('button');
      if(e.key==='Tab'&&(e.shiftKey?e.target===buttons[0]||e.target.id==='tool-heading':e.target===buttons[2])){
        e.preventDefault();buttons[e.shiftKey?2:0].focus();
      }
    });
  }
  const deviceOn=()=>!blocked&&!!read('localStorage');
  const label=i=>badges[names[i]];
  return {deviceOn,canSave:()=>!blocked,label,icon,load,award,wall,toggleWall,settings,optIn,refresh,clear,announce,show,hide,connect};
})();

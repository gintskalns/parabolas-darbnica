// A classroom model of air mixing. Each setting is a fresh trial of the same batch.
// Recompute from the original tray so switching the fan off always restores its spread.
const breadWind=(()=>{
  const speeds=['Izslēgts','Vājš','Vidējs','Stiprs'];
  const fmt=n=>String(n).replace('.',',');
  const signed=n=>n<0?'−'+(-n):n>0?'+'+n:'0';
  const warm=t=>t>=218&&t<=222;
  function create(index,start){
    const base=start.tins.map(t=>t.before.avg);
    return {base,mean:base.reduce((a,b)=>a+b,0)/base.length,
      offset:[0,2,-1,-2,1,-3,3,0][index%8],rustic:index%2===1,shift:0,speed:0,direction:1};
  }
  function evaluate(w){
    const mean=w.mean+w.offset+w.shift;
    const temps=w.base.map(t=>mean+(t-w.mean)*(1-w.speed/4));
    const spread=Math.max(...temps)-Math.min(...temps);
    const smiles=temps.filter(warm).length;
    // The recipe, not electricity or elapsed time, determines the desired crust.
    const thick=w.speed===3,crustOK=w.rustic===thick;
    return {temps,mean,spread,smiles,thick,crustOK,won:smiles===5&&crustOK};
  }
  function feedback(w,r){
    if(r.won)return w.rustic?'Visi pieci smaida, un garoza ir bieza! Pasūtījums izpildīts.':
      'Pieci smaidi un plāna garoziņa! Pasūtījums izpildīts.';
    if(!r.crustOK&&r.thick)return (r.smiles===5?'Visi smaida, bet ':'Stiprā vējā ')+
      'virsma izžūst pārāk ātri. Samazini vēju par vienu soli, lai garoziņa paliktu plāna.';
    if(r.spread>4)return w.speed===0?
      'Ieslēdz ventilatoru! Vēro, kas notiek ar karstāko un vēsāko rausīti.':
      'Starpība vēl ir '+fmt(r.spread)+' °C. Mērķa josla ir tikai 4 °C plata. Pastiprini vēju!';
    if(!r.crustOK)return 'Lauku maizītēm vajag biezāku garozu. Izmēģini stiprāku vēju, lai virsma ātrāk apžūtu.';
    if(r.mean>220)return 'Karstākajam joprojām par siltu. Samazini siltumu visai plātij un vēro vidējo.';
    return 'Vēsākajam joprojām par aukstu. Palielini siltumu visai plātij un vēro vidējo.';
  }
  function fan(){
    const blades=Array.from({length:5},(_,i)=>
      '<path transform="rotate('+i*72+' 50 50)" d="M47 48Q26 26 45 14Q63 7 72 22Q53 22 54 46Z" fill="url(#bw-steel)" stroke="#213535" stroke-width="1.4"/>').join('');
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><defs>'+
      '<linearGradient id="bw-steel" x2="0.8" y2="1"><stop stop-color="#fff5ce"/><stop offset=".48" stop-color="#b0ddd9"/><stop offset="1" stop-color="#517579"/></linearGradient>'+
      '<pattern id="bw-grid" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 0V6H6" fill="none" stroke="#688180"/></pattern></defs>'+
      '<circle cx="50" cy="50" r="48" stroke="#2b1d17" stroke-width="3" fill="url(#bw-steel)"/>'+
      '<circle cx="50" cy="50" r="42" fill="#192b30"/><circle cx="50" cy="50" r="40" fill="url(#bw-grid)"/>'+
      '<g class="bw-rotor">'+blades+'</g><circle cx="50" cy="50" r="10" stroke="#262020" stroke-width="3" fill="#f3b84e"/>'+
      '<circle cx="47" cy="47" r="3" fill="#ffe9a8"/></svg>';
  }
  function streams(){
    return '<svg class="bw-air" viewBox="0 0 640 90" preserveAspectRatio="none" aria-hidden="true">'+
      ['','translate(640 0) scale(-1 1)'].map(t=>'<g transform="'+t+'" fill="none" stroke-width="3" stroke-linecap="round">'+
        '<path d="M307 32C210 0 146 84 78 52S40 22 13 29" stroke="#ff9e65"/>'+
        '<path d="M309 56C250 88 159 0 99 33S41 59 20 53" stroke="#7ee3fc"/></g>').join('')+'</svg>';
  }
  function crust(){
    return '<svg viewBox="0 0 66 44" aria-hidden="true"><path fill="#ad531f" d="M6 38Q-3 22 11 12Q33 -6 55 12Q69 22 60 38Q33 44 6 38Z"/>'+
      '<path class="bw-crumb" fill="#ffe6aa" d="M9 35Q2 22 14 14Q33 0 52 14Q64 22 57 35Q33 39 9 35Z"/>'+
      '<g fill="#e1ae65"><circle cx="24" cy="23" r="3"/><circle cx="33" cy="17" r="2"/><circle cx="41" cy="25" r="3"/><circle cx="31" cy="29" r="1.5"/></g></svg>';
  }
  function mount(panel,w,{heading,btn,pic,names,still,say}){
    const order=w.rustic?'Lauku maizītes ar biezu garozu':'Piena rausīši ar plānu garoziņu';
    panel.innerHTML=heading('Vēja burvestība','<strong>'+order+'.</strong> Panāc, lai visi pieci smaida (218–222 °C) un garoza atbilst pasūtījumam.')+
      '<div class="bw">'+
        '<div class="bw-oven"><div class="bw-top">'+streams()+
          '<div>Vidējā<b id="bw-mean"></b></div><span class="bw-dial" role="group" aria-label="Vēja stiprums">'+
          '<button type="button" data-wind-step="-1" aria-label="Samazināt vēju par vienu soli" title="Vājāks vējš">−</button>'+
          '<button type="button" class="bw-fan"><svg viewBox="0 0 100 100" aria-hidden="true">'+
          '<clipPath id="bw-ring"><circle cx="50" cy="50" r="39"/></clipPath><use href="#b-wind-fan"/>'+
          '<g class="bw-rotor" clip-path="url(#bw-ring)"><use href="#b-wind-fan"/></g></svg></button>'+
          '<button type="button" data-wind-step="1" aria-label="Palielināt vēju par vienu soli" title="Stiprāks vējš">+</button></span>'+
          '<div>Starpība<b id="bw-gap"></b></div></div>'+
          '<div class="bw-tray">'+names.map(name=>'<div class="bw-bun"><span></span><strong>'+name+'</strong><b></b></div>').join('')+'</div>'+
        '</div>'+
        '<div class="bw-dash"><strong id="bw-count"></strong><span>'+crust()+'<b id="bw-crust"></b></span></div>'+
        '<div class="bw-knobs"><div><div class="bw-label">Ventilators <span>Izlīdzina siltumu</span></div>'+
        '<div class="bw-speeds" role="group" aria-label="Ventilatora stiprums">'+speeds.map((label,i)=>
          '<button type="button" data-five="wind'+i+'">'+label+'<small>'+i*25+' %</small></button>').join('')+'</div></div>'+
        '<div><label class="bw-label" for="bw-heat">Siltuma regulators <b id="bw-shift"></b></label>'+
        '<div class="bw-slide"><button type="button" aria-label="Samazināt siltumu par vienu grādu" data-warm="-1">−</button>'+
        '<input type="range" min="-4" max="4" step="1" value="'+w.shift+'" id="bw-heat">'+
        '<button type="button" aria-label="Palielināt siltumu par vienu grādu" data-warm="1">+</button></div></div></div>'+
        '<div class="bw-response"><div><b>Florence</b> <span></span></div>'+btn('showSteam','Tvaika pūķis →',true)+'</div>'+
        '<div class="bw-foot"><details><summary>Špikeris · Kā tas darbojas?</summary>'+
          '<p>Regulators visās piecās vietās pieskaita vai atņem vienādu grādu skaitu. Ventilators samazina katras vietas novirzi no plāts vidējās temperatūras. Procenti rāda, par cik sarūk novirze.</p>'+
          '<p class="bw-math"></p><p>Stiprāka gaisa plūsma var ātrāk apžāvēt virsmu un veidot biezāku garozu. Īstā ceptuvē nozīme ir arī tvaikam, mīklai, temperatūrai un laikam.</p>'+
          '<p>Spēles modelī tikai stiprais vējš dod biezu garozu. Katrs iestatījums rāda jaunu izmēģinājumu ar to pašu mīklu. Grādi raksturo siltumu krāsnī pie rausīša. Tie nerāda temperatūru maizes iekšpusē.</p></details>'+
          btn('windBack','← Pierādi')+'</div></div>';
    const root=panel.querySelector('.bw'),one=q=>root.querySelector(q);
    const slider=one('#bw-heat'),buttons=[...root.querySelectorAll('.bw-speeds button')];
    const buns=[...root.querySelectorAll('.bw-bun')];
    const rotor=one('.bw-fan'),steps=root.querySelectorAll('[data-wind-step]');
    const maxSpeed=speeds.length-1;
    let last=[],frame;
    function draw(temps){
      buns.forEach((bun,i)=>{
        const t=temps[i];
        if(last[i]===t)return;
        bun.dataset.zone=warm(t)?'ok':t>222?'hot':'cold';
        bun.querySelector('span').innerHTML=pic(t);
        bun.querySelector('b').textContent=(warm(t)?'✓':t>222?'↑':'↓')+' '+fmt(t)+'°';
        bun.setAttribute('aria-label',names[i]+', '+fmt(t)+' °C, '+(warm(t)?'smaida':t>222?'par karstu':'par vēsu'));
        bun.setAttribute('role','img');
      });
      last=temps;
    }
    function refresh(announce=true){
      const r=evaluate(w);
      root.dataset.speed=w.speed;root.dataset.still=still();root.dataset.won=r.won;
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===w.speed)));
      const next=w.speed+w.direction;
      rotor.title='Vējš · '+speeds[w.speed].toLowerCase()+'. Nospied, lai mainītu uz «'+speeds[next]+'».';
      rotor.setAttribute('aria-label',rotor.title+' Ar bultiņām vari mainīt vēju abos virzienos.');
      steps.forEach(b=>{
        const target=w.speed+Number(b.dataset.windStep);
        b.setAttribute('aria-disabled',String(target<0||target>maxSpeed));
      });
      slider.value=w.shift;slider.setAttribute('aria-valuetext',signed(w.shift)+' °C');
      one('#bw-shift').textContent=signed(w.shift)+' °C';
      one('#bw-mean').textContent=fmt(r.mean)+' °C';
      one('#bw-gap').textContent=fmt(r.spread)+' °C';
      one('#bw-count').textContent='Smaida '+r.smiles+' no 5';
      one('#bw-crust').textContent=(r.thick?'Bieza garoza':'Plāna garoziņa')+(r.crustOK?' ✓':' ✕');
      one('#bw-crust').parentElement.dataset.match=r.crustOK;
      root.querySelectorAll('[data-warm]').forEach(b=>b.disabled=w.shift===4*Number(b.dataset.warm));
      one('.bw-response span').textContent=feedback(w,r);
      one('[data-five=showSteam]').hidden=!r.won;
      const i=w.base.indexOf(Math.max(...w.base)),delta=w.base[i]-w.mean;
      one('.bw-math').textContent='Bez vēja pie šī rausīša ('+names[i]+') būtu '+fmt(r.mean+delta)+' °C. Tas ir par '+fmt(delta)+' °C virs vidējās. '+
        'Vējš šo starpību samazina par '+fmt(delta*w.speed/4)+' °C ('+w.speed*25+' %). Iznāk '+fmt(r.mean)+' + '+fmt(delta*(1-w.speed/4))+' = '+fmt(r.temps[i])+' °C.';
      // Animate only the artwork and labels. Grading always uses exact values.
      cancelAnimationFrame(frame);
      if(!last.length||still())draw(r.temps);
      else{
        const from=last,started=performance.now();
        const tick=time=>{
          if(!root.isConnected)return;
          const part=Math.max(0,Math.min(1,(time-started)/340));
          draw(part===1?r.temps:from.map((v,i)=>Math.round(2*(v+(r.temps[i]-v)*part))/2));
          if(part<1)frame=requestAnimationFrame(tick);
        };
        frame=requestAnimationFrame(tick);
      }
      if(announce)say(speeds[w.speed]+'. Vidējā '+fmt(r.mean)+' °C. Starpība '+fmt(r.spread)+' °C. '+one('#bw-count').textContent+'. '+feedback(w,r));
    }
    // The fan follows the last adjustment and reverses at each end.
    // The explicit − and + buttons always stop at their respective limits.
    function setWind(speed){
      if(speed<0||speed>maxSpeed||speed===w.speed)return;
      w.direction=speed===maxSpeed?-1:speed===0?1:Math.sign(speed-w.speed);
      w.speed=speed;
      refresh();
    }
    buttons.forEach((b,i)=>b.onclick=()=>setWind(i));
    steps.forEach(b=>b.onclick=()=>setWind(w.speed+Number(b.dataset.windStep)));
    rotor.onclick=()=>setWind(w.speed+w.direction);
    rotor.onkeydown=event=>{
      const delta={ArrowDown:-1,ArrowLeft:-1,ArrowUp:1,ArrowRight:1};
      if(!Object.hasOwn(delta,event.key))return;
      event.preventDefault();
      setWind(w.speed+delta[event.key]);
    };
    slider.oninput=()=>{w.shift=slider.valueAsNumber;refresh();};
    root.querySelectorAll('[data-warm]').forEach(b=>b.onclick=()=>{
      w.shift=Math.max(-4,Math.min(4,w.shift+Number(b.dataset.warm)));
      refresh();if(b.disabled)slider.focus({preventScroll:true});
    });
    refresh(false);
  }
  return {create,evaluate,mount,fan,streams,crust};
})();

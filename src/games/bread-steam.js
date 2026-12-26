// A 20-minute classroom clock. The timings are puzzles, not baking recommendations.
const breadSteam=(()=>{
  const orders=[
    ['Brokastu rausīši',0,12],
    ['Saulītes',2,11],
    ['Pilnmēness maizītes',1,11],
    ['Zelta garoziņas',0,10],
    ['Pļavas maizītes',1,13],
    ['Vakara rausīši',2,10],
    ['Mazie kukulīši',0,14],
    ['Pūķa dārgumi',2,13]
  ];
  const limit=20;
  const secondsPerMinute=.8;
  function create(index){
    const [name,begin,end]=orders[index%orders.length];
    const clue=[
      'Dod tvaiku uzreiz. Pēdējās '+(limit-end)+' minūtes cep ar atvērtu lūku.',
      'Dod tvaiku '+begin+'. minūtē. Pēc '+(end-begin)+' minūtēm atver lūku.',
      'Atver lūku '+end+'. minūtē. Līdz tam rausīšiem '+(end-begin)+' minūtes jābūt tvaikā.'
    ][begin===0?0:begin===2?1:2];
    return {name,begin,end,clue,steam:0,vent:16,time:0,mode:'ready'};
  }
  function evaluate(s){
    const wet=s.vent-s.steam,dry=limit-s.vent;
    const matched=s.steam===s.begin&&s.vent===s.end;
    const message=s.steam!==s.begin?(s.steam>s.begin?'Tvaiks ieradās par vēlu.':'Tvaiks ieradās par agru.')+
      ' Pārbaudi, kurā minūtē pūķim jāsāk pūst.':s.vent>s.end?
      'Lūka atvērās par vēlu. Garoziņa vēl mīksta. Atver lūku agrāk!':s.vent<s.end?
      'Lūka atvērās par agru. Rausīši pārāk apžuva. Paturi tvaiku ilgāk!':
      'Pieci zeltaini rausīši! Pasūtījums izpildīts.';
    return {wet,dry,matched,message};
  }
  const won=s=>s.mode==='done'&&evaluate(s).matched;
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  function bounds(s,key){return key==='steam'?[0,s.vent-4]:[s.steam+4,s.B??limit];}
  function stage(s){
    const t=s.time;
    if(s.mode==='ready')return 'ready';
    if(s.mode==='done')return 'done';
    return t<s.steam?'warm':t<s.vent?'wet':'dry';
  }
  // Early steam keeps the surface pliable. Venting dries the glass gradually.
  function sample(s){
    const t=s.time;
    const lift=clamp(1-Math.max(0,s.steam-s.begin)*.11-Math.max(0,s.end-s.vent)*.045,.24,1);
    const rise=(1-Math.pow(1-clamp(t/12,0,1),2))*lift;
    const tint=clamp(.035*t+.05*Math.max(0,t-s.vent),0,1.3);
    const mist=clamp((t-s.steam)*1.3,0,1)*clamp(1-(t-s.vent)/3,0,1);
    return {rise,tint,mist:s.mode==='done'?0:mist};
  }
  function dragon(){
    return `<svg class="bs-dragon" viewBox="0 0 226 140" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <defs>
        <linearGradient id="bs-jade" x2=".2" y2="1"><stop stop-color="#9bf2cc"/><stop offset=".58" stop-color="#46c2ac"/><stop offset="1" stop-color="#218c87"/></linearGradient>
        <linearGradient id="bs-horn" x2=".4" y2="1"><stop stop-color="#fff5bb"/><stop offset="1" stop-color="#f6ad47"/></linearGradient>
      </defs>
      <g stroke="#252d35" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M75 132Q22 143 14 95Q25 108 38 102Q60 97 70 111" fill="#30958a"/>
        <path d="M26 104L24 84L45 96L47 77L66 91L65 67L90 91" fill="#f3a347"/>
        <path d="M85 130Q39 121 44 57Q45 44 57 42Q37 27 47 16Q81 26 96 75L92 128Z" fill="#359e99"/>
        <path d="M84 108Q65 82 48 78L58 65L48 60Q59 57 62 48Q78 64 84 108Z" fill="#ffb965"/>
        <path d="M56 133Q55 89 92 69L142 84Q163 94 160 134" fill="url(#bs-jade)"/>
        <path d="M96 133Q100 86 135 91Q149 105 145 133" fill="#ffde88"/>
        <path d="M106 113L143 115M101 125L144 126" stroke="#dc9851" stroke-width="2"/>
        <path d="M133 36Q165 22 161 4Q178 14 166 48Z" fill="url(#bs-horn)"/>
        <path d="M94 39L97 12L119 29L131 7L142 34" fill="#ff9d46"/>
        <path d="M95 48Q68 39 71 8Q79 23 107 27L113 42Z" fill="url(#bs-horn)"/>
        <path d="M91 44Q133 10 166 45Q173 51 176 63Q207 59 207 79Q211 100 177 102L134 103Q84 107 80 74Q79 56 91 44Z" fill="url(#bs-jade)"/>
        <path d="M93 50Q70 39 58 48Q74 53 73 66Q84 69 96 58" fill="#56cbb4"/>
        <path d="M94 71Q102 40 122 47Q145 55 130 78Q107 89 94 71Z" fill="#fffbed" stroke-width="2.8"/>
        <path d="M151 64Q148 44 160 47Q170 50 169 65" fill="#fffbed" stroke-width="2.6"/>
        <path d="M103 40Q114 32 126 38" fill="none"/>
        <path d="M146 84Q164 96 201 85Q201 101 174 103Q150 103 146 84Z" fill="#ffe5a0" stroke-width="2"/>
        <path d="M141 82Q160 92 196 85" fill="none"/>
        <path d="M81 134Q80 114 64 116Q50 112 43 133Q60 139 81 134ZM176 134Q171 113 158 117Q146 116 143 134Z" fill="#67d1ae"/>
        <path d="M54 132L57 125M66 133L68 125M156 132L157 125M166 132L165 125" stroke-width="2"/>
      </g>
      <g fill="#20333a"><ellipse cx="121" cy="63" rx="10" ry="14"/><ellipse cx="162" cy="57" rx="5" ry="8"/>
      <ellipse cx="177" cy="73" rx="3.6" ry="2.6"/><ellipse cx="194" cy="71" rx="3.1" ry="2.4"/></g>
      <g fill="white"><circle cx="124" cy="57" r="4.3"/><circle cx="117" cy="69" r="2"/><circle cx="163" cy="54" r="2"/></g>
      <ellipse cx="109" cy="87" rx="12" ry="5" fill="#ff9678"/>
      <g fill="#147474"><circle cx="82" cy="90" r="3"/><circle cx="79" cy="99" r="2"/><circle cx="88" cy="96" r="2"/></g>
      <ellipse class="bs-mouth" cx="197" cy="86" rx="8" ry="6" fill="#26353b" stroke="#83e9cc" stroke-width="3"/>
    </svg>`;
  }
  function cloud(){
    return '<svg class="bs-cloud" viewBox="0 0 320 110" preserveAspectRatio="none" aria-hidden="true">'+
      '<path d="M0 25C34 20 24 48 69 31S127 7 125 23C125 33 104 33 109 23M0 26C43 29 30 88 110 60S233 9 250 45C274 95 185 73 223 51" fill="none" stroke="#e1fcff" stroke-width="5" stroke-linecap="round"/>'+
      [0,1,2].map(i=>'<g class="bs-puff bs-puff'+i+'"><circle cx="31" cy="40" r="16"/><circle cx="45" cy="35" r="20"/><circle cx="62" cy="43" r="15"/></g>').join('')+'</svg>';
  }
  const droplet='<path d="M12 2C10 6 4 11 4 15a8 8 0 0 0 16 0c0-4-6-9-8-13Z" fill="currentColor"/><path d="M8 14q-1 3 2 4" stroke="#16718c" fill="none" stroke-width="2" stroke-linecap="round"/>';
  const hatch='<g stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.3"><path d="M3 16h18v5H3zM3 15L19 5M8 9l-3-3m0 0h4M5 6v4"/></g>';
  const icon=path=>'<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg>';
  // The dough rises from its base. Finished buns reuse the bakery faces.
  function dough(i,rise,tint){
    const h=57+rise*(40+2*(i%3)),y=116-h;
    const left=21+(1-rise)*9,right=184-left;
    const shade=Math.round(36-9*tint),light=Math.round(87-29*tint),base='hsl('+shade+' 93% '+light+'%)';
    const edge='hsl('+(shade-11)+' 67% '+Math.max(28,light-38)+'%)';
    const level=116-h*.41;
    const look=i%3===0?'M-28 1q7 -10 14 0M14 1q7 -10 14 0':'M-22 -3v4M22 -3v4';
    return '<svg viewBox="0 0 184 127" aria-hidden="true"><ellipse cx="92" cy="116" rx="74" ry="7" fill="#673007" opacity=".23"/>'+
      '<path d="M'+left+' 91Q'+left+' '+y+' 92 '+y+'Q'+right+' '+y+' '+right+' 91Q'+right+' 118 92 117Q'+left+' 118 '+left+' 91Z" fill="'+base+'" stroke="'+edge+'" stroke-width="3"/>'+
      '<path d="M'+(left+5)+' 97Q92 116 '+(right-5)+' 97Q'+(right-12)+' 115 92 115Q'+(left+9)+' 115 '+(left+5)+' 97" fill="'+edge+'" opacity=".35"/>'+
      '<g transform="translate(92 '+(y+6)+') scale(1 '+(.44+.56*rise)+')" stroke="'+edge+'" stroke-width="1.5" fill="#ffefbe">'+
      '<path d="M-34 20Q-34 6 -22 3Q-22 14 -34 20M-7 17Q-5 3 6 1Q3 13 -7 17M19 19Q20 5 31 4Q29 15 19 19"/></g>'+
      '<g transform="translate(92 '+level+')"><g fill="#ed8656" opacity=".74"><ellipse cx="-33" cy="7" rx="8" ry="4"/><ellipse cx="33" cy="7" rx="8" ry="4"/></g>'+
      '<path d="'+look+'M-8 5Q0 '+(rise>.55?18:11)+' 8 5" stroke="#49231a" stroke-width="4.7" fill="none" stroke-linecap="round"/></g></svg>';
  }
  // Paint condensation once per bake. Erase along the pointer path, even between
  // distant pointer samples. A wipe remains in place until the next trial.
  function glass(canvas,report){
    const c=canvas.getContext('2d');
    let active=null,last,cleared=false,fog=0;
    canvas.width=1440;canvas.height=450;
    function reset(){
      active=null;cleared=false;
      let seed=127;
      const random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
      c.globalCompositeOperation='source-over';
      c.clearRect(0,0,1440,450);
      const veil=c.createLinearGradient(0,0,0,450);
      veil.addColorStop(0,'rgba(194,229,244,0)');
      veil.addColorStop(.33,'rgba(216,243,250,.32)');
      veil.addColorStop(.65,'rgba(226,246,255,.82)');
      veil.addColorStop(1,'rgba(175,222,239,.73)');
      c.fillStyle=veil;c.fillRect(0,0,1440,450);
      for(let j=0;j<90;j++){
        const x=random()*1440,y=190+random()*260,r=55+random()*90;
        const g=c.createRadialGradient(x,y,0,x,y,r);
        g.addColorStop(0,'rgba(255,255,255,.26)');g.addColorStop(1,'rgba(255,255,255,0)');
        c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
      }
      for(let j=0;j<460;j++){
        const x=random()*1440,y=98+random()*350,r=1.2+random()**3*6;
        c.fillStyle='rgba(69,129,161,.32)';c.beginPath();c.ellipse(x,y,r,1.3*r,0,0,7);c.fill();
        c.fillStyle='rgba(255,255,255,.92)';c.beginPath();c.arc(x-r*.28,y-r*.41,.48*r,0,7);c.fill();
      }
    }
    function show(n){
      fog=n;
      canvas.style.opacity=cleared?'0':String(n);
      canvas.style.pointerEvents=!cleared&&n>.04?'auto':'none';
    }
    function wipe(e){
      const box=canvas.getBoundingClientRect();
      const p=[(e.clientX-box.left)*1440/box.width,(e.clientY-box.top)*450/box.height];
      const first=last||p;
      c.globalCompositeOperation='destination-out';c.strokeStyle='#000';
      c.lineCap=c.lineJoin='round';c.lineWidth=box.width<450?194:134;
      c.beginPath();c.moveTo(...first);c.lineTo(p[0]+.01,p[1]);c.stroke();
      last=p;
    }
    canvas.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||!fog)return;
      active=e.pointerId;canvas.setPointerCapture(active);last=null;wipe(e);report();
    };
    canvas.onpointermove=e=>{if(active===e.pointerId)wipe(e);};
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{active=null;};
    function clean(){cleared=true;show(0);report();}
    reset();show(0);return {show,reset,clean};
  }
  function timeline(end=limit){
    return '<div class="bs-axis"><div class="bs-track">'+
      '<div class="bs-wet"></div><div class="bs-dry"></div><div class="bs-needle"></div>'+
      ['steam','vent'].map((key,i)=>'<button type="button" class="bs-pin" data-pin="'+key+'" role="slider" aria-label="'+
        (i?'Lūkas atvēršanas minūte':'Tvaika padeves minūte')+'">'+icon(i?hatch:droplet)+'</button>').join('')+
      '</div><div class="bs-ticks" aria-hidden="true">'+Array.from({length:end/2+1},(_,i)=>'<span>'+i*2+'</span>').join('')+'</div></div>'+
      '<div class="bs-times">'+['steam','vent'].map((key,i)=>{
        const title=i?'Atver lūku':'Dod tvaiku';
        const control=step=>'<button type="button" data-time="'+key+'" data-delta="'+step+'" aria-label="'+title+
          (step<0?' minūti agrāk':' minūti vēlāk')+'">'+(step<0?'−':'+')+'</button>';
        return '<div class="bs-step">'+control(-1)+'<span>'+title+' <b data-minute="'+key+'"></b></span>'+control(1)+'</div>';
      }).join('')+'</div>';
  }
  // Both scenes share the same oven and pointer/keyboard timeline.
  // Keep the text shelf inside the frame but below the glass wiped during baking.
  function ovenView(names,shelf=''){
    return '<div class="bs-oven"><div class="bs-window">'+
      '<div class="bs-bricks"></div><div class="bs-glow"></div>'+
      '<div class="bs-nook">'+dragon()+'</div>'+cloud()+
      '<svg class="bs-vent" viewBox="0 0 110 58" aria-hidden="true"><rect x="10" y="12" width="90" height="19" rx="8" stroke="#f8a963" stroke-width="2" fill="#281813"/><path d="M10 15L21 3H90L100 15Z" fill="#e58d43" stroke="#5d321d" stroke-width="3"/><g stroke="#fff4dd" stroke-width="3" stroke-linecap="round" fill="none"><path d="M32 50q12 -10 3 -18l-3 -8m0 0l-3 7m3 -7l7 3M56 54q11 -8 3 -20l-4 -10m0 0l-3 7m3 -7l7 3M81 47q7 -7 0 -15l-4 -8m0 0l-3 7m3 -7l7 3"/></g></svg>'+
      '<div class="bs-display"><strong>0 / 20 min</strong><span>Gaida plānu</span></div>'+
      '<div class="bs-rack">'+names.map(name=>'<div class="bs-roll" role="img" aria-label="'+name+'"></div>').join('')+'</div>'+
      '<canvas aria-hidden="true" class="bs-glass"></canvas></div>'+shelf+'</div>';
  }
  function bindTimeline(root,s,change){
    const end=s.B===undefined?limit:24,unit=100/end;
    const one=q=>root.querySelector(q),all=q=>[...root.querySelectorAll(q)];
    const track=one('.bs-track'),pins=all('[data-pin]');
    let drag=null;
    all('[data-time]').forEach(b=>b.onclick=()=>change(b.dataset.time,s[b.dataset.time]+Number(b.dataset.delta)));
    function at(e){
      const r=track.getBoundingClientRect();
      return (e.clientX-r.left)*end/r.width;
    }
    track.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      const t=at(e);
      const pin=e.target.closest('[data-pin]')||pins[Number(Math.abs(t-s.vent)<Math.abs(t-s.steam))];
      drag={id:e.pointerId,key:pin.dataset.pin};
      pin.focus({preventScroll:true});track.setPointerCapture(e.pointerId);
      if(!e.target.closest('[data-pin]'))change(drag.key,t);
    };
    track.onpointermove=e=>{if(e.pointerId===drag?.id)change(drag.key,at(e));};
    track.onpointerup=track.onpointercancel=track.onlostpointercapture=()=>{drag=null;};
    for(const pin of pins)pin.onkeydown=e=>{
      const key=pin.dataset.pin,value=s[key];
      const n={ArrowLeft:value-1,ArrowRight:value+1,ArrowDown:value-1,ArrowUp:value+1,Home:0,End:end}[e.key];
      if(typeof n==='number'){e.preventDefault();change(key,n);}
    };
    return function paintMarkers(){
      for(const pin of pins){
        const key=pin.dataset.pin,[min,max]=bounds(s,key);
        pin.style.left=(s[key]*unit)+'%';
        pin.setAttribute('aria-valuemin',min);
        pin.setAttribute('aria-valuemax',max);
        pin.setAttribute('aria-valuenow',s[key]);
        pin.setAttribute('aria-valuetext',s[key]+' min');
        one('[data-minute="'+key+'"]').textContent=s[key]+' min';
      }
      for(const b of all('[data-time]')){
        const key=b.dataset.time,[min,max]=bounds(s,key),n=s[key]+Number(b.dataset.delta);
        b.setAttribute('aria-disabled',String(n<min||n>max));
      }
      one('.bs-wet').style.left=s.steam*unit+'%';
      one('.bs-wet').style.width=(s.vent-s.steam)*unit+'%';
      one('.bs-dry').style.left=s.vent*unit+'%';
      if(s.B!==undefined)one('.bs-dry').style.right=(end-s.B)*unit+'%';
    };
  }
  function mount(panel,s,{heading,btn,pic,names,still,say}){
    panel.innerHTML=heading('Tvaika pūķis','<b>'+s.name+' · 20 min.</b> '+s.clue)+
      '<div class="bs" data-motion="'+(!still())+'">'+
      ovenView(names)+
      '<div class="bs-tools"><button type="button" class="bf-primary" data-five="steamRun"></button>'+
      '<button type="button" data-five="steamEnd" hidden>Līdz beigām</button>'+
      '<button type="button" data-five="steamWipe" hidden>Noslaucīt stiklu</button>'+
      '<span>Velc atzīmes vai spied − un +.</span></div>'+
      timeline()+
      '<div class="bs-response"><div><b>Pūķēns</b> <span></span></div>'+btn('showLevers','Tālāk · Sviras →',true)+'</div>'+
      '<div class="bs-footer"><details><summary>Špikeris · Cik ilgi?</summary><p class="bs-math"></p>'+
      '<p>Laiku tvaikā iegūst, no lūkas atvēršanas minūtes atņemot tvaika padeves minūti. Atlikušo laiku līdz 20. minūtei cep ar atvērtu lūku.</p>'+
      '<p>Mitra virsma ilgāk paliek elastīga, un mīkla var izplesties. Cepšanas beigās mitrumu izlaiž, lai garoziņa kļūtu kraukšķīga. Noslaukot stiklu, tu vari redzēt plāti. Tvaiks paliek krāsnī.</p>'+
      '<p>Spēlē starp atzīmēm ir vismaz 4 minūtes. Laiki ir izdomāti mācību uzdevumam. Īstā ceptuvē tie atkarīgi no mīklas un krāsns.</p></details>'+
      btn('steamBack','← Vēja burvestība')+'</div></div>';
    const root=panel.querySelector('.bs'),one=q=>root.querySelector(q),all=q=>[...root.querySelectorAll(q)];
    const run=one('[data-five=steamRun]'),end=one('[data-five=steamEnd]'),wipe=one('[data-five=steamWipe]');
    const loaves=all('.bs-roll');
    const oven=one('.bs-window'),status=one('.bs-response span');
    let frame,lastTime=0,lastPaint=-1,previous='',wiped=false,clean=false;
    const pane=glass(one('.bs-glass'),()=>{
      wiped=true;
      status.textContent='Tagad redzi, kā aug rausīši! Lūka atvērsies '+s.vent+'. minūtē.';
    });
    function updatePlan(){
      paintMarkers();
      const r=evaluate(s);
      one('.bs-math').textContent='Tavs plāns tvaikā paredz '+s.vent+' − '+s.steam+' = '+r.wet+
        ' min. Ar atvērtu lūku paliek 20 − '+s.vent+' = '+r.dry+' min.';
    }
    function draw(force=false){
      const phase=stage(s),result=evaluate(s),info=sample(s),done=phase==='done',ready=phase==='ready';
      const changed=phase!==previous;
      if(force||changed){
        previous=phase;
        root.dataset.phase=phase;root.dataset.mode=s.mode;root.dataset.won=won(s);
        root.dispatchEvent(new CustomEvent('breadprogress',{bubbles:true}));
        run.textContent={ready:'Sākt cepšanu',running:'Pauze',paused:'Turpināt',done:'Cept vēlreiz'}[s.mode];
        end.hidden=ready||done;
        wipe.hidden=phase!=='wet'||clean;
        one('.bs-tools span').hidden=!ready&&!done;
        one('[data-five=showLevers]').hidden=!won(s);
        one('.bs-display span').textContent={ready:'Gatavs pūst!',warm:'Silst',wet:'Tvaiks',dry:'Lūka vaļā',done:result.matched?'Izdevās!':'Gatavs'}[phase];
        const text={ready:'Iestati tvaika un lūkas laiku. Tad spied «Sākt cepšanu».',
          warm:'Vēl silstam. Pūtīšu tvaiku '+s.steam+'. minūtē.',
          wet:wiped?'Skaties, kā aug rausīši!':'Stikls aizsvīst! Pārvelc tam ar pirkstu vai peli, lai redzētu rausīšus.',
          dry:'Lūka vaļā! Tvaiks izplūst, un garoziņa apbrūnē.',
          done:result.message+' Tvaikā '+result.wet+' min, ar atvērtu lūku '+result.dry+' min.'}[phase];
        status.textContent=text;
        if(!ready)say((s.mode==='paused'?'Pauze. ':'')+text);
      }
      const mark=still()?Math.floor(s.time):Math.floor(s.time*8);
      if(force||changed||mark!==lastPaint){
        lastPaint=mark;
        const t=still()?Math.floor(s.time):s.time;
        one('.bs-needle').style.left=(t*5)+'%';
        one('.bs-display strong').textContent=Math.floor(t)+' / 20 min';
        pane.show(info.mist);
        oven.dataset.rise=Math.round(info.rise*100);
        loaves.forEach((bun,i)=>{
          const image=done?pic(result.matched?220:s.steam>s.begin?216:s.vent>s.end?217:224):dough(i,info.rise,info.tint);
          bun.innerHTML=image;
        });
      }
    }
    function advance(now){
      if(!root.isConnected||s.mode!=='running')return;
      s.time=Math.min(limit,s.time+Math.max(0,now-lastTime)/(secondsPerMinute*1000));
      lastTime=now;
      if(s.time>=limit)s.mode='done';
      draw();
      if(s.mode==='running')frame=requestAnimationFrame(advance);
    }
    function startOver(){
      cancelAnimationFrame(frame);s.time=0;s.mode='ready';wiped=clean=false;
      pane.reset();lastPaint=-1;
    }
    function pause(){
      if(s.mode!=='running')return;
      cancelAnimationFrame(frame);s.mode='paused';draw(true);
    }
    run.onclick=()=>{
      if(s.mode==='running'){pause();return;}
      if(s.mode==='done')startOver();
      s.mode='running';lastTime=performance.now();draw(true);frame=requestAnimationFrame(advance);
    };
    end.onclick=()=>{
      cancelAnimationFrame(frame);s.time=limit;s.mode='done';draw(true);
      run.focus({preventScroll:true});
    };
    wipe.onclick=()=>{clean=true;pane.clean();wipe.hidden=true;run.focus({preventScroll:true});};
    function change(key,n){
      const value=clamp(Math.round(n),...bounds(s,key));
      if(s[key]===value)return;
      if(s.mode!=='ready')startOver();
      s[key]=value;updatePlan();draw(true);
      say('Tvaiks '+s.steam+' min. Lūka '+s.vent+' min. Spied «Sākt cepšanu».');
    }
    const paintMarkers=bindTimeline(root,s,change);
    function visibility(){if(document.hidden)pause();}
    document.addEventListener('visibilitychange',visibility);
    updatePlan();draw(true);
    return ()=>{
      cancelAnimationFrame(frame);
      if(s.mode==='running')s.mode='paused';
      document.removeEventListener('visibilitychange',visibility);
    };
  }
  return {create,evaluate,won,sample,stage,bounds,mount,ovenView,timeline,bindTimeline,glass,dough};
})();

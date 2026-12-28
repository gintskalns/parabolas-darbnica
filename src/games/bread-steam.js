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
    return {name,begin,end,clue,steam:0,vent:16,time:0,mode:'ready',failures:0,solution:false};
  }
  // Only restore pupil input. Recipe text, the answer and the total duration come from the game.
  function restore(index,saved){
    const s=create(index);
    if(!saved||!Number.isInteger(saved.steam)||!Number.isInteger(saved.vent)||
        saved.steam<0||saved.vent>limit||saved.vent-saved.steam<4)return s;
    s.steam=saved.steam;s.vent=saved.vent;
    if(Number.isSafeInteger(saved.failures)&&saved.failures>0)s.failures=saved.failures;
    s.solution=saved.mode==='ready'&&saved.solution===true&&s.failures>=2&&evaluate(s).matched;
    if(saved.mode==='done'){
      s.time=limit;s.mode='done';
    }else if(active(saved)&&Number.isFinite(saved.time)&&saved.time>=0&&saved.time<limit){
      // A reload cannot spend minutes on the pupil's behalf.
      s.time=saved.time;s.mode='paused';
      if(Number.isFinite(saved.wipeAt)&&saved.wipeAt>=s.steam&&saved.wipeAt<s.vent&&saved.wipeAt<=s.time)
        s.wipeAt=saved.wipeAt;
    }
    return s;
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
  // Both ovens use the same timeline and prohibit changing an event in the past.
  // An event that has already happened belongs to this bake's history.
  const active=s=>s.mode==='running'||s.mode==='paused';
  const locked=(s,key)=>active(s)&&s.time>=s[key];
  function bounds(s,key){
    if(locked(s,key))return [s[key],s[key]];
    const future=active(s)?Math.floor(s.time)+1:0;
    return key==='steam'?[future,s.vent-4]:[Math.max(future,s.steam+4),s.B??limit];
  }
  function stage(s){
    const t=s.time;
    if(s.mode==='ready')return 'ready';
    if(s.mode==='done')return 'done';
    return t<s.steam?'warm':t<s.vent?'wet':'dry';
  }
  // Use oven minutes for every animation. Pausing the bake also freezes the glass.
  function smooth(n){
    const t=clamp(n,0,1);
    return t*t*(3-2*t);
  }
  function mistAt(s,t){
    const end=s.B??limit;
    if(t>=end)return 0;
    const humid=smooth((t-s.steam)*1.3);
    const dry=t<=s.vent?0:smooth((t-s.vent)/Math.min(3,end-s.vent));
    return humid*(1-dry);
  }
  // Give the pupil one clear minute, then mist over during the next three.
  // Once the hatch is open, a wiped patch can only get clearer.
  const refog=(at,t,vent)=>smooth((Math.min(t,vent)-at-1)/3);
  // Early steam keeps the surface pliable. Venting dries the glass gradually.
  function sample(s){
    const t=s.mode==='done'?limit:s.time;
    // Count only elapsed minutes. Moving a future marker must not resize
    // the dough or change the colour of the crust that is already baked.
    const growing=Math.min(t,s.end);
    const late=Math.max(0,Math.min(growing,s.steam)-s.begin);
    const early=Math.max(0,growing-s.vent);
    const expansion=(growing-.8*late-.75*early)/s.end;
    // Once the start is known to be wrong the dough cannot reach a full dome.
    const missed=s.steam!==s.begin&&t>=Math.min(s.steam,s.begin);
    const rise=Math.min(1-(1-expansion)**2,missed ? .36:1);
    // Heat colours the dough slowly. Extra browning starts only at the actual
    // opening, so dragging a future marker cannot recolour a baked crust.
    const open=t>s.vent?(t-s.vent)/(limit-s.vent):0;
    const tint=.012*t+open*(missed ? .44:.54+clamp((s.end-s.vent)*.18,-.34,.32));
    return {rise,tint,mist:s.mode==='done'?0:mistAt(s,t)};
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
  // Keep the risen outline through the last frame. A soft crust does not
  // mean a cold bun: in this task the hatch changes drying, not temperature.
  function shape(i,rise,tint,success,gradual,fault){
    const h=57+rise*(40+2*(i%3)),y=116-h;
    const left=21+(1-rise)*9,right=184-left;
    const toasted=Math.max(0,tint-.78);
    const shade=gradual?43-15*tint-27*toasted:Math.round(36-9*tint);
    const light=gradual?95-45*tint-60*toasted:Math.round(87-29*tint);
    const saturation=gradual?Math.min(96,60+50*tint)-90*toasted:93;
    const base='hsl('+shade+' '+saturation+'% '+light+'%)';
    const edge='hsl('+(shade-11)+' 67% '+Math.max(14,light-38)+'%)';
    const level=116-h*.41;
    const look=success||i%3===0?'M-28 1q7 -10 14 0M14 1q7 -10 14 0':'M-22 -3v4M22 -3v4';
    const outline='M'+left+' 91Q'+left+' '+y+' 92 '+y+'Q'+right+' '+y+' '+right+' 91Q'+right+' 118 92 117Q'+left+' 118 '+left+' 91Z';
    // Keep the golden highlights translucent so the base keeps browning to 20:00.
    const crust=gradual?Math.max(.06,.08+.29*tint-.96*toasted):clamp((tint-.32)*1.32,0,1);
    const bottom='M'+(left+5)+' 97Q92 116 '+(right-5)+' 97Q'+(right-12)+' 115 92 115Q'+(left+9)+' 115 '+(left+5)+' 97';
    const cuts='translate(92 '+(y+6)+') scale(1 '+(.44+.56*rise)+')';
    const face='translate(92 '+level+')';
    const worried={
      soft:'M-31 -6l11 -5M20 -11l11 5M-23 -1v3M23 -1v3M-10 11Q0 0 10 11',
      dry:'M-30 -8l13 7 -13 3M30 -8l-13 7 13 3M-10 12Q0 -2 10 12',
      steam:'M-28 -7l9 -3M19 -10l9 3M-21 -3v4M21 -3v4M-10 9q5 -6 10 -3t10 1'
    };
    const smile=worried[fault]||look+'M-8 5Q0 '+(success?23:rise>.55?18:11)+' 8 5';
    return {outline,base,edge,crust,bottom,cuts,face,smile};
  }
  function dough(i,rise,tint,{success=false,gradual=false,fault=''}={}){
    const {outline,base,edge,crust,bottom,cuts,face,smile}=shape(i,rise,tint,success,gradual,fault);
    const glint=success?'<g fill="#ffef80"><use href="#rg-shine" x="30" y="34"/><use href="#rg-shine" x="150" y="23"/></g>':
      fault==='dry'?'<path d="M143 43q-16 21 0 22q16 -1 0 -22" fill="#8feaff" stroke="#285362" stroke-width="2"/>':'';
    return '<svg viewBox="0 0 184 127" aria-hidden="true"><ellipse cx="92" cy="116" rx="74" ry="7" fill="#673007" opacity=".23"/>'+
      '<path class="bs-crust" d="'+outline+'" fill="'+base+'" stroke="'+edge+'" stroke-width=".9" stroke-opacity=".65"/>'+
      '<path class="bs-highlight" d="'+outline+'" fill="url(#rg-zeltains)" opacity="'+crust+'"/>'+
      '<path class="bs-round" d="'+outline+'" fill="url(#bs-round)"/>'+
      '<path class="bs-dusting" d="'+outline+'" fill="url(#bs-dusting)"/>'+
      '<g class="bs-spots" fill="#a84314" opacity="'+crust+'"><circle cx="42" cy="80" r="2"/><circle cx="51" cy="66" r="1.5"/><circle cx="140" cy="71" r="1.8"/><circle cx="134" cy="93" r="1.6"/></g>'+
      '<path class="bs-bottom" d="'+bottom+'" fill="'+edge+'" opacity=".35"/>'+
      '<g class="bs-cuts" transform="'+cuts+'" stroke="'+edge+'" stroke-width=".8" fill="url(#bs-notch)">'+
      '<path d="M-34 20Q-34 6 -22 3Q-22 14 -34 20M-7 17Q-5 3 6 1Q3 13 -7 17M19 19Q20 5 31 4Q29 15 19 19"/></g>'+
      '<g class="bs-face" transform="'+face+'"><g fill="#ed8656" opacity=".74"><ellipse cx="-33" cy="7" rx="8" ry="4"/><ellipse cx="33" cy="7" rx="8" ry="4"/></g>'+
      '<path class="bs-smile" d="'+smile+'" stroke="'+(fault==='dry'&&tint>=1?'#ffde98':'#49231a')+'" stroke-width="4.7" fill="none" stroke-linecap="round"/></g>'+glint+'</svg>';
  }
  // Update the face once on completion. Its outline still comes from the same clock.
  function rollPainter(bun,i){
    let parts,lastRise,expression;
    return (rise,tint,outcome)=>{
      const success=outcome==='gold';
      if(outcome!==expression){
        bun.innerHTML=dough(i,rise,tint,{success,gradual:true,fault:outcome});
        expression=outcome;lastRise=rise;
        parts=['crust','highlight','round','dusting','spots','bottom','cuts','face','smile'].map(name=>bun.querySelector('.bs-'+name));
        return;
      }
      const [surface,shine,rounding,dusting,spots,rim,slashes,features,mouth]=parts;
      const d=shape(i,rise,tint,success,true);
      surface.setAttribute('fill',d.base);surface.setAttribute('stroke',d.edge);
      shine.setAttribute('opacity',d.crust);spots.setAttribute('opacity',d.crust);
      rim.setAttribute('fill',d.edge);slashes.setAttribute('stroke',d.edge);
      if(rise===lastRise)return;
      lastRise=rise;
      surface.setAttribute('d',d.outline);shine.setAttribute('d',d.outline);
      rounding.setAttribute('d',d.outline);dusting.setAttribute('d',d.outline);
      rim.setAttribute('d',d.bottom);slashes.setAttribute('transform',d.cuts);
      features.setAttribute('transform',d.face);mouth.setAttribute('d',d.smile);
    };
  }
  // A swipe clears only its path. A full wipe uses the same recovery clock.
  function glass(canvas,report){
    const c=canvas.getContext('2d');
    const original=document.createElement('canvas');
    let active=null,trails=[],washed=null,time=0,fog=0;
    original.width=canvas.width=1440;original.height=canvas.height=450;
    function paint(){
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
      // Keep one copy of the droplets so refogging cannot move or brighten them.
      original.getContext('2d').drawImage(canvas,0,0);
    }
    function erase(mark,amount){
      c.save();
      c.globalCompositeOperation='destination-out';c.globalAlpha=amount;
      c.lineCap=c.lineJoin='round';c.lineWidth=mark.width;
      c.stroke(mark.path);c.restore();
    }
    function show(t,plan){
      time=t;
      const steam=t>=plan.steam&&t<plan.vent;
      if(!steam)active=null;
      if(active?.mark)active.mark.at=t;
      // Until the first patch begins to fog again, its existing pixels are already correct.
      if(trails.some(mark=>mark!==active?.mark&&t-mark.at>1)){
        restore();
        trails=trails.filter(mark=>{
          const remaining=1-refog(mark.at,t,plan.vent);
          if(remaining>0)erase(mark,remaining);
          return remaining>0;
        });
      }
      const visibility=washed===null?1:refog(washed,t,plan.vent);
      fog=mistAt(plan,t)*visibility;
      canvas.style.opacity=String(fog);
      canvas.style.pointerEvents=steam&&fog>.04?'auto':'none';
    }
    function wipe(e){
      const box=canvas.getBoundingClientRect();
      const x=(e.clientX-box.left)*canvas.width/box.width;
      const y=(e.clientY-box.top)*canvas.height/box.height;
      if(!active.mark){
        const path=new Path2D();
        path.moveTo(x,y);
        active.mark={path,width:box.width<450?194:134};
        trails.push(active.mark);
      }
      // Paint only the new segment. Replaying a long gesture on every move is quadratic.
      const mark=active.mark,segment=new Path2D();
      segment.moveTo(active.x??x,active.y??y);segment.lineTo(x+.01,y);
      active.x=x;active.y=y;
      mark.at=time;mark.path.lineTo(x+.01,y);
      erase({path:segment,width:mark.width},1);
    }
    // The pane handles the entire gesture, even if the pointer crosses the clock.
    canvas.ondragstart=canvas.onselectstart=e=>e.preventDefault();
    canvas.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||!fog)return;
      if(e.cancelable)e.preventDefault();
      active={id:e.pointerId};canvas.setPointerCapture(active.id);wipe(e);report();
    };
    canvas.onpointermove=e=>{if(active?.id===e.pointerId)wipe(e);};
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
      if(active?.id!==e.pointerId)return;
      // Use the last coordinate if a quick swipe coalesced the final move.
      if(e.type==='pointerup'&&active.mark)wipe(e);
      active=null;
    };
    function restore(){
      c.save();c.globalCompositeOperation='copy';c.drawImage(original,0,0);c.restore();
    }
    function reset(){
      active=null;trails=[];washed=null;fog=0;
      restore();canvas.style.opacity='0';canvas.style.pointerEvents='none';
    }
    function clean(){reset();washed=time;report();}
    paint();reset();return {resumeWipe(at){washed=at},show,reset,clean};
  }
  const lockIcon='<svg class="bs-lock" viewBox="0 0 24 24" aria-hidden="true">'+
    '<path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" stroke-width="2.6"/>'+
    '<rect x="4" y="10" width="16" height="12" rx="3" fill="currentColor"/>'+
    '<path d="M12 14v4" stroke="#ffe199" stroke-linecap="round" stroke-width="2.5"/></svg>';
  function timeline(end=limit){
    return '<div class="bs-axis"><div class="bs-track">'+
      '<div class="bs-wet"></div><div class="bs-dry"></div><div class="bs-needle"></div>'+
      ['steam','vent'].map((key,i)=>'<button type="button" class="bs-pin" data-pin="'+key+'" role="slider" aria-label="'+
        (i?'Lūkas atvēršanas minūte':'Tvaika padeves minūte')+'">'+icon(i?hatch:droplet)+lockIcon+'</button>').join('')+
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
  // One monotonic clock for both ovens. A delayed tick skips missed frames.
  function ovenClock(still,tick){
    const minuteMs=secondsPerMinute*1000;
    let timer,origin;
    function stop(){
      clearTimeout(timer);
      timer=undefined;
    }
    const now=()=>(performance.now()-origin)/minuteMs;
    function schedule(){
      const period=still()?minuteMs:50;
      timer=setTimeout(()=>{
        timer=undefined;
        if(tick())schedule();
      },Math.ceil(period-(performance.now()-origin)%period));
    }
    function start(elapsed){
      stop();
      origin=performance.now()-elapsed*minuteMs;
      schedule();
    }
    return {start,stop,now};
  }
  function bindTimeline(root,s,change,read=()=>s){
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
      if(locked(read(),pin.dataset.pin))return;
      drag={id:e.pointerId,key:pin.dataset.pin};
      pin.focus({preventScroll:true});track.setPointerCapture(e.pointerId);
      if(!e.target.closest('[data-pin]'))change(drag.key,t);
    };
    track.onpointermove=e=>{if(e.pointerId===drag?.id)change(drag.key,at(e));};
    track.onpointerup=track.onpointercancel=track.onlostpointercapture=e=>{
      if(e.pointerId===drag?.id&&(e.type!=='lostpointercapture'||e.target===track))drag=null;
    };
    for(const pin of pins)pin.onkeydown=e=>{
      const key=pin.dataset.pin,value=s[key];
      const n={ArrowLeft:value-1,ArrowRight:value+1,ArrowDown:value-1,ArrowUp:value+1,Home:0,End:end}[e.key];
      if(typeof n==='number'){e.preventDefault();change(key,n);}
    };
    return function paintMarkers(){
      // In the three-bake journal the clock is separate from the scored plan.
      const s=read();
      // A held pointer must not carry a drag past the event or into the next plan.
      if(drag&&(locked(s,drag.key)||s.mode==='done'))drag=null;
      for(const pin of pins){
        const key=pin.dataset.pin,[min,max]=bounds(s,key);
        pin.style.left=(s[key]*unit)+'%';
        pin.setAttribute('aria-valuemin',min);
        pin.setAttribute('aria-valuemax',max);
        pin.setAttribute('aria-valuenow',s[key]);
        const fixed=locked(s,key);
        pin.setAttribute('aria-disabled',String(fixed));
        pin.setAttribute('aria-valuetext',s[key]+' min'+(fixed?' · laiks fiksēts':''));
        if(s.mode)pin.title=fixed?(key==='vent'?'Lūka jau atvērta':'Tvaiks jau padots'):'Velc, lai mainītu laiku';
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
  // A second tap can land on a different control after the oven switches views.
  // Consume the repeat at the same spot, without blocking keys or a deliberate new target.
  function guardRepeat(e){
    if(!e.detail)return;
    const {clientX:x,clientY:y}=e;
    const near=ev=>Math.hypot(ev.clientX-x,ev.clientY-y)<=48;
    let blocked=false,timer=setTimeout(clear,500);
    function clear(){
      clearTimeout(timer);
      document.removeEventListener('pointerdown',down,true);
      document.removeEventListener('click',click,true);
    }
    function down(ev){
      if(!near(ev)){clear();return;}
      // A touch click may be delayed and snapped to a different button.
      blocked=true;
      clearTimeout(timer);
      timer=setTimeout(clear,500);
      ev.preventDefault();ev.stopImmediatePropagation();
    }
    function click(ev){
      if(!ev.detail)return;
      clear();
      if(blocked||near(ev)){ev.preventDefault();ev.stopImmediatePropagation();}
    }
    document.addEventListener('pointerdown',down,true);
    document.addEventListener('click',click,true);
  }
  function mount(panel,s,{heading,btn,names,still,say,usedHelp,save}){
    panel.innerHTML=heading('Tvaika pūķis','<b>'+s.name+' · 20 min.</b> '+s.clue)+
      '<div class="bs" data-motion="'+(!still())+'">'+
      ovenView(names)+
      '<div class="bs-tools"><button type="button" class="bf-primary" data-five="steamRun"></button>'+
      '<button type="button" data-five="steamSolve" hidden>Parādīt risinājumu</button>'+
      '<button type="button" data-five="steamEnd" hidden>Līdz beigām</button>'+
      '<button type="button" data-five="steamWipe" hidden>Noslaucīt stiklu</button>'+
      '<span>Velc atzīmes vai spied − un +.</span>'+btn('showLevers','Tālāk · Sviras →',true)+'</div>'+
      '<div class="bs-solution" hidden></div>'+
      timeline()+
      '<div class="bs-response"><div><b>Pūķēns</b> <span></span></div></div>'+
      '<div class="bs-footer"><details><summary>Špikeris · Cik ilgi?</summary><p class="bs-math"></p>'+
      '<p>Laiku tvaikā iegūst, no lūkas atvēršanas minūtes atņemot tvaika padeves minūti. Atlikušo laiku līdz 20. minūtei cep ar atvērtu lūku.</p>'+
      '<p>Mitra virsma ilgāk paliek elastīga, un mīkla var izplesties. Cepšanas beigās mitrumu izlaiž, lai garoziņa kļūtu kraukšķīga. Noslaukot stiklu, uz brīdi ieraudzīsi plāti. Kamēr krāsnī ir tvaiks, stikls atkal aizsvīst. Atverot lūku, stikls pamazām kļūst dzidrs.</p>'+
      '<p>Kamēr atzīmei nav slēdzenes, vari to pārbīdīt uz kādu nākamo minūti. Starp atzīmēm jābūt vismaz 4 minūtēm. Laiki ir izdomāti mācību uzdevumam. Īstā ceptuvē tie atkarīgi no mīklas un krāsns.</p></details>'+
      btn('steamBack','← Vēja burvestība')+'</div></div>';
    const root=panel.querySelector('.bs'),one=q=>root.querySelector(q),all=q=>[...root.querySelectorAll(q)];
    const run=one('[data-five=steamRun]'),end=one('[data-five=steamEnd]'),wipe=one('[data-five=steamWipe]');
    const solve=one('[data-five=steamSolve]'),explanation=one('.bs-solution');
    // Use the same known time as the order, then derive the missing time.
    const {begin,end:finish}=s;
    const calculation=begin===0?'Tvaiks 0. minūtē. Lūka 20 − '+(limit-finish)+' = '+finish+'. minūtē.':
      begin===2?'Tvaiks '+begin+'. minūtē. Lūka '+begin+' + '+(finish-begin)+' = '+finish+'. minūtē.':
      'Lūka '+finish+'. minūtē. Tvaiks '+finish+' − '+(finish-begin)+' = '+begin+'. minūtē.';
    const painters=all('.bs-roll').map(rollPainter);
    const oven=one('.bs-window'),status=one('.bs-response span');
    let lastPaint=-1,lastMinute=-1,previous='',wiped=s.wipeAt!=null;
    const clock=ovenClock(still,tick);
    if(s.mode==='done')s.time=limit;
    const pane=glass(one('.bs-glass'),()=>{
      wiped=true;
      status.textContent='Stikls atkal aizsvīdīs. Vari to noslaucīt vēlreiz! Lūka atvērsies '+s.vent+'. minūtē.';
    });
    if(wiped)pane.resumeWipe(s.wipeAt);
    function updatePlan(){
      const r=evaluate(s);
      one('.bs-math').textContent='Tavs plāns tvaikā paredz '+s.vent+' − '+s.steam+' = '+r.wet+
        ' min. Ar atvērtu lūku paliek 20 − '+s.vent+' = '+r.dry+' min.';
    }
    function draw(force=false){
      const phase=stage(s),result=evaluate(s),info=sample(s),done=phase==='done',ready=phase==='ready';
      const changed=phase!==previous;
      const minute=Math.floor(s.time);
      if(force||changed||minute!==lastMinute){
        lastMinute=minute;paintMarkers();save();
      }
      if(force||changed){
        previous=phase;
        root.dataset.phase=phase;root.dataset.mode=s.mode;root.dataset.won=won(s);
        root.dispatchEvent(new CustomEvent('breadprogress',{bubbles:true}));
        run.textContent={ready:'Sākt cepšanu',running:'Pauze',paused:'Turpināt',done:'Cept vēlreiz'}[s.mode];
        // A successful plan has just one primary action: continue to the levers.
        run.classList.toggle('bf-primary',!won(s));
        solve.hidden=!done||result.matched||s.failures<2;
        explanation.hidden=!ready||!s.solution;
        one('.bs-response').hidden=!explanation.hidden;
        explanation.textContent=explanation.hidden?'':calculation+' Atzīmes jau iestatītas. Spied «Sākt cepšanu».';
        end.hidden=ready||done;
        wipe.hidden=phase!=='wet';
        one('.bs-tools span').hidden=won(s)||(!ready&&!done);
        one('[data-five=showLevers]').hidden=!won(s);
        one('.bs-display span').textContent={ready:'Gatavs pūst!',warm:'Silst',wet:'Tvaiks',dry:'Lūka vaļā',done:result.matched?'Izdevās!':'Gatavs'}[phase];
        const text={ready:'Iestati tvaika un lūkas laiku. Tad spied «Sākt cepšanu».',
          warm:'Vēl silstam. Pūtīšu tvaiku '+s.steam+'. minūtē.',
          wet:wiped?'Kamēr krāsnī ir tvaiks, stikls atkal aizsvīst. Noslauki to vēlreiz!':'Stikls aizsvīst! Pārvelc tam ar pirkstu vai peli, lai redzētu rausīšus.',
          dry:'Lūka atvērās '+s.vent+'. minūtē. Stikls kļūst dzidrs, un garoziņa turpina apbrūnēt.',
          done:result.message+' Tvaikā '+result.wet+' min, ar atvērtu lūku '+result.dry+' min.'}[phase];
        status.textContent=text;
        if(!ready)say((s.mode==='paused'?'Pauze. ':'')+text);
      }
      const mark=still()?minute:Math.floor(s.time*16);
      if(force||changed||mark!==lastPaint){
        lastPaint=mark;
        const t=still()?Math.floor(s.time):s.time;
        one('.bs-needle').style.left=(t*5)+'%';
        const display=one('.bs-display strong'),label=minute+' / 20 min';
        if(display.textContent!==label)display.textContent=label;
        pane.show(t,s);
        oven.dataset.rise=Math.round(info.rise*100);
        const outcome=!done?'baking':result.matched?'gold':s.steam!==s.begin?'steam':s.vent>s.end?'soft':'dry';
        oven.dataset.outcome=outcome;
        painters.forEach(paint=>paint(info.rise,info.tint,outcome));
      }
    }
    // Both ways of finishing count once. Rendering, pausing and restoring never count.
    function complete(){
      if(!active(s))return;
      clock.stop();s.time=limit;s.mode='done';
      if(!evaluate(s).matched)s.failures++;
    }
    function readClock(){
      s.time=clamp(clock.now(),s.time,limit);
      if(s.time>=limit)complete();
    }
    function tick(){
      if(!root.isConnected||s.mode!=='running')return false;
      readClock();draw();
      return s.mode==='running';
    }
    function startOver(){
      clock.stop();s.time=0;s.mode='ready';wiped=false;delete s.wipeAt;
      pane.reset();lastPaint=-1;
    }
    function pause(){
      if(s.mode!=='running')return;
      clock.stop();readClock();
      if(s.mode==='running')s.mode='paused';
      draw(true);
    }
    solve.onclick=()=>{
      if(solve.hidden)return;
      usedHelp();startOver();
      s.steam=s.begin;s.vent=s.end;s.solution=true;
      updatePlan();draw(true);
      run.focus({preventScroll:true});say(explanation.textContent);
    };
    run.onclick=e=>{
      if(s.mode==='running'){pause();return;}
      if(s.mode!=='paused')guardRepeat(e);
      if(s.mode==='done')startOver();
      s.solution=false;s.mode='running';clock.start(s.time);
      draw(true);
    };
    end.onclick=()=>{
      complete();draw(true);
      (won(s)?one('[data-five=showLevers]'):run).focus({preventScroll:true});
    };
    wipe.onclick=()=>{pane.clean();s.wipeAt=s.time;save();};
    function change(key,n){
      // Check the deadline before accepting input, even between two rendered frames.
      if(s.mode==='running'){
        readClock();
        if(s.mode==='done'||Math.floor(s.time)!==lastMinute)draw();
        if(s.mode==='done')return;
      }
      const value=clamp(Math.round(n),...bounds(s,key));
      if(s[key]===value)return;
      if(s.mode==='done')startOver();
      s.solution=false;s[key]=value;updatePlan();
      if(active(s)){
        paintMarkers();save();
        const text=(key==='vent'?'Lūka atvērsies ':'Tvaiks sāksies ')+value+'. minūtē. Tvaikā '+(s.vent-s.steam)+' min, ar atvērtu lūku '+(limit-s.vent)+' min.';
        status.textContent=text;say(text);
        return;
      }
      draw(true);
      say('Tvaiks '+s.steam+' min. Lūka '+s.vent+' min. Spied «Sākt cepšanu».');
    }
    const paintMarkers=bindTimeline(root,s,change);
    function visibility(){if(document.hidden)pause();}
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pagehide',pause);
    updatePlan();draw(true);
    return ()=>{
      clock.stop();
      if(s.mode==='running')s.mode='paused';
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('pagehide',pause);
    };
  }
  return {create,restore,evaluate,won,sample,stage,bounds,mount,ovenView,timeline,bindTimeline,ovenClock,guardRepeat,glass,dough};
})();

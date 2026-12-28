// Local level 3 experiment. The workshop owns the round and its original answers.
// Changing the regulator only shifts the displayed temperatures in this view.
const breadMoods=(()=>{
  const template=document.getElementById('bread-moods-template');
  const fresh=(previous,advance=false)=>({mode:previous?.mode??0,t:previous?.t??220,
    trio:previous?.trio,rudisFive:previous?.rudisFive,
    mystery:previous?.mystery??breadSeason.fresh(),
    bestFive:previous?.bestFive||previous?.five?.best||0,
    five:previous?breadFive.fresh(previous.five, advance && previous.mode===1):breadFive.resume()});
  const names=['Pipars','Poga','Magone','Ūsa','Rūdis'];
  const view=()=>template.innerHTML;
  const tabs=state=>'<div class="b-mood-tabs" role="group" aria-label="Izvēlies spēles skatu">'+
    ['Kur palika piektais?','Pieci reizē','Plāts un grafiks','Trīs cepieni'].map((title,i)=>
      breadViews.button(title,'data-mood="'+i+'"',state.mode===i)).join('')+'</div>';
  const states=[
    ['≤213','Pavisam saplacis','Vai kāds pasūtīja pankūku?'],
    ['214–215','Nosalis','Vai man pienākas vilnas zeķes?'],
    ['216–217','Mazliet par vēsu','Vēl drusciņ siltuma, lūdzu.'],
    ['218–219','Gaiši zeltains','Jau smaidu! Man patīk gaiša garoziņa.'],
    ['220','Tieši mērķī','Nevienu grādu klāt. Nevienu nost!'],
    ['221–222','Zeltaini brūns','Brūnāks degungals man piestāv!'],
    ['223–224','Mazliet par siltu','Varam te mazliet izvēdināt?'],
    ['225–226','Nosvīdis','Kurš ieslēdza pirti?'],
    ['≥227','Apdeguši gali','Man kūp ausis! Paga… man taču nav ausu!']
  ];
  // Use three degrees of discomfort on either side of the inclusive target band.
  const level=t=>4+Math.sign(t-220)*Math.min(4,Math.ceil(Math.abs(t-220)/2));
  const zone=t=>t<218?'cold':t>222?'hot':'in';
  const sign=d=>d>0?'+'+d:d<0?'−'+(-d):'0';
  const svg=art=>'<svg viewBox="0 0 184 127" aria-hidden="true">'+art+'</svg>';
  // The expressions and silhouette vary independently of the crust colour.
  const cuts='<use href="#rg-cut" x="75" y="34"/><use href="#rg-cut" x="98" y="31"/><use href="#rg-cut" x="120" y="35"/>';
  function face(k){
    if(k===0)return svg('<use href="#rg-cold"/>');
    if(k===8)return svg('<use href="#rg-hot"/>'+cuts);
    if(k===4)return svg('<use href="#rg-happy"/>'+cuts+'<g fill="#e69f25"><use href="#rg-shine" transform="translate(40 20) scale(.5)"/><use href="#rg-shine" transform="translate(145 19) scale(.75)"/></g>');
    const fill=['','#f4e3ba','#f7d58d','#ffc867','','#e99030','#dd7b30','#bd5422'][k];
    const edge=['','#ad8857','#a67234','#a15d1d','','#954617','#873810','#712b14'][k];
    const y=[0,48,37,29,24,24,26,27][k];
    const wide=k===1?10:k===2?5:0;
    const yFace=Math.round((y-24)*.55);
    const shadow='<ellipse cx="92" cy="115" rx="68" ry="6" fill="#723719" opacity=".16"/>';
    const body='<path d="M'+(23-wide)+' 91Q'+(23-wide)+' '+y+' 92 '+y+'Q'+(161+wide)+' '+y+' '+(161+wide)+' 91Q'+(162+wide)+' 116 122 116Q92 119 57 116Q'+(22-wide)+' 115 '+(23-wide)+' 91Z" stroke="'+edge+'" fill="'+fill+'" stroke-width="2.8"/>';
    const details='<path d="M30 93Q60 117 155 94Q149 118 92 114Q37 116 30 93" fill="'+edge+'" opacity=".22"/>'+
      '<path d="M41 '+(y+28)+'Q49 '+(y+15)+' 59 '+(y+13)+'" stroke="#fff9db" stroke-width="5.2" stroke-linecap="round" fill="none" opacity=".55"/>'+
      '<g fill="'+edge+'" opacity=".7"><circle cx="40" cy="85" r="1.7"/><circle cx="48" cy="77" r="1.4"/><circle cx="146" cy="84" r="1.5"/><circle cx="143" cy="92" r="2"/></g>'+
      '<g transform="translate(0 '+(y-24)+')" opacity="'+(k<3?.56:1)+'">'+cuts+'</g>';
    const dots='<g fill="#46271e"><ellipse cx="64" cy="74" rx="5.6" ry="7.4"/><ellipse cx="120" cy="74" rx="5.6" ry="7.4"/></g><g fill="#fffdf3"><circle cx="65" cy="72" r="1.9"/><circle cx="121" cy="72" r="1.9"/></g>';
    const eyes=k===5?'<path d="M53 75Q64 64 73 75" stroke="#45251e" stroke-width="5.5" stroke-linecap="round" fill="none"/><ellipse cx="119" cy="74" rx="5.6" ry="7.4" fill="#45251e"/><circle cx="120" cy="72" r="2" fill="#fffef0"/>':
      k===7?'<path d="M53 68L71 76L53 79M131 68L113 76L131 79" fill="none" stroke="#432014" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/>':dots;
    const mouths=['','M81 91Q92 79 103 91','M83 89Q92 86 101 89','M79 85Q92 97 105 85','','M77 84Q92 102 107 84','M83 89Q88 83 92 87T102 86','M78 94Q91 74 105 94Q93 100 78 94'];
    const mouth='<path d="'+mouths[k]+'" fill="'+(k===7?'#70231c':'none')+'" stroke="#51271a" stroke-width="4.3" stroke-linecap="round" stroke-linejoin="round"/>';
    const brows=k===1||k===7?'M52 62Q61 63 68 56M116 56Q123 63 132 62':k===2?'M54 62L67 59M118 59L131 62':k===6?'M55 63L68 62M115 58L128 61':'';
    const blush='<g fill="'+(k===1?'#8ebedb':k>=6?'#f33822':'#f46b4f')+'" opacity=".6"><ellipse cx="53" cy="86" rx="'+(k>=6?12:9)+'" ry="5"/><ellipse cx="131" cy="86" rx="'+(k>=6?12:9)+'" ry="5"/></g>';
    const feature='<g transform="translate(0 '+yFace+')">'+blush+eyes+mouth+(brows?'<path d="'+brows+'" stroke="#703d26" stroke-width="3.6" stroke-linecap="round" fill="none"/>':'')+'</g>';
    const shiver='<path d="M29 40L20 46L25 52L16 57M155 40L164 46L159 52L168 57" fill="none" stroke="#3181b3" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>';
    const sweat='<path d="M145 34Q146 44 151 53C157 68 133 69 137 53Z" fill="#9adcf9" stroke="#316282" stroke-width="2"/><path d="M144 46L141 55" stroke="white" stroke-width="2" stroke-linecap="round"/>';
    return svg(shadow+body+details+feature+(k===1?shiver:k===7?sweat:''));
  }
  const drawings=states.map((_,k)=>face(k));
  const caseFace=k=>svg('<use href="#b-case-loaf-'+k+'"/>');
  const painted=states.map((_,k)=>caseFace(k));

  // Extract the three plans from the current round, including mirrors and flat maps.
  function temperatures(result,plan){
    return plan===0?result.A.forms.map(f=>f.halves[0].mean):
      (plan===1?result.A:result.B).forms.map(f=>f.mean);
  }
  function message(s){
    if(s.moods.mode===3)return 'Trīs cepieni. Izvēlies pasūtījumu un iestati krāsni.';
    if(!s.moods.mode&&!s.moods.thermometer)return 'Kur palika piektais? Atrodi pazudušo rausīti.';
    if(!s.moods.mode)return 'Rausīšu termometrs. Izvēlies noskaņu vai maini temperatūru pa vienam grādam.';
    return breadFive.message(s.moods.rudisFive||s.moods.five);
  }
  // Each mount only listens on its own panel. Leaving the level releases all handlers.
  function mount(host,s,onHelp){
    const root=host.querySelector('#gradi-rausi');
    // Keep one square per expression, including room for the stars at 220 °C.
    const pictures=document.getElementById('bread-case-pictures').content;
    root.querySelector('.b-defs').append(pictures.querySelector('defs').cloneNode(true));
    if(s.moods.mode===3)return breadTrio.mount(root,s,{names,pic:t=>painted[level(t)],quote:t=>states[level(t)][2],
      brief:t=>['Ai, ai!','Brr!','Sildi!','Jau labi!','Tieši tā!','Patīk!','Vēju!','Pirts!','Kūpu!'][level(t)]});
    if(s.moods.mode===1)return breadFive.mount(root,s,onHelp,{names,drawings:painted,level,zone});
    if(!s.moods.thermometer)return breadSeason.mount(root,s.moods,onHelp,{names,states,level,face:caseFace,svg});
    root.insertAdjacentHTML('afterbegin','<button type="button" data-case="back">← Atpakaļ pie lietas</button>');
    const one=selector=>root.querySelector(selector);
    const each=(selector,fn)=>root.querySelectorAll(selector).forEach(fn);
    const slider=one('#rg-knob'), state=s.moods;
    const soundless=()=>!s.options.animate || document.documentElement.dataset.motion!=='on' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches;
    one('.rg-gallery').innerHTML=states.map(([range,caption],k)=>
      '<button type="button" data-k="'+k+'" aria-label="'+range+' °C. '+caption+'">'+caseFace(k)+'<span>'+range+'°</span></button>').join('');
    const tap=(el)=>{
      if(soundless() || !el.animate)return;
      el.animate([{transform:'scale(.95)'},{transform:'translateY(-4px) scale(1.02)'},{transform:'none'}],{duration:245,easing:'ease-out'});
    };
    function alone(){
      const t=state.t, k=level(t), elt=one('#rg-big');
      if(elt.dataset.face!==String(k)){
        elt.innerHTML=caseFace(k);
        if(elt.dataset.face!==undefined)tap(elt);
        elt.dataset.face=k;
      }
      one('.rg-stage').dataset.region=zone(t);
      one('#rg-title').textContent=t+' °C · '+states[k][1];
      one('#rg-quote').textContent='«'+states[k][2]+'»';
      const distance=Math.abs(t-220);
      const outside=t<218?(218-t)+' °C zem apakšējās robežas.':t>222?(t-222)+' °C virs augšējās robežas.':'Iekļaujas joslā 218–222 °C.';
      one('#rg-facts').innerHTML='<span>Novirze no 220 °C ir <b>'+distance+' °C</b>.</span><span>'+outside+'</span>';
      each('[data-k]',btn=>btn.setAttribute('aria-pressed',String(Number(btn.dataset.k)===k)));
    }
    function render(){
      const play=false;
      const reading=state.t;
      const min=play?-4:212,max=play?4:228;
      one('#rg-alone').hidden=play;
      one('#rg-together').hidden=!play;
      one('#rg-puzzle').hidden=!play;
      one('#rg-control-title').textContent=play?'Izmaiņa visiem pieciem':'Vidējā temperatūra';
      one('#rg-reading').textContent=(play?sign(reading):reading)+' °C';
      one('.rg-track').dataset.shift=String(play);
      if(+slider.min!==min)slider.min=min;
      if(+slider.max!==max)slider.max=max;
      if(slider.valueAsNumber!==reading)slider.value=reading;
      slider.setAttribute('aria-valuetext',one('#rg-reading').textContent);
      each('[data-step]',b=>b.disabled=Number(b.dataset.step)<0?reading===min:reading===max);
      one('.rg-ticks').innerHTML=(play?['−4','−2','0','+2','+4']:[212,216,220,224,228]).map(n=>'<span>'+n+'</span>').join('');
      one('#rg-caption').textContent=        'No 218 līdz 222 °C visi smaida. Sejiņas ir spēles nosacījums. Pēc vidējās temperatūras vien maizes gatavību noteikt nevar.';
      alone();
    }
    const announce=()=>{
      one('#rg-live').textContent=        one('#rg-title').textContent+' '+one('#rg-quote').textContent+' '+one('#rg-facts').innerText;
    };
    root.addEventListener('click',e=>{
      const btn=e.target.closest('button');
      if(!btn)return;
      const {step,k}=btn.dataset;
      if(k!==undefined)state.t=212+2*Number(k);
      if(step!==undefined){
        const v='t';
        state[v]=Math.min(+slider.max,Math.max(+slider.min,state[v]+Number(step)));
      }
      render();

      announce();
    });
    slider.addEventListener('input',()=>{
      state.t=slider.valueAsNumber;
      render();
    });
    slider.addEventListener('change',announce);
    render();
  }
  // The guided tray displays one finished bun, using the same artwork and scale.
  function badge(mean){
    const defs=template.content.querySelector('.b-defs').cloneNode(true);
    defs.append(document.getElementById('bread-case-pictures').content.querySelector('defs').cloneNode(true));
    return defs.outerHTML+caseFace(level(mean));
  }
  return {fresh,view,tabs,mount,message,level,zone,temperatures,badge,names,states,icon:t=>(document.getElementById('b-case-loaf-0')?painted:drawings)[level(t)]};
})();

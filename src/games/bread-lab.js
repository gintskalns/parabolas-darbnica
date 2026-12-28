// A lab experiment is a disposable copy. Only "Pārnest uz krāsni" commits a plan.
// Curves and bakes always use the same classroom model.
const breadLab=(()=>{
  const {settings,valid,evaluate}=breadBatches;
  const fmt=n=>String(n).replace('.',',').replace('-','−');
  const sign=n=>(n>0?'+':'')+fmt(n);
  const band=n=>fmt(n-1)+'–'+fmt(n+1);
  const span=r=>Math.max(...r.temps)-Math.min(...r.temps);
  const same=(a,b)=>['shift','speed','steam','vent'].every(k=>a[k]===b[k])&&(a.B??20)===(b.B??20);
  const topics=[
    ['Ventilators','speed','shift'],['Siltums','shift','speed'],
    ['Tvaiks','steam','vent'],['Lūka un garoziņa','vent','speed']
  ];
  const labels={speed:'Ventilators',shift:'Siltums',steam:'Tvaika sākums',vent:'Lūkas atvēršana'};
  const values=(k,v)=>k==='speed'?v*25+' %':k==='shift'?sign(v)+' °C':v===0?'Uzreiz':'Pēc '+v+' min';
  const limits=(p,k)=>({speed:[0,3],shift:[-4,4],steam:[0,p.vent-4],vent:[p.steam+4,p.B??20],B:[16,24]})[k];
  const colors=['#aa3a15','#1168ae','#77449c','#0c7461','#945906'];
  const guesses=[
    ['Cik rausīšu smaidīs?', ['0','1','2','3','4','5']],
    ['Kā rausīši uzbriedīs?', ['Par maz','Pilnībā']],
    ['Kāda būs garoziņa?', ['Mīksta','Tieši laikā','Par sausu']]
  ];
  // Store only a numeric choice and its original settings. Recompute the outcome.
  function readGuess(g){
    if(!g||!Number.isInteger(g.kind)||!Number.isInteger(g.answer)||!guesses[g.kind]?.[1][g.answer]||!valid(g.plan))return null;
    return {kind:g.kind,answer:g.answer,plan:settings(g.plan)};
  }
  function guessText(g,choice=g.answer){
    const val=guesses[g.kind][1][choice];
    return g.kind===0?'Smaidīs '+val+' no 5':(g.kind===1?'Uzbriešana · ':'Garoziņa · ')+val.toLowerCase();
  }
  function actual(g,order,r){
    return g.kind===0?r.smiles:g.kind===1?Number(r.rise===(order.timed?20:25)):r.dry<order.dry-1?0:r.dry>order.dry+1?2:1;
  }
  function feedback(g,order,p,r){
    if(!g)return '';
    const n=actual(g,order,r),matched=same(p,g.plan);
    const result=g.kind===0?'smaida '+n+' no 5':guessText(g,n).toLowerCase();
    return `<div class="bl-match"><b>${!matched?'Iestatījumi mainījās.':n===g.answer?'Tu paredzēji precīzi!':'Salīdzini ar prognozi.'}</b>
      Mans minējums — ${guessText(g).toLowerCase()}. Rezultāts — ${result}.${matched?'':' Minējums attiecās uz citu plānu.'}</div>`;
  }
  // Prefer a roll outside the band, with the largest deviation from 220.
  function lead(r){
    const distance=r.temps.map(t=>Math.abs(t-220));
    return distance.indexOf(Math.max(...distance));
  }
  function topic(r){
    return span(r)>4?0:r.smiles<5?1:r.rise<(r.B?20:25)?2:r.crust<(r.B?20:25)?3:0;
  }
  function ask(r,i,k,order,names,baked=false){
    const t=r.temps[i],other=t>=r.mean?Math.min(...r.temps):Math.max(...r.temps);
    if(k===0)return t===r.mean?`Pie manis ir tieši vidējā temperatūra, ${fmt(t)} °C. Vai vējš to mainīs?`:
      `Es rādu ${fmt(t)} °C, bet ${names[r.temps.indexOf(other)]} rāda ${fmt(other)} °C. Kā vējš mainīs šo starpību?`;
    if(k===1)return `Pie manis ir ${fmt(t)} °C. Ja mainīsi siltumu par 1 °C, kas notiks ar pārējiem?`;
    if(k===2)return `Tvaikā ${baked?'pavadīju':'pavadīšu'} ${r.wet} min. Kā izvēlēties sākumu un lūkas atvēršanu, lai sanāktu ${band(order.wet)} min?`;
    return `Mana garoziņa ${r.dry<order.dry-1?'ir mīksta':r.dry>order.dry+1?'ir pārāk sausa':'izdevās'}. Kas mainīsies, ja lūku atvērsi ${r.dry>order.dry?'vēlāk':'agrāk'}?`;
  }
  function invite(order,r,names,pic){
    const i=lead(r);
    return `<div class="bl-letter"><div>${pic(r.temps[i])}</div><div><b>${names[i]} jautā</b><br>«${ask(r,i,topic(r),order,names,true)}»</div><button type="button" data-bt="investigate">Izmēģināt →</button></div>`;
  }
  function comparison(order,bakes){
    const rows=bakes.map(p=>evaluate(order,p));
    const data=[
      ['Siltums',i=>sign(bakes[i].shift)+'°'],['Vējš',i=>bakes[i].speed*25+' %'],
      ['Vēsākais',i=>fmt(Math.min(...rows[i].temps))+'°'],['Karstākais',i=>fmt(Math.max(...rows[i].temps))+'°'],
      ['Starpība',i=>fmt(span(rows[i]))+'°'],['Smaida',i=>rows[i].smiles+'/5'],
      ['Tvaika sākums',i=>bakes[i].steam+' min'],['Lūka vaļā no',i=>bakes[i].vent+' min'],
      ...(order.timed?[['Cepšanas laiks',i=>rows[i].B+' min'],['Izcepšana Q',i=>rows[i].Q]]:[]),
      ['Tvaikā',i=>rows[i].wet+' min'],['Apžūšana',i=>fmt(rows[i].dry)],['Punkti',i=>rows[i].total]
    ];
    const top=Math.max(...rows.map(r=>r.total));
    return `<section class="bl-compare"><h4>Mani trīs cepieni</h4>
      <table><thead><tr><th scope="col">Cepiens</th>${rows.map((r,i)=>`<th scope="col">${i+1}.${r.total===top?' ★':''}</th>`).join('')}</tr></thead>
      <tbody>${data.map(([label,fn])=>`<tr><th scope="row">${label}</th>${rows.map((_,i)=>`<td>${fn(i)}</td>`).join('')}</tr>`).join('')}</tbody></table>
      <p>Kurā cepienā temperatūras atšķīrās vismazāk?</p>
      <div class="bl-ranks">${rows.map((_,i)=>`<button type="button" data-rank="${i}">${i+1}. cepienā</button>`).join('')}</div>
      <p class="bl-explain" role="status"></p></section>`;
  }
  function reflect(order,bakes,i){
    const a=bakes.map(p=>span(evaluate(order,p))),best=Math.min(...a);
    return a[i]===best?`Pareizi! Mazākā starpība bija ${fmt(best)} °C.${a.filter(v=>v===best).length>1?' Tikpat maza tā bija vēl citā cepienā.':''} Siltuma regulators maina visas temperatūras vienādi, bet vējš tās tuvina.`:
      `Šajā cepienā starpība bija ${fmt(a[i])} °C. Atņem vēsāko temperatūru no karstākās katrā kolonnā un salīdzini.`;
  }
  // A discrete sample per attainable dial setting. A one-point domain is legal.
  function samples(order,p,k){
    const key=topics[k][1],[lo,hi]=limits(p,key);
    const points=Array.from({length:hi-lo+1},(_,j)=>{
      const x=lo+j,r=evaluate(order,{...p,[key]:x});
      return {x,ys:k<2?r.temps:[k===2?r.wet:r.dry]};
    });
    const target=k<2?220:k===2?order.wet:order.dry;
    const min=target-(k<2?2:1),max=target+(k<2?2:1);
    return {key,points,lo,hi,min,max};
  }
  function graph(order,p,k,i,width){
    const {key,points,lo,hi,min,max}=samples(order,p,k);
    const ys=points.flatMap(d=>d.ys),t=k<2;
    const W=Math.max(216,Math.floor(width)),H=W<425?196:212;
    const left=40,end=W-20,top=13,base=H-47;
    const step=[1,2,4,5,8,10].find(d=>(Math.max(max,...ys)-Math.min(min,...ys))/d<=6);
    const bottom=Math.floor(Math.min(min,...ys)/step)*step,upper=Math.ceil(Math.max(max,...ys)/step)*step;
    const X=x=>hi===lo?(left+end)/2:left+(end-left)*(x-lo)/(hi-lo);
    const Y=y=>top+5+(upper-y)*(base-top-10)/(upper-bottom);
    const xLabel=x=>k===0?x*25+' %':k===1?sign(x):x;
    const rows=[];
    for(let n=bottom;n<=upper;n+=step){
      rows.push(`<path d="M${left} ${Y(n)}H${end}" stroke="#c1c8b9" stroke-dasharray="3 3"/>
        <text x="${left-12}" text-anchor="end" y="${Y(n)+4}">${n}</text>`);
    }
    const tickStep=Math.max(1,Math.ceil((hi-lo)*(k===0?44:29)/(end-left)));
    const ticks=points.filter(({x})=>x===hi||((x-lo)%tickStep===0&&hi-x>=tickStep));
    const selected=t?i:0,mark=points[p[key]-lo],unit=k<2?' °C':k===2?' min':'';
    const title=['Ventilators (%)','Siltums s (°C)','Tvaika sākums P (min)','Lūkas atvēršana L (min)'][k];
    // The green band encodes only the requested duration, not the steam start bonus.
    const lateZone=k===2&&hi>2?`<defs><pattern id="bl-late-hatch" width="7" height="7" patternUnits="userSpaceOnUse">
      <path d="M-1 1L1 -1M0 7L7 0M6 8L8 6" stroke="#ad4c09" stroke-opacity=".27" stroke-width="1"/></pattern></defs>
      <rect x="${X(2)}" y="${top}" width="${end-X(2)}" height="${base-top}" fill="url(#bl-late-hatch)"/>
      <path d="M${X(2)} ${top}V${base}" stroke="#aa4509" stroke-width="1.5" stroke-dasharray="3 3"/>`:'';
    const series=mark.ys.map((_,j)=>j).sort((a,b)=>Number(a===selected)-Number(b===selected));
    const line=j=>{
      const strong=j===selected,color=t?colors[j]:'#086d61';
      const path=points.map(({x,ys},idx)=>(idx?'L':'M')+X(x)+' '+Y(ys[j])).join(' ');
      return `<g stroke="${color}" fill="${color}" opacity="${strong?1:.66}">
        <path d="${path}" fill="none" stroke-width="${strong?3:1.75}"/>
        ${points.map(({x,ys})=>`<circle data-series="${j}" ${k===2&&x>2?'fill="#aa4509"':''} cx="${X(x)}" cy="${Y(ys[j])}" r="${x===mark.x?(strong?5.7:3.9):(strong?3:1.8)}"
          stroke="white" stroke-width="${x===mark.x?1.5:.65}"><title>${xLabel(x)} → ${fmt(ys[j])}${unit}${k===2&&x>2?' · sākums par vēlu':''}</title></circle>`).join('')}</g>`;
    };
    return {left,end,lo,hi,W,html:`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}. Izvēlētais punkts ${xLabel(mark.x)}, vērtība ${fmt(mark.ys[selected])}${unit}.${k===2?' Tvaiks jāsāk līdz 2. minūtei.':''}"
        font-size="12" font-weight="570" fill="#334539" font-family="system-ui,sans-serif">
      <rect x="${left}" y="${Y(max)}" width="${end-left}" height="${Y(min)-Y(max)}" fill="#bbebcf"/>
      <path d="M${left} ${Y(max)}H${end} M${left} ${Y(min)}H${end}" stroke="#389674" fill="none"/>
      ${rows.join('')}${lateZone}
      <path d="M${left} ${top}V${base}H${end}" stroke="#4b584b" fill="none"/>
      ${ticks.map(({x})=>`<path d="M${X(x)} ${base}v4" stroke="#52594b"/><text x="${X(x)}" y="${base+18}" text-anchor="middle">${xLabel(x)}</text>`).join('')}
      <text x="${(end+left)/2}" y="${H-5}" text-anchor="middle" font-weight="700">${title}</text>
      <path d="M${X(mark.x)} ${top}V${base}" stroke="#253f36" stroke-width="1.6" stroke-dasharray="4 3"/>
      ${series.map(line).join('')}</svg>`};
  }
  // Keep the units on the dials, axes and substitution in sync.
  function pointEquation(order,p,r,i,k){
    const v=p.speed/4,mu=r.mean-p.shift,delta=order.temps[i]-mu;
    const term=n=>(n<0?' − ':' + ')+fmt(Math.abs(n));
    if(k<2)return 'T = '+fmt(mu)+term(delta)+' × (1 − '+fmt(v)+')'+term(p.shift)+' = '+fmt(r.temps[i])+' °C';
    if(k===2)return 'M = '+p.vent+' − '+p.steam+' = '+r.wet+' min';
    return 'D = ('+(p.B??20)+' − '+p.vent+') × (1 + '+fmt(v)+') = '+fmt(r.dry);
  }
  function chartCue(order,p,r,i,k){
    if(k===2){
      const late=p.steam>2;
      return '<b class="'+(late?'bl-late':'')+'">'+(late?'Sākums par vēlu.':'Sākums der.')+'</b> '+
        (p.vent>6?'Svītrots laukums · tvaiks sākas pēc 2. minūtes.':'Sākums drīkst būt 0., 1. vai 2. minūtē.');
    }
    const v='v = '+p.speed*25+' % = '+fmt(p.speed/4);
    if(k===3)return v+' · laiks pēc lūkas atvēršanas '+((p.B??20)-p.vent)+' min.';
    const sameStart=order.temps.filter(t=>t===order.temps[i]).length;
    return v+' · sākuma vidējā '+fmt(r.mean-p.shift)+' °C.'+
      (sameStart>1?' Šeit sakrīt '+sameStart+' līnijas.':'');
  }
  function steamHint(order,p,r){
    // For full credit, the attainable interval [L−2,L] must meet [wet−1,wet+1].
    if(p.vent<order.wet-1)return 'Pat sākot uzreiz, tvaika laiks ir par īsu. Atver lūku vēlāk.';
    if(p.vent>order.wet+3)return 'Pat sākot 2. minūtē, tvaiks darbojas par ilgu. Atver lūku agrāk.';
    if(p.steam>2)return 'Tvaiks sākas par vēlu. Pārvieto sākumu uz 0., 1. vai 2. minūti.';
    if(Math.abs(r.wet-order.wet)<=1)return 'Gan tvaika sākums, gan ilgums der. Tagad pārbaudi garoziņu.';
    return r.wet<order.wet?'Tvaika laiks ir par īsu. Pamēģini sākt agrāk.':'Tvaika laiks ir par ilgu. Pamēģini sākt vēlāk, līdz 2. minūtei.';
  }
  function explain(order,p,r,i,k){
    const v=p.speed/4,mean=r.mean-p.shift,t=order.temps[i],delta=t-mean;
    if(k<2)return `<b>${breadBatches.temperatureRule}</b>
      <p>T₀ ir sākuma temperatūra pie izvēlētā rausīša. Saskaiti piecas sākuma temperatūras un dali summu ar 5. Iegūsi ${mean} °C. Šajā vietā novirze ir ${t} − ${mean} = ${sign(delta)} °C.</p>
      <p>Ventilators samazina novirzi. Ja v = ${fmt(v)}, paliek ${fmt(1-v)} no sākuma novirzes. Siltuma maiņu s pieskaiti visām piecām vietām.</p>`;
    if(k===2)return `<b>M = L − P = ${p.vent} − ${p.steam} = ${r.wet} min</b>
      <p>P ir tvaika sākums un L ir lūkas atvēršanas laiks kopš cepiena sākuma. 0 nozīmē uzreiz. Tvaikam vajag vismaz 4 minūtes.</p>
      <p>Pilnam vērtējumam P ir 0, 1 vai 2 un M ir ${band(order.wet)} min. Ja zini vajadzīgo ilgumu, izmanto P = L − M.</p>`;
    return `<b>D = (${p.B??20} − L) × (1 + v) = ${(p.B??20)-p.vent} × (1 + ${fmt(v)}) = ${fmt(r.dry)}</b>
      <p>L ir minūte, kad atver lūku. Līdz cepiena beigām paliek ${(p.B??20)-p.vent} min. Vējš v pastiprina apžūšanu. D ir spēles rādītājs bez mērvienības. Lūkas atvēršanas laiku vari iegūt arī šādi — L = 20 − D ÷ (1 + v).</p>`;
  }
  // Interpret this recipe's ranges. Fan speed alone is never a failure condition.
  function notes(order,p,r,key){
    const gap=span(r),dry=r.dry<order.dry-1?'garoziņa vēl mīksta':r.dry>order.dry+1?'garoziņa pārāk sausa':'garoziņa izdodas';
    const wet=r.wet<order.wet-1?'par īsu':r.wet>order.wet+1?'par ilgu':'ilgums der';
    const cards={
      speed:['Ventilators',`Starpība ${fmt(gap)} °C · ${dry}`,
        'Par vāju','Vienam rausītim var būt karsti, citam auksti. Ja starpība pārsniedz 4 °C, visi pieci zaļajā joslā neietilpst.',
        'Par stipru','Temperatūras izlīdzinās, bet pēc lūkas atvēršanas garoziņa apžūst ātrāk. Tā var kļūt pārāk sausa.'],
      shift:['Siltums',`${r.smiles} no 5 zaļajā joslā · starpība ${fmt(gap)} °C`,
        'Par vēsu','Vēsākajam rausītim pietrūkst siltuma. Viens solis pa labi visiem pievieno 1 °C.',
        'Par karstu','Karstākais rausītis pārkarst. Solis pa kreisi visiem atņem 1 °C. Starpība nemainās.'],
      steam:['Tvaiks',`${r.wet} min · ${wet}${p.steam>2?' · sākums par vēlu':''}`,
        'Par maz tvaika','Ja tvaiks darbojas pārāk īsu laiku, rausīši nepaspēj uzbriest. Sāc pirmajās 2 minūtēs.',
        'Par daudz tvaika',`Ja tvaiks darbojas ilgāk par ${order.wet+1} minūtēm, spēlē rausīši uzbriest mazāk. Pārbaudi lūkas atvēršanas laiku.`],
      vent:['Lūka',`${(p.B??20)-p.vent} min vaļā · ${dry}`,
        'Par agru','Tvaiks izplūst ātrāk. Rausīši var nepaspēt uzbriest, bet garoziņai paliek vairāk laika apžūt.',
        'Par vēlu','Rausīši ilgāk paliek tvaikā. Garoziņai atliek maz laika apžūt, tāpēc tā var palikt mīksta.']
    };
    const [title,status,a,left,b,right]=cards[key];
    return `<section class="bl-notes" data-note="${key}">
      <div><b>${title}</b><span>${status}</span></div>
      <p><strong>${a}</strong> ${left}</p><p><strong>${b}</strong> ${right}</p></section>`;
  }
  function hint(p,r,k,order){
    const gap=span(r);
    if(k===0)return `Karstāko un vēsāko šķir ${fmt(gap)} °C. ${gap>4?'Zaļā josla ir tikai 4 °C plata. Kā satuvināt līnijas?':'Pārbaudi, vai abas galējās temperatūras ir zaļajā joslā.'}`;
    if(k===1)return `Starpība ir ${fmt(gap)} °C. ${gap>4?'Ar siltumu vien nepietiks. Izpēti ventilatoru.':'Pabīdi siltumu par vienu soli. Vai starpība mainījās?'}`;
    if(k===2)return steamHint(order,p,r);
    return `Apžūšanai paliek ${(p.B??20)-p.vent} min. Pēc lūkas maiņas pārbaudi arī tvaika ilgumu (${r.wet} min).`;
  }
  function map(order,p){
    const bars=Array.from({length:4},(_,speed)=>span(evaluate(order,{...p,speed})));
    return `<p>Zaļās joslas platums ir 222 − 218 = 4 °C. Ja starpība pārsniedz 4 °C, siltuma maiņa vien nepalīdzēs.</p>
      ${bars.map((g,j)=>`<div class="bl-gap"><b>${25*j} %</b><meter min="0" max="${Math.max(...bars,4)}" value="${g}" data-fits="${g<=4}" aria-label="Starpība grādos"></meter>
      <span>${fmt(g)} °C · ${g>4?'par platu':'der pēc pielāgošanas'}</span></div>`).join('')}`;
  }
  function mount(root,{order,badge,start,ref,names,pic,quote,chosen,number,referenceNumber=number-1,pending,back,apply,say,formulas=false,draft,practice='',leave='',onLeave,guide}){
    const p=settings(start),prev=evaluate(order,ref),review=Boolean(practice);
    let i=chosen??lead(prev),k=topic(prev),guess=readGuess(pending),kind=guess?.kind??Math.max(0,k-1);
    // Retain an unfinished graph when navigating between workshop views.
    if(draft?.graph&&draft.graph.base===JSON.stringify(start)){
      const saved=draft.graph;
      Object.assign(p,saved.p);
      ({i,k,guess,kind}=saved);
    }
    let drawing,drag=null,openPlan=null,fromOven=false;
    const one=q=>root.querySelector(q),all=q=>[...root.querySelectorAll(q)];
    const dial=j=>`<div class="bl-dial"><label for="bl-range-${j}"><span></span><b></b></label>
      <div><button type="button" data-move="-1">−</button><input id="bl-range-${j}" type="range" step="1">
      <button type="button" data-move="1">+</button></div></div>`;
    root.dataset.view='lab';root.dataset.won=false;
    root.innerHTML=`<section class="bl">
      <div class="bl-top"><div><small>${order.name} · ${review?'Treniņš · '+practice:number+'. cepiena plāns'}</small>
      <h3 tabindex="-1">Matemātikas laboratorija</h3></div>
      <div class="bl-mode"><button type="button" data-bl="formulas">Risināt ar formulām</button><button type="button" data-bl="back">← Atpakaļ</button></div></div>
      ${order.timed?'<div class="bh-time"><label for="bl-B">Cepšanas laiks B</label><input id="bl-B" type="range" min="16" max="24"><b></b></div>':''}
      <div class="bl-guide">Izvēlies rausīti. Velc pa grafiku vai maini slīdņus un vēro sejiņas.</div>
      <div class="bl-shelf" role="group" aria-label="Izvēlies, kuram rausītim jautāt">${names.map((name,j)=>`<button type="button" data-roll="${j}"><span></span><b>${name}</b><strong></strong><em class="bl-quote"></em></button>`).join('')}</div>
      <div class="bl-speech"><div></div><span></span></div>
      <div class="bl-topics" role="group" aria-label="Ko pētīsim?">${topics.map(([title],j)=>`<button type="button" data-topic="${j}">${title}</button>`).join('')}</div>
      <div class="bl-body"><div class="bl-paper"><div class="bl-legend"><strong></strong><span></span></div>
        <div class="bl-plot" title="Pieskaries punktam vai velc pa grafiku"></div>
        <div class="bl-equation"></div><div class="bl-terms"></div><div class="bl-readout"></div><div class="bl-cue"></div></div>
        <div class="bl-instruments">${dial(0)}${dial(1)}<div class="bl-hint"></div></div>
      </div>
      <div class="bl-notes-slot"></div>
      <div class="bl-tools"><details><summary>Špikeris · formula</summary><div class="bl-formula"></div></details>
        <details><summary>Vai visi ietilps zaļajā joslā?</summary>${map(order,p)}</details></div>
      ${review?`<div class="bl-save"><span>Treniņš cepienus un punktus nemaina.</span><button type="button" data-bl="leave" class="bf-primary">${leave} →</button></div>`:
        `<div class="bl-predict"><label><b>Mans minējums</b> · pēc izvēles
          <select aria-label="Ko gribi prognozēt?">${guesses.map(([q],j)=>`<option value="${j}">${q}</option>`).join('')}</select></label>
          <div class="bl-picks" role="group"></div></div>
        <div class="bl-save"><span></span><button type="button" data-bl="apply" class="bf-primary">Pārnest uz krāsni →</button></div>`}
      </section><section class="bp" aria-label="Cepiena plāns ar formulām" hidden></section>`;
    // A pupil can explore the chart and return without spending a bake.
    const lab=one('.bl'),sheet=one('.bp');
    one('.bl-tools summary').addEventListener('click',e=>{
      if(!e.currentTarget.parentElement.open)badge?.('miss');
    });
    function showGraph(draft){
      if(draft)Object.assign(p,draft);
      fromOven=false;sheet.hidden=true;lab.hidden=false;guide?.(null);
      update();
      one('.bl h3').focus({preventScroll:true});
      one('.bl-top').scrollIntoView({block:'start'});
    }
    function showPlan(direct=false){
      fromOven=direct;lab.hidden=true;sheet.hidden=false;
      openPlan??=breadFormulas.create(sheet,{
        order,badge,names,pic,number,draft,practice,guide,leave,exit:onLeave,start:p,back:()=>fromOven?back():showGraph(),
        graph:showGraph,apply:plan=>apply(plan,guess&&same(guess.plan,plan)?guess:null)
      });
      openPlan();
    }
    const plot=one('.bl-plot'),controls=all('.bl-dial');
    function predict(){
      if(review)return;
      const group=one('.bl-picks');
      if(group.dataset.kind!==String(kind)){
        group.dataset.kind=kind;
        group.setAttribute('aria-label',guesses[kind][0]);
        group.innerHTML=guesses[kind][1].map((s,j)=>`<button type="button" data-pred="${j}">${s}</button>`).join('');
        one('select').value=kind;
      }
      all('[data-pred]').forEach((el,j)=>el.setAttribute('aria-pressed',String(guess?.kind===kind&&guess.answer===j&&same(guess.plan,p))));
      one('.bl-save span').textContent=guess?(!same(guess.plan,p)?'Plāns mainīts. Izvēlies minējumu vēlreiz vai turpini bez tā.':guessText(guess)+'. Pēc cepiena salīdzināsim!'):'Izvēlies minējumu vai pārnes tikai iestatījumus.';
    }
    function draw(){
      drawing=graph(order,p,k,i,plot.clientWidth);
      plot.innerHTML=drawing.html;
    }
    function update(){
      const r=evaluate(order,p),t=k<2;
      all('[data-roll]').forEach((b,j)=>{
        const degree=r.temps[j];
        b.setAttribute('aria-pressed',String(i===j));
        b.querySelector('span').innerHTML=pic(degree);
        b.querySelector('strong').textContent=fmt(degree)+'°';
        b.querySelector('.bl-quote').textContent=quote(degree);
        b.style.setProperty('--bun',colors[j]);
      });
      one('.bl-speech div').innerHTML=`<b>${names[i]} jautā</b>`;
      one('.bl-speech span').textContent=ask(r,i,k,order,names);
      all('[data-topic]').forEach((b,j)=>b.setAttribute('aria-pressed',String(j===k)));
      one('.bl-legend strong').textContent=t?'Temperatūra T (°C)':k===2?'Tvaikā M (min)':'Apžūšana D';
      one('.bl-legend span').textContent=t?'218–222 °C':k===2?band(order.wet)+' min':band(order.dry);
      draw();
      const value=d=>fmt(t?d.temps[i]:k===2?d.wet:d.dry)+(t?' °C':k===2?' min':'');
      const reference=referenceNumber===0?'Sākumā':referenceNumber+'. cepienā';
      one('.bl-equation').textContent=pointEquation(order,p,r,i,k);
      const note=one('.bl-terms');
      if(note.dataset.topic!==String(k)){
        note.dataset.topic=k;
        note.innerHTML=breadFormulas.legend(k<2?['T','T0','v','s']:k===2?['M','L','P']:['D','L','v']);
      }
      one('.bl-cue').innerHTML=chartCue(order,p,r,i,k);
      one('.bl-readout').innerHTML=`<b>${t?names[i]:k===2?'Tvaikā':'Apžūšana'}</b> · ${reference} ${value(prev)} → <b>${value(r)}</b>`;
      if(order.timed){
        const clock=one('#bl-B');
        clock.value=p.B;
        clock.oninput=()=>change('B',clock.valueAsNumber);
        clock.setAttribute('aria-valuetext',p.B+' min');
        one('.bh-time b').textContent=p.B+' min · Q = ('+r.mean+' − 200) × '+p.B+' = '+r.Q+' · mērķis 390–410';
      }
      controls.forEach((box,j)=>{
        const key=topics[k][j+1],range=box.querySelector('input'),[lo,hi]=limits(p,key);
        range.dataset.key=key;range.min=lo;range.max=hi;range.value=p[key];
        range.setAttribute('aria-valuetext',values(key,p[key]));
        box.querySelector('label span').textContent=labels[key];
        box.querySelector('b').textContent=values(key,p[key]);
        for(const b of box.querySelectorAll('button')){
          const down=b.dataset.move==='-1';
          b.setAttribute('aria-label',labels[key]+(down?' −':' +'));
          b.setAttribute('aria-disabled',String(down?p[key]===lo:p[key]===hi));
        }
      });
      one('.bl-hint').textContent=drawing.lo===drawing.hi?'Tvaikam vajag vismaz 4 minūtes. '+(k===2?'Vispirms atver lūku vēlāk.':'Cilnē «Tvaiks» sāc agrāk.'):hint(p,r,k,order);
      one('.bl-notes-slot').innerHTML=notes(order,p,r,topics[k][1]);
      one('.bl-formula').innerHTML=explain(order,p,r,i,k);
      predict();
    }
    function change(key,n){
      const [lo,hi]=limits(p,key),v=Math.min(hi,Math.max(lo,Math.round(n)));
      if(!Number.isFinite(v)||v===p[key])return;
      delete p.master;
      p[key]=v;
      if(key==='B')breadBatches.fitClock(p);
      update();
      say(one('.bl-readout').textContent+' '+one('.bl-hint').textContent);
    }
    for(const box of controls){
      const range=box.querySelector('input');
      range.oninput=()=>change(range.dataset.key,range.valueAsNumber);
      for(const b of box.querySelectorAll('button'))b.onclick=()=>change(range.dataset.key,range.valueAsNumber+Number(b.dataset.move));
    }
    // A horizontal drag snaps to legal settings. Vertical touch scrolling remains native.
    function move(e){
      if(e.pointerId!==drag)return;
      const rect=plot.getBoundingClientRect(),{left,end,lo,hi,W}=drawing;
      const x=((e.clientX-rect.left)*W/rect.width-left)/(end-left);
      change(topics[k][1],lo+x*(hi-lo));
    }
    plot.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      const dot=e.target.closest('[data-series]');
      if(dot&&k<2){i=Number(dot.dataset.series);update();}
      drag=e.pointerId;plot.setPointerCapture(drag);move(e);
    };
    plot.onpointermove=move;
    plot.onlostpointercapture=()=>{drag=null;};
    if(!review)one('select').onchange=e=>{kind=Number(e.target.value);guess=null;predict();};
    one('.bl').onclick=e=>{
      const b=e.target.closest('button');
      if(!b)return;
      const d=b.dataset;
      if(d.bl==='back')return back();
      if(d.bl==='formulas')return showPlan();
      if(d.bl==='leave')return onLeave();
      if(d.bl==='apply'&&!review)return apply(settings(p),guess&&same(p,guess.plan)?guess:null);
      if(d.roll!=null){i=Number(d.roll);update();say(one('.bl-speech').textContent);}
      if(d.topic!=null){
        k=Number(d.topic);
        if(!guess)kind=Math.max(0,k-1);
        update();say(one('.bl-speech span').textContent+' '+one('.bl-readout').textContent);
      }
      if(d.pred!=null){
        guess=b.getAttribute('aria-pressed')==='true'?null:{kind,answer:Number(d.pred),plan:settings(p)};
        predict();say(one('.bl-save span').textContent);
      }
    };
    update();
    const observer=new ResizeObserver(()=>{if(plot.clientWidth&&plot.clientWidth!==drawing.W)draw();});
    observer.observe(plot);
    if(formulas)showPlan(true);
    else{
      one('.bl h3').focus({preventScroll:true});
      one('.bl-top').scrollIntoView({block:'start'});
    }
    return ()=>{
      if(draft)draft.graph={base:JSON.stringify(start),p:settings(p),i,k,guess,kind};
      observer.disconnect();
    };
  }
  return {mount,graph,colors,pointEquation,steamHint,notes,invite,readGuess,feedback,guessText,same,lead,comparison,reflect,samples,actual};
})();

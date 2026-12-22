// Use the workshop's exact decimal parser. Thousandths and their pairwise
// products (at most 2 * 10^12) are safe integers, even for near-parallel lines.
const lineMath = (() => {
  function parse(text) {
    const source = text.trim().replace(/^y\s*=\s*/i,'').replace(/−/g,'-')
      .replace(/,/g,'.').replace(/(\d)\s*[*·]\s*(?=x)/gi,'$1');
    const invalid = 'Raksti taisni, piemēram, y = 2x − 3, vai skaitli.';
    if (!source || source.length>60 || /(?:x\s*\^?\s*\d|[²³⁰¹⁴⁵⁶⁷⁸⁹])/i.test(source)) throw new Error(invalid);
    let sum;
    try { sum = readPowerSum(source,1); } catch { throw new Error(invalid); }
    if (sum.reciprocal || sum.coefficients.length>2) throw new Error(invalid);
    const [B,K=0] = sum.coefficients.reverse().map(value => {
      if (value.e < -3 || Math.abs(decimalNumber(value))>1000) {
        throw new Error('Lieto k un b no −1000 līdz 1000 ar ne vairāk kā trim cipariem aiz komata.');
      }
      return Number(value.n * decimalPower(value.e+3));
    });
    return {K,B,k:K/1000,b:B/1000};
  }
  function ratio(n,d) {
    if (d<0) { n=-n; d=-d; }
    let a=Math.abs(n), b=d;
    while (b) [a,b]=[b,a%b];
    n/=a; d/=a;
    const label=1000000%d===0 ? number(n/d) : number(n)+'/'+number(d);
    return {value:n/d,label};
  }
  function meet(a,b) {
    const dk=a.K-b.K;
    if (!dk) return {kind:a.B===b.B ? 'coincident' : 'parallel'};
    const x=ratio(b.B-a.B,dk), y=ratio(a.K*b.B-b.K*a.B,dk*1000);
    return {kind:'point',x:x.value,y:y.value,label:'('+x.label+'; '+y.label+')'};
  }
  function number(value) {
    return String(Number(value.toFixed(7))).replace('.',',').replace('-','−');
  }
  function formula(k,b) {
    const slope=k===1 ? 'x' : k===-1 ? '−x' : number(k)+'x';
    return 'y = '+(!k ? number(b) : !b ? slope : slope+(b>0?' + ':' − ')+number(Math.abs(b)));
  }
  return {parse,meet,number,formula,ratio};
})();

const linearExplorer = (() => {
  const {parse,meet,number,formula,ratio}=lineMath;
  const get=id=>document.getElementById('lines-'+id);
  const panel=document.getElementById('linear-explorer'), graph=get('graph');
  const scenes={
    free:{title:'Trīs taisnes',start:0,
      note:'Ieraksti savas formulas. Ar ķeksīti parādi vai paslēp taisni. Izvēlnē «Mainīt k» izvēlies vienu, divas vai visas trīs taisnes.'},
    rent:{title:'Mērierīces noma',yName:'Nomas maksa',xUnit:'h',yUnit:'€',max:8,high:26,start:5,
      values:[[3,0],[2,4],[1,10]],question:'Kurš tarifs ir lētākais?',
      note:'Trīs izdomāti tarifi. A maksā 3 €/h, B maksā 4 € un 2 €/h, C maksā 10 € un 1 €/h. Maksā proporcionāli nomas laikam.'},
    run:{title:'Kad viņi satiekas?',yName:'Attālums no trases sākuma',xUnit:'min',yUnit:'km',max:9,high:2,start:2,
      values:[[0.2,0],[0.1,0.2],[-0.1,1.8]],question:'Satikšanās trasē',
      note:'Matīss (A) skrien 200 m/min. B sāk 200 m priekšā un skrien 100 m/min. C no 1,8 km atzīmes skrien pretī ar 100 m/min. Visi startē reizē.'},
    water:{title:'Kad tvertne būs tukša?',yName:'Ūdens tilpums',xUnit:'min',yUnit:'l',max:8,high:26,start:3,
      values:[[-3,24]],question:'Kad ūdens beidzas?',
      note:'Tvertnē ir 24 litri ūdens. Ik minūti iztek 3 litri. Līdz kuram brīdim šī formula der?'}
  };
  const questions={
    rent:{text:'Cik eiro maksā lētākais nomas variants uz 7 stundām?',unit:'€',answer:17,
      explain:'C ir lētākais. 10 + 7 = 17 €, bet A maksā 21 € un B maksā 18 €.',
      hint:'Pārvieto x uz 7. Salīdzini visu trīs taisņu augstumus un ievadi mazāko cenu.'},
    run:{text:'Pēc cik minūtēm Matīss (A) satiks C?',unit:'min',answer:6,
      explain:'Pēc 6 minūtēm abi ir pie 1,2 km atzīmes. 0,2 · 6 = 1,8 − 0,1 · 6.',
      hint:'Atrodi AC krustpunktu. Laiku minūtēs nolasi uz x ass.'},
    water:{text:'Cik litru ūdens būs atlicis pēc 5 minūtēm?',unit:'l',answer:9,
      explain:'Pēc 5 minūtēm ir atlikuši 24 − 3 · 5 = 9 litri.',
      hint:'No sākotnējiem 24 litriem atņem to, kas iztecējis 5 minūtēs.'}
  };
  const attempts=new Map();
  const answer=get('answer'), feedback=get('answer-message');
  answer.addEventListener('input',()=>{
    feedback.textContent='';
    attempts.set(scene,{value:answer.value});
  });
  get('check').addEventListener('submit',event=>{
    event.preventDefault();
    const question=questions[scene];
    if (!question) return;
    const value=answer.value.trim().replace(',','.');
    if (!/^\d+(?:\.\d+)?$/.test(value)) {
      feedback.textContent='Ievadi skaitli bez mērvienības.';
      return;
    }
    const correct=decimalAdd(parseDecimal(value),parseDecimal('-'+question.answer)).n===0n;
    feedback.textContent=correct?'Pareizi! '+question.explain:'Pamēģini vēlreiz. '+question.hint;
    attempts.set(scene,{value:answer.value,message:feedback.textContent});
  });
  const names=['A','B','C'], patterns=['','10 6','2 6'];
  const targets=get('targets'), equal=get('equal');
  function selectOne(i) {
    selected=i;
    targets.value=names[i];
    equal.checked=false;
  }
  const rows=names.map((name,i)=>{
    const row=document.createElement('div'), label=document.createElement('label');
    const field=document.createElement('input'), on=document.createElement('input'), error=document.createElement('small');
    row.className='lines-row';
    row.dataset.line=i;
    field.type='text';
    field.id='line-expression-'+i;
    field.setAttribute('aria-label','Taisnes '+name+' formula');
    field.maxLength=60;
    field.autocomplete='off';
    field.spellcheck=false;
    field.placeholder='y = kx + b';
    error.id='line-error-'+i;
    error.setAttribute('role','status');
    field.setAttribute('aria-describedby',error.id);
    on.type='checkbox';
    on.setAttribute('aria-label','Rādīt taisni '+name);
    label.append(on,name);
    row.append(label,field,error);
    get('fields').append(row);
    field.addEventListener('focus',()=>{
      if (scene==='free' && lines.some(l=>l.i===i)) { selectOne(i); syncKnobs(); }
    });
    field.addEventListener('input',()=>{
      on.checked=true;
      selectOne(i);
      freeFrame=null;
      refresh();
    });
    on.addEventListener('change',()=>{
      if (on.checked && targets.value.length<2) selectOne(i);
      refresh();
    });
    return {row,field,on,error};
  });
  const sceneButtons=[...panel.querySelectorAll('[data-scene]')];
  let scene='free', selected=0, lines=[], points=[], active=null, at=0, bounds, saved, freeFrame;
  // Store offsets as fractions of the unzoomed frame, so resizing a panel
  // does not change the chosen zoom or trigger a fit while a slider moves.
  const newView=()=>({level:0,x:0,y:0});
  let freeView=newView(), view=freeView;
  let startingSlopes=[];
  const config=()=>scenes[scene];
  function choose(key,reset=false) {
    if (scene==='free' && !reset) saved={selected,at,values:rows.map(r=>[r.field.value,r.on.checked])};
    scene=key;
    view=scene==='free'?freeView:newView();
    panel.dataset.example=key;
    const data=config(), custom=scene==='free';
    selected=custom?saved.selected:0;
    at=custom?saved.at:data.start;
    for (const button of sceneButtons) button.setAttribute('aria-pressed',String(button.dataset.scene===scene));
    const question=questions[key];
    get('check').hidden=!question;
    get('question').textContent=question?.text || '';
    get('unit').textContent=question?.unit || '';
    answer.value=attempts.get(key)?.value || '';
    feedback.textContent=attempts.get(key)?.message || '';
    get('title').textContent=data.title;
    get('instructions').textContent=data.note;
    get('units').hidden=!custom;
    graph.setAttribute('aria-label',custom?'Lineāro funkciju grafiks. y = kx + b.':
      data.title+' Horizontālā ass x — '+axisLabel('x')+'. Vertikālā ass y — '+axisLabel('y')+'.');
    get('fit').hidden=!custom;
    get('results-title').textContent=data.question || 'Taisņu krustpunkti';
    get('intercepts').hidden=!custom;
    get('explain').open=false;
    get('intercepts').open=false;
    rows.forEach(({row,field,on},i)=>{
      const pair=custom?saved.values[i]:data.values[i];
      row.hidden=!pair;
      field.readOnly=!custom;
      field.value=!pair?'':custom?pair[0]:formula(...pair);
      on.hidden=!custom;
      on.checked=custom?pair[1]:!!pair;
    });
    refresh();
  }
  function reset() {
    freeFrame=null;
    freeView=newView();
    selectOne(0);
    saved={selected:0,at:0,values:[[1,1],[-1,5],[0.5,-1]].map(pair=>[formula(...pair),true])};
    choose('free',true);
  }
  function syncKnobs(sliding=false) {
    get('knobs').hidden=scene!=='free'||!lines.length;
    if (!sliding) rows.forEach(({row})=>row.removeAttribute('data-selected'));
    if (get('knobs').hidden) return;
    const group=lines.filter(l=>targets.value.includes(l.name));
    if (!group.length) group.push(lines[0]);
    const line=group.find(l=>l.i===selected) || group[0];
    const multiple=group.length>1;
    const relative=multiple && !equal.checked;
    const slope=get('k'), intercept=get('b');
    if (!sliding) {
      for (const option of targets.options) {
        option.disabled=[...option.value].some(name=>!lines.some(l=>l.name===name));
      }
      selected=line.i;
      targets.value=group.map(l=>l.name).join('');
      group.forEach(l=>rows[l.i].row.setAttribute('data-selected',''));
      if (!multiple) equal.checked=false;
      get('equal-choice').hidden=!multiple;
      get('slopes').hidden=!multiple;
      get('k-label').textContent=relative?'Slīpuma izmaiņa':'Slīpums k';
      // The offset always refers to the original thousandths, never to the last drag event.
      startingSlopes=group.map(l=>l.K);
      const limit=Math.max(5,...group.map(l=>Math.ceil(Math.abs(l.k))));
      slope.min=relative?Math.max(-limit,(-1000000-Math.min(...startingSlopes))/1000):-limit;
      slope.max=relative?Math.min(limit,(1000000-Math.max(...startingSlopes))/1000):limit;
      slope.disabled=slope.min===slope.max;
      slope.step=group.every(l=>l.K%100===0)?'0.1':'0.001';
      slope.value=relative?0:line.k;
      const maxB=Math.max(10,Math.ceil(Math.abs(line.b)));
      intercept.min=-maxB; intercept.max=maxB;
      intercept.step=line.B%100===0?'0.1':'0.001';
      intercept.value=line.b;
    }
    const same=group.every(l=>l.K===line.K);
    get('k-value').textContent=relative?'Δk = '+number(Number(slope.value)):
      (multiple && same?'':line.name+' · ')+'k = '+number(line.k);
    get('b-value').textContent=line.name+' · b = '+number(line.b);
    if (multiple) {
      get('slopes').replaceChildren(...group.map(l=>{
        const span=document.createElement('span');
        span.dataset.line=l.i;
        const index=document.createElement('sub');
        index.textContent=l.name;
        span.append('k',index,' = '+number(l.k));
        return span;
      }));
      get('meaning').textContent=slope.disabled?'Slīpumi ir pie abām robežām. Maini izvēli vai atzīmē «Vienāds k».':
        relative?'Katram izvēlētajam k pieskaita Δk. Sākumvērtība b mainās tikai taisnei '+line.name+'.':
        !same?'Pārvieto k slīdni, lai visām izvēlētajām taisnēm iestatītu vienādu slīpumu.':
        'Taisnes ar vienādu k un atšķirīgu b ir paralēlas. Ja arī b ir vienāds, taisnes sakrīt.';
      return;
    }
    get('meaning').textContent=(line.k===0?'Taisne ir horizontāla.': 'Ja x pieaug par 1, y '+
      (line.k>0?'pieaug':'samazinās')+' par '+number(Math.abs(line.k))+'.')+
      ' Pie x = 0 iegūst y = '+number(line.b)+'.';
  }
  targets.addEventListener('change',()=>syncKnobs());
  equal.addEventListener('change',()=>syncKnobs());
  get('k').addEventListener('input',event=>{
    const group=lines.filter(l=>targets.value.includes(l.name));
    const value=Math.round(Number(event.target.value)*1000);
    group.forEach((l,i)=>{
      const K=group.length>1 && !equal.checked ? startingSlopes[i]+value : value;
      rows[l.i].field.value=formula(K/1000,l.b);
    });
    refresh({sliding:true});
  });
  get('b').addEventListener('input',event=>{
    const line=lines.find(l=>l.i===selected);
    rows[selected].field.value=formula(line.k,Number(event.target.value));
    refresh({sliding:true});
  });
  function activate(key) {
    if (scene!==key) choose(key);
  }
  for (const button of sceneButtons) button.addEventListener('click',()=>{
    const activity=linearActivities.find(item=>item.scene===button.dataset.scene);
    activate(activity.scene);
    if (location.hash!==activity.href) history.replaceState(null,'',activity.href);
  });
  get('reset').addEventListener('click',()=>{
    attempts.delete(scene);
    if (scene==='free') reset();
    else choose(scene);
  });
  get('fit').addEventListener('click',()=>{
    fit();
    inspect(Math.max(bounds.left, Math.min(at,bounds.right)));
  });
  function refresh({sliding=false}={}) {
    active=null;
    lines=[]; points=[];
    rows.forEach(({row,field,on,error},i)=>{
      error.textContent='';
      field.removeAttribute('aria-invalid');
      if (row.hidden || !on.checked || !field.value.trim()) return;
      try {lines.push({...parse(field.value),name:names[i],i});}
      catch(e) {field.setAttribute('aria-invalid','true');error.textContent=e.message;}
    });
    syncKnobs(sliding);
    const results=get('results'), axes=get('axes'), data=config();
    results.replaceChildren();
    axes.replaceChildren();
    const pairs=[];
    for (const [index,a] of lines.entries()) {
      const intercept=a.K?'('+ratio(-a.B,a.K).label+'; 0)':a.B?'nav':'sakrīt ar x asi';
      const p=document.createElement('p'), b=document.createElement('b');
      p.dataset.line=a.i;
      b.textContent=a.name;
      p.append(b,' · x ass — '+intercept+' · y ass — (0; '+number(a.b)+')');
      axes.append(p);
      for (const other of lines.slice(index+1)) {
        const pair=meet(a,other);
        pair.names=a.name+other.name;
        if (pair.kind==='point') {
          if (data.max && (pair.x<0 || pair.x>data.max)) continue;
          const same=points.find(p=>p.label===pair.label);
          if (same) {
            same.names=names.filter(name=>(same.names+pair.names).includes(name)).join('');
            continue;
          }
          points.push(pair);
        }
        pairs.push(pair);
      }
    }
    if (scene==='water') {
      const end={kind:'point',names:'A',x:8,y:0,label:'(8; 0)'};
      points.push(end); pairs.push(end);
    }
    if (!lines.length) results.textContent='Ieslēdz vismaz vienu taisni un ieraksti tās formulu.';
    else if (!pairs.length) results.textContent='Lai atrastu krustpunktu, pievieno otru taisni.';
    for (const pair of pairs) {
      if (pair.kind!=='point') {
        const p=document.createElement('p');
        p.textContent=pair.names+(pair.kind==='parallel'?' ir paralēlas. Krustpunktu nav.':' sakrīt. Kopīgu punktu ir bezgalīgi daudz.');
        results.append(p);
        continue;
      }
      const button=document.createElement('button');
      button.type='button';
      button.textContent=pair.names+' '+pair.label;
      button.setAttribute('aria-pressed','false');
      button.addEventListener('click',()=>{
        if (!inView(pair.x,pair.y)) fit();
        inspect(pair.x,pair);
        graph.scrollIntoView({block:'nearest'});
      });
      results.append(button);
    }
    const method='Pie x = 0 grafiks krusto y asi punktā (0; b). Lai atrastu krustpunktu ar x asi, liec y = 0. Ja k ≠ 0, tad x = −b/k.';
    const steps=['Divu taisņu krustpunktā gan x, gan y abām taisnēm ir vienādi. Pielīdzini izteiksmes un aprēķini x. Tad ievieto x vienā formulā, lai iegūtu y.'];
    if (lines.length>1) {
      const [a,b]=lines, pair=meet(a,b);
      steps.push(formula(a.k,a.b).slice(4)+' = '+formula(b.k,b.b).slice(4));
      steps.push(pair.kind==='point'?number((a.K-b.K)/1000)+' · x = '+number((b.B-a.B)/1000)+'. Iegūst '+pair.label+'.':
        pair.kind==='parallel'?'Slīpums ir vienāds, bet sākumvērtības atšķiras.':'Sakrīt gan slīpums, gan sākumvērtība.');
    }
    get('method').textContent=(scene==='water'?'24 − 3x = 0, tātad x = 8. Pēc 8 minūtēm ūdens vairs neiztek.':lines.length>1?steps.join('\n'):'')+
      (scene==='free'?'\n'+method:'');
    if (!sliding) layoutPlot();
    inspect(Math.max(bounds.left, Math.min(at,bounds.right)));
  }
  // Keep the chosen data window independent of the moving intersections.
  // Resizing the plot also uses this same window at equal x/y scale.
  function fit() {
    if (scene==='free') freeFrame=null;
    moveView(newView());
  }
  function moveView(next) {
    view=next;
    if (scene==='free') freeView=view;
    layoutPlot();
  }
  // Life examples only model the displayed time and quantity intervals.
  // Never extrapolate them, even if an arrow or zoom would pass an endpoint.
  function candidate(level,axis,direction) {
    const free=scene==='free';
    if (level>3 || level<(free?-3:0)) return null;
    const next={...view,level}, scale=2**-level;
    if (axis) next[axis]+=direction*scale/5;
    const limit=free?1e3:(1-scale)/2;
    for(const key of ['x','y']) next[key]=Math.max(-limit,Math.min(limit,next[key]));
    if (axis && next[axis]===view[axis]) return null;
    return next;
  }
  function navigate(next) {
    if (!next) return;
    moveView(next);
    inspect(Math.max(bounds.left, Math.min(at,bounds.right)));
  }
  get('zoom-reset').addEventListener('click',()=>navigate(newView()));
  for(const [id,delta] of [['zoom-in',1],['zoom-out',-1]]){
    get(id).addEventListener('click',()=>navigate(candidate(view.level+delta)));
  }
  for(const [id,axis,direction] of panControls) {
    get(id).addEventListener('click',()=>navigate(candidate(view.level,axis,direction)));
  }
  function dataWindow() {
    const xs=[-3,3,...points.map(p=>p.x)], ys=[-3,3,...points.map(p=>p.y)];
    for (const line of lines) {
      ys.push(line.b);
      if (line.K) xs.push(-line.B/line.K);
    }
    return {minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys)};
  }
  function inView(x,y) {
    return x>=bounds.left && x<=bounds.right && y>=bounds.bottom && y<=bounds.top;
  }
  function axisLabel(key) {
    const data=config();
    return (key==='x'?'Laiks':data.yName)+' ('+data[key+'Unit']+')';
  }
  function layoutPlot() {
    const data=config();
    const width=Math.max(254,Math.round(graph.getBoundingClientRect().width-2)||520);
    const applied=scene!=='free';
    const height=Math.min(520,Math.max(applied?330:284,Math.round(width*0.88)));
    const pad={left:applied?66:width<360?44:56,right:22,top:25,bottom:applied?56:32};
    const w=width-pad.left-pad.right, h=height-pad.top-pad.bottom;
    let left=0,right=data.max,bottom=0,top=data.high;
    if (scene==='free') {
      freeFrame ??= dataWindow();
      const {minX,maxX,minY,maxY}=freeFrame;
      const unit=1.24*Math.max((maxX-minX)/w,(maxY-minY)/h);
      left=(maxX+minX-unit*w)/2;right=left+unit*w;
      bottom=(maxY+minY-unit*h)/2;top=bottom+unit*h;
    }
    if(view.level || view.x || view.y){
      const spanX=right-left,spanY=top-bottom, scale=2**-view.level;
      left+=spanX*((1-scale)/2+view.x);
      bottom+=spanY*((1-scale)/2+view.y);
      right=left+spanX*scale;
      top=bottom+spanY*scale;
    }
    get('zoom-in').disabled=!candidate(view.level+1);
    get('zoom-out').disabled=!candidate(view.level-1);
    for(const [id,axis,direction] of panControls) get(id).disabled=!candidate(view.level,axis,direction);
    const X=x=>pad.left+w*(x-left)/(right-left), Y=y=>pad.top+h*(top-y)/(top-bottom);
    bounds={width,height,pad,w,h,left,right,bottom,top,X,Y};
    const slider=get('x');
    slider.min=Math.ceil(left*10-1e-9)/10;
    slider.max=Math.floor(right*10+1e-9)/10;
    slider.step=scene==='free'?Math.max(.1,Math.floor((right-left)/2000)):.1;
  }
  function inspect(x,point=null) {
    at=x;
    active=point || points.find(p=>p.x===at && inView(p.x,p.y)) || null;
    get('x').value=x;
    const data=config(), values=get('values');
    get('x-value').textContent='x = '+number(x)+(data.xUnit?' '+data.xUnit:'');
    get('x').setAttribute('aria-valuetext',get('x-value').textContent);
    values.replaceChildren();
    const amounts=lines.map(line=>{
      const y=line.k*x+line.b;
      const span=document.createElement('span');
      span.textContent=line.name+' = '+number(y)+(data.yUnit?' '+data.yUnit:'');
      span.dataset.line=line.i;
      values.append(span);
      return y;
    });
    [...get('results').querySelectorAll('button')].forEach((button,i)=>button.setAttribute('aria-pressed',String(points[i]===active)));
    const note=get('readout');
    if (scene==='rent') {
      const min=Math.min(...amounts), best=names.filter((_,i)=>Math.abs(amounts[i]-min)<1e-8);
      note.textContent=best.length>1 ? best.join(' un ')+' ir vienādi izdevīgi. Cena ir '+number(min)+' €.' :
        (at===5?'A un C maksā vienādi. ':'')+'Vislētākais ir '+best[0]+' par '+number(min)+' €.';
    } else if (scene==='run') {
      note.textContent=active?({AB:'Matīss panāk B.',AC:'Matīss satiek C.',BC:'B un C satiekas.'})[active.names]+
        ' Tas notiek pēc '+number(at)+' min pie '+number(active.y)+' km atzīmes.':
        'C skrien uz trases sākumu, tāpēc attālums līdz tam samazinās un taisne iet lejup.';
    } else if (scene==='water') {
      note.textContent=at===8?'Tvertne ir tukša. Grafiks beidzas uz x ass.':'Atlikuši '+number(amounts[0])+' l. Līdz tukšai tvertnei vēl '+number(8-at)+' min.';
    } else {
      const outside=points.some(p=>!inView(p.x,p.y));
      const axisOutside=lines.some(l=>!inView(0,l.b) || (l.K && !inView(-l.B/l.K,0)));
      note.textContent=!lines.length?'Vispirms ievadi formulu.':active ? active.names+' · '+active.label+' — šajā punktā taisnes krustojas.':
        outside?'Kāds no taisņu krustpunktiem ir ārpus skata. Izvēlies «Ietilpināt punktus».':
        axisOutside?'Krustpunkts ar koordinātu asi ir ārpus skata. Izvēlies «Ietilpināt punktus».':
        'Pieskaries grafikam vai pārvieto x slīdni, lai salīdzinātu vērtības.';
    }
    draw();
  }
  function draw() {
    const {width,height,pad,w,h,left,right,top,bottom,X,Y}=bounds;
    graph.setAttribute('viewBox',[0,0,width,height].join(' '));
    graph.replaceChildren();
    function add(tag,attrs,text,parent=graph) {
      const node=svgElement(tag,attrs,text);
      parent.append(node);
      return node;
    }
    const grid=add('g',{'stroke-width':1});
    const marks=add('g',{'text-anchor':'middle'});
    const line=(parent,x1,y1,x2,y2,attrs)=>add('line',{x1,y1,x2,y2,...attrs},undefined,parent);
    function ticks(min,max,len,horizontal) {
      const gap=(max-min)*(horizontal?(Math.max(Math.abs(min),Math.abs(max))>1000?88:41):38)/len;
      const scale=10**Math.floor(Math.log10(gap));
      // These short time axes have only single-digit minutes or hours.
      const step=horizontal && scene!=='free' && !view.level && max<=9 ? 1 : [1,2,5,10].find(s=>s*scale>=gap)*scale;
      for(let j=Math.ceil(min/step);j<=Math.floor(max/step);j++){
        const v=j*step;
        const ink={stroke:j?'var(--grid-major)':'var(--axis)',opacity:j?0.34:1,'stroke-width':j?1:1.55};
        const label=Math.abs(v)>=100000 ? v.toExponential(1).replace('.0e','e').replace('e+','e').replace('.',','):number(v);
        if (horizontal) {
          line(grid,X(v),pad.top,X(v),pad.top+h,ink);
          add('text',{x:X(v),y:pad.top+h+22},label,marks);
        } else {
          line(grid,pad.left,Y(v),pad.left+w,Y(v),ink);
          add('text',{x:pad.left-7,y:Y(v)+5,'text-anchor':'end'},label,marks);
        }
      }
    }
    ticks(left,right,w,true);
    ticks(bottom,top,h,false);
    if (bottom<=0 && top>=0) add('text',{x:width-11,y:Y(0)+4,'font-weight':700},'x',marks);
    if (left<=0 && right>=0) add('text',{x:X(0),y:16,'font-weight':700},'y',marks);
    if (scene!=='free') {
      add('text',{'data-axis':'x',x:pad.left+w/2,y:height-10,'font-weight':700},axisLabel('x'),marks);
      add('text',{'data-axis':'y',transform:'translate(21 '+(pad.top+h/2)+') rotate(-90)','font-weight':700},axisLabel('y'),marks);
    }
    const clip=add('clipPath',{id:'line-plot-bounds'},undefined,add('defs',{}));
    add('rect',{x:pad.left,y:pad.top,width:w,height:h},undefined,clip);
    const strokes=add('g',{'clip-path':'url(#line-plot-bounds)'});
    for (const l of lines) {
      // Clip steep lines before drawing to avoid huge transformed coordinates.
      let from=left,to=right;
      if (l.K) {
        const a=(bottom-l.b)/l.k,b=(top-l.b)/l.k;
        from=Math.max(from,Math.min(a,b)); to=Math.min(to,Math.max(a,b));
      }
      if (from<=to) line(strokes,X(from),Y(l.k*from+l.b),X(to),Y(l.k*to+l.b),{
        stroke:'var(--ink)','data-line':l.i,'stroke-width':3.3,'stroke-linecap':'round','stroke-dasharray':patterns[l.i]||'none'});
    }
    line(strokes,X(at),pad.top,X(at),pad.top+h,{stroke:'var(--axis)','stroke-width':1.4,'stroke-dasharray':'4 4'});
    for(const l of lines) {
      const y=l.k*at+l.b;
      if (y>=bottom && y<=top) add('circle',{cx:X(at),cy:Y(y),r:4.7,fill:'var(--ink)','data-line':l.i,stroke:'var(--surface)','stroke-width':1.6});
    }
    if (get('intercepts').open) for (const l of lines) {
      const axisDot=(x,y)=>inView(x,y) && add('circle',{cx:X(x),cy:Y(y),r:5.5,stroke:'var(--ink)','data-line':l.i,fill:'var(--surface)','stroke-width':2.6});
      axisDot(0,l.b);
      if (l.K) axisDot(-l.B/l.K,0);
    }
    for (const p of points) {
      if (!inView(p.x,p.y)) continue;
      const cx=X(p.x),cy=Y(p.y);
      if (p===active) add('circle',{cx,cy,r:12,fill:'var(--accent)',opacity:.2});
      const dot=add('circle',{cx,cy,r:5.8,stroke:'var(--text)','stroke-width':2.2,fill:p===active?'var(--text)':'var(--surface)'});
      add('title',{},p.names+' '+p.label,dot);
      const labelLeft=cx>width-59 || (scene==='rent' && p.names==='AC') || (scene==='run' && p.names==='AB');
      const labelBelow=cy<40 || (scene==='rent' && p.names==='AB');
      const tx=cx+(labelLeft?-12:11),ty=cy+(labelBelow?21:-10);
      add('text',{x:tx,y:ty,'text-anchor':tx<cx?'end':'start',class:'lines-bubble',
        'paint-order':'stroke',stroke:'var(--plot)','stroke-width':4,'stroke-linejoin':'round'},p.names);
    }
  }
  function locate(event) {
    const matrix=graph.getScreenCTM();
    if (!matrix) return;
    const pos=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
    const {left,right,pad,w,X,Y}=bounds;
    const distance=p=>Math.hypot(X(p.x)-pos.x,Y(p.y)-pos.y);
    const point=points.filter(p=>inView(p.x,p.y) && distance(p)<22).sort((a,b)=>distance(a)-distance(b))[0];
    const x=left+(right-left)*(pos.x-pad.left)/w;
    if (point) inspect(point.x,point);
    else inspect(Math.max(left,Math.min(right,Math.round(x*10)/10)));
  }
  get('intercepts').addEventListener('toggle',()=>{if(!panel.hidden) draw();});
  graph.addEventListener('pointerdown',event=>{
    graph.setPointerCapture(event.pointerId);
    locate(event);
  });
  graph.addEventListener('pointermove',event=>{if(graph.hasPointerCapture(event.pointerId))locate(event);});
  get('x').addEventListener('input',event=>inspect(Number(event.target.value)));
  new ResizeObserver(()=>{
    if (panel.hidden || Math.abs(graph.getBoundingClientRect().width-2-bounds.width)<1) return;
    layoutPlot();
    inspect(Math.max(bounds.left, Math.min(at,bounds.right)));
  }).observe(graph);
  function show(open) {
    panel.hidden=!open;
    if (!open) return;
    if (!saved) reset();
    else {layoutPlot();inspect(Math.max(bounds.left, Math.min(at,bounds.right)));}
  }
  // Capture the fixed frame, not just current intersections. Sliders deliberately
  // leave the frame alone. Practice attempts and answer fields stay in this tab.
  function snapshot() {
    const state={view:[view.level,view.x,view.y],at};
    if (scene==='free') {
      state.rows=rows.map(({field,on})=>{
        let value='';
        if (field.value.trim()) {
          try {
            const {k,b}=parse(field.value);
            value=formula(k,b);
          } catch {
            // An invalid, unchecked draft is neither plotted nor included in the URL.
            requireGraph(!on.checked);
          }
        }
        return [value,on.checked];
      });
      state.frame=[freeFrame.minX,freeFrame.maxX,freeFrame.minY,freeFrame.maxY];
      state.targets=targets.value;
      state.selected=selected;
      state.equal=equal.checked;
      state.intercepts=get('intercepts').open;
    }
    return state;
  }
  function restore(state) {
    const free=scene==='free';
    const [level,x,y]=graphNumbers(state.view,3,1000);
    const limit=free?1000:(1-2**-level)/2;
    requireGraph(Number.isInteger(level) && level>=(free?-3:0) && level<=3 &&
      Math.abs(x)<=limit && Math.abs(y)<=limit && Number.isFinite(state.at));
    if (free) {
      const [minX,maxX,minY,maxY]=graphNumbers(state.frame,4,2e9);
      requireGraph(minX<=-3 && maxX>=3 && minY<=-3 && maxY>=3 &&
        Array.isArray(state.rows) && state.rows.length===3 &&
        [...targets.options].some(o=>o.value===state.targets) &&
        [0,1,2].includes(state.selected) && [state.equal,state.intercepts].every(v=>typeof v==='boolean'));
      for (const pair of state.rows) {
        requireGraph(Array.isArray(pair) && pair.length===2 && typeof pair[0]==='string' &&
          pair[0].length<=60 && typeof pair[1]==='boolean');
        if (pair[0]) parse(pair[0]);
      }
      freeFrame={minX,maxX,minY,maxY};
      freeView={level,x,y};
      saved={selected:state.selected,at:state.at,values:state.rows};
      targets.value=state.targets;
      equal.checked=state.equal;
      choose(scene,true);
      get('intercepts').open=state.intercepts;
    } else moveView({level,x,y});
    inspect(Math.max(bounds.left, Math.min(state.at,bounds.right)));
  }
  return {show,activate,snapshot,restore,scene:()=>scene,reset(){attempts.clear();reset();}};
})();

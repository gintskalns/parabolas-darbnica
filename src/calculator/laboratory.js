// The laboratory's own calculator: its colours follow the page theme, and it knows what the open task shows.
(()=>{
  const game=document.getElementById('bread-game');
  const button=document.createElement('button');
  button.type='button';button.id='lab-calculator';button.setAttribute('aria-expanded','false');
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="2.5" width="16" height="19" rx="3"/><path d="M8 7h8M8 12h2m4 0h2M8 16.5h2m4 0h2"/></svg><span>Kalkulators</span>';
  const id=name=>document.getElementById(name),closed='details:not([open])>:not(summary)';
  // Some browsers report a size even for what lies in a closed section.
  const seen=el=>!!el&&el.getClientRects().length>0&&!el.closest(closed);
  const tidy=text=>String(text).trim().replace('.',',').replace(/^[-+]/,m=>m==='-'?'−':'');
  // Only numbers the pupil can already see: nothing is taken from hidden solutions.
  function numbers(){
    const list=[],give=(label,text,formula)=>{if(text&&!list.some(n=>n.label===label))list.push({label,text,formula})};
    for(const name of ['a','b','c','k'])if(seen(id(name))&&id(name).value.trim()!=='')give(name,tidy(id(name).value));
    const formula=['practice-function','poly-practice-formula','current-formula'].map(id).find(seen)?.textContent||'';
    const right=/(?:y|f\(x\))\s*=\s*(.+)$/.exec(formula)?.[1]?.replace(/[\s\u2009\u202f]/g,'').replace(/·/g,'×').replace(/\./g,',')||'';
    if(right&&/^[\dx²³+−×÷/(),^]+$/.test(right)&&right.includes('x')){
      give('y',right,true);
      const q=/^(−?\d*(?:,\d+)?)x²(?:([+−]\d*(?:,\d+)?)x)?([+−]\d+(?:,\d+)?)?$/.exec(right);
      const part=t=>t===undefined?'0':/^[+−]?$/.test(t)?(t==='−'?'−1':'1'):t.replace('+','');
      if(q){give('a',part(q[1]));give('b',part(q[2]));give('c',part(q[3]))}
    }
    const shown=(name,label,key='value')=>{const el=id(name);if(seen(el)&&el.dataset[key])give(label,tidy(el.dataset[key]))};
    shown('discriminant','D');
    [...document.querySelectorAll('#roots .root-value')].forEach((el,i)=>{if(seen(el)&&el.dataset.value)give('x'+'₁₂₃₄'[i],tidy(el.dataset.value))});
    return list.filter(n=>n.formula||/^−?\d+(?:,\d+)?$/.test(n.text)&&n.text.length<14);
  }
  // Every open answer field of the task. The pupil still presses «Pārbaudīt».
  const other='#student-task,#student-formula,[id^=line-expression],#power-value,[type=search],[readonly],:disabled';
  function answers(){
    return [...document.querySelectorAll('#workshop input:is([type=text],[type=number],:not([type])),main input:is([type=text],[type=number],:not([type]))')]
      .filter((el,i,all)=>all.indexOf(el)===i&&seen(el)&&!el.matches(other)&&!el.closest('.mc-window,#bread-game')).slice(0,8).map(el=>({
        label:(el.labels?.[0]?.textContent||el.getAttribute('aria-label')||'Atbilde').replace(/\s+/g,' ').trim().slice(0,48),
        put(result){
          const fraction=result.exact&&!/[√π]/.test(result.exact)&&el.type!=='number';
          const text=fraction?schoolMath.flat(result.exact):result.value;
          // Two roots go into one field, separated by a semicolon.
          const more=el.id==='practice-answer'&&/semikol/.test(id('practice-help')?.textContent||'')&&el.value.trim()&&!el.value.includes(';');
          el.value=el.type==='number'?text.replace(',','.').replace('−','-'):(more?el.value.trim()+'; ':'')+text;
          for(const type of ['input','change'])el.dispatchEvent(new Event(type,{bubbles:true}));
        }
      }));
  }
  function graph(text){
    const field=id('student-formula'),form=id('formula-entry'),explore=id('show-explorer');
    // Omit × only for a coefficient next to x. Keep unsupported products for the parser to reject.
    const formula=text.replace(/ *([+−×÷*/-]) */g,'$1').replace(/\*/g,'×').replace(/(^|[+−-])x×(\d+(?:[,.]\d+)?)(?=$|[+−-])/g,'$1$2x')
      .replace(/(\d)×(?=x)/g,'$1').replace(/÷/g,'/').replace(/\^\((\d+)\)/g,'^$1');
    // Ask first: a formula the graph cannot show must not take the pupil away from the task.
    try{
      if(!/^[−-]?\d+(?:,\d+)?\/x$/.test(formula))readPowerSum(formula.replaceAll('−','-').replaceAll(',','.'));
    }catch{return 'Šādu grafiku laboratorija vēl nezīmē.'}
    if(explore.getAttribute('aria-pressed')!=='true')explore.click();
    field.value=formula;
    form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
    if(field.getAttribute('aria-invalid')==='true')return 'Šādu grafiku laboratorija vēl nezīmē.';
    // On a phone the window would hide the graph.
    if(innerWidth<900)pad.close();
    id('graph')?.scrollIntoView({block:'center',behavior:'instant'});
    return '';
  }
  // On a computer the button stands beside «Funkcijas». When that bar has scrolled away it waits in the top corner,
  // and the window opens from there. On a phone it stays within reach of the thumb.
  const bar=id('exercise-bar'),wide=matchMedia('(min-width:900px)');
  const pinned=()=>button.classList.contains('mc-pinned');
  const edge=()=>pinned()?0:button.getBoundingClientRect().bottom;
  const pad=mathCalculator.create({title:'Kalkulators',storageKey:'laboratorija.kalkulators.v1',theme:'mc-lab',functions:true,
    page:{numbers,answers,graph},
    opener:button,start:{x:1,y:wide.matches?0:1},
    topLimit:()=>wide.matches?edge():0,bottomLimit:()=>wide.matches?innerHeight:button.getBoundingClientRect().top,
    onChange(open){button.setAttribute('aria-expanded',String(open))}});
  button.onclick=()=>pad.toggle();
  document.body.append(pad.element);
  function settle(){
    button.classList.toggle('mc-docked',wide.matches);
    if(wide.matches)bar.querySelector('.quick-families').after(button);else document.body.append(button);
    pin();
  }
  function pin(){
    button.classList.toggle('mc-pinned',wide.matches&&bar.getBoundingClientRect().bottom<8);
    pad.place();
  }
  wide.addEventListener('change',settle);addEventListener('scroll',pin,{passive:true});settle();
  // The bakery has its own calculator.
  const follow=()=>{const away=!game.hidden;if(away&&pad.isOpen())pad.close();button.classList.toggle('mc-away',away)};
  new MutationObserver(follow).observe(game,{attributes:true,attributeFilter:['hidden']});follow();
})();

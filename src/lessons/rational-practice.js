// Each tuple is also the immutable notebook payload. Missing data means the legacy starter.
const storyPools = {
  // [bus, ticket, exact price, cap]
  trip:[[120,4,10,11],[150,3,9,10],...Array.from({length:16},(_,i)=>{
    const n = 12+i, p = 2+i%4, share = 4+i%5;
    return [n*share,p,p+share,p+share+1];
  }),
    [104,2,10,12],[98,3,10,12],[120,3,11,14],[96,5,11,13],
    [102,4,10,13],[126,2,9,11],[95,4,9,12],[120,5,11,14],
    [126,4,10,13],[198,3,12,14],[138,2,8,11],[144,3,9,11],
    [200,4,12,15],[156,2,8,10],[162,5,11,14],[140,4,9,11],
    [174,5,11,13],[180,3,9,12]],
  // [terrace side, tiles per row, follow-up count]
  tile:[[6,12,72],[8,8,100],[8,10,63],[4,8,36],[6,6,48],[9,12,64],[5,10,80],[10,8,81],
    [3,6,44],[7,10,49],[8,4,50],[6,8,100],[9,6,60],[10,10,25],[4,5,24],[5,4,16]],
  // [first printer, together]. Every second time is integral.
  printer:[[6,4],[8,6],[4,2],[5,4],[6,3],[8,4],[9,6],[10,5],
    [10,8],[12,4],[12,6],[12,8],[12,9],[15,10],[16,8],[18,12],
    [6,2],[12,3],[15,6],[18,6],
    [20,4],[24,6],[24,8],[28,12],
    [18,9],[20,10],[22,11]],
  // [peak distance, curvature] for h(x) = 300 + 2qc x − c x²
  hill:[[2,20],[3,10],...Array.from({length:7},(_,i)=>[2,5+i*2]),
    ...[4,5,6,7,8,9,11].map(c=>[3,c]),
    // Keep all 16 notebook tuples and give each new summit eight profiles.
    ...[1.5,2.5,3.5].flatMap(q=>Array.from({length:8},(_,i)=>[q,4+i]))]
};
function storyKey(work) {
  return work.tile ? 'tile' : work.trip ? 'trip' : work.printer ? 'printer' : work.running==='hill' ? 'hill' : null;
}
function storyData(work) {
  return work.variantV1 ?? storyPools[storyKey(work)][0];
}
function storySummary(work) {
  const [a,b,c,m] = storyData(work);
  if (work.tile) return a+' × '+a+' m, '+b*b+' plāksnes';
  if (work.trip) return a+' € + '+b+' € katram, cena '+c+' €, robeža '+m+' €';
  if (work.printer) return 'Pirmais '+a+' h, kopā '+b+' h';
  return 'h(x) = 300 + '+2*a*b+'x − '+b+'x²';
}
function newStoryControls(key,panel,anchor) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'work-button';
  button.id = key+'-new';
  button.textContent = 'Jauns uzdevums';
  button.addEventListener('click',()=>{
    const row = lessonStream(key,storyPools[key]).next();
    series.solved.clear();
    startExercise([key,...row]);
    series.input.focus();
  });
  const help = document.createElement('div');
  help.id = key+'-help';
  anchor.before(button,help);
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'work-button';
  retry.textContent = 'Mēģināt vēlreiz';
  retry.addEventListener('click',()=>{
    // Editing an existing attempt must not consume a new variant or clear a field.
    const work = activeWork();
    if (work.status!=='idle') {
      updateDraft({status:'idle'});
      series.render(activeWork());
    }
    series.input.focus();
  });
  panel.append(retry);
  return help;
}
function setSteps(key,lines) {
  document.getElementById(key+'-steps').replaceChildren(...lines.map(text=>{
    const li = document.createElement('li');
    li.textContent = text;
    return li;
  }));
}
// Keep the target and the projection lines visible even when the grid is hidden.
function storyGrid(id,axes) {
  const grid = document.getElementById(id+'-grid'), svg = grid.ownerSVGElement;
  let controls = document.getElementById(id+'-options');
  if (!controls) {
    controls = document.createElement('div');
    controls.id = id+'-options';
    controls.className = 'story-grid-options';
    for (const [name,text] of [['grid','Rādīt režģi'],['fine','Rādīt smalko režģi']]) {
      const label = document.createElement('label'), box = document.createElement('input');
      label.className = 'fit-choice';
      box.type = 'checkbox';
      box.autocomplete = 'off';
      box.checked = name==='grid';
      box.id = id+'-show-'+name;
      box.setAttribute('aria-controls',grid.id);
      label.append(box,' '+text);
      controls.append(label);
    }
    svg.after(controls);
  }
  const [base,fine] = controls.querySelectorAll('input');
  const major = svgElement('g',{}), minor = svgElement('g',{});
  major.append(...grid.querySelectorAll('.plot-grid-major'));
  grid.prepend(minor,major);
  const {plotX,plotY,xMin,xMax,yMin,yMax} = axes;
  for (const axis of ['x','y']) {
    const horizontal = axis==='x', min = horizontal?xMin:yMin, max = horizontal?xMax:yMax;
    const ticks = svg.querySelectorAll('[data-axis="'+axis+'"]');
    if (ticks.length<2) continue;
    const step = Number(ticks[1].dataset.value)-Number(ticks[0].dataset.value);
    const parts = horizontal && id.startsWith('trip') ? step : 4;
    for (let i=Math.ceil(min*parts/step);i*step/parts<max;i++) {
      if (i%parts===0) continue;
      const v = i*step/parts;
      const line = horizontal ? {x1:plotX(v),x2:plotX(v),y1:plotY(yMin),y2:plotY(yMax)}
        : {x1:plotX(xMin),x2:plotX(xMax),y1:plotY(v),y2:plotY(v)};
      minor.append(svgElement('line',{...line,class:'plot-grid-minor'}));
    }
  }
  function sync() {
    fine.disabled = !base.checked;
    major.setAttribute('display',base.checked?'inline':'none');
    minor.setAttribute('display',base.checked && fine.checked?'inline':'none');
  }
  controls.onchange = sync;
  sync();
}
function storyGuides(axes,x,y) {
  const {plotX,plotY,xMin,yMin} = axes;
  return svgElement('path',{d:'M'+plotX(xMin)+' '+plotY(y)+' H'+plotX(x)+' V'+plotY(yMin),
    fill:'none',stroke:'var(--point-blue)','stroke-width':1.5,'stroke-dasharray':'3 3'});
}

// Story exercises use the same check, edit and notebook snapshot flow.
function bindRationalPractice({key, title, inputId, describe, assess, draw, showLimit}) {
  const part = name => document.getElementById(key+'-'+name);
  const panel = part('practice'), input = document.getElementById(inputId);
  const limit = part('limit'), numericLimit = limit instanceof HTMLInputElement;
  const blankLimit = !limit ? {} : numericLimit ? {limitAnswer:'',limitChecked:false} : {limitAnswer:''};

  const help = newStoryControls(key,panel,input.form);
  let displayed;
  function render(work,submitted) {
    const row = storyData(work);
    help.hidden = practiceMode !== 'practice';
    if (displayed!==row) {
      describe(row,panel,help);
      const [a,b] = row;
      const task = key==='tile' ? 'Terase ir '+a+' × '+a+' m. Atrodi vienas no '+b*b+' plāksnēm malas garumu metros.' :
        key==='printer' ? 'Pirmais printeris viens pats visas darba lapas izdrukā '+a+' stundās. Strādājot vienlaikus, abi printeri to pašu lapu skaitu izdrukā '+b+' stundās. Cik stundās visas šīs lapas izdrukātu otrais printeris viens pats?' :
        panel.querySelector('p').textContent;
      const symbols = key==='tile' ? ['n ir plākšņu skaits gar vienu malu. Kvadrātā ir n rindas pa n plāksnēm.',
        'x ir plāksnes mala metros. Dalot terases malu ar n, iegūst x. Laukums x² ir kvadrātmetros.'] :
        key==='printer' ? ['x ir meklētais otrā printera laiks stundās. 1/x ir tā darba daļa stundā.',
        'y ir abu printeru koplaiks stundās. Darba daļas saskaita, tāpēc 1/y = 1/'+a+' + 1/x. Laiki ir pozitīvi.'] :
        ['x ir skolēnu skaits. Tas ir pozitīvs vesels skaitlis. Jo vairāk braucēju, jo mazāka autobusa maksas daļa.',
        'y ir cena eiro katram. Dalām '+a+' € ar x un katrai daļai pieskaitām nemainīgo biļetes cenu '+b+' €.'];
      help.append(lessonSymbols(symbols));
      guideBefore(input.form,task);
      if (limit) {
        const label = panel.querySelector('label[for="'+key+'-limit"]');
        if (label) {
          const note = lessonPrompt(label.textContent);
          label.setAttribute('aria-label',label.textContent);
          label.replaceChildren(...note.childNodes);
          label.classList.add('lesson-prompt');
        }
      }
      displayed = row;
    }
    input.value = work.answer;
    // Only a deliberate check can replace a saved trip or printer verdict.
    const snapshot = work.kind==='saved' && key!=='tile';
    const result = submitted ?? (snapshot || work.status==='idle' ? {status:work.status} : assess(work.answer,row));
    const detail = result.status === 'incorrect' && practiceMode === 'answer' ? '' : result.hint;
    renderAnswerFeedback(part('feedback'),result.status,detail);
    part('result').hidden = result.status !== 'correct';
    const preview = part('preview');
    if (key==='tile') {
      preview.hidden = !part('result').hidden;
      if (preview.hidden || help.hidden) {
        preview.open = false;
        limit.form.before(panel.querySelector('figure'));
      }
    }
    part('steps').hidden = practiceMode !== 'practice';
    if (limit) {
      limit.value = work.limitAnswer;
      showLimit(work.limitAnswer,work.limitChecked,row);
    }
    if (result.status === 'correct') draw(row);
  }
  input.addEventListener('input', () => {
    updateDraft({answer:input.value,status:'idle',...(key==='tile'?blankLimit:{})});
    editFeedback(part('feedback'),()=>render(activeWork()));
  });
  input.form.addEventListener('submit', event => {
    event.preventDefault();
    const result = assess(input.value,storyData(activeWork()));
    const changes = {answer:input.value,status:result.status};
    if (key==='tile') {
      const shown = practiceMode==='practice' && result.status==='incorrect' && result.hint;
      changes.progressRef = evidence.check(result,shown ? ['side'] : []);
    }
    updateDraft(changes);
    render(activeWork(),result);
    learningAnalytics?.action('check-answer');
  });
  limit?.addEventListener('invalid', event=>{
    event.preventDefault();
    renderAnswerFeedback(part('limit-feedback'),'empty','Izvēlies papildatbildi.');
    limit.focus();
  });
  limit?.addEventListener('input', () => {
    updateDraft(numericLimit ? {limitAnswer:limit.value,limitChecked:false} : blankLimit);
    editFeedback(part('limit-feedback'),()=>showLimit('',false));
  });
  limit?.form.addEventListener('submit', event => {
    event.preventDefault();
    updateDraft({limitAnswer:limit.value,...(numericLimit ? {limitChecked:true} : {})});
    showLimit(limit.value,true,storyData(activeWork()));
  });
  return {key,title,panel,input,render,set:[[key]],solved:new Set()};
}

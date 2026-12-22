// Each tuple is also the immutable notebook payload. Missing data means the legacy starter.
const storyPools = {
  // [bus, ticket, exact price, cap]
  trip:[[120,4,10,11],[150,3,9,10],...Array.from({length:16},(_,i)=>{
    const n = 12+i, p = 2+i%4, share = 4+i%5;
    return [n*share,p,p+share,p+share+1];
  })],
  // [terrace side, tiles per row, follow-up count]
  tile:[[6,12,72],[8,8,100],[8,10,63],[4,8,36],[6,6,48],[9,12,64],[5,10,80],[10,8,81],
    [3,6,44],[7,10,49],[8,4,50],[6,8,100],[9,6,60],[10,10,25],[4,5,24],[5,4,16]],
  // [first printer, together]. Every second time is integral.
  printer:[[6,4],[8,6],[4,2],[5,4],[6,3],[8,4],[9,6],[10,5],
    [10,8],[12,4],[12,6],[12,8],[12,9],[15,10],[16,8],[18,12]],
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
function newStoryControls(key,panel,anchor,adaptive) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'work-button';
  button.id = key+'-new';
  button.textContent = 'Jauns uzdevums';
  button.addEventListener('click',()=>{
    const row = adaptive ? adaptive.next() : lessonStream(key,storyPools[key]).next();
    series.solved.clear();
    startExercise([key,...row]);
    series.input.focus();
  });
  const help = document.createElement('div');
  help.id = key+'-help';
  if (key==='tile') anchor.before(button,help);
  else anchor.after(button,help);
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'work-button';
  retry.textContent = 'Mēģināt vēlreiz';
  retry.addEventListener('click',()=>{
    // Editing an existing attempt must not consume a new variant or clear a field.
    const work = activeWork();
    adaptive?.edit();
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
// Story exercises use the same check, edit and notebook snapshot flow.
function bindRationalPractice({key, title, inputId, describe, assess, draw, showLimit}) {
  const part = name => document.getElementById(key+'-'+name);
  const panel = part('practice'), input = document.getElementById(inputId);
  const limit = part('limit'), numericLimit = limit instanceof HTMLInputElement;
  const blankLimit = !limit ? {} : {limitAnswer:'',limitStatus:'idle',...(numericLimit ? {limitChecked:false} : {})};

  const adaptive = key==='tile' ? null : bindAdaptivePractice(key,panel,part(key==='trip'?'limit-feedback':'feedback'));
  const help = newStoryControls(key,panel,input.form,adaptive);
  let displayed;
  function render(work,submitted) {
    adaptive?.dismiss();
    const row = storyData(work);
    help.hidden = practiceMode !== 'practice';
    if (displayed!==row) {
      describe(row,panel,help,adaptive);
      const [a,b,c] = row;
      const task = key==='tile' ? 'Terase ir '+a+' × '+a+' m. Atrodi vienas no '+b*b+' plāksnēm malas garumu metros.' :
        key==='printer' ? 'Pirmais printeris viens pats pasūtījumu izdrukā '+a+' h. Abi kopā to paveic '+b+' h. Abi drukā vienmērīgi, un darbu var sadalīt.' :
        'Skolēni vienādi sadala autobusa nomas maksu '+a+' €. Katrs vēl maksā '+b+' € par muzeja biļeti. Kopā vienam skolēnam jāmaksā tieši '+c+' €.';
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
    const result = submitted ?? (work.kind==='saved' || work.status==='idle' ?
      {status:work.status,hint:work.status==='idle' ? '' : work.checkedHint} : assess(work.answer,row));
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
    adaptive?.edit();
    updateDraft({answer:input.value,status:'idle',...blankLimit});
    editFeedback(part('feedback'),()=>render(activeWork()));
  });
  input.form.addEventListener('submit', event => {
    event.preventDefault();
    const work = activeWork();
    const result = assess(input.value,storyData(work));
    const changes = {answer:input.value,status:result.status,checkedHint:result.hint ?? ''};
    if (key==='tile') {
      const shown = practiceMode==='practice' && result.status==='incorrect' && result.hint;
      changes.progressRef = evidence.check(result,shown ? ['side'] : []);
    }
    updateDraft(changes);
    render(activeWork(),result);
    if (key==='printer') adaptive.checked(work,result,input.value);
    learningAnalytics?.action('check-answer');
  });
  limit?.addEventListener('invalid', event=>{
    event.preventDefault();
    renderAnswerFeedback(part('limit-feedback'),'empty','Izvēlies papildatbildi.');
    limit.focus();
  });
  limit?.addEventListener('input', () => {
    if (key==='trip') adaptive.edit();
    updateDraft(numericLimit ? {...blankLimit,limitAnswer:limit.value} : blankLimit);
    editFeedback(part('limit-feedback'),()=>showLimit('',false));
  });
  limit?.form.addEventListener('submit', event => {
    event.preventDefault();
    const work = activeWork();
    const result = showLimit(limit.value,true,storyData(work));
    // Keep the original secondary verdict for read-only notebook cards.
    updateDraft({limitAnswer:limit.value,limitStatus:result?.status ?? 'idle',...(numericLimit ? {limitChecked:true} : {})});
    if (key==='trip') adaptive.checked(work,result,limit.value);
  });
  return {key,title,panel,input,render,set:[[key]],solved:new Set()};
}

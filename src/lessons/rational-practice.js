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
    ...[4,5,6,7,8,9,11].map(c=>[3,c])]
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
    startExercise(taskData(activeWork()));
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
  const saveStatus = part('save-status');
  const blankLimit = !limit ? {} : numericLimit ? {limitAnswer:'',limitChecked:false} : {limitAnswer:''};

  const help = newStoryControls(key,panel,input.form);
  let displayed;
  function render(work) {
    const row = storyData(work);
    help.hidden = practiceMode !== 'practice';
    if (displayed!==row) {
      describe(row,panel,help);
      displayed = row;
    }
    input.value = work.answer;
    const result = work.status === 'idle' ? {status:'idle'} : assess(work.answer,row);
    const detail = result.status === 'incorrect' && practiceMode === 'answer' ? '' : result.hint;
    renderAnswerFeedback(part('feedback'),result.status,detail);
    part('result').hidden = result.status !== 'correct';
    part('steps').hidden = practiceMode !== 'practice';
    part('save').disabled = !['incorrect','correct'].includes(result.status);
    saveStatus.textContent = '';
    if (limit) {
      limit.value = work.limitAnswer;
      showLimit(work.limitAnswer,work.limitChecked,row);
    }
    if (result.status === 'correct') draw(row);
  }
  input.addEventListener('input', () => {
    updateDraft({answer:input.value,status:'idle',...blankLimit});
    render(activeWork());
  });
  input.form.addEventListener('submit', event => {
    event.preventDefault();
    updateDraft({answer:input.value,status:assess(input.value,storyData(activeWork())).status});
    render(activeWork());
    learningAnalytics?.action('check-answer');
  });
  limit?.addEventListener(numericLimit ? 'input' : 'change', () => {
    updateDraft(numericLimit ? {limitAnswer:limit.value,limitChecked:false} : blankLimit);
    showLimit('',false);
    saveStatus.textContent = '';
  });
  limit?.form.addEventListener('submit', event => {
    event.preventDefault();
    updateDraft({limitAnswer:limit.value,...(numericLimit ? {limitChecked:true} : {})});
    showLimit(limit.value,true,storyData(activeWork()));
  });
  part('save').addEventListener('click', () => {
    saveAttempt();
    saveStatus.textContent = workStatus.textContent;
  });
  return {key,title,panel,input,render,set:[[key]],solved:new Set()};
}

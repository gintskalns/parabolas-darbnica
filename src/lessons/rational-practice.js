// Story exercises use the same check, edit and notebook snapshot flow.
function bindRationalPractice({key, title, inputId, assess, draw, showLimit}) {
  const part = name => document.getElementById(key+'-'+name);
  const panel = part('practice'), input = document.getElementById(inputId);
  const limit = part('limit'), numericLimit = limit instanceof HTMLInputElement;
  const saveStatus = part('save-status');
  const blankLimit = !limit ? {} : numericLimit ? {limitAnswer:'',limitChecked:false} : {limitAnswer:''};

  function render(work) {
    input.value = work.answer;
    const result = work.status === 'idle' ? {status:'idle'} : assess(work.answer);
    const detail = result.status === 'incorrect' && practiceMode === 'answer' ? '' : result.hint;
    renderAnswerFeedback(part('feedback'),result.status,detail);
    part('result').hidden = result.status !== 'correct';
    part('steps').hidden = practiceMode !== 'practice';
    part('save').disabled = !['incorrect','correct'].includes(result.status);
    saveStatus.textContent = '';
    if (limit) {
      limit.value = work.limitAnswer;
      showLimit(work.limitAnswer,work.limitChecked);
    }
    if (result.status === 'correct') draw();
  }
  input.addEventListener('input', () => {
    updateDraft({answer:input.value,status:'idle',...blankLimit});
    render(activeWork());
  });
  input.form.addEventListener('submit', event => {
    event.preventDefault();
    updateDraft({answer:input.value,status:assess(input.value).status});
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
    showLimit(limit.value,true);
  });
  part('save').addEventListener('click', () => {
    saveAttempt();
    saveStatus.textContent = workStatus.textContent;
  });
  return {key,title,panel,input,render,set:[[key]],solved:new Set()};
}

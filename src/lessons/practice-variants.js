// Store mathematical data, never a position in a shuffled catalogue.
// All streams are local and are cleared together with the notebook.
const lessonStreams = new Map();
function lessonStream(key, pool) {
  const name = learningPrefix+'variants.v1.'+key;
  const byId = new Map(pool.map(row => [JSON.stringify(row), row]));
  let state = lessonStreams.get(name);
  try {
    const saved = parseStored(learningStore.getItem(name), 16384);
    if (!state?.memoryOnly && saved && ['recent','used'].every(k => Array.isArray(saved[k]) &&
        saved[k].length <= pool.length && new Set(saved[k]).size === saved[k].length &&
        saved[k].every(id => byId.has(id))) && saved.recent.length && saved.recent.length <= 10 &&
        saved.used.at(-1) === saved.recent.at(-1)) state = saved;
  } catch { /* Continue with the in-memory cycle. */ }
  const first = byId.keys().next().value;
  state ??= {recent:[first],used:[first]};
  lessonStreams.set(name,state);
  return {
    current:() => byId.get(state.recent.at(-1)),
    next(random = Math.random, rank) {
      if (state.used.length === pool.length) state.used = [];
      const available = [...byId.keys()].filter(id => !state.used.includes(id) && !state.recent.includes(id));
      // Alternate square and non-square follow-ups, with eight of each per cycle.
      let options = key === 'tile' ? available.filter(id =>
        Number.isInteger(Math.sqrt(byId.get(id)[2])) === (state.used.length%2 === 1)) : available;
      // Rank only already eligible rows. A tie (including all zeroes) still takes one draw.
      if (rank) {
        const ranks = options.map(id=>rank(byId.get(id)));
        const best = Math.max(...ranks);
        if (best>0) options = options.filter((_,i)=>ranks[i]===best);
      }
      const id = (key.startsWith('guess') || key==='vessels' || key==='train' || key==='box') && state.used.length === 1 && state.recent.length === 1
        ? options[0] : drawItem(options,random);
      state.used.push(id);
      state.recent = [...state.recent.slice(-9),id];
      try { learningStore.setItem(name,JSON.stringify(state)); }
      catch {
        // A failed write must not let an older saved cycle replace the current one.
        state.memoryOnly = true;
        storageWarning.textContent = 'Turpini šajā lapā. Pēc pārlādes variants var mainīties.';
      }
      return byId.get(id);
    }
  };
}

// Explanations use text nodes and never submit or write to the notebook.
function lessonSection(title, lines, reveal=false, evidenceKind) {
  const section = document.createElement('details'), summary = document.createElement('summary');
  summary.textContent = title;
  section.append(summary);
  const rows = Array.isArray(lines) ? lines : [lines];
  const body = document.createElement(rows.length>1 ? 'ol' : 'div');
  for (const text of rows) {
    const row = document.createElement(rows.length>1 ? 'li' : 'p');
    row.textContent = text;
    body.append(row);
  }
  section.append(body);
  if (reveal) section.dataset.solution = '';
  if (evidenceKind) section.dataset.evidence = evidenceKind;
  return section;
}
function lessonSymbols(lines) {
  return lessonSection('Ko nozīmē formulā izmantotie apzīmējumi?', lines, false, 'hint');
}
function lessonPrompt(text) {
  const box = document.createElement('div'), label = document.createElement('strong');
  box.className = 'lesson-prompt';
  label.textContent = 'Tavs uzdevums';
  box.append(label,document.createTextNode(text));
  return box;
}
// The browser restores focus when the student cancels.
// Scope confirmations to this page session. Never store learner input or cancelled requests.
const confirmedSolutions = new Set();
function confirmSolution(identity) {
  const key = JSON.stringify(identity);
  if (confirmedSolutions.has(key)) return true;
  if (!window.confirm('Šajā skatā būs redzams risinājums. Vai vēlies to atvērt? Izvēlies «Atcelt», lai turpinātu patstāvīgi.')) return false;
  confirmedSolutions.add(key);
  return true;
}
function lessonHelp(host, rule, example, question, reason, solution, symbols) {
  const help = lessonSection('Špikeris',rule,false,'sheet');
  if (symbols) help.append(lessonSymbols(symbols));
  help.append(lessonSection('Cits piemērs',example,false,'example'));
  if (solution) help.append(lessonSection('Šī uzdevuma aprēķins',solution,true,'reveal'));
  const compare = lessonSection('Pārrunājiet klasē',question);
  compare.append(lessonSection('Pamatojums',reason,true));
  host.replaceChildren(help,compare);
}
document.addEventListener('click',event=>{
  const summary = event.target.closest('details[data-solution] > summary');
  if (!summary || summary.parentElement.open) return;
  const section = summary.parentElement;
  const owner = section.parentElement.closest('[id]');
  // Identify the task by its givens, never by an edited answer, button label or graph position.
  const lesson = section.closest('.lesson-guide,.life-variant,dialog,#poly-practice');
  let variant = lesson?.querySelector('.lesson-prompt')?.textContent;
  if (section.closest('#practice-view') && activeWork()) variant = taskData(activeWork());
  if (section.closest('#poly-practice')) variant = [document.getElementById('poly-type').value,
    document.querySelector('#poly-value-form').previousElementSibling.querySelector('.lesson-prompt')?.textContent];
  if (section.closest('#intersection-card')) variant = document.getElementById('intersection-equations').textContent;
  if (section.closest('#sketch-lesson')) variant = document.getElementById('sketch-desc-A').textContent;
  if (section.closest('#basket-lesson')) variant = document.getElementById('basket-target').textContent;
  if (section.closest('#guess-lesson')) variant = document.querySelector('#guess-lesson svg').getAttribute('aria-label');
  if (section.closest('#equation-panel')) variant = activeEquation?.original;
  if (section.closest('#shift-lesson')) variant = document.getElementById('shift-example').value;
  if (section.closest('#rational-life')) variant = document.getElementById('rational-story').value;
  const key = [owner?.id,section.id || summary.textContent,variant];
  if (!confirmSolution(key)) {
    event.preventDefault();
    summary.focus({preventScroll:true});
  }
},true);

function inspectPoint(dot, label, action) {
  dot.setAttribute('role','button');
  dot.setAttribute('tabindex','0');
  dot.setAttribute('aria-label',label);
  dot.style.cursor = 'pointer';
  dot.addEventListener('click',action);
  dot.addEventListener('keydown',event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      action();
    }
  });
}

// Put the question immediately above the fields, independently of open help.
// Keep the original form and input nodes so their focus, values and events survive.
function guideBefore(anchor, question, symbols, steps, example, hint) {
  const panel = document.createElement('div');
  panel.className = 'lesson-guide';
  // In the running activities the task is already written above the fields.
  // Put the optional explanations after the fields in keyboard order too.
  const after = !!anchor.closest('#run-week,#run-pace,#run-reserve,#run-climb');
  const previous = after ? anchor.nextElementSibling : anchor.previousElementSibling;
  if (previous?.classList.contains('lesson-guide')) previous.remove();
  if (hint) panel.append(lessonSection('Špikeris',hint,false,'sheet'));
  if (symbols) panel.append(lessonSymbols(symbols));
  if (example) panel.append(lessonSection('Cits piemērs',example,false,'example'));
  if (steps) panel.append(lessonSection('Aprēķins pa soļiem',steps,true,'reveal'));
  if (question) panel.append(lessonPrompt(question));
  if (after) anchor.after(panel);
  else anchor.before(panel);
  return panel;
}

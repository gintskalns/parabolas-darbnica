const openSketchLesson = (() => {
  const dialog = document.getElementById('sketch-lesson');
  const form = dialog.querySelector('#sketch-form');
  const feedback = dialog.querySelector('#sketch-feedback');
  const example = dialog.querySelector('#sketch-example');
  const repair = dialog.querySelector('#sketch-repair');
  const repairResult = dialog.querySelector('#sketch-repair-result');
  let correctSketch;
  let wrongGraph;
  function resetRepair() {
    repair.hidden = true;
    repair.querySelector('a').hidden = true;
    repair.reset();
    renderAnswerFeedback(repairResult,'idle');
  }
  repair.addEventListener('submit', event => {
    event.preventDefault();
    if (!repair.elements['sketch-fix'].value) {
      renderAnswerFeedback(repairResult, 'empty', 'Izvēlies skices labojumu.');
      return;
    }
    if (repair.elements['sketch-fix'].value !== 'remove') {
      renderAnswerFeedback(repairResult, 'incorrect', 'Pie x = 0 funkcija nav definēta. Kas šķērso y asi?');
      return;
    }
    drawSketch(wrongGraph, correctSketch === 'A' ? 'B' : 'A', false);
    renderAnswerFeedback(repairResult, 'correct', 'Izlabots! Pie y ass zari ir atdalīti.');
    repair.querySelector('a').hidden = false;
    repair.querySelector('button').disabled = true;
    repair.querySelector('select').disabled = true;
  });

  function drawSketch(svg, letter, connected) {
    const view = {xMin:-3, xMax:3, yMin:-3, yMax:3};
    const plotX = x => 80 + 22*x;
    const plotY = y => 76 - 22*y;
    const grid = svgElement('g', {opacity:0.45});
    drawGrid(grid, plotX(-3), plotY(3), 132, 132, 6, 6, 1, 1);
    const description = connected ? 'Starp abiem zariem ir nogrieznis, kas šķērso y asi.' : 'Starp abiem zariem pie y ass ir atstarpe.';
    const axes = svgElement('g', {fill:'var(--axis-label)', 'font-size':13});
    axes.append(svgElement('path', {d:'M14 76 H146 M80 142 V10', fill:'none', stroke:'var(--axis)', 'stroke-width':1.5}),
      svgElement('text', {x:146, y:70}, 'x'), svgElement('text', {x:68, y:0}, 'y'),
      svgElement('text', {x:plotX(2), y:91, 'text-anchor':'middle'}, '2'),
      svgElement('text', {x:75, y:plotY(2)+4, 'text-anchor':'end'}, '2'));
    const curve = svgElement('g', {fill:'none', stroke:'var(--hyperbola)', 'stroke-width':2.8, 'stroke-linecap':'round'});
    for (const sign of [-1, 1]) {
      curve.append(svgElement('path', {d:hyperbolaBranch(2, sign, view, plotX, plotY)}));
    }
    // Only the teaching sketch joins the visible ends of the two branches.
    if (connected) {
      curve.append(svgElement('line', {x1:plotX(2/view.yMin), y1:plotY(view.yMin),
        x2:plotX(2/view.yMax), y2:plotY(view.yMax)}));
    }
    svg.replaceChildren(svgElement('desc', {id:'sketch-desc-'+letter}, description), grid, axes, curve);
  }

  function clearFeedback() {
    renderAnswerFeedback(feedback,'idle');
    example.hidden = true;
  }
  form.addEventListener('input',()=>editFeedback(feedback,clearFeedback));
  repair.addEventListener('input',()=>editFeedback(repairResult));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const sketch = form.elements.sketch.value;
    const reason = form.elements.reason.value;
    if (!sketch) renderAnswerFeedback(feedback, 'empty', 'Izvēlies skici A vai B.');
    else if (sketch !== correctSketch) renderAnswerFeedback(feedback, 'incorrect', 'Apskati vietu, kur līnija šķērso y asi. Kāda tur ir x vērtība?');
    else if (!reason) renderAnswerFeedback(feedback, 'empty', 'Skice ir pareiza. Izvēlies arī pamatojumu.');
    else if (reason !== 'division') renderAnswerFeedback(feedback, 'incorrect', 'Skice ir pareiza. Pārbaudi, vai 2 var dalīt ar 0.');
    else {
      renderAnswerFeedback(feedback, 'correct', 'Pareizi!');
      example.hidden = false;
      repair.hidden = false;
      // Keep the original answer while the student edits the other drawing.
      for (const field of form.querySelectorAll('fieldset,button')) field.disabled = true;
    }
  });

  return () => {
    practiceType.value = 'point';
    for (const field of dialog.querySelectorAll('fieldset,button,select')) field.disabled = false;
    resetRepair();
    form.reset();
    clearFeedback();
    correctSketch = Math.random() < 0.5 ? 'A' : 'B';
    guideBefore(form,'Funkcijai y = 2/x izvēlies skici un pamatojumu. Pēc tam izlabo otru skici.',
      ['x ir ievietojamā vērtība. y ir dalījums. Pozitīvais skaitītājs 2 nozīmē, ka x un y zīmes sakrīt.'],
      ['Pie x = 1 iegūst 2, bet pie x = −1 iegūst −2. Zari atrodas pretējos kvadrantos.',
       'Pie x = 0 nevar dalīt. Tāpēc pareiza ir skice '+correctSketch+', kurā zari nav savienoti pāri y asij.',
       'Otrā skicē noņem savienojumu. Abos zaros pārbaudi, ka xy = 2.'],
      'Funkcijai y = −3/x divi pretēju zīmju skaitļi dod reizinājumu −3. Arī tur x ≠ 0.');
    for (const input of form.querySelectorAll('input[name="sketch"]')) {
      const svg = input.closest('label').querySelector('svg');
      if (input.value !== correctSketch) {
        wrongGraph = svg;
        dialog.querySelector('#sketch-fix-label').textContent = 'Kā izlabosi skici ' + input.value + '?';
      }
      drawSketch(svg, input.value, input.value !== correctSketch);
    }
    dialog.showModal();
  };
})();

const openSketchLesson = (() => {
  const dialog = document.getElementById('sketch-lesson');
  const form = dialog.querySelector('#sketch-form');
  const feedback = dialog.querySelector('#sketch-feedback');
  const example = dialog.querySelector('#sketch-example');
  let correctSketch;

  function drawSketch(svg, letter, connected) {
    const view = {xMin:-3, xMax:3, yMin:-3, yMax:3};
    const plotX = x => 80 + 22*x;
    const plotY = y => 76 - 22*y;
    const grid = svgElement('g', {opacity:0.45});
    drawGrid(grid, plotX(-3), plotY(3), 132, 132, 6, 6, 1, 1);
    const description = connected ? 'Starp abiem zariem ir nogrieznis, kas šķērso y asi.' : 'Starp abiem zariem pie y ass ir atstarpe.';
    const axes = svgElement('g', {fill:'var(--axis-label)', 'font-size':13});
    axes.append(svgElement('path', {d:'M14 76 H146 M80 142 V10', fill:'none', stroke:'var(--axis)', 'stroke-width':1.5}),
      svgElement('text', {x:146, y:70}, 'x'), svgElement('text', {x:68, y:13}, 'y'),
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
    feedback.textContent = '';
    example.hidden = true;
  }
  form.addEventListener('change', clearFeedback);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const sketch = form.elements.sketch.value;
    const reason = form.elements.reason.value;
    if (!sketch) feedback.textContent = 'Izvēlies skici A vai B.';
    else if (sketch !== correctSketch) feedback.textContent = 'Apskati vietu, kur līnija šķērso y asi. Kāda tur ir x vērtība?';
    else if (!reason) feedback.textContent = 'Skice ir pareiza. Izvēlies arī pamatojumu.';
    else if (reason !== 'division') feedback.textContent = 'Skice ir pareiza. Pārbaudi, vai 2 var dalīt ar 0.';
    else {
      feedback.textContent = 'Pareizi!';
      example.hidden = false;
    }
  });

  return () => {
    practiceType.value = 'point';
    form.reset();
    clearFeedback();
    correctSketch = Math.random() < 0.5 ? 'A' : 'B';
    for (const input of form.querySelectorAll('input[name="sketch"]')) {
      drawSketch(input.closest('label').querySelector('svg'), input.value, input.value !== correctSketch);
    }
    dialog.showModal();
  };
})();

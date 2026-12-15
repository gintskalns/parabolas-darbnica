// In y = 2/(x − h) + k the two translations also give the two asymptotes.
function makeShiftExample(h, k) {
  const denominator = 'x ' + (h < 0 ? '+ ' : '− ') + Math.abs(h);
  const formula = 'y = 2/(' + denominator + ') ' + (k < 0 ? '− ' : '+ ') + Math.abs(k);
  const at = x => 2 / (x - h) + k;
  return {h, k, denominator, formula, at};
}

const openShiftLesson = (() => {
  const dialog = document.getElementById('shift-lesson');
  const examplePicker = dialog.querySelector('#shift-example');
  const fields = [dialog.querySelector('#shift-x'), dialog.querySelector('#shift-y')];
  const examples = [makeShiftExample(1, 3), makeShiftExample(-2, -1)];
  const solution = dialog.querySelector('#shift-solution');
  let checked = false;
  for (const example of examples) examplePicker.add(new Option(example.formula));

  function readField(field) {
    try {
      const exact = parseLocalizedDecimal(field.value);
      return {exact, value:decimalFinite(exact)};
    } catch {
      return {value:NaN};
    }
  }

  function draw(example, x, y) {
    // Keep a readable scale around the lesson, expanding it for a student's more distant line.
    const extent = value => {
      const end = 6 * Math.max(1, Math.ceil(Math.abs(value) / 6));
      return Number.isFinite(600 * end) ? end : 6;
    };
    const requestedX = extent(x), requestedY = extent(y);
    const {plotX, plotY, xMax:right, yMax:top} = drawExampleAxes('shift', {
      xMin:-requestedX, xMax:requestedX, yMin:-requestedY, yMax:requestedY, xStep:requestedX/3, yStep:requestedY/3,
      xLabel:'arguments', yLabel:'vērtība'
    });
    const {h,k} = example;
    // Draw the two unshifted branches in (u,v), then translate each point back to (x,y).
    const view = {xMin:-right-h, xMax:right-h, yMin:-top-k, yMax:top-k};
    dialog.querySelector('#shift-branches').replaceChildren(...[-1,1].map(side =>
      svgElement('path', {d:hyperbolaBranch(2, side, view, u => plotX(u+h), v => plotY(v+k))})
    ));

    const guides = dialog.querySelector('#shift-guides');
    guides.replaceChildren();
    const labels = [];
    if (Math.abs(x) <= right) {
      const label = 'x = '+exampleNumber(x);
      const anchor = x > 0 ? 'end' : 'start';
      guides.append(svgElement('line', {x1:plotX(x), x2:plotX(x), y1:plotY(top), y2:plotY(-top),
        stroke:'var(--intercept)', 'stroke-width':2, 'stroke-dasharray':'7 4'}),
        svgElement('text', {x:plotX(x)+(x>0?-4:4), y:plotY(y>top/2?-top:top)+(y>top/2?-6:15),
          'text-anchor':anchor, fill:'var(--intercept)'}, label));
      labels.push(label);
    }
    if (Math.abs(y) <= top) {
      const label = 'y = '+exampleNumber(y);
      guides.append(svgElement('line', {x1:plotX(-right), x2:plotX(right), y1:plotY(y), y2:plotY(y),
        stroke:'var(--point-blue)', 'stroke-width':2, 'stroke-dasharray':'3 3'}),
        svgElement('text', {x:plotX(x>0?-right:right)+(x>0?4:-4), y:plotY(y)+(y>top*.85?15:-5),
          'text-anchor':x>0?'start':'end', fill:'var(--point-blue)'}, label));
      labels.push(label);
    }
    dialog.querySelector('#shift-graph-title').textContent = [example.formula, ...labels].join('. ');
  }

  function update() {
    const example = examples[examplePicker.selectedIndex];
    const answers = fields.map(readField);
    draw(example, answers[0].value, answers[1].value);
    const targets = [example.h, example.k];
    const correct = answers.map((answer,i) =>
      Number.isFinite(answer.value) && decimalSame(answer.exact, parseDecimal(String(targets[i]))));
    const complete = checked && correct.every(Boolean);
    dialog.querySelector('[data-next-hyperbola]').hidden = !complete;
    const hints = ['Pie kuras x vērtības '+example.denominator+' ir nulle?',
      'Kurai y vērtībai funkcija tuvojas, kad x kļūst arvien lielāks?'];
    const verdicts = ['Vertikālā taisne ir pareiza.', 'Horizontālā taisne ir pareiza.'];
    fields.forEach((field,i) => {
      field.setAttribute('aria-invalid', String(checked && !correct[i]));
      let note = '';
      if (checked && !complete) {
        note = Number.isFinite(answers[i].value) ? (correct[i] ? verdicts[i] : hints[i]) :
          'Ievadi skaitli laukā '+(i===0?'x.':'y.');
      }
      dialog.querySelector('#'+field.id+'-note').textContent = note;
    });
    const verdict = dialog.querySelector('#shift-verdict');
    if (!checked) renderAnswerFeedback(verdict,'idle');
    else if (complete) renderAnswerFeedback(verdict, 'correct');
    else if (answers.some(answer => !Number.isFinite(answer.value))) {
      const empty = fields.some(field=>!field.value.trim());
      renderAnswerFeedback(verdict, empty?'empty':'invalid', empty?'Aizpildi abas taisņu vērtības.':'Ievadi skaitlisku atbildi atzīmētajā laukā.');
    } else renderAnswerFeedback(verdict, 'incorrect');
  }

  function startExample() {
    const example = examples[examplePicker.selectedIndex];
    const {h,k,denominator} = example;
    const hText = exampleNumber(h), kText = exampleNumber(k);
    const offset = (k < 0 ? ' − ' : ' + ') + Math.abs(k);
    const steps = [
      'Pie x = '+hText+' saucējs '+denominator+' ir nulle. Ar nulli dalīt nevar. Tuvojoties šai vietai, līknes zari kļūst neierobežoti, tāpēc vertikālā asimptota ir x = '+hText+'.',
      ...[10,100].map(distance => 'Pie x = '+exampleNumber(h+distance)+' iegūst y = 2/'+distance+offset+' = '+exampleNumber(example.at(h+distance))+'.'),
      'Palielinoties |x|, daļa 2/('+denominator+') tuvojas nullei. Tāpēc grafiks tuvojas horizontālajai taisnei y = '+kText+'.'
    ];
    solution.querySelector('ol').replaceChildren(...steps.map(text => {
      const item = document.createElement('li');
      item.textContent = text;
      return item;
    }));
    solution.open = false;
    solution.dataset.solution = '';
    guideBefore(document.getElementById('shift-form'),example.formula+'. Norādi vertikālās taisnes x un horizontālās taisnes y vērtību.',
      ['Asimptota ir taisne, kurai līkne neierobežoti tuvojas. Formulā y = 2/(x − h) + k skaitlis h nobīda grafiku horizontāli, k vertikāli.',
       'Saucējs nedrīkst būt nulle. Lieliem |x| daļa tuvojas nullei, tāpēc horizontālo taisni nosaka pieskaitāmais.'],
      null,'Ja y = 2/(x − 5) + 4, tad x = 5 padara saucēju par nulli un y tuvojas 4, kad |x| aug.');
    for (const field of fields) field.value = '';
    checked = false;
    update();
  }

  examplePicker.addEventListener('change', startExample);
  const form = dialog.querySelector('#shift-form');
  form.addEventListener('input', () => {
    checked = false;
    editFeedback(dialog.querySelector('#shift-verdict'),update);
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    checked = true;
    update();
  });
  return () => {
    // Closing the modal returns to the underlying point exercise, including its current attempt.
    practiceType.value = 'point';
    examplePicker.selectedIndex = 0;
    startExample();
    dialog.showModal();
  };
})();

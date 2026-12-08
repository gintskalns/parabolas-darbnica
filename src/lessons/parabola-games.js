const openFormulaGuess = (() => {
  const dialog = document.getElementById('guess-lesson');
  const input = dialog.querySelector('#guess-formula');
  const result = dialog.querySelector('#guess-result');
  // Each pair of roots and the vertex lie on the integer grid at this level.
  const graphs = [[1,2,-1], [-1,1,4], [1,-1,-4], [-1,-2,1]];
  let index = 0, misses = 0, coefficients;

  function draw() {
    const [a,h,k] = graphs[index];
    coefficients = [a,-2*a*h,a*h*h+k];
    const c = coefficients[2];
    const axes = drawExampleAxes('guess', {xMin:-5, xMax:5, yMin:-5, yMax:5,
      xStep:1, yStep:1, xLabel:'arguments', yLabel:'vērtība'});
    const value = x => polynomialValue(coefficients,x);
    const startSlope = 2*a*axes.xMin + coefficients[1];
    dialog.querySelector('#guess-curve').setAttribute('d',
      quadraticStoryPath(axes, axes.xMin, axes.xMax, value, startSlope));
    const points = dialog.querySelector('#guess-points');
    points.replaceChildren();
    for (const [x,y] of [[h,k],[0,c]]) {
      drawExamplePoint(points, axes.plotX(x), axes.plotY(y),
        '(' + exampleNumber(x) + '; ' + exampleNumber(y) + ')');
    }
    input.value = '';
    result.textContent = '';
    misses = 0;
  }
  dialog.querySelector('#guess-form').addEventListener('submit', event => {
    event.preventDefault();
    let sum;
    try {
      const expression = input.value.trim().replace(/^y\s*=\s*/i,'').replaceAll('−','-').replaceAll(',','.');
      sum = readPowerSum(expression,2);
    } catch (error) {
      renderAnswerFeedback(result, 'invalid', input.value.trim() ? error.message : 'Ievadi parabolas formulu.');
      return;
    }
    if (!sum.reciprocal && sum.coefficients.length === 3 &&
        sum.coefficients.every((v,i) => decimalSame(v,parseDecimal(String(coefficients[i]))))) {
      renderAnswerFeedback(result, 'correct');
      return;
    }
    const [a,h,k] = graphs[index];
    const hints = ['Apskati zaru virzienu. Zari vērsti ' + (a>0 ? 'uz augšu.' : 'uz leju.'),
      'Virsotne ir (' + exampleNumber(h) + '; ' + exampleNumber(k) + '). Kādai jābūt vērtībai pie šī x?',
      'Pārbaudi krustpunktu ar y asi. Pie x = 0 jāiegūst ' + exampleNumber(coefficients[2]) + '.'];
    renderAnswerFeedback(result, 'incorrect', hints[Math.min(misses++,hints.length-1)]);
  });
  dialog.querySelector('#guess-next').addEventListener('click', () => {
    index = (index+1) % graphs.length;
    draw();
    input.focus();
  });
  return () => { index = 0; draw(); dialog.showModal(); };
})();

const openBasketLesson = (() => {
  const dialog = document.getElementById('basket-lesson');
  const level = dialog.querySelector('#basket-level');
  const pField = dialog.querySelector('#basket-p'), qField = dialog.querySelector('#basket-q');
  const curve = dialog.querySelector('#basket-curve'), points = dialog.querySelector('#basket-points');
  const result = dialog.querySelector('#basket-result');
  const distances = [8,6,10];
  let frame, basketX, axes, ball;

  function position(x,y) {
    ball.setAttribute('cx', axes.plotX(x));
    ball.setAttribute('cy', axes.plotY(y));
  }
  function drawCourt(endHeight = 2) {
    cancelAnimationFrame(frame);
    axes = drawExampleAxes('basket', {xMin:-1, xMax:basketX+1, yMin:Math.min(0,Math.floor(endHeight)-1), yMax:9,
      xStep:1, yStep:1, xLabel:'attālums', yLabel:'augstums'});
    points.replaceChildren();
    curve.removeAttribute('d');
    result.textContent = '';
    const x = axes.plotX(basketX), y = axes.plotY(2);
    points.append(svgElement('circle', {cx:axes.plotX(0),cy:y,r:3,fill:'var(--axis)'}),
      svgElement('path', {d:'M'+(x-8)+' '+y+' h16 l-4 9 h-8 z',fill:'none',stroke:'var(--axis)','stroke-width':2}));
    ball = svgElement('circle', {r:5,fill:'#ed812a',stroke:'var(--axis)','stroke-width':1.5});
    points.append(ball);
    position(0,2);
  }
  function progress() {
    [...level.options].forEach((option,i) => {
      let solved = false;
      try { solved = localStorage.getItem(learningPrefix+'basket.'+i) === '1'; } catch { /* Optional storage. */ }
      option.textContent = (i+1) + '. līmenis' + (solved ? ' · trāpīts' : '');
    });
  }
  function startLevel() {
    basketX = distances[level.selectedIndex];
    const middle = basketX/2;
    pField.replaceChildren(...[middle-1,middle,middle+1].map(n=>new Option(String(n),String(n))));
    pField.value = String(middle+1);
    qField.value = '7';
    dialog.querySelector('#basket-target').textContent = 'Met no (0; 2). Grozs ir punktā (' + basketX + '; 2).';
    drawCourt();
  }
  dialog.querySelector('#basket-form').addEventListener('submit', event => {
    event.preventDefault();
    const p = Number(pField.value), q = Number(qField.value);
    const a = (2-q)/(p*p);
    const value = x => a*(x-p)**2 + q;
    const height = value(basketX), difference = height-2;
    drawCourt(height);
    curve.setAttribute('d',quadraticStoryPath(axes,0,basketX,value,-2*a*p));
    points.prepend(svgElement('line', {x1:axes.plotX(p), x2:axes.plotX(p), y1:axes.plotY(0), y2:axes.plotY(q),
      stroke:'var(--axis)', 'stroke-dasharray':'4 4'}));
    drawExamplePoint(points,axes.plotX(p),axes.plotY(q),'(' + p + '; ' + q + ')');
    function finish() {
      position(basketX,height);
      if (Math.abs(difference) <= 0.3) {
        renderAnswerFeedback(result, 'correct', 'Trāpījums! Sākumpunkts un grozs ir vienādā attālumā no simetrijas ass x = ' + p + '.');
        try { localStorage.setItem(learningPrefix+'basket.'+level.selectedIndex,'1'); } catch { /* Optional storage. */ }
        progress();
      } else {
        const format = n => exampleNumber(Number(n.toFixed(2)));
        renderAnswerFeedback(result, 'incorrect', 'Garām! Pie groza bumbas augstums ir ' + format(height) + ' — ' +
          format(Math.abs(difference)) + ' vienības par ' + (difference>0 ? 'augstu.' : 'zemu.') + ' Maini virsotni un mēģini vēlreiz.');
      }
    }
    if (document.documentElement.dataset.motion === 'off') { finish(); return; }
    const start = performance.now();
    function fly(now) {
      if (!dialog.open) return;
      const t = Math.min(1,(now-start)/850);
      if (t >= 1 || document.documentElement.dataset.motion === 'off') { finish(); return; }
      const x = basketX*t;
      position(x,value(x));
      frame = requestAnimationFrame(fly);
    }
    frame = requestAnimationFrame(fly);
  });
  level.addEventListener('change',startLevel);
  for (const field of [pField,qField]) field.addEventListener('change',()=>drawCourt());
  dialog.addEventListener('close',()=>cancelAnimationFrame(frame));
  return () => { level.selectedIndex = 0; progress(); startLevel(); dialog.showModal(); };
})();

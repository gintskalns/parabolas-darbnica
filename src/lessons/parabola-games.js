const openFormulaGuess = (() => {
  const dialog = document.getElementById('guess-lesson');
  const input = dialog.querySelector('#guess-formula');
  const result = dialog.querySelector('#guess-result');
  const level = dialog.querySelector('#guess-level');
  const compare = dialog.querySelector('#guess-compare');
  const levels = [1,2].map(m => {
    const pool = [[m,2,-1],[-m,1,4],[m,-1,-4],[-m,-2,1]];
    for (const a of [m,-m]) for (const h of [-2,-1,0,1,2]) for (const k of [-2,1]) {
      if (!pool.some(row=>sameEquation(row,[a,h,k]))) pool.push([a,h,k]);
    }
    return pool;
  });
  const stream = () => lessonStream('guess'+level.selectedIndex,levels[level.selectedIndex]);
  let coefficients, graph, axes, lastGuess, misses;

  function draw(row = stream().current()) {
    graph = row;
    const [a,h,k] = graph;
    coefficients = [a,-2*a*h,a*h*h+k];
    const c = coefficients[2];
    axes = drawExampleAxes('guess', {xMin:-5, xMax:5, yMin:-5, yMax:5,
      xStep:1, yStep:1, xLabel:'arguments', yLabel:'vērtība'});
    const value = x => polynomialValue(coefficients,x);
    const startSlope = 2*a*axes.xMin + coefficients[1];
    dialog.querySelector('#guess-curve').setAttribute('d',
      quadraticStoryPath(axes, axes.xMin, axes.xMax, value, startSlope));
    const points = dialog.querySelector('#guess-points');
    points.replaceChildren();
    compare.replaceChildren();
    const extra = h && Math.abs(c)<=4 ? [0,c] : [h+(h>0?-1:1),k+a];
    const [u,v] = extra, n = exampleNumber, diff = u-h, square = diff*diff;
    const sign = x=>x<0 ? ' − '+n(-x) : x>0 ? ' + '+n(x) : '';
    const term = h ? '(x'+sign(-h)+')²' : 'x²';
    const vertex = (a===1?'':a===-1?'−':n(a))+term+sign(k);
    const expanded = polynomialText(coefficients.map(t=>parseDecimal(String(t))));
    const point = (x,y)=>'('+n(x)+'; '+n(y)+')';
    const vertexPoint = point(h,k), other = point(u,v);
    dialog.querySelector('svg').setAttribute('aria-label','Parabolas virsotne '+vertexPoint+', otrs punkts '+other);
    const task = lessonPrompt('Virsotne ir '+vertexPoint+', otrs punkts ir '+other+'. Uzraksti y kā izteiksmi ar x virsotnes formā vai atverot iekavas.');
    input.form.querySelector('.lesson-prompt')?.remove();
    input.form.prepend(task);
    const steps = [
      'Virsotne ir '+vertexPoint+', tātad h = '+n(h)+' un k = '+n(k)+'. Pie x = h kvadrāts ir nulle, tāpēc y = k.',
      'Ievieto virsotni formulā y = a(x − h)² + k. Iegūst y = a'+term+sign(k)+'.',
      'Punktā '+other+' zinām x un y. Tā kā '+n(u)+' ≠ '+n(h)+', vēlāk nedalīsim ar nulli.',
      n(v)+' = a('+n(u)+sign(-h)+')²'+sign(k)+'. Aizstāj x un y ar otra punkta koordinātām.',
      n(v)+' = '+(square===1?'':square)+'a'+sign(k)+'. Kvadrāts ir ('+n(diff)+') · ('+n(diff)+') = '+square+'.',
      n(v-k)+' = '+(square===1?'':square)+'a. Abām pusēm '+(k<0?'pieskaiti ':'atņem ')+n(Math.abs(k))+'.',
      'a = '+n(v-k)+' ÷ '+square+' = '+n(a)+'. Abas puses dali ar '+square+'. Zari vērsti '+(a>0?'uz augšu.':'uz leju.'),
      'y = '+vertex+'. '+(Math.abs(a)===1?'Reizinātāju 1 var nerakstīt.':'Ievieto atrasto koeficientu a.'),
      h ? 'y = '+(a===1?'':n(a)+' · ')+'(x²'+sign(-2*h)+'x + '+h*h+')'+sign(k)+'. Reizini (x'+sign(-h)+')(x'+sign(-h)+') un saskaiti abus locekļus ar x.' :
        'Tā kā h = 0, jau iegūts x² loceklis bez lineārā locekļa.',
      'y = '+expanded+'. Apvieno līdzīgos locekļus. Pārbaudi abus punktus. f('+n(u)+') = '+n(a)+' · '+square+sign(k)+' = '+n(v)+' un f('+n(h)+') = '+n(k)+'.'
    ];
    // h = 3 is outside both pools, so the example can never be equivalent.
    lessonHelp(dialog.querySelector('#guess-help'),
      'Nolasi virsotni (h; k). Izmanto y = a(x − h)² + k. Ievieto otru punktu, lai atrastu a.',
      'Ja virsotne ir (3; 0) un dots (4; 2), tad 2 = a(4 − 3)² un a = 2. Pārbaude dod 2 · 1² = 2.',
      'Kā pārbaudīt, vai divi pieraksti apraksta vienu parabolu? Ko maina pieskaitīts skaitlis?',
      'Atver iekavas. Salīdzini koeficientus pie katras vienādās pakāpes un brīvos locekļus. Pieskaitot skaitli, visa līkne pārvietojas vertikāli.',
      steps, ['x un y ir izvēlētā punkta horizontālā un vertikālā koordināta.',
        'h ir virsotnes pirmā koordināta uz x ass. Tā nosaka simetrijas asi x = h.',
        'k ir virsotnes otrā koordināta. Nolasi augstumu uz y ass, saglabājot zīmi.',
        'a nosaka zaru virzienu un platumu. To aprēķina no otra punkta, dalot y − k ar (x − h)², ja x ≠ h.']);
    for (const [x,y] of [[h,k],extra]) {
      const left = x===Math.min(h,extra[0]);
      drawExamplePoint(points, axes.plotX(x), axes.plotY(y),
        '(' + exampleNumber(x) + '; ' + exampleNumber(y) + ')',
        {dx:left?-8:8,anchor:left?'end':'start',dy:y>=3?20:-10});
    }
    input.value = '';
    renderAnswerFeedback(result,'idle');
    input.removeAttribute('aria-invalid');
    lastGuess = '';
    misses = 0;
  }
  function readGuess() {
    let sum;
    const expression = input.value.trim().replace(/^y\s*=\s*/i,'').replaceAll('−','-').replaceAll(',','.');
    if (input.value.length>input.maxLength) throw new Error('Formula ir pārāk gara.');
    // Vertex form is deliberately local to this game. Expand using exact decimals.
    const vertex = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+)?)\*?\(x([+-](?:\d+(?:\.\d+)?|\.\d+))?\)(?:²|\^2)([+-](?:\d+(?:\.\d+)?|\.\d+))?$/.exec(expression.replace(/\s+/g,''));
    if (vertex && !/^[+-]?\*/.test(expression)) {
      const a = parseDecimal(/^[+-]?$/.test(vertex[1]) ? vertex[1]+'1' : vertex[1]);
      const offset = parseDecimal(vertex[2] || '0'), k = parseDecimal(vertex[3] || '0');
      const product = decimalMultiply(a,offset);
      sum = {coefficients:[a,decimalTimes(product,2n),decimalAdd(decimalMultiply(product,offset),k)]};
    } else sum = readPowerSum(expression,2);
    if (sum.reciprocal || sum.coefficients.length !== 3 || !sum.coefficients[0].n)
      throw new Error('Ievadi kvadrātfunkciju ar x² vai (x−h)².');
    if (sum.coefficients.some(n=>!Number.isFinite(decimalFinite(n)*1000))) throw new Error(DECIMAL_LIMIT);
    return sum.coefficients;
  }
  function guessPath(numbers) {
    return quadraticStoryPath(axes,axes.xMin,axes.xMax,x=>polynomialValue(numbers,x),2*numbers[0]*axes.xMin+numbers[1]);
  }
  // Draw only the current expression. Checking, hints and grades belong to submit.
  input.addEventListener('input',()=>{
    compare.replaceChildren();
    input.removeAttribute('aria-invalid');
    if (input.value!==lastGuess) misses = 0;
    editFeedback(result);
    if (!input.value.trim()) return;
    let numbers;
    try { numbers = readGuess().map(decimalFinite); }
    catch { return; } // Incomplete expressions have no preview.
    compare.append(svgElement('path',{d:guessPath(numbers),fill:'none',stroke:'var(--point-blue)','stroke-width':2}));
  });
  dialog.querySelector('#guess-form').addEventListener('submit', event => {
    event.preventDefault();
    compare.replaceChildren();
    let terms;
    try {
      if (!input.value.trim()) throw new Error('Ievadi parabolas formulu.');
      terms = readGuess();
    } catch (error) {
      input.setAttribute('aria-invalid','true');
      renderAnswerFeedback(result, 'invalid', error.message);
      return;
    }
    input.removeAttribute('aria-invalid');
    if (terms.every((v,i) => decimalSame(v,parseDecimal(String(coefficients[i]))))) {
      renderAnswerFeedback(result, 'correct');
      return;
    }
    const [a,h,k] = graph;
    const guessed = terms.map(decimalFinite);
    const value = x => polynomialValue(guessed,x);
    // A nonzero quadratic difference cannot vanish at three distinct inputs.
    const exact = x=>terms.reduce((total,c)=>decimalAdd(decimalTimes(total,BigInt(x)),c));
    const x = [h,h+1,h-1].find(x=>!decimalSame(exact(x),parseDecimal(String(polynomialValue(coefficients,x)))));
    const target = polynomialValue(coefficients,x);
    const d = guessPath(guessed);
    compare.append(svgElement('path',{d,fill:'none',stroke:'var(--axis)','stroke-width':2,'stroke-dasharray':'6 4'}),
      svgElement('line',{x1:axes.plotX(x),x2:axes.plotX(x),y1:axes.plotY(target),y2:axes.plotY(value(x)),stroke:'var(--axis)','stroke-width':3}),
      svgElement('rect',{x:axes.plotX(x)-4,y:axes.plotY(value(x))-4,width:8,height:8,fill:'var(--axis)'}));
    const hints = ['Apskati zaru virzienu. Zari vērsti ' + (a>0 ? 'uz augšu.' : 'uz leju.'),
      'Virsotne ir (' + exampleNumber(h) + '; ' + exampleNumber(k) + '). Kādai jābūt vērtībai pie šī x?',
      'Pārbaudi krustpunktu ar y asi. Pie x = 0 jāiegūst ' + exampleNumber(coefficients[2]) + '.'];
    // Repeated checks of one unchanged answer still advance the original hints.
    lastGuess = input.value;
    renderAnswerFeedback(result, 'incorrect', hints[Math.min(misses++,hints.length-1)]+
      ' Pie x = '+exampleNumber(x)+' tava pārtrauktā līkne dod '+workedDecimal(exact(x)).replace('.',',')+', dotā — '+exampleNumber(target)+'.');
  });
  dialog.querySelector('#guess-next').addEventListener('click', () => {
    draw(stream().next());
    input.focus();
  });
  level.addEventListener('change',()=>draw());
  return () => { draw(); dialog.showModal(); };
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
    renderAnswerFeedback(result,'idle');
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
      try { solved = learningStore.getItem(learningPrefix+'basket.'+i) === '1'; } catch { /* Optional storage. */ }
      option.textContent = (i+1) + '. līmenis' + (solved ? ' · trāpīts' : '');
    });
  }
  function startLevel() {
    basketX = distances[level.selectedIndex];
    const middle = basketX/2;
    pField.replaceChildren(...[middle-1,middle,middle+1].map(n=>new Option(String(n),String(n))));
    pField.value = String(middle+1);
    qField.value = '7';
    guideBefore(pField.form,'No (0; 2) trāpi grozā ('+basketX+'; 2). Izvēlies virsotnes p un q zīmējuma vienībās.',
      ['x ir horizontālais attālums, y ir augstums. Virsotne (p; q) nosaka simetrijas asi x = p un metiena augstāko punktu.',
       'No sākuma augstuma 2 formulā y = a(x − p)² + q iegūst 2 = ap² + q. Tāpēc a = (2 − q)/p², ja p ≠ 0.'],
      ['Abi gali ir vienā augstumā, tāpēc ass ir vidū. p = '+basketX+' ÷ 2 = '+middle+'.',
       'Gan pie x = 0, gan pie x = '+basketX+' kvadrāts (x − p)² ir '+middle*middle+'.',
       'Tāpēc abos galos y = (2 − q) + q = 2. Der visi piedāvātie q virs 2. Mainās loka augstums, bet abi galapunkti paliek vietā.'],
      'Ja grozs atrodas 14 vienības tālu, tad p = 7. Abi gali ir tieši 7 vienības no ass.','Kur ir viduspunkts starp startu un grozu?');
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
        try { learningStore.setItem(learningPrefix+'basket.'+level.selectedIndex,'1'); } catch { /* Optional storage. */ }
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
  for (const field of [pField,qField]) field.addEventListener('input',()=>editFeedback(result,()=>drawCourt()));
  dialog.addEventListener('close',()=>cancelAnimationFrame(frame));
  return () => { level.selectedIndex = 0; progress(); startLevel(); dialog.showModal(); };
})();

// A drill is intentionally separate from the open work. Its lifetime ends
// on reload, lesson reset or revocation. No learner data leaves the dialog.
const runningCoach = (() => {
  const root = document.getElementById('run-coach');
  const $ = (key) => document.getElementById('rc-' + key);
  const keys = ['week', 'pace', 'reserve', 'climb', 'checkpoint', 'hill'];
  const sessions = new Map();
  let model, subject, state, example, lesson, chartModel;
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  function say(key, msg, bad = false) {
    $(key).textContent = msg;
    $(key).classList.toggle('bad', bad);
  }
  function textNode(parent, tag, s, cls) {
    const node = document.createElement(tag);
    node.textContent = s;
    if (cls) node.className = cls;
    parent.append(node);
    return node;
  }
  function rich(key, text) {
    const parent = $(key);
    parent.replaceChildren();
    for (const piece of text.split(/(<strong>.*?<\/strong>|<br>)/)) {
      if (piece === '<br>') textNode(parent, 'br', '');
      else if (piece.startsWith('<strong>')) textNode(parent, 'strong', piece.slice(8, -9));
      else parent.append(piece);
    }
  }
  function fresh(i) {
    return {
      i,
      pos: 0,
      revealed: false,
      raw: [],
      picks: [],
      hint: false,
      helped: false,
      first: null,
      plot: false,
      slider: null,
      solution: false,
      offer: false,
      msg: '',
      bad: false
    };
  }
  function initialIndex(k) {
    const work = activeWork();
    if (work.running !== keys[k]) return 0;
    if (k === 0)
      return Math.max(
        0,
        trainingWeeks.findIndex((w) => w.id === work.weekVariant)
      );
    if (k === 5)
      return Math.max(
        0,
        storyPools.hill.findIndex((row) => same(row, work.variantV1))
      );
    return 0;
  }
  function enter(k) {
    const { topics, titles, lessonFor } = model;
    subject = k;
    if (!sessions.has(k)) {
      const i = initialIndex(k);
      sessions.set(k, { ...model.session(k, i), example: fresh(i) });
    }
    state = sessions.get(k);
    example = state.example;
    lesson = lessonFor(k, example.i);
    for (const [j, b] of [...$('switcher').children].entries()) b.setAttribute('aria-pressed', String(j === k));
    say('kicker', 'Nr. ' + (21 + k) + '  /  ' + topics[k]);
    say('title', titles[k]);
    $('mini').firstElementChild.setAttribute('href', '#task-art-' + (21 + k));
    rich('prompt', lesson.prompt);
    $('formula').hidden = !lesson.formula;
    rich('formula', lesson.formula || '');
    if (lesson.note) textNode($('formula'), 'small', lesson.note);
    $('context').replaceChildren();
    if (lesson.table) {
      const table = textNode($('context'), 'table', '');
      table.setAttribute('aria-label', 'Treniņi no pirmdienas līdz sestdienai');
      [
        ['Diena', 'Pr', 'Ot', 'Tr', 'Ce', 'Pk', 'Se'],
        ['km', ...lesson.table.map((a) => a[0])],
        ['D+ (m)', ...lesson.table.map((a) => a[1])]
      ].forEach((items, r) => {
        const tr = textNode(table, 'tr', '');
        items.forEach((n, j) => {
          const cell = textNode(tr, j && r ? 'td' : 'th', String(n));
          if (!j || !r) cell.scope = r ? 'row' : 'col';
        });
      });
    }

    $('confirm').hidden = true;
    $('explain').open = example.solution;
    $('solution').replaceChildren();
    for (const s of lesson.steps) textNode($('solution'), 'li', s.why);
    drawStep();
    setGraph();
    root.scrollTop = 0;
    $('title').focus({ preventScroll: true });
  }
  function update() {
    ['total', 'right', 'solo'].forEach((id, j) => say(id, state.stats[j]));
    say('focusLabel', lesson.skill + ' · ' + (lesson.focus + 1) + '. solis');
    say('receipt', state.receipt);
    $('offer').hidden = !example.offer;
  }
  function edit() {
    example.msg = '';
    example.bad = false;
    say('feedback', '');
    $('confirm').hidden = true;
  }
  function inputs(s) {
    const area = $('inputs');
    area.replaceChildren();
    $('answerForm').classList.toggle('options', !!s?.choices || s?.type === 'roots');
    if (!s) return;
    if (s.choices || s.type === 'roots') {
      const mult = s.type === 'roots';
      area.className = mult ? 'roots' : 'choices';
      (s.choices || ['0', '1', '2', '3', '4', '5', '6']).forEach((label, j) => {
        const b = textNode(area, 'button', label, 'outline');
        b.type = 'button';
        b.setAttribute('aria-pressed', String(example.picks.includes(j)));
        if (mult) b.setAttribute('aria-label', label + ' km');
        b.onclick = () => {
          if (mult)
            example.picks = example.picks.includes(j)
              ? example.picks.filter((n) => n !== j)
              : [...example.picks, j].sort((a, b) => a - b);
          else example.picks = [j];
          [...area.children].forEach((x, t) => x.setAttribute('aria-pressed', String(example.picks.includes(t))));
          edit();
        };
      });
      return;
    }
    area.className = s.ids ? 'pair' : 'one';
    const temp = s.type === 'tempo',
      time = s.type === 'clock';
    (s.ids || [temp ? 'Temps (min:ss vai decimālminūtes)' : time ? 'Laiks (hh:mm:ss)' : s.title]).forEach(
      (name, j) => {
        const box = textNode(area, 'div', '', 'field'),
          lab = textNode(box, 'label', name),
          wrap = textNode(box, 'div', '', 'number');
        const btn = s.signed ? textNode(wrap, 'button', '±', 'sign') : null;
        const input = textNode(wrap, 'input', '');
        input.id = lab.htmlFor = j ? 'rc-answer2' : 'rc-answer';
        input.type = 'text';
        input.autocomplete = 'off';
        input.maxLength = 24;
        input.inputMode = temp || time ? 'text' : s.integer ? 'numeric' : 'decimal';
        input.value = example.raw[j] || '';
        input.placeholder = temp ? 'min:ss' : time ? 'hh:mm:ss' : s.ids ? '…' : 'Ievadi skaitli';
        input.setAttribute('aria-describedby', 'rc-given rc-question rc-feedback');
        input.setAttribute('aria-label', name + (s.unit ? ' (' + s.unit + ')' : ''));
        if (s.unit) {
          textNode(wrap, 'span', s.unit, 'unit');
          if (s.unit.length > 3) wrap.classList.add('long');
        }
        input.oninput = () => {
          example.raw[j] = input.value;
          edit();
        };
        if (btn) {
          btn.type = 'button';
          btn.id = 'rc-sign';
          btn.setAttribute('aria-label', 'Mainīt skaitļa zīmi');
          btn.onclick = () => {
            input.value = /^[-−]/.test(input.value) ? input.value.slice(1) : '-' + input.value.replace(/^\+/, '');
            input.oninput();
            input.focus();
          };
        }
      }
    );
  }
  function drawStep() {
    const { titles, shown, pools } = model;
    say('target', 'Tavs uzdevums · ' + (example.i + 1) + '. variants no ' + pools[subject].length);
    const j = example.pos,
      n = lesson.steps.length,
      s = lesson.steps[j];
    $('meter').replaceChildren();
    $('results').replaceChildren();
    say('step', s ? j + 1 + '. solis no ' + n + ' · ' + s.title : n + ' no ' + n + ' soļiem · Atrisināts');
    lesson.steps.forEach((a, t) => {
      textNode($('meter'), 'i', '', t < j ? 'done' : t === j ? 'now' : '');
      if (t < j) textNode($('results'), 'span', (a.ids ? '' : a.title + '  ') + shown(a, a.goal));
    });
    say('given', s && j > 0 ? lesson.desc : '');
    say('question', s ? s.question : 'Visi soļi ir pareizi!');
    $('answerForm').hidden = $('hint').hidden = !s;
    inputs(s);
    $('hintText').hidden = !example.hint;
    $('hint').setAttribute('aria-expanded', String(example.hint));
    say('hintText', s?.hint || '');
    $('following').hidden = !!s || subject === 5;
    say(
      'following',
      subject === 3
        ? 'Papildjautājums · Nr. 25 KP22 →'
        : subject < 5
          ? 'Tālāk · Nr. ' + (subject + 22) + ' ' + titles[subject + 1] + ' →'
          : ''
    );
    say('feedback', s ? example.msg : lesson.summary, example.bad);

    $('explain').querySelector('summary').textContent = s ? 'Parādīt risinājuma soļus' : 'Risinājuma soļi';
    update();
  }
  $('answerForm').onsubmit = (e) => {
    e.preventDefault();
    $('confirm').hidden = true;
    const s = lesson.steps[example.pos];
    if (!s) return;
    const v = model.parse(s, example);
    if (v === null) {
      example.msg =
        {
          pair: s.integer ? 'Ievadi abus apļu skaitus veselos skaitļos no 0.' : 'Ievadi minūtes abos laukos.',
          choose: 'Izvēlies vienu atbildi.',
          roots: 'Atzīmē vismaz vienu kilometra atzīmi.',
          clock: 'Pārbaudi laiku formā hh:mm:ss. Minūtēs un sekundēs jābūt diviem cipariem no 00 līdz 59.',
          tempo: 'Ievadi tempu kā min:ss vai decimālminūtēs.'
        }[s.type] || 'Ievadi skaitli. Daļai izmanto komatu vai punktu.';
      if (subject === 1 && example.pos === 1 && example.raw[0]?.includes(':'))
        example.msg = 'Šeit vajag decimālminūtes. Minūtēm pieskaiti sekunžu skaitu, kas dalīts ar 60.';
      example.bad = true;
      say('feedback', example.msg, true);
      return;
    }
    const ok = same(v, s.goal);

    if (example.pos === lesson.focus) {
      if ($('explain').open) example.helped = true;
      model.observe(state, example, ok);
    }
    if (!ok) {
      example.msg = s.error ? s.error(v) : s.hint;
      if (s.type === 'tempo' && /[.,]/.test(example.raw[0]))
        example.msg = 'Tavs skaitlis decimālminūtēs atbilst tempam ' + model.pace(v) + ' min/km. ' + example.msg;
      example.bad = true;
      say('feedback', example.msg, true);
      update();
      return;
    }
    example.pos++;
    if (example.plot) paint();
    example.msg = 'Pareizi! ' + s.why;
    example.bad = false;
    example.picks = [];
    example.raw = [];
    example.hint = false;
    drawStep();
    const focus = $('inputs').querySelector('input,button') || $('next');
    focus.focus({ preventScroll: true });
    $('feedback').scrollIntoView({ block: 'nearest' });
  };
  $('hint').onclick = () => {
    example.hint = !example.hint;
    example.offer = false;
    update();
    if (example.hint && example.pos === lesson.focus) example.helped = true;
    $('hintText').hidden = !example.hint;
    $('hint').setAttribute('aria-expanded', String(example.hint));
    if (example.hint) $('hintText').scrollIntoView({ block: 'nearest' });
  };

  // Observe disclosure before another interaction can replace the active variant.
  new MutationObserver(() => {
    if (!example) return;
    example.solution = $('explain').open;
    if (example.solution && example.pos <= lesson.focus) example.helped = true;
  }).observe($('explain'), { attributes: true, attributeFilter: ['open'] });
  $('accept').onclick = () => {
    if (!example.hint) $('hint').click();
    else $('dismiss').click();
  };
  $('dismiss').onclick = () => {
    example.offer = false;
    update();
    $('inputs').querySelector('input,button')?.focus();
  };
  function next() {
    state.example = fresh(model.draw(state));
    enter(subject);
  }
  $('next').onclick = () => {
    if (
      example.pos < lesson.steps.length &&
      (example.pos || example.picks.length || example.raw.some((v) => v.trim()))
    ) {
      $('confirm').hidden = false;
      $('keep').focus();
    } else next();
  };
  $('keep').onclick = () => {
    $('confirm').hidden = true;
    $('next').focus();
  };
  $('change').onclick = next;
  $('following').onclick = () => {
    if (subject < 5) enter(subject + 1);
  };
  function setGraph() {
    const m = (chartModel = model.graphModel(subject, example.i)),
      s = $('slider');
    $('plot').hidden = !example.plot;
    $('graph').setAttribute('aria-expanded', String(example.plot));
    s.min = m.min;
    s.max = m.max;
    s.step = m.step;
    s.value = example.slider ?? m.targets[0] ?? m.min;
    say('graphTitle', m.title + ' · ' + (example.i + 1) + '. variants');
    say('slideLabel', m.label);
    say('chartNote', m.note);
    $('chart').replaceChildren();
    say('readout', '');
    if (example.plot) paint();
  }
  function paint() {
    const m = chartModel,
      s = $('slider'),
      x = (example.slider = +s.value),
      y = m.y(x);
    const seq = (n, fn) =>
      Array.from({ length: n + 1 }, (_, j) => {
        const a = m.min + ((m.max - m.min) * j) / n;
        return [a, fn(a)];
      });
    const points = m.points || seq(m.discrete ? m.max : 240, m.y),
      alt = m.alt ? seq(120, m.alt) : [];
    const values = [...points, ...alt].map((p) => p[1]);
    if (m.limit) values.push(m.limit);
    const low = Math.min(...values),
      high = Math.max(...values);
    const step =
      [0.1, 0.2, 0.25, 0.5, 1, 1.5, 2, 3, 4, 5, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100, 150, 200, 250, 300].find(
        (z) => z >= (high - low) / 5
      ) || 400;
    const lo = Math.floor(low / step) * step,
      hi = Math.ceil(high / step) * step;
    const px = (n) => 56 + (378 * (n - m.min)) / (m.max - m.min),
      py = (n) => 178 - (146 * (n - lo)) / (hi - lo);

    const svg = $('chart');
    svg.replaceChildren();
    function shape(tag, attributes) {
      const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
      for (const [attr, value] of Object.entries(attributes)) el.setAttribute(attr, String(value));
      svg.append(el);
      return el;
    }
    const line = (x1, y1, x2, y2, cls = 'grid') => shape('line', { x1, y1, x2, y2, class: cls });
    const text = (x, y, n, anchor = 'middle') => (shape('text', { x, y, 'text-anchor': anchor }).textContent = n);
    const path = (p, cls) =>
      shape('polyline', { class: cls, points: p.map(([a, b]) => px(a) + ',' + py(b)).join(' ') });
    text(7, 18, 'y · ' + m.yt, 'start');
    text(448, 221, 'x · ' + m.xt, 'end');
    for (let v = lo; v < hi + 0.000001; v += step) {
      line(56, py(v), 434, py(v), Math.abs(v) < 1e-8 ? 'axis' : 'grid');
      text(49, py(v) + 5, subject === 4 ? model.clock(Math.round(v * 3600)).slice(0, 5) : model.fmt(v), 'end');
    }
    for (let a = m.min; a < m.max; a += m.ticks) {
      line(px(a), 32, px(a), 178);
      text(px(a), 198, model.fmt(a));
    }
    line(434, 32, 434, 178);
    text(434, 198, model.fmt(m.max));
    line(56, 178, 434, 178, 'axis');
    line(56, 32, 56, 178, 'axis');
    if (m.limit) line(56, py(m.limit), 434, py(m.limit), 'alt');
    if (alt.length) path(alt, 'alt');
    if (m.discrete)
      for (const [a, b] of points) shape('circle', { cx: px(a), cy: py(b), r: 4.3, fill: 'var(--accent-text)' });
    else path(points, 'mark');
    for (const a of m.targets) {
      line(px(a), 178, px(a), py(m.y(a)), 'target-line');
      shape('circle', { cx: px(a), cy: py(m.y(a)), r: 9.5, class: 'target' });
      if (m.alt) shape('circle', { cx: px(a), cy: py(m.alt(a)), r: 6, class: 'target' });
    }
    line(px(x), 178, px(x), py(y), 'guide');
    line(px(x), py(y), 56, py(y), 'guide');
    shape('circle', { cx: px(x), cy: py(y), r: 5.8, class: 'reading' });
    const visible = example.revealed || example.pos > lesson.focus;
    const value = visible ? m.show(x) : 'x = ' + model.fmt(x) + ' ' + m.xt;
    $('reveal').hidden = visible;
    say('readout', value);
    s.setAttribute('aria-valuetext', value);
    const labels = m.targets.map(model.fmt).join(' un ');
    say('chartNote', (labels ? 'Uzdevuma atzīmes (' + labels + ' ' + m.xt + '). ' : '') + m.note);
  }
  $('reveal').onclick = () => {
    example.revealed = true;
    if (example.pos <= lesson.focus) example.helped = true;
    paint();
    $('slider').focus({ preventScroll: true });
  };
  $('slider').oninput = paint;
  $('chart').onclick = (e) => {
    const m = chartModel,
      box = $('chart').getBoundingClientRect(),
      r = (((e.clientX - box.x) / box.width) * 460 - 56) / 378;
    $('slider').value = m.min + Math.min(1, Math.max(0, r)) * (m.max - m.min);
    paint();
  };
  $('graph').onclick = () => {
    example.plot = !example.plot;
    setGraph();
    if (example.plot) $('plot').scrollIntoView({ block: 'nearest' });
  };

  function reset() {
    if (root.open) root.close();
    sessions.clear();
    state = example = lesson = chartModel = null;
    $('explain').open = false;
    for (const id of [
      'inputs',
      'results',
      'solution',
      'hintText',
      'feedback',
      'receipt',
      'chart',
      'readout',
      'context',
      'prompt',
      'formula',
      'target',
      'step',
      'question',
      'given',
      'title',
      'total',
      'right',
      'solo'
    ])
      $(id).replaceChildren();
    $('confirm').hidden = $('offer').hidden = $('plot').hidden = true;
    $('slider').min = '0';
    $('slider').max = '1';
    $('slider').value = '0';
    $('slider').removeAttribute('aria-valuetext');
  }
  function retire() {
    reset();
    for (const box of document.querySelectorAll('.rc-launch')) {
      for (const button of box.querySelectorAll('[data-coach]')) button.disabled = true;
      if (!box.querySelector('.rc-inactive')) {
        const msg = textNode(box, 'span', 'Nodarbība vairs nav aktīva. Sāc jaunu nodarbību.', 'rc-inactive');
        msg.setAttribute('role', 'status');
      }
    }
  }
  function open(k) {
    if (practiceMode !== 'practice') return;
    if (learningStore.revoked) return retire();
    if (learningStore.retiring) {
      document.getElementById('clear-work-status').scrollIntoView({ block: 'center' });
      return;
    }
    if (!model) {
      model = createRunningCoachModel(trainingWeeks, storyPools.hill, {
        hillResults, hillHeight, newAdaptiveSession, adaptiveRank, observeAdaptiveStep
      });
      model.names.forEach((name, j) => {
        const b = textNode($('switcher'), 'button', '');
        b.type = 'button';
        textNode(b, 'span', String(21 + j));
        textNode(b, 'b', name);
        b.setAttribute('aria-label', 'Nr. ' + (21 + j) + ' ' + model.titles[j]);
        b.onclick = () => enter(j);
      });
    }
    root.showModal();
    enter(k);
  }
  for (const button of document.querySelectorAll('[data-coach]')) {
    const k = keys.indexOf(button.dataset.coach);
    button.addEventListener('click', () => open(k));
  }
  $('close').onclick = () => root.close();
  root.addEventListener('close', () => {
    if (example) example.solution = $('explain').open;
  });
  window.addEventListener('pagehide', reset);
  window.addEventListener('storage', () => {
    if (learningStore.revoked) retire();
  });
  window.addEventListener('hashchange', () => {
    if (root.open) root.close();
  });
  return { reset };
})();

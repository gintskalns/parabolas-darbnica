// Both printers work for the same time, so their hourly rates add.
function jointPrintingTime(x) {
 return 1 / (1/6 + 1/x);
}

const tripBusCost = 120, tripTicketPrice = 4;
function tripPrice(students) {
 return tripBusCost/students + tripTicketPrice;
}

// A row must span the full six-metre terrace without cutting any tiles.
function tileSideForRow(tilesPerRow) {
 return 6 / tilesPerRow;
}

const rationalStories = {
 trip: {
  context: 'Autobuss visai klasei maksā 120 €. Muzeja biļete katram skolēnam maksā 4 €.',
  question: 'Ja 10 skolēnu vietā brauks 20, vai cena vienam skolēnam samazināsies uz pusi?',
  choices: ['Jā', 'Nē'], answer: 'Nē',
  equation: 'y = 120/x + 4',
  axes: {xMax:24, yMax:128, xStep:4, yStep:32, xLabel:'Skolēnu skaits', yLabel:'Cena vienam skolēnam (€)'},
  points: Array.from({length:24}, (_, i) => {const x = i+1; return [x, tripPrice(x)];}),
  marked: [10,20],
  steps: ['10 skolēni: 120 ÷ 10 + 4 = 12 + 4 = 16 € katram.',
          '20 skolēni: 120 ÷ 20 + 4 = 6 + 4 = 10 € katram.'],
  reading: 'Punkti (10; 16) un (20; 10) rāda cenu katram skolēnam abās grupās. Puse no 16 € ir 8 €. Uz pusi samazinās tikai maksa par autobusu vienam skolēnam, bet biļete joprojām maksā 4 €. Katrs punkts atbilst veselam skolēnu skaitam.'
 },
 tiles: {
  context: '6 m × 6 m terasi noklāj ar vienādām kvadrātveida plāksnēm bez griešanas. Šuvju platumu šajā modelī neņem vērā.',
  question: 'Ja plāksnes malu dubulto no 0,5 m līdz 1 m, cik reižu mazāk plākšņu vajag?',
  choices: ['Divas reizes', 'Četras reizes', 'Astoņas reizes'], answer: 'Četras reizes',
  equation: 'y = (6/x)² = 36/x²',
  axes: {xMax:2, yMax:160, xStep:0.5, yStep:40, xLabel:'Plāksnes mala (m)', yLabel:'Plākšņu skaits'},
  // The visible window fits 3–12 tiles per row. Generating from that count avoids rounding 6/x.
  points: Array.from({length:10}, (_, i) => {const n = 3+i; return [tileSideForRow(n), n*n];}),
  marked: [0.5,1],
  steps: ['0,5 m mala: rindā ir 6 ÷ 0,5 = 12 plāksnes. Kopā 12 × 12 = 144.',
          '1 m mala: rindā ir 6 ÷ 1 = 6 plāksnes. Kopā 6 × 6 = 36.'],
  reading: 'Punkts (0,5; 144) nozīmē 144 pusmetra plāksnes, bet (1; 36) rāda, ka ar 1 m malu vajag 36 plāksnes. Vajag četras reizes mazāk, jo 144 ÷ 36 = 4. Katrs punkts atbilst malai, ar kuru rindā ietilpst vesels plākšņu skaits.'
 },
 printers: {
  context: 'Pirmais printeris viens pats pasūtījumu izdrukā 6 stundās, otrais — 3 stundās. Abi drukā vienmērīgi, darbu sadala un pabeidz reizē.',
  question: 'Cik ilgā laikā pasūtījums būs gatavs?',
  choices: ['2 h', '4,5 h', '9 h'], answer: '2 h',
  retryHints: {
   '4,5 h': '4,5 h ir abu laiku vidējais. Ātrākais printeris viens pats pabeidz 3 stundās. Kas mainīsies, ja daļu darba pārņems otrs?',
   '9 h': '9 h ir abu laiku summa. Printeri strādā vienlaikus. Vai kopā vajadzēs vairāk vai mazāk par 3 stundām?'
  },
  equation: 'y = 1/(1/6 + 1/x) = 6x/(x + 6)',
  axes: {xMax:12, yMax:5, xStep:3, yStep:1, xLabel:'Otrā printera laiks vienatnē (h)', yLabel:'Abu printeru kopējais laiks (h)'},
  points: [3,6].map(x => [x, jointPrintingTime(x)]),
  marked: [3,6], drawCurve: drawPrinterCurve, labelPosition: {dx:-6, dy:-10, anchor:'end'},
  steps: ['Vienā stundā pirmais printeris izdrukā 1/6 pasūtījuma, bet otrais — 1/3.',
          'Kopā vienā stundā tie izdrukā 1/6 + 1/3 = 1/2 pasūtījuma. Visam pasūtījumam vajag 1 ÷ (1/2) = 2 stundas.',
          'Ja otrajam printerim vienam vajag x stundas, tas stundā izdrukā 1/x pasūtījuma. Abu kopējais laiks ir y = 1/(1/6 + 1/x) = 6x/(x + 6).'],
  reading: 'Punkts (3; 2) rāda, ka ar otro printeri, kas darbu viens paveic 3 stundās, kopā vajag 2 stundas. Punktā (6; 3) divi vienādi printeri 6 stundu darbu sadala uz pusēm un pabeidz 3 stundās. Laiks var būt arī stundas daļa, tāpēc zīmējam līkni. Tukšais aplītis atgādina, ka x > 0.'
 }
};

const rationalLifeCard = document.getElementById('rational-life');
const rationalStory = document.getElementById('rational-story');
const rationalPrediction = document.getElementById('rational-prediction');
const rationalFigure = rationalLifeCard.querySelector('figure');

function closeRationalFigure() {
 if (!rationalFigure.hidden) setExampleGraphView(null);
 rationalFigure.hidden = true;
 const toggle = rationalLifeCard.querySelector('.lesson-guide button');
 if (toggle) toggle.textContent='Aplūkot grafiku';
}

function hideRationalResult() {
 closeRationalFigure();
 renderAnswerFeedback(document.getElementById('rational-verdict'),'idle');
}

function askRationalQuestion() {
 hideRationalResult();
 const story = rationalStories[rationalStory.value];
 document.getElementById('rational-context').textContent = story.context;
 document.getElementById('rational-question').textContent = story.question;
 const guide = guideBefore(rationalPrediction.closest('label'),{
  trip:'Salīdzini cenu vienam skolēnam 10 un 20 cilvēku grupā. Izvēlies, vai tā saruks uz pusi.',
  tiles:'Salīdzini 0,5 m un 1 m plāksnes. Izvēlies, cik reižu samazinās kopējais skaits.',
  printers:'Ja atsevišķi vajag 6 h un 3 h, izvēlies abu printeru koplaiku stundās.'
 }[rationalStory.value],{
  trip:['x ir braucēju skaits, pozitīvs vesels skaitlis. Autobusa maksu dala ar x.','y ir viena skolēna cena eiro. Biļeti pieskaita katram atsevišķi.'],
  tiles:['x ir malas garums metros. Attiecība 6/x dod veselu plākšņu skaitu vienā rindā.','y ir plākšņu kopskaits. Kvadrātā rindu ir tikpat, cik plākšņu katrā rindā.'],
  printers:['x ir otrā printera laiks stundās. Katrs stundā izdrukā daļu no visa darba.','y ir koplaiks stundās. Darba daļas stundā saskaita, tad vienu darbu dala ar summu.']
 }[rationalStory.value],story.steps.concat(story.reading));
 const preview = document.createElement('button');
 preview.className='work-button';
 preview.type='button';
 preview.textContent='Aplūkot grafiku';
 preview.addEventListener('click',()=>{
  if (!rationalFigure.hidden) {
   closeRationalFigure();
  } else if (confirmSolution(['rational',rationalStory.value,'graph'])) {
   displayRationalStory(story);

  }
 });
 guide.prepend(preview);
 rationalPrediction.replaceChildren(new Option('Izvēlies atbildi', ''), ...story.choices.map(text => new Option(text, text)));
}

function drawPrinterCurve(group, {plotX, plotY, xMax, yMax}, a=6) {
 // Translate by a so the curve becomes v = −a²/u. The endpoint stays open.
 const firstX = 1 / (plotX(1) - plotX(0));
 const view = {xMin:a+firstX, xMax:a+xMax, yMin:-a, yMax:yMax-a};
 const d = hyperbolaBranch(-a*a, 1, view, u => plotX(u-a), v => plotY(v+a));
 group.append(svgElement('path', {d, fill:'none', stroke:'var(--accent)', 'stroke-width':2.5}),
  svgElement('circle', {class:'open-endpoint', cx:plotX(0), cy:plotY(0), r:4,
   fill:'var(--surface)', stroke:'var(--accent)', 'stroke-width':2}));
}

function drawRationalStory(story, graphId = 'rational-life') {
 const axes = drawExampleAxes(graphId, {...story.axes,separateUnits:true});
 const {plotX, plotY} = axes;
 const group = document.getElementById(graphId+'-points');
 group.replaceChildren();
 story.drawCurve?.(group, axes);
 for (const [x,y] of story.points) {
  if (story.marked.includes(x)) {
   const label = '('+exampleNumber(x)+'; '+exampleNumber(y)+')';
   // Centre the excursion captions over their points. Right of (20; 10)
   // there is too little space for wider system fonts on Linux.
   const position = story.labelPosition ?? (story === rationalStories.trip
    ? {dx:0, dy:x===10?-22:-15, anchor:'middle'}
    : {dx:12, dy:x===0.5?-2:-12});
   drawExamplePoint(group, plotX(x), plotY(y), label, position);
  } else {
   group.append(svgElement('circle', {cx:plotX(x), cy:plotY(y), r:3, fill:'var(--accent)'}));
  }
 }
}

rationalStory.addEventListener('change', askRationalQuestion);
const rationalVerdict = document.getElementById('rational-verdict');
rationalPrediction.addEventListener('invalid',event=>{
 event.preventDefault();
 renderAnswerFeedback(rationalVerdict,'empty','Izvēlies paredzējumu.');
 rationalPrediction.focus();
});
rationalPrediction.addEventListener('input',()=>editFeedback(rationalVerdict,hideRationalResult));
rationalLifeCard.querySelector('form').addEventListener('submit', event => {
 event.preventDefault();
 const story = rationalStories[rationalStory.value];
 const retryHint = story.retryHints?.[rationalPrediction.value];
 if (retryHint) {
  hideRationalResult();
  renderAnswerFeedback(rationalVerdict,'incorrect',retryHint,false);
  return;
 }

 const correct = rationalPrediction.value === story.answer;
 renderAnswerFeedback(rationalVerdict,correct?'correct':'incorrect',correct?'Pareizi!':'Paredzējums nesakrīt ar aprēķinu.',false);
 if (rationalPrediction.value !== story.answer && !confirmSolution(['rational',rationalStory.value,'graph'])) {
  rationalVerdict.textContent += rationalStory.value==='trip'
    ? ' Vai arī biļetes cena mainās, ja brauc divreiz vairāk skolēnu?'
    : ' Kas notiek ar rindu skaitu un plākšņu skaitu katrā rindā?';
  return;
 }
 displayRationalStory(story);
});
function displayRationalStory(story) {
 const title = rationalStory.selectedOptions[0].textContent;
 // Allow a line break between equal expressions, keeping each fraction together on phones.
 const equation = rationalFigure.querySelector('.graph-equation');
 equation.replaceChildren();
 for (const expression of story.equation.split(' = ')) {
  const part = document.createElement('span');
  part.textContent = expression;
  if (equation.hasChildNodes()) equation.append(' = ');
  equation.append(part);
 }
 document.getElementById('rational-life-title').textContent = title;
 document.getElementById('rational-life-desc').textContent = story.reading;
 rationalFigure.querySelector('.reading').textContent = story.reading;
 rationalFigure.querySelector('ol').replaceChildren(...story.steps.map(step => {
  const item = document.createElement('li');
  item.textContent = step;
  return item;
 }));
 drawRationalStory(story);
 rationalFigure.hidden = false;
 rationalLifeCard.querySelector('.lesson-guide button').textContent='Paslēpt grafiku';
 setExampleGraphView(title);
}
rationalFigure.querySelector('button').addEventListener('click', () => {
 closeRationalFigure();
 rationalLifeCard.open = false;
 rationalLifeCard.querySelector('summary').focus();
 document.getElementById('graph-figure').scrollIntoView({block:'center'});
});
rationalLifeCard.addEventListener('toggle', () => { if (!rationalLifeCard.open) closeRationalFigure(); });
askRationalQuestion();

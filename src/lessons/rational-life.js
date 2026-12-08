// The index is a count: passengers on the bus, or whole tiles along one terrace edge.
const rationalStories = {
 trip: {
  context: 'Autobuss visai klasei maksā 120 €. Muzeja biļete katram skolēnam maksā 4 €.',
  question: 'Ja 10 skolēnu vietā brauks 20, vai cena vienam skolēnam samazināsies uz pusi?',
  choices: ['Jā', 'Nē'], answer: 'Nē',
  equation: 'y = 120/x + 4',
  axes: {xMax:24, yMax:128, xStep:4, yStep:32, xLabel:'Skolēnu skaits', yLabel:'Cena vienam skolēnam (€)'},
  points: Array.from({length:24}, (_, i) => {const x = i+1; return [x, 120/x+4];}),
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
  points: Array.from({length:10}, (_, i) => {const n = 3+i; return [6/n, n*n];}),
  marked: [0.5,1],
  steps: ['0,5 m mala: rindā ir 6 ÷ 0,5 = 12 plāksnes. Kopā 12 × 12 = 144.',
          '1 m mala: rindā ir 6 ÷ 1 = 6 plāksnes. Kopā 6 × 6 = 36.'],
  reading: 'Punkts (0,5; 144) nozīmē 144 pusmetra plāksnes, bet (1; 36) rāda, ka ar 1 m malu vajag 36 plāksnes. Vajag četras reizes mazāk, jo 144 ÷ 36 = 4. Katrs punkts atbilst malai, ar kuru rindā ietilpst vesels plākšņu skaits.'
 }
};

const rationalLifeCard = document.getElementById('rational-life');
const rationalStory = document.getElementById('rational-story');
const rationalPrediction = document.getElementById('rational-prediction');
const rationalFigure = rationalLifeCard.querySelector('figure');

function hideRationalResult() {
 if (!rationalFigure.hidden) setExampleGraphView(null);
 rationalFigure.hidden = true;
 document.getElementById('rational-verdict').textContent = '';
}

function askRationalQuestion() {
 hideRationalResult();
 const story = rationalStories[rationalStory.value];
 document.getElementById('rational-context').textContent = story.context;
 document.getElementById('rational-question').textContent = story.question;
 rationalPrediction.replaceChildren(new Option('Izvēlies atbildi', ''), ...story.choices.map(text => new Option(text, text)));
}

function drawRationalStory(story) {
 const {plotX, plotY} = drawExampleAxes('rational-life', {...story.axes, expandToEqualUnits:false});
 const group = document.getElementById('rational-life-points');
 group.replaceChildren();
 for (const [x,y] of story.points) {
  if (story.marked.includes(x)) {
   const label = '('+exampleNumber(x)+'; '+exampleNumber(y)+')';
   const position = x === 20 ? {dx:0, dy:-12, anchor:'middle'} : {dx:8, dy:-10};
   drawExamplePoint(group, plotX(x), plotY(y), label, position);
  } else {
   group.append(svgElement('circle', {cx:plotX(x), cy:plotY(y), r:3, fill:'var(--accent)'}));
  }
 }
}

rationalStory.addEventListener('change', askRationalQuestion);
rationalPrediction.addEventListener('change', hideRationalResult);
rationalLifeCard.querySelector('form').addEventListener('submit', event => {
 event.preventDefault();
 const story = rationalStories[rationalStory.value];
 const title = rationalStory.selectedOptions[0].textContent;
 document.getElementById('rational-verdict').textContent = rationalPrediction.value === story.answer
  ? 'Pareizi!' : 'Paredzējums nesakrīt ar aprēķinu.';
 rationalFigure.querySelector('.graph-equation').textContent = story.equation;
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
 setExampleGraphView(title);
});
rationalFigure.querySelector('button').addEventListener('click', () => {
 askRationalQuestion();
 rationalLifeCard.open = false;
 rationalLifeCard.querySelector('summary').focus();
 document.getElementById('graph-figure').scrollIntoView({block:'center'});
});
rationalLifeCard.addEventListener('toggle', () => { if (!rationalLifeCard.open) askRationalQuestion(); });
askRationalQuestion();

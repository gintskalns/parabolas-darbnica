// The prepared model and the student's explorer coefficients are independent.
const lifePools = {
  // distance in km, time in hours
  train:[[120,1.5],[150,2],[90,1.5],[105,1.5],[135,1.5],[100,1.25],[140,1.75],[160,2],
    [180,2],[210,3],[240,3],[225,2.5],[200,2.5],[175,2.5],[180,2.25],[220,2.75]],
  // two integer side lengths and an inverse-question flag
  box:[[2,4,0],[1,3,0],[3,7,0],[1,2,0],[1,4,0],[3,4,0],[2,5,0],[1,5,0],
    [3,5,0],[4,5,0],[1,6,0],[2,6,0],[3,6,0],[4,6,1],[2,3,1],[4,7,1],[5,7,1],[5,6,1]],
  // two lengths, number of long vessels, bottle volume
  vessels:[[2,4,2,1],[1,3,2,1],[2,3,2,1],[1,4,2,1],[3,4,2,1],[1,2,2,1],
    [2,3,1,1],[2,3,2,2],[1,3,3,1],[1,4,1,2],[2,4,3,2],[3,4,1,1],
    [1,2,3,2],[2,4,1,3],[1,3,2,3],[3,4,3,3]]
};
const lifeStream = key=>lessonStream(key,lifePools[key]);
function trainExample() {
  const [s,t] = lifeStream('train').current();
  const v = s/t, minutes = (t%1)*60, time = exampleNumber(t);
  const duration = Math.floor(t)+' h'+(minutes?' '+minutes+' min':'');
  const convert = minutes ? minutes+' min = '+minutes+'/60 h = '+exampleNumber(minutes/60)+' h.' :
    t*60+' min = '+t*60+'/60 h = '+t+' h.';
  const other = t+0.5;
  // Choose an exact, readable comparison time for both points.
  const second = [other,t+1,2,2.5,1.5,1,4,1.25,1.75,2.25,2.75,3.5].find(h=>h!==t && Number.isInteger(s/h) && s/h<=120);
  const comparison = s/second;
  const xMax = Math.max(120,comparison+20);
  return {id:'train',title:s+' km brauciens',equation:'y = '+s+'/x, x > 0', k:s,marks:[comparison,v],expected:v,
    question:'Vilcienam jānobrauc '+s+' km tieši '+duration+' laikā. Kāds vidējais ātrums vajadzīgs?',
    relation:'x ir vidējais ātrums v, y ir laiks t. Ceļš s = '+s+' km, t = s/v. Pie v = 0 laiks nav definēts.',
    rule:convert+' Atrodi laiku uz y ass, virzies līdz līknei, tad lejup uz x asi.',
    example:'Ja 84 km veic 1 h 12 min, tad t = 1 + 12/60 = 1,2 h un v = 84 ÷ 1,2 = 70 km/h.',
    questionClass:'Paslēp parakstus. Kā nolasīsi abu punktu ātrumu un laiku?',
    reason:'Pie '+comparison+' km/h vajag '+exampleNumber(s/comparison)+' h. Pie '+v+' km/h vajag '+time+' h. Piemēram, 150 km divās stundās nozīmē 75 km/h.',
    steps:[convert+' Kopā '+duration+' = '+time+' h.',
      'Nepieciešamais ātrums ir '+s+' ÷ '+time+' = '+v+' km/h. Pārbaude: '+v+' × '+time+' = '+s+' km.',
      'No '+time+' h virzies līdz līknei, tad lejup līdz '+v+' km/h. Salīdzini ar punktu ('+comparison+'; '+exampleNumber(s/comparison)+').'],
    view:{xMin:0,xMax,yMin:0,yMax:4,xStep:20,yStep:0.5,xLabel:'Vidējais ātrums v (km/h)',yLabel:'Laiks t (h)'}};
}
function capacityExample(id,row=lifeStream(id).current()) {
  const box = id==='box', [a,b,m,c] = row;
  const inverse = box && !!m;
  const coefficients = box ? [1,0,0,0] : [1,0,m,c];
  const formula = polynomialText(coefficients.map(n=>parseDecimal(String(n))));
  const parts = x=>box ? [x**3] : [x**3,...Array(m).fill(x),c];
  const volume = x=>polynomialValue(coefficients,x);
  const title = box ? 'Kastes tilpums' : ['','','','Trīs','Četru','Piecu'][m+2]+' trauku kopējā ietilpība';
  const steps = [a,b].map(x=>'Pie '+x+' dm: '+(box ? x+' × '+x+' × '+x : parts(x).join(' + '))+' = '+volume(x)+' L.');
  if (inverse) steps.push('Tātad ∛'+volume(b)+' = '+b+' dm.');
  return {id,title,formula,parts,volume,steps,marks:[a,b],expected:inverse?b:volume(b),unit:inverse?'dm':'L',
    question:box ? (inverse ? 'Vienas kastes šķautne ir '+a+' dm. Otras tilpums ir '+volume(b)+' L. Cik gara ir otras kastes šķautne?' :
      'Salīdzini kubus ar '+a+' un '+b+' dm šķautnēm. Pirms skaitļu atsegšanas prognozē lielākās kastes tilpumu.') :
      title+'. Kubam šķautne ir x dm. Gareno trauku skaits ir '+m+', katram garums x dm un šķērsgriezuma laukums 1 dm². Pudelē ir '+c+' L. Salīdzini x = '+a+' un '+b+' dm. Cik litru kopā iegūst pie '+b+' dm?',
    rule:box ? 'Viena kārta ir x reiz x kubiņu. Cik tādu kārtu vajag? Atceries, ka 1 dm³ = 1 L.' :
      'Uzraksti kuba, katra garenā trauka un pudeles tilpumu. Kurš nemainās, mainot x?',
    example:box ? 'Pie 8 dm vienā kārtā ir 64 kubiņi. Astoņās kārtās ir 512 kubiņi jeb 512 L.' :
      'Pie 5 dm ar vienu gareno trauku un 2 L pudeli iegūst 125 + 5 + 2 = 132 L.',
    questionClass:box ? 'Kāpēc trīskārša šķautne dod 27 reizes lielāku tilpumu?' :
      'Pie x = 3 noņem vienu no diviem garenajiem traukiem. Tad atliec to atpakaļ un palielini pudeli līdz 2 L.',
    reason:box ? 'Trīs izmēri katrs pieaug 3 reizes. 3 × 3 × 3 = 27. Pie 2, 3 un 4 dm tilpumi ir 8, 27 un 64 L.' :
      'Četri trauki: 27 + 3 + 3 + 1 = 34 L. Trīs trauki: x³ + x + 1 dod 31 L. Ar otro gareno trauku un 2 L pudeli x³ + 2x + 2 dod 35 L.'};
}

function preparePrediction(card,model) {
  const host = card.querySelector('.life-variant');
  if (!host) return;
  host.hidden = !model;
  if (!model) { host.replaceChildren(); host.dataset.model = ''; return; }
  const key = model.id+'-'+model.question;
  if (host.dataset.model===key) return;
  host.dataset.model = key;
  const help = document.createElement('div'), label = document.createElement('label');
  lessonHelp(help,model.rule,model.example,model.questionClass,model.reason,model.steps.join(' '));
  const field = document.createElement('input'), feedback = document.createElement('p');
  field.inputMode = 'decimal';
  field.maxLength = 128;
  field.autocomplete = 'off';
  feedback.setAttribute('role','status');
  label.append('Mana prognoze ('+(model.unit || 'km/h')+') ',field);
  const check = document.createElement('button'), next = document.createElement('button');
  check.type = next.type = 'button';
  check.textContent = 'Pārbaudīt prognozi';
  next.textContent = 'Jauns uzdevums';
  field.addEventListener('input',()=>{feedback.textContent='';});
  field.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();check.click();}});
  check.addEventListener('click',()=>{
    if (!field.value.trim()) return renderAnswerFeedback(feedback,'empty','Ieraksti prognozi.');
    try {
      const ok = practiceNumberEquals(parsePracticeNumber(field.value),parseDecimal(String(model.expected)));
      renderAnswerFeedback(feedback,ok?'correct':'incorrect',ok?'':model.rule);
    } catch { renderAnswerFeedback(feedback,'invalid','Ievadi skaitli ar komatu vai punktu.'); }
  });
  next.addEventListener('click',()=>{
    if (!card.querySelector('figure').hidden) showExample(card,false);
    lifeStream(model.id).next();
    refreshExampleQuestion(card);
    host.querySelector('input').focus();
  });
  host.replaceChildren(help,label,check,next,feedback);
}

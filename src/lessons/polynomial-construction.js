// The root choices and the scale are saved together as one checked answer.
const polynomialConstruction = (() => {
 const task = {lesson:'roots-and-point-v1'};
 const controls = document.getElementById('poly-construction');
 const simple = document.getElementById('poly-simple-factor');
 const double = document.getElementById('poly-double-factor');
 const scale = document.getElementById('poly-scale');
 const given = {x:0, y:-4};
 const root = -2, repeated = 1;
 const factor = x => '(x ' + (x < 0 ? '+ ' : '− ') + Math.abs(x) + ')';
 const base = coefficientsFromRoots(root,repeated,2);
 const unitHeight = polynomialValue(base,given.x);
 const correctScale = given.y / unitHeight;
 const coefficients = base.map(c => c * correctScale);
 const prompt = 'Trešās pakāpes polinomam ir vienkārša sakne −2 un divkārša sakne 1. Tā grafiks iet caur punktu (0; −4).';
 const formula = 'f(x) = ' + exampleNumber(correctScale) + factor(root) + factor(repeated) + '²';

 function unpack(raw) {
  // Preserve the number field verbatim, including an unfinished or invalid input.
  const [first = '', second = '', ...number] = raw.split(';');
  return {first, second, number:number.join(';')};
 }
 function read() {
  return [simple.value,double.value,scale.value].join(';');
 }
 function render(raw,viewing) {
  const {first,second,number} = unpack(raw);
  simple.value = first;
  double.value = second;
  scale.value = number;
  controls.disabled = viewing;
 }
 function preview(raw) {
  const {first,second} = unpack(raw);
  return prompt+'\nf(x) = a'+(first || '(…)')+(second || '(…)²');
 }
 function describe(raw) {
  const {first,second,number} = unpack(raw);
  return 'Vienkāršās saknes reizinātājs: '+(first || '—')+' · Divkāršās saknes reizinātājs: '+(second || '—')+' · a = '+(number || '—');
 }
 function assess(raw,guided = true) {
  const {first,second,number} = unpack(raw);
  if (!first) return {status:'invalid',hint:'Izvēlies reizinātāju pie saknes −2.'};
  if (first !== factor(root)) return {status:'incorrect',hint:guided ? 'Ievieto −2 izvēlētajā reizinātājā '+first+'. Vai iznāk nulle?' : 'Pārbaudi vienkāršās saknes reizinātāju.'};
  if (!second) return {status:'invalid',hint:'Izvēlies reizinātāju pie divkāršās saknes 1.'};
  if (second !== factor(repeated)+'²') return {status:'incorrect',hint:'Pirmais reizinātājs ir pareizs. '+(guided ? 'Ievieto 1 izvēlētajā reizinātājā. Divkāršajai saknei reizinātājs ir kvadrātā. Vai iznāk nulle?' : 'Pārbaudi divkāršās saknes reizinātāju.')};
  try {
   const a = parsePracticeNumber(number);
   if (practiceNumberEquals(a,parseDecimal(String(correctScale)))) return {status:'correct'};
   if (!guided) return {status:'incorrect',hint:'Abi reizinātāji ir pareizi. Pārbaudi a vērtību.'};
   const height = formatPracticeRatio(decimalTimes(a,BigInt(unitHeight)),a.denominator ?? 1n).replace('.',',');
   return {status:'incorrect',hint:'Abi reizinātāji ir pareizi. Ar tavu a vērtību f(0) = '+height+', bet dotajam punktam vajag −4. Izlabo a.'};
  } catch {
   return {status:'invalid',hint:'Ievadi skaitlisko reizinātāju a.'};
  }
 }
 function showSolution(points,axes,worked,guided) {
  for (const [x,offset] of [[root,{dx:-6,dy:-10,anchor:'end'}],[repeated,{dx:0,dy:-10,anchor:'middle'}],[given.x,{dx:9,dy:15}]]) {
   const y = polynomialValue(coefficients,x);
   drawExamplePoint(points,axes.plotX(x),axes.plotY(y),'('+exampleNumber(x)+'; '+exampleNumber(y)+')',offset);
  }
  const steps = 'Ievieto x = 0 un f(0) = −4. Iegūstam −4 = a·(0 + 2)·(0 − 1)².\n−4 = a·2·1, tātad a = −2.\n';
  worked.textContent = (guided ? steps : '') + '(−2; 0) ir vienkāršā sakne. (1; 0) ir divkāršā sakne. (0; −4) ir dotais punkts, ar kuru noteicām a.';
 }
 return {task,controls,read,render,describe,assess,prompt,preview,formula,coefficients,showSolution};
})();

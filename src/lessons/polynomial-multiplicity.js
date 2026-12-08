// Multiply the simple factor by one copy of the repeated factor per occurrence.
function coefficientsFromRoots(simpleRoot,repeatedRoot,power) {
 let coefficients = [1,-simpleRoot];
 for (let i=0; i<power; i++) {
  const product = [...coefficients,0];
  coefficients.forEach((c,j) => { product[j+1] -= repeatedRoot*c; });
  coefficients = product;
 }
 return coefficients;
}

// The saved lesson ID represents this fixed pair of factored polynomials.
const polynomialMultiplicity = (() => {
 const task = {lesson:'root-multiplicity-v1'};
 const controls = document.getElementById('poly-multiplicities');
 const selects = [];
 const actions = {cross:'Šķērso', touch:'Pieskaras'};
 function model(name, power) {
  const coefficients = coefficientsFromRoots(-2,1,power);
  return {name,power,coefficients,candidates:[-2,1], formula:name+'(x) = (x + 2)(x − 1)'+(power === 2 ? '²' : '³')};
 }
 const curves = [model('A',2),model('B',3)];
 const title = curves.map(curve => curve.formula).join('\n');
 function addChoice(group, prompt, options) {
  const label = document.createElement('label');
  const select = document.createElement('select');
  select.add(new Option('Izvēlies…',''));
  for (const [value,text] of options) select.add(new Option(text,value));
  label.append(prompt,select);
  group.append(label);
  selects.push(select);
 }
 for (const curve of curves) {
  const group = document.createElement('fieldset');
  const legend = document.createElement('legend');
  legend.textContent = curve.name+' polinoms';
  group.append(legend);
  for (const root of curve.candidates) {
   addChoice(group,'Daudzkārtība pie x = '+exampleNumber(root),['1','2','3'].map(n=>[n,n]));
  }
  addChoice(group,'Ko grafiks dara pie x = 1?',Object.entries(actions));
  controls.append(group);
 }
 function render(raw,readOnly) {
  const values = raw.split(';');
  selects.forEach((select,i) => {
   select.value = values[i] || '';
   select.disabled = readOnly;
  });
 }
 function describe(raw) {
  const values = raw.split(';');
  return curves.map(({name},i) => {
   const [simple,repeated,prediction] = values.slice(3*i,3*i+3);
   return name+' · pie −2: '+(simple || '—')+', pie 1: '+(repeated || '—')+' · '+(actions[prediction] || '—');
  }).join('\n');
 }
 function assess(raw,behaviorAtRoots,guided = true) {
  const values = raw.split(';');
  if (values.length !== 6 || values.some(v => !v)) return {status:'invalid', hint:'Izvēlies abu sakņu daudzkārtību un grafika uzvedību katram polinomam.'};
  let correct = true;
  const hints = curves.map((curve,i) => {
   const [simple,repeated,prediction] = values.slice(3*i,3*i+3);
   const problems = [];
   if (simple !== '1') problems.push('Cik reižu reizinājumā ir x + 2?');
   if (repeated !== String(curve.power)) problems.push('Kāda pakāpe ir reizinātājam x − 1?');
   if (prediction !== behaviorAtRoots(curve)[1].expected) {
    problems.push('Kad x pāriet no 0,5 uz 1,5, kā mainās (x − 1)'+(curve.power === 2 ? '²' : '³')+' zīme?');
   }
   if (!problems.length) return curve.name+' — pareizi.';
   correct = false;
   if (!guided) return curve.name+' — pārbaudi '+(simple !== '1' || repeated !== String(curve.power) ? 'daudzkārtību.' : 'grafika uzvedību.');
   return curve.name+' — '+problems.join(' ');
  });
  return {status:correct ? 'correct' : 'incorrect',hint:hints.join(' ')};
 }
 function solution() {
  const rows = curves.map(curve => [0.5,1.5,1].map(x =>
   curve.name+'('+exampleNumber(x)+') = '+exampleNumber(polynomialValue(curve.coefficients,x))).join(', ')+'.');
  return ['Pie x = 0,5 un x = 1,5 reizinātājs x + 2 ir pozitīvs. Kvadrāts (x − 1)² abās pusēs ir pozitīvs, bet kubs (x − 1)³ maina zīmi.',
   ...rows,'Pie −2 abi grafiki šķērso x asi. Pie 1 grafiks A pieskaras asij no augšas, bet B šķērso asi no apakšas uz augšu.'].join('\n');
 }
 return {task,curves,title,controls,render,describe,assess,solution,read:() => selects.map(s => s.value).join(';')};
})();

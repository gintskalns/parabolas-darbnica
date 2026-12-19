const rootOptions = document.getElementById('root-options');
const markRootKinds = document.getElementById('show-root-kinds');
const colorCoefficients = document.getElementById('color-coefficients');
const stopAtRational = document.getElementById('stop-at-rational');
const rootPositions = document.getElementById('root-positions');
const rootPositionList = document.getElementById('root-position-list');
const rootReadout = document.getElementById('root-readout');
const scaleKey = document.getElementById('root-scale-key');
const interceptMarkers = document.getElementById('intercept-markers');
const coefficientTracks = coefficientIds.map(id=>{
  const slider = document.getElementById(id+'-slider');
  const band = svgElement('svg',{id:id+'-band',class:'root-band',viewBox:'-0.5 0 201 13',
    preserveAspectRatio:'none','aria-hidden':'true'});
  const track = slider.parentElement;
  track.append(band);
  const pointer = svgElement('path',{class:'current-tick',d:'M-4 -1H4L0 5Z'});
  return {id,track,band,slider,pointer};
});

// Each band depends only on the OTHER two coefficients. Reuse it for motion
// along that axis. Bound the cache to one row per coefficient.
function mappedPositions(index,coefficients) {
  const track = coefficientTracks[index];
  const key = coefficients.map((d,i)=>i===index?'':d.n+'e'+d.e).join('/');
  if (track.key !== key) {
    track.kinds = coefficientKinds(coefficients,index);
    track.double = doubleRootTargets(coefficients,index);
    track.key = key;
  }
  return track.kinds;
}
function drawCoefficientBand(row) {
  // A typed value may not coincide with any tenth. Never label a rounded
  // slider position as the actual coefficient in that case.
  row.pointer.style.display = document.getElementById(row.id+'-slider-state').hidden ? '' : 'none';
  row.pointer.setAttribute('transform','translate('+Math.round(row.slider.valueAsNumber*10+100)+' 0)');
  if (row.drawn === row.kinds) return;
  const paths = {none:'',irrational:'',other:'',rational:'',double:''};
  // Merge runs rather than laying out 603 individual DOM elements. Rare
  // rational and double-root positions are taller than the background.
  for (let i=0; i<row.kinds.length;) {
    const kind = row.kinds[i];
    let end = i+1;
    while (row.kinds[end] === kind) end++;
    const left = i-0.5, width = end-i;
    const top = {rational:1,irrational:6,double:0,none:9,other:4}[kind];
    paths[kind] += 'M'+left+' '+top+'h'+width+'V13H'+left+'Z';
    i = end;
  }
  row.band.replaceChildren(...Object.entries(paths).filter(([,d])=>d)
    .map(([kind,d])=>svgElement('path',{'data-root-kind':kind,d})),row.pointer);
  // Mark exact tangencies even when neither adjacent tenth is a double root.
  for (const value of row.double.values) {
    if (value.e>=-1 || !withinRootScale(value)) continue;
    const x = decimalNumber(value)*10+100;
    row.band.insertBefore(svgElement('path',{class:'between-ticks','data-root-kind':'double',
      d:'M'+(x-0.35)+' 1h0.7V11h-0.7Z'}),row.pointer);
  }
  row.drawn = row.kinds;
}
function scaleNumber(tick) {
  return tenthsText(tick).replace('-','−').replace('.',',');
}
function rationalPositions(kinds) {
  const positions = [];
  for (let i=0; i<kinds.length; i++) {
    if (!rationalStop(kinds[i])) continue;
    const start = i;
    while (rationalStop(kinds[i+1])) i++;
    if (i-start>2) positions.push('no '+scaleNumber(start-100)+' līdz '+scaleNumber(i-100));
    else for (let j=start;j<=i;j++) positions.push(scaleNumber(j-100));
  }
  return positions.length ? positions.join('; ') : 'nav nevienas pozīcijas';
}
function showRationalPositions() {
  if (!rootPositions.open || !currentScaleAnalysis) return;
  rootPositionList.replaceChildren(...coefficientTracks.map(({id},index)=>{
    const line = document.createElement('p'), label = document.createElement('strong');
    label.textContent = id+' → ';
    line.append(label,rationalPositions(mappedPositions(index,currentScaleAnalysis.coefficients)));
    return line;
  }));
}
function explorerRootValues(analysis,radical,rootValues) {
  const [a,b,c] = analysis.coefficients;
  if (!rootValues.length) return [];
  let exact, rounded;
  if (a.n && analysis.sign>0 && !radical) {
    const form = irrationalForm(analysis.coefficients);
    exact = [0,1].map(i=>exactIrrationalText(form,i));
    const places = Number(precision.value);
    const ordered = [...rootValues].sort((x,y)=>x-y);
    const limit = 1000000000n*decimalPower(places);
    rounded = irrationalUnits(form,places).map((n,i)=>{
      // Ja veselu vienību nav, saglabājam saknes zīmi tāpat kā pārējos rezultātos.
      if(!n || n>=limit || n<=-limit){
        const shown = roundedDecimal(ordered[i]);
        if(shown)return shown.text;
      }
      return places ? rootDecimal(n,places) : mathText(String(n));
    });
  } else {
    const ratios = !a.n ? [exactQuotient(decimalTimes(c,-1n),b)] :
      rationalQuadraticRoots(analysis,radical ?? analysis.D);
    if (a.n>0n) ratios.reverse();
    exact = ratios.map(value=>practiceDecimalCommas(formatPracticeRatio(value,value.denominator)));
    rounded = [...rootValues].sort((x,y)=>x-y).map((value,i)=>{
      const result = roundedDecimal(value);
      return result && !practiceNumberEquals(result.decimal,ratios[i]) ? practiceDecimalCommas(result.text) : '';
    });
  }
  return exact.map((value,i)=>(exact.length===1?'x':['x₁','x₂'][i])+' = '+value+(rounded[i]?' ≈ '+rounded[i]:''));
}
let currentScaleAnalysis;
function renderCoefficientScales(analysis,rootValues,radical) {
  currentScaleAnalysis = analysis;
  refreshFinder();
  const colored = Boolean(analysis && colorCoefficients.checked);
  const marked = Boolean(analysis && markRootKinds.checked);
  scaleKey.hidden = !colored && !marked;
  rootReadout.hidden = !marked;
  rootPositions.hidden = !analysis;
  if (!analysis) rootPositionList.replaceChildren();
  for (const [index,row] of coefficientTracks.entries()) {
    row.track.classList.toggle('is-mapped',colored);
    row.band.style.display = colored ? '' : 'none';
    if (!colored) continue;
    mappedPositions(index,analysis.coefficients);
    drawCoefficientBand(row);
  }
  showRationalPositions();
  refreshStopHint();
  if (!marked) {
    delete interceptMarkers.dataset.rootKind;
    rootReadout.querySelector('.root-numbers').replaceChildren();
    return;
  }
  const {coefficients:[a],sign} = analysis;
  const kind = !a.n ? 'other' : sign<0 ? 'none' : sign===0 ? 'double' : radical ? 'rational' : 'irrational';
  interceptMarkers.dataset.rootKind = rootReadout.dataset.rootKind = kind;
  const title = document.getElementById('root-kind-title').textContent;
  rootReadout.querySelector('strong').textContent = title;
  rootReadout.querySelector('.root-numbers').replaceChildren(...explorerRootValues(analysis,radical,rootValues).map(text=>{
    const span = document.createElement('span');
    span.textContent = text;
    return span;
  }));
  for (const {slider} of coefficientTracks) {
    slider.setAttribute('aria-valuetext',slider.getAttribute('aria-valuetext')+' '+title+'.');
  }
}
rootPositions.addEventListener('toggle',showRationalPositions);
const rootStopHelp = document.getElementById('root-stop-help');
const normalStopHint = rootStopHelp.textContent;
function refreshStopHint() {
  rootStopHelp.hidden = !stopAtRational.checked || !currentScaleAnalysis;
  if (rootStopHelp.hidden) return;
  const index = coefficientIds.indexOf(coefficientChoice.value);
  const kinds = mappedPositions(index,currentScaleAnalysis.coefficients);
  const text = kinds.some(rationalStop) ? normalStopHint :
    'Mainot tikai '+coefficientChoice.value+', šajā skalā nav pozīciju ar racionālām kvadrātvienādojuma saknēm. Izvēlies citu koeficientu.';
  if (rootStopHelp.textContent !== text) rootStopHelp.textContent = text;
}
coefficientChoice.addEventListener('change',refreshStopHint);

// The finder and animation have independent choices. Manual drags use
// their own row, regardless of which coefficient is set to animate.
const finder = document.getElementById('root-finder');
const finderTabs = [...finder.querySelectorAll('.finder-tabs button')];
const finderResult = document.getElementById('finder-result');
const previousRoot = document.getElementById('root-previous');
const nextRoot = document.getElementById('root-next');
const doubleButton = document.getElementById('root-double');
const snapRational = document.getElementById('snap-rational');
const snapDouble = document.getElementById('snap-double');
const inspectScale = document.getElementById('inspect-scale');
const scalePreview = document.getElementById('scale-preview');
let finderIndex = 2, inspectedMark, finderKey;

function scaleText(value) {
  return practiceDecimalCommas(workedDecimal(value,false));
}
function scaleFieldValue(value) {
  const ordinary = workedDecimal(value,false).replace('−','-');
  return ordinary.length<=160 ? ordinary : value.n+'e'+value.e;
}
function finderMessage(text,kind) {
  finderResult.textContent = text;
  finderResult.hidden = !text;
  if (kind) finderResult.dataset.rootKind = kind;
  else delete finderResult.dataset.rootKind;
}
function doubleChoice(target,current) {
  if (target.reason==='any') return current.n ? current : {n:1n,e:0};
  return target.values[current.n>0n ? target.values.length-1 : 0];
}
function refreshFinder() {
  scalePreview.hidden = true;
  inspectedMark = null;
  const key = finderIndex+'/'+inputs.map(field=>field.value).join('/');
  if (key!==finderKey || !currentScaleAnalysis) finderMessage('');
  finderKey = key;
  for (const row of coefficientTracks) {
    const active = Boolean(currentScaleAnalysis && colorCoefficients.checked && inspectScale.checked);
    row.track.classList.toggle('inspectable',active);
    row.hit.hidden = !active;
  }
  const index = finderIndex, id = coefficientIds[index];
  const fields = currentScaleAnalysis?.coefficients;
  const kinds = fields && mappedPositions(index,fields);
  const target = fields && coefficientTracks[index].double;
  const selected = fields && doubleChoice(target,fields[index]);
  const noGreen = fields && !kinds.includes('rational');
  const hint = document.getElementById('finder-fixed');
  hint.classList.toggle('no-green',Boolean(noGreen));
  hint.firstElementChild.textContent = fields ? 'Mainīsies tikai '+id+'.' : 'Ievadi visus trīs koeficientus.';
  for (const [direction,button] of [[-1,previousRoot],[1,nextRoot]]) {
    const tick = fields && adjacentRationalTick(kinds,fields[index],direction);
    button.disabled = tick==null;
    button.querySelector('small').textContent = tick==null ? '—' : id+' = '+scaleNumber(tick);
  }
  doubleButton.disabled = !fields;
  doubleButton.querySelector('small').textContent = selected ? id+' = '+scaleText(selected) : '—';
  finderTabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===index)));
}
function missingDouble(target) {
  if (target.reason==='fraction') {
    const exact = formatPracticeRatio(target.ratio,target.ratio.denominator);
    return coefficientIds[finderIndex]+' = '+exact+'. Šai daļai ir bezgalīgs decimālpieraksts. Noapaļojot D vairs nebūs 0. Izvēlies citu koeficientu.';
  }
  if (target.reason==='radical') return 'b = ±√('+scaleText(target.product)+'). Šīs vērtības ir iracionālas. Lai iegūtu precīzu sakni, izvēlies a vai c.';
  if (target.reason==='negative') return 'b² = 4ac < 0. Reāla skaitļa kvadrāts nevar būt negatīvs. Izvēlies a vai c.';
  if (target.reason==='linear') return 'Ja a = 0, grafiks nav parabola. Vispirms izvēlies a ≠ 0.';
  return 'Šīm b un c vērtībām nav tāda a ≠ 0, kas dotu D = 0. Izvēlies b vai c.';
}
function doubleExplanation(index,analysis) {
  const [a,b,c] = analysis.coefficients;
  const operand = d=>d.n<0n ? '('+scaleText(d)+')' : scaleText(d);
  const squared = operand(b)+'²', product = '4 · '+operand(a)+' · '+operand(c);
  const formula = index===1 ? 'b² = 4ac = '+product+' = '+scaleText(decimalMultiply(b,b)) :
    index===0 && !c.n ? 'Ja b = c = 0, der jebkurš a ≠ 0.' :
    coefficientIds[index]+' = b²/(4'+(index===2?'a':'c')+') = '+squared+'/(4 · '+operand(index===2?a:c)+')';
  const root = exactQuotient(decimalTimes(b,-1n),decimalTimes(a,2n));
  const finite = terminatingCoefficient(root);
  const decimal = finite && root.denominator!==1n ? ' = '+scaleText(finite) : '';
  return 'D = b² − 4ac = 0\n'+formula+(index===1 || (index===0 && !c.n) ? '' : ' = '+scaleText(analysis.coefficients[index]))+
    '\n'+(index===1 ? 'b = '+scaleText(b)+'\n' : '')+'x = −b/(2a) = '+
    practiceDecimalCommas(formatPracticeRatio(root,root.denominator))+decimal+'\nParabola pieskaras x asij.';
}
function applyScaleMark(index,value,kind) {
  if (!currentScaleAnalysis) return;
  const raw = scaleFieldValue(value);
  let analysis;
  try {
    analysis = decimalAnalysis(inputs.map((field,i)=>i===index ? raw : field.value));
  } catch {
    finderMessage(DECIMAL_LIMIT);
    return;
  }
  if (kind==='double' && (!analysis.coefficients[0].n || analysis.sign!==0)) {
    finderMessage('Ar šo vērtību nevar iegūt precīzu divkāršu sakni.');
    return;
  }
  pauseAnimations();
  restoreOwnGraph();
  finderIndex = index;
  inputs[index].value = raw;
  update();
  const id = coefficientIds[index];
  if (kind==='double') {
    finderMessage(doubleExplanation(index,analysis)+(withinRootScale(value)?'':'\nVērtība ir ārpus slīdņa skalas.'),kind);
    if (index===1 && value.n) {
      const other = decimalTimes(value,-1n);
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Otra iespēja · b = '+scaleText(other);
      button.addEventListener('click',()=>applyScaleMark(index,other,kind));
      finderResult.append(button);
    }
  } else if (kind==='rational') {
    const roots = explorerRootValues(analysis,rationalRadical(analysis.D),decimalRoots(analysis));
    finderMessage(id+' = '+scaleText(value)+'\n'+roots.join('\n'),kind);
  }
}
finderTabs.forEach((tab,index)=>tab.addEventListener('click',()=>{
  finderIndex = index;
  refreshFinder();
}));
for (const [button,direction] of [[previousRoot,-1],[nextRoot,1]]) {
  button.addEventListener('click',()=>{
    if (!currentScaleAnalysis) return;
    const fields = currentScaleAnalysis.coefficients;
    const tick = adjacentRationalTick(mappedPositions(finderIndex,fields),fields[finderIndex],direction);
    if (tick!==undefined) applyScaleMark(finderIndex,decimalNormalize(BigInt(tick),-1),'rational');
  });
}
doubleButton.addEventListener('click',()=>{
  if (!currentScaleAnalysis) return;
  pauseAnimations();
  const target = coefficientTracks[finderIndex].double;
  const value = doubleChoice(target,currentScaleAnalysis.coefficients[finderIndex]);
  if (value) applyScaleMark(finderIndex,value,'double');
  else finderMessage(missingDouble(target));
});

function nearbyMark(index,position,inspect) {
  const row = coefficientTracks[index];
  const kinds = mappedPositions(index,currentScaleAnalysis.coefficients);
  // Cap the travel on narrow phones. Never jump across the scale.
  const radius = Math.max(0.05,Math.min(0.5,(inspect?5:9)*20/Math.max(1,row.slider.clientWidth-20)));
  return nearestScaleMark(kinds,inspect || snapDouble.checked ? row.double.values : [],
    position,radius,inspect || snapRational.checked);
}
function inspectMark(index,value) {
  pauseAnimations();
  let analysis;
  try {
    analysis = decimalAnalysis(inputs.map((field,i)=>i===index ? scaleFieldValue(value) : field.value));
  } catch {
    inspectedMark = null;
    scalePreview.hidden = true;
    document.getElementById('input-error').textContent = DECIMAL_LIMIT;
    return;
  }
  const [a,b,c] = analysis.coefficients;
  const radical = a.n && analysis.sign>0 ? rationalRadical(analysis.D) : null;
  const kind = !a.n ? 'other' : analysis.sign<0 ? 'none' : analysis.sign===0 ? 'double' : radical ? 'rational' : 'irrational';
  const title = {other:'a = 0',none:'Nav reālu sakņu',double:'Divkārša sakne',rational:'Divas racionālas saknes',irrational:'Divas iracionālas saknes'};
  const values = !a.n && !b.n ? [c.n?'Nav sakņu':'Visi reālie skaitļi'] : explorerRootValues(analysis,radical,decimalRoots(analysis));
  inspectedMark = {index,value,kind};
  scalePreview.dataset.rootKind = kind;
  scalePreview.hidden = false;
  scalePreview.querySelector('strong').textContent = coefficientIds[index]+' = '+scaleText(value)+' · '+title[kind];
  scalePreview.querySelector('[role=status] div').textContent = values.join('\n');
  document.getElementById('inspect-back').disabled = decimalNumber(value)<=-10;
  document.getElementById('inspect-forward').disabled = decimalNumber(value)>=10;
}
function moveInspection(direction) {
  if (!inspectedMark) return;
  const {index,value} = inspectedMark;
  const row = coefficientTracks[index];
  const positions = row.kinds.map((_,i)=>decimalNormalize(BigInt(i-100),-1));
  positions.push(...row.double.values.filter(v=>v.e< -1 && withinRootScale(v)));
  const compare = (a,b)=>Number(decimalAdd(a,decimalTimes(b,-1n)).n)*direction;
  const next = positions.filter(v=>compare(v,value)>0).sort(compare)[0];
  if (next) inspectMark(index,next);
}
document.getElementById('inspect-back').addEventListener('click',()=>moveInspection(-1));
document.getElementById('inspect-forward').addEventListener('click',()=>moveInspection(1));
document.getElementById('inspect-apply').addEventListener('click',()=>{
  if (!inspectedMark) return;
  const {index,value,kind} = inspectedMark;
  applyScaleMark(index,value,kind);
  coefficientTracks[index].slider.focus({preventScroll:true});
});
document.getElementById('inspect-close').addEventListener('click',()=>{
  if (inspectedMark) coefficientTracks[inspectedMark.index].hit.focus({preventScroll:true});
  inspectedMark = null;
  scalePreview.hidden = true;
});
for (const [index,row] of coefficientTracks.entries()) {
  const hit = document.createElement('button');
  hit.type = 'button';
  hit.className = 'band-hit';
  hit.hidden = true;
  hit.setAttribute('aria-label','Apskatīt koeficienta '+row.id+' skalu');
  hit.setAttribute('aria-controls','scale-preview');
  row.track.append(hit);
  row.hit = hit;
  hit.addEventListener('click',event=>{
    if (!currentScaleAnalysis) return;
    const rect = row.band.getBoundingClientRect();
    const position = event.detail ? Math.max(-10,Math.min(10,((event.clientX-rect.left)/rect.width*201-100.5)/10)) : row.slider.valueAsNumber;
    // Phone taps may be rounded to an integer CSS pixel, enough to land
    // on a neighbouring green tick beside a very narrow blue marker.
    const blue = nearestScaleMark(row.kinds,row.double.values,position,2*20/rect.width,false);
    const mark = blue ?? nearbyMark(index,position,true);
    inspectMark(index,mark?.value ?? decimalNormalize(BigInt(Math.round(position*10)),-1));
  });
  // Leave native input feedback uninterrupted until the thumb is released.
  // A native arrow key already moves a precise tenth. Do not trap it
  // on a previously snapped value. The buttons navigate exact targets.
  let viaKeyboard = false;
  row.slider.addEventListener('keydown',()=>{ viaKeyboard = true; });
  row.slider.addEventListener('pointerdown',()=>{ viaKeyboard = false; });
  row.slider.addEventListener('change',()=>{
    if (viaKeyboard || !currentScaleAnalysis || !(snapRational.checked || snapDouble.checked)) return;
    const mark = nearbyMark(index,row.slider.valueAsNumber,false);
    if (mark) applyScaleMark(index,mark.value,mark.kind);
  });
}
rootOptions.addEventListener('change',event=>{
  if (event.target===inspectScale && inspectScale.checked) colorCoefficients.checked = true;
  if (!colorCoefficients.checked) inspectScale.checked = false;
  document.getElementById('snap-help').hidden = !(snapRational.checked || snapDouble.checked);
  document.getElementById('inspect-help').hidden = !inspectScale.checked;
  update();
});

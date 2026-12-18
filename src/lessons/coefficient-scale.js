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
    rounded = irrationalUnits(form,places).map(n=>places ? rootDecimal(n,places) : String(n).replace('-','−'));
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
rootOptions.addEventListener('change',()=>update());

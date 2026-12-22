// Graph addresses contain a bounded snapshot of the plot, never a lesson record.
// Use the active family explicitly: e.g. a parabola with a=0 is still its own workshop.
const graphSuffix='&skats=';
function graphDestination() {
  if (workshop.dataset.family!=='linear') return graphRoute(workshop.dataset.family);
  return linearActivities.find(item=>item.scene===linearExplorer.scene()).href;
}
function requireGraph(ok) {
  if (!ok) throw new RangeError('Nederīgi grafika dati.');
}
function graphNumbers(list,count,limit) {
  requireGraph(Array.isArray(list) && list.length===count &&
    list.every(v=>Number.isFinite(v) && Math.abs(v)<=limit));
  return list;
}
function plotState(family) {
  if (family==='linear') return linearExplorer.snapshot();
  const {xMin,xMax,yMin,yMax}=bounds();
  const {x,y}=viewport.pan?.anchor ?? viewport.anchor;
  const data={view:[xMin,xMax,yMin,yMax,viewport.level,x,y],digits:precision.value,
    grid:gridToggle.checked,markers:!!viewport.references};
  if (family==='parabola') {
    comparisonAnalysis();
    data.abc=inputs.map(field=>field.value);
    data.point=pointX.value;
    data.roots=markRootKinds.checked;
    data.colors=colorCoefficients.checked;
    data.include=document.getElementById('fit-include-p').checked;
    if (comparisonVisible && savedComparison) data.compare=savedComparison.coefficients.map(c=>c.n+'e'+c.e);
  } else if (family==='hyperbola') {
    requireGraph(kField.getAttribute('aria-invalid')!=='true');
    data.k=kField.value.trim();
  } else {
    // An unsubmitted draft in the input may differ from the curve.
    data.expression=lastPlottedExpression;
    data.term=powerTerm.value;
  }
  return data;
}
function graphLink() {
  try {
    const data=plotState(workshop.dataset.family);
    const url=new URL(location.href);
    const excluded=url.searchParams.getAll('analytics').some(v=>v==='off' || v==='settings');
    url.search=excluded?'?analytics=off':'';
    url.hash=graphDestination()+graphSuffix+encodeURIComponent(JSON.stringify(data));
    if (url.hash.length>16384) return null;
    return url.href;
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}
function graphDecimals(values) {
  requireGraph(Array.isArray(values) && values.length===3 &&
    values.every(v=>typeof v==='string' && /^-?(?:\d+|\d*\.\d+)(?:[eE][+-]?\d+)?$/.test(v)));
  return decimalAnalysis(values);
}
function restorePlot(family,data) {
  if (family==='linear') return linearExplorer.restore(data);
  const [xMin,xMax,yMin,yMax,level,x,y]=graphNumbers(data.view,7,1e12);
  const base={xMin,xMax,yMin,yMax}, anchor={x,y};
  // Equal units, finite grid spacing and the same zoom bounds as manual navigation.
  requireGraph(safeView(base) && Number.isInteger(level) && Math.abs(level)<=3 &&
    yMax-yMin>=0.49 && Math.abs((xMax-xMin)/(yMax-yMin)-plotAspect)<.001 &&
    inside(x,y,base) && [...precision.options].some(o=>o.value===data.digits) &&
    typeof data.grid==='boolean' && typeof data.markers==='boolean');
  if (family==='parabola') {
    graphDecimals(data.abc);
    const comparison=data.compare ? graphDecimals(data.compare) : null;
    requireGraph([data.roots,data.colors,data.include].every(v=>typeof v==='boolean') &&
      typeof data.point==='string' && (data.point==='' || Number.isFinite(decimalFinite(parseDecimal(data.point)))));
    inputs.forEach((field,i)=>{field.value=data.abc[i];});
    pointX.value=data.point;
    markRootKinds.checked=data.roots;
    colorCoefficients.checked=data.colors;
    document.getElementById('fit-include-p').checked=data.include;
    savedComparison=comparison;
    comparisonVisible=!!comparison;
    if (comparison) renderCurrentFormula(comparison.coefficients,savedFormula);
  } else if (family==='hyperbola') {
    requireGraph(typeof data.k==='string' && !!decimalFinite(parseLocalizedDecimal(data.k)));
    kField.value=data.k;
  } else {
    requireGraph(typeof data.expression==='string' && data.expression.length<=4096);
    const expression=data.expression.replaceAll('−','-').replaceAll(',','.');
    const sum=readPowerSum(expression);
    requireGraph(!!sum.reciprocal===(family==='rational'));
    if (family==='rational') explorerRational={...sum,expression:data.expression};
    else explorerPolynomial=sum.coefficients;
  }
  // The saved bounds already include pan and zoom. Anchor subsequent zooms at this level.
  viewport={base,anchor,level,pan:{base,anchor,level}};
  precision.value=data.digits;
  gridToggle.checked=data.grid;
  grid.setAttribute('visibility',data.grid?'visible':'hidden');
  drawViewport();
  update();
  if (isPowerSumFamily(family)) {
    populatePowerTerms();
    if ([...powerTerm.options].some(o=>o.value===data.term)) {
      powerTerm.value=data.term;
      syncPowerValue();
    }
  }
  if (data.markers && family!=='parabola') {
    viewport.references={family,formula:lastPlottedExpression,points:referencePoints(family)};
    drawFitMarkers();
  }
}
function restoreGraphLink() {
  const family=graphFamily();
  if (!family || !location.hash.includes(graphSuffix)) return false;
  const route=location.hash.split(graphSuffix)[0];
  setWorkshopFamily(family);
  chooseView('explore');
  if (family==='linear') linearExplorer.activate(linearActivities.find(a=>a.href===route).scene);
  const link=document.getElementById(family==='linear'?'lines-open-graph':'open-graph');
  try {
    requireGraph(location.hash.length<=16384);
    const raw=location.hash.slice(route.length+graphSuffix.length);
    restorePlot(family,JSON.parse(decodeURIComponent(raw)));
  } catch {
    history.replaceState(null,'',route);
    const warning=document.createElement('p');
    warning.setAttribute('role','alert');
    warning.textContent='Saite ir nepilnīga. Neizdevās atjaunot grafiku no saites.';
    link.parentElement.before(warning);
    link.addEventListener('click',()=>warning.remove(),{once:true});
  }
  // Start at the graph, without focusing the launch button and opening another hint.
  const plot=document.getElementById(family==='linear'?'lines-graph':'graph');
  plot.scrollIntoView({block:'center'});
  return true;
}

// Keep a copied graph link current after edits, without adding slider steps to Back.
function syncGraphLink() {
  if (!location.hash.includes(graphSuffix) || !graphFamily() || skillPicker.dataset.mode!=='explore') return;
  const link=graphLink();
  // A half-entered coefficient can be temporarily invalid. Retain the last
  // valid snapshot so subsequent edits still have a graph address to update.
  if (!link) return;
  const hash=new URL(link).hash;
  if (hash!==location.hash) history.replaceState(null,'',hash);
}
for (const id of ['explorer-view','linear-explorer']) {
  const panel=document.getElementById(id);
  for (const event of ['change','click','pointerup','submit']) panel.addEventListener(event,syncGraphLink);
  // A keyboard edit can be followed by Reload before the field loses focus.
  // Sliders already commit on change, without a history write for each pixel.
  panel.addEventListener('input',event=>{
    if (event.target.matches('input[type=number], #k, #lines-fields input[type=text]')) syncGraphLink();
  });
}

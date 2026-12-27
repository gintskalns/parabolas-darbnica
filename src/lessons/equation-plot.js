// Both charts share the explorer's horizontal transform U and its zoom / pan controls.
// Only this file converts the exact probes into floating point screen positions.
const eqNode = name => document.getElementById('eq-'+name);
const eqText = (name,text) => { eqNode(name).textContent = text; };
const eqChecked = name => eqNode(name).checked;
const eqNumber = (n,d=1n) => mathText(formatPracticeRatio(n,d));
const eqFormula = (side,operand='x') => mathText(polynomialText(side,false,operand));
const eqDifferenceMarks = svgElement('g',{id:'eq-difference-marks','clip-path':'url(#plot-clip)'});
const eqSideGraph = eqNode('side-graph');
const eqStroke = {'vector-effect':'non-scaling-stroke','stroke-width':2,fill:'none'};

function equationAxisLabels(host,view,yAt) {
  // Put numbers outside the plot. Thin the labels, never the grid, when zooming.
  host.replaceChildren();
  for (const axis of ['x','y']) {
    const horizontal = axis==='x', lo=view[axis+'Min'], hi=view[axis+'Max'];
    const step = gridStep((hi-lo)/(horizontal?10:7));
    const places = Math.max(0, -Math.floor(Math.log10(step)));
    eachTick(lo,hi,step,v=>{
      const label = mathText(String(Number(v.toFixed(places))));
      const pos = horizontal ? {x:U(v),y:389,'text-anchor':'middle'} : {x:44,y:yAt(v)+7,'text-anchor':'end'};
      const width = horizontal?49:42;
      const fit = label.length*14>width ? {textLength:width,lengthAdjust:'spacingAndGlyphs'} : {};
      // The short ticks remain readable even when the learner turns both grids off.
      const mark=horizontal?{x1:pos.x,x2:pos.x,y1:350,y2:356}:{x1:45,x2:50,y1:yAt(v),y2:yAt(v)};
      host.append(svgElement('line',{...mark,stroke:'var(--axis)','stroke-width':1.5}));
      host.append(svgElement('text',{...pos,...fit,fill:'var(--axis-label)','font-size':23,'data-axis':axis,'data-value':v},label));
    });
  }
  // The axis names stay clear of both end ticks even when zero is at an edge.
  const title = {fill:'var(--axis-label)','font-size':22,'font-weight':700,'text-anchor':'middle'};
  host.append(svgElement('text',{...title,x:590,y:Math.max(35,Math.min(349,yAt(0)+7))},'x'),
    svgElement('text',{...title,x:Math.max(55,Math.min(570,U(0))),y:14},'y'));
}

function equationSideFrame(view,yAt) {
  const mesh=eqNode('grid'), axes=eqNode('axes');
  equationAxisLabels(axes,view,yAt);
  mesh.replaceChildren();
  for (const axis of ['x','y']) {
    const lo=view[axis+'Min'],hi=view[axis+'Max'], horizontal=axis==='x';
    const step = gridStep((hi-lo)/(horizontal?20:7)), parts=eqChecked('fine')?5:1;
    eachTick(lo,hi,step/parts,(v,i)=>{
      const line = horizontal ? {x1:U(v),x2:U(v),y1:20,y2:350} : {x1:50,x2:580,y1:yAt(v),y2:yAt(v)};
      if (!i) axes.append(svgElement('line',{...line,stroke:'var(--axis)','stroke-width':1.5}));
      else if (gridToggle.checked) mesh.append(svgElement('line',{...line,class:i%parts?'plot-grid-minor':'plot-grid-major'}));
    });
  }
}

function equationCurve(group,coefficients,view,projectY,style) {
  const path=svgElement('path',{...eqStroke,...style});
  const [a,b,c]=coefficients;
  // Use the same boundary intersections and vertex sampling as the workshop curve.
  const D=decimalAdd(decimalMultiply(b,b),decimalTimes(decimalMultiply(a,c),-4n));
  drawCurve({coefficients,D},path,view,projectY);
  group.append(path);
  if (!a.n || style.class==='eq-original' || !(eqChecked('vertex') || eqChecked('axis'))) return;
  const [x,y]=decimalVertex({coefficients,D});
  const u=U(x), v=projectY(y);
  const line={...eqStroke,stroke:style.stroke};
  if (eqChecked('axis') && x>=view.xMin && x<=view.xMax) {
    group.append(svgElement('line',{...line,class:'eq-axis',x1:u,x2:u,y1:20,y2:350,'stroke-dasharray':'9 7'}));
  }
  if (eqChecked('vertex') && inside(x,y,view)) {
    group.append(svgElement('path',{...line,class:'eq-vertex',d:'M'+u+' '+(v-11)+'l11 11 -11 11 -11 -11Z'}));
  }
}

function equationMarks(group,row,projectY,sides,wrong=false) {
  const x = equationProbeNumber(row.x,row.x.denominator), u = U(x);
  const position = value => projectY(equationProbeNumber(value,row.denominator));
  const top = position(sides?row.f:row.h), bottom = sides?position(row.g):projectY(0);
  if (![u,top,bottom].every(v=>Number.isFinite(Math.fround(v)))) return;
  const stroke=wrong?'var(--error-text)':'var(--accent)';
  if (!wrong && eqChecked('guides')) {
    group.append(svgElement('line',{class:'eq-guide',x1:u,x2:u,y1:20,y2:350,stroke:'var(--axis)','stroke-width':2,'stroke-dasharray':'5 6'}));
  }
  if (row.h.n) group.append(svgElement('line',{...eqStroke,stroke,'stroke-width':3,x1:u,x2:u,y1:top,y2:bottom,class:'eq-gap'}));
  if (wrong) {
    for (const cy of sides?[top,bottom]:[top]) {
      group.append(svgElement('path',{...eqStroke,stroke,class:'eq-wrong',d:'M'+(u-10)+' '+(cy-10)+'l20 20m0 -20l-20 20'}));
    }
    return;
  }
  const dot = {stroke:'var(--plot)','stroke-width':3};
  if (!row.h.n) {
    group.append(svgElement('circle',{...dot,cx:u,cy:top,r:11,fill:stroke,class:'eq-common'}));
  } else {
    group.append(svgElement('circle',{...dot,cx:u,cy:top,r:9,fill:sides?'var(--point-blue)':'var(--curve)',class:'eq-point'}));
    if (sides) group.append(svgElement('rect',{...dot,x:u-9,y:bottom-9,width:18,height:18,fill:'var(--hyperbola)',class:'eq-point'}));
  }
}

// Fit both heights using the equation and base viewport, independently of the
// selected x and the submitted answers. Keep room around visible crossings.
function equationSideBounds(model,b) {
  const base=viewport.base, width=base.xMax-base.xMin;
  const heights=[];
  for (const x of [-width/5,0,width/5,...model.nativeRoots]) {
    if (x<base.xMin || x>base.xMax) continue;
    const row=equationProbe(model,parseDecimal(String(x)));
    for (const y of [decimalNumber(row.f),decimalNumber(row.g)]) {
      if (Math.abs(y)<=1e12) heights.push(y);
    }
  }
  if (!heights.length) return b;
  const low=Math.min(...heights), high=Math.max(...heights);
  const zoom=(b.xMax-b.xMin)/width;
  const half=Math.max(12,(high-low)*0.62);
  // Translate a vertical pan by the same fraction of each chart's height.
  const offset=(b.yMax+b.yMin-base.yMax-base.yMin)/(base.yMax-base.yMin);
  const center=(low+high)/2+offset*half;
  return {...b,yMin:center-half*zoom,yMax:center+half*zoom};
}

function drawEquationCharts(model,state) {
  const {copy,point,wrong,view}=state, b=bounds();
  const sides=view!=='difference', diff=view!=='sides';
  eqNode('sides').hidden=!sides;
  eqNode('difference').hidden=!diff;
  eqNode('charts').classList.toggle('eq-pair',sides && diff);
  eqNode('views').querySelectorAll('button').forEach(button=>{
    button.setAttribute('aria-pressed',String(button.dataset.view===view));
  });
  const f=eqFormula(model.left),g=eqFormula(model.right),h=eqFormula(model.analysis.coefficients);
  eqText('f','●  Kreisā puse   f(x) = '+f);
  eqText('g','■  Labā puse   g(x) = '+g);
  eqText('h','h(x) = f(x) − g(x) = '+h);
  currentFormula.textContent='y = '+h;
  drawCurve(model.analysis);
  equationAxisLabels(scales,b,V);
  const roots = state.unlocked && !copy && eqChecked('roots');
  renderIntercepts(roots?model.analysis:null,roots?rootResults(model.analysis,model.nativeRoots,model.radical):[]);
  clearExtrema();
  if (model.vertex.length && (eqChecked('vertex') || eqChecked('axis'))) {
    updateVertexOverlays(...model.vertex,vertexAbscissa(model.vertex[0],model.analysis.coefficients));
    if (!eqChecked('vertex')) vertexMarker.setAttribute('visibility','hidden');
    if (!eqChecked('axis')) symmetryLine.setAttribute('visibility','hidden');
  }
  const quadratic=(diff && model.vertex.length) || (sides && (model.left[0].n || model.right[0].n));
  for (const id of ['vertex','axis']) eqNode(id).disabled=!quadratic;
  eqNode('fine').disabled=!gridToggle.checked;
  grid.classList.toggle('eq-major-only',!eqChecked('fine'));
  graph.append(eqDifferenceMarks);
  eqDifferenceMarks.replaceChildren();
  const curves=eqNode('curves'),marks=eqNode('side-marks');
  curves.replaceChildren();
  marks.replaceChildren();
  const leftView=equationSideBounds(model,b);
  const rows=point?[point,...wrong]:wrong;
  const yAt=y=>20+330*(leftView.yMax-y)/(leftView.yMax-leftView.yMin);
  eqSideGraph.dataset.bounds=JSON.stringify(leftView);
  equationSideFrame(leftView,yAt);
  if (copy) {
    const original={stroke:'var(--axis)','stroke-dasharray':'2 5',class:'eq-original'};
    for (const key of ['left','right']) {
      if (!model[key].every((v,i)=>decimalSame(v,activeEquation[key][i]))) {
        equationCurve(curves,activeEquation[key],leftView,yAt,original);
      }
    }
    equationCurve(eqDifferenceMarks,activeEquation.analysis.coefficients,b,V,original);
  }
  equationCurve(curves,model.left,leftView,yAt,{stroke:'var(--point-blue)'});
  equationCurve(curves,model.right,leftView,yAt,{stroke:'var(--hyperbola)','stroke-dasharray':'8 5'});
  for (const row of rows) {
    equationMarks(marks,row,yAt,true,row!==point);
    equationMarks(eqDifferenceMarks,row,V,false,row!==point);
  }
  const labels=[];
  if (roots) for (const [i,root] of model.roots.entries()) {
    const x=root.exact??parseDecimal(String(root.value));
    const probe=equationProbe(model,x);
    const y=equationProbeNumber(probe.f,probe.denominator);
    // The SVG uses a numeric projection. Both coordinate pairs use the exact root.
    const abscissa=root.exact?mathText(equationRootText(root)):exactIrrationalText(model.irrational.form,i);
    const rounded=root.exact?'':' ≈ '+rootDecimal(model.irrational.units[i],model.irrational.places);
    const operand='('+abscissa+')';
    const ordinate=root.exact?eqNumber(probe.f,probe.denominator):
      eqFormula(model.left[0].n?model.right:model.left,operand);
    const visible=inside(root.value,y,leftView);
    if (visible) marks.append(svgElement('circle',{...eqStroke,class:'eq-root',cx:U(root.value),cy:yAt(y),r:14,stroke:'var(--accent)'}));
    const outside=(sides&&!visible || diff&&!inside(root.value,0,b))?' (ārpus skata)':'';
    labels.push('x = '+abscissa+rounded+'   ('+abscissa+'; '+ordinate+') ↔ ('+abscissa+'; 0)'+outside);
  }
  if (roots && model.roots.length===2 && Math.abs(U(model.roots[1].value)-U(model.roots[0].value))<28) {
    labels.push('Divas dažādas saknes. To atzīmes šajā mērogā pārklājas.');
  }
  if (roots && !model.roots.length) labels.push(model.all?'Visi reālie x.':'Nav atrisinājumu.');
  eqText('roots-text',labels.join('\n'));
  const notes=[];
  if (sides && diff) notes.push('Abiem grafikiem ir vienāds x mērogs, bet atšķirīgi y mērogi.');
  if (rows.some(row=>{
    const x=equationProbeNumber(row.x,row.x.denominator);
    return diff && !inside(x,equationProbeNumber(row.h,row.denominator),b) ||
      sides && [row.f,row.g].some(v=>!inside(x,equationProbeNumber(v,row.denominator),leftView));
  })) notes.push('Punkts ārpus skata. Tālini vai pārvieto skatu.');
  eqText('scale',notes.join(' '));
}

// Pointer capture survives a redraw. Vertical touch gestures still scroll the page.
for (const svg of [eqSideGraph,graph]) {
  let drag;
  function select(event) {
    const local=new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const fraction=Math.min(1,Math.max(0,(local.x-50)/530));
    const x=drag.xMin+fraction*(drag.xMax-drag.xMin);
    // Uniform pointer resolution, independent of the equation's solutions.
    setEquationX(String(Number(x.toFixed(2))));
  }
  svg.addEventListener('pointerdown',event=>{
    if (!activeEquation || projector.open || !event.isPrimary || event.button!==0) return;
    drag={...bounds(),id:event.pointerId,x:event.clientX,y:event.clientY};
    svg.setPointerCapture(event.pointerId);
    if (event.pointerType==='mouse') select(event);
  });
  svg.addEventListener('pointermove',event=>{
    if (drag?.id!==event.pointerId) return;
    if (event.pointerType==='touch' && Math.abs(event.clientY-drag.y)>Math.abs(event.clientX-drag.x)) return;
    select(event);
  });
  svg.addEventListener('pointerup',event=>{
    if (drag?.id===event.pointerId) select(event);
    drag=null;
  });
  for (const type of ['pointercancel','lostpointercapture']) svg.addEventListener(type,()=>{drag=null;});
}

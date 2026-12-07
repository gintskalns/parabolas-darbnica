// Coordinates relative to the intersection of the asymptotes are u = x + 1 and v = y − 2.
{
 const lesson = document.getElementById('determinant-lesson');
 const slider = lesson.querySelector('#det-slider');
 const axes = lesson.querySelector('#det-axes');
 const guides = lesson.querySelector('#det-guides');
 const curves = lesson.querySelector('#det-curves');
 const points = lesson.querySelector('#det-points');
 const view = {xMin:-4, xMax:4, yMin:-3, yMax:3};
 const plotX = x => 52 + (x + 5) * 27;
 const plotY = y => 24 + (5 - y) * 27;

 drawGrid(lesson.querySelector('#det-grid'), plotX(-5), plotY(5), 216, 162, 8, 6, 1, 1);
 axes.append(svgElement('path', {
  d:'M' + plotX(-5) + ' ' + plotY(0) + 'H' + plotX(3) + 'M' + plotX(0) + ' ' + plotY(-1) + 'V' + plotY(5),
  fill:'none', stroke:'var(--axis)', 'stroke-width':1.5
 }));
 for (const x of [-4, -2, 0, 2]) {
  axes.append(svgElement('text', {x:plotX(x), y:204, 'text-anchor':'middle'}, exampleNumber(x)));
 }
 for (const y of [0, 2, 4]) {
  axes.append(svgElement('text', {x:17, y:plotY(y)+5, 'text-anchor':'end'}, String(y)));
 }
 axes.append(svgElement('text', {x:312, y:plotY(0)+5}, 'x'),
             svgElement('text', {x:plotX(0)+5, y:18}, 'y'));

 function drawLesson() {
  const b = slider.valueAsNumber;
  const delta = 2 - b;
  const bText = exampleNumber(b);
  lesson.querySelector('#det-b').textContent = bText;
  lesson.querySelector('#det-numerator').textContent = '2x + ' + bText;
  lesson.querySelector('#det-spoken-fraction').textContent = '(2x + ' + bText + ')/(x + 1)';
  lesson.querySelector('#det-simplified').textContent = delta === 0 ? '= 2, ja x ≠ −1' : ', x ≠ −1';
  lesson.querySelector('#det-calculation').textContent =
   'Δ = ad − bc = 2 − b = 2 − ' + bText + ' = ' + exampleNumber(delta);

  guides.replaceChildren();
  curves.replaceChildren();
  points.replaceChildren();
  let reading;
  if (delta === 0) {
   // Leave a real gap in the stroke beneath the open marker.
   const holeX = plotX(-1), y = plotY(2), radius = 5;
   curves.append(svgElement('path', {d:'M'+plotX(-5)+' '+y+'H'+(holeX-radius)+'M'+(holeX+radius)+' '+y+'H'+plotX(3)}));
   points.append(svgElement('circle', {id:'det-hole', cx:holeX, cy:y, r:radius, fill:'var(--plot)', stroke:'var(--hyperbola)', 'stroke-width':2.5}),
                 svgElement('text', {x:holeX-7, y:y-9, 'text-anchor':'end', class:'example-point-label'}, '(−1; 2)'));
   reading = 'Taisnē y = 2 ir izņemts punkts (−1; 2), jo pie x = −1 sākotnējās daļas saucējs ir nulle. Vertikālas asimptotas nav.';
  } else {
   guides.append(svgElement('path', {d:'M'+plotX(-1)+' '+plotY(-1)+'V'+plotY(5)+'M'+plotX(-5)+' '+plotY(2)+'H'+plotX(3),
    stroke:'var(--intercept)', 'stroke-width':1.8, 'stroke-dasharray':'6 4', fill:'none'}),
    svgElement('text', {x:plotX(-1)-4, y:17, 'text-anchor':'end'}, 'x = −1'),
    svgElement('text', {x:310, y:plotY(2)+5}, 'y = 2'));
   for (const side of [-1, 1]) {
    const d = hyperbolaBranch(-delta, side, view, u => plotX(u-1), v => plotY(v+2));
    curves.append(svgElement('path', {d}));
   }
   reading = 'Kvadrantus skaiti no asimptotu krustpunkta (−1; 2). ' + (delta > 0
    ? 'Kreisais zars ir virs y = 2 (II kvadrantā), labais — zem tās (IV kvadrantā).'
    : 'Kreisais zars ir zem y = 2 (III kvadrantā), labais — virs tās (I kvadrantā).');
  }
  const pointLabel = '(0; ' + bText + ')';
  drawExamplePoint(points, plotX(0), plotY(b), pointLabel, {dx:8, dy:delta < 0 ? -9 : 19});
  lesson.querySelector('#det-reading').textContent = reading + (delta === 0 ? ' Taisne' : ' Labais zars') +
   ' iet caur punktu ' + pointLabel + '.';
 }

 document.getElementById('open-determinant').addEventListener('click', () => {
  restoreOwnGraph();
  drawLesson();
  lesson.showModal();
 });
 slider.addEventListener('input', drawLesson);
 lesson.addEventListener('close', revealMobileGraph);
}

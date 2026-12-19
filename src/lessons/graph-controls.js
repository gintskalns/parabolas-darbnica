// Both plot renderers use the same accessible commands. Keep the labels
// available to screen readers and as hints even when a command is disabled.
function makeGraphTools(container,graphId,prefix='') {
 const commands=[
  ['zoom-in','Tuvināt','M5 12h14M12 5v14'],
  ['zoom-out','Tālināt','M5 12h14'],
  ['pan-left','Pa kreisi','M20 12H4m7-7-7 7 7 7'],
  ['pan-right','Pa labi','M4 12h16m-7-7 7 7-7 7'],
  ['pan-up','Uz augšu','M12 20V4m-7 7 7-7 7 7'],
  ['pan-down','Uz leju','M12 4v16m-7-7 7 7 7-7'],
  ['zoom-reset','Atjaunot skatu','M4 4v6h6M4 10a8.3 8.3 0 1 1 .8 6']
 ];
 for(const [id,label,path] of commands){
  const button=document.createElement('button');
  button.id=prefix+id;
  button.type='button';
  button.title=label;
  button.setAttribute('aria-label',label);
  button.setAttribute('aria-controls',graphId);
  const icon=svgElement('svg',{viewBox:'0 0 24 24','aria-hidden':'true'});
  icon.append(svgElement('path',{d:path}));
  button.append(icon);
  container.append(button);
 }
}
makeGraphTools(document.getElementById('graph-tools'),'graph');
makeGraphTools(document.getElementById('lines-tools'),'lines-graph','lines-');

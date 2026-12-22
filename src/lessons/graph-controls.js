// Both plot renderers share the same commands and a single floating explanation.
const graphHelp = (() => {
  const box = document.createElement('div');
  box.id = 'graph-help';
  box.hidden = true;
  // Only the touch confirmation consumes the first tap outside the pop-up.
  // Keep the tap on this surface until click, so it cannot activate a nearby control.
  const dismiss = document.createElement('div');
  dismiss.id = 'graph-help-dismiss';
  dismiss.setAttribute('aria-hidden','true');
  const heading = document.createElement('strong');
  const body = document.createElement('p');
  const action = document.createElement('button');
  action.type = 'button';
  action.textContent = 'Atvērt jaunā cilnē';
  heading.id = 'graph-help-title';
  body.id = 'graph-help-text';
  box.append(heading,body,action);
  let owner, timer, linger, focusFrame;
  const stop = () => { clearTimeout(timer); clearTimeout(linger); cancelAnimationFrame(focusFrame); };
  function hide() {
    stop();
    if (owner) owner.removeAttribute('aria-expanded');
    owner = null;
    box.hidden = true;
    dismiss.remove();
  }
  function show(button,confirm=false,error='') {
    hide();
    owner = button;
    const label = button.getAttribute('aria-label');
    const description = document.getElementById(button.getAttribute('aria-describedby')).textContent;
    heading.textContent = error ? 'Grafiku nevar atvērt' : label;
    body.textContent = error || (button.disabled ? 'Sasniegta šī skata robeža.' : description);
    action.hidden = !confirm;
    box.setAttribute('role',error ? 'alert' : confirm ? 'dialog' : 'tooltip');
    box.setAttribute('aria-labelledby',heading.id);
    box.setAttribute('aria-describedby',body.id);
    if (confirm) button.setAttribute('aria-expanded','true');
    const host=button.closest('dialog[open]') || document.body;
    if (confirm) host.append(dismiss);
    host.append(box);
    box.hidden = false;
    const rect = button.getBoundingClientRect();
    const w = box.offsetWidth, h = box.offsetHeight;
    const x = Math.max(8,Math.min(innerWidth-w-8,rect.left+(rect.width-w)/2));
    const above = rect.top-h-8, below = rect.bottom+8;
    const y = above>=8 ? above : Math.min(below,innerHeight-h-8);
    box.style.left = x+'px';
    box.style.top = Math.max(8,y)+'px';
    if (confirm) action.focus({preventScroll:true});
  }
  function open(button) {
    hide();
    const url = graphLink();
    if (!url) {
      show(button,false,workshop.dataset.family==='linear'
        ? 'Pārbaudi atzīmēto taisņu formulas. Piemēram, y = 2x + 3.'
        : 'Pārbaudi formulu un koeficientus. Pēc formulas labošanas nospied «Uzzīmēt».');
      return;
    }
    window.open(url,'_blank','noopener,noreferrer');
  }
  action.addEventListener('click',()=>open(owner));
  dismiss.addEventListener('click',hide);
  box.addEventListener('pointerenter',()=>clearTimeout(linger));
  box.addEventListener('pointerleave',e=>{
    if (e.pointerType==='mouse' && action.hidden) linger=setTimeout(hide,160);
  });
  document.addEventListener('pointerdown',e=>{
    if (e.target!==dismiss && !box.contains(e.target) && !owner?.contains(e.target)) hide();
  },true);
  document.addEventListener('focusin',e=>{
    if (owner && !box.contains(e.target) && e.target!==owner) hide();
  });
  document.addEventListener('keydown',e=>{
    if (e.key!=='Escape' || !owner) return;
    e.preventDefault();
    const button=owner;
    const restore=box.contains(document.activeElement);
    if (restore) button.focus({preventScroll:true});
    hide();
  },true);
  // A scroll that brought the icon under the pointer can be delivered after
  // pointerenter. Dismiss an open pop-up, but let a pending hover verify its target.
  window.addEventListener('scroll',()=>{if (owner) hide();});
  for (const event of ['resize','blur','pagehide','hashchange']) window.addEventListener(event,hide);
  function bind(button,description,opens=false) {
    const hint = document.createElement('span');
    hint.hidden=true;
    hint.textContent=description;
    hint.id=button.id+'-hint';
    button.setAttribute('aria-describedby',hint.id);
    document.body.append(hint);
    let touch=false, held=false, press;
    button.addEventListener('pointerenter',e=>{
      if (e.pointerType==='mouse' && !e.buttons) {
        hide();
        timer=setTimeout(()=>{
          if (button.matches(':hover')) show(button);
        },280);
      }
    });
    button.addEventListener('pointerleave',e=>{
      if (e.pointerType!=='mouse') return;
      clearTimeout(timer);
      if (owner===button && action.hidden) linger=setTimeout(hide,160);
    });
    button.addEventListener('focus',()=>{
      if (!touch && button.matches(':focus-visible')) {
        stop();
        focusFrame=requestAnimationFrame(()=>{
          if (button.matches(':focus-visible')) show(button);
        });
      }
    });
    button.addEventListener('blur',e=>{
      if (owner===button && !box.contains(e.relatedTarget)) hide();
    });
    button.addEventListener('pointerdown',e=>{
      hide();
      held=false;
      touch=e.pointerType!=='mouse';
      if (!touch || opens || !e.isPrimary) return;
      press=e;
      timer=setTimeout(()=>{held=true;show(button);},520);
    });
    button.addEventListener('pointermove',e=>{
      if (press && Math.hypot(e.clientX-press.clientX,e.clientY-press.clientY)>9) clearTimeout(timer);
    });
    for (const event of ['pointerup','pointercancel']) button.addEventListener(event,()=>{
      press=null;
      clearTimeout(timer);
    });
    button.addEventListener('contextmenu',e=>{ if (touch) e.preventDefault(); });
    // Capture before the normal zoom/pan click handlers. A long press is help only.
    button.addEventListener('click',e=>{
      const tapped=e.detail!==0 && (e.pointerType ? e.pointerType!=='mouse' : touch);
      touch=false;
      if (held && tapped) {
        e.preventDefault();
        e.stopImmediatePropagation();
        held=false;
      } else if (opens) {
        if (tapped) show(button,true);
        else open(button);
      } else hide();
    },true);
  }
  return {bind,hide};
})();
function makeGraphTools(container,graphId,prefix='') {
  const commands=[
    ['zoom-in','Tuvināt','M5 12h14M12 5v14','Palielina mērogu, lai varētu tuvāk apskatīt grafika daļu.'],
    ['zoom-out','Tālināt','M5 12h14','Samazina mērogu, lai redzētu plašāku grafika daļu.'],
    ['pan-left','Pa kreisi','M20 12H4m7-7-7 7 7 7','Parāda mazākas x vērtības, saglabājot mērogu.'],
    ['pan-right','Pa labi','M4 12h16m-7-7 7 7-7 7','Parāda lielākas x vērtības, saglabājot mērogu.'],
    ['pan-up','Uz augšu','M12 20V4m-7 7 7-7 7 7','Parāda lielākas y vērtības, saglabājot mērogu.'],
    ['pan-down','Uz leju','M12 4v16m-7-7 7 7 7-7','Parāda mazākas y vērtības, saglabājot mērogu.'],
    ['zoom-reset','Atjaunot skatu','M4 4v6h6M4 10a8.3 8.3 0 1 1 .8 6','Atjauno sākotnējo mērogu un skata novietojumu. Formula paliek tā pati.']
  ];
  function drawIcon(button,d) {
    const icon=svgElement('svg',{viewBox:'0 0 24 24','aria-hidden':'true'});
    icon.append(svgElement('path',{d}));
    button.append(icon);
  }
  for(const [id,label,path,help] of commands){
    const button=document.createElement('button');
    button.id=prefix+id;
    button.type='button';
    button.setAttribute('aria-label',label);
    button.setAttribute('aria-controls',graphId);
    drawIcon(button,path);
    container.append(button);
    graphHelp.bind(button,help);
  }
  const link=document.getElementById(prefix+'open-graph');
  drawIcon(link,'M10 5H5Q3 5 3 7V19Q3 21 5 21H17Q19 21 19 19V14M13 3H21V11M21 3L10 14');
  graphHelp.bind(link,'Atver grafika kopiju tādā pašā mērogā. Maini koeficientus un salīdzini rezultātu ar sākotnējo grafiku.',true);
}
makeGraphTools(document.getElementById('graph-tools'),'graph');
makeGraphTools(document.getElementById('lines-tools'),'lines-graph','lines-');

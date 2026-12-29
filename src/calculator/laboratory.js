// The laboratory's own calculator: its colours follow the page theme, with powers and roots.
(()=>{
  const game=document.getElementById('bread-game');
  const button=document.createElement('button');
  button.type='button';button.id='lab-calculator';button.setAttribute('aria-expanded','false');
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="2.5" width="16" height="19" rx="3"/><path d="M8 7h8M8 12h2m4 0h2M8 16.5h2m4 0h2"/></svg><span>Kalkulators</span>';
  const pad=mathCalculator.create({title:'Kalkulators',storageKey:'laboratorija.kalkulators.v1',theme:'mc-lab',functions:true,
    opener:button,bottomLimit:()=>button.getBoundingClientRect().top,
    onChange(open){button.setAttribute('aria-expanded',String(open))}});
  button.onclick=()=>pad.toggle();
  document.body.append(button,pad.element);
  // The bakery has its own calculator.
  const follow=()=>{const away=!game.hidden;if(away&&pad.isOpen())pad.close();button.classList.toggle('mc-away',away)};
  new MutationObserver(follow).observe(game,{attributes:true,attributeFilter:['hidden']});follow();
})();

function describeTile([L,n,count],panel,help) {
  panel.querySelector('p').textContent = L+' m × '+L+' m terasi pilnībā noklāj ar '+n*n+' vienādām kvadrātveida plāksnēm. Tās liek taisnās rindās paralēli terases malām, bez griešanas. Šuvju platumu neņem vērā. Kāds ir vienas plāksnes malas garums metros?';
  panel.querySelector('label[for=tile-limit]').textContent = 'Vai šo terasi var noklāt ar tieši '+count+' vienādām kvadrātveida plāksnēm pilnās rindās bez griešanas un spraugām?';
  const figure = panel.querySelector('figure'), result = panel.querySelector('#tile-result');
  // Keep the same accessible plot and controls for exploration and checking.
  result.querySelector('form').before(figure);
  const lines = ['Rindas un kolonnas ir vienādas. Ja malā ir n plāksnes, visā kvadrātā ir n² = '+n*n+'.',
    'Tā kā '+n+' × '+n+' = '+n*n+', gar malu ir '+n+' plāksnes.',
    'Terases malu sadala vienādos posmos. Viena mala ir '+L+' ÷ '+n+' = '+exampleNumber(L/n)+' m.',
    'Pārbaude. '+n+' · '+exampleNumber(L/n)+' m = '+L+' m abos virzienos.'];
  setSteps('tile',lines);
  lessonHelp(help,'Ja vienā rindā ir n plāksnes, cik ir rindu? Vispirms atrodi n, pēc tam izdali terases malu ar n.',
    'Uz 18 × 18 m terases ar 36 plāksnēm ir 6 rindas. Mala ir 18 ÷ 6 = 3 m.',
    'Vai uz 15 × 15 m terases der 24, 25 un 100 plāksnes?',
    '24 nav vesela skaitļa kvadrāts. Pie 25 plāksnēm mala ir 15 ÷ 5 = 3 m, pie 100 tā ir 15 ÷ 10 = 1,5 m.',lines);
  const preview = lessonSection('Aplūkot grafiku','Katrs punkts rāda vienu pilnu rindu un kolonnu skaitu. Vari mainīt plāksnes rindā. Vērtētais skaits paliek '+n*n+'.',true);
  preview.id='tile-preview';
  preview.addEventListener('toggle',()=>{
    if (!preview.isConnected) return;
    if (preview.open && result.hidden) {
      preview.append(figure);
      drawTilePractice([L,n]);
      if (figure.getClientRects().length) evidence.help('reveal');
    } else result.querySelector('form').before(figure);
  });
  const r = Math.floor(Math.sqrt(count));
  help.append(preview,lessonSection('Papilduzdevums · '+count+' plāksnes',[
    'Bez griešanas vajag vienādu veselu rindu un kolonnu skaitu.',
    r*r===count ? r+' × '+r+' = '+count+'. Tātad der '+r+' plāksnes rindā. Vienas plāksnes mala ir '+L+' ÷ '+r+' m.' :
      r+'² = '+r*r+' un '+(r+1)+'² = '+(r+1)**2+'. Starp tiem nav cita vesela skaitļa kvadrāta. Tieši '+count+' plāksnes neder.'
  ],true));
}
function assessTileSide(answer,[L,n]=storyPools.tile[0]) {
  const grade = (status,hint,code)=>({status,hint,steps:{side:status},errors:code ? {side:code} : {}});
  if (!answer.trim()) return grade('empty','Ievadi plāksnes malas garumu metros.');
  try {
    const side = parsePracticeNumber(answer);
    if (practiceNumberEquals(side,parseDecimal(String(L/n)))) return grade('correct');
    const area = L*L/(n*n);
    const isArea = practiceNumberEquals(side,parseDecimal(String(area)));
    const hint = isArea ?
      L*L+' m² ÷ '+n*n+' = '+exampleNumber(area)+' m². Tu atradi vienas plāksnes laukumu. Kāds malas garums kvadrātam dod šādu laukumu?' :
      'Cik plākšņu ietilpst vienā rindā, ja rindu ir tikpat daudz kā plākšņu katrā rindā?';
    return grade('incorrect',hint,isArea ? 'area-for-side' : 'side');
  } catch { return grade('invalid','Ievadi malas garumu kā skaitli metros.'); }
}
function drawTilePractice([L,n]) {
  const axes = {...rationalStories.tiles.axes,xMax:L/3,xStep:L%3===0?L/12:0.5,yLabel:'Plākšņu skaits (gab.)'};
  const points = Array.from({length:10},(_,i)=>[L/(i+3),(i+3)**2]);
  document.getElementById('tile-equation').textContent = 'y = ('+L+'/x)² = '+L*L+'/x²';
  drawRationalStory({axes,points,marked:[L/n],labelPosition:n<6?{dx:-8,dy:-12,anchor:'end'}:{dx:8,dy:-10}},'tile');
  const plan = document.getElementById('tile-plan'), rows = document.getElementById('tile-rows');
  const dots = [...document.querySelectorAll('#tile-points circle')];
  rows.replaceChildren(...points.map((_,i)=>new Option(String(i+3),String(i+3))));
  function select(r) {
    rows.value = String(r);
    const side = Number.isInteger(L*1000/r) ? exampleNumber(L/r) : L+'/'+r;
    document.getElementById('tile-reading').textContent = r+' × '+r+' rūtiņas. Plāksnes mala ir '+side+' m un visai terasei vajag '+r*r+' plāksnes.';
    plan.setAttribute('aria-label',r+' × '+r+' plāksnes');
    plan.style.gridTemplateColumns = 'repeat('+r+',1fr)';
    plan.replaceChildren(...Array.from({length:r*r},()=>document.createElement('span')));
    dots.forEach((dot,i)=>dot.setAttribute('r',i+3===r?6:3));
    const label = document.querySelector('#tile-points text');
    label.textContent = '('+side+'; '+r*r+')';
    // At the right edge, lift the caption clear of the more densely spaced rows.
    const cx = Number(dots[r-3].getAttribute('cx')), cy = Number(dots[r-3].getAttribute('cy'));
    label.setAttribute('x',r===4?337:cx+(r===3?-8:12));
    label.setAttribute('y',cy-(r===12?1:r<5?34:12));
    label.setAttribute('text-anchor',r<5?'end':'start');
  }
  dots.forEach((dot,i)=>inspectPoint(dot,(i+3)+' × '+(i+3),()=>select(i+3)));
  rows.onchange = ()=>select(Number(rows.value));
  select(n);
}
function tileLimitAnswer([,,count]) {
  return Number.isInteger(Math.sqrt(count))?'yes':'no';
}
function showTileLimit(choice,checked,row) {
  const feedback = document.getElementById('tile-limit-feedback');
  if (!choice) { renderAnswerFeedback(feedback,'idle'); return; }
  const correct = choice === tileLimitAnswer(row);
  renderAnswerFeedback(feedback,correct?'correct':'incorrect');
  const [L,,count] = row, r = Math.floor(Math.sqrt(count));
  if (practiceMode==='practice') feedback.append(' ',!correct ?
    'Pamēģini rindā '+r+' plāksnes. Pamēģini arī ar '+(r+1)+'.' : r*r===count ?
    r+' × '+r+' = '+count+'. Mala ir '+L+' ÷ '+r+' m.' :
    'Starp '+r*r+' un '+(r+1)**2+' nav cita vesela skaitļa kvadrāta, tāpēc tieši '+count+' plāksnes šādi izvietot nevar.');
  return {status:correct?'correct':'incorrect'};
}
const tileSeries = bindRationalPractice({
  key:'tile', title:'Kāds ir vienas kvadrātveida bruģa plāksnes malas garums?', inputId:'tile-side',
  describe:describeTile, assess:assessTileSide, draw:drawTilePractice, showLimit:showTileLimit
});

const tileCount = 144;
const targetTileSide = tileSideForRow(Math.sqrt(tileCount));

function assessTileSide(answer) {
  if (!answer.trim()) return {status:'empty', hint:'Ievadi plāksnes malas garumu metros.'};
  try {
    const side = parsePracticeNumber(answer);
    if (practiceNumberEquals(side, parseDecimal(String(targetTileSide)))) return {status:'correct'};
    if (practiceNumberEquals(side, parseDecimal(String(targetTileSide ** 2)))) {
      return {status:'incorrect', hint:'36 m² ÷ 144 = 0,25 m². Tu atradi vienas plāksnes laukumu. Kāds malas garums kvadrātam dod šādu laukumu?'};
    }
    return {status:'incorrect', hint:'Malas garumam jābūt pozitīvam. Cik plākšņu ietilpst vienā rindā, ja rindu ir tikpat daudz kā plākšņu katrā rindā?'};
  } catch {
    return {status:'invalid', hint:'Ievadi malas garumu kā skaitli metros.'};
  }
}

function drawTilePractice() {
  const story = rationalStories.tiles;
  document.getElementById('tile-equation').textContent = story.equation;
  drawRationalStory({...story, axes:{...story.axes, yLabel:'Plākšņu skaits (gab.)'}, marked:[targetTileSide]}, 'tile');
}

function showTileLimit(choice) {
  const feedback = document.getElementById('tile-limit-feedback');
  if (!choice) { feedback.textContent = ''; return; }
  const correct = choice === 'no';
  renderAnswerFeedback(feedback, correct ? 'correct' : 'incorrect');
  if (practiceMode === 'practice') {
    feedback.append(' ', correct
      ? 'Ja rindā ir n plāksnes, arī rindu ir n. Kopā vajag n × n plāksnes. Ar 8 rindām pa 8 sanāk 64, ar 9 rindām pa 9 — 81. Starp 8 un 9 nav cita vesela rindu skaita, tāpēc tieši 72 plāksnes šādi izvietot nevar.'
      : 'Ja gar vienu terases malu ietilpst 8 plāksnes, cik ietilpst gar otru tikpat garo malu? Cik plākšņu sanāktu kopā? Pamēģini arī ar 9.');
  }
}

const tileSeries = bindRationalPractice({
  key:'tile', title:'Kāds ir vienas kvadrātveida bruģa plāksnes malas garums?', inputId:'tile-side',
  assess:assessTileSide, draw:drawTilePractice, showLimit:showTileLimit
});

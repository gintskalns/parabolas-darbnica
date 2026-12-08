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

const tileSeries = bindRationalPractice({
  key:'tile', title:'Kāds ir vienas kvadrātveida bruģa plāksnes malas garums?', inputId:'tile-side',
  assess:assessTileSide, draw:drawTilePractice
});

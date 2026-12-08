const tripExactGroup = tripBusCost / (10 - tripTicketPrice);
// x(11 − 4) must cover the whole bus. Round the group size up, never the price.
const tripMinimumGroup = Math.ceil(tripBusCost / (11 - tripTicketPrice));
function assessTripCount(answer, expected, hint) {
  if (!answer.trim()) return {status:'empty',hint:'Ievadi skolēnu skaitu.'};
  try {
    const correct = practiceNumberEquals(parsePracticeNumber(answer),parseDecimal(String(expected)));
    return correct ? {status:'correct'} : {status:'incorrect',hint};
  } catch {
    return {status:'invalid',hint:'Ievadi skolēnu skaitu kā veselu skaitli.'};
  }
}
function assessTripSize(answer) {
  return assessTripCount(answer,tripExactGroup,
    'No katra skolēna 10 € vispirms samaksā par biļeti. Cik paliek autobusam?');
}
function assessTripLimit(answer) {
  return assessTripCount(answer,tripMinimumGroup,'Pārbaudi, kura ir mazākā grupa, kam ar 11 € no katra pietiek gan biļetēm, gan autobusam.');
}
function drawTripPractice() {
  const story = rationalStories.trip;
  document.getElementById('trip-equation').textContent = story.equation;
  drawRationalStory({...story,marked:[tripExactGroup]}, 'trip');
}
function showTripLimit(answer, checked) {
  const feedback = document.getElementById('trip-limit-feedback');
  if (!checked) { feedback.textContent = ''; return; }
  const result = assessTripLimit(answer);
  const detail = practiceMode === 'answer' && result.status === 'incorrect' ? '' : result.hint;
  renderAnswerFeedback(feedback,result.status,detail);
  if (result.status !== 'correct' || practiceMode !== 'practice') return;
  const price = n => tripPrice(n).toFixed(2).replace('.',',');
  const min = tripMinimumGroup, prev = min-1;
  feedback.append(' ',prev+' skolēniem cena ir '+tripBusCost+'/'+prev+' + 4 ≈ '+price(prev)+' €, bet '+
    min+' skolēniem — '+tripBusCost+'/'+min+' + 4 ≈ '+price(min)+' €. Tāpēc '+prev+' vēl nepietiek, bet '+min+' jau pietiek.');
}
const tripSeries = bindRationalPractice({
  key:'trip', title:'Cik skolēniem jābrauc ekskursijā?', inputId:'trip-size',
  assess:assessTripSize, draw:drawTripPractice, showLimit:showTripLimit
});

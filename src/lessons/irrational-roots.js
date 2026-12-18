// The explanation is shared. Only the explorer and the opened solution
// show values from the current problem before the learner checks an answer.
const rootPrecision = document.getElementById('root-precision');
const rootPlaces = document.getElementById('root-places');
function rootParagraph(text) {
  const p = document.createElement('p');
  p.textContent = text;
  return p;
}
for (const id of ['root-kind-theory','practice-root-theory']) {
  document.getElementById(id).append(
    rootParagraph('Sakne ir x vērtība, pie kuras y = 0. Grafikā to nolasi tur, kur parabola šķērso x asi vai pieskaras tai.'),
    rootParagraph('Iracionālu skaitli nevar uzrakstīt kā divu veselu skaitļu daļu p/q, kur q ≠ 0. Tā decimālpieraksts ir bezgalīgs un neperiodisks. Salīdzini ar 1/3 = 0,333… Tā pieraksts arī turpinās bezgalīgi, taču cipars 3 atkārtojas periodiski. Tāpēc 1/3 ir racionāls.'),
    rootParagraph('Kustinot slīdņus, mainās parabolas forma vai novietojums. Apskati diskriminantu D = b² − 4ac. Koeficients b ietekmē b², bet a un c ietekmē reizinājumu 4ac. Tāpēc var mainīties arī skaitlis zem saknes zīmes formulā x = (−b ± √D)/(2a).'),
    rootParagraph('Ja koeficienti ir racionāli, a ≠ 0 un D > 0, sakņu veidu nosaka √D. Pieskaitot racionālu skaitli un dalot ar racionālu skaitli, kas nav nulle, iracionāls skaitlis paliek iracionāls. Komats vien vēl neko neizšķir. Piemēram, √0,25 = 0,5.')
  );
}
function renderRootKind(analysis) {
  const [a,b,c] = analysis.coefficients;
  const radical = a.n && analysis.sign > 0 ? rationalRadical(analysis.D) : null;
  let title, reason;
  if (!a.n) {
    title = b.n ? 'Viena racionāla sakne' : c.n ? 'Nav sakņu' : 'Visi reālie skaitļi';
    reason = b.n ? 'Paliek lineāra funkcija y = bx + c. Taisne krusto x asi pie x = −c/b.' :
      c.n ? 'Paliek konstanta funkcija y = c. Tās grafiks nekrusto x asi.' : 'Visiem x ir spēkā y = 0. Grafiks sakrīt ar x asi.';
  } else if (analysis.sign < 0) {
    title = 'Nav reālu sakņu';
    reason = 'D < 0. Reāla skaitļa kvadrāts nevar būt negatīvs. Parabola nesasniedz x asi.';
  } else if (analysis.sign === 0) {
    title = 'Viena divkārša sakne';
    reason = 'D = 0, tāpēc √D = 0. Abas zīmes formulā dod vienu un to pašu racionālo skaitli. Parabola pieskaras x asij.';
  } else if (radical) {
    title = 'Divas racionālas saknes';
    reason = '√D = ' + practiceDecimalCommas(workedDecimal(radical)) +
      '. Šo skaitli var uzrakstīt kā daļu, tāpēc abas saknes ir racionālas.';
  } else {
    title = 'Divas iracionālas saknes';
    reason = irrationalReason(analysis.D);
  }
  document.getElementById('root-kind-title').textContent = title;
  document.getElementById('root-kind-values').textContent = a.n ?
    practiceDecimalCommas(discriminantSteps(analysis).split('\n')[1]) : 'Ja a = 0, loceklis ax² pazūd. Diskriminants nav vajadzīgs.';
  document.getElementById('root-kind-reason').textContent = reason;
  document.getElementById('root-kind').hidden = false;
  return radical;
}
function irrationalReason(D) {
  const odd = Math.abs(D.e % 2);
  const n = D.n * (odd ? 10n : 1n);
  const lower = integerSquareRoot(n);
  const scale = (D.e-odd)/2;
  const factor = scale < 0 ? '/' + decimalPower(-scale) : scale > 0 ? ' · ' + decimalPower(scale) : '';
  const bounds = n.toString().length < 16 && Math.abs(scale) < 6 ?
    '√D = √' + n + factor + '. Tā kā ' + lower + '² < ' + n + ' < ' + (lower+1n) +
    '², skaitlis ' + n + ' nav vesela skaitļa kvadrāts. Tātad √' + n + ' ir iracionāls skaitlis.' :
    'D ir pozitīvs, bet to nevar izteikt kā racionāla skaitļa kvadrātu.';
  return bounds + ' Tāpēc abas saknes ir iracionālas.';
}
function showRootPrecision({places,choices}) {
  rootPlaces.replaceChildren(...choices.map(p => new Option(String(p),String(p),false,p === places)));
  document.getElementById('root-precision-note').textContent = choices[0] > 2 ?
    'Saknes ir ļoti tuvas. Lai tās atšķirtu, vajag vismaz ' + choices[0] + ' ciparus aiz komata.' : '';
  document.getElementById('rounding-tip').textContent = 'Zīme ≈ nozīmē “aptuveni vienāds ar”. Aprēķinā saglabā pilnu precizitāti. Tikai beigās apskati ' +
    (places+1) + '. ciparu aiz komata. Ja tas ir 5 vai lielāks, palielini pēdējo paturēto ciparu par 1.';
  rootPrecision.hidden = false;
}
rootPlaces.addEventListener('change', () => {
  const rootPlacesValue = Number(rootPlaces.value);
  if (!currentExercise?.irrational?.choices.includes(rootPlacesValue)) return;
  updateDraft({rootPlaces:rootPlacesValue,status:'idle'});
  displayWork(activeWork());
});
function irrationalKey({form,units,places}) {
  return units.map((n,i) => ['x₁','x₂'][i] + ' = ' + exactIrrationalText(form,i) +
    ' ≈ ' + rootDecimal(n,places)).join('\n');
}
function explainPracticeRoots({D,irrational}) {
  const {form,places,units} = irrational;
  practiceDisc.textContent += '\n' + irrationalReason(D);
  if (!decimalSame(form.factor,parseDecimal('1'))) {
    const k = practiceDecimalCommas(workedOperand(form.factor));
    practiceRoots.append(rootParagraph('√D = ' + k + ' · √' + form.radicand +
      '. Lai iegūtu precīzo pierakstu, daļas skaitītāju un saucēju dalām ar ' + k + '.'));
  }
  const digits = irrationalUnits(form,places+1,false);
  const lines = digits.map((n,i) => {
    const next = Number((n < 0n ? -n : n) % 10n);
    return rootParagraph(['x₁','x₂'][i] + ' = ' + rootDecimal(n,places+1) + '… ≈ ' + rootDecimal(units[i],places) +
      '. Nākamais cipars ir ' + next + (next >= 5 ? ', tāpēc noapaļojam prom no nulles.' : ', tāpēc paturētos ciparus nemainām.'));
  });
  const steps = document.createElement('span');
  steps.textContent = 'Noapaļojam tikai beigās. Zīme ≈ apzīmē tuvinājumu.';
  practiceRoots.append(steps,...lines);
}

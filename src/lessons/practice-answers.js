// Grading and hints use the exact decimal and quadratic helpers.
function symmetrySigns(exercise) {
  return exercise.coefficients[0].n > 0n ? ['+','−','+'] : ['−','+','−'];
}
// An empty or malformed field has no mathematical verdict.
function checkedNumber(text, expected) {
  try { return practiceNumberEquals(parsePracticeNumber(text),expected); } catch { return null; }
}
function assessSymmetry(exercise, answer, signs) {
  const axis = exactQuotient(decimalTimes(exercise.coefficients[1],-1n),decimalTimes(exercise.coefficients[0],2n));
  const axisMatch = checkedNumber(answer,axis);
  const axisOK = axisMatch === true, numeric = axisMatch !== null;
  const signsOK = symmetrySigns(exercise).map((sign,i) => sign === signs[i]);
  const hints = ['Pārbaudi zīmi pa kreisi no abām saknēm.', 'Pārbaudi, vai starp saknēm grafiks ir virs vai zem x ass.', 'Pārbaudi zīmi pa labi no abām saknēm.'];
  const wrongSign = signsOK.findIndex((ok,i) => signs[i] && !ok);
  const incorrect = (numeric && !axisOK) || wrongSign !== -1;
  const status = !answer.trim() ? 'empty' : !numeric ? 'invalid' : incorrect ? 'incorrect' : signs.includes('') ? 'empty' : 'correct';
  const axisHint = axisOK ? 'Simetrijas ass ir pareiza.' : !answer.trim() ? 'Ievadi simetrijas asi.' : !numeric ? 'Ievadi asi kā skaitli.' : 'Pārbaudi abu sakņu vidējo vērtību.';
  const signHint = wrongSign >= 0 ? hints[wrongSign] : signs.includes('') ? 'Izvēlies zīmi katrā intervālā.' : '';
  return {status,axisOK,signsOK,hint:status === 'correct' ? undefined : [axisHint,signHint].filter(Boolean).join(' ')};
}
function pointK([x,y]) { return x * y; }
function assessDiscriminant(exercise, input, rootCount) {
  const prompts = [];
  const correctD = checkedNumber(input,exercise.D);
  const correctCount = rootCount === '' ? null : Number(rootCount) === exercise.roots.length;
  const hasError = correctD === false || correctCount === false;
  const steps = {
    D:correctD === null ? (input.trim() ? 'invalid' : 'empty') : correctD ? 'correct' : 'incorrect',
    count:correctCount === null ? 'empty' : correctCount ? 'correct' : 'incorrect'
  };
  const errors = {};
  if (correctD===false) errors.D = 'discriminant';
  if (correctCount===false) errors.count = 'root-count';
  if (correctD === null) {
    prompts.push(input.trim() ? 'Pārbaudi D vērtības pierakstu.' : 'Ievadi aprēķināto D vērtību.');
  }
  if (rootCount === '') prompts.push('Izvēlies dažādo reālo sakņu skaitu.');
  if (prompts.length) return {steps,errors,message:prompts.join(' '), invalid:correctD === null ? 'D' : 'count', hasError};

  // Abus soļus salīdzinām ar pašreizējo vienādojumu neatkarīgi vienu no otra.
  if (correctD && correctCount) return {steps,errors,message:'Pareizi!'};
  if (correctD) return {steps,errors,hints:Object.keys(errors),hasError,message:'Diskriminants ir pareizs. Pārbaudi, ko tā zīme nozīmē sakņu skaitam.'};
  if (correctCount) return {steps,errors,hints:Object.keys(errors),hasError,message:'Sakņu skaits ir pareizs. Pārbaudi b² un reizinājuma 4ac zīmi.'};
  return {steps,errors,hints:Object.keys(errors),hasError,message:'Pārbaudi b² un reizinājuma 4ac zīmi. Pēc tam pēc diskriminanta zīmes nosaki sakņu skaitu.'};
}
function assessVertex(exercise, x, y) {
  const coordinates = exercise.exactVertex ?? decimalVertex(exercise).map(n => parseDecimal(String(n)));
  const matches = [x,y].map((input,i) => checkedNumber(input,coordinates[i]));
  const hasError = matches.includes(false);
  for (const [i, input] of [x, y].entries()) {
    if (matches[i] === null) {
      const label = i === 0 ? 'xᵥ' : 'yᵥ';
      const message = input.trim()
        ? 'Pārbaudi skaitļa pierakstu laukā ' + label + '.'
        : 'Ievadi skaitli laukā ' + label + '.';
      return {message, invalid:i, hasError};
    }
  }
  const [xCorrect, yCorrect] = matches;
  if (xCorrect && yCorrect) return {message:'Pareizi!'};
  if (xCorrect) return {hasError,message:'x koordināta ir pareiza. Ievieto šo x funkcijā, lai atrastu y.'};
  if (yCorrect) return {hasError,message:'y koordināta ir pareiza. Pārbaudi simetrijas asi.'};
  return {hasError,message:'Vispirms aprēķini xᵥ = −b/(2a).'};
}
function parseLocalizedDecimal(text) {
  return parseDecimal(text.trim().replace('−', '-').replace(',', '.'));
}
function parsePracticeNumber(text) {
  if (!text.includes('/')) return parseLocalizedDecimal(text);
  // Keep the numerator and denominator exact, including non-terminating fractions.
  const fraction = /^([+−-]?\d{1,160})\s*\/\s*(\d{1,160})$/u.exec(text.trim());
  if (!fraction || BigInt(fraction[2]) === 0n) throw new RangeError('Nederīga daļa.');
  return {...parseLocalizedDecimal(fraction[1]), denominator:BigInt(fraction[2])};
}
function practiceNumberEquals(value, expected) {
  if (value.radicand !== undefined || expected.radicand !== undefined) {
    return value.radicand === expected.radicand && value.negative === expected.negative;
  }
  return decimalSame(decimalTimes(value, expected.denominator ?? 1n), decimalTimes(expected, value.denominator ?? 1n));
}
function rootValueText(token) {
  return token.trim().replace(/^x(?:_?[12]|[₁₂])?\s*=\s*/i, '');
}
function rootTokens(answer) {
  return answer.split(';').filter(part => part.trim()).map(rootValueText);
}
function parseRootWithRadical(text) {
  const match = /^([+−-]?)\s*(?:√\s*(\d{1,160})|sqrt\(\s*(\d{1,160})\s*\))$/i.exec(text);
  if (!match) return parsePracticeNumber(text);
  return {radicand:BigInt(match[2] ?? match[3]), negative:match[1] === '-' || match[1] === '−'};
}
function rootParser(roots) {
  return roots.some(root => root.radicand !== undefined) ? parseRootWithRadical : parsePracticeNumber;
}
// An example must not disclose even one root. Use the same exact parser as grading.
function safeRootExample(roots, candidate, equals = practiceNumberEquals) {
  const symbols = 'x₁; x₂';
  try {
    const values = rootTokens(candidate).map(rootParser(roots));
    const matches = root => values.some(v=>equals(v,typeof root==='number' ? parseDecimal(String(root)) : root));
    if (values.length===2 && !roots.some(matches)) return candidate;
  } catch { /* Unknown notation is not a safe numeric example. */ }
  return symbols;
}
// Build 2(x − left)(x − right) from small integers. The five pairs are
// disjoint and have distinct discriminants and vertices, so at most four
// can conflict with two roots, one discriminant and one ordered vertex.
function rootReferenceExample(exercise) {
  const roots = exercise.exactRoots ?? exercise.roots;
  const vertex = exercise.exactVertex ?? decimalVertex(exercise).map(n=>parseDecimal(String(n)));
  for (const [left,right] of [[2,4],[5,9],[6,12],[7,15],[8,18]]) {
    const x = (left+right)/2, y = 2*(x-left)*(x-right);
    const b = 2*(left+right), c = 2*left*right, d = b*b-8*c;
    if (checkedNumber(String(d),exercise.D)) continue;
    if (checkedNumber(String(x),vertex[0]) && checkedNumber(String(y),vertex[1])) continue;
    if (safeRootExample(roots,left+'; '+right)==='x₁; x₂') continue;
    if (exercise.irrational && [left,right].some(n => [0,1].some(i =>
      matchesIrrational(parseDecimal(String(n)),exercise.irrational,i)))) continue;
    return {left,right,x,y,b,c,d};
  }
}
function commaSeparatedPair(answer, parseRoot) {
  // A list separator can sit next to a decimal comma. Both sides must be valid numbers.
  for (let i = answer.indexOf(','); i !== -1; i = answer.indexOf(',', i + 1)) {
    const pair = [answer.slice(0, i), answer.slice(i + 1)].map(rootValueText);
    try {
      pair.forEach(parseRoot);
      return pair;
    } catch { /* Try the next comma. */ }
  }
  return null;
}
function assessPoint(point, answer) {
  if (!answer.trim()) return {status:'empty', hint:'Ievadi k vērtību.'};
  try {
    const correct = practiceNumberEquals(parsePracticeNumber(answer), parseDecimal(String(pointK(point))));
    return {status:correct ? 'correct' : 'incorrect'};
  } catch {
    return {status:'invalid', hint:'Ievadi k vērtību kā skaitli.'};
  }
}
function assessAnswer(roots, answer, none, equals = practiceNumberEquals,
    numericalHint = 'Ievieto katru savu x vērtību sākotnējā vienādojumā. Vai iegūsti 0?') {
  if (none) {
    return roots.length === 0 ? {status:'correct'} : {
      status:'incorrect', hint:'Pārbaudi diskriminanta zīmi. Kad vienādojumam nav reālu sakņu?'
    };
  }
  const parseRoot = rootParser(roots);
  if (roots.length === 2 && !answer.includes(';')) {
    const pair = commaSeparatedPair(answer, parseRoot);
    if (pair) return {status:'invalid', hint:'Šķiet, ka ievadīji divas saknes. Atdali tās ar semikolu, piemēram: ' + safeRootExample(roots,pair.join('; '),equals) + '.'};
  }
  const tokens = rootTokens(answer);
  if (!tokens.length) return {status:'empty'};
  let numbers;
  try {
    numbers = tokens.map(parseRoot);
  } catch {
    return {status:'invalid'};
  }
  // Skaitām dažādās atrastās saknes, lai atkārtots skaitlis nedotu otru sakni.
  const expected = roots.map(value => typeof value === 'number' ? parseDecimal(String(value)) : value);
  const matched = expected.filter(root => numbers.some(number => equals(number, root))).length;
  if (numbers.length === expected.length && matched === expected.length) return {status:'correct'};
  const partial = expected.length === 2 && matched === 1 ? 'Viena sakne ir pareiza. Pārbaudi otru.' : undefined;
  return {status:'incorrect', hint:partial || numericalHint, partial};
}

function assessIrrational(practice, answer, none, symbolic) {
  const {places,units} = practice;
  const expected = units.map((n,index) => ({
    ...decimalNormalize(n,-places), index,
    ...(symbolic ? {radicand:symbolic,negative:index === 0} : {})
  }));
  const equals = (value,root) => value.radicand !== undefined ?
    practiceNumberEquals(value,root) : matchesIrrational(value,practice,root.index);
  const hint = 'Noapaļo tikai beigās. Apskati ' + (places+1) +
    '. ciparu aiz komata. Ja tas ir 5 vai lielāks, palielini pēdējo paturēto ciparu par 1.';
  // A single correct decimal comma must not be interpreted as a list separator.
  if (!none && !answer.includes(';') && answer.includes(',')) {
    try {
      const first = parsePracticeNumber(rootValueText(answer));
      if (expected.some(root=>equals(first,root))) {
        const partial = 'Viena sakne ir pareiza. Pievieno otru aiz semikola.';
        return {status:'incorrect',partial,hint:partial};
      }
    } catch { /* Let the standard parser give its format hint. */ }
  }
  const verdict = assessAnswer(expected,answer,none,equals,hint);
  if (!none && verdict.status === 'incorrect') {
    const tokens = rootTokens(answer);
    if (tokens.length === 2) {
      const [x,y] = tokens.map(rootParser(expected));
      if (practiceNumberEquals(x,y)) return {...verdict,hint:'Ievadīji vienu un to pašu sakni divreiz. Aprēķini arī otru, mainot zīmi pirms √D.'};
    }
    if (verdict.partial) verdict.hint = verdict.partial + ' ' + hint;
  }
  return verdict;
}
function assessPracticeRoots(exercise,answer,none) {
  return exercise.irrational ?
    assessIrrational(exercise.irrational,answer,none,exercise.exactRoots?.[0]?.radicand) :
    assessAnswer(exercise.exactRoots ?? exercise.roots,answer,none);
}

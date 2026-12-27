// Parse each side independently. An equation has a narrower grammar than the function explorer.
const taskLengthError = 'Uzdevumā drīkst būt ne vairāk kā 512 rakstzīmes.';
function isEquationInput(text) {
  return /[<>≤≥≠]/u.test(text) || (text.includes('=') && !/^\s*y\s*=[^=]*$/i.test(text));
}
function equationSide(text) {
  if (/[()]/.test(text)) throw new Error('Iekavas šajā versijā vēl netiek atbalstītas.');
  if (text.includes('/')) throw new Error('Dalīšana vienādojumā, arī dalīšana ar x, vēl netiek atbalstīta.');
  if (/[*·×]/.test(text)) throw new Error('Reizināšanas zīme šajā versijā vēl netiek atbalstīta.');
  const {coefficients} = readPowerSum(text.trim().replaceAll('−','-').replaceAll(',','.'), 2);
  return [...Array(3-coefficients.length).fill(parseDecimal('0')), ...coefficients];
}
function readStudentEquation(original) {
  if (original.length > 512) throw new Error(taskLengthError);
  if (/[<>≤≥≠]/u.test(original)) throw new Error('Nevienādības vēl netiek atbalstītas.');
  const sides = original.split('=');
  if (sides.length !== 2) throw new Error('Vienādojumā atstāj tieši vienu vienādības zīmi.');
  if (!sides[0].trim()) throw new Error('Trūkst vienādojuma kreisās puses.');
  if (!sides[1].trim()) throw new Error('Trūkst vienādojuma labās puses.');
  const [left,right] = sides.map(equationSide);
  const difference = left.map((v,i)=>decimalAdd(v,decimalTimes(right[i],-1n)));
  // A decimal string from the exact significand avoids a round trip through Number.
  const fieldValues = difference.map(v=>v.e === 0 ? String(v.n) : v.n+'e'+v.e);
  const analysis = decimalAnalysis(fieldValues);
  const [a,b,c] = analysis.coefficients;
  const all = !a.n && !b.n && !c.n;
  let nativeRoots = decimalRoots(analysis);
  let exact = [];
  const radical = a.n && analysis.sign >= 0 ? rationalRadical(analysis.D) : null;
  if (radical) {
    exact = rationalQuadraticRoots(analysis,radical);
  } else if (!a.n && b.n) {
    exact = [exactQuotient(decimalTimes(c,-1n),b)];
  }
  if (exact.length) {
    // Match decimalRoots' branch order for the shared graph and solution renderers.
    if (b.n >= 0n) exact.reverse();
    nativeRoots = exact.map(root=>decimalRatio(root,{n:root.denominator,e:0}));
  }
  const roots = nativeRoots.map((value,i)=>({value,exact:exact[i]})).sort((l,r)=>l.value-r.value);
  const vertex = a.n ? decimalVertex(analysis) : [];
  if (![...nativeRoots,...vertex].every(Number.isFinite) ||
      (roots.length===2 && roots[0].value===roots[1].value)) throw new RangeError(DECIMAL_LIMIT);
  const irrational = roots.length === 2 && !radical ? irrationalPractice(analysis.coefficients) : null;
  return {original,left,right,analysis,fieldValues,nativeRoots,roots,all,vertex,radical,irrational};
}
function assessStudentEquation(model, type, text) {
  if (type !== 'roots' || model.all) {
    const correct = model.all ? type === 'all' : type === 'none' && !model.roots.length;
    return {status:correct?'correct':'incorrect'};
  }
  if (model.irrational) {
    const result = assessIrrational(model.irrational,text,false);
    if (result.status === 'incorrect' && !result.partial) {
      result.hint += ' Ievieto katru savu x vērtību abās pusēs. Vai rezultāti ir aptuveni vienādi?';
    }
    return result;
  }
  return assessAnswer(model.roots.map(root=>root.exact),text,false,practiceNumberEquals,
    'Ievieto katru savu x vērtību abās vienādojuma pusēs. Vai iegūsti vienādas vērtības?');
}
// A probe is independent of the answer and of the floating-point SVG projection.
// For x = n/d keep every ordinate over d² until the final display step.
function equationProbe(model,x) {
  const d = x.denominator ?? 1n, denominator = d*d;
  const value = ([a,b,c]) => exactPolynomialValue([a,decimalTimes(b,d),decimalTimes(c,denominator)],x);
  const f = value(model.left), g = value(model.right);
  const h = decimalAdd(f,decimalTimes(g,-1n));
  const distance = h.n < 0n ? decimalTimes(h,-1n) : h;
  return {x,f,g,h,distance,denominator};
}
function equationRows(model) {
  return [-1,0,1,2,3].map(x=>equationProbe(model,parseDecimal(String(x))));
}
function equationProbeNumber(value,denominator=1n) {
  return denominator===1n ? decimalNumber(value) : decimalRatio(value,{n:denominator,e:0});
}
function equationAttemptPoints(model,kind,text,verdict) {
  if (kind!=='roots' || verdict.status!=='incorrect') return [];
  // The grader remains authoritative, including its rounding rule for irrational roots.
  try {
    return rootTokens(text).map(parsePracticeNumber).filter(x=>{
      if (model.irrational) return !model.roots.some((_,i)=>matchesIrrational(x,model.irrational,i));
      return true;
    }).map(x=>equationProbe(model,x)).filter(row=>row.h.n!==0n);
  } catch {
    // A solution set such as “all” can reject the answer kind before parsing input.
    return [];
  }
}
function equationRootText(root) {
  const rounded = roundedDecimal(root.value);
  if (practiceNumberEquals(rounded.decimal,root.exact)) return rounded.text;
  return formatPracticeRatio(root.exact,root.exact.denominator);
}
function substitutionSide(side,root) {
  const divisor = root.denominator??1n, squared = divisor*divisor;
  const [a,b,c] = side;
  const result = exactPolynomialValue([a,decimalTimes(b,divisor),decimalTimes(c,squared)],root);
  return formatPracticeRatio(result,squared);
}
function studentEquationSteps(model) {
  const {left,right,analysis,nativeRoots,roots,all} = model;
  const [a,b,c] = analysis.coefficients;
  const poly = polynomialText(analysis.coefficients);
  const steps = ['No abām pusēm atņemam labo pusi ('+polynomialText(right)+'). Savācam līdzīgos locekļus: '+poly+' = 0.'];
  if (a.n) {
    steps.push('a = '+workedDecimal(a)+', b = '+workedDecimal(b)+', c = '+workedDecimal(c)+'.\n'+discriminantSteps(analysis));
    if (analysis.sign < 0) {
      steps.push(quadraticRootSteps(analysis,rootResults(analysis,nativeRoots,model.radical)));
    } else {
      const minusB = workedDecimal(decimalTimes(b,-1n));
      const divisor = workedOperand(decimalTimes(a,2n));
      const radical = model.radical ? workedDecimal(model.radical) : '√('+workedDecimal(analysis.D)+')';
      steps.push(analysis.sign === 0 ? 'x = −b/(2a) (divkārša sakne)\nx = '+minusB+' ÷ '+divisor :
        'x = (−b ± √D)/(2a)\nx = ('+minusB+' ± '+radical+')/'+divisor);
    }
  } else if (b.n) {
    steps.push('Lineārs vienādojums: x = −c/b = '+workedDecimal(decimalTimes(c,-1n))+' ÷ '+workedOperand(b)+'.');
  } else {
    steps.push(all ? '0 = 0 ir patiesa vienādība katram x. Atrisinājums: visi reālie x.' :
      workedDecimal(c)+' = 0 nav patiesa vienādība. Atrisinājumu nav.');
  }
  const rootStep = roots.length ? steps.length + 1 : null;
  if (model.irrational) {
    const {form,units,places} = model.irrational;
    const exact = ['x₁','x₂'].map((label,i)=>label+' = '+exactIrrationalText(form,i)).join(', ');
    const rounded = ['x₁','x₂'].map((label,i)=>label+' ≈ '+rootDecimal(units[i],places)).join(', ');
    steps.push(exact + '.\n' + rounded + '.\n' + irrationalReason(analysis.D));
  } else if (roots.length) {
    steps.push(roots.map((root,i)=>{
      const value=equationRootText(root);
      return (roots.length===1?'x':['x₁','x₂'][i])+' = '+value;
    }).join(', ')+'.');
  }
  for (const [i,root] of roots.entries()) {
    const p = model.irrational;
    const x = root.exact ?? decimalNormalize(p.units[i],-p.places);
    const operand = root.exact ? equationRootText(root) : rootDecimal(p.units[i],p.places);
    const arg = /[−/.,]/.test(operand) ? '('+operand+')' : operand;
    const check = side=>polynomialText(side,false,arg)+' = '+substitutionSide(side,x);
    steps.push((root.exact?'Pārbaude pie x = ':'Pārbaude ar tuvināto x = ')+operand+
      ': kreisā puse '+check(left)+', labā puse '+check(right)+'.');
  }
  return {steps:steps.map(practiceDecimalCommas), rootStep};
}

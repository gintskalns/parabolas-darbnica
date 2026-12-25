function hasVertexWork(work) { return !!(work.vertexX || work.vertexY || work.vertexChecked); }
function hasDiscriminantWork(work) { return !!(work.discriminant || work.rootCount !== '' || work.discriminantChecked); }
const emptyExtras = {vertexX:'', vertexY:'', vertexChecked:false, discriminant:'', rootCount:'', discriminantChecked:false};
const statusLabels = {correct:'Pareizi!', incorrect:'Nepareizi', idle:'Nav pārbaudīts', empty:'Nav pārbaudīts', invalid:'Nav pārbaudīts'};
function hasCheckedError(work) {
  return work.hadErrors === true || currentAnswerHasError(work);
}
// Save the original secondary feedback as plain data. Older releases only
// stored a discriminant error flag and, for the pilot, per-step outcomes.
function checkedResult({message,invalid,hasError}) {
  return {message,invalid,hasError:!!hasError};
}
function discriminantFeedbackFor(work,exercise) {
  if (work.discriminantResult) return work.discriminantResult;
  if (work.kind==='saved' && typeof work.discriminantError==='boolean') {
    const steps = work.stepHistory?.findLast(e=>e?.kind==='check' && e.steps?.D)?.steps;
    const incomplete = value=>value==='empty' || value==='invalid';
    const invalid = incomplete(steps?.D) || !work.discriminant.trim() ? 'D' :
      incomplete(steps?.count) || !work.rootCount ? 'count' : undefined;
    return {invalid,hasError:work.discriminantError,
      message:invalid ? 'Pārbaudi ievadītos datus.' : work.discriminantError ? 'Nepareizi' : 'Pareizi!'};
  }
  return assessDiscriminant(exercise,work.discriminant,work.rootCount);
}
// The notebook only knows recorded verdicts. Missing secondary grades in
// old records are not a reason to run today's checks while browsing.
function savedAnswerHasError(work) {
  return work.status==='incorrect' || work.limitStatus==='incorrect' ||
    !!(work.vertexChecked && work.vertexResult?.hasError) ||
    !!(work.discriminantChecked && (work.discriminantError || work.discriminantResult?.hasError));
}
function currentAnswerHasError(work) {
  if (work.kind==='saved' && savedAnswerHasError(work)) return true;
  if (work.running === 'climb' && work.checkpointChecked && checkpointVerdict(runValues(work.running,work.answer).at(-1)).status === 'incorrect') return true;
  if (work.trip && work.kind === 'saved' && work.limitChecked && !work.limitStatus &&
      assessTripLimit(work.limitAnswer,work.variantV1).status === 'incorrect') return true;
  if (work.printer && work.limitAnswer === 'yes') return true;
  if (work.tile && work.limitAnswer && work.limitAnswer !== tileLimitAnswer(storyData(work))) return true;
  if (work.point && work.quadrantsChecked && work.quadrants && work.quadrants !== hyperbolaQuadrants(pointK(work.point))) return true;
  if (work.status !== 'idle') {
    if (work.kind!=='saved' && work.domain) return assessDomain(work).hasError;
    if (work.kind!=='saved' && work.power) return assessPowers(work.power[0],work.values).hasError;
    if (work.status === 'incorrect') return true;
  }
  if (!work.vertexChecked && !work.discriminantChecked) return false;
  const exercise = exerciseForWork(work);
  return !!((work.vertexChecked && (work.vertexResult ?? assessVertex(exercise,work.vertexX,work.vertexY)).hasError) ||
    (work.discriminantChecked && (work.discriminantError ?? assessDiscriminant(exercise,work.discriminant,work.rootCount).hasError)));
}
// @include core/parse-stored.js
function validEquation(c) {
  if (!Array.isArray(c) || c.length !== 3 || !leadingCoefficients.includes(c[0]) ||
      !c.every(Number.isFinite)) return false;
  const key = equationKey(c);
  if (integerEquationKeys.has(key) || simplerEquationKeys.has(key)) return true;
  if (!c.every(n => Math.abs(n) <= 10 && Number(n.toFixed(2)) === n)) return false;
  if (initialSet.some(fixed => sameEquation(fixed, c)) ||
      legacyInitialSet.some(fixed => sameEquation(fixed, c))) return true;
  const [a,b,constant] = c;
  const center = Math.round(-b * ticksPerUnit / (2 * a));
  const offset = Math.round(constant * ticksPerUnit ** 2 / a) - center ** 2;
  // Ar a = 1 der arī vecā ģeneratora rādiusi līdz piecām iedaļām abos virzienos.
  if (a !== 1 && a * offset < 0 && Math.abs(offset) > 9) return false;
  return Math.abs(center) <= 10 && b === -2 * a * center / ticksPerUnit &&
    [0,4,9,16,25].includes(Math.abs(offset)) &&
    constant === a * (center ** 2 + offset) / ticksPerUnit ** 2;
}
function validPoint(point) {
  return Array.isArray(point) && point.length === 2 && point.every(n => practiceCoordinates.includes(n));
}
function validPointSet(set) {
  return Array.isArray(set) && set.length === 4 && set.every(validPoint) &&
    new Set(set.map(pointK)).size === 4 && set.some(p => pointK(p) > 0) && set.some(p => pointK(p) < 0);
}
function validSet(set) {
  return Array.isArray(set) && set.length === initialSet.length && set.every(validEquation) &&
    new Set(set.map(equationKey)).size === set.length;
}
function readRecord(text,epoch) {
  const r = parseStored(text, 30000);
  if (!r || !['draft','saved'].includes(r.kind)) return null;
  // Only device reads supply an epoch (null before the first deletion).
  // Untagged records are valid through legacy deletions, but never after v2.
  if (epoch!==undefined && (Object.hasOwn(r,'deletionGeneration') ?
      r.deletionGeneration!==epoch : epoch?.startsWith('v2:'))) return null;
  if ('variantV1' in r && (!Array.isArray(r.variantV1) || !storyPools[storyKey(r)]?.some(row=>sameEquation(row,r.variantV1)))) return null;
  if ('running' in r) {
    if ('weekVariant' in r && (r.running !== 'week' || !validTrainingWeekId(r.weekVariant))) return null;
    if (typeof r.running !== 'string' || !Object.hasOwn(runLessons,r.running) || typeof r.predicted !== 'boolean' || r.noRoots ||
        ['tile','trip','printer','polynomial','own','symmetry','domain','point','power','coefficients','slot'].some(key => key in r) || !validRunningAnswer(r.running,r.answer)) return null;
  } else if ('tile' in r) {
    // Earlier tile attempts have no follow-up answer. Preserve their original grade.
    if (r.tile !== true || r.noRoots || ('limitAnswer' in r && !['','yes','no'].includes(r.limitAnswer)) ||
        ['trip','printer','polynomial','own','symmetry','domain','point','power','coefficients','slot'].some(key => key in r)) return null;
  } else if ('trip' in r) {
    if (r.trip !== true || r.noRoots || typeof r.limitAnswer !== 'string' || r.limitAnswer.length > 128 ||
        typeof r.limitChecked !== 'boolean' ||
        ['printer','polynomial','own','symmetry','domain','point','power','coefficients','slot'].some(key => key in r)) return null;
  } else if ('printer' in r) {
    if (r.printer !== true || !['','yes','no'].includes(r.limitAnswer) || r.noRoots ||
        ['polynomial','own','symmetry','domain','point','power','coefficients','slot'].some(key => key in r)) return null;
  } else if ('polynomial' in r) {
    const task = r.polynomial;
    if (r.kind !== 'saved' || !task || typeof task !== 'object' ||
        !['practice','answer'].includes(r.mode) || !['correct','incorrect','invalid','idle'].includes(r.status) ||
        ['own','symmetry','domain','point','power','coefficients','slot'].some(key => key in r)) return null;
    if ('lesson' in task) {
      if (!['root-multiplicity-v1','roots-and-point-v1'].includes(task.lesson) || Object.keys(task).length !== 1) return null;
    } else if (!Array.isArray(task.coefficients) || !(task.behavior ? [3,4,5] : [4]).includes(task.coefficients.length) ||
        !task.coefficients.every(Number.isSafeInteger) ||
        ('behavior' in task && (task.behavior !== true || !Array.isArray(task.candidates))) ||
        ('candidates' in task ? !Array.isArray(task.candidates) || task.candidates.length !== (task.behavior ? 2 : 4) ||
         !task.candidates.every(Number.isSafeInteger) || new Set(task.candidates).size !== task.candidates.length || 'x' in task : !Number.isFinite(task.x))) return null;
  } else if ('symmetry' in r) {
    if (!validSymmetry(r.symmetry) || ['own','domain','point','power','coefficients','slot'].some(key => key in r) ||
        r.noRoots || !Array.isArray(r.signs) || r.signs.length !== 3 || !r.signs.every(s => ['','+','−'].includes(s))) return null;
  } else if ('own' in r) {
    if (r.own !== true || 'domain' in r || 'point' in r || 'power' in r || 'slot' in r ||
        !Array.isArray(r.coefficients) || r.coefficients.length !== 3 ||
        !r.coefficients.every(s => typeof s === 'string' && s.length <= 256)) return null;
    try { exerciseForWork(r); } catch { return null; }
  } else if ('domain' in r) {
    if (!validDomain(r.domain) || 'power' in r || 'point' in r || 'coefficients' in r ||
        typeof r.excluded !== 'string' || r.excluded.length>128) return null;
  } else if ('power' in r) {
    if (!validPower(r.power) || 'point' in r || 'coefficients' in r || r.noRoots || r.answer !== '' ||
        !Array.isArray(r.values) || r.values.length !== 4 ||
        !r.values.every(value=>typeof value==='string' && value.length<=128)) return null;
  } else if ('point' in r) {
    if (!validPoint(r.point) || 'coefficients' in r || r.noRoots) return null;
  } else if (!validEquation(r.coefficients)) return null;
  if (typeof r.notes !== 'string' || r.notes.length > 4000 || typeof r.answer !== 'string' || r.answer.length > (r.running ? 600 : r.polynomial ? 160 : 128) ||
      typeof r.noRoots !== 'boolean' || typeof r.status !== 'string' || !Object.hasOwn(statusLabels, r.status) ||
      !Number.isSafeInteger(r.time) || r.time < 0 || r.time > 8640000000000000) return null;
  const c = r.coefficients;
  if ('hadErrors' in r && typeof r.hadErrors !== 'boolean') return null;
  // Vecajā formātā vieta 4 apzīmēja atsevišķo ģenerēto piemēru. Paturam tā koeficientus.
  if ('slot' in r && (!c || c[0] !== 1 || !Number.isInteger(r.slot) || r.slot < 0 || r.slot > legacyInitialSet.length ||
      (r.slot < legacyInitialSet.length && !sameEquation(legacyInitialSet[r.slot], c)))) return null;
  // Validation above checks the stored verdict. Only a new submission can change it.
  // Veciem mēģinājumiem papildlauku nav. Saglabātu tekstu neapgriežam un nepārveidojam par skaitli.
  const extras = {...emptyExtras};
  if (Number.isSafeInteger(r.savedTime) && r.savedTime>0 && r.savedTime<=8640000000000000) extras.savedTime = r.savedTime;
  if (Array.isArray(r.stepHistory)) extras.stepHistory = r.stepHistory;
  if ((r.trip || r.tile || r.printer) && Object.hasOwn(statusLabels,r.limitStatus)) extras.limitStatus = r.limitStatus;
  if (r.savedMode==='practice' || r.savedMode==='answer') extras.savedMode = r.savedMode;
  for (const key of Object.keys(extras)) {
    if (!Object.hasOwn(r, key)) continue;
    if (typeof r[key] !== typeof extras[key] || (typeof r[key] === 'string' && r[key].length > 128)) return null;
    extras[key] = r[key];
  }
  if (r.own && Number.isInteger(r.rootPlaces) && r.rootPlaces >= 2 && r.rootPlaces <= 16) extras.rootPlaces = r.rootPlaces;
  if (typeof r.checkedHint==='string' && r.checkedHint.length<=2048) extras.checkedHint = r.checkedHint;
  if (typeof r.discriminantError==='boolean') extras.discriminantError = r.discriminantError;
  for (const [field,invalid] of [['vertexResult',[0,1]],['discriminantResult',['D','count']]]) {
    const result = r[field];
    if (typeof result?.message==='string' && result.message.length<=512 &&
        typeof result.hasError==='boolean' && (result.invalid===undefined || invalid.includes(result.invalid))) {
      extras[field] = checkedResult(result);
    }
  }
  if (!['','0','1','2'].includes(extras.rootCount)) return null;
  if ((r.running || r.tile || r.trip || r.printer || r.polynomial || r.point || r.power || r.domain || r.symmetry) && (hasVertexWork(extras) || hasDiscriminantWork(extras))) return null;
  // Earlier point attempts did not store a quadrant answer.
  if (r.point) {
    extras.quadrants = ['I un III','II un IV'].includes(r.quadrants) ? r.quadrants : '';
    extras.quadrantsChecked = r.quadrantsChecked === true;
  }
  if (c && [1,2,3].includes(r.rootLevel)) extras.rootLevel = r.rootLevel;
  if (typeof r.progressRef==='string' && /^(quadratic\.discriminant|running\.week|rational\.tile):[a-z1-3]+:1:[0-9e/+-]+$/.test(r.progressRef)) {
    extras.progressRef = r.progressRef;
  } else if (r.kind==='saved' && (r.tile || r.running==='week' || r.discriminantChecked)) {
    // Older snapshots never establish whether assistance preceded an answer.
    extras.progressRef = 'legacy';
  }
  return {kind:r.kind, ...((r.symmetry || r.domain) && /^[0-9a-f]{32}$/.test(r.batchId) ? {batchId:r.batchId} : {}), ...(r.variantV1 ? {variantV1:r.variantV1} : {}), ...(r.running ? {running:r.running,predicted:r.predicted,...(r.running==='week' ? {weekVariant:trainingWeek(r.weekVariant).id} : {}),...(r.running==='climb' ? {checkpointChecked:r.checkpointChecked===true} : {})} : r.tile ? {tile:true,limitAnswer:r.limitAnswer ?? ''} : r.trip ? {trip:true,limitAnswer:r.limitAnswer,limitChecked:r.limitChecked} : r.printer ? {printer:true, limitAnswer:r.limitAnswer} : r.polynomial ? {polynomial:r.polynomial, mode:r.mode} : r.symmetry ? {symmetry:r.symmetry,signs:r.signs} : r.domain ? {domain:r.domain,excluded:r.excluded} : r.power ? {power:r.power,values:r.values} : r.point ? {point:r.point} : {coefficients:c}), ...(r.own ? {own:true} : {}), hadErrors:r.hadErrors === true, notes:r.notes, answer:r.answer, noRoots:r.noRoots, status:r.status, ...extras, time:r.time};
}

function assessDomain(work) {
 const none = work.noRoots || work.answer.trim().toLocaleLowerCase('lv')==='nav reālu sakņu';
 const rootVerdict = assessAnswer(domainRoots(...work.domain.slice(1)),work.answer,none);
 const rootStatus = rootVerdict.status;
 const excluded = checkedNumber(work.excluded,parseDecimal(String(work.domain[2] ?? 0)));
 const excludedOK = excluded === true;
 const hasError = excluded === false || rootStatus === 'incorrect';
 const rootsOK = rootStatus==='correct';
 if (rootStatus==='invalid') return {...rootVerdict, hint:rootVerdict.hint || 'Pārbaudi sakņu skaitlisko pierakstu.', rootsOK, excludedOK, hasError};
 if (excluded === null) return {status:work.excluded.trim() ? 'invalid' : 'empty', rootsOK, excludedOK, hasError,
  hint:(rootsOK ? 'Saknes ir pareizas. ' : '') + 'Ievadi izslēgto x vērtību kā skaitli.'};
 const status = rootsOK && excludedOK ? 'correct' :
  rootStatus==='empty' || !work.excluded.trim() ? 'empty' : 'incorrect';
 const hint = rootsOK ? 'Saknes ir pareizas. Pārbaudi izslēgto x vērtību.' :
  excludedOK ? 'Izslēgtā x vērtība ir pareiza. Pārbaudi saknes.' : 'Vispirms pārbaudi, pie kura x saucējs ir nulle.';
 return {status, rootsOK, excludedOK, hasError, hint:status==='correct' ? undefined : hint};
}

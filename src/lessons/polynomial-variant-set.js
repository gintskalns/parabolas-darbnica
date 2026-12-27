 function fresh(set) {
  return {set, slot:0, answers:set.map(() => ''), checked:set.map(() => false), solved:[], view:null, savedIds:[], hadErrors:[]};
 }

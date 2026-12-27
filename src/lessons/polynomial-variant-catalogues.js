 const catalogue = [
  [[1,0,-1,0], -2], [[1,0,2,1], 2], [[2,0,-3,4], 0], [[1,0,1,0], 0.5],
  [[1,0,1,2], -1], [[2,0,-1,3], 1], [[1,0,-2,4], 2], [[1,0,-2,1], 0.5],
  [[-1,0,2,3], -2], [[2,0,1,4], 0], [[1,0,-3,2], 1], [[2,0,-1,1], -0.5]
 ];
 const rootCatalogue = [
  [[1,0,-1,0], [-1,0,1,2]], [[1,0,-4,0], [-2,-1,0,2]],
  [[1,0,-3,2], [-2,0,1,2]], [[1,0,1,0], [-1,0,1,2]],
  [[1,0,-1,0], [-2,-1,0,2]], [[-1,0,4,0], [-2,-1,1,2]],
  [[1,0,-3,-2], [-2,-1,1,2]], [[1,0,2,0], [-2,-1,0,2]]
 ];
 // Each pair contains all distinct roots. Students predict the behavior at both.
 const behaviorCatalogue = [
  [[1,0,-3,2], [-2,1]], [[-1,0,3,-2], [-2,1]],
  [[1,0,-3,-2], [-1,2]], [[-1,0,3,2], [-1,2]],
  [[1,1,0,0], [-1,0]], [[-1,-1,0,0], [-1,0]],
  [[1,-1,0,0], [0,1]], [[-1,1,0,0], [0,1]]
 ];
 // Preserve all eight legacy offsets in each catalogue. New sets use exact data keys.
 function expand(roots) {
  return roots.reduce((p,r)=>[...p,0].map((v,i)=>v-r*(p[i-1] || 0)),[1]);
 }
 const triples = [[-2,-1,0],[-2,0,1],[-1,0,2],[0,1,2],[-2,-1,1],[-2,1,2],
  [-2,-2,1],[-1,2,2],[-1,-1,0],[-1,0,0],[0,0,1],[0,1,1]];
 for (const roots of triples) {
  const candidates = [...new Set(roots)];
  for (const x of [-2,-1,0,1,2]) if (candidates.length<4 && !candidates.includes(x)) candidates.push(x);
  rootCatalogue.push([expand(roots),candidates.sort((a,b)=>a-b)]);
 }
 for (const [a,b] of [[-1,1],[-2,0],[0,2],[-2,2],[-1,0],[0,1]]) {
  behaviorCatalogue.push([expand([a,b]),[a,b]],[expand([a,a,b,b]),[a,b]]);
 }
 const catalogues = {value:catalogue, roots:rootCatalogue, behavior:behaviorCatalogue, multiplicity:[polynomialMultiplicity.task], construction:[polynomialConstruction.task]};
 const pools = {roots:[0,5,2,3],behavior:[0,2,4,6]};
 for (const ids of Object.values(pools)) ids.push(...triples.map((_,i)=>8+i));
 const keyOf = (kind,id) => JSON.stringify(catalogues[kind][id]);
 const idFor = (kind,key) => catalogues[kind].findIndex(row=>JSON.stringify(row)===key);
 // A cycle contains exactly sixteen cases. At the boundary, both prior groups
 // remain excluded. Every remaining case is eligible by the third draw.
 function nextGroup(kind,state,random=Math.random) {
  const pool = pools[kind];
  const canonical = id => id<8 ? (kind==='behavior' ? id-id%2 : [0,5,2,3,0,5,6,3][id]) : id;
  const recent = state.set.map(canonical);
  const used = state.used || recent;
  const cycle = used.length>=16 || new Set(used).size!==used.length || used.some(id=>!pool.includes(id)) ? [] : used;
  const blocked = new Set([...cycle,...recent,...(state.previous||[])]);
  const available = pool.filter(id=>!blocked.has(id));
  const set = Array.from({length:4},()=>drawItem(available,random));
  return {...fresh(set),previous:recent,used:[...cycle,...set]};
 }

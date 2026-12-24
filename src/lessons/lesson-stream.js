// Store mathematical data, never a position in a shuffled catalogue.
// All streams are local and are cleared together with the notebook.
const lessonStreams = new Map();
function lessonStream(key, pool) {
  const name = learningPrefix+'variants.v1.'+key;
  const byId = new Map(pool.map(row => [JSON.stringify(row), row]));
  let state = lessonStreams.get(name);
  try {
    const saved = parseStored(learningStore.getItem(name), 16384);
    if (!state?.memoryOnly && saved && ['recent','used'].every(k => Array.isArray(saved[k]) &&
        saved[k].length <= pool.length && new Set(saved[k]).size === saved[k].length &&
        saved[k].every(id => byId.has(id))) && saved.recent.length && saved.recent.length <= 10 &&
        saved.used.at(-1) === saved.recent.at(-1)) state = saved;
  } catch { /* Continue with the in-memory cycle. */ }
  const first = byId.keys().next().value;
  state ??= {recent:[first],used:[first]};
  lessonStreams.set(name,state);
  return {
    current:() => byId.get(state.recent.at(-1)),
    next(random = Math.random, rank) {
      if (state.used.length === pool.length) state.used = [];
      const available = [...byId.keys()].filter(id => !state.used.includes(id) && !state.recent.includes(id));
      // Alternate square and non-square follow-ups, with eight of each per cycle.
      let options = key === 'tile' ? available.filter(id =>
        Number.isInteger(Math.sqrt(byId.get(id)[2])) === (state.used.length%2 === 1)) : available;
      // Rank only already eligible rows. A tie (including all zeroes) still takes one draw.
      if (rank) {
        const ranks = options.map(id=>rank(byId.get(id)));
        const best = Math.max(...ranks);
        if (best>0) options = options.filter((_,i)=>ranks[i]===best);
      }
      const id = (key.startsWith('guess') || key==='vessels' || key==='train' || key==='box') && state.used.length === 1 && state.recent.length === 1
        ? options[0] : drawItem(options,random);
      state.used.push(id);
      state.recent = [...state.recent.slice(-9),id];
      try { learningStore.setItem(name,JSON.stringify(state)); }
      catch {
        // A failed write must not let an older saved cycle replace the current one.
        state.memoryOnly = true;
        storageWarning.textContent = 'Turpini šajā lapā. Pēc pārlādes variants var mainīties.';
      }
      return byId.get(id);
    }
  };
}

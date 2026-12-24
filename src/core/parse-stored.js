function parseStored(text, limit) {
  if (typeof text !== 'string' || text.length > limit) return null;
  try { return JSON.parse(text); } catch { return null; }
}

function drawItem(items, random = Math.random) {
  return items.splice(Math.floor(random() * items.length), 1)[0];
}

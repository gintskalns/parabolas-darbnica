// Measure rendered points against the axis ticks, independently of the model.
module.exports = async function readStoryGraph(graph) {
  return graph.evaluate(svg => {
    // Use the axis ticks as rulers instead of reusing the drawing functions.
    function value(axis,pixel) {
      const ticks = svg.querySelectorAll('[data-axis="'+axis+'"]');
      const first = ticks[0], last = ticks[ticks.length-1];
      const position = el => Number(el.getAttribute(axis)) - (axis === 'y' ? 5 : 0);
      return +first.dataset.value + (pixel-position(first)) *
        (last.dataset.value-first.dataset.value)/(position(last)-position(first));
    }
    const dots = [...svg.querySelectorAll('g[id$="-points"] circle')].map(dot =>
      [value('x',dot.cx.baseVal.value),value('y',dot.cy.baseVal.value)]);
    const bounds = svg.getBoundingClientRect();
    const fits = [...svg.querySelectorAll('text')].every(label => {
      const box = label.getBoundingClientRect();
      return box.left >= bounds.left && box.right <= bounds.right &&
        box.top >= bounds.top && box.bottom <= bounds.bottom;
    });
    return {dots,fits};
  });
};

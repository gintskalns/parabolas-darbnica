// Build with node tools/build_workshop.cjs. Use --check to compare without writing.
// The template owns the CSP. After an intentional script edit, build, run
// python tools/check_csp.py --update and copy the updated script-src hashes
// from index.html to src/workshop.html.in before checking the build.
const fs = require('node:fs');
const path = require('node:path');
const checkWorkshopScript = require('./check_workshop_script.cjs');

const root = path.join(__dirname, '..');
const template = fs.readFileSync(path.join(root, 'src', 'workshop.html.in'), 'utf8');
const output = path.join(root, 'index.html');

// The two quadratic sections occupy different positions in the standalone script.
const quadratic = fs.readFileSync(path.join(root, 'src/core/quadratic.js'), 'utf8')
  .split('// @section rational-roots\n');
if (quadratic.length !== 2) throw new Error('Expected one rational-roots section in core/quadratic.js');

// Each source replaces one complete marker line and supplies its own trailing newline.
let assembled = template;
for (const [file, marker, section] of [
  ['games/bread-skin.css', '/* @include games/bread-skin.css */'],
  ['games/bread-progress.css', '/* @include games/bread-progress.css */'],
  ['games/bread.css', '/* @include games/bread.css */'],
  ['games/bread-tools.css', '/* @include games/bread-tools.css */'],
  ['games/bread-bakery.css', '/* @include games/bread-bakery.css */'],
  ['games/bread-tiles.css', '/* @include games/bread-tiles.css */'],
  ['games/bread-turn.css', '/* @include games/bread-turn.css */'],
  ['games/bread-moods.css', '/* @include games/bread-moods.css */'],
  ['games/bread-five.css', '/* @include games/bread-five.css */'],
  ['games/bread-wind.css', '/* @include games/bread-wind.css */'],
  ['games/bread-steam.css', '/* @include games/bread-steam.css */'],
  ['games/bread-trio.css', '/* @include games/bread-trio.css */'],
  ['games/bread-lab.css', '/* @include games/bread-lab.css */'],
  ['games/bread-formulas.css', '/* @include games/bread-formulas.css */'],
  ['games/bread-levers.css', '/* @include games/bread-levers.css */'],
  ['games/bread-season.css', '/* @include games/bread-season.css */'],
  ['games/bread-rudis.css', '/* @include games/bread-rudis.css */'],
  ['games/bread-tools.html.in', '<!-- @include games/bread-tools.html.in -->'],
  ['games/bread-bakery.html.in', '<!-- @include games/bread-bakery.html.in -->'],
  ['games/bread-moods.html.in', '<!-- @include games/bread-moods.html.in -->'],
  ['games/bread-math.js', '// @include games/bread-math.js'],
  ['games/bread-views.js', '// @include games/bread-views.js'],
  ['games/bread-lessons.js', '// @include games/bread-lessons.js'],
  ['games/bread-tiles.js', '// @include games/bread-tiles.js'],
  ['games/bread-turn.js', '// @include games/bread-turn.js'],
  ['games/bread-moods.js', '// @include games/bread-moods.js'],
  ['games/bread-wind.js', '// @include games/bread-wind.js'],
  ['games/bread-steam.js', '// @include games/bread-steam.js'],
  ['games/bread-batches.js', '// @include games/bread-batches.js'],
  ['games/bread-formulas.js', '// @include games/bread-formulas.js'],
  ['games/bread-lab.js', '// @include games/bread-lab.js'],
  ['games/bread-trio.js', '// @include games/bread-trio.js'],
  ['games/bread-five.js', '// @include games/bread-five.js'],
  ['games/bread-levers.js', '// @include games/bread-levers.js'],
  ['games/bread-season.js', '// @include games/bread-season.js'],
  ['games/bread-rudis.js', '// @include games/bread-rudis.js'],
  ['games/bread-tools.js', '// @include games/bread-tools.js'],
  ['games/bread-progress.js', '// @include games/bread-progress.js'],
  ['games/bread-grains.js', '// @include games/bread-grains.js'],
  ['games/bread-grains.css', '/* @include games/bread-grains.css */'],
  ['games/bread-bakery.js', '// @include games/bread-bakery.js'],
  ['games/bread-practice.js', '// @include games/bread-practice.js'],
  ['games/bread-practice.css', '/* @include games/bread-practice.css */'],
  ['calculator/math.js', '// @include calculator/math.js'],
  ['calculator/calculator.js', '// @include calculator/calculator.js'],
  ['calculator/calculator.css', '/* @include calculator/calculator.css */'],
  ['calculator/laboratory.js', '// @include calculator/laboratory.js'],
  ['calculator/laboratory.css', '/* @include calculator/laboratory.css */'],
  ['games/bread-desk.js', '// @include games/bread-desk.js'],
  ['games/bread-desk.css', '/* @include games/bread-desk.css */'],
  ['games/bread-desk.html.in', '<!-- @include games/bread-desk.html.in -->'],
  ['games/bread-game.js', '// @include games/bread-game.js'],
  // Expand the practice sources before the child includes they contain.
  ['lessons/practice-exercise.js', '// @include lessons/practice-exercise.js'],
  ['lessons/practice-generator.js', '// @include lessons/practice-generator.js'],
  ['lessons/practice-records.js', '// @include lessons/practice-records.js'],
  ['core/decimal.js', '// @include core/decimal.js'],
  ['core/polynomial-text.js', '// @include core/polynomial-text.js'],
  ['core/worked-decimal.js', '// @include core/worked-decimal.js'],
  ['core/example-number.js', '// @include core/example-number.js'],
  ['core/polynomial-value.js', '// @include core/polynomial-value.js'],
  ['core/draw-item.js', '// @include core/draw-item.js'],
  ['core/parse-stored.js', '// @include core/parse-stored.js'],
  ['lessons/life-variants.js', '// @include lessons/life-variants.js'],
  ['lessons/lesson-stream.js', '// @include lessons/lesson-stream.js'],
  ['lessons/practice-variants.js', '// @include lessons/practice-variants.js'],
  ['lessons/domain-series.js', '// @include lessons/domain-series.js'],
  ['lessons/domain-variants.js', '// @include lessons/domain-variants.js'],
  ['lessons/domain-assessment.js', '// @include lessons/domain-assessment.js'],
  ['core/quadratic.js', '// @include core/quadratic.js#decimal', quadratic[0]],
  ['core/quadratic.js', '// @include core/quadratic.js#rational-roots', quadratic[1]],
  ['lessons/practice-answers.js', '// @include lessons/practice-answers.js'],
  ['core/polynomial-parser.js', '// @include core/polynomial-parser.js'],
  ['lessons/hyperbola-determinant.html.in', '<!-- @include lessons/hyperbola-determinant.html.in -->'],
  ['lessons/hyperbola-determinant.css', '/* @include lessons/hyperbola-determinant.css */'],
  ['lessons/hyperbola-determinant.js', '// @include lessons/hyperbola-determinant.js'],
  ['lessons/hyperbola-intersections.html.in', '<!-- @include lessons/hyperbola-intersections.html.in -->'],
  ['lessons/hyperbola-intersections.css', '/* @include lessons/hyperbola-intersections.css */'],
  ['lessons/line-intersections.js', '// @include lessons/line-intersections.js'],
  ['lessons/hyperbola-intersections.js', '// @include lessons/hyperbola-intersections.js'],
  ['lessons/hyperbola-shift.html.in', '<!-- @include lessons/hyperbola-shift.html.in -->'],
  ['lessons/trip-practice.html.in', '<!-- @include lessons/trip-practice.html.in -->'],
  ['lessons/running.html.in', '<!-- @include lessons/running.html.in -->'],
  ['lessons/tile-practice.html.in', '<!-- @include lessons/tile-practice.html.in -->'],
  ['lessons/trip-practice.js', '// @include lessons/trip-practice.js'],
  ['lessons/training-week.html.in', '<!-- @include lessons/training-week.html.in -->'],
  ['lessons/training-week.js', '// @include lessons/training-week.js'],
  ['lessons/hill-height.js', '// @include lessons/hill-height.js'],
  ['lessons/running.js', '// @include lessons/running.js'],
  ['lessons/running-coach.css', '/* @include lessons/running-coach.css */'],
  ['lessons/running-coach.html.in', '<!-- @include lessons/running-coach.html.in -->'],
  ['lessons/running-coach-model.js', '// @include lessons/running-coach-model.js'],
  ['lessons/running-coach.js', '// @include lessons/running-coach.js'],
  ['lessons/linear-explorer.html.in', '<!-- @include lessons/linear-explorer.html.in -->'],
  ['lessons/task-art.html.in', '<!-- @include lessons/task-art.html.in -->'],
  ['lessons/graph-controls.js', '// @include lessons/graph-controls.js'],
  ['lessons/graph-controls.css', '/* @include lessons/graph-controls.css */'],
  ['lessons/linear-explorer.js', '// @include lessons/linear-explorer.js'],
  ['lessons/line-math.js', '// @include lessons/line-math.js'],
  ['lessons/graph-links.js', '// @include lessons/graph-links.js'],
  ['lessons/exercise-view.js', '// @include lessons/exercise-view.js'],
  ['lessons/linear-explorer.css', '/* @include lessons/linear-explorer.css */'],
  ['lessons/exercise-view.css', '/* @include lessons/exercise-view.css */'],
  ['lessons/tile-practice.js', '// @include lessons/tile-practice.js'],
  ['lessons/tile-practice-binding.js', '// @include lessons/tile-practice-binding.js'],
  ['lessons/adaptive-practice.js', '// @include lessons/adaptive-practice.js'],
  ['lessons/rational-practice.js', '// @include lessons/rational-practice.js'],
  ['lessons/printer-practice.js', '// @include lessons/printer-practice.js'],
  ['lessons/printer-practice.html.in', '<!-- @include lessons/printer-practice.html.in -->'],
  ['lessons/rational-life.js', '// @include lessons/rational-life.js'],
  ['lessons/rational-life.html.in', '<!-- @include lessons/rational-life.html.in -->'],
  ['lessons/hyperbola-shift.css', '/* @include lessons/hyperbola-shift.css */'],
  ['lessons/hyperbola-shift.js', '// @include lessons/hyperbola-shift.js'],
  ['lessons/hyperbola-sketch.html.in', '<!-- @include lessons/hyperbola-sketch.html.in -->'],
  ['lessons/parabola-games.html.in', '<!-- @include lessons/parabola-games.html.in -->'],
  ['lessons/hyperbola-sketch.css', '/* @include lessons/hyperbola-sketch.css */'],
  ['lessons/parabola-games.css', '/* @include lessons/parabola-games.css */'],
  ['lessons/hyperbola-sketch.js', '// @include lessons/hyperbola-sketch.js'],
  ['lessons/parabola-games.js', '// @include lessons/parabola-games.js'],
  ['core/coefficient-scale.js', '// @include core/coefficient-scale.js'],
  ['lessons/coefficient-scale.js', '// @include lessons/coefficient-scale.js'],
  ['lessons/coefficient-scale.css', '/* @include lessons/coefficient-scale.css */'],
  ['lessons/coefficient-scale.html.in', '<!-- @include lessons/coefficient-scale.html.in -->'],
  ['lessons/irrational-roots.js', '// @include lessons/irrational-roots.js'],
  ['lessons/equation.js', '// @include lessons/equation.js'],
  ['skills/practice-skills.js', '// @include skills/practice-skills.js'],
  ['skills/learning-session.js', '// @include skills/learning-session.js'],
  ['skills/learning-progress.js', '// @include skills/learning-progress.js'],
  ['skills/learning-evidence.js', '// @include skills/learning-evidence.js'],
  ['skills/learning-evidence-model.js', '// @include skills/learning-evidence-model.js'],
  ['skills/browser-saves.js', '// @include skills/browser-saves.js'],
  ['skills/practice-navigation.js', '// @include skills/practice-navigation.js'],
  ['skills/catalogue.css', '/* @include skills/catalogue.css */'],
  ['skills/catalogue.js', '// @include skills/catalogue.js'],
  ['lessons/equation-view.js', '// @include lessons/equation-view.js'],
  ['lessons/share-root-set.js', '// @include lessons/share-root-set.js'],
  ['lessons/teacher-tools.js', '// @include lessons/teacher-tools.js'],
  ['lessons/teacher-tools.css', '/* @include lessons/teacher-tools.css */'],
  ['lessons/polynomial-multiplicity.js', '// @include lessons/polynomial-multiplicity.js'],
  ['lessons/polynomial-construction.js', '// @include lessons/polynomial-construction.js'],
  ['lessons/polynomial-value.js', '// @include lessons/polynomial-value.js'],
  ['lessons/polynomial-variant-catalogues.js', '// @include lessons/polynomial-variant-catalogues.js'],
  ['lessons/polynomial-prediction-labels.js', '// @include lessons/polynomial-prediction-labels.js'],
  ['lessons/polynomial-variant-set.js', '// @include lessons/polynomial-variant-set.js'],
  ['lessons/polynomial-root-behavior.js', '// @include lessons/polynomial-root-behavior.js'],
  ['lessons/polynomial-answer-assessment.js', '// @include lessons/polynomial-answer-assessment.js'],
  ['lessons/polynomial-value.html.in', '<!-- @include lessons/polynomial-value.html.in -->'],
  ['lessons/worksheet.html.in', '<!-- @include lessons/worksheet.html.in -->'],
  ['lessons/equation.html.in', '<!-- @include lessons/equation.html.in -->'],
  ['lessons/equation.css', '/* @include lessons/equation.css */'],
]) {
  const parts = assembled.split(marker + '\n');
  if (parts.length !== 2) throw new Error('Expected one workshop include for ' + file);
  // Git may check out included text with CRLF on Windows. The standalone file uses LF.
  const source = section ?? fs.readFileSync(path.join(root, 'src', file), 'utf8');
  assembled = parts.join(source.replace(/\r\n/g, '\n'));
}
// The workshop is also opened offline. CSS variables and SVG <use> share
// one copy per illustration, irrespective of how many boards are rendered.
const bakeryArt = new Set();
assembled = assembled.replace(/@bakery\/([a-z0-9-]+\.webp)@/g, (_, file) => {
  if (bakeryArt.has(file)) throw new Error('Duplicate bakery illustration: ' + file);
  bakeryArt.add(file);
  const bytes = fs.readFileSync(path.join(root, 'src/games/bakery', file));
  return 'data:image/webp;base64,' + bytes.toString('base64');
});
checkWorkshopScript(assembled);
const html = Buffer.from(assembled, 'utf8');

const args = process.argv.slice(2);
if (args.length === 0) {
  fs.writeFileSync(output, html);
} else if (args.length === 1 && args[0] === '--check') {
  if (!html.equals(fs.readFileSync(output))) {
    throw new Error('index.html is out of date. Run node tools/build_workshop.cjs and commit the result.');
  }
} else {
  throw new Error('Usage: node tools/build_workshop.cjs [--check]');
}

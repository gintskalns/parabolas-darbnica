// Build with node tools/build_workshop.cjs. Use --check to compare without writing.
// The template owns the CSP. After an intentional script edit, build, run
// python tools/check_csp.py --update and copy the updated script-src hashes
// from index.html to src/workshop.html.in before checking the build.
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const template = fs.readFileSync(path.join(root, 'src', 'workshop.html.in'), 'utf8');
const decimal = fs.readFileSync(path.join(root, 'src', 'core', 'decimal.js'), 'utf8');
const output = path.join(root, 'index.html');

// Replace the entire marker line. decimal.js supplies its own trailing newline.
const parts = template.split('// @include core/decimal.js\n');
if (parts.length !== 2) throw new Error('Expected exactly one decimal.js include in the workshop template.');
const html = Buffer.from(parts.join(decimal), 'utf8');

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

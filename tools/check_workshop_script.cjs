const { Script } = require('node:vm');

const scriptId = 'workshop-script';
const filename = 'index.html#' + scriptId;

function hasWorkshopId(openingTag) {
  if (!openingTag) return false;
  const attributes = /\s+([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  return Array.from(openingTag.slice(7, -1).matchAll(attributes))
    .some(([, key, doubleQuoted, singleQuoted, unquoted]) =>
      key.toLowerCase() === 'id' && (doubleQuoted ?? singleQuoted ?? unquoted) === scriptId);
}

function compile(source, lineOffset, strictBlock) {
  try {
    new Script(source, { filename, lineOffset });
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    const location = error.stack?.split('\n', 1)[0] ?? filename;
    // Read the engine's diagnostic, without scanning or tokenizing JavaScript ourselves.
    const conflict = strictBlock && /^Identifier '(.+)' has already been declared$/.exec(error.message);
    if (conflict) {
      throw new SyntaxError('Duplicate declaration "' + conflict[1] + '" in ' + location, { cause: error });
    }
    const label = strictBlock ? 'Strict-block syntax check failed' : 'JavaScript syntax error';
    throw new SyntaxError(label + ' in ' + location + ': ' + error.message, { cause: error });
  }
}

function checkWorkshopScript(html) {
  // Skip HTML comments and consume each script as raw text up to its own closing tag.
  const scripts = /<!--[\s\S]*?-->|(<script\b(?:[^"'<>]|"[^"]*"|'[^']*')*>)([\s\S]*?)(<\/script\s*>|$)/gi;
  const matches = Array.from(html.matchAll(scripts)).filter(([, opening]) => hasWorkshopId(opening));
  if (matches.length !== 1) {
    throw new Error('Expected exactly one script with id="' + scriptId + '" in assembled index.html, found ' + matches.length);
  }

  const [, opening, source, closing] = matches[0];
  if (opening !== '<script id="' + scriptId + '">' || !closing) {
    throw new Error('Expected a classic <script id="' + scriptId + '"> with a closing </script> in assembled index.html');
  }

  const start = matches[0].index + opening.length;
  const lineOffset = html.slice(0, start).split('\n').length - 1;
  compile(source, lineOffset, false);
  // A strict block makes same-scope function declarations collide as lexical names.
  // Compile a copy only, subtracting its extra line so the location refers to assembled HTML.
  compile("'use strict'; {\n" + source + "\n}", lineOffset - 1, true);
}

module.exports = checkWorkshopScript;

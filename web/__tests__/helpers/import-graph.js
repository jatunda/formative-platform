// Walks a browser module's import graph (ESLint's parser, so comments and
// strings are never mistaken for imports) to find whether it reaches the
// Firebase SDK. Used by the student-page guard (docs/adr/0015).
import { Linter } from 'eslint';
import { readFileSync } from 'fs';
import { dirname, join, relative, resolve } from 'path';

/** The Firebase JS SDK: the CDN build the pages import, or the npm package. */
export function isFirebaseSdk(specifier) {
  return specifier.startsWith('https://www.gstatic.com/firebasejs/')
    || specifier === 'firebase' || specifier.startsWith('firebase/');
}

const linter = new Linter();

/**
 * Every module specifier `source` imports or re-exports from: statically, or
 * through a dynamic import() of a string literal or a template literal with
 * no expressions (a computed specifier can't be followed).
 * @param {string} source @param {string} filePath (for parse error messages)
 * @returns {string[]}
 * @throws {Error} If `source` doesn't parse, rather than reporting no imports
 */
export function specifiersIn(source, filePath) {
  const found = [];
  const collect = (node) => {
    if (node.source?.type === 'Literal') found.push(node.source.value);
    else if (node.source?.type === 'TemplateLiteral' && node.source.expressions.length === 0) {
      found.push(node.source.quasis[0].value.cooked);
    }
  };
  const messages = linter.verify(source, [{
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    plugins: {
      graph: {
        rules: {
          imports: {
            create: () => ({
              ImportDeclaration: collect,
              ExportNamedDeclaration: collect,
              ExportAllDeclaration: collect,
              ImportExpression: collect,
            }),
          },
        },
      },
    },
    rules: { 'graph/imports': 'error' },
  }], filePath);
  const fatal = messages.find((m) => m.fatal);
  if (fatal) throw new Error(`Couldn't parse ${filePath}: ${fatal.message}`);
  return found;
}

/**
 * The chain of modules from `entryFile` to the first Firebase SDK import it
 * reaches, as paths relative to `root` ending with the SDK specifier, or
 * null when no module it loads imports the SDK.
 * @param {string} entryFile absolute path
 * @param {string} root the site root (the web dir): where a root-absolute
 *   `/...` specifier points, and what the chain's paths are relative to
 * @returns {string[] | null}
 */
export function sdkImportChain(entryFile, root) {
  const visited = new Set();
  /** The file a specifier loads, or null for one off this site (a URL or package). */
  const fileFor = (specifier, importer) => {
    if (specifier.startsWith('.')) return resolve(dirname(importer), specifier);
    if (specifier.startsWith('/') && !specifier.startsWith('//')) return join(root, specifier);
    return null;
  };
  const walk = (file, chain) => {
    if (visited.has(file)) return null;
    visited.add(file);
    const here = [...chain, relative(root, file).replaceAll('\\', '/')];
    for (const specifier of specifiersIn(readFileSync(file, 'utf8'), file)) {
      if (isFirebaseSdk(specifier)) return [...here, specifier];
      const next = fileFor(specifier, file);
      if (!next) continue;
      const found = walk(next, here);
      if (found) return found;
    }
    return null;
  };
  return walk(entryFile, []);
}

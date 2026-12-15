// Walks a browser module's import graph (ESLint's parser, so comments and
// strings are never mistaken for imports) to find whether it reaches the
// Firebase SDK. Used by the student-page guard (docs/adr/0015).
import { Linter } from 'eslint';
import { readFileSync } from 'fs';
import { dirname, relative, resolve } from 'path';

/** The Firebase JS SDK: the CDN build the pages import, or the npm package. */
export function isFirebaseSdk(specifier) {
  return specifier.startsWith('https://www.gstatic.com/firebasejs/')
    || specifier === 'firebase' || specifier.startsWith('firebase/');
}

const linter = new Linter();

/**
 * Every module specifier `source` statically imports or re-exports from.
 * @param {string} source @param {string} filePath (for parse error messages)
 * @returns {string[]}
 * @throws {Error} If `source` doesn't parse, rather than reporting no imports
 */
export function specifiersIn(source, filePath) {
  const found = [];
  const collect = (node) => { if (node.source) found.push(node.source.value); };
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
 * @param {string} root for readable paths in the chain
 * @returns {string[] | null}
 */
export function sdkImportChain(entryFile, root) {
  const visited = new Set();
  const walk = (file, chain) => {
    if (visited.has(file)) return null;
    visited.add(file);
    const here = [...chain, relative(root, file).replaceAll('\\', '/')];
    for (const specifier of specifiersIn(readFileSync(file, 'utf8'), file)) {
      if (isFirebaseSdk(specifier)) return [...here, specifier];
      if (!specifier.startsWith('.')) continue;
      const found = walk(resolve(dirname(file), specifier), here);
      if (found) return found;
    }
    return null;
  };
  return walk(entryFile, []);
}

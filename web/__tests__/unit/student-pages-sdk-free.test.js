// @vitest-environment node
// No student page may load the Firebase SDK, directly, through a module it
// imports, or through a dynamic import() (docs/adr/0015): a read-on-load page
// reads over REST. Every student page's entry module is in STUDENT_PAGE_ENTRIES.
import { describe, it, expect } from 'vitest';
import { fileURLToPath } from 'url';
import { readFileSync } from 'fs';
import { join } from 'path';
import { sdkImportChain, specifiersIn } from '../helpers/import-graph.js';

const webDir = fileURLToPath(new URL('../..', import.meta.url));
const fixtures = join(webDir, '__tests__/helpers/import-graph-fixtures');

/** Entry modules of the student pages (the <script type="module"> each page loads). */
const STUDENT_PAGE_ENTRIES = [
  'practice-view.js', // Practice Set view
  'landing.js', // landing page
  'view.js', // Lesson viewer
  'page-view.js', // Page viewer
];

/** Shared modules the student pages load, checked on their own too. */
const SHARED_STUDENT_MODULES = [
  'lesson-store.js',
  'question-embed.js',
  'business-days.js',
];

describe('student pages never load the Firebase SDK', () => {
  it.each(STUDENT_PAGE_ENTRIES)('%s', (entry) => {
    expect(sdkImportChain(join(webDir, entry), webDir)).toBeNull();
  });

  it.each(SHARED_STUDENT_MODULES)('shared module %s', (module) => {
    expect(sdkImportChain(join(webDir, module), webDir)).toBeNull();
  });
});

describe('the import-graph guard', () => {
  it('reports the chain to the SDK from a page that imports it through another module', () => {
    expect(sdkImportChain(join(fixtures, 'student-page.js'), fixtures)).toEqual([
      'student-page.js',
      'reads-database.js',
      'https://www.gstatic.com/firebasejs/10.4.0/firebase-database.js',
    ]);
  });

  it('reports a re-export from the npm Firebase package', () => {
    expect(sdkImportChain(join(fixtures, 'npm-sdk-page.js'), fixtures)).toEqual(['npm-sdk-page.js', 'firebase/database']);
  });

  it('follows a dynamic import() of a module that imports the SDK', () => {
    expect(sdkImportChain(join(fixtures, 'dynamic-import-page.js'), fixtures)).toEqual([
      'dynamic-import-page.js',
      'reads-database.js',
      'https://www.gstatic.com/firebasejs/10.4.0/firebase-database.js',
    ]);
  });

  it('collects a dynamic import() of a template literal with no expressions, not one with an expression', () => {
    const page = join(fixtures, 'dynamic-import-page.js');
    expect(specifiersIn(readFileSync(page, 'utf8'), page)).toEqual(['./reads-database.js', './sdk-free-helper.js']);
  });

  it('follows a root-absolute import from the web dir', () => {
    expect(sdkImportChain(join(fixtures, 'root-import-page.js'), fixtures)).toEqual([
      'root-import-page.js',
      'reads-database.js',
      'https://www.gstatic.com/firebasejs/10.4.0/firebase-database.js',
    ]);
  });

  it('fails loudly on a module it cannot parse, rather than passing it', () => {
    expect(() => specifiersIn('import {', 'broken.js')).toThrow(/Couldn't parse broken\.js/);
  });

  it('ignores the SDK named in a comment or a string, other URL imports, import cycles and a computed import()', () => {
    expect(sdkImportChain(join(fixtures, 'sdk-free-page.js'), fixtures)).toBeNull();
  });
});

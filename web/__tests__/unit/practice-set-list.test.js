import { describe, it, expect, beforeEach } from 'vitest';
import { listPracticeSets, createListPrefsStore, LIST_PREFS_KEY, ALL_CLASSES, NO_CLASS, SORTS } from '../../practice-set-list.js';

const classes = {
  csa: { name: 'AP CSA' },
  csp: { name: 'AP CSP' },
  ms: { name: 'Middle School CS' },
};

const questions = {
  qa: { classId: 'csa' },
  qp: { classId: 'csp' },
  qm: { classId: 'ms' },
  qNone: { classId: null },
  qMissing: {},
  qGone: { classId: 'deleted-class' },
};

/** @param {object} practiceSets @param {string} [filter] */
function titlesAndClasses(practiceSets, filter = ALL_CLASSES) {
  return listPracticeSets({ practiceSets, questions, classes, filter })
    .map((row) => [row.title, row.classNames]);
}

describe('listPracticeSets', () => {
  it("lists each set's Classes A-Z, from the Classes its Questions are tagged with", () => {
    const rows = titlesAndClasses({
      s1: { title: 'Mixed', questionIds: ['qm', 'qa', 'qp', 'qa'] },
    });
    expect(rows).toEqual([['Mixed', ['AP CSA', 'AP CSP', 'Middle School CS']]]);
  });

  it('adds no Class for an untagged Question or one tagged with a deleted Class', () => {
    const rows = titlesAndClasses({
      s1: { title: 'Loose ends', questionIds: ['qNone', 'qMissing', 'qGone', 'qa'] },
      s2: { title: 'Only loose', questionIds: ['qNone', 'qGone'] },
      s3: { title: 'Points at a deleted Question', questionIds: ['nope'] },
      s4: { title: 'Ungrouped' },
    });
    expect(rows).toEqual([
      ['Loose ends', ['AP CSA']],
      ['Only loose', []],
      ['Points at a deleted Question', []],
      ['Ungrouped', []],
    ]);
  });

  it('sorts the list A-Z by title, ignoring case, not by id', () => {
    const rows = titlesAndClasses({
      a: { title: 'zeta' },
      b: { title: 'Beta' },
      c: { title: 'alpha' },
    });
    expect(rows.map(([title]) => title)).toEqual(['alpha', 'Beta', 'zeta']);
  });

  const mixedSets = {
    s1: { title: 'Mostly CSA', questionIds: ['qa', 'qa', 'qa', 'qNone'] },
    s2: { title: 'CSA and CSP', questionIds: ['qa', 'qp'] },
    s3: { title: 'CSP only', questionIds: ['qp'] },
    s4: { title: 'Untagged', questionIds: ['qNone', 'qGone'] },
    s5: { title: 'Empty', questionIds: [] },
  };

  it('a Class filter keeps exactly the sets with at least one Question in that Class', () => {
    const titles = (filter) => titlesAndClasses(mixedSets, filter).map(([title]) => title);
    expect(titles('csa')).toEqual(['CSA and CSP', 'Mostly CSA']);
    expect(titles('csp')).toEqual(['CSA and CSP', 'CSP only']);
  });

  it('the No class filter keeps exactly the sets that belong to no Class, empty sets included', () => {
    const rows = titlesAndClasses(mixedSets, NO_CLASS);
    expect(rows.map(([title]) => title)).toEqual(['Empty', 'Untagged']);
  });

  it('the All classes filter keeps every set', () => {
    expect(titlesAndClasses(mixedSets, ALL_CLASSES)).toHaveLength(5);
  });

  it('copes with nothing read from the database: no sets, no Questions, no Classes', () => {
    expect(listPracticeSets({ practiceSets: null, questions, classes, filter: ALL_CLASSES })).toEqual([]);
    const rows = listPracticeSets({
      practiceSets: { s1: { title: 'Set', questionIds: ['qa'] } },
      questions: null,
      classes: null,
      filter: NO_CLASS,
    });
    expect(rows.map((row) => row.classNames)).toEqual([[]]);
  });

  it('shows a Class with no name as an empty name, sorted first', () => {
    const rows = listPracticeSets({
      practiceSets: { s1: { title: 'Set', questionIds: ['qa', 'qx'] } },
      questions: { ...questions, qx: { classId: 'nameless' } },
      classes: { ...classes, nameless: {} },
      filter: 'nameless',
    });
    expect(rows.map((row) => row.classNames)).toEqual([['', 'AP CSA']]);
  });

  it('sorts a set with no title by the "(untitled)" it shows as', () => {
    const rows = listPracticeSets({
      practiceSets: { a: { title: 'apple' }, b: {}, c: { title: '!important' } },
      questions, classes, filter: ALL_CLASSES,
    });
    expect(rows.map((row) => row.title)).toEqual(['!important', '(untitled)', 'apple']);
  });

  describe('sorting', () => {
    const sortSets = {
      s1: { title: 'zeta mixed', questionIds: ['qp', 'qa'] },
      s2: { title: 'Alpha CSP', questionIds: ['qp'] },
      s3: { title: 'beta untagged', questionIds: ['qNone'] },
      s4: { title: 'Gamma CSA', questionIds: ['qa'] },
      s5: { title: 'aardvark empty', questionIds: [] },
    };
    const slugs = { 'alpha': 's2', 'gamma-2': 's4', 'gamma': 's4' };

    /** @param {string} sort @param {string} [filter] */
    const sorted = (sort, filter = ALL_CLASSES) =>
      listPracticeSets({ practiceSets: sortSets, questions, classes, filter, sort, slugs })
        .map((row) => `${row.group ?? ''}|${row.title}|${row.classNames.join(',')}`);

    it('Name sorts A-Z by title, ignoring case', () => {
      expect(sorted(SORTS.NAME)).toEqual([
        '|aardvark empty|', '|Alpha CSP|AP CSP', '|beta untagged|', '|Gamma CSA|AP CSA', '|zeta mixed|AP CSA,AP CSP',
      ]);
    });

    it('Class groups by Class A-Z, repeats a mixed set under each Class, and puts sets with no Class last', () => {
      expect(sorted(SORTS.CLASS)).toEqual([
        'AP CSA|Gamma CSA|AP CSA',
        'AP CSA|zeta mixed|AP CSA,AP CSP',
        'AP CSP|Alpha CSP|AP CSP',
        'AP CSP|zeta mixed|AP CSA,AP CSP',
        '|aardvark empty|',
        '|beta untagged|',
      ]);
    });

    it('Class keeps two Classes with the same name in separate groups', () => {
      const twins = { x: { name: 'CSA' }, y: { name: 'CSA' } };
      const twinQuestions = { qx: { classId: 'x' }, qy: { classId: 'y' } };
      const rows = listPracticeSets({
        practiceSets: { s1: { title: 'Arrays', questionIds: ['qy'] }, s2: { title: 'Loops', questionIds: ['qx'] }, s3: { title: 'Zeta', questionIds: ['qy'] } },
        questions: twinQuestions, classes: twins, filter: ALL_CLASSES, sort: SORTS.CLASS,
      });
      expect(rows.map((row) => row.title)).toEqual(['Loops', 'Arrays', 'Zeta']);
    });

    it('Class with one Class chosen shows just that Class group', () => {
      expect(sorted(SORTS.CLASS, 'csp')).toEqual([
        'AP CSP|Alpha CSP|AP CSP',
        'AP CSP|zeta mixed|AP CSA,AP CSP',
      ]);
    });

    it('Class with No class chosen shows just the sets with no Class', () => {
      expect(sorted(SORTS.CLASS, NO_CLASS)).toEqual(['|aardvark empty|', '|beta untagged|']);
    });

    it('No URL first puts sets without a URL first, A-Z by title within each part', () => {
      expect(sorted(SORTS.NO_URL_FIRST)).toEqual([
        '|aardvark empty|', '|beta untagged|', '|zeta mixed|AP CSA,AP CSP', '|Alpha CSP|AP CSP', '|Gamma CSA|AP CSA',
      ]);
    });

    it("gives each row its set's URL slugs, A-Z", () => {
      const rows = listPracticeSets({ practiceSets: sortSets, questions, classes, filter: ALL_CLASSES, sort: SORTS.NAME, slugs });
      expect(rows.find((row) => row.id === 's4').slugs).toEqual(['gamma', 'gamma-2']);
      expect(rows.find((row) => row.id === 's1').slugs).toEqual([]);
    });
  });
});

describe('createListPrefsStore', () => {
  beforeEach(() => localStorage.clear());

  it('starts at All classes, sorted by Name', () => {
    expect(createListPrefsStore(localStorage).load(classes)).toEqual({ filter: ALL_CLASSES, sort: SORTS.NAME });
  });

  it('remembers the filter and sort for the next visit', () => {
    createListPrefsStore(localStorage).save({ filter: 'csp', sort: SORTS.CLASS });
    expect(createListPrefsStore(localStorage).load(classes)).toEqual({ filter: 'csp', sort: SORTS.CLASS });
    createListPrefsStore(localStorage).save({ filter: NO_CLASS, sort: SORTS.NO_URL_FIRST });
    expect(createListPrefsStore(localStorage).load(classes)).toEqual({ filter: NO_CLASS, sort: SORTS.NO_URL_FIRST });
  });

  it('falls back to All classes when the remembered Class was deleted', () => {
    createListPrefsStore(localStorage).save({ filter: 'deleted-class', sort: SORTS.CLASS });
    expect(createListPrefsStore(localStorage).load(classes)).toEqual({ filter: ALL_CLASSES, sort: SORTS.CLASS });
  });

  it('falls back to Name for an unrecognised sort, and to defaults for a corrupt entry', () => {
    createListPrefsStore(localStorage).save({ filter: 'csa', sort: 'by-colour' });
    expect(createListPrefsStore(localStorage).load(classes)).toEqual({ filter: 'csa', sort: SORTS.NAME });
    localStorage.setItem(LIST_PREFS_KEY, '"just a string"');
    expect(createListPrefsStore(localStorage).load(classes)).toEqual({ filter: ALL_CLASSES, sort: SORTS.NAME });
  });

  it('works without remembering when storage is blocked', () => {
    const blocked = {
      getItem() { throw new Error('SecurityError'); },
      setItem() { throw new Error('SecurityError'); },
    };
    const store = createListPrefsStore(blocked);
    expect(() => store.save({ filter: 'csa', sort: SORTS.CLASS })).not.toThrow();
    expect(store.load(classes)).toEqual({ filter: ALL_CLASSES, sort: SORTS.NAME });
  });
});

import { describe, it, expect } from 'vitest';
import { listPracticeSets, ALL_CLASSES, NO_CLASS } from '../../practice-set-list.js';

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
});

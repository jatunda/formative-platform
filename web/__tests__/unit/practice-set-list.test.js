import { describe, it, expect, beforeEach } from 'vitest';
import { listPracticeSets, createListPrefsStore, LIST_PREFS_KEY } from '../../practice-set-list.js';
import { ALL_CLASSES, NO_CLASS } from '../../list-rules.js';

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

  it("orders a set's Classes ignoring capital letters, as the Class dropdown does", () => {
    const rows = listPracticeSets({
      practiceSets: { s1: { title: 'Set', questionIds: ['qX', 'qY', 'qZ'] } },
      questions: { qX: { classId: 'x' }, qY: { classId: 'y' }, qZ: { classId: 'z' } },
      classes: { x: { name: 'CSA' }, y: { name: 'csa' }, z: { name: 'apcs' } },
      filter: ALL_CLASSES,
    });
    expect(rows[0].classNames).toEqual(['apcs', 'CSA', 'csa']);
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

    /** @param {string} column @param {string} direction @param {string} [filter] */
    const titlesBy = (column, direction, filter = ALL_CLASSES) =>
      listPracticeSets({ practiceSets: sortSets, questions, classes, filter, sort: { column, direction }, slugs })
        .map((row) => row.title);

    it('Title descending sorts Z-A, ignoring case', () => {
      expect(titlesBy('title', 'descending')).toEqual(['zeta mixed', 'Gamma CSA', 'beta untagged', 'Alpha CSP', 'aardvark empty']);
    });

    it('Title ascending sorts A-Z, ignoring case', () => {
      expect(titlesBy('title', 'ascending')).toEqual(['aardvark empty', 'Alpha CSP', 'beta untagged', 'Gamma CSA', 'zeta mixed']);
    });

    it('Classes lists each set once, by its Class names compared one at a time, a prefix first; no Class last ascending, first descending', () => {
      const byClasses = {
        s1: { title: 'A both', questionIds: ['qp', 'qa'] },
        s2: { title: 'B none', questionIds: ['qNone'] },
        s3: { title: 'C csp', questionIds: ['qp'] },
        s4: { title: 'D csa', questionIds: ['qa'] },
        s5: { title: 'E csa and ms', questionIds: ['qm', 'qa'] },
        s6: { title: 'F empty', questionIds: [] },
      };
      const by = (direction) => listPracticeSets({ practiceSets: byClasses, questions, classes, filter: ALL_CLASSES, sort: { column: 'classes', direction } })
        .map((row) => row.title);
      expect(by('ascending')).toEqual(['D csa', 'A both', 'E csa and ms', 'C csp', 'B none', 'F empty']);
      expect(by('descending')).toEqual(['B none', 'F empty', 'C csp', 'E csa and ms', 'A both', 'D csa']);
    });

    it('Questions sorts by question count, smallest first ascending, largest first descending', () => {
      const counted = {
        s1: { title: 'Three', questionIds: ['qa', 'qa', 'qp'] },
        s2: { title: 'Zero', questionIds: [] },
        s3: { title: 'Ten', questionIds: Array(10).fill('qa') },
      };
      const by = (direction) => listPracticeSets({ practiceSets: counted, questions, classes, filter: ALL_CLASSES, sort: { column: 'questions', direction } })
        .map((row) => row.title);
      expect(by('ascending')).toEqual(['Zero', 'Three', 'Ten']);
      expect(by('descending')).toEqual(['Ten', 'Three', 'Zero']);
    });

    it('URLs ascending puts sets with no URL first, then the rest by first URL A-Z; descending reverses each', () => {
      const shared = {
        s1: { title: 'Apple', questionIds: [] },
        s2: { title: 'Banana', questionIds: [] },
        s3: { title: 'Cherry', questionIds: [] },
        s4: { title: 'Date', questionIds: [] },
      };
      const urls = { 'zz-last': 's1', 'mid': 's3', 'b-first': 's3', 'kiwi': 's4' };
      const by = (direction) => listPracticeSets({ practiceSets: shared, questions, classes, slugs: urls, filter: ALL_CLASSES, sort: { column: 'urls', direction } })
        .map((row) => row.title);
      expect(by('ascending')).toEqual(['Banana', 'Cherry', 'Date', 'Apple']);
      expect(by('descending')).toEqual(['Apple', 'Date', 'Cherry', 'Banana']);
    });

    it('breaks ties in every column by Title A-Z, whichever direction', () => {
      const tied = {
        s1: { title: 'delta', questionIds: ['qa'] },
        s2: { title: 'Bravo', questionIds: ['qa'] },
        s3: { title: 'charlie', questionIds: ['qa'] },
        s4: { title: 'Alpha', questionIds: ['qa'] },
      };
      for (const column of ['classes', 'questions', 'urls']) {
        for (const direction of ['ascending', 'descending']) {
          const titles = listPracticeSets({ practiceSets: tied, questions, classes, filter: ALL_CLASSES, sort: { column, direction } })
            .map((row) => row.title);
          expect(titles, `${column} ${direction}`).toEqual(['Alpha', 'Bravo', 'charlie', 'delta']);
        }
      }
    });

    it("gives each row its set's URL slugs, A-Z", () => {
      const rows = listPracticeSets({ practiceSets: sortSets, questions, classes, filter: ALL_CLASSES, slugs });
      expect(rows.find((row) => row.id === 's4').slugs).toEqual(['gamma', 'gamma-2']);
      expect(rows.find((row) => row.id === 's1').slugs).toEqual([]);
    });
  });
});

describe('createListPrefsStore', () => {
  beforeEach(() => localStorage.clear());

  const titleAZ = { column: 'title', direction: 'ascending' };

  it('starts at All classes, sorted by Title ascending', () => {
    expect(createListPrefsStore(localStorage).load(classes)).toEqual({ filter: ALL_CLASSES, sort: titleAZ });
  });

  it('remembers the filter, column and direction for the next visit', () => {
    createListPrefsStore(localStorage).save({ filter: 'csp', sort: { column: 'urls', direction: 'descending' } });
    expect(createListPrefsStore(localStorage).load(classes)).toEqual({ filter: 'csp', sort: { column: 'urls', direction: 'descending' } });
    createListPrefsStore(localStorage).save({ filter: NO_CLASS, sort: { column: 'classes', direction: 'ascending' } });
    expect(createListPrefsStore(localStorage).load(classes)).toEqual({ filter: NO_CLASS, sort: { column: 'classes', direction: 'ascending' } });
  });

  it('ignores what the old Sort dropdown saved', () => {
    localStorage.setItem('practice-set-list-v1', JSON.stringify({ filter: 'csp', sort: 'class' }));
    expect(createListPrefsStore(localStorage).load(classes)).toEqual({ filter: ALL_CLASSES, sort: titleAZ });
  });

  it('falls back to All classes when the remembered Class was deleted, keeping the sort', () => {
    createListPrefsStore(localStorage).save({ filter: 'deleted-class', sort: { column: 'questions', direction: 'descending' } });
    expect(createListPrefsStore(localStorage).load(classes)).toEqual({ filter: ALL_CLASSES, sort: { column: 'questions', direction: 'descending' } });
  });

  it('falls back to All classes when no Classes were read, or for a name that is not a Class', () => {
    createListPrefsStore(localStorage).save({ filter: 'csa', sort: titleAZ });
    expect(createListPrefsStore(localStorage).load(null).filter).toBe(ALL_CLASSES);
    createListPrefsStore(localStorage).save({ filter: 'constructor', sort: titleAZ });
    expect(createListPrefsStore(localStorage).load(classes).filter).toBe(ALL_CLASSES);
  });

  it('falls back on its own for an unknown column or direction', () => {
    createListPrefsStore(localStorage).save({ filter: 'csa', sort: { column: 'colour', direction: 'descending' } });
    expect(createListPrefsStore(localStorage).load(classes)).toEqual({ filter: 'csa', sort: { column: 'title', direction: 'descending' } });
    createListPrefsStore(localStorage).save({ filter: 'csa', sort: { column: 'urls', direction: 'sideways' } });
    expect(createListPrefsStore(localStorage).load(classes)).toEqual({ filter: 'csa', sort: { column: 'urls', direction: 'ascending' } });
  });

  it('falls back to the defaults for a corrupt entry', () => {
    localStorage.setItem(LIST_PREFS_KEY, '"just a string"');
    expect(createListPrefsStore(localStorage).load(classes)).toEqual({ filter: ALL_CLASSES, sort: titleAZ });
    localStorage.setItem(LIST_PREFS_KEY, JSON.stringify({ filter: 7, sort: 'title' }));
    expect(createListPrefsStore(localStorage).load(classes)).toEqual({ filter: ALL_CLASSES, sort: titleAZ });
    localStorage.setItem(LIST_PREFS_KEY, 'null');
    expect(createListPrefsStore(localStorage).load(classes)).toEqual({ filter: ALL_CLASSES, sort: titleAZ });
  });

  it('works without remembering when storage is blocked', () => {
    const blocked = {
      getItem() { throw new Error('SecurityError'); },
      setItem() { throw new Error('SecurityError'); },
    };
    const store = createListPrefsStore(blocked);
    expect(() => store.save({ filter: 'csa', sort: { column: 'urls', direction: 'descending' } })).not.toThrow();
    expect(store.load(classes)).toEqual({ filter: ALL_CLASSES, sort: titleAZ });
  });
});

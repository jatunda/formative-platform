import { describe, it, expect, beforeEach } from 'vitest';
import { listQuestions, createListPrefsStore, LIST_PREFS_KEY } from '../../question-list.js';
import { createListPrefsStore as createPracticeSetPrefsStore } from '../../practice-set-list.js';
import { ALL_CLASSES, NO_CLASS } from '../../list-rules.js';

const classes = { csa: { name: 'AP CSA' }, csp: { name: 'ap csp' }, ms: { name: 'Middle School CS' } };

/** @param {string} text */
const stem = (text) => [{ type: 'text', value: text }];

/** @param {ReturnType<typeof listQuestions>} rows */
const labels = (rows) => rows.map((row) => row.label);

describe('listQuestions', () => {
  it("gives each row its label, Class name, topic and Question Links A-Z, opening sorted by Class A-Z", () => {
    const questions = {
      q1: { stem: stem('Middle question'), classId: 'ms', topic: 'Loops' },
      q2: { stem: stem('CSP question'), classId: 'csp', topic: 'Arrays' },
      q3: { stem: stem('CSA question'), classId: 'csa' },
    };
    const slugs = { 'loop-b': 'q1', 'loop-a': 'q1', gone: 'nope' };
    expect(listQuestions({ questions, classes, slugs, classFilter: ALL_CLASSES })).toEqual([
      { id: 'q3', label: 'CSA question', classId: 'csa', className: 'AP CSA', topic: '', slugs: [] },
      { id: 'q2', label: 'CSP question', classId: 'csp', className: 'ap csp', topic: 'Arrays', slugs: [] },
      { id: 'q1', label: 'Middle question', classId: 'ms', className: 'Middle School CS', topic: 'Loops',
        slugs: ['loop-a', 'loop-b'] },
    ]);
  });

  describe('the Class column', () => {
    const questions = {
      a: { stem: stem('zeta'), classId: 'csa' },
      b: { stem: stem('Untagged'), classId: null },
      c: { stem: stem('Deleted'), classId: 'gone' },
      d: { stem: stem('alpha'), classId: 'csa' },
      e: { stem: stem('Bare') },
      f: { stem: stem('csp one'), classId: 'csp' },
    };

    it('counts an untagged Question and one tagged with a deleted Class as having no Class', () => {
      const rows = listQuestions({ questions, classes, classFilter: ALL_CLASSES });
      expect(rows.filter((row) => ['b', 'c', 'e'].includes(row.id)).map((row) => [row.classId, row.className]))
        .toEqual([[null, ''], [null, ''], [null, '']]);
    });

    it('ascending: by Class name ignoring case, no Class last, ties by Question A-Z', () => {
      expect(labels(listQuestions({ questions, classes, classFilter: ALL_CLASSES,
        sort: { column: 'class', direction: 'ascending' } })))
        .toEqual(['alpha', 'zeta', 'csp one', 'Bare', 'Deleted', 'Untagged']);
    });

    it('descending: no Class first, then Class Z-A, ties still by Question A-Z', () => {
      expect(labels(listQuestions({ questions, classes, classFilter: ALL_CLASSES,
        sort: { column: 'class', direction: 'descending' } })))
        .toEqual(['Bare', 'Deleted', 'Untagged', 'csp one', 'alpha', 'zeta']);
    });
  });

  describe('the Topic column', () => {
    const questions = {
      a: { stem: stem('b'), topic: 'loops ' },
      b: { stem: stem('a'), topic: 'Arrays' },
      c: { stem: stem('c'), topic: '' },
      d: { stem: stem('d'), topic: '  ' },
      e: { stem: stem('e') },
      f: { stem: stem('a'), topic: ' Loops' },
      g: { stem: stem('f'), topic: 'Strings' },
    };
    /** @param {string} direction */
    const ids = (direction) => listQuestions({ questions, classes, classFilter: ALL_CLASSES,
      sort: { column: 'topic', direction } }).map((row) => row.id);

    it('ascending: A-Z ignoring capitals and surrounding spaces, no topic last, ties by Question A-Z', () => {
      expect(ids('ascending')).toEqual(['b', 'f', 'a', 'g', 'c', 'd', 'e']);
    });

    it('descending: no topic first, then Z-A, ties still by Question A-Z', () => {
      expect(ids('descending')).toEqual(['c', 'd', 'e', 'g', 'f', 'a', 'b']);
    });
  });

  describe('the Question column', () => {
    const questions = {
      a: { stem: stem('loops') },
      b: { stem: [] },
      c: { stem: stem('Arrays') },
      d: { stem: stem('  Booleans  ') },
    };
    /** @param {string} direction */
    const sorted = (direction) => labels(listQuestions({ questions, classes, classFilter: ALL_CLASSES,
      sort: { column: 'question', direction } }));

    it('ascending: A-Z by the label shown, ignoring case', () => {
      expect(sorted('ascending')).toEqual(['(empty question)', 'Arrays', 'Booleans', 'loops']);
    });

    it('descending: Z-A', () => {
      expect(sorted('descending')).toEqual(['loops', 'Booleans', 'Arrays', '(empty question)']);
    });
  });

  describe('the Question Links column', () => {
    const questions = {
      a: { stem: stem('Linked late') },
      b: { stem: stem('Unlinked z') },
      c: { stem: stem('Linked early') },
      d: { stem: stem('Unlinked a') },
      e: { stem: stem('Also early') },
    };
    const slugs = { 'z-last': 'a', 'b-early': 'c', 'y-other': 'c', 'b-early-too': 'e' };
    /** @param {string} direction */
    const sorted = (direction) => labels(listQuestions({ questions, classes, slugs, classFilter: ALL_CLASSES,
      sort: { column: 'links', direction } }));

    it('ascending: no Question Link first, then by first Question Link A-Z, ties by Question A-Z', () => {
      expect(sorted('ascending')).toEqual(['Unlinked a', 'Unlinked z', 'Linked early', 'Also early', 'Linked late']);
    });

    it('descending: reversed, ties still by Question A-Z', () => {
      expect(sorted('descending')).toEqual(['Linked late', 'Also early', 'Linked early', 'Unlinked a', 'Unlinked z']);
    });
  });

  describe('the Class filter', () => {
    const questions = {
      a: { stem: stem('CSA one'), classId: 'csa' },
      b: { stem: stem('Untagged'), classId: null },
      c: { stem: stem('Deleted'), classId: 'gone' },
      d: { stem: stem('CSP one'), classId: 'csp' },
      e: { stem: stem('CSA two'), classId: 'csa' },
    };
    /** @param {string} classFilter */
    const shown = (classFilter) => labels(listQuestions({ questions, classes, classFilter }));

    it('All classes keeps every Question', () => {
      expect(shown(ALL_CLASSES)).toEqual(['CSA one', 'CSA two', 'CSP one', 'Deleted', 'Untagged']);
    });

    it("a Class keeps only that Class's Questions", () => {
      expect(shown('csa')).toEqual(['CSA one', 'CSA two']);
    });

    it('No class keeps untagged Questions and those tagged with a deleted Class', () => {
      expect(shown(NO_CLASS)).toEqual(['Deleted', 'Untagged']);
    });

    it('a Class with no Questions keeps none', () => {
      expect(shown('ms')).toEqual([]);
    });
  });

  describe('the Topic search', () => {
    const questions = {
      a: { stem: stem('Loops q'), classId: 'csa', topic: 'Loops' },
      b: { stem: stem('Nested q'), classId: 'csp', topic: 'nested loops' },
      c: { stem: stem('Arrays q'), classId: 'csa', topic: 'Arrays' },
      d: { stem: stem('No topic q'), classId: 'csa' },
    };
    /** @param {string} topicSearch @param {string} [classFilter] */
    const shown = (topicSearch, classFilter = ALL_CLASSES) =>
      labels(listQuestions({ questions, classes, classFilter, topicSearch }));

    it('keeps Questions whose topic contains the text, ignoring capitals and surrounding spaces', () => {
      expect(shown(' LOOP ')).toEqual(['Loops q', 'Nested q']);
    });

    it('keeps every Question when the text is blank', () => {
      expect(shown('  ')).toEqual(['Arrays q', 'Loops q', 'No topic q', 'Nested q']);
    });

    it('applies together with the Class filter', () => {
      expect(shown('loop', 'csa')).toEqual(['Loops q']);
    });
  });
});

describe('createListPrefsStore', () => {
  beforeEach(() => localStorage.clear());

  const classAZ = { column: 'class', direction: 'ascending' };
  const opening = { classFilter: ALL_CLASSES, sort: classAZ };

  it('starts on All classes, sorted by Class ascending', () => {
    expect(createListPrefsStore(localStorage).load(classes)).toEqual(opening);
  });

  it('remembers the Class filter, column and direction for the next visit', () => {
    createListPrefsStore(localStorage).save({ classFilter: 'csp', sort: { column: 'links', direction: 'descending' } });
    expect(createListPrefsStore(localStorage).load(classes))
      .toEqual({ classFilter: 'csp', sort: { column: 'links', direction: 'descending' } });
    createListPrefsStore(localStorage).save({ classFilter: NO_CLASS, sort: { column: 'topic', direction: 'ascending' } });
    expect(createListPrefsStore(localStorage).load(classes))
      .toEqual({ classFilter: NO_CLASS, sort: { column: 'topic', direction: 'ascending' } });
    createListPrefsStore(localStorage).save({ classFilter: ALL_CLASSES, sort: { column: 'question', direction: 'ascending' } });
    expect(createListPrefsStore(localStorage).load(classes).sort).toEqual({ column: 'question', direction: 'ascending' });
  });

  it("keeps its own memory, apart from the Practice Sets list's", () => {
    createPracticeSetPrefsStore(localStorage).save({ filter: 'csa', sort: { column: 'urls', direction: 'descending' } });
    expect(createListPrefsStore(localStorage).load(classes)).toEqual(opening);
  });

  it('falls back to All classes for a deleted Class, keeping the sort', () => {
    createListPrefsStore(localStorage).save({ classFilter: 'csp', sort: { column: 'topic', direction: 'descending' } });
    expect(createListPrefsStore(localStorage).load({ csa: { name: 'AP CSA' } }))
      .toEqual({ classFilter: ALL_CLASSES, sort: { column: 'topic', direction: 'descending' } });
  });

  it('falls back on its own for an unknown column or direction', () => {
    createListPrefsStore(localStorage).save({ classFilter: 'csa', sort: { column: 'title', direction: 'descending' } });
    expect(createListPrefsStore(localStorage).load(classes))
      .toEqual({ classFilter: 'csa', sort: { column: 'class', direction: 'descending' } });
    createListPrefsStore(localStorage).save({ classFilter: 'csa', sort: { column: 'links', direction: 'sideways' } });
    expect(createListPrefsStore(localStorage).load(classes))
      .toEqual({ classFilter: 'csa', sort: { column: 'links', direction: 'ascending' } });
  });

  it('falls back to the defaults for a corrupt entry', () => {
    localStorage.setItem(LIST_PREFS_KEY, '"just a string"');
    expect(createListPrefsStore(localStorage).load(classes)).toEqual(opening);
    localStorage.setItem(LIST_PREFS_KEY, '{not json');
    expect(createListPrefsStore(localStorage).load(classes)).toEqual(opening);
  });

  it('works without remembering when storage is blocked or missing', () => {
    const blocked = {
      getItem() { throw new Error('SecurityError'); },
      setItem() { throw new Error('SecurityError'); },
    };
    const store = createListPrefsStore(blocked);
    expect(() => store.save({ classFilter: 'csa', sort: classAZ })).not.toThrow();
    expect(store.load(classes)).toEqual(opening);
    expect(createListPrefsStore(null).load(classes)).toEqual(opening);
  });
});

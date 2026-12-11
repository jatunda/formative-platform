import { describe, it, expect, beforeEach } from 'vitest';
import {
  listQuestions, listTopicOptions, topicFilterFor, createListPrefsStore, LIST_PREFS_KEY, ALL_TOPICS, NO_TOPIC,
} from '../../question-list.js';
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

  describe('the Topic filter', () => {
    const questions = {
      a: { stem: stem('Loops q'), classId: 'csa', topic: 'Loops' },
      b: { stem: stem('Spaced q'), classId: 'csp', topic: '  LOOPS ' },
      c: { stem: stem('Nested q'), classId: 'csa', topic: 'nested loops' },
      d: { stem: stem('No topic q'), classId: 'csa' },
      e: { stem: stem('Blank q'), classId: 'csa', topic: '  ' },
      f: { stem: stem('Named none q'), classId: 'csa', topic: '(none)' },
    };
    /** @param {string} topicFilter @param {string} [classFilter] */
    const shown = (topicFilter, classFilter = ALL_CLASSES) =>
      labels(listQuestions({ questions, classes, classFilter, topicFilter }));

    it('All topics keeps every Question', () => {
      expect(shown(ALL_TOPICS)).toEqual(['Blank q', 'Loops q', 'Named none q', 'Nested q', 'No topic q', 'Spaced q']);
    });

    it('a topic keeps Questions with any spelling of it, and no others', () => {
      expect(shown('topic:loops')).toEqual(['Loops q', 'Spaced q']);
    });

    it('No topic keeps only Questions with a missing or blank topic', () => {
      expect(shown(NO_TOPIC)).toEqual(['Blank q', 'No topic q']);
    });

    it('a real topic named like a fixed value is its own topic', () => {
      expect(shown('topic:(none)')).toEqual(['Named none q']);
    });

    it('applies together with the Class filter', () => {
      expect(shown('topic:loops', 'csa')).toEqual(['Loops q']);
    });
  });
});

describe('listTopicOptions', () => {
  const questions = {
    a: { stem: stem('a'), classId: 'csa', topic: 'Loops' },
    b: { stem: stem('b'), classId: 'csp', topic: 'loops ' },
    c: { stem: stem('c'), classId: 'csa', topic: ' arrays' },
    d: { stem: stem('d'), classId: 'csp', topic: 'Strings' },
    e: { stem: stem('e'), classId: null, topic: '(none)' },
    f: { stem: stem('f'), classId: 'gone', topic: '   ' },
    g: { stem: stem('g'), classId: 'csa' },
  };
  /** @param {string} classFilter */
  const shown = (classFilter) => listTopicOptions({ questions, classes, classFilter }).map((o) => o.label);

  it('All classes: All topics, every topic once A-Z ignoring capitals and spaces, then No topic', () => {
    expect(listTopicOptions({ questions, classes, classFilter: ALL_CLASSES })).toEqual([
      { value: ALL_TOPICS, label: 'All topics' },
      { value: 'topic:(none)', label: '(none)' },
      { value: 'topic:arrays', label: 'arrays' },
      { value: 'topic:loops', label: 'Loops' },
      { value: 'topic:strings', label: 'Strings' },
      { value: NO_TOPIC, label: 'No topic' },
    ]);
  });

  it("a Class: only its Questions' topics, No topic only when one of them has none", () => {
    expect(shown('csa')).toEqual(['All topics', 'arrays', 'Loops', 'No topic']);
    expect(shown('csp')).toEqual(['All topics', 'loops', 'Strings']);
    expect(shown('ms')).toEqual(['All topics']);
  });

  it('No class: the topics of untagged Questions and those tagged with a deleted Class', () => {
    expect(shown(NO_CLASS)).toEqual(['All topics', '(none)', 'No topic']);
  });
});

describe('topicFilterFor', () => {
  const questions = {
    a: { stem: stem('a'), classId: 'csa', topic: 'Loops' },
    b: { stem: stem('b'), classId: 'csp', topic: 'loops ' },
    c: { stem: stem('c'), classId: 'csa' },
    d: { stem: stem('d'), classId: 'csp', topic: 'Strings' },
  };
  /** @param {string} topicFilter @param {string} classFilter */
  const after = (topicFilter, classFilter) => topicFilterFor({ questions, classes, classFilter, topicFilter });

  it("keeps a Topic the Class's dropdown still offers", () => {
    expect(after('topic:loops', 'csp')).toBe('topic:loops');
    expect(after(NO_TOPIC, 'csa')).toBe(NO_TOPIC);
    expect(after(ALL_TOPICS, 'ms')).toBe(ALL_TOPICS);
  });

  it("goes back to All topics when the Class's dropdown doesn't offer the Topic", () => {
    expect(after('topic:strings', 'csa')).toBe(ALL_TOPICS);
    expect(after(NO_TOPIC, 'csp')).toBe(ALL_TOPICS);
    expect(after('topic:loops', NO_CLASS)).toBe(ALL_TOPICS);
  });
});

describe('createListPrefsStore', () => {
  beforeEach(() => localStorage.clear());

  const classAZ = { column: 'class', direction: 'ascending' };
  const opening = { classFilter: ALL_CLASSES, topicFilter: ALL_TOPICS, sort: classAZ };
  const questions = {
    a: { stem: stem('a'), classId: 'csa', topic: 'Loops' },
    b: { stem: stem('b'), classId: 'csp', topic: 'Strings' },
    c: { stem: stem('c'), classId: null },
  };

  it('starts on All classes, sorted by Class ascending', () => {
    expect(createListPrefsStore(localStorage).load(classes, questions)).toEqual(opening);
  });

  it('remembers the Class filter, column and direction for the next visit', () => {
    createListPrefsStore(localStorage).save({ classFilter: 'csp', sort: { column: 'links', direction: 'descending' } });
    expect(createListPrefsStore(localStorage).load(classes, questions))
      .toEqual({ classFilter: 'csp', topicFilter: ALL_TOPICS, sort: { column: 'links', direction: 'descending' } });
    createListPrefsStore(localStorage).save({ classFilter: NO_CLASS, sort: { column: 'topic', direction: 'ascending' } });
    expect(createListPrefsStore(localStorage).load(classes, questions))
      .toEqual({ classFilter: NO_CLASS, topicFilter: ALL_TOPICS, sort: { column: 'topic', direction: 'ascending' } });
    createListPrefsStore(localStorage).save({ classFilter: ALL_CLASSES, sort: { column: 'question', direction: 'ascending' } });
    expect(createListPrefsStore(localStorage).load(classes, questions).sort).toEqual({ column: 'question', direction: 'ascending' });
  });

  it('remembers the Topic filter for the next visit', () => {
    createListPrefsStore(localStorage).save({ classFilter: 'csp', topicFilter: 'topic:strings', sort: classAZ });
    expect(createListPrefsStore(localStorage).load(classes, questions))
      .toEqual({ classFilter: 'csp', topicFilter: 'topic:strings', sort: classAZ });
    createListPrefsStore(localStorage).save({ classFilter: NO_CLASS, topicFilter: NO_TOPIC, sort: classAZ });
    expect(createListPrefsStore(localStorage).load(classes, questions).topicFilter).toBe(NO_TOPIC);
  });

  it('falls back to All topics for a Topic the remembered Class no longer offers, keeping the Class', () => {
    createListPrefsStore(localStorage).save({ classFilter: 'csa', topicFilter: 'topic:strings', sort: classAZ });
    expect(createListPrefsStore(localStorage).load(classes, questions))
      .toEqual({ classFilter: 'csa', topicFilter: ALL_TOPICS, sort: classAZ });
  });

  it('checks the remembered Topic against the Class it falls back to', () => {
    createListPrefsStore(localStorage).save({ classFilter: 'csp', topicFilter: 'topic:loops', sort: classAZ });
    expect(createListPrefsStore(localStorage).load({ csa: { name: 'AP CSA' } }, questions))
      .toEqual({ classFilter: ALL_CLASSES, topicFilter: 'topic:loops', sort: classAZ });
  });

  it("keeps its own memory, apart from the Practice Sets list's", () => {
    createPracticeSetPrefsStore(localStorage).save({ filter: 'csa', sort: { column: 'urls', direction: 'descending' } });
    expect(createListPrefsStore(localStorage).load(classes, questions)).toEqual(opening);
  });

  it('falls back to All classes for a deleted Class, keeping the sort', () => {
    createListPrefsStore(localStorage).save({ classFilter: 'csp', sort: { column: 'topic', direction: 'descending' } });
    expect(createListPrefsStore(localStorage).load({ csa: { name: 'AP CSA' } }, questions))
      .toEqual({ classFilter: ALL_CLASSES, topicFilter: ALL_TOPICS, sort: { column: 'topic', direction: 'descending' } });
  });

  it('falls back on its own for an unknown column or direction', () => {
    createListPrefsStore(localStorage).save({ classFilter: 'csa', sort: { column: 'title', direction: 'descending' } });
    expect(createListPrefsStore(localStorage).load(classes, questions))
      .toEqual({ classFilter: 'csa', topicFilter: ALL_TOPICS, sort: { column: 'class', direction: 'descending' } });
    createListPrefsStore(localStorage).save({ classFilter: 'csa', sort: { column: 'links', direction: 'sideways' } });
    expect(createListPrefsStore(localStorage).load(classes, questions))
      .toEqual({ classFilter: 'csa', topicFilter: ALL_TOPICS, sort: { column: 'links', direction: 'ascending' } });
  });

  it('falls back to the defaults for a corrupt entry', () => {
    localStorage.setItem(LIST_PREFS_KEY, '"just a string"');
    expect(createListPrefsStore(localStorage).load(classes, questions)).toEqual(opening);
    localStorage.setItem(LIST_PREFS_KEY, '{not json');
    expect(createListPrefsStore(localStorage).load(classes, questions)).toEqual(opening);
  });

  it('works without remembering when storage is blocked or missing', () => {
    const blocked = {
      getItem() { throw new Error('SecurityError'); },
      setItem() { throw new Error('SecurityError'); },
    };
    const store = createListPrefsStore(blocked);
    expect(() => store.save({ classFilter: 'csa', sort: classAZ })).not.toThrow();
    expect(store.load(classes, questions)).toEqual(opening);
    expect(createListPrefsStore(null).load(classes, questions)).toEqual(opening);
  });
});

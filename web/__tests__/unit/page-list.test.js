import { describe, it, expect, beforeEach } from 'vitest';
import { listPages, createListPrefsStore, LIST_PREFS_KEY } from '../../page-list.js';
import { createListPrefsStore as createPracticeSetPrefsStore } from '../../practice-set-list.js';

/** @param {ReturnType<typeof listPages>} rows */
const titles = (rows) => rows.map((row) => row.title);

describe('listPages', () => {
  it('sorts by Title A-Z ignoring case, not by id, by default', () => {
    const pages = { a: { title: 'syllabus' }, b: { title: 'Bell schedule' }, c: { title: 'Resources' } };
    expect(titles(listPages({ pages, slugs: {} }))).toEqual(['Bell schedule', 'Resources', 'syllabus']);
  });

  it('shows and sorts a Page with no title as "(untitled)"', () => {
    const pages = { a: { title: 'Zebra' }, b: {}, c: { title: 'Agenda' } };
    expect(titles(listPages({ pages, slugs: {} }))).toEqual(['(untitled)', 'Agenda', 'Zebra']);
  });

  it("gives each row its Page's URL slugs A-Z, none for a Page without one", () => {
    const pages = { a: { title: 'Syllabus' }, b: { title: 'Draft' } };
    const slugs = { 'syllabus-2026': 'a', other: 'gone', syllabus: 'a' };
    expect(listPages({ pages, slugs }).map((row) => [row.id, row.slugs])).toEqual([
      ['b', []], ['a', ['syllabus', 'syllabus-2026']],
    ]);
  });

  describe('sorting', () => {
    const pages = {
      p1: { title: 'Syllabus' },
      p2: { title: 'agenda' },
      p3: { title: 'Bell Schedule' },
      p4: { title: 'Agenda' },
      p5: { title: 'Rubric' },
    };
    const slugs = { 'z-rubric': 'p5', syllabus: 'p1', 'b-agenda': 'p4', 'a-agenda': 'p2', 'bell': 'p3' };

    it('Title descending sorts Z-A, ignoring case', () => {
      expect(titles(listPages({ pages: { a: { title: 'apple' }, b: { title: 'Cherry' }, c: { title: 'banana' } },
        sort: { column: 'title', direction: 'descending' } }))).toEqual(['Cherry', 'banana', 'apple']);
    });

    it('URLs ascending puts Pages with no URL first, then the rest by first URL A-Z; descending reverses it', () => {
      const unlinked = { ...pages, p6: { title: 'Draft' }, p7: { title: 'Notes' } };
      expect(titles(listPages({ pages: unlinked, slugs, sort: { column: 'urls', direction: 'ascending' } })))
        .toEqual(['Draft', 'Notes', 'agenda', 'Agenda', 'Bell Schedule', 'Syllabus', 'Rubric']);
      expect(titles(listPages({ pages: unlinked, slugs, sort: { column: 'urls', direction: 'descending' } })))
        .toEqual(['Rubric', 'Syllabus', 'Bell Schedule', 'Agenda', 'agenda', 'Draft', 'Notes']);
    });
  });
});

describe('createListPrefsStore', () => {
  beforeEach(() => localStorage.clear());

  const titleAZ = { column: 'title', direction: 'ascending' };

  it('starts sorted by Title ascending', () => {
    expect(createListPrefsStore(localStorage).load()).toEqual({ sort: titleAZ });
  });

  it('remembers the column and direction for the next visit', () => {
    createListPrefsStore(localStorage).save({ sort: { column: 'urls', direction: 'descending' } });
    expect(createListPrefsStore(localStorage).load()).toEqual({ sort: { column: 'urls', direction: 'descending' } });
  });

  it("keeps its own memory, apart from the Practice Sets list's", () => {
    createPracticeSetPrefsStore(localStorage).save({ filter: '', sort: { column: 'urls', direction: 'descending' } });
    expect(createListPrefsStore(localStorage).load()).toEqual({ sort: titleAZ });
  });

  it('falls back on its own for an unknown column or direction', () => {
    createListPrefsStore(localStorage).save({ sort: { column: 'classes', direction: 'descending' } });
    expect(createListPrefsStore(localStorage).load()).toEqual({ sort: { column: 'title', direction: 'descending' } });
    createListPrefsStore(localStorage).save({ sort: { column: 'urls', direction: 'sideways' } });
    expect(createListPrefsStore(localStorage).load()).toEqual({ sort: { column: 'urls', direction: 'ascending' } });
  });

  it('falls back to the default for a corrupt entry', () => {
    localStorage.setItem(LIST_PREFS_KEY, '"just a string"');
    expect(createListPrefsStore(localStorage).load()).toEqual({ sort: titleAZ });
    localStorage.setItem(LIST_PREFS_KEY, '{not json');
    expect(createListPrefsStore(localStorage).load()).toEqual({ sort: titleAZ });
  });

  it('works without remembering when storage is blocked or missing', () => {
    const blocked = {
      getItem() { throw new Error('SecurityError'); },
      setItem() { throw new Error('SecurityError'); },
    };
    const store = createListPrefsStore(blocked);
    expect(() => store.save({ sort: { column: 'urls', direction: 'descending' } })).not.toThrow();
    expect(store.load()).toEqual({ sort: titleAZ });
    expect(createListPrefsStore(null).load()).toEqual({ sort: titleAZ });
  });
});

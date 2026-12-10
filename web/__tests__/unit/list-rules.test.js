import { describe, it, expect, beforeEach } from 'vitest';
import { ALL_CLASSES, NO_CLASS, createListChoicesStore, isClassFilterValue } from '../../list-rules.js';

describe('createListChoicesStore', () => {
  beforeEach(() => localStorage.clear());

  // A Questions-like page: the Topic filter is valid only among the topics
  // of the Class filter chosen before it.
  const topicsByClass = { csa: ['loops'], csp: ['lists'], '': ['loops', 'lists'] };
  const defaults = { sort: { column: 'question', direction: 'ascending' }, filters: { class: '', topic: '' } };
  const valid = {
    columns: ['question', 'class'],
    filters: {
      class: (value) => value in topicsByClass,
      topic: (value, chosen) => value === '' || topicsByClass[chosen.class].includes(value),
    },
  };

  it('remembers several filters and the sort under the page\'s own key', () => {
    createListChoicesStore('page-a', localStorage, defaults)
      .save({ sort: { column: 'class', direction: 'descending' }, filters: { class: 'csp', topic: 'lists' } });
    expect(createListChoicesStore('page-a', localStorage, defaults).load(valid))
      .toEqual({ sort: { column: 'class', direction: 'descending' }, filters: { class: 'csp', topic: 'lists' } });
    expect(createListChoicesStore('page-b', localStorage, defaults).load(valid)).toEqual(defaults);
  });

  it('checks a filter against the filters already resolved before it', () => {
    const store = createListChoicesStore('page-a', localStorage, defaults);
    store.save({ sort: defaults.sort, filters: { class: 'csa', topic: 'lists' } });
    expect(store.load(valid).filters).toEqual({ class: 'csa', topic: '' });
    // The remembered Class is gone, so its Topic is checked against All classes.
    store.save({ sort: defaults.sort, filters: { class: 'deleted', topic: 'lists' } });
    expect(store.load(valid).filters).toEqual({ class: '', topic: 'lists' });
  });
});

describe('createListChoicesStore, remembered values that are not text', () => {
  beforeEach(() => localStorage.clear());

  it('falls back to the default for a remembered filter that is not text, whatever its check says', () => {
    localStorage.setItem('page-a', JSON.stringify({ sort: { column: 'a', direction: 'ascending' }, filters: { class: 7 } }));
    const store = createListChoicesStore('page-a', localStorage, { sort: { column: 'a', direction: 'ascending' }, filters: { class: 'all' } });
    expect(store.load({ columns: ['a'], filters: { class: () => true } }).filters).toEqual({ class: 'all' });
  });
});

describe('isClassFilterValue', () => {
  it('accepts All classes, No class and a Class that exists, and nothing else', () => {
    const classes = { csa: { name: 'AP CSA' } };
    expect([ALL_CLASSES, NO_CLASS, 'csa', 'gone', 'constructor'].map((value) => isClassFilterValue(value, classes)))
      .toEqual([true, true, true, false, false]);
    expect(isClassFilterValue(ALL_CLASSES, null)).toBe(true);
  });
});

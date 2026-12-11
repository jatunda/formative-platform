// @ts-check
// What the teacher's list pages (Practice Sets, Questions, Pages) share: a
// sort is a column and a direction, and ties fall back to the list's first
// column A-Z; the Class filter's values; and remembering each list's
// filters and sort in this browser. Pure apart from that storage: each
// list's own module says how its columns compare.

import { createStorageAdapter } from './storage.js';

/** The Class filter value that keeps every row (the dropdown's default). */
export const ALL_CLASSES = '';
/** The Class filter value that keeps only rows belonging to no Class. Class
 * ids are database push keys, which never contain parentheses. */
export const NO_CLASS = '(none)';

export const ASCENDING = 'ascending';
export const DESCENDING = 'descending';

/**
 * @typedef {{ column: string, direction: string }} Sort
 *   `direction` is ASCENDING or DESCENDING.
 */

/**
 * @template Row
 * @typedef {(a: Row, b: Row) => number} Compare
 */

/**
 * A list table's column: its sort key, its header label and its ascending
 * compare. A list module keeps its columns in one array, so the page's
 * header row and the list's sort can never disagree on them.
 * @template Row
 * @typedef {{ key: string, label: string, compare: Compare<Row> }} Column
 */

/**
 * Each column's ascending compare by key, in column order (for sortRows).
 * @template Row
 * @param {readonly Column<Row>[]} columns
 * @returns {Record<string, Compare<Row>>}
 */
export function comparesByKey(columns) {
  return Object.fromEntries(columns.map(({ key, compare }) => [key, compare]));
}

/**
 * Each column's key, in column order (the sorts a list remembers).
 * @param {readonly { key: string }[]} columns
 * @returns {string[]}
 */
export function columnKeys(columns) {
  return columns.map(({ key }) => key);
}

/**
 * Text order for every list and Class dropdown: A-Z, ignoring capital letters.
 * @param {string} a @param {string} b
 */
export function compareText(a, b) {
  return a.localeCompare(b, undefined, { sensitivity: 'base' });
}

/**
 * Order rows by the sort: the sorted column's compare in the chosen
 * direction, then the first column's compare, always ascending.
 * @template Row
 * @param {Row[]} rows - sorted in place and returned
 * @param {Record<string, Compare<Row>>} columns - each column's ascending
 *   compare, the first one the tie-break
 * @param {Sort} sort
 * @returns {Row[]}
 */
export function sortRows(rows, columns, sort) {
  const tieBreak = Object.values(columns)[0];
  const compare = columns[sort.column];
  const sign = sort.direction === DESCENDING ? -1 : 1;
  return rows.sort((a, b) => sign * compare(a, b) || tieBreak(a, b));
}

/**
 * The URLs and Question Links columns' order: items with none first (finding
 * unshared items is the point of sorting by them), then by first link A-Z.
 * @param {string[]} a @param {string[]} b - each list A-Z
 */
export function compareLinks(a, b) {
  return Number(a.length > 0) - Number(b.length > 0) || compareText(a[0] ?? '', b[0] ?? '');
}

/**
 * The first step of comparing a column that can be blank (a Class, a Topic):
 * blanks after everything else, so last ascending and first descending.
 * @param {boolean} aIsBlank @param {boolean} bIsBlank
 */
export function compareBlankLast(aIsBlank, bIsBlank) {
  return Number(aIsBlank) - Number(bIsBlank);
}

/**
 * Whether a Class filter value can be offered now: All classes, No class, or
 * a Class that still exists.
 * @param {string} value
 * @param {Record<string, unknown> | null | undefined} classes
 */
export function isClassFilterValue(value, classes) {
  return value === ALL_CLASSES || value === NO_CLASS || Object.hasOwn(classes || {}, value);
}

/**
 * Whether a row passes the Class filter: All classes keeps every row, No
 * class keeps rows with no Class, a Class keeps rows that have it.
 * @param {string[]} classIds - the row's Classes (that still exist)
 * @param {string} filter - a Class id, ALL_CLASSES or NO_CLASS
 */
export function passesClassFilter(classIds, filter) {
  if (filter === ALL_CLASSES) return true;
  if (filter === NO_CLASS) return classIds.length === 0;
  return classIds.includes(filter);
}

/**
 * @typedef {{ sort: Sort, filters: Record<string, string> }} ListChoices
 *   `filters` holds each of the list's filters by name.
 */

/**
 * The filters and sort this browser last used on one list page, under the
 * page's own storage key. Never throws: storage that is blocked or full just
 * means nothing is remembered.
 * @param {string} key
 * @param {import('./storage.js').StorageLike | null} storage - null where
 *   the browser gives no storage at all
 * @param {ListChoices} defaults - the page's default sort and the default of
 *   each of its filters
 */
export function createListChoicesStore(key, storage, defaults) {
  const adapter = createStorageAdapter(key, storage, { quiet: true });
  return {
    /**
     * What was remembered, each part checked against what is valid now and
     * falling back to its default on its own.
     * @param {{ columns: readonly string[],
     *   filters: Record<string, (value: string, chosen: Record<string, string>) => boolean> }} valid
     *   `columns`: the page's columns. `filters`: for each filter, whether a
     *   remembered value still exists; `chosen` holds the filters checked
     *   before it (in `defaults.filters` order), already resolved, so a
     *   Topic can be checked against the remembered Class.
     * @returns {ListChoices}
     */
    load(valid) {
      const saved = adapter.load();
      const column = saved?.sort?.column;
      const direction = saved?.sort?.direction;
      /** @type {Record<string, string>} */
      const filters = {};
      for (const [name, fallback] of Object.entries(defaults.filters)) {
        const value = saved?.filters?.[name];
        filters[name] = typeof value === 'string' && valid.filters[name](value, filters) ? value : fallback;
      }
      return {
        sort: {
          column: valid.columns.includes(column) ? column : defaults.sort.column,
          direction: direction === ASCENDING || direction === DESCENDING ? direction : defaults.sort.direction,
        },
        filters,
      };
    },
    /** @param {ListChoices} choices */
    save(choices) {
      adapter.save(choices);
    },
  };
}

/**
 * The sort after the teacher clicks a column's header: the sorted column
 * flips direction, any other column starts ascending.
 * @param {Sort} sort @param {string} column
 * @returns {Sort}
 */
export function nextSort(sort, column) {
  if (sort.column !== column) return { column, direction: ASCENDING };
  return { column, direction: sort.direction === ASCENDING ? DESCENDING : ASCENDING };
}

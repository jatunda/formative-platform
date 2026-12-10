// @ts-check
// The Practice Sets list: which Classes each Practice Set belongs to, and
// which sets pass the page's Class filter. Pure: the page reads the database
// and draws the rows.

import { slugsByEntity } from './slug-index.js';
import { UNTITLED_PRACTICE_SET_LOWERCASE } from './constants.js';
import {
  ALL_CLASSES, NO_CLASS, ASCENDING, compareBlankLast, compareLinks, compareText, createListChoicesStore,
  isClassFilterValue, sortRows,
} from './list-rules.js';

/**
 * @typedef {{ title?: string, questionIds?: string[] }} PracticeSetData
 * @typedef {{ classId?: string | null }} QuestionData
 * @typedef {{ name?: string }} ClassData
 * @typedef {{ id: string, title: string, questionCount: number, slugs: string[],
 *   classIds: string[], classNames: string[] }} PracticeSetRow
 *   `title` is what the list shows (untitled sets included).
 */

/**
 * The rows of the Practice Sets list, filtered by Class and sorted.
 * @param {{ practiceSets: Record<string, PracticeSetData> | null,
 *   questions: Record<string, QuestionData> | null,
 *   classes: Record<string, ClassData> | null,
 *   slugs?: Record<string, string> | null,
 *   filter: string, sort?: import('./list-rules.js').Sort }} input
 *   `slugs` maps each URL slug to its Practice Set id; `filter` is a Class id,
 *   ALL_CLASSES or NO_CLASS; `sort` is over PRACTICE_SET_COLUMNS.
 * @returns {PracticeSetRow[]}
 */
export function listPracticeSets({ practiceSets, questions, classes, slugs, filter, sort = DEFAULT_SORT }) {
  const slugsById = slugsByEntity(slugs);
  const rows = Object.entries(practiceSets || {})
    .map(([id, data]) => toRow(id, data, questions, classes, slugsById[id] || []))
    .filter((row) => passesClassFilter(row, filter));
  return sortRows(rows, COMPARE_COLUMN, sort);
}

/**
 * @param {string} id @param {PracticeSetData} data
 * @param {Record<string, QuestionData> | null} questions
 * @param {Record<string, ClassData> | null} classes
 * @param {string[]} slugs
 * @returns {PracticeSetRow}
 */
function toRow(id, data, questions, classes, slugs) {
  const questionIds = Array.isArray(data.questionIds) ? data.questionIds : [];
  /** @type {Map<string, string>} */
  const namesById = new Map();
  for (const questionId of questionIds) {
    const classId = questions?.[questionId]?.classId;
    const classData = classId ? classes?.[classId] : undefined;
    if (classId && classData) namesById.set(classId, classData.name || '');
  }
  const sorted = [...namesById]
    .map(([classId, name]) => ({ classId, name }))
    .sort((a, b) => compareText(a.name, b.name));
  return {
    id,
    title: data.title || UNTITLED_PRACTICE_SET_LOWERCASE,
    questionCount: questionIds.length,
    slugs,
    classIds: sorted.map((c) => c.classId),
    classNames: sorted.map((c) => c.name),
  };
}

/** @param {PracticeSetRow} row @param {string} filter */
function passesClassFilter(row, filter) {
  if (filter === ALL_CLASSES) return true;
  if (filter === NO_CLASS) return row.classIds.length === 0;
  return row.classIds.includes(filter);
}

/**
 * Two A-Z lists of names, compared one name at a time; a list that runs out
 * first comes first.
 * @param {string[]} a @param {string[]} b
 */
function compareNameLists(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const order = compareText(a[i], b[i]);
    if (order !== 0) return order;
  }
  return a.length - b.length;
}

/** The list's columns, in order, each with its ascending compare. Title
 * comes first: it breaks every tie.
 * @type {Record<string, import('./list-rules.js').Compare<PracticeSetRow>>} */
const COMPARE_COLUMN = {
  title: (a, b) => compareText(a.title, b.title),
  classes: (a, b) => compareBlankLast(a.classNames.length === 0, b.classNames.length === 0)
    || compareNameLists(a.classNames, b.classNames),
  questions: (a, b) => a.questionCount - b.questionCount,
  urls: (a, b) => compareLinks(a.slugs, b.slugs),
};

/** The list's columns, as the page's header row offers them. */
export const PRACTICE_SET_COLUMNS = Object.freeze(Object.keys(COMPARE_COLUMN));

/** @type {import('./list-rules.js').Sort} */
export const DEFAULT_SORT = Object.freeze({ column: 'title', direction: ASCENDING });

/** Where this browser remembers the list's Class filter and sort. A new key
 * from the old Sort dropdown's (v1), so what it saved is ignored. */
export const LIST_PREFS_KEY = 'practice-set-list-v2';

/**
 * The Class filter and sort this browser last used on the list. Never
 * throws: storage that is blocked or full just means nothing is remembered.
 * @param {import('./storage.js').StorageLike | null} storage - null where
 *   the browser gives no storage at all
 */
export function createListPrefsStore(storage) {
  const store = createListChoicesStore(LIST_PREFS_KEY, storage, { sort: DEFAULT_SORT, filters: { class: ALL_CLASSES } });
  return {
    /**
     * @param {Record<string, ClassData> | null} classes - the Classes that
     *   exist now: a remembered Class that was deleted falls back to All classes
     * @returns {{ filter: string, sort: import('./list-rules.js').Sort }}
     */
    load(classes) {
      const { sort, filters } = store.load({
        columns: PRACTICE_SET_COLUMNS,
        filters: { class: (value) => isClassFilterValue(value, classes) },
      });
      return { filter: filters.class, sort };
    },
    /** @param {{ filter: string, sort: import('./list-rules.js').Sort }} prefs */
    save({ filter, sort }) {
      store.save({ sort, filters: { class: filter } });
    },
  };
}

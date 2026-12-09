// @ts-check
// The Practice Sets list: which Classes each Practice Set belongs to, and
// which sets pass the page's Class filter. Pure: the page reads the database
// and draws the rows.

import { createStorageAdapter } from './storage.js';
import { UNTITLED_PRACTICE_SET_LOWERCASE } from './constants.js';

/** The Class filter value that keeps every set (the dropdown's default). */
export const ALL_CLASSES = '';
/** The Class filter value that keeps only sets belonging to no Class. Class
 * ids are database push keys, which never contain parentheses. */
export const NO_CLASS = '(none)';

/** The list's sort orders, as the Sort dropdown's values. */
export const SORTS = Object.freeze({ NAME: 'name', CLASS: 'class', NO_URL_FIRST: 'no-url-first' });

/**
 * @typedef {{ title?: string, questionIds?: string[] }} PracticeSetData
 * @typedef {{ classId?: string | null }} QuestionData
 * @typedef {{ name?: string }} ClassData
 * @typedef {{ id: string, title: string, questionCount: number, slugs: string[],
 *   classIds: string[], classNames: string[], group: string | null,
 *   groupClassId: string | null }} PracticeSetRow
 *   `title` is what the list shows (untitled sets included). `group` and
 *   `groupClassId` are set only by the Class sort: the name and id of the
 *   Class this row is listed under, or null in the trailing no-Class group.
 */

/**
 * The rows of the Practice Sets list, filtered by Class and sorted.
 * @param {{ practiceSets: Record<string, PracticeSetData> | null,
 *   questions: Record<string, QuestionData> | null,
 *   classes: Record<string, ClassData> | null,
 *   slugs?: Record<string, string> | null,
 *   filter: string, sort?: string }} input
 *   `slugs` maps each URL slug to its Practice Set id; `filter` is a Class id,
 *   ALL_CLASSES or NO_CLASS; `sort` is one of SORTS (Name when unrecognised).
 * @returns {PracticeSetRow[]}
 */
export function listPracticeSets({ practiceSets, questions, classes, slugs, filter, sort = SORTS.NAME }) {
  const slugsById = slugsByPracticeSet(slugs);
  const rows = Object.entries(practiceSets || {})
    .map(([id, data]) => toRow(id, data, questions, classes, slugsById[id] || []))
    .filter((row) => passesClassFilter(row, filter));

  if (sort === SORTS.CLASS) return groupByClass(rows, filter);
  if (sort === SORTS.NO_URL_FIRST) {
    return rows.sort((a, b) => Number(a.slugs.length > 0) - Number(b.slugs.length > 0) || byTitle(a, b));
  }
  return rows.sort(byTitle);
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
    .sort((a, b) => a.name.localeCompare(b.name));
  return {
    id,
    title: data.title || UNTITLED_PRACTICE_SET_LOWERCASE,
    questionCount: questionIds.length,
    slugs,
    classIds: sorted.map((c) => c.classId),
    classNames: sorted.map((c) => c.name),
    group: null,
    groupClassId: null,
  };
}

/** @param {Record<string, string> | null | undefined} slugs */
function slugsByPracticeSet(slugs) {
  /** @type {Record<string, string[]>} */
  const byId = {};
  for (const [slug, practiceSetId] of Object.entries(slugs || {})) {
    (byId[practiceSetId] ||= []).push(slug);
  }
  Object.values(byId).forEach((list) => list.sort());
  return byId;
}

/**
 * One row per (set, Class) pair, Classes A-Z, sets with no Class last. With a
 * single Class chosen, only that Class's group.
 * @param {PracticeSetRow[]} rows @param {string} filter
 */
function groupByClass(rows, filter) {
  /** @type {PracticeSetRow[]} */
  const grouped = [];
  for (const row of rows) {
    if (row.classIds.length === 0) grouped.push({ ...row, group: null });
    row.classIds.forEach((classId, i) => {
      if (filter === ALL_CLASSES || filter === classId) grouped.push({ ...row, group: row.classNames[i], groupClassId: classId });
    });
  }
  return grouped.sort((a, b) =>
    Number(a.group === null) - Number(b.group === null)
    || (a.group ?? '').localeCompare(b.group ?? '')
    || (a.groupClassId ?? '').localeCompare(b.groupClassId ?? '')
    || byTitle(a, b));
}

/** @param {PracticeSetRow} row @param {string} filter */
function passesClassFilter(row, filter) {
  if (filter === ALL_CLASSES) return true;
  if (filter === NO_CLASS) return row.classIds.length === 0;
  return row.classIds.includes(filter);
}

/** @param {PracticeSetRow} a @param {PracticeSetRow} b */
function byTitle(a, b) {
  return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
}

/** Where this browser remembers the list's filter and sort. */
export const LIST_PREFS_KEY = 'practice-set-list-v1';

/**
 * The filter and sort this browser last used on the list. Never throws:
 * storage that is blocked or full just means nothing is remembered.
 * @param {import('./storage.js').StorageLike} storage
 */
export function createListPrefsStore(storage) {
  const adapter = createStorageAdapter(LIST_PREFS_KEY, storage, { quiet: true });
  return {
    /**
     * @param {Record<string, ClassData> | null} classes - the Classes that
     *   exist now: a remembered Class that was deleted falls back to All classes
     * @returns {{ filter: string, sort: string }}
     */
    load(classes) {
      const saved = adapter.load();
      const filter = saved?.filter;
      const sort = saved?.sort;
      return {
        filter: filter === NO_CLASS || (typeof filter === 'string' && classes?.[filter]) ? filter : ALL_CLASSES,
        sort: Object.values(SORTS).includes(sort) ? sort : SORTS.NAME,
      };
    },
    /** @param {{ filter: string, sort: string }} prefs */
    save({ filter, sort }) {
      adapter.save({ filter, sort });
    },
  };
}

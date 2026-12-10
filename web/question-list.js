// @ts-check
// The Questions list: each Question's label, Class, topic and Question
// Links, sorted by the column the teacher chose. Pure: the page reads the
// database and draws the rows.

import { slugsByEntity } from './slug-index.js';
import { deriveQuestionLabel } from './question-label.js';
import {
  ALL_CLASSES, ASCENDING, compareBlankLast, compareLinks, compareText, createListChoicesStore, isClassFilterValue,
  passesClassFilter, sortRows,
} from './list-rules.js';

/**
 * @typedef {{ stem?: { type: string, value: string }[], classId?: string | null,
 *   topic?: string }} QuestionData
 * @typedef {{ name?: string }} ClassData
 * @typedef {{ id: string, label: string, classId: string | null, className: string,
 *   topic: string, slugs: string[] }} QuestionRow
 *   `label` is what the list shows; `classId` is null for a Question with no
 *   Class or one tagged with a deleted Class.
 */

/**
 * The rows of the Questions list, filtered and sorted.
 * @param {{ questions: Record<string, QuestionData> | null,
 *   classes: Record<string, ClassData> | null,
 *   slugs?: Record<string, string> | null,
 *   classFilter: string, topicSearch?: string,
 *   sort?: import('./list-rules.js').Sort }} input
 *   `slugs` maps each Question Link slug to its Question id; `classFilter` is
 *   a Class id, ALL_CLASSES or NO_CLASS; `topicSearch` keeps Questions whose
 *   topic contains it (ignoring capitals; blank keeps all); `sort` is over
 *   QUESTION_COLUMNS.
 * @returns {QuestionRow[]}
 */
export function listQuestions({ questions, classes, slugs, classFilter, topicSearch = '', sort = DEFAULT_SORT }) {
  const slugsById = slugsByEntity(slugs);
  const search = topicSearch.trim().toLowerCase();
  const rows = Object.entries(questions || {}).map(([id, data]) => {
    const classData = data.classId ? classes?.[data.classId] : undefined;
    const classId = classData ? /** @type {string} */ (data.classId) : null;
    return {
      id,
      label: deriveQuestionLabel(data),
      classId,
      className: classData?.name || '',
      topic: data.topic || '',
      slugs: slugsById[id] || [],
    };
  }).filter((row) => passesClassFilter(row.classId ? [row.classId] : [], classFilter)
    && row.topic.toLowerCase().includes(search));
  return sortRows(rows, COMPARE_COLUMN, sort);
}

/** The list's columns, in order, each with its ascending compare. Question
 * comes first: it breaks every tie.
 * @type {Record<string, import('./list-rules.js').Compare<QuestionRow>>} */
const COMPARE_COLUMN = {
  question: (a, b) => compareText(a.label, b.label),
  class: (a, b) => compareBlankLast(a.classId === null, b.classId === null) || compareText(a.className, b.className),
  topic: (a, b) => compareBlankLast(a.topic.trim() === '', b.topic.trim() === '')
    || compareText(a.topic.trim(), b.topic.trim()),
  links: (a, b) => compareLinks(a.slugs, b.slugs),
};

/** @type {import('./list-rules.js').Sort} */
export const DEFAULT_SORT = Object.freeze({ column: 'class', direction: ASCENDING });

/** The list's columns, as the page's header row offers them. */
export const QUESTION_COLUMNS = Object.freeze(Object.keys(COMPARE_COLUMN));

/** Where this browser remembers the list's filters and sort. */
export const LIST_PREFS_KEY = 'question-list-v1';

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
     * @returns {{ classFilter: string, sort: import('./list-rules.js').Sort }}
     */
    load(classes) {
      const { sort, filters } = store.load({
        columns: QUESTION_COLUMNS,
        filters: { class: (value) => isClassFilterValue(value, classes) },
      });
      return { classFilter: filters.class, sort };
    },
    /** @param {{ classFilter: string, sort: import('./list-rules.js').Sort }} prefs */
    save({ classFilter, sort }) {
      store.save({ sort, filters: { class: classFilter } });
    },
  };
}

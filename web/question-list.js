// @ts-check
// The Questions list: each Question's label, Class, topic and Question
// Links, sorted by the column the teacher chose. Pure: the page reads the
// database and draws the rows.

import { slugsByEntity } from './slug-index.js';
import { deriveQuestionLabel } from './question-label.js';
import {
  ALL_CLASSES, ASCENDING, compareBlankLast, compareLinks, compareText, columnKeys, comparesByKey, createListChoicesStore, isClassFilterValue,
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
 *   classFilter: string, topicFilter?: string,
 *   sort?: import('./list-rules.js').Sort }} input
 *   `slugs` maps each Question Link slug to its Question id; `classFilter` is
 *   a Class id, ALL_CLASSES or NO_CLASS; `topicFilter` is a value of one of
 *   listTopicOptions' entries; `sort` is over QUESTION_COLUMNS.
 * @returns {QuestionRow[]}
 */
export function listQuestions({ questions, classes, slugs, classFilter, topicFilter = ALL_TOPICS, sort = DEFAULT_SORT }) {
  const slugsById = slugsByEntity(slugs);
  const rows = questionsInClass(questions, classes, classFilter).map(({ id, data, classId, className }) => ({
    id,
    label: deriveQuestionLabel(data),
    classId,
    className,
    topic: data.topic || '',
    slugs: slugsById[id] || [],
  })).filter((row) => passesTopicFilter(row.topic, topicFilter));
  return sortRows(rows, COMPARE_COLUMN, sort);
}

/**
 * The Questions the Class filter keeps, each with its Class (null and blank
 * when it has none or its Class was deleted).
 * @param {Record<string, QuestionData> | null} questions
 * @param {Record<string, ClassData> | null} classes
 * @param {string} classFilter
 */
function questionsInClass(questions, classes, classFilter) {
  return Object.entries(questions || {}).map(([id, data]) => {
    const classData = data.classId ? classes?.[data.classId] : undefined;
    const classId = classData ? /** @type {string} */ (data.classId) : null;
    return { id, data, classId, className: classData?.name || '' };
  }).filter(({ classId }) => passesClassFilter(classId ? [classId] : [], classFilter));
}

/** The Topic filter value that keeps every Question (the dropdown's default). */
export const ALL_TOPICS = '';
/** The Topic filter value that keeps only Questions with no topic. Every
 * topic's own value starts with TOPIC_PREFIX, so a topic can never be
 * mistaken for this or ALL_TOPICS. */
export const NO_TOPIC = '(none)';
const TOPIC_PREFIX = 'topic:';

/**
 * A topic as it is compared: two topics differing only in capital letters
 * or surrounding spaces are the same topic. Blank means no topic.
 * @param {string | undefined} topic
 */
function normaliseTopic(topic) {
  return (topic || '').trim().toLowerCase();
}

/**
 * Whether a Question's topic passes the Topic filter.
 * @param {string} topic
 * @param {string} filter - ALL_TOPICS, NO_TOPIC or a topic entry's value
 */
function passesTopicFilter(topic, filter) {
  if (filter === ALL_TOPICS) return true;
  const key = normaliseTopic(topic);
  if (filter === NO_TOPIC) return key === '';
  return filter === TOPIC_PREFIX + key;
}

/**
 * The Topic dropdown's entries for the Questions the Class filter allows:
 * All topics, each topic once A-Z (shown with one of its spellings), then
 * No topic when any of those Questions has none.
 * @param {{ questions: Record<string, QuestionData> | null,
 *   classes: Record<string, ClassData> | null, classFilter: string }} input
 * @returns {{ value: string, label: string }[]}
 */
export function listTopicOptions({ questions, classes, classFilter }) {
  /** @type {Map<string, string>} */
  const spellings = new Map();
  let anyWithoutTopic = false;
  for (const { data } of questionsInClass(questions, classes, classFilter)) {
    const key = normaliseTopic(data.topic);
    if (key === '') anyWithoutTopic = true;
    else if (!spellings.has(key)) spellings.set(key, /** @type {string} */ (data.topic).trim());
  }
  const topics = [...spellings].map(([key, label]) => ({ value: TOPIC_PREFIX + key, label }))
    .sort((a, b) => compareText(a.label, b.label));
  return [
    { value: ALL_TOPICS, label: 'All topics' },
    ...topics,
    ...(anyWithoutTopic ? [{ value: NO_TOPIC, label: 'No topic' }] : []),
  ];
}

/**
 * The Topic filter to use for a Class filter: the chosen Topic when that
 * Class's dropdown offers it, otherwise All topics.
 * @param {{ questions: Record<string, QuestionData> | null,
 *   classes: Record<string, ClassData> | null, classFilter: string,
 *   topicFilter: string }} input
 */
export function topicFilterFor({ questions, classes, classFilter, topicFilter }) {
  return isTopicOffered({ questions, classes, classFilter }, topicFilter) ? topicFilter : ALL_TOPICS;
}

/**
 * Whether the Topic dropdown for a Class filter offers a Topic filter value.
 * @param {{ questions: Record<string, QuestionData> | null,
 *   classes: Record<string, ClassData> | null, classFilter: string }} input
 * @param {string} topicFilter
 */
function isTopicOffered(input, topicFilter) {
  return listTopicOptions(input).some((option) => option.value === topicFilter);
}

/** The list's columns, in order, as the page's header row offers them, each
 * with its ascending compare. Question comes first: it breaks every tie.
 * @type {readonly import('./list-rules.js').Column<QuestionRow>[]} */
export const QUESTION_COLUMNS = Object.freeze([
  { key: 'question', label: 'Question', compare: (a, b) => compareText(a.label, b.label) },
  {
    key: 'class',
    label: 'Class',
    compare: (a, b) => compareBlankLast(a.classId === null, b.classId === null) || compareText(a.className, b.className),
  },
  {
    key: 'topic',
    label: 'Topic',
    compare: (a, b) => {
      const [x, y] = [normaliseTopic(a.topic), normaliseTopic(b.topic)];
      return compareBlankLast(x === '', y === '') || compareText(x, y);
    },
  },
  { key: 'links', label: 'Question Links', compare: (a, b) => compareLinks(a.slugs, b.slugs) },
]);

const COMPARE_COLUMN = comparesByKey(QUESTION_COLUMNS);

/** @type {import('./list-rules.js').Sort} */
export const DEFAULT_SORT = Object.freeze({ column: 'class', direction: ASCENDING });

/** Where this browser remembers the list's filters and sort. */
export const LIST_PREFS_KEY = 'question-list-v1';

/**
 * The Class filter, Topic filter and sort this browser last used on the
 * list. Never throws: storage that is blocked or full just means nothing is
 * remembered.
 * @param {import('./storage.js').StorageLike | null} storage - null where
 *   the browser gives no storage at all
 */
export function createListPrefsStore(storage) {
  const store = createListChoicesStore(LIST_PREFS_KEY, storage,
    { sort: DEFAULT_SORT, filters: { class: ALL_CLASSES, topic: ALL_TOPICS } });
  return {
    /**
     * @param {Record<string, ClassData> | null} classes - the Classes that
     *   exist now: a remembered Class that was deleted falls back to All classes
     * @param {Record<string, QuestionData> | null} questions - the Questions
     *   that exist now: a remembered Topic that the (resolved) Class filter's
     *   dropdown no longer offers falls back to All topics
     * @returns {{ classFilter: string, topicFilter: string, sort: import('./list-rules.js').Sort }}
     */
    load(classes, questions) {
      const { sort, filters } = store.load({
        columns: columnKeys(QUESTION_COLUMNS),
        filters: {
          class: (value) => isClassFilterValue(value, classes),
          topic: (value, chosen) => isTopicOffered({ questions, classes, classFilter: chosen.class }, value),
        },
      });
      return { classFilter: filters.class, topicFilter: filters.topic, sort };
    },
    /** @param {{ classFilter: string, topicFilter: string, sort: import('./list-rules.js').Sort }} prefs */
    save({ classFilter, topicFilter, sort }) {
      store.save({ sort, filters: { class: classFilter, topic: topicFilter } });
    },
  };
}

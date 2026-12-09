// @ts-check
// The Practice Sets list: which Classes each Practice Set belongs to, and
// which sets pass the page's Class filter. Pure: the page reads the database
// and draws the rows.

/** The Class filter value that keeps every set (the dropdown's default). */
export const ALL_CLASSES = '';
/** The Class filter value that keeps only sets belonging to no Class. Class
 * ids are database push keys, which never contain parentheses. */
export const NO_CLASS = '(none)';

/**
 * @typedef {{ title?: string, questionIds?: string[] }} PracticeSetData
 * @typedef {{ classId?: string | null }} QuestionData
 * @typedef {{ name?: string }} ClassData
 * @typedef {{ id: string, title: string, questionCount: number,
 *   classIds: string[], classNames: string[] }} PracticeSetRow
 */

/**
 * @param {{ practiceSets: Record<string, PracticeSetData> | null,
 *   questions: Record<string, QuestionData> | null,
 *   classes: Record<string, ClassData> | null,
 *   filter: string }} input
 * @returns {PracticeSetRow[]}
 */
export function listPracticeSets({ practiceSets, questions, classes, filter }) {
  return Object.entries(practiceSets || {}).map(([id, data]) => {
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
      title: data.title || '',
      questionCount: questionIds.length,
      classIds: sorted.map((c) => c.classId),
      classNames: sorted.map((c) => c.name),
    };
  })
    .filter((row) => passesClassFilter(row, filter))
    .sort((a, b) => byTitle(a, b));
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

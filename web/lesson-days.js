// @ts-check
// A Class-day's Lessons, read over a page's read function, and the stored
// copies of them kept in this browser: the landing page prefetches every
// Class with Lessons today, so the Lesson viewer can show them the moment
// it opens.

import { readOnlyStore } from './database-rest.js';
import { createLessonStore } from './lesson-store.js';
import { createStorageAdapter } from './storage.js';

/** @typedef {import('./database-rest.js').DatabaseRead} DatabaseRead */

/**
 * A Class-day's Lessons: the day's Schedule (Lesson ids, in order) and each
 * scheduled Lesson by id (null for one that no longer exists).
 * @typedef {object} LessonDay
 * @property {string[]} lessonIds
 * @property {Record<string, object | null>} lessons
 */

/**
 * A stored copy of one Class's Lessons for one Day Index.
 * @typedef {LessonDay & { dayIndex: number }} StoredLessonDay
 */

/** The localStorage key holding every Class's stored copy (one record). */
export const LESSON_DAYS_KEY = 'lessonDays-v1';

/**
 * Read the given Lessons, in parallel, through the Lesson store over a
 * read-only port.
 * @param {string[]} lessonIds
 * @param {DatabaseRead} read
 * @returns {Promise<LessonDay>}
 */
export async function readLessons(lessonIds, read) {
  const store = createLessonStore(readOnlyStore(read));
  const lessons = Object.fromEntries(
    await Promise.all(lessonIds.map(async (id) => [id, await store.get(id)]))
  );
  return { lessonIds, lessons };
}

/**
 * Read a Class's Schedule for a Day Index and its Lessons.
 * @param {string|null} classId
 * @param {number} dayIndex
 * @param {DatabaseRead} read
 * @returns {Promise<LessonDay>}
 */
export async function readLessonDay(classId, dayIndex, read) {
  return readLessons((await read(["schedule", String(classId), String(dayIndex)])) || [], read);
}

/**
 * The stored copies in `storage`, one per Class. Never throws: storage that
 * is missing, blocked or full just means nothing is stored.
 * @param {import('./storage.js').StorageLike | null} storage
 */
export function lessonDayCopies(storage) {
  const adapter = createStorageAdapter(LESSON_DAYS_KEY, storage, { quiet: true });
  /**
   * Every stored copy, by Class id: none when what is stored isn't such a
   * record (a primitive, null or an array left by a bug or another version).
   * @returns {Record<string, StoredLessonDay>}
   */
  const all = () => {
    const stored = adapter.load();
    return typeof stored === 'object' && stored !== null && !Array.isArray(stored) ? stored : {};
  };
  return {
    /**
     * The stored copy of a Class's Lessons for a Day Index, or null if the
     * stored copy is of another day (or there is none).
     * @param {string|null} classId
     * @param {number} dayIndex
     * @returns {StoredLessonDay | null}
     */
    find(classId, dayIndex) {
      const copy = all()[String(classId)];
      return copy?.dayIndex === dayIndex ? copy : null;
    },

    /**
     * The Day Index of a Class's stored copy, or undefined if it has none.
     * @param {string|null} classId
     * @returns {number | undefined}
     */
    storedDayIndex(classId) {
      return all()[String(classId)]?.dayIndex;
    },

    /**
     * Store one Class's copy, leaving the other Classes' copies as they are.
     * @param {string|null} classId
     * @param {StoredLessonDay} copy
     */
    keep(classId, copy) {
      adapter.save({ ...all(), [String(classId)]: copy });
    },

    /**
     * Replace every stored copy with these, one per Class id.
     * @param {Record<string, StoredLessonDay>} copies
     */
    replaceAll(copies) {
      adapter.save(copies);
    },
  };
}

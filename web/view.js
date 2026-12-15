// public/view.js
// The Lesson viewer. It reads over REST, not the Firebase SDK
// (docs/adr/0015): it reads once on load, so the SDK download and its live
// connection would be pure overhead.
import { restRead, readOnlyStore } from './database-rest.js';
import { createLessonStore } from './lesson-store.js';
import { localDateString, monthNameDayLabel, todayDayIndex } from './business-days.js';
import { renderMultipleContent } from './content-renderer.js';
import { mountQuestionEmbeds } from './question-embed.js';
import { NO_CONTENT_FOR_TODAY } from './constants.js';
import { showErrorState, showSlowConnectionMessage, withConnectionTimeout } from './error-ui-utils.js';

/** @typedef {import('./database-rest.js').DatabaseRead} DatabaseRead */

/**
 * Show today's real calendar date (e.g. "November 12") in the header row, so
 * students can see the date without asking.
 * @param {HTMLTimeElement} slot
 * @param {Date} [today=new Date()]
 */
export function renderTodayDate(slot, today = new Date()) {
  slot.dateTime = localDateString(today);
  slot.textContent = monthNameDayLabel(today);
}

/**
 * Decide which Day Index to show: the one the landing page passed via the
 * URL, or today's Day Index for this Class (from its Date Offset) if none
 * was passed.
 * @param {string|null} classId
 * @param {string|null} dayFromUrl
 * @param {DatabaseRead} read
 * @param {Date} today
 * @returns {Promise<number>}
 */
async function resolveDayIndex(classId, dayFromUrl, read, today) {
  if (dayFromUrl !== null) {
    return parseInt(dayFromUrl);
  }
  const dateOffset = await read(["classes", String(classId), "dateOffset"]);
  return todayDayIndex(today, Number(dateOffset) || 0);
}

/**
 * A Class-day's Lessons: the day's Schedule (Lesson ids, in order) and each
 * scheduled Lesson by id (null for one that no longer exists).
 * @typedef {object} LessonDay
 * @property {string[]} lessonIds
 * @property {Record<string, object | null>} lessons
 */

/**
 * Read a Class's Schedule for a Day Index and its Lessons, in parallel.
 * Lessons read through the Lesson store over a read-only port.
 * @param {string|null} classId
 * @param {number} dayIndex
 * @param {DatabaseRead} read
 * @returns {Promise<LessonDay>}
 */
export async function readLessonDay(classId, dayIndex, read) {
  const lessonIds = (await read(["schedule", String(classId), String(dayIndex)])) || [];
  const store = createLessonStore(readOnlyStore(read));
  const lessons = Object.fromEntries(
    await Promise.all(lessonIds.map(async (/** @type {string} */ id) => [id, await store.get(id)]))
  );
  return { lessonIds, lessons };
}

/**
 * Render a Class-day's Lessons into a container, or NO_CONTENT_FOR_TODAY
 * for a day with none, then mount its embedded Questions.
 * @param {HTMLElement} contentEl
 * @param {LessonDay} day
 * @param {DatabaseRead} read
 */
export async function renderLessonDay(contentEl, { lessonIds, lessons }, read) {
  if (lessonIds.length === 0) {
    contentEl.textContent = NO_CONTENT_FOR_TODAY;
    return;
  }
  renderMultipleContent(lessonIds.map((id) => lessons[id]).filter((lesson) => lesson), contentEl);
  await mountQuestionEmbeds(contentEl, read);
}

/**
 * Read the page's own URL/DOM state and load the right content into it,
 * escalating the UI if it's taking unusually long (e.g. a device still
 * negotiating Wi-Fi on wake) rather than leaving the skeleton showing
 * indefinitely with no feedback.
 * @param {DatabaseRead} read
 * @param {Date} [today=new Date()]
 */
export async function initializePage(read, today = new Date()) {
  const params = new URLSearchParams(window.location.search);
  const classId = params.get("class");
  const dayFromUrl = params.get("day");
  const contentEl = document.getElementById("content");

  try {
    await withConnectionTimeout(
      (async () => {
        const dayIndex = await resolveDayIndex(classId, dayFromUrl, read, today);
        await renderLessonDay(contentEl, await readLessonDay(classId, dayIndex, read), read);
      })(),
      {
        onSlow: () => showSlowConnectionMessage(contentEl),
        onTimeout: () => showErrorState({
          container: contentEl,
          title: 'Unable to load lesson',
          message: 'This is taking longer than expected. Check your Wi-Fi connection and try again.',
        }),
      }
    );
  } catch (error) {
    console.error("Error loading lesson content:", error);
    showErrorState({
      container: contentEl,
      title: 'Unable to load lesson',
    });
  }
}

// Only run automatically when actually loaded on a page with a #content
// element (i.e. view.html) - importing this module elsewhere (tests) never
// triggers real database reads or DOM side effects on its own.
if (document.getElementById("content")) {
  renderTodayDate(/** @type {HTMLTimeElement} */ (document.getElementById("today-date")));
  initializePage(restRead({ fetch, hostname: window.location.hostname }));
}

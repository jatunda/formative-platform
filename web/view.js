// public/view.js
// The Lesson viewer. It reads over REST, not the Firebase SDK
// (docs/adr/0015): it reads once on load, so the SDK download and its live
// connection would be pure overhead.
import { pageRead } from './database-rest.js';
import { lessonDayCopies, readLessonDay } from './lesson-days.js';
import { browserLocalStorage } from './storage.js';
import { localDateString, monthNameDayLabel, todayDayIndex } from './business-days.js';
import { renderMultipleContent } from './content-renderer.js';
import { mountQuestionEmbeds } from './question-embed.js';
import { NO_CONTENT_FOR_TODAY } from './constants.js';
import { showErrorState, showSlowConnectionMessage, withConnectionTimeout } from './error-ui-utils.js';

/** @typedef {import('./database-rest.js').DatabaseRead} DatabaseRead */
/** @typedef {import('./lesson-days.js').LessonDay} LessonDay */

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
  if (dayFromUrl !== null) return parseInt(dayFromUrl);
  const dateOffset = await read(["classes", String(classId), "dateOffset"]);
  return todayDayIndex(today, dateOffset);
}

/**
 * Whether a direct-link load of a Class-day may be stored as its Class's
 * copy: only for a real Class and a whole-number Day Index. A load of
 * Today's Day Index (no day in the link) always replaces the Class's copy.
 * A linked day never replaces a copy of a later day: as time passes Day
 * Indices grow, so a link to an older day doesn't evict today's copy, while
 * a landing link replaces yesterday's. (A Date Offset change or a future-day
 * link can leave a later copy; the next load of today replaces it.)
 * @param {ReturnType<typeof lessonDayCopies>} copies
 * @param {string|null} classId
 * @param {number} dayIndex
 * @param {boolean} isToday - the Day Index came from the Date Offset, not the link
 */
function mayStore(copies, classId, dayIndex, isToday) {
  if (!classId || !Number.isInteger(dayIndex)) return false;
  if (isToday) return true;
  const storedDayIndex = copies.storedDayIndex(classId);
  return storedDayIndex === undefined || storedDayIndex <= dayIndex;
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
 * Whether two reads of a Class-day hold the same Lessons in the same order.
 * Both are plain JSON (a REST read, or a stored copy of one).
 * @param {LessonDay} a
 * @param {LessonDay} b
 */
function sameLessonDay(a, b) {
  return JSON.stringify([a.lessonIds, a.lessons]) === JSON.stringify([b.lessonIds, b.lessons]);
}

/**
 * Read the page's own URL/DOM state and load the right content into it.
 * A stored copy of this Class-day (prefetched by the landing page, or kept
 * from an earlier load) shows at once; the day is then always re-read, and
 * redrawn only if it changed. With no stored copy, the load escalates the
 * UI if it's taking unusually long (e.g. a device still negotiating Wi-Fi
 * on wake) rather than leaving the skeleton showing indefinitely with no
 * feedback.
 * @param {DatabaseRead} read
 * @param {Date} [today=new Date()]
 * @param {import('./storage.js').StorageLike | null} [storage] - where
 *   stored copies are kept: this browser's localStorage unless given
 */
export async function initializePage(read, today = new Date(), storage = browserLocalStorage()) {
  const params = new URLSearchParams(window.location.search);
  const classId = params.get("class");
  const dayFromUrl = params.get("day");
  const contentEl = document.getElementById("content");
  const copies = lessonDayCopies(storage);

  /** @type {StoredCopyOnScreen | null} */
  let storedCopy;
  try {
    storedCopy = await withConnectionTimeout(
      (async () => {
        const dayIndex = await resolveDayIndex(classId, dayFromUrl, read, today);
        const stored = copies.find(classId, dayIndex);
        if (stored) {
          // The Lessons draw at once; their embedded Questions, if any,
          // mount alongside the re-check rather than holding it up.
          return { dayIndex, shown: stored, mounted: renderLessonDay(contentEl, stored, read) };
        }
        const day = await readLessonDay(classId, dayIndex, read);
        // Kept before the render, whose embedded Questions may fail to mount.
        if (mayStore(copies, classId, dayIndex, dayFromUrl === null)) copies.keep(classId, { dayIndex, ...day });
        await renderLessonDay(contentEl, day, read);
        return null;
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
    return;
  }
  if (storedCopy) await recheckStoredCopy(contentEl, classId, storedCopy, read, copies);
}

/**
 * A stored copy drawn on screen: its Day Index, its Lessons, and the mount
 * of its embedded Questions.
 * @typedef {{ dayIndex: number, shown: LessonDay, mounted: Promise<void> }} StoredCopyOnScreen
 */

/**
 * Re-read a Class-day whose stored copy is on screen, and redraw it (and
 * store the new copy) only if the Lessons changed. A failure is only logged:
 * the stored copy stays on screen.
 * @param {HTMLElement} contentEl
 * @param {string|null} classId
 * @param {StoredCopyOnScreen} storedCopy
 * @param {DatabaseRead} read
 * @param {ReturnType<typeof lessonDayCopies>} copies
 */
async function recheckStoredCopy(contentEl, classId, { dayIndex, shown, mounted }, read, copies) {
  try {
    // A redraw waits for the stored copy's embedded Questions to finish
    // mounting, so the two never mount into the page at once. A failed mount
    // is only logged: whether to redraw depends on the day's re-read alone.
    const mountSettled = mounted.catch((error) => {
      console.error("Error mounting the stored lesson's embedded Questions:", error);
    });
    const [day] = await Promise.all([readLessonDay(classId, dayIndex, read), mountSettled]);
    if (sameLessonDay(day, shown)) return;
    // Kept before the redraw, whose embedded Questions may fail to mount.
    copies.keep(classId, { dayIndex, ...day });
    await renderLessonDay(contentEl, day, read);
  } catch (error) {
    console.error("Error re-checking the stored lesson content:", error);
  }
}

// Only run automatically when actually loaded on a page with a #content
// element (i.e. view.html) - importing this module elsewhere (tests) never
// triggers real database reads or DOM side effects on its own.
if (document.getElementById("content")) {
  renderTodayDate(/** @type {HTMLTimeElement} */ (document.getElementById("today-date")));
  initializePage(pageRead());
}

// public/landing.js
// The student landing page. It reads over REST, not the Firebase SDK
// (docs/adr/0015): it reads once on load, so the SDK download and its live
// connection would be pure overhead.
import { restRead } from './database-rest.js';
import { doNowsHeading, todayDayIndex } from './business-days.js';
import { lessonDayCopies, readLessons } from './lesson-days.js';
import { browserLocalStorage } from './storage.js';
import { showErrorState, showSlowConnectionMessage, withConnectionTimeout } from './error-ui-utils.js';

/**
 * Read every Class, each with today's Day Index and that day's Schedule
 * (a list of Lesson ids, empty if there's nothing scheduled).
 * @param {import('./database-rest.js').DatabaseRead} read
 * @param {Date} today
 * @returns {Promise<Array<{classId: string, name: string, dayIndex: number, schedule: string[]}>>}
 *   Sorted by each Class's displayOrder.
 */
export async function getClassesWithTodaySchedule(read, today) {
  const classes = (await read(["classes"])) || {};

  // The classes payload already carries each Class's Date Offset, so each
  // Day Index is worked out here with no further read.
  const todaysDays = Object.entries(classes)
    .sort(([, a], [, b]) => (a.displayOrder || 0) - (b.displayOrder || 0))
    .map(([classId, data]) => ({
      classId,
      name: data.name,
      dayIndex: todayDayIndex(today, Number(data.dateOffset) || 0),
    }));

  // Read all of today's Schedules at once
  const schedules = await Promise.all(
    todaysDays.map(({ classId, dayIndex }) => read(["schedule", classId, String(dayIndex)]))
  );

  return todaysDays.map((day, index) => ({ ...day, schedule: schedules[index] || [] }));
}

/**
 * Render the class list: a clickable link for a Class with Lessons today,
 * inactive text for one without. Replaces the container's existing content.
 * @param {HTMLElement} container
 * @param {Array<{classId: string, name: string, dayIndex: number, schedule: string[]}>} classesWithSchedule
 */
export function renderClassList(container, classesWithSchedule) {
  container.innerHTML = "";

  classesWithSchedule.forEach(({ classId, name, dayIndex, schedule }) => {
    if (Array.isArray(schedule) && schedule.length > 0) {
      const link = document.createElement("a");
      link.textContent = name;
      link.className = "class-link";
      link.href = `view.html?class=${classId}&day=${dayIndex}`;
      container.appendChild(link);
    } else {
      const item = document.createElement("div");
      item.textContent = `${name} - nothing today`;
      item.className = "class-link-inactive";
      container.appendChild(item);
    }
  });
}

/**
 * Name the date of the business day whose Do Nows are listed, e.g.
 * "Do Now - November 11" (Friday's date on a weekend). Every Class shares it: a
 * Date Offset shifts which Day Index is shown, not which calendar day.
 * @param {HTMLElement} heading
 * @param {Date} [today=new Date()]
 */
export function renderDoNowsHeading(heading, today = new Date()) {
  heading.textContent = doNowsHeading(today);
}

/**
 * Read and render the class list into the given container, replacing the
 * loading state inside it once data arrives.
 * @param {HTMLElement} container
 * @param {import('./database-rest.js').DatabaseRead} read
 * @param {Date} today
 */
async function loadAndRenderClasses(container, read, today) {
  const classes = await getClassesWithTodaySchedule(read, today);
  renderClassList(container, classes);
  return classes;
}

/**
 * Read the Lessons of every Class with Lessons today, in parallel, and store
 * the ones that were read in place of whatever copies were stored before. A
 * Class whose read fails is only logged, and gets no stored copy: the student
 * never asked for this, and the Lesson viewer reads for itself when there's
 * no stored copy.
 * @param {Array<{classId: string, dayIndex: number, schedule: string[]}>} classes
 * @param {import('./database-rest.js').DatabaseRead} read
 * @param {import('./storage.js').StorageLike | null} storage
 */
async function prefetchLessonDays(classes, read, storage) {
  const results = await Promise.allSettled(
    classes
      .filter(({ schedule }) => Array.isArray(schedule) && schedule.length > 0)
      .map(async ({ classId, dayIndex, schedule }) => [classId, { dayIndex, ...(await readLessons(schedule, read)) }])
  );
  const copies = [];
  for (const result of results) {
    if (result.status === 'fulfilled') copies.push(result.value);
    else console.error("Error prefetching today's Lessons:", result.reason);
  }
  lessonDayCopies(storage).replaceAll(Object.fromEntries(copies));
}

/**
 * Load and render the class list, escalating the UI if it's taking unusually
 * long (e.g. a device still negotiating Wi-Fi on wake) rather than leaving
 * the skeleton showing indefinitely with no feedback. Once the list is on
 * screen, prefetch today's Lessons into storage for the Lesson viewer.
 * @param {import('./database-rest.js').DatabaseRead} read
 * @param {Date} [today=new Date()]
 * @param {import('./storage.js').StorageLike | null} [storage] - where the
 *   prefetched copies go: this browser's localStorage unless given
 * @returns {Promise<{prefetched: Promise<void>}>} settles once the list (or
 *   the error state) is on screen; `prefetched` settles once the prefetch is
 *   done.
 */
export async function loadWithErrorHandling(read, today = new Date(), storage = browserLocalStorage()) {
  const container = document.getElementById("class-list");
  const loadingState = document.getElementById("loading-state");

  let classes;
  try {
    classes = await withConnectionTimeout(loadAndRenderClasses(container, read, today), {
      onSlow: () => showSlowConnectionMessage(loadingState),
      onTimeout: () => showErrorState({
        container: 'class-list',
        loadingState: 'loading-state',
        title: 'Unable to load lessons',
        message: 'This is taking longer than expected. Check your Wi-Fi connection and try again.',
        withPadding: true
      }),
    });
  } catch (error) {
    console.error("Error loading classes:", error);

    showErrorState({
      container: 'class-list',
      loadingState: 'loading-state',
      title: 'Unable to load lessons',
      withPadding: true
    });
    return { prefetched: Promise.resolve() };
  }
  return { prefetched: prefetchLessonDays(classes, read, storage) };
}

// Only run automatically when actually loaded on a page with a #class-list
// element (i.e. index.html) - importing this module elsewhere (tests) never
// triggers real database reads or DOM side effects on its own.
if (document.getElementById("class-list")) {
  renderDoNowsHeading(document.getElementById("do-nows-heading"));
  loadWithErrorHandling(restRead({ fetch, hostname: window.location.hostname }));
}

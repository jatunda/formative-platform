// The Lesson viewer reads over REST (docs/adr/0015): each load gets a fake
// read function over an in-memory database tree, and the real renderer and
// Question embed loader draw what the student sees.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { expectConsoleErrors } from '../helpers/quiet-console.js';
import { fakeRead, heldRead, pendingRead } from '../helpers/fake-read.js';
import { createFakeStorage } from '../helpers/fake-storage.js';
import { LANDING_MARKUP, QUESTION, WEDNESDAY_OF_WEEK_ONE, lesson } from '../helpers/student-page-fixtures.js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { resolve, dirname } from 'path';
import { initializePage, renderTodayDate } from '../../view.js';
import { loadWithErrorHandling } from '../../landing.js';
import { LESSON_DAYS_KEY } from '../../lesson-days.js';
import { CONTENT_NOT_FOUND, NO_CONTENT_FOR_TODAY, QUESTION_NOT_FOUND } from '../../constants.js';

// jsdom's URL isn't Node's, so derive the folder from the file path instead.
const webDir = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const VIEWER = `
  <div id="content">
    <div id="content-loading"><p class="loading-text">Loading lesson...</p></div>
  </div>`;

const content = () => document.getElementById('content');
const lessonTitles = () => [...content().querySelectorAll('.lesson-title')].map((el) => el.textContent);

/** Open the viewer at a URL query, e.g. "?class=csa&day=3". */
function openAt(query) {
  window.history.pushState(null, '', query);
}

describe('the Lesson viewer', () => {
  beforeEach(() => {
    document.body.innerHTML = VIEWER;
    localStorage.clear(); // each load starts with no stored copy unless a test stores one
  });

  describe('the header row', () => {
    const page = new DOMParser().parseFromString(
      readFileSync(resolve(webDir, 'view.html'), 'utf8'),
      'text/html',
    );

    it('holds the back link and a slot for the date on one row', () => {
      const row = page.querySelector('nav.do-now-header');
      expect(row?.querySelector('a[href="index.html"]')?.textContent).toBe('← Back to Class Selection');
      expect(row?.querySelector('time#today-date')).toBeTruthy();
    });
  });

  describe('renderTodayDate', () => {
    it("shows today's real calendar date, even on a weekend", () => {
      const slot = document.createElement('time');
      renderTodayDate(slot, new Date(2026, 10, 14, 8));
      expect(slot.textContent).toBe('November 14');
      expect(slot.getAttribute('datetime')).toBe('2026-11-14');
    });

    it('defaults to the current date', () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(2026, 10, 12, 9));
      try {
        const slot = document.createElement('time');
        renderTodayDate(slot);
        expect(slot.textContent).toBe('November 12');
      } finally {
        vi.useRealTimers();
      }
    });
  });

  it("shows the day's Lessons in Schedule order, replacing the loading state", async () => {
    openAt('?class=csa&day=3');
    const read = fakeRead({
      schedule: { csa: { 3: ['l2', 'l1'] } },
      content: { l1: lesson('Loops'), l2: lesson('Warm up') },
    });

    await initializePage(read);

    expect(lessonTitles()).toEqual(['Warm up', 'Loops']);
    expect(document.getElementById('content-loading')).toBeNull();
  });

  it("stores what a direct-link load read, as its Class's copy", async () => {
    openAt('?class=csa&day=3');
    const storage = createFakeStorage();

    await initializePage(fakeRead({ schedule: { csa: { 3: ['l1'] } }, content: { l1: lesson('Loops') } }), undefined, storage);

    expect(JSON.parse(storage.getItem(LESSON_DAYS_KEY))).toEqual({
      csa: { dayIndex: 3, lessonIds: ['l1'], lessons: { l1: lesson('Loops') } },
    });
  });

  it("stores what a direct-link load read even when its embedded Questions can't be read", async () => {
    const { error } = expectConsoleErrors();
    openAt('?class=csa&day=3');
    const storage = createFakeStorage();
    const withEmbed = lesson('Lists', 'Try [[q:adding-1]]');
    const { read, fail } = heldRead({ schedule: { csa: { 3: ['l1'] } }, content: { l1: withEmbed } }, ([path]) => path === 'questionSlugIndex');

    const loading = initializePage(read, undefined, storage);
    fail(new Error('network down'));
    await loading;

    expect(JSON.parse(storage.getItem(LESSON_DAYS_KEY))).toEqual({
      csa: { dayIndex: 3, lessonIds: ['l1'], lessons: { l1: withEmbed } },
    });
    expect(error).toHaveBeenCalled();
  });

  it('stores nothing for a link whose Day Index is not a whole number', async () => {
    openAt('?class=csa&day=abc');
    const storage = createFakeStorage();

    await initializePage(fakeRead({ schedule: { csa: { 3: ['l1'] } }, content: { l1: lesson('Loops') } }), undefined, storage);

    expect(content().textContent).toBe(NO_CONTENT_FOR_TODAY);
    expect(storage.getItem(LESSON_DAYS_KEY)).toBeNull();
  });

  it("replaces a stored copy of another day with the one it loaded for Today's Day Index", async () => {
    openAt('?class=csa');
    const storage = createFakeStorage({
      [LESSON_DAYS_KEY]: JSON.stringify({ csa: { dayIndex: 1, lessonIds: ['old'], lessons: { old: lesson('Old') } } }),
    });
    const read = fakeRead({
      classes: { csa: { name: 'CS A' } },
      schedule: { csa: { 2: ['l1'] } },
      content: { l1: lesson('Loops') },
    });

    await initializePage(read, WEDNESDAY_OF_WEEK_ONE, storage);

    expect(JSON.parse(storage.getItem(LESSON_DAYS_KEY))).toEqual({
      csa: { dayIndex: 2, lessonIds: ['l1'], lessons: { l1: lesson('Loops') } },
    });
  });

  it("replaces a stored copy of a later day with Today's Day Index (Date Offset moved, or a future-day link)", async () => {
    openAt('?class=csa');
    const storage = createFakeStorage({
      [LESSON_DAYS_KEY]: JSON.stringify({ csa: { dayIndex: 5, lessonIds: ['later'], lessons: { later: lesson('Later') } } }),
    });
    const read = fakeRead({
      classes: { csa: { name: 'CS A' } },
      schedule: { csa: { 2: ['l1'] } },
      content: { l1: lesson('Loops') },
    });

    await initializePage(read, WEDNESDAY_OF_WEEK_ONE, storage);

    expect(JSON.parse(storage.getItem(LESSON_DAYS_KEY))).toEqual({
      csa: { dayIndex: 2, lessonIds: ['l1'], lessons: { l1: lesson('Loops') } },
    });
  });

  it("replaces yesterday's stored copy with the day a landing link loaded", async () => {
    openAt('?class=csa&day=2');
    const storage = createFakeStorage({
      [LESSON_DAYS_KEY]: JSON.stringify({ csa: { dayIndex: 1, lessonIds: ['old'], lessons: { old: lesson('Old') } } }),
    });

    await initializePage(fakeRead({ schedule: { csa: { 2: ['l1'] } }, content: { l1: lesson('Loops') } }), undefined, storage);

    expect(JSON.parse(storage.getItem(LESSON_DAYS_KEY))).toEqual({
      csa: { dayIndex: 2, lessonIds: ['l1'], lessons: { l1: lesson('Loops') } },
    });
  });

  it.each(['5', '"xy"', 'true', 'null', '[1]'])('shows the Lesson, and stores its copy alone, over stored junk %s', async (junk) => {
    openAt('?class=csa&day=3');
    const storage = createFakeStorage({ [LESSON_DAYS_KEY]: junk });

    await initializePage(fakeRead({ schedule: { csa: { 3: ['l1'] } }, content: { l1: lesson('Loops') } }), undefined, storage);

    expect(lessonTitles()).toEqual(['Loops']);
    expect(JSON.parse(storage.getItem(LESSON_DAYS_KEY))).toEqual({
      csa: { dayIndex: 3, lessonIds: ['l1'], lessons: { l1: lesson('Loops') } },
    });
  });

  it('stores nothing for a link with no Class', async () => {
    openAt('?day=3');
    const storage = createFakeStorage();

    await initializePage(fakeRead({ schedule: { null: { 3: ['l1'] } }, content: { l1: lesson('Loops') } }), undefined, storage);

    expect(storage.getItem(LESSON_DAYS_KEY)).toBeNull();
  });

  it('loads normally where the browser gives no storage', async () => {
    openAt('?class=csa&day=3');

    await initializePage(fakeRead({ schedule: { csa: { 3: ['l1'] } }, content: { l1: lesson('Loops') } }), undefined, null);

    expect(lessonTitles()).toEqual(['Loops']);
  });

  it('skips a scheduled Lesson that no longer exists', async () => {
    openAt('?class=csa&day=3');

    await initializePage(fakeRead({ schedule: { csa: { 3: ['l1', 'gone'] } }, content: { l1: lesson('Loops') } }));

    expect(lessonTitles()).toEqual(['Loops']);
    expect(content().textContent).not.toContain(CONTENT_NOT_FOUND);
  });

  it('says there is nothing today for an empty day, or a day with no Schedule entry', async () => {
    openAt('?class=csa&day=3');
    await initializePage(fakeRead({ schedule: { csa: { 3: [] } } }));
    expect(content().textContent).toBe(NO_CONTENT_FOR_TODAY);

    document.body.innerHTML = VIEWER;
    await initializePage(fakeRead({}));
    expect(content().textContent).toBe(NO_CONTENT_FOR_TODAY);
  });

  it("shows Today's Day Index, from the Class's Date Offset, when the link has no Day Index", async () => {
    openAt('?class=csp');
    const read = fakeRead({
      classes: { csp: { name: 'CS Principles', dateOffset: 1 } },
      schedule: { csp: { 1: ['l1'], 2: ['l2'] } },
      content: { l1: lesson('Day 1'), l2: lesson('Day 2') },
    });

    await initializePage(read, WEDNESDAY_OF_WEEK_ONE);

    expect(lessonTitles()).toEqual(['Day 1']);
  });

  it('treats a Class with no Date Offset as offset 0', async () => {
    openAt('?class=csa');
    const read = fakeRead({
      classes: { csa: { name: 'CS A' } },
      schedule: { csa: { 1: ['l1'], 2: ['l2'] } },
      content: { l1: lesson('Day 1'), l2: lesson('Day 2') },
    });

    await initializePage(read, WEDNESDAY_OF_WEEK_ONE);

    expect(lessonTitles()).toEqual(['Day 2']);
  });

  it('mounts an embedded Question, and shows "not found" for a Question Link to no Question', async () => {
    openAt('?class=csa&day=3');
    const read = fakeRead({
      schedule: { csa: { 3: ['l1'] } },
      content: { l1: lesson('Warm up', 'Try [[q:adding-1]] then [[q:missing-1]]') },
      questionSlugIndex: { 'adding-1': 'q1' },
      questions: { q1: QUESTION },
    });

    await initializePage(read);

    expect(content().querySelector('.question-widget-stem')?.textContent).toContain('What is 2 + 2?');
    expect(content().querySelector('.question-embed-not-found')?.textContent).toBe(QUESTION_NOT_FOUND);
  });

  it('shows the error state when a read fails', async () => {
    expectConsoleErrors();
    openAt('?class=csa&day=3');
    const { read, fail } = pendingRead();
    const loading = initializePage(read);

    fail(new Error('network down'));
    await loading;

    expect(content().querySelector('h3').textContent).toBe('Unable to load lesson');
    expect(content().textContent).toContain('There was a problem connecting to the server.');
  });

  describe('on a slow connection', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      openAt('?class=csa&day=3');
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('says to check the Wi-Fi while it is still loading', () => {
      initializePage(pendingRead().read);

      vi.advanceTimersByTime(6000);

      expect(content().querySelector('.loading-text').textContent).toBe('Still connecting — check your Wi-Fi.');
    });

    it('gives up with an error state that says to check the Wi-Fi', () => {
      initializePage(pendingRead().read);

      vi.advanceTimersByTime(15000);

      expect(content().querySelector('h3').textContent).toBe('Unable to load lesson');
      expect(content().textContent).toMatch(/Check your Wi-Fi connection/);
    });
  });

  describe("with today's Lessons stored by the landing page", () => {
    const TODAY = {
      classes: {
        csa: { name: 'CS A', displayOrder: 1 },
        csp: { name: 'CS Principles', displayOrder: 2 },
      },
      schedule: { csa: { 2: ['l1', 'l2'] }, csp: { 2: ['l3'] } },
      content: { l1: lesson('Warm up'), l2: lesson('Loops'), l3: lesson('Lists') },
    };
    const stored = (storage) => JSON.parse(storage.getItem(LESSON_DAYS_KEY));
    /** The viewer's re-read of the day, held until the test releases it. */
    const heldReRead = (tree) => heldRead(tree, ([path]) => path === 'schedule' || path === 'content');

    let storage;
    beforeEach(async () => {
      storage = createFakeStorage();
      document.body.innerHTML = LANDING_MARKUP;
      const { prefetched } = await loadWithErrorHandling(fakeRead(TODAY), WEDNESDAY_OF_WEEK_ONE, storage);
      await prefetched;
      document.body.innerHTML = VIEWER;
    });

    it('shows the stored Lessons before its own re-read resolves', async () => {
      openAt('?class=csa&day=2');
      const { read, release } = heldReRead(TODAY);

      const loading = initializePage(read, WEDNESDAY_OF_WEEK_ONE, storage);
      await vi.waitFor(() => expect(lessonTitles()).toEqual(['Warm up', 'Loops']));
      expect(document.getElementById('content-loading')).toBeNull();

      release();
      await loading;
      expect(lessonTitles()).toEqual(['Warm up', 'Loops']);
    });

    it("redraws a changed Lesson, and updates only this Class's stored copy", async () => {
      openAt('?class=csa&day=2');
      const edited = { ...TODAY, content: { ...TODAY.content, l2: lesson('Loops, edited') } };

      await initializePage(fakeRead(edited), WEDNESDAY_OF_WEEK_ONE, storage);

      expect(lessonTitles()).toEqual(['Warm up', 'Loops, edited']);
      expect(stored(storage).csa).toEqual({
        dayIndex: 2,
        lessonIds: ['l1', 'l2'],
        lessons: { l1: lesson('Warm up'), l2: lesson('Loops, edited') },
      });
      expect(stored(storage).csp).toEqual({ dayIndex: 2, lessonIds: ['l3'], lessons: { l3: lesson('Lists') } });
    });

    it('redraws a changed Lesson list', async () => {
      openAt('?class=csa&day=2');
      const reordered = { ...TODAY, schedule: { ...TODAY.schedule, csa: { 2: ['l2', 'l1'] } } };

      await initializePage(fakeRead(reordered), WEDNESDAY_OF_WEEK_ONE, storage);

      expect(lessonTitles()).toEqual(['Loops', 'Warm up']);
      expect(stored(storage).csa.lessonIds).toEqual(['l2', 'l1']);
    });

    it('leaves the page untouched when nothing changed', async () => {
      openAt('?class=csa&day=2');
      const { read, release } = heldReRead(TODAY);

      const loading = initializePage(read, WEDNESDAY_OF_WEEK_ONE, storage);
      await vi.waitFor(() => expect(lessonTitles()).toEqual(['Warm up', 'Loops']));
      const drawn = content().querySelector('.lesson-title');
      release();
      await loading;

      expect(content().querySelector('.lesson-title')).toBe(drawn);
    });

    it("ignores the stored copy on a link to an older day, and keeps it in place of the older day's", async () => {
      openAt('?class=csa&day=1');
      const { read, release } = heldReRead({ ...TODAY, schedule: { csa: { 1: ['l3'] } } });

      const loading = initializePage(read, WEDNESDAY_OF_WEEK_ONE, storage);
      await vi.waitFor(() => expect(read).toHaveBeenCalled());
      expect(document.getElementById('content-loading')).not.toBeNull();
      expect(lessonTitles()).toEqual([]);
      release();
      await loading;

      expect(lessonTitles()).toEqual(['Lists']);
      expect(stored(storage).csa.dayIndex).toBe(2);
    });

    it('stays on the stored copy, with no slow-connection message, while a re-check is slow', async () => {
      openAt('?class=csa&day=2');
      vi.useFakeTimers();
      try {
        initializePage(pendingRead().read, WEDNESDAY_OF_WEEK_ONE, storage);
        await vi.advanceTimersByTimeAsync(15000);

        expect(lessonTitles()).toEqual(['Warm up', 'Loops']);
        expect(content().querySelector('h3')).toBeNull();
        expect(content().textContent).not.toContain('Still connecting');
      } finally {
        vi.useRealTimers();
      }
    });

    it('keeps the stored copy on screen when its re-check fails', async () => {
      const { error } = expectConsoleErrors();
      openAt('?class=csp&day=2');
      const { read, fail } = pendingRead();

      const loading = initializePage(read, WEDNESDAY_OF_WEEK_ONE, storage);
      fail(new Error('network down'));
      await loading;

      expect(lessonTitles()).toEqual(['Lists']);
      expect(content().querySelector('h3')).toBeNull();
      expect(error).toHaveBeenCalled();
    });

    it("keeps the stored copy on screen when its embedded Questions can't be read", async () => {
      expectConsoleErrors();
      const withEmbed = { ...TODAY, content: { ...TODAY.content, l3: lesson('Lists', 'Try [[q:adding-1]]') } };
      document.body.innerHTML = LANDING_MARKUP;
      await (await loadWithErrorHandling(fakeRead(withEmbed), WEDNESDAY_OF_WEEK_ONE, storage)).prefetched;
      document.body.innerHTML = VIEWER;
      openAt('?class=csp&day=2');
      const { read, fail } = pendingRead();

      const loading = initializePage(read, WEDNESDAY_OF_WEEK_ONE, storage);
      fail(new Error('network down'));
      await loading;

      expect(lessonTitles()).toEqual(['Lists']);
      expect(content().querySelector('h3')).toBeNull();
    });

    it("still redraws and stores a changed Lesson when the stored copy's embedded Questions can't be read", async () => {
      const { error } = expectConsoleErrors();
      const withEmbed = { ...TODAY, content: { ...TODAY.content, l3: lesson('Lists', 'Try [[q:adding-1]]') } };
      document.body.innerHTML = LANDING_MARKUP;
      await (await loadWithErrorHandling(fakeRead(withEmbed), WEDNESDAY_OF_WEEK_ONE, storage)).prefetched;
      document.body.innerHTML = VIEWER;
      openAt('?class=csp&day=2');
      const edited = { ...TODAY, content: { ...TODAY.content, l3: lesson('Lists, edited') } };
      const { read, fail } = heldRead(edited, ([path]) => path === 'questionSlugIndex');

      const loading = initializePage(read, WEDNESDAY_OF_WEEK_ONE, storage);
      fail(new Error('network down'));
      await loading;

      expect(lessonTitles()).toEqual(['Lists, edited']);
      expect(content().querySelector('h3')).toBeNull();
      expect(stored(storage).csp).toEqual({ dayIndex: 2, lessonIds: ['l3'], lessons: { l3: lesson('Lists, edited') } });
      expect(error).toHaveBeenCalled();
    });

    it("stores a changed Lesson even when the redrawn Lesson's embedded Questions can't be read either", async () => {
      const { error } = expectConsoleErrors();
      const withEmbed = { ...TODAY, content: { ...TODAY.content, l3: lesson('Lists', 'Try [[q:adding-1]]') } };
      document.body.innerHTML = LANDING_MARKUP;
      await (await loadWithErrorHandling(fakeRead(withEmbed), WEDNESDAY_OF_WEEK_ONE, storage)).prefetched;
      document.body.innerHTML = VIEWER;
      openAt('?class=csp&day=2');
      const editedLesson = lesson('Lists, edited', 'Try [[q:adding-1]]');
      const edited = { ...TODAY, content: { ...TODAY.content, l3: editedLesson } };
      const { read, fail } = heldRead(edited, ([path]) => path === 'questionSlugIndex');

      const loading = initializePage(read, WEDNESDAY_OF_WEEK_ONE, storage);
      fail(new Error('network down'));
      await loading;

      expect(lessonTitles()).toEqual(['Lists, edited']);
      expect(content().querySelector('h3')).toBeNull();
      expect(stored(storage).csp).toEqual({ dayIndex: 2, lessonIds: ['l3'], lessons: { l3: editedLesson } });
      expect(error).toHaveBeenCalled();
    });
  });
});

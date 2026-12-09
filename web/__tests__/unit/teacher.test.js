import { describe, it, expect, beforeEach, vi } from 'vitest';
import { expectConsoleErrors } from '../helpers/quiet-console.js';
import {
  debounce,
  isFirstVisitInAWhile,
  markVisit,
  getSavedScrollPosition,
  saveScrollPosition,
  loadClasses,
  applyDateOffset,
  showScheduleError,
  renderScheduleTable,
  createFinalRow,
  handleScrollPositioning,
  scrollToToday,
  loadFullSchedule,
  initializeDateOffsetControl,
  initializeTeacherApp,
} from '../../teacher.js';

// firebase-app.js and firebase-database.js both alias to this same mock
// module (see vitest.config.js) since teacher.js pulls in firebase-config.js,
// which imports from both.
const mockData = {};
vi.mock('https://www.gstatic.com/firebasejs/10.4.0/firebase-database.js', () => ({
  initializeApp: () => ({}),
  getDatabase: () => ({}),
  connectDatabaseEmulator: () => {},
  ref: (db, path) => ({ path }),
  get: async (ref) => {
    const value = mockData[ref.path];
    return { exists: () => value !== undefined, val: () => value };
  },
}));

vi.mock('../../date-utils.js', () => ({
  // constants.js re-exports this from date-utils.js, and teacher.js imports
  // it from constants.js - needs to be here for that chain to resolve.
  DEFAULT_CLASS_START_DATE: '2024-08-19',
  getDateForDayIndex: vi.fn(async (dayIndex, classId) => `date-for-${classId}-${dayIndex}`),
  getTodayDayIndex: vi.fn(async () => 10),
  getClassDateOffset: vi.fn(async () => 5),
  setClassDateOffset: vi.fn(async () => {}),
}));

vi.mock('../../notification-utils.js', () => ({
  showNotification: vi.fn(),
}));

vi.mock('../../lesson-search.js', () => ({
}));

const mockCreateDateOffsetControl = vi.fn((config) => {
  const el = document.createElement('div');
  el.__config = config;
  el.updateOffset = vi.fn(async () => {});
  return el;
});
vi.mock('../../ui-components.js', async (importOriginal) => ({
  ...(await importOriginal()),
  createDateOffsetControl: (config) => mockCreateDateOffsetControl(config),
}));

vi.mock('../../database-utils.js', () => ({
}));

vi.mock('../../error-ui-utils.js', () => ({
  showErrorState: vi.fn(),
}));

const mockGetLessonTitles = vi.fn(async () => []);
vi.mock('../../schedule-day-view.js', () => ({
  createDayRow: vi.fn(async (dayIndex) => {
    const tr = document.createElement('tr');
    tr.className = 'day-row';
    tr.dataset.dayIndex = dayIndex;
    return tr;
  }),
  createEndButtonsContainer: vi.fn(() => document.createElement('div')),
  createDateCell: vi.fn((dateLabel) => {
    const td = document.createElement('td');
    td.textContent = dateLabel;
    return td;
  }),
  makeInsertDayHandler: vi.fn(() => vi.fn()),
  makeDeleteDayHandler: vi.fn(() => vi.fn()),
  addInsertDayPlus: vi.fn(),
  getLessonTitles: (...args) => mockGetLessonTitles(...args),
}));

vi.mock('../../teacher-nav.js', async (importOriginal) => ({
  ...(await importOriginal()),
  renderTeacherNav: vi.fn(),
}));

function scheduleFixture() {
  document.body.innerHTML = `
    <select id="classSelect"><option value="csa">CSA</option></select>
    <table id="scheduleTable"><tbody></tbody></table>
    <div id="dateOffsetContainer"></div>
    <div id="schedulePane"></div>
    <div id="schedule-loading-state"></div>
  `;
}

describe('teacher', () => {
  beforeEach(() => {
    for (const key of Object.keys(mockData)) delete mockData[key];
    localStorage.clear();
    vi.clearAllMocks();
    mockGetLessonTitles.mockReset().mockResolvedValue([]);
  });

  describe('debounce', () => {
    it('calls the wrapped function once after the wait, given rapid calls', () => {
      vi.useFakeTimers();
      const fn = vi.fn();
      const debounced = debounce(fn, 500);

      debounced();
      debounced();
      debounced();
      expect(fn).not.toHaveBeenCalled();

      vi.advanceTimersByTime(500);
      expect(fn).toHaveBeenCalledTimes(1);
      vi.useRealTimers();
    });
  });

  describe('isFirstVisitInAWhile / markVisit', () => {
    it('is true with no recorded visit', () => {
      expect(isFirstVisitInAWhile()).toBe(true);
    });

    it('is false right after markVisit()', () => {
      markVisit();
      expect(isFirstVisitInAWhile()).toBe(false);
    });

    it('is true again after the visit timeout has passed', () => {
      const old = Date.now() - 11 * 60 * 1000; // 11 minutes ago
      localStorage.setItem('teacher-schedule-last-visit', old.toString());
      expect(isFirstVisitInAWhile()).toBe(true);
    });
  });

  describe('saveScrollPosition / getSavedScrollPosition', () => {
    it('round-trips a scroll position for the same Class', () => {
      document.body.innerHTML = '<div id="schedulePane"></div>';
      document.getElementById('schedulePane').scrollTop = 250;

      saveScrollPosition('csa');
      const saved = getSavedScrollPosition('csa');

      expect(saved.scrollTop).toBe(250);
      expect(saved.classId).toBe('csa');
    });

    it('returns null for a different Class than the one saved', () => {
      document.body.innerHTML = '<div id="schedulePane"></div>';
      saveScrollPosition('csa');
      expect(getSavedScrollPosition('csp')).toBeNull();
    });

    it('does nothing without a schedulePane element', () => {
      document.body.innerHTML = '';
      expect(() => saveScrollPosition('csa')).not.toThrow();
    });
  });

  describe('loadClasses', () => {
    it('populates the select, sorted by displayOrder', async () => {
      mockData['classes'] = {
        csp: { name: 'CS Principles', displayOrder: 2 },
        csa: { name: 'CS A', displayOrder: 1 },
      };
      const select = document.createElement('select');

      await loadClasses(select);

      expect([...select.options].map((o) => o.value)).toEqual(['csa', 'csp']);
      expect([...select.options].map((o) => o.textContent)).toEqual(['CS A', 'CS Principles']);
    });

    it('preselects the Class named in the URL, if present', async () => {
      mockData['classes'] = { csa: { name: 'CS A', displayOrder: 1 } };
      const originalLocation = window.location;
      Object.defineProperty(window, 'location', {
        value: { ...originalLocation, search: '?class=csa' },
        writable: true,
        configurable: true,
      });
      const select = document.createElement('select');

      await loadClasses(select);

      expect(select.value).toBe('csa');
      Object.defineProperty(window, 'location', { value: originalLocation, writable: true, configurable: true });
    });
  });

  describe('applyDateOffset', () => {
    it('persists the new offset and reloads the schedule', async () => {
      scheduleFixture();
      mockData['classes'] = { csa: { name: 'CS A', displayOrder: 1 } };
      mockData['schedule/csa'] = {};
      const { setClassDateOffset } = await import('../../date-utils.js');
      const { showNotification } = await import('../../notification-utils.js');

      await applyDateOffset(3, 'csa');

      expect(setClassDateOffset).toHaveBeenCalledWith('csa', 3);
      expect(showNotification).toHaveBeenCalledWith('Date offset updated successfully!', 'success');
    });

    it('shows an error notification and rethrows on failure', async () => {
      expectConsoleErrors();
      const { setClassDateOffset } = await import('../../date-utils.js');
      const { showNotification } = await import('../../notification-utils.js');
      setClassDateOffset.mockRejectedValueOnce(new Error('boom'));

      await expect(applyDateOffset(3, 'csa')).rejects.toThrow('boom');
      expect(showNotification).toHaveBeenCalledWith('Failed to update date offset', 'error');
    });
  });

  describe('showScheduleError', () => {
    it('shows the error state in the schedule loading container', async () => {
      const { showErrorState } = await import('../../error-ui-utils.js');
      showScheduleError();
      expect(showErrorState).toHaveBeenCalledWith({
        container: 'schedule-loading-state',
        title: 'Unable to load schedule',
      });
    });
  });

  describe('renderScheduleTable', () => {
    it('renders a day row for every index from 0 to the max, plus a final add-day row', async () => {
      scheduleFixture();
      await renderScheduleTable({ 0: ['hashA'], 2: ['hashB'] }, 'csa');

      const tbody = document.querySelector('#scheduleTable tbody');
      const dayRows = [...tbody.querySelectorAll('.day-row')].map((r) => r.dataset.dayIndex);
      expect(dayRows).toEqual(['0', '1', '2']);
      expect(tbody.children).toHaveLength(4); // 3 days + 1 final, no Insert Day rows
    });

    it('gives each day row the Insert Day handler, so each gets a "+" on the line above it', async () => {
      scheduleFixture();
      const { createDayRow, makeInsertDayHandler } = await import('../../schedule-day-view.js');

      await renderScheduleTable({ 0: [], 1: [] }, 'csa');

      const onInsertDay = makeInsertDayHandler.mock.results.at(-1).value;
      expect(createDayRow.mock.calls.map((c) => c[4].onInsertDay)).toEqual([onInsertDay, onInsertDay]);
    });

    it('tells each day row the last stored Day Index, so every day up to it gets a "+"', async () => {
      scheduleFixture();
      const { createDayRow } = await import('../../schedule-day-view.js');

      await renderScheduleTable({ 0: ['a'], 2: ['b'] }, 'csa');

      expect(createDayRow.mock.calls.map((c) => c[4].lastDayIndex)).toEqual([2, 2, 2]);
    });

    it('an empty Schedule has no last stored day, so its day 0 gets no "+"', async () => {
      scheduleFixture();
      const { createDayRow } = await import('../../schedule-day-view.js');

      await renderScheduleTable({}, 'csa');

      expect(createDayRow.mock.calls.at(-1)[4].lastDayIndex).toBe(-1);
    });

    it('puts no "+" below the last day: the add-day row adds a day after it (ticket 13)', async () => {
      scheduleFixture();
      const { addInsertDayPlus } = await import('../../schedule-day-view.js');

      await renderScheduleTable({ 0: ['a'], 1: ['b'] }, 'csa');

      expect(addInsertDayPlus).not.toHaveBeenCalled();
    });

    it("gives each day row that Day Index's date label", async () => {
      scheduleFixture();
      const { createDayRow } = await import('../../schedule-day-view.js');

      await renderScheduleTable({ 0: [], 1: [] }, 'csa');

      expect(createDayRow).toHaveBeenCalledWith(1, [], 10, 'date-for-csa-1', expect.anything());
    });

    it('preloads lesson titles for every Lesson across the whole Schedule', async () => {
      scheduleFixture();
      await renderScheduleTable({ 0: ['hashA'], 1: ['hashB', 'hashC'] }, 'csa');

      expect(mockGetLessonTitles).toHaveBeenCalledWith(['hashA', 'hashB', 'hashC']);
    });

    it('scopes the delete/insert handlers to the given Class and its max Day Index', async () => {
      scheduleFixture();
      const { makeDeleteDayHandler, makeInsertDayHandler } = await import('../../schedule-day-view.js');

      await renderScheduleTable({ 0: [], 4: [] }, 'csa');

      expect(makeDeleteDayHandler).toHaveBeenCalledWith('csa', loadFullSchedule);
      expect(makeInsertDayHandler).toHaveBeenCalledWith('csa', 4, loadFullSchedule);
    });

    it('handles an empty Schedule as a single day 0 plus the add-day row', async () => {
      scheduleFixture();
      await renderScheduleTable({}, 'csa');

      const tbody = document.querySelector('#scheduleTable tbody');
      expect([...tbody.querySelectorAll('.day-row')].map((r) => r.dataset.dayIndex)).toEqual(['0']);
    });
  });

  describe('createFinalRow', () => {
    it('renders the next Day Index, its date, and end-buttons', async () => {
      const ctx = { classId: 'csa', onReload: vi.fn() };
      const row = await createFinalRow(7, ctx);

      const cells = row.querySelectorAll('td');
      expect(cells[0].textContent).toBe('7');
      expect(cells[1].textContent).toBe('date-for-csa-7');
      expect(cells[2].className).toBe('lessons-cell');
    });
  });

  describe('handleScrollPositioning', () => {
    it("scrolls to today's row on a first visit in a while", async () => {
      vi.useFakeTimers();
      document.body.innerHTML = '<div id="schedulePane"></div><tr class="today-row"></tr>';

      await handleScrollPositioning('csa');
      vi.advanceTimersByTime(150);

      expect(localStorage.getItem('teacher-schedule-last-visit')).not.toBeNull();
      vi.useRealTimers();
    });

    it('restores the saved scroll position on a recent revisit instead', async () => {
      vi.useFakeTimers();
      document.body.innerHTML = '<div id="schedulePane"></div>';
      markVisit(); // not a first visit
      saveScrollPosition('csa');
      const schedulePane = document.getElementById('schedulePane');
      Object.defineProperty(schedulePane, 'scrollTop', { value: 0, writable: true });

      const savedData = getSavedScrollPosition('csa');
      savedData.scrollTop = 321;
      localStorage.setItem('teacher-schedule-scroll', JSON.stringify(savedData));

      await handleScrollPositioning('csa');
      vi.advanceTimersByTime(150);

      expect(schedulePane.scrollTop).toBe(321);
      vi.useRealTimers();
    });

    describe("arriving from Lesson Planning's Full schedule link", () => {
      const savedScrollAt = (scrollTop) => {
        markVisit(); // a recent visit, which would normally restore scroll
        localStorage.setItem('teacher-schedule-scroll', JSON.stringify({ classId: 'csa', scrollTop, timestamp: Date.now() }));
      };

      it("scrolls to today's row even though a saved scroll position exists", async () => {
        vi.useFakeTimers();
        history.replaceState({}, '', '/teacher.html?class=csa&scroll=today');
        document.body.innerHTML = '<div id="schedulePane"><table><tr class="today-row"></tr></table></div>';
        const schedulePane = document.getElementById('schedulePane');
        schedulePane.scrollTo = vi.fn();
        savedScrollAt(321);

        await handleScrollPositioning('csa');
        vi.advanceTimersByTime(150);

        expect(schedulePane.scrollTo).toHaveBeenCalled();
        expect(schedulePane.scrollTop).not.toBe(321);
        vi.useRealTimers();
      });

      it('drops the link\'s marker from the URL so later loads restore scroll as usual', async () => {
        vi.useFakeTimers();
        history.replaceState({}, '', '/teacher.html?class=csa&scroll=today');
        document.body.innerHTML = '<div id="schedulePane"><table><tr class="today-row"></tr></table></div>';
        const schedulePane = document.getElementById('schedulePane');
        schedulePane.scrollTo = vi.fn();
        savedScrollAt(321);

        await handleScrollPositioning('csa');
        vi.advanceTimersByTime(150);
        expect(window.location.search).toBe('?class=csa');

        schedulePane.scrollTo.mockClear();
        await handleScrollPositioning('csa');
        vi.advanceTimersByTime(150);

        expect(schedulePane.scrollTo).not.toHaveBeenCalled();
        expect(schedulePane.scrollTop).toBe(321);
        vi.useRealTimers();
      });
    });

    it('does nothing without a schedulePane element', async () => {
      document.body.innerHTML = '';
      await expect(handleScrollPositioning('csa')).resolves.toBeUndefined();
    });
  });

  describe('scrollToToday', () => {
    it('does nothing when there is no today-row', () => {
      document.body.innerHTML = '<div id="schedulePane"></div>';
      expect(() => scrollToToday()).not.toThrow();
    });

    it('calls scrollTo on the schedule pane when a today-row exists', () => {
      document.body.innerHTML = '<div id="schedulePane"><table><tr class="today-row"></tr></table></div>';
      const schedulePane = document.getElementById('schedulePane');
      schedulePane.scrollTo = vi.fn();

      scrollToToday();

      expect(schedulePane.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'smooth' }));
    });
  });

  describe('loadFullSchedule', () => {
    it('loads the offset and schedule for the selected Class and renders the table', async () => {
      scheduleFixture();
      mockData['schedule/csa'] = { 0: ['hashA'] };

      await loadFullSchedule();

      const tbody = document.querySelector('#scheduleTable tbody');
      expect(tbody.querySelectorAll('.day-row')).toHaveLength(1);
    });

    it('does nothing when no Class is selected', async () => {
      scheduleFixture();
      document.getElementById('classSelect').innerHTML = '<option value=""></option>';

      await expect(loadFullSchedule()).resolves.toBeUndefined();
      expect(document.querySelector('#scheduleTable tbody').innerHTML).toBe('');
    });

    it('shows the schedule error state if loading fails', async () => {
      expectConsoleErrors();
      scheduleFixture();
      const { getClassDateOffset } = await import('../../date-utils.js');
      const { showErrorState } = await import('../../error-ui-utils.js');
      getClassDateOffset.mockRejectedValueOnce(new Error('network down'));

      await loadFullSchedule();

      expect(showErrorState).toHaveBeenCalledWith(
        expect.objectContaining({ container: 'schedule-loading-state' })
      );
    });
  });

  describe('initializeDateOffsetControl', () => {
    it('wires onShift/computeTodayDayIndex/onGoToToday and mounts the control', () => {
      scheduleFixture();
      initializeDateOffsetControl();

      const config = mockCreateDateOffsetControl.mock.calls[0][0];
      expect(typeof config.onShift).toBe('function');
      expect(typeof config.computeTodayDayIndex).toBe('function');
      expect(typeof config.onGoToToday).toBe('function');
      expect(document.getElementById('dateOffsetContainer').children).toHaveLength(1);
    });
  });

  describe('Skip/Delay on the Full Schedule', () => {
    it("onShift moves the selected Class's Date Offset by the signed amount", async () => {
      scheduleFixture();
      mockData['schedule/csa'] = {};
      const { getClassDateOffset, setClassDateOffset } = await import('../../date-utils.js');
      let stored = 5;
      getClassDateOffset.mockImplementation(async () => stored);
      setClassDateOffset.mockImplementation(async (_classId, offset) => { stored = offset; });
      await loadFullSchedule();
      initializeDateOffsetControl();
      const config = mockCreateDateOffsetControl.mock.calls.at(-1)[0];

      await config.onShift(-2);
      expect(setClassDateOffset).toHaveBeenLastCalledWith('csa', 3);

      await config.onShift(4);
      expect(setClassDateOffset).toHaveBeenLastCalledWith('csa', 7);

      getClassDateOffset.mockImplementation(async () => 5);
      setClassDateOffset.mockImplementation(async () => {});
    });
  });

  describe('initializeTeacherApp', () => {
    it('loads classes, sets up the offset control, and loads the schedule', async () => {
      scheduleFixture();
      mockData['classes'] = { csa: { name: 'CS A', displayOrder: 1 } };
      mockData['schedule/csa'] = {};

      await initializeTeacherApp();

      expect(document.getElementById('classSelect').options.length).toBeGreaterThan(0);
      expect(document.getElementById('dateOffsetContainer').children).toHaveLength(1);
      expect(document.querySelector('#scheduleTable tbody').children.length).toBeGreaterThan(0);
    });

    it('shows the schedule error state if initialization fails', async () => {
      expectConsoleErrors();
      scheduleFixture();
      // No 'classes' data at all - snap.val() is null, Object.entries(null) throws
      const { showErrorState } = await import('../../error-ui-utils.js');

      await initializeTeacherApp();

      expect(showErrorState).toHaveBeenCalled();
    });
  });
});

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { expectConsoleErrors } from '../helpers/quiet-console.js';
import { fakeRead, pendingRead } from '../helpers/fake-read.js';
import { renderClassList, renderDoNowsHeading, loadWithErrorHandling } from '../../landing.js';

// Wednesday of the first week of the default Class start date (Monday
// 2024-08-19): Day Index 2 for a Class with no Date Offset.
const WEDNESDAY_OF_WEEK_ONE = new Date(2024, 7, 21, 9);

const LANDING_PAGE = `
  <div id="class-list">
    <div id="loading-state"><p class="loading-text">Loading Do Now...</p></div>
  </div>`;

const classList = () => document.getElementById('class-list');
const shown = () => [...classList().children]
  .filter((el) => el.id !== 'loading-state')
  .map((el) => (el.tagName === 'A' ? `${el.textContent} -> ${el.getAttribute('href')}` : el.textContent));

describe('landing', () => {
  describe('loadWithErrorHandling', () => {
    beforeEach(() => {
      document.body.innerHTML = LANDING_PAGE;
    });

    it("links each Class with Lessons today, at its own Day Index, in display order", async () => {
      const read = fakeRead({
        classes: {
          csp: { name: 'CS Principles', displayOrder: 2, dateOffset: 1 },
          csa: { name: 'CS A', displayOrder: 1 },
        },
        schedule: { csa: { 2: ['l1'] }, csp: { 1: ['l2', 'l3'] } },
      });

      await loadWithErrorHandling(read, WEDNESDAY_OF_WEEK_ONE);

      expect(shown()).toEqual([
        'CS A -> view.html?class=csa&day=2',
        'CS Principles -> view.html?class=csp&day=1',
      ]);
    });

    it('lists a Class with an empty Schedule today, or no Schedule entry at all, as "nothing today"', async () => {
      const read = fakeRead({
        classes: {
          cse: { name: 'CS E', displayOrder: 1 },
          csa: { name: 'CS A', displayOrder: 2 },
          csp: { name: 'CS Principles', displayOrder: 3 },
        },
        schedule: { cse: { 2: ['l1'] }, csa: { 2: [] } },
      });

      await loadWithErrorHandling(read, WEDNESDAY_OF_WEEK_ONE);

      expect(shown()).toEqual(['CS E -> view.html?class=cse&day=2', 'CS A - nothing today', 'CS Principles - nothing today']);
    });

    it('lists a Class with no display order before ordered ones', async () => {
      const read = fakeRead({
        classes: { ordered: { name: 'Ordered', displayOrder: 1 }, unordered: { name: 'Unordered' } },
      });

      await loadWithErrorHandling(read, WEDNESDAY_OF_WEEK_ONE);

      expect(shown()).toEqual(['Unordered - nothing today', 'Ordered - nothing today']);
    });

    it('replaces the loading state with the Classes once they are read', async () => {
      await loadWithErrorHandling(fakeRead({ classes: { csa: { name: 'CS A' } } }), WEDNESDAY_OF_WEEK_ONE);

      expect(document.getElementById('loading-state')).toBeNull();
    });

    it('lists nothing when there are no Classes', async () => {
      await loadWithErrorHandling(fakeRead({}), WEDNESDAY_OF_WEEK_ONE);

      expect(shown()).toEqual([]);
    });

    it('shows the generic error state if a read fails', async () => {
      expectConsoleErrors();
      const { read, fail } = pendingRead();
      const loading = loadWithErrorHandling(read, WEDNESDAY_OF_WEEK_ONE);

      fail(new Error('network down'));
      await loading;

      expect(classList().querySelector('h3').textContent).toBe('Unable to load lessons');
      expect(classList().textContent).toContain('There was a problem connecting to the server.');
    });

    describe('on a slow connection', () => {
      beforeEach(() => {
        vi.useFakeTimers();
      });

      afterEach(() => {
        vi.useRealTimers();
      });

      it('says to check the Wi-Fi while it is still loading', () => {
        loadWithErrorHandling(pendingRead().read, WEDNESDAY_OF_WEEK_ONE);

        vi.advanceTimersByTime(6000);

        expect(document.querySelector('#loading-state .loading-text').textContent).toBe('Still connecting — check your Wi-Fi.');
      });

      it('gives up with an error state that says to check the Wi-Fi', () => {
        loadWithErrorHandling(pendingRead().read, WEDNESDAY_OF_WEEK_ONE);

        vi.advanceTimersByTime(15000);

        expect(classList().querySelector('h3').textContent).toBe('Unable to load lessons');
        expect(classList().textContent).toMatch(/Check your Wi-Fi connection/);
      });
    });
  });

  describe('renderClassList', () => {
    it('replaces previous content on re-render rather than appending', () => {
      const container = document.createElement('div');
      renderClassList(container, [{ classId: 'csa', name: 'CS A', dayIndex: 5, schedule: ['hashA'] }]);
      renderClassList(container, [{ classId: 'csp', name: 'CS Principles', dayIndex: 3, schedule: [] }]);

      expect(container.children).toHaveLength(1);
    });
  });

  describe('renderDoNowsHeading', () => {
    it("names the listed school day's date, Friday's on a weekend", () => {
      const heading = document.createElement('h1');
      renderDoNowsHeading(heading, new Date(2026, 10, 14)); // Saturday
      expect(heading.textContent).toBe('Do Now - November 13');
    });

    it('defaults to the current date', () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(2026, 10, 11, 9));
      try {
        const heading = document.createElement('h1');
        renderDoNowsHeading(heading);
        expect(heading.textContent).toBe('Do Now - November 11');
      } finally {
        vi.useRealTimers();
      }
    });
  });
});

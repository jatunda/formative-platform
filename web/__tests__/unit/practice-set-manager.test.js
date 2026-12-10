import { describe, it, expect, beforeEach, vi } from 'vitest';
import { main } from '../../practice-set-manager.js';

vi.mock('../../firebase-config.js', () => ({ db: {} }));
vi.mock('../../teacher-nav.js', () => ({ renderTeacherNav: vi.fn() }));

const mockCreateNewPracticeSet = vi.fn(async () => 'new-practice-set-id');
const mockGetAllPracticeSets = vi.fn(async () => null);
const mockGetAllPracticeSetSlugs = vi.fn(async () => ({}));
vi.mock('../../practice-set-database-utils.js', () => ({
  createNewPracticeSet: (...args) => mockCreateNewPracticeSet(...args),
  getAllPracticeSets: (...args) => mockGetAllPracticeSets(...args),
  getAllPracticeSetSlugs: (...args) => mockGetAllPracticeSetSlugs(...args),
}));

const mockGetClasses = vi.fn(async () => ({}));
vi.mock('../../database-utils.js', () => ({
  getClasses: (...args) => mockGetClasses(...args),
}));

const mockGetAllQuestions = vi.fn(async () => null);
vi.mock('../../question-database-utils.js', () => ({
  getAllQuestions: (...args) => mockGetAllQuestions(...args),
}));

function bodyRows() {
  return [...document.querySelectorAll('#practiceSetList tbody tr')];
}

function rowTitles() {
  return bodyRows().map((tr) => tr.cells[0].textContent);
}

/** @param {number} column */
function columnCells(column) {
  return bodyRows().map((tr) => tr.cells[column].textContent);
}

function headers() {
  return [...document.querySelectorAll('#practiceSetList thead th')];
}

/** Each header's label as shown (arrow included) and its aria-sort. */
function headerState() {
  return headers().map((th) => [th.textContent, th.getAttribute('aria-sort')]);
}

/** @param {string} label */
function clickHeader(label) {
  const th = headers().find((h) => h.textContent.replace(/[▲▼]/, '').trim() === label);
  th.querySelector('button').click();
}

/** @param {string} id @param {string} label */
function choose(id, label) {
  const select = /** @type {HTMLSelectElement} */ (document.getElementById(id));
  select.value = [...select.options].find((o) => o.textContent === label).value;
  select.dispatchEvent(new Event('change'));
}

/** @param {string} value */
function chooseClass(value) {
  const select = /** @type {HTMLSelectElement} */ (document.getElementById('classFilter'));
  select.value = value;
  select.dispatchEvent(new Event('change'));
}

function renderPage() {
  document.body.innerHTML = `
      <select id="classFilter"><option value="">All classes</option></select>
      <div id="practiceSetList"></div><button id="newPracticeSetBtn"></button>`;
}

describe('practice-set-manager', () => {
  beforeEach(() => {
    renderPage();
    localStorage.clear();
    mockGetClasses.mockReset().mockResolvedValue({ c2: { name: 'AP CSP' }, c1: { name: 'AP CSA' } });
    mockGetAllQuestions.mockReset().mockResolvedValue({ qa: { classId: 'c1' }, qp: { classId: 'c2' } });
    mockCreateNewPracticeSet.mockClear();
    mockGetAllPracticeSets.mockReset().mockResolvedValue(null);
    mockGetAllPracticeSetSlugs.mockReset().mockResolvedValue({});

    Object.defineProperty(window, 'location', {
      value: { href: '' },
      writable: true,
      configurable: true,
    });
  });

  describe('main', () => {
    it('shows a message when there are no practice sets', async () => {
      await main();
      expect(document.getElementById('practiceSetList').textContent).toContain('No practice sets yet');
    });

    it('lists each practice set with its title, question count, and assigned slugs', async () => {
      mockGetAllPracticeSets.mockResolvedValue({
        abc: { title: 'Unit 3 Review', questionIds: ['q1', 'q2'] },
        def: { title: 'Daily Practice', questionIds: ['q1'] },
      });
      mockGetAllPracticeSetSlugs.mockResolvedValue({ 'unit-3-review': 'abc' });

      await main();

      const list = document.getElementById('practiceSetList');
      expect(list.textContent).toContain('Unit 3 Review');
      expect(list.textContent).toContain('Daily Practice');
      expect(list.querySelectorAll('a[href="/practice/unit-3-review"]')).toHaveLength(1);
    });

    it('draws the URLs cell as new-tab links separated by commas, or a muted placeholder', async () => {
      mockGetAllPracticeSets.mockResolvedValue({ abc: { title: 'A', questionIds: [] }, def: { title: 'B', questionIds: [] } });
      mockGetAllPracticeSetSlugs.mockResolvedValue({ 'unit-3': 'abc', 'unit-3-b': 'abc' });

      await main();


      const cells = bodyRows().map((tr) => tr.cells[3].innerHTML);
      expect(cells).toEqual([
        '<a href="/practice/unit-3" target="_blank" rel="noopener">/practice/unit-3</a>, '
          + '<a href="/practice/unit-3-b" target="_blank" rel="noopener">/practice/unit-3-b</a>',
        '<span class="slug-empty">No URL assigned</span>',
      ]);
    });

    it('shows a placeholder for a practice set with no assigned slug', async () => {
      mockGetAllPracticeSets.mockResolvedValue({ abc: { title: 'Draft', questionIds: [] } });

      await main();

      expect(document.getElementById('practiceSetList').textContent).toContain('No URL assigned');
    });

    it('falls back to the untitled label for a practice set with no title', async () => {
      mockGetAllPracticeSets.mockResolvedValue({ abc: { questionIds: [] } });

      await main();

      expect(document.getElementById('practiceSetList').textContent).toContain('(untitled)');
    });

    it("shows each set's Classes A-Z in a Class column, empty when it has none", async () => {
      mockGetAllPracticeSets.mockResolvedValue({
        abc: { title: 'Mixed', questionIds: ['qp', 'qa'] },
        def: { title: 'Empty', questionIds: [] },
      });

      await main();

      expect(rowTitles()).toEqual(['Empty', 'Mixed']);
      expect(columnCells(1)).toEqual(['', 'AP CSA, AP CSP']);
    });

    it('offers All classes, each Class A-Z, then No class in the Class filter', async () => {
      await main();
      const options = [...document.getElementById('classFilter').options].map((o) => o.textContent);
      expect(options).toEqual(['All classes', 'AP CSA', 'AP CSP', 'No class']);
    });

    it('narrows the list to the chosen Class, or to sets with no Class', async () => {
      mockGetAllPracticeSets.mockResolvedValue({
        abc: { title: 'CSA set', questionIds: ['qa'] },
        def: { title: 'CSP set', questionIds: ['qp'] },
        ghi: { title: 'Empty set', questionIds: [] },
      });
      await main();

      chooseClass('c2');
      await vi.waitFor(() => expect(rowTitles()).toEqual(['CSP set']));

      const noClass = [...document.getElementById('classFilter').options].find((o) => o.textContent === 'No class');
      chooseClass(noClass.value);
      await vi.waitFor(() => expect(rowTitles()).toEqual(['Empty set']));

      chooseClass('');
      await vi.waitFor(() => expect(rowTitles()).toEqual(['CSA set', 'CSP set', 'Empty set']));
    });

    it('says so when the chosen Class matches no set', async () => {
      mockGetAllPracticeSets.mockResolvedValue({ abc: { title: 'CSA set', questionIds: ['qa'] } });
      await main();

      chooseClass('c2');

      await vi.waitFor(() =>
        expect(document.getElementById('practiceSetList').textContent).toContain('No practice sets match this filter'));
      expect(document.querySelector('#practiceSetList table')).toBeNull();
    });

    it('shows just the question count, 0 for an empty set', async () => {
      mockGetAllPracticeSets.mockResolvedValue({
        abc: { title: 'A', questionIds: ['qa', 'qp'] },
        def: { title: 'B', questionIds: ['qa'] },
        ghi: { title: 'C', questionIds: [] },
      });
      await main();
      expect(columnCells(2)).toEqual(['2', '1', '0']);
    });

    it('heads the table Title, Classes, Questions, URLs, each a button, opening on Title ascending', async () => {
      mockGetAllPracticeSets.mockResolvedValue({ abc: { title: 'A', questionIds: [] } });
      await main();
      expect(headerState()).toEqual([
        ['Title ▲', 'ascending'], ['Classes', null], ['Questions', null], ['URLs', null],
      ]);
      expect(headers().every((th) => th.querySelector('button'))).toBe(true);
    });

    describe('with sets in several Classes', () => {
      beforeEach(() => {
        mockGetAllPracticeSets.mockResolvedValue({
          abc: { title: 'Mixed', questionIds: ['qp', 'qa'] },
          def: { title: 'Alpha', questionIds: ['qp'] },
          ghi: { title: 'Bare', questionIds: [] },
          jkl: { title: 'Csa', questionIds: ['qa', 'qa', 'qa'] },
        });
        mockGetAllPracticeSetSlugs.mockResolvedValue({ alpha: 'def', 'z-csa': 'jkl' });
      });

      it('clicking a header sorts by it ascending; clicking it again flips the direction', async () => {
        await main();

        clickHeader('Classes');
        expect(rowTitles()).toEqual(['Csa', 'Mixed', 'Alpha', 'Bare']);
        expect(headerState()).toEqual([
          ['Title', null], ['Classes ▲', 'ascending'], ['Questions', null], ['URLs', null],
        ]);

        clickHeader('Classes');
        expect(rowTitles()).toEqual(['Bare', 'Alpha', 'Mixed', 'Csa']);
        expect(headerState()[1]).toEqual(['Classes ▼', 'descending']);

        clickHeader('Questions');
        expect(rowTitles()).toEqual(['Bare', 'Alpha', 'Mixed', 'Csa']);
        expect(headerState()[2]).toEqual(['Questions ▲', 'ascending']);

        clickHeader('URLs');
        expect(rowTitles()).toEqual(['Bare', 'Mixed', 'Alpha', 'Csa']);

        clickHeader('Title');
        clickHeader('Title');
        expect(rowTitles()).toEqual(['Mixed', 'Csa', 'Bare', 'Alpha']);
        expect(headerState()[0]).toEqual(['Title ▼', 'descending']);

        clickHeader('Title');
        expect(rowTitles()).toEqual(['Alpha', 'Bare', 'Csa', 'Mixed']);
        expect(headerState()[0]).toEqual(['Title ▲', 'ascending']);
      });

      it('keeps keyboard focus on the clicked header after the table is redrawn', async () => {
        await main();

        clickHeader('Questions');
        expect(document.activeElement?.closest('th')?.textContent).toBe('Questions ▲');

        clickHeader('Questions');
        expect(document.activeElement?.closest('th')?.textContent).toBe('Questions ▼');
      });

      it('lists each set once under the Classes sort, whatever the Class filter', async () => {
        await main();
        clickHeader('Classes');
        chooseClass('c1');
        expect(rowTitles()).toEqual(['Csa', 'Mixed']);
        chooseClass('(none)');
        expect(rowTitles()).toEqual(['Bare']);
      });

      it('reopens with the filter, column and direction last chosen in this browser', async () => {
        await main();
        choose('classFilter', 'AP CSA');
        clickHeader('Questions');
        clickHeader('Questions');

        renderPage();
        await main();

        expect(document.getElementById('classFilter').selectedOptions[0].textContent).toBe('AP CSA');
        expect(headerState()[2]).toEqual(['Questions ▼', 'descending']);
        expect(rowTitles()).toEqual(['Csa', 'Mixed']);
      });

      it('reopens with the Class filter last chosen, even with the sort left alone', async () => {
        await main();
        choose('classFilter', 'AP CSP');

        renderPage();
        await main();

        expect(document.getElementById('classFilter').selectedOptions[0].textContent).toBe('AP CSP');
        expect(rowTitles()).toEqual(['Alpha', 'Mixed']);
      });

      it('reopens at All classes, keeping the sort, when the remembered Class was deleted', async () => {
        await main();
        choose('classFilter', 'AP CSP');
        clickHeader('URLs');
        mockGetClasses.mockResolvedValue({ c1: { name: 'AP CSA' } });

        renderPage();
        await main();

        expect(document.getElementById('classFilter').value).toBe('');
        expect(headerState()[3]).toEqual(['URLs ▲', 'ascending']);
      });

      it('still loads, filters and sorts when the browser blocks storage', async () => {
        const blocked = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
          throw new DOMException('blocked', 'SecurityError');
        });
        try {
          await main();
          expect(rowTitles()).toEqual(['Alpha', 'Bare', 'Csa', 'Mixed']);
          choose('classFilter', 'AP CSP');
          clickHeader('URLs');
          expect(rowTitles()).toEqual(['Mixed', 'Alpha']);
        } finally {
          blocked.mockRestore();
        }
      });
    });

    it('creates a new practice set and navigates to its editor when New Practice Set is clicked', async () => {
      await main();

      document.getElementById('newPracticeSetBtn').onclick();
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(mockCreateNewPracticeSet).toHaveBeenCalled();
      expect(window.location.href).toContain('practice-set-editor.html?practiceSet=new-practice-set-id');
    });
  });
});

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

function rowTitles() {
  return [...document.querySelectorAll('#practiceSetList tr')].map((tr) => tr.cells[0].textContent);
}

/** @param {string} value */
function chooseClass(value) {
  const select = /** @type {HTMLSelectElement} */ (document.getElementById('classFilter'));
  select.value = value;
  select.dispatchEvent(new Event('change'));
}

describe('practice-set-manager', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <select id="classFilter"><option value="">All classes</option></select>
      <div id="practiceSetList"></div><button id="newPracticeSetBtn"></button>`;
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
      expect(list.textContent).toContain('2 questions');
      expect(list.textContent).toContain('Daily Practice');
      expect(list.textContent).toContain('1 question');
      expect(list.querySelectorAll('a[href="/practice/unit-3-review"]')).toHaveLength(1);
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

      const cells = [...document.querySelectorAll('#practiceSetList tr')].map((tr) => tr.cells[1].textContent);
      expect(rowTitles()).toEqual(['Empty', 'Mixed']);
      expect(cells).toEqual(['', 'AP CSA, AP CSP']);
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

    it('creates a new practice set and navigates to its editor when New Practice Set is clicked', async () => {
      await main();

      document.getElementById('newPracticeSetBtn').onclick();
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(mockCreateNewPracticeSet).toHaveBeenCalled();
      expect(window.location.href).toContain('practice-set-editor.html?practiceSet=new-practice-set-id');
    });
  });
});

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { main } from '../../question-bank-manager.js';

vi.mock('../../firebase-config.js', () => ({ db: {} }));
vi.mock('../../teacher-nav.js', () => ({ renderTeacherNav: vi.fn() }));

const mockGetClasses = vi.fn(async () => ({}));
vi.mock('../../database-utils.js', () => ({
  getClasses: (...args) => mockGetClasses(...args),
}));

const mockCreateNewQuestion = vi.fn(async () => 'new-question-id');
const mockGetAllQuestions = vi.fn(async () => null);
const mockGetAllQuestionSlugs = vi.fn(async () => ({}));
vi.mock('../../question-database-utils.js', () => ({
  createNewQuestion: (...args) => mockCreateNewQuestion(...args),
  getAllQuestions: (...args) => mockGetAllQuestions(...args),
  getAllQuestionSlugs: (...args) => mockGetAllQuestionSlugs(...args),
}));

function renderDom() {
  document.body.innerHTML = `
    <button id="newQuestionBtn"></button>
    <select id="classFilter"><option value="">All classes</option></select>
    <input id="topicFilter" />
    <div id="questionList"></div>
  `;
}

function bodyRows() {
  return [...document.querySelectorAll('#questionList tbody tr')];
}

function rowLabels() {
  return bodyRows().map((tr) => tr.cells[0].textContent);
}

/** @param {number} column */
function columnCells(column) {
  return bodyRows().map((tr) => tr.cells[column].textContent);
}

function headers() {
  return [...document.querySelectorAll('#questionList thead th')];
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

/** @param {string} label */
function chooseClass(label) {
  const select = /** @type {HTMLSelectElement} */ (document.getElementById('classFilter'));
  select.value = [...select.options].find((o) => o.textContent === label).value;
  select.dispatchEvent(new Event('change'));
}

/** @param {string} text */
function typeTopic(text) {
  const input = /** @type {HTMLInputElement} */ (document.getElementById('topicFilter'));
  input.value = text;
  input.dispatchEvent(new Event('input'));
}

/** @param {string} text */
const stem = (text) => [{ type: 'text', value: text }];

describe('question-bank-manager', () => {
  beforeEach(() => {
    renderDom();
    localStorage.clear();
    mockGetClasses.mockReset().mockResolvedValue({ c1: { name: 'AP CS A' }, c2: { name: 'AP CS P' } });
    mockCreateNewQuestion.mockClear();
    mockGetAllQuestions.mockReset().mockResolvedValue(null);
    mockGetAllQuestionSlugs.mockReset().mockResolvedValue({});

    Object.defineProperty(window, 'location', {
      value: { href: '' },
      writable: true,
      configurable: true,
    });
  });

  describe('main', () => {
    it('shows a message when there are no questions', async () => {
      await main();
      expect(document.getElementById('questionList').textContent).toContain('No questions match');
    });

    it('offers All classes, each Class A-Z, then No class in the Class filter', async () => {
      await main();
      const options = [...document.getElementById('classFilter').options].map((o) => o.textContent);
      expect(options).toEqual(['All classes', 'AP CS A', 'AP CS P', 'No class']);
    });

    it('lists each question with a derived label, class name, topic, and assigned Question Links', async () => {
      mockGetAllQuestions.mockResolvedValue({
        abc: { stem: [{ type: 'text', value: 'What is 2 + 2?' }], classId: 'c1', topic: 'arithmetic' },
      });
      mockGetAllQuestionSlugs.mockResolvedValue({ 'arithmetic-1': 'abc' });

      await main();

      const list = document.getElementById('questionList');
      expect(list.textContent).toContain('What is 2 + 2?');
      expect(list.textContent).toContain('AP CS A');
      expect(list.textContent).toContain('arithmetic');
      expect(list.querySelector('code').textContent).toBe('[[q:arithmetic-1]]');
    });

    it('draws the Question Links cell as [[q:slug]] code separated by commas, or a muted placeholder', async () => {
      mockGetAllQuestions.mockResolvedValue({ a: { stem: [], topic: 't' }, b: { stem: [], topic: 't' } });
      mockGetAllQuestionSlugs.mockResolvedValue({ 'loop-1': 'a', 'loop-2': 'a' });

      await main();

      const cells = bodyRows().map((tr) => tr.cells[3].innerHTML);
      expect(cells).toEqual([
        '<code>[[q:loop-1]]</code>, <code>[[q:loop-2]]</code>',
        '<span class="slug-empty">No Question Link assigned</span>',
      ]);
    });

    it('falls back to a placeholder label, leaving the Class and Topic cells blank', async () => {
      mockGetAllQuestions.mockResolvedValue({
        abc: { stem: [], classId: null, topic: '' },
        def: { stem: stem('Deleted class'), classId: 'gone', topic: 'Loops' },
      });

      await main();

      expect(rowLabels()).toEqual(['(empty question)', 'Deleted class']);
      expect(columnCells(1)).toEqual(['', '']);
      expect(columnCells(2)).toEqual(['', 'Loops']);
    });

    it('heads the table Question, Class, Topic, Question Links, each a button, opening on Class ascending', async () => {
      mockGetAllQuestions.mockResolvedValue({ abc: { stem: stem('Q'), classId: 'c1' } });
      await main();
      expect(headerState()).toEqual([
        ['Question', null], ['Class ▲', 'ascending'], ['Topic', null], ['Question Links', null],
      ]);
      expect(headers().every((th) => th.querySelector('button'))).toBe(true);
    });

    describe('with Questions in several Classes', () => {
      beforeEach(() => {
        mockGetAllQuestions.mockResolvedValue({
          a: { stem: stem('Zeta'), classId: 'c1', topic: 'Loops' },
          b: { stem: stem('Untagged'), classId: null, topic: 'arrays' },
          c: { stem: stem('Gone'), classId: 'deleted' },
          d: { stem: stem('Alpha'), classId: 'c2', topic: ' loops' },
          e: { stem: stem('Beta'), classId: 'c1', topic: 'Strings' },
        });
        mockGetAllQuestionSlugs.mockResolvedValue({ 'z-zeta': 'a', 'b-beta': 'e' });
      });

      it('opens by Class, no Class last; clicking a header sorts by it, again flips it', async () => {
        await main();
        expect(rowLabels()).toEqual(['Beta', 'Zeta', 'Alpha', 'Gone', 'Untagged']);

        clickHeader('Class');
        expect(rowLabels()).toEqual(['Gone', 'Untagged', 'Alpha', 'Beta', 'Zeta']);
        expect(headerState()[1]).toEqual(['Class ▼', 'descending']);

        clickHeader('Topic');
        expect(rowLabels()).toEqual(['Untagged', 'Alpha', 'Zeta', 'Beta', 'Gone']);
        expect(headerState()).toEqual([
          ['Question', null], ['Class', null], ['Topic ▲', 'ascending'], ['Question Links', null],
        ]);

        clickHeader('Question Links');
        expect(rowLabels()).toEqual(['Alpha', 'Gone', 'Untagged', 'Beta', 'Zeta']);
        expect(headerState()[3]).toEqual(['Question Links ▲', 'ascending']);

        clickHeader('Question');
        expect(rowLabels()).toEqual(['Alpha', 'Beta', 'Gone', 'Untagged', 'Zeta']);
        clickHeader('Question');
        expect(rowLabels()).toEqual(['Zeta', 'Untagged', 'Gone', 'Beta', 'Alpha']);
        expect(headerState()[0]).toEqual(['Question ▼', 'descending']);
      });

      it('No class shows untagged Questions and those tagged with a deleted Class', async () => {
        await main();
        chooseClass('No class');
        expect(rowLabels()).toEqual(['Gone', 'Untagged']);
        chooseClass('AP CS P');
        expect(rowLabels()).toEqual(['Alpha']);
        chooseClass('All classes');
        expect(rowLabels()).toEqual(['Beta', 'Zeta', 'Alpha', 'Gone', 'Untagged']);
      });

      it('says so when the filters match nothing', async () => {
        await main();
        chooseClass('AP CS P');
        typeTopic('strings');
        expect(document.getElementById('questionList').textContent).toContain('No questions match these filters');
        expect(document.querySelector('#questionList table')).toBeNull();
      });

      it('re-sorts and re-filters without reading the database again', async () => {
        await main();
        clickHeader('Topic');
        chooseClass('AP CS A');
        typeTopic('loop');
        expect(rowLabels()).toEqual(['Zeta']);
        expect(mockGetAllQuestions).toHaveBeenCalledTimes(1);
        expect(mockGetAllQuestionSlugs).toHaveBeenCalledTimes(1);
        expect(mockGetClasses).toHaveBeenCalledTimes(1);
      });

      it('reopens with the Class filter, column and direction last chosen in this browser', async () => {
        await main();
        chooseClass('AP CS A');
        clickHeader('Question Links');
        clickHeader('Question Links');

        renderDom();
        await main();

        expect(document.getElementById('classFilter').selectedOptions[0].textContent).toBe('AP CS A');
        expect(headerState()[3]).toEqual(['Question Links ▼', 'descending']);
        expect(rowLabels()).toEqual(['Zeta', 'Beta']);
      });

      it('reopens with No class when that was last chosen, even with the sort left alone', async () => {
        await main();
        chooseClass('No class');

        renderDom();
        await main();

        expect(document.getElementById('classFilter').selectedOptions[0].textContent).toBe('No class');
        expect(headerState()[1]).toEqual(['Class ▲', 'ascending']);
        expect(rowLabels()).toEqual(['Gone', 'Untagged']);
      });

      it('reopens at All classes, keeping the sort, when the remembered Class was deleted', async () => {
        await main();
        chooseClass('AP CS P');
        clickHeader('Topic');
        mockGetClasses.mockResolvedValue({ c1: { name: 'AP CS A' } });

        renderDom();
        await main();

        expect(document.getElementById('classFilter').value).toBe('');
        expect(headerState()[2]).toEqual(['Topic ▲', 'ascending']);
        expect(rowLabels()).toEqual(['Untagged', 'Alpha', 'Zeta', 'Beta', 'Gone']);
      });

      it('still loads, filters and sorts when the browser blocks storage', async () => {
        const blocked = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
          throw new DOMException('blocked', 'SecurityError');
        });
        try {
          await main();
          expect(rowLabels()).toEqual(['Beta', 'Zeta', 'Alpha', 'Gone', 'Untagged']);
          chooseClass('AP CS A');
          clickHeader('Question');
          clickHeader('Question');
          expect(rowLabels()).toEqual(['Zeta', 'Beta']);
        } finally {
          blocked.mockRestore();
        }
      });
    });

    it('filters by selected class', async () => {
      mockGetAllQuestions.mockResolvedValue({
        a: { stem: [{ type: 'text', value: 'Class A question' }], classId: 'c1', topic: 't' },
        b: { stem: [{ type: 'text', value: 'Class P question' }], classId: 'c2', topic: 't' },
      });

      await main();
      document.getElementById('classFilter').value = 'c1';
      document.getElementById('classFilter').onchange();
      await new Promise((resolve) => setTimeout(resolve, 0));

      const list = document.getElementById('questionList');
      expect(list.textContent).toContain('Class A question');
      expect(list.textContent).not.toContain('Class P question');
    });

    it('filters by topic substring, case-insensitively', async () => {
      mockGetAllQuestions.mockResolvedValue({
        a: { stem: [{ type: 'text', value: 'Loops question' }], classId: 'c1', topic: 'Loops' },
        b: { stem: [{ type: 'text', value: 'Arrays question' }], classId: 'c1', topic: 'Arrays' },
      });

      await main();
      document.getElementById('topicFilter').value = 'loop';
      document.getElementById('topicFilter').oninput();
      await new Promise((resolve) => setTimeout(resolve, 0));

      const list = document.getElementById('questionList');
      expect(list.textContent).toContain('Loops question');
      expect(list.textContent).not.toContain('Arrays question');
    });

    it('creates a new question and navigates to its editor when New Question is clicked', async () => {
      await main();

      document.getElementById('newQuestionBtn').onclick();
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(mockCreateNewQuestion).toHaveBeenCalled();
      expect(window.location.href).toContain('question-editor.html?question=new-question-id');
    });
  });
});

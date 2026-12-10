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
    <select id="topicFilter"><option value="">All topics</option></select>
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

/** @param {string} label */
function chooseTopic(label) {
  const select = /** @type {HTMLSelectElement} */ (document.getElementById('topicFilter'));
  select.value = [...select.options].find((o) => o.textContent === label).value;
  select.dispatchEvent(new Event('change'));
}

/** @param {string} id - the dropdown's labels, in order */
function optionLabels(id) {
  return [.../** @type {HTMLSelectElement} */ (document.getElementById(id)).options].map((o) => o.textContent);
}

/** @param {string} id - the chosen option's label */
function chosenLabel(id) {
  return /** @type {HTMLSelectElement} */ (document.getElementById(id)).selectedOptions[0]?.textContent;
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

      it('keeps keyboard focus on the clicked header after the table is redrawn', async () => {
        await main();
        clickHeader('Topic');
        expect(document.activeElement?.closest('th')?.textContent).toBe('Topic ▲');
      });

      it('offers All topics, each topic of the Questions once A-Z, then No topic in the Topic filter', async () => {
        await main();
        expect(optionLabels('topicFilter')).toEqual(['All topics', 'arrays', 'Loops', 'Strings', 'No topic']);
        expect(chosenLabel('topicFilter')).toBe('All topics');
      });

      it("lists only the topics of the Questions the Class filter allows", async () => {
        await main();
        chooseClass('AP CS A');
        expect(optionLabels('topicFilter')).toEqual(['All topics', 'Loops', 'Strings']);
        chooseClass('AP CS P');
        expect(optionLabels('topicFilter')).toEqual(['All topics', 'loops']);
        chooseClass('No class');
        expect(optionLabels('topicFilter')).toEqual(['All topics', 'arrays', 'No topic']);
      });

      it('keeps the Topic when the new Class offers it, otherwise goes back to All topics', async () => {
        await main();
        chooseTopic('Loops');
        chooseClass('AP CS P');
        expect(chosenLabel('topicFilter')).toBe('loops');
        expect(rowLabels()).toEqual(['Alpha']);

        chooseClass('No class');
        expect(chosenLabel('topicFilter')).toBe('All topics');
        expect(rowLabels()).toEqual(['Gone', 'Untagged']);

        chooseTopic('No topic');
        chooseClass('AP CS A');
        expect(chosenLabel('topicFilter')).toBe('All topics');
        expect(rowLabels()).toEqual(['Beta', 'Zeta']);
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
        mockGetClasses.mockResolvedValue({ c1: { name: 'AP CS A' }, c2: { name: 'AP CS P' }, c3: { name: 'Empty' } });
        await main();
        chooseClass('Empty');
        expect(document.getElementById('questionList').textContent).toContain('No questions match these filters');
        expect(document.querySelector('#questionList table')).toBeNull();
      });

      it('re-sorts and re-filters without reading the database again', async () => {
        await main();
        clickHeader('Topic');
        chooseClass('AP CS A');
        chooseTopic('Loops');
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

      it('reopens with the Topic last chosen in this browser', async () => {
        await main();
        chooseClass('AP CS A');
        chooseTopic('Strings');

        renderDom();
        await main();

        expect(chosenLabel('classFilter')).toBe('AP CS A');
        expect(optionLabels('topicFilter')).toEqual(['All topics', 'Loops', 'Strings']);
        expect(chosenLabel('topicFilter')).toBe('Strings');
        expect(rowLabels()).toEqual(['Beta']);
      });

      it("reopens at All topics when the remembered Class no longer offers the remembered Topic", async () => {
        await main();
        chooseClass('AP CS A');
        chooseTopic('Strings');
        mockGetAllQuestions.mockResolvedValue({
          a: { stem: stem('Zeta'), classId: 'c1', topic: 'Loops' },
          e: { stem: stem('Beta'), classId: 'c2', topic: 'Strings' },
        });

        renderDom();
        await main();

        expect(chosenLabel('classFilter')).toBe('AP CS A');
        expect(chosenLabel('topicFilter')).toBe('All topics');
        expect(rowLabels()).toEqual(['Zeta']);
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

    it('shows Questions with any spelling of the chosen topic, and No topic shows those with none', async () => {
      mockGetAllQuestions.mockResolvedValue({
        a: { stem: stem('Loops question'), classId: 'c1', topic: 'Loops' },
        b: { stem: stem('Spaced question'), classId: 'c1', topic: ' LOOPS  ' },
        c: { stem: stem('Nested question'), classId: 'c1', topic: 'nested loops' },
        d: { stem: stem('Bare question'), classId: 'c1' },
        e: { stem: stem('Blank question'), classId: 'c2', topic: '  ' },
      });

      await main();
      expect(optionLabels('topicFilter')).toEqual(['All topics', 'Loops', 'nested loops', 'No topic']);

      chooseTopic('Loops');
      expect(rowLabels()).toEqual(['Loops question', 'Spaced question']);
      chooseTopic('No topic');
      expect(rowLabels()).toEqual(['Bare question', 'Blank question']);
      chooseTopic('All topics');
      expect(rowLabels()).toHaveLength(5);
    });

    it('keeps a real topic named like a fixed value as its own entry', async () => {
      mockGetAllQuestions.mockResolvedValue({
        a: { stem: stem('Named none'), classId: 'c1', topic: '(none)' },
        b: { stem: stem('Bare'), classId: 'c1' },
        c: { stem: stem('Blank name'), classId: 'c1', topic: '' },
      });

      await main();
      expect(optionLabels('topicFilter')).toEqual(['All topics', '(none)', 'No topic']);

      chooseTopic('(none)');
      expect(rowLabels()).toEqual(['Named none']);
      chooseTopic('No topic');
      expect(rowLabels()).toEqual(['Bare', 'Blank name']);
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

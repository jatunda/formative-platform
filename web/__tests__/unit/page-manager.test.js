import { describe, it, expect, beforeEach, vi } from 'vitest';
import { main } from '../../page-manager.js';

vi.mock('../../firebase-config.js', () => ({ db: {} }));
vi.mock('../../teacher-nav.js', () => ({ renderTeacherNav: vi.fn() }));

const mockCreateNewPage = vi.fn(async () => 'new-page-id');
const mockGetAllPages = vi.fn(async () => null);
const mockGetAllSlugs = vi.fn(async () => ({}));
vi.mock('../../page-database-utils.js', () => ({
  createNewPage: (...args) => mockCreateNewPage(...args),
  getAllPages: (...args) => mockGetAllPages(...args),
  getAllSlugs: (...args) => mockGetAllSlugs(...args),
}));

function rowTitles() {
  return [...document.querySelectorAll('#pageList tbody tr')].map((tr) => tr.cells[0].textContent);
}

function headers() {
  return [...document.querySelectorAll('#pageList thead th')];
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

function renderPage() {
  document.body.innerHTML = '<div id="pageList"></div><button id="newPageBtn"></button>';
}

describe('page-manager', () => {
  beforeEach(() => {
    renderPage();
    localStorage.clear();
    mockCreateNewPage.mockClear();
    mockGetAllPages.mockReset().mockResolvedValue(null);
    mockGetAllSlugs.mockReset().mockResolvedValue({});

    Object.defineProperty(window, 'location', {
      value: { href: '' },
      writable: true,
      configurable: true,
    });
  });

  describe('main', () => {
    it('shows a message when there are no pages', async () => {
      await main();
      expect(document.getElementById('pageList').textContent).toContain('No pages yet');
    });

    it('lists each page with its title and assigned slugs', async () => {
      mockGetAllPages.mockResolvedValue({ abc: { title: 'Syllabus' }, def: { title: 'Resources' } });
      mockGetAllSlugs.mockResolvedValue({ syllabus: 'abc', 'syllabus-2026': 'abc' });

      await main();

      const list = document.getElementById('pageList');
      expect(list.textContent).toContain('Syllabus');
      expect(list.textContent).toContain('Resources');
      expect(list.querySelectorAll('a[href="/p/syllabus"]')).toHaveLength(1);
      expect(list.querySelectorAll('a[href="/p/syllabus-2026"]')).toHaveLength(1);
    });

    it('draws the URLs cell as new-tab links separated by commas, or a muted placeholder', async () => {
      mockGetAllPages.mockResolvedValue({ abc: { title: 'A' }, def: { title: 'B' } });
      mockGetAllSlugs.mockResolvedValue({ syllabus: 'abc', 'syllabus-2026': 'abc' });

      await main();

      const cells = [...document.querySelectorAll('#pageList tbody tr')].map((tr) => tr.cells[1].innerHTML);
      expect(cells).toEqual([
        '<a href="/p/syllabus" target="_blank" rel="noopener">/p/syllabus</a>, '
          + '<a href="/p/syllabus-2026" target="_blank" rel="noopener">/p/syllabus-2026</a>',
        '<span class="slug-empty">No URL assigned</span>',
      ]);
    });

    it('shows a placeholder for a page with no assigned slug', async () => {
      mockGetAllPages.mockResolvedValue({ abc: { title: 'Draft' } });

      await main();

      expect(document.getElementById('pageList').textContent).toContain('No URL assigned');
    });

    it('falls back to the untitled label for a page with no title', async () => {
      mockGetAllPages.mockResolvedValue({ abc: {} });

      await main();

      expect(document.getElementById('pageList').textContent).toContain('(untitled)');
    });

    it('heads the table Title, URLs, each a button, opening on Title ascending', async () => {
      mockGetAllPages.mockResolvedValue({ abc: { title: 'Syllabus' } });
      await main();
      expect(headerState()).toEqual([['Title ▲', 'ascending'], ['URLs', null]]);
      expect(headers().every((th) => th.querySelector('button'))).toBe(true);
    });

    describe('with several pages', () => {
      beforeEach(() => {
        mockGetAllPages.mockResolvedValue({
          p1: { title: 'Syllabus' },
          p2: { title: 'bell schedule' },
          p3: {},
          p4: { title: 'Rubric' },
        });
        mockGetAllSlugs.mockResolvedValue({ 'z-syllabus': 'p1', 'a-rubric': 'p4', 'old-rubric': 'p4' });
      });

      it('opens on Title A-Z, ignoring case, an untitled Page as "(untitled)"', async () => {
        await main();
        expect(rowTitles()).toEqual(['(untitled)', 'bell schedule', 'Rubric', 'Syllabus']);
      });

      it('clicking a header sorts by it ascending; clicking it again flips the direction', async () => {
        await main();

        clickHeader('URLs');
        expect(rowTitles()).toEqual(['(untitled)', 'bell schedule', 'Rubric', 'Syllabus']);
        expect(headerState()).toEqual([['Title', null], ['URLs ▲', 'ascending']]);

        clickHeader('URLs');
        expect(rowTitles()).toEqual(['Syllabus', 'Rubric', '(untitled)', 'bell schedule']);
        expect(headerState()).toEqual([['Title', null], ['URLs ▼', 'descending']]);

        clickHeader('Title');
        expect(headerState()).toEqual([['Title ▲', 'ascending'], ['URLs', null]]);
        clickHeader('Title');
        expect(rowTitles()).toEqual(['Syllabus', 'Rubric', 'bell schedule', '(untitled)']);
        expect(headerState()).toEqual([['Title ▼', 'descending'], ['URLs', null]]);
      });

      it('keeps keyboard focus on the clicked header after the table is redrawn', async () => {
        await main();
        clickHeader('URLs');
        expect(document.activeElement?.closest('th')?.textContent).toBe('URLs ▲');
      });

      it('reopens with the column and direction last chosen in this browser', async () => {
        await main();
        clickHeader('URLs');
        clickHeader('URLs');

        renderPage();
        await main();

        expect(headerState()).toEqual([['Title', null], ['URLs ▼', 'descending']]);
        expect(rowTitles()).toEqual(['Syllabus', 'Rubric', '(untitled)', 'bell schedule']);
      });

      it('still loads and sorts when the browser blocks storage', async () => {
        const blocked = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
          throw new DOMException('blocked', 'SecurityError');
        });
        try {
          await main();
          expect(rowTitles()).toEqual(['(untitled)', 'bell schedule', 'Rubric', 'Syllabus']);
          clickHeader('Title');
          expect(rowTitles()).toEqual(['Syllabus', 'Rubric', 'bell schedule', '(untitled)']);
        } finally {
          blocked.mockRestore();
        }
      });
    });

    it('creates a new page and navigates to its editor when New Page is clicked', async () => {
      await main();

      document.getElementById('newPageBtn').onclick();
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(mockCreateNewPage).toHaveBeenCalled();
      expect(window.location.href).toContain('page-editor.html?page=new-page-id');
    });
  });
});

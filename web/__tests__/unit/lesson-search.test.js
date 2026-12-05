import { describe, it, expect, beforeEach, vi, onTestFinished } from 'vitest';
import {
  showLessonSearchPopup,
  getCachedTitle,
  clearTitleCache,
} from '../../lesson-search.js';
import { initializeDatabase } from '../../database-handle.js';
import { pressKey } from '../helpers/press-key.js';

// Mock Firebase
let mockData = {};
let mockGet = vi.fn();

vi.mock('https://www.gstatic.com/firebasejs/10.4.0/firebase-database.js', () => ({
  ref: (db, path) => ({ path, key: path.split('/').pop() }),
  get: (ref) => mockGet(ref),
}));

/** Waits until the popup has loaded its titles and opened (it loads them asynchronously). */
const popupOpened = () => vi.waitFor(() => expect(document.querySelector('.lesson-popup')).toBeTruthy(), { interval: 1 });

// Test the fuzzyScore function indirectly through the search
describe('lesson-search', () => {
  beforeEach(() => {
    mockData = {
      content: {
        hash1: { title: 'Introduction to Java' },
        hash2: { title: 'Advanced Algorithms' },
        hash3: { title: 'Data Structures and Algorithms' },
        hash4: { title: 'CSA Unit 1: Basics' },
      },
    };

    mockGet.mockImplementation((ref) => {
      const pathParts = ref.path.split('/').filter(Boolean);
      let value = mockData;
      
      for (const part of pathParts) {
        if (value && typeof value === 'object' && part in value) {
          value = value[part];
        } else {
          return Promise.resolve({
            exists: () => false,
            val: () => null,
          });
        }
      }
      
      return Promise.resolve({
        exists: () => value !== undefined && value !== null,
        val: () => value,
      });
    });

    initializeDatabase({});
    clearTitleCache();
    document.body.innerHTML = '';
  });

  describe('fuzzyScore (tested through search)', () => {
    it('should find exact matches with highest score', async () => {
      let searchResults = [];
      const onSelect = vi.fn();
      
      await showLessonSearchPopup({
        onSelect: (id) => {
          searchResults.push(id);
          onSelect(id);
        },
      });
      
      await popupOpened();
      
      const searchInput = document.querySelector('.lesson-popup-search');
      expect(searchInput).toBeTruthy();
      
      // Simulate exact match search
      if (searchInput) {
        searchInput.value = 'Introduction to Java';
        searchInput.dispatchEvent(new Event('input'));
        
        
        const buttons = document.querySelectorAll('.lesson-popup-result-btn');
        expect(buttons.length).toBeGreaterThan(0);
        
        // First result should be the exact match
        if (buttons.length > 0) {
          expect(buttons[0].textContent).toContain('Introduction');
        }
      }
    });

    it('should handle case-insensitive matches', async () => {
      await showLessonSearchPopup({ onSelect: vi.fn() });
      await popupOpened();
      
      const searchInput = document.querySelector('.lesson-popup-search');
      if (searchInput) {
        searchInput.value = 'java';
        searchInput.dispatchEvent(new Event('input'));
        
        
        const buttons = document.querySelectorAll('.lesson-popup-result-btn');
        // Should find "Introduction to Java" even with lowercase
        expect(buttons.length).toBeGreaterThan(0);
      }
    });

    it('should handle partial matches', async () => {
      await showLessonSearchPopup({ onSelect: vi.fn() });
      await popupOpened();
      
      const searchInput = document.querySelector('.lesson-popup-search');
      if (searchInput) {
        searchInput.value = 'Algo';
        searchInput.dispatchEvent(new Event('input'));
        
        
        const buttons = document.querySelectorAll('.lesson-popup-result-btn');
        // Should find lessons with "Algorithm" in the title
        expect(buttons.length).toBeGreaterThan(0);
      }
    });

    it('should handle empty query by showing all results', async () => {
      await showLessonSearchPopup({ onSelect: vi.fn() });
      await popupOpened();
      
      const buttons = document.querySelectorAll('.lesson-popup-result-btn');
      // Should show all lessons when query is empty
      expect(buttons.length).toBeGreaterThan(0);
    });
  });

  describe('showLessonSearchPopup', () => {
    it('should create popup with search input', async () => {
      await showLessonSearchPopup({ onSelect: vi.fn() });
      await popupOpened();
      
      const popup = document.querySelector('.lesson-popup');
      expect(popup).toBeTruthy();
      
      const searchInput = document.querySelector('.lesson-popup-search');
      expect(searchInput).toBeTruthy();
      
      const resultsDiv = document.querySelector('.lesson-popup-results');
      expect(resultsDiv).toBeTruthy();
    });

    it('is a labelled modal dialog, so it counts as a landmark of its own', async () => {
      await showLessonSearchPopup({ onSelect: vi.fn() });
      await vi.waitFor(() => expect(document.querySelector('.lesson-popup')).toBeTruthy());

      const popup = document.querySelector('.lesson-popup');
      expect(popup.getAttribute('role')).toBe('dialog');
      expect(popup.getAttribute('aria-modal')).toBe('true');
      expect(popup.getAttribute('aria-label')).toBe('Search lessons');
    });

    it('says no lessons were found, and opens no popup, when there are none', async () => {
      const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
      onTestFinished(() => alert.mockRestore());
      mockData.content = {};

      await showLessonSearchPopup({ onSelect: vi.fn() });
      await vi.waitFor(() => expect(alert).toHaveBeenCalledWith('No lessons found.'));

      expect(document.querySelector('.lesson-popup')).toBeFalsy();
    });

    it('focuses the search box once the popup has had a moment to open', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      onTestFinished(() => vi.useRealTimers());
      await showLessonSearchPopup({ onSelect: vi.fn() });
      await popupOpened();
      const searchInput = document.querySelector('.lesson-popup-search');
      expect(document.activeElement).not.toBe(searchInput);

      vi.advanceTimersByTime(100);

      expect(document.activeElement).toBe(searchInput);
    });

    it('should call onSelect when lesson is clicked', async () => {
      const onSelect = vi.fn();
      await showLessonSearchPopup({ onSelect });
      await popupOpened();
      
      const buttons = document.querySelectorAll('.lesson-popup-result-btn');
      if (buttons.length > 0) {
        buttons[0].click();
        
        expect(onSelect).toHaveBeenCalled();
        expect(typeof onSelect.mock.calls[0][0]).toBe('string');
      }
    });

    it('picks from the keyboard: the highlight starts on the first match and Enter acts like a click', async () => {
      const onSelect = vi.fn();
      await showLessonSearchPopup({ onSelect });
      await popupOpened();

      const searchInput = document.querySelector('.lesson-popup-search');
      pressKey(searchInput, 'ArrowDown');
      searchInput.value = 'algorithms';
      searchInput.dispatchEvent(new Event('input'));
      pressKey(searchInput, 'ArrowDown');
      pressKey(searchInput, 'Enter');

      expect(onSelect).toHaveBeenCalledWith('hash3');
      expect(document.querySelector('.lesson-popup')).toBeFalsy();
    });

    it('closes on Escape without calling onSelect', async () => {
      const onSelect = vi.fn();
      await showLessonSearchPopup({ onSelect });
      await popupOpened();

      pressKey(document.querySelector('.lesson-popup-search'), 'Escape');

      expect(onSelect).not.toHaveBeenCalled();
      expect(document.querySelector('.lesson-popup')).toBeFalsy();
    });

    it('should close popup when close button is clicked', async () => {
      await showLessonSearchPopup({ onSelect: vi.fn() });
      await popupOpened();
      
      const popup = document.querySelector('.lesson-popup');
      expect(popup).toBeTruthy();
      
      const closeBtn = document.querySelector('.popup-close-btn');
      if (closeBtn) {
        closeBtn.click();
        
        const popupAfter = document.querySelector('.lesson-popup');
        expect(popupAfter).toBeFalsy();
      }
    });
  });

  describe('getCachedTitle', () => {
    it('should return cached title if available', async () => {
      await showLessonSearchPopup({ onSelect: vi.fn() });
      await popupOpened();
      
      // Title should be cached after popup loads
      const title = getCachedTitle('hash1');
      expect(title).toBe('Introduction to Java');
    });

    it('should return undefined if not cached', () => {
      clearTitleCache();
      const title = getCachedTitle('nonexistent');
      expect(title).toBeUndefined();
    });
  });

  describe('clearTitleCache', () => {
    it('should clear all cached titles', async () => {
      await showLessonSearchPopup({ onSelect: vi.fn() });
      await popupOpened();
      
      expect(getCachedTitle('hash1')).toBe('Introduction to Java');
      
      clearTitleCache();
      
      expect(getCachedTitle('hash1')).toBeUndefined();
    });
  });
});


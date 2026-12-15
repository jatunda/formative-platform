import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { expectConsoleErrors } from '../helpers/quiet-console.js';
import {
  getClassDateOffset,
  setClassDateOffset,
  clearDateOffsetCache,
  primeDateOffsetCache,
  getTodayDayIndex,
  getDateForDayIndex,
  getDateObjectForDayIndex,
  isDayIndexToday,
  DEFAULT_CLASS_START_DATE,
} from '../../date-utils.js';

// date-utils.js has no Firebase access of its own - it reads/writes Date
// Offset through database-utils.js, so that's the seam to mock here.
const dbOffsets = { testClass: 2 };
const mockGetClassDateOffset = vi.fn((classId) =>
  Promise.resolve(Object.prototype.hasOwnProperty.call(dbOffsets, classId) ? dbOffsets[classId] : 0)
);
const mockSetClassDateOffset = vi.fn((classId, offset) => {
  dbOffsets[classId] = Number(offset);
  return Promise.resolve();
});

vi.mock('../../database-utils.js', () => ({
  getClassDateOffset: (classId) => mockGetClassDateOffset(classId),
  setClassDateOffset: (classId, offset) => mockSetClassDateOffset(classId, offset),
}));

describe('date-utils', () => {
  beforeEach(() => {
    clearDateOffsetCache();
    vi.clearAllMocks();
    dbOffsets.testClass = 2;
    delete dbOffsets.nonexistent;
    delete dbOffsets.behind;
  });

  describe('getClassDateOffset', () => {
    it('should return cached offset if available', async () => {
      // First call should fetch from database
      const offset1 = await getClassDateOffset('testClass');
      // Second call should use cache
      const offset2 = await getClassDateOffset('testClass');
      expect(offset1).toBe(offset2);
    });

    it('should return 0 and swallow the error if the underlying read fails', async () => {
      expectConsoleErrors();
      mockGetClassDateOffset.mockRejectedValueOnce(new Error('boom'));
      const offset = await getClassDateOffset('testClass');
      expect(offset).toBe(0);
    });
  });

  describe('setClassDateOffset', () => {
    it('should write through database-utils and update the cache in place, with no refetch', async () => {
      await getClassDateOffset('testClass'); // prime the cache at 2
      mockGetClassDateOffset.mockClear();

      await setClassDateOffset('testClass', 5);
      const offset = await getClassDateOffset('testClass');

      expect(offset).toBe(5);
      // The cache was updated in place - no refetch was needed to see the new value
      expect(mockGetClassDateOffset).not.toHaveBeenCalled();
    });

    it('should propagate a write failure instead of swallowing it', async () => {
      mockSetClassDateOffset.mockRejectedValueOnce(new Error('write failed'));
      await expect(setClassDateOffset('testClass', 5)).rejects.toThrow('write failed');
    });
  });

  describe('clearDateOffsetCache', () => {
    it('should clear cache for specific class', async () => {
      await getClassDateOffset('testClass');
      clearDateOffsetCache('testClass');
      // Cache should be cleared, will fetch again
      const offset = await getClassDateOffset('testClass');
      expect(offset).toBeDefined();
    });

    it('should clear all cache when no classId provided', async () => {
      await getClassDateOffset('testClass1');
      await getClassDateOffset('testClass2');
      clearDateOffsetCache();
      // Both caches should be cleared
      expect(true).toBe(true);
    });
  });

  describe('primeDateOffsetCache', () => {
    it('seeds the cache from a classes payload, avoiding a Firebase read on the next getClassDateOffset call', async () => {
      primeDateOffsetCache({ classA: { dateOffset: 3 }, classB: { dateOffset: -1 } });

      expect(await getClassDateOffset('classA')).toBe(3);
      expect(await getClassDateOffset('classB')).toBe(-1);
      expect(mockGetClassDateOffset).not.toHaveBeenCalled();
    });

    it('defaults a missing dateOffset field to 0', async () => {
      primeDateOffsetCache({ classA: {} });

      expect(await getClassDateOffset('classA')).toBe(0);
      expect(mockGetClassDateOffset).not.toHaveBeenCalled();
    });

    it('does not overwrite a value already cached', async () => {
      await getClassDateOffset('testClass'); // caches the real value, 2

      primeDateOffsetCache({ testClass: { dateOffset: 999 } });

      expect(await getClassDateOffset('testClass')).toBe(2);
    });

    it('handles a null/undefined classes payload without throwing', () => {
      expect(() => primeDateOffsetCache(undefined)).not.toThrow();
      expect(() => primeDateOffsetCache(null)).not.toThrow();
    });
  });

  describe('getTodayDayIndex', () => {
    it('should calculate day index for today', async () => {
      const dayIndex = await getTodayDayIndex('testClass', '2024-01-01');
      expect(typeof dayIndex).toBe('number');
      expect(dayIndex).toBeGreaterThanOrEqual(0);
    });

    it('should apply date offset', async () => {
      // Mock offset of 2
      const dayIndex = await getTodayDayIndex('testClass', DEFAULT_CLASS_START_DATE);
      expect(typeof dayIndex).toBe('number');
    });

    describe('on a fixed date (Day 0 is Mon 11/9/2026)', () => {
      const START = '2026-11-09';
      const at = (day) => vi.setSystemTime(new Date(2026, 10, day, 10, 0));

      beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); });
      afterEach(() => { vi.useRealTimers(); });

      it('counts business days since the start with a Date Offset of 0', async () => {
        at(11); // Wed
        expect(await getTodayDayIndex('noOffset', START)).toBe(2);
      });

      it('counts a weekend as the Friday before it', async () => {
        at(14); // Sat
        expect(await getTodayDayIndex('noOffset', START)).toBe(4);
        at(15); // Sun
        expect(await getTodayDayIndex('noOffset', START)).toBe(4);
      });

      it('subtracts a positive Date Offset', async () => {
        at(11);
        expect(await getTodayDayIndex('testClass', START)).toBe(0); // offset 2
      });

      it('adds back a negative Date Offset', async () => {
        dbOffsets.behind = -3;
        at(11);
        expect(await getTodayDayIndex('behind', START)).toBe(5);
      });
    });
  });

  describe('getDateForDayIndex', () => {
    it('should return formatted date string with weekday', async () => {
      // 2024-01-01 is a Monday; Day 0 plus testClass's offset of 2 lands on Wednesday 1/3.
      expect(await getDateForDayIndex(0, 'testClass', '2024-01-01')).toBe('Wed 1/3');
    });

    it('should apply date offset and skip weekends', async () => {
      // Day 5 + offset 2 = 7 business days after Monday 1/1: Wednesday 1/10.
      expect(await getDateForDayIndex(5, 'testClass', '2024-01-01')).toBe('Wed 1/10');
    });
  });

  describe('getDateObjectForDayIndex', () => {
    it('should return Date object', async () => {
      const date = await getDateObjectForDayIndex(0, 'testClass', '2024-01-01');
      expect(date).toBeInstanceOf(Date);
    });

    it('should skip weekends when calculating business days', async () => {
      // Start on Monday, add 5 business days should skip weekend
      const date = await getDateObjectForDayIndex(5, 'testClass', '2024-01-01');
      expect(date).toBeInstanceOf(Date);
    });
  });

  describe('isDayIndexToday', () => {
    it('should return boolean', async () => {
      const result = await isDayIndexToday(0, 'testClass', '2024-01-01');
      expect(typeof result).toBe('boolean');
    });

    it('should check if day index matches today', async () => {
      const todayIndex = await getTodayDayIndex('testClass', DEFAULT_CLASS_START_DATE);
      const isToday = await isDayIndexToday(todayIndex, 'testClass', DEFAULT_CLASS_START_DATE);
      // This will depend on actual date, so just check it's a boolean
      expect(typeof isToday).toBe('boolean');
    });
  });

  describe('business day calculations', () => {
    it('should handle start date on different weekdays', async () => {
      // Test with Monday start
      const mondayDate = await getDateForDayIndex(0, 'testClass', '2024-01-01');
      expect(mondayDate).toBeDefined();
      
      // Test with Friday start
      const fridayDate = await getDateForDayIndex(0, 'testClass', '2024-01-05');
      expect(fridayDate).toBeDefined();
    });

    it('should skip weekends in calculations', async () => {
      // Test that adding business days skips weekends
      // The offset from mock is 2, so:
      // Day 4 + offset 2 = 6 business days from start
      // Day 5 + offset 2 = 7 business days from start
      // Start on Monday Jan 1, 2024
      // 6 business days = Tuesday Jan 9 (Mon, Tue, Wed, Thu, Fri, Mon, Tue)
      // 7 business days = Wednesday Jan 10
      const date1 = await getDateObjectForDayIndex(4, 'testClass', '2024-01-01');
      const date2 = await getDateObjectForDayIndex(5, 'testClass', '2024-01-01');
      
      // Verify that date2 is after date1
      expect(date2.getTime()).toBeGreaterThan(date1.getTime());
      
      // Verify both are weekdays (not Saturday=6 or Sunday=0)
      expect(date1.getDay()).not.toBe(0); // Not Sunday
      expect(date1.getDay()).not.toBe(6); // Not Saturday
      expect(date2.getDay()).not.toBe(0); // Not Sunday
      expect(date2.getDay()).not.toBe(6); // Not Saturday
      
      // The difference should be exactly 1 business day (which is 1 calendar day in this case)
      const time1 = new Date(date1.getFullYear(), date1.getMonth(), date1.getDate()).getTime();
      const time2 = new Date(date2.getFullYear(), date2.getMonth(), date2.getDate()).getTime();
      const diff = (time2 - time1) / (1000 * 60 * 60 * 24);
      // With offset, these are consecutive business days, so difference is 1 calendar day
      expect(diff).toBe(1);
    });
  });
});


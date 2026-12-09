import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createStorageAdapter, browserLocalStorage } from '../../storage.js';

describe('createStorageAdapter', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('round-trips through whichever Storage it is given', () => {
    const tab = createStorageAdapter('layout', sessionStorage);
    tab.save({ layout: 'big' });
    expect(tab.load()).toEqual({ layout: 'big' });
    expect(sessionStorage.getItem('layout')).toBe('{"layout":"big"}');
    expect(localStorage.getItem('layout')).toBeNull();
  });

  it('uses localStorage when no Storage is given', () => {
    createStorageAdapter('prefs').save({ a: 1 });
    expect(JSON.parse(localStorage.getItem('prefs'))).toEqual({ a: 1 });
  });

  it('load returns null when nothing is saved or the data is corrupt', () => {
    expect(createStorageAdapter('k', sessionStorage).load()).toBeNull();
    sessionStorage.setItem('k', '{not json');
    expect(createStorageAdapter('k', sessionStorage).load()).toBeNull();
  });

  const blocked = {
    getItem() { throw new Error('SecurityError'); },
    setItem() { throw new Error('QuotaExceededError'); },
  };

  it('lets storage errors propagate by default', () => {
    const adapter = createStorageAdapter('k', blocked);
    expect(() => adapter.load()).toThrow('SecurityError');
    expect(() => adapter.save({})).toThrow('QuotaExceededError');
  });

  it('when quiet, an unreadable storage loads as nothing saved and a failed save is dropped', () => {
    const adapter = createStorageAdapter('k', blocked, { quiet: true });
    expect(adapter.load()).toBeNull();
    expect(adapter.save({})).toBe(false);
  });

  it('save says whether the value was kept', () => {
    expect(createStorageAdapter('k', sessionStorage, { quiet: true }).save({ a: 1 })).toBe(true);
    expect(createStorageAdapter('k', sessionStorage).save({ a: 1 })).toBe(true);
  });
});

describe('a storage adapter with no storage at all', () => {
  it('loads as nothing saved and keeps nothing', () => {
    const adapter = createStorageAdapter('k', null, { quiet: true });
    expect(adapter.save({ a: 1 })).toBe(false);
    expect(adapter.load()).toBeNull();
  });
});

describe('browserLocalStorage', () => {
  it("is this browser's localStorage", () => {
    expect(browserLocalStorage()).toBe(localStorage);
  });

  it('is null where reading localStorage throws', () => {
    const blocked = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    try {
      expect(browserLocalStorage()).toBeNull();
    } finally {
      blocked.mockRestore();
    }
  });
});

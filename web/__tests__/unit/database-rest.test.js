import { describe, it, expect, vi, onTestFinished } from 'vitest';
import { restUrl, readPath, readOnlyStore, restRead, pageRead } from '../../database-rest.js';
import { fakeRead } from '../helpers/fake-read.js';

describe('restUrl', () => {
  it('points a deployed page at the production database, each segment URL-encoded', () => {
    expect(restUrl(['practiceSetSlugIndex', 'café 1'], 'mrhsieh.app'))
      .toBe('https://formative-platform-default-rtdb.firebaseio.com/practiceSetSlugIndex/caf%C3%A9%201.json');
  });

  it('points local dev at the Database emulator', () => {
    expect(restUrl(['questions', 'q1'], '127.0.0.1'))
      .toBe('http://127.0.0.1:9000/questions/q1.json?ns=formative-platform-default-rtdb');
  });
});

describe('readPath', () => {
  it('resolves to the stored JSON, or null when nothing is stored', async () => {
    const fetch = vi.fn(async (url) => ({ ok: true, json: async () => (url.includes('q1') ? { stem: [] } : null) }));
    const env = { fetch, hostname: 'mrhsieh.app' };

    expect(await readPath(['questions', 'q1'], env)).toEqual({ stem: [] });
    expect(await readPath(['questions', 'missing'], env)).toBeNull();
  });

  it('rejects when the database answers with an error status', async () => {
    const fetch = vi.fn(async () => ({ ok: false, status: 401, json: async () => ({ error: 'Permission denied' }) }));

    await expect(readPath(['questions', 'q1'], { fetch, hostname: 'mrhsieh.app' }))
      .rejects.toThrow('Database read failed (401): questions/q1');
  });
});

describe('readOnlyStore', () => {
  it('reads a slash-separated path through the read function', async () => {
    const store = readOnlyStore(fakeRead({ content: { l1: { title: 'Loops' } } }));

    expect(await store.read('content/l1')).toEqual({ title: 'Loops' });
    expect(await store.read('content/missing')).toBeNull();
  });

  it('rejects any write: student pages only read', async () => {
    const store = readOnlyStore(fakeRead({}));

    await expect(store.update({ 'content/l1': null })).rejects.toThrow(/read-only/);
  });
});

describe('restRead', () => {
  it("is a read function over readPath with the page's fetch and hostname", async () => {
    const fetch = vi.fn(async () => ({ ok: true, json: async () => 'q1' }));
    const read = restRead({ fetch, hostname: 'localhost' });

    expect(await read(['questionSlugIndex', 'loops-1'])).toBe('q1');
    expect(fetch).toHaveBeenCalledWith('http://localhost:9000/questionSlugIndex/loops-1.json?ns=formative-platform-default-rtdb');
  });
});

describe('pageRead', () => {
  it("is restRead with this page's own fetch and hostname", async () => {
    const fetch = vi.fn(async () => ({ ok: true, json: async () => 'q1' }));
    vi.stubGlobal('fetch', fetch);
    onTestFinished(() => vi.unstubAllGlobals());

    expect(await pageRead()(['questionSlugIndex', 'loops-1'])).toBe('q1');
    // jsdom serves the test page from localhost, so the read goes to the emulator.
    expect(fetch).toHaveBeenCalledWith('http://localhost:9000/questionSlugIndex/loops-1.json?ns=formative-platform-default-rtdb');
  });
});

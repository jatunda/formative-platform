// The editor's live preview mounts embedded Questions from the teacher's
// database (the SDK path), with the real DSL, renderer and Question embed
// loader: only the Firebase SDK is replaced, by the in-memory test double.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { updatePreview } from '../../editor.js';
import { initializeDatabase } from '../../database-handle.js';
import { createMockDatabase } from '../helpers/mock-firebase.js';
import { QUESTION_NOT_FOUND } from '../../constants.js';

let db;
vi.mock('https://www.gstatic.com/firebasejs/10.4.0/firebase-database.js', () => ({
  initializeApp: () => ({}),
  getDatabase: () => ({}),
  connectDatabaseEmulator: () => {},
  ref: (_db, path) => db.ref(path ?? ''),
  get: (ref) => db.get(ref),
  update: (_ref, updates) => db.update(updates),
}));

const QUESTION = {
  stem: [{ type: 'text', value: 'What is 2 + 2?' }],
  options: [
    { text: '4', correct: true, explanation: 'Yes.', mistakeCategory: null },
    { text: '5', correct: false, explanation: 'Off by one.', mistakeCategory: 'calculation error' },
  ],
};

/** Type a Lesson into the editor and let the preview's debounced embed mount run. */
async function preview(dsl) {
  const previewEl = document.createElement('div');
  document.body.appendChild(previewEl);
  updatePreview(dsl, previewEl);
  vi.runAllTimers();
  return previewEl;
}

describe("the editor's live preview", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    db = createMockDatabase({
      questionSlugIndex: { 'adding-1': 'q1' },
      questions: { q1: QUESTION },
    });
    initializeDatabase({});
    document.body.innerHTML = '';
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('mounts an embedded Question', async () => {
    const previewEl = await preview('# Warm up\n\n[[q:adding-1]]');
    await vi.waitFor(() => expect(previewEl.querySelector('.question-widget-stem')?.textContent).toContain('What is 2 + 2?'));
  });

  it('shows "not found" for a Question Link to no Question', async () => {
    const previewEl = await preview('# Warm up\n\n[[q:missing-1]]');
    await vi.waitFor(() => expect(previewEl.querySelector('.question-embed-not-found')?.textContent).toBe(QUESTION_NOT_FOUND));
  });
});

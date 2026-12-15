// The Page viewer reads over REST (docs/adr/0015): each load gets a fake
// read function over an in-memory database tree, and the real renderer and
// Question embed loader draw what the student sees.
import { describe, it, expect, beforeEach } from 'vitest';
import { fakeRead, readPaths } from '../helpers/fake-read.js';
import { getSlugFromPath, initializePage } from '../../page-view.js';
import { CONTENT_NOT_FOUND, PAGE_NOT_FOUND, QUESTION_NOT_FOUND } from '../../constants.js';

const QUESTION = {
  stem: [{ type: 'text', value: 'What is 2 + 2?' }],
  options: [
    { text: '4', correct: true, explanation: 'Yes.', mistakeCategory: null },
    { text: '5', correct: false, explanation: 'Off by one.', mistakeCategory: 'calculation error' },
  ],
};

const page = (title, text = 'Bring a pencil.') => ({
  title,
  blocks: [{ type: 'question', content: [{ type: 'text', value: text }] }],
});

const content = () => document.getElementById('content');

describe('getSlugFromPath', () => {
  it('extracts the slug from a /p/<slug> path', () => {
    expect(getSlugFromPath('/p/syllabus')).toBe('syllabus');
  });

  it('handles a trailing slash', () => {
    expect(getSlugFromPath('/p/syllabus/')).toBe('syllabus');
  });

  it('returns null when the path has no slug', () => {
    expect(getSlugFromPath('/p/')).toBeNull();
    expect(getSlugFromPath('/')).toBeNull();
  });
});

describe('the Page viewer', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="content"><p class="loading-text">Loading...</p></div>';
  });

  it('renders the Page its Slug points at', async () => {
    window.history.pushState(null, '', '/p/syllabus');
    const read = fakeRead({
      slugIndex: { syllabus: 'abc123', other: 'xyz' },
      pages: { abc123: page('Syllabus', 'Bring a pencil.'), xyz: page('Other') },
    });

    await initializePage(read);

    expect(content().querySelector('.lesson-title')?.textContent).toBe('Syllabus');
    expect(content().textContent).toContain('Bring a pencil.');
    expect(content().querySelector('.loading-text')).toBeNull();
  });

  it('takes the Slug from ?slug= when the file is opened directly (local dev)', async () => {
    window.history.pushState(null, '', '/page-view.html?slug=syllabus');
    const read = fakeRead({ slugIndex: { syllabus: 'abc123' }, pages: { abc123: page('Syllabus') } });

    await initializePage(read);

    expect(content().querySelector('.lesson-title')?.textContent).toBe('Syllabus');
  });

  it('mounts an embedded Question, and shows "not found" for a Question Link to no Question', async () => {
    window.history.pushState(null, '', '/p/syllabus');
    const read = fakeRead({
      slugIndex: { syllabus: 'abc123' },
      pages: { abc123: page('Syllabus', 'Try [[q:adding-1]] then [[q:missing-1]]') },
      questionSlugIndex: { 'adding-1': 'q1' },
      questions: { q1: QUESTION },
    });

    await initializePage(read);

    expect(content().querySelector('.question-widget-stem')?.textContent).toContain('What is 2 + 2?');
    expect(content().querySelector('.question-embed-not-found')?.textContent).toBe(QUESTION_NOT_FOUND);
  });

  it('shows Page not found for an unknown Slug', async () => {
    window.history.pushState(null, '', '/p/missing');
    const read = fakeRead({ slugIndex: { syllabus: 'abc123' }, pages: { abc123: page('Syllabus') } });

    await initializePage(read);

    expect(content().textContent).toBe(PAGE_NOT_FOUND);
  });

  it('shows Content not found for a known Slug whose Page is missing', async () => {
    window.history.pushState(null, '', '/p/syllabus');
    const read = fakeRead({ slugIndex: { syllabus: 'abc123' }, pages: {} });

    await initializePage(read);

    expect(content().textContent).toBe(CONTENT_NOT_FOUND);
  });

  it('shows Page not found for a URL with no Slug, without reading the database', async () => {
    window.history.pushState(null, '', '/p/');
    const read = fakeRead({ slugIndex: { null: 'abc123' }, pages: { abc123: page('Syllabus') } });

    await initializePage(read);

    expect(content().textContent).toBe(PAGE_NOT_FOUND);
    expect(readPaths(read)).toEqual([]);
  });
});

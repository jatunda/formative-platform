// Fixtures shared by the student page tests (landing page, Lesson viewer,
// Page viewer) and the editor preview's embed test.

// Wednesday of the first week of the default Class start date (Monday
// 2024-08-19): Day Index 2 for a Class with no Date Offset.
export const WEDNESDAY_OF_WEEK_ONE = new Date(2024, 7, 21, 9);

/** A Question an embed can mount: one right option and one wrong one. */
export const QUESTION = {
  stem: [{ type: 'text', value: 'What is 2 + 2?' }],
  options: [
    { text: '4', correct: true, explanation: 'Yes.', mistakeCategory: null },
    { text: '5', correct: false, explanation: 'Off by one.', mistakeCategory: 'calculation error' },
  ],
};

/** The landing page's class list, still loading. */
export const LANDING_MARKUP = `
  <div id="class-list">
    <div id="loading-state"><p class="loading-text">Loading Do Now...</p></div>
  </div>`;

/** Rendered content (a Lesson or a Page) with a title and one block of text. */
const titledContent = (title, text) => ({
  title,
  blocks: [{ type: 'question', content: [{ type: 'text', value: text }] }],
});

/** A Lesson as stored under `content/<id>`. */
export const lesson = (title, text = 'Read the prompt.') => titledContent(title, text);

/** A Page as stored under `pages/<id>`. */
export const page = (title, text = 'Bring a pencil.') => titledContent(title, text);

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mountQuestionEmbeds } from '../../question-embed.js';
import { QUESTION_NOT_FOUND } from '../../constants.js';
import { fakeRead, readPaths } from '../helpers/fake-read.js';

const mockRenderQuestionWidget = vi.fn();
vi.mock('../../question-widget.js', () => ({
  renderQuestionWidget: (...args) => mockRenderQuestionWidget(...args),
}));

function placeholder(slug) {
  const el = document.createElement('div');
  el.className = 'question-embed-placeholder';
  el.dataset.questionSlug = slug;
  return el;
}

describe('mountQuestionEmbeds', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    mockRenderQuestionWidget.mockReset();
  });

  it('reads nothing when there are no placeholders', async () => {
    const read = fakeRead({});
    await mountQuestionEmbeds(container, read);
    expect(read).not.toHaveBeenCalled();
  });

  it('mounts a widget into each placeholder for a resolvable slug', async () => {
    container.appendChild(placeholder('loops-1'));
    const data = { stem: [], options: [] };

    await mountQuestionEmbeds(container, fakeRead({ questionSlugIndex: { 'loops-1': 'q1' }, questions: { q1: data } }));

    expect(mockRenderQuestionWidget).toHaveBeenCalledWith(container.querySelector('.question-embed-placeholder'), data);
  });

  it("reads only each distinct slug's own index entry and Question, even with repeated placeholders", async () => {
    container.appendChild(placeholder('loops-1'));
    container.appendChild(placeholder('loops-1'));
    const read = fakeRead({
      questionSlugIndex: { 'loops-1': 'q1', 'loops-2': 'q2' },
      questions: { q1: { stem: [], options: [] }, q2: { stem: [], options: [] } },
    });

    await mountQuestionEmbeds(container, read);

    expect(readPaths(read)).toEqual(['questionSlugIndex/loops-1', 'questions/q1']);
    expect(mockRenderQuestionWidget).toHaveBeenCalledTimes(2);
  });

  it('shows a "not found" notice for a slug with no matching question, without throwing', async () => {
    const el = placeholder('missing-slug');
    container.appendChild(el);

    const read = fakeRead({ questionSlugIndex: {} });

    await mountQuestionEmbeds(container, read);

    expect(el.textContent).toBe(QUESTION_NOT_FOUND);
    expect(el.classList.contains('question-embed-not-found')).toBe(true);
    expect(mockRenderQuestionWidget).not.toHaveBeenCalled();
    expect(readPaths(read)).toEqual(['questionSlugIndex/missing-slug']);
  });

  it('shows a "not found" notice when the slug resolves but the question record is gone', async () => {
    const el = placeholder('loops-1');
    container.appendChild(el);

    await mountQuestionEmbeds(container, fakeRead({ questionSlugIndex: { 'loops-1': 'q1' }, questions: {} }));

    expect(el.textContent).toBe(QUESTION_NOT_FOUND);
  });

  it('mounts multiple different placeholders independently', async () => {
    container.appendChild(placeholder('loops-1'));
    container.appendChild(placeholder('loops-2'));
    const q1 = { stem: [], options: [], id: 'q1' };
    const q2 = { stem: [], options: [], id: 'q2' };

    await mountQuestionEmbeds(container, fakeRead({
      questionSlugIndex: { 'loops-1': 'q1', 'loops-2': 'q2' },
      questions: { q1, q2 },
    }));

    expect(mockRenderQuestionWidget.mock.calls.map(([, data]) => data)).toEqual([q1, q2]);
  });

  it('destroys widgets from a previous mount before mounting new ones into the same container', async () => {
    const firstDestroy = vi.fn();
    mockRenderQuestionWidget.mockReturnValueOnce({ destroy: firstDestroy });
    const read = fakeRead({ questionSlugIndex: { 'loops-1': 'q1' }, questions: { q1: { stem: [], options: [] } } });

    container.appendChild(placeholder('loops-1'));
    await mountQuestionEmbeds(container, read);
    expect(firstDestroy).not.toHaveBeenCalled();

    // Simulates the editor's updatePreview wiping and re-rendering the same
    // preview pane (a new DSL parse) before the debounced re-mount fires.
    const secondDestroy = vi.fn();
    mockRenderQuestionWidget.mockReturnValueOnce({ destroy: secondDestroy });
    container.innerHTML = '';
    container.appendChild(placeholder('loops-1'));
    await mountQuestionEmbeds(container, read);

    expect(firstDestroy).toHaveBeenCalledTimes(1);
    expect(secondDestroy).not.toHaveBeenCalled();
  });
});

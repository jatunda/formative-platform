// @ts-check
// What the School Clock's live preview (clock-preview.html, dev server only)
// shows: the real /clock page at every size the full check covers, all at one
// state, Readouts layout, division and mode, chosen in the preview's own URL so
// a reload keeps them. Pure, so it's unit-tested; clock-preview.js is the page.
import { DEFAULT_STATES, MATRIX_SIZES } from './clock-check-matrix.js';

/**
 * @typedef {{ state: string, layout: string | null, division: 'HS' | 'MS',
 *   editing: boolean, timer: boolean, soundOn: boolean }} PreviewOptions
 * `state` is a DEFAULT_STATES name or any `?at=` (and `&speed=`) query;
 * `layout` the Readouts' modes, big one first (null for a new tab's one);
 * the rest as clock-check's `--division`, `--editing`, `--timer` and `--sound-on`.
 * @typedef {{ label: string, width: number, height: number, src: string }} PreviewFrame
 * One frame: its size in CSS pixels (labelled as `1920x1080`) and the page it opens.
 */

/** @param {string} state a DEFAULT_STATES name or a `?at=` query */
function stateQuery(state) {
  return state in DEFAULT_STATES ? DEFAULT_STATES[/** @type {keyof typeof DEFAULT_STATES} */ (state)] : state;
}

/**
 * Every frame the preview shows: the full check's sizes, each opening /clock at the chosen state.
 * @param {Pick<PreviewOptions, 'state'>} options @returns {PreviewFrame[]}
 */
export function previewFrames(options) {
  const src = `/clock/${stateQuery(options.state)}`;
  return MATRIX_SIZES.map((label) => {
    const [width, height] = label.split('x').map(Number);
    return { label, width, height, src };
  });
}

/**
 * The preview's choice from its URL's query (what previewSearch writes); a
 * missing or unreadable field takes what a new tab sees on a school day.
 * @param {string} search @returns {PreviewOptions}
 */
export function parsePreviewOptions(search) {
  const params = new URLSearchParams(search);
  const state = params.get('state') ?? '';
  return {
    state: state in DEFAULT_STATES || state.startsWith('?') ? state : 'period',
    layout: params.get('layout') || null,
    division: params.get('division') === 'MS' ? 'MS' : 'HS',
    editing: params.has('editing'),
    timer: params.has('timer'),
    soundOn: params.has('sound-on'),
  };
}

/**
 * The preview URL's query for a choice, leaving out what is already the default.
 * @param {PreviewOptions} options @returns {string}
 */
export function previewSearch(options) {
  const params = new URLSearchParams({ state: options.state });
  if (options.layout) params.set('layout', options.layout);
  if (options.division !== 'HS') params.set('division', options.division);
  if (options.editing) params.set('editing', '');
  if (options.timer) params.set('timer', '');
  if (options.soundOn) params.set('sound-on', '');
  return `?${params}`;
}

/**
 * How much to shrink a screen so it fits the box, keeping its shape; a screen
 * already smaller than the box shows at its true size.
 * @param {{ width: number, height: number }} size @param {{ width: number, height: number }} box
 */
export function fitScale(size, box) {
  return Math.min(1, box.width / size.width, box.height / size.height);
}

// @ts-check
// What the School Clock's live preview (clock-preview.html, dev server only)
// shows: the real /clock page at every size the full check covers, all at one
// state, Readouts layout, division and mode, chosen in the preview's own URL so
// a reload keeps them. Pure, so it's unit-tested; clock-preview.js is the page.
import { createClockSource } from '../clock/clock-source.js';
import { SETTINGS_KEY } from '../clock/clock-storage.js';
import { DEFAULT_STATES, MATRIX_SIZES, isDefaultState, storageSeed } from './clock-check-matrix.js';

/**
 * @typedef {{ state: string, layout: string | null, division: 'HS' | 'MS',
 *   editing: boolean, timer: boolean, soundOn: boolean }} PreviewOptions
 * `state` is a DEFAULT_STATES name or any `?at=` (and `&speed=`) query (or,
 * when it names no moment, the text as typed: see stateIsValid);
 * `layout` the Readouts' modes, big one first (null for a new tab's one);
 * the rest as clock-check's `--division`, `--editing`, `--timer` and `--sound-on`.
 * @typedef {{ label: string, width: number, height: number, src: string }} PreviewFrame
 * One frame: its size in CSS pixels (labelled as `1920x1080`) and the page it opens.
 */

/** @param {string} state a DEFAULT_STATES name or a `?at=` query */
function stateQuery(state) {
  return isDefaultState(state) ? DEFAULT_STATES[state] : state;
}

/**
 * Every frame the preview shows: the full check's sizes, each opening /clock
 * at the chosen state (none for a state that names no moment).
 * @param {Pick<PreviewOptions, 'state'>} options @returns {PreviewFrame[]}
 */
export function previewFrames(options) {
  if (!stateIsValid(options.state)) return [];
  const src = `/clock/${stateQuery(options.state)}`;
  return MATRIX_SIZES.map((label) => {
    const [width, height] = label.split('x').map(Number);
    return { label, width, height, src };
  });
}

/**
 * Whether the preview can show `state`: a DEFAULT_STATES name, or a query the
 * clock reads as a moment (a real `at=` date and time).
 * @param {string} state
 */
export function stateIsValid(state) {
  return isDefaultState(state) || createClockSource({ search: state }).simulated;
}

/**
 * How the custom state's input shows `state`: its validity message (empty
 * when valid), its aria-invalid value, and whether the "Not a moment" note is
 * hidden.
 * @param {string} state @returns {{ validity: string, ariaInvalid: 'true' | 'false', noteHidden: boolean }}
 */
export function stateDisplay(state) {
  const invalid = !stateIsValid(state);
  return { validity: invalid ? 'Not a moment the clock can show' : '', ariaInvalid: invalid ? 'true' : 'false', noteHidden: !invalid };
}

/**
 * The state `input` names: the `?at=` query in a pasted URL (`/clock/?at=…`,
 * or a full one, less any `#fragment`), or in a bare `at=…`. Anything else is
 * kept as typed: a DEFAULT_STATES name, or text that names no moment, which
 * the preview shows as invalid (stateIsValid) rather than as another state.
 * @param {string} input @returns {string}
 */
function readState(input) {
  // A pasted URL's #fragment is not part of its query.
  const url = input.includes('#') ? input.slice(0, input.indexOf('#')) : input;
  const query = url.includes('?') ? url.slice(url.indexOf('?')) : `?${url}`;
  return stateIsValid(query) ? query : input;
}

/**
 * The preview's choice from its URL's query (what previewSearch writes); a
 * missing or unreadable field takes what a new tab sees on a school day, but
 * a state that names no moment is kept (see readState).
 * @param {string} search @returns {PreviewOptions}
 */
export function parsePreviewOptions(search) {
  const params = new URLSearchParams(search);
  const state = params.get('state') || 'period';
  return {
    state: readState(state),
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

/**
 * A device with no timer running or paused (the clock then drops the timer's
 * length and name too). A frame in Timer mode starts one and saves it, so
 * each render clears it: the Timer choice alone decides.
 */
const NO_TIMER = { timerEndsAt: null, timerPausedMs: null };

/**
 * What the preview saves on the device before its frames load, as [key, value]
 * pairs for localStorage: clock-check's seed (storageSeed), with its settings
 * merged over `savedSettings` (the device's saved clock settings, as stored),
 * so the theme and the rest of what is saved show in the frames; only a timer
 * an earlier frame started is cleared (NO_TIMER).
 * @param {Pick<PreviewOptions, 'division' | 'layout'>} options @param {string | null} savedSettings
 * @returns {[string, string][]}
 */
export function previewSeed(options, savedSettings) {
  return storageSeed(options).map(([key, value]) => [key,
    key === SETTINGS_KEY ? JSON.stringify({ ...readSaved(savedSettings), ...NO_TIMER, ...JSON.parse(value) }) : value]);
}

/** Saved settings as stored, or nothing when they aren't JSON (the clock then uses its defaults). @param {string | null} saved */
function readSaved(saved) {
  try {
    return JSON.parse(saved ?? '{}');
  } catch {
    return {};
  }
}

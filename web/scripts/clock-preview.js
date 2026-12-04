// @ts-check
// The School Clock's live preview (dev server only: `npm run dev`, then open
// /scripts/clock-preview.html). It shows the real /clock page in one frame
// per size the full check covers, each at its true CSS-pixel size scaled down
// to fit, all at the state, Readouts, division and mode chosen above them.
// Every frame is the page itself, so Vite's hot reload restyles them all on a
// CSS save. The choice lives in this page's URL, so a reload keeps it.
//
// Like clock-check, it seeds the choice into the dev server's localStorage
// (the clock's settings and last used Readouts) before the frames load, so
// /clock opened elsewhere on the dev server shows it too. Unlike clock-check
// it keeps the settings already saved there (previewSeed), so a theme picked
// in any frame, or on /clock, shows in every frame.
import { LAYOUT_KEY } from '../clock/readout-layout.js';
import { SETTINGS_KEY } from '../clock/clock-storage.js';
import { DEFAULT_STATES, LAYOUTS, isDefaultState } from './clock-check-matrix.js';
import { fitScale, parsePreviewOptions, previewFrames, previewSearch, previewSeed, stateIsValid } from './clock-preview-model.js';

/** @typedef {import('./clock-preview-model.js').PreviewOptions} PreviewOptions */

const CUSTOM = 'custom';
const $ = (/** @type {string} */ id) => /** @type {any} */ (document.getElementById(id));
const controls = {
  state: /** @type {HTMLSelectElement} */ ($('state')),
  custom: /** @type {HTMLInputElement} */ ($('custom')),
  layout: /** @type {HTMLSelectElement} */ ($('layout')),
  division: /** @type {HTMLSelectElement} */ ($('division')),
  editing: /** @type {HTMLInputElement} */ ($('editing')),
  timer: /** @type {HTMLInputElement} */ ($('timer')),
  soundOn: /** @type {HTMLInputElement} */ ($('soundOn')),
};
const customLabel = $('customLabel');
const stateError = $('stateError');
const soundNote = $('soundNote');
const framesEl = $('frames');

for (const name of [...Object.keys(DEFAULT_STATES), CUSTOM]) controls.state.add(new Option(name, name));
for (const [layout] of LAYOUTS) controls.layout.add(new Option(layout ?? 'one (new tab)', layout ?? ''));

/** Shows `options` in the controls. @param {PreviewOptions} options */
function showOptions(options) {
  const custom = !isDefaultState(options.state);
  controls.state.value = custom ? CUSTOM : options.state;
  controls.custom.value = custom ? options.state : '';
  customLabel.hidden = !custom;
  // Text that names no moment shows as invalid, with no frames, rather than as another state.
  const invalid = !stateIsValid(options.state);
  controls.custom.setCustomValidity(invalid ? 'Not a moment the clock can show' : '');
  controls.custom.setAttribute('aria-invalid', String(invalid));
  stateError.hidden = !invalid;
  // A layout from the URL that isn't one of the matrix's gets its own option.
  const layout = options.layout ?? '';
  if (![...controls.layout.options].some((o) => o.value === layout)) controls.layout.add(new Option(layout, layout));
  controls.layout.value = layout;
  controls.division.value = options.division;
  controls.editing.checked = options.editing;
  controls.timer.checked = options.timer;
  controls.soundOn.checked = options.soundOn;
}

/** The choice in the controls, as the URL would say it. @returns {PreviewOptions} */
function readOptions() {
  const custom = controls.state.value === CUSTOM;
  customLabel.hidden = !custom;
  return parsePreviewOptions(previewSearch({
    state: custom ? controls.custom.value.trim() || DEFAULT_STATES.period : controls.state.value,
    layout: controls.layout.value || null,
    division: controls.division.value === 'MS' ? 'MS' : 'HS',
    editing: controls.editing.checked,
    timer: controls.timer.checked,
    soundOn: controls.soundOn.checked,
  }));
}

/** The clock's top-bar button showing `label`, if it's on screen. @param {Document} doc @param {string} label */
function topButton(doc, label) {
  return [...doc.querySelectorAll('button.clock-control')]
    .find((b) => b.querySelector('.clock-control__label')?.textContent === label && b.getClientRects().length);
}

/**
 * Puts one loaded frame in the chosen mode, the way clock-check does: the
 * first preset timer, edit mode, sound on. Turning sound on needs a click on
 * this page first (browsers start sound off until then).
 * @param {Document} doc @param {PreviewOptions} options
 */
function applyMode(doc, options) {
  if (options.timer) {
    /** @type {HTMLElement | undefined} */ (topButton(doc, 'Timer'))?.click();
    /** @type {HTMLElement | null} */ (doc.querySelector('.clock-preset'))?.click();
  }
  // Time-only states (weekend, summer, ...) hide the Readouts button: nothing to edit there.
  if (options.editing) /** @type {HTMLElement | undefined} */ (topButton(doc, 'Readouts'))?.click();
  if (options.soundOn) turnSoundOn(doc);
}

/** @param {Document} doc */
function turnSoundOn(doc) {
  const button = /** @type {HTMLElement | null} */ (doc.querySelector('.clock-sound-prompt button'));
  if (button?.getClientRects().length) button.click();
}

/** The frames' documents, once loaded. @type {Set<Document>} */
const loaded = new Set();

/**
 * Seeds the choice and (re)builds every frame at its scale.
 * @param {PreviewOptions} options
 */
function render(options) {
  // A tab layout one of the frames kept would win over the seeded one.
  sessionStorage.removeItem(LAYOUT_KEY);
  localStorage.removeItem(LAYOUT_KEY);
  for (const [key, value] of previewSeed(options, localStorage.getItem(SETTINGS_KEY))) localStorage.setItem(key, value);
  soundNote.hidden = !options.soundOn || navigator.userActivation?.hasBeenActive;
  loaded.clear();
  framesEl.replaceChildren(...previewFrames(options).map((frame) => {
    const iframe = document.createElement('iframe');
    Object.assign(iframe, { width: String(frame.width), height: String(frame.height), title: `School Clock at ${frame.label}` });
    const holder = document.createElement('div');
    holder.className = 'frame';
    holder.append(iframe);
    const figure = document.createElement('figure');
    figure.dataset.size = frame.label;
    figure.append(document.createElement('figcaption'), holder);
    // Also after Vite reloads a frame itself (a JS edit): put it back in the mode.
    iframe.addEventListener('load', () => {
      const doc = /** @type {Document} */ (iframe.contentDocument);
      applyMode(doc, options);
      loaded.add(doc);
      // A readiness signal for whatever drives this page (a browser check).
      figure.dataset.ready = 'true';
    });
    iframe.src = frame.src;
    return figure;
  }));
  fit();
}

/** Scales every frame to fit its box, labelled with its size and scale. */
function fit() {
  const box = frameBox();
  for (const figure of framesEl.children) {
    const iframe = /** @type {HTMLIFrameElement} */ (figure.querySelector('iframe'));
    const size = { width: Number(iframe.width), height: Number(iframe.height) };
    const scale = fitScale(size, box);
    iframe.style.transform = `scale(${scale})`;
    Object.assign(/** @type {HTMLElement} */ (figure.querySelector('.frame')).style, { width: `${size.width * scale}px`, height: `${size.height * scale}px` });
    /** @type {HTMLElement} */ (figure.querySelector('figcaption')).textContent = `${/** @type {HTMLElement} */ (figure).dataset.size} · ${Math.round(scale * 100)}%`;
  }
}

/** The box each frame shrinks to fit: a third of the page's width, half its height below the controls. */
function frameBox() {
  const top = /** @type {HTMLElement} */ ($('controls')).offsetHeight;
  return { width: (innerWidth - 64) / 3, height: Math.max(200, (innerHeight - top - 48) / 2 - 24) };
}

let options = parsePreviewOptions(location.search);
showOptions(options);
render(options);

controls.state.form?.addEventListener('change', () => {
  options = readOptions();
  history.replaceState(null, '', previewSearch(options));
  // Shows a pasted URL or bare at=… as the ?at= query it was read as, or marks it invalid.
  showOptions(options);
  render(options);
});
controls.state.form?.addEventListener('submit', (event) => event.preventDefault());
// After a reload sound can only start once this page has been clicked.
document.addEventListener('pointerdown', () => {
  if (!options.soundOn) return;
  soundNote.hidden = true;
  loaded.forEach(turnSoundOn);
});
addEventListener('resize', fit);

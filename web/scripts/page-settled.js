// @ts-check
// Whether the page in a browser check has settled: what the checks
// (page-check-browser.mjs's waitForSettled) wait for before measuring a page,
// in place of sleeping a fixed time (CLAUDE.md's "Wait for completion, never
// a fixed time").

/**
 * Runs in the page once per animation frame (Playwright's waitForFunction,
 * polling 'raf'), so it must not use anything outside its own body. True once
 * every element's box is where it was on the previous frame: the frame in
 * between was laid out and painted with nothing moving, so layout code run
 * from a ResizeObserver (ring-fit's) had its turn; and no font is still
 * loading (one arriving changes text sizes, and what is fitted to them); and
 * no transition or animation of colour or opacity, what axe sees, is part-way
 * (one that moves a box shows in the layout comparison; one that never ends,
 * a pulse, and one no check sees, the timer ring's tick, don't count);
 * and nothing is marked aria-busy="true", the signal for work in progress that
 * no frame shows (a fit deferred to a timer, say).
 * @param {string} token one per wait: a new token starts the comparison over
 * @returns {boolean}
 */
export function pageSettled(token) {
  const state = /** @type {{ __pageSettled?: { token: string, layout: string } }} */ (/** @type {unknown} */ (window));
  const layout = [...document.querySelectorAll('*')].map((el) => {
    const { x, y, width, height } = el.getBoundingClientRect();
    return `${x},${y},${width},${height}`;
  }).join(';');
  const previous = state.__pageSettled;
  state.__pageSettled = { token, layout };
  return previous?.token === token && previous.layout === layout
    && document.fonts.status === 'loaded'
    && !document.getAnimations().some((a) => a.playState === 'running' && a.effect
      && a.effect.getComputedTiming().endTime !== Infinity
      && /** @type {KeyframeEffect} */ (a.effect).getKeyframes().some((frame) => Object.keys(frame).some((key) => /color|opacity|visibility|filter/i.test(key))))
    && !document.querySelector('[aria-busy="true"]');
}

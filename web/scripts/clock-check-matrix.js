// @ts-check
// What the School Clock's browser check renders, and how its results read: the
// default states and sizes (clock-check.mjs), the full layout matrix, which of
// its renders get axe and the failures already ticketed (clock-check-full.mjs). Pure, so it's unit-tested;
// the browser driving is in clock-check-browser.mjs.
import { SETTINGS_KEY } from '../clock/clock-storage.js';
import { LAYOUT_KEY } from '../clock/readout-layout.js';

/** One moment per kind of state, on real 2026–27 dates (HS unless --division MS). */
export const DEFAULT_STATES = {
  period: '?at=2026-11-03T10:40',      // All Day, Period 3
  passing: '?at=2026-11-03T09:22',     // Period 1 → Period 2
  break: '?at=2026-11-03T10:15',       // Nutrition
  assembly: '?at=2026-11-18T10:30',    // HS Even Day, Chapel
  before: '?at=2026-11-03T08:00',
  after: '?at=2026-11-03T15:30',
  dayoff: '?at=2026-11-25T12:00',      // Thanksgiving Break
  weekend: '?at=2026-11-07T12:00',
  experience: '?at=2027-01-20T09:50',  // HS Experience Week
  summer: '?at=2027-07-01T12:00',
  unknown: '?at=2030-01-15T12:00',     // outside every School Year
};
export const DEFAULT_SIZES = ['1920x1080', '1440x900', '1280x720', '480x320', '390x844'];
/** Phones shorter than 390 × 844, where the stage and the agenda's three rows have least room. */
export const SHORT_PHONES = ['375x667', '360x740'];
/** Every size the full run checks (and the live preview shows): the default sizes, then the short phones. */
export const MATRIX_SIZES = [...DEFAULT_SIZES, ...SHORT_PHONES];

/** The Readouts each run (and the live preview) shows: null is a new tab's one Readout (the state's own mode). */
export const LAYOUTS = [[null, '1r'], ['countdown,clock', '2r'], ['countdown,clock,countup', '3r']];

/**
 * @typedef {{ layout: string | null, editing: boolean, timer: boolean, soundOn: boolean }} Config
 * What a render shows besides its state and size: the Readouts' modes, big one
 * first (null for a new tab's one), edit mode, the timer, sound already on.
 * @typedef {{ name: string, config: Config, states: string[], sizes: string[] }} Run
 * One clock-check pass: this config, every state at every size.
 * @typedef {{ config: Config, state: string, size: string }} Render
 */

/**
 * Every combination where layout bugs have hidden: one, two and three
 * Readouts × edit mode × the timer × the sound prompt, each at every default
 * state and every default size plus the short phones. The date outside every
 * School Year shows only the time (no layout, edit mode or timer), so it runs
 * once per sound setting instead of under each of those.
 * @returns {Run[]}
 */
export function fullMatrix() {
  const sizes = MATRIX_SIZES;
  const states = Object.keys(DEFAULT_STATES).filter((s) => s !== 'unknown');
  /** @type {Run[]} */
  const runs = [];
  for (const soundOn of [false, true]) {
    const sound = soundOn ? '-soundon' : '';
    for (const [layout, label] of LAYOUTS) {
      for (const editing of [false, true]) {
        for (const timer of [false, true]) {
          const name = `${label}${editing ? '-edit' : ''}${timer ? '-timer' : ''}${sound}`;
          runs.push({ name, config: { layout, editing, timer, soundOn }, states, sizes });
        }
      }
    }
    runs.push({ name: `time-only${sound}`, config: { layout: null, editing: false, timer: false, soundOn }, states: ['unknown'], sizes });
  }
  return runs;
}

/**
 * @typedef {Partial<Omit<Config, 'layout'>> & { layouts?: (string | null)[], states?: string[], sizes?: string[] }} Match
 * Which renders a known failure covers: each named field must match (a
 * Config's flag, or one of a list of layouts, states or sizes), and a field
 * left out matches any value.
 * @typedef {{ ticket: number, match: Match }} KnownFailure
 */

/**
 * Failures already ticketed, which the full run reports as known instead of
 * failing on. Each must match exactly the renders that fail: one that starts
 * passing fails the run, so a fix shows up here and its entry is removed.
 * @type {KnownFailure[]}
 */
export const KNOWN_FAILURES = [];

/**
 * Sizes where the ring check asks for less than ring-fit's RING_GAP. At
 * 480 x 320 the ring keeps below the top bar and comes a few px from the
 * "Timer" and "Bells" buttons and from a side Readout's value: Eric accepts
 * that closeness on so small a phone (ticket 60, closed won't do), so there
 * the ring only has to not overlap them.
 * @type {Record<string, number>}
 */
export const RING_GAPS = { '480x320': 0 };

/**
 * The gap the ring check asks for at a size (`'480x320'`), or undefined for ring-fit's own.
 * @param {string} size
 */
export function ringGapAt(size) {
  return RING_GAPS[size];
}

/** A Config's on/off fields, which a Match names as is. @type {('editing' | 'timer' | 'soundOn')[]} */
const FLAGS = ['editing', 'timer', 'soundOn'];

/**
 * Whether `match` covers `render`.
 * @param {Render} render @param {Match} match
 */
function covers({ config, state, size }, match) {
  return (match.layouts === undefined || match.layouts.includes(config.layout))
    && FLAGS.every((flag) => match[flag] === undefined || match[flag] === config[flag])
    && (match.states === undefined || match.states.includes(state))
    && (match.sizes === undefined || match.sizes.includes(size));
}

/**
 * How a checked render counts in the full run: passed, a ticketed failure
 * (known), a ticketed failure that now passes (stale), or unexpected.
 * @param {Render & { ok: boolean }} render @param {KnownFailure[]} [known]
 * @returns {{ outcome: 'passed' | 'unexpected' } | { outcome: 'known' | 'stale', ticket: number }}
 */
export function classify(render, known = KNOWN_FAILURES) {
  const entry = known.find((k) => covers(render, k.match));
  if (entry) return { outcome: render.ok ? 'stale' : 'known', ticket: entry.ticket };
  return { outcome: render.ok ? 'passed' : 'unexpected' };
}

/**
 * The full run's options: `--jobs N`, how many pages render at a time (6
 * unless given). Anything but a positive whole number would start no pages and
 * pass having checked nothing, so it throws instead.
 * @param {string[]} argv @returns {{ jobs: number }}
 */
export function parseFullArgs(argv) {
  let jobs = 6;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] !== '--jobs') throw new Error(`Unknown option ${argv[i]}`);
    const value = argv[++i];
    jobs = Number(value);
    if (!/^\d+$/.test(value ?? '') || jobs < 1) throw new Error(`--jobs takes a positive whole number, not ${value ?? 'nothing'}`);
  }
  return { jobs };
}

/**
 * Whether the full run fails: on any unexpected or stale render, or when it
 * checked no renders at all (nothing checked is not a pass).
 * @param {{ outcome: string }[]} results
 */
export function fullRunFailed(results) {
  return !results.length || results.some((r) => r.outcome === 'unexpected' || r.outcome === 'stale');
}

/**
 * What went wrong in one checked render, one phrase per problem (none when it's clean).
 * @param {{ scroll: { x: boolean, y: boolean },
 *   stage: { fits: boolean, above: number, below: number } | null,
 *   agenda: { reachable: boolean, listHeight: number, rowBottom: number, listBottom: number, visible: number } | null,
 *   overlaps: string[], errors: string[], violations: string[] }} r
 * @returns {string[]}
 */
export function describeFailure(r) {
  return [
    r.scroll.x && 'scrolls sideways',
    r.scroll.y && 'scrolls down',
    r.agenda?.reachable === false && `agenda's last row out of reach (list ${r.agenda.listHeight}px tall, row bottom ${Math.round(r.agenda.rowBottom)}, list bottom ${Math.round(r.agenda.listBottom)}, visible height ${r.agenda.visible})`,
    r.stage?.fits === false && `stage spills out of its row (${r.stage.above}px above, ${r.stage.below}px below)`,
    r.overlaps.length > 0 && `ring overlaps ${r.overlaps.join(', ')}`,
    ...r.errors,
    ...r.violations,
  ].filter((why) => typeof why === 'string');
}

/**
 * What a render saves on the device before the page loads, as [key, value]
 * pairs for localStorage: the division, with the first-visit theme tip already
 * seen (so the page shows the state itself) and any other `settings` over
 * them, and the Readouts' modes as the last used layout (none for a new tab's
 * one Readout). clock-check and the live preview both seed from this.
 * @param {{ division: string, layout: string | null, settings?: object }} options
 * @returns {[string, string][]}
 */
export function storageSeed({ division, layout, settings = {} }) {
  /** @type {[string, string][]} */
  const seed = [[SETTINGS_KEY, JSON.stringify({ division, themeHint: false, ...settings })]];
  if (layout) seed.push([LAYOUT_KEY, JSON.stringify({ readouts: layout.split(',').map((mode) => ({ mode })) })]);
  return seed;
}

/**
 * The phone and the desktop size the full run runs axe at: the default
 * sizes' phone and their largest desktop.
 */
export const AXE_SIZES = ['390x844', '1920x1080'];

/** A new tab's clock: one Readout, no edit mode or timer, the sound prompt showing. @type {Config} */
const PLAIN = { layout: null, editing: false, timer: false, soundOn: false };

/** The state each UI mode is sampled in: a period, where everything a mode shows is on screen. */
const MODE_STATE = 'period';

/**
 * Whether the full run runs axe on `render`. Most axe rules read what is in
 * the DOM, not the screen size, so the same state at seven sizes mostly
 * repeats one result. What can vary is contrast and the elements shown only at
 * some sizes or in some modes, so the sample keeps those: every state as a new
 * tab shows it (one Readout, the sound prompt showing) at one phone and one
 * desktop size (AXE_SIZES), and each UI mode alone (edit mode, the timer,
 * sound already on, each Readouts layout) during a period at those two sizes.
 * Every render still gets every layout check.
 * @param {Render} render @returns {boolean}
 */
export function axeSampled({ config, state, size }) {
  const changed = /** @type {(keyof Config)[]} */ (Object.keys(PLAIN)).filter((field) => config[field] !== PLAIN[field]);
  return AXE_SIZES.includes(size) && (changed.length === 0 || (changed.length === 1 && state === MODE_STATE));
}

/**
 * What the full run checks of `run` at `size` (`'390x844'`): each of its
 * states by name, the `?at=` query that opens it, and whether axe runs on that
 * render (axeSampled).
 * @param {Run} run @param {string} size @returns {{ name: string, query: string, axe: boolean }[]}
 */
export function statesToCheck(run, size) {
  return run.states.map((name) => ({
    name,
    query: DEFAULT_STATES[/** @type {keyof typeof DEFAULT_STATES} */ (name)],
    axe: axeSampled({ config: run.config, state: name, size }),
  }));
}

/**
 * Whether `name` is one of DEFAULT_STATES' own names (not one it inherits, such
 * as toString or constructor, which `in` would also match).
 * @param {string} name @returns {name is keyof typeof DEFAULT_STATES}
 */
export function isDefaultState(name) {
  return Object.hasOwn(DEFAULT_STATES, name);
}

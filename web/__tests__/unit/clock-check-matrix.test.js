import { describe, it, expect } from 'vitest';
import { fullMatrix, describeFailure, classify, KNOWN_FAILURES, parseFullArgs, fullRunFailed, ringGapAt, storageSeed, axeSampled, LAYOUTS, statesToCheck, isDefaultState } from '../../scripts/clock-check-matrix.js';
import { createSettingsStore } from '../../clock/clock-storage.js';
import { createLayoutStore } from '../../clock/readout-layout.js';

/** One string per config, so configs (and renders) compare by value. */
const keyOf = ({ layout, editing, timer, soundOn }) => `${layout}|${editing}|${timer}|${soundOn}`;

describe('fullMatrix', () => {
  const runs = fullMatrix();
  const renders = runs.flatMap((run) => run.states.flatMap((state) => run.sizes.map((size) => ({ config: run.config, state, size }))));

  it('crosses one, two and three Readouts with edit mode, the timer and the sound prompt', () => {
    const configs = new Set(runs.map((r) => keyOf(r.config)));
    for (const layout of [null, 'countdown,clock', 'countdown,clock,countup']) {
      for (const editing of [false, true]) {
        for (const timer of [false, true]) {
          for (const soundOn of [false, true]) expect(configs.has(keyOf({ layout, editing, timer, soundOn }))).toBe(true);
        }
      }
    }
  });

  it('checks every school state at the default sizes and the two short phones', () => {
    const period = renders.filter((r) => r.state === 'period' && keyOf(r.config) === keyOf({ layout: null, editing: false, timer: false, soundOn: false }));
    expect(period.map((r) => r.size).sort()).toEqual(
      ['1280x720', '1440x900', '1920x1080', '360x740', '375x667', '390x844', '480x320'],
    );
  });

  it('checks the unknown date (time only) once per sound setting and size, since it shows no layout, edit mode or timer', () => {
    const unknown = renders.filter((r) => r.state === 'unknown');
    expect(unknown).toHaveLength(2 * 7);
    expect(new Set(unknown.map((r) => r.config.soundOn))).toEqual(new Set([false, true]));
  });

  it('never checks the same render twice', () => {
    const keys = renders.map((r) => `${keyOf(r.config)}|${r.state}|${r.size}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(renders).toHaveLength(10 * 24 * 7 + 14);
  });

  it('names each run uniquely, for its screenshots', () => {
    const names = runs.map((r) => r.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain('3r-edit-timer-soundon');
    expect(names).toContain('1r');
  });
});

describe('axeSampled', () => {
  const renders = fullMatrix().flatMap((run) => run.states.flatMap((state) => run.sizes.map((size) => ({ config: run.config, state, size }))));
  const sampled = renders.filter(axeSampled);
  const width = (size) => Number(size.split('x')[0]);
  const isPhone = (r) => width(r.size) < 600;
  const isDesktop = (r) => width(r.size) >= 1280;
  const plain = { layout: null, editing: false, timer: false, soundOn: false };

  it('runs axe on every state, as a new tab shows it (sound prompt showing), at a phone size and at a desktop size', () => {
    const newTab = sampled.filter((r) => keyOf(r.config) === keyOf(plain));
    for (const state of new Set(renders.map((r) => r.state))) {
      expect(newTab.some((r) => r.state === state && isPhone(r)), `${state} on a phone`).toBe(true);
      expect(newTab.some((r) => r.state === state && isDesktop(r)), `${state} on a desktop`).toBe(true);
    }
  });

  it('runs axe at just one phone size and one desktop size', () => {
    const sizes = [...new Set(sampled.map((r) => r.size))];
    expect(sizes.filter((size) => isPhone({ size }))).toHaveLength(1);
    expect(sizes.filter((size) => isDesktop({ size }))).toHaveLength(1);
    expect(sizes).toHaveLength(2);
  });

  it('samples each UI mode alone, not combined with another, which repeats what each shows', () => {
    const modesOn = (config) => Object.keys(plain).filter((field) => config[field] !== plain[field]).length;
    expect(sampled.every((r) => modesOn(r.config) <= 1)).toBe(true);
  });

  // Each UI mode, during a period, where everything it shows is on screen.
  it.each([
    ['edit mode', { editing: true }],
    ['the timer', { timer: true }],
    ['the sound prompt showing', { soundOn: false }],
    ['sound already on (no sound prompt)', { soundOn: true }],
    ...LAYOUTS.map(([layout, label]) => [`${label} Readouts`, { layout }]),
  ])('runs axe on %s at least once, during a period', (_, mode) => {
    const inMode = (r) => Object.entries(mode).every(([field, value]) => r.config[field] === value);
    expect(sampled.some((r) => inMode(r) && r.state === 'period')).toBe(true);
  });
});

describe('describeFailure', () => {
  const clean = { scroll: { x: false, y: false }, stage: { fits: true, above: 0, below: 0 }, agenda: null, overlaps: [], errors: [], violations: [] };

  it('says nothing for a clean render', () => {
    expect(describeFailure(clean)).toEqual([]);
  });

  it('names every problem a render has', () => {
    expect(describeFailure({
      scroll: { x: true, y: true },
      stage: { fits: false, above: 12, below: 3 },
      agenda: { reachable: false, listHeight: 25, rowBottom: 700.4, listBottom: 690.6, visible: 667 },
      overlaps: ['Day Label', 'small Readout 1'],
      errors: ['boom'],
      violations: ['color-contrast: 2 node(s)'],
    })).toEqual([
      'scrolls sideways', 'scrolls down',
      "agenda's last row out of reach (list 25px tall, row bottom 700, list bottom 691, visible height 667)",
      'stage spills out of its row (12px above, 3px below)',
      'ring overlaps Day Label, small Readout 1', 'boom', 'color-contrast: 2 node(s)',
    ]);
  });
});

describe('classify', () => {
  const config = { layout: 'countdown,clock', editing: true, timer: false, soundOn: false };
  const render = { config, state: 'period', size: '375x667' };
  const known = [{ ticket: 52, match: { editing: true, sizes: ['375x667'], states: ['period', 'before'] } }];

  it('passes a clean render nobody expects to fail', () => {
    expect(classify({ ...render, size: '390x844', ok: true }, known)).toEqual({ outcome: 'passed' });
  });

  it('reports a ticketed failure as known, naming its ticket', () => {
    expect(classify({ ...render, ok: false }, known)).toEqual({ outcome: 'known', ticket: 52 });
  });

  it('reports a ticketed failure that now passes as stale, so the list is kept true', () => {
    expect(classify({ ...render, state: 'before', ok: true }, known)).toEqual({ outcome: 'stale', ticket: 52 });
  });

  it('reports any other failure as unexpected', () => {
    expect(classify({ ...render, config: { ...config, editing: false }, ok: false }, known)).toEqual({ outcome: 'unexpected' });
    expect(classify({ ...render, state: 'after', ok: false }, known)).toEqual({ outcome: 'unexpected' });
  });

  it('matches every field a known failure names, and any value of the ones it leaves out', () => {
    const exact = [{ ticket: 52, match: { layouts: ['countdown,clock,countup'], editing: false, timer: false, soundOn: false, states: ['before'], sizes: ['375x667'] } }];
    const three = { layout: 'countdown,clock,countup', editing: false, timer: false, soundOn: false };
    const at = (change) => ({ config: { ...three, ...change }, state: 'before', size: '375x667', ok: false });
    expect(classify(at({}), exact).outcome).toBe('known');
    expect(classify(at({ layout: null }), exact).outcome).toBe('unexpected');
    expect(classify(at({ editing: true }), exact).outcome).toBe('unexpected');
    expect(classify(at({ timer: true }), exact).outcome).toBe('unexpected');
    expect(classify(at({ soundOn: true }), exact).outcome).toBe('unexpected');
  });
});

describe('KNOWN_FAILURES', () => {
  it('are each owned by a ticket', () => {
    for (const known of KNOWN_FAILURES) expect(known.ticket).toEqual(expect.any(Number));
  });
});

describe('ringGapAt', () => {
  it('asks only for no overlap at 480 x 320 (ticket 60, accepted)', () => {
    expect(ringGapAt('480x320')).toBe(0);
  });

  it("leaves every other size to ring-fit's gap", () => {
    expect(ringGapAt('1920x1080')).toBeUndefined();
  });
});

describe('parseFullArgs', () => {
  it('runs 6 pages at a time by default', () => {
    expect(parseFullArgs([])).toEqual({ jobs: 6 });
  });

  it('takes --jobs as a positive whole number', () => {
    expect(parseFullArgs(['--jobs', '3'])).toEqual({ jobs: 3 });
  });

  it.each([[['--jobs', 'abc']], [['--jobs', '0']], [['--jobs', '-2']], [['--jobs', '1.5']], [['--jobs']]])(
    'refuses %j, which would start no pages', (argv) => {
      expect(() => parseFullArgs(argv)).toThrow(/--jobs takes a positive whole number/);
    },
  );

  it('refuses an unknown option', () => {
    expect(() => parseFullArgs(['--job', '3'])).toThrow(/Unknown option --job/);
  });
});

describe('fullRunFailed', () => {
  it('fails a run that checked no renders', () => {
    expect(fullRunFailed([])).toBe(true);
  });

  it('passes a run of passed and known renders', () => {
    expect(fullRunFailed([{ outcome: 'passed' }, { outcome: 'known', ticket: 52 }])).toBe(false);
  });

  it('fails on any unexpected or stale render', () => {
    expect(fullRunFailed([{ outcome: 'passed' }, { outcome: 'unexpected' }])).toBe(true);
    expect(fullRunFailed([{ outcome: 'passed' }, { outcome: 'stale', ticket: 53 }])).toBe(true);
  });
});

describe('storageSeed', () => {
  /** A device's storage holding just the seed. */
  const deviceWith = (seed) => {
    const saved = new Map(seed);
    return { getItem: (key) => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) };
  };
  const emptyTab = { getItem: () => null, setItem: () => {} };

  it('saves the division and skips the first-visit theme tip, so the page shows the state itself', () => {
    const settings = createSettingsStore(deviceWith(storageSeed({ division: 'MS', layout: null }))).load();
    expect(settings.division).toBe('MS');
    expect(settings.themeHint).toBe(false);
  });

  it('saves the chosen Readouts as the last used layout, big one first', () => {
    const layout = createLayoutStore({ session: emptyTab, local: deviceWith(storageSeed({ division: 'HS', layout: 'countdown,clock' })) }).load();
    expect(layout).toEqual({ readouts: [{ mode: 'countdown' }, { mode: 'clock' }] });
  });

  it('saves no layout for a new tab\'s one Readout', () => {
    const layout = createLayoutStore({ session: emptyTab, local: deviceWith(storageSeed({ division: 'HS', layout: null })) }).load();
    expect(layout).toBeNull();
  });

  it('adds any other settings over the seeded ones', () => {
    const settings = createSettingsStore(deviceWith(storageSeed({ division: 'HS', layout: null, settings: { use24Hour: true } }))).load();
    expect(settings.use24Hour).toBe(true);
  });
});

describe('statesToCheck', () => {
  const run = (name) => fullMatrix().find((r) => r.name === name);

  it("opens each of a run's states at its moment, with axe at a sampled size", () => {
    expect(statesToCheck(run('1r'), '390x844').slice(0, 2)).toEqual([
      { name: 'period', query: '?at=2026-11-03T10:40', axe: true },
      { name: 'passing', query: '?at=2026-11-03T09:22', axe: true },
    ]);
  });

  it('runs no axe at a size outside the sample', () => {
    expect(statesToCheck(run('1r'), '480x320').map((s) => s.axe)).toEqual(run('1r').states.map(() => false));
  });

  it('runs axe on a UI mode only during a period', () => {
    const states = statesToCheck(run('1r-edit'), '1920x1080');
    expect(states.filter((s) => s.axe).map((s) => s.name)).toEqual(['period']);
    expect(states.map((s) => s.name)).toEqual(run('1r-edit').states);
  });
});

describe('isDefaultState', () => {
  it('names each default state', () => {
    expect(['period', 'passing', 'unknown'].map(isDefaultState)).toEqual([true, true, true]);
  });

  it.each(['toString', 'constructor', 'hasOwnProperty', '__proto__', 'lunchtime', '?at=2026-11-03T10:40'])(
    'does not take %s, which is not one of them, for a default state', (name) => {
      expect(isDefaultState(name)).toBe(false);
    });
});

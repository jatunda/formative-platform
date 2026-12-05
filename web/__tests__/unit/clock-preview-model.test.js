import { describe, it, expect } from 'vitest';
import { previewFrames, parsePreviewOptions, previewSearch, fitScale, stateIsValid, previewSeed, stateDisplay } from '../../scripts/clock-preview-model.js';
import { createSettingsStore, SETTINGS_KEY } from '../../clock/clock-storage.js';
import { createLayoutStore } from '../../clock/readout-layout.js';

describe('previewFrames', () => {
  it('shows the clock at the default sizes and the two short phones, each at its true size', () => {
    const frames = previewFrames(parsePreviewOptions(''));
    expect(frames.map((f) => [f.label, f.width, f.height])).toEqual([
      ['1920x1080', 1920, 1080], ['1440x900', 1440, 900], ['1280x720', 1280, 720], ['480x320', 480, 320],
      ['390x844', 390, 844], ['375x667', 375, 667], ['360x740', 360, 740],
    ]);
  });

  it('opens every frame on the real /clock page at the chosen state, a Period when none is chosen', () => {
    expect(new Set(previewFrames(parsePreviewOptions('')).map((f) => f.src))).toEqual(new Set(['/clock/?at=2026-11-03T10:40']));
  });

  it('opens a default state by its name', () => {
    expect(previewFrames(parsePreviewOptions('?state=passing'))[0].src).toBe('/clock/?at=2026-11-03T09:22');
  });

  it('opens any ?at= (and &speed=) URL as a custom state', () => {
    const search = `?state=${encodeURIComponent('?at=2026-11-18T10:30&speed=60')}`;
    expect(previewFrames(parsePreviewOptions(search))[0].src).toBe('/clock/?at=2026-11-18T10:30&speed=60');
  });

  it.each(['/clock/?at=2026-11-18T10:30&speed=60', 'http://localhost:5173/clock/?at=2026-11-18T10:30&speed=60'])(
    'opens a custom state pasted as a URL, %s, at its query', (pasted) => {
      expect(previewFrames(parsePreviewOptions(`?state=${encodeURIComponent(pasted)}`))[0].src)
        .toBe('/clock/?at=2026-11-18T10:30&speed=60');
    });

  it.each(['lunchtime', '?at=2026-13-45T10:30', 'at=tomorrow', 'toString', 'constructor'])(
    'keeps %s, which names no moment, as typed, marks it invalid and opens no frames', (typed) => {
      const options = parsePreviewOptions(`?state=${encodeURIComponent(typed)}`);
      expect([options.state, stateIsValid(options.state), previewFrames(options)]).toEqual([typed, false, []]);
    });

  it('reads a ?at= query whatever order its fields come in', () => {
    const options = parsePreviewOptions(`?state=${encodeURIComponent('?speed=60&at=2026-11-18T10:30')}`);
    expect([stateIsValid(options.state), previewFrames(options)[0].src]).toEqual([true, '/clock/?speed=60&at=2026-11-18T10:30']);
  });

  it('marks a default state, or a ?at= that names a moment, valid', () => {
    expect([stateIsValid('passing'), stateIsValid('?at=2026-11-18T10:30')]).toEqual([true, true]);
  });

  it.each([
    ['https://x/clock?at=2026-11-18T10:30#frag', '/clock/?at=2026-11-18T10:30'],
    ['/clock/?at=2026-11-18T10:30&speed=60#top', '/clock/?at=2026-11-18T10:30&speed=60'],
    ['at=2026-11-18T10:30#', '/clock/?at=2026-11-18T10:30'],
  ])('opens a custom state pasted with a #fragment, %s, at its query without the fragment', (pasted, src) => {
    const options = parsePreviewOptions(`?state=${encodeURIComponent(pasted)}`);
    expect([stateIsValid(options.state), previewFrames(options)[0]?.src]).toEqual([true, src]);
  });

  it('opens a custom state typed without its ?, as at=…', () => {
    expect(previewFrames(parsePreviewOptions(`?state=${encodeURIComponent('at=2026-11-18T10:30')}`))[0].src)
      .toBe('/clock/?at=2026-11-18T10:30');
  });
});

describe('stateDisplay', () => {
  it.each(['lunchtime', '?at=2026-13-45T10:30', 'toString'])(
    'marks %s, which names no moment, invalid: a validity message, aria-invalid and the note shown', (state) => {
      expect(stateDisplay(state)).toEqual({ validity: expect.stringMatching(/\S/), ariaInvalid: 'true', noteHidden: false });
    });

  it.each(['period', '?at=2026-11-18T10:30'])('shows %s, a moment, as valid, with the note hidden', (state) => {
    expect(stateDisplay(state)).toEqual({ validity: '', ariaInvalid: 'false', noteHidden: true });
  });
});

describe('preview options in the URL', () => {
  it('start as a new tab sees a Period: one Readout, HS, no edit mode, timer or sound', () => {
    expect(parsePreviewOptions('')).toEqual({ state: 'period', layout: null, division: 'HS', editing: false, timer: false, soundOn: false });
  });

  it('survive a reload: the URL a choice writes reads back as that choice', () => {
    const chosen = { state: '?at=2026-11-18T10:30&speed=60', layout: 'countdown,clock,countup', division: 'MS', editing: true, timer: true, soundOn: true };
    expect(parsePreviewOptions(previewSearch(chosen))).toEqual(chosen);
  });

  it('read an empty state as a Period, as a new tab sees', () => {
    expect(parsePreviewOptions('?state=').state).toBe('period');
  });

  it('survive a reload when nothing is chosen', () => {
    const fresh = { state: 'period', layout: null, division: 'HS', editing: false, timer: false, soundOn: false };
    expect(parsePreviewOptions(previewSearch(fresh))).toEqual(fresh);
  });

  it.each(['editing', 'timer', 'soundOn'])('keep %s on its own', (mode) => {
    const chosen = { state: 'period', layout: null, division: 'HS', editing: false, timer: false, soundOn: false, [mode]: true };
    expect(parsePreviewOptions(previewSearch(chosen))).toEqual(chosen);
  });
});

describe('previewSeed', () => {
  /** The settings and last used Readouts /clock loads on a device that already saved `saved`, after the preview seeds `options` over them. */
  const seeded = (options, saved) => {
    const device = new Map(saved === undefined ? [] : [[SETTINGS_KEY, saved]]);
    for (const [key, value] of previewSeed(options, device.get(SETTINGS_KEY) ?? null)) device.set(key, value);
    const local = { getItem: (key) => device.get(key) ?? null, setItem: (key, value) => device.set(key, value) };
    return {
      settings: createSettingsStore(local).load(),
      layout: createLayoutStore({ session: { getItem: () => null, setItem: () => {} }, local }).load(),
    };
  };
  const options = { ...parsePreviewOptions('?division=MS'), layout: null };

  it('keeps the theme and the other settings already saved, so a non-default theme can be previewed', () => {
    const { settings } = seeded(options, JSON.stringify({ division: 'HS', theme: 'vesper', fontSwap: 'serif', flipped: true, use24Hour: true }));
    expect(settings).toMatchObject({ theme: 'vesper', fontSwap: 'serif', flipped: true, use24Hour: true });
  });

  it('puts the chosen division over the saved one, with the first-visit theme tip seen', () => {
    const { settings } = seeded(options, JSON.stringify({ division: 'HS', themeHint: true }));
    expect(settings).toMatchObject({ division: 'MS', themeHint: false });
  });

  it('seeds the chosen Readouts as the last used layout', () => {
    const { layout } = seeded({ ...options, layout: 'countdown,clock' }, undefined);
    expect(layout.readouts.map((r) => r.mode)).toEqual(['countdown', 'clock']);
  });

  it("drops a timer an earlier frame started, so the Timer choice alone decides whether one runs", () => {
    const saved = { timerEndsAt: Date.now() + 60_000, timerTotalMs: 300_000, timerName: 'Quiz', timerPausedMs: null };
    const paused = { timerEndsAt: null, timerTotalMs: 300_000, timerName: null, timerPausedMs: 120_000 };
    for (const timer of [saved, paused]) {
      const { settings } = seeded(options, JSON.stringify({ theme: 'vesper', ...timer }));
      expect(settings).toMatchObject({ theme: 'vesper', timerEndsAt: null, timerTotalMs: null, timerName: null, timerPausedMs: null });
    }
  });

  it.each(['not json', '[1,2]', 'null'])('seeds the choice alone over saved settings it cannot read (%s)', (saved) => {
    const { settings } = seeded(options, saved);
    expect(settings).toMatchObject({ division: 'MS', themeHint: false, theme: 'slate' });
  });
});

describe('fitScale', () => {
  it('shrinks a wide screen until its width fits the box', () => {
    expect(fitScale({ width: 1920, height: 1080 }, { width: 480, height: 400 })).toBe(0.25);
  });

  it('shrinks a tall phone until its height fits the box', () => {
    expect(fitScale({ width: 390, height: 844 }, { width: 480, height: 422 })).toBe(0.5);
  });

  it('never enlarges a screen smaller than the box', () => {
    expect(fitScale({ width: 480, height: 320 }, { width: 960, height: 640 })).toBe(1);
  });
});

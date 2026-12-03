import { describe, it, expect } from 'vitest';
import { previewFrames, parsePreviewOptions, previewSearch, fitScale } from '../../scripts/clock-preview-model.js';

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

  it('falls back to a Period for a state that is neither a default state\'s name nor a ?at= URL', () => {
    expect(parsePreviewOptions('?state=lunchtime').state).toBe('period');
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

  it('survive a reload when nothing is chosen', () => {
    const fresh = { state: 'period', layout: null, division: 'HS', editing: false, timer: false, soundOn: false };
    expect(parsePreviewOptions(previewSearch(fresh))).toEqual(fresh);
  });

  it.each(['editing', 'timer', 'soundOn'])('keep %s on its own', (mode) => {
    const chosen = { state: 'period', layout: null, division: 'HS', editing: false, timer: false, soundOn: false, [mode]: true };
    expect(parsePreviewOptions(previewSearch(chosen))).toEqual(chosen);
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

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { pageSettled } from '../../scripts/page-settled.js';

// pageSettled runs in the checked page once per animation frame (Playwright's
// waitForFunction with polling 'raf'); each call here stands for one frame.
// jsdom does no layout, so a test moves an element by giving it a box.

/** Gives `el` the box getBoundingClientRect reports from now on. */
function place(el, { x = 0, y = 0, width = 10, height = 10 } = {}) {
  el.getBoundingClientRect = () => /** @type {DOMRect} */ ({ x, y, width, height, top: y, left: x, right: x + width, bottom: y + height });
}

/** A running animation of `property` that ends at `endTime` (ms), as getAnimations() lists it. */
function running(endTime, property) {
  return { playState: 'running', effect: { getComputedTiming: () => ({ endTime }), getKeyframes: () => [{ offset: 0, [property]: 'a' }, { offset: 1, [property]: 'b' }] } };
}

let fonts;
let animations;

beforeEach(() => {
  document.body.innerHTML = '<main><p>Hello</p></main>';
  place(document.querySelector('p'));
  fonts = { status: 'loaded' };
  animations = [];
  Object.defineProperty(document, 'fonts', { configurable: true, get: () => fonts });
  document.getAnimations = () => animations;
});

afterEach(() => {
  delete document.fonts;
  delete document.getAnimations;
});

describe('pageSettled', () => {
  it('settles on the next frame when nothing changed since the last', () => {
    expect(pageSettled('a')).toBe(false);
    expect(pageSettled('a')).toBe(true);
  });

  it('waits while anything still moves from one frame to the next', () => {
    const p = document.querySelector('p');
    pageSettled('b');
    place(p, { width: 20 });
    expect(pageSettled('b')).toBe(false);
    place(p, { width: 20, y: 5 });
    expect(pageSettled('b')).toBe(false);
    place(p, { width: 20, y: 5, height: 30 });
    expect(pageSettled('b')).toBe(false);
    expect(pageSettled('b')).toBe(true);
  });

  it('starts over for a new wait, so a page settled before a click is not taken as settled after it', () => {
    pageSettled('c');
    expect(pageSettled('c')).toBe(true);
    expect(pageSettled('d')).toBe(false);
  });

  it('waits while a font is still loading', () => {
    fonts.status = 'loading';
    pageSettled('e');
    expect(pageSettled('e')).toBe(false);
    fonts.status = 'loaded';
    expect(pageSettled('e')).toBe(true);
  });

  it('waits while a transition or animation runs (a colour fading in moves no box, but axe would see it half-way)', () => {
    const fade = running(300, 'background-color');
    animations = [fade];
    pageSettled('f');
    expect(pageSettled('f')).toBe(false);
    fade.playState = 'finished';
    expect(pageSettled('f')).toBe(true);
  });

  it('does not wait for an animation that never ends (a pulse)', () => {
    animations = [running(Infinity, 'opacity')];
    pageSettled('g');
    expect(pageSettled('g')).toBe(true);
  });

  it('does not wait for an animation with no effect to play', () => {
    animations = [{ playState: 'running', effect: null }];
    pageSettled('h');
    expect(pageSettled('h')).toBe(true);
  });

  it('waits while the page marks work in progress with aria-busy, its signal for work no frame shows', () => {
    const main = document.querySelector('main');
    main.setAttribute('aria-busy', 'true');
    pageSettled('i');
    expect(pageSettled('i')).toBe(false);
    main.setAttribute('aria-busy', 'false');
    expect(pageSettled('i')).toBe(true);
  });

  it("does not wait for a transition no check sees: the timer ring's tick, restarted every second", () => {
    animations = [running(1000, 'strokeDasharray')];
    pageSettled('j');
    expect(pageSettled('j')).toBe(true);
  });
});

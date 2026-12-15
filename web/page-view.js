// @ts-check
// The Page viewer. It reads over REST, not the Firebase SDK
// (docs/adr/0015): it reads once on load, so the SDK download and its live
// connection would be pure overhead.
import { restRead } from './database-rest.js';
import { renderContent } from './content-renderer.js';
import { mountQuestionEmbeds } from './question-embed.js';
import { PAGE_NOT_FOUND } from './constants.js';

/** @typedef {import('./database-rest.js').DatabaseRead} DatabaseRead */

/**
 * Extract the Slug from a /p/<slug> URL path.
 * @param {string} pathname
 * @returns {string | null}
 */
export function getSlugFromPath(pathname) {
  const match = pathname.match(/\/p\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : null;
}

/**
 * Resolve the URL's Slug (`slugIndex/<slug>`) and render its Page
 * (`pages/<id>`), then mount the Page's embedded Questions, all through one
 * read function.
 * @param {DatabaseRead} read
 */
export async function initializePage(read) {
  const contentEl = /** @type {HTMLElement} */ (document.getElementById('content'));
  // The production /p/<slug> path is served by the pageSSR Cloud Function,
  // never by this static file directly - the ?slug= fallback exists so this
  // same page-view.html can be opened directly for local dev/testing, where
  // there's no server-side rewrite to produce a /p/<slug> path at all.
  const slug = getSlugFromPath(window.location.pathname)
    || new URLSearchParams(window.location.search).get('slug');

  const pageId = slug && await read(['slugIndex', slug]);
  if (!pageId) {
    contentEl.textContent = PAGE_NOT_FOUND;
    return;
  }

  renderContent(await read(['pages', pageId]), contentEl);
  await mountQuestionEmbeds(contentEl, read);
}

// Only run automatically when actually loaded on a page with a #content
// element - importing this module elsewhere (tests) never triggers real
// database reads or DOM side effects on its own.
if (document.getElementById('content')) {
  initializePage(restRead({ fetch, hostname: window.location.hostname }));
}

// @ts-check
// The Pages list: each Page's title and URL slugs, sorted by the column the
// teacher chose. Pure: the page reads the database and draws the rows.

import { slugsByEntity } from './slug-index.js';
import { UNTITLED_PAGE_LOWERCASE } from './constants.js';
import { ASCENDING, compareLinks, compareText, createListChoicesStore, sortRows } from './list-rules.js';

/**
 * @typedef {{ title?: string }} PageData
 * @typedef {{ id: string, title: string, slugs: string[] }} PageRow
 *   `title` is what the list shows.
 */

/**
 * The rows of the Pages list, sorted.
 * @param {{ pages: Record<string, PageData> | null,
 *   slugs?: Record<string, string> | null,
 *   sort?: import('./list-rules.js').Sort }} input
 *   `slugs` maps each URL slug to its Page id; `sort` is over PAGE_COLUMNS.
 * @returns {PageRow[]}
 */
export function listPages({ pages, slugs, sort = DEFAULT_SORT }) {
  const slugsById = slugsByEntity(slugs);
  const rows = Object.entries(pages || {}).map(([id, data]) => ({
    id,
    title: data.title || UNTITLED_PAGE_LOWERCASE,
    slugs: slugsById[id] || [],
  }));
  return sortRows(rows, COMPARE_COLUMN, sort);
}

/** The list's columns, in order, each with its ascending compare. Title
 * comes first: it breaks every tie.
 * @type {Record<string, import('./list-rules.js').Compare<PageRow>>} */
const COMPARE_COLUMN = {
  title: (a, b) => compareText(a.title, b.title),
  urls: (a, b) => compareLinks(a.slugs, b.slugs),
};

/** @type {import('./list-rules.js').Sort} */
export const DEFAULT_SORT = Object.freeze({ column: 'title', direction: ASCENDING });

/** The list's columns, as the page's header row offers them. */
export const PAGE_COLUMNS = Object.freeze(Object.keys(COMPARE_COLUMN));

/** Where this browser remembers the list's sort. */
export const LIST_PREFS_KEY = 'page-list-v1';

/**
 * The sort this browser last used on the list. Never throws: storage that is
 * blocked or full just means nothing is remembered.
 * @param {import('./storage.js').StorageLike | null} storage - null where
 *   the browser gives no storage at all
 */
export function createListPrefsStore(storage) {
  const store = createListChoicesStore(LIST_PREFS_KEY, storage, { sort: DEFAULT_SORT, filters: {} });
  return {
    /**
     * @returns {{ sort: import('./list-rules.js').Sort }} - an unknown
     *   remembered column or direction falls back to the default on its own
     */
    load() {
      return { sort: store.load({ columns: PAGE_COLUMNS, filters: {} }).sort };
    },
    /** @param {{ sort: import('./list-rules.js').Sort }} prefs */
    save({ sort }) {
      store.save({ sort, filters: {} });
    },
  };
}

import { TeacherAuth } from './teacher-auth.js';

// Initialize teacher authentication
window.teacherAuth = new TeacherAuth();

import { db } from './firebase-config.js';
import { initializeDatabase } from './database-handle.js';
import { renderTeacherNav } from './teacher-nav.js';
import {
  createNewPage,
  getAllPages,
  getAllSlugs
} from './page-database-utils.js';
import { createSortableHeader } from './ui-components.js';
import { browserLocalStorage } from './storage.js';
import { listPages, createListPrefsStore } from './page-list.js';

/** The table's columns (see page-list.js's PAGE_COLUMNS). */
const COLUMNS = [
  { key: 'title', label: 'Title' },
  { key: 'urls', label: 'URLs' },
];

/**
 * Draw the list for the current sort from data already read.
 * @param {HTMLElement} listEl
 * @param {{ pages: object | null, slugs: Record<string, string> | null }} data
 * @param {import('./list-rules.js').Sort} sort
 * @param {(sort: import('./list-rules.js').Sort) => void} onSort - a header
 *   was clicked
 */
function renderPageList(listEl, { pages, slugs }, sort, onSort) {
  const rows = listPages({ pages, slugs, sort });
  if (rows.length === 0) {
    listEl.innerHTML = '<p>No pages yet. Click "New Page" to create one.</p>';
    return;
  }

  listEl.innerHTML = '';
  const table = document.createElement('table');
  table.className = 'page-manager-table';
  table.appendChild(createSortableHeader(COLUMNS, sort, onSort));
  const body = table.createTBody();

  rows.forEach(({ id: pageId, title, slugs }) => {
    const row = document.createElement('tr');

    const titleCell = document.createElement('td');
    const titleLink = document.createElement('a');
    titleLink.href = `page-editor.html?page=${pageId}`;
    titleLink.textContent = title;
    titleCell.appendChild(titleLink);

    const slugsCell = document.createElement('td');
    if (slugs.length === 0) {
      const span = document.createElement('span');
      span.className = 'slug-empty';
      span.textContent = 'No URL assigned';
      slugsCell.appendChild(span);
    } else {
      slugs.forEach((slug, i) => {
        if (i > 0) slugsCell.appendChild(document.createTextNode(', '));
        const link = document.createElement('a');
        link.href = `/p/${slug}`;
        link.target = '_blank';
        link.rel = 'noopener';
        link.textContent = `/p/${slug}`;
        slugsCell.appendChild(link);
      });
    }

    row.appendChild(titleCell);
    row.appendChild(slugsCell);
    body.appendChild(row);
  });

  listEl.appendChild(table);
}

export async function main() {
  initializeDatabase(db);
  renderTeacherNav('pages');

  const listEl = document.getElementById('pageList');
  const newPageBtn = document.getElementById('newPageBtn');

  newPageBtn.onclick = async () => {
    const pageId = await createNewPage();
    window.location.href = `page-editor.html?page=${pageId}`;
  };

  listEl.innerHTML = '<p>Loading pages...</p>';
  const [pages, slugs] = await Promise.all([getAllPages(), getAllSlugs()]);
  const data = { pages, slugs };

  const prefs = createListPrefsStore(browserLocalStorage());
  const view = prefs.load();
  const render = () => renderPageList(listEl, data, view.sort, (sort) => {
    view.sort = sort;
    prefs.save(view);
    render();
  });
  render();
}

if (document.getElementById('pageList')) {
  (async () => {
    const isAuthenticated = await window.teacherAuth.requireAuth();
    if (!isAuthenticated) return;

    window.teacherAuth.setupActivityListeners();
    main();
  })();
}

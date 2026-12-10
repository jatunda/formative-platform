import { TeacherAuth } from './teacher-auth.js';

// Initialize teacher authentication
window.teacherAuth = new TeacherAuth();

import { db } from './firebase-config.js';
import { initializeDatabase } from './database-handle.js';
import { renderTeacherNav } from './teacher-nav.js';
import {
  createNewPracticeSet,
  getAllPracticeSets,
  getAllPracticeSetSlugs
} from './practice-set-database-utils.js';
import { getClasses } from './database-utils.js';
import { getAllQuestions } from './question-database-utils.js';
import { appendClassOptions, appendOption, createSortableHeader } from './ui-components.js';
import { browserLocalStorage } from './storage.js';
import { NO_CLASS } from './list-rules.js';
import { listPracticeSets, createListPrefsStore } from './practice-set-list.js';

/** The table's columns (see practice-set-list.js's PRACTICE_SET_COLUMNS). */
const COLUMNS = [
  { key: 'title', label: 'Title' },
  { key: 'classes', label: 'Classes' },
  { key: 'questions', label: 'Questions' },
  { key: 'urls', label: 'URLs' },
];

/**
 * Draw the list for the current filter and sort from data already read.
 * @param {HTMLElement} listEl
 * @param {{ practiceSets: object | null, slugs: Record<string, string>,
 *   questions: object | null, classes: object | null }} data
 * @param {{ filter: string, sort: import('./list-rules.js').Sort }} view -
 *   filter: a Class id, ALL_CLASSES or NO_CLASS
 * @param {(sort: import('./list-rules.js').Sort) => void} onSort - a header
 *   was clicked
 */
function renderPracticeSetList(listEl, { practiceSets, slugs, questions, classes }, { filter, sort }, onSort) {
  if (!practiceSets || Object.keys(practiceSets).length === 0) {
    listEl.innerHTML = '<p>No practice sets yet. Click "New Practice Set" to create one.</p>';
    return;
  }

  const rows = listPracticeSets({ practiceSets, questions, classes, slugs, filter, sort });
  if (rows.length === 0) {
    listEl.innerHTML = '<p>No practice sets match this filter.</p>';
    return;
  }

  listEl.innerHTML = '';
  const table = document.createElement('table');
  table.className = 'page-manager-table';
  table.appendChild(createSortableHeader(COLUMNS, sort, onSort));
  const body = table.createTBody();

  rows.forEach(({ id: practiceSetId, title, questionCount, classNames, slugs }) => {
    const row = document.createElement('tr');

    const titleCell = document.createElement('td');
    const titleLink = document.createElement('a');
    titleLink.href = `practice-set-editor.html?practiceSet=${practiceSetId}`;
    titleLink.textContent = title;
    titleCell.appendChild(titleLink);

    const classCell = document.createElement('td');
    classCell.textContent = classNames.join(', ');

    const countCell = document.createElement('td');
    countCell.textContent = String(questionCount);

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
        link.href = `/practice/${slug}`;
        link.target = '_blank';
        link.rel = 'noopener';
        link.textContent = `/practice/${slug}`;
        slugsCell.appendChild(link);
      });
    }

    row.appendChild(titleCell);
    row.appendChild(classCell);
    row.appendChild(countCell);
    row.appendChild(slugsCell);
    body.appendChild(row);
  });

  listEl.appendChild(table);
}

export async function main() {
  initializeDatabase(db);
  renderTeacherNav('practice-sets');

  const listEl = document.getElementById('practiceSetList');
  const newPracticeSetBtn = document.getElementById('newPracticeSetBtn');
  const classFilter = /** @type {HTMLSelectElement} */ (document.getElementById('classFilter'));

  newPracticeSetBtn.onclick = async () => {
    const practiceSetId = await createNewPracticeSet();
    window.location.href = `practice-set-editor.html?practiceSet=${practiceSetId}`;
  };

  listEl.innerHTML = '<p>Loading practice sets...</p>';
  const [practiceSets, slugs, questions, classes] = await Promise.all([
    getAllPracticeSets(), getAllPracticeSetSlugs(), getAllQuestions(), getClasses(),
  ]);
  const data = { practiceSets, slugs: slugs || {}, questions, classes };

  appendClassOptions(classFilter, classes);
  appendOption(classFilter, NO_CLASS, 'No class');

  const prefs = createListPrefsStore(browserLocalStorage());
  const view = prefs.load(classes);
  classFilter.value = view.filter;

  const render = () => renderPracticeSetList(listEl, data, view, (sort) => {
    view.sort = sort;
    prefs.save(view);
    render();
  });
  classFilter.onchange = () => {
    view.filter = classFilter.value;
    prefs.save(view);
    render();
  };
  render();
}

if (document.getElementById('practiceSetList')) {
  (async () => {
    const isAuthenticated = await window.teacherAuth.requireAuth();
    if (!isAuthenticated) return;

    window.teacherAuth.setupActivityListeners();
    main();
  })();
}

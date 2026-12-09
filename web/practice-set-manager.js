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
import { UNTITLED_PRACTICE_SET_LOWERCASE } from './constants.js';
import { getClasses } from './database-utils.js';
import { getAllQuestions } from './question-database-utils.js';
import { appendClassOptions } from './ui-components.js';
import { listPracticeSets, createListPrefsStore, NO_CLASS, SORTS } from './practice-set-list.js';

/** The Sort dropdown's choices, in the order it offers them. */
const SORT_LABELS = [[SORTS.NAME, 'Name'], [SORTS.CLASS, 'Class'], [SORTS.NO_URL_FIRST, 'No URL first']];

/**
 * This browser's localStorage, or, where the browser blocks it (reading
 * `localStorage` itself throws), a stand-in that keeps nothing.
 * @returns {import('./storage.js').StorageLike}
 */
function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return { getItem: () => null, setItem: () => {} };
  }
}

/**
 * Draw the list for the current filter and sort from data already read.
 * @param {HTMLElement} listEl
 * @param {{ practiceSets: object | null, slugs: Record<string, string>,
 *   questions: object | null, classes: object | null }} data
 * @param {{ filter: string, sort: string }} view - filter: a Class id,
 *   ALL_CLASSES or NO_CLASS; sort: one of SORTS
 */
function renderPracticeSetList(listEl, { practiceSets, slugs, questions, classes }, { filter, sort }) {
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

  rows.forEach(({ id: practiceSetId, title, questionCount, classNames, slugs }) => {
    const row = document.createElement('tr');

    const titleCell = document.createElement('td');
    const titleLink = document.createElement('a');
    titleLink.href = `practice-set-editor.html?practiceSet=${practiceSetId}`;
    titleLink.textContent = title || UNTITLED_PRACTICE_SET_LOWERCASE;
    titleCell.appendChild(titleLink);

    const classCell = document.createElement('td');
    classCell.textContent = classNames.join(', ');

    const countCell = document.createElement('td');
    countCell.textContent = `${questionCount} question${questionCount === 1 ? '' : 's'}`;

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
    table.appendChild(row);
  });

  listEl.appendChild(table);
}

export async function main() {
  initializeDatabase(db);
  renderTeacherNav('practice-sets');

  const listEl = document.getElementById('practiceSetList');
  const newPracticeSetBtn = document.getElementById('newPracticeSetBtn');
  const classFilter = /** @type {HTMLSelectElement} */ (document.getElementById('classFilter'));
  const sortSelect = /** @type {HTMLSelectElement} */ (document.getElementById('sortSelect'));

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
  const noClassOption = document.createElement('option');
  noClassOption.value = NO_CLASS;
  noClassOption.textContent = 'No class';
  classFilter.appendChild(noClassOption);

  SORT_LABELS.forEach(([value, label]) => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    sortSelect.appendChild(option);
  });

  const prefs = createListPrefsStore(browserStorage());
  const remembered = prefs.load(classes);
  classFilter.value = remembered.filter;
  sortSelect.value = remembered.sort;

  const refresh = () => {
    const view = { filter: classFilter.value, sort: sortSelect.value };
    prefs.save(view);
    renderPracticeSetList(listEl, data, view);
  };
  classFilter.onchange = refresh;
  sortSelect.onchange = refresh;
  renderPracticeSetList(listEl, data, remembered);
}

if (document.getElementById('practiceSetList')) {
  (async () => {
    const isAuthenticated = await window.teacherAuth.requireAuth();
    if (!isAuthenticated) return;

    window.teacherAuth.setupActivityListeners();
    main();
  })();
}

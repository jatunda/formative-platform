import { TeacherAuth } from './teacher-auth.js';

// Initialize teacher authentication
window.teacherAuth = new TeacherAuth();

import { db } from './firebase-config.js';
import { initializeDatabase } from './database-handle.js';
import { renderTeacherNav } from './teacher-nav.js';
import { getClasses } from './database-utils.js';
import {
  createNewQuestion,
  getAllQuestions,
  getAllQuestionSlugs
} from './question-database-utils.js';
import { appendClassOptions, appendOption, createElement, createLinksCell, createSortableHeader } from './ui-components.js';
import { browserLocalStorage } from './storage.js';
import { NO_CLASS } from './list-rules.js';
import { listQuestions, listTopicOptions, topicFilterFor, createListPrefsStore } from './question-list.js';

/** The table's columns (see question-list.js's QUESTION_COLUMNS). */
const COLUMNS = [
  { key: 'question', label: 'Question' },
  { key: 'class', label: 'Class' },
  { key: 'topic', label: 'Topic' },
  { key: 'links', label: 'Question Links' },
];

/**
 * Draw the list for the current filters and sort from data already read.
 * @param {HTMLElement} listEl
 * @param {{ questions: object | null, slugs: Record<string, string> | null,
 *   classes: object | null }} data
 * @param {{ classFilter: string, topicFilter: string,
 *   sort: import('./list-rules.js').Sort }} view - classFilter: a Class id,
 *   ALL_CLASSES or NO_CLASS; topicFilter: a value of listTopicOptions' entries
 * @param {(sort: import('./list-rules.js').Sort) => void} onSort - a header
 *   was clicked
 */
function renderQuestionList(listEl, { questions, slugs, classes }, { classFilter, topicFilter, sort }, onSort) {
  const rows = listQuestions({ questions, classes, slugs, classFilter, topicFilter, sort });
  if (rows.length === 0) {
    listEl.innerHTML = '<p>No questions match these filters.</p>';
    return;
  }

  listEl.innerHTML = '';
  const table = document.createElement('table');
  table.className = 'page-manager-table';
  table.appendChild(createSortableHeader(COLUMNS, sort, onSort));
  const body = table.createTBody();

  rows.forEach(({ id: questionId, label, className, topic, slugs }) => {
    const row = document.createElement('tr');

    const labelCell = document.createElement('td');
    const labelLink = document.createElement('a');
    labelLink.href = `question-editor.html?question=${questionId}`;
    labelLink.textContent = label;
    labelCell.appendChild(labelLink);

    const classCell = document.createElement('td');
    classCell.textContent = className;

    const topicCell = document.createElement('td');
    topicCell.textContent = topic;

    const linksCell = createLinksCell(slugs, 'No Question Link assigned',
      (slug) => createElement('code', '', `[[q:${slug}]]`));

    row.appendChild(labelCell);
    row.appendChild(classCell);
    row.appendChild(topicCell);
    row.appendChild(linksCell);
    body.appendChild(row);
  });

  listEl.appendChild(table);
}

/**
 * Fill the Topic dropdown with the entries for the current Class filter and
 * select the current Topic.
 * @param {HTMLSelectElement} select
 * @param {{ questions: object | null, classes: object | null }} data
 * @param {{ classFilter: string, topicFilter: string }} view
 */
function drawTopicOptions(select, { questions, classes }, { classFilter, topicFilter }) {
  select.replaceChildren();
  listTopicOptions({ questions, classes, classFilter }).forEach(({ value, label }) => appendOption(select, value, label));
  select.value = topicFilter;
}

export async function main() {
  initializeDatabase(db);
  renderTeacherNav('questions');

  const listEl = document.getElementById('questionList');
  const newQuestionBtn = document.getElementById('newQuestionBtn');
  const classFilter = /** @type {HTMLSelectElement} */ (document.getElementById('classFilter'));
  const topicFilter = /** @type {HTMLSelectElement} */ (document.getElementById('topicFilter'));

  newQuestionBtn.onclick = async () => {
    const questionId = await createNewQuestion();
    window.location.href = `question-editor.html?question=${questionId}`;
  };

  listEl.innerHTML = '<p>Loading questions...</p>';
  const [questions, slugs, classes] = await Promise.all([getAllQuestions(), getAllQuestionSlugs(), getClasses()]);
  const data = { questions, slugs, classes };

  appendClassOptions(classFilter, classes);
  appendOption(classFilter, NO_CLASS, 'No class');

  const prefs = createListPrefsStore(browserLocalStorage());
  const view = prefs.load(classes, questions);
  classFilter.value = view.classFilter;
  drawTopicOptions(topicFilter, data, view);

  const remember = () => prefs.save(view);
  const render = () => renderQuestionList(listEl, data, view, (sort) => {
    view.sort = sort;
    remember();
    render();
  });
  classFilter.onchange = () => {
    view.classFilter = classFilter.value;
    view.topicFilter = topicFilterFor({ ...data, classFilter: view.classFilter, topicFilter: view.topicFilter });
    drawTopicOptions(topicFilter, data, view);
    remember();
    render();
  };
  topicFilter.onchange = () => {
    view.topicFilter = topicFilter.value;
    remember();
    render();
  };
  render();
}

if (document.getElementById('questionList')) {
  (async () => {
    const isAuthenticated = await window.teacherAuth.requireAuth();
    if (!isAuthenticated) return;

    window.teacherAuth.setupActivityListeners();
    main();
  })();
}

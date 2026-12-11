/**
 * Read and click a list table's sortable header row (ui-components.js
 * createSortableHeader) the way a teacher sees it.
 * @param {string} listSelector - the element the page draws its table into
 */
export function sortableHeaderHelpers(listSelector) {
  /** The header row's cells, in column order. */
  function headers() {
    return [...document.querySelectorAll(`${listSelector} thead th`)];
  }

  /** Each header's label as shown (arrow included) and its aria-sort. */
  function headerState() {
    return headers().map((th) => [th.textContent, th.getAttribute('aria-sort')]);
  }

  /** @param {string} label - a column's label, without its arrow */
  function clickHeader(label) {
    const th = headers().find((h) => h.textContent.replace(/[▲▼]/, '').trim() === label);
    th.querySelector('button').click();
  }

  return { headers, headerState, clickHeader };
}

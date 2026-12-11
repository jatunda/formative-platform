// UI Component Helper Functions

import { lineIcon } from './line-icons.js';
import { ASCENDING, compareText, nextSort } from './list-rules.js';

/**
 * The small spinning circle a schedule button shows while its change saves,
 * drawn in the button's colour at the size of the icon it replaces.
 * @returns {SVGSVGElement}
 */
export function savingSpinner() {
  return lineIcon('spinner', 'line-icon line-icon-spin');
}

/**
 * A line icon in the teacher pages' .line-icon style (the clock's wrapper is
 * clock/icons.js).
 * @param {Parameters<typeof lineIcon>[0]} name
 * @returns {SVGSVGElement}
 */
export function teacherIcon(name) {
  return lineIcon(name, 'line-icon');
}

/**
 * Where a pop-up that isn't a dialog (a menu, a toast) mounts: inside the
 * page's <main> when it has one, so it sits in a landmark, else <body>.
 * @returns {HTMLElement}
 */
export function popupHost() {
  return document.querySelector('main') ?? document.body;
}

/**
 * A text glyph (e.g. "+") in a box the size of a line icon, so an icon
 * button showing text matches its line-icon neighbours. Text, not an icon or
 * emoji, so it looks the same in every browser and font.
 * @param {string} glyph
 * @returns {HTMLSpanElement}
 */
export function textIcon(glyph) {
  const span = document.createElement('span');
  span.className = 'text-icon';
  span.textContent = glyph;
  return span;
}

/**
 * Wrap a button's click handler so that if the resulting work takes longer
 * than `delayMs`, the button disables itself and shows `workingLabel` until
 * it settles - so a slow auto-save operation (e.g. inserting a day) doesn't
 * look like the click did nothing. Fast operations (the common case) never
 * show anything, since the timer is cleared before it fires.
 * @param {HTMLButtonElement} btn - The button whose own contents/disabled state get restored
 * @param {(...args: any[]) => any} onClick - The original click handler (sync or async)
 * @param {{delayMs?: number, workingLabel?: string | (() => Node)}} [options]
 *   workingLabel is text, or a factory for an element such as savingSpinner
 * @returns {(...args: any[]) => Promise<any>}
 */
export function withWorkingIndicator(btn, onClick, { delayMs = 1000, workingLabel = "Working…" } = {}) {
  return async (...args) => {
    const originalContents = [...btn.childNodes];
    const originalDisabled = btn.disabled;
    let showed = false;
    const timer = setTimeout(() => {
      showed = true;
      btn.disabled = true;
      btn.replaceChildren(typeof workingLabel === "string" ? workingLabel : workingLabel());
    }, delayMs);

    try {
      return await onClick(...args);
    } finally {
      clearTimeout(timer);
      if (showed) {
        btn.replaceChildren(...originalContents);
        btn.disabled = originalDisabled;
      }
    }
  };
}

/**
 * Create a styled button with the schedule-action-btn class
 * @param {string} text - The button text content
 * @param {() => void} onClick - The click handler function
 * @returns {HTMLButtonElement} The created button element
 */
export function createStyledButton(text, onClick) {
  const btn = document.createElement("button");
  btn.textContent = text;
  btn.className = "schedule-action-btn";
  btn.onclick = withWorkingIndicator(btn, onClick);
  return btn;
}

/**
 * Create a compact icon-only button; `label` names the action as both its
 * tooltip and its accessible label, since the icon alone says nothing to a
 * screen reader.
 * @param {string | Node} icon - The icon shown on the button: a glyph, or a line icon element
 * @param {string} label - What the button does, e.g. "New Lesson"
 * @param {() => any} onClick - The click handler function
 * @returns {HTMLButtonElement} The created button element
 */
export function createIconButton(icon, label, onClick) {
  const btn = document.createElement("button");
  btn.append(icon);
  btn.title = label;
  btn.setAttribute("aria-label", label);
  btn.className = "schedule-icon-btn";
  // A spinner, not the default "Working…" text, so a slow click doesn't
  // stretch the compact button and shove the row around.
  btn.onclick = withWorkingIndicator(btn, onClick, { workingLabel: savingSpinner });
  return btn;
}

/**
 * Create a "Close" button that removes the popup from the DOM
 * @param {HTMLElement} popup - The popup element to remove when clicked
 * @returns {HTMLButtonElement} The created button element
 */
export function createCloseButton(popup) {
  const btn = document.createElement("button");
  btn.textContent = "Close";
  btn.className = "schedule-action-btn";
  btn.onclick = () => document.body.removeChild(popup);
  return btn;
}

/**
 * Create a left or right arrow button
 * @param {"left" | "right" | "up" | "down"} direction - The arrow direction
 * @param {boolean} isDisabled - Whether the button should be disabled
 * @param {() => void} onClick - The click handler function
 * @returns {HTMLButtonElement} The created button element
 */
export function createArrowButton(direction, isDisabled, onClick) {
  const btn = document.createElement("button");
  btn.textContent = direction === "left" ? "←" : "→";
  btn.className = "schedule-action-btn";
  btn.disabled = isDisabled;
  btn.onclick = withWorkingIndicator(btn, onClick);
  return btn;
}

/**
 * Create an Insert Day button: a small text "+" (the schedule pages place it
 * in the gutter beside the line between two days).
 * @param {number} dayIndex - The day index where the new day should be inserted
 * @param {(dayIndex: number) => void} insertFunction - Function to insert the day
 * @returns {HTMLButtonElement} The created button element
 */
export function createInsertDayButton(dayIndex, insertFunction) {
  const btn = document.createElement("button");
  btn.append(textIcon("+"));
  btn.title = "Insert day here";
  btn.setAttribute("aria-label", "Insert day here");
  btn.className = "insert-day-btn";
  btn.onclick = withWorkingIndicator(btn, () => insertFunction(dayIndex), { workingLabel: savingSpinner });
  return btn;
}

/**
 * Create a DOM element with optional class and text content
 * @param {string} tag - The HTML tag name
 * @param {string} [className=""] - The CSS class name(s)
 * @param {string} [textContent=""] - The text content
 * @returns {HTMLElement} The created element
 */
export function createElement(tag, className = "", textContent = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (textContent) element.textContent = textContent;
  return element;
}

/**
 * Append an <option> to a dropdown.
 * @param {HTMLSelectElement} select
 * @param {string} value
 * @param {string} label
 * @returns {HTMLOptionElement} the new option
 */
export function appendOption(select, value, label) {
  const option = document.createElement('option');
  option.value = value;
  option.textContent = label;
  select.appendChild(option);
  return option;
}

/**
 * Append one <option> per Class to a Class dropdown, A–Z by name ignoring
 * capital letters (the lists' Class sort order), value the
 * Class id. Every Class filter (Questions page, Question picker, Practice
 * Sets page) lists Classes in this order.
 * @param {HTMLSelectElement} select
 * @param {Record<string, { name?: string }> | null | undefined} classes
 */
export function appendClassOptions(select, classes) {
  Object.entries(classes || {})
    .sort(([, a], [, b]) => compareText(a.name || '', b.name || ''))
    .forEach(([classId, classData]) => appendOption(select, classId, classData.name || ''));
}

/**
 * A list table's links cell (a row's URLs or Question Links): each link drawn
 * by `drawLink`, separated by commas, or a muted placeholder when there are
 * none.
 * @param {string[]} slugs
 * @param {string} emptyText - e.g. "No URL assigned"
 * @param {(slug: string) => HTMLElement} drawLink
 * @returns {HTMLTableCellElement}
 */
export function createLinksCell(slugs, emptyText, drawLink) {
  const cell = document.createElement('td');
  if (slugs.length === 0) {
    cell.appendChild(createElement('span', 'slug-empty', emptyText));
    return cell;
  }
  slugs.forEach((slug, i) => {
    if (i > 0) cell.appendChild(document.createTextNode(', '));
    cell.appendChild(drawLink(slug));
  });
  return cell;
}

/**
 * A link that opens in a new tab and shows its own address.
 * @param {string} href
 * @returns {HTMLAnchorElement}
 */
export function createNewTabLink(href) {
  const link = document.createElement('a');
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener';
  link.textContent = href;
  return link;
}

/**
 * A list table's header row: one button per column, the sorted column marked
 * with aria-sort and an arrow (▲ ascending, ▼ descending). Clicking a header
 * calls `onSort` with the next sort (see nextSort); the page owns the sort
 * and redraws the table, header included, after which the clicked column's
 * new header button gets focus (found in the nearest ancestor the redraw
 * kept), so a keyboard user stays on the header.
 * @param {readonly { key: string, label: string }[]} columns
 * @param {import('./list-rules.js').Sort} sort
 * @param {(sort: import('./list-rules.js').Sort) => void} onSort
 * @returns {HTMLTableSectionElement}
 */
export function createSortableHeader(columns, sort, onSort) {
  const thead = document.createElement('thead');
  const row = thead.insertRow();
  for (const { key, label } of columns) {
    const th = document.createElement('th');
    th.scope = 'col';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sortable-header-btn';
    button.textContent = label;
    if (key === sort.column) {
      th.setAttribute('aria-sort', sort.direction);
      const arrow = document.createElement('span');
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = sort.direction === ASCENDING ? ' ▲' : ' ▼';
      button.appendChild(arrow);
    }
    button.dataset.sortKey = key;
    button.onclick = () => {
      const ancestors = [];
      for (let el = thead.parentElement; el; el = el.parentElement) ancestors.push(el);
      onSort(nextSort(sort, key));
      const host = ancestors.find((el) => el.isConnected);
      const buttons = host ? [...host.querySelectorAll('.sortable-header-btn')] : [];
      buttons.find((b) => b.dataset.sortKey === key)?.focus();
    };
    th.appendChild(button);
    row.appendChild(th);
  }
  return thead;
}

/**
 * Create a button with up arrow (↑) with minimized width
 * @param {() => void} onClick - The click handler function
 * @returns {HTMLButtonElement} The created button element with up arrow
 */
export function createUpArrowButton(onClick) {
  const btn = createArrowButton("up", false, onClick);
  btn.textContent = "↑";
  // Minimize width to fit content only
  btn.style.width = "auto";
  btn.style.minWidth = "auto";
  btn.style.maxWidth = "none";
  btn.style.padding = "4px 8px";
  return btn;
}

/**
 * Create a button with down arrow (↓) with minimized width
 * @param {() => void} onClick - The click handler function
 * @returns {HTMLButtonElement} The created button element with down arrow
 */
export function createDownArrowButton(onClick) {
  const btn = createArrowButton("down", false, onClick);
  btn.textContent = "↓";
  // Minimize width to fit content only
  btn.style.width = "auto";
  btn.style.minWidth = "auto";
  btn.style.maxWidth = "none";
  btn.style.padding = "4px 8px";
  return btn;
}

/**
 * Read a Skip/Delay amount box: the magnitude of a whole number, falling
 * back to 1 for zero, blank, or non-numeric input.
 * @param {{value: string}} input
 * @returns {number}
 */
export function getShiftAmount(input) {
  const magnitude = Math.abs(parseInt(input.value, 10));
  return Number.isFinite(magnitude) && magnitude > 0 ? magnitude : 1;
}

export const SKIP_DELAY_HELP =
  "Delay: lessons move to later dates (e.g. after a snow day). Skip: lessons move to earlier dates, jumping ahead.";

/**
 * Create a "?" icon whose hover/focus tooltip shows `text` (CSS-only, see
 * .info-tooltip in style.css).
 * @param {string} text
 * @returns {HTMLSpanElement}
 */
export function createInfoTooltip(text) {
  const icon = document.createElement("span");
  icon.className = "info-tooltip";
  icon.textContent = "?";
  icon.tabIndex = 0;
  const tip = document.createElement("span");
  tip.className = "info-tooltip-text";
  tip.textContent = text;
  icon.appendChild(tip);
  return icon;
}

/**
 * Create the Skip / Delay Date Offset control: a label, an optional
 * "Current: N" badge, an optional "(Today is Day N)" indicator, a "?"
 * tooltip, an amount box (default 1), Skip and Delay buttons that apply
 * instantly, and an optional "Go to Today" button. Delay raises the Date
 * Offset by the amount, Skip lowers it. Has no data or notification
 * dependencies of its own - persistence, the today-index computation, and
 * any scroll behavior are all supplied by the caller, so the same control
 * serves the all-classes Bulk Offset Shift, each Class's Lesson Planning
 * pane, and the Full Schedule page.
 * @param {Object} config
 * @param {string} config.label - Text shown before the control
 * @param {number} [config.currentOffset] - The Class's current Date Offset; omit (e.g. for the all-classes shift) to show no badge
 * @param {(delta: number) => Promise<void>} config.onShift - Persist the signed change (+amount for Delay, -amount for Skip) and notify the user; the control updates its displays only if this resolves, and swallows a thrown failure since the caller already handled it
 * @param {() => Promise<number>} [config.computeTodayDayIndex] - If provided, "(Today is Day N)" is shown, refreshed on mount and after each shift
 * @param {() => void} [config.onGoToToday] - If provided, a "Go to Today" button is rendered
 * @returns {HTMLElement & {updateOffset: (offset: number) => Promise<void>}} The container element with an updateOffset method
 */
export function createDateOffsetControl({ label, currentOffset, onShift, computeTodayDayIndex, onGoToToday }) {
  const container = document.createElement("div");
  container.className = "date-offset-control";

  let offset = currentOffset;

  const labelEl = document.createElement("label");
  labelEl.textContent = label;
  container.appendChild(labelEl);

  const currentDisplay = document.createElement("span");
  currentDisplay.className = "current-offset-display";
  const renderCurrent = () => { currentDisplay.textContent = `Current: ${offset}`; };
  if (offset !== undefined) {
    renderCurrent();
    container.appendChild(currentDisplay);
  }

  const todayDisplay = document.createElement("span");
  todayDisplay.className = "today-dayindex-display";
  async function refreshTodayDisplay() {
    if (!computeTodayDayIndex) return;
    todayDisplay.textContent = `(Today is Day ${await computeTodayDayIndex()})`;
  }
  if (computeTodayDayIndex) {
    container.appendChild(todayDisplay);
    refreshTodayDisplay();
  }

  container.appendChild(createInfoTooltip(SKIP_DELAY_HELP));

  const amountInput = document.createElement("input");
  amountInput.type = "number";
  amountInput.className = "offset-shift-amount";
  amountInput.value = "1";
  amountInput.min = "1";
  amountInput.setAttribute("aria-label", "Number of days");
  container.appendChild(amountInput);

  const shiftButton = (text, sign, title) => {
    const btn = createStyledButton(text, async () => {
      const delta = sign * getShiftAmount(amountInput);
      try {
        await onShift(delta);
      } catch {
        return; // onShift is responsible for notifying the user of the failure
      }
      if (offset !== undefined) {
        offset += delta;
        renderCurrent();
      }
      await refreshTodayDisplay();
    });
    btn.title = title;
    return btn;
  };
  container.appendChild(shiftButton("Skip", -1, "Lessons move to earlier dates"));
  container.appendChild(shiftButton("Delay", 1, "Lessons move to later dates"));

  if (onGoToToday) {
    const goToTodayBtn = createStyledButton("Go to Today", onGoToToday);
    goToTodayBtn.className = "schedule-action-btn go-to-today-btn";
    container.appendChild(goToTodayBtn);
  }

  // Method to update the displayed offset (e.g. after switching classes)
  container.updateOffset = async (newOffset) => {
    offset = newOffset;
    renderCurrent();
    await refreshTodayDisplay();
  };

  return container;
}

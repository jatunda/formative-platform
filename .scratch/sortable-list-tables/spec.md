# Sortable list tables: Practice Sets, Questions and Pages

Status: open (parent of issues 01–04)

## Problem Statement

The teacher's three list pages (Practice Sets, Questions, Pages) waste space and are hard to scan. On the Practice Sets page, the New Practice Set button, the Class filter and the Sort dropdown each take a full-width line above the list. Every list is a table with no header row, so a cell has to explain itself ("40 questions", "(no class)", "(no topic)"). Sorting means opening a dropdown, and the Questions and Pages lists can't be sorted at all: they come out in stored-id order, which means nothing to the teacher. Finding Questions by topic means typing into a text box, with no way to see which topics exist or to spot two spellings of the same one.

## Solution

Each list page puts its controls on one row above the table. Each table gets a header row naming its columns, and clicking a header sorts by that column (clicking again flips the direction), with an arrow on the sorted column. Cells hold just their value: the Questions column says "40", and an empty Class or Topic cell is blank. Each page remembers its filters and sort in this browser. On the Questions page, the Topic text box becomes a dropdown of the topics that exist in the chosen Class, and both the Questions and Practice Sets Class filters offer No class.

## User Stories

1. As the teacher, I want the New Practice Set button and the Class filter on one row, so that the list starts higher on the page.
2. As the teacher, I want the controls row to wrap onto two lines on a narrow screen, so that nothing overflows sideways on my phone.
3. As the teacher, I want the Practice Sets table to have a header row reading Title, Classes, Questions and URLs, so that I know what each column means.
4. As the teacher, I want the Questions column to show just the number (e.g. "40", or "0" for an empty set), so that the column is narrow and easy to compare.
5. As the teacher, I want to click a column header to sort the list by that column, so that I can reorder the list without a separate dropdown.
6. As the teacher, I want clicking the header of the column already sorted to flip between ascending and descending, so that I can see either end of the list.
7. As the teacher, I want clicking a different column's header to sort by it ascending, so that a new sort always starts the same way.
8. As the teacher, I want the sorted column's header to show ▲ (ascending) or ▼ (descending), so that I can see how the list is ordered.
9. As the teacher using a screen reader or keyboard, I want each header to be a focusable button that announces the current sort, so that I can sort without a mouse.
10. As the teacher, I want sorting Practice Sets by Title to be A–Z ignoring capital letters (Z–A descending), with an untitled set sorted as the "(untitled)" it shows, so that the order matches what I read.
11. As the teacher, I want sorting Practice Sets by Classes to list each set once, ordered by its Class names A–Z compared one name at a time (first name, then the next; a set whose names run out first comes first, so "AP CSA" comes before "AP CSA, AP CSP"), with sets that belong to no Class last when ascending and first when descending, so that sets for the same Class sit together without repeated rows.
12. As the teacher, I want sorting Practice Sets by Questions to order by question count, smallest first when ascending, so that I can find empty or very long sets.
13. As the teacher, I want sorting Practice Sets by URLs ascending to put sets with no URL first, then the rest A–Z by their first URL (descending reverses this), so that I can find sets I haven't shared yet.
14. As the teacher, I want ties in any column to fall back to Title A–Z whichever direction the column is sorted, so that the order is always predictable.
15. As the teacher, I want the Practice Sets page to open sorted by Title ascending, so that the default is the simplest order.
16. As the teacher, I want the Practice Sets page to remember my Class filter, sort column and direction in this browser, so that it reopens the way I left it.
17. As the teacher, I want any choice remembered from the old Sort dropdown to be ignored once, so that the page simply opens on the default rather than misbehaving.
18. As the teacher, I want a remembered Class that has since been deleted to fall back to All classes, and a remembered column or direction the page doesn't recognise to fall back to the default, so that the page always opens in a sensible state.
19. As the teacher, I want the page to keep working, just without remembering, when the browser blocks storage, so that a locked-down browser doesn't break it.
20. As the teacher, I want the Practice Sets Classes column to stay blank for a set with no Class, and the URLs column to keep saying "No URL assigned", so that only actionable gaps are called out.
21. As the teacher, I want the Pages table to have a header row reading Title and URLs, both sortable, opening on Title A–Z, so that I can find a Page by name.
22. As the teacher, I want sorting Pages by URLs ascending to put Pages with no URL first, then the rest A–Z by their first URL, so that I can find Pages I haven't shared yet.
23. As the teacher, I want the Pages list to remember its sort column and direction in this browser, so that it reopens the way I left it.
24. As the teacher, I want the New Question button, the Class filter and the Topic filter on one row, wrapping when narrow, so that the Questions list starts higher on the page.
25. As the teacher, I want the Questions table to have a header row reading Question, Class, Topic and Question Links, so that I know what each column means.
26. As the teacher, I want the Questions page to open sorted by Class ascending, so that each Class's Questions sit together.
27. As the teacher, I want sorting Questions by Question to be A–Z by the label shown, so that I can find a Question by its text.
28. As the teacher, I want sorting Questions by Class to order by Class name, with untagged Questions and Questions tagged with a deleted Class last when ascending, so that the tagged ones come first.
29. As the teacher, I want sorting Questions by Topic to be A–Z ignoring capital letters and surrounding spaces, with Questions that have no topic last when ascending, so that topics group together.
30. As the teacher, I want sorting Questions by Question Links ascending to put Questions with no Question Link first, then the rest A–Z by their first Question Link, so that I can find Questions I haven't linked yet.
31. As the teacher, I want ties when sorting Questions to fall back to Question A–Z, so that the order is predictable.
32. As the teacher, I want the Questions Class filter to offer All classes, each Class A–Z, and No class, where No class shows untagged Questions and Questions tagged with a deleted Class, so that it works like the Practice Sets filter.
33. As the teacher, I want a Topic dropdown in place of the Topic text box, listing All topics, then each topic used by the Questions in the chosen Class A–Z, then No topic when at least one of those Questions has no topic, so that I can see every topic at a glance.
34. As the teacher, I want topics that differ only in capital letters or surrounding spaces to appear once in the Topic dropdown, so that "Loops" and "loops " don't show as two topics.
35. As the teacher, I want choosing a topic to show only Questions with that topic (any spelling that counts as the same topic), and No topic to show only Questions with no topic, so that the filter matches what the dropdown shows.
36. As the teacher, I want the Topic dropdown to list only the topics of the Questions the Class filter allows (including No class), so that I never pick a topic that shows nothing.
37. As the teacher, I want changing the Class to reset the Topic to All topics when the new Class's Topic dropdown no longer offers my chosen topic (or No topic), so that I'm never left looking at an empty list for a stale reason.
38. As the teacher, I want the Questions page to remember its Class filter, Topic filter, sort column and direction in this browser, falling back to All classes / All topics / the default sort when a remembered choice no longer exists, so that it reopens the way I left it.
39. As the teacher, I want an empty Class or Topic cell on the Questions list to stay blank, and the Question Links column to keep saying "No Question Link assigned", so that only actionable gaps are called out.
40. As the teacher, I want the Practice Sets and Questions lists to say so when their filters match nothing, instead of showing an empty table, so that I know the filter is the reason.
41. As the teacher, I want each list's empty state (no Practice Sets / Questions / Pages yet) to keep its current message, so that a new install still explains what to do.

## Implementation Decisions

- **Shared sortable table header (DOM, shared UI module).** One helper builds a table's header row from a list of columns (key, label) and the current sort (column, direction). Each header cell is a `th` holding a `button`; the sorted column's `th` carries `aria-sort="ascending"`/`"descending"` and its button shows ▲ or ▼; other columns carry no `aria-sort` and no arrow. Clicking a header calls back with the next sort: the same column flips direction, a different column starts ascending. All three list pages use it, and it lives in the existing shared UI module beside `appendClassOptions`/`appendOption`. It has no state of its own: the page owns the current sort and re-renders.
- **Shared sort-and-remember rules (pure, `// @ts-check`).** One small pure module holds what the three lists share: a sort value is `{ column, direction }` with direction `ascending` or `descending`; a comparator builder that applies a column's compare function in the chosen direction and then the list's tie-break (first column A–Z, never reversed); the "blank last when ascending, first when descending" placement for blank Classes and Topics (the URLs and Question Links columns are the exception: no URL or link comes first when ascending, because finding unshared items is the point of sorting by them); and the remembered-choices store, generalised from today's Practice Sets prefs store. The store keeps one storage key per page. On load the page passes what is valid now: the page's columns, and for each filter a check of whether the remembered value still exists (the Questions page checks a remembered Topic against the Topic entries for the remembered Class filter, after checking the Class). Any field that fails falls back to that page's default on its own. The store never throws, and goes through the existing quiet storage adapter and `browserLocalStorage`. Text comparisons are case-insensitive, as today's title sort is, and the Class dropdowns (`appendClassOptions`) switch to the same comparison so the dropdown order and the Class sort order agree.
- **Practice Sets list module (existing pure module, extended).** Its sort input changes from the three named sorts to a `{ column, direction }` sort over the columns title, classes, questions and urls. The Class-grouped sort and its repeated rows go away: every set appears once. The Classes column compares the sets' Class-name lists A–Z element by element, a set with no Class counting as blank. The URLs column compares "has no URL" first, then the first URL A–Z. The Class filter (All classes / a Class / No class), the "(untitled)" title and the derivation of a set's Classes are unchanged. The remembered choices move to a new storage key, so values saved under the old Sort dropdown are ignored once.
- **Questions list module (new pure module, `// @ts-check`).** Takes the Questions, Classes, Question slugs, Class filter, Topic filter and sort, and returns the rows to show: each with its label, Class name (blank when untagged or its Class is deleted), topic, and Question Links A–Z. It also returns the Topic dropdown's entries for the chosen Class filter: distinct topics compared ignoring capital letters and surrounding spaces, A–Z, each shown with one of its spellings, and whether any Question in that filter has no topic. Class filter values are the same three kinds as on Practice Sets (shared constants for All classes and No class). Topic filter values can't collide with a real topic: All topics and No topic are fixed values, and each topic entry's value is its normalised text (lowercase, trimmed) behind a fixed prefix. When the Class filter changes and the chosen Topic isn't among the new entries, the Topic filter resets to All topics. Question labels come from the existing question-label derivation.
- **Pages list module (new pure module, `// @ts-check`).** Takes the Pages and Page slugs and the sort, and returns rows of title (with the "(untitled)" fallback) and URLs A–Z, sorted by title or urls.
- **Page controllers.** Each page controller reads the database, builds the controls row and the table, and wires the header helper, the filters and the store; the sort and filter rules live only in the pure modules. Each page reads the database once when it opens and re-renders from that data when a filter or the sort changes (today's Questions page re-reads on every filter change; that stops).
- **Controls rows.** Each page's controls (the New button, then any filters) sit in one flex row that wraps on narrow screens, styled once in the shared stylesheet and used by all three pages. The Questions page's Topic text box becomes a `select`.
- **Cells.** Practice Sets: Title link, Classes (comma list, blank when none), Questions (bare count), URLs (links, or "No URL assigned"). Questions: Question link, Class (blank when none), Topic (blank when none), Question Links (as today, or "No Question Link assigned"). Pages: Title link, URLs (links, or "No URL assigned").
- **Domain.** `CONTEXT.md` now says two topics that differ only in capital letters or surrounding spaces are the same topic. This spec reverses parts of ticket 02 of `.scratch/practice-set-list-filter-sort` (closed): the Sort dropdown is removed in favour of column headers; the Class sort no longer repeats a set under each of its Classes; sets with no Class come first when that column is sorted descending (still last ascending); and within each part of the URL sort, sets are ordered by their first URL rather than by title. Remembering, the fallbacks and the Class filter are kept.

## Testing Decisions

- A good test drives the page or module the way its caller does and asserts what the teacher would see (row order, header state, which options exist, what a reload restores), not internal calls. Expected values are literal, worked examples.
- **Seam 1 — each list page, as the teacher uses it (main seam).** The page controller tests render the page in jsdom with the database reads faked, then click header buttons, change filters, simulate a reload by rendering again, and assert the rows, headers (`aria-sort`, arrow), dropdown options, blank cells, empty-filter message and remembered state. The shared header helper is covered through these tests, not on its own. Prior art: `web/__tests__/unit/practice-set-manager.test.js`, `web/__tests__/unit/question-bank-manager.test.js`, `web/__tests__/unit/page-manager.test.js`.
- **Seam 2 — the pure list modules.** Unit tests cover the rules with many edge cases: each column's order in both directions, ties falling back to the first column A–Z in both directions, blank Classes and Topics last ascending / first descending, no URL or Question Link first ascending, Classes compared element by element, topics merged across capital letters and spaces, the Topic entries for each Class filter (including No class, and No topic offered only when it applies), the Topic reset when the Class changes, and remembered values that are stale, unknown, corrupt or unreadable. Prior art: `web/__tests__/unit/practice-set-list.test.js`.
- Waits use `vi.waitFor` or fake timers, never fixed sleeps (repo rule). Lint, typecheck and `test:coverage` pass in `web/`; new pure modules start with `// @ts-check`.
- Before merge, one browser QA pass over the three pages at desktop and phone widths (controls row wrapping, table not overflowing sideways, header buttons usable), against fake data rather than the real database. No automated layout check covers these pages.

## Out of Scope

- Group header rows under any sort (settled earlier: no headings).
- Fuzzy or typo-tolerant topic search, and editing or renaming topics from the list.
- Sorting or filtering the Lessons list, the Question picker, the Page Link and Question Link pickers, or the Practice Set editor.
- Multi-column sorting, and saving sort preferences anywhere but this browser.
- Changing how topics are stored or entered in the question editor.
- A new automated layout check script for these pages.

## Further Notes

- The Practice Sets work just shipped (`.scratch/practice-set-list-filter-sort`, closed). This spec builds on its pure module and its remembered-choices store.
- Topic spelling variants beyond capitals and spaces (e.g. "loop" vs "loops") still show as separate topics. The dropdown makes them easy to spot and fix by hand in the question editor.

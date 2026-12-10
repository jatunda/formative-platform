# 03: Questions as a sortable table, with No class

Status: ready-for-agent
Blocked by: 01

**What to build:** On the Questions page, the New Question button, the Class filter and the Topic filter (still a text box until 04) sit on one row, wrapping when narrow. The list gets the shared sortable header from 01: Question | Class | Topic | Question Links, all sortable, opening on Class ascending. Empty Class and Topic cells are blank; a Question tagged with a deleted Class counts as having no Class. The Class filter gains No class. The page reads the database once and re-renders from that data, and it remembers the Class filter, column and direction in this browser. The rules live in a new pure Questions list module; the page only wires it. See the spec (`.scratch/sortable-list-tables/spec.md`), user stories 24–32, 39–41.

**Seams:** Seam 1 (the Questions page as the teacher uses it), Seam 2 (the Questions list module).

- [ ] New Question, Class and Topic controls are on one row, which wraps on a narrow screen
- [ ] The header row reads Question, Class, Topic, Question Links; every header sorts, flips direction and shows ▲/▼ with `aria-sort`
- [ ] Question sorts A–Z by the label shown; Class by name, with untagged and deleted-Class Questions last ascending; Topic A–Z ignoring capital letters and surrounding spaces, with no topic last ascending; Question Links ascending puts Questions with no link first, then by first link A–Z
- [ ] Ties fall back to Question A–Z, whichever direction
- [ ] Opens on Class ascending
- [ ] The Class filter offers All classes, each Class A–Z, then No class; No class shows untagged and deleted-Class Questions
- [ ] Class and Topic cells are blank when empty; "No Question Link assigned" stays; "No questions match these filters" shows when filters match nothing
- [ ] Changing a filter or the sort does not read the database again
- [ ] The Class filter, column and direction survive a reload; a deleted Class or unknown saved value falls back to its default on its own; with storage blocked the page works without remembering
- [ ] The new pure module starts with `// @ts-check`; lint, typecheck and `test:coverage` pass in `web/`

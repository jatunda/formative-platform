# 01: Class column and Class filter on the Practice Sets list

Status: ready-for-agent

**What to build:** On the Practice Sets page, the teacher can see which Classes each Practice Set belongs to and narrow the list to one Class. A Practice Set has no Class of its own: it belongs to every Class its Questions are tagged with (see the Practice Set entry in `CONTEXT.md`). Questions with no Class, or tagged with a Class that no longer exists, add no Class. An empty Practice Set belongs to none.

The table gains a Class column listing the set's Class names A–Z, comma-separated (empty for a set with no Class). Above the table, a Class dropdown offers: All classes (the default), each Class by name A–Z (the same order the Questions page's dropdown uses), and No class. Choosing a Class shows only the sets that belong to it. No class shows only the sets that belong to no Class at all, so a set with five AP CSA Questions and one untagged Question shows under AP CSA, not under No class. The list is sorted A–Z by Practice Set title (case-insensitive), not by its stored id.

Put the logic for working out a set's Classes and deciding whether it passes the filter in a pure module with unit tests, so ticket 02 can build sort and remembering on it. The page only wires that module to the database reads and the DOM. Reuse what already exists (the Questions page's class dropdown setup, `getClasses`, `getAllQuestions`) rather than duplicating it; extract it into a shared helper if both pages would otherwise carry a copy.

- [ ] Each row's Class column lists that set's Classes A–Z, derived from its Questions
- [ ] Untagged Questions and Questions tagged with a deleted Class add no Class
- [ ] The dropdown offers All classes, each Class A–Z, and No class
- [ ] Choosing a Class lists exactly the sets with at least one Question in that Class
- [ ] No class lists exactly the sets that belong to no Class (empty sets included)
- [ ] The list is sorted A–Z by title, case-insensitive
- [ ] If the chosen filter matches nothing, the page says so instead of showing an empty table
- [ ] The new pure module starts with `// @ts-check`; lint, typecheck and `test:coverage` pass in `web/`

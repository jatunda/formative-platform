# 02: Pages as a sortable table

Status: ready-for-agent
Blocked by: 01

**What to build:** The Pages list gets the shared sortable header from 01: a header row reading Title | URLs, both sortable, with ▲/▼ and `aria-sort` on the sorted column. It opens on Title A–Z instead of stored-id order and remembers the sort column and direction in this browser. The sort rules live in a new pure Pages list module; the page only wires it. See the spec (`.scratch/sortable-list-tables/spec.md`), user stories 21–23 and 41.

**Seams:** Seam 1 (the Pages page as the teacher uses it), Seam 2 (the Pages list module).

- [ ] The header row reads Title, URLs; both headers are buttons that sort, flip direction and show ▲/▼ with `aria-sort`
- [ ] Title sorts A–Z ignoring case, with an untitled Page placed as "(untitled)"; Z–A when descending
- [ ] URLs ascending puts Pages with no URL first, then the rest by first URL A–Z; descending reverses it; ties fall back to Title A–Z
- [ ] Opens on Title ascending; the column and direction survive a reload; an unknown saved value falls back to the default; with storage blocked the page works without remembering
- [ ] "No URL assigned" and the "No pages yet" message stay
- [ ] The new pure module starts with `// @ts-check`; lint, typecheck and `test:coverage` pass in `web/`

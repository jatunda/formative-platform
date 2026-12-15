# 04: Page viewer reads over REST

Status: ready-for-agent
Blocked by: 02

**What to build:** A student opening a standalone Page by its Slug gets it without the Firebase SDK. The Page viewer resolves the Slug and reads the Page through the REST read function, then mounts embedded Questions through the same function. "Page not found" appears for a missing Slug, a Slug with no Page, and a URL with no Slug, as today. The import-graph guard adds the Page viewer. (Blocked by 02 only because both edit the guard test file.)

See the spec, user stories 19–21, and Implementation Decisions ("Page viewer over REST").

**Seams:** the read function.

- [ ] A Page reached by its Slug renders from a fake read function
- [ ] An unknown Slug, and a URL with no Slug, show "Page not found"
- [ ] Embedded Questions on a Page mount, and a missing one shows "not found"
- [ ] The Page viewer's import graph does not reach the Firebase SDK (guard test)
- [ ] `npm run lint`, `npm run typecheck` and `npm run test:coverage` in `web/` pass

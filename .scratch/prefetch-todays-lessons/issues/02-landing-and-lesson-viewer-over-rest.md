# 02: Landing page and Lesson viewer read over REST

Status: ready-for-agent
Blocked by: 01

**What to build:** The student landing page and the Lesson viewer load without the Firebase SDK, reading through the REST reader the Practice Set view already uses (local dev still reads from the emulator). Students see exactly what they see today, sooner:

- The landing page reads the Classes and each Class's Schedule for its Today's Day Index, and renders the same Do Now heading, Class links and "nothing today" entries.
- The Lesson viewer reads the day's Schedule, its Lessons (through the Lesson store over a read-only REST implementation of the storage port) and any embedded Questions. When the link has no Day Index, it reads the Class's Date Offset and computes Today's Day Index with the pure function from 01.
- The slow-connection message and error state behave as today on both pages.
- The import-graph guard adds the landing page and the Lesson viewer.

See the spec, user stories 4, 12–18, 22, 25, 28, and Implementation Decisions ("Read function", "Lessons over REST", "Day Index without the SDK").

**Seams:** the read function (each page's load step takes a fake read function over an in-memory database tree).

- [ ] The landing page renders the Do Now heading, a link per Class with Lessons today and a "nothing today" entry otherwise, from a fake read function
- [ ] The Lesson viewer renders a day's Lessons, and the "nothing today" message for an empty day
- [ ] The Lesson viewer with no Day Index in the link shows Today's Day Index computed from the Class's Date Offset
- [ ] Embedded Questions in a Lesson mount, and a missing one shows "not found"
- [ ] The slow-connection message and error state still appear on a slow or failed load
- [ ] Neither page's import graph reaches the Firebase SDK (guard test)
- [ ] `npm run lint`, `npm run typecheck` and `npm run test:coverage` in `web/` pass

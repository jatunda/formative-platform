# 03: Prefetch today's Lessons and show them instantly

Status: ready-for-agent
Blocked by: 02

**What to build:** A student taps a Class on the landing page and its Lessons appear straight away, with no loading skeleton.

- Once the landing page has rendered the Class list (rendering never waits on this), it reads the Lessons for every Class with Lessons today, in parallel, and saves them in localStorage through the shared storage adapter (quiet mode). One versioned key holds one entry per Class, `{ dayIndex, lessonIds, lessons }`, and a landing-page prefetch replaces the whole record. A failed prefetch is only logged.
- The Lesson viewer uses a stored entry only when its Class and Day Index both match. It renders that entry immediately, then always re-reads the day. If the Lesson list or any Lesson changed, it re-renders in place (no toast) and updates only its own Class's entry; if nothing changed, there is no redraw.
- With no matching entry, the viewer loads as in 02 and saves what it read as its Class's entry.
- The slow-connection message and error state apply only while nothing is on screen. A failed background re-check is logged and leaves the stored copy showing.
- No periodic re-checking.

See the spec, user stories 1–11, 17, 23, 24, and Implementation Decisions ("Prefetch", "Stored copy", "Lesson viewer flow").

**Seams:** the read function, and storage (a fake storage object handed to the shared storage adapter).

- [ ] The landing page's Class list renders before the prefetch's reads resolve
- [ ] After the landing load, fake storage holds an entry for every Class with Lessons today, and none for a Class with nothing today
- [ ] One test drives the landing load and then the Lesson viewer load: the viewer shows the stored Lessons before its own re-read resolves
- [ ] A changed Lesson on re-read re-renders the page and updates that Class's entry only, leaving the other Classes' entries intact
- [ ] Identical data on re-read leaves the rendered content node untouched
- [ ] A stored entry for a different Day Index is ignored
- [ ] With no entry, or with storage unavailable, the viewer loads normally; a direct-link load saves an entry
- [ ] A failed prefetch shows no error on the landing page; a failed re-check keeps the stored copy on screen
- [ ] Fake reads resolve on demand (deferred promises), never on a timer
- [ ] `npm run lint`, `npm run typecheck` and `npm run test:coverage` in `web/` pass

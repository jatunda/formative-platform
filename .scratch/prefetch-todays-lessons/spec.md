# Prefetch today's Lessons on the student landing page

Status: open (parent of issues 01–04)

## Problem Statement

A student opens mrhsieh.app, sees the list of Classes for today, and taps one. They then wait for the Lesson viewer to load, staring at a loading skeleton. The landing page has already worked out each Class's Today's Day Index and which Lessons are on it. The Lesson viewer starts again from nothing: it downloads the Firebase SDK, opens a live connection to the database, reads the day's Schedule a second time, and then reads each Lesson. The same overhead (SDK download plus connection) is paid on the landing page and on the standalone Page viewer, even though none of these pages ever writes or listens for live changes. Every open tab holds a database connection, which counts against the free plan's cap of 100 simultaneous connections. Students leave tabs open across periods.

## Solution

Student-facing pages read the database over plain REST, never the Firebase SDK, following `docs/adr/0015-read-on-load-pages-use-rest.md`. Once the landing page has listed the Classes, it quietly fetches the Lessons for every Class that has Lessons today and keeps them in the browser. When the student taps a Class, the Lesson viewer shows the stored Lessons straight away, with no skeleton. It then re-reads that day in the background and swaps in the latest version only if the teacher has changed something. When there's no stored copy (a direct link, or a tap before the prefetch finished), the Lesson viewer loads as it does today, only faster because it uses REST. The standalone Page viewer also switches to REST.

## User Stories

1. As a student, I want a Class's Lessons to appear immediately when I tap the Class on the landing page, so that I can start the Do Now without waiting.
2. As a student, I want every Class with Lessons today to open immediately, not just one, so that I'm covered if I take two or more of the teacher's Classes.
3. As a student opening the site for the first time on a device, I want tapping a Class to be instant too, so that speed doesn't depend on any history of mine.
4. As a student, I want the landing page to list the Classes as quickly as it does today, so that the prefetch never delays the list I'm choosing from.
5. As a student who taps a Class before the prefetch has finished, I want the Lesson viewer to load normally, so that I never see a broken or empty page.
6. As a student whose prefetch failed (bad Wi-Fi), I want the landing page to show no error about it, so that I'm not confused by a background step I didn't ask for.
7. As a student, I want the Lesson viewer to show the teacher's latest version of the Lessons, so that I don't work from an outdated copy.
8. As a student looking at a prefetched Lesson that the teacher edited after I loaded the landing page, I want the page to switch to the edited version by itself shortly after it opens, so that I don't have to know to refresh.
9. As a student, I want the page not to flicker or redraw when nothing changed, so that it doesn't jump while I'm reading.
10. As a student who refreshes the Lesson viewer, I want it to show instantly and then confirm it's up to date, so that a refresh is both fast and current.
11. As a student, I want a stored copy from another day never to be shown, so that I never see yesterday's Lessons as today's.
12. As a student who opens the Lesson viewer from a direct link or bookmark (no landing page visit), I want it to load correctly, so that links the teacher shares keep working.
13. As a student who opens the Lesson viewer with no Day Index in the link, I want it to show today's Lessons for that Class, so that a link without a day still works.
14. As a student on a day with no Lessons for my Class, I want the viewer to say so, as it does today, so that I know there's nothing to do.
15. As a student, I want any Question embedded in a Lesson to still work in the Lesson viewer, so that the switch to REST doesn't break embedded Questions.
16. As a student, I want an embedded Question Link whose Question no longer exists to show "not found" as it does today, so that the page still renders around it.
17. As a student on an iPhone, iPad, Safari or Firefox, I want the same instant load, so that speed doesn't depend on my browser.
18. As a student on a slow connection, I want the existing "this is taking longer than expected" message and error state to still appear when a load really is slow or fails, so that I know to check my Wi-Fi.
19. As a student opening a standalone Page by its Slug, I want it to load without the Firebase SDK, so that it opens faster.
20. As a student opening a Page Slug that doesn't exist, I want the "Page not found" message as today, so that a bad link is clear.
21. As a student, I want the Page viewer's embedded Questions to keep working, so that Pages with Question Links behave as before.
22. As the teacher, I want student pages not to hold open database connections, so that I stay under the free plan's 100-connection cap as my student count grows.
23. As the teacher, I want the prefetch to cost only a small share of the free plan's monthly downloads (about 1–2% at 200 students), so that I never pay for it.
24. As the teacher, I want an edit I make to reach students on their next load or refresh, as it does today, so that nothing about publishing changes for me.
25. As the teacher, I want local development to keep reading from the Database emulator, never production, so that testing doesn't touch real data.
26. As the teacher, I want my own pages (editor, Lesson Planning, managers) to keep working exactly as before on the SDK, so that this change doesn't touch the pages that write.
27. As the teacher, I want the editor's live preview of embedded Questions to keep working, so that the shared Question embed loader's change doesn't break authoring.
28. As a student, I want the landing page's Do Now heading and its "nothing today" entries to stay as they are, so that the page looks the same.

## Implementation Decisions

- **Rule (ADR 0015):** a page that reads on load uses REST; a page that reads and writes regularly uses the SDK. In scope: the landing page, the Lesson viewer and the Page viewer switch to REST. The Practice Set view already uses it. Every teacher page writes, so each stays on the SDK; only shared modules they import change (see below).
- **No SDK in a student page's import graph.** No module a student page loads may import the Firebase SDK, directly or through another module, or the SDK still downloads. Today `lesson-store.js` (through `realtime-store.js` and `database-handle.js`), `question-embed.js` (through `question-database-utils.js`) and `date-utils.js` (through `database-utils.js`) all pull it in. Each SDK-bound entry point moves out of the shared module, or is handed in from outside, as below.
- **Read function.** Student pages read through a read function `(segments: string[]) => Promise<value | null>` built from the REST reader module's `readPath` with the page's `fetch` and `hostname`, the shape the Practice Set view already builds. Each page's load step takes this function, so tests pass a fake. The REST reader module already routes localhost to the emulator.
- **Lessons over REST.** The Lesson store already reads through a storage port (`read(path)` / `update`). A read-only REST implementation of that port (its `update` rejects) lets the Lesson viewer and the prefetch keep reading Lessons through the Lesson store, so the `content` path stays inside the Lesson store module. The Lesson store module keeps only `createLessonStore(store)` and becomes SDK-free. The SDK-bound `lessonStore()` convenience moves next to the Realtime store adapter, and its teacher-side callers (editor, Lesson search, Schedule day view) import it from there.
- **Day Index without the SDK.** Today's Day Index is computed from the Class's Date Offset. The landing page already has every Class's `dateOffset` from its one `classes` read. The Lesson viewer, when given no `day`, reads that Class's Date Offset over REST. The calculation becomes a pure function of (today, Date Offset) in the SDK-free business-days module, and the Lesson viewer stops importing `date-utils.js`. It is shared by the SDK path the teacher pages use and the REST path the student pages use, with no second copy of the business-day maths.
- **Question embed loader.** The loader takes the read function as an input and no longer imports the Question database module. The Lesson viewer and Page viewer pass the REST one. The editor's live preview keeps reading through the SDK by passing an SDK-backed read function. When reading over REST it should read only the Slug entries it needs (`questionSlugIndex/<slug>`) rather than the whole Question Slug index.
- **Page viewer over REST.** It resolves the Slug (`slugIndex/<slug>`) and reads the Page (`pages/<id>`) through the read function, then mounts Question embeds the same way. Its "Page not found" paths are unchanged.
- **Prefetch.** After the landing page has rendered the Class list (rendering never waits on the prefetch), it reads the Lessons for every Class whose Schedule has Lessons today, all in parallel. There is no click history, ranking or time window. A failed prefetch is logged to the console and nothing else.
- **Stored copy.**
  - The prefetch saves, per Class, `{ dayIndex, lessonIds, lessons }`, where `lessons` maps id → Lesson.
  - It goes through the shared storage adapter (quiet mode) in localStorage, so it also survives a new tab or a home-screen launch, under one versioned key.
  - The record holds one entry per Class. A landing-page prefetch replaces the whole record, so only the latest day's copies are kept and old days never pile up. The Lesson viewer only ever writes its own Class's entry and leaves the other Classes' entries as they are.
  - A copy is used only when both the Class and the Day Index match the viewer's.
  - When localStorage is unavailable, nothing is stored and the viewer loads normally.
- **Lesson viewer flow.**
  1. Resolve the Day Index (from the link, or computed as above).
  2. If a matching stored copy exists, render it immediately with Question embeds, replacing the skeleton.
  3. Always re-read that day's Schedule and its Lessons over REST.
  4. If the Lesson list or any Lesson differs from what's on screen, re-render in place with no toast, and update this Class's stored entry. If nothing changed, do nothing: no redraw.
  5. With no stored copy, render from the fresh read, exactly as today, and save it as this Class's stored entry, so a refresh after a direct-link load is instant too.
  6. The connection-timeout escalation and error state apply only when nothing has been rendered yet. A background re-check that fails after a stored copy is showing is logged and leaves the copy on screen.
- **No periodic re-check.** The viewer checks only on load or refresh. Periodic checking was costed (about 3% of the plan) and declined.
- **Sequencing.** See `issues/`. 01 (prefactor: shared modules SDK-free, import-graph guard) comes first, then 02 (landing page and Lesson viewer over REST). 03 (prefetch and stored copy) and 04 (Page viewer over REST) both follow 02 and can run in parallel. 04 waits for 02 only because both edit the guard test file.

## Testing Decisions

- Tests check what the page shows (content rendered, skeleton gone, "nothing today" or "not found" text, error state) and what's in fake storage, never which internal functions were called or in what order.
- **Seam 1, the read function:** each page's load step gets a fake read function over an in-memory database tree. No Firebase mock is needed for student pages once they're on REST.
- **Seam 2, storage:** a fake storage object handed to the shared storage adapter. One test drives the landing load, which fills fake storage, then the Lesson viewer load, which renders from it, proving the handoff end to end at unit level.
- **Cases to cover:**
  - prefetched copy rendered before the re-read resolves (a deferred fake read);
  - re-read with a changed Lesson re-renders and updates storage;
  - re-read with the same data leaves the DOM node untouched;
  - stored copy for a different Day Index is ignored;
  - no stored copy loads normally;
  - unavailable storage loads normally;
  - a failed prefetch shows no error on the landing page;
  - a failed background re-check keeps the stored copy on screen;
  - a missing `day` computes the Day Index from the Date Offset;
  - Page viewer found, not found and no Slug;
  - Question embed found and not found through the read function;
  - the landing page's Class list (links, "nothing today" entries, the Do Now heading) renders before the prefetch's reads resolve, and is unchanged from today;
  - the slow-connection message and error state on the Lesson viewer when nothing has rendered yet;
  - the viewer writes back only its own Class's entry, leaving the other Classes' entries intact;
  - a direct-link load saves a stored entry;
  - the editor's preview still mounts embedded Questions through its SDK-backed read function (existing editor or embed tests).
- **Import-graph guard:** a unit test walks the static imports of each student page's entry module (landing, Lesson viewer, Page viewer, Practice Set view) and fails if any reaches the Firebase SDK. That keeps ADR 0015 true as the code changes.
- **Prior art:** `web/__tests__/unit/practice-view.test.js` (REST-reading student page), `web/__tests__/unit/database-rest.test.js` (`readPath` with fake fetch), `web/__tests__/unit/view.test.js`, `landing.test.js`, `landing-page.test.js`, `page-view.test.js`, `question-embed.test.js`, `date-utils.test.js` (existing behaviour these keep passing), and the storage adapter's existing tests.
- Fake reads resolve on demand (deferred promises), never on a timer, per the repo's no-fixed-waits rule.
- Gate: `npm run lint`, `npm run typecheck`, `npm run test:coverage` in `web/`. New pure modules start with `// @ts-check`.

## Out of Scope

- Periodic re-checking while a page is open (costed and declined; edits reach students on load or refresh).
- Click history, "most clicked" ranking or a recency window for choosing what to prefetch.
- Browser prerendering (Speculation Rules). It's Chrome-only, and a large share of students use Safari or iPhone.
- Switching any teacher page off the SDK. Every teacher page writes (checked 2026-12-15), so under ADR 0015's rule none qualifies for REST.
- Live updates on student pages.
- Prefetching anything for the Page viewer or Practice Sets.
- Defining "Do Now" in `CONTEXT.md` (deliberately left undefined).

## Further Notes

- Measured on 2026-12-15 against the live database: 5 Classes. Lessons have a median size of 0.8 KB and a maximum of 1.8 KB, and a Class-day's Lessons total at most 2.0 KB. A REST re-check of one day is about 1.3 KB including headers and takes about 0.2 s. No Lesson currently embeds a Question Link.
- Cost estimate at 200 students for a 22-day month: about 130 MB for the prefetch plus about 17 MB for re-checks on load, against the free plan's 10 GB of database downloads.
- Decision record: `docs/adr/0015-read-on-load-pages-use-rest.md` (extends ADR 0004's REST choice for Practice Sets).

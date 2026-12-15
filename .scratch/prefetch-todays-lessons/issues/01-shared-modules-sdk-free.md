# 01: Shared modules stop pulling in the Firebase SDK

Status: ready-for-agent

**What to build:** A prefactor that makes the REST switch easy. Nothing changes for students or the teacher. Today a student page that imports the Lesson store, the Question embed loader or the Day Index helper drags in the Firebase SDK through them. After this ticket:

- The Lesson store module holds only the storage-agnostic Lesson store. The SDK-bound convenience that builds it over the page's database lives beside the Realtime store adapter, and its teacher-side callers (editor, Lesson search, Schedule day view) import it from there.
- The Question embed loader takes a read function (path segments → value or null) instead of importing the Question database module. The editor's live preview passes an SDK-backed read function, and the Lesson viewer and Page viewer pass one too (SDK-backed for now; tickets 02 and 04 swap in REST).
- Today's Day Index is a pure function of (today, Date Offset) in the SDK-free business-days module. The existing Date Offset–aware helper reuses it, so the business-day maths lives in one place.
- An import-graph guard test walks the static imports of the Practice Set view's entry module and fails if any reaches the Firebase SDK. It is written to take a list of student page entry modules, so tickets 02 and 04 only add entries.

See the spec (`.scratch/prefetch-todays-lessons/spec.md`), Implementation Decisions ("No SDK in a student page's import graph", "Lessons over REST", "Day Index without the SDK", "Question embed loader"), and `docs/adr/0015-read-on-load-pages-use-rest.md`.

**Seams:** the read function (Question embed loader).

- [ ] Importing the Lesson store module, the Question embed loader or the business-days module no longer reaches the Firebase SDK
- [ ] The editor, Lesson search and Schedule day view still read and write Lessons as before
- [ ] The Question embed loader mounts a found Question and shows "not found" for a missing one, through a fake read function
- [ ] The editor's live preview still mounts embedded Questions
- [ ] The pure Day Index function matches the existing helper's results for the same Date Offset (weekend, Date Offset 0, positive and negative)
- [ ] The import-graph guard passes for the Practice Set view and fails on a fixture module that imports the SDK
- [ ] `npm run lint`, `npm run typecheck` and `npm run test:coverage` in `web/` pass

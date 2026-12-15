---
status: accepted
---

# Read-on-load pages use REST; only pages that read and write regularly use the Firebase SDK

The rule: a page that reads its data when it loads (and again on a refresh) reads over REST. Only a page that reads and writes regularly while open uses the Firebase SDK. Today that splits along student and teacher lines. Student-facing pages (the landing page, the Lesson viewer, the Page viewer, the Practice Set view) read through the Realtime Database's public REST API (`web/database-rest.js`), not the Firebase JS SDK. These pages read a few paths once and never write. For them the SDK is pure overhead: a large script download, a connection handshake before the first read, and a live connection held for as long as the tab stays open. Those open connections count against the free plan's cap of 100 simultaneous connections. With one teacher and up to about 200 students, who leave tabs open across periods, that cap is the first limit the platform would hit. Teacher pages stay on the SDK because they write (atomic multi-path updates, sign-in), and staying connected is worth it on pages that read and write repeatedly.

## Consequences

- The code has two database access paths on purpose. Don't "tidy" a read-on-load page back onto the SDK, or a read-and-write page onto REST. A new page picks its path by this rule, not by who uses it.
- No student page has ever used live updates (they read once with the SDK's `get()`), so nothing is lost: a Lesson the teacher edits mid-class reaches a student's open page through a re-read (the viewer re-checks after rendering a prefetched copy) or a refresh, as before. A future "live" student feature would need REST streaming or the SDK, and its own decision.
- ADR 0004 already records this choice for Practice Sets; this ADR extends it to every student-facing page.

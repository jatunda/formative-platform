# 02: Sort the Practice Sets list, and remember filter and sort

Status: ready-for-agent
Blocked by: 01

**What to build:** A Sort dropdown on the Practice Sets page, next to the Class filter from 01, with three choices:

- **Name** (default): A–Z by title, case-insensitive.
- **Class**: the list is grouped by Class, Classes A–Z. A Practice Set that belongs to several Classes appears once under each of them, as a full row; its Class column still lists all of its Class names, so the repeat reads as the same set. Sets with no Class come last. Within each group, A–Z by title. With a single Class filter selected, this shows just that Class's group.
- **No URL first**: sets with no URL assigned come first, then the rest; A–Z by title within each part.

The page remembers the teacher's filter and sort in this browser and reopens with them. If the remembered Class no longer exists, the filter falls back to All classes; an unrecognised remembered sort falls back to Name. Where the browser blocks storage, the page still works and simply doesn't remember. Reuse the existing storage adapter (`storage.js`) rather than touching `localStorage` directly.

Build the sort as part of the pure module from 01, with unit tests; the page only wires it up.

- [ ] Sort dropdown offers Name, Class, No URL first; Name is the default
- [ ] Class sort repeats a mixed set under each of its Classes, each row showing all its Class names
- [ ] Class sort puts sets with no Class last
- [ ] No URL first puts sets without a URL before the rest
- [ ] Ties in every sort fall back to A–Z by title
- [ ] Filter and sort survive a reload in the same browser
- [ ] A remembered Class that was deleted falls back to All classes; an unknown sort falls back to Name
- [ ] With storage unavailable, the page loads and filters/sorts normally
- [ ] Lint, typecheck and `test:coverage` pass in `web/`

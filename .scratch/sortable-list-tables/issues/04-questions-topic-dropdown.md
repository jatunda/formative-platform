# 04: Questions Topic dropdown

Status: ready-for-agent
Blocked by: 03

**What to build:** On the Questions page, the Topic text box becomes a Topic dropdown: All topics, then each topic used by the Questions the Class filter allows, A–Z, then No topic when at least one of those Questions has no topic. Topics that differ only in capital letters or surrounding spaces are one entry (see the Question entry in `CONTEXT.md`), and choosing one shows every Question with any of its spellings. When the Class filter changes and the new list no longer offers the chosen topic (or No topic), the Topic goes back to All topics. The Topic choice is remembered in this browser alongside the Class filter and is checked against the remembered Class on load. Topic values cannot be mistaken for a real topic. See the spec (`.scratch/sortable-list-tables/spec.md`), user stories 33–38.

**Seams:** Seam 1 (the Questions page as the teacher uses it), Seam 2 (the Questions list module).

- [ ] The Topic control is a dropdown listing All topics, the Class filter's topics A–Z, then No topic only when it applies
- [ ] Topics differing only in capital letters or surrounding spaces appear once, and choosing one shows Questions with any of those spellings; No topic shows only Questions with no topic
- [ ] The dropdown follows the Class filter (All classes, one Class, No class)
- [ ] Changing the Class resets a Topic the new list doesn't offer to All topics
- [ ] A real topic named like a fixed value (e.g. "(none)") is still its own entry and filters correctly
- [ ] The Topic choice survives a reload; a remembered Topic that the remembered Class no longer offers falls back to All topics
- [ ] Lint, typecheck and `test:coverage` pass in `web/`

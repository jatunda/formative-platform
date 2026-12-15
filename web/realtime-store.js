// @ts-check
// Adapts a Firebase Realtime Database to the small read/update port that
// storage-agnostic modules (slug-index.js, lesson-store.js) take, so they
// stay pure and testable against the Firebase test double.
import {
  ref,
  get,
  update
} from "https://www.gstatic.com/firebasejs/10.4.0/firebase-database.js";
import { getDb } from "./database-handle.js";
import { createLessonStore } from "./lesson-store.js";

/**
 * The storage port: `read` resolves a path to its value (null when absent);
 * `update` applies a multi-path update atomically, `null` values deleting
 * (Realtime Database semantics).
 * @typedef {object} Store
 * @property {(path: string) => Promise<any>} read
 * @property {(updates: Record<string, any>) => Promise<void>} update
 */

/**
 * @param {import("./database-handle.js").Database} db
 * @returns {Store}
 */
export function realtimeStore(db) {
  return {
    read: async (path) => {
      const snap = await get(ref(db, path));
      return snap.exists() ? snap.val() : null;
    },
    update: (updates) => update(ref(db), updates),
  };
}

/**
 * The Lesson store over the page's database (see database-handle.js), for
 * the teacher pages that read and write Lessons. Here rather than in
 * lesson-store.js so that module stays free of the Firebase SDK. Call it per
 * use rather than once at import time, so it picks up the handle the page
 * initialized.
 */
export function lessonStore() {
  return createLessonStore(realtimeStore(getDb()));
}

/**
 * A read function over the page's database (see database-handle.js), for a
 * teacher page handing shared code (question-embed.js) the same shape of
 * read a student page builds from database-rest.js's readPath.
 * @returns {import("./database-rest.js").DatabaseRead}
 */
export function realtimeRead() {
  return (segments) => realtimeStore(getDb()).read(segments.join("/"));
}

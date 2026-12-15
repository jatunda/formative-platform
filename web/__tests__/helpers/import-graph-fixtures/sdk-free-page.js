// Fixture for the import-graph guard: mentions the SDK only in a comment and
// a string, imports other libraries by URL, imports a module that imports it
// back (a cycle), and loads a computed specifier with import(), none of
// which reaches the SDK.
// import { ref } from "https://www.gstatic.com/firebasejs/10.4.0/firebase-database.js";
import { helper } from './sdk-free-helper.js';
export { highlight } from 'https://cdn.example.com/highlighter.js';
export { format } from '//cdn.example.com/formatter.js';

export const note = 'import "https://www.gstatic.com/firebasejs/10.4.0/firebase-database.js"';
export const useHelper = () => helper();
export const loadLater = (name) => import(name);

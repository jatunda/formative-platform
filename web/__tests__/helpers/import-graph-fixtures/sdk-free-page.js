// Fixture for the import-graph guard: mentions the SDK only in a comment and
// a string, imports another library by URL, and imports a module that imports
// it back (a cycle), none of which reaches the SDK.
// import { ref } from "https://www.gstatic.com/firebasejs/10.4.0/firebase-database.js";
import { helper } from './sdk-free-helper.js';
export { highlight } from 'https://cdn.example.com/highlighter.js';

export const note = 'import "https://www.gstatic.com/firebasejs/10.4.0/firebase-database.js"';
export const useHelper = () => helper();

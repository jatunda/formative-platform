// Fixture for the import-graph guard: loads a module that imports the
// Firebase SDK only on demand, through a dynamic import(), and another
// through a dynamic import() of a template literal with no expressions
// (one with an expression is computed, so it can't be followed).
export const readLater = () => import('./reads-database.js');
export const helpLater = () => import(`./sdk-free-helper.js`);
export const loadNamed = (name) => import(`./${name}.js`);

// Fixture for the import-graph guard: loads a module that imports the
// Firebase SDK only on demand, through a dynamic import().
export const readLater = () => import('./reads-database.js');

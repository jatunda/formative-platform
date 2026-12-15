// Fixture for the import-graph guard: imports the Firebase SDK.
import { ref, get } from "https://www.gstatic.com/firebasejs/10.4.0/firebase-database.js";

export const readSomething = () => get(ref(null, 'x'));

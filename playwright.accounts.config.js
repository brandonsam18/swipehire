// Checks that need accounts: `npm run check:accounts` runs them against the local
// Firebase emulators, with made-up players. Never the real project (see account.js).
import appChecks from "./playwright.config.js";

// One at a time, since they share one database.
export default { ...appChecks, testMatch: "*.accounts.js", fullyParallel: false, workers: 1, use: { ...appChecks.use, actionTimeout: 10000 } };

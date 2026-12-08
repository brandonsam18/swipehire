// Demo mode (the site's address with ?demo): SwipeHire as a sample player. The
// script at the top of index.html has already swapped the browser's storage for
// an empty one that only lasts until the page closes, so nothing here can read
// or change real progress. Accounts are off too (see account.js).
import { buildDemo } from "./demo-data.js";

export const isDemo = window.swipeHireDemo === true;

/** The sample player's postings and friends, or null outside the demo. */
export const demo = isDemo ? buildDemo() : null;

if (demo) {
  for (const [key, value] of Object.entries(demo.storage)) localStorage.setItem(key, JSON.stringify(value));
}

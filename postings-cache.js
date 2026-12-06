// A copy of the open postings saved on this device (in IndexedDB), so opening
// SwipeHire again can show the deck right away while a fresh copy downloads.
// Storage can be blocked or cleared (private browsing, low space), so every
// step here fails quietly: without a copy, the app simply downloads as usual.

const DATABASE_NAME = "swipehire-cache";
const STORE_NAME = "postings";
const OPEN_POSTINGS_KEY = "open";
// Older copies are skipped: after this long, it's better to wait for fresh postings.
const MAX_AGE_MS = 3 * 86400000;

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore(mode, use) {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, mode);
      const request = use(transaction.objectStore(STORE_NAME));
      transaction.oncomplete = () => resolve(request?.result);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

/** The saved open postings, or null if there's no recent copy (or storage is unavailable). */
export async function readCachedPostings(now = Date.now()) {
  try {
    const saved = await withStore("readonly", (store) => store.get(OPEN_POSTINGS_KEY));
    if (!saved || !Array.isArray(saved.postings) || now - saved.savedAt > MAX_AGE_MS) return null;
    return saved.postings;
  } catch {
    return null;
  }
}

/** Saves a copy of the open postings for next time. */
export async function cachePostings(postings) {
  try {
    await withStore("readwrite", (store) => store.put({ savedAt: Date.now(), postings }, OPEN_POSTINGS_KEY));
  } catch {
    // Not saved; the next visit downloads the postings instead.
  }
}

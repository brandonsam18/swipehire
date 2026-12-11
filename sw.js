// Keeps a copy of SwipeHire's own files, so it opens with no signal (on a subway,
// a plane, or in a dead spot). With a signal, files always come from the network
// first, so a published update shows up on the next visit; the copy is only for
// when the network fails or takes too long. The internship list and the player's
// progress have their own copies on the device (postings-cache.js, sync.js).

const CACHE_NAME = "swipehire-app";
// After this long, a slow network loses to the saved copy (and still updates it for next time).
const NETWORK_WAIT_MS = 4000;

// Everything the live site serves (APP_FILES in deploy.sh; a test checks they match).
const APP_FILES = [
  "index.html", "sw.js", "app.js", "styles.css", "tour.js", "friends.js", "friends-api.js",
  "friends-view.js", "invites.js", "invites-view.js", "challenges.js", "moments.js", "prep.js",
  "apply-soon.js", "offers.js", "pay.js", "seasons.js", "repeats.js", "home-screen.js",
  "home-screen-view.js", "apply-session.js", "apply-session-view.js", "goal.js", "goal-view.js", "passed.js", "hidden-companies.js", "import-list.js", "import-view.js", "delete-account.js", "delete-account-api.js", "delete-account-view.js", "offers-view.js",
  "own-postings.js", "own-postings-view.js", "alerts.js", "choices.js", "filter-picker.js", "alerts-view.js", "phone-layout.js",
  "daily-plan.js", "daily-plan-view.js", "bosses.js", "bosses-view.js", "merge-progress.js",
  "sync.js", "demo-data.js", "demo-mode.js", "demo-friends.js", "feedback.js", "feedback-api.js",
  "feedback-view.js", "tips.js", "tips-view.js", "recap.js", "recap-view.js", "recap-picture.js",
  "apply-check.js", "apply-check-view.js", "role-cards.js", "download.js", "export.js",
  "postings-cache.js", "school-year.js", "job-details.js", "job-details-view.js", "calendar.js",
  "stats.js", "stats-view.js", "stats-sections.js", "weekly.js", "resume.js", "resume-view.js",
  "resume-versions.js", "contacts.js", "contacts-view.js", "duels.js", "duel-questions.js",
  "duels-view.js", "quest-map.js", "quest-map-view.js", "rejection-cards.js",
  "rejection-cards-view.js", "skill-list.js", "skill-gaps.js", "skill-gaps-view.js", "nudges.js",
  "application-details.js", "details-view.js", "answers.js", "answers-view.js", "shop.js",
  "shop-view.js", "items.js", "celebrations.js", "coin-icon.js", "coin.svg", "fields.js",
  "locations.js", "logos.js", "roles.js", "game.js", "deck.js", "celebrate.js", "theme.js",
  "account.js", "activity.js", "welcome.js", "firebase-config.js", "logo.svg",
  "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png",
];

// Other sites' files that never change at the same address: the Firebase library,
// fonts, and the PDF reader for résumés. These come from the copy first.
const UNCHANGING_HOSTS = ["www.gstatic.com", "fonts.googleapis.com", "fonts.gstatic.com", "cdnjs.cloudflare.com"];
// Saved right away, so a logged-in player can open SwipeHire offline after just one visit (see account.js).
const FIREBASE_FILES = ["firebase-app", "firebase-auth", "firebase-firestore"].map(
  (name) => `https://www.gstatic.com/firebasejs/13.2.0/${name}.js`,
);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.all([
          cache.addAll(APP_FILES.map((file) => new Request(file, { cache: "no-cache" }))),
          // Not needed to open as a guest, so a failure here doesn't stop the rest.
          ...FIREBASE_FILES.map((url) => cache.add(url).catch(() => {})),
        ]),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

async function networkFirst(event, cacheKey) {
  const cache = await caches.open(CACHE_NAME);
  const network = fetch(event.request).then((response) => {
    if (response.ok) cache.put(cacheKey, response.clone());
    return response;
  });
  event.waitUntil(network.catch(() => {}));
  const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_WAIT_MS, null));
  try {
    const response = await Promise.race([network, timeout]);
    if (response) return response;
  } catch {
    // Offline: the saved copy below.
  }
  return (await cache.match(cacheKey, { ignoreSearch: true })) ?? network;
}

async function savedFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok || response.type === "opaque") cache.put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin === self.location.origin) {
    // Every page address (like ?demo or #invite links) is the same index.html.
    event.respondWith(networkFirst(event, request.mode === "navigate" ? "index.html" : request));
  } else if (UNCHANGING_HOSTS.includes(url.hostname)) {
    event.respondWith(savedFirst(request));
  }
  // Everything else (internship lists, accounts, Friends) goes straight to the network, as before.
});

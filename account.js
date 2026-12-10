// Accounts and cloud saves, using Firebase Authentication and Cloud Firestore.
// Firebase is only downloaded when firebase-config.js has a project config;
// without one the app runs in guest mode, saving progress in the browser.
import { isDemo } from "./demo-mode.js";
import { FIREBASE_CONFIG } from "./firebase-config.js";

const FIREBASE_URL = "https://www.gstatic.com/firebasejs/13.2.0";

export const accountsAvailable = Boolean(FIREBASE_CONFIG) && !isDemo;

let firebase = null;

// For testing on this computer only: http://localhost:8124/?emulators=1 uses the
// local Firebase emulators (npm run emulators) instead of the real project. It can't
// switch on anywhere else, so the live site always uses real Firebase.
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);
const useEmulators = LOCAL_HOSTS.has(location.hostname) && new URLSearchParams(location.search).has("emulators");

async function loadFirebase() {
  if (firebase) return firebase;
  if (isDemo) throw new Error("Accounts are off in the demo");
  const [appModule, authModule, firestoreModule] = await Promise.all([
    import(`${FIREBASE_URL}/firebase-app.js`),
    import(`${FIREBASE_URL}/firebase-auth.js`),
    import(`${FIREBASE_URL}/firebase-firestore.js`),
  ]);
  const app = appModule.initializeApp(FIREBASE_CONFIG);
  firebase = {
    auth: authModule.getAuth(app),
    db: firestoreModule.getFirestore(app),
    ...authModule,
    ...firestoreModule,
  };
  if (useEmulators) {
    authModule.connectAuthEmulator(firebase.auth, `http://${location.hostname}:9099`, { disableWarnings: true });
    firestoreModule.connectFirestoreEmulator(firebase.db, location.hostname, 8181);
  }
  return firebase;
}

/**
 * Calls onChange(user) with the signed-in user (or null) right away and again
 * whenever someone logs in or out. Falls back to guest mode if Firebase can't load.
 */
export async function watchUser(onChange) {
  if (!accountsAvailable) {
    onChange(null);
    return;
  }
  try {
    const { auth, onAuthStateChanged } = await loadFirebase();
    onAuthStateChanged(auth, onChange);
  } catch {
    onChange(null);
  }
}

export async function createAccount(email, password) {
  const { auth, createUserWithEmailAndPassword } = await loadFirebase();
  await createUserWithEmailAndPassword(auth, email, password);
}

export async function logIn(email, password) {
  const { auth, signInWithEmailAndPassword } = await loadFirebase();
  await signInWithEmailAndPassword(auth, email, password);
}

export async function logInWithGoogle() {
  const { auth, signInWithPopup, GoogleAuthProvider } = await loadFirebase();
  await signInWithPopup(auth, new GoogleAuthProvider());
}

export async function sendPasswordReset(email) {
  const { auth, sendPasswordResetEmail } = await loadFirebase();
  await sendPasswordResetEmail(auth, email);
}

export async function logOut() {
  const { auth, signOut } = await loadFirebase();
  await signOut(auth);
}

/** The loaded Firebase services (Auth and Firestore functions), for friends-api.js. */
export function firebaseServices() {
  return loadFirebase();
}

/** The player's saved progress, or null for a brand-new account. */
export async function loadCloudProgress(userId) {
  const { db, doc, getDoc } = await loadFirebase();
  const snapshot = await getDoc(doc(db, "users", userId));
  return snapshot.exists() ? snapshot.data() : null;
}

/**
 * Saves change(progress) in one step, where `progress` is what the account holds at that
 * moment (null for a new one). If another device saves at the same time, it runs again
 * with the newer progress. Returns what was saved.
 */
export async function updateCloudProgress(userId, change) {
  const { db, doc, runTransaction, serverTimestamp } = await loadFirebase();
  const player = doc(db, "users", userId);
  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(player);
    const progress = change(snapshot.exists() ? snapshot.data() : null);
    transaction.set(player, { ...progress, updatedAt: serverTimestamp() });
    return progress;
  });
}

/**
 * Calls listener(progress) each time any device saves, or with null if the server says the
 * account holds nothing. Returns a function that stops listening.
 */
export function watchCloudProgress(userId, listener) {
  let stopped = false;
  let unsubscribe = () => {};
  loadFirebase().then(({ db, doc, onSnapshot }) => {
    if (stopped) return;
    // Firebase reconnects by itself; an error here means the player logged out.
    unsubscribe = onSnapshot(doc(db, "users", userId), (snapshot) => {
      if (snapshot.exists()) listener(snapshot.data());
      // With no signal, Firestore also says "nothing there" until it hears from the server.
      else if (!snapshot.metadata.fromCache) listener(null);
    }, () => {});
  });
  return () => {
    stopped = true;
    unsubscribe();
  };
}

const ERROR_MESSAGES = {
  "auth/invalid-email": "That doesn't look like an email address.",
  "auth/invalid-credential": "Wrong email or password.",
  "auth/wrong-password": "Wrong email or password.",
  "auth/user-not-found": "No account uses that email yet. Create one instead?",
  "auth/email-already-in-use": "An account already uses that email. Try logging in instead.",
  "auth/weak-password": "Passwords need at least 6 characters.",
  "auth/missing-password": "Enter your password.",
  "auth/too-many-requests": "Too many tries. Wait a minute and try again.",
  "auth/network-request-failed": "Couldn't reach the server. Check your connection.",
  "auth/popup-closed-by-user": "The Google window was closed before signing in.",
  "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups and try again.",
  "auth/user-mismatch": "That's a different account. Choose the one you're logged in with.",
  "auth/requires-recent-login": "Log in again to show it's you.",
  unavailable: "Couldn't reach the server. Check your connection and try again.",
  "auth/unauthorized-domain": "This website isn't on the Firebase project's allowed list yet.",
};

/** A message a player can act on, for a Firebase error. */
export function friendlyError(error) {
  if (ERROR_MESSAGES[error?.code]) return ERROR_MESSAGES[error.code];
  // Include Firebase's error code so an unexpected problem can be looked up.
  const code = error?.code ? ` (${error.code})` : "";
  return `Something went wrong${code}. Check your connection and try again.`;
}

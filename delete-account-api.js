// Deletes an account: everything in the database that belongs to the player, then
// the login itself. firestore.rules decides what each player may delete.
import { firebaseServices } from "./account.js";

// Firebase wants a login from the last 5 minutes before deleting an account.
// Asking a little sooner leaves time to finish.
const FRESH_LOGIN_MS = 3 * 60 * 1000;
// Firestore changes at most 500 documents in one step.
const MAX_IN_ONE_STEP = 400;
const TIMEOUT_MS = 20000;

function withTimeout(promise) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error("Took too long"), { code: "unavailable" })), TIMEOUT_MS);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** How this player proves it's them: { method: "password" or "google", needed: whether they must do it now }. */
export async function loginCheck() {
  const { auth, getIdTokenResult } = await firebaseServices();
  const user = auth.currentUser;
  const method = user.providerData.some(({ providerId }) => providerId === "password") ? "password" : "google";
  // Both times are the server's, so a wrong clock on this device doesn't matter.
  const { issuedAtTime, authTime } = await withTimeout(getIdTokenResult(user, true));
  return { method, needed: new Date(issuedAtTime) - new Date(authTime) > FRESH_LOGIN_MS };
}

/** Logs the player in again, with their password or Google's window. Throws if it isn't them. */
export async function confirmLogin(method, password) {
  const { auth, reauthenticateWithCredential, reauthenticateWithPopup, EmailAuthProvider, GoogleAuthProvider } = await firebaseServices();
  const user = auth.currentUser;
  if (method === "google") await reauthenticateWithPopup(user, new GoogleAuthProvider());
  else await withTimeout(reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password)));
}

// Read from the server, since with no signal Firestore would answer "nothing there".
async function ownDocuments(uid) {
  const { db, doc, collection, query, where, getDocFromServer, getDocsFromServer } = await firebaseServices();
  const mine = async (name) => {
    const found = await Promise.all(["from", "to"].map((field) => getDocsFromServer(query(collection(db, name), where(field, "==", uid)))));
    return found.flatMap((snapshot) => snapshot.docs.map(({ ref }) => ref));
  };
  const profile = doc(db, "profiles", uid);
  const [card, requests, cheers, challenges] = await Promise.all([getDocFromServer(profile), mine("friendRequests"), mine("cheers"), mine("challenges")]);
  const core = [doc(db, "users", uid), ...challenges];
  if (card.exists()) {
    core.push(profile);
    const code = await getDocFromServer(doc(db, "friendCodes", card.data().friendCode));
    if (code.exists() && code.data().uid === uid) core.push(code.ref);
  }
  return { core, extras: [...requests, ...cheers] };
}

/**
 * Deletes the player's data, all in one step so it can't stop halfway (friend requests
 * and cheers beyond what fits go first). Throws, with nothing more deleted, if it fails.
 * Safe to run again.
 */
export async function deleteAccountData(uid) {
  const { db, runTransaction } = await firebaseServices();
  const { core, extras } = await withTimeout(ownDocuments(uid));
  const removeAll = (refs) => withTimeout(runTransaction(db, async (transaction) => refs.forEach((ref) => transaction.delete(ref))));
  while (core.length + extras.length > MAX_IN_ONE_STEP) await removeAll(extras.splice(0, MAX_IN_ONE_STEP));
  await removeAll([...extras, ...core]);
}

/** Deletes the login, which also logs this device out. */
export async function deleteLogin() {
  const { auth, deleteUser } = await firebaseServices();
  await withTimeout(deleteUser(auth.currentUser));
}

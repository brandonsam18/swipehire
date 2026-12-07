// Firestore reads and writes for feedback. Anyone can send it; firestore.rules
// lets only an owner (an account listed in the `owners` collection, which can
// only be changed in the Firebase console) read or delete it.
import { firebaseServices } from "./account.js";

const NEWEST_SHOWN = 200;

export async function sendFeedback(feedback) {
  const { db, collection, doc, runTransaction, serverTimestamp } = await firebaseServices();
  // A transaction gives up after a few seconds offline; a plain save would wait without saying so.
  await runTransaction(db, async (transaction) => {
    transaction.set(doc(collection(db, "feedback")), { ...feedback, createdAt: serverTimestamp() });
  });
}

export async function isOwner(uid) {
  const { db, doc, getDoc } = await firebaseServices();
  return (await getDoc(doc(db, "owners", uid))).exists();
}

/** The newest feedback first, each with its id and `sentAt` date. */
export async function loadFeedback() {
  const { db, collection, getDocsFromServer, limit, orderBy, query } = await firebaseServices();
  const snapshot = await getDocsFromServer(query(collection(db, "feedback"), orderBy("createdAt", "desc"), limit(NEWEST_SHOWN)));
  return snapshot.docs.map((entry) => ({ ...entry.data(), id: entry.id, sentAt: entry.data().createdAt.toDate() }));
}

export async function deleteFeedback(id) {
  const { db, deleteDoc, doc } = await firebaseServices();
  await deleteDoc(doc(db, "feedback", id));
}

// Firestore reads and writes for morning reminder settings (reminders/{uid}).
// Only the player can read or write theirs (see firestore.rules).
import { firebaseServices } from "./account.js";

export async function loadReminder(uid) {
  const { db, doc, getDoc } = await firebaseServices();
  const snapshot = await getDoc(doc(db, "reminders", uid));
  return snapshot.exists() ? snapshot.data() : null;
}

/** Saves some reminder fields, keeping the rest (like the job's lastSentDay). */
export async function saveReminder(uid, fields) {
  const { db, doc, setDoc, serverTimestamp } = await firebaseServices();
  await setDoc(doc(db, "reminders", uid), { ...fields, updatedAt: serverTimestamp() }, { merge: true });
}

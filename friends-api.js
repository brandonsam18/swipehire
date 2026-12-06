// Firestore reads and writes for friends: score cards (profiles), friend codes,
// and friend requests. What each player may read or write is enforced by
// firestore.rules; these functions just make the calls.
import { firebaseServices } from "./account.js";
import { generateFriendCode } from "./friends.js";

const CODE_ATTEMPTS = 6;

async function services() {
  return firebaseServices();
}

/** The player's own score card, or null if they haven't set up friends yet. */
export async function loadMyCard(uid) {
  const { db, doc, getDoc } = await services();
  const snapshot = await getDoc(doc(db, "profiles", uid));
  return snapshot.exists() ? snapshot.data() : null;
}

export async function saveMyCard(uid, card) {
  const { db, doc, setDoc, serverTimestamp } = await services();
  await setDoc(doc(db, "profiles", uid), { ...card, updatedAt: serverTimestamp() });
}

/** Claims an unused friend code for the player, trying a few until one is free. */
export async function claimFriendCode(uid) {
  const { db, doc, setDoc } = await services();
  for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt++) {
    const code = generateFriendCode();
    try {
      // The rules allow creating a code but not changing one, so a taken code fails here.
      await setDoc(doc(db, "friendCodes", code), { uid });
      return code;
    } catch (error) {
      if (error?.code !== "permission-denied") throw error;
    }
  }
  throw new Error("Couldn't find a free friend code. Try again.");
}

/** The player a friend code belongs to, or null if no one has it. */
export async function playerForCode(code) {
  const { db, doc, getDoc } = await services();
  const snapshot = await getDoc(doc(db, "friendCodes", code));
  return snapshot.exists() ? snapshot.data().uid : null;
}

/** Sends a friend request; false if one from this player to them already exists. */
export async function sendFriendRequest(from, to, fromName) {
  const { db, doc, setDoc, serverTimestamp } = await services();
  try {
    await setDoc(doc(db, "friendRequests", `${from}_${to}`), { from, to, fromName, status: "pending", createdAt: serverTimestamp() });
    return true;
  } catch (error) {
    if (error?.code === "permission-denied") return false;
    throw error;
  }
}

async function requestsWhere(field, uid) {
  const { db, collection, query, where, getDocs } = await services();
  const snapshot = await getDocs(query(collection(db, "friendRequests"), where(field, "==", uid)));
  return snapshot.docs.map((document) => ({ id: document.id, ...document.data() }));
}

export const incomingRequests = (uid) => requestsWhere("to", uid);
export const outgoingRequests = (uid) => requestsWhere("from", uid);

export async function acceptRequest(requestId) {
  const { db, doc, updateDoc } = await services();
  await updateDoc(doc(db, "friendRequests", requestId), { status: "accepted" });
}

export async function deleteRequest(requestId) {
  const { db, doc, deleteDoc } = await services();
  await deleteDoc(doc(db, "friendRequests", requestId));
}

/**
 * Friends' score cards. A card that can't be read means that player removed
 * this one as a friend (or deleted their card); those come back in `gone`.
 */
export async function loadFriendCards(friendIds) {
  const { db, doc, getDoc } = await services();
  const results = await Promise.allSettled(friendIds.map((id) => getDoc(doc(db, "profiles", id))));
  const cards = [];
  const gone = [];
  results.forEach((result, index) => {
    if (result.status === "fulfilled" && result.value.exists()) cards.push({ id: friendIds[index], ...result.value.data() });
    else if (result.status === "rejected" && result.reason?.code !== "permission-denied") throw result.reason;
    else gone.push(friendIds[index]);
  });
  return { cards, gone };
}

// ---------- Friend challenges (see challenges.js) ----------

/** Sends a challenge; false if there's already one between these two players. */
export async function sendChallenge(from, to, fromName, goal) {
  const { db, doc, setDoc, serverTimestamp } = await services();
  try {
    await setDoc(doc(db, "challenges", `${from}_${to}`), { from, to, fromName, goal, status: "pending", createdAt: serverTimestamp() });
    return true;
  } catch (error) {
    if (error?.code === "permission-denied") return false;
    throw error;
  }
}

/** Every challenge this player sent or received, with acceptedAt as an ISO date. */
export async function myChallenges(uid) {
  const { db, collection, query, where, getDocs } = await services();
  const snapshots = await Promise.all(
    ["from", "to"].map((field) => getDocs(query(collection(db, "challenges"), where(field, "==", uid)))),
  );
  return snapshots.flatMap((snapshot) =>
    snapshot.docs.map((document) => {
      const data = document.data();
      return { ...data, id: document.id, acceptedAt: data.acceptedAt?.toDate?.().toISOString() ?? null };
    }),
  );
}

export async function acceptChallenge(challengeId, currentWeekKey, toName) {
  const { db, doc, updateDoc, serverTimestamp } = await services();
  await updateDoc(doc(db, "challenges", challengeId), { status: "active", weekKey: currentWeekKey, toName, acceptedAt: serverTimestamp() });
}

/** Updates this player's own side of a challenge (count, reachedAt, or seen). */
export async function updateMyChallengeSide(challengeId, fields) {
  const { db, doc, updateDoc } = await services();
  await updateDoc(doc(db, "challenges", challengeId), fields);
}

export async function deleteChallenge(challengeId) {
  const { db, doc, deleteDoc } = await services();
  await deleteDoc(doc(db, "challenges", challengeId));
}

// ---------- Cheers on friends' moments (see moments.js) ----------

const cheerId = (from, to, momentId) => `${from}_${to}_${momentId}`;

export async function sendCheer(from, to, fromName, momentId) {
  const { db, doc, setDoc, serverTimestamp } = await services();
  await setDoc(doc(db, "cheers", cheerId(from, to, momentId)), { from, to, fromName, momentId, createdAt: serverTimestamp() });
}

export function removeCheer(from, to, momentId) {
  return deleteCheer(cheerId(from, to, momentId));
}

/** Cheers this player received ("to") and gave ("from"). */
export async function myCheers(uid) {
  const { db, collection, query, where, getDocs } = await services();
  const [received, given] = await Promise.all(
    ["to", "from"].map((field) => getDocs(query(collection(db, "cheers"), where(field, "==", uid)))),
  );
  const rows = (snapshot) => snapshot.docs.map((document) => ({ id: document.id, ...document.data() }));
  return { received: rows(received), given: rows(given) };
}

export async function deleteCheer(id) {
  const { db, doc, deleteDoc } = await services();
  await deleteDoc(doc(db, "cheers", id));
}

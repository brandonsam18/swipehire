// The demo's stand-in for friends-api.js: the same functions, working on sample
// friends kept in memory instead of the real database.
import { demo } from "./demo-mode.js";

const { profiles = {}, requests = [], challenges = [], cheers = [] } = demo?.friends ?? {};
const copy = (value) => structuredClone(value);

function removeById(list, id) {
  const index = list.findIndex((entry) => entry.id === id);
  if (index >= 0) list.splice(index, 1);
}

export async function loadMyCard(uid) {
  return copy(profiles[uid] ?? null);
}

export async function saveMyCard(uid, card) {
  profiles[uid] = copy(card);
}

export async function claimFriendCode() {
  return "SWIPE-DEMO";
}

export async function playerForCode(code) {
  return Object.keys(profiles).find((uid) => profiles[uid].friendCode === code) ?? null;
}

export async function sendFriendRequest(from, to, fromName) {
  if (requests.some((request) => request.id === `${from}_${to}`)) return false;
  requests.push({ id: `${from}_${to}`, from, to, fromName, status: "pending" });
  return true;
}

export async function incomingRequests(uid) {
  return copy(requests.filter((request) => request.to === uid));
}

export async function outgoingRequests(uid) {
  return copy(requests.filter((request) => request.from === uid));
}

export async function acceptRequest(requestId) {
  requests.find((request) => request.id === requestId).status = "accepted";
}

export async function deleteRequest(requestId) {
  removeById(requests, requestId);
}

export async function loadFriendCards(friendIds) {
  const cards = friendIds.filter((id) => profiles[id]).map((id) => ({ id, ...copy(profiles[id]) }));
  return { cards, gone: friendIds.filter((id) => !profiles[id]) };
}

// Sample friends say yes right away, so a race can be tried on the spot.
export async function sendChallenge(from, to, fromName, goal) {
  const id = `${from}_${to}`;
  if (challenges.some((challenge) => [id, `${to}_${from}`].includes(challenge.id))) return false;
  challenges.push({ id, from, to, fromName, toName: profiles[to].nickname, goal, status: "active", weekKey: profiles[to].weekKey, acceptedAt: new Date().toISOString() });
  return true;
}

export async function myChallenges() {
  return copy(challenges);
}

export async function acceptChallenge(challengeId, weekKey, toName) {
  await updateMyChallengeSide(challengeId, { status: "active", weekKey, toName, acceptedAt: new Date().toISOString() });
}

export async function updateMyChallengeSide(challengeId, fields) {
  Object.assign(challenges.find((challenge) => challenge.id === challengeId), fields);
}

export async function deleteChallenge(challengeId) {
  removeById(challenges, challengeId);
}

export async function sendCheer(from, to, fromName, momentId) {
  cheers.push({ id: `${from}_${to}_${momentId}`, from, to, fromName, momentId });
}

export async function removeCheer(from, to, momentId) {
  removeById(cheers, `${from}_${to}_${momentId}`);
}

export async function myCheers(uid) {
  return copy({ received: cheers.filter((cheer) => cheer.to === uid), given: cheers.filter((cheer) => cheer.from === uid) });
}

export async function deleteCheer(id) {
  removeById(cheers, id);
}

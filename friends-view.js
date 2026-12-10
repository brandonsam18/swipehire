// The Friends tab: requests and race invites to answer, the leaderboard, friend
// challenges, activity with cheers, and adding friends. Also keeps the
// player's score card (what friends see) and their side of each challenge up to date.
import { copyText } from "./answers-view.js";
import { showToast } from "./celebrate.js";
import {
  CHALLENGE_GOALS,
  STALE_CHALLENGE_DAYS,
  challengeOutcome,
  challengeProgress,
  challengeRecord,
  otherSide,
  resultMessage,
  sideOf,
} from "./challenges.js";
import * as demoFriends from "./demo-friends.js";
import { isDemo } from "./demo-mode.js";
import {
  LEADERBOARD_SORTS,
  MAX_FRIENDS,
  MAX_NICKNAME_LENGTH,
  SHAREABLE_TROPHIES,
  WHAT_FRIENDS_SEE,
  cardChanged,
  cleanNickname,
  friendsSections,
  normalizeFriendCode,
  raceRecord,
  racesToAnswer,
  rankLeaderboard,
  requestsToAnswer,
  sharedTrophies,
  suggestedNickname,
} from "./friends.js";
import * as realFriends from "./friends-api.js";
import { currentInvite, shareInvite } from "./invites-view.js";
import { activityFeed, momentIcon, momentText, nextMoments, yourMoment } from "./moments.js";
import { weekEnd, weekKey } from "./weekly.js";

const {
  acceptChallenge,
  acceptRequest,
  claimFriendCode,
  deleteChallenge,
  deleteCheer,
  deleteRequest,
  incomingRequests,
  loadFriendCards,
  loadMyCard,
  myChallenges,
  myCheers,
  outgoingRequests,
  playerForCode,
  removeCheer,
  saveMyCard,
  sendChallenge,
  sendCheer,
  sendFriendRequest,
  updateMyChallengeSide,
} = isDemo ? demoFriends : realFriends;

const ACTIVITY_PREVIEW = 3;

// Waits for a pause in play before sharing new scores, so a burst of swipes is one save.
const PUBLISH_DELAY_MS = 3000;

const content = document.getElementById("friends-content");
const friendsDot = document.getElementById("friends-dot");
const profileDialog = document.getElementById("friend-profile-dialog");
const profileContent = document.getElementById("friend-profile-content");

let app = null;
let user = null;
// The player's saved score card (null until loaded or set up), friends' cards, and requests.
let myCard = null;
let cardLoaded = false;
let friendCards = [];
let incoming = [];
let pendingSent = [];
// Challenges this player hasn't finished with yet, and the friend whose goal picker is open.
let challenges = [];
let challengePickerFor = null;
// Cheers this player received, and the ones they gave (by friend and moment).
let cheersReceived = [];
let cheersGiven = new Set();
// Whether Add friends is open (null until tapped: open only while there are no
// friends yet), and whether Activity shows everything or just the newest few.
let addFriendsOpen = null;
let showAllActivity = false;
let sortId = "week";
let status = "idle"; // "idle", "loading", "ready", or "error"
let errorMessage = "";
let publishTimer = null;
let lastRefresh = Promise.resolve();
// Goes up when a load starts and ends, so a check for the dot can tell it's out of date.
let loadSteps = 0;

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function button(text, onClick, className = "button button-secondary") {
  const element = createElement("button", className, text);
  element.type = "button";
  element.addEventListener("click", onClick);
  return element;
}

function card(title, ...children) {
  const section = createElement("section", "stats-card friends-card");
  if (title) section.append(createElement("h2", "stats-card-title", title));
  section.append(...children);
  return section;
}

function friendlyError(error) {
  return error?.code === "unavailable" || error?.message?.includes("offline")
    ? "You seem to be offline. Check your connection and try again."
    : "Something went wrong talking to the server. Try again in a moment.";
}

// ---------- Loading ----------

/**
 * Loads everything the tab shows. Along the way it finishes friendships the
 * other player accepted, and forgets friends who removed this player.
 */
async function loadFriends() {
  if (!user) return;
  loadSteps++;
  status = "loading";
  render();
  try {
    myCard = await loadMyCard(user.uid);
    cardLoaded = true;
    if (!myCard) {
      status = "ready";
      friendsDot.hidden = true;
      render();
      return;
    }
    const [received, sent] = await Promise.all([incomingRequests(user.uid), outgoingRequests(user.uid)]);
    let friends = [...myCard.friends];
    for (const request of sent.filter((candidate) => candidate.status === "accepted")) {
      if (!friends.includes(request.to)) friends.push(request.to);
      await deleteRequest(request.id);
    }
    const { cards, gone } = await loadFriendCards(friends);
    friends = friends.filter((id) => !gone.includes(id));
    if (friends.length !== myCard.friends.length || friends.some((id, index) => id !== myCard.friends[index])) {
      myCard = { ...myCard, friends };
      await saveMyCard(user.uid, myCard);
    }
    friendCards = cards.filter((friend) => friends.includes(friend.id));
    incoming = requestsToAnswer(received, friends);
    pendingSent = sent.filter((request) => request.status === "pending");
    await syncChallenges();
    friendsDot.hidden = incoming.length + raceInvites().length === 0;
    await loadCheers();
    status = "ready";
  } catch (error) {
    status = "error";
    errorMessage = friendlyError(error);
  }
  loadSteps++;
  render();
}

/** Loads the player's score card if it hasn't been yet, unless someone else logs in meanwhile. */
async function ensureMyCard() {
  if (cardLoaded) return;
  const { uid } = user;
  const loaded = await loadMyCard(uid);
  if (cardLoaded || user?.uid !== uid) return;
  myCard = loaded;
  cardLoaded = true;
}

/**
 * Puts a dot on the Friends tab if a request or race invite is waiting. Run when
 * SwipeHire opens or is come back to. It doesn't redraw the tab, so a friend's
 * code being typed there isn't lost.
 */
export async function checkFriendsDot() {
  if (!user) return;
  const { uid } = user;
  const stepsBefore = loadSteps;
  try {
    await ensureMyCard();
    if (!myCard) return;
    const [received, races] = await Promise.all([incomingRequests(uid), myChallenges(uid)]);
    if (user?.uid !== uid || loadSteps !== stepsBefore) return;
    friendsDot.hidden = requestsToAnswer(received, myCard.friends).length + racesToAnswer(races, uid).length === 0;
  } catch {
    // Probably offline. Checked again the next time they come back.
  }
}

/** Loads the tab again, after any load already going: two at once would both try to finish the same friendship. */
function refresh() {
  lastRefresh = lastRefresh.then(loadFriends, loadFriends);
  return lastRefresh;
}

// ---------- Actions ----------

async function setUp(nickname) {
  const friendCode = await claimFriendCode(user.uid);
  const scores = app.currentScores();
  myCard = { ...scores, nickname, friendCode, friends: [], moments: nextMoments({ level: scores.level, streakDays: app.streakDays() }) };
  await saveMyCard(user.uid, myCard);
  showToast(`👥 You're set up! Your friend code is ${friendCode}.`, "info");
  await refresh();
}

async function changeNickname(nickname) {
  myCard = { ...myCard, nickname };
  await saveMyCard(user.uid, myCard);
  showToast(`Nickname changed to ${nickname}`, "info");
  render();
}

/** Who a friend code belongs to, as { friendId }, or { problem } saying why they can't be asked. */
async function findByCode(code) {
  if (code === myCard?.friendCode) return { problem: "That's your own code. Share it with a friend instead!" };
  if (myCard?.friends.length >= MAX_FRIENDS) return { problem: `You can have up to ${MAX_FRIENDS} friends.` };
  const friendId = await playerForCode(code);
  if (!friendId) return { problem: `No one has the code ${code}. Check it and try again.` };
  if (myCard?.friends.includes(friendId)) return { problem: "You're already friends!" };
  return { friendId };
}

/** Sends a friend request and returns "sent", "already-sent", or "friends" if they had already asked this player. */
async function askToBeFriends(friendId) {
  const theirRequest = incoming.find((request) => request.from === friendId);
  if (theirRequest) {
    await accept(theirRequest);
    return "friends";
  }
  return (await sendFriendRequest(user.uid, friendId, myCard.nickname)) ? "sent" : "already-sent";
}

async function addFriend(input, message) {
  const code = normalizeFriendCode(input);
  if (!code) {
    message.textContent = "Friend codes look like SWIPE-7KQ4.";
    return;
  }
  message.textContent = "Sending…";
  const { problem, friendId } = await findByCode(code);
  if (problem) {
    message.textContent = problem;
    return;
  }
  const result = await askToBeFriends(friendId);
  if (result === "friends") return;
  message.textContent = result === "sent" ? `✓ Request sent to ${code}. You'll be friends once they accept.` : "You've already sent them a request.";
  await refresh();
}

/** Whether the logged-in player can ask the person whose invite link they opened (see invites-view.js). */
export async function lookUpInvite(code) {
  await refresh();
  if (status === "error") throw new Error(errorMessage);
  const { problem } = await findByCode(code);
  return { problem, needsNickname: !myCard, suggestedNickname: suggestedNickname(user) };
}

/** Sends the person who invited this player a friend request, setting up Friends first for someone new. */
export async function answerInvite(code, nickname) {
  if (!myCard) await setUp(nickname);
  const { friendId } = await findByCode(code);
  const result = await askToBeFriends(friendId);
  if (result !== "friends") await refresh();
  return result;
}

async function accept(request) {
  await acceptRequest(request.id);
  myCard = { ...myCard, friends: [...new Set([...myCard.friends, request.from])] };
  await saveMyCard(user.uid, myCard);
  showToast(`🤝 You and ${request.fromName} are now friends!`, "trophy");
  await refresh();
}

async function decline(request) {
  await deleteRequest(request.id);
  await refresh();
}

/** Removes a friend after asking; returns whether they were removed. */
async function removeFriend(friend) {
  if (!window.confirm(`Remove ${friend.nickname} from your friends? You'll stop seeing each other on the leaderboard.`)) return false;
  myCard = { ...myCard, friends: myCard.friends.filter((id) => id !== friend.id) };
  await saveMyCard(user.uid, myCard);
  await refresh();
  return true;
}

// ---------- Activity and cheers ----------

const cheerKey = (friendId, momentId) => `${friendId}_${momentId}`;

/** Loads cheers, clearing ones for moments that have dropped off the feed. */
async function loadCheers() {
  const { received, given } = await myCheers(user.uid);
  const myMomentIds = new Set((myCard.moments ?? []).map((moment) => moment.id));
  const friendMoments = new Map(friendCards.map((friend) => [friend.id, new Set((friend.moments ?? []).map((moment) => moment.id))]));
  const stale = [
    ...received.filter((cheer) => !myMomentIds.has(cheer.momentId)),
    ...given.filter((cheer) => !friendMoments.get(cheer.to)?.has(cheer.momentId)),
  ];
  await Promise.all(stale.map((cheer) => deleteCheer(cheer.id).catch(() => {})));
  cheersReceived = received.filter((cheer) => myMomentIds.has(cheer.momentId));
  cheersGiven = new Set(given.filter((cheer) => !stale.includes(cheer)).map((cheer) => cheerKey(cheer.to, cheer.momentId)));
}

// Shows the change right away, and puts it back if saving fails.
async function toggleCheer(moment) {
  const key = cheerKey(moment.playerId, moment.id);
  const wasCheered = cheersGiven.has(key);
  if (wasCheered) cheersGiven.delete(key);
  else cheersGiven.add(key);
  render();
  try {
    if (wasCheered) await removeCheer(user.uid, moment.playerId, moment.id);
    else await sendCheer(user.uid, moment.playerId, myCard.nickname, moment.id);
  } catch (error) {
    if (wasCheered) cheersGiven.add(key);
    else cheersGiven.delete(key);
    render();
    throw error;
  }
}

// ---------- Challenges ----------

function nameFor(challenge, side) {
  const id = challenge[side];
  if (id === user.uid) return myCard.nickname;
  return friendCards.find((friend) => friend.id === id)?.nickname ?? challenge[`${side}Name`] ?? "Your friend";
}

/**
 * Brings every challenge up to date: writes this player's progress in active
 * ones, records finished ones (paying their coins), and clears challenges both
 * players are done with.
 */
async function syncChallenges() {
  const now = new Date();
  const current = [];
  for (const challenge of await myChallenges(user.uid)) {
    const side = sideOf(challenge, user.uid);
    const other = otherSide(side);
    if (challenge.status === "active" && !challenge[`${side}Seen`]) {
      const mine = challengeProgress(app.applications(), challenge);
      if ((challenge[`${side}Count`] ?? 0) !== mine.count || (challenge[`${side}ReachedAt`] ?? null) !== mine.reachedAt) {
        const fields = { [`${side}Count`]: mine.count, [`${side}ReachedAt`]: mine.reachedAt };
        await updateMyChallengeSide(challenge.id, fields);
        Object.assign(challenge, fields);
      }
      const { over, outcome } = challengeOutcome(challenge, side, now);
      if (over) {
        app.recordChallenge(challengeRecord(challenge, side, outcome, nameFor(challenge, other)));
        await updateMyChallengeSide(challenge.id, { [`${side}Seen`]: true });
        challenge[`${side}Seen`] = true;
      }
    }
    if (challenge[`${side}Seen`]) {
      const stale = now - new Date(challenge.acceptedAt) > STALE_CHALLENGE_DAYS * 24 * 60 * 60 * 1000;
      if (challenge[`${other}Seen`] || stale) await deleteChallenge(challenge.id).catch(() => {});
      else current.push(challenge);
      continue;
    }
    current.push(challenge);
  }
  challenges = current;
}

/** The challenge between this player and a friend, if there is one. */
function challengeWith(friendId) {
  return challenges.find((challenge) => challenge.from === friendId || challenge.to === friendId);
}

async function startChallenge(friend, goal) {
  challengePickerFor = null;
  const sent = await sendChallenge(user.uid, friend.id, myCard.nickname, goal);
  await refresh();
  if (sent) {
    showToast(`⚔️ Challenge sent! ${friend.nickname} needs to accept it.`, "info");
  } else if (challengeWith(friend.id)) {
    showToast(`You and ${friend.nickname} already have a challenge going.`, "info");
  } else {
    // The rules only allow a challenge once the friend's own list includes this
    // player, which their app updates the next time they open Friends.
    showToast(`${friend.nickname}'s app hasn't finished adding you as a friend yet. Once they open 👥 Friends, try again.`, "info");
  }
}

async function acceptChallengeFrom(challenge) {
  await acceptChallenge(challenge.id, weekKey(new Date()), myCard.nickname);
  showToast(`⚔️ Race on! First to ${challenge.goal} applications wins.`, "trophy");
  await refresh();
}

async function dropChallenge(challenge) {
  await deleteChallenge(challenge.id);
  await refresh();
}

// Runs an action, turning errors into a message instead of a stuck screen.
function act(action) {
  return async (...args) => {
    try {
      await action(...args);
    } catch (error) {
      showToast(friendlyError(error), "error");
    }
  };
}

// ---------- Drawing ----------

function renderSignedOut() {
  const invite = currentInvite();
  const title = invite ? `${invite.name} invited you` : "Log in to add friends";
  const text = createElement("p", "deck-empty-text", "Friends need an account, so your scores can follow you and be shared with friends you choose.");
  const box = createElement("div", "stats-empty");
  box.append(createElement("span", "deck-empty-icon", "👥"), createElement("p", "deck-empty-title", title), text, button("Log in or create an account", app.showLogin, "button applied-button"));
  content.replaceChildren(box);
}

function nicknameForm({ label, initial, submitText, onSubmit }) {
  const form = createElement("form", "friends-form");
  const input = createElement("input", "answer-input");
  input.maxLength = MAX_NICKNAME_LENGTH;
  input.value = initial;
  input.placeholder = "Your nickname";
  input.setAttribute("aria-label", label);
  const message = createElement("p", "friends-message");
  message.setAttribute("aria-live", "polite");
  form.append(input, createElement("button", "button applied-button", submitText), message);
  form.addEventListener("submit", act(async (event) => {
    event.preventDefault();
    const nickname = cleanNickname(input.value);
    if (!nickname) {
      message.textContent = `Pick a nickname of 1 to ${MAX_NICKNAME_LENGTH} characters.`;
      return;
    }
    message.textContent = "Saving…";
    await onSubmit(nickname);
  }));
  return form;
}

function renderSetUp() {
  const note = createElement("p", "stats-card-subtitle", `Pick a nickname. ${WHAT_FRIENDS_SEE}`);
  content.replaceChildren(
    card(
      "👥 Play with friends",
      note,
      nicknameForm({ label: "Nickname", initial: suggestedNickname(user), submitText: "Get my friend code", onSubmit: setUp }),
    ),
  );
}

function inviteButton() {
  return button("📨 Invite a friend", () => shareInvite(myCard), "button applied-button");
}

function friendCodeRow() {
  const code = createElement("p", "friend-code", myCard.friendCode);
  const copy = button("📋 Copy", async () => {
    const copied = await copyText(myCard.friendCode);
    copy.textContent = copied ? "✓ Copied" : "Couldn't copy";
  });
  const codeRow = createElement("div", "friend-code-row");
  codeRow.append(code, copy);
  return codeRow;
}

function friendCodeForm() {
  const form = createElement("form", "friends-form");
  const input = createElement("input", "answer-input");
  input.placeholder = "SWIPE-7KQ4";
  input.maxLength = 12;
  input.setAttribute("aria-label", "A friend's code");
  input.autocapitalize = "characters";
  const message = createElement("p", "friends-message");
  message.setAttribute("aria-live", "polite");
  form.append(input, createElement("button", "button applied-button", "Send request"), message);
  form.addEventListener("submit", act(async (event) => {
    event.preventDefault();
    await addFriend(input.value, message);
  }));
  return form;
}

function sentRequests() {
  const list = createElement("ul", "friends-requests");
  for (const request of pendingSent) {
    const item = createElement("li", "friend-request");
    item.append(createElement("span", "", "Request sent · waiting for them to accept"), button("Cancel", act(() => decline(request))));
    list.append(item);
  }
  return list;
}

/** Your code, a friend's code, sent requests, and your nickname, folded away once you have friends. */
function renderAddFriends() {
  const panel = createElement("details", "stats-card friends-card add-friends");
  panel.open = addFriendsOpen ?? myCard.friends.length === 0;
  const summary = createElement("summary", "stats-card-title", "👥 Add friends");
  // The click comes before the panel opens or closes. Redraws keep the choice.
  summary.addEventListener("click", () => {
    addFriendsOpen = !panel.open;
  });
  const nickname = createElement("details", "friends-edit");
  nickname.append(
    createElement("summary", "", `Nickname: ${myCard.nickname} · change`),
    nicknameForm({ label: "New nickname", initial: myCard.nickname, submitText: "Save", onSubmit: changeNickname }),
  );
  panel.append(
    summary,
    createElement("p", "stats-card-subtitle", "Send a friend a link to SwipeHire. They can play right away, and ask to be your friend once they have an account."),
    inviteButton(),
    createElement("h3", "add-friends-heading", "Your friend code"),
    createElement("p", "stats-card-subtitle", "For friends who already play."),
    friendCodeRow(),
    createElement("h3", "add-friends-heading", "Have a friend's code?"),
    friendCodeForm(),
  );
  if (pendingSent.length > 0) panel.append(sentRequests());
  panel.append(nickname);
  return panel;
}

/** Opens Add friends and goes to it, from the button on the leaderboard. */
function showAddFriends() {
  addFriendsOpen = true;
  render();
  const panel = content.querySelector(".add-friends");
  panel.querySelector("summary").focus({ preventScroll: true });
  panel.scrollIntoView({ block: "center" });
}

/** Race invites waiting for this player's answer. */
function raceInvites() {
  return racesToAnswer(challenges, user.uid);
}

/**
 * Races to list under Challenges: not invites, which are at the top of the tab,
 * or finished ones this player has seen (kept only to block a new race until
 * the other player sees it too).
 */
function currentRaces() {
  const invites = raceInvites();
  return challenges.filter((challenge) => !challenge[`${sideOf(challenge, user.uid)}Seen`] && !invites.includes(challenge));
}

function renderNeedsAnswer() {
  const list = createElement("ul", "friends-requests");
  for (const request of incoming) {
    const item = createElement("li", "friend-request");
    item.append(
      createElement("span", "", `🤝 ${request.fromName} wants to be friends`),
      button("Accept", act(() => accept(request)), "button applied-button"),
      button("Decline", act(() => decline(request))),
    );
    list.append(item);
  }
  list.append(...raceInvites().map(renderChallenge));
  return card("👋 Needs your answer", list);
}

function dayLabel(iso) {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "today";
  if (date.toDateString() === yesterday.toDateString()) return "yesterday";
  return date.toLocaleDateString(undefined, { weekday: "long" });
}

function joinNames(names) {
  if (names.length <= 2) return names.join(" and ");
  return `${names.slice(0, -1).join(", ")}, and ${names.at(-1)}`;
}

function renderMoment(moment) {
  const item = createElement("li", `moment${moment.isYou ? " you" : ""}`);
  const text = createElement("div", "moment-text");
  text.append(
    createElement("strong", "", momentText(moment, moment.isYou ? "You" : moment.nickname)),
    createElement("span", "moment-day", dayLabel(moment.at)),
  );
  item.append(createElement("span", "moment-icon", momentIcon(moment)), text);
  if (moment.isYou) {
    const names = cheersReceived.filter((cheer) => cheer.momentId === moment.id).map((cheer) => cheer.fromName);
    if (names.length > 0) {
      text.append(createElement("span", "moment-cheers", `👏 ${names.length} · ${joinNames(names)} cheered ${yourMoment(moment)}`));
    }
  } else {
    const cheered = cheersGiven.has(cheerKey(moment.playerId, moment.id));
    const cheer = button(cheered ? "👏 Cheered" : "👏 Cheer", act(() => toggleCheer(moment)), "pipeline-chip moment-cheer");
    cheer.setAttribute("aria-pressed", String(cheered));
    cheer.setAttribute("aria-label", `${cheered ? "Remove your cheer for" : "Cheer"} ${momentText(moment, moment.nickname)}`);
    item.append(cheer);
  }
  return item;
}

function renderActivity() {
  const feed = activityFeed([{ id: user.uid, nickname: myCard.nickname, isYou: true, moments: myCard.moments }, ...friendCards]);
  if (feed.length === 0) {
    return card("📣 Activity", createElement("p", "stats-card-subtitle", "Nothing yet this week. Streaks (3, 7, 14… days) and level-ups show up here, for you and your friends."));
  }
  const list = createElement("ul", "moments");
  list.append(...(showAllActivity ? feed : feed.slice(0, ACTIVITY_PREVIEW)).map(renderMoment));
  if (feed.length <= ACTIVITY_PREVIEW) return card("📣 Activity", list);
  const toggle = button(showAllActivity ? "Show less" : `Show all ${feed.length}`, () => {
    showAllActivity = !showAllActivity;
    render();
  }, "button button-secondary activity-toggle");
  toggle.setAttribute("aria-expanded", String(showAllActivity));
  return card("📣 Activity", list, toggle);
}

function progressBar(label, count, goal, isYou) {
  const row = createElement("div", `challenge-player${isYou ? " you" : ""}`);
  const bar = createElement("div", "challenge-bar");
  const fill = createElement("div", "challenge-bar-fill");
  fill.style.width = `${Math.min(100, (count / goal) * 100)}%`;
  bar.append(fill);
  bar.setAttribute("role", "progressbar");
  bar.setAttribute("aria-label", `${label}: ${count} of ${goal}`);
  bar.setAttribute("aria-valuemin", "0");
  bar.setAttribute("aria-valuemax", String(goal));
  bar.setAttribute("aria-valuenow", String(Math.min(count, goal)));
  row.append(createElement("span", "challenge-player-name", label), bar, createElement("span", "challenge-player-count", `${Math.min(count, goal)}/${goal}`));
  return row;
}

function endsText(key) {
  const lastDay = weekEnd(key);
  lastDay.setDate(lastDay.getDate() - 1);
  return `ends ${lastDay.toLocaleDateString(undefined, { weekday: "long" })} night, ${lastDay.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
}

function renderChallenge(challenge) {
  const side = sideOf(challenge, user.uid);
  const other = otherSide(side);
  const theirName = nameFor(challenge, other);
  const item = createElement("li", "challenge");
  if (challenge.status === "pending" && side === "to") {
    item.append(
      createElement("p", "challenge-text", `⚔️ ${theirName} challenges you: first to ${challenge.goal} applications this week wins.`),
      button("Accept", act(() => acceptChallengeFrom(challenge)), "button applied-button"),
      button("Decline", act(() => dropChallenge(challenge))),
    );
  } else if (challenge.status === "pending") {
    item.append(
      createElement("p", "challenge-text", `Waiting for ${theirName} to accept your race to ${challenge.goal}…`),
      button("Cancel", act(() => dropChallenge(challenge))),
    );
  } else {
    // My count comes straight from my own applications, so it's never behind.
    const mine = challengeProgress(app.applications(), challenge).count;
    item.append(
      createElement("p", "challenge-text", `Race to ${challenge.goal} with ${theirName} · ${endsText(challenge.weekKey)}`),
      progressBar("You", mine, challenge.goal, true),
      progressBar(theirName, challenge[`${other}Count`] ?? 0, challenge.goal, false),
    );
  }
  return item;
}

function renderChallenges() {
  const shown = currentRaces();
  const children = [];
  if (shown.length > 0) {
    const list = createElement("ul", "challenges");
    list.append(...shown.map(renderChallenge));
    children.push(list);
  } else {
    children.push(createElement("p", "stats-card-subtitle", "Tap ⚔️ next to a friend on the leaderboard to race them. Winner gets 150 coins."));
  }
  const results = app.challengeResults().slice(-3).reverse();
  if (results.length > 0) {
    const list = createElement("ul", "challenge-results");
    list.setAttribute("aria-label", "Recent results");
    for (const record of results) list.append(createElement("li", `challenge-result ${record.outcome}`, resultMessage(record)));
    children.push(list);
  }
  return card("⚔️ Challenges", ...children);
}

function challengePicker(friend) {
  const item = createElement("li", "challenge-picker");
  item.append(createElement("span", "", `Race ${friend.nickname}: first to`));
  for (const goal of CHALLENGE_GOALS) item.append(button(String(goal), act(() => startChallenge(friend, goal)), "pipeline-chip"));
  item.append(createElement("span", "", "applications this week"), button("Cancel", () => {
    challengePickerFor = null;
    render();
  }));
  return item;
}

function renderLeaderboard() {
  const you = { ...app.currentScores(), id: user.uid, isYou: true, nickname: myCard.nickname };
  const rows = rankLeaderboard([you, ...friendCards], sortId);
  const tabs = createElement("div", "pipeline");
  for (const sort of LEADERBOARD_SORTS) {
    const tab = button(sort.name, () => {
      sortId = sort.id;
      render();
    }, "pipeline-chip");
    tab.setAttribute("aria-pressed", String(sort.id === sortId));
    tabs.append(tab);
  }
  const list = createElement("ol", "leaderboard");
  for (const row of rows) {
    const item = createElement("li", `leaderboard-row${row.isYou ? " you" : ""}`);
    const name = createElement("div", "leaderboard-name");
    const nameButton = button(row.isYou ? `${row.nickname} (you)` : row.nickname, () => openProfile(row), "leaderboard-name-button");
    nameButton.setAttribute("aria-label", row.isYou ? "See what friends see about you" : `See ${row.nickname}'s profile`);
    name.append(nameButton);
    if (row.title) name.append(createElement("span", "leaderboard-title", `“${row.title}”`));
    item.append(createElement("span", "leaderboard-rank", row.medal || `#${row.rank}`), name, createElement("span", "leaderboard-score", `${row.score.toLocaleString()} ${row.unit}`));
    if (!row.isYou) {
      const existing = challengeWith(row.id);
      const fight = button("⚔️", () => {
        challengePickerFor = challengePickerFor === row.id ? null : row.id;
        render();
      }, "icon-button leaderboard-challenge");
      fight.disabled = Boolean(existing);
      const waitingToSee = existing?.[`${sideOf(existing, user.uid)}Seen`];
      fight.title = !existing
        ? `Challenge ${row.nickname}`
        : waitingToSee
          ? `${row.nickname} hasn't seen your last race yet`
          : `You already have a challenge with ${row.nickname}`;
      fight.setAttribute("aria-label", fight.title);
      item.append(fight);
    }
    list.append(item);
    if (!row.isYou && challengePickerFor === row.id && !challengeWith(row.id)) list.append(challengePicker(row));
  }
  const children = [tabs, list];
  if (friendCards.length === 0) children.push(createElement("p", "stats-card-subtitle", "Just you so far. Invite a friend to race them!"));
  const actions = createElement("div", "leaderboard-actions");
  actions.append(button("↻ Refresh", act(refresh)));
  if (myCard.friends.length > 0) actions.append(inviteButton(), button("👥 Add friends", showAddFriends));
  children.push(actions);
  return card("🏆 Leaderboard", ...children);
}

// ---------- Profiles ----------

let profileRow = null; // the leaderboard row whose profile is open

function profileStat(value, label) {
  const stat = createElement("div", "profile-stat");
  stat.append(createElement("strong", "profile-stat-value", value), createElement("span", "profile-stat-label", label));
  return stat;
}

function profileSection(title, ...children) {
  const section = createElement("section", "profile-section");
  section.append(createElement("h3", "profile-section-title", title), ...children);
  return section;
}

function renderProfile() {
  const row = profileRow.isYou
    ? { ...app.currentScores(), id: user.uid, isYou: true, nickname: myCard.nickname, moments: myCard.moments }
    : friendCards.find((friend) => friend.id === profileRow.id);
  if (!row) {
    profileDialog.close();
    return;
  }
  document.getElementById("friend-profile-heading").textContent = row.isYou ? `👤 ${row.nickname} (you)` : `👤 ${row.nickname}`;
  document.getElementById("friend-profile-subtitle").textContent = row.isYou
    ? "This is what your friends see about you."
    : row.title ? `“${row.title}”` : "";
  const thisWeek = row.weekKey === weekKey(new Date()) ? row.weekApplications : 0;
  const stats = createElement("div", "profile-stats");
  stats.append(
    profileStat(`Lv ${row.level}`, `${row.xp.toLocaleString()} XP`),
    profileStat(`🔥 ${row.currentStreak}`, `day streak · best ${row.bestStreak}`),
    profileStat(String(thisWeek), "applied this week"),
    profileStat(`${row.weekKey === weekKey(new Date()) ? row.weeklyDone : 0}/3`, "weekly challenges"),
  );
  const sections = [stats];

  // Trophies (only the shareable ones are ever on a score card).
  if (row.trophies) {
    const trophies = sharedTrophies(row.trophies);
    const list = createElement("ul", "profile-trophies");
    for (const trophy of trophies) {
      const chip = createElement("li", "profile-trophy", `${trophy.icon} ${trophy.name}`);
      chip.title = trophy.description;
      list.append(chip);
    }
    const empty = createElement("p", "stats-card-subtitle", "None yet.");
    sections.push(profileSection(`🏆 Trophies · ${trophies.length} of ${SHAREABLE_TROPHIES.length}`, trophies.length > 0 ? list : empty));
  } else {
    sections.push(profileSection("🏆 Trophies", createElement("p", "stats-card-subtitle", `${row.nickname}'s trophies show up once they open the latest SwipeHire.`)));
  }

  // This week's moments.
  const moments = activityFeed([row]);
  const momentList = createElement("ul", "profile-moments");
  for (const moment of moments) {
    momentList.append(createElement("li", "", `${momentIcon(moment)} ${momentText(moment, row.isYou ? "You" : row.nickname)} · ${dayLabel(moment.at)}`));
  }
  sections.push(profileSection("📣 This week", moments.length > 0 ? momentList : createElement("p", "stats-card-subtitle", "No streaks or level-ups this week yet.")));

  // Race record, from this player's own finished challenges.
  const record = raceRecord(app.challengeResults(), row.isYou ? null : row.id);
  const races = record.won + record.lost + record.tie;
  let recordText;
  if (races === 0) recordText = row.isYou ? "No finished races yet." : `No finished races with ${row.nickname} yet.`;
  else if (row.isYou) recordText = `${record.won} won · ${record.lost} lost · ${record.tie} tied`;
  else recordText = `You ${record.won} · ${row.nickname} ${record.lost}${record.tie ? ` · ${record.tie} tied` : ""}`;
  sections.push(profileSection("⚔️ Races", createElement("p", "profile-record", recordText)));

  if (!row.isYou) {
    const actions = createElement("div", "profile-actions");
    const existing = challengeWith(row.id);
    if (existing) {
      actions.append(createElement("p", "stats-card-subtitle", `You and ${row.nickname} already have a race. Check the Friends tab.`));
    } else {
      const race = createElement("div", "profile-race");
      race.append(createElement("span", "", `⚔️ Race ${row.nickname}: first to`));
      for (const goal of CHALLENGE_GOALS) {
        race.append(button(String(goal), act(async () => {
          await startChallenge(row, goal);
          renderProfile();
        }), "pipeline-chip"));
      }
      actions.append(race);
    }
    actions.append(button("Remove friend", act(async () => {
      if (await removeFriend(row)) profileDialog.close();
    }), "button button-secondary profile-remove"));
    sections.push(actions);
  }
  profileContent.replaceChildren(...sections);
}

function openProfile(row) {
  profileRow = row;
  renderProfile();
  profileDialog.showModal();
}

const SECTION_RENDERERS = {
  needsAnswer: renderNeedsAnswer,
  leaderboard: renderLeaderboard,
  challenges: renderChallenges,
  activity: renderActivity,
  addFriends: renderAddFriends,
};

function render() {
  if (!content.isConnected) return;
  if (!user) {
    renderSignedOut();
    return;
  }
  // Also before the nickname form, which would lose what was typed when loading finishes.
  if (status === "loading" && !myCard) {
    content.replaceChildren(createElement("p", "stats-card-subtitle", "Loading your friends…"));
    return;
  }
  if (status === "error") {
    const box = createElement("div", "stats-empty");
    box.append(createElement("p", "deck-empty-title", "Couldn't load friends"), createElement("p", "deck-empty-text", errorMessage), button("Try again", act(refresh), "button applied-button"));
    content.replaceChildren(box);
    return;
  }
  if (!myCard) {
    renderSetUp();
    return;
  }
  const sections = friendsSections({ friends: myCard.friends.length, toAnswer: incoming.length + raceInvites().length, races: currentRaces().length });
  content.replaceChildren(...sections.map((section) => SECTION_RENDERERS[section]()));
}

// ---------- Connecting to the app ----------

/** Shows the Friends tab, loading fresh data each time it's opened. */
export function showFriends() {
  render();
  refresh();
}

/** How many friends the player has, or null if they haven't set up Friends (or it isn't known yet). */
export function friendCount() {
  return myCard?.friends.length ?? null;
}

/** Called when the player logs in or out. */
export function setFriendsUser(nextUser) {
  user = nextUser;
  myCard = null;
  cardLoaded = false;
  friendCards = [];
  incoming = [];
  pendingSent = [];
  challenges = [];
  challengePickerFor = null;
  addFriendsOpen = null;
  showAllActivity = false;
  cheersReceived = [];
  cheersGiven = new Set();
  status = "idle";
  friendsDot.hidden = true;
  checkFriendsDot();
  clearTimeout(publishTimer);
}

/**
 * Shares the player's latest scores with friends, shortly after they change,
 * and updates their side of any challenge. Only for players who set up
 * friends; unchanged scores aren't re-saved.
 */
export function publishScores() {
  if (!user) return;
  clearTimeout(publishTimer);
  publishTimer = setTimeout(async () => {
    try {
      await ensureMyCard();
      if (!myCard) return;
      const scores = app.currentScores();
      const moments = nextMoments({ saved: myCard.moments, previousLevel: myCard.level, level: scores.level, streakDays: app.streakDays() });
      const next = { ...myCard, ...scores, moments };
      if (cardChanged(myCard, next)) {
        myCard = next;
        await saveMyCard(user.uid, myCard);
      }
      await syncChallenges();
      // Redraw only if the tab is showing, so nothing being typed there is lost.
      if (!content.closest("[hidden]")) render();
    } catch {
      // Tried again after the next change; friends just see slightly older scores.
    }
  }, PUBLISH_DELAY_MS);
}

/**
 * Wires up the tab. `currentScores()` returns the player's scores (level, XP,
 * streaks, this week's count, title) in score-card form; `applications()` the
 * player's applications ({ at }); `streakDays()` the days that count toward
 * streaks (a Set of "YYYY-MM-DD"); `recordChallenge(record)` saves a finished
 * challenge to the wallet (once per challenge); `challengeResults()` lists
 * saved ones; `showLogin()` opens the log-in screen.
 */
export function setUpFriends(appHooks) {
  app = appHooks;
  document.getElementById("friend-profile-close").addEventListener("click", () => profileDialog.close());
  profileDialog.addEventListener("click", (event) => {
    if (event.target === profileDialog) profileDialog.close();
  });
}


// The Friends tab: nickname and friend code, adding friends, requests, and the
// leaderboard. Also keeps the player's score card (what friends see) up to date.
import { copyText } from "./answers-view.js";
import { showToast } from "./celebrate.js";
import {
  LEADERBOARD_SORTS,
  MAX_FRIENDS,
  MAX_NICKNAME_LENGTH,
  cardChanged,
  cleanNickname,
  normalizeFriendCode,
  rankLeaderboard,
  suggestedNickname,
} from "./friends.js";
import {
  acceptRequest,
  claimFriendCode,
  deleteRequest,
  incomingRequests,
  loadFriendCards,
  loadMyCard,
  outgoingRequests,
  playerForCode,
  saveMyCard,
  sendFriendRequest,
} from "./friends-api.js";

// Waits for a pause in play before sharing new scores, so a burst of swipes is one save.
const PUBLISH_DELAY_MS = 3000;

const content = document.getElementById("friends-content");

let app = null;
let user = null;
// The player's saved score card (null until loaded or set up), friends' cards, and requests.
let myCard = null;
let cardLoaded = false;
let friendCards = [];
let incoming = [];
let pendingSent = [];
let sortId = "week";
let status = "idle"; // "idle", "loading", "ready", or "error"
let errorMessage = "";
let publishTimer = null;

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
async function refresh() {
  if (!user) return;
  status = "loading";
  render();
  try {
    myCard = await loadMyCard(user.uid);
    cardLoaded = true;
    if (!myCard) {
      status = "ready";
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
    incoming = received.filter((request) => request.status === "pending" && !friends.includes(request.from));
    pendingSent = sent.filter((request) => request.status === "pending");
    status = "ready";
  } catch (error) {
    status = "error";
    errorMessage = friendlyError(error);
  }
  render();
}

// ---------- Actions ----------

async function setUp(nickname) {
  const friendCode = await claimFriendCode(user.uid);
  myCard = { ...app.currentScores(), nickname, friendCode, friends: [] };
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

async function addFriend(input, message) {
  const code = normalizeFriendCode(input);
  if (!code) {
    message.textContent = "Friend codes look like SWIPE-7KQ4.";
    return;
  }
  if (code === myCard.friendCode) {
    message.textContent = "That's your own code. Share it with a friend instead!";
    return;
  }
  if (myCard.friends.length >= MAX_FRIENDS) {
    message.textContent = `You can have up to ${MAX_FRIENDS} friends.`;
    return;
  }
  message.textContent = "Sending…";
  const friendId = await playerForCode(code);
  if (!friendId) {
    message.textContent = `No one has the code ${code}. Check it and try again.`;
    return;
  }
  if (myCard.friends.includes(friendId)) {
    message.textContent = "You're already friends!";
    return;
  }
  // If they already asked you, accepting is all it takes.
  const theirRequest = incoming.find((request) => request.from === friendId);
  if (theirRequest) {
    await accept(theirRequest);
    return;
  }
  const sent = await sendFriendRequest(user.uid, friendId, myCard.nickname);
  message.textContent = sent ? `✓ Request sent to ${code}. You'll be friends once they accept.` : "You've already sent them a request.";
  await refresh();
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

async function removeFriend(friend) {
  if (!window.confirm(`Remove ${friend.nickname} from your friends? You'll stop seeing each other on the leaderboard.`)) return;
  myCard = { ...myCard, friends: myCard.friends.filter((id) => id !== friend.id) };
  await saveMyCard(user.uid, myCard);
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
  const text = createElement("p", "deck-empty-text", "Friends need an account, so your scores can follow you and be shared with friends you choose.");
  const box = createElement("div", "stats-empty");
  box.append(createElement("span", "deck-empty-icon", "👥"), createElement("p", "deck-empty-title", "Log in to add friends"), text, button("Log in or create an account", app.showLogin, "button applied-button"));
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
  const note = createElement("p", "stats-card-subtitle", "Pick a nickname. Friends see only your nickname, level, XP, streaks, this week's application count, weekly challenges, and title. Never your applications, notes, or answers.");
  content.replaceChildren(
    card(
      "👥 Play with friends",
      note,
      nicknameForm({ label: "Nickname", initial: suggestedNickname(user), submitText: "Get my friend code", onSubmit: setUp }),
    ),
  );
}

function renderYou() {
  const code = createElement("p", "friend-code", myCard.friendCode);
  const copy = button("📋 Copy", async () => {
    const copied = await copyText(myCard.friendCode);
    copy.textContent = copied ? "✓ Copied" : "Couldn't copy";
  });
  const codeRow = createElement("div", "friend-code-row");
  codeRow.append(code, copy);
  const edit = createElement("details", "friends-edit");
  edit.append(
    createElement("summary", "", `Nickname: ${myCard.nickname} · change`),
    nicknameForm({ label: "New nickname", initial: myCard.nickname, submitText: "Save", onSubmit: changeNickname }),
  );
  return card("Your friend code", createElement("p", "stats-card-subtitle", "Share it so friends can add you."), codeRow, edit);
}

function renderAddFriend() {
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
  return card("Add a friend", form);
}

function renderRequests() {
  if (incoming.length === 0 && pendingSent.length === 0) return null;
  const list = createElement("ul", "friends-requests");
  for (const request of incoming) {
    const item = createElement("li", "friend-request");
    item.append(
      createElement("span", "", `${request.fromName} wants to be friends`),
      button("Accept", act(() => accept(request)), "button applied-button"),
      button("Decline", act(() => decline(request))),
    );
    list.append(item);
  }
  for (const request of pendingSent) {
    const item = createElement("li", "friend-request");
    item.append(createElement("span", "", "Request sent · waiting for them to accept"), button("Cancel", act(() => decline(request))));
    list.append(item);
  }
  return card("Requests", list);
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
    name.append(createElement("strong", "", row.isYou ? `${row.nickname} (you)` : row.nickname));
    if (row.title) name.append(createElement("span", "leaderboard-title", `“${row.title}”`));
    item.append(createElement("span", "leaderboard-rank", row.medal || `#${row.rank}`), name, createElement("span", "leaderboard-score", `${row.score.toLocaleString()} ${row.unit}`));
    if (!row.isYou) {
      const remove = button("✕", act(() => removeFriend(row)), "icon-button leaderboard-remove");
      remove.setAttribute("aria-label", `Remove ${row.nickname} from friends`);
      item.append(remove);
    }
    list.append(item);
  }
  const children = [tabs, list];
  if (friendCards.length === 0) children.push(createElement("p", "stats-card-subtitle", "Just you so far. Share your code to add friends!"));
  const reload = button("↻ Refresh", act(refresh));
  children.push(reload);
  return card("🏆 Leaderboard", ...children);
}

function render() {
  if (!content.isConnected) return;
  if (!user) {
    renderSignedOut();
    return;
  }
  if (status === "loading" && !cardLoaded) {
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
  content.replaceChildren(...[renderYou(), renderAddFriend(), renderRequests(), renderLeaderboard()].filter(Boolean));
}

// ---------- Connecting to the app ----------

/** Shows the Friends tab, loading fresh data each time it's opened. */
export function showFriends() {
  render();
  refresh();
}

/** Called when the player logs in or out. */
export function setFriendsUser(nextUser) {
  user = nextUser;
  myCard = null;
  cardLoaded = false;
  friendCards = [];
  incoming = [];
  pendingSent = [];
  status = "idle";
  clearTimeout(publishTimer);
}

/**
 * Shares the player's latest scores with friends, shortly after they change.
 * Only for players who set up friends; unchanged scores aren't re-saved.
 */
export function publishScores() {
  if (!user) return;
  clearTimeout(publishTimer);
  publishTimer = setTimeout(async () => {
    try {
      if (!cardLoaded) {
        myCard = await loadMyCard(user.uid);
        cardLoaded = true;
      }
      if (!myCard) return;
      const next = { ...myCard, ...app.currentScores() };
      if (!cardChanged(myCard, next)) return;
      myCard = next;
      await saveMyCard(user.uid, myCard);
    } catch {
      // Tried again after the next change; friends just see slightly older scores.
    }
  }, PUBLISH_DELAY_MS);
}

/**
 * Wires up the tab. `currentScores()` returns the player's scores (level, XP,
 * streaks, this week's count, title) in score-card form; `showLogin()` opens
 * the log-in screen.
 */
export function setUpFriends(appHooks) {
  app = appHooks;
}


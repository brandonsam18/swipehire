// Invite links on screen: sharing your own, remembering the one that brought a
// player here, and asking whether to send a friend request once they have an account.
import { copyText } from "./answers-view.js";
import { showToast } from "./celebrate.js";
import { isDemo } from "./demo-mode.js";
import { MAX_NICKNAME_LENGTH, WHAT_FRIENDS_SEE, cleanNickname } from "./friends.js";
import { inviteLink, readInvite } from "./invites.js";

// Kept in this browser until the player answers it, since they may play as a guest first.
const INVITE_KEY = "invite";

const dialog = document.getElementById("invite-dialog");
const form = document.getElementById("invite-form");
const nicknameField = document.getElementById("invite-nickname-field");
const nicknameInput = document.getElementById("invite-nickname");
const message = document.getElementById("invite-message");
const sendButton = document.getElementById("invite-send");

let friends = null;
let invite = null;

function saveInvite(nextInvite) {
  invite = nextInvite;
  try {
    if (invite) localStorage.setItem(INVITE_KEY, JSON.stringify(invite));
    else localStorage.removeItem(INVITE_KEY);
  } catch {
    // Storage can be blocked (e.g. private mode); the invite still works until the page closes.
  }
}

function loadInvite() {
  try {
    return JSON.parse(localStorage.getItem(INVITE_KEY));
  } catch {
    return null;
  }
}

// Reads the page's address once, then tidies it so a bookmark or refresh doesn't invite again.
function openInviteLink() {
  const opened = isDemo ? null : readInvite(location.hash);
  if (!opened) {
    invite = loadInvite();
    return false;
  }
  saveInvite(opened);
  history.replaceState(history.state, "", location.pathname + location.search);
  return true;
}

/** Whether this visit began by opening an invite link. */
export const openedInviteLink = openInviteLink();

// Opening a link in a tab that's already on SwipeHire only changes the # part.
window.addEventListener("hashchange", () => {
  if (!isDemo && readInvite(location.hash)) location.reload();
});

/** The invite waiting for an answer as { code, name }, or null. */
export function currentInvite() {
  return invite;
}

/** Opens the share menu on phones, and copies the link everywhere else. */
export async function shareInvite({ friendCode, nickname }) {
  if (isDemo) {
    showToast("📨 In the real game, this shares a link that invites your friend.", "info");
    return;
  }
  const url = inviteLink(`${location.origin}/`, { friendCode, nickname });
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share({ text: "Find internships with me on SwipeHire!", url });
      return;
    } catch (error) {
      // They closed the share menu. Anything else falls back to copying.
      if (error.name === "AbortError") return;
    }
  }
  const copied = await copyText(url);
  if (copied) showToast("📨 Invite link copied. Paste it in a message to a friend.", "info");
  else showToast("Couldn't copy the link. Send your friend code instead.", "error");
}

async function sendRequest(event) {
  event.preventDefault();
  const { name, code } = invite;
  const nickname = nicknameField.hidden ? null : cleanNickname(nicknameInput.value);
  if (!nicknameField.hidden && !nickname) {
    message.textContent = "Pick a nickname first, so they know it's you.";
    nicknameInput.focus();
    return;
  }
  sendButton.disabled = true;
  message.textContent = "Sending…";
  try {
    const result = await friends.send(code, nickname);
    dialog.close();
    if (result === "sent") showToast(`📨 Friend request sent! ${name} needs to accept it.`, "info");
    if (result === "already-sent") showToast(`You've already sent ${name} a request. They need to accept it.`, "info");
  } catch {
    message.textContent = "Couldn't send it. Check your connection and try again.";
  }
  sendButton.disabled = false;
}

/**
 * Asks a logged-in player whether to send the person who invited them a friend
 * request. Finishes once they've answered, or right away if there's nothing to ask.
 */
export async function askAboutInvite() {
  if (!invite || dialog.open) return;
  let status;
  try {
    status = await friends.lookUp(invite.code);
  } catch {
    // Probably offline. The invite is kept, so it's asked the next time SwipeHire opens.
    return;
  }
  if (status.problem) {
    showToast(status.problem, "info");
    saveInvite(null);
    return;
  }
  document.getElementById("invite-heading").textContent = `🤝 Be friends with ${invite.name}?`;
  document.getElementById("invite-code").textContent = `Their friend code is ${invite.code}.`;
  nicknameField.hidden = !status.needsNickname;
  nicknameInput.value = status.suggestedNickname;
  message.textContent = "";
  dialog.showModal();
  await new Promise((resolve) => dialog.addEventListener("close", resolve, { once: true }));
  saveInvite(null);
}

/**
 * Wires up the question. `lookUp(code)` says whether the logged-in player can
 * ask the code's owner ({ problem } or { needsNickname, suggestedNickname });
 * `send(code, nickname)` sends the request, setting up Friends first if a
 * nickname is given, and returns "sent", "already-sent", or "friends".
 */
export function setUpInvites(friendsHooks) {
  friends = friendsHooks;
  document.getElementById("invite-privacy").textContent = WHAT_FRIENDS_SEE;
  nicknameInput.maxLength = MAX_NICKNAME_LENGTH;
  form.addEventListener("submit", sendRequest);
  document.getElementById("invite-decline").addEventListener("click", () => dialog.close());
}

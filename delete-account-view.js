// The "Delete my account" panel: what will be erased, a chance to download it,
// and the checks before it happens (typing DELETE, and logging in again if the
// last time wasn't recent).
import { friendlyError } from "./account.js";
import { confirmLogin, deleteAccountData, deleteLogin, loginCheck } from "./delete-account-api.js";
import { isConfirmed, whatGoes } from "./delete-account.js";

const dialog = document.getElementById("delete-dialog");
const form = document.getElementById("delete-form");
const wordInput = document.getElementById("delete-word");
const passwordRow = document.getElementById("delete-password-row");
const passwordInput = document.getElementById("delete-password");
const googleNote = document.getElementById("delete-google-note");
const message = document.getElementById("delete-message");
const submitButton = document.getElementById("delete-submit");
const cancelButtons = [document.getElementById("delete-cancel"), document.getElementById("delete-close")];
const downloadButton = document.getElementById("delete-download");

let app = null;
// How the player proves it's them (see loginCheck), once that's known.
let check = null;
let working = false;
// The data is gone and only the login is left, after a failure between the two.
let dataDeleted = false;
let finished = false;

function update() {
  passwordRow.hidden = !(check?.needed && check.method === "password");
  googleNote.hidden = !(check?.needed && check.method === "google");
  submitButton.disabled = working || !check || !isConfirmed(wordInput.value) || (!passwordRow.hidden && !passwordInput.value);
  submitButton.textContent = working ? "Deleting…" : "Delete my account forever";
  for (const control of [...cancelButtons, wordInput, passwordInput, downloadButton]) control.disabled = working;
}

function say(text, isError = true) {
  message.textContent = text;
  message.classList.toggle("info", !isError);
}

async function checkLogin() {
  check = null;
  update();
  try {
    check = await loginCheck();
    say("");
  } catch (error) {
    say(`${friendlyError(error)} Then close this and open it again.`);
  }
  update();
}

async function submit(event) {
  event.preventDefault();
  if (submitButton.disabled) return;
  working = true;
  say("Keep SwipeHire open until this is done.", false);
  update();
  try {
    if (check.needed) {
      await confirmLogin(check.method, passwordInput.value);
      check = { ...check, needed: false };
    }
    if (!dataDeleted) {
      await app.beforeDelete();
      await deleteAccountData(app.uid());
      dataDeleted = true;
    }
    await deleteLogin();
  } catch (error) {
    working = false;
    say(dataDeleted ? `Your information is deleted, but your login isn't yet. ${friendlyError(error)}` : `Your account is not deleted. ${friendlyError(error)}`);
    update();
    if (error?.code === "auth/requires-recent-login") {
      check = { ...check, needed: true };
      update();
    }
    return;
  }
  working = false;
  finished = true;
  dialog.close();
}

/** Opens the panel for the logged-in player. */
export function openDeleteAccount() {
  dataDeleted = false;
  finished = false;
  form.reset();
  say("");
  document.getElementById("delete-list").replaceChildren(
    ...whatGoes(app.activity(), app.friendCount()).map((text) => {
      const item = document.createElement("li");
      item.textContent = text;
      return item;
    }),
  );
  downloadButton.hidden = !app.canDownload();
  downloadButton.textContent = "⬇️ Download spreadsheet";
  update();
  dialog.showModal();
  checkLogin();
}

/**
 * Wires up the panel. `uid()`, `activity()`, and `friendCount()` describe the player;
 * `download()` saves their spreadsheet, if `canDownload()`; `beforeDelete()` gets the app
 * ready for the account to disappear, and `closed({ dataDeleted, finished })` hears how it ended.
 */
export function setUpDeleteAccount(appHooks) {
  app = appHooks;
  form.addEventListener("submit", submit);
  form.addEventListener("input", update);
  for (const button of cancelButtons) button.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    passwordInput.value = "";
    app.closed({ dataDeleted, finished });
  });
  // Closing partway would hide whether it worked.
  dialog.addEventListener("cancel", (event) => {
    if (working) event.preventDefault();
  });
  downloadButton.addEventListener("click", () => {
    app.download();
    // The usual message would be behind this panel.
    downloadButton.textContent = "✓ Spreadsheet downloaded";
  });
}

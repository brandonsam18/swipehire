// The Morning reminder setting in the account panel. Turning it on asks for
// notification permission, subscribes this device to push messages, and saves
// the subscription with the chosen hour. While it's on, the player's streak
// details are kept up to date so the hourly job (scripts/send-reminders.mjs)
// knows what to say, and whether they've already applied today.
import { loadReminder, saveReminder } from "./reminders-api.js";
import { DEFAULT_REMINDER_HOUR, MAX_REMINDER_DEVICES, PUSH_PUBLIC_KEY, hourLabel } from "./reminders.js";
// Waits for a pause in play before saving streak details, like friends' score cards.
const STATUS_DELAY_MS = 3000;

const section = document.getElementById("reminder-settings");

let app = null;
let user = null;
let reminder = null; // the saved settings, or null if never turned on
let deviceEndpoint = null; // this device's push subscription, if it has one
let message = "";
let busy = false;
let statusTimer = null;

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

function isIos() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isInstalled() {
  return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
}

/** "ready", "needs-home-screen", "unsupported", or "blocked". */
function support() {
  if (isIos() && !isInstalled()) return "needs-home-screen";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  return "ready";
}

// The push key as bytes, which every browser accepts.
function keyBytes(base64url) {
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}

async function currentSubscription() {
  const registration = await navigator.serviceWorker?.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

const otherDevices = () => (reminder?.subscriptions ?? []).filter((device) => device.endpoint !== deviceEndpoint);
const isOnHere = () => Boolean(deviceEndpoint) && (reminder?.subscriptions ?? []).some((device) => device.endpoint === deviceEndpoint);

async function save(fields) {
  await saveReminder(user.uid, fields);
  reminder = { ...reminder, ...fields };
}

async function turnOn(hour) {
  // Asked first, while the tap still counts as the reason (iPhone requires that).
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    message = "Notifications weren't allowed, so the reminder is off. You can allow them in your device's settings.";
    return;
  }
  const registration = await navigator.serviceWorker.register("sw.js");
  await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(PUSH_PUBLIC_KEY) }));
  const { endpoint, keys } = subscription.toJSON();
  deviceEndpoint = endpoint;
  const device = { endpoint, p256dh: keys.p256dh, auth: keys.auth };
  const devices = [...otherDevices().slice(-(MAX_REMINDER_DEVICES - 1)), device];
  await save({ hour, timeZone: timeZone(), subscriptions: devices, ...app.currentStatus() });
  message = `✓ On. You'll get a reminder around ${hourLabel(hour)} on days you haven't applied yet.`;
}

async function turnOff() {
  const subscription = await currentSubscription();
  await save({ subscriptions: otherDevices() });
  await subscription?.unsubscribe();
  deviceEndpoint = null;
  message = "Off on this device.";
}

async function changeHour(hour) {
  await save({ hour, timeZone: timeZone() });
  message = `✓ Reminders now come around ${hourLabel(hour)}.`;
}

// Runs a change, showing progress and turning errors into a message.
async function act(change) {
  busy = true;
  message = "Saving…";
  render();
  try {
    await change();
  } catch {
    message = "Couldn't save that. Check your connection and try again.";
  }
  busy = false;
  render();
}

function render() {
  if (!user) {
    section.replaceChildren();
    return;
  }
  const children = [
    createElement("h3", "reminder-heading", "🔔 Morning reminder"),
    createElement("p", "reminder-text", "A notification each morning, only on days you haven't applied yet."),
  ];
  const state = support();
  if (state === "needs-home-screen") {
    children.push(createElement("p", "reminder-text", "On iPhone, reminders need SwipeHire on your Home Screen: in Safari, tap Share, choose Add to Home Screen, then open SwipeHire from the new icon and turn the reminder on here."));
  } else if (state === "unsupported") {
    children.push(createElement("p", "reminder-text", "This browser can't show notifications. Try Chrome, Edge, or Firefox, or SwipeHire from your iPhone's Home Screen."));
  } else if (state === "blocked") {
    children.push(createElement("p", "reminder-text", "Notifications are blocked for SwipeHire. Allow them in your device's or browser's settings, then come back here."));
  } else {
    const toggle = createElement("label", "reminder-toggle");
    const checkbox = createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = isOnHere();
    checkbox.disabled = busy;
    toggle.append(checkbox, createElement("span", "", "Remind me on this device"));
    const timeLabel = createElement("label", "reminder-time");
    const select = createElement("select", "answer-input");
    for (let hour = 0; hour < 24; hour++) {
      const option = createElement("option", "", hourLabel(hour));
      option.value = String(hour);
      select.append(option);
    }
    select.value = String(reminder?.hour ?? DEFAULT_REMINDER_HOUR);
    select.disabled = busy;
    timeLabel.append(createElement("span", "", "Around"), select);
    checkbox.addEventListener("change", () => act(() => (checkbox.checked ? turnOn(Number(select.value)) : turnOff())));
    select.addEventListener("change", () => {
      if (isOnHere()) act(() => changeHour(Number(select.value)));
    });
    children.push(toggle, timeLabel);
  }
  const note = createElement("p", "reminder-message", message);
  note.setAttribute("aria-live", "polite");
  children.push(note);
  section.replaceChildren(...children);
}

// ---------- Connecting to the app ----------

/** Called when the player logs in or out. */
export async function setReminderUser(nextUser) {
  user = nextUser;
  reminder = null;
  deviceEndpoint = null;
  message = "";
  clearTimeout(statusTimer);
  render();
  if (!user) return;
  try {
    [reminder, deviceEndpoint] = await Promise.all([loadReminder(user.uid), currentSubscription().then((subscription) => subscription?.endpoint ?? null)]);
  } catch {
    // Shown as off; turning it on tries again.
  }
  render();
}

/** Redraws the setting when the account panel opens (permission may have changed). */
export function showReminderSettings() {
  message = "";
  render();
}

/**
 * Saves the player's latest streak details, shortly after they change, so the
 * morning reminder says the right thing. Only while a reminder is on.
 */
export function publishReminderStatus() {
  if (!user) return;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(async () => {
    if (!reminder?.subscriptions?.length) return;
    const status = app.currentStatus();
    if (Object.keys(status).every((key) => reminder[key] === status[key])) return;
    try {
      await save({ ...status, timeZone: timeZone() });
    } catch {
      // Tried again after the next change.
    }
  }, STATUS_DELAY_MS);
}

/** Wires up the setting. `currentStatus()` returns { currentStreak, streakLastDay, lastAppliedDay }. */
export function setUpReminders(appHooks) {
  app = appHooks;
}

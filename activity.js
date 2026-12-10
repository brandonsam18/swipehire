// The player's activity: applications, saves, passes, and which trophies and
// level they've already celebrated. Guests keep it in this browser; logged-in
// players keep it in their account, so it follows them to every device.
import { loadCloudProgress, updateCloudProgress, watchCloudProgress } from "./account.js";
import { mergeAlerts } from "./alerts.js";
import { emptyAnswers, mergeAnswers } from "./answers.js";
import { emptyPlan, mergePlans } from "./daily-plan.js";
import { emptyDuels, mergeDuels } from "./duels.js";
import { mergeGoals } from "./goal.js";
import { emptyResume } from "./resume.js";
import { mergeResumes } from "./resume-versions.js";
import { mergeSeasons } from "./seasons.js";
import { emptyWallet } from "./shop.js";
import { createSync } from "./sync.js";
import { mergeRecords, readRecord } from "./tips.js";

const GUEST_STORAGE_KEYS = {
  applied: "appliedPostings",
  saved: "savedPostings",
  passed: "passedPostings",
  hidden: "hiddenCompanies",
  seen: "gameProgress",
  wallet: "wallet",
  answers: "savedAnswers",
  resume: "resume",
  own: "ownPostings",
  alerts: "jobAlerts",
  plan: "dailyPlan",
  contacts: "contacts",
  learning: "learning",
  duels: "duels",
  seasons: "seasons",
  goals: "weeklyGoals",
  imports: "imports",
};
// Waits for a pause in swiping so a burst of swipes becomes one save.
const CLOUD_SAVE_DELAY_MS = 800;
const UNSAVED_KEY = "unsavedProgress";
// Parts that map an id to one thing each.
const ID_STORES = ["applied", "saved", "passed", "hidden", "own", "contacts", "learning"];

function emptySeen() {
  return { level: 1, seenAchievementIds: [] };
}

// Each store maps posting id -> what happened. Applications are { at, fresh, roleIds, metroIds, places };
// saves and passes are ISO dates. The store objects are never replaced, only refilled.
// The wallet holds purchases, opened chests, used streak freezes, and equipped items (see shop.js).
// Answers are the application helper's saved basics and question-and-answer pairs (see answers.js).
export const activity = {
  applied: {},
  saved: {},
  passed: {},
  // Companies whose internships the player doesn't want to see (see hidden-companies.js).
  hidden: {},
  // Internships the player added themselves (see own-postings.js).
  own: {},
  // People the player knows at companies (see contacts.js).
  contacts: {},
  // Skill quests, by skill id (see skill-gaps.js).
  learning: {},
  seen: emptySeen(),
  wallet: emptyWallet(),
  answers: emptyAnswers(),
  // The player's resume text and skill edits, for Best matches (see resume.js), and the
  // names of the versions they send (see resume-versions.js).
  resume: emptyResume(),
  // Saved searches and how far the player has looked (see alerts.js).
  alerts: [],
  // Today's plan and the days it was finished (see daily-plan.js).
  plan: emptyPlan(),
  // Practice duels (see duels.js).
  duels: emptyDuels(),
  // When each new season began (see seasons.js).
  seasons: [],
  // The weekly application goal, by the week it was set (see goal.js).
  goals: [],
  // What the last import added, as { id, at, applied, saved, own }, so it can be taken back (see import-list.js).
  imports: [],
};

// Keeps a logged-in player's progress matched with their account; null for guests.
let sync = null;
let cloudSaveTimer = null;
let syncHooks = { status: () => {}, progressArrived: () => {}, canReplace: () => true, accountGone: () => {} };

function readJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function readGuestActivity() {
  return Object.fromEntries(Object.entries(GUEST_STORAGE_KEYS).map(([part, key]) => [part, readJson(key)]));
}

function writeGuestActivity() {
  try {
    for (const [part, key] of Object.entries(GUEST_STORAGE_KEYS)) {
      localStorage.setItem(key, JSON.stringify(activity[part]));
    }
  } catch {
    syncHooks.status("local-error");
  }
}

function clearGuestActivity() {
  try {
    for (const key of Object.values(GUEST_STORAGE_KEYS)) localStorage.removeItem(key);
  } catch {
    // Nothing was stored if storage is blocked.
  }
}

// Older versions stored only the date an application was marked.
function normalizeApplications(applied) {
  return Object.fromEntries(
    Object.entries(applied ?? {}).map(([id, value]) => [id, typeof value === "string" ? { at: value } : value]),
  );
}

function replaceActivity(source) {
  for (const part of ID_STORES) {
    const store = activity[part];
    for (const id of Object.keys(store)) delete store[id];
    Object.assign(store, part === "applied" ? normalizeApplications(source.applied) : source[part] ?? {});
  }
  activity.seen = source.seen ?? emptySeen();
  activity.wallet = { ...emptyWallet(), ...source.wallet };
  activity.answers = source.answers ?? emptyAnswers();
  activity.resume = { ...emptyResume(), ...source.resume };
  activity.alerts = source.alerts ?? [];
  activity.plan = { ...emptyPlan(), ...source.plan };
  activity.duels = { ...emptyDuels(), ...source.duels };
  activity.seasons = source.seasons ?? [];
  activity.goals = source.goals ?? [];
  activity.imports = source.imports ?? [];
}

// The account's progress wins wherever both have an entry for the same posting.
function mergeActivity(account, guest) {
  const merged = {};
  for (const part of ID_STORES) merged[part] = { ...guest[part], ...account[part] };
  merged.seen = {
    level: Math.max(account.seen?.level ?? 1, guest.seen?.level ?? 1),
    seenAchievementIds: [...new Set([...(account.seen?.seenAchievementIds ?? []), ...(guest.seen?.seenAchievementIds ?? [])])],
    ...mergeRecords(readRecord(account.seen), readRecord(guest.seen)),
  };
  // Both sides' purchases and opened chests are kept; the account's equipped items win.
  const accountWallet = { ...emptyWallet(), ...account.wallet };
  const guestWallet = { ...emptyWallet(), ...guest.wallet };
  merged.wallet = {
    ...accountWallet,
    purchases: [...accountWallet.purchases, ...guestWallet.purchases],
    chests: [...accountWallet.chests, ...guestWallet.chests],
    freezesUsed: [...new Set([...accountWallet.freezesUsed, ...guestWallet.freezesUsed])],
    challenges: accountWallet.challenges,
  };
  merged.answers = account.answers ? mergeAnswers(account.answers, guest.answers) : guest.answers;
  merged.resume = mergeResumes(account.resume, guest.resume);
  merged.alerts = mergeAlerts(account.alerts ?? [], guest.alerts ?? []);
  merged.plan = mergePlans(account.plan, guest.plan);
  merged.duels = mergeDuels(account.duels, guest.duels);
  merged.seasons = mergeSeasons(account.seasons, guest.seasons);
  merged.goals = mergeGoals(account.goals, guest.goals);
  merged.imports = [...(account.imports ?? []), ...(guest.imports ?? [])];
  return merged;
}

/** How much guest progress this browser holds, to offer moving it into an account. */
export function guestActivitySummary() {
  const guest = readGuestActivity();
  const applied = Object.keys(guest.applied ?? {}).length;
  const saved = Object.keys(guest.saved ?? {}).length;
  const passed = Object.keys(guest.passed ?? {}).length;
  const hidden = Object.keys(guest.hidden ?? {}).length;
  const contacts = Object.keys(guest.contacts ?? {}).length;
  return { applied, saved, contacts, isEmpty: applied + saved + passed + hidden + contacts === 0 };
}

function stopSync() {
  clearTimeout(cloudSaveTimer);
  sync?.stop();
  sync = null;
}

/** Plays as a guest, with progress kept in this browser. */
export function useGuest() {
  stopSync();
  replaceActivity(readGuestActivity());
}

// The account as this device last heard it from the cloud, to open from with no
// signal. Only what the account really held, never unsaved changes: sync.js merges
// against it, and something unsaved in it would look deleted by another device.
const accountCopyKey = (id) => `accountCopy:${id}`;

function keepAccountCopy(id, account) {
  if (!account) return;
  try {
    localStorage.setItem(accountCopyKey(id), JSON.stringify(account));
  } catch {
    // Storage is blocked or full; opening offline just won't work this time.
  }
}

function readAccountCopy(id) {
  try {
    return JSON.parse(localStorage.getItem(accountCopyKey(id)));
  } catch {
    return null;
  }
}

/** Stops saving to an account that was deleted, and forgets everything of it on this device. */
export function forgetDeletedAccount(id) {
  stopSync();
  forgetAccountCopy(id);
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(`${UNSAVED_KEY}:${id}`)) localStorage.removeItem(key);
  } catch {
    // Nothing was kept if storage is blocked.
  }
}

/** Forgets the account's copy on this device, when the player logs out. */
export function forgetAccountCopy(id) {
  try {
    localStorage.removeItem(accountCopyKey(id));
  } catch {
    // Nothing was kept if storage is blocked.
  }
}

// With no signal, the copy from the last visit; otherwise the account, saving a copy.
async function loadAccount(id) {
  try {
    const account = (await loadCloudProgress(id)) ?? {};
    keepAccountCopy(id, account);
    return account;
  } catch (error) {
    const copy = navigator.onLine && error?.code !== "unavailable" ? null : readAccountCopy(id);
    if (!copy) throw error;
    return copy;
  }
}

/**
 * Switches to a logged-in player's saved progress. With includeGuestProgress, this
 * browser's guest progress moves into the account (and is cleared from the browser).
 * Throws if the account's progress can't be loaded (or, with no signal, wasn't
 * kept from a visit before), so nothing gets overwritten.
 */
export async function useAccount(id, { includeGuestProgress }) {
  const account = await loadAccount(id);
  stopSync();
  replaceActivity(account);
  let started = false;
  // Once it has held something, holding nothing means it was deleted (maybe on another
  // device), and saving to it would bring it back.
  let existed = Object.keys(account).length > 0;
  const noticeDeleted = (progress) => {
    if (progress) existed = true;
    else if (existed) syncHooks.accountGone();
    return !progress && existed;
  };
  sync = createSync({
    cloud: {
      update: async (change) => {
        const saved = await updateCloudProgress(id, (progress) => {
          if (noticeDeleted(progress)) throw new Error("This account was deleted");
          return change(progress);
        });
        existed = true;
        keepAccountCopy(id, saved);
        return saved;
      },
      watch: (listener) =>
        watchCloudProgress(id, (account) => {
          if (noticeDeleted(account)) return;
          keepAccountCopy(id, account);
          listener(account);
        }),
    },
    progress: {
      read: () => activity,
      replace: (progress) => {
        replaceActivity(progress);
        if (started) syncHooks.progressArrived();
      },
    },
    storage: window.localStorage,
    storageKey: `${UNSAVED_KEY}:${id}`,
    canReplace: () => syncHooks.canReplace(),
    onStatus: (status) => syncHooks.status(status),
    isOnline: () => navigator.onLine,
  });
  sync.start(account, activity);
  started = true;
  if (includeGuestProgress) {
    replaceActivity(mergeActivity(activity, readGuestActivity()));
    saveActivity();
    sync.keep();
    clearGuestActivity();
  }
}

/** Saves after every change: right away for guests, shortly after for accounts. */
export function saveActivity() {
  if (!sync) {
    writeGuestActivity();
    return;
  }
  sync.changed();
  clearTimeout(cloudSaveTimer);
  syncHooks.status("saving");
  cloudSaveTimer = setTimeout(flushCloudSave, CLOUD_SAVE_DELAY_MS);
}

/** Sends a waiting save now (before logging out or leaving the page, or once back online). */
export async function flushCloudSave() {
  clearTimeout(cloudSaveTimer);
  await sync?.save();
}

/** Keeps unsaved account progress in this browser, in case the page closes before it's sent. */
export function keepUnsavedProgress() {
  sync?.keep();
}

/**
 * `status(status)` hears "saving", "saved", "error", "outdated", or "local-error".
 * `progressArrived()` runs after changes from another device are in `activity`, which
 * waits until `canReplace()`. `accountGone()` runs if the account was deleted.
 */
export function setSyncHooks(hooks) {
  syncHooks = hooks;
}

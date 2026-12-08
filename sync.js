// Keeps a logged-in player's progress the same on every device. Saving reads the
// account first and combines both sides (see merge-progress.js), so a device with
// an old copy can't erase newer progress. Changes from other devices arrive while
// the app is open. Unsaved changes are kept in this browser until they're in the
// account, so they survive being offline, even if the page is closed.
import { changedUnits, isSame, mergeProgress, mergeTimes } from "./merge-progress.js";

// Raise this when a change to saved progress would confuse older copies of the app.
// They then ask the player to refresh, and firestore.rules refuses their saves.
// Versions 2 (contacts) and 3 (duels) were needed because older copies left out new parts
// when saving. From 3 on, saving keeps parts it doesn't know, so adding one doesn't need a new version.
export const DATA_VERSION = 3;

const SAVE_TIMEOUT_MS = 15000;
const FIRST_RETRY_MS = 5000;
const LONGEST_RETRY_MS = 60000;
// How often to check whether the player is done with whatever is holding back an update.
const APPLY_CHECK_MS = 1000;

class OutdatedError extends Error {}

const copyOf = (value) => JSON.parse(JSON.stringify(value));

function readTimes(account) {
  try {
    return JSON.parse(account?.changedAt ?? "{}");
  } catch {
    return {};
  }
}

function withTimeout(promise) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("Saving took too long")), SAVE_TIMEOUT_MS);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Syncs one player's progress until `stop()`.
 * @param cloud { update(change), watch(listener) }: `update` saves change(account) in one step
 *   (trying again if another device saves at the same moment) and returns it; `watch` hears
 *   every new version and returns a function that stops it
 * @param progress { read(), replace(progress) }: the progress in the running app
 * @param storage a Storage (localStorage), and `storageKey` to keep unsaved changes under
 * @param canReplace whether new progress can be shown now, or the player is in the middle of something
 * @param onStatus hears "saving", "saved", "error", or "outdated"
 */
export function createSync({ cloud, progress, storage, storageKey, canReplace = () => true, onStatus = () => {}, isOnline = () => true }) {
  // The progress this device last shared, which the account always includes.
  let base = null;
  // The account's newest progress, while it waits to be shown.
  let waiting = null;
  let revision = 0;
  let times = {};
  // The progress when change times were last noted.
  let timed = null;
  let needsSave = false;
  let running = null;
  let heardWhileSaving = null;
  let stopped = false;
  // Stopped because this copy of the app is too old to save.
  let outdated = false;
  let retryMs = FIRST_RETRY_MS;
  let retryTimer = null;
  let applyTimer = null;
  let stopWatching = () => {};
  const unsavedKey = `${storageKey}:${Math.random().toString(36).slice(2)}`;
  // Unsaved changes left by earlier visits, as [key, text], until they're in the account.
  let leftovers = [];

  // Parts an older account doesn't have yet are as this device has them.
  function progressIn(account) {
    return copyOf(Object.fromEntries(Object.keys(base).map((part) => [part, account?.[part] ?? base[part]])));
  }

  // This device's progress, noting when anything in it changed.
  function readLocal() {
    const local = copyOf(progress.read());
    const now = Date.now();
    for (const unit of changedUnits(timed, local)) times[unit] = now;
    timed = local;
    return local;
  }

  function keepUnsaved(local) {
    try {
      storage.setItem(unsavedKey, JSON.stringify({ base, local, times }));
    } catch {
      // Storage is blocked or full; the changes still save as long as the page stays open.
    }
  }

  function forgetUnsaved() {
    try {
      storage.removeItem(unsavedKey);
      // Another open tab may have added to its changes since.
      for (const [key, text] of leftovers) if (storage.getItem(key) === text) storage.removeItem(key);
    } catch {
      // Nothing was kept if storage is blocked.
    }
    leftovers = [];
  }

  function readLeftovers() {
    try {
      const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index)).filter((key) => key.startsWith(`${storageKey}:`));
      return keys.map((key) => [key, storage.getItem(key)]);
    } catch {
      return [];
    }
  }

  function showWaiting() {
    clearTimeout(applyTimer);
    if (stopped || !waiting) return;
    if (!canReplace()) {
      applyTimer = setTimeout(showWaiting, APPLY_CHECK_MS);
      return;
    }
    const local = readLocal();
    const merged = mergeProgress(base, waiting.progress, local, { remoteTimes: waiting.times, localTimes: times });
    base = waiting.progress;
    times = mergeTimes(times, waiting.times);
    waiting = null;
    if (isSame(merged, local)) return;
    progress.replace(copyOf(merged));
    timed = copyOf(progress.read());
  }

  function receive(account) {
    if (stopped || !account) return;
    if ((account.version ?? 0) > DATA_VERSION) {
      stopOutdated();
      return;
    }
    // Versions can arrive late, after a newer one.
    if ((account.revision ?? 0) <= revision) return;
    revision = account.revision;
    waiting = { progress: progressIn(account), times: readTimes(account) };
    showWaiting();
  }

  function stopOutdated() {
    keepUnsaved(readLocal());
    outdated = true;
    stop();
    onStatus("outdated");
  }

  async function saveOnce() {
    needsSave = false;
    const local = readLocal();
    // An update shown while this saves moves `base` on, but `local` was compared with this one.
    const baseBefore = base;
    keepUnsaved(local);
    try {
      if (!isOnline()) throw new Error("Offline");
      const saved = await withTimeout(
        cloud.update((account) => {
          if ((account?.version ?? 0) > DATA_VERSION) throw new OutdatedError();
          const remoteTimes = readTimes(account);
          return {
            ...account,
            ...mergeProgress(baseBefore, progressIn(account), local, { remoteTimes, localTimes: times }),
            changedAt: JSON.stringify(mergeTimes(times, remoteTimes)),
            revision: (account?.revision ?? 0) + 1,
            version: DATA_VERSION,
          };
        }),
      );
      if (stopped) return;
      base = local;
      receive(saved);
      retryMs = FIRST_RETRY_MS;
      if (!needsSave) {
        forgetUnsaved();
        onStatus("saved");
      }
    } catch (error) {
      if (stopped) return;
      if (error instanceof OutdatedError) {
        stopOutdated();
        return;
      }
      needsSave = true;
      onStatus("error");
      clearTimeout(retryTimer);
      retryTimer = setTimeout(save, retryMs);
      retryMs = Math.min(retryMs * 2, LONGEST_RETRY_MS);
    }
  }

  /** Saves anything unsaved now. Resolves once it's saved or has failed (it then tries again later). */
  function save() {
    if (stopped || (!needsSave && !running)) return Promise.resolve();
    // Changes made during a save go in the next one.
    running ??= (async () => {
      let failed = false;
      while (needsSave && !failed && !stopped) {
        await saveOnce();
        failed = needsSave && retryMs !== FIRST_RETRY_MS;
      }
      running = null;
      const heard = heardWhileSaving;
      heardWhileSaving = null;
      receive(heard);
    })();
    return running;
  }

  function stop() {
    stopped = true;
    clearTimeout(retryTimer);
    clearTimeout(applyTimer);
    stopWatching();
  }

  return {
    /** Starts from the account as it was loaded; `shared` is that same progress with any missing parts filled in. */
    start(account, shared) {
      base = copyOf(shared);
      revision = account?.revision ?? 0;
      times = readTimes(account);
      timed = base;
      leftovers = readLeftovers();
      for (const [, text] of leftovers) {
        try {
          const unsaved = JSON.parse(text);
          const merged = mergeProgress(unsaved.base, readLocal(), unsaved.local, { remoteTimes: times, localTimes: unsaved.times });
          times = mergeTimes(times, unsaved.times);
          progress.replace(copyOf(merged));
          timed = copyOf(progress.read());
          needsSave = true;
        } catch {
          // Unreadable leftovers can't be recovered.
        }
      }
      if ((account?.version ?? 0) > DATA_VERSION) {
        stopOutdated();
        return;
      }
      stopWatching = cloud.watch((newer) => {
        if (running) heardWhileSaving = newer;
        else receive(newer);
      });
      save();
    },
    /** Notes that something changed, to be sent by the next `save()`. */
    changed() {
      needsSave = true;
      // Saved to the account after the refresh.
      if (outdated) keepUnsaved(readLocal());
    },
    /** Keeps unsaved changes in this browser, in case the page closes before they save. */
    keep() {
      if (!stopped && (needsSave || running)) keepUnsaved(readLocal());
    },
    save,
    stop,
  };
}

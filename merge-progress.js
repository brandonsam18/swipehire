// Combines progress changed on two devices. Each device remembers the progress
// it last shared with the account (the "base"), so comparing against it shows
// what each side changed: changes to different things are all kept, and if both
// changed the same thing, the newest change wins. `changedAt` records when
// things were changed, as { "applied/<posting id>/notes": milliseconds }.

const MAX_AGE_DAYS = 60;
const DAY_MS = 86400000;
// Changes are timed this many levels deep, like applied / one posting / its notes.
const UNIT_DEPTH = 3;
// Adding and removing is all that happens to these, or they're worked out by the app.
const UNTIMED_PARTS = new Set(["saved", "passed", "hidden", "seen", "alerts"]);
// The same for every device in the end, so the higher one is the newer one.
const KEEP_HIGHEST = new Set(["level", "tourVersion", "seenUpTo"]);
// Lists where each entry is its own event, even when two share an item's id.
const RECORD_LISTS = new Set(["wallet/purchases", "wallet/chests"]);

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

/** Whether two saved values are the same, whatever order their keys are in (Firestore reorders them). */
export function isSame(a, b) {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((item, index) => isSame(item, b[index]));
  if (!isObject(a) || !isObject(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => key in b && isSame(a[key], b[key]));
}

function stableText(value) {
  if (Array.isArray(value)) return `[${value.map(stableText).join()}]`;
  if (!isObject(value)) return JSON.stringify(value);
  return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableText(value[key])}`).join()}}`;
}

// What makes a list entry the same entry on both devices.
function entryKey(entry, path) {
  if (!isObject(entry) || RECORD_LISTS.has(path.join("/"))) return stableText(entry);
  if (path[0] === "alerts") return stableText(entry.search);
  return entry.id ?? stableText(entry);
}

const asMap = (list, path) => new Map(list.map((entry) => [entryKey(entry, path), entry]));

// Today's plan is one list, so it counts as one thing.
const unitOf = (path) => (path[0] === "plan" ? "plan" : path.slice(0, UNIT_DEPTH).join("/"));

/** The things that differ between two copies of the progress, named as in `changedAt`. */
export function changedUnits(before, after, path = []) {
  if (isSame(before, after) || UNTIMED_PARTS.has(path[0]) || RECORD_LISTS.has(path.join("/"))) return [];
  // Something added or removed whole is one change, not one for each thing in it.
  if (path.length === UNIT_DEPTH || path[0] === "plan" || before === undefined || after === undefined) return [unitOf(path)];
  if (Array.isArray(before) && Array.isArray(after)) {
    const [from, to] = [asMap(before, path), asMap(after, path)];
    return [...new Set([...from.keys(), ...to.keys()])].flatMap((key) => changedUnits(from.get(key), to.get(key), [...path, key]));
  }
  if (!isObject(before) || !isObject(after)) return [unitOf(path)];
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys].flatMap((key) => changedUnits(before[key], after[key], [...path, key]));
}

/** Two devices' change times combined, without ones too old to matter. */
export function mergeTimes(a, b, now = Date.now()) {
  const merged = { ...a };
  for (const [unit, at] of Object.entries(b)) merged[unit] = Math.max(at, merged[unit] ?? 0);
  return Object.fromEntries(Object.entries(merged).filter(([, at]) => now - at < MAX_AGE_DAYS * DAY_MS));
}

function mergeLists(base, remote, local, path, times) {
  const [baseMap, remoteMap, localMap] = [base, remote, local].map((list) => asMap(Array.isArray(list) ? list : [], path));
  return [...new Set([...remoteMap.keys(), ...localMap.keys()])]
    .map((key) => mergeValue(baseMap.get(key), remoteMap.get(key), localMap.get(key), [...path, key], times))
    .filter((entry) => entry !== undefined);
}

function mergeObjects(base, remote, local, path, times) {
  const merged = {};
  for (const key of new Set([...Object.keys(remote), ...Object.keys(local)])) {
    const value = mergeValue(isObject(base) ? base[key] : undefined, remote[key], local[key], [...path, key], times);
    if (value !== undefined) merged[key] = value;
  }
  return merged;
}

function mergePlanChanges(base, remote, local, times) {
  const newest = localIsNewer(["plan"], times) ? local : remote;
  const sameList = remote.day === local.day && isSame(remote.items, local.items);
  const lists = sameList ? ["checked", "doneDays"] : ["doneDays"];
  return { ...newest, ...Object.fromEntries(lists.map((key) => [key, mergeLists(base?.[key], remote[key], local[key], ["plan", key], times)])) };
}

function localIsNewer(path, { remoteTimes, localTimes }) {
  // Its own change, or the last time the whole thing it's part of was added.
  const units = path.slice(0, UNIT_DEPTH).map((_, index) => unitOf(path.slice(0, index + 1)));
  const lastChange = (times) => Math.max(...units.map((unit) => times[unit] ?? 0));
  return lastChange(localTimes) >= lastChange(remoteTimes);
}

function mergeValue(base, remote, local, path, times) {
  if (isSame(remote, local) || isSame(base, remote)) return local;
  if (isSame(base, local)) return remote;
  // Deleted on one device and edited on the other: keep it, so nothing is lost.
  if (remote === undefined || local === undefined) return remote ?? local;
  if (path.length === 1 && path[0] === "plan") return mergePlanChanges(base, remote, local, times);
  if (Array.isArray(remote) && Array.isArray(local)) return mergeLists(base, remote, local, path, times);
  if (isObject(remote) && isObject(local)) return mergeObjects(base, remote, local, path, times);
  if (KEEP_HIGHEST.has(path.at(-1))) return Math.max(remote, local);
  return localIsNewer(path, times) ? local : remote;
}

/**
 * This device's progress combined with the account's.
 * @param base the progress as this device last shared it; the account must already include it
 */
export function mergeProgress(base, remote, local, { remoteTimes = {}, localTimes = {} } = {}) {
  return mergeValue(base, remote, local, [], { remoteTimes, localTimes });
}

import assert from "node:assert/strict";
import { test } from "node:test";
import { changedUnits, isSame, mergeProgress, mergeTimes } from "../merge-progress.js";
import { DATA_VERSION, createSync } from "../sync.js";

const copy = (value) => JSON.parse(JSON.stringify(value));
const pause = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
const emptyProgress = () => ({
  applied: {},
  saved: {},
  passed: {},
  wallet: { purchases: [], theme: "teal" },
  alerts: [],
  plan: { day: "", items: [], checked: [], doneDays: [] },
});

// A pretend account on a server, shared by every device in a test.
function fakeCloud(account = null) {
  const cloud = {
    account,
    online: true,
    listeners: new Set(),
    beforeSaving: async () => {},
    async update(change) {
      if (!cloud.online) throw new Error("offline");
      await cloud.beforeSaving();
      cloud.account = copy(change(copy(cloud.account)));
      const saved = copy(cloud.account);
      for (const listener of cloud.listeners) setTimeout(() => cloud.listeners.has(listener) && listener(saved));
      await pause(1);
      return copy(saved);
    },
    watch(listener) {
      cloud.listeners.add(listener);
      return () => cloud.listeners.delete(listener);
    },
  };
  return cloud;
}

function fakeStorage() {
  const items = new Map();
  return {
    get length() {
      return items.size;
    },
    key: (index) => [...items.keys()][index],
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
    removeItem: (key) => items.delete(key),
  };
}

// One open copy of the app. `busy` is the player in the middle of something.
function openDevice(t, cloud, { storage = fakeStorage(), online = () => true } = {}) {
  const device = { progress: { ...emptyProgress(), ...copy(cloud.account ?? {}) }, statuses: [], busy: false, storage };
  for (const extra of ["changedAt", "revision", "version"]) delete device.progress[extra];
  device.sync = createSync({
    cloud: { update: (change) => (online() ? cloud.update(change) : Promise.reject(new Error("offline"))), watch: cloud.watch },
    progress: { read: () => device.progress, replace: (progress) => (device.progress = progress) },
    storage,
    storageKey: "unsaved:ava",
    canReplace: () => !device.busy,
    onStatus: (status) => device.statuses.push(status),
  });
  device.sync.start(copy(cloud.account), device.progress);
  device.change = (edit) => {
    edit(device.progress);
    device.sync.changed();
    return device.sync.save();
  };
  t.after(() => device.sync.stop());
  return device;
}

test("an application on the phone shows up on the open laptop, and a laptop swipe keeps it", async (t) => {
  const cloud = fakeCloud();
  const [laptop, phone] = [openDevice(t, cloud), openDevice(t, cloud)];
  await phone.change((progress) => (progress.applied.meta = { at: "1" }));
  await pause();
  assert.deepEqual(laptop.progress.applied, { meta: { at: "1" } });
  await laptop.change((progress) => (progress.passed.acme = "2"));
  await pause();
  for (const progress of [cloud.account, laptop.progress, phone.progress]) {
    assert.deepEqual([progress.applied, progress.passed], [{ meta: { at: "1" } }, { acme: "2" }]);
  }
});

test("a device with an old copy that missed every update erases nothing when it saves", async (t) => {
  const cloud = fakeCloud();
  const laptop = openDevice(t, cloud);
  cloud.listeners.clear();
  const phone = openDevice(t, cloud);
  await phone.change((progress) => (progress.applied.meta = { at: "1", notes: "Call Sam" }));
  assert.deepEqual(laptop.progress.applied, {});
  await laptop.change((progress) => (progress.saved.acme = "2"));
  assert.deepEqual(cloud.account.applied.meta.notes, "Call Sam");
  assert.deepEqual(laptop.progress.applied.meta.notes, "Call Sam");
});

test("removing something on one device removes it on the others", async (t) => {
  const cloud = fakeCloud({ ...emptyProgress(), applied: { meta: { at: "1" } }, saved: { a: "1", b: "1" } });
  const [laptop, phone] = [openDevice(t, cloud), openDevice(t, cloud)];
  await phone.change((progress) => delete progress.applied.meta);
  await laptop.change((progress) => delete progress.saved.a);
  await pause();
  assert.deepEqual([phone.progress.applied, phone.progress.saved], [{}, { b: "1" }]);
  assert.deepEqual([laptop.progress.applied, laptop.progress.saved], [{}, { b: "1" }]);
});

test("changes made offline survive closing the page and join what other devices did", async (t) => {
  const cloud = fakeCloud();
  let online = false;
  const storage = fakeStorage();
  const phone = openDevice(t, cloud, { storage, online: () => online });
  await phone.change((progress) => (progress.applied.meta = { at: "1" }));
  assert.equal(phone.statuses.at(-1), "error");
  phone.sync.stop();

  const laptop = openDevice(t, cloud);
  await laptop.change((progress) => (progress.applied.acme = { at: "2" }));
  online = true;
  const phoneLater = openDevice(t, cloud, { storage });
  await phoneLater.sync.save();
  await pause();
  assert.deepEqual(Object.keys(cloud.account.applied).sort(), ["acme", "meta"]);
  assert.deepEqual(Object.keys(laptop.progress.applied).sort(), ["acme", "meta"]);
  assert.equal(storage.length, 0, "nothing private stays in the browser once it's saved");
});

test("an update waits while the player is busy, and what they're doing isn't lost", async (t) => {
  const cloud = fakeCloud({ ...emptyProgress(), applied: { meta: { at: "1", notes: "" } } });
  const [laptop, phone] = [openDevice(t, cloud), openDevice(t, cloud)];
  laptop.busy = true;
  await phone.change((progress) => (progress.applied.acme = { at: "2" }));
  await pause();
  const typing = laptop.progress.applied.meta;
  await laptop.change(() => (typing.notes = "Ask about"));
  await laptop.change(() => (typing.notes = "Ask about housing"));
  assert.equal(laptop.progress.applied.meta, typing, "the application being edited isn't swapped out");
  assert.deepEqual(cloud.account.applied, { meta: { at: "1", notes: "Ask about housing" }, acme: { at: "2" } });
  laptop.busy = false;
  await pause(1100);
  assert.deepEqual(laptop.progress.applied, cloud.account.applied);
});

test("undoing something while it's still saving sticks", async (t) => {
  const cloud = fakeCloud();
  const phone = openDevice(t, cloud);
  let finishSaving;
  cloud.beforeSaving = () => new Promise((resolve) => (finishSaving = resolve));
  const saving = phone.change((progress) => (progress.applied.meta = { at: "1" }));
  delete phone.progress.applied.meta;
  phone.sync.changed();
  cloud.beforeSaving = async () => {};
  finishSaving();
  await saving;
  await pause();
  assert.deepEqual([phone.progress.applied, cloud.account.applied], [{}, {}]);
});

test("saving keeps parts of the account that this copy of the app doesn't know about", async (t) => {
  const cloud = fakeCloud({ ...emptyProgress(), version: DATA_VERSION, revision: 1 });
  const phone = openDevice(t, cloud);
  cloud.account.pets = { rex: { name: "Rex" } };
  await phone.change((progress) => (progress.applied.meta = { at: "1" }));
  assert.deepEqual(cloud.account.pets, { rex: { name: "Rex" } });
  assert.ok(cloud.account.applied.meta);
});

test("an older copy of the app stops saving and asks for a refresh", async (t) => {
  const cloud = fakeCloud();
  const phone = openDevice(t, cloud);
  cloud.account = { ...emptyProgress(), version: DATA_VERSION + 1, revision: 9 };
  await phone.change((progress) => (progress.applied.meta = { at: "1" }));
  assert.equal(phone.statuses.at(-1), "outdated");
  assert.deepEqual(cloud.account.applied, {});
  phone.change((progress) => (progress.applied.acme = { at: "2" }));
  const kept = JSON.parse(phone.storage.getItem(phone.storage.key(0)));
  assert.deepEqual(Object.keys(kept.local.applied), ["meta", "acme"], "changes are kept for after the refresh");
});

test("if both devices change the same thing, the newest change wins, whichever saves last", () => {
  const base = { ...emptyProgress(), applied: { meta: { at: "1", stage: "applied" } } };
  const [remote, local] = [copy(base), copy(base)];
  remote.applied.meta.stage = "interview";
  local.applied.meta.stage = "rejected";
  local.applied.meta.notes = "Kind email";
  assert.deepEqual(changedUnits(base, local), ["applied/meta/stage", "applied/meta/notes"]);
  const mergedWith = (remoteAt, localAt) =>
    mergeProgress(base, remote, local, { remoteTimes: { "applied/meta/stage": remoteAt }, localTimes: { "applied/meta/stage": localAt } }).applied.meta;
  assert.deepEqual(mergedWith(5, 9), { at: "1", stage: "rejected", notes: "Kind email" });
  assert.deepEqual(mergedWith(9, 5), { at: "1", stage: "interview", notes: "Kind email" });
  assert.deepEqual(mergeTimes({ a: 5, old: 1 }, { a: 9 }, 61 * 86400000), {});
});

test("lists keep both devices' additions: dates, purchases, alerts, and finished days", () => {
  const base = emptyProgress();
  base.applied.meta = { events: [{ id: "e1", at: "1" }, { id: "e2", at: "2" }] };
  base.alerts = [{ search: { query: "data" }, seenUpTo: 1 }];
  const [remote, local] = [copy(base), copy(base)];
  remote.applied.meta.events = [{ id: "e1", at: "5" }, { id: "e3", at: "3" }];
  local.applied.meta.events.push({ id: "e4", at: "4" });
  remote.wallet.purchases.push({ id: "streak-freeze", cost: 100, at: "1" });
  local.wallet.purchases.push({ id: "streak-freeze", cost: 100, at: "2" });
  remote.alerts[0].seenUpTo = 9;
  local.alerts[0].seenUpTo = 4;
  remote.plan = { day: "8", items: [{ kind: "save" }], checked: [], doneDays: ["7"] };
  local.plan = { day: "6", items: [], checked: [], doneDays: ["6"] };
  const merged = mergeProgress(base, remote, local, { remoteTimes: { plan: 2 }, localTimes: { plan: 1 } });
  assert.deepEqual(merged.applied.meta.events, [{ id: "e1", at: "5" }, { id: "e3", at: "3" }, { id: "e4", at: "4" }]);
  assert.equal(merged.wallet.purchases.length, 2);
  assert.deepEqual(merged.alerts, [{ search: { query: "data" }, seenUpTo: 9 }]);
  assert.deepEqual(merged.plan, { day: "8", items: [{ kind: "save" }], checked: [], doneDays: ["7", "6"] });
});

test("an application edited on one device and removed on another is kept", () => {
  const base = { ...emptyProgress(), applied: { meta: { at: "1" } } };
  const edited = { ...emptyProgress(), applied: { meta: { at: "1", notes: "Offer call Friday" } } };
  assert.deepEqual(mergeProgress(base, emptyProgress(), edited).applied, edited.applied);
  assert.deepEqual(mergeProgress(base, edited, emptyProgress()).applied, edited.applied);
});

test("three devices making hundreds of random changes, some offline, end up the same with nothing lost", async (t) => {
  let seed = 7;
  const random = (limit) => (seed = (seed * 16807) % 2147483647) % limit;
  const cloud = fakeCloud();
  const offline = new Set();
  const devices = [0, 1, 2].map((index) => openDevice(t, cloud, { online: () => !offline.has(index) }));
  const added = [];
  for (let step = 0; step < 400; step++) {
    const index = random(3);
    if (random(12) === 0) offline.has(index) ? offline.delete(index) : offline.add(index);
    devices[index].busy = random(5) === 0;
    const saving = devices[index].change((progress) => {
      const id = `job-${step}`;
      added.push(id);
      progress.applied[id] = { at: String(step), events: [] };
      const known = Object.keys(progress.applied);
      const other = progress.applied[known[random(known.length)]];
      other.events.push({ id: `event-${step}`, at: String(step) });
      other.stage = `stage-${random(4)}`;
    });
    if (random(3) === 0) await saving;
    if (random(10) === 0) await pause(1);
  }
  offline.clear();
  for (let round = 0; round < 3; round++) {
    for (const device of devices) {
      device.busy = false;
      await device.change(() => {});
    }
  }
  await pause(1200);
  assert.deepEqual(Object.keys(cloud.account.applied).sort(), added.sort());
  assert.equal(Object.values(cloud.account.applied).flatMap((application) => application.events).length, 400);
  for (const device of devices) assert.ok(isSame(device.progress.applied, cloud.account.applied));
});

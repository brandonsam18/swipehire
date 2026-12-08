// Resume versions: names for the different resumes a player sends ("Software",
// "Data"). Each application remembers the id of the version it was sent with, so
// Stats can compare them. Accounts from before versions don't have
// `resume.versions`, so it's always read with versionsOf().
import { movedForward, percent, wasAnswered } from "./stats.js";

export const MAX_VERSIONS = 10;
export const MAX_VERSION_NAME_LENGTH = 30;
// With fewer applications than this, one lucky reply can make a resume look better than it is.
export const ENOUGH_TO_TELL = 10;

const cleanName = (name) => name.trim().replace(/\s+/g, " ").slice(0, MAX_VERSION_NAME_LENGTH).trim();
const keyOf = (name) => name.toLowerCase();

/** The player's versions, as [{ id, name }]. */
export function versionsOf(resume) {
  return resume?.versions ?? [];
}

/** The version new applications are tagged with, or null if there are none. */
export function currentVersion(resume) {
  const versions = versionsOf(resume);
  return versions.find((version) => version.id === resume.currentVersion) ?? versions[0] ?? null;
}

/** The version an application was sent with, or null if it has none or it was deleted. */
export function versionOf(application, resume) {
  return versionsOf(resume).find((version) => version.id === application.resumeVersion) ?? null;
}

/** Why a name can't be used (for the version `ownId`, when renaming), or "" if it can. */
export function nameProblem(resume, name, ownId = null) {
  const cleaned = cleanName(name);
  if (!cleaned) return "Type a name first, like Software or Data.";
  const taken = versionsOf(resume).some((version) => version.id !== ownId && keyOf(version.name) === keyOf(cleaned));
  return taken ? `You already have a version called ${cleaned}.` : "";
}

/**
 * The resume with a new version. Its id comes from its name, so adding the same
 * one on two devices (or as a guest and in an account) makes one version, not two.
 */
export function withVersion(resume, name) {
  const versions = versionsOf(resume);
  const cleaned = cleanName(name);
  const taken = new Set(versions.map((version) => version.id));
  let id = keyOf(cleaned);
  // A renamed version keeps its first id, which a new one may want.
  for (let number = 2; taken.has(id); number++) id = `${keyOf(cleaned)} ${number}`;
  return { ...resume, versions: [...versions, { id, name: cleaned }], currentVersion: currentVersion(resume)?.id ?? id };
}

export function withVersionRenamed(resume, id, name) {
  return { ...resume, versions: versionsOf(resume).map((version) => (version.id === id ? { ...version, name: cleanName(name) } : version)) };
}

export function withoutVersion(resume, id) {
  const remaining = { ...resume, versions: versionsOf(resume).filter((version) => version.id !== id) };
  return { ...remaining, currentVersion: currentVersion(remaining)?.id ?? "" };
}

/** Whether no other application was sent after this one, so its version is the one used last. */
export function isNewestApplication(application, applied) {
  return Object.values(applied).every((other) => new Date(other.at) <= new Date(application.at));
}

/** A guest's resume moving into an account: the account's text wins if it has any, and both sides' versions are kept. */
export function mergeResumes(account, guest) {
  const merged = account?.text ? account : (guest ?? account);
  const accountIds = new Set(versionsOf(account).map((version) => version.id));
  const versions = [...versionsOf(account), ...versionsOf(guest).filter((version) => !accountIds.has(version.id))];
  if (versions.length === 0) return merged;
  return { ...merged, versions, currentVersion: account?.currentVersion || guest?.currentVersion || versions[0].id };
}

/** How each version is doing, plus how many applications have no version. */
export function versionStats(applications, resume) {
  const versions = versionsOf(resume).map((version) => {
    const sent = applications.filter((application) => application.resumeVersion === version.id);
    const forward = sent.filter(movedForward).length;
    return {
      ...version,
      sent: sent.length,
      replied: sent.filter(wasAnswered).length,
      forwardPercent: percent(forward, sent.length),
      stillNeeded: Math.max(0, ENOUGH_TO_TELL - sent.length),
    };
  });
  return { versions, untagged: applications.filter((application) => !versionOf(application, resume)).length };
}

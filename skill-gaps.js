// Skill gaps: the skills that jobs like the player's ask for, minus the ones they
// have. Few descriptions can be read, so it counts every readable open job of the
// kinds the player saves and applies to, not only their own. A file updated every
// few hours says which skills each job names (see scripts/build-skills.mjs).
// Learning a skill is a quest, saved as activity.learning = { skillId: { startedAt, doneDay, note } },
// where doneDay is a "YYYY-MM-DD" day.
import { SKILLS } from "./resume.js";
import { JOB_SKILLS } from "./skill-list.js";

export const SKILL_REWARD = { xp: 100, coins: 25 };
export const GAPS_SHOWN = 5;
// Fewer jobs than this can't show what's common.
export const MIN_JOBS = 10;
const KINDS_USED = 3;
const MIN_SHARE = 0.05;
export const MAX_NOTE_LENGTH = 600;

export function skillById(skillId) {
  return JOB_SKILLS.find((skill) => skill.id === skillId);
}

// How a skill is written in the resume's added skills: resume.js's id for it, or its name.
const addedAs = (skill) => skill.matchId ?? skill.name;

/** Whether a skill is in the player's resume text or the skills they added. */
export function hasSkill(resume, skill) {
  if (resume.added.includes(addedAs(skill))) return true;
  const addedNames = resume.added.map((added) => SKILLS.find(({ id }) => id === added)?.name ?? added);
  return (skill.resume ?? skill.pattern).test([resume.text, ...addedNames].join("\n"));
}

export function withSkill(resume, skill) {
  const added = addedAs(skill);
  return { ...resume, added: [...resume.added.filter((other) => other !== added), added], removed: resume.removed.filter((other) => other !== added) };
}

// The kinds of job to look at: the player's most common ones that have readable jobs.
function topKinds(ownJobs, readable) {
  const available = new Set(readable.flatMap((job) => job.kinds));
  const counts = new Map();
  for (const kind of ownJobs.flatMap((job) => job.kinds)) if (available.has(kind)) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, KINDS_USED).map(([kind]) => kind);
}

/**
 * What jobs like the player's ask for that they don't have.
 * @param ownJobs saved and applied jobs, as { id, roleKey, kinds }, where kinds are role ids or "field:<id>"
 * @param openJobs every open job, in the same form
 * @param skillsByJob map of job id -> skill ids, for jobs whose description could be read
 * @returns { kinds, jobCount, ownCount, gaps: [{ skill, count, ownIds, otherIds }] }
 */
export function skillGaps({ ownJobs, openJobs, skillsByJob, resume, learning }) {
  const ownIds = new Set(ownJobs.map((job) => job.id));
  // Own jobs first, so they're the copy kept when a role is posted in several cities.
  const byRole = new Map();
  for (const job of [...ownJobs, ...openJobs]) if (skillsByJob[job.id] && !byRole.has(job.roleKey)) byRole.set(job.roleKey, job);
  const readable = [...byRole.values()];
  const kinds = topKinds(ownJobs, readable);
  const jobs = readable.filter((job) => ownIds.has(job.id) || job.kinds.some((kind) => kinds.includes(kind)));

  const gaps = JOB_SKILLS.filter((skill) => !learning[skill.id] && !hasSkill(resume, skill))
    .map((skill) => {
      const asking = jobs.filter((job) => skillsByJob[job.id].includes(skill.id)).map((job) => job.id);
      return { skill, count: asking.length, ownIds: asking.filter((id) => ownIds.has(id)), otherIds: asking.filter((id) => !ownIds.has(id)) };
    })
    .filter(({ count }) => count >= Math.max(2, jobs.length * MIN_SHARE))
    .sort((a, b) => b.count - a.count || b.ownIds.length - a.ownIds.length);
  return { kinds, jobCount: jobs.length, ownCount: jobs.filter((job) => ownIds.has(job.id)).length, gaps };
}

/** How many days a skill quest was finished on. Each pays once, so finishing many at once isn't a shortcut. */
export function skillDays(learning) {
  return new Set(Object.values(learning).map((quest) => quest.doneDay).filter(Boolean)).size;
}

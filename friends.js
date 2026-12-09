// Friends and leaderboards: friend codes, nicknames, the public score card each
// player shares with friends, and ranking. Firebase calls live in friends-api.js.
// A score card never includes applications, companies, notes, answers, or the resume.
import { ACHIEVEMENTS } from "./game.js";
import { REGIONS } from "./quest-map.js";
import { weekKey } from "./weekly.js";

// No 0/O or 1/I, so codes are easy to read aloud and type.
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_PREFIX = "SWIPE-";
export const MAX_NICKNAME_LENGTH = 24;
export const MAX_FRIENDS = 100;

export const LEADERBOARD_SORTS = [
  { id: "week", name: "This week", unit: "applied", value: (row) => row.weekApplications },
  { id: "streak", name: "Streak", unit: "day streak", value: (row) => row.currentStreak },
  { id: "level", name: "Level", unit: "XP", value: (row) => row.xp },
];
const MEDALS = ["🥇", "🥈", "🥉"];

// Trophies that would tell friends how far applications got, or where the player
// applied. Brandon chose to keep these private; they never go on the score card.
export const PRIVATE_TROPHY_IDS = ["first-assessment", "first-interview", "offer-unlocked", "hired", "chicago-local", ...REGIONS.map((region) => `region-${region.id}`)];
export const SHAREABLE_TROPHIES = ACHIEVEMENTS.filter((trophy) => !PRIVATE_TROPHY_IDS.includes(trophy.id));

/** The privacy note shown before a player sets up Friends. */
export const WHAT_FRIENDS_SEE =
  "Friends see only your nickname, level, XP, streaks, this week's application count, weekly challenges, title, trophies (except assessment, interview, offer, and location ones), and recent streak milestones and level-ups. Never your applications, notes, or answers.";

/** A new friend code like "SWIPE-7KQ4". */
export function generateFriendCode(random = Math.random) {
  let code = CODE_PREFIX;
  for (let index = 0; index < 4; index++) code += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  return code;
}

/** A typed code tidied up ("swipe-7kq4", "7KQ4", " SWIPE 7KQ4 ") or null if it can't be one. */
export function normalizeFriendCode(input) {
  const letters = input.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^SWIPE/, "");
  return /^[A-Z0-9]{4}$/.test(letters) ? `${CODE_PREFIX}${letters}` : null;
}

/** A nickname with extra spaces removed, or null if it's empty or too long. */
export function cleanNickname(input) {
  const nickname = input.trim().replace(/\s+/g, " ");
  return nickname.length >= 1 && nickname.length <= MAX_NICKNAME_LENGTH ? nickname : null;
}

/** A suggested nickname from the account: the first name, if there is one. */
export function suggestedNickname(user) {
  const first = (user?.displayName ?? "").trim().split(/\s+/)[0];
  return first ? first.slice(0, MAX_NICKNAME_LENGTH) : "";
}

/** The scores part of a score card: what changes as the player plays. */
export function playerScores({ progress, applications, title, now = new Date() }) {
  const currentWeek = weekKey(now);
  return {
    level: progress.level,
    xp: progress.xp,
    currentStreak: progress.currentStreak,
    bestStreak: progress.bestStreak,
    weekKey: currentWeek,
    weekApplications: applications.filter((application) => weekKey(new Date(application.at)) === currentWeek).length,
    weeklyDone: progress.weekly.challenges.filter((challenge) => challenge.done).length,
    title: title ?? null,
    trophies: progress.achievements
      .filter((trophy) => trophy.unlocked && !PRIVATE_TROPHY_IDS.includes(trophy.id))
      .map((trophy) => trophy.id),
  };
}

/**
 * The score card a player shares with friends. Only these fields exist on it;
 * the security rules reject anything else.
 */
export function scoreCard({ nickname, friendCode, friends, ...scoreDetails }) {
  return { nickname, friendCode, friends, ...playerScores(scoreDetails) };
}

/** Whether two score cards differ in anything a friend would see (so unchanged ones aren't re-saved). */
export function cardChanged(saved, next) {
  if (!saved) return true;
  return Object.keys(next).some((key) => JSON.stringify(saved[key] ?? null) !== JSON.stringify(next[key] ?? null));
}

/**
 * Leaderboard rows, ranked by one sort. A score card from an older week counts
 * zero applications this week. Ties share a rank; the top three get medals.
 * @param rows score cards, each with `id` and `isYou`
 */
export function rankLeaderboard(rows, sortId, now = new Date()) {
  const sort = LEADERBOARD_SORTS.find((candidate) => candidate.id === sortId) ?? LEADERBOARD_SORTS[0];
  const currentWeek = weekKey(now);
  const scored = rows.map((row) => {
    const current = { ...row, weekApplications: row.weekKey === currentWeek ? row.weekApplications : 0 };
    return { ...current, score: sort.value(current) ?? 0 };
  });
  // Ties list you first, then by name. (Boolean() first: other rows have no isYou at all.)
  scored.sort((a, b) => b.score - a.score || Number(Boolean(b.isYou)) - Number(Boolean(a.isYou)) || a.nickname.localeCompare(b.nickname));
  let rank = 0;
  return scored.map((row, index) => {
    if (index === 0 || row.score !== scored[index - 1].score) rank = index + 1;
    return { ...row, rank, medal: row.score > 0 ? (MEDALS[rank - 1] ?? "") : "", unit: sort.unit };
  });
}

/** A friend's shared trophies, in trophy-case order (unknown ids are skipped). */
export function sharedTrophies(trophyIds = []) {
  return SHAREABLE_TROPHIES.filter((trophy) => trophyIds.includes(trophy.id));
}

/**
 * Wins, losses, and ties in finished races against one friend (or everyone, if
 * no friend is given). A race's id is "<sender>_<receiver>_<week>".
 */
export function raceRecord(records = [], friendId = null) {
  const against = friendId ? records.filter((record) => record.id.split("_").slice(0, 2).includes(friendId)) : records;
  const count = (outcome) => against.filter((record) => record.outcome === outcome).length;
  return { won: count("won"), lost: count("lost"), tie: count("tie") };
}

/** Friend requests this player hasn't answered. One from someone already a friend needs no answer. */
export function requestsToAnswer(received, friendIds) {
  return received.filter((request) => request.status === "pending" && !friendIds.includes(request.from));
}

/** Race invites this player hasn't answered. */
export function racesToAnswer(challenges, uid) {
  return challenges.filter((challenge) => challenge.status === "pending" && challenge.to === uid);
}

/**
 * The Friends tab's sections, top to bottom. Anything waiting for an answer
 * comes first, then the leaderboard. Before the first friend, adding one leads
 * (a race can outlast a friendship, so one that's still on keeps showing).
 */
export function friendsSections({ friends, toAnswer, races }) {
  const main = friends === 0 ? ["addFriends", "leaderboard", ...(races > 0 ? ["challenges"] : [])] : ["leaderboard", "challenges", "activity", "addFriends"];
  return toAnswer > 0 ? ["needsAnswer", ...main] : main;
}

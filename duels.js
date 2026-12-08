// Practice duels: a boss asks interview questions, the player types answers and
// rates each one, and better answers hit harder. Saved as { days, ratings }:
// `days` are the days a duel was finished (each pays DUEL_REWARD once, win or lose,
// so there's no reason to inflate a rating), and `ratings` holds the latest
// { rating, at, answer } for each question (ones from before typing have no answer).
import { questionsFor } from "./duel-questions.js";

export const DUEL_LENGTH = 5;
export const ANSWER_SECONDS = 120;
export const MAX_ANSWER_LENGTH = 1500;
// Shorter answers count as shaky. Languages written without spaces go by length.
export const MIN_WORDS = 10;
const MIN_LENGTH_WITHOUT_SPACES = 60;
export const DUEL_REWARD = { xp: 50, coins: 10 };
// Five "okay" answers are just enough to win.
export const RATINGS = [
  { id: "shaky", icon: "😬", name: "Shaky", damage: 10 },
  { id: "okay", icon: "🙂", name: "Okay", damage: 20 },
  { id: "nailed", icon: "🔥", name: "Nailed it", damage: 30 },
];
const ROLE_QUESTIONS = 2;
const FULL_HEALTH = 100;
// What the boss hangs on with until the last question, so every duel is five questions.
const LAST_STAND_HEALTH = 5;

export function emptyDuels() {
  return { days: [], ratings: {} };
}

export function ratingById(ratingId) {
  return RATINGS.find((rating) => rating.id === ratingId);
}

/**
 * The next duel's questions. Ones last rated shaky come back first (longest ago
 * first, marked `isBack`), then new ones, then the ones not asked for longest.
 * At least two fit the field, if there's room.
 */
export function pickQuestions(ratings, fieldId, random = Math.random) {
  const pool = questionsFor(fieldId)
    .map((question) => ({ question, last: ratings[question.id], order: random() }))
    .sort((a, b) => (a.last?.at ?? "").localeCompare(b.last?.at ?? "") || a.order - b.order);
  const back = pool.filter(({ last }) => last?.rating === "shaky").slice(0, DUEL_LENGTH).map(({ question }) => ({ ...question, isBack: true }));
  const others = pool.filter(({ last }) => last?.rating !== "shaky").map(({ question }) => question);
  const room = DUEL_LENGTH - back.length;
  const roleWanted = Math.max(0, ROLE_QUESTIONS - back.filter((question) => question.isRole).length);
  const role = others.filter((question) => question.isRole).slice(0, Math.min(room, roleWanted));
  const rest = others.filter((question) => !role.includes(question)).slice(0, room - role.length);
  return [...back, ...rest, ...role];
}

/** A question's words, naming the company if the duel is for one. */
export function questionText(question, company) {
  return company ? question.text.replace("{company}", () => company) : (question.anyCompany ?? question.text);
}

/** The boss's health after these ratings. */
export function duelHealth(ratingIds) {
  const damage = ratingIds.reduce((total, ratingId) => total + ratingById(ratingId).damage, 0);
  return Math.max(ratingIds.length < DUEL_LENGTH ? LAST_STAND_HEALTH : 0, FULL_HEALTH - damage);
}

/** Whether an answer is long enough to be rated better than shaky. */
export function isFullAnswer(answer) {
  return answer.trim().split(/\s+/).length >= MIN_WORDS || answer.trim().length >= MIN_LENGTH_WITHOUT_SPACES;
}

/** With a question's newest rating and answer. A blank answer keeps the last one. */
export function withRating(duels, questionId, rating, answer, now = new Date()) {
  const kept = answer.trim().slice(0, MAX_ANSWER_LENGTH) || (duels.ratings[questionId]?.answer ?? "");
  return { ...duels, ratings: { ...duels.ratings, [questionId]: { rating, at: now.toISOString(), answer: kept } } };
}

/** With today's duel finished; `today` is a "YYYY-MM-DD" day. */
export function withDuelDone(duels, today) {
  return duels.days.includes(today) ? duels : { ...duels, days: [...duels.days, today] };
}

/** A guest's duels combined with their account's, keeping each question's newest rating. */
export function mergeDuels(account, guest) {
  const [a, b] = [account, guest].map((duels) => ({ ...emptyDuels(), ...duels }));
  const ratings = { ...a.ratings };
  for (const [id, rating] of Object.entries(b.ratings)) if (!ratings[id] || rating.at > ratings[id].at) ratings[id] = rating;
  return { days: [...new Set([...a.days, ...b.days])], ratings };
}

/** The field most of the player's applications are in, or null. */
export function mainField(applications) {
  const counts = new Map();
  for (const { fieldId } of applications) if (fieldId && fieldId !== "other") counts.set(fieldId, (counts.get(fieldId) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

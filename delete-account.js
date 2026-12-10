// What "Delete my account" erases, in words (see delete-account-view.js for the panel
// and delete-account-api.js for the deleting).

/** What the player types to turn on the delete button. Phones may capitalize it their own way. */
export const CONFIRM_WORD = "DELETE";

export const isConfirmed = (text) => text.trim().toUpperCase() === CONFIRM_WORD;

const count = (number, noun) => `${number.toLocaleString()} ${noun}${number === 1 ? "" : "s"}`;

/**
 * Everything in the account worth naming, like ["54 applications", "your resume"].
 * @param activity the player's saved progress (see activity.js)
 * @param friends how many friends they have, or null if they haven't set up Friends
 */
export function whatGoes(activity, friends) {
  const applied = Object.keys(activity.applied).length;
  const saved = Object.keys(activity.saved).filter((id) => !(id in activity.applied)).length;
  const contacts = Object.keys(activity.contacts).length;
  return [
    applied > 0 && `${count(applied, "application")}, with their notes and dates`,
    saved > 0 && count(saved, "saved internship"),
    activity.resume.text && "Your resume",
    contacts > 0 && count(contacts, "contact"),
    (activity.answers.custom.some(({ answer }) => answer?.trim()) || Object.values(activity.answers.profile).some(Boolean)) && "Your saved answers",
    friends !== null && `Your leaderboard card, friend code, and ${friends > 0 ? `list of ${count(friends, "friend")}` : "friends list"}`,
    "Your level, coins, and trophies",
    "Your login",
  ].filter(Boolean);
}

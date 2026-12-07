// "My recap": the player's season as a few big numbers. It's made to be shared,
// so it only ever holds totals and the top field: no company names, notes, or
// rejections. Everything comes from computeStats(), so it matches the Stats tab.
import { OTHER_FIELD, fieldById } from "./fields.js";

// A one-day streak or a biggest day of one application isn't worth a card.
const SMALLEST_HIGHLIGHT = 2;

function formatDay(date, withYear = false) {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(withYear && { year: "numeric" }) });
}

/** "Sep 14 – Dec 6, 2026", from the first application to today. */
export function seasonRange(firstDay, now) {
  if (firstDay.toDateString() === now.toDateString()) return formatDay(now, true);
  return `${formatDay(firstDay, firstDay.getFullYear() !== now.getFullYear())} – ${formatDay(now, true)}`;
}

/**
 * The recap's range and cards, skipping any with nothing to show, or null
 * before the first application. Each card has { id, emoji, value, label };
 * `intro` is the line above the number when the card is shown full screen.
 */
export function buildRecap(stats, { bestStreak, level, title }, bossesBeaten, now = new Date()) {
  if (stats.total === 0) return null;
  const cards = [
    {
      id: "applied",
      emoji: "🚀",
      intro: "This season, you applied to",
      value: stats.total.toLocaleString("en-US"),
      label: stats.total === 1 ? "internship" : "internships",
    },
  ];
  if (stats.biggestDay.count >= SMALLEST_HIGHLIGHT) {
    cards.push({
      id: "biggest-day",
      emoji: "⚡",
      intro: "Your biggest day",
      value: `${stats.biggestDay.count} applied`,
      label: `in one day, ${formatDay(stats.biggestDay.date)}`,
    });
  }
  if (bestStreak >= SMALLEST_HIGHLIGHT) {
    cards.push({ id: "streak", emoji: "🔥", intro: "You kept it going for", value: `${bestStreak} days`, label: "best streak" });
  }
  const [topField] = stats.fields;
  const { id: fieldId, emoji, name } = fieldById(topField.fieldId);
  if (fieldId !== OTHER_FIELD) {
    cards.push({ id: "field", emoji, intro: "You went after", value: name, label: `top field, ${topField.applied} applied` });
  }
  if (bossesBeaten > 0) {
    cards.push({
      id: "bosses",
      emoji: "⚔️",
      intro: "You prepared, and beat",
      value: bossesBeaten === 1 ? "1 boss" : `${bossesBeaten} bosses`,
      label: "beaten by preparing",
    });
  }
  cards.push({ id: "level", emoji: "🏆", intro: "And you reached", value: `Level ${level}`, label: title });
  return { range: seasonRange(stats.firstDay, now), cards };
}

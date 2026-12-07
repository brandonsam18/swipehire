// What a piece of feedback contains. It's anonymous: a face, an optional
// message, and the basics that help fix things. firestore.rules checks the same limits.

export const FACES = [
  { id: "confused", emoji: "😕", label: "Confusing" },
  { id: "good", emoji: "🙂", label: "Good" },
  { id: "love", emoji: "🤩", label: "Love it" },
];
export const MAX_TEXT_LENGTH = 500;
// Matches the phone rules in styles.css.
const PHONE_WIDTH = 640;

/** The feedback to send, or null until a face is picked. */
export function buildFeedback({ face, text, screenWidth, view, level }) {
  if (!FACES.some(({ id }) => id === face)) return null;
  return {
    face,
    text: text.trim().slice(0, MAX_TEXT_LENGTH),
    device: screenWidth <= PHONE_WIDTH ? "phone" : "laptop",
    view,
    level,
  };
}

/** How many of each face, as [{ emoji, label, count }]. */
export function faceCounts(entries) {
  return FACES.map(({ id, emoji, label }) => ({ emoji, label, count: entries.filter((entry) => entry.face === id).length }));
}

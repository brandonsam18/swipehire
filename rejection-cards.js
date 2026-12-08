// Rejection cards: every rejected or ghosted application turns into a collectible
// card. Which one comes from the posting's id, so nothing extra is saved, past
// rejections have cards too, and marking one again can't draw a different card.
// Cards earn nothing, so there's no reason to make rejections up.

export const RARITIES = { common: "Common", rare: "Rare", legendary: "Legendary" };

const card = (id, kind, rarity, icon, name, line) => ({ id, kind, rarity, icon, name, line });

export const CARDS = [
  card("polite-potato", "rejected", "common", "🥔", "The Polite Potato", "Thanked you warmly. Is still a potato."),
  card("other-candidates", "rejected", "common", "🐧", "The Other Candidates", "There were a lot of them. They all wore the same suit."),
  card("form-letter", "rejected", "common", "📠", "The Form Letter", "Dear FIRST_NAME, we were so impressed."),
  card("kept-on-file", "rejected", "common", "🗄️", "Kept on File", "The file is in a drawer. The drawer is in a lake."),
  card("sad-trombone", "rejected", "common", "🎺", "The Sad Trombone", "Wah, wah, waaaah. Next song, please."),
  card("soggy-waffle", "rejected", "common", "🧇", "The Soggy Waffle", "Disappointing, but not the end of breakfast."),
  card("slow-no", "rejected", "common", "🐌", "The Slow No", "Took weeks to arrive and only knew one word."),
  card("closed-door", "rejected", "common", "🚪", "The Closed Door", "It was a pull door anyway."),
  card("robot-no", "rejected", "common", "🤖", "The No-Bot", "Beep boop. It says that to everyone."),
  card("wise-owl", "rejected", "common", "🦉", "The Wise Owl", "Considered you very carefully. Who? Who?"),
  card("midnight-no", "rejected", "rare", "🦝", "The Midnight No", "Who sends email at 2 AM? This guy."),
  card("instant-no", "rejected", "rare", "⚡", "The Speedrun", "A new world record in not reading resumes."),
  card("plot-twist", "rejected", "rare", "🎬", "The Plot Twist", "Every good hero has this scene in the middle."),
  card("cactus-hug", "rejected", "rare", "🌵", "The Cactus Hug", "Meant well. Still hurt."),
  card("boomerang", "rejected", "rare", "🪃", "The Boomerang", "Apply again next season. It comes back around."),
  card("dodged-meteor", "rejected", "rare", "☄️", "The Dodged Meteor", "Their office fridge has rules. So many rules."),
  card("golden-no", "rejected", "legendary", "🏆", "The Golden No", "So rare that it's almost a yes."),
  card("future-regret", "rejected", "legendary", "🐲", "The Dragon of Regret", "One day it will tell people it almost hired you."),
  card("inbox-past", "ghosted", "common", "👻", "The Ghost of Inbox Past", "Boo. That's the whole reply."),
  card("tumbleweed", "ghosted", "common", "🍂", "The Tumbleweed", "Rolled through your inbox. Left nothing."),
  card("cobweb", "ghosted", "common", "🕸️", "The Cobweb", "Your application is very cozy in there."),
  card("under-review", "ghosted", "rare", "🦴", "Still Under Review", "The reviewer is now a fossil."),
  card("lost-astronaut", "ghosted", "rare", "🧑‍🚀", "The Lost Astronaut", "Took your resume to space. No signal."),
  card("phantom-recruiter", "ghosted", "legendary", "🌫️", "The Phantom Recruiter", "Some say they're typing a reply to this very day."),
];

export function cardById(cardId) {
  return CARDS.find((entry) => entry.id === cardId);
}

// Mixed well, because posting ids can differ by a single character.
function hashOf(text) {
  let hash = 2166136261;
  for (const character of text) hash = Math.imul(hash ^ character.codePointAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 16), 2246822507);
  hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
  return (hash ^ (hash >>> 16)) >>> 0;
}

// Getting as far as an interview is worth a rare card at least.
function rarityFor(roll, application) {
  if (application.reached?.interview || application.reached?.offer) return roll < 70 ? "rare" : "legendary";
  if (roll < 65) return "common";
  return roll < 93 ? "rare" : "legendary";
}

/** The card an application turned into, or null if it isn't rejected or ghosted. */
export function cardFor(postingId, application) {
  if (!["rejected", "ghosted"].includes(application.stage)) return null;
  const hash = hashOf(postingId);
  const rarity = rarityFor(hash % 100, application);
  const choices = CARDS.filter((entry) => entry.kind === application.stage && entry.rarity === rarity);
  return choices[Math.floor(hash / 100) % choices.length];
}

/** Every card the player has, newest first, as { postingId, application, card, at }. */
export function collectedCards(appliedPostings) {
  return Object.entries(appliedPostings)
    .map(([postingId, application]) => ({ postingId, application, card: cardFor(postingId, application), at: application.reached?.[application.stage] ?? application.at }))
    .filter((entry) => entry.card)
    .sort((a, b) => new Date(b.at) - new Date(a.at));
}

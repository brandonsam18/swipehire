// Boss battles: an application at the Interview stage faces a boss, and one at
// Online Assessment a mini-boss. Prep steps wear it down, and doing the
// interview or assessment beats it, whatever the company decides. Wins are saved on
// the application (application.battles = { interview: { at, flawless } }), so XP,
// coins, and chests are worked out from them like everything else.
import { PREP_CHECKLISTS, isPrepReady, prepKind } from "./prep.js";

export const BOSS_REWARDS = {
  assessment: { xp: 75, coins: 20 },
  interview: { xp: 150, coins: 40 },
};
const FULL_HEALTH = 100;
// How much of a boss's health prep can take; doing the interview takes the rest.
const PREP_DAMAGE = 75;

const BOSSES = {
  interview: [
    { icon: "🐉", name: "Gatekeeper" },
    { icon: "🧙", name: "Whiteboard Wizard" },
    { icon: "🐙", name: "Many-Armed Panel" },
    { icon: "🦖", name: "Behaviorasaurus" },
    { icon: "👹", name: "Grand Questioner" },
    { icon: "🧞", name: "Riddle Genie" },
    { icon: "🦁", name: "Lion of the Lobby" },
    { icon: "🧛", name: "Count Follow-Up" },
  ],
  assessment: [
    { icon: "👾", name: "Timer Gremlin" },
    { icon: "👻", name: "Trick-Question Ghost" },
    { icon: "🕷️", name: "Edge-Case Spider" },
    { icon: "🦇", name: "Proctor Bat" },
    { icon: "🦂", name: "Multiple-Choice Scorpion" },
  ],
};

/** The boss an application faces, always the same one for a posting: { icon, name }. Without a company, it's a boss to practice on. */
export function bossFor(postingId, kind, company) {
  let hash = 0;
  for (const character of postingId) hash = (hash * 31 + character.codePointAt(0)) >>> 0;
  const boss = BOSSES[kind][hash % BOSSES[kind].length];
  return { icon: boss.icon, name: `The ${boss.name}${company ? ` of ${company}` : ""}` };
}

/**
 * Which battle an application shows: its current stage's, or after an offer,
 * rejection, or ghosting the last one it reached, since that interview may still need marking.
 */
export function battleKind(application) {
  const kind = prepKind(application.stage);
  if (kind || !["offer", "rejected", "ghosted"].includes(application.stage)) return kind;
  return ["interview", "assessment"].find((stage) => application.reached?.[stage]) ?? null;
}

/** How much health is left, from 100 down to 0 once beaten. */
export function bossHealth(application, kind) {
  if (application.battles?.[kind]) return 0;
  const checked = new Set(application.prep?.[kind] ?? []);
  const attacks = PREP_CHECKLISTS[kind].items.filter((item) => !item.afterward);
  const hits = attacks.filter((item) => checked.has(item.id)).length;
  return Math.round(FULL_HEALTH - (PREP_DAMAGE * hits) / attacks.length);
}

/** The application with its boss beaten; flawless if all the prep was done first. */
export function withBossBeaten(application, kind, now = new Date()) {
  const win = { at: now.toISOString(), flawless: isPrepReady(application, kind) };
  return { ...application, battles: { ...application.battles, [kind]: win } };
}

export function withBossBack(application, kind) {
  const battles = { ...application.battles };
  delete battles[kind];
  return { ...application, battles };
}

/** Bosses waiting at the current stage, as { postingId, application, kind }, weakest first. */
export function activeBosses(appliedPostings) {
  return Object.entries(appliedPostings)
    .map(([postingId, application]) => ({ postingId, application, kind: prepKind(application.stage) }))
    .filter(({ application, kind }) => kind && !application.battles?.[kind])
    .sort((a, b) => bossHealth(a.application, a.kind) - bossHealth(b.application, b.kind));
}

/** Every beaten boss, newest first. */
export function beatenBosses(appliedPostings) {
  return Object.entries(appliedPostings)
    .flatMap(([postingId, application]) => Object.entries(application.battles ?? {}).map(([kind, win]) => ({ postingId, application, kind, ...win })))
    .sort((a, b) => b.at.localeCompare(a.at));
}

/** What every win has earned: { xp, coins, chests }. */
export function battleRewards(applications) {
  const total = { xp: 0, coins: 0, chests: 0 };
  for (const { battles = {} } of applications) {
    for (const [kind, win] of Object.entries(battles)) {
      total.xp += BOSS_REWARDS[kind].xp;
      total.coins += BOSS_REWARDS[kind].coins;
      if (win.flawless) total.chests += 1;
    }
  }
  return total;
}

// Which parts of SwipeHire a player has already been shown. New players get the
// short tour, then each other feature's tip once, when they first reach it.
// Players from before the short tour took a longer one, so they only get tips
// for features added since.
//
// A record is { tourVersion, shortTourDone, seenTipIds }. `tourVersion` is the
// newest long tour the player saw (0 for none), and never goes up anymore.
import { TOUR_STEPS } from "./tour.js";

// Very old versions saved only `tourDone`, which means version 1.
export function readRecord(saved) {
  return {
    tourVersion: saved?.tourVersion || (saved?.tourDone ? 1 : 0),
    shortTourDone: Boolean(saved?.shortTourDone),
    seenTipIds: saved?.seenTipIds ?? [],
  };
}

export function hasSeenTour(record) {
  return record.tourVersion > 0 || record.shortTourDone;
}

/** Two records for the same player, combined. */
export function mergeRecords(a, b) {
  return {
    tourVersion: Math.max(a.tourVersion, b.tourVersion),
    shortTourDone: a.shortTourDone || b.shortTourDone,
    seenTipIds: [...new Set([...a.seenTipIds, ...b.seenTipIds])],
  };
}

/** Tour steps whose tip the player still hasn't been shown. */
export function unseenTips(record) {
  return TOUR_STEPS.filter((step) => step.tip && !record.seenTipIds.includes(step.id) && (step.addedIn ?? 1) > record.tourVersion);
}

/**
 * The tips that make sense right now. Some wait until the player needs them;
 * the rest are ready whenever their part of the app is on screen.
 * @param state { view, swipes, applied, hasResume, hasAlerts, isSearching }
 */
export function readyTips(record, state) {
  return unseenTips(record).filter((step) => step.tip.ready?.(state) ?? true);
}

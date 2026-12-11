// Several choices in one filter, saved as one text value: "all" for any, one choice
// as just its id, or ids with commas ("metro:chicagoland,remote"). One choice looks
// like it did when that was the only kind, so job alerts from before still work.

/** A filter with nothing picked. */
export const ANY = "all";

/** The ids picked, or an empty list for any. */
export function choicesOf(value) {
  return !value || value === ANY ? [] : value.split(",");
}

/** A filter's value for these ids. The order they were picked in doesn't matter. */
export function valueOf(ids) {
  return ids.length === 0 ? ANY : [...new Set(ids)].sort().join(",");
}

/** Whether something fits a filter: nothing picked, or at least one choice that `fits`. */
export function fitsAny(value, fits) {
  const ids = choicesOf(value);
  return ids.length === 0 || ids.some(fits);
}

/** "Chicagoland" and " +2", for a closed filter. They're apart so a long name can be cut short without losing the count. */
export function shortSummary([first, ...others]) {
  return { first, more: others.length > 0 ? ` +${others.length}` : "" };
}

/** "Chicagoland or Remote", or "Chicagoland, Remote, or 3 more". */
export function spelledOut(names) {
  return names.length > 2 ? `${names[0]}, ${names[1]}, or ${names.length - 2} more` : names.join(" or ");
}

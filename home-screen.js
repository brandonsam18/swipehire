// Adding SwipeHire to a phone's home screen, so it opens in one tap, full screen.
// iPhones can't be asked from a page, so they get the steps; Chrome on Android
// offers its own install box, and other browsers get their menu's steps.

/** Whether to offer it: on a phone, in a browser, after the first application, until dismissed. */
export function shouldOffer({ isPhone, isInstalled, applicationCount, dismissed, isDemo }) {
  return isPhone && !isInstalled && !isDemo && !dismissed && applicationCount > 0;
}

/** Which kind of help fits this phone: "prompt" (one tap), "ios" (Share steps), or "menu" (browser menu steps). */
export function howToAdd({ canPrompt, isIos }) {
  if (canPrompt) return "prompt";
  return isIos ? "ios" : "menu";
}

/**
 * Whether the player should make an account first: a home screen app on an
 * iPhone keeps its own storage, so a guest's progress would stay behind in Safari.
 */
export function needsAccountFirst({ isIos, isGuest }) {
  return isIos && isGuest;
}

/** Whether a user agent (with its touch points) is an iPhone or iPad, which also says "Macintosh" on iPadOS. */
export function isIosDevice(userAgent, maxTouchPoints) {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

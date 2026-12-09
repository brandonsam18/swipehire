// The 📲 Add to home screen card (see home-screen.js).
import { showToast } from "./celebrate.js";
import { howToAdd, isIosDevice, needsAccountFirst, shouldOffer } from "./home-screen.js";

const DISMISSED_KEY = "homeScreenCardDismissed";

const card = document.getElementById("home-screen-card");
const steps = document.getElementById("home-screen-steps");
const addButton = document.getElementById("home-screen-add");
const accountFirst = document.getElementById("home-screen-account");
const accountButton = document.getElementById("home-screen-offer");

const phoneScreen = window.matchMedia("(pointer: coarse) and (max-width: 900px)");
const installed = () => window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
const isIos = isIosDevice(navigator.userAgent, navigator.maxTouchPoints);

// Chrome's install box, saved for when the player taps Add.
let installPrompt = null;
let context = { applicationCount: 0, isGuest: true, isDemo: false };

const dismissed = () => localStorage.getItem(DISMISSED_KEY) === "true";

function fillCard() {
  const kind = howToAdd({ canPrompt: Boolean(installPrompt), isIos });
  addButton.hidden = kind !== "prompt";
  steps.hidden = kind === "prompt";
  steps.replaceChildren(
    ...(kind === "ios"
      ? ["Tap Share ⬆️ in Safari (in newer Safari, it's under ⋯).", "Choose Add to Home Screen, then Add."]
      : ["Open your browser's menu ⋮.", "Choose Add to Home screen or Install app."]
    ).map((text) => Object.assign(document.createElement("li"), { textContent: text })),
  );
  accountFirst.hidden = !needsAccountFirst({ isIos, isGuest: context.isGuest });
}

function update() {
  const offer = shouldOffer({ isPhone: phoneScreen.matches, isInstalled: installed(), dismissed: dismissed(), ...context });
  if (offer) fillCard();
  card.hidden = !offer;
  accountButton.hidden = !phoneScreen.matches || installed() || context.isDemo;
}

/** Called whenever progress changes, with what the card depends on. */
export function updateHomeScreenCard(next) {
  context = next;
  update();
}

/** Brings the card back, e.g. from the account panel after it was dismissed. */
function offerAgain() {
  localStorage.removeItem(DISMISSED_KEY);
  context = { ...context, applicationCount: Math.max(context.applicationCount, 1) };
  update();
  card.scrollIntoView({ behavior: "smooth", block: "center" });
}

export function setUpHomeScreen({ closeAccount }) {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
    update();
  });
  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    localStorage.setItem(DISMISSED_KEY, "true");
    update();
    showToast("📲 SwipeHire is on your home screen!", "quest");
  });
  addButton.addEventListener("click", async () => {
    if (!installPrompt) return;
    const prompt = installPrompt;
    installPrompt = null;
    await prompt.prompt();
    update();
  });
  document.getElementById("home-screen-close").addEventListener("click", () => {
    localStorage.setItem(DISMISSED_KEY, "true");
    update();
    showToast(context.isGuest ? "Okay, it won't ask again." : "Okay! It's in your account panel if you change your mind.", "info");
  });
  accountButton.addEventListener("click", () => {
    closeAccount();
    offerAgain();
  });
  phoneScreen.addEventListener("change", update);
}

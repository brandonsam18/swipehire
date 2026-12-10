// Pop-up messages and confetti for game moments.
import { setTextWithCoins } from "./coin-icon.js";

const TOAST_DURATION_MS = 2800;
// Long enough to read the message and decide to tap its button.
const ACTION_TOAST_DURATION_MS = 7000;
// Older messages make room so pop-ups never cover the whole screen.
const MAX_TOASTS = 3;
const CONFETTI_DURATION_MS = 1800;
// The app's two colors (Teal Green and Lemon Chiffon) and shades between them.
const CONFETTI_COLORS = ["#3d8d7a", "#fffacd", "#8fcbb9", "#2a6b5c", "#e9e2b2"];

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let toastStack;

/**
 * Where full-screen effects go: inside an open dialog (dialogs sit above the
 * rest of the page, so effects added to the page would play behind them), or
 * the page itself.
 */
export function effectsLayer() {
  return document.querySelector("dialog[open]") ?? document.body;
}

/**
 * Shows a short message at the top of the screen, clear of the deck buttons.
 * Taps go through it to whatever is underneath (see styles.css). Variants: "xp", "quest", "trophy", "level".
 * `action` adds a button, like { label: "Undo", run }, which can be tapped.
 */
export function showToast(text, variant = "xp", action = null) {
  if (!toastStack) {
    toastStack = document.createElement("div");
    toastStack.className = "toast-stack";
    toastStack.setAttribute("role", "status");
    toastStack.setAttribute("aria-live", "polite");
    document.body.append(toastStack);
  }
  const toast = document.createElement("div");
  toast.className = `toast toast-${variant}`;
  setTextWithCoins(toast, text);
  if (action) {
    const button = document.createElement("button");
    button.className = "toast-action";
    button.type = "button";
    button.textContent = action.label;
    button.addEventListener("click", () => {
      toast.remove();
      action.run();
    });
    toast.append(button);
  }
  toastStack.append(toast);
  while (toastStack.children.length > MAX_TOASTS) toastStack.firstElementChild.remove();

  setTimeout(() => {
    toast.classList.add("leaving");
    toast.addEventListener("animationend", () => toast.remove(), { once: true });
  }, action ? ACTION_TOAST_DURATION_MS : TOAST_DURATION_MS);
}

/** Bursts confetti from the middle of the screen. Skipped when the device asks for less motion. */
export function burstConfetti(pieceCount = 120) {
  if (reducedMotion.matches) return;
  const canvas = document.createElement("canvas");
  canvas.className = "confetti";
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  effectsLayer().append(canvas);
  const context = canvas.getContext("2d");

  const pieces = Array.from({ length: pieceCount }, () => {
    const angle = Math.random() * Math.PI * 2;
    const speed = 6 + Math.random() * 10;
    return {
      x: canvas.width / 2,
      y: canvas.height / 2.5,
      velocityX: Math.cos(angle) * speed,
      velocityY: Math.sin(angle) * speed - 6,
      size: 6 + Math.random() * 6,
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.4,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
    };
  });

  const start = performance.now();
  function frame(time) {
    const elapsed = time - start;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.globalAlpha = Math.max(0, 1 - elapsed / CONFETTI_DURATION_MS);
    for (const piece of pieces) {
      piece.velocityY += 0.35;
      piece.velocityX *= 0.99;
      piece.x += piece.velocityX;
      piece.y += piece.velocityY;
      piece.rotation += piece.spin;
      context.save();
      context.translate(piece.x, piece.y);
      context.rotate(piece.rotation);
      context.fillStyle = piece.color;
      context.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
      context.restore();
    }
    if (elapsed < CONFETTI_DURATION_MS) {
      requestAnimationFrame(frame);
    } else {
      canvas.remove();
    }
  }
  requestAnimationFrame(frame);
}

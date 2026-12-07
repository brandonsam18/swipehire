// "My recap" full screen: one big number per card, then the whole season as a
// picture to save or share. Swipe, tap, or use the arrow keys to move.
import { burstConfetti } from "./celebrate.js";
import { saveFile } from "./download.js";
import { drawRecapPicture } from "./recap-picture.js";

const PICTURE_FILE_NAME = "swipehire-recap.png";
const SWIPE_DISTANCE = 40;
const TAP_DISTANCE = 10;
const SHORT_VALUE_LENGTH = 5;

const dialog = document.getElementById("recap-dialog");
const steps = document.getElementById("recap-steps");
const stage = document.getElementById("recap-stage");
const status = document.getElementById("recap-status");
const backButton = document.getElementById("recap-back");
const nextButton = document.getElementById("recap-next");
const saveButton = document.getElementById("recap-save");
const shareButton = document.getElementById("recap-share");

let recap = null;
let cardIndex = 0;
let celebrated = false;
// The finished picture: { file, url }, or null while it's being made or if it failed.
let picture = null;
let pictureFailed = false;
let pressStart = null;

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function isPictureCard() {
  return cardIndex === recap.cards.length;
}

function createNumberCard({ emoji, intro, value, label }) {
  const card = createElement("div", "recap-card");
  const icon = createElement("span", "recap-emoji", emoji);
  icon.setAttribute("aria-hidden", "true");
  // A bare number has room to be huge.
  const valueClass = value.length <= SHORT_VALUE_LENGTH ? "recap-value recap-value-short" : "recap-value";
  card.append(icon, createElement("p", "recap-intro", intro), createElement("p", valueClass, value), createElement("p", "recap-label", label));
  return card;
}

function createPictureCard() {
  if (!picture) return createElement("p", "recap-intro", pictureFailed ? "The picture couldn't be made. Close this and try again." : "Making your picture…");
  const image = createElement("img", "recap-picture");
  image.src = picture.url;
  image.draggable = false;
  image.alt = `Your season, ${recap.range}: ${recap.cards.map(({ value, label }) => `${value} ${label}`).join("; ")}`;
  return image;
}

function showCard() {
  const onPicture = isPictureCard();
  [...steps.children].forEach((step, index) => step.classList.toggle("done", index <= cardIndex));
  stage.replaceChildren(onPicture ? createPictureCard() : createNumberCard(recap.cards[cardIndex]));
  status.textContent = "";
  backButton.disabled = cardIndex === 0;
  nextButton.hidden = onPicture;
  saveButton.hidden = !onPicture || !picture;
  shareButton.hidden = !onPicture || !picture || !navigator.canShare?.({ files: [picture.file] });
  if (onPicture && picture && !celebrated) {
    celebrated = true;
    burstConfetti();
  }
}

function move(change) {
  const next = Math.max(0, Math.min(recap.cards.length, cardIndex + change));
  if (next === cardIndex) return;
  cardIndex = next;
  showCard();
  // The button that was pressed may have just gone away.
  if (isPictureCard()) (saveButton.hidden ? backButton : saveButton).focus();
  else if (backButton.disabled || document.activeElement === document.body) nextButton.focus();
}

function forgetPicture() {
  if (picture) URL.revokeObjectURL(picture.url);
  picture = null;
  pictureFailed = false;
}

// Made as soon as the recap opens: phones only allow sharing right after a tap,
// so the picture has to be ready by then.
async function preparePicture() {
  const forRecap = recap;
  let blob = null;
  try {
    blob = await drawRecapPicture(forRecap);
  } catch (error) {
    console.error("Recap picture failed", error);
  }
  if (recap !== forRecap) return;
  if (blob) {
    const file = new File([blob], PICTURE_FILE_NAME, { type: "image/png" });
    picture = { file, url: URL.createObjectURL(file) };
  } else {
    pictureFailed = true;
  }
  if (isPictureCard()) showCard();
}

async function sharePicture() {
  try {
    await navigator.share({ files: [picture.file] });
  } catch (error) {
    // AbortError means the player closed the share menu.
    if (error.name !== "AbortError") status.textContent = "Sharing didn't work. Save the picture instead.";
  }
}

/** Plays a recap from buildRecap(). */
export function openRecap(newRecap) {
  forgetPicture();
  recap = newRecap;
  cardIndex = 0;
  celebrated = false;
  steps.replaceChildren(...[...recap.cards, "picture"].map(() => createElement("span", "recap-step")));
  showCard();
  dialog.showModal();
  nextButton.focus();
  preparePicture();
}

/** Wires up the recap's buttons, swipes, taps, and arrow keys. */
export function setUpRecap() {
  document.getElementById("recap-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    // This arrives a moment after closing, when the recap may already be open again.
    if (dialog.open) return;
    recap = null;
    forgetPicture();
  });
  backButton.addEventListener("click", () => move(-1));
  nextButton.addEventListener("click", () => move(1));
  saveButton.addEventListener("click", () => {
    saveFile(picture.file, "image/png", PICTURE_FILE_NAME);
    status.textContent = "Picture saved. Look in your downloads.";
  });
  shareButton.addEventListener("click", sharePicture);

  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight") move(1);
    if (event.key === "ArrowLeft") move(-1);
  });

  stage.addEventListener("pointerdown", (event) => {
    pressStart = event.isPrimary && event.button === 0 ? { x: event.clientX, y: event.clientY } : null;
    if (pressStart) stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener("pointercancel", () => {
    pressStart = null;
  });
  stage.addEventListener("pointerup", (event) => {
    if (!pressStart) return;
    const movedX = event.clientX - pressStart.x;
    const movedY = event.clientY - pressStart.y;
    pressStart = null;
    if (Math.abs(movedX) >= SWIPE_DISTANCE && Math.abs(movedX) > Math.abs(movedY)) move(movedX < 0 ? 1 : -1);
    // Tapping the picture does nothing, so a long press can save it on phones.
    else if (Math.hypot(movedX, movedY) < TAP_DISTANCE && !isPictureCard()) move(event.clientX < window.innerWidth / 3 ? -1 : 1);
  });
}

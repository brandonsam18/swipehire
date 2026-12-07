// Draws the recap as one picture (a 4:5 PNG) in the player's theme, entirely in
// the browser.

export const PICTURE_WIDTH = 1080;
export const PICTURE_HEIGHT = 1350;
const MARGIN = 80;
const TILE_GAP = 28;
const TILE_HEIGHT = 182;
const LOGO_SIZE = 88;
const SITE_ADDRESS = "swipehire-app.web.app";
const HEADING_FONT = '"Space Grotesk", "Inter", sans-serif';
const TEXT_FONT = '"Inter", sans-serif';

// The logo's file has no size of its own, and some browsers won't draw it without one.
async function loadLogo() {
  try {
    const response = await fetch("logo.svg");
    if (!response.ok) return null;
    const svg = (await response.text()).replace("<svg ", `<svg width="${LOGO_SIZE}" height="${LOGO_SIZE}" `);
    const image = new Image();
    image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    await image.decode();
    return image;
  } catch {
    // Offline: the picture still has the SwipeHire name.
    return null;
  }
}

async function loadFonts() {
  try {
    await Promise.all([document.fonts.load('700 48px "Space Grotesk"'), document.fonts.load('600 32px "Inter"')]);
  } catch {
    // The device's own font is used instead.
  }
}

// Draws one line, in smaller type if it would be wider than `maxWidth`.
function drawLine(context, text, { x, y, size, font, weight, maxWidth }) {
  let fittedSize = size;
  context.font = `${weight} ${fittedSize}px ${font}`;
  while (context.measureText(text).width > maxWidth && fittedSize > 20) {
    fittedSize -= 2;
    context.font = `${weight} ${fittedSize}px ${font}`;
  }
  context.fillText(text, x, y);
}

function drawBackground(context, themeStyles) {
  const colors = themeStyles.getPropertyValue("--game-gradient").match(/#[0-9a-f]{6}/gi) ?? ["#2a6b5c", "#3d8d7a"];
  const gradient = context.createLinearGradient(0, 0, PICTURE_WIDTH, PICTURE_HEIGHT);
  colors.forEach((color, index) => gradient.addColorStop(index / Math.max(1, colors.length - 1), color));
  context.fillStyle = gradient;
  context.fillRect(0, 0, PICTURE_WIDTH, PICTURE_HEIGHT);
  // Darkened like the full-screen cards, so light text is readable on every theme.
  context.fillStyle = "rgba(0, 0, 0, 0.4)";
  context.fillRect(0, 0, PICTURE_WIDTH, PICTURE_HEIGHT);
}

function drawTile(context, card, { x, y, width, textColor }) {
  context.fillStyle = "rgba(255, 255, 255, 0.1)";
  context.beginPath();
  context.roundRect(x, y, width, TILE_HEIGHT, 32);
  context.fill();
  context.fillStyle = textColor;
  const maxWidth = width - 72;
  drawLine(context, `${card.emoji} ${card.value}`, { x: x + 36, y: y + 86, size: 54, font: HEADING_FONT, weight: 700, maxWidth });
  drawLine(context, card.label, { x: x + 36, y: y + 140, size: 30, font: TEXT_FONT, weight: 600, maxWidth });
}

/** The whole recap as a PNG. */
export async function drawRecapPicture({ range, cards }) {
  const [logo] = await Promise.all([loadLogo(), loadFonts()]);
  const canvas = document.createElement("canvas");
  canvas.width = PICTURE_WIDTH;
  canvas.height = PICTURE_HEIGHT;
  const context = canvas.getContext("2d");
  const themeStyles = getComputedStyle(document.documentElement);
  const textColor = themeStyles.getPropertyValue("--brand-light").trim();
  const fullWidth = PICTURE_WIDTH - MARGIN * 2;

  drawBackground(context, themeStyles);
  if (logo) context.drawImage(logo, MARGIN, MARGIN, LOGO_SIZE, LOGO_SIZE);
  context.fillStyle = textColor;
  const nameX = logo ? MARGIN + LOGO_SIZE + 24 : MARGIN;
  drawLine(context, "SwipeHire", { x: nameX, y: MARGIN + 60, size: 48, font: HEADING_FONT, weight: 700, maxWidth: 500 });

  const [applied, ...others] = cards;
  drawLine(context, "My internship season", { x: MARGIN, y: 250, size: 52, font: HEADING_FONT, weight: 700, maxWidth: fullWidth });
  drawLine(context, range, { x: MARGIN, y: 300, size: 32, font: TEXT_FONT, weight: 600, maxWidth: fullWidth });
  drawLine(context, applied.value, { x: MARGIN, y: 516, size: 210, font: HEADING_FONT, weight: 700, maxWidth: fullWidth });
  drawLine(context, `${applied.label} applied to`, { x: MARGIN, y: 584, size: 44, font: TEXT_FONT, weight: 600, maxWidth: fullWidth });

  // Two tiles to a row. An odd one out gets a row to itself, and so does the
  // field, whose name is too long for half a row.
  const tiles = [...others.filter((card) => card.id !== "field"), ...others.filter((card) => card.id === "field")];
  const pairedCount = tiles.filter((card) => card.id !== "field").length;
  const halfWidth = (fullWidth - TILE_GAP) / 2;
  tiles.forEach((card, index) => {
    const isField = card.id === "field";
    const isAlone = isField || (index === pairedCount - 1 && index % 2 === 0);
    const row = isField ? Math.ceil(pairedCount / 2) : Math.floor(index / 2);
    drawTile(context, card, {
      x: MARGIN + (isAlone ? 0 : index % 2) * (halfWidth + TILE_GAP),
      y: 636 + row * (TILE_HEIGHT + TILE_GAP),
      width: isAlone ? fullWidth : halfWidth,
      textColor,
    });
  });

  context.fillStyle = textColor;
  drawLine(context, SITE_ADDRESS, { x: MARGIN, y: PICTURE_HEIGHT - 48, size: 30, font: TEXT_FONT, weight: 600, maxWidth: fullWidth });

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The picture could not be made."))), "image/png");
  });
}

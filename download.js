// Saves text made in the browser (a calendar event, a spreadsheet) as a file
// the player downloads. Nothing is sent anywhere.

/** Downloads `content` as a file named `fileName` of the given type. */
export function saveFile(content, type, fileName) {
  const file = new Blob([content], { type });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  // Some browsers read the file after the click returns, so it's released a moment later.
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

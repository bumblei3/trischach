import { test, expect } from "./base";

// Tastatur-Bedienung des Bretts: genau ein Tab-Stopp (Roving Tabindex),
// Pfeiltasten wandern über das Hexgitter, Enter wählt die fokussierte Zelle,
// und das aria-label der Zelle nennt die Figur für Screenreader.
test("board keyboard: arrows move focus, Enter selects, label names the piece", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForSelector("#board-svg .hex-cell");

  // Genau ein Tab-Stopp auf dem ganzen Brett.
  await expect(page.locator('.hex-cell[tabindex="0"]')).toHaveCount(1);

  const origin = page.locator('.hex-cell[data-q="0"][data-r="0"]');
  await origin.focus();
  await expect(origin).toBeFocused();

  await page.keyboard.press("ArrowRight");
  await expect(page.locator('.hex-cell[data-q="1"][data-r="0"]')).toBeFocused();

  await page.keyboard.press("ArrowDown");
  await expect(page.locator('.hex-cell[data-q="0"][data-r="1"]')).toBeFocused();
  // Der Tab-Stopp ist mitgewandert.
  await expect(page.locator('.hex-cell[tabindex="0"]')).toHaveCount(1);

  // Screenreader-Info: die Startzelle des Feuer-Königs nennt Figur + Fraktion.
  const kingCell = page.locator('.hex-cell[data-q="-3"][data-r="7"]');
  await expect(kingCell).toHaveAttribute("aria-label", "Hex -3,7, Feuer König");

  // Enter auf der eigenen Figur selektiert sie (wie ein Klick).
  await kingCell.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.locator('.hex-cell[data-q="-3"][data-r="7"] .hex-polygon.selected'),
  ).toHaveCount(1);
});

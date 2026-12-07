import { test, expect } from "./base";

// Fokus-Falle der Dialoge: Öffnen setzt den Fokus in den Dialog (aktiver
// Settings-Tab), Tab bleibt im Dialog, Escape schließt und gibt den Fokus
// an den auslösenden Button zurück.
test("settings dialog traps focus and restores it on Escape", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForSelector("#board-svg .hex-cell");

  const settingsBtn = page.locator("#settings-btn");
  await settingsBtn.click();

  const overlay = page.locator("#settings-overlay.visible");
  await expect(overlay).toHaveCount(1);
  // Erstziel ist der aktive Tab „Allgemein“.
  await expect(
    page.locator("#settings-overlay .settings-tab.active"),
  ).toBeFocused();

  // 30× Tab: der Fokus darf das Overlay nie verlassen.
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press("Tab");
    const inside = await page.evaluate(() => {
      const dialog = document.getElementById("settings-overlay");
      return dialog?.contains(document.activeElement) ?? false;
    });
    expect(
      inside,
      `focus escaped the settings dialog after ${i + 1} Tabs`,
    ).toBe(true);
  }

  await page.keyboard.press("Escape");
  await expect(page.locator("#settings-overlay.visible")).toHaveCount(0);
  // Rückgabe an den auslösenden Button.
  await expect(settingsBtn).toBeFocused();
});

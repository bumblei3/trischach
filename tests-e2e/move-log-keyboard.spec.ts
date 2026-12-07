import { test, expect } from "./base";

// Zuglisten-Einträge sind echte Buttons: per Tastatur fokussierbar und per
// Enter auslösbar (vorher <div> mit nur-Klick-Handler — maus-only).
test("move log entries are keyboard-focusable buttons that jump on Enter", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForSelector("#board-svg .piece", { timeout: 15000 });

  // Einen Zug über die UI spielen (wie in move-log-jump.spec.ts).
  const feuerPieces = page.locator("#board-svg .piece-fire");
  const count = await feuerPieces.count();
  expect(count).toBeGreaterThan(0);
  let moved = false;
  for (let i = 0; i < count && !moved; i++) {
    const piece = feuerPieces.nth(i);
    await piece.click({ force: true });
    await page.waitForTimeout(300);
    const highlights = page.locator("#board-svg .highlight-move");
    if ((await highlights.count()) > 0) {
      await highlights.first().click({ force: true });
      moved = true;
      break;
    }
    await piece.click({ force: true });
    await page.waitForTimeout(100);
  }
  expect(moved).toBe(true);
  await page.waitForTimeout(500);

  const entries = page.locator("#move-log .move-entry");
  await expect(entries).toHaveCount(1);

  // Semantik: Button mit deutschem aria-label statt stillem div.
  const first = entries.first();
  expect(await first.evaluate((el) => el.tagName)).toBe("BUTTON");
  await expect(first).toHaveAttribute("aria-label", /springen/);

  // Tastatur: fokussieren + Enter öffnet die Replay-Steuerung (wie Klick).
  await first.focus();
  await expect(first).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#replay-controls")).toBeVisible();
  await expect(page.locator("#replay-move-info")).toContainText(
    /Zug \d+ \/ \d+/,
  );
});

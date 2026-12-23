import { expect, test } from "./base";

test("duel: the weaker side captures equal or higher value without a warning", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
  // Only Fire (weaker) and Water are left; the rook faces a queen.
  await page.evaluate(() => {
    const g = window.game!;
    g.graceLeft = 0;
    const stay: Record<string, [number, number]> = {
      "fire king": [-5, 6],
      "fire rook": [0, 5],
      "water king": [2, 4],
      "water queen": [0, 3],
    };
    for (const p of g.pieces) {
      const at = stay[`${p.faction} ${p.type}`];
      delete stay[`${p.faction} ${p.type}`];
      p.alive = !!at;
      const hex = at && g.boardCells!.get(at.join())!.hex;
      if (hex) p.pos = hex;
    }
    g.eliminatedFactions.add("nature");
    g._rebuildOccupiedMap();
    window.dispatchEvent(new Event("resize"));
  });
  let warned = false;
  page.on("dialog", (d) => {
    warned = true;
    void d.dismiss();
  });
  const cell = (q: number, r: number) =>
    page.locator(`[data-q="${q}"][data-r="${r}"] .hex-polygon`);
  await cell(0, 5).click({ force: true });
  await expect(cell(0, 3)).toHaveClass(/highlight-attack-advantage/);
  await cell(0, 3).click({ force: true });
  await expect(page.locator(".combat-result")).toContainText("besiegt");
  await page.keyboard.press("Escape");
  await expect(page.locator("#captures-fire .captured-piece")).toHaveCount(1);
  await expect(page.locator("#status")).toContainText("Duell: Feuer");
  expect(warned).toBe(false);
});

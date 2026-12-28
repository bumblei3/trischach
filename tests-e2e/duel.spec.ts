import type { Page } from "@playwright/test";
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

/** A click on a cell no piece here can reach drops the selection. */
const putDown = (page: Page) =>
  page.evaluate(() => {
    const g = window.game!;
    const cell = [...g.boardCells!.values()].find(
      ({ hex }) =>
        !g.getPieceAt(hex) &&
        ![...g.validMoves, ...g.validAttacks].some((h) => h.equals(hex)),
    )!;
    document
      .querySelector(
        `.hex-cell[data-q="${cell.hex.q}"][data-r="${cell.hex.r}"]`,
      )!
      .dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  });

/** Only the given pieces, Nature is out, `turn` moves next. */
async function setUpDuel(
  page: Page,
  turn: "fire" | "water",
  stay: Record<string, [number, number]>,
) {
  await page.goto("/");
  await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
  await page.evaluate(() =>
    document.getElementById("opt-play-as-empty")!.click(),
  );
  await page.evaluate(
    ({ turn, stay }) => {
      const g = window.game!;
      g.graceLeft = 0;
      g.currentFactionIdx = ["fire", "water", "nature"].indexOf(turn);
      g.currentFaction = turn;
      for (const p of g.pieces) {
        const at = stay[`${p.faction} ${p.type}`];
        delete stay[`${p.faction} ${p.type}`];
        p.alive = !!at;
        const hex = at && g.boardCells!.get(at.join())!.hex;
        if (hex) p.pos = hex;
      }
      g.eliminatedFactions.add("nature");
      g._rebuildOccupiedMap();
    },
    { turn, stay },
  );
  // Picking up the king and putting it down updates the display.
  const [q, r] = stay[`${turn} king`]!;
  await group(page, q, r).locator(".hex-polygon").click({ force: true });
  await putDown(page);
}

const group = (page: Page, q: number, r: number) =>
  page.locator(`.hex-cell[data-q="${q}"][data-r="${r}"]`);

test("duel: pieces the weaker side can capture carry a mark", async ({
  page,
}) => {
  await setUpDuel(page, "water", {
    "fire king": [-5, 6],
    "fire rook": [0, 5],
    "water king": [2, 4],
    "water queen": [0, 3],
  });
  await expect(page.locator(".hex-badge-threat")).toHaveCount(1);
  await expect(group(page, 0, 3)).toHaveAttribute(
    "aria-label",
    /kann geschlagen werden/,
  );
  await expect(page.locator("#status")).toContainText("mit !");
  // The queen takes the rook: nothing is left to fear.
  await group(page, 0, 3).locator(".hex-polygon").click({ force: true });
  await group(page, 0, 5).locator(".hex-polygon").click({ force: true });
  await expect(page.locator(".hex-badge-threat")).toHaveCount(0);
});

test("a target where the attacker falls carries a cross", async ({ page }) => {
  await setUpDuel(page, "fire", {
    "fire king": [-5, 6],
    "fire rook": [0, 5],
    "water king": [2, 4],
    "water pawn": [0, 3],
  });
  await expect(page.locator(".hex-badge")).toHaveCount(0);
  await group(page, 0, 5).locator(".hex-polygon").click({ force: true });
  await expect(page.locator(".hex-badge-loses")).toHaveCount(1);
  await expect(group(page, 0, 3)).toHaveAttribute(
    "aria-label",
    /hier verlierst du/,
  );
  await putDown(page);
  await expect(page.locator(".hex-badge")).toHaveCount(0);
});

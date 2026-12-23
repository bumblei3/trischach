import type { Page } from "@playwright/test";
import { expect, test } from "./base";

const cell = (page: Page, q: number, r: number) =>
  page.locator(`[data-q="${q}"][data-r="${r}"] .hex-polygon`);

const state = (page: Page) =>
  page.evaluate(() => ({
    turn: window.game.currentFaction as string,
    moves: window.game.moveHistory.length,
    alive: window.game.pieces.filter((p) => p.alive).length,
    shown: document.querySelectorAll("#board-svg .piece").length,
  }));

async function start(page: Page, faction: string): Promise<void> {
  await page.goto("/");
  await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
  await page.locator(`#opt-play-as-${faction}`).click();
}

for (const faction of ["fire", "water", "nature"]) {
  test(`the board turns so that ${faction} is at the bottom`, async ({
    page,
  }) => {
    await start(page, faction);
    const lowest = () =>
      page.evaluate(() => {
        const kings = window.game.pieces.filter((p) => p.type === "king");
        const y = (p: (typeof kings)[number]) =>
          document
            .querySelector(`[data-q="${p.pos.q}"][data-r="${p.pos.r}"]`)!
            .getBoundingClientRect().y;
        return kings.sort((a, b) => y(b) - y(a))[0]!.faction as string;
      });
    await expect.poll(lowest).toBe(faction);
  });
}

test("a faction chosen in an older version turns the board once", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem(
      "trischach-settings",
      JSON.stringify({ humanFaction: "nature", boardRotation: 0 }),
    ),
  );
  await page.reload();
  const board = page.locator("#board-svg");
  await expect(board).toHaveAttribute("style", /rotate\(240deg\)/);
  // Turning it back by hand lasts.
  await page.locator("#rotate-btn").click();
  await expect(board).toHaveAttribute("style", /rotate\(360deg\)/);
  await page.reload();
  await expect(board).toHaveAttribute("style", /rotate\(0deg\)/);
});

test("undo goes back to the human's own last move", async ({ page }) => {
  await start(page, "fire");
  await cell(page, -3, 6).click({ force: true });
  await cell(page, -3, 5).click({ force: true });
  await expect.poll(async () => (await state(page)).moves).toBe(3);
  await expect.poll(async () => (await state(page)).turn).toBe("fire");
  // Selecting pieces must not use up the undo.
  await cell(page, -2, 6).click({ force: true });
  await cell(page, -4, 6).click({ force: true });

  await page.locator("#undo-btn").click();
  await page.waitForTimeout(1500);
  const after = await state(page);
  expect(after).toEqual({ turn: "fire", moves: 0, alive: 45, shown: 45 });
  await expect(page.locator("#move-log .move-entry")).toHaveCount(0);
});

test("a mated human is shown the last way out", async ({ page }) => {
  await start(page, "fire");
  await page.evaluate(() => {
    window.game.graceLeft = 0;
    window.game.legacyDuel = true; // else Fire could capture its way out
  });
  await cell(page, -5, 7).click({ force: true });
  await cell(page, -3, 3).click({ force: true });
  const dialog = page.locator("#solo-result-overlay.visible");
  await expect(dialog).toContainText("Bei deinem letzten Zug", {
    timeout: 25000,
  });
  await page.getByRole("button", { name: "Zeig mir den Ausweg" }).click();
  await expect(dialog).toHaveCount(0);
  await expect
    .poll(() => state(page))
    .toEqual({ turn: "fire", moves: 0, alive: 45, shown: 45 });
  await expect(page.locator("#status")).toContainText("bleibst du im Spiel");
  // Start and target of the saving move are marked, and it can be played.
  const marked = page.locator("#board-svg .hex-cell:has(.highlight-log-move)");
  await expect(marked).toHaveCount(2);
  const legal = await marked.evaluateAll((els) => {
    const { game } = window;
    const at = els.map((e) => ({
      q: Number((e as SVGElement).dataset.q),
      r: Number((e as SVGElement).dataset.r),
    }));
    return game.pieces.some(
      (p) =>
        p.alive &&
        p.faction === "fire" &&
        at.some((h) => h.q === p.pos.q && h.r === p.pos.r) &&
        [...game.getLegalMoves(p).moves, ...game.getLegalMoves(p).attacks].some(
          (m) => at.some((h) => h.q === m.q && h.r === m.r),
        ),
    );
  });
  expect(legal).toBe(true);
});

test("taking back the same move again and again is no draw", async ({
  page,
}) => {
  await start(page, "fire");
  await page.locator("#opt-play-as-empty").click();
  for (let i = 0; i < 4; i++) {
    await cell(page, -3, 6).click({ force: true });
    await cell(page, -3, 5).click({ force: true });
    await expect.poll(async () => (await state(page)).turn).toBe("water");
    expect(await page.evaluate(() => window.game.state)).toBe("select_piece");
    await page.locator("#undo-btn").click();
    await expect.poll(async () => (await state(page)).turn).toBe("fire");
  }
});

test("a mated human can take the move back", async ({ page }) => {
  await start(page, "fire");
  // Without the grace period Water mates after this move.
  await page.evaluate(() => {
    window.game.graceLeft = 0;
    window.game.legacyDuel = true; // else Fire could capture its way out
  });
  await cell(page, -5, 7).click({ force: true });
  await cell(page, -3, 3).click({ force: true });
  const dialog = page.locator("#solo-result-overlay.visible");
  await expect(dialog).toContainText("Du bist raus", { timeout: 20000 });
  await page.locator("#solo-result-undo").click();
  await expect(dialog).toHaveCount(0);
  await expect
    .poll(() => state(page))
    .toEqual({ turn: "fire", moves: 0, alive: 45, shown: 45 });
});

test("an easy start spares the human and is remembered", async ({ page }) => {
  await start(page, "fire");
  const easy = page.locator("#easy-start-btn");
  await easy.click();
  await expect(easy).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() => {
    window.game.graceLeft = 0;
  });
  // The same move as above, which is mate without the easy start.
  await cell(page, -5, 7).click({ force: true });
  await cell(page, -3, 3).click({ force: true });
  await expect
    .poll(() => state(page), { timeout: 20000 })
    .toMatchObject({ turn: "fire", moves: 2 });
  expect(
    await page.evaluate(() => window.game.eliminatedFactions.has("fire")),
  ).toBe(false);
  await page.reload();
  await expect(easy).toHaveAttribute("aria-pressed", "true");
});

test("the engines wait until an eliminated human wants to watch", async ({
  page,
}) => {
  await start(page, "fire");
  await page.evaluate(() => {
    const game = window.game;
    for (const p of game.pieces) if (p.faction === "fire") p.alive = false;
    game._rebuildOccupiedMap();
    game.eliminatedFactions.add("fire");
    game._nextTurn();
    document.getElementById("rps-toggle")!.dispatchEvent(new Event("change"));
  });
  const dialog = page.locator("#solo-result-overlay.visible");
  await expect(dialog).toContainText("Die anderen beiden spielen weiter");
  await page.waitForTimeout(1200);
  expect((await state(page)).moves).toBe(0);
  await page.locator("#solo-result-close").click();
  await expect
    .poll(async () => (await state(page)).moves, { timeout: 15000 })
    .toBeGreaterThan(1);
  await expect(dialog).toHaveCount(0);
});

test("the winner is told and can start a new game", async ({ page }) => {
  await start(page, "fire");
  await page.evaluate(() => {
    for (const f of ["water", "nature"] as const) {
      window.game.eliminatedFactions.add(f);
    }
    window.game.state = "game_over";
    document.getElementById("rps-toggle")!.dispatchEvent(new Event("change"));
  });
  const dialog = page.locator("#solo-result-overlay.visible");
  await expect(dialog).toContainText("Du hast gewonnen!");
  await expect(page.locator("#solo-result-undo")).toHaveCount(0);
  await page.locator("#solo-result-new").click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator("#status")).toContainText("Wähle eine Figur");
});

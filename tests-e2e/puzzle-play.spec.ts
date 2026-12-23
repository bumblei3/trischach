import type { Page } from "@playwright/test";
import { test, expect } from "./base";
import fs from "fs";
import path from "path";

// Mate-puzzle board regression coverage. Three prod bugs hid behind
// "overlay opens" tests: (1) main.ts had a duplicate simple FEN parser
// that could not read the shipped rich FENs (explicit piece ids), so
// every shipped puzzle board rendered EMPTY; (2) correct puzzle moves
// never moved a piece on the board (makePuzzleMove only advances the
// in-memory state); (3) puzzle progress was saved but never restored
// after a reload, so "Fortsetzen" vanished. These specs drive the real
// flows against the shipped puzzles.json data.

interface ShippedMove {
  pieceId: string;
  faction: string;
  from: { q: number; r: number };
  to: { q: number; r: number };
  isCapture: boolean;
}

interface ShippedPuzzle {
  id: string;
  fen: string;
  solution: ShippedMove[];
  mateIn: number;
  difficulty: string;
  faction: string;
  createdAt: number;
  initialMoves: unknown[];
  alternatives?: { pieceId: string; to: { q: number; r: number } }[];
}

const puzzles = (
  JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "puzzles.json"), "utf-8"),
  ) as { puzzles: ShippedPuzzle[] }
).puzzles;

test.describe("Mate puzzle board", () => {
  test.beforeEach(async ({ page }) => {
    // Serve the shipped pool locally (dev server does not expose the
    // repo-root puzzles.json; production copies it to dist/).
    await page.route("**/puzzles.json", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ puzzles }),
      }),
    );
  });

  test("a generated puzzle renders its pieces (rich FEN with piece ids)", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForSelector("#board-svg .piece", { timeout: 15000 });

    await page.click("#puzzle-btn");
    await expect(page.locator("#puzzle-overlay")).toBeVisible();
    await page.click("#puzzle-generate-btn");

    const first = page.locator("#puzzle-overlay .puzzle-move[data-index='0']");
    await expect(first).toBeVisible({ timeout: 15000 });
    await first.click();

    await expect(page.locator("#puzzle-board-svg .piece").first()).toBeVisible({
      timeout: 15000,
    });
    const count = await page.locator("#puzzle-board-svg .piece").count();
    expect(count).toBeGreaterThan(5);
  });

  const boardCell = (page: Page, h: { q: number; r: number }) =>
    page.locator(
      `#puzzle-board-svg .hex-cell[data-q="${h.q}"][data-r="${h.r}"]`,
    );

  /** Opens a puzzle as saved progress and continues it. */
  async function resume(page: Page, puzzle: ShippedPuzzle, index = 0) {
    await page.addInitScript(
      (json: string) => localStorage.setItem("trischach-puzzle-progress", json),
      JSON.stringify({
        currentPuzzleId: puzzle.id,
        puzzle,
        currentMoveIndex: index,
        userMoves: puzzle.solution.slice(0, index),
        startTime: Date.now(),
        isComplete: false,
        isFailed: false,
        hintUsed: false,
      }),
    );
    await page.goto("/");
    await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
    await page.click("#puzzle-btn");
    await page.click("#puzzle-continue-btn");
    await expect(page.locator("#puzzle-board-svg .piece").first()).toBeVisible({
      timeout: 15000,
    });
  }

  const mateInTwo = puzzles.find((p) => p.mateIn === 2 && p.alternatives)!;
  const status = (page: Page) => page.locator("#puzzle-status");

  test("mate in two: the opponent replies on its own", async ({ page }) => {
    const [first, reply, mate] = mateInTwo.solution;
    await resume(page, mateInTwo);
    await expect(status(page)).toHaveText("Setze in 2 Zügen matt.");
    await boardCell(page, first!.from).click();
    await boardCell(page, first!.to).click();
    await expect(status(page)).toHaveText("Setze mit diesem Zug matt.");
    // The reply has been played on the board.
    await expect(
      boardCell(page, reply!.to).locator(".hex-polygon"),
    ).toHaveClass(/highlight-last-move/);
    await boardCell(page, mate!.from).click();
    await boardCell(page, mate!.to).click();
    await expect(page.locator(".puzzle-title")).toContainText("Gelöst");
    await expect(page.locator(".puzzle-result-stats")).toContainText("2/2");
    // Puzzle moves do not belong into the history of the main game.
    await expect(page.locator("#move-log .move-entry")).toHaveCount(0);
  });

  test("another right first move counts as well", async ({ page }) => {
    const other = mateInTwo.alternatives![0]!;
    await resume(page, mateInTwo);
    const id = other.pieceId;
    const from = new RegExp(`${id}:(-?\\d+),(-?\\d+)`).exec(mateInTwo.fen)!;
    await boardCell(page, { q: +from[1]!, r: +from[2]! }).click();
    await boardCell(page, other.to).click();
    await expect(status(page)).toHaveText("Setze mit diesem Zug matt.");
  });

  test("continuing after the own move plays the reply", async ({ page }) => {
    await resume(page, mateInTwo, 1);
    await expect(status(page)).toHaveText("Setze mit diesem Zug matt.");
  });

  test("looking around is free, a wrong move is not, then the solution is shown", async ({
    page,
  }) => {
    const [first] = mateInTwo.solution;
    await resume(page, mateInTwo);
    await expect(page.locator("#puzzle-overlay")).not.toContainText("Lösung");
    // An empty cell without a piece in hand is no answer.
    const occupied = new Set(
      [...mateInTwo.fen.matchAll(/:(-?\d+,-?\d+)/g)].map((m) => m[1]),
    );
    const cells = page.locator("#puzzle-board-svg .hex-cell");
    const keys = await cells.evaluateAll((els) =>
      els.map(
        (e) => `${(e as SVGElement).dataset.q},${(e as SVGElement).dataset.r}`,
      ),
    );
    await cells.nth(keys.findIndex((k) => !occupied.has(k))).click();
    await expect(status(page)).toHaveText("Setze in 2 Zügen matt.");

    // The hint shows first the piece, then the target.
    await page.click("#puzzle-hint-btn");
    await expect(
      boardCell(page, first!.from).locator(".hex-polygon"),
    ).toHaveClass(/selected/);
    await expect(status(page)).toHaveText("Zieh mit dieser Figur");
    await page.click("#puzzle-hint-btn");
    await expect(
      boardCell(page, first!.to).locator(".hex-polygon"),
    ).toHaveClass(/highlight-log-move/);

    // A legal but wrong move: any marked cell that is not a solution.
    const right = [first!.to, ...mateInTwo.alternatives!.map((a) => a.to)].map(
      (h) => `${h.q},${h.r}`,
    );
    const targets = await page
      .locator("#puzzle-board-svg .hex-cell:has(.highlight-move)")
      .evaluateAll((els) =>
        els.map((e) => ({
          q: Number((e as SVGElement).dataset.q),
          r: Number((e as SVGElement).dataset.r),
        })),
      );
    await boardCell(
      page,
      targets.find((h) => !right.includes(`${h.q},${h.r}`))!,
    ).click();
    await expect(page.locator(".puzzle-title")).toContainText("Gescheitert");
    await page.click("#puzzle-solution-btn");
    await expect(status(page)).toContainText("setzt matt", { timeout: 10000 });
  });

  test("the selection offers all three difficulties", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
    await page.click("#puzzle-btn");
    await page.click("#puzzle-generate-btn");
    const list = page.locator("button.puzzle-move");
    await expect(list).toHaveCount(10);
    await expect(list.first()).toContainText("Leicht");
    await expect(list.nth(4)).toContainText("Mittel");
    await expect(list.last()).toContainText("Schwer");
    await list.last().click();
    await expect(page.locator(".puzzle-difficulty.hard")).toBeVisible();
    await expect(page.locator("#puzzle-status")).toHaveText(
      "Setze in 2 Zügen matt.",
    );
  });

  test("daily puzzle can be solved via keyboard and records the streak", async ({
    page,
  }) => {
    // Replicate the deterministic daily selection (puzzle.ts) so the
    // spec plays the exact puzzle the app serves today.
    const today = new Date().toISOString().split("T")[0]!;
    const dow = new Date(`${today}T12:00:00.000Z`).getUTCDay();
    const preferred =
      dow === 0 || dow === 6 ? "easy" : dow === 5 ? "hard" : "medium";
    const tier = puzzles.filter((p) => p.difficulty === preferred);
    const pool = tier.length > 0 ? tier : puzzles;
    let h = 0x811c9dc5;
    for (let i = 0; i < today.length; i++) {
      h ^= today.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    const daily = pool[h % pool.length]!;
    expect(daily.solution.length).toBeGreaterThan(0);

    await page.goto("/");
    await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
    await page.waitForTimeout(800);

    await page.click("#puzzle-btn");
    await expect(page.locator("#puzzle-overlay")).toBeVisible();
    await page.click("#puzzle-daily-btn");
    await expect(page.locator("#puzzle-board-svg .piece").first()).toBeVisible({
      timeout: 15000,
    });

    // Play the whole solution line via keyboard (Enter selects, Enter
    // moves/captures), exactly as a keyboard-only player would.
    for (const move of daily.solution) {
      if (move.faction !== daily.faction) {
        await expect(page.locator("#puzzle-status")).toHaveText(
          "Setze mit diesem Zug matt.",
        );
        continue;
      }
      await page
        .locator(
          `#puzzle-board-svg .hex-cell[data-q="${move.from.q}"][data-r="${move.from.r}"]`,
        )
        .focus();
      await page.keyboard.press("Enter");
      await page.waitForTimeout(200);
      await page
        .locator(
          `#puzzle-board-svg .hex-cell[data-q="${move.to.q}"][data-r="${move.to.r}"]`,
        )
        .focus();
      await page.keyboard.press("Enter");
      await page.waitForTimeout(200);
    }

    await expect(page.locator(".puzzle-title")).toContainText("Gelöst");

    // Back to the menu: the daily counts as solved and the streak moved.
    await page.click("#puzzle-menu-btn");
    await expect(page.locator("#puzzle-daily-difficulty")).toContainText(
      "GELÖST",
    );
    await expect(page.locator("#puzzle-overlay")).toContainText(
      /Tages-Serie:\s*1/,
    );
  });
});

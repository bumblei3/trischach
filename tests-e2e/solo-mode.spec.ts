import { test, expect } from "./base";

test.describe("TriSchach - Solo gegen die KI", () => {
  test("engine moves the other factions, then it is the human turn", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        "trischach-settings",
        JSON.stringify({
          humanFaction: "water",
          aiDepth: 1,
          autoBattle: false,
          soundEnabled: false,
        }),
      );
    });
    await page.goto("/");
    await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
    await expect(page.locator("#opt-play-as-water")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.locator("#panel-water")).toHaveClass(/solo-human/);

    // Feuer zieht zuerst. Die KI spielt diesen Zug, danach ist Wasser am Zug.
    await expect(page.locator("#move-log .move-entry")).toHaveCount(1, {
      timeout: 20000,
    });
    await expect(page.locator("#turn-indicator")).toContainText("Wasser", {
      timeout: 20000,
    });
    await expect(page.locator("#status")).toContainText(
      /Wähle eine Figur|muss dem Schach entkommen/,
    );

    // Der nächste Zug bleibt liegen: Wasser ist der Mensch.
    await page.waitForTimeout(600);
    await expect(page.locator("#move-log .move-entry")).toHaveCount(1);
  });

  test("a click on a faction starts playing against the AI", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
    await page.locator("#opt-play-as-nature").click();
    await expect(page.locator("#opt-play-as-nature")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.locator("#opt-play-as-empty")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    // Solange die KI zieht, fordert der Hinweis nicht zum Wählen auf.
    await expect(page.locator("#status")).toContainText(/KI denkt|Schach/);
    await expect(page.locator("#move-log .move-entry")).not.toHaveCount(0, {
      timeout: 20000,
    });
    await expect(page.locator("#turn-indicator")).toContainText("Natur", {
      timeout: 30000,
    });
  });

  test("the auto-play combat bar leaves the board free", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/");
    await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
    await page.locator("#auto-battle-btn").click();
    await expect(page.locator("#status")).toContainText(/KI denkt|Schach/);
    const bar = page.locator("#combat-overlay.compact.visible .combat-box");
    await expect(bar).toBeVisible({ timeout: 30000 });
    const barBox = (await bar.boundingBox())!;
    const topCell = await page.evaluate(() =>
      Math.min(
        ...[...document.querySelectorAll("#board-svg .hex-cell")].map(
          (el) => el.getBoundingClientRect().top,
        ),
      ),
    );
    expect(barBox.y + barBox.height).toBeLessThanOrEqual(topCell);
  });

  test("hotseat does not move on its own", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
    await expect(page.locator("#opt-play-as-empty")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.waitForTimeout(800);
    await expect(page.locator("#move-log .move-entry")).toHaveCount(0);
    await expect(page.locator("#turn-indicator")).toContainText("Feuer");
  });
});

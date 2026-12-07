import { test, expect } from "./base";

// Positionsanalyse der laufenden Partie: Der "Analysieren"-Button liegt in
// der Spiele-Leiste (#analyze-btn), das Panel (#replay-analysis) außerhalb
// der Replay-Controls — beides funktioniert ohne geladene TSPN-Partie und
// ohne Replay-Controller. Früher lag der einzige Zugang im versteckten
// Replay-Container und der Handler verlangte einen Controller.
test.describe("TriSchach - Positionsanalyse ohne geladene Partie", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#board-svg .piece", { timeout: 15000 });
    await page.waitForTimeout(800);
  });

  test("Analysieren zeigt ein Ergebnis, Replay-Controls bleiben versteckt", async ({
    page,
  }) => {
    await expect(page.locator("#replay-controls")).toBeHidden();
    await expect(page.locator("#analyze-btn")).toBeVisible();

    await page.click("#analyze-btn");

    const panel = page.locator("#replay-analysis");
    await expect(panel).toBeVisible();
    // Ergebnis statt Platzhalter: weder "–" noch der Ladezustand.
    const text = page.locator("#replay-analysis-text");
    await expect(text).not.toHaveText("–", { timeout: 20000 });
    await expect(text).not.toHaveText("Analysiere…", { timeout: 20000 });
    await expect(text).not.toBeEmpty();

    // Die Replay-Steuerung wird dadurch nicht eingeblendet (Playback
    // braucht weiterhin eine geladene Partie).
    await expect(page.locator("#replay-controls")).toBeHidden();
  });

  test("Neues Spiel räumt die angezeigte Analyse wieder weg", async ({
    page,
  }) => {
    await page.click("#analyze-btn");
    await expect(page.locator("#replay-analysis")).toBeVisible();
    await expect(page.locator("#replay-analysis-text")).not.toHaveText("–", {
      timeout: 20000,
    });

    await page.click("#restart-btn");

    await expect(page.locator("#replay-analysis")).toBeHidden();
    await expect(page.locator("#replay-analysis-text")).toHaveText("–");
  });
});

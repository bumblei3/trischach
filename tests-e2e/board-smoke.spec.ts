import { test, expect } from "./base";

// Smoke check: the board must actually render after the app boots.
// Regression guard for the "board disappeared" bug where mid-file import
// statements in main.ts broke the production main.js parse, so init() never
// ran and the SVG stayed empty.
test("board renders after load", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.waitForSelector("#board-svg", { timeout: 10000 });
  // Auf die Figuren pollen statt fixer Wartezeit — unter CI-Last dauert der
  // Dev-Server-Transform der Module länger als jede geratene Pause.
  await expect
    .poll(async () => page.locator("#board-svg [class*='piece']").count(), {
      timeout: 10000,
    })
    .toBeGreaterThan(20);
  expect(errors, `page errors: ${errors.join("; ")}`).toHaveLength(0);
});

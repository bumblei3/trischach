import fs from "fs";
import path from "path";
import { describe, expect, test } from "vitest";
import { DYNAMIC_UI_TEXTS } from "../js/i18n.ts";

// Seit i18n-Stufe 4 stehen die Laufzeit-Texte in js/i18n.ts. Die deutschen
// Formulierungen werden dort geprüft, main.ts muss sie über t() holen.
const DE = Object.values(DYNAMIC_UI_TEXTS)
  .map((entry) => entry.de)
  .join("\n");

describe("Einstellungen", () => {
  test("nennt in der Statistik Automatisch, Tages-Serie und Bestwert", () => {
    // eslint-disable-next-line no-undef
    const source = fs.readFileSync(
      path.resolve(__dirname, "../js/stats-feedback.ts"),
      "utf8",
    );
    const stats = source.slice(
      source.indexOf('t("statsTitle")'),
      source.indexOf("stats-feedback-section"),
    );
    expect(stats).toContain('t("autoGamesLabel")');
    expect(stats).toContain('t("statsDailyStreak")');
    expect(stats).toContain('(${t("statsBest")}');
    expect(DYNAMIC_UI_TEXTS.statsDailyStreak!.de).toBe("🔥 Tages-Serie:");
    expect(DYNAMIC_UI_TEXTS.statsBest!.de).toBe("Bestwert:");
    expect(stats).not.toContain("Auto-Battle");
    expect(DE).not.toContain("Daily-Streak");
    expect(DE).not.toContain("Best:");
  });

  test("Puzzle nennt Tages-Serie, Bestwert, Bestzeit und Mittel", () => {
    // eslint-disable-next-line no-undef
    const puzzleUi = fs.readFileSync(
      path.resolve(__dirname, "../js/puzzle-mode.ts"),
      "utf8",
    );
    expect(DE).toContain("🔥 Tages-Serie:");
    expect(DE).toContain("Bestwert:");
    expect(DE).toContain("🏅 Bestzeit:");
    expect(DYNAMIC_UI_TEXTS.difficultyMedium!.de).toBe("Mittel");
    expect(puzzleUi).toContain('t("puzzleStreak")');
    expect(puzzleUi).toContain('t("puzzleBestTime")');
    expect(DE).not.toContain("🔥 Streak:");
    expect(puzzleUi).not.toContain(">Best: <");
    expect(puzzleUi).not.toContain("(Best ");
    expect(puzzleUi).not.toContain('? "Medium"');
    expect(puzzleUi).toContain("difficultyLabel(p.difficulty)");
    expect(puzzleUi).toContain("difficultyLabel(puzzle.difficulty)");
    expect(puzzleUi).toContain("factionLabel(p.faction)");
    expect(puzzleUi).not.toContain("difficulty.toUpperCase()");
    expect(puzzleUi).toContain("♟ Puzzle</h2>");
    expect(puzzleUi).not.toContain("Puzzle Modus");
    // eslint-disable-next-line no-undef
    const html = fs.readFileSync(
      path.resolve(__dirname, "../index.html"),
      "utf8",
    );
    expect(html).toContain('title="Puzzle (Matt in N)"');
    expect(html).toContain('aria-label="Puzzle (Matt in N)"');
    expect(html).not.toContain("Puzzle Modus");
    expect(html).toContain(
      '<label for="sound-toggle" id="sound-setting-label">Ton</label>',
    );
    expect(html).toContain(
      '<label for="skin-select" id="skin-setting-label">Farben</label>',
    );
    expect(html).not.toContain(">Sound<");
    expect(html).not.toContain("Skin (Farben)");
  });
});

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
  test("nennt Lernen und Eröffnungsbuch und den Browser als Speicher", () => {
    // eslint-disable-next-line no-undef
    const root = path.resolve(__dirname, "..");
    const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
    // Lernen und Eröffnungsbuch liegen in eigenen Modulen neben main.ts.
    const main = ["main", "auto-battle-learning", "opening-book-tab"]
      .map((f) => fs.readFileSync(path.join(root, `js/${f}.ts`), "utf8"))
      .join("\n");
    const settings = html.slice(
      html.indexOf('id="settings-overlay"'),
      html.indexOf('src="js/main.ts"'),
    );
    expect(settings).toContain("Lernen");
    expect(settings).toContain("Eröffnungsbuch");
    expect(settings).toContain("bleiben in");
    expect(settings).toContain("diesem Browser");
    expect(settings).not.toContain("Auto-Battle Learning");
    expect(settings).not.toContain("Opening Book");
    expect(settings).not.toContain("opening-book.learned.json");
    expect(settings).not.toContain("Self-Play");
    expect(DE).toContain("Lernen abgeschlossen");
    expect(DE).toContain("In diesem Browser gespeichert");
    expect(DE).toContain("Lade das Eröffnungsbuch");
    expect(main).toContain('t("learnToastDone"');
    expect(main).toContain('t("learnSaved")');
    expect(main).toContain('t("bookLoading")');
    expect(main).not.toContain("Auto-Battle Learning abgeschlossen");
    expect(main).not.toContain("Auto-Battle Learning fehlgeschlagen");
    expect(main).not.toContain("Auto-Battle Learning fortgesetzt");
    expect(main).not.toContain("Auto-Battle Learning Fortsetzen");
    expect(main).not.toContain("Opening Book Statistiken");
    expect(main).not.toContain("Opening Book Daten");
    expect(main).not.toContain("In localStorage gespeichert");
  });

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
    expect(html).toContain("Zuletzt kompiliert");
    expect(html).toContain("Zuletzt aktualisiert");
    expect(html).not.toContain("Letztes Kompiliert");
    expect(html).not.toContain("Letztes Update");
    expect(html).toContain(
      '<label for="sound-toggle" id="sound-setting-label">Ton</label>',
    );
    expect(html).toContain(
      '<label for="skin-select" id="skin-setting-label">Farben</label>',
    );
    expect(html).not.toContain(">Sound<");
    expect(html).not.toContain("Skin (Farben)");
  });

  test("Lernergebnis bricht mit echten Zeilen um", () => {
    // eslint-disable-next-line no-undef
    const learning = fs.readFileSync(
      path.resolve(__dirname, "../js/auto-battle-learning.ts"),
      "utf8",
    );
    const css = fs.readFileSync(
      path.resolve(__dirname, "../css/style.css"),
      "utf8",
    );
    // Die Zeilen werden mit echtem "\n" verbunden, nicht mit einem
    // escapten Backslash-n, der als Text erscheinen würde.
    expect(DYNAMIC_UI_TEXTS.learnDone!.de).toContain("Spiele gespielt.");
    expect(DYNAMIC_UI_TEXTS.learnResumedDone!.de).toContain(
      "Spiele insgesamt.",
    );
    expect(learning).toContain('.join("\\n")');
    expect(learning).not.toContain('"\\\\n"');
    expect(css).toContain("white-space: pre-wrap");
  });
});

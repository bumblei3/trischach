import fs from "fs";
import path from "path";
import { describe, expect, test } from "vitest";
import { DYNAMIC_UI_TEXTS } from "../js/i18n.ts";

// Seit i18n-Stufe 4 stehen die Laufzeit-Texte in js/i18n.ts. Die deutschen
// Formulierungen werden dort geprüft, main.ts muss sie über t() holen.
const DE = Object.values(DYNAMIC_UI_TEXTS)
  .map((entry) => entry.de)
  .join("\n");

describe("Spiel-Leiste", () => {
  test("uses German labels and does not reset them to English", () => {
    // eslint-disable-next-line no-undef
    const root = path.resolve(__dirname, "..");
    const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
    const main = fs.readFileSync(path.join(root, "js/main.ts"), "utf8");
    expect(html).toContain("↩ Rückgängig");
    expect(html).toContain("🤖 Automatisch");
    expect(html).toContain(">Runde zu dritt</option>");
    expect(html).not.toContain("Undo");
    expect(html).not.toContain("Auto Battle");
    expect(html).not.toContain("Alle Menschen");
    const i18n = fs.readFileSync(path.join(root, "js/i18n.ts"), "utf8");
    expect(i18n).toContain("🤖 Automatisch");
    expect(i18n).toContain("⏹ Automatisch stoppen");
    expect(main).not.toContain("Auto Battle");
  });

  test("Problem melden sits beside Statistik and opens the feedback form", () => {
    // eslint-disable-next-line no-undef
    const root = path.resolve(__dirname, "..");
    const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
    const main = fs.readFileSync(path.join(root, "js/main.ts"), "utf8");
    const bar = html.slice(
      html.indexOf('id="stats-btn"'),
      html.indexOf('id="tutorial-btn"'),
    );
    expect(bar).toContain('id="report-btn"');
    expect(bar).toContain("Problem melden");
    expect(main).toContain('getElementById("report-btn")');
    expect(main).toContain('logFeedbackClick("game-bar")');
    expect(main).toContain('showFeedbackForm("close")');
    expect(DE).toContain("Der Text bleibt in diesem Browser.");
    expect(DE).toContain("Dafür brauchst du ein GitHub-Konto.");
    expect(DE).not.toContain("Kein Account nötig");
    expect(DE).toContain("← Zurück zur Statistik");
    expect(DE).not.toContain("Zurück zum Dashboard");
    const feedback = fs.readFileSync(
      path.join(root, "js/stats-feedback.ts"),
      "utf8",
    );
    expect(feedback).toContain('t("feedbackIntro")');
    expect(feedback).toContain('t("feedbackBackToStats")');
  });

  test("Positionsanalyse ist ohne geladene TSPN-Partie erreichbar", () => {
    // eslint-disable-next-line no-undef
    const root = path.resolve(__dirname, "..");
    const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
    const replay = fs.readFileSync(
      path.join(root, "js/replay-controls.ts"),
      "utf8",
    );
    // Eigener Button in der Spiele-Leiste (vor dem Replay-Container) …
    expect(html).toContain('id="analyze-btn"');
    expect(html.indexOf('id="analyze-btn"')).toBeLessThan(
      html.indexOf('id="replay-controls"'),
    );
    // … und das Analyse-Panel außerhalb der Replay-Controls (hinter dem
    // letzten Control darin), sonst bleibt es ohne geladene Partie unsichtbar.
    expect(html.indexOf('id="replay-analysis"')).toBeGreaterThan(
      html.indexOf('id="replay-speed"'),
    );
    expect(replay).toContain('"analyze-btn"');
    // Kein Controller-Guard mehr vor der Analyse der aktuellen Stellung.
    expect(replay).not.toContain('showHintToast("Zuerst eine Partie laden")');
  });
});

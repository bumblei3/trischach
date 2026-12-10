/**
 * i18n-stage4.test.ts — every runtime text has an English version.
 *
 * Two guards against silent failures, plus spot checks per module:
 * - German and English entries carry the same {placeholders}, otherwise a
 *   value would show up in one language only.
 * - Every literal t("key") in js/ has an entry. t() falls back to the key
 *   itself, so a typo would put "puzzleHnt" on screen without any error.
 */
import { describe, test, expect, afterEach } from "vitest";
import fs from "fs";
import path from "path";
import {
  DYNAMIC_UI_TEXTS,
  setUiLanguage,
  t,
  pieceName,
  factionName,
  difficultyName,
  uiLocale,
} from "../js/i18n.ts";
import { getTutorialSteps } from "../js/tutorial.ts";
import {
  generateFeedbackDraft,
  feedbackIssueTitle,
} from "../js/game-feedback.ts";
import { formatEvalScore, renderAnalysisToHTML } from "../js/analysis.ts";
import { BoardRenderer, FACTION } from "../js/board.ts";
import { Hex } from "../js/hex.ts";
import { Piece, PIECE_TYPE } from "../js/pieces.ts";

// eslint-disable-next-line no-undef
const jsDir = path.resolve(__dirname, "../js");

afterEach(() => {
  setUiLanguage("de");
});

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort();
}

describe("i18n stage 4: dictionary integrity", () => {
  test("every entry has German and English text with the same placeholders", () => {
    for (const [key, entry] of Object.entries(DYNAMIC_UI_TEXTS)) {
      expect(entry.de.trim(), `${key}.de`).not.toBe("");
      expect(entry.en.trim(), `${key}.en`).not.toBe("");
      expect(placeholders(entry.en), key).toEqual(placeholders(entry.de));
    }
  });

  test("every literal t() key used in js/ exists", () => {
    const files = fs
      .readdirSync(jsDir, { recursive: true })
      .map(String)
      .filter((f) => f.endsWith(".ts") && !f.endsWith(".d.ts"));
    const missing: string[] = [];
    for (const file of files) {
      const src = fs.readFileSync(path.join(jsDir, file), "utf8");
      for (const m of src.matchAll(/\bt\(\s*"([^"]+)"/g)) {
        if (!(m[1]! in DYNAMIC_UI_TEXTS)) missing.push(`${file}: ${m[1]}`);
      }
    }
    expect(missing).toEqual([]);
    // Keys built at runtime.
    for (const f of ["fire", "water", "nature"]) {
      expect(DYNAMIC_UI_TEXTS).toHaveProperty(`faction-${f}`);
    }
    for (let r = 1; r <= 5; r++) {
      expect(DYNAMIC_UI_TEXTS).toHaveProperty(`draftRating${r}`);
    }
  });
});

describe("i18n stage 4: name helpers", () => {
  test("pieces, factions, difficulty and locale follow the language", () => {
    expect(pieceName("bishop")).toBe("Läufer");
    expect(factionName("water")).toBe("Wasser");
    expect(difficultyName("medium")).toBe("Mittel");
    expect(uiLocale()).toBe("de-DE");
    setUiLanguage("en");
    expect(pieceName("bishop")).toBe("Bishop");
    expect(pieceName("king")).toBe("King");
    expect(factionName("water")).toBe("Water");
    expect(difficultyName("easy")).toBe("Easy");
    expect(difficultyName("hard")).toBe("Hard");
    expect(uiLocale()).toBe("en-GB");
    // Unknown ids pass through instead of turning into a key.
    expect(pieceName("dragon")).toBe("dragon");
    expect(factionName("void")).toBe("void");
  });
});

describe("i18n stage 4: modules in English", () => {
  test("tutorial steps", () => {
    setUiLanguage("en");
    const steps = getTutorialSteps();
    expect(steps.map((s) => s.title)).toEqual([
      "The board",
      "Rock-paper-scissors",
      "How to win",
    ]);
    expect(steps[1]!.bullets[0]).toBe("🔥 Fire beats 🌿 Nature");
    setUiLanguage("de");
    expect(getTutorialSteps()[0]!.title).toBe("Das Brett");
  });

  test("feedback draft and issue title", () => {
    setUiLanguage("en");
    const draft = generateFeedbackDraft(4, "nice", {
      version: "1.9.1",
      player: "Ann",
      mode: t("feedbackModeThree"),
      auto: false,
      moves: 12,
    });
    expect(draft).toContain("**Rating:** 4 of 5 (good)");
    expect(draft).toContain("## Game");
    expect(draft).toContain("- Player: Ann");
    expect(draft).toContain("- Mode: Three-player game");
    expect(draft).toContain("- Auto-play: no");
    expect(draft).toContain("- Moves: 12");
    expect(draft).not.toMatch(/Bewertung|Spieler|Züge/);
    expect(generateFeedbackDraft(9, "x")).toContain("(unknown)");
    expect(feedbackIssueTitle(2, "")).toBe("Feedback: 2 of 5");
  });

  test("analysis labels", () => {
    setUiLanguage("en");
    expect(formatEvalScore(6000)).toBe("Mate+");
    expect(formatEvalScore(-6000)).toBe("Mate−");
    const html = renderAnalysisToHTML({
      faction: "fire",
      staticScore: 0,
      scoreLabel: "0.0",
      bestMove: null,
      san: null,
      depth: 2,
      gameOver: false,
      pv: [],
      rpsExplanation: null,
    });
    expect(html).toContain(" · no move · Fire");
    expect(html).not.toContain("Feuer");
  });

  test("board cell labels switch language on refreshCellLabels()", () => {
    document.body.innerHTML = '<svg id="board-svg"></svg>';
    const svg = document.getElementById(
      "board-svg",
    ) as unknown as SVGSVGElement;
    const renderer = new BoardRenderer(svg);
    renderer.render();
    const piece = new Piece(PIECE_TYPE.KING, FACTION.FIRE, new Hex(0, 6));
    renderer.renderPiece(piece);
    const cell = () => renderer.hexElements.get(piece.pos.key)!.group;
    expect(cell().getAttribute("aria-label")).toBe("Hex 0,6, Feuer König");

    setUiLanguage("en");
    renderer.refreshCellLabels();
    expect(cell().getAttribute("aria-label")).toBe("Hex 0,6, Fire King");
    const zone = [...renderer.hexElements.values()].find(
      (e) => e.cell.faction === "water" && e.cell.hex.key !== piece.pos.key,
    )!;
    expect(zone.group.getAttribute("aria-label")).toMatch(/\(Water\)$/);
  });
});

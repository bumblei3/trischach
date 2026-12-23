/**
 * i18n.test.ts — UI language (stage 1: static chrome texts).
 *
 * Covers parsing/fallback, guarded persistence, application of the
 * static dictionaries (visible texts, title/aria attributes, html
 * lang, document title) and a completeness guard: every dictionary
 * id must exist in index.html, so entries cannot silently rot.
 */
import { describe, test, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "fs";
import path from "path";
import {
  parseUiLanguage,
  loadUiLanguage,
  saveUiLanguage,
  applyStaticLanguage,
  setUiLanguage,
  getUiLanguage,
  t,
  STATIC_UI_TEXTS,
  STATIC_UI_ATTRS,
  LANGUAGE_STORAGE_KEY,
} from "../js/i18n.ts";

// eslint-disable-next-line no-undef
const htmlPath = path.resolve(__dirname, "../index.html");
const htmlContent = fs.readFileSync(htmlPath, "utf-8");

beforeEach(() => {
  document.body.innerHTML = `
    <button id="restart-btn"></button>
    <button id="rotate-btn"></button>
    <h2 id="settings-title"></h2>
    <span id="status"></span>
    <h2 id="faction-panel-fire-name"></h2>
    <svg id="board-svg"></svg>
  `;
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
});

afterEach(() => {
  vi.unstubAllGlobals();
  setUiLanguage("de");
  applyStaticLanguage("de");
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
});

describe("i18n: parseUiLanguage", () => {
  test("en only for the exact string 'en', German otherwise", () => {
    expect(parseUiLanguage("en")).toBe("en");
    expect(parseUiLanguage("de")).toBe("de");
    expect(parseUiLanguage("fr")).toBe("de");
    expect(parseUiLanguage(null)).toBe("de");
    expect(parseUiLanguage(undefined)).toBe("de");
    expect(parseUiLanguage(42)).toBe("de");
  });
});

describe("i18n: persistence", () => {
  test("save/load round-trip via localStorage", () => {
    expect(loadUiLanguage()).toBe("de");
    saveUiLanguage("en");
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("en");
    expect(loadUiLanguage()).toBe("en");
    saveUiLanguage("de");
    expect(loadUiLanguage()).toBe("de");
  });

  test("blocked storage falls back to German and save is a no-op", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("SecurityError");
      },
      removeItem: () => {},
      clear: () => {},
      key: () => null,
      length: 0,
    });
    expect(loadUiLanguage()).toBe("de");
    expect(() => saveUiLanguage("en")).not.toThrow();
  });
});

describe("i18n: applyStaticLanguage", () => {
  test("applies English texts, attributes, lang and title; German restores", () => {
    applyStaticLanguage("en");
    expect(document.getElementById("restart-btn")!.textContent).toBe("🔄 New");
    expect(document.getElementById("settings-title")!.textContent).toBe(
      "⚙️ Settings",
    );
    expect(document.getElementById("status")!.textContent).toBe(
      "Select a piece",
    );
    expect(
      document.getElementById("faction-panel-fire-name")!.textContent,
    ).toBe("🔥 Fire");
    const rotate = document.getElementById("rotate-btn")!;
    expect(rotate.title).toBe("Rotate board (120°)");
    expect(rotate.getAttribute("aria-label")).toBe("Rotate board (120°)");
    expect(
      document.getElementById("board-svg")!.getAttribute("aria-label"),
    ).toBe("Game board");
    expect(document.documentElement.getAttribute("lang")).toBe("en");
    expect(document.title).toBe(
      "TriSchach – 3-faction chess with rock-paper-scissors",
    );

    applyStaticLanguage("de");
    expect(document.getElementById("restart-btn")!.textContent).toBe("🔄 Neu");
    expect(document.getElementById("settings-title")!.textContent).toBe(
      "⚙️ Einstellungen",
    );
    expect(document.documentElement.getAttribute("lang")).toBe("de");
    expect(document.title).toBe(
      "TriSchach – 3-Fraktionen Schach mit Schere-Stein-Papier",
    );
  });

  test("every dictionary id exists in index.html", () => {
    for (const id of Object.keys(STATIC_UI_TEXTS)) {
      expect(htmlContent, id).toContain(`id="${id}"`);
    }
    for (const id of Object.keys(STATIC_UI_ATTRS)) {
      expect(htmlContent, id).toContain(`id="${id}"`);
    }
    expect(htmlContent).toContain('id="language-select"');
  });
});

describe("i18n: dynamic texts (stage 2)", () => {
  test("t() resolves by current language, with params and key fallback", () => {
    expect(t("autoBattleStart")).toBe("🤖 Automatisch");
    expect(t("autoGamesLabel")).toBe("🤖 Automatisch:");
    expect(t("depth3")).toBe("hoch");
    setUiLanguage("en");
    expect(getUiLanguage()).toBe("en");
    expect(t("autoBattleStart")).toBe("🤖 Auto-play");
    expect(t("autoBattleStop")).toBe("⏹ Stop auto-play");
    expect(t("depth3")).toBe("high");
    expect(t("faction-fire")).toBe("Fire 🔥");
    expect(t("winner", { faction: t("faction-fire") })).toBe(
      "🏆 Fire 🔥 wins!",
    );
    expect(t("puzzleTaskMany", { n: "2" })).toBe("Checkmate in 2 moves.");
    expect(t("unknown-key")).toBe("unknown-key");
  });
});

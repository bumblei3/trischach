/**
 * First-run tutorial for TriSchach (3 screens: board, RPS, victory).
 * Pure state + copy — DOM rendering lives in main.ts.
 */

import { t } from "./i18n.ts";

export const TUTORIAL_DONE_KEY = "trischach-tutorial-done";

export interface TutorialStep {
  id: "board" | "rps" | "victory";
  title: string;
  icon: string;
  body: string;
  bullets: string[];
}

export function getTutorialSteps(): TutorialStep[] {
  return [
    {
      id: "board",
      title: t("tutorialBoardTitle"),
      icon: "⬡",
      body: t("tutorialBoardBody"),
      bullets: [t("tutorialBoard1"), t("tutorialBoard2"), t("tutorialBoard3")],
    },
    {
      id: "rps",
      title: t("tutorialRpsTitle"),
      icon: "✊",
      body: t("tutorialRpsBody"),
      bullets: [
        t("tutorialRps1"),
        t("tutorialRps2"),
        t("tutorialRps3"),
        t("tutorialRps4"),
        t("tutorialRpsDuel"),
      ],
    },
    {
      id: "victory",
      title: t("tutorialVictoryTitle"),
      icon: "👑",
      body: t("tutorialVictoryBody"),
      bullets: [
        t("tutorialVictoryGrace"),
        t("tutorialVictory1"),
        t("tutorialVictory2"),
        t("tutorialVictory3"),
      ],
    },
  ];
}

export function isTutorialDone(): boolean {
  try {
    return localStorage.getItem(TUTORIAL_DONE_KEY) === "1";
  } catch {
    return false;
  }
}

export function markTutorialDone(): void {
  try {
    localStorage.setItem(TUTORIAL_DONE_KEY, "1");
  } catch {
    // ignore quota / private mode
  }
}

export function resetTutorial(): void {
  try {
    localStorage.removeItem(TUTORIAL_DONE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Detect Playwright/CI browsers and explicit opt-out query params.
 * Without this, the first-run overlay intercepts all pointer events and
 * breaks the entire E2E suite (empty localStorage → tutorial always opens).
 */
export function isAutomatedBrowser(): boolean {
  try {
    if (typeof navigator !== "undefined" && navigator.webdriver) {
      return true;
    }
  } catch {
    // ignore
  }
  try {
    if (typeof location !== "undefined") {
      const q = new URLSearchParams(location.search);
      if (q.has("e2e") || q.has("notutorial")) return true;
    }
  } catch {
    // ignore
  }
  return false;
}

/** Show on first visit only (tutorial not yet completed, not automation). */
export function shouldShowTutorialOnStartup(): boolean {
  if (isAutomatedBrowser()) return false;
  return !isTutorialDone();
}

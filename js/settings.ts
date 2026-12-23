/** Saved settings: shape, defaults, and tolerant loading. */

import type { Faction } from "./types.ts";

const STORAGE_KEY = "trischach-settings";

export interface GameSettings {
  rpsEnabled: boolean;
  soundEnabled: boolean;
  aiDepth: 1 | 2 | 3 | 4;
  boardRotation: number;
  autoBattle: boolean;
  aiPersonality: "balanced" | "aggressive" | "defensive" | "tactical";
  autoQueen?: boolean;
  animationsEnabled?: boolean;
  showCoords?: boolean;
  /** Mark target cells after which an opponent could mate at once. */
  mateWarning?: boolean;
  /** The engine does not mate the human during their first moves. */
  easyStart?: boolean;
  /** Faction the human plays. Null is hotseat (everyone is human). */
  humanFaction?: Faction | null;
  /** The board was turned once so that the human sits at the bottom. */
  homeTurned?: boolean;
}

const DEFAULT_SETTINGS: GameSettings = {
  rpsEnabled: true,
  soundEnabled: true,
  aiDepth: 3,
  boardRotation: 0,
  autoBattle: false,
  aiPersonality: "balanced",
  autoQueen: false,
  animationsEnabled: true,
  showCoords: false,
  mateWarning: true,
};

const PERSONALITY_KEYS: GameSettings["aiPersonality"][] = [
  "balanced",
  "aggressive",
  "defensive",
  "tactical",
];

/**
 * Validate a stored settings blob field by field. The blob is only ever
 * written by saveSettings, but a truncated/hand-edited value must not
 * poison the session forever: boardRotation "abc" becomes NaN and
 * NaN + 120 stays NaN (rotation broken until storage is manually
 * cleared), aiDepth "x" renders "Tiefe: undefined" and sets MAX_DEPTH=NaN.
 * Same pattern as parseHumanFaction for humanFaction.
 */
function sanitizeSettings(raw: Partial<GameSettings>): GameSettings {
  const merged: GameSettings = { ...DEFAULT_SETTINGS, ...raw };

  const depth = Number(merged.aiDepth);
  merged.aiDepth = (
    Number.isInteger(depth) && depth >= 1 && depth <= 4
      ? depth
      : DEFAULT_SETTINGS.aiDepth
  ) as GameSettings["aiDepth"];

  const rotation = Number(merged.boardRotation);
  merged.boardRotation = Number.isFinite(rotation) ? rotation % 360 : 0;

  if (!PERSONALITY_KEYS.includes(merged.aiPersonality)) {
    merged.aiPersonality = DEFAULT_SETTINGS.aiPersonality;
  }

  for (const key of ["rpsEnabled", "soundEnabled", "autoBattle"] as const) {
    if (typeof merged[key] !== "boolean") merged[key] = DEFAULT_SETTINGS[key];
  }
  if (typeof merged.autoQueen !== "boolean") {
    merged.autoQueen = DEFAULT_SETTINGS.autoQueen;
  }
  if (typeof merged.animationsEnabled !== "boolean") {
    merged.animationsEnabled = DEFAULT_SETTINGS.animationsEnabled;
  }

  return merged;
}

export function loadSettings(): GameSettings {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return sanitizeSettings(JSON.parse(stored) as Partial<GameSettings>);
    }
  } catch (e) {
    console.warn("Failed to load settings:", e);
  }
  return { ...DEFAULT_SETTINGS };
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch (e) {
    console.warn("Failed to save settings:", e);
  }
}

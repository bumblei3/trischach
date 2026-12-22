/**
 * Who starts the next game. Moving second is an advantage (38 % instead of a
 * third of the wins), so the start rotates fire → water → nature.
 */

import type { Faction } from "./types.ts";

export const NEXT_STARTER_KEY = "trischach-next-starter";
const ORDER: readonly Faction[] = ["fire", "water", "nature"];

export function loadNextStarter(): Faction {
  try {
    const stored = localStorage.getItem(NEXT_STARTER_KEY);
    return ORDER.find((f) => f === stored) ?? "fire";
  } catch {
    return "fire"; // storage blocked: fire always starts
  }
}

/** Call once a game is under way; a restart without a move keeps the starter. */
export function saveNextStarter(current: Faction): void {
  try {
    const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length]!;
    localStorage.setItem(NEXT_STARTER_KEY, next);
  } catch {
    /* storage blocked */
  }
}

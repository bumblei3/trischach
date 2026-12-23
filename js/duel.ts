/** Who wins an attack, including the special rule for the last two factions. */

import { getRPSResult } from "./board.ts";
import { PIECE_STRENGTH } from "./pieces.ts";
import type { Faction, Piece, RPSResult } from "./types.ts";

type Fighter = Pick<Piece, "faction" | "type">;

interface DuelState {
  rpsEnabled: boolean;
  eliminatedFactions: Set<Faction>;
  /** Replay from up to v1.23.0: the weaker side of a duel could not capture. */
  legacyDuel?: boolean;
}

/** Only two factions are left, and rock-paper-scissors counts. */
export function isDuel(game: DuelState): boolean {
  return (
    game.rpsEnabled && !game.legacyDuel && game.eliminatedFactions?.size === 1
  );
}

/**
 * In a duel the weaker faction may capture whatever is worth at least as much
 * as its own piece, but never with the king. Without this it could not capture
 * at all, and the stronger faction won 98 % of the duels.
 */
export function isDuelCapture(
  game: DuelState,
  attacker: Fighter,
  defender: Fighter,
): boolean {
  return (
    isDuel(game) &&
    attacker.type !== "king" &&
    getRPSResult(attacker.faction, defender.faction) === "disadvantage" &&
    PIECE_STRENGTH[attacker.type] <= PIECE_STRENGTH[defender.type]
  );
}

/** Outcome of an attack: on "disadvantage" the attacker falls. */
export function attackResult(
  game: DuelState,
  attacker: Fighter,
  defender: Fighter,
): RPSResult {
  return !game.rpsEnabled || isDuelCapture(game, attacker, defender)
    ? "advantage"
    : getRPSResult(attacker.faction, defender.faction);
}

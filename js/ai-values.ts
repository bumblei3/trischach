/** What a piece is worth: base values, rock-paper-scissors and exchanges. */

import { PIECE_STRENGTH } from "./pieces.ts";
import { getRPSResult, FACTION } from "./board.ts";
import type {
  IGame,
  Faction,
  Piece,
  PieceType,
  AIAction,
  RPSResult,
} from "./types.ts";

// ─── Constants ────────────────────────────────────────────────────

export const TURN_ORDER: Faction[] = [
  FACTION.FIRE,
  FACTION.WATER,
  FACTION.NATURE,
];

// ─── Dynamic Piece Values (RPS-aware) ────────────────────────────

export const RPS_VALUE_MULTIPLIER: Record<RPSResult, number> = {
  advantage: 1.3, // Our pieces worth more vs faction we beat
  neutral: 1.0, // Normal value vs same faction
  disadvantage: 0.7, // Our pieces worth less vs faction that beats us
};

export function getDynamicPieceValue(
  pieceType: PieceType,
  attackingFaction: Faction,
  defendingFaction: Faction,
): number {
  const baseValue = PIECE_STRENGTH[pieceType];
  if (pieceType === "king") return baseValue * 100;

  const rps = getRPSResult(attackingFaction, defendingFaction);
  return baseValue * RPS_VALUE_MULTIPLIER[rps];
}

export function getMaterialValue(
  piece: Piece,
  perspectiveFaction: Faction,
): number {
  const baseValue = PIECE_STRENGTH[piece.type];
  if (piece.type === "king") return baseValue * 100;

  const rps = getRPSResult(perspectiveFaction, piece.faction);
  const multiplier =
    rps === "advantage" ? 0.85 : rps === "disadvantage" ? 1.15 : 1.0;
  return baseValue * multiplier;
}

// ─── Capture ordering (MVV-LVA, RPS-aware) ───────────────────────

// Piece values for capture ordering (centipawns)
export const SEE_PIECE_VALUES: Record<PieceType, number> = {
  king: 10000,
  queen: 900,
  rook: 500,
  bishop: 300,
  knight: 300,
  pawn: 100,
};

export function getSeeValue(pieceType: PieceType): number {
  return SEE_PIECE_VALUES[pieceType] ?? 0;
}

/**
 * Capture score for move ordering: most valuable victim, cheapest attacker.
 * Does not look at recaptures
 */
export function quickSee(game: IGame, action: AIAction): number {
  if (action.type !== "attack") return 0;

  const defender = game.pieces.find(
    (p) => p.alive && p.pos.equals(action.target),
  );
  if (!defender) return 0;

  const attackerFaction = action.piece.faction;
  const victimFaction = defender.faction;
  const rps = game.rpsEnabled
    ? getRPSResult(attackerFaction, victimFaction)
    : "advantage";

  if (rps === "disadvantage") return -10000; // Suicidal

  const attackerVal = getSeeValue(action.piece.type);
  const victimVal = getSeeValue(defender.type);

  // Simple MVV-LVA with RPS
  if (rps === "advantage") {
    return (victimVal - attackerVal / 10) * 100;
  }
  // Neutral
  return (victimVal - attackerVal / 10) * 50;
}

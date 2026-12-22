/**
 * Finds moves that let an opponent mate the mover right away.
 * Pure functions: `game` is left as it was.
 */
import { isCheckmateInternal } from "./game-check.ts";
import {
  applyPostMoveEliminations,
  getLegalMoves,
  rebuildOccupiedMap,
  restorePostMoveEliminations,
  simulateMove,
  TURN_ORDER,
  undoMove,
} from "./ai-core.ts";
import type { Hex } from "./hex.ts";
import type { Faction, IGame, Piece } from "./types.ts";

/** Whether `opponent` has a move that mates `faction` on the current board. */
function canMate(game: IGame, opponent: Faction, faction: Faction): boolean {
  // Without the sorting of getAllActions, which is most of its cost.
  for (const piece of game.pieces) {
    if (!piece.alive || piece.faction !== opponent) continue;
    const { moves, attacks } = getLegalMoves(game, piece);
    for (const target of [...attacks, ...moves]) {
      const undo = simulateMove(game, piece, target);
      rebuildOccupiedMap(game);
      const mated = isCheckmateInternal(game, faction);
      undoMove(game, undo);
      rebuildOccupiedMap(game);
      if (mated) return true;
    }
  }
  return false;
}

/**
 * The opponent who could mate the mover before their next turn, or null.
 * The second opponent is tested as if the first one had changed nothing.
 */
export function mateThreatAfter(
  game: IGame,
  piece: Piece,
  target: Hex,
): Faction | null {
  // Nobody may give check yet when either opponent replies.
  if ((game.graceLeft ?? 0) >= TURN_ORDER.length) return null;
  const mover = piece.faction;
  const undo = simulateMove(game, piece, target);
  rebuildOccupiedMap(game);
  const killed = applyPostMoveEliminations(game);
  const graceLeft = game.graceLeft;
  let threat: Faction | null = null;
  const start = TURN_ORDER.indexOf(mover);
  for (let i = 1; i < TURN_ORDER.length && !threat; i++) {
    const opponent = TURN_ORDER[(start + i) % TURN_ORDER.length]!;
    if (game.eliminatedFactions.has(opponent)) continue;
    if (canMate(game, opponent, mover)) threat = opponent;
    if (game.graceLeft) game.graceLeft--;
  }
  game.graceLeft = graceLeft;
  restorePostMoveEliminations(game, killed);
  undoMove(game, undo);
  rebuildOccupiedMap(game);
  return threat;
}

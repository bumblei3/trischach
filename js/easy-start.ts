/**
 * "Leichter Einstieg": the engine plays as usual, but does not knock the human
 * out while they are still finding their way into the game. The protection fades
 * out: when it ended at once, 42 % of all defeats came right after it.
 */
import {
  applyPostMoveEliminations,
  calculateBestMove,
  getAllActions,
  greedyBestMove,
  rebuildOccupiedMap,
  restorePostMoveEliminations,
  simulateMove,
  undoMove,
} from "./ai-core.ts";
import type { AIAction, Faction, IGame } from "./types.ts";

/** Own moves of the human during which the engine never mates them. */
export const EASY_START_MOVES = 10;
/** From here on it plays as usual. In between it holds back less and less. */
export const EASY_START_END = 20;

/** How likely the engine spares a human who has made `own` moves: 1 to 0. */
export function sparingChance(own: number): number {
  if (own < EASY_START_MOVES) return 1;
  const steps = EASY_START_END - EASY_START_MOVES + 1;
  return Math.max(0, 1 - (own - EASY_START_MOVES + 1) / steps);
}

/** Moves `faction` has made so far. */
export function ownMoves(
  moveHistory: { piece?: { faction: string } | null }[],
  faction: Faction,
): number {
  return moveHistory.filter((m) => m.piece?.faction === faction).length;
}

/** Whether the action takes `faction` out of the game. `game` stays as it was. */
function knocksOut(game: IGame, action: AIAction, faction: Faction): boolean {
  const undo = simulateMove(game, action.piece, action.target);
  rebuildOccupiedMap(game);
  const killed = applyPostMoveEliminations(game);
  const out =
    game.eliminatedFactions.has(faction) ||
    !game.pieces.some(
      (p) => p.alive && p.faction === faction && p.type === "king",
    );
  restorePostMoveEliminations(game, killed);
  undoMove(game, undo);
  rebuildOccupiedMap(game);
  return out;
}

/** The engine's move, or its best one that leaves `spare` in the game. */
export function calculateSparingMove(
  game: IGame,
  faction: Faction,
  spare: Faction,
): AIAction | null {
  const best = calculateBestMove(game, faction);
  if (!best || !knocksOut(game, best, spare)) return best;
  const others = getAllActions(game, faction).filter(
    (a) =>
      !(a.type === "attack" && a.rps === "disadvantage") &&
      !knocksOut(game, a, spare),
  );
  return greedyBestMove(game, faction, others) ?? best;
}

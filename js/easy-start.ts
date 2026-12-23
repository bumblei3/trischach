/**
 * "Leichter Einstieg": the engine plays as usual, but does not knock the human
 * out while they are still finding their way into the game.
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

/** Own moves of the human during which the engine holds back. */
export const EASY_START_MOVES = 10;

/** Whether the human is still in the protected part of the game. */
export function isEasyStart(
  moveHistory: { piece?: { faction: string } | null }[],
  human: Faction,
): boolean {
  const own = moveHistory.filter((m) => m.piece?.faction === human).length;
  return own < EASY_START_MOVES;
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

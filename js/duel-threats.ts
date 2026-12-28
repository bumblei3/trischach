/** Which pieces the weaker side of a duel can capture right now. */
import { getLegalMoves } from "./ai-moves.ts";
import { isDuel, isDuelCapture } from "./duel.ts";
import type { Hex } from "./hex.ts";
import type { Faction, IGame } from "./types.ts";

/**
 * Cells of `faction` that only the duel rule exposes: before the duel the
 * rival would have fallen there. Empty for the weaker side, whose rival could
 * always capture. The king is left out, check has its own marker.
 */
export function duelThreats(game: IGame, faction: Faction): Hex[] {
  if (!isDuel(game)) return [];
  const found = new Map<string, Hex>();
  for (const piece of game.pieces) {
    if (!piece.alive || piece.faction === faction) continue;
    if (game.eliminatedFactions.has(piece.faction)) continue;
    for (const target of getLegalMoves(game, piece).attacks) {
      const mine = game._occupiedMap!.get(target.key);
      if (mine?.faction !== faction || mine.type === "king") continue;
      if (isDuelCapture(game, piece, mine)) found.set(target.key, target);
    }
  }
  return [...found.values()];
}

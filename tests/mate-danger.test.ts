import { describe, expect, test } from "vitest";
import { generateBoard } from "../js/board.ts";
import { Game } from "../js/game.ts";
import { serializeGameForWorker } from "../js/ai.ts";
import { getAllActions } from "../js/ai-core.ts";
import { mateThreatAfter } from "../js/mate-danger.ts";
import type { Faction, IGame, Piece } from "../js/types.ts";
import type { Hex } from "../js/hex.ts";

function start(graceMoves = 0): Game {
  const game = new Game();
  game.init(generateBoard(), "fire", graceMoves);
  return game;
}
const actions = (g: Game, f: Faction) => getAllActions(g as IGame, f);

function play(game: Game, piece: Piece, target: Hex): void {
  game.handleCellClick(piece.pos);
  game.handleCellClick(target);
  if (game.pendingPromotion) game.completePromotion("queen");
}

/** The same question answered with the real game: play every reply. */
function nextCanMate(piece: Piece, target: Hex): boolean {
  const after = start();
  play(
    after,
    after.pieces.find((p) => p.id === piece.id)!,
    target,
  );
  const opponent = after.currentFaction;
  return actions(after, opponent).some((reply) => {
    const g = start();
    play(
      g,
      g.pieces.find((p) => p.id === piece.id)!,
      target,
    );
    play(
      g,
      g.pieces.find((p) => p.id === reply.piece.id)!,
      reply.target,
    );
    return g.eliminatedFactions.has("fire");
  });
}

describe("mateThreatAfter", () => {
  test("agrees with the real game about the next opponent", () => {
    const game = start();
    const seen = new Set<boolean>();
    for (const a of actions(game, "fire")) {
      const mates = nextCanMate(a.piece, a.target);
      seen.add(mates);
      expect(
        mateThreatAfter(game as IGame, a.piece, a.target) === "water",
      ).toBe(mates);
    }
    expect(seen.has(true)).toBe(true);
  });

  test("leaves the game as it was", () => {
    const game = start();
    const before = JSON.stringify(serializeGameForWorker(game as IGame));
    for (const a of actions(game, "fire"))
      mateThreatAfter(game as IGame, a.piece, a.target);
    expect(JSON.stringify(serializeGameForWorker(game as IGame))).toBe(before);
  });

  test("no warning while nobody may give check", () => {
    const game = start(6);
    for (const a of actions(game, "fire"))
      expect(mateThreatAfter(game as IGame, a.piece, a.target)).toBeNull();
  });
});

import { expect, test } from "vitest";
import {
  calculateBestMove,
  getAllActions,
  greedyBestMove,
} from "../js/ai-core.ts";
import { generateBoard } from "../js/board.ts";
import { Game } from "../js/game.ts";
import { Hex } from "../js/hex.ts";
import {
  findLastChance,
  LASTING_ROUNDS,
  pastTurns,
} from "../js/last-chance.ts";
import { mateThreatAfter } from "../js/mate-danger.ts";
import type { Faction } from "../js/types.ts";

function move(game: Game, from: Hex, to: Hex): void {
  game.handleCellClick(from);
  game.handleCellClick(to);
  if (game.pendingPromotion) game.completePromotion("queen");
}

function engine(game: Game): void {
  const best = calculateBestMove(game, game.currentFaction as Faction)!;
  move(game, best.piece.pos, best.target);
}

/** The rook move that lets Water mate Fire at once. */
function blunder(): Game {
  const game = new Game();
  game.init(generateBoard(), "fire", 0);
  game.legacyDuel = true; // else Fire could capture its way out
  move(game, new Hex(-5, 7), new Hex(-3, 3));
  engine(game);
  return game;
}

test("past turns: one per own move, with the board before it", () => {
  const game = new Game();
  game.init(generateBoard(), "fire", 6);
  const start = game.pieces.find((p) => p.pos.q === -3 && p.pos.r === 6)!;
  game.handleCellClick(new Hex(-2, 6)); // looked at another piece first
  move(game, new Hex(-3, 6), new Hex(-3, 5));
  engine(game);
  engine(game);
  expect(game.currentFaction).toBe("fire");
  const second = game
    .getAlivePieces()
    .find((p) => p.faction === "fire" && game.getLegalMoves(p).moves.length)!;
  move(game, second.pos, game.getLegalMoves(second).moves[0]!);

  const turns = pastTurns(game, "fire");
  expect(turns).toHaveLength(2);
  expect(turns[0]!.played.pieceId).toBe(second.id);
  expect(turns[1]!.played).toEqual({ pieceId: start.id, q: -3, r: 5 });
  const before = turns[1]!.before.pieces.find((p) => p.id === start.id)!;
  expect(before.pos).toEqual({ q: -3, r: 6 });
  expect(pastTurns(game, "fire", 1)).toHaveLength(1);
});

test("finds a move that would have prevented the mate", () => {
  const game = blunder();
  expect(game.eliminatedFactions.has("fire")).toBe(true);
  const chance = findLastChance(pastTurns(game, "fire"), "fire", 20000)!;
  expect(chance.back).toBe(1);

  while (game.moveHistory.length > 0) game.undo();
  const piece = game.pieces.find((p) => p.id === chance.move.pieceId)!;
  const target = new Hex(chance.move.q, chance.move.r);
  expect(mateThreatAfter(game, piece, target)).toBeNull();
  move(game, piece.pos, target);
  engine(game);
  engine(game);
  expect(game.eliminatedFactions.has("fire")).toBe(false);
  // There is still a safe move afterwards.
  const next = getAllActions(game, "fire").filter(
    (a) => !mateThreatAfter(game, a.piece, a.target),
  );
  expect(greedyBestMove(game, "fire", next)).not.toBeNull();
});

test("more rounds lead to a move that holds for longer", () => {
  const game = blunder();
  const chance = findLastChance(pastTurns(game, "fire"), "fire", 60000, 2)!;
  expect(chance.back).toBe(1);

  while (game.moveHistory.length > 0) game.undo();
  const piece = game.pieces.find((p) => p.id === chance.move.pieceId)!;
  move(game, piece.pos, new Hex(chance.move.q, chance.move.r));
  for (let round = 0; round < 2; round++) {
    engine(game);
    engine(game);
    expect(game.eliminatedFactions.has("fire")).toBe(false);
    const safe = getAllActions(game, "fire").filter(
      (a) => !mateThreatAfter(game, a.piece, a.target),
    );
    const next = greedyBestMove(game, "fire", safe)!;
    expect(next).not.toBeNull();
    move(game, next.piece.pos, next.target);
  }
}, 60000);

test("gives up without turns or time", () => {
  expect(findLastChance([], "fire")).toBeNull();
  expect(findLastChance(pastTurns(blunder(), "fire"), "fire", -1)).toBeNull();
});

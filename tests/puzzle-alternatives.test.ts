/** Every right move counts in a puzzle, not only the stored line. */
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, test } from "vitest";
import { Hex } from "../js/hex.ts";
import {
  findAllImmediateMatingMoves,
  followPlayerMove,
  getPuzzleState,
  loadPuzzle,
  makePuzzleMove,
  reconstructGameFromHash,
  type Puzzle,
  type PuzzleStep,
} from "../js/puzzle.ts";
import type { Game } from "../js/game.ts";

const { puzzles } = JSON.parse(readFileSync("puzzles.json", "utf-8")) as {
  puzzles: Puzzle[];
};
const twoMovers = puzzles.filter((p) => p.mateIn === 2);

function play(game: Game, step: PuzzleStep): void {
  const piece = game.pieces.find((p) => p.id === step.pieceId)!;
  game.handleCellClick(piece.pos);
  const result = game.handleCellClick(new Hex(step.to.q, step.to.r));
  expect(["move", "combat"]).toContain(result?.action);
  if (game.pendingPromotion) game.completePromotion("queen");
}

describe("other right moves", () => {
  beforeEach(() => localStorage.clear());

  test("every stored alternative leads to a mate after its reply", () => {
    const others = twoMovers.flatMap((p) =>
      (p.alternatives ?? []).map((a) => ({ p, a })),
    );
    expect(others.length).toBeGreaterThan(100);
    for (const { p, a } of others) {
      const game = reconstructGameFromHash(p.fen)!;
      play(game, a);
      play(game, a.reply);
      expect(findAllImmediateMatingMoves(game).length, p.id).toBeGreaterThan(0);
    }
  });

  test("the puzzle follows an alternative and can be solved", () => {
    const puzzle = twoMovers.find((p) => p.alternatives)!;
    const other = puzzle.alternatives![0]!;
    const game = reconstructGameFromHash(puzzle.fen)!;
    loadPuzzle(puzzle);
    followPlayerMove(game, other.pieceId, other.to);
    for (let i = 0; i < 3; i++) {
      const move = getPuzzleState().currentPuzzle!.solution[i]!;
      const target = new Hex(move.to.q, move.to.r);
      expect(makePuzzleMove(game, move.pieceId, target)).toMatchObject({
        correct: true,
        gameOver: i === 2,
      });
      play(game, move);
    }
    expect(puzzle.solution[0]!.to).not.toEqual(other.to); // original untouched
  });

  test("any mate counts as the last move", () => {
    for (const puzzle of twoMovers) {
      const game = reconstructGameFromHash(puzzle.fen)!;
      loadPuzzle(puzzle);
      for (const move of puzzle.solution.slice(0, 2)) {
        makePuzzleMove(game, move.pieceId, new Hex(move.to.q, move.to.r));
        play(game, move);
      }
      const mates = findAllImmediateMatingMoves(game);
      if (mates.length < 2) continue;
      const last = puzzle.solution[2]!;
      const other = mates.find(
        (m) =>
          m.pieceId !== last.pieceId ||
          m.to.q !== last.to.q ||
          m.to.r !== last.to.r,
      )!;
      followPlayerMove(game, other.pieceId, other.to);
      const target = new Hex(other.to.q, other.to.r);
      expect(makePuzzleMove(game, other.pieceId, target)).toMatchObject({
        correct: true,
        gameOver: true,
      });
      return;
    }
    expect.fail("no puzzle with two mates at the end");
  });

  test("a wrong move changes nothing", () => {
    const puzzle = twoMovers[0]!;
    const game = reconstructGameFromHash(puzzle.fen)!;
    loadPuzzle(puzzle);
    followPlayerMove(game, puzzle.solution[0]!.pieceId, { q: 99, r: 99 });
    expect(getPuzzleState().currentPuzzle).toBe(puzzle);
  });
});

test("the difficulty follows the number of right first moves", () => {
  for (const p of puzzles) {
    const expected =
      p.mateIn === 1 ? "easy" : p.alternatives?.length ? "medium" : "hard";
    expect(p.difficulty, p.id).toBe(expected);
  }
});

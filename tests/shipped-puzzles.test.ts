/**
 * Every puzzle in puzzles.json must be solvable under the current rules.
 * A rule change can silently break them. Uniqueness is slower to check and
 * stays in scripts/validate-puzzles.ts.
 */
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { reconstructGameFromHash } from "../js/puzzle.ts";
import type { Puzzle } from "../js/puzzle.ts";
import { isCheckmateInternal } from "../js/game-check.ts";
import { Hex } from "../js/hex.ts";

const data = JSON.parse(readFileSync("puzzles.json", "utf-8")) as {
  totalPuzzles: number;
  puzzles: Puzzle[];
};

function problem(puzzle: Puzzle): string | null {
  const game = reconstructGameFromHash(puzzle.fen);
  if (!game) return "Stellung nicht lesbar";
  for (const move of puzzle.solution) {
    const from = new Hex(move.from.q, move.from.r);
    if (game.getPieceAt(from)?.id !== move.pieceId) return "Figur fehlt";
    if (game.handleCellClick(from)?.action !== "select") return "nicht wählbar";
    const result = game.handleCellClick(new Hex(move.to.q, move.to.r));
    if (result?.action !== "move" && result?.action !== "combat")
      return "Zug verboten";
    if (game.pendingPromotion) game.completePromotion("queen");
  }
  const mate =
    (game.state as string) === "game_over" ||
    isCheckmateInternal(game, game.currentFaction);
  return mate ? null : "kein Matt";
}

test("alle ausgelieferten Puzzles sind lösbar", () => {
  const broken = data.puzzles
    .map((p) => ({ id: p.id, problem: problem(p) }))
    .filter((p) => p.problem !== null);
  expect(broken).toEqual([]);
});

test("Kopfdaten und IDs stimmen", () => {
  expect(data.totalPuzzles).toBe(data.puzzles.length);
  expect(new Set(data.puzzles.map((p) => p.id)).size).toBe(data.puzzles.length);
});

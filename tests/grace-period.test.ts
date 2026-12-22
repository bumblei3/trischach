import { describe, expect, test } from "vitest";
import { calculateBestMove } from "../js/ai-core.ts";
import { deserializeGame, serializeGameForWorker } from "../js/ai.ts";
import { generateBoard } from "../js/board.ts";
import { GRACE_MOVES } from "../js/game-constants.ts";
import { Game } from "../js/game.ts";
import { Hex } from "../js/hex.ts";
import {
  parseTSPN,
  reconstructGameFromTSPN,
  serializeGame,
} from "../js/replay.ts";
import type { Faction, IGame } from "../js/types.ts";

const FACTIONS: Faction[] = ["fire", "water", "nature"];

function newGame(start: Faction = "fire", grace = GRACE_MOVES): Game {
  const game = new Game();
  game.init(generateBoard(), start, grace);
  return game;
}

function play(game: Game, from: Hex, to: Hex) {
  game.handleCellClick(from);
  return game.handleCellClick(to);
}

/** First legal move of the side to move, always with the last movable piece. */
function playAny(game: Game): void {
  for (const p of [...game.getAlivePieces()].reverse()) {
    if (p.faction !== game.currentFaction) continue;
    const target = game.getLegalMoves(p).moves[0];
    if (target) {
      play(game, p.pos, target);
      return;
    }
  }
  throw new Error("no move");
}

describe("Schonfrist", () => {
  test("ohne Schonfrist setzt der erste Zug matt, mit ihr ist er verboten", () => {
    const from = new Hex(-5, 7);
    const to = new Hex(-2, 1);
    expect(play(newGame("fire", 0), from, to)?.checkmate).toBe("nature");

    const game = newGame();
    expect(play(game, from, to)?.action).toBe("deselect");
    expect(game.moveHistory).toHaveLength(0);
    expect(game.eliminatedFactions.size).toBe(0);
  });

  test.each(FACTIONS)("%s beginnt: kein erlaubter Zug gibt Schach", (start) => {
    const game = newGame(start);
    for (let ply = 0; ply < GRACE_MOVES; ply++) {
      expect(game.graceLeft).toBe(GRACE_MOVES - ply);
      for (const p of game.getAlivePieces()) {
        if (p.faction !== game.currentFaction) continue;
        const { moves, attacks } = game.getLegalMoves(p);
        for (const target of [...moves, ...attacks]) {
          const undo = game.simulateMove(p, target);
          expect(FACTIONS.some((f) => game.isKingInCheck(f))).toBe(false);
          game.undoMove(undo);
        }
      }
      playAny(game);
    }
    expect(game.graceLeft).toBe(0);
  });

  test("danach ist Schach wieder erlaubt", () => {
    const game = newGame();
    const queen = game.pieces.find(
      (p) => p.faction === "fire" && p.type === "queen",
    )!;
    const check = new Hex(-2, 3);
    const allowed = () =>
      game.getLegalMoves(queen).moves.some((m) => m.equals(check));
    expect(allowed()).toBe(false);
    game.graceLeft = 0;
    expect(allowed()).toBe(true);
  });

  test("die KI hält sich daran, auch im Worker", () => {
    for (const start of FACTIONS) {
      const game = newGame(start);
      const worker = deserializeGame(serializeGameForWorker(game as never));
      expect(worker.graceLeft).toBe(GRACE_MOVES);
      for (const g of [game as unknown as IGame, worker]) {
        const move = calculateBestMove(g, start)!;
        expect(g.graceLeft).toBe(GRACE_MOVES);
        const legal = game.getLegalMoves(
          game.pieces.find((p) => p.id === move.piece.id)!,
        );
        expect(
          [...legal.moves, ...legal.attacks].some((h) => h.equals(move.target)),
        ).toBe(true);
      }
    }
  });

  test("Rückgängig stellt die Schonfrist wieder her", () => {
    const game = newGame();
    playAny(game);
    expect(game.graceLeft).toBe(GRACE_MOVES - 1);
    game.undo();
    expect(game.graceLeft).toBe(GRACE_MOVES);
  });

  test("Dateien merken sich die Schonfrist, ältere haben keine", () => {
    const game = newGame();
    playAny(game);
    const tspn = serializeGame(game as never);
    expect(tspn).toContain('[Grace "6"]');
    const load = (text: string) =>
      reconstructGameFromTSPN(
        parseTSPN(text),
        Game as unknown as Parameters<typeof reconstructGameFromTSPN>[1],
        generateBoard(),
      ).controller;
    expect(load(tspn).states.map((s) => s.graceLeft)).toEqual([6, 5]);

    const old = newGame("fire", 0);
    play(old, new Hex(-5, 7), new Hex(-2, 1));
    const oldText = serializeGame(old as never);
    expect(oldText).not.toContain("[Grace");
    expect(load(oldText).states.at(-1)!.eliminatedFactions).toEqual(["nature"]);
  });
});

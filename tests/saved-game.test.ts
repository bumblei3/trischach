/** The running game is stored as moves and played again after a reload. */
import { beforeEach, describe, expect, test } from "vitest";
import { getAllActions } from "../js/ai-core.ts";
import { generateBoard } from "../js/board.ts";
import { Game } from "../js/game.ts";
import {
  loadSavedGame,
  packGame,
  SAVED_GAME_KEY,
  saveRunningGame,
  unpackGame,
} from "../js/saved-game.ts";
import type { Faction } from "../js/types.ts";

const fresh = (starter: Faction = "fire") => {
  const game = new Game();
  game.init(generateBoard(), starter, 6);
  return game;
};

const fingerprint = (game: Game) => ({
  pieces: game.pieces.map((p) =>
    [p.id, p.type, p.symbol, p.pos.key, p.alive, p.hasMoved].join(),
  ),
  turn: [game.currentFaction, game.graceLeft, game.state],
  eliminated: [...game.eliminatedFactions].sort(),
  captured: Object.values(game.capturedPieces).map((l) => l.map((p) => p.id)),
  history: game.moveHistory.map((m) => m.notation),
  positions: [...game._positionHistory].sort(),
  clock: game._halfmoveClock,
});

/** Random moves (mulberry32); rock-paper-scissors is toggled on the way. */
function play(game: Game, seed: number, moves: number): void {
  const rng = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const pick = <T>(list: readonly T[]) =>
    list[Math.floor(rng() * list.length)]!;
  for (let i = 0; i < moves && game.state === "select_piece"; i++) {
    if (rng() < 0.05) game.rpsEnabled = !game.rpsEnabled;
    const all = getAllActions(game, game.currentFaction as Faction);
    if (all.length === 0) return;
    const pawns = all.filter((a) => a.piece.type === "pawn");
    const move = pick(rng() < 0.6 && pawns.length > 0 ? pawns : all);
    game.handleCellClick(move.piece.pos);
    game.handleCellClick(move.target);
    if (game.pendingPromotion) {
      game.completePromotion(pick(["queen", "rook", "knight"] as const));
    }
  }
}

beforeEach(() => localStorage.clear());

describe("saved game", () => {
  test("comes back exactly as it was, undo included", () => {
    let promotions = 0;
    let rpsOff = 0;
    for (let seed = 1; seed <= 5; seed++) {
      const starter = (["fire", "water", "nature"] as const)[seed % 3]!;
      const game = fresh(starter);
      play(game, seed, 80);
      promotions += game.moveHistory.filter((m) => m.promotionType).length;
      rpsOff += game.moveHistory.filter((m) => m.rpsOff).length;
      const copy = fresh(starter);
      copy.rpsEnabled = game.rpsEnabled;
      const stored = JSON.parse(JSON.stringify(packGame(game)));
      expect(unpackGame(stored, copy), `seed ${seed}`).toBe(true);
      expect(fingerprint(copy)).toEqual(fingerprint(game));
      expect(copy.rpsEnabled).toBe(game.rpsEnabled);
      for (let i = 0; i < 10; i++) {
        game.undo();
        copy.undo();
        expect(fingerprint(copy)).toEqual(fingerprint(game));
      }
    }
    expect(promotions).toBeGreaterThan(2);
    expect(rpsOff).toBeGreaterThan(10);
  }, 30000);

  test("is offered from three moves on", () => {
    const game = fresh();
    play(game, 1, 2);
    saveRunningGame(game);
    expect(loadSavedGame()).toBeNull();
    play(game, 2, 1);
    saveRunningGame(game);
    expect(loadSavedGame()?.moves).toHaveLength(3);
  });

  test("an untouched board keeps the older game, a finished one drops it", () => {
    const game = fresh();
    play(game, 1, 5);
    saveRunningGame(game);
    saveRunningGame(fresh());
    expect(loadSavedGame()?.moves).toHaveLength(5);
    game.state = "game_over";
    saveRunningGame(game);
    expect(localStorage.getItem(SAVED_GAME_KEY)).toBeNull();
  });

  test("taking back every move leaves nothing to go on with", () => {
    const game = fresh();
    play(game, 1, 3);
    saveRunningGame(game);
    while (game.undo());
    saveRunningGame(game);
    expect(loadSavedGame()).toBeNull();
  });

  test("an open promotion is not stored halfway", () => {
    const game = fresh();
    play(game, 1, 4);
    saveRunningGame(game);
    const before = localStorage.getItem(SAVED_GAME_KEY);
    play(game, 2, 1);
    game.state = "promotion";
    saveRunningGame(game);
    expect(localStorage.getItem(SAVED_GAME_KEY)).toBe(before);
  });

  test("games under old rules are not stored", () => {
    const game = fresh();
    play(game, 1, 4);
    game.legacyMate = true;
    expect(packGame(game)).toBeNull();
  });

  test("broken data is ignored, impossible moves are refused", () => {
    for (const bad of [
      "{",
      "null",
      "[]",
      '{"starter":"air","moves":[]}',
      '{"starter":"fire","moves":[1,2,3]}',
      '{"starter":"fire","moves":[["a",1,2,3],[0,0,0,0],[0,0,0,0]]}',
    ]) {
      localStorage.setItem(SAVED_GAME_KEY, bad);
      expect(loadSavedGame(), bad).toBeNull();
    }
    const saved = { starter: "fire" as const, moves: [[0, 0, 1, 0]] };
    expect(unpackGame(saved as never, fresh())).toBe(false);
  });
});

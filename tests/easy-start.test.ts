import { describe, expect, test } from "vitest";
import { calculateBestMove } from "../js/ai-core.ts";
import { generateBoard } from "../js/board.ts";
import {
  calculateSparingMove,
  EASY_START_END,
  EASY_START_MOVES,
  ownMoves,
  sparingChance,
} from "../js/easy-start.ts";
import { Game } from "../js/game.ts";
import { Hex } from "../js/hex.ts";
import type { AIAction, IGame } from "../js/types.ts";

/** Fire has just mated Nature, but Water can mate Fire in return. */
function blunder(): Game {
  const game = new Game();
  game.init(generateBoard(), "fire", 0);
  game.legacyDuel = true; // else Fire could capture its way out
  game.handleCellClick(new Hex(-5, 7));
  game.handleCellClick(new Hex(-3, 3));
  return game;
}

function fireOutAfter(choose: (g: IGame) => AIAction | null): boolean {
  const game = blunder();
  const move = choose(game as IGame)!;
  game.handleCellClick(move.piece.pos);
  game.handleCellClick(move.target);
  return game.eliminatedFactions.has("fire");
}

describe("Leichter Einstieg", () => {
  test("the engine mates normally, but spares the human", () => {
    expect(fireOutAfter((g) => calculateBestMove(g, g.currentFaction))).toBe(
      true,
    );
    expect(
      fireOutAfter((g) => calculateSparingMove(g, g.currentFaction, "fire")),
    ).toBe(false);
  });

  test("leaves the game as it was", () => {
    const game = blunder();
    const before = JSON.stringify(game.snapshot());
    const out = [...game.eliminatedFactions];
    calculateSparingMove(game as IGame, game.currentFaction, "fire");
    expect(JSON.stringify(game.snapshot())).toBe(before);
    expect([...game.eliminatedFactions]).toEqual(out);
  });

  test("only the human is spared", () => {
    expect(
      fireOutAfter((g) => calculateSparingMove(g, g.currentFaction, "nature")),
    ).toBe(true);
  });

  test("protects fully at first, then less and less, then not at all", () => {
    expect(sparingChance(0)).toBe(1);
    expect(sparingChance(EASY_START_MOVES - 1)).toBe(1);
    for (let own = EASY_START_MOVES; own <= EASY_START_END; own++) {
      expect(sparingChance(own)).toBeLessThan(sparingChance(own - 1));
    }
    expect(sparingChance(EASY_START_END)).toBe(0);
    expect(sparingChance(100)).toBe(0);
  });

  test("counts only the human's own moves", () => {
    const moves = (faction: string, n: number) =>
      Array.from({ length: n }, () => ({ piece: { faction } }));
    expect(ownMoves([...moves("water", 50), ...moves("fire", 3)], "fire")).toBe(
      3,
    );
  });
});

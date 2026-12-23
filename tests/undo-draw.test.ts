import { expect, test } from "vitest";
import { generateBoard } from "../js/board.ts";
import { Game } from "../js/game.ts";
import { Hex } from "../js/hex.ts";

test("a move taken back does not count towards a draw", () => {
  const game = new Game();
  game.init(generateBoard(), "fire", 6);
  for (let i = 0; i < 5; i++) {
    game.handleCellClick(new Hex(-3, 6));
    game.handleCellClick(new Hex(-3, 5));
    expect(game.state).toBe("select_piece");
    expect([...game._positionHistory.values()]).toEqual([1]);
    while (game.moveHistory.length > 0) game.undo();
    expect(game._positionHistory.size).toBe(0);
  }
  // The 50-move clock goes back, too: a knight move without a capture.
  game._halfmoveClock = 7;
  const knight = game.pieces.find(
    (p) => p.faction === "fire" && p.type === "knight",
  )!;
  game.handleCellClick(knight.pos);
  game.handleCellClick(game.validMoves[0]!);
  expect(game._halfmoveClock).toBe(8);
  while (game.moveHistory.length > 0) game.undo();
  expect(game._halfmoveClock).toBe(7);
});

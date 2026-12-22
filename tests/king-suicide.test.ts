/**
 * The king may not attack a piece that beats him: he would die himself.
 * Such a move used to count as legal and hid a checkmate.
 */
import { expect, test, describe } from "vitest";
import { Game } from "../js/game.ts";
import * as rules from "../js/game-check.ts";
import * as engine from "../js/ai-core.ts";
import { FACTION, generateBoard } from "../js/board.ts";
import { Piece, PIECE_TYPE } from "../js/pieces.ts";
import { Hex } from "../js/hex.ts";
import type { Faction } from "../js/types.ts";

function setup(
  king: [number, number],
  enemy: Faction,
  queens: [number, number][],
  rpsEnabled = true,
): { game: Game; king: Piece } {
  const game = new Game();
  game.init(generateBoard());
  game.rpsEnabled = rpsEnabled;
  const kingPiece = new Piece(PIECE_TYPE.KING, FACTION.FIRE, new Hex(...king));
  game.pieces = [
    kingPiece,
    ...queens.map((q) => new Piece(PIECE_TYPE.QUEEN, enemy, new Hex(...q))),
  ];
  game._rebuildOccupiedMap();
  return { game, king: kingPiece };
}

const hits = (attacks: Hex[], q: number, r: number) =>
  attacks.some((h) => h.equals(new Hex(q, r)));

describe.each([
  ["Regelwerk", rules.getLegalMoves],
  ["Engine", engine.getLegalMoves],
])("König greift an (%s)", (_name, getLegalMoves) => {
  test("überlegene Figur: verboten", () => {
    const { game, king } = setup([0, 2], FACTION.WATER, [[0, 3]]);
    expect(hits(getLegalMoves(game, king).attacks, 0, 3)).toBe(false);
  });

  test("unterlegene Figur: erlaubt", () => {
    const { game, king } = setup([0, 2], FACTION.NATURE, [[0, 3]]);
    expect(hits(getLegalMoves(game, king).attacks, 0, 3)).toBe(true);
  });

  test("ohne Schere-Stein-Papier: erlaubt", () => {
    const { game, king } = setup([0, 2], FACTION.WATER, [[0, 3]], false);
    expect(hits(getLegalMoves(game, king).attacks, 0, 3)).toBe(true);
  });
});

test("Matt, wenn nur der Angriff in den eigenen Tod bliebe", () => {
  const { game } = setup([-2, 6], FACTION.WATER, [
    [0, -2],
    [-5, 3],
    [-3, 7],
  ]);
  expect(rules.isCheckmateInternal(game, FACTION.FIRE)).toBe(true);
});

test("auch eine Figur, die am König scheitern würde, gibt Schach", () => {
  const { game } = setup([0, 2], FACTION.NATURE, [[0, 4]]);
  expect(rules.isKingdomCheck(game, FACTION.FIRE)).toBe(true);
});

import { expect, test } from "vitest";
import { Hex } from "../js/hex.ts";
import {
  findAllImmediateMatingMoves,
  reconstructGameFromHash,
} from "../js/puzzle.ts";

function load(fen: string) {
  const game = reconstructGameFromHash(fen);
  if (!game) throw new Error("Stellung nicht lesbar");
  return game;
}

// Water mates Nature while Fire is in check (but not mated).
const TWO_IN_CHECK =
  "Frfire_rook_0:-7,7|Fnfire_knight_1:-1,3|Fbfire_bishop_2:-3,3|Fqfire_queen_3:-3,1|Fkfire_king_4:-4,7|Fbfire_bishop_5:-2,7|Fnfire_knight_6:0,5|Frfire_rook_7:0,7|Fpfire_pawn_8:-6,6|Fpfire_pawn_9:-5,6|Fpfire_pawn_11:-3,6|Fpfire_pawn_12:-2,5|Fpfire_pawn_13:-1,4|Fpfire_pawn_14:0,6|Wrwater_rook_15:1,-1|Wbwater_bishop_17:2,0|Wqwater_queen_18:0,2|Wkwater_king_19:2,2|Wnwater_knight_21:2,4|Wrwater_rook_22:2,5|Wpwater_pawn_24:1,0|Wpwater_pawn_25:-1,1|Wpwater_pawn_26:0,3|Wpwater_pawn_28:1,4|Wpwater_pawn_29:1,5|Nnnature_knight_31:-2,1|Nknature_king_34:-5,3#1";

function mateNature(legacyMate: boolean) {
  const game = load(TWO_IN_CHECK);
  game.legacyMate = legacyMate;
  game.handleCellClick(new Hex(0, 2));
  const result = game.handleCellClick(new Hex(-4, 4))!;
  return { game, result };
}

test("Matt zählt auch, wenn eine andere Fraktion im Schach steht", () => {
  const { game, result } = mateNature(false);
  expect(game.isKingInCheck("fire")).toBe(true);
  expect(result.checkmate).toBe("nature");
  expect(game.eliminatedFactions.has("nature")).toBe(true);
  expect(game.currentFaction).toBe("fire");
});

test("alte Partien behalten das übersehene Matt", () => {
  const { game, result } = mateNature(true);
  expect(result.checkmate).toBeUndefined();
  expect(game.currentFaction).toBe("nature");
});

// Fire can mate Nature although it is Water's turn next.
const NOT_NEXT =
  "Frfire_rook_0:-4,6|Fnfire_knight_1:-2,2|Fbfire_bishop_2:-3,3|Fqfire_queen_3:-2,1|Fkfire_king_4:-4,7|Fbfire_bishop_5:-2,7|Fnfire_knight_6:-1,7|Frfire_rook_7:0,7|Fpfire_pawn_8:-6,6|Fpfire_pawn_9:-5,6|Fpfire_pawn_11:-3,6|Fpfire_pawn_12:-2,6|Fpfire_pawn_13:-1,6|Fpfire_pawn_14:0,6|Wrwater_rook_15:2,-2|Wnwater_knight_16:2,-1|Wqwater_queen_18:-1,3|Wkwater_king_19:2,2|Wnwater_knight_21:1,3|Wrwater_rook_22:2,4|Wpwater_pawn_23:0,0|Wpwater_pawn_24:1,0|Wpwater_pawn_25:1,1|Wpwater_pawn_26:0,3|Wpwater_pawn_27:0,4|Wpwater_pawn_28:0,5|Wpwater_pawn_29:1,5|Nbnature_bishop_32:-2,0|Nknature_king_34:-5,3|Nnnature_knight_36:-3,7|Nrnature_rook_37:-7,5|Npnature_pawn_39:-1,1#0";

test("wird die übernächste Fraktion matt, bleibt die nächste am Zug", () => {
  const mates = findAllImmediateMatingMoves(load(NOT_NEXT));
  expect(mates.length).toBeGreaterThan(0);
  for (const { from, to } of mates) {
    const game = load(NOT_NEXT);
    game.handleCellClick(new Hex(from.q, from.r));
    let result = game.handleCellClick(new Hex(to.q, to.r));
    if (game.pendingPromotion) result = game.completePromotion("queen");
    expect(result?.checkmate).toBe("nature");
    expect(game.currentFaction).toBe("water");
  }
});

// Nature's move mates Fire and Water at once.
const DOUBLE_MATE =
  "Frfire_rook_0:-7,7|Fnfire_knight_1:-6,7|Fbfire_bishop_2:-5,7|Fqfire_queen_3:-4,7|Fkfire_king_4:-3,7|Fbfire_bishop_5:-2,7|Fnfire_knight_6:-1,7|Frfire_rook_7:0,7|Fpfire_pawn_8:-6,6|Fpfire_pawn_9:-5,6|Fpfire_pawn_10:-4,6|Fpfire_pawn_11:-3,6|Fpfire_pawn_12:-1,5|Fpfire_pawn_14:0,6|Wrwater_rook_15:2,5|Wnwater_knight_16:2,4|Wbwater_bishop_17:-1,6|Wqwater_queen_18:2,2|Wkwater_king_19:2,1|Wbwater_bishop_20:2,0|Wnwater_knight_21:2,-1|Wrwater_rook_22:2,-2|Wpwater_pawn_23:1,-1|Wpwater_pawn_24:1,0|Wpwater_pawn_25:1,1|Wpwater_pawn_26:1,2|Wpwater_pawn_27:1,3|Wpwater_pawn_28:1,4|Wpwater_pawn_29:1,5|Nrnature_rook_30:0,-2|Nnnature_knight_31:-1,-1|Nbnature_bishop_32:-2,0|Nqnature_queen_33:-3,1|Nknature_king_34:-4,2|Nbnature_bishop_35:-5,3|Nnnature_knight_36:-6,4|Nrnature_rook_37:-7,5|Npnature_pawn_38:0,-1|Npnature_pawn_39:-1,0|Npnature_pawn_40:-2,1|Npnature_pawn_41:-3,2|Npnature_pawn_42:-4,4|Npnature_pawn_43:-5,4|Npnature_pawn_44:-6,5#2";

test.each([
  { legacyMate: false, eliminated: ["fire", "water"], gameOver: true },
  { legacyMate: true, eliminated: ["fire"], gameOver: false },
])(
  "Doppelmatt, alte Partie: $legacyMate",
  ({ legacyMate, eliminated, gameOver }) => {
    const game = load(DOUBLE_MATE);
    game.legacyMate = legacyMate;
    game.legacyDuel = true;
    game.handleCellClick(new Hex(-2, 0));
    const result = game.handleCellClick(new Hex(0, 2));
    expect([...game.eliminatedFactions]).toEqual(eliminated);
    expect(result?.gameOver ?? false).toBe(gameOver);
  },
);

test("fällt die erste Fraktion, darf sich die zweite im Duell noch wehren", () => {
  const game = load(DOUBLE_MATE);
  game.handleCellClick(new Hex(-2, 0));
  game.handleCellClick(new Hex(0, 2));
  expect([...game.eliminatedFactions]).toEqual(["fire"]);
  expect(game.isKingInCheck("water")).toBe(true);
  expect(game.isCheckmate("water")).toBe(false);
  expect(game.currentFaction).toBe("water");
});

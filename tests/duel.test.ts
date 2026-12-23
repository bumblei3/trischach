/** With two factions left, the weaker one may capture equal or higher value. */
import { describe, expect, test } from "vitest";
import { getAllActions } from "../js/ai-core.ts";
import { deserializeGame, serializeGameForWorker } from "../js/ai.ts";
import { generateBoard } from "../js/board.ts";
import { getCoachMessage } from "../js/coach.ts";
import { attackResult } from "../js/duel.ts";
import { duelThreats } from "../js/duel-threats.ts";
import { Game } from "../js/game.ts";
import { Hex } from "../js/hex.ts";
import {
  parseTSPN,
  reconstructGameFromTSPN,
  serializeGame,
} from "../js/replay.ts";
import { packGame, unpackGame } from "../js/saved-game.ts";
import type { Faction, IGame, PieceType } from "../js/types.ts";

/** Only the given pieces, as "faction type q,r". */
function setUp(pieces: string[], turn: Faction, out: Faction[]): Game {
  const game = new Game();
  game.init(generateBoard(), turn);
  for (const p of game.pieces) p.alive = false;
  for (const text of pieces) {
    const [faction, type, at] = text.split(" ");
    const [q, r] = at!.split(",").map(Number);
    const p = game.pieces.find(
      (x) => !x.alive && x.faction === faction && x.type === type,
    )!;
    p.alive = true;
    p.pos = new Hex(q!, r!);
  }
  game.eliminatedFactions = new Set(out);
  game._rebuildOccupiedMap();
  return game;
}

/** Fire is weaker than water. Its rook can take on 0,3 along the column. */
const duel = (target: PieceType, out: Faction[] = ["nature"]) =>
  setUp(
    [
      "fire king -5,6",
      "fire rook 0,5",
      "water king 2,4",
      `water ${target} 0,3`,
    ],
    "fire",
    out,
  );
const take = (game: Game) => {
  game.handleCellClick(new Hex(0, 5));
  return game.handleCellClick(new Hex(0, 3))!;
};

describe("Duell der letzten zwei", () => {
  test.each([
    ["queen", true],
    ["rook", true],
    ["bishop", false],
    ["pawn", false],
  ] as const)("Feuers Turm gegen Wassers %s: gewinnt %s", (type, wins) => {
    const result = take(duel(type));
    expect(result.rpsResult).toBe(wins ? "advantage" : "disadvantage");
    expect(result.defender!.alive).toBe(!wins);
    expect(result.piece!.alive).toBe(wins);
  });

  test("zu dritt, ohne Schere-Stein-Papier und in alten Partien wie bisher", () => {
    const three = duel("queen", []);
    expect(attackResult(three, ...fighters(three))).toBe("disadvantage");
    const old = duel("queen");
    old.legacyDuel = true;
    expect(attackResult(old, ...fighters(old))).toBe("disadvantage");
    const off = duel("pawn");
    off.rpsEnabled = false;
    expect(attackResult(off, ...fighters(off))).toBe("advantage");
  });

  test("der König schlägt weiter nichts, was ihn besiegt", () => {
    const game = setUp(
      ["fire king 0,5", "water king 2,4", "water queen 0,4"],
      "fire",
      ["nature"],
    );
    const king = game.getPieceAt(new Hex(0, 5))!;
    const { attacks } = game.getLegalMoves(king);
    expect(attacks.map((h) => h.key)).not.toContain("0,4");
  });

  test("die stärkere Seite schlägt weiter alles", () => {
    const game = duel("pawn");
    const [rook, pawn] = fighters(game);
    expect(attackResult(game, pawn, rook)).toBe("advantage");
    expect(
      attackResult(
        game,
        { ...rook, faction: "water" },
        { ...pawn, faction: "fire" },
      ),
    ).toBe("advantage");
  });

  test.each(["queen", "pawn"] as const)(
    "Computer und Worker rechnen beim Angriff auf %s wie das Spiel",
    (type) => {
      const game = duel(type);
      const copy = deserializeGame(
        JSON.parse(JSON.stringify(serializeGameForWorker(game as IGame))),
      );
      const outcome = (g: IGame) =>
        getAllActions(g, "fire").find((a) => a.target.key === "0,3")!.rps;
      const expected = take(duel(type)).rpsResult;
      expect([outcome(game as IGame), outcome(copy)]).toEqual([
        expected,
        expected,
      ]);
      const before = game.pieces.map((p) => `${p.id}${p.alive}${p.pos.key}`);
      const rook = game.getPieceAt(new Hex(0, 5))!;
      const undo = game.simulateMove(rook, new Hex(0, 3));
      expect(undo.defenderWasKilled).toBe(type === "queen");
      game.undoMove(undo);
      expect(game.pieces.map((p) => `${p.id}${p.alive}${p.pos.key}`)).toEqual(
        before,
      );
    },
  );

  test("der Hinweis erklärt beiden Seiten die Regel", () => {
    const game = duel("queen");
    expect(getCoachMessage(game).text).toContain("Du schlägst");
    game.currentFaction = "water";
    expect(getCoachMessage(game).text).toContain("Feuer");
    game.legacyDuel = true;
    expect(getCoachMessage(game).text).toBe("Wähle eine Figur");
  });

  test("Dateien bis 1.3 behalten die alte Regel, neue die neue", () => {
    const load = (version: string) =>
      reconstructGameFromTSPN(
        parseTSPN(`[Version "${version}"]\n\n*`),
        Game as never,
        generateBoard(),
      ).game as unknown as Game;
    for (const version of ["1.0", "1.1", "1.2", "1.3"]) {
      const old = load(version);
      expect(old.legacyDuel).toBe(true);
      expect(serializeGame(old as never)).toContain(`[Version "${version}"]`);
    }
    expect(load("1.4").legacyDuel).toBe(false);
  });

  test("ein alter Spielstand geht nur weiter, wenn er gleich ausgeht", () => {
    const game = duel("queen");
    game.graceMoves = 6;
    take(game);
    const saved = packGame(game)!;
    expect(saved.duel).toBe(1);
    expect(unpackGame(saved, duel("queen"))).toBe(true);
    expect(unpackGame({ ...saved, duel: undefined }, duel("queen"))).toBe(
      false,
    );
    expect(unpackGame({ ...saved, duel: undefined }, duel("pawn"))).toBe(true);
  });
});

function fighters(game: Game) {
  return [
    game.getPieceAt(new Hex(0, 5))!,
    game.getPieceAt(new Hex(0, 3))!,
  ] as const;
}

describe("Bedrohte Figuren im Duell", () => {
  const threats = (game: Game, faction: Faction) =>
    duelThreats(game as IGame, faction).map((h) => h.key);
  const at = new Hex(0, 3).key;

  test.each([
    ["queen", true],
    ["rook", true],
    ["bishop", false],
    ["pawn", false],
  ] as const)("Wassers %s vor Feuers Turm: markiert %s", (type, marked) => {
    expect(threats(duel(type), "water")).toEqual(marked ? [at] : []);
  });

  test("nur im Duell und nur für die überlegene Fraktion", () => {
    expect(threats(duel("queen"), "fire")).toEqual([]);
    expect(threats(duel("queen", []), "water")).toEqual([]);
    const legacy = duel("queen");
    legacy.legacyDuel = true;
    expect(threats(legacy, "water")).toEqual([]);
    const noRps = duel("queen");
    noRps.rpsEnabled = false;
    expect(threats(noRps, "water")).toEqual([]);
  });

  test("die Hinweiszeile verweist auf die Markierung", () => {
    const game = duel("queen");
    game.currentFaction = "water";
    const text = (duelThreats: number) =>
      getCoachMessage({
        state: game.state,
        currentFaction: game.currentFaction,
        rpsEnabled: game.rpsEnabled,
        selectedPiece: null,
        validMoves: [],
        validAttacks: [],
        isKingInCheck: () => false,
        getPieceAt: (h) => game.getPieceAt(h),
        eliminatedFactions: game.eliminatedFactions,
        duelThreats,
      }).text;
    expect(text(1)).toContain("mit !");
    expect(text(0)).not.toContain("mit !");
  });
});

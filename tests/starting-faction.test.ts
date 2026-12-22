import { beforeEach, describe, expect, test, vi } from "vitest";
import { generateBoard } from "../js/board.ts";
import { Game } from "../js/game.ts";
import {
  parseTSPN,
  reconstructGameFromTSPN,
  serializeGame,
} from "../js/replay.ts";
import { loadNextStarter, saveNextStarter } from "../js/starting-faction.ts";
import type { Faction } from "../js/types.ts";

describe("Startspieler wechselt", () => {
  beforeEach(() => localStorage.clear());

  test("Feuer, Wasser, Natur und wieder Feuer", () => {
    const seen: Faction[] = [];
    for (let i = 0; i < 4; i++) {
      seen.push(loadNextStarter());
      saveNextStarter(seen[i]!);
    }
    expect(seen).toEqual(["fire", "water", "nature", "fire"]);
  });

  test("unbekannter oder gesperrter Speicher: Feuer beginnt", () => {
    localStorage.setItem("trischach-next-starter", "erde");
    expect(loadNextStarter()).toBe("fire");
    const blocked = () => {
      throw new Error("SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    try {
      expect(loadNextStarter()).toBe("fire");
      expect(() => saveNextStarter("fire")).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test.each(["fire", "water", "nature"] as Faction[])(
    "%s beginnt, auch in der Wiedergabe",
    (start) => {
      const game = new Game();
      game.init(generateBoard(), start);
      expect(game.currentFaction).toBe(start);
      const piece = game.pieces.find(
        (p) => p.faction === start && game.getLegalMoves(p).moves.length > 0,
      )!;
      game.handleCellClick(piece.pos);
      game.handleCellClick(game.validMoves[0]!);

      const tspn = serializeGame(game as never);
      expect(tspn).toContain(`[Start "${start}"]`);
      const { controller } = reconstructGameFromTSPN(
        parseTSPN(tspn),
        Game as unknown as Parameters<typeof reconstructGameFromTSPN>[1],
        generateBoard(),
      );
      expect(controller.states[0]!.currentFaction).toBe(start);
      expect(controller.states[1]!.currentFaction).toBe(game.currentFaction);
      expect(
        controller.states[1]!.pieces.find((p) => p.id === piece.id)!.pos,
      ).toEqual({ q: piece.pos.q, r: piece.pos.r });
    },
  );
});

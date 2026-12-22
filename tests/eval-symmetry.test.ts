import { describe, test, expect } from "vitest";
import {
  evaluateBoard,
  evaluatePawnStructure,
  getPSTValue,
  hexDistFromCenter,
  pawnAdvance,
  pawnStepsLeft,
  pawnFile,
} from "../js/ai-core.ts";
import { FACTION, generateBoard } from "../js/board.ts";
import { Game } from "../js/game.ts";
import { Hex } from "../js/hex.ts";
import {
  createInitialPieces,
  getValidMoves,
  isPromotionCell,
  Piece,
  PIECE_TYPE,
} from "../js/pieces.ts";
import type { Faction, PieceType } from "../js/types.ts";

/** Turns the board by a third: Fire's side becomes Water's, then Nature's. */
const turn = (h: Hex): Hex => new Hex(h.r - 5, 5 - h.q - h.r);
const NEXT = {
  [FACTION.FIRE]: FACTION.WATER,
  [FACTION.WATER]: FACTION.NATURE,
  [FACTION.NATURE]: FACTION.FIRE,
} as Record<Faction, Faction>;

describe("Bewertung behandelt alle drei Fraktionen gleich", () => {
  const cells = generateBoard();

  test("die Drehung bildet das Brett auf sich selbst ab", () => {
    const keys = [...cells.keys()].sort();
    expect([...cells.values()].map((c) => turn(c.hex).key).sort()).toEqual(
      keys,
    );
    for (const c of cells.values()) {
      if (c.faction) {
        expect(cells.get(turn(c.hex).key)?.faction).toBe(NEXT[c.faction]);
      }
      expect(hexDistFromCenter(turn(c.hex))).toBeCloseTo(
        hexDistFromCenter(c.hex),
      );
    }
  });

  test("alle Fraktionen stehen am Start gedreht gleich", () => {
    const setup = createInitialPieces();
    const at = (h: Hex) => setup.find((p) => p.pos.equals(h));
    for (const p of setup) {
      const partner = at(turn(p.pos));
      expect(partner?.type).toBe(p.type);
      expect(partner?.faction).toBe(NEXT[p.faction]);
    }
  });

  test("alle Fraktionen wandeln auf gedrehten Feldern um, wo es nicht weitergeht", () => {
    const pawn = (f: Faction, h: Hex) => new Piece(PIECE_TYPE.PAWN, f, h);
    const goals: string[] = [];
    for (const { hex } of cells.values()) {
      const fire = isPromotionCell(pawn(FACTION.FIRE, hex), hex);
      const w = turn(hex);
      const n = turn(w);
      expect(isPromotionCell(pawn(FACTION.WATER, w), w)).toBe(fire);
      expect(isPromotionCell(pawn(FACTION.NATURE, n), n)).toBe(fire);
      if (fire) {
        goals.push(hex.key);
      } else if (hex.r < 7) {
        // Nowhere else may a pawn run out of board.
        const { moves } = getValidMoves(
          pawn(FACTION.FIRE, hex),
          cells,
          new Map(),
        );
        expect(moves.length).toBeGreaterThan(0);
      }
    }
    // Both rival back rows: eight cells each.
    expect(goals).toHaveLength(16);
  });

  test("Schritte bis zur Umwandlung stimmen mit den Zügen überein", () => {
    const rows = [...cells.values()].map(({ hex }) => hex);
    for (const f of [FACTION.FIRE, FACTION.WATER, FACTION.NATURE]) {
      for (const hex of rows) {
        const at = (h: Hex) => new Piece(PIECE_TYPE.PAWN, f, h);
        const left = pawnStepsLeft(at(hex));
        // Pawns never stand behind their own starting row.
        if (left <= 0 || pawnAdvance(at(hex)) < 0) continue;
        const { moves } = getValidMoves(at(hex), cells, new Map());
        const next = moves
          .filter((m) => hex.distance(m) === 1)
          .map((m) => (isPromotionCell(at(m), m) ? 0 : pawnStepsLeft(at(m))));
        if (next.length > 0) expect(Math.min(...next)).toBe(left - 1);
      }
    }
  });

  test("jede Figur ist auf jedem gedrehten Feld gleich viel wert", () => {
    for (const type of Object.values(PIECE_TYPE) as PieceType[]) {
      for (const c of cells.values()) {
        const fire = new Piece(type, FACTION.FIRE, c.hex);
        const water = new Piece(type, FACTION.WATER, turn(c.hex));
        const nature = new Piece(type, FACTION.NATURE, turn(turn(c.hex)));
        expect(getPSTValue(water)).toBeCloseTo(getPSTValue(fire));
        expect(getPSTValue(nature)).toBeCloseTo(getPSTValue(fire));
      }
    }
  });

  test("Grundstellung ist ausgeglichen, Bauern gelten nicht als doppelt", () => {
    const game = new Game();
    game.init(generateBoard());
    const [fire, water, nature] = [
      FACTION.FIRE,
      FACTION.WATER,
      FACTION.NATURE,
    ].map((f) => evaluateBoard(game, f));
    expect(water).toBeCloseTo(fire!);
    expect(nature).toBeCloseTo(fire!);
    for (const f of [FACTION.FIRE, FACTION.WATER, FACTION.NATURE]) {
      const pawns = game.pieces.filter(
        (p) => p.faction === f && p.type === "pawn",
      );
      expect(pawns.map(pawnAdvance)).toEqual(Array(7).fill(0));
      expect(new Set(pawns.map(pawnFile)).size).toBe(7);
      expect(evaluatePawnStructure(pawns, f)).toBe(59); // 35 für 7 verbundene, 24 für Randnähe
    }
  });
});

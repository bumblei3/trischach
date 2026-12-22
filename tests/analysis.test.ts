/**
 * Analysis helpers — formatEvalScore / formatEngineMove / analyzePosition.
 */
import { expect, test, describe, beforeEach } from "vitest";
import {
  analyzePosition,
  relativeScore,
  formatEngineMove,
  formatEvalScore,
  renderAnalysisToHTML,
} from "../js/analysis.ts";
import { Game } from "../js/game.ts";
import { generateBoard, FACTION } from "../js/board.ts";
import { setAIDepth, getAIDepth } from "../js/ai.ts";
import { calculateBestMove } from "../js/ai-core.ts";
import type { AIAction, Faction } from "../js/types.ts";
import { Hex } from "../js/hex.ts";
import { Piece, PIECE_TYPE } from "../js/pieces.ts";

describe("formatEvalScore", () => {
  test("labels decisive scores as mate", () => {
    expect(formatEvalScore(6000)).toBe("Matt+");
    expect(formatEvalScore(-6000)).toBe("Matt−");
  });

  test("formats mid-range scores with sign", () => {
    expect(formatEvalScore(25)).toBe("+2.5");
    expect(formatEvalScore(-12)).toBe("-1.2");
    expect(formatEvalScore(0)).toBe("0.0");
  });

  test("non-finite scores render as the neutral dash, not Infinity/NaN", () => {
    expect(formatEvalScore(Number.POSITIVE_INFINITY)).toBe("–");
    expect(formatEvalScore(Number.NEGATIVE_INFINITY)).toBe("–");
    expect(formatEvalScore(Number.NaN)).toBe("–");
  });
});

describe("formatEngineMove", () => {
  test("formats piece moves with capture marker", () => {
    const action = {
      piece: {
        type: "queen",
        pos: { q: 0, r: 0 },
      },
      target: new Hex(1, 2),
      type: "attack",
    } as unknown as AIAction;
    expect(formatEngineMove(action)).toBe("Q0,0x1,2");
  });

  test("formats pawn non-captures without letter", () => {
    const action = {
      piece: {
        type: "pawn",
        pos: { q: -1, r: 2 },
      },
      target: new Hex(0, 3),
      type: "move",
    } as unknown as AIAction;
    expect(formatEngineMove(action)).toBe("-1,2-0,3");
  });
});

describe("analyzePosition", () => {
  beforeEach(() => {
    setAIDepth(3);
  });

  test("a living opponent more or less does not read as mate", () => {
    const game = new Game();
    game.init(generateBoard());
    expect(analyzePosition(game, 1).scoreLabel).not.toContain("Matt");

    game.eliminatedFactions.add(FACTION.NATURE);
    for (const p of game.pieces) {
      if (p.faction === FACTION.NATURE) p.alive = false;
    }
    game._rebuildOccupiedMap();
    expect(analyzePosition(game, 1).scoreLabel).not.toContain("Matt");
  });

  test("losing the queen lowers the score, taking one raises it", () => {
    const game = new Game();
    game.init(generateBoard());
    const base = relativeScore(game, FACTION.FIRE);
    const without = (faction: string): number => {
      const queen = game.pieces.find(
        (p) => p.faction === faction && p.type === "queen",
      )!;
      queen.alive = false;
      const score = relativeScore(game, FACTION.FIRE);
      queen.alive = true;
      return score;
    };
    expect(without(FACTION.FIRE)).toBeLessThan(base);
    expect(without(FACTION.WATER)).toBeGreaterThan(base);
  });

  test("game-over positions short-circuit: zero score, no move, gameOver flag", () => {
    const game = new Game();
    game.init(generateBoard());
    // Eliminate two factions so only FIRE remains -> game over sweep applies.
    game.eliminatedFactions.add(FACTION.WATER);
    game.eliminatedFactions.add(FACTION.NATURE);
    game.state = "game_over";

    const result = analyzePosition(game, 1);
    expect(result.gameOver).toBe(true);
    expect(result.staticScore).toBe(0);
    expect(result.scoreLabel).toBe("Partie beendet");
    expect(result.bestMove).toBeNull();
    expect(result.san).toBeNull();
    expect(result.depth).toBe(0);
  });

  test("renderAnalysisToHTML: game-over variant renders the finished marker", () => {
    const html = renderAnalysisToHTML({
      faction: FACTION.FIRE,
      staticScore: 0,
      scoreLabel: "Partie beendet",
      bestMove: null,
      san: null,
      depth: 0,
      pv: [],
      rpsExplanation: null,
      gameOver: true,
    });
    expect(html).toContain("Partie beendet");
    // no engine recommendation in a finished game
    expect(html).not.toContain("analysis-san");
  });

  test("renderAnalysisToHTML: with SAN it embeds the move, PV and RPS blocks", () => {
    const html = renderAnalysisToHTML({
      faction: FACTION.FIRE,
      staticScore: 12,
      scoreLabel: "+1.2",
      bestMove: {} as AIAction,
      san: "Dame, f3",
      depth: 2,
      pv: ["Dame, f3", "Turm, a4"],
      rpsExplanation: "Feuer schlägt Natur",
      gameOver: false,
    });
    expect(html).toContain("analysis-san");
    expect(html).toContain("Dame, f3");
    expect(html).toContain("analysis-pv");
    // PV entries joined by the arrow separator
    expect(html).toContain("analysis-pv-sep");
    expect(html).toContain("analysis-rps");
    expect(html).toContain("Feuer schlägt Natur");
    // score label + faction + depth are shown
    expect(html).toContain("+1.2");
    expect(html).toContain("d2");
  });

  test("renderAnalysisToHTML: empty PV omits the pv block, missing RPS omits the rps block", () => {
    const html = renderAnalysisToHTML({
      faction: FACTION.WATER,
      staticScore: -5,
      scoreLabel: "-0.5",
      bestMove: {} as AIAction,
      san: "Läufer, c2",
      depth: 1,
      pv: [],
      rpsExplanation: null,
      gameOver: false,
    });
    expect(html).toContain("analysis-san");
    expect(html).not.toContain("analysis-pv");
    expect(html).not.toContain("analysis-rps");
  });

  test("renderAnalysisToHTML escapes HTML in user-influenced strings (XSS-safe)", () => {
    const html = renderAnalysisToHTML({
      faction: FACTION.FIRE,
      staticScore: 1,
      scoreLabel: "<img src=x onerror=alert(1)>",
      bestMove: {} as AIAction,
      san: "<script>alert(2)</script>",
      depth: 1,
      pv: [],
      rpsExplanation: '"><svg onload=alert(3)>',
      gameOver: false,
    });
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<svg");
  });

  test("renderAnalysisToHTML: no-SAN fallback renders eval-only markup", () => {
    const html = renderAnalysisToHTML({
      faction: FACTION.NATURE,
      staticScore: 3,
      scoreLabel: "+0.3",
      bestMove: null,
      san: null,
      depth: 2,
      pv: [],
      rpsExplanation: null,
      gameOver: false,
    });
    expect(html).toContain("kein Zug");
    expect(html).toContain("+0.3");
    expect(html).not.toContain("analysis-san");
  });

  test("returns analysis for the starting position", () => {
    const game = new Game();
    game.init(generateBoard());
    const result = analyzePosition(game, 1);
    expect(result.gameOver).toBe(false);
    expect(result.faction).toBe(FACTION.FIRE);
    expect(typeof result.staticScore).toBe("number");
    expect(result.scoreLabel.length).toBeGreaterThan(0);
    // At depth 1 the engine should still find a legal move from the start.
    expect(result.bestMove).not.toBeNull();
    expect(result.san).toMatch(/,/);
    expect(result.depth).toBe(1);
    // New: PV line and RPS explanation are populated.
    expect(Array.isArray(result.pv)).toBe(true);
    expect(result.pv.length).toBeGreaterThanOrEqual(1);
    expect(typeof result.rpsExplanation).toBe("string");
    expect(result.rpsExplanation!.length).toBeGreaterThan(0);
  });

  test("does not mutate the game state while building the PV", () => {
    const game = new Game();
    game.init(generateBoard());
    const before = JSON.stringify(
      game.getAlivePieces().map((p) => [p.id, p.pos.q, p.pos.r, p.alive]),
    );
    analyzePosition(game, 3);
    const after = JSON.stringify(
      game.getAlivePieces().map((p) => [p.id, p.pos.q, p.pos.r, p.alive]),
    );
    expect(after).toBe(before);
    // Side to move must be unchanged too.
    expect(game.currentFaction).toBe(FACTION.FIRE);
  });

  test("PV has multiple plies at higher depth from a midgame position", () => {
    const game = new Game();
    game.init(generateBoard());
    // Advance a few plies so there is a real tactical tree.
    // Use the real Game API (handleCellClick) to keep the Game-class state
    // consistent — ai-core simulateMove does not sync the Game-class internals.
    setAIDepth(2);
    for (let i = 0; i < 5; i++) {
      const mv = calculateBestMove(game, game.currentFaction as Faction);
      if (!mv) break;
      game.handleCellClick(mv.piece.pos);
      game.handleCellClick(mv.target);
      if (game.pendingPromotion) game.completePromotion("queen");
    }
    const result = analyzePosition(game, 2);
    expect(result.pv.length).toBeGreaterThanOrEqual(2);
    result.pv.forEach((m) => expect(m).toMatch(/,/));
  });

  test("restores AI depth after analysis", () => {
    setAIDepth(3);
    const game = new Game();
    game.init(generateBoard());
    analyzePosition(game, 1);
    expect(getAIDepth()).toBe(3);
  });

  test("PV stops after the first ply when the next faction has no legal move", () => {
    const game = new Game();
    game.init(generateBoard());
    game.rpsEnabled = false;
    // Water king cornered at (7,-7): stalemated (verified in
    // game-state.test.ts). After Fire's simulated move the PV search asks
    // Water for a move, calculateBestMove returns null, and the line must
    // stop at one ply instead of looping or crashing.
    const firePawn = new Piece(PIECE_TYPE.PAWN, FACTION.FIRE, new Hex(0, 4));
    game.pieces = [
      new Piece(PIECE_TYPE.KING, FACTION.WATER, new Hex(7, -7)),
      new Piece(PIECE_TYPE.KING, FACTION.FIRE, new Hex(0, 5)),
      new Piece(PIECE_TYPE.KING, FACTION.NATURE, new Hex(-3, 3)),
      firePawn,
    ];
    game._rebuildOccupiedMap();
    game.currentFactionIdx = 0;
    game.currentFaction = FACTION.FIRE;
    game.state = "select_piece";

    expect(game.isStalemate(FACTION.WATER)).toBe(true);
    const result = analyzePosition(game, 2);
    expect(result.bestMove).not.toBeNull();
    expect(result.pv).toHaveLength(1);
    // Simulate/undo round-trip must leave the game untouched.
    expect(`${firePawn.pos.q},${firePawn.pos.r}`).toBe("0,4");
    expect(game.currentFaction).toBe(FACTION.FIRE);
  });
});

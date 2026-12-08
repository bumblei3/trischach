/**
 * ai-core-coverage.test.ts — contract tests for exported ai-core helpers
 * and entry points that no other test file exercised (measured via
 * coverage-final.json: tie-break/personality getters, TT probe/store/stats,
 * isCheckEscape, progressPenalty, calculateTimeBudget branches, SEE edges,
 * the paranoid-adversarial entry point used by the bench, parallel-search
 * fallbacks, TT-hit reconstruction fallbacks, book-move handling in
 * calculateBestMove, kingmaker/reply helpers, and a few
 * evaluateBoard terms). Assertions encode observed contracts (probed
 * values), not just line coverage.
 */
import { describe, test, expect, beforeEach, afterEach, vi } from "vitest";
import { Game } from "../js/game.ts";
import { generateBoard, FACTION } from "../js/board.ts";
import { PIECE_TYPE, Piece } from "../js/pieces.ts";
import { Hex } from "../js/hex.ts";
import { pickBookMove } from "../js/opening-book.ts";
import type { AIAction, Faction, PieceType } from "../js/types.ts";
import {
  calculateBestMove,
  calculateBestMoveParallel,
  searchRootSubset,
  beginSearch,
  calculateTimeBudget,
  setAITimeLimit,
  setTieBreakMode,
  getTieBreakMode,
  getPersonalities,
  getAIPersonalities,
  setPersonality,
  getPersonality,
  ttClear,
  ttStats,
  nodesSearched,
  ttStore,
  ttProbe,
  ttNewSearch,
  isCheckEscape,
  getCheckEscapeType,
  evaluatePawnStructure,
  evaluateEndgame,
  isActionReversal,
  progressPenalty,
  resultHexKey,
  REVERSAL_PENALTY,
  SEEN_POSITION_PENALTY,
  computeZobristHash,
  minimax,
  minimaxAdversarial,
  iterativeDeepening,
  iterativeDeepeningAdversarial,
  FUTILITY_MARGINS,
  PROBCUT_MARGIN,
  setAIDepth,
  quickSee,
  see,
  getSeeValue,
  evaluateBoard,
  getAllActions,
  rebuildOccupiedMap,
  kingmakerTerm,
  replyFaction,
  captureReplyPenalty,
  KINGMAKER_RPS_LOSS,
  KINGMAKER_RPS_WIN,
  GAME_WIN_SCORE,
} from "../js/ai-core.ts";

// Keep synchronous searches shallow (same pattern as ai-features.test.ts).
setAIDepth(2);

// Book lookups stubbed (real implementation spread through) so the
// book-move handling in calculateBestMove can be driven deterministically.
vi.mock("../js/opening-book.ts", async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    pickBookMove: vi.fn(() => null),
  };
});
const mockPickBookMove = vi.mocked(pickBookMove);

function startGame(): Game {
  const g = new Game();
  g.init(generateBoard());
  return g;
}

function piece(type: PieceType, faction: Faction, q: number, r: number): Piece {
  return new Piece(type, faction, new Hex(q, r));
}

function customGame(pieces: Piece[], current: Faction = FACTION.FIRE): Game {
  const g = startGame();
  g.pieces = pieces;
  g._rebuildOccupiedMap();
  g.currentFaction = current;
  g.rpsEnabled = false;
  return g;
}

function isLegalAction(
  game: Game,
  faction: Faction,
  mv: AIAction | null,
): boolean {
  if (!mv) return false;
  return getAllActions(game, faction).some(
    (a) => a.piece.id === mv.piece.id && a.target.equals(mv.target),
  );
}

/** A Map whose get() always reports `visits` seen positions. */
function alwaysSeenHistory(visits: number): Map<string, number> {
  const m = new Map<string, number>();
  Object.defineProperty(m, "get", { value: () => visits });
  return m;
}

beforeEach(() => {
  mockPickBookMove.mockClear();
});

// ─── Tie-break mode ────────────────────────────────────────────────

describe("ai-core: tie-break mode", () => {
  afterEach(() => setTieBreakMode(true));

  test("deterministic by default; setter/getter round-trip", () => {
    expect(getTieBreakMode()).toBe(true);
    setTieBreakMode(false);
    expect(getTieBreakMode()).toBe(false);
    setTieBreakMode(true);
    expect(getTieBreakMode()).toBe(true);
  });

  test("random tie-break mode still returns a legal greedy move", () => {
    const g = startGame();
    setTieBreakMode(false);
    const mv = calculateBestMove(g, FACTION.FIRE);
    expect(mv).not.toBeNull();
    expect(isLegalAction(g, FACTION.FIRE, mv)).toBe(true);
  });

  test("deterministic mode is reproducible across calls", () => {
    const g = startGame();
    setTieBreakMode(true);
    const a = calculateBestMove(g, FACTION.FIRE);
    const b = calculateBestMove(g, FACTION.FIRE);
    expect(a?.piece.id).toBe(b?.piece.id);
    expect(a?.target.equals(b!.target)).toBe(true);
  });
});

// ─── Personalities ─────────────────────────────────────────────────

describe("ai-core: personality getters", () => {
  afterEach(() => setPersonality("balanced"));

  test("getPersonalities lists every profile with German name/description", () => {
    const list = getPersonalities();
    expect(list.length).toBeGreaterThanOrEqual(4);
    const keys = list.map((p) => p.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const p of list) {
      expect(p.name.length).toBeGreaterThan(0);
      expect(p.description.length).toBeGreaterThan(0);
    }
    expect(keys).toContain("balanced");
  });

  test("getAIPersonalities is the same view as getPersonalities", () => {
    expect(getAIPersonalities()).toEqual(getPersonalities());
  });

  test("every listed key is accepted by setPersonality", () => {
    for (const p of getPersonalities()) {
      expect(setPersonality(p.key)).toBe(true);
      expect(getPersonality()).toBe(p.key);
    }
  });
});

// ─── Transposition table ───────────────────────────────────────────

describe("ai-core: transposition table", () => {
  const mv = {
    pieceId: "fire-king-1",
    targetKey: "1,0",
    type: "move" as const,
  };

  beforeEach(() => ttClear());

  test("empty table reports zeroed stats with 0% hit rate", () => {
    const s = ttStats();
    expect(s.used).toBe(0);
    expect(s.size).toBeGreaterThan(0);
    expect(s.loadFactor).toBe("0.0%");
    expect(s.stores).toBe(0);
    expect(s.hitRate).toBe("0%");
  });

  test("exact store then probe returns score and stored move", () => {
    ttStore(12345n, 3, 777, "exact", mv);
    const s = ttStats();
    expect(s.used).toBe(1);
    expect(s.stores).toBe(1);
    // stores > 0 flips the hitRate format branch (0 hits yet).
    expect(s.hitRate).toBe("0.0%");
    const hit = ttProbe(12345n, 2, -Infinity, Infinity);
    expect(hit).not.toBeNull();
    expect(hit).toMatchObject({ score: 777, flag: "exact" });
  });

  test("probe deeper than stored depth returns bounds, not a hit", () => {
    ttStore(12345n, 3, 777, "exact", mv);
    const res = ttProbe(12345n, 5, -1000, 1000);
    expect(res).toMatchObject({ alpha: -1000, beta: 1000 });
    expect(res).toMatchObject({ bestMove: mv });
  });

  test("lower-bound entry raises alpha; upper-bound entry lowers beta", () => {
    ttStore(999n, 3, 500, "lower", mv);
    expect(ttProbe(999n, 2, 0, 1000)).toMatchObject({ alpha: 500, beta: 1000 });
    ttStore(555n, 3, 500, "upper", mv);
    expect(ttProbe(555n, 2, 0, 1000)).toMatchObject({ alpha: 0, beta: 500 });
  });

  test("lower bound past beta cuts off with the stored score", () => {
    ttStore(999n, 3, 500, "lower", mv);
    expect(ttProbe(999n, 2, 0, 400)).toMatchObject({
      score: 500,
      flag: "lower",
    });
  });

  test("unknown hash probes to null", () => {
    expect(ttProbe(424242n, 1, -Infinity, Infinity)).toBeNull();
  });

  test("storing into an occupied slot counts a collision", () => {
    const size = BigInt(ttStats().size);
    ttStore(7n, 3, 10, "exact", mv);
    ttStore(7n + size, 3, 20, "exact", mv); // same slot index
    expect(ttStats().collisions).toBe(1);
  });

  test("age sweep evicts stale entries", () => {
    ttStore(7n, 3, 10, "exact", mv);
    for (let i = 0; i < 40; i++) ttNewSearch();
    expect(ttStats().used).toBe(0);
  });
});

// ─── Check escape ──────────────────────────────────────────────────

describe("ai-core: isCheckEscape / getCheckEscapeType", () => {
  function rookCheckGame(): Game {
    return customGame([
      piece(PIECE_TYPE.KING, FACTION.FIRE, 0, 0),
      piece(PIECE_TYPE.ROOK, FACTION.WATER, 0, 3),
      piece(PIECE_TYPE.KING, FACTION.NATURE, -2, 2),
    ]);
  }
  const act = (
    p: Piece,
    q: number,
    r: number,
    type: "move" | "attack" = "move",
  ): AIAction => ({
    piece: p,
    target: new Hex(q, r),
    type,
    rps: "neutral",
  });

  test("not in check: no escape, type 0", () => {
    const g = customGame([
      piece(PIECE_TYPE.KING, FACTION.FIRE, 0, 0),
      piece(PIECE_TYPE.KING, FACTION.WATER, 2, -2),
    ]);
    const king = g.pieces[0]!;
    expect(isCheckEscape(g, FACTION.FIRE, act(king, 1, 0))).toBe(false);
    expect(getCheckEscapeType(g, FACTION.FIRE, act(king, 1, 0))).toBe(0);
  });

  test("king stepping off the rook file escapes; staying on it does not", () => {
    const g = rookCheckGame();
    const king = g.pieces.find(
      (p) => p.type === "king" && p.faction === "fire",
    )!;
    expect(isCheckEscape(g, FACTION.FIRE, act(king, 1, 0))).toBe(true);
    expect(isCheckEscape(g, FACTION.FIRE, act(king, 0, 1))).toBe(false);
    expect(getCheckEscapeType(g, FACTION.FIRE, act(king, 1, 0))).toBe(2);
    // isCheckEscape simulates and undoes: the real position is untouched.
    expect(king.pos.equals(new Hex(0, 0))).toBe(true);
  });

  test("capturing the checker is escape type 3", () => {
    const g = customGame([
      piece(PIECE_TYPE.KING, FACTION.FIRE, 0, 0),
      piece(PIECE_TYPE.QUEEN, FACTION.WATER, 1, 0),
      piece(PIECE_TYPE.ROOK, FACTION.FIRE, 1, -1),
      piece(PIECE_TYPE.KING, FACTION.NATURE, -2, 2),
    ]);
    const rook = g.pieces.find((p) => p.type === "rook")!;
    const capture = act(rook, 1, 0, "attack");
    expect(isCheckEscape(g, FACTION.FIRE, capture)).toBe(true);
    expect(getCheckEscapeType(g, FACTION.FIRE, capture)).toBe(3);
  });

  test("capturing a non-checker is not an escape (type 0)", () => {
    const g = customGame([
      piece(PIECE_TYPE.KING, FACTION.FIRE, 0, 0),
      piece(PIECE_TYPE.ROOK, FACTION.WATER, 0, 3),
      piece(PIECE_TYPE.PAWN, FACTION.WATER, 2, -1),
      piece(PIECE_TYPE.ROOK, FACTION.FIRE, 2, 0),
    ]);
    const rook = g.pieces.find(
      (p) => p.type === "rook" && p.faction === "fire",
    )!;
    expect(
      getCheckEscapeType(g, FACTION.FIRE, act(rook, 2, -1, "attack")),
    ).toBe(0);
  });

  test("blocking the line between king and rook is escape type 1", () => {
    const g = customGame([
      piece(PIECE_TYPE.KING, FACTION.FIRE, 0, 0),
      piece(PIECE_TYPE.ROOK, FACTION.WATER, 0, 3),
      piece(PIECE_TYPE.PAWN, FACTION.FIRE, 1, 1),
      piece(PIECE_TYPE.KING, FACTION.NATURE, -2, 2),
    ]);
    const pawn = g.pieces.find((p) => p.type === "pawn")!;
    const block = act(pawn, 0, 1);
    expect(isCheckEscape(g, FACTION.FIRE, block)).toBe(true);
    expect(getCheckEscapeType(g, FACTION.FIRE, block)).toBe(1);
  });

  test("target on the king square is not a block (zero direction)", () => {
    const g = rookCheckGame();
    g.pieces.push(piece(PIECE_TYPE.PAWN, FACTION.FIRE, 1, 1));
    g._rebuildOccupiedMap();
    const pawn = g.pieces.find((p) => p.type === "pawn")!;
    expect(getCheckEscapeType(g, FACTION.FIRE, act(pawn, 0, 0))).toBe(0);
  });
});

// ─── Progress penalty / resultHexKey ───────────────────────────────

describe("ai-core: progressPenalty", () => {
  function reversalGame(): { g: Game; reverse: AIAction } {
    const g = startGame();
    const fire = g.getAlivePieces().find((p) => p.faction === FACTION.FIRE)!;
    const from = new Hex(fire.pos.q, fire.pos.r);
    const cells = [...(g.boardCells?.keys() ?? [])];
    const toKey = cells.find((k) => k !== from.key)!;
    const [tq, tr] = toKey.split(",").map(Number) as [number, number];
    const to = new Hex(tq, tr);
    g.moveHistory.push({ action: "move", piece: fire, from, to });
    fire.pos = to;
    rebuildOccupiedMap(g);
    return {
      g,
      reverse: { piece: fire, target: from, type: "move", rps: "neutral" },
    };
  }

  test("quiet reversing move pays REVERSAL_PENALTY; a capture does not", () => {
    const { g, reverse } = reversalGame();
    expect(progressPenalty(g, reverse, false)).toBe(REVERSAL_PENALTY);
    expect(progressPenalty(g, reverse, true)).toBe(0);
  });

  test("no reversal and no seen history: zero penalty", () => {
    const g = startGame();
    const fire = g.getAlivePieces().find((p) => p.faction === FACTION.FIRE)!;
    const quiet: AIAction = {
      piece: fire,
      target: new Hex(0, 1),
      type: "move",
      rps: "neutral",
    };
    expect(progressPenalty(g, quiet, false)).toBe(0);
  });

  test("seen position pays SEEN_POSITION_PENALTY per visit (quiet only)", () => {
    const g = startGame();
    (
      g as unknown as { _positionHistory: Map<string, number> }
    )._positionHistory = alwaysSeenHistory(3);
    const fire = g.getAlivePieces().find((p) => p.faction === FACTION.FIRE)!;
    const quiet: AIAction = {
      piece: fire,
      target: new Hex(0, 1),
      type: "move",
      rps: "neutral",
    };
    expect(progressPenalty(g, quiet, false)).toBe(SEEN_POSITION_PENALTY * 3);
    expect(progressPenalty(g, quiet, true)).toBe(0);
  });
});

describe("ai-core: resultHexKey edges", () => {
  test("undefined/null/empty/number inputs coerce to null", () => {
    expect(resultHexKey(undefined)).toBeNull();
    expect(resultHexKey(null as never)).toBeNull();
    expect(resultHexKey({} as never)).toBeNull();
    expect(resultHexKey(42 as never)).toBeNull();
  });

  test("plain {key} objects win; negative string coords pass through", () => {
    expect(resultHexKey({ key: "5,-1" } as never)).toBe("5,-1");
    expect(resultHexKey("-3,4")).toBe("-3,4");
  });
});

// ─── Time budget ───────────────────────────────────────────────────

describe("ai-core: calculateTimeBudget", () => {
  beforeEach(() => setAITimeLimit(5000));
  afterEach(() => setAITimeLimit(200));

  test("few legal moves adds 150ms", () => {
    const few = customGame([
      piece(PIECE_TYPE.KING, FACTION.FIRE, 0, 0),
      piece(PIECE_TYPE.KING, FACTION.WATER, 2, -2),
      piece(PIECE_TYPE.KING, FACTION.NATURE, -2, 2),
    ]);
    expect(getAllActions(few, FACTION.FIRE).length).toBeLessThan(5);
    // <=8 pieces tier (600) + 150 for <5 legal moves.
    expect(calculateTimeBudget(few)).toBe(750);
  });

  test("king in check adds another 150ms over the same position unaligned", () => {
    const aligned = customGame([
      piece(PIECE_TYPE.KING, FACTION.FIRE, 0, 0),
      piece(PIECE_TYPE.QUEEN, FACTION.WATER, 2, 0),
      piece(PIECE_TYPE.KING, FACTION.NATURE, -2, 2),
    ]);
    const unaligned = customGame([
      piece(PIECE_TYPE.KING, FACTION.FIRE, 0, 0),
      piece(PIECE_TYPE.QUEEN, FACTION.WATER, 2, 1),
      piece(PIECE_TYPE.KING, FACTION.NATURE, -2, 2),
    ]);
    expect(calculateTimeBudget(aligned) - calculateTimeBudget(unaligned)).toBe(
      150,
    );
  });

  test("more than 40 legal moves subtracts 50ms", () => {
    const g = customGame([
      piece(PIECE_TYPE.KING, FACTION.FIRE, 0, 0),
      piece(PIECE_TYPE.QUEEN, FACTION.FIRE, -3, 1),
      piece(PIECE_TYPE.QUEEN, FACTION.FIRE, 1, 2),
      piece(PIECE_TYPE.QUEEN, FACTION.FIRE, -1, -3),
      piece(PIECE_TYPE.KING, FACTION.WATER, 2, -2),
      piece(PIECE_TYPE.KING, FACTION.NATURE, -2, 2),
    ]);
    expect(getAllActions(g, FACTION.FIRE).length).toBeGreaterThan(40);
    // <=8 pieces tier (600) - 50 for >40 moves.
    expect(calculateTimeBudget(g)).toBe(550);
  });

  test("26-35 pieces land on the 300ms tier, 16-25 on 400ms", () => {
    // Kings only besides the lone fire queen at the origin: her move count
    // stays inside the 5..40 band (no ±150 adjustments), so the budget is
    // the pure piece-count tier.
    const kingsGame = (total: number): Game => {
      const cells = [...generateBoard().keys()]
        .map((k) => k.split(",").map(Number) as [number, number])
        .filter(([q, r]) => Math.abs(q) + Math.abs(r) + Math.abs(-q - r) > 2)
        .slice(0, total - 1);
      const pieces = [piece(PIECE_TYPE.QUEEN, FACTION.FIRE, 0, 0)];
      cells.forEach(([q, r], i) => {
        pieces.push(
          piece(PIECE_TYPE.KING, i % 2 ? FACTION.WATER : FACTION.NATURE, q, r),
        );
      });
      return customGame(pieces);
    };

    const g30 = kingsGame(30);
    const moves30 = getAllActions(g30, FACTION.FIRE).length;
    expect(moves30).toBeGreaterThanOrEqual(5);
    expect(moves30).toBeLessThanOrEqual(40);
    expect(calculateTimeBudget(g30)).toBe(300);

    const g20 = kingsGame(20);
    const moves20 = getAllActions(g20, FACTION.FIRE).length;
    expect(moves20).toBeGreaterThanOrEqual(5);
    expect(moves20).toBeLessThanOrEqual(40);
    expect(calculateTimeBudget(g20)).toBe(400);
  });
});

// ─── SEE / quickSee ────────────────────────────────────────────────

describe("ai-core: SEE edges", () => {
  test("unknown attacker type stops the recapture loop at the victim value", () => {
    const g = startGame();
    const victim = piece(PIECE_TYPE.PAWN, FACTION.WATER, 1, 0);
    const ghost = { type: "bogus-type" } as unknown as Piece;
    // score = pawn value * 10; recapture value of the ghost type is 0 -> break.
    expect(
      see(g, ghost, victim, FACTION.FIRE, FACTION.WATER, "advantage"),
    ).toBe(getSeeValue("pawn") * 10);
  });

  test("RPS-disadvantaged SEE is minus ten times the attacker value", () => {
    const g = startGame();
    const attacker = piece(PIECE_TYPE.PAWN, FACTION.FIRE, 0, 0);
    const victim = piece(PIECE_TYPE.QUEEN, FACTION.WATER, 1, 0);
    expect(
      see(g, attacker, victim, FACTION.FIRE, FACTION.WATER, "disadvantage"),
    ).toBe(-getSeeValue("pawn") * 10);
  });

  test("quickSee: neutral same-faction, disadvantage, advantage, non-attack", () => {
    const g = startGame(); // rpsEnabled defaults to true
    const firePawn = g.pieces.find(
      (p) => p.faction === "fire" && p.type === "pawn",
    )!;
    const ownPawn = g.pieces.find(
      (p) => p.faction === "fire" && p.type === "pawn" && p.id !== firePawn.id,
    )!;
    const neutral: AIAction = {
      piece: firePawn,
      target: ownPawn.pos,
      type: "attack",
      rps: "neutral",
    };
    // (100 - 100/10) * 50
    expect(quickSee(g, neutral)).toBe(4500);

    const quiet: AIAction = {
      piece: firePawn,
      target: new Hex(0, 1),
      type: "move",
      rps: "neutral",
    };
    expect(quickSee(g, quiet)).toBe(0);

    const duel = customGame([
      piece(PIECE_TYPE.PAWN, FACTION.FIRE, 0, 0),
      piece(PIECE_TYPE.PAWN, FACTION.WATER, 1, 0),
      piece(PIECE_TYPE.PAWN, FACTION.NATURE, 0, 1),
    ]);
    duel.rpsEnabled = true;
    const fp = duel.pieces.find((p) => p.faction === "fire")!;
    const wp = duel.pieces.find((p) => p.faction === "water")!;
    const np = duel.pieces.find((p) => p.faction === "nature")!;
    // Water beats fire: suicidal capture.
    expect(
      quickSee(duel, {
        piece: fp,
        target: wp.pos,
        type: "attack",
        rps: "disadvantage",
      }),
    ).toBe(-10000);
    // Fire beats nature: (100 - 10) * 100.
    expect(
      quickSee(duel, {
        piece: fp,
        target: np.pos,
        type: "attack",
        rps: "advantage",
      }),
    ).toBe(9000);
  });
});

// ─── Adversarial / parallel entry points ───────────────────────────

describe("ai-core: adversarial and parallel search entry points", () => {
  function smallGame(): Game {
    return customGame([
      piece(PIECE_TYPE.KING, FACTION.FIRE, 0, 0),
      piece(PIECE_TYPE.QUEEN, FACTION.FIRE, 0, -2),
      piece(PIECE_TYPE.KING, FACTION.WATER, 2, -2),
      piece(PIECE_TYPE.QUEEN, FACTION.WATER, 2, 0),
      piece(PIECE_TYPE.KING, FACTION.NATURE, -2, 2),
    ]);
  }

  test("iterativeDeepeningAdversarial returns a legal move and leaves the game untouched", () => {
    const g = smallGame();
    const before = g.pieces
      .map((p) => `${p.id}@${p.pos.key}:${p.alive}`)
      .join("|");
    const mv = iterativeDeepeningAdversarial(g, FACTION.FIRE);
    expect(mv).not.toBeNull();
    expect(isLegalAction(g, FACTION.FIRE, mv)).toBe(true);
    expect(
      g.pieces.map((p) => `${p.id}@${p.pos.key}:${p.alive}`).join("|"),
    ).toBe(before);
  });

  test("minimaxAdversarial scores a finite value within the window", () => {
    const g = smallGame();
    beginSearch(5000);
    const res = minimaxAdversarial(
      g,
      1,
      -Infinity,
      Infinity,
      FACTION.FIRE,
      FACTION.FIRE,
      Date.now() + 5000,
    );
    expect(Number.isFinite(res.score)).toBe(true);
  });

  test("both entry points return null when the faction has no actions", () => {
    const g = customGame([
      piece(PIECE_TYPE.KING, FACTION.WATER, 2, -2),
      piece(PIECE_TYPE.KING, FACTION.NATURE, -2, 2),
    ]);
    expect(iterativeDeepeningAdversarial(g, FACTION.FIRE)).toBeNull();
    expect(calculateBestMoveParallel(g, FACTION.FIRE, 2, 2)).toBeNull();
  });

  test("calculateBestMoveParallel finds a legal move", () => {
    const g = smallGame();
    const mv = calculateBestMoveParallel(g, FACTION.FIRE, 2, 2);
    expect(mv).not.toBeNull();
    expect(isLegalAction(g, FACTION.FIRE, mv)).toBe(true);
  });

  test("searchRootSubset on an empty subset is -Infinity with no action", () => {
    const g = smallGame();
    beginSearch(5000);
    const res = searchRootSubset(g, FACTION.FIRE, [], 2);
    expect(res.score).toBe(-Infinity);
    expect(res.action).toBeNull();
  });
});

// ─── Minimax TT-hit reconstruction / game over ─────────────────────

describe("ai-core: minimax TT reconstruction fallbacks", () => {
  beforeEach(() => ttClear());

  test("stored move whose piece is gone reconstructs to null at stored score", () => {
    const g = startGame();
    const hash = computeZobristHash(g);
    // beginSearch clears the TT, so store after it.
    beginSearch(5000);
    ttStore(hash, 3, 42, "exact", {
      pieceId: "does-not-exist",
      targetKey: "1,0",
      type: "move",
    });
    const res = minimax(
      g,
      1,
      -Infinity,
      Infinity,
      FACTION.FIRE,
      FACTION.FIRE,
      Date.now() + 5000,
    );
    expect(res.score).toBe(42);
    expect(res.action).toBeNull();
  });

  test("stored move with an unparseable target reconstructs to null", () => {
    const g = startGame();
    const king = g.pieces.find(
      (p) => p.faction === "fire" && p.type === "king",
    )!;
    const hash = computeZobristHash(g);
    beginSearch(5000);
    ttStore(hash, 3, 43, "exact", {
      pieceId: king.id,
      targetKey: "x,y",
      type: "move",
    });
    const res = minimax(
      g,
      1,
      -Infinity,
      Infinity,
      FACTION.FIRE,
      FACTION.FIRE,
      Date.now() + 5000,
    );
    expect(res.score).toBe(43);
    expect(res.action).toBeNull();
  });

  test("game_over position returns a finite leaf score with no action", () => {
    const g = customGame([
      piece(PIECE_TYPE.KING, FACTION.FIRE, 0, 0),
      piece(PIECE_TYPE.KING, FACTION.WATER, 2, -2),
    ]);
    (g as unknown as { state: string }).state = "game_over";
    beginSearch(5000);
    const res = minimax(
      g,
      1,
      -Infinity,
      Infinity,
      FACTION.FIRE,
      FACTION.FIRE,
      Date.now() + 5000,
    );
    expect(res.action).toBeNull();
    expect(Number.isFinite(res.score)).toBe(true);
  });
});

// ─── Book move handling + greedy seen-history ──────────────────────

describe("ai-core: calculateBestMove book handling", () => {
  test("a legal book move is played verbatim", () => {
    const g = startGame();
    const a = getAllActions(g, FACTION.FIRE)[0]!;
    mockPickBookMove.mockReturnValueOnce({ piece: a.piece, target: a.target });
    const mv = calculateBestMove(g, FACTION.FIRE);
    expect(mv?.piece.id).toBe(a.piece.id);
    expect(mv?.target.equals(a.target)).toBe(true);
  });

  test("an illegal book move is ignored in favour of search", () => {
    const g = startGame();
    const king = g.pieces.find(
      (p) => p.faction === "fire" && p.type === "king",
    )!;
    const ownQueen = g.pieces.find(
      (p) => p.faction === "fire" && p.type === "queen",
    )!;
    mockPickBookMove.mockReturnValueOnce({ piece: king, target: ownQueen.pos });
    const mv = calculateBestMove(g, FACTION.FIRE);
    expect(mv).not.toBeNull();
    expect(isLegalAction(g, FACTION.FIRE, mv)).toBe(true);
  });

  test("seen-history penalty does not break greedy choice", () => {
    const g = startGame();
    (
      g as unknown as { _positionHistory: Map<string, number> }
    )._positionHistory = alwaysSeenHistory(3);
    const mv = calculateBestMove(g, FACTION.FIRE);
    expect(mv).not.toBeNull();
    expect(isLegalAction(g, FACTION.FIRE, mv)).toBe(true);
  });
});

// ─── evaluateBoard terms ───────────────────────────────────────────

describe("ai-core: evaluateBoard pawn / 2v1 terms", () => {
  test("an advanced own pawn evaluates higher than a home pawn", () => {
    const mk = (q: number, r: number) =>
      evaluateBoard(
        customGame([
          piece(PIECE_TYPE.KING, FACTION.FIRE, 0, 0),
          piece(PIECE_TYPE.PAWN, FACTION.FIRE, q, r),
          piece(PIECE_TYPE.KING, FACTION.WATER, 2, -2),
          piece(PIECE_TYPE.KING, FACTION.NATURE, -2, 2),
        ]),
        FACTION.FIRE,
      );
    expect(mk(0, -3)).toBeGreaterThan(mk(0, 1));
  });

  test("an advanced enemy pawn evaluates lower from our perspective", () => {
    const mk = (q: number) =>
      evaluateBoard(
        customGame([
          piece(PIECE_TYPE.KING, FACTION.FIRE, 0, 0),
          piece(PIECE_TYPE.KING, FACTION.WATER, 2, -2),
          piece(PIECE_TYPE.KING, FACTION.NATURE, -2, 2),
          piece(PIECE_TYPE.PAWN, FACTION.NATURE, q, 2 - q),
        ]),
        FACTION.FIRE,
      );
    expect(mk(3)).toBeLessThan(mk(-2));
  });

  test("2v1: RPS-advantaged opponent pair evaluates higher than disadvantaged", () => {
    const mk = (enemy: Faction, eliminated: Faction) => {
      const g = customGame([
        piece(PIECE_TYPE.KING, FACTION.FIRE, 0, 0),
        piece(PIECE_TYPE.PAWN, FACTION.FIRE, 0, 1),
        piece(PIECE_TYPE.KING, enemy, 2, -2),
      ]);
      g.rpsEnabled = true;
      g.eliminatedFactions = new Set<Faction>([eliminated]);
      return evaluateBoard(g, FACTION.FIRE);
    };
    // Fire beats nature (+150 branch) vs loses to water (-200 branch),
    // material RPS multipliers push the same direction.
    expect(mk(FACTION.NATURE, FACTION.WATER)).toBeGreaterThan(
      mk(FACTION.WATER, FACTION.NATURE),
    );
  });
});

// ─── Kingmaker / reply helpers (stub games) ────────────────────────

describe("ai-core: kingmakerTerm / replyFaction", () => {
  const stub = (eliminated: Faction[], rpsEnabled = true, idx = 0) =>
    ({
      eliminatedFactions: new Set<Faction>(eliminated),
      rpsEnabled,
      currentFactionIdx: idx,
    }) as unknown as Game;

  test("own faction eliminated: -GAME_WIN_SCORE; sole survivor: +GAME_WIN_SCORE", () => {
    expect(kingmakerTerm(stub(["fire"]), FACTION.FIRE)).toBe(-GAME_WIN_SCORE);
    expect(kingmakerTerm(stub(["water", "nature"]), FACTION.FIRE)).toBe(
      GAME_WIN_SCORE,
    );
  });

  test("three alive or RPS off: no kingmaker term", () => {
    expect(kingmakerTerm(stub([]), FACTION.FIRE)).toBe(0);
    expect(kingmakerTerm(stub(["water"], false), FACTION.FIRE)).toBe(0);
  });

  test("2v1 RPS advantage/disadvantage pay the kingmaker constants", () => {
    // Fire beats nature, loses to water.
    expect(kingmakerTerm(stub(["water"]), FACTION.FIRE)).toBe(
      KINGMAKER_RPS_WIN,
    );
    expect(kingmakerTerm(stub(["nature"]), FACTION.FIRE)).toBe(
      -KINGMAKER_RPS_LOSS,
    );
  });

  test("replyFaction skips eliminated and self; null when nobody is left", () => {
    expect(replyFaction(stub([], true, 0), FACTION.FIRE)).toBe(FACTION.WATER);
    expect(replyFaction(stub(["water"], true, 0), FACTION.FIRE)).toBe(
      FACTION.NATURE,
    );
    expect(
      replyFaction(stub(["water", "nature"], true, 0), FACTION.FIRE),
    ).toBeNull();
    expect(
      captureReplyPenalty(stub(["water", "nature"], true, 0), FACTION.FIRE),
    ).toBe(0);
  });

  test("captureReplyPenalty without occupied map/board returns 0", () => {
    // Stub has neither _occupiedMap nor boardCells (guard clause) — the
    // real search path always sets both via rebuildOccupiedMap.
    expect(captureReplyPenalty(stub([], true, 0), FACTION.FIRE)).toBe(0);
  });
});

// ─── Pawn forward tiers (evaluatePawnStructure / evaluateEndgame) ──

describe("ai-core: pawn forward tiers", () => {
  test("evaluatePawnStructure: water pawn at depth 2/7 earns the 0.25 tier", () => {
    const base = evaluatePawnStructure(
      [piece(PIECE_TYPE.PAWN, FACTION.WATER, 0, 2)],
      FACTION.WATER,
    );
    const advanced = evaluatePawnStructure(
      [piece(PIECE_TYPE.PAWN, FACTION.WATER, -2, 2)],
      FACTION.WATER,
    );
    // Single pawn: doubled/neighbor/connected terms identical in both
    // positions, so the delta is exactly the forward-tier bonus.
    expect(advanced - base).toBe(2);
  });

  test("evaluateEndgame: water pawn tiers 0.6+ (+80 late) and 0.15+ (+10)", () => {
    const scoreAt = (q: number): number => {
      const g = customGame(
        [piece(PIECE_TYPE.PAWN, FACTION.WATER, q, 2)],
        FACTION.WATER,
      );
      return evaluateEndgame(g, g.pieces, FACTION.WATER);
    };
    // 1 piece total -> late endgame. Depth q=-5: 5/7≈0.71 (0.6 tier, +80);
    // q=-2: 2/7≈0.29 (0.15 tier, +10); q=0: no tier bonus.
    expect(scoreAt(-5) - scoreAt(0)).toBe(80);
    expect(scoreAt(-2) - scoreAt(0)).toBe(10);
  });
});

// ─── isActionReversal guards ───────────────────────────────────────

describe("ai-core: isActionReversal guards", () => {
  test("skips history entries without piece or coordinates", () => {
    const g = customGame([piece(PIECE_TYPE.PAWN, FACTION.FIRE, 0, 4)]);
    const pawn = g.pieces[0]!;
    // The scan walks from the END: malformed entries after the valid one
    // are exercised first (null piece, non-move action, missing coords).
    g.moveHistory.push(
      { action: "move", piece: pawn, from: new Hex(0, 5), to: new Hex(0, 4) },
      {
        action: "move",
        piece: pawn,
        from: undefined,
        to: undefined,
      } as never,
      {
        action: "select",
        piece: pawn,
        from: new Hex(0, 5),
        to: new Hex(0, 4),
      } as never,
      {
        action: "move",
        piece: null,
        from: new Hex(9, 9),
        to: new Hex(8, 8),
      } as never,
    );
    const reverse: AIAction = {
      piece: pawn,
      target: new Hex(0, 5),
      type: "move",
      rps: "neutral",
    };
    expect(isActionReversal(g, reverse)).toBe(true);
  });

  test("only malformed entries -> false", () => {
    const g = customGame([piece(PIECE_TYPE.PAWN, FACTION.FIRE, 0, 4)]);
    const pawn = g.pieces[0]!;
    g.moveHistory.push({
      action: "move",
      piece: null,
      from: new Hex(9, 9),
      to: new Hex(8, 8),
    } as never);
    const reverse: AIAction = {
      piece: pawn,
      target: new Hex(0, 5),
      type: "move",
      rps: "neutral",
    };
    expect(isActionReversal(g, reverse)).toBe(false);
  });
});

// ─── minimaxAdversarial terminals ──────────────────────────────────

describe("ai-core: minimaxAdversarial terminals", () => {
  test("game-over state returns evaluateLeaf score with no action", () => {
    const g = customGame([
      piece(PIECE_TYPE.KING, FACTION.FIRE, 0, 0),
      piece(PIECE_TYPE.KING, FACTION.WATER, 2, -2),
    ]);
    (g as { state: string }).state = "game_over";
    const r = minimaxAdversarial(
      g,
      2,
      -Infinity,
      Infinity,
      FACTION.FIRE,
      FACTION.FIRE,
    );
    expect(r.action).toBeNull();
    expect(Number.isFinite(r.score)).toBe(true);
  });

  test("faction without actions returns no action", () => {
    const g = customGame(
      [piece(PIECE_TYPE.KING, FACTION.WATER, 0, 0)],
      FACTION.FIRE,
    );
    const r = minimaxAdversarial(
      g,
      2,
      -Infinity,
      Infinity,
      FACTION.FIRE,
      FACTION.FIRE,
    );
    expect(r.action).toBeNull();
    expect(Number.isFinite(r.score)).toBe(true);
  });

  test("past deadline surfaces the timeout branch at the 256-node sample", () => {
    const g = customGame([
      piece(PIECE_TYPE.KING, FACTION.FIRE, 0, 0),
      piece(PIECE_TYPE.KING, FACTION.WATER, 2, -2),
    ]);
    (g as { state: string }).state = "game_over";
    let sawTimeout = false;
    for (let i = 0; i < 600 && !sawTimeout; i++) {
      const r = minimaxAdversarial(
        g,
        1,
        -Infinity,
        Infinity,
        FACTION.FIRE,
        FACTION.FIRE,
        1,
      );
      sawTimeout = r.timeout === true;
    }
    expect(sawTimeout).toBe(true);
  });
});

// ─── Single-action shortcuts ───────────────────────────────────────

describe("ai-core: single-action shortcuts", () => {
  test("iterativeDeepening returns the only legal action directly", () => {
    // Pawn one step from the apex: exactly one legal move exists.
    const pawn = piece(PIECE_TYPE.PAWN, FACTION.FIRE, 0, -1);
    const g = customGame([pawn]);
    const mv = iterativeDeepening(g, FACTION.FIRE);
    expect(mv?.piece.id).toBe(pawn.id);
    expect(mv?.target.equals(new Hex(0, -2))).toBe(true);
  });

  test("iterativeDeepeningAdversarial returns the only legal action directly", () => {
    const pawn = piece(PIECE_TYPE.PAWN, FACTION.FIRE, 0, -1);
    const g = customGame([pawn]);
    const mv = iterativeDeepeningAdversarial(g, FACTION.FIRE);
    expect(mv?.piece.id).toBe(pawn.id);
    expect(mv?.target.equals(new Hex(0, -2))).toBe(true);
  });

  test("calculateBestMoveParallel skips empty worker groups", () => {
    // 3 legal pawn moves across 4 workers -> group 3 stays empty and is
    // skipped rather than searched.
    const g = customGame([piece(PIECE_TYPE.PAWN, FACTION.FIRE, 0, 3)]);
    expect(getAllActions(g, FACTION.FIRE)).toHaveLength(3);
    const mv = calculateBestMoveParallel(g, FACTION.FIRE, 4);
    expect(mv).not.toBeNull();
    expect(mv?.piece.id).toBe(g.pieces[0]!.id);
  });
});

// ─── Ordering tiebreaks (king captures king: SEE 0 at equal escape) ──

describe("ai-core: ordering tiebreaks", () => {
  // Adjacent kings: the fire king is in check (so escape ordering applies),
  // its capture of the water king and its quiet king moves all classify as
  // escape type 2 with SEE 0 (king value 0 on both sides) — only the
  // attack-vs-move type tiebreak can separate capture from quiet moves.
  function kingsGame(): Game {
    return customGame([
      piece(PIECE_TYPE.KING, FACTION.FIRE, 0, 0),
      piece(PIECE_TYPE.KING, FACTION.WATER, 1, 0),
      piece(PIECE_TYPE.PAWN, FACTION.FIRE, 1, 1),
    ]);
  }

  test("getAllActions sorts the king capture before quiet king moves", () => {
    const g = kingsGame();
    const actions = getAllActions(g, FACTION.FIRE);
    const captureIdx = actions.findIndex(
      (a) => a.type === "attack" && a.target.equals(new Hex(1, 0)),
    );
    const quietKingIdx = actions.findIndex(
      (a) =>
        a.piece.type === PIECE_TYPE.KING &&
        a.type === "move" &&
        a.target.equals(new Hex(0, -1)),
    );
    expect(captureIdx).toBeGreaterThanOrEqual(0);
    expect(quietKingIdx).toBeGreaterThan(captureIdx);
  });

  test("minimax ordering applies the check-escape comparator in check", () => {
    const g = kingsGame();
    beginSearch(60000);
    const r = minimax(g, 1, -Infinity, Infinity, FACTION.FIRE, FACTION.FIRE);
    expect(r.action).not.toBeNull();
  });

  test("iterativeDeepeningAdversarial orders the king capture first", () => {
    const g = customGame([
      piece(PIECE_TYPE.KING, FACTION.FIRE, 0, 0),
      piece(PIECE_TYPE.KING, FACTION.WATER, 1, 0),
    ]);
    const mv = iterativeDeepeningAdversarial(g, FACTION.FIRE);
    expect(mv).not.toBeNull();
    expect(mv!.target.equals(new Hex(1, 0))).toBe(true);
  });
});

// ─── getAllActions stale defender ──────────────────────────────────

describe("ai-core: getAllActions stale defender", () => {
  test("attack squares without a defender in pieces[] are skipped", () => {
    const g = customGame([
      piece(PIECE_TYPE.PAWN, FACTION.FIRE, 0, 1),
      piece(PIECE_TYPE.PAWN, FACTION.NATURE, 0, 0),
    ]);
    // Defender vanishes from pieces[] but the occupied map still lists it:
    // geometry still reports the attack square, the defender lookup fails.
    g.pieces = g.pieces.filter((p) => p.faction !== FACTION.NATURE);
    const actions = getAllActions(g, FACTION.FIRE);
    expect(actions.some((a) => a.type === "attack")).toBe(false);
  });
});

// ─── getCheckEscapeType diagonal block ─────────────────────────────

describe("ai-core: getCheckEscapeType diagonal block", () => {
  test("blocking on the (1,-1) diagonal classifies as block (1)", () => {
    const g = customGame([
      piece(PIECE_TYPE.KING, FACTION.FIRE, 0, 0),
      piece(PIECE_TYPE.PAWN, FACTION.FIRE, 1, 0),
      piece(PIECE_TYPE.ROOK, FACTION.WATER, 2, -2),
    ]);
    const pawn = g.pieces.find((p) => p.type === PIECE_TYPE.PAWN)!;
    const action = getAllActions(g, FACTION.FIRE).find(
      (a) => a.piece.id === pawn.id && a.target.equals(new Hex(1, -1)),
    );
    expect(action).toBeDefined();
    expect(getCheckEscapeType(g, FACTION.FIRE, action!)).toBe(1);
  });

  test("blocking on the q-axis row classifies as block (1)", () => {
    const g = customGame([
      piece(PIECE_TYPE.KING, FACTION.FIRE, 0, 0),
      piece(PIECE_TYPE.PAWN, FACTION.FIRE, 1, 1),
      piece(PIECE_TYPE.ROOK, FACTION.WATER, 3, 0),
    ]);
    const pawn = g.pieces.find((p) => p.type === PIECE_TYPE.PAWN)!;
    const action = getAllActions(g, FACTION.FIRE).find(
      (a) => a.piece.id === pawn.id && a.target.equals(new Hex(1, 0)),
    );
    expect(action).toBeDefined();
    expect(getCheckEscapeType(g, FACTION.FIRE, action!)).toBe(1);
  });
});

// ─── Pruning branches (futility / probcut) ─────────────────────────
// Probed contracts (throwaway tsx probes against the real search):
// futility at depth 2 with alpha above static+margin prunes every
// quiet move before any child search — the root returns fail-soft
// -Infinity with only its own TT store. Probcut at depth 5 with beta
// 150 below the static eval confirms on the first capture probe and
// returns exactly beta. (Razoring sat between them but was dead by
// construction — its margins exceed futility's at every applicable
// depth, so futility always fired first; removed from ai-core.)

describe("ai-core: futility pruning branch", () => {
  test("alpha above static+futilityMargin prunes all quiet moves", () => {
    const g = customGame([
      piece(PIECE_TYPE.KING, FACTION.FIRE, 0, 0),
      piece(PIECE_TYPE.QUEEN, FACTION.FIRE, -1, 1),
      piece(PIECE_TYPE.PAWN, FACTION.FIRE, 1, -1),
      piece(PIECE_TYPE.KING, FACTION.WATER, 3, -3),
      piece(PIECE_TYPE.PAWN, FACTION.WATER, 2, 0),
      piece(PIECE_TYPE.KING, FACTION.NATURE, 3, 3),
    ]);
    // Quiet-only position for the side to move (futility applies to
    // quiet moves only; a capture would be searched in full instead).
    expect(
      getAllActions(g, FACTION.FIRE).some((a) => a.type === "attack"),
    ).toBe(false);
    const staticScore = evaluateBoard(g, FACTION.FIRE);
    const alpha = staticScore + FUTILITY_MARGINS[2] + 1;
    beginSearch(5000);
    const res = minimax(
      g,
      2,
      alpha,
      alpha + 1000000,
      FACTION.FIRE,
      FACTION.FIRE,
      Date.now() + 5000,
    );
    // Every quiet move is futility-pruned before any child search: no
    // child reaches the TT store and the root stays at fail-soft -Infinity.
    expect(res.score).toBe(-Infinity);
    expect(ttStats().stores).toBe(1);
  });
});

describe("ai-core: probcut branch", () => {
  test("static eval far above beta confirms the first capture at exactly beta", () => {
    const queen = piece(PIECE_TYPE.QUEEN, FACTION.FIRE, 0, 0);
    const g = customGame([
      queen,
      piece(PIECE_TYPE.PAWN, FACTION.WATER, 1, 0),
      piece(PIECE_TYPE.KING, FACTION.WATER, 2, -3),
      piece(PIECE_TYPE.KING, FACTION.NATURE, -3, 1),
    ]);
    const staticScore = evaluateBoard(g, FACTION.FIRE);
    const beta = staticScore - PROBCUT_MARGIN;
    beginSearch(5000);
    const res = minimax(
      g,
      5,
      beta - 100000,
      beta,
      FACTION.FIRE,
      FACTION.FIRE,
      Date.now() + 5000,
    );
    // Probcut probe (depth 5-3) returns >= beta without a full search:
    // the capture is the probcut move and the score is exactly beta.
    expect(res.score).toBe(beta);
    expect(res.action?.piece.id).toBe(queen.id);
    expect(res.action?.target.equals(new Hex(1, 0))).toBe(true);
  });
});

// ─── Adversarial timeout contracts ─────────────────────────────────
// Probed: a past deadline trips the node-256 check deep in the tree and
// propagates back as fail-soft { timeout: true } with no completed
// root move; an expired iterative budget breaks before depth 1 and
// returns the pre-search fallback action untouched.

describe("ai-core: adversarial timeout contracts", () => {
  test("minimaxAdversarial with an expired deadline fails soft with timeout", () => {
    const g = startGame();
    beginSearch(5000);
    const res = minimaxAdversarial(
      g,
      3,
      -Infinity,
      Infinity,
      FACTION.FIRE,
      FACTION.FIRE,
      Date.now() - 1,
    );
    expect(res.timeout).toBe(true);
    expect(res.score).toBe(-Infinity);
    expect(res.action).toBeNull();
  });

  test("iterativeDeepeningAdversarial with an expired budget returns the fallback action untouched", () => {
    const g = startGame();
    const first = getAllActions(g, FACTION.FIRE)[0]!;
    beginSearch(1);
    const mv = iterativeDeepeningAdversarial(g, FACTION.FIRE);
    // Expired budget: no completed iteration may override the fallback —
    // no TT stores from a finished search and the first ordered action
    // comes back untouched.
    expect(ttStats().stores).toBe(0);
    expect(mv?.piece.id).toBe(first.piece.id);
    expect(mv?.target.equals(first.target)).toBe(true);
  });
});

// ─── Iterative-deepening loop-top deadline breaks ──────────────────
// Deterministic via a counting Date.now mock: only two calls happen
// before the loop-top check (searchStart, then the check itself), so
// returning a future time on the second call breaks before depth 1
// and the pre-search fallback action comes back untouched.

describe("ai-core: iterative-deepening loop-top deadline breaks", () => {
  test("iterativeDeepening breaks at the loop top when the budget is already consumed", () => {
    const g = startGame();
    const first = getAllActions(g, FACTION.FIRE)[0]!;
    const t0 = Date.now();
    let calls = 0;
    const nowSpy = vi.spyOn(Date, "now").mockImplementation(() => {
      calls++;
      return calls <= 1 ? t0 : t0 + 100000;
    });
    try {
      const mv = iterativeDeepening(g, FACTION.FIRE);
      expect(mv?.piece.id).toBe(first.piece.id);
      expect(mv?.target.equals(first.target)).toBe(true);
      // No minimax node ran at all (the hard-ceiling timeout path would
      // still enter minimax once and return action: null instead).
      expect(nodesSearched).toBe(0);
    } finally {
      nowSpy.mockRestore();
    }
    expect(calls).toBe(2);
  });

  test("iterativeDeepeningAdversarial breaks at the loop top when the budget is already consumed", () => {
    const g = startGame();
    const first = getAllActions(g, FACTION.FIRE)[0]!;
    const t0 = Date.now();
    let calls = 0;
    const nowSpy = vi.spyOn(Date, "now").mockImplementation(() => {
      calls++;
      return calls <= 1 ? t0 : t0 + 100000;
    });
    try {
      const mv = iterativeDeepeningAdversarial(g, FACTION.FIRE);
      expect(ttStats().stores).toBe(0);
      expect(nodesSearched).toBe(0);
      expect(mv?.piece.id).toBe(first.piece.id);
      expect(mv?.target.equals(first.target)).toBe(true);
    } finally {
      nowSpy.mockRestore();
    }
    expect(calls).toBe(2);
  });
});

// ─── Iterative-deepening timeout else-break ────────────────────────
// Deterministic via counted Date.now mock: call 1 = searchStart,
// call 2 = loop-top check (normal time, no break), call 3 = the
// depth-1 minimax root's hard-ceiling check (future time → timeout
// result) — the else-break keeps the pre-search fallback action.

describe("ai-core: iterativeDeepening timeout break", () => {
  test("a depth-1 timeout breaks out and returns the fallback action", () => {
    const g = startGame();
    const first = getAllActions(g, FACTION.FIRE)[0]!;
    const t0 = Date.now();
    let calls = 0;
    const nowSpy = vi.spyOn(Date, "now").mockImplementation(() => {
      calls++;
      return calls <= 2 ? t0 : t0 + 100000;
    });
    try {
      const mv = iterativeDeepening(g, FACTION.FIRE);
      expect(mv?.piece.id).toBe(first.piece.id);
      expect(mv?.target.equals(first.target)).toBe(true);
      // Depth-1 minimax was entered exactly once and timed out at its
      // root hard-ceiling check.
      expect(nodesSearched).toBe(1);
    } finally {
      nowSpy.mockRestore();
    }
    expect(calls).toBe(3);
  });
});

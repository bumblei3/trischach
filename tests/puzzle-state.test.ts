/**
 * puzzle-state.test.js - focused coverage for the previously-untested
 * parts of TriSchach Puzzle Mode (js/puzzle.ts):
 *  - PuzzleState persistence (saveProgress / loadProgress round-trip)
 *  - makePuzzleMove edge branches (isComplete no-op, stats updates)
 *  - updatePuzzleStats math (attempts / solved / avgTime)
 *  - getDailyPuzzle localStorage caching
 *
 * These are deterministic and fast (no AI search), complementing the
 * formatSAN / basic-state / persistence tests in puzzle.test.js.
 */
import { expect, test, describe, beforeEach, vi } from "vitest";
import { Hex } from "../js/hex.ts";
import { FACTION } from "../js/board.ts";
import type { Game } from "../js/game.ts";
import {
  getPuzzleState,
  loadPuzzle,
  makePuzzleMove,
  requestHint,
  abandonPuzzle,
  savePuzzles,
  loadPuzzles,
  saveProgress,
  loadProgress,
  restorePuzzleProgress,
  getDailyPuzzle,
  generatePuzzlesFromBook,
  getPuzzleStreak,
  getPuzzleSessionStats,
  PUZZLE_STORAGE_KEY,
  PUZZLE_PROGRESS_KEY,
  STREAK_KEY,
  type Puzzle,
  type PuzzleState,
} from "../js/puzzle.ts";
import { OPENING_BOOK } from "../js/opening-book.ts";
import {
  getAIDepth,
  getPersonality,
  setAIDepth,
  setAIPersonality,
} from "../js/ai.ts";

// makePuzzleMove takes a Game arg but only reads the in-memory puzzleState,
// so a dummy stands in for the unused parameter.
const dummyGame = {} as unknown as Game;

function makePuzzle(overrides: Partial<Puzzle> = {}): Puzzle {
  return {
    id: "puzzle_test",
    fen: "Fp0,0#0",
    initialMoves: [],
    solution: [
      {
        pieceId: "p1",
        pieceType: "queen",
        faction: FACTION.FIRE,
        from: { q: 0, r: 0 },
        to: { q: 2, r: 2 },
        isCapture: false,
        isCheck: true,
        isMate: false,
        san: "Q0,0-2,2+",
      },
      {
        pieceId: "p2",
        pieceType: "pawn",
        faction: FACTION.FIRE,
        from: { q: 1, r: 1 },
        to: { q: 3, r: 3 },
        isCapture: true,
        isCheck: false,
        isMate: true,
        san: "P1,1x3,3#",
      },
    ],
    mateIn: 2,
    difficulty: "medium",
    faction: FACTION.FIRE,
    createdAt: 0,
    ...overrides,
  };
}

// The persisted snapshot carries currentPuzzleId (absent from the in-memory
// PuzzleState type), so read it through this widened shape.
interface StoredProgress extends PuzzleState {
  currentPuzzleId?: string;
}
function loadStoredProgress(): StoredProgress {
  return loadProgress() as StoredProgress;
}

describe("PuzzleState persistence (saveProgress / loadProgress)", () => {
  beforeEach(() => {
    abandonPuzzle();
    localStorage.clear();
  });

  test("loadPuzzle persists progress and loadProgress restores it", () => {
    loadPuzzle(makePuzzle());
    const progress = loadStoredProgress();
    expect(progress).not.toBeNull();
    expect(progress.currentPuzzleId).toBe("puzzle_test");
    expect(progress.currentMoveIndex).toBe(0);
    expect(progress.isComplete).toBe(false);
    expect(progress.isFailed).toBe(false);
    expect(progress.hintUsed).toBe(false);
  });

  test("live state reflects move index, hint and failure after interactions", () => {
    loadPuzzle(makePuzzle());
    requestHint();
    makePuzzleMove(dummyGame, "p1", new Hex(2, 2)); // correct move 1
    makePuzzleMove(dummyGame, "p1", new Hex(9, 9)); // wrong move -> failed

    // makePuzzleMove/requestHint update the in-memory state AND persist
    // via saveProgress, so live state and storage agree after each move.
    const live = getPuzzleState();
    expect(live.currentMoveIndex).toBe(1);
    expect(live.hintUsed).toBe(true);
    expect(live.isFailed).toBe(true);
  });

  test("makePuzzleMove and requestHint persist progress immediately", () => {
    loadPuzzle(makePuzzle());
    requestHint();
    makePuzzleMove(dummyGame, "p1", new Hex(2, 2));

    // The persisted snapshot follows every move — a reload must restore
    // index 1 with the hint used, not the initial loadPuzzle snapshot.
    const progress = loadStoredProgress();
    expect(progress.currentMoveIndex).toBe(1);
    expect(progress.hintUsed).toBe(true);
    expect(progress.userMoves).toHaveLength(1);
    expect(progress.currentPuzzleId).toBe("puzzle_test");
  });

  test("saveProgress explicitly then loadProgress round-trips user moves", () => {
    loadPuzzle(makePuzzle());
    makePuzzleMove(dummyGame, "p1", new Hex(2, 2));
    saveProgress();

    const progress = loadStoredProgress();
    expect(progress.currentMoveIndex).toBe(1);
    expect(progress.userMoves.length).toBe(1);
    expect(progress.userMoves[0]!.pieceId).toBe("p1");
  });

  test("loadProgress returns null when nothing stored", () => {
    expect(loadProgress()).toBeNull();
  });
});

describe("restorePuzzleProgress (reload resume)", () => {
  beforeEach(() => {
    abandonPuzzle();
    localStorage.clear();
  });

  function seedProgress(overrides: Record<string, unknown> = {}): Puzzle {
    const puzzle = makePuzzle();
    localStorage.setItem(
      PUZZLE_PROGRESS_KEY,
      JSON.stringify({
        currentPuzzleId: puzzle.id,
        puzzle,
        currentMoveIndex: 1,
        userMoves: [puzzle.solution[0]],
        startTime: 4242,
        isComplete: false,
        isFailed: false,
        hintUsed: true,
        ...overrides,
      }),
    );
    return puzzle;
  }

  test("restores an in-progress puzzle from storage after a reload", () => {
    const puzzle = seedProgress();
    expect(restorePuzzleProgress()?.id).toBe(puzzle.id);
    const state = getPuzzleState();
    expect(state.currentPuzzle?.id).toBe(puzzle.id);
    expect(state.currentMoveIndex).toBe(1);
    expect(state.userMoves).toHaveLength(1);
    expect(state.hintUsed).toBe(true);
    expect(state.startTime).toBe(4242);
  });

  test("returns null for nothing stored, complete, failed, or out-of-range index", () => {
    expect(restorePuzzleProgress()).toBeNull();
    seedProgress({ isComplete: true });
    expect(restorePuzzleProgress()).toBeNull();
    seedProgress({ isFailed: true });
    expect(restorePuzzleProgress()).toBeNull();
    seedProgress({ currentMoveIndex: 99 });
    expect(restorePuzzleProgress()).toBeNull();
  });

  test("falls back to the loadPuzzles pool lookup by id without an embedded puzzle", () => {
    const puzzle = makePuzzle({ id: "pool_puzzle" });
    savePuzzles([puzzle]);
    localStorage.setItem(
      PUZZLE_PROGRESS_KEY,
      JSON.stringify({
        currentPuzzleId: puzzle.id,
        currentMoveIndex: 0,
        userMoves: [],
        startTime: 7,
        isComplete: false,
        isFailed: false,
        hintUsed: false,
      }),
    );
    expect(restorePuzzleProgress()?.id).toBe("pool_puzzle");
    expect(getPuzzleState().currentMoveIndex).toBe(0);
  });

  test("abandonPuzzle clears persisted progress so nothing restores afterwards", () => {
    seedProgress();
    abandonPuzzle();
    expect(restorePuzzleProgress()).toBeNull();
    expect(getPuzzleState().currentPuzzle).toBeNull();
  });
});

describe("makePuzzleMove edge branches", () => {
  beforeEach(() => {
    abandonPuzzle();
    localStorage.clear();
  });

  test("is a no-op (gameOver:false) once the puzzle is already complete", () => {
    loadPuzzle(makePuzzle());
    makePuzzleMove(dummyGame, "p1", new Hex(2, 2));
    const done = makePuzzleMove(dummyGame, "p2", new Hex(3, 3)); // completes
    expect(done.correct).toBe(true);
    expect(getPuzzleState().isComplete).toBe(true);

    // further attempts must not move the index or mutate state
    const extra = makePuzzleMove(dummyGame, "p1", new Hex(2, 2));
    expect(extra).toEqual({ correct: false, gameOver: false });
    expect(getPuzzleState().currentMoveIndex).toBe(2);
  });
});

describe("updatePuzzleStats integration (via makePuzzleMove)", () => {
  beforeEach(() => {
    abandonPuzzle();
    localStorage.clear();
  });

  test("completing the puzzle increments solved + attempts and records avgTime", () => {
    const puzzle = makePuzzle();
    savePuzzles([puzzle]);

    loadPuzzle(puzzle);
    makePuzzleMove(dummyGame, "p1", new Hex(2, 2));
    makePuzzleMove(dummyGame, "p2", new Hex(3, 3)); // final correct move

    const stored = loadPuzzles().find((p) => p.id === "puzzle_test")!;
    expect(stored.stats).toBeDefined();
    expect(stored.stats!.attempts).toBe(1);
    expect(stored.stats!.solved).toBe(1);
    expect(stored.stats!.avgTime).toBeGreaterThanOrEqual(0);
  });

  test("a wrong move records an attempt with solved unchanged", () => {
    const puzzle = makePuzzle();
    savePuzzles([puzzle]);

    loadPuzzle(puzzle);
    makePuzzleMove(dummyGame, "p1", new Hex(9, 9)); // wrong

    const stored = loadPuzzles().find((p) => p.id === "puzzle_test")!;
    expect(stored.stats!.attempts).toBe(1);
    expect(stored.stats!.solved).toBe(0);
    expect(stored.stats!.avgTime).toBeGreaterThanOrEqual(0);
  });

  test("avgTime is an average across multiple attempts", () => {
    const puzzle = makePuzzle();
    savePuzzles([puzzle]);

    loadPuzzle(puzzle);
    // attempt 1: solved (avgTime seeded with elapsed1)
    makePuzzleMove(dummyGame, "p1", new Hex(2, 2));
    makePuzzleMove(dummyGame, "p2", new Hex(3, 3));

    // attempt 2: wrong (updates avg over 2 attempts)
    loadPuzzle(puzzle);
    makePuzzleMove(dummyGame, "p1", new Hex(9, 9));

    const stored = loadPuzzles().find((p) => p.id === "puzzle_test")!;
    expect(stored.stats!.attempts).toBe(2);
    expect(stored.stats!.solved).toBe(1);
    expect(Number.isFinite(stored.stats!.avgTime)).toBe(true);
  });
});

describe("getDailyPuzzle caching", () => {
  beforeEach(() => {
    abandonPuzzle();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  test("returns the cached puzzle when the stored date matches today", async () => {
    const dateParts = new Date().toISOString().split("T");
    const today = dateParts[0]!;
    const daily = makePuzzle({ id: "daily_cached" });
    localStorage.setItem("trischach-daily-puzzle-date", today);
    localStorage.setItem("trischach-daily-puzzle", JSON.stringify(daily));

    const result = await getDailyPuzzle();
    expect(result).not.toBeNull();
    expect(result!.id).toBe("daily_cached");
  });

  test("regenerates when no cached puzzle exists for today", async () => {
    // No date key set -> falls through to generateDailyPuzzle (AI search).
    // generateDailyPuzzle only writes the date key after a puzzle was
    // actually produced (puzzle.ts:664-666); if generation yields nothing it
    // returns null without caching. So: the call must resolve without
    // throwing, the result is a puzzle (string id) or null, and whenever a
    // puzzle is returned the cache was written for today.
    const today = new Date().toISOString().split("T")[0]!;
    const result = await getDailyPuzzle();
    if (result === null) {
      // No puzzle today: the cache date key must NOT claim a puzzle exists.
      expect(localStorage.getItem("trischach-daily-puzzle-date")).toBeNull();
    } else {
      // A returned puzzle is fully formed: string id, valid mateIn, and the
      // cache was written for today.
      expect(typeof result.id).toBe("string");
      expect(result.id.length).toBeGreaterThan(0);
      expect([1, 2, 3]).toContain(result.mateIn);
      expect(["easy", "medium", "hard"]).toContain(result.difficulty);
      const today = new Date().toISOString().split("T")[0]!;
      expect(localStorage.getItem("trischach-daily-puzzle-date")).toBe(today);
    }
  });
});

describe("puzzle persistence shape guards", () => {
  beforeEach(() => {
    abandonPuzzle();
    localStorage.clear();
  });

  test("loadPuzzles rejects non-array JSON and drops malformed entries", () => {
    localStorage.setItem(
      PUZZLE_STORAGE_KEY,
      JSON.stringify({ not: "an array" }),
    );
    expect(loadPuzzles()).toEqual([]);

    localStorage.setItem(
      PUZZLE_STORAGE_KEY,
      JSON.stringify([
        { id: 42, fen: "Fp0,0#0" },
        makePuzzle({ id: "ok" }),
        null,
        { id: "nofen" },
      ]),
    );
    const loaded = loadPuzzles();
    expect(loaded).toHaveLength(1);
    expect(loaded[0]!.id).toBe("ok");
  });

  test("loadProgress sanitizes field types and drops non-objects", () => {
    localStorage.setItem(
      PUZZLE_PROGRESS_KEY,
      JSON.stringify({
        currentPuzzleId: 42,
        currentMoveIndex: "x",
        userMoves: "nope",
        startTime: "abc",
        isComplete: "yes",
        isFailed: 1,
        hintUsed: null,
      }),
    );
    const p = loadProgress() as unknown as Record<string, unknown>;
    expect(p).not.toBeNull();
    expect(p.currentMoveIndex).toBe(0);
    expect(p.userMoves).toEqual([]);
    expect(p.isComplete).toBe(false);
    expect(p.isFailed).toBe(false);
    expect(p.hintUsed).toBe(false);
    expect(p.startTime).toBe(0);
    expect(p.currentPuzzleId).toBeUndefined();

    localStorage.setItem(PUZZLE_PROGRESS_KEY, "5");
    expect(loadProgress()).toBeNull();
  });

  test("getDailyPuzzle ignores a malformed cached puzzle and regenerates", async () => {
    const today = new Date().toISOString().split("T")[0]!;
    localStorage.setItem("trischach-daily-puzzle-date", today);
    localStorage.setItem("trischach-daily-puzzle", JSON.stringify({ id: 123 }));
    const result = await getDailyPuzzle();
    // Either null (generation yielded nothing here) or a well-formed
    // puzzle — never the malformed cache object.
    if (result !== null) {
      expect(typeof result.id).toBe("string");
      expect(typeof result.fen).toBe("string");
    }
  });

  test("getPuzzleSessionStats clamps negatives and rejects negative best time", () => {
    localStorage.setItem(
      "trischach-puzzle-stats",
      JSON.stringify({
        attempts: -3,
        solved: "x",
        failed: -1,
        hintsUsed: -2,
        totalSeconds: -9,
        bestTimeSeconds: -5,
      }),
    );
    expect(getPuzzleSessionStats()).toEqual({
      attempts: 0,
      solved: 0,
      failed: 0,
      hintsUsed: 0,
      totalSeconds: 0,
      bestTimeSeconds: null,
    });
  });

  test("getDailyPuzzle survives blocked storage (getItem throws)", async () => {
    const throwing = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("SecurityError");
      },
      removeItem: () => {},
      clear: () => {},
      key: () => null,
      length: 0,
    };
    vi.stubGlobal("localStorage", throwing);
    try {
      // The date-key read sat outside any try — blocked storage used to
      // reject the whole daily-puzzle load instead of regenerating.
      const result = await getDailyPuzzle();
      expect(result === null || typeof result.id === "string").toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test("getPuzzleStreak clamps negatives and drops non-string dates", () => {
    localStorage.setItem(
      STREAK_KEY,
      JSON.stringify({
        current: -5,
        best: "x",
        lastSolvedDate: 12345,
        totalDailySolved: -2,
      }),
    );
    expect(getPuzzleStreak()).toEqual({
      current: 0,
      best: 0,
      lastSolvedDate: null,
      totalDailySolved: 0,
    });
  });
});

describe("generatePuzzlesFromBook engine-config hygiene", () => {
  test("restores AI depth and personality after mate search", async () => {
    setAIDepth(3);
    setAIPersonality("balanced");
    OPENING_BOOK.clear();
    // One book position with no fire pieces at all: the mate search runs
    // through every depth (setting depth + "tactical" per iteration, each
    // instantly null because fire has no legal move) and finds nothing —
    // the caller's engine config must survive untouched.
    OPENING_BOOK.set("Wk2,-2|Nk-2,2#0", [
      {
        move: { pieceId: "x", targetQ: 0, targetR: 1 },
        weight: 10,
      } as never,
    ]);
    try {
      const puzzles = await generatePuzzlesFromBook(1);
      expect(puzzles).toEqual([]);
      expect(getAIDepth()).toBe(3);
      expect(getPersonality()).toBe("balanced");
    } finally {
      OPENING_BOOK.clear();
      setAIDepth(3);
      setAIPersonality("balanced");
    }
  });
});

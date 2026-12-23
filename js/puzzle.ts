/**
 * TriSchach Puzzle Mode
 * Loads and manages "Mate in N" puzzles (puzzles.json, scripts/gen-puzzles.ts).
 */

import { Game, GAME_STATE, GameState } from "./game.ts";
import { Hex } from "./hex.ts";
import { generateBoard } from "./board.ts";
import type { Piece, Faction, PieceType, Cell } from "./types.ts";

// ─── Types ────────────────────────────────────────────────────────────────

export interface Puzzle {
  id: string;
  fen: string; // Simplified position representation
  initialMoves: PuzzleMove[]; // Moves to reach puzzle position
  solution: PuzzleMove[]; // Best line to mate
  mateIn: number; // Theoretical mate distance
  difficulty: "easy" | "medium" | "hard";
  faction: Faction; // Side to move and deliver mate
  /** Other first moves that force the mate as well. */
  alternatives?: PuzzleAlternative[];
  createdAt: number;
  stats?: {
    attempts: number;
    solved: number;
    avgTime: number;
  };
}

export interface PuzzleStep {
  pieceId: string;
  to: { q: number; r: number };
}

export interface PuzzleAlternative extends PuzzleStep {
  /** What the opponent answers. */
  reply: PuzzleStep;
}

export interface PuzzleMove {
  pieceId: string;
  pieceType: PieceType;
  faction: Faction;
  from: { q: number; r: number };
  to: { q: number; r: number };
  isCapture: boolean;
  isCheck: boolean;
  isMate: boolean;
  san: string; // Standard Algebraic Notation
}

export interface PuzzleState {
  currentPuzzle: Puzzle | null;
  currentMoveIndex: number;
  userMoves: PuzzleMove[];
  startTime: number;
  isComplete: boolean;
  isFailed: boolean;
  hintUsed: boolean;
  /** Only present in the persisted progress blob (see saveProgress). */
  currentPuzzleId?: string;
  expectedMove?: PuzzleMove;
}

// handleCellClick mutates game.state at runtime, but TS narrows it via
// control-flow analysis and wrongly concludes state can never be "game_over"
// after the click calls. Compare against the raw string to avoid that pitfall.
function isGameOverState(state: GameState): boolean {
  return (state as string) === GAME_STATE.GAME_OVER;
}

// ─── Constants ────────────────────────────────────────────────────────────

const PUZZLE_STORAGE_KEY = "trischach-puzzles";
const PUZZLE_PROGRESS_KEY = "trischach-puzzle-progress";

// ─── Positions ───────────────────────────────────────────────────────────

/**
 * Reconstruct a Game instance from its stored position.
 */

function typeFromChar(c: string | undefined): string {
  switch (c) {
    case "k":
      return "king";
    case "q":
      return "queen";
    case "r":
      return "rook";
    case "b":
      return "bishop";
    case "n":
      return "knight";
    default:
      return "pawn";
  }
}

export function reconstructGameFromHash(hash: string): Game | null {
  try {
    const [piecesStr, factionIdxStr] = hash.split("#");
    const factionIdx = parseInt(factionIdxStr ?? "0", 10);

    const game = new Game();
    const cells = generateBoardForPuzzle();
    game.init(cells);

    // Clear board
    for (const p of game.pieces) p.alive = false;

    // Parse pieces string (format: Fp-4,5|Wk0,0|...)
    if (piecesStr) {
      const pieceEntries = piecesStr.split("|");
      for (const entry of pieceEntries) {
        if (!entry) continue;
        const factionChar = entry[0];
        const typeChar = entry[1];

        const faction: Faction =
          factionChar === "F"
            ? "fire"
            : factionChar === "W"
              ? "water"
              : "nature";
        // Match by faction+type among currently-dead pieces, then MOVE the
        // piece to the stored coordinates. Matching by position (the old code)
        // only worked for unmoved pieces — every mid-game position reconstructed
        // as an empty board, so hasUniqueSolution always returned false.
        //
        // Entries may carry an explicit piece id ("Fq<id>:1,2") from the
        // self-play puzzle generator (puzzles.json v1.2+). With an id we can
        // restore the EXACT piece; without one we fall back to first-dead
        // matching (ambiguous only when duplicates of the same type exist).
        let pieceId: string | null = null;
        let coordsPart = entry.slice(2);
        const colon = coordsPart.indexOf(":");
        if (colon >= 0) {
          pieceId = coordsPart.slice(0, colon);
          coordsPart = coordsPart.slice(colon + 1);
        }
        const coords = coordsPart.split(",");
        const q = Number(coords[0]);
        const r = Number(coords[1]);

        const piece = pieceId
          ? game.pieces.find((p) => p.id === pieceId)
          : game.pieces.find(
              (p) =>
                !p.alive &&
                p.faction === faction &&
                p.type === typeFromChar(typeChar),
            );
        if (piece) {
          piece.alive = true;
          piece.pos = new Hex(q, r);
        }
      }
    }

    game.currentFactionIdx = factionIdx % 3;
    const factions = ["fire", "water", "nature"] as const;
    game.currentFaction = factions[game.currentFactionIdx] ?? "fire";
    // Factions with no pieces in the hash were already eliminated when the
    // position was serialized. Without this, turn rotation would stop at the
    // dead faction and replayed solutions would desync (wrong side to move).
    for (const f of factions) {
      const hasAlive = game.pieces.some((p) => p.alive && p.faction === f);
      if (!hasAlive) game.eliminatedFactions.add(f);
    }
    game._rebuildOccupiedMap();

    return game;
  } catch {
    return null;
  }
}

/**
 * Generate a simple board for puzzle reconstruction (no SVG needed).
 */
function generateBoardForPuzzle(): Map<string, Cell> {
  return generateBoard();
}

/**
 * Find all legal moves that immediately mate (eliminate) from the side to move.
 * Used for mate-in-1 generation and uniqueness checks.
 * Always uses the select → target click sequence (Game state machine).
 */
export function findAllImmediateMatingMoves(game: Game): PuzzleMove[] {
  const mates: PuzzleMove[] = [];
  const pieces = game
    .getAlivePieces()
    .filter((p) => p.faction === game.currentFaction);

  for (const piece of pieces) {
    const { moves, attacks } = game.getLegalMoves(piece);
    for (const target of [...moves, ...attacks]) {
      const isCapture = !!game.getPieceAt(target);
      const testGame = cloneGameForTest(game);
      const testPiece = testGame.getPieceAt(piece.pos);
      if (!testPiece) continue;

      const selectResult = testGame.handleCellClick(testPiece.pos);
      if (!selectResult || selectResult.action !== "select") continue;

      const moveResult = testGame.handleCellClick(target);
      if (
        !moveResult ||
        (moveResult.action !== "move" && moveResult.action !== "combat")
      ) {
        continue;
      }

      const final = testGame.pendingPromotion
        ? testGame.completePromotion("queen")
        : moveResult;
      const isMate = isGameOverState(testGame.state) || !!final?.checkmate;

      if (isMate) {
        mates.push({
          pieceId: piece.id,
          pieceType: piece.type,
          faction: piece.faction,
          from: { q: piece.pos.q, r: piece.pos.r },
          to: { q: target.q, r: target.r },
          isCapture,
          isCheck: true,
          isMate: true,
          san: formatSAN(piece, target, isCapture, true, true),
        });
      }
    }
  }
  return mates;
}

/**
 * True if the puzzle's first move is unique among immediate mating moves.
 * Mate-in-1 requires exactly one mating move matching the solution.
 * Longer mates require no faster (immediate) alternative mate.
 */
export function hasUniqueSolution(puzzle: Puzzle): boolean {
  const game = deserializePosition(puzzle.fen);
  if (!game) return false;

  const first = puzzle.solution[0];
  if (!first) return false;

  const mates = findAllImmediateMatingMoves(game);
  const matchesFirst = (m: PuzzleMove) =>
    m.pieceId === first.pieceId &&
    m.to.q === first.to.q &&
    m.to.r === first.to.r &&
    m.from.q === first.from.q &&
    m.from.r === first.from.r;

  if (puzzle.mateIn <= 1 || puzzle.solution.length === 1) {
    return mates.length === 1 && matchesFirst(mates[0]!);
  }

  // Multi-move: no alternative immediate mate (or only the solution first move).
  if (mates.length === 0) return true;
  return mates.length === 1 && matchesFirst(mates[0]!);
}

// ─── Puzzle State Management ─────────────────────────────────────────────

let puzzleState: PuzzleState = {
  currentPuzzle: null,
  currentMoveIndex: 0,
  userMoves: [],
  startTime: 0,
  isComplete: false,
  isFailed: false,
  hintUsed: false,
};

export function getPuzzleState(): PuzzleState {
  return { ...puzzleState };
}

export function loadPuzzle(puzzle: Puzzle): void {
  puzzleState = {
    currentPuzzle: puzzle,
    currentMoveIndex: 0,
    userMoves: [],
    startTime: Date.now(),
    isComplete: false,
    isFailed: false,
    hintUsed: false,
  };
  saveProgress();
}

export function makePuzzleMove(
  _game: Game,
  pieceId: string,
  target: Hex,
): { correct: boolean; expectedMove?: PuzzleMove; gameOver: boolean } {
  if (!puzzleState.currentPuzzle || puzzleState.isComplete) {
    return { correct: false, gameOver: false };
  }

  const expectedMove =
    puzzleState.currentPuzzle.solution[puzzleState.currentMoveIndex];
  if (!expectedMove) {
    return { correct: false, gameOver: true };
  }

  const isCorrect =
    pieceId === expectedMove.pieceId &&
    target.q === expectedMove.to.q &&
    target.r === expectedMove.to.r;

  if (isCorrect) {
    puzzleState.userMoves.push(expectedMove);
    puzzleState.currentMoveIndex++;

    // Check if puzzle is complete
    if (
      puzzleState.currentMoveIndex >= puzzleState.currentPuzzle.solution.length
    ) {
      puzzleState.isComplete = true;
      updatePuzzleStats(true);
      const hintsUsed = puzzleState.hintUsed;
      const elapsedSeconds = Math.max(
        0,
        Math.round((Date.now() - puzzleState.startTime) / 1000),
      );
      updateSessionStats(true, elapsedSeconds);
      if (hintsUsed) bumpHintsUsed();
      saveProgress();
      return { correct: true, gameOver: true };
    }

    saveProgress();
    return { correct: true, gameOver: false };
  } else {
    puzzleState.isFailed = true;
    updatePuzzleStats(false);
    updateSessionStats(false, 0);
    saveProgress();
    return { correct: false, expectedMove, gameOver: false };
  }
}

function bumpHintsUsed(): void {
  const s = getPuzzleSessionStats();
  s.hintsUsed += 1;
  try {
    localStorage.setItem(PUZZLE_STATS_KEY, JSON.stringify(s));
  } catch (e) {
    console.warn("Failed to save puzzle stats:", e);
  }
}

function describeStep(game: Game, step: PuzzleStep): PuzzleMove | null {
  const piece = game.pieces.find((p) => p.alive && p.id === step.pieceId);
  if (!piece) return null;
  return {
    pieceId: piece.id,
    pieceType: piece.type,
    faction: piece.faction,
    from: { q: piece.pos.q, r: piece.pos.r },
    to: { q: step.to.q, r: step.to.r },
    isCapture: !!game.getPieceAt(new Hex(step.to.q, step.to.r)),
    isCheck: false,
    isMate: false,
    san: "",
  };
}

function playStep(game: Game, step: PuzzleStep): void {
  const piece = game.pieces.find((p) => p.alive && p.id === step.pieceId);
  if (!piece) return;
  game.handleCellClick(piece.pos);
  game.handleCellClick(new Hex(step.to.q, step.to.r));
  if (game.pendingPromotion) game.completePromotion("queen");
}

/**
 * A puzzle can have more than one right move: any mate at the end, and the
 * stored alternatives at the start. If the player found one of them, the
 * running puzzle continues along that line. `game` is only read.
 */
export function followPlayerMove(
  game: Game,
  pieceId: string,
  target: { q: number; r: number },
): void {
  const puzzle = puzzleState.currentPuzzle;
  if (!puzzle || puzzleState.isComplete) return;
  const index = puzzleState.currentMoveIndex;
  const isMove = (m: PuzzleStep) =>
    m.pieceId === pieceId && m.to.q === target.q && m.to.r === target.r;
  const expected = puzzle.solution[index];
  if (!expected || isMove(expected)) return;

  let line: PuzzleMove[] | null = null;
  if (index === puzzle.solution.length - 1) {
    const mate = findAllImmediateMatingMoves(game).find(isMove);
    if (mate) line = [...puzzle.solution.slice(0, index), mate];
  } else if (index === 0) {
    const other = puzzle.alternatives?.find(isMove);
    if (other) {
      const board = cloneGameForTest(game);
      const first = describeStep(board, other);
      playStep(board, other);
      const reply = describeStep(board, other.reply);
      playStep(board, other.reply);
      const mate = findAllImmediateMatingMoves(board)[0];
      if (first && reply && mate) line = [first, reply, mate];
    }
  }
  if (line) puzzleState.currentPuzzle = { ...puzzle, solution: line };
}

export function requestHint(): PuzzleMove | null {
  if (!puzzleState.currentPuzzle || puzzleState.isComplete) return null;
  puzzleState.hintUsed = true;
  saveProgress();
  return (
    puzzleState.currentPuzzle.solution[puzzleState.currentMoveIndex] || null
  );
}

export function resetPuzzle(): void {
  if (puzzleState.currentPuzzle) {
    puzzleState.currentMoveIndex = 0;
    puzzleState.userMoves = [];
    puzzleState.startTime = Date.now();
    puzzleState.isComplete = false;
    puzzleState.isFailed = false;
    puzzleState.hintUsed = false;
    saveProgress();
  }
}

export function abandonPuzzle(): void {
  puzzleState = {
    currentPuzzle: null,
    currentMoveIndex: 0,
    userMoves: [],
    startTime: 0,
    isComplete: false,
    isFailed: false,
    hintUsed: false,
  };
  // Persist the cleared state, otherwise a reload would resurrect the
  // abandoned puzzle from the previous saveProgress blob.
  saveProgress();
}

// ─── Persistence ──────────────────────────────────────────────────────────

export function savePuzzles(puzzles: Puzzle[]): void {
  try {
    localStorage.setItem(PUZZLE_STORAGE_KEY, JSON.stringify(puzzles));
  } catch (e) {
    console.warn("Failed to save puzzles:", e);
  }
}

export function loadPuzzles(): Puzzle[] {
  try {
    const data = localStorage.getItem(PUZZLE_STORAGE_KEY);
    if (data) {
      const parsed: unknown = JSON.parse(data);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (p): p is Puzzle =>
          !!p &&
          typeof p === "object" &&
          typeof (p as Puzzle).id === "string" &&
          typeof (p as Puzzle).fen === "string",
      );
    }
  } catch (e) {
    console.warn("Failed to load puzzles:", e);
  }
  return [];
}

export function saveProgress(): void {
  try {
    const progress = {
      currentPuzzleId: puzzleState.currentPuzzle?.id,
      // The full puzzle rides along so a reload can restore even when
      // the puzzle is not in the localStorage pool (shipped/daily
      // puzzles live in puzzles.json / the daily cache, not loadPuzzles).
      puzzle: puzzleState.currentPuzzle ?? undefined,
      currentMoveIndex: puzzleState.currentMoveIndex,
      userMoves: puzzleState.userMoves,
      startTime: puzzleState.startTime,
      isComplete: puzzleState.isComplete,
      isFailed: puzzleState.isFailed,
      hintUsed: puzzleState.hintUsed,
    };
    localStorage.setItem(PUZZLE_PROGRESS_KEY, JSON.stringify(progress));
  } catch (e) {
    console.warn("Failed to save puzzle progress:", e);
  }
}

export function loadProgress(): PuzzleState | null {
  try {
    const data = localStorage.getItem(PUZZLE_PROGRESS_KEY);
    if (!data) return null;
    const raw: unknown = JSON.parse(data);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const r = raw as Record<string, unknown>;
    const index = Number(r.currentMoveIndex);
    const start = Number(r.startTime);
    const storedPuzzle =
      r.puzzle &&
      typeof r.puzzle === "object" &&
      !Array.isArray(r.puzzle) &&
      typeof (r.puzzle as Puzzle).id === "string" &&
      typeof (r.puzzle as Puzzle).fen === "string" &&
      Array.isArray((r.puzzle as Puzzle).solution)
        ? (r.puzzle as Puzzle)
        : null;
    return {
      currentPuzzle: storedPuzzle,
      currentMoveIndex:
        Number.isFinite(index) && index >= 0 ? Math.floor(index) : 0,
      userMoves: Array.isArray(r.userMoves) ? r.userMoves : [],
      startTime: Number.isFinite(start) ? start : 0,
      isComplete: r.isComplete === true,
      isFailed: r.isFailed === true,
      hintUsed: r.hintUsed === true,
      ...(typeof r.currentPuzzleId === "string"
        ? { currentPuzzleId: r.currentPuzzleId }
        : {}),
    } as PuzzleState;
  } catch (e) {
    console.warn("Failed to load puzzle progress:", e);
  }
  return null;
}

/**
 * Restores an in-progress puzzle from storage after a page reload.
 * Returns the puzzle (and sets puzzleState) or null when there is
 * nothing resumable: nothing stored, already complete/failed, the
 * puzzle is gone, or the saved index is outside the solution.
 * userMoves are re-derived from the solution prefix — makePuzzleMove
 * only ever pushes solution entries, so the prefix IS the move list.
 */
export function restorePuzzleProgress(): Puzzle | null {
  const saved = loadProgress();
  if (!saved || saved.isComplete || saved.isFailed) return null;
  const puzzle =
    saved.currentPuzzle ??
    (saved.currentPuzzleId
      ? (loadPuzzles().find((p) => p.id === saved.currentPuzzleId) ?? null)
      : null);
  if (!puzzle || !Array.isArray(puzzle.solution)) return null;
  const index = saved.currentMoveIndex;
  if (index < 0 || index >= puzzle.solution.length) return null;
  puzzleState = {
    currentPuzzle: puzzle,
    currentMoveIndex: index,
    userMoves: puzzle.solution.slice(0, index),
    startTime: saved.startTime > 0 ? saved.startTime : Date.now(),
    isComplete: false,
    isFailed: false,
    hintUsed: saved.hintUsed,
    ...(saved.currentPuzzleId
      ? { currentPuzzleId: saved.currentPuzzleId }
      : {}),
  };
  return puzzle;
}

function updatePuzzleStats(solved: boolean): void {
  if (!puzzleState.currentPuzzle) return;

  const puzzles = loadPuzzles();
  const idx = puzzles.findIndex((p) => p.id === puzzleState.currentPuzzle!.id);
  if (idx >= 0) {
    const puzzle = puzzles[idx]!;
    puzzle.stats = puzzle.stats || {
      attempts: 0,
      solved: 0,
      avgTime: 0,
    };
    puzzle.stats!.attempts++;
    if (solved) puzzle.stats!.solved++;
    const elapsed = (Date.now() - puzzleState.startTime) / 1000;
    const prevAvg = puzzle.stats!.avgTime || 0;
    puzzle.stats!.avgTime =
      (prevAvg * (puzzle.stats!.attempts - 1) + elapsed) /
      puzzle.stats!.attempts;
    savePuzzles(puzzles);
  }
}

// ─── Utility Functions ────────────────────────────────────────────────────

function cloneGameForTest(game: Game): Game {
  const newGame = new Game();
  const cells = generateBoardForPuzzle();
  newGame.init(cells);

  // Copy pieces
  for (const piece of game.pieces) {
    const newPiece = newGame.pieces.find((p) => p.id === piece.id);
    if (newPiece) {
      newPiece.pos = new Hex(piece.pos.q, piece.pos.r);
      newPiece.alive = piece.alive;
      newPiece.hasMoved = piece.hasMoved;
      newPiece.type = piece.type;
      newPiece.faction = piece.faction;
      newPiece.symbol = piece.symbol;
    }
  }

  newGame.currentFactionIdx = game.currentFactionIdx;
  newGame.currentFaction = game.currentFaction;
  newGame.state = game.state;
  newGame.eliminatedFactions = new Set(game.eliminatedFactions);
  newGame._halfmoveClock = game._halfmoveClock;
  newGame._positionHistory = new Map(game._positionHistory);
  newGame._rebuildOccupiedMap();

  return newGame;
}

export function formatSAN(
  piece: Piece,
  target: Hex,
  isCapture: boolean,
  isCheck: boolean,
  isMate: boolean,
): string {
  const pieceLetter =
    piece.type === "pawn" ? "" : (piece.type[0] ?? "").toUpperCase();
  const capture = isCapture ? "x" : "";
  const check = isMate ? "#" : isCheck ? "+" : "";
  return `${pieceLetter}${piece.pos.q},${piece.pos.r}${capture}${target.q},${target.r}${check}`;
}

function deserializePosition(fen: string): Game | null {
  return reconstructGameFromHash(fen);
}

// ─── Daily Puzzle ────────────────────────────────────────────────────────

const DAILY_PUZZLE_KEY = "trischach-daily-puzzle";
const DAILY_PUZZLE_DATE_KEY = "trischach-daily-puzzle-date";
const STREAK_KEY = "trischach-puzzle-streak";
export const PUZZLE_STATS_KEY = "trischach-puzzle-stats";

export interface PuzzleSessionStats {
  attempts: number;
  solved: number;
  failed: number;
  hintsUsed: number;
  totalSeconds: number;
  bestTimeSeconds: number | null;
}

export function getPuzzleSessionStats(): PuzzleSessionStats {
  try {
    const raw = localStorage.getItem(PUZZLE_STATS_KEY);
    if (raw) {
      const s = JSON.parse(raw) as Partial<PuzzleSessionStats>;
      return {
        attempts: Math.max(0, Number(s.attempts) || 0),
        solved: Math.max(0, Number(s.solved) || 0),
        failed: Math.max(0, Number(s.failed) || 0),
        hintsUsed: Math.max(0, Number(s.hintsUsed) || 0),
        totalSeconds: Math.max(0, Number(s.totalSeconds) || 0),
        bestTimeSeconds:
          typeof s.bestTimeSeconds === "number" &&
          Number.isFinite(s.bestTimeSeconds) &&
          s.bestTimeSeconds >= 0
            ? s.bestTimeSeconds
            : null,
      };
    }
  } catch (e) {
    console.warn("Failed to load puzzle stats:", e);
  }
  return {
    attempts: 0,
    solved: 0,
    failed: 0,
    hintsUsed: 0,
    totalSeconds: 0,
    bestTimeSeconds: null,
  };
}

function updateSessionStats(solved: boolean, elapsedSeconds: number): void {
  const s = getPuzzleSessionStats();
  s.attempts += 1;
  if (solved) {
    s.solved += 1;
    s.totalSeconds += elapsedSeconds;
    if (s.bestTimeSeconds === null || elapsedSeconds < s.bestTimeSeconds) {
      s.bestTimeSeconds = elapsedSeconds;
    }
  } else {
    s.failed += 1;
  }
  try {
    localStorage.setItem(PUZZLE_STATS_KEY, JSON.stringify(s));
  } catch (e) {
    console.warn("Failed to save puzzle stats:", e);
  }
}

export interface PuzzleStreak {
  current: number;
  best: number;
  lastSolvedDate: string | null;
  totalDailySolved: number;
}

export function todayISO(now: Date = new Date()): string {
  return now.toISOString().split("T")[0]!;
}

function previousISO(date: string): string {
  const d = new Date(`${date}T12:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().split("T")[0]!;
}

export function getPuzzleStreak(): PuzzleStreak {
  try {
    const raw = localStorage.getItem(STREAK_KEY);
    if (raw) {
      const s = JSON.parse(raw) as Partial<PuzzleStreak>;
      return {
        current: Math.max(0, Number(s.current) || 0),
        best: Math.max(0, Number(s.best) || 0),
        lastSolvedDate:
          typeof s.lastSolvedDate === "string" ? s.lastSolvedDate : null,
        totalDailySolved: Math.max(0, Number(s.totalDailySolved) || 0),
      };
    }
  } catch (e) {
    console.warn("Failed to load puzzle streak:", e);
  }
  return { current: 0, best: 0, lastSolvedDate: null, totalDailySolved: 0 };
}

function savePuzzleStreak(streak: PuzzleStreak): void {
  try {
    localStorage.setItem(STREAK_KEY, JSON.stringify(streak));
  } catch (e) {
    console.warn("Failed to save puzzle streak:", e);
  }
}

/** Whether today's daily puzzle was already solved (streak counted). */
export function isDailySolvedToday(date: string = todayISO()): boolean {
  return getPuzzleStreak().lastSolvedDate === date;
}

/** True if `puzzle` is the cached daily puzzle for today. */
export function isTodaysDailyPuzzle(puzzle: Puzzle): boolean {
  try {
    if (localStorage.getItem(DAILY_PUZZLE_DATE_KEY) !== todayISO()) {
      return false;
    }
    const data = localStorage.getItem(DAILY_PUZZLE_KEY);
    if (!data) return false;
    const daily = JSON.parse(data) as Puzzle;
    return daily.id === puzzle.id;
  } catch {
    return false;
  }
}

/**
 * Record a successful daily-puzzle solve. Idempotent for the same day.
 * Streak continues if the previous solve was yesterday; otherwise resets to 1.
 */
export function recordDailyPuzzleSolved(
  date: string = todayISO(),
): PuzzleStreak {
  const streak = getPuzzleStreak();
  if (streak.lastSolvedDate === date) {
    return streak;
  }

  if (streak.lastSolvedDate === previousISO(date)) {
    streak.current += 1;
  } else {
    streak.current = 1;
  }
  streak.best = Math.max(streak.best, streak.current);
  streak.lastSolvedDate = date;
  streak.totalDailySolved += 1;
  savePuzzleStreak(streak);
  return streak;
}

export async function getDailyPuzzle(): Promise<Puzzle | null> {
  const today = todayISO();
  let storedDate: string | null = null;
  try {
    storedDate = localStorage.getItem(DAILY_PUZZLE_DATE_KEY);
  } catch {
    storedDate = null; // blocked storage: fall through to regeneration
  }

  if (storedDate === today) {
    try {
      const data = localStorage.getItem(DAILY_PUZZLE_KEY);
      if (data) {
        const cached = JSON.parse(data) as Partial<Puzzle>;
        // A malformed cache entry (wrong shape) must not be handed to the
        // board UI — fall through and regenerate instead.
        if (
          typeof cached.id === "string" &&
          typeof cached.fen === "string" &&
          Array.isArray(cached.solution)
        ) {
          return cached as Puzzle;
        }
      }
    } catch {
      // Fall through to generate new
    }
  }

  // Generate new daily puzzle
  return generateDailyPuzzle(today);
}

/** Load the shipped puzzle pool (puzzles.json, generated by scripts/gen-puzzles.ts). */
export async function loadShippedPuzzles(): Promise<Puzzle[]> {
  try {
    const res = await fetch("./puzzles.json", { cache: "no-cache" });
    if (!res.ok) return [];
    const data = (await res.json()) as { puzzles?: Puzzle[] };
    return Array.isArray(data.puzzles) ? data.puzzles : [];
  } catch (e) {
    console.warn("Failed to load puzzles.json:", e);
    return [];
  }
}

/**
 * Deterministic pseudo-random index in [0, n) derived from an ISO date string.
 * Same date + pool size => same puzzle for every player (true "daily" puzzle).
 */
export function dailyPuzzleIndex(date: string, n: number): number {
  // FNV-1a hash over the date string.
  let h = 0x811c9dc5;
  for (let i = 0; i < date.length; i++) {
    h ^= date.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h % n;
}

/** How many puzzles of each tier the selection offers. */
const SELECTION = { easy: 4, medium: 3, hard: 3 } as const;

/** A random choice from every tier, the easy ones first. */
export function pickSelection(puzzles: Puzzle[]): Puzzle[] {
  const shuffled = puzzles
    .map((puzzle) => ({ puzzle, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ puzzle }) => puzzle);
  return (["easy", "medium", "hard"] as const).flatMap((tier) =>
    shuffled.filter((p) => p.difficulty === tier).slice(0, SELECTION[tier]),
  );
}

/** By day of the week: easy on weekends, hard on Fridays, else medium. */
export function preferredDifficulty(date: string): "easy" | "medium" | "hard" {
  const dow = new Date(`${date}T12:00:00.000Z`).getUTCDay();
  if (dow === 0 || dow === 6) return "easy";
  return dow === 5 ? "hard" : "medium";
}

async function generateDailyPuzzle(date: string): Promise<Puzzle | null> {
  const puzzles = await loadShippedPuzzles();
  if (puzzles.length === 0) return null;

  // Deterministic per-date selection; prefer the day's difficulty tier,
  // fall back to the whole pool when the tier is empty.
  const preferred = puzzles.filter(
    (p) => p.difficulty === preferredDifficulty(date),
  );
  const pool = preferred.length > 0 ? preferred : puzzles;
  const daily = pool[dailyPuzzleIndex(date, pool.length)]!;

  try {
    localStorage.setItem(DAILY_PUZZLE_KEY, JSON.stringify(daily));
    localStorage.setItem(DAILY_PUZZLE_DATE_KEY, date);
  } catch (e) {
    console.warn("Failed to save daily puzzle:", e);
  }

  return daily;
}

// ─── Export for debugging ────────────────────────────────────────────────

export {
  PUZZLE_STORAGE_KEY,
  PUZZLE_PROGRESS_KEY,
  DAILY_PUZZLE_KEY,
  DAILY_PUZZLE_DATE_KEY,
  STREAK_KEY,
};

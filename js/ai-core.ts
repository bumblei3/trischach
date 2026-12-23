/**
 * TriSchach AI Core: the search, and the one entry to the whole engine.
 *
 * Used by the main thread (ai.ts) and the worker (ai-worker.ts). Shared logic
 * belongs here or in one of the parts re-exported below, never in those two.
 */

import { getValidMoves } from "./pieces.ts";
import { getRPSResult, FACTION } from "./board.ts";
import { Hex } from "./hex.ts";
import {
  isKingdomCheck,
  isCheckmateInternal,
  isStalemateInternal,
} from "./game-check.ts";
import { evaluateBoard } from "./ai-eval.ts";
import {
  getAllActions,
  getCheckEscapeType,
  rebuildOccupiedMap,
  REVERSAL_PENALTY,
  SEEN_POSITION_PENALTY,
  KINGMAKER_RPS_LOSS,
  KINGMAKER_RPS_WIN,
  GAME_WIN_SCORE,
  isActionReversal,
  searchPositionKey,
  searchMoveStack,
  isPathReversal,
  clearSearchMoveStack,
  simulateMove,
  undoMove,
} from "./ai-moves.ts";
import {
  reconstructAction,
  computeZobristHash,
  isTTProbeHit,
  isTTProbeBounds,
  ttProbe,
  ttStore,
  ttNewSearch,
  ttClear,
} from "./ai-transposition.ts";
import { TURN_ORDER, getSeeValue, quickSee } from "./ai-values.ts";
import type { IGame, Faction, Piece, AIAction, SearchResult } from "./types.ts";

export * from "./ai-eval.ts";
export * from "./ai-moves.ts";
export * from "./ai-personality.ts";
export * from "./ai-transposition.ts";
export * from "./ai-values.ts";

// ─── Adaptive Time Management ────────────────────────────────────

export function calculateTimeBudget(game: IGame): number {
  const pieceCount = game.getAlivePieces
    ? game.getAlivePieces().length
    : game.pieces.filter((p) => p.alive).length;
  const actions = getAllActions(game, game.currentFaction);
  const legalMoves = actions.length;

  let budget = 3000;

  // Zug-Budget bewusst klein: gemessen (2026-10-20) bringt die frühere Skala
  // (1500-5500 ms) gegen depth1 und random KEINEN Unterschied — identische
  // Ergebnisse bei 400/800/Default-Budget und über fünf Wiederholungen hinweg
  // (bench/engine-strength-depth3-n20-depth1-budget400-repeats5.txt). Die
  // Bedenkzeit war also reine Latenz für den Spieler (bis 4 s pro Zug) — und
  // ein zeitbudgetierter Lauf ist nur reproduzierbar, solange die Deadline
  // nicht greift. Skala daher ~1/8, Form (mehr Steine = weniger Zeit) bleibt.
  if (pieceCount > 35) {
    budget = 200;
  } else if (pieceCount > 25) {
    budget = 300;
  } else if (pieceCount > 15) {
    budget = 400;
  } else if (pieceCount > 8) {
    budget = 500;
  } else {
    budget = 600;
  }

  if (isKingdomCheck(game, game.currentFaction)) {
    budget += 150;
  }

  if (legalMoves < 5) {
    budget += 150;
  } else if (legalMoves > 40) {
    budget -= 50;
  }

  budget = Math.max(100, Math.min(TIME_LIMIT_MS, budget));
  return budget;
}

// ─── Configuration ──────────────────────────────────────────────

export let MAX_DEPTH = 3;
export let TIME_LIMIT_MS = 5000;

// Absolute hard ceiling on a single calculateBestMove call. Independent of the
// per-node deadline sampling, this guarantees the search thread/fork returns
// even on slow runtimes (e.g. CI on a shared runner) where one deep iteration
// can exceed the soft budget and would otherwise block the process.
// 1500 statt 4000: passt zur neuen Budget-Skala (150-900 ms je Zug) —
// ein einzelner Zug darf den Spieler nicht sekundenlang warten lassen.
export const MAX_SEARCH_MS = 1500;

export function setAIDepth(depth: number): void {
  MAX_DEPTH = Math.max(1, Math.min(12, depth));
}

export function setAITimeLimit(ms: number): void {
  TIME_LIMIT_MS = Math.max(100, Math.min(8000, ms));
}

// Tie-break mode for equally-scored root moves in greedyBestMove. When true
// (default), the first equally-good move is chosen deterministically (games
// are reproducible, Elo measurements are noise-free). When false, a random
// tie-break is used — kept only for A/B benchmarking against the old behavior.
let TIEBREAK_DETERMINISTIC = true;
export function setTieBreakMode(deterministic: boolean): void {
  TIEBREAK_DETERMINISTIC = deterministic;
}
export function getTieBreakMode(): boolean {
  return TIEBREAK_DETERMINISTIC;
}

export function getAIDepth(): number {
  return MAX_DEPTH;
}

/*
 * Leaf (terminal-node) evaluation for the iterative-deepening / quiesce search.
 *
 * Plain `evaluateBoard` is a static estimate used for futility/razoring/probcut
 * pruning decisions. The true leaf evaluation also accounts for the two
 * kingmaker / capture-reply dynamics that quiet material gains miss:
 *   - kingmakerTerm : 2v1 RPS survival / game-win value (the engine must see
 *                     that mating a faction in a losing RPS cycle is still a
 *                     loss, and vice versa).
 *   - captureReplyPenalty : the SEE value of the most valuable piece the
 *                     next player can take for free, so leaf positions that
 *                     leave material hanging are scored down.
 *
 * These terms belong on the leaf only: futility/razoring/probcut positions
 * still use the raw static `evaluateBoard`. At the leaf they are cheap enough
 * (quiesce only follows capture / tactical lines) and they are what turns the
 * deeper path from "cautious" into "winning".
 */
export function evaluateLeaf(game: IGame, faction: Faction): number {
  return (
    evaluateBoard(game, faction) +
    kingmakerTerm(game, faction) -
    captureReplyPenalty(game, faction)
  );
}

// ─── Search Algorithms ────────────────────────────────────────

export const killerMoves: Record<string, boolean> = {};
export const historyTable: Record<string, number> = {};

// Futility margins (centipawns) - depth 1, 2, 3 (extend for depths up to 12)
export const FUTILITY_MARGINS = [
  0, 150, 300, 500, 700, 900, 1100, 1300, 1500, 1700, 1900, 2100, 2300,
];

// ─── Late Move Reductions (LMR) ───────────────────────────────
// Reduce depth for moves later in the move list (less likely to be best)
// Formula: reduction = log2(depth) * log2(moveIndex) / scalingFactor
export const LMR_BASE_REDUCTION = 0.6; // Base reduction factor
export const LMR_MIN_DEPTH = 3; // Minimum depth to apply LMR
export const LMR_MOVE_THRESHOLD = 3; // First N moves get full depth

// ─── Probcut ───────────────────────────────────────────────────
// At high depths, if static eval suggests a move is way above beta,
// do a reduced-depth search to verify before full search
export const PROBCUT_DEPTH = 5; // Minimum depth for probcut
export const PROBCUT_MARGIN = 150; // Centipawns above beta to trigger
export const PROBCUT_REDUCTION = 3; // Depth reduction for probcut search

let searchDeadline = 0;
let searchStart = 0;
export let nodesSearched = 0;

/**
 * Prepare a fresh search: set a valid time window and clear all search-local
 * state (transposition table, killer moves, history heuristic, node counter).
 *
 * The module-level search globals (`searchStart` / `searchDeadline`) are only
 * initialised by the high-level entry points (`iterativeDeepening`).
 * A bare `minimax` call therefore inherits stale globals —
 * typically a deadline in the past — and immediately returns the timeout
 * branch (`action: null`). Tests and any caller wanting a single deterministic
 * `minimax` search must call `beginSearch()` first.
 *
 * @param timeBudgetMs - Time window for this search (capped at MAX_SEARCH_MS).
 */
export function beginSearch(timeBudgetMs = MAX_SEARCH_MS): void {
  searchStart = Date.now();
  searchDeadline = searchStart + Math.min(timeBudgetMs, MAX_SEARCH_MS);
  nodesSearched = 0;
  ttClear();
  for (const k of Object.keys(killerMoves)) delete killerMoves[k];
  for (const k of Object.keys(historyTable)) delete historyTable[k];
  clearSearchMoveStack();
}

/**
 * Alpha-beta minimax search with iterative deepening support
 * @param game - The game state (will be mutated during search)
 * @param depth - Search depth remaining
 * @param alpha - Alpha bound
 * @param beta - Beta bound
 * @param maximizingFaction - Faction we're evaluating from
 * @param currentFaction - Faction to move
 * @param deadline - Optional custom deadline override
 */
export function minimax(
  game: IGame,
  depth: number,
  alpha: number,
  beta: number,
  maximizingFaction: Faction,
  currentFaction: Faction,
  deadline: number | null = null,
): SearchResult {
  nodesSearched++;
  const effectiveDeadline = deadline !== null ? deadline : searchDeadline;
  // Sample the soft deadline every 256 nodes, AND enforce an absolute hard
  // ceiling so a single deep iteration on a slow runtime cannot exceed
  // MAX_SEARCH_MS and block the process (which hangs CI on shared runners).
  if (
    (nodesSearched % 256 === 0 && Date.now() > effectiveDeadline) ||
    Date.now() - searchStart > MAX_SEARCH_MS
  ) {
    return {
      score: evaluateLeaf(game, maximizingFaction),
      action: null,
      timeout: true,
    };
  }

  // Use incremental Zobrist hash if available, otherwise compute
  const hash =
    game._zobristHash !== undefined
      ? game._zobristHash
      : computeZobristHash(game);

  const ttProbeResult = ttProbe(hash, depth, alpha, beta);
  if (ttProbeResult) {
    if (isTTProbeHit(ttProbeResult)) {
      // Exact hit or depth-sufficient bound
      const action = reconstructAction(game, ttProbeResult.action);
      return { score: ttProbeResult.score, action };
    }
    // TT hit but depth not sufficient - use narrowed bounds
    if (isTTProbeBounds(ttProbeResult)) {
      alpha = ttProbeResult.alpha;
      beta = ttProbeResult.beta;
    }
  }

  if (game.state === "game_over") {
    return { score: evaluateLeaf(game, maximizingFaction), action: null };
  }

  const actions = getAllActions(game, currentFaction);
  if (actions.length === 0) {
    return { score: evaluateLeaf(game, maximizingFaction), action: null };
  }

  if (depth <= 0) {
    return quiesce(game, alpha, beta, maximizingFaction, currentFaction);
  }

  // ─── Null-Move Pruning (R=2) ───────────────────────────────────────
  // Only when: depth >= 3, not in check, current faction has > 1 piece, AND
  // the search window has a finite beta. With an open window (beta = Infinity,
  // e.g. the root call with ±Infinity bounds) the null-move refutation branch
  // below would return { score: beta, action: null } — i.e. score = Infinity
  // and NO move — silently losing the best move at the root. Null-move pruning
  // is only sound inside a bounded window, so require a finite beta.
  const inCheck = isKingdomCheck(game, currentFaction);
  const myPieces = game.pieces.filter(
    (p) => p.faction === currentFaction && p.alive,
  );
  const canNullMove =
    depth >= 3 && !inCheck && myPieces.length > 1 && Number.isFinite(beta);

  if (canNullMove) {
    // Save current faction index, switch to next faction (pass turn)
    const savedFactionIdx = game.currentFactionIdx;
    const factions: Faction[] = [FACTION.FIRE, FACTION.WATER, FACTION.NATURE];
    let nextIdx = (game.currentFactionIdx + 1) % 3;
    let nextFaction = factions[nextIdx]!;
    while (game.eliminatedFactions.has(nextFaction)) {
      nextIdx = (nextIdx + 1) % 3;
      nextFaction = factions[nextIdx]!;
    }
    game.currentFactionIdx = nextIdx;
    game.currentFaction = nextFaction;
    rebuildOccupiedMap(game);

    const R = 2; // Null-move reduction
    const nullResult = minimax(
      game,
      depth - 1 - R,
      -beta,
      -beta + 1,
      maximizingFaction,
      game.currentFaction,
      effectiveDeadline,
    );

    // Restore
    game.currentFactionIdx = savedFactionIdx;
    game.currentFaction = factions[savedFactionIdx]!;
    rebuildOccupiedMap(game);

    if (!nullResult.timeout && -nullResult.score >= beta) {
      return { score: beta, action: null }; // Null-move refutation: position is too good
    }
  }

  // Get TT best move for move ordering (from probe result)
  const ttBestMove =
    ttProbeResult && ttProbeResult.bestMove ? ttProbeResult.bestMove : null;

  let bestScore = -Infinity;
  let bestAction: AIAction | null = null;

  actions.sort((a, b) => {
    // Primary: TT move (highest priority)
    if (ttBestMove) {
      const aIsTT =
        a.piece.id === ttBestMove.pieceId &&
        a.target.key === ttBestMove.targetKey &&
        a.type === ttBestMove.type;
      const bIsTT =
        b.piece.id === ttBestMove.pieceId &&
        b.target.key === ttBestMove.targetKey &&
        b.type === ttBestMove.type;
      if (aIsTT !== bIsTT) return aIsTT ? -1 : 1;
    }
    // Secondary: Check escape moves (high priority when in check)
    const inCheck = isKingdomCheck(game, currentFaction);
    if (inCheck) {
      const aCheckEscape = getCheckEscapeType(game, currentFaction, a);
      const bCheckEscape = getCheckEscapeType(game, currentFaction, b);
      if (aCheckEscape !== bCheckEscape) return bCheckEscape - aCheckEscape;
    }
    // Tertiary: quickSee for captures (MVV-LVA + RPS aware)
    const aSee = a.type === "attack" ? quickSee(game, a) : 0;
    const bSee = b.type === "attack" ? quickSee(game, b) : 0;
    if (aSee !== bSee) return bSee - aSee;
    // Quaternary: Killer moves
    const aKiller = killerMoves[`${depth},${a.piece.id},${a.target.key}`]
      ? 10000
      : 0;
    const bKiller = killerMoves[`${depth},${b.piece.id},${b.target.key}`]
      ? 10000
      : 0;
    // Quinary: History heuristic
    const aHistory = historyTable[`${a.piece.id},${a.target.key}`] || 0;
    const bHistory = historyTable[`${b.piece.id},${b.target.key}`] || 0;
    return bKiller + bHistory - (aKiller + aHistory);
  });

  // Convert to array and track move index for LMR
  const actionsArray = [...actions];

  for (let moveIndex = 0; moveIndex < actionsArray.length; moveIndex++) {
    // actionsArray has no holes (created from getAllActions result)
    const action = actionsArray[moveIndex]!;
    const isQuiet = action.type !== "attack";

    // ─── Futility Pruning (depth <= 3, quiet moves only) ─────────
    if (isQuiet && depth <= 3) {
      const staticScore = evaluateBoard(game, maximizingFaction);
      const futilityMargin = FUTILITY_MARGINS[depth] ?? 0;
      if (staticScore + futilityMargin <= alpha) {
        continue; // Prune: even with margin, can't raise score above alpha
      }
    }

    // NOTE: Razoring used to sit here but was unreachable by construction:
    // its margins (300/500 at depths 1/2) exceed futility's (150/300) at
    // every applicable depth, so the futility prune above always fired
    // first. Removed as dead code — behavior unchanged.

    // ─── Late Move Reductions (LMR) ────────────────────────────────
    // Reduce depth for later moves (less likely to be best)
    // Skip LMR for: first few moves, captures, depth too low
    let lmrReduction = 0;
    if (depth >= LMR_MIN_DEPTH && moveIndex >= LMR_MOVE_THRESHOLD && isQuiet) {
      const lmrFactor =
        Math.log2(depth) * Math.log2(moveIndex + 1) * LMR_BASE_REDUCTION;
      lmrReduction = Math.min(Math.floor(lmrFactor), depth - 1); // Cap at depth-1
    }

    // ─── Probcut ───────────────────────────────────────────────────
    // If static eval suggests score >> beta, do a reduced-depth probe search
    let probcutScore: number | null = null;
    if (depth >= PROBCUT_DEPTH && !isQuiet && !inCheck) {
      const staticScore = evaluateBoard(game, maximizingFaction);
      if (staticScore >= beta + PROBCUT_MARGIN) {
        // Probe with reduced depth
        const probeDepth = depth - PROBCUT_REDUCTION;
        const undo = simulateMove(game, action.piece, action.target);
        const nextFaction = game.currentFaction;
        const probeResult = minimax(
          game,
          probeDepth,
          beta - 1,
          beta,
          maximizingFaction,
          nextFaction,
          effectiveDeadline,
        );
        undoMove(game, undo);

        if (!probeResult.timeout && probeResult.score >= beta) {
          // Probcut confirmed: this move beats beta, return beta immediately
          probcutScore = beta;
        }
      }
    }

    // If probcut didn't trigger or wasn't applicable, do normal search
    let searchDepth = depth - 1 - lmrReduction;
    let result: SearchResult;

    // Anti-pendulum: quiet reversals of a prior move (game history or path).
    const quietReversal =
      currentFaction === maximizingFaction &&
      action.type !== "attack" &&
      (isActionReversal(game, action) || isPathReversal(action));
    const pathPen = quietReversal ? REVERSAL_PENALTY : 0;

    const pushPath = () => {
      searchMoveStack.push({
        pieceId: action.piece.id,
        from: action.piece.pos.key,
        to: action.target.key,
      });
    };
    const popPath = () => {
      searchMoveStack.pop();
    };

    if (probcutScore !== null) {
      result = { score: probcutScore - pathPen };
    } else {
      pushPath();
      const undo = simulateMove(game, action.piece, action.target);
      const nextFaction = game.currentFaction;
      result = minimax(
        game,
        searchDepth,
        alpha,
        beta,
        maximizingFaction,
        nextFaction,
        effectiveDeadline,
      );
      undoMove(game, undo);
      popPath();
      if (pathPen && result.score != null) {
        result = { ...result, score: result.score - pathPen };
      }
    }

    // LMR re-search: if reduced search beats alpha, re-search at full depth
    // (Only if LMR was applied and we didn't already hit beta)
    if (
      lmrReduction > 0 &&
      !result.timeout &&
      result.score > alpha &&
      result.score < beta
    ) {
      pushPath();
      const undo = simulateMove(game, action.piece, action.target);
      const nextFaction = game.currentFaction;
      const fullDepthResult = minimax(
        game,
        depth - 1,
        alpha,
        beta,
        maximizingFaction,
        nextFaction,
        effectiveDeadline,
      );
      undoMove(game, undo);
      popPath();
      if (!fullDepthResult.timeout) {
        result = fullDepthResult;
        if (pathPen && result.score != null) {
          result = { ...result, score: result.score - pathPen };
        }
      }
    }

    if (result.score > bestScore) {
      bestScore = result.score;
      bestAction = action;
    }
    alpha = Math.max(alpha, bestScore);
    if (alpha >= beta) {
      if (!killerMoves[`${depth},${action.piece.id},${action.target.key}`]) {
        killerMoves[`${depth},${action.piece.id},${action.target.key}`] = true;
      }
      historyTable[`${action.piece.id},${action.target.key}`] =
        (historyTable[`${action.piece.id},${action.target.key}`] || 0) +
        depth * depth;
      break;
    }
  }

  const flag =
    bestScore <= alpha ? "upper" : bestScore >= beta ? "lower" : "exact";
  ttStore(
    hash,
    depth,
    bestScore,
    flag,
    bestAction
      ? {
          pieceId: bestAction.piece.id,
          targetKey: bestAction.target.key,
          type: bestAction.type,
          rps: bestAction.rps,
        }
      : null,
  );

  return { score: bestScore, action: bestAction };
}

export function quiesce(
  game: IGame,
  alpha: number,
  beta: number,
  maximizingFaction: Faction,
  currentFaction: Faction,
  qDepth = 0,
): SearchResult {
  const standPat = evaluateLeaf(game, maximizingFaction);
  if (qDepth >= 4) return { score: standPat };

  // Honor the search deadline so a tactical explosion (many RPS captures)
  // cannot exceed the time budget on slow runtimes (Node 24 vs 22). Also
  // enforce the absolute hard ceiling to guarantee the process returns.
  if (Date.now() > searchDeadline || Date.now() - searchStart > MAX_SEARCH_MS) {
    return { score: standPat, timeout: true };
  }

  if (currentFaction === maximizingFaction) {
    if (standPat >= beta) return { score: beta };
    alpha = Math.max(alpha, standPat);

    const attackActions = getAllActions(game, currentFaction).filter(
      (a) => a.type === "attack" && a.rps !== "disadvantage",
    );

    for (const action of attackActions) {
      const undo = simulateMove(game, action.piece, action.target);
      const result = quiesce(
        game,
        alpha,
        beta,
        maximizingFaction,
        game.currentFaction,
        qDepth + 1,
      );
      undoMove(game, undo);

      if (result.score >= beta) return { score: beta };
      alpha = Math.max(alpha, result.score);
    }
    return { score: alpha };
  } else {
    if (standPat <= alpha) return { score: alpha };
    beta = Math.min(beta, standPat);

    const attackActions = getAllActions(game, currentFaction).filter(
      (a) => a.type === "attack" && a.rps !== "disadvantage",
    );

    for (const action of attackActions) {
      const undo = simulateMove(game, action.piece, action.target);
      const result = quiesce(
        game,
        alpha,
        beta,
        maximizingFaction,
        game.currentFaction,
        qDepth + 1,
      );
      undoMove(game, undo);

      if (result.score <= alpha) return { score: alpha };
      beta = Math.min(beta, result.score);
    }
    return { score: beta };
  }
}

export function iterativeDeepening(
  game: IGame,
  faction: Faction,
): AIAction | null {
  const timeBudget = calculateTimeBudget(game);
  searchStart = Date.now();
  searchDeadline = searchStart + Math.min(timeBudget, MAX_SEARCH_MS);
  nodesSearched = 0;
  // Keep TT across moves - only age out old entries via ttNewSearch()
  Object.keys(killerMoves).forEach((k) => delete killerMoves[k]);
  Object.keys(historyTable).forEach((k) => delete historyTable[k]);

  const actions = getAllActions(game, faction);
  if (actions.length === 0) return null;
  if (actions.length === 1) return actions[0] ?? null;

  let bestResult: SearchResult = { score: -Infinity, action: actions[0] };
  let prevScore = 0;

  const MAX_DEPTH_CAP = MAX_DEPTH;
  for (let depth = 1; depth <= MAX_DEPTH_CAP; depth++) {
    ttNewSearch(); // Increment TT age for this depth
    if (Date.now() > searchDeadline - timeBudget * 0.2) break;
    let alpha, beta;
    if (depth <= 1) {
      alpha = -Infinity;
      beta = Infinity;
    } else {
      const windowSize = 50;
      alpha = prevScore - windowSize;
      beta = prevScore + windowSize;
    }

    let result = minimax(
      game,
      depth,
      alpha,
      beta,
      faction,
      faction,
      searchDeadline,
    );

    if (!result.timeout && result.score <= alpha) {
      result = minimax(
        game,
        depth,
        -Infinity,
        beta,
        faction,
        faction,
        searchDeadline,
      );
    } else if (!result.timeout && result.score >= beta) {
      result = minimax(
        game,
        depth,
        alpha,
        Infinity,
        faction,
        faction,
        searchDeadline,
      );
    }

    if (
      !result.timeout &&
      (result.score <= -Infinity + 1 || result.score >= Infinity - 1)
    ) {
      result = minimax(
        game,
        depth,
        -Infinity,
        Infinity,
        faction,
        faction,
        searchDeadline,
      );
    }

    if (result.timeout) break;
    // An iteration can end without a move, e.g. when a bound stored by the
    // failed aspiration search answers the re-search. Keep the move found so
    // far: returning null makes the solo opponent stop playing.
    if (result.action) {
      bestResult = result;
      prevScore = result.score;
    }
  }

  return bestResult.action ?? null;
}

/**
 * Search only the given subset of root moves (root-move splitting for parallel
 * search). Returns the best (score, action) within the subset, using a single
 * minimax pass at `depth` with a bounded window. Callers MUST call
 * `beginSearch()` first so the search globals / time window are valid — a bare
 * minimax inherits stale deadline globals (the #42 issue) and returns
 * timeout=true, action=null.
 *
 * Each subset is searched independently; the caller aggregates by picking the
 * highest score across all subsets. This avoids any shared transposition table
 * and is therefore deploy-safe on GitHub Pages (no SharedArrayBuffer needed).
 */
export function searchRootSubset(
  game: IGame,
  faction: Faction,
  subset: AIAction[],
  depth: number,
): SearchResult {
  if (subset.length === 0) return { score: -Infinity, action: null };
  let best: SearchResult = { score: -Infinity, action: subset[0] ?? null };
  let alpha = -Infinity;
  for (const action of subset) {
    const undo = simulateMove(game, action.piece, action.target);
    const child = minimax(
      game,
      depth - 1,
      alpha,
      Infinity,
      faction,
      game.currentFaction,
      searchDeadline,
    );
    undoMove(game, undo);
    const score = child.score;
    if (score > best.score) {
      best = { score, action };
    }
    if (score > alpha) alpha = score;
  }
  return best;
}

/**
 * Parallel root-move search via root-move splitting. Splits the legal root
 * moves across `workerCount` groups and searches each group (the single-thread
 * fallback here does them sequentially; the worker entry point dispatches one
 * group per Web Worker). Returns the best move by score.
 *
 * Uses `beginSearch()` per call so each search is isolated (no shared globals).
 * Falls back to `iterativeDeepening` when there is only one legal move or
 * workerCount < 2. No rule/behaviour change — only search speed/depth.
 */
export function calculateBestMoveParallel(
  game: IGame,
  faction: Faction,
  workerCount = 2,
  depth?: number,
): AIAction | null {
  const actions = getAllActions(game, faction);
  if (actions.length === 0) return null;
  if (actions.length === 1 || workerCount < 2) {
    return iterativeDeepening(game, faction);
  }
  const d = depth ?? getAIDepth();
  const groups: AIAction[][] = Array.from({ length: workerCount }, () => []);
  actions.forEach((a, i) => groups[i % workerCount]!.push(a));

  beginSearch(calculateTimeBudget(game));
  let best: SearchResult = { score: -Infinity, action: actions[0] ?? null };
  for (const group of groups) {
    if (group.length === 0) continue;
    const r = searchRootSubset(game, faction, group, d);
    if (r.score > best.score) best = r;
  }
  return best.action ?? null;
}

export interface MateElimRecord {
  faction: Faction;
  pieceIds: string[];
}

/**
 * Mirror `handleCellClick`'s post-move faction elimination (checkmate or
 * stalemate of any side), which `simulateMove` does not do — it only
 * eliminates on king capture. Without this, greedy scores a ply-1 mate of
 * Nature as "won a pawn" and never sees the resulting 2v1 vs Water.
 *
 * Stalemate is only probed when the faction has few pieces: a 15-piece
 * opening army cannot be stalemated, and `hasLegalMoves` is too expensive
 * to run on every candidate × faction.
 */
export function applyPostMoveEliminations(game: IGame): MateElimRecord[] {
  const killed: MateElimRecord[] = [];
  for (const fac of TURN_ORDER) {
    if (game.eliminatedFactions.has(fac)) continue;
    const inCheck = isKingdomCheck(game, fac);
    let done = false;
    if (inCheck) {
      done = isCheckmateInternal(game, fac);
    } else {
      const nAlive = game.pieces.reduce(
        (n, p) => n + (p.alive && p.faction === fac ? 1 : 0),
        0,
      );
      if (nAlive <= 5) done = isStalemateInternal(game, fac);
    }
    if (!done) continue;
    const pieceIds: string[] = [];
    for (const p of game.pieces) {
      if (p.faction === fac && p.alive) {
        p.alive = false;
        pieceIds.push(p.id);
      }
    }
    game.eliminatedFactions.add(fac);
    killed.push({ faction: fac, pieceIds });
  }
  if (killed.length > 0) rebuildOccupiedMap(game);
  return killed;
}

export function restorePostMoveEliminations(
  game: IGame,
  killed: MateElimRecord[],
): void {
  for (const rec of killed) {
    game.eliminatedFactions.delete(rec.faction);
    const ids = new Set(rec.pieceIds);
    for (const p of game.pieces) {
      if (ids.has(p.id)) p.alive = true;
    }
  }
  if (killed.length > 0) rebuildOccupiedMap(game);
}

/**
 * Extra greedy term once a side has been eliminated (king-capture or mate).
 * evaluateBoard's 2v1 RPS bonus is only ±150/200 — smaller than the material
 * of the dead army, so greedy would still "win" by mating the wrong faction.
 */
export function kingmakerTerm(game: IGame, ourFaction: Faction): number {
  const alive = TURN_ORDER.filter((f) => !game.eliminatedFactions.has(f));
  if (!alive.includes(ourFaction)) return -GAME_WIN_SCORE;
  if (alive.length <= 1) return GAME_WIN_SCORE;
  if (alive.length !== 2 || !game.rpsEnabled) return 0;
  const other = alive.find((f) => f !== ourFaction)!;
  const rps = getRPSResult(ourFaction, other);
  return rps === "advantage" ? KINGMAKER_RPS_WIN : -KINGMAKER_RPS_LOSS;
}

/** Next living opponent to move, skipping eliminated factions. */
export function replyFaction(game: IGame, ourFaction: Faction): Faction | null {
  const start = game.currentFactionIdx;
  for (let i = 0; i < 3; i++) {
    const f = TURN_ORDER[(start + i) % 3];
    if (!f || game.eliminatedFactions.has(f) || f === ourFaction) continue;
    return f;
  }
  return null;
}

/**
 * One-ply capture-reply against the side that is about to move.
 *
 * After we simulate a candidate, `game.currentFaction` is the next player.
 * In the RPS cycle that player always has advantage against us, so any of
 * their legal-geometry captures of our pieces is a free take. Greedy 1-ply
 * cannot see this; random opponents collect the hanging piece. Penalty is
 * the SEE value of the most valuable hanging piece (queen=900, pawn=100).
 * RPS-disadvantage replies (attacker would die) score 0.
 *
 * Attacks only — no quiet opponent moves. Raw `getValidMoves` (no check
 * legality) so this stays cheap enough for the middlegame candidate loop.
 */
export function captureReplyPenalty(game: IGame, ourFaction: Faction): number {
  const next = replyFaction(game, ourFaction);
  if (!next) return 0;

  const occupied = game._occupiedMap;
  const board = game.boardCells;
  if (!occupied || !board) return 0;

  let worst = 0;
  for (const attacker of game.pieces) {
    if (!attacker.alive || attacker.faction !== next) continue;
    const { attacks } = getValidMoves(
      attacker,
      board as Map<string, { hex: Hex; zone: string; faction: Faction | null }>,
      occupied as Map<string, Piece>,
    );
    for (const target of attacks) {
      const victim = occupied.get(target.key);
      if (!victim || !victim.alive || victim.faction !== ourFaction) continue;
      const rps = game.rpsEnabled
        ? getRPSResult(next, victim.faction)
        : "advantage";
      if (rps === "disadvantage") continue;
      const val = getSeeValue(victim.type);
      if (val > worst) worst = val;
    }
  }
  return worst;
}

/**
 * Middlegame move selection for the high-piece-count regime
 * (`calculateBestMove` routes here when `pieceCount > 16` — i.e. for nearly
 * the entire opening/middlegame, since a starting position has 45 pieces).
 *
 * This is a 1-ply search: each candidate is simulated, then scored with the
 * full handcrafted `evaluateBoard` (material + PST + mobility + king safety +
 * pawn structure + RPS endgame), and the highest-scoring move is chosen.
 *
 * Capture-reply then subtracts the SEE value of our most valuable piece the
 * next player can take for free — greedy otherwise hangs material vs random.
 * Mate/stalemate elimination is applied so 2v1 RPS (kingmaker) is visible.
 *
 * Previously this used a crude linear formula (capture value + centralisation
 * + PST-of-target-pawn) that never touched the rich eval — so the engine's
 * carefully-tuned positional/king-safety terms were wasted above 16 pieces.
 * Routing through `evaluateBoard` makes the middlegame use the same eval the
 * endgame search already trusts.
 *
 * State handling: `simulateMove` mutates `piece.pos` without rebuilding the
 * occupied map, so we call `rebuildOccupiedMap` after every simulate/undo to
 * keep `evaluateBoard`'s `game._occupiedMap` consistent (a missing rebuild was
 * the bug in an earlier attempt at this change).
 */
export function greedyBestMove(
  game: IGame,
  faction: Faction,
  actions: AIAction[],
): AIAction | null {
  let bestActions: AIAction[] = [];
  let bestScore = -Infinity;

  for (const action of actions) {
    const wasCapture = action.type === "attack";
    // Reversal check uses pre-move piece.pos + moveHistory (not the sim).
    const revPen =
      isActionReversal(game, action) && !wasCapture ? REVERSAL_PENALTY : 0;

    const undo = simulateMove(game, action.piece, action.target);
    rebuildOccupiedMap(game);
    const killed = applyPostMoveEliminations(game);
    let score = evaluateBoard(game, faction);
    score += kingmakerTerm(game, faction);
    score -= captureReplyPenalty(game, faction);
    // Seen-position penalty needs post-move state (side-to-move advanced).
    if (!wasCapture && game._positionHistory) {
      const key = searchPositionKey(game);
      const visits = game._positionHistory.get(key) || 0;
      if (visits > 0) score -= SEEN_POSITION_PENALTY * visits;
    }
    score -= revPen;
    restorePostMoveEliminations(game, killed);
    undoMove(game, undo);
    rebuildOccupiedMap(game);

    // Default: deterministic tie-break (no noise, reproducible games, clean
    // Elo measurement). If TIEBREAK_DETERMINISTIC is off (benchmark legacy
    // mode only), keep the old random perturbation for A/B comparison.
    if (!TIEBREAK_DETERMINISTIC) score += Math.random() * 0.5;
    if (score > bestScore) {
      bestScore = score;
      bestActions = [action];
    } else if (score > bestScore - 0.01) {
      // Within rounding tolerance of the best: keep the existing best (first
      // one found), i.e. a stable, deterministic choice.
    }
  }
  if (bestActions.length === 0) return null;
  // Deterministic: return the single best action (ties already resolved to the
  // first equally-good move by the loop above).
  return bestActions[0] ?? null;
}

// ─── Entry Point ────────────────────────────────────────────────

export function calculateBestMove(
  game: IGame,
  faction: Faction,
): AIAction | null {
  rebuildOccupiedMap(game);

  const actions = getAllActions(game, faction);
  if (actions.length === 0) return null;

  const nonSuicide = actions.filter(
    (a) => !(a.type === "attack" && a.rps === "disadvantage"),
  );
  const usableActions = nonSuicide.length > 0 ? nonSuicide : actions;
  const pieceCount = game.pieces.filter((p) => p.alive).length;

  // Search routing: single-ply greedy (with kingmaker and capture-reply
  // penalties) while there is a lot of material on the board, full iterative
  // deepening (TT, LMR, Probcut) once the board thins out. Measured
  // 2026-11-19 over 104 self-play plies: 100 % greedy, 0 % minimax — the
  // threshold is only crossed at ~ply 126, so in practice every real game is
  // decided by greedy. The "AI depth" slider therefore only applies to the
  // late phase; the UI hint in index.html says exactly that.
  if (pieceCount > 24 || usableActions.length > 45) {
    return greedyBestMove(game, faction, usableActions);
  }

  return iterativeDeepening(game, faction);
}

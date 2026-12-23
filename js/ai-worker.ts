/**
 * TriSchach AI Web Worker
 *
 * Runs minimax search off the main thread to prevent UI freezing.
 * Communicates via postMessage:
 *   - Main -> Worker: { type: 'calculate', gameState, faction, depth, personality }
 *   - Worker -> Main: { type: 'result', move } or { type: 'progress', depth, score, nodes }
 */

import { Hex } from "./hex.ts";

// Import all core AI logic from shared module
import {
  TURN_ORDER,
  RPS_VALUE_MULTIPLIER,
  getDynamicPieceValue,
  getMaterialValue,
  calculateTimeBudget,
  TIME_LIMIT_MS,
  AI_PERSONALITIES,
  getPersonalityWeights,
  getPersonalityAggression,
  setPersonality,
  getPersonality,
  getPersonalities,
  boardHash,
  getPSTValue,
  evaluatePawnStructure,
  evaluateEndgame,
  evaluateBoard,
  getAllActions,
  getLegalMoves,
  legalMoveCheck,
  rebuildOccupiedMap,
  simulateMove,
  undoMove,
  minimax,
  beginSearch,
  quiesce,
  iterativeDeepening,
  greedyBestMove,
  calculateBestMove,
  searchRootSubset,
  setAIDepth,
  getAIDepth,
  // Capture ordering
  SEE_PIECE_VALUES,
  getSeeValue,
  quickSee,
} from "./ai-core.ts";
import { deserializeGame } from "./ai.ts";
import {
  findLastChance,
  LASTING_ROUNDS,
  type PastTurn,
} from "./last-chance.ts";
import { calculateSparingMove } from "./easy-start.ts";
import type { SerializedGameState } from "./ai.ts";
import type { Faction, AIAction, AIPersonality } from "./types.ts";

/** Shape of messages posted from the main thread into the AI worker. */
interface WorkerRequest {
  type: string;
  gameState?: SerializedGameState;
  faction?: Faction;
  depth?: number;
  personality?: string;
  subset?: { pieceId: string; targetQ: number; targetR: number }[];
  searchDepth?: number;
  timeBudget?: number;
  /** Faction the move must leave in the game ("Leichter Einstieg"). */
  spare?: Faction | null;
  /** Own turns to look through for "lastChance". */
  turns?: PastTurn[];
  /** Echoed on the result so the main thread can drop a stale search. */
  callId?: number;
}

// Re-export for unit testing (coverage)
export {
  TURN_ORDER,
  RPS_VALUE_MULTIPLIER,
  getDynamicPieceValue,
  getMaterialValue,
  calculateTimeBudget,
  TIME_LIMIT_MS,
  AI_PERSONALITIES,
  getPersonalityWeights,
  getPersonalityAggression,
  setPersonality,
  getPersonality,
  getPersonalities,
  boardHash,
  getPSTValue,
  evaluatePawnStructure,
  evaluateEndgame,
  evaluateBoard,
  getAllActions,
  getLegalMoves,
  legalMoveCheck,
  rebuildOccupiedMap,
  simulateMove,
  undoMove,
  minimax,
  beginSearch,
  quiesce,
  iterativeDeepening,
  greedyBestMove,
  calculateBestMove,
  setAIDepth,
  deserializeGame,
  // Capture ordering
  SEE_PIECE_VALUES,
  getSeeValue,
  quickSee,
};

// ─── Worker Message Handler ────────────────────────────────────────

const ctx: Worker = self as unknown as Worker;

// Signal readiness as soon as the worker module has finished loading.
// Without this message `workerReady` in main.ts never flips to true and every
// AI move runs on the (blocking) main thread.
ctx.postMessage({ type: "ready" });

ctx.onmessage = function (e: MessageEvent) {
  const msg = e.data as WorkerRequest;
  const { type, gameState, faction, depth, personality } = msg;

  if (type === "calculate") {
    // Reconstruct game object from serialized state.
    // Personality lives in this worker's own ai-core copy. A missing field
    // keeps the personality the last setPersonality message stored.
    applyIncomingPersonality(personality);
    const game = deserializeGame(gameState!);
    if (depth !== undefined) setAIDepth(depth);

    const move = msg.spare
      ? calculateSparingMove(game, faction!, msg.spare)
      : calculateBestMove(game, faction!);
    const result = move
      ? {
          type: "result" as const,
          move: {
            pieceId: move.piece.id,
            targetQ: move.target.q,
            targetR: move.target.r,
            moveType: move.type,
            rps: move.rps,
          },
          ...(msg.callId !== undefined ? { callId: msg.callId } : {}),
        }
      : {
          type: "result" as const,
          move: null,
          ...(msg.callId !== undefined ? { callId: msg.callId } : {}),
        };
    ctx.postMessage(result);
  } else if (type === "searchSubset") {
    // Root-move splitting: search only the assigned subset of root moves.
    applyIncomingPersonality(personality);
    const game = deserializeGame(gameState!);
    if (depth !== undefined) setAIDepth(depth);
    const subset = (msg.subset ?? [])
      .map((s) => {
        const target = new Hex(s.targetQ, s.targetR);
        const actions = getAllActions(game, faction!);
        return actions.find(
          (a: AIAction) => a.piece.id === s.pieceId && a.target.equals(target),
        )!;
      })
      .filter(Boolean);
    const timeBudget = msg.timeBudget ?? calculateTimeBudget(game);
    beginSearch(timeBudget);
    const res = searchRootSubset(
      game,
      faction!,
      subset,
      msg.searchDepth ?? getAIDepth(),
    );
    ctx.postMessage({
      type: "subsetResult",
      score: res.score,
      move: res.action
        ? {
            pieceId: res.action.piece.id,
            targetQ: res.action.target.q,
            targetR: res.action.target.r,
            moveType: res.action.type,
            rps: res.action.rps,
          }
        : null,
      ...(msg.callId !== undefined ? { callId: msg.callId } : {}),
    });
  } else if (type === "lastChance") {
    // Answer quickly first, then look for a move that holds for longer.
    const turns = msg.turns ?? [];
    const quick = findLastChance(turns, faction!);
    ctx.postMessage({ type: "lastChance", result: quick, done: !quick });
    if (!quick) return;
    const better = findLastChance(turns, faction!, 10000, LASTING_ROUNDS);
    ctx.postMessage({
      type: "lastChance",
      result: better ?? quick,
      done: true,
    });
  } else if (type === "setDepth") {
    setAIDepth(depth ?? getAIDepth());
  } else if (type === "setPersonality") {
    // Unknown ids must not wipe the personality the search is already using.
    applyIncomingPersonality(personality ?? "balanced");
  }
};

// Worker-specific state
let _workerPersonality = "balanced";

export function getWorkerPersonality(): string {
  return _workerPersonality;
}
const KNOWN_PERSONALITIES: ReadonlySet<string> = new Set([
  "balanced",
  "aggressive",
  "defensive",
  "tactical",
]);

function applyIncomingPersonality(personality: string | undefined): void {
  if (personality == null || !KNOWN_PERSONALITIES.has(personality)) return;
  if (setPersonality(personality as AIPersonality)) {
    _workerPersonality = personality;
  }
}

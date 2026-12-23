/**
 * The engine as seen from the page: starts the workers, asks them for moves,
 * and falls back to the main thread when they are missing or do not answer.
 */

import {
  calculateBestMove,
  calculateBestMoveParallel,
  getAIDepth,
  getAllActions,
  getPersonality,
  serializeGameForWorker,
  setAIDepth,
} from "./ai.ts";
import { calculateSparingMove } from "./easy-start.ts";
import type { Game } from "./game.ts";
import { pastTurns, type LastChance } from "./last-chance.ts";
import type { Faction } from "./types.ts";

interface WorkerMove {
  pieceId: string;
  targetQ: number;
  targetR: number;
  moveType: string;
  rps: string;
}

let aiWorker: Worker | null = null;
let workerReady = false;
let pendingWorkerCallback: ((move: WorkerMove | null) => void) | null = null;

// Worker pool for parallel root-move search. A single worker is kept for
// the legacy full-search path; the pool is used for the split search. Sized to the
// hardware concurrency (capped) so we don't oversubscribe the machine.
const PARALLEL_WORKERS = Math.max(
  1,
  Math.min(
    4,
    typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 2 : 2,
  ),
);
let workerPool: Worker[] = [];
let poolSpawned = false;
let poolCallCounter = 0;

// Detect a non-browser test DOM (happy-dom under vitest). Its `Worker` stub
// tries to fetch/compile a module worker from the `new URL(...)` specifier and
// hangs the test run, so we must skip real workers there and let the
// main-thread fallback handle AI moves. happy-dom exposes a `happyDOM`
// global on the window, which is a reliable in-browser-safe signal (no
// `process` reference needed, so this also parses cleanly under ESLint).
const IS_TEST_DOM =
  typeof globalThis !== "undefined" &&
  (globalThis as { happyDOM?: unknown }).happyDOM !== undefined;

function spawnWorker(): Worker | null {
  if (typeof Worker === "undefined" || IS_TEST_DOM) return null;
  try {
    // Use `new URL(..., import.meta.url)` so Vite resolves the worker module
    // relative to THIS module (js/engine-client.ts) instead of the page base. A bare
    // "./ai-worker.js" is resolved relative to the document URL: in a dev
    // server that hits the SPA fallback and returns index.html (not JS),
    // which makes the module worker crash with an empty error event and
    // silently forces every AI move onto the blocking main thread — freezing
    // Auto-Battle after the first move. The `new URL` form resolves to
    // /js/ai-worker.ts in dev and is correctly bundled to the hashed worker
    // asset in a production build.
    let w: Worker;
    try {
      w = new Worker(new URL("./ai-worker.ts", import.meta.url), {
        type: "module",
      });
    } catch {
      // Fallback for environments where the URL-constructor form is not
      // supported (older bundlers): bare specifier relative to the page.
      w = new Worker("./ai-worker.js", { type: "module" });
    }
    w.onerror = (err: ErrorEvent) => {
      console.warn("AI Worker error, falling back to main thread:", err);
    };
    return w;
  } catch (e) {
    // Any worker construction failure (unsupported env, module load error) →
    // gracefully fall back to the main-thread search instead of crashing.
    console.warn("Web Worker unavailable, using main thread AI:", e);
    return null;
  }
}

export function initAIWorker(): void {
  try {
    const worker = spawnWorker();
    if (!worker) {
      // No worker support in this environment — AI runs on the main thread.
      aiWorker = null;
      workerPool = [];
      return;
    }
    aiWorker = worker;
    worker.onmessage = (e: MessageEvent) => {
      const { type, move, depth, score, nodes } = e.data;
      if (type === "result" && pendingWorkerCallback) {
        pendingWorkerCallback(move);
        pendingWorkerCallback = null;
      } else if (type === "progress") {
        console.log(`AI depth ${depth}: score ${score}, nodes ${nodes}`);
      } else if (type === "ready") {
        workerReady = true;
        // This worker's ai-core copy starts at balanced. Push the saved
        // personality once its handler is listening.
        postWorkerPersonality(worker);
      }
    };
    worker.onerror = (err: ErrorEvent) => {
      console.warn("AI Worker error, falling back to main thread:", err);
      aiWorker = null;
    };

    // NOTE: the parallel pool is spawned lazily on first use
    // (ensureWorkerPool in calculateBestMoveWorker). Most sessions
    // (hotseat play) never need it, and each pool worker costs a full
    // ai-core module load at startup.
  } catch (e) {
    console.warn("Web Worker not supported, using main thread AI");
    aiWorker = null;
    workerPool = [];
  }
}

/**
 * Spawn the parallel-search pool on first use (see initAIWorker note).
 * Workers queue messages until their module finishes loading, so posting
 * a searchSubset right after spawning is safe; until the pool exists the
 * caller falls through to the legacy single-worker path.
 */
function ensureWorkerPool(): void {
  if (poolSpawned) return;
  poolSpawned = true;
  for (let i = 0; i < PARALLEL_WORKERS; i++) {
    const poolWorker = spawnWorker();
    if (poolWorker) {
      poolWorker.addEventListener("message", (e: MessageEvent) => {
        const kind = (e.data as { type?: string } | null)?.type;
        if (kind === "ready") {
          postWorkerPersonality(poolWorker);
        }
      });
      workerPool.push(poolWorker);
    }
  }
}

export function calculateBestMoveWorker(
  game: Game,
  faction: string,
  depthOverride?: number,
): Promise<WorkerMove | null> {
  const searchDepth = depthOverride ?? getAIDepth();
  return new Promise((resolve) => {
    // Legacy/degenerate single-worker calls hang forever if the worker
    // dies mid-search (pendingWorkerCallback never fires). Arm a 15s
    // fallback — same pattern as requestEngineMove's onError path.
    const armLegacyTimeout = (
      finish: (m: WorkerMove | null) => void,
    ): ((m: WorkerMove | null) => void) => {
      const timer = setTimeout(() => {
        finish(
          workerMoveFromAction(calculateBestMove(game, faction as Faction)),
        );
      }, 15000);
      return (m) => {
        clearTimeout(timer);
        finish(m);
      };
    };
    if (!aiWorker || !workerReady) {
      // Single-thread fallback — use parallel root-splitting on the main thread
      // (degrades gracefully to iterativeDeepening for tiny positions).
      // Argument order matters: (game, faction, workerCount, depth). Passing the
      // depth as the third argument silently set `workerCount`, so the fallback
      // searched the wrong number of groups at an unintended depth.
      const move = calculateBestMoveParallel(
        game,
        faction as Faction,
        2,
        searchDepth,
      );
      if (move) {
        resolve({
          pieceId: move.piece.id,
          targetQ: move.target.q,
          targetR: move.target.r,
          moveType: move.type,
          rps: move.rps as string,
        });
      } else {
        resolve(null);
      }
      return;
    }

    // Real parallel search: split root moves across the worker pool.
    ensureWorkerPool();
    if (workerPool.length >= 2) {
      const callId = ++poolCallCounter;
      const gameState = serializeGameForWorker(game);
      const allActions = getAllActions(game, faction as Faction);
      if (allActions.length === 0) {
        resolve(null);
        return;
      }
      if (allActions.length === 1) {
        // Degenerate case — let the legacy worker do a full search.
        pendingWorkerCallback = armLegacyTimeout(resolve);
        aiWorker!.postMessage({
          type: "calculate",
          gameState,
          faction,
          personality: getPersonality(),
        });
        return;
      }

      const n = workerPool.length;
      const groups: { pieceId: string; targetQ: number; targetR: number }[][] =
        Array.from({ length: n }, () => []);
      allActions.forEach((a, i) => {
        groups[i % n]!.push({
          pieceId: a.piece.id,
          targetQ: a.target.q,
          targetR: a.target.r,
        });
      });

      let pending = n;
      let bestScore = -Infinity;
      let bestMove: WorkerMove | null = null;
      let settled = false;

      const handlers: Array<(e: MessageEvent) => void> = [];
      // Remove EVERY handler registered for this call from its assigned
      // worker. Pool workers are shared across consecutive auto-battle
      // calls (we post to all `workerPool.length` workers), so a handler
      // that is not removed leaks onto the next call and keeps decrementing
      // a stale `pending` counter (observed as negative pending=-1,-2,…),
      // corrupting that call's result. Removing only on `pending===0` is
      // insufficient because a worker assigned to call#1 may also receive
      // call#2's subset result before call#1 has settled.
      const cleanup = (): void => {
        workerPool.forEach((worker, i) => {
          if (handlers[i]) worker.removeEventListener("message", handlers[i]!);
        });
      };
      let poolTimer: ReturnType<typeof setTimeout>;
      workerPool.forEach((worker, idx) => {
        const handler = (e: MessageEvent) => {
          if (e.data.type !== "subsetResult") return;
          // Drop results from an earlier pool call sharing this worker.
          if (e.data.callId !== undefined && e.data.callId !== callId) return;
          const { score, move } = e.data;
          if (move && score > bestScore) {
            bestScore = score;
            bestMove = {
              pieceId: move.pieceId,
              targetQ: move.targetQ,
              targetR: move.targetR,
              moveType: move.moveType,
              rps: move.rps,
            };
          }
          pending--;
          if (pending <= 0 && !settled) {
            settled = true;
            clearTimeout(poolTimer);
            cleanup();
            resolve(bestMove);
          }
        };
        handlers.push(handler);
        // Use addEventListener (not onmessage assignment) so consecutive
        // auto-battle calls never overwrite each other's handlers on a
        // shared pool worker.
        worker.addEventListener("message", handler);
        worker.postMessage({
          type: "searchSubset",
          gameState,
          faction,
          depth: searchDepth,
          personality: getPersonality(),
          subset: groups[idx],
          callId,
        });
      });
      // A pool worker that dies mid-search must not hang auto-battle
      // forever (the single-worker path has a 15s fallback; the pool
      // path had none). Resolve with the best subset answer so far, or
      // a main-thread search if none arrived.
      poolTimer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(
          bestMove ??
            workerMoveFromAction(calculateBestMove(game, faction as Faction)),
        );
      }, 15000);
      return;
    }

    // Legacy single-worker path (pool unavailable).
    pendingWorkerCallback = armLegacyTimeout(resolve);
    const gameState = serializeGameForWorker(game);
    aiWorker!.postMessage({
      type: "calculate",
      gameState,
      faction,
      personality: getPersonality(),
    });
  });
}

/** KI-Modus for one worker. Each worker has its own ai-core copy. */
function postWorkerPersonality(worker: Worker): void {
  worker.postMessage({
    type: "setPersonality",
    personality: getPersonality(),
  });
}

export function broadcastPersonality(): void {
  if (aiWorker) postWorkerPersonality(aiWorker);
  for (const worker of workerPool) postWorkerPersonality(worker);
}

/**
 * One engine move through calculateBestMove — the same entry
 * scripts/engine-strength.ts measures. The worker pool's searchSubset path
 * always minimaxes and is a different player, so solo mode does not use it.
 * Passes the KI-Tiefe slider (getAIDepth) into the worker, which has its own
 * module copy of MAX_DEPTH.
 */
export async function requestEngineMove(
  g: Game,
  faction: Faction,
  spare: Faction | null = null,
): Promise<WorkerMove | null> {
  const onThisThread = () =>
    spare
      ? calculateSparingMove(g, faction, spare)
      : calculateBestMove(g, faction);
  const depth = getAIDepth();
  setAIDepth(depth);
  // The worker posts "ready" after its module loads. Wait briefly so the
  // first move of a game does not fall onto the main thread and freeze the UI.
  if (aiWorker && !workerReady) {
    const start = Date.now();
    while (!workerReady && Date.now() - start < 500) {
      await new Promise((r) => setTimeout(r, 30));
    }
  }
  if (!aiWorker || !workerReady) {
    return workerMoveFromAction(onThisThread());
  }
  const callId = ++engineCallId;
  const worker = aiWorker;
  return new Promise((resolve) => {
    let timer: ReturnType<typeof setTimeout>;
    const finish = (move: WorkerMove | null) => {
      clearTimeout(timer);
      worker.removeEventListener("message", handler);
      worker.removeEventListener("error", onError);
      resolve(move);
    };
    const handler = (e: MessageEvent) => {
      const data = e.data as {
        type?: string;
        callId?: number;
        move?: WorkerMove | null;
      };
      if (!data || data.type !== "result" || data.callId !== callId) return;
      finish(data.move ?? null);
    };
    // A worker that dies mid-search (or never answers) must not leave the
    // human staring at an idle board. Same entry point as the bench.
    const onError = () => {
      finish(workerMoveFromAction(onThisThread()));
    };
    timer = setTimeout(() => onError(), 15000);
    worker.addEventListener("message", handler);
    worker.addEventListener("error", onError);
    worker.postMessage({
      type: "calculate",
      gameState: serializeGameForWorker(g),
      faction,
      depth,
      spare,
      personality: getPersonality(),
      callId,
    });
  });
}

let engineCallId = 0;

function workerMoveFromAction(
  move: {
    piece: { id: string };
    target: { q: number; r: number };
    type: string;
    rps?: string;
  } | null,
): WorkerMove | null {
  if (!move) return null;
  return {
    pieceId: move.piece.id,
    targetQ: move.target.q,
    targetR: move.target.r,
    moveType: move.type,
    rps: String(move.rps ?? ""),
  };
}

/**
 * Looks for the last own move that could have saved `faction`. Uses a worker
 * of its own, so that the engines can go on playing meanwhile. `onFound` may
 * be called again with a better move.
 */
export function searchLastChance(
  game: Game,
  faction: Faction,
  onFound: (result: LastChance | null) => void,
): () => void {
  const turns = pastTurns(game, faction);
  const worker = turns.length > 0 ? spawnWorker() : null;
  if (!worker) {
    onFound(null);
    return () => {};
  }
  let best: LastChance | null = null;
  worker.onmessage = (e: MessageEvent) => {
    const data = e.data as {
      type?: string;
      result?: LastChance | null;
      done?: boolean;
    };
    if (data.type !== "lastChance") return;
    best = data.result ?? null;
    if (data.done) worker.terminate();
    onFound(best);
  };
  worker.onerror = () => {
    worker.terminate();
    onFound(best);
  };
  worker.postMessage({ type: "lastChance", turns, faction });
  return () => worker.terminate();
}

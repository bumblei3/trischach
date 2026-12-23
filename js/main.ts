/**
 * TriSchach Main Entry Point - TypeScript
 * Main application logic, UI handling, AI worker management, replay system
 */

import { BoardRenderer, FACTION_COLORS, FACTION } from "./board.ts";
import type { Faction, IGame } from "./types.ts";
import { activateDialogFocus, watchDialogOverlay } from "./dialog-focus.ts";
import {
  coachApi,
  isCoachLoaded,
  loadCoachModule,
  type RpsBuckets,
} from "./coach-loader.ts";
import { applySkin, loadSkinId, saveSkinId, SKINS } from "./skins.ts";
import {
  applyStaticLanguage,
  loadUiLanguage,
  parseUiLanguage,
  saveUiLanguage,
  setUiLanguage,
  t,
  pieceName,
  factionName,
  STATIC_UI_TEXTS,
  getUiLanguage,
} from "./i18n.ts";
import pkg from "../package.json";

/** App version for feedback drafts, read from package.json at build time. */
const APP_VERSION: string = pkg.version;
import {
  GAME_STATE,
  GRACE_MOVES,
  PROMOTION_CHOICES,
} from "./game-constants.ts";
import { givesCheck } from "./game-check.ts";
import { mateThreatAfter } from "./mate-danger.ts";
import type { Game, GameResult } from "./game.ts";
import { createGame } from "./game-loader.ts";
import {
  calculateBestMove,
  calculateBestMoveParallel,
  evaluateBoard,
  setAIDepth,
  getAIDepth,
  serializeGameForWorker,
  getAllActions,
  setAIPersonality,
  getPersonality,
} from "./ai.ts";
import { sounds } from "./sounds.ts";
import { loadNextStarter, saveNextStarter } from "./starting-faction.ts";
import type { ReplayController } from "./replay.ts";
import { loadReplayModule } from "./replay-loader.ts";
import { recordGameResult, type GameMode } from "./game-stats.ts";
import { loadPuzzleModule } from "./puzzle-loader.ts";
import {
  getTutorialSteps,
  markTutorialDone,
  shouldShowTutorialOnStartup,
  resetTutorial,
} from "./tutorial.ts";
import { loadRpsPuzzleModule } from "./rps-puzzle-loader.ts";
import { createPuzzleMode } from "./puzzle-mode.ts";
import { initReplayControls } from "./replay-controls.ts";
import { createStatsFeedback } from "./stats-feedback.ts";
import { escapeHtml } from "./escape-html.ts";
import { showHintToast } from "./hint-toast.ts";
import { Hex } from "./hex.ts";
import { isSoloAiTurn, parseHumanFaction } from "./solo.ts";
import { Piece, PIECE_TYPE, getValidMoves } from "./pieces.ts";
import { logFeedbackClick, type FeedbackContext } from "./game-feedback.ts";
import {
  getStoredPlayerName,
  receivePlayerNameFromUrl,
} from "./playerProfile.ts";

// ─── Global Type Augmentation ────────────────────────────────────────

declare global {
  interface Window {
    replayController?: ReplayController;
    game: Game;
    renderer: BoardRenderer;
    __trischachTestPiece: typeof Piece;
    __trischachTestTypes: {
      PIECE_TYPE: typeof PIECE_TYPE;
      FACTION: typeof FACTION;
    };
    __trischachTestHex: typeof Hex;
  }
}

// ─── Settings Persistence (localStorage) ────────────────────────────────

const STORAGE_KEY = "trischach-settings";

interface GameSettings {
  rpsEnabled: boolean;
  soundEnabled: boolean;
  aiDepth: 1 | 2 | 3 | 4;
  boardRotation: number;
  autoBattle: boolean;
  aiPersonality: "balanced" | "aggressive" | "defensive" | "tactical";
  autoQueen?: boolean;
  animationsEnabled?: boolean;
  showCoords?: boolean;
  /** Mark target cells after which an opponent could mate at once. */
  mateWarning?: boolean;
  /** Faction the human plays. Null is hotseat (everyone is human). */
  humanFaction?: Faction | null;
  /** The board was turned once so that the human sits at the bottom. */
  homeTurned?: boolean;
}

const DEFAULT_SETTINGS: GameSettings = {
  rpsEnabled: true,
  soundEnabled: true,
  aiDepth: 3,
  boardRotation: 0,
  autoBattle: false,
  aiPersonality: "balanced",
  autoQueen: false,
  animationsEnabled: true,
  showCoords: false,
  mateWarning: true,
};

function depthName(depth: number): string {
  return t(`depth${depth}`);
}

function autoBattleButtonText(): string {
  return autoBattleActive ? t("autoBattleStop") : t("autoBattleStart");
}

function refreshDynamicLanguageTexts(): void {
  const btn = document.getElementById(
    "auto-battle-btn",
  ) as HTMLButtonElement | null;
  if (btn) btn.textContent = autoBattleButtonText();
  const depthLabel = document.getElementById(
    "depth-label",
  ) as HTMLElement | null;
  if (depthLabel) {
    depthLabel.textContent = `${t("aiDepthPrefix")}: ${depthName(getAIDepth())}`;
  }
  updateUI();
}

const PERSONALITY_KEYS: GameSettings["aiPersonality"][] = [
  "balanced",
  "aggressive",
  "defensive",
  "tactical",
];

/**
 * Validate a stored settings blob field by field. The blob is only ever
 * written by saveSettings, but a truncated/hand-edited value must not
 * poison the session forever: boardRotation "abc" becomes NaN and
 * NaN + 120 stays NaN (rotation broken until storage is manually
 * cleared), aiDepth "x" renders "KI: undefined" and sets MAX_DEPTH=NaN.
 * Same pattern as parseHumanFaction for humanFaction.
 */
function sanitizeSettings(raw: Partial<GameSettings>): GameSettings {
  const merged: GameSettings = { ...DEFAULT_SETTINGS, ...raw };

  const depth = Number(merged.aiDepth);
  merged.aiDepth = (
    Number.isInteger(depth) && depth >= 1 && depth <= 4
      ? depth
      : DEFAULT_SETTINGS.aiDepth
  ) as GameSettings["aiDepth"];

  const rotation = Number(merged.boardRotation);
  merged.boardRotation = Number.isFinite(rotation) ? rotation % 360 : 0;

  if (!PERSONALITY_KEYS.includes(merged.aiPersonality)) {
    merged.aiPersonality = DEFAULT_SETTINGS.aiPersonality;
  }

  for (const key of ["rpsEnabled", "soundEnabled", "autoBattle"] as const) {
    if (typeof merged[key] !== "boolean") merged[key] = DEFAULT_SETTINGS[key];
  }
  if (typeof merged.autoQueen !== "boolean") {
    merged.autoQueen = DEFAULT_SETTINGS.autoQueen;
  }
  if (typeof merged.animationsEnabled !== "boolean") {
    merged.animationsEnabled = DEFAULT_SETTINGS.animationsEnabled;
  }

  return merged;
}

function loadSettings(): GameSettings {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return sanitizeSettings(JSON.parse(stored) as Partial<GameSettings>);
    }
  } catch (e) {
    console.warn("Failed to load settings:", e);
  }
  return { ...DEFAULT_SETTINGS };
}

function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch (e) {
    console.warn("Failed to save settings:", e);
  }
}

// ─── DOM Elements ───────────────────────────────────────────────────

const svg = document.getElementById("board-svg") as unknown as SVGSVGElement;
const statusEl = document.getElementById("status") as HTMLElement;
const coachStripEl = document.getElementById("turn-bar") as HTMLElement | null;

let mateWarningEnabled = true;
/** The turn bar shows the mate warning until the selection changes. */
let mateDangerShown = false;
let mateDangerRun = 0;

/** Last select's RPS buckets — used for disadvantage confirm + hex titles */
let lastRpsAttacks: RpsBuckets | null = null;
const promotionOverlay = document.getElementById(
  "promotion-overlay",
) as HTMLElement;
const puzzleOverlay = document.getElementById("puzzle-overlay") as HTMLElement;

function currentFeedbackContext(): FeedbackContext {
  return {
    version: APP_VERSION,
    player: getStoredPlayerName() ?? undefined,
    mode: humanFaction
      ? t("feedbackModeSolo", { faction: factionName(humanFaction) })
      : t("feedbackModeThree"),
    auto: autoBattleActive,
    moves: game.moveHistory.length,
  };
}

const tutorialOverlay = document.getElementById(
  "tutorial-overlay",
) as HTMLElement | null;

const settingsBtn = document.getElementById(
  "settings-btn",
) as HTMLButtonElement;
const settingsOverlay = document.getElementById(
  "settings-overlay",
) as HTMLElement;
const settingsCloseBtn = document.getElementById(
  "settings-close",
) as HTMLButtonElement;
const darkModeBtn = document.getElementById(
  "darkmode-btn",
) as HTMLButtonElement;

const renderer = new BoardRenderer(svg);
const game = await createGame();

// Record finished games for the statistics dashboard. Auto-Battle games are
// tagged "auto"; every other finished game counts as human-played.
let lastMoveCountAtGameStart = 0;
const recordFinishedGame = (winner: Faction | null) => {
  recordGameResult({
    winner,
    mode: (isAutoBattleActive() ? "auto" : "manual") as GameMode,
    moves: Math.max(0, game.moveHistory.length - lastMoveCountAtGameStart),
  });
  lastMoveCountAtGameStart = game.moveHistory.length;
};
game.onGameOver = (winner) => {
  recordFinishedGame(winner);
};
// Draws (threefold repetition / 50-move) end the game without a winner and
// never fire onGameOver. Without this handler a drawn game would never reach
// recordGameResult: `totalGames` stays short by one and the Remis counter in
// the dashboard can never move, even though the UI shows that row.
game.onDraw = () => {
  recordFinishedGame(null);
};

// Expose the game + renderer instances for E2E tests / debugging (read-only
// inspection and scripted setup of edge-case positions, e.g. driving a pawn
// into the promotion zone without playing six moves by hand).
window.game = game;
window.renderer = renderer;

// Expose engine constructors/values for E2E tests that script edge-case
// positions (e.g. building a real Piece to drive promotion). Reads only.
window.__trischachTestPiece = Piece;
window.__trischachTestTypes = {
  PIECE_TYPE,
  FACTION,
};
window.__trischachTestHex = Hex;

// ─── AI Worker ──────────────────────────────────────────────────────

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
    // relative to THIS module (js/main.ts) instead of the page base. A bare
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

function initAIWorker(): void {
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

function calculateBestMoveWorker(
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
          } else if (!settled) {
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

function broadcastPersonality(): void {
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
async function requestEngineMove(
  g: Game,
  faction: Faction,
): Promise<WorkerMove | null> {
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
    return workerMoveFromAction(calculateBestMove(g, faction));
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
      finish(workerMoveFromAction(calculateBestMove(g, faction)));
    };
    timer = setTimeout(() => onError(), 15000);
    worker.addEventListener("message", handler);
    worker.addEventListener("error", onError);
    worker.postMessage({
      type: "calculate",
      gameState: serializeGameForWorker(g),
      faction,
      depth,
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

function cancelSoloSearch(): void {
  soloGeneration += 1;
  aiMoveInFlight = false;
  soloGaveUp = false;
}

function soloGameOver(): boolean {
  return (
    game.state === GAME_STATE.GAME_OVER ||
    game.state === GAME_STATE.DRAW_REPETITION ||
    game.state === GAME_STATE.DRAW_50MOVE
  );
}

function soloUiBlocked(): boolean {
  if (game.state === GAME_STATE.PROMOTION) return true;
  for (const id of [
    "combat-overlay",
    "promotion-overlay",
    "puzzle-overlay",
    "tutorial-overlay",
    "solo-result-overlay",
  ]) {
    const el = document.getElementById(id);
    if (el?.classList.contains("visible")) return true;
  }
  const replay = document.getElementById("replay-controls");
  return replay?.style.display === "flex";
}

function maybePlaySoloMove(): void {
  if (soloGaveUp) return;
  if (
    !isSoloAiTurn({
      humanFaction,
      currentFaction: game.currentFaction,
      autoBattle: autoBattleActive,
      gameOver: soloGameOver(),
      blocked: soloUiBlocked(),
      inFlight: aiMoveInFlight,
    })
  ) {
    return;
  }
  void playSoloMove();
}

async function playSoloMove(): Promise<void> {
  if (aiMoveInFlight) return;
  const gen = soloGeneration;
  aiMoveInFlight = true;
  updateUI();
  try {
    const faction = game.currentFaction;
    const historyBefore = game.moveHistory.length;
    const move = await requestEngineMove(game, faction);
    // Two engine moves in a row would overlap: let the last slide finish.
    const wait = lastSoloMoveAt + MOVE_PAUSE_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    if (gen !== soloGeneration) return;
    if (
      autoBattleActive ||
      game.currentFaction !== faction ||
      soloGameOver() ||
      soloUiBlocked()
    ) {
      return;
    }
    if (!move) {
      soloGaveUp = true;
      return;
    }
    const piece = game.pieces.find((p) => p.id === move.pieceId);
    if (!piece) {
      soloGaveUp = true;
      return;
    }
    game.handleCellClick(piece.pos);
    const target = new Hex(move.targetQ, move.targetR);
    const result = game.handleCellClick(target);
    renderer.clearHighlights();
    renderer.clearSelection();
    if (!result || !result.piece || game.moveHistory.length === historyBefore) {
      soloGaveUp = true;
      return;
    }
    soloGaveUp = false;
    lastSoloMoveAt = Date.now();
    const played = result.piece;
    if (result.action === "combat") {
      addToLog(result);
      autoPromote(result);
      showCombat(result);
      return;
    }
    if (result.action === "move") {
      sounds.playMove();
      addToLog(result);
      autoPromote(result);
      renderer.renderPiece(played);
      announceQuietMove(result);
    }
  } finally {
    if (gen === soloGeneration) {
      aiMoveInFlight = false;
      updateUI();
    }
  }
}

// ─── Global State ───────────────────────────────────────────────────

let autoBattleActive = false;
/** Faction the human plays. Null keeps the hotseat (all three are human). */
let humanFaction: Faction | null = null;
let soloGeneration = 0;
let aiMoveInFlight = false;
/** When the solo opponent last moved, to space out two engine moves. */
let lastSoloMoveAt = 0;
/** Stops a failed engine search from immediately scheduling itself again. */
let soloGaveUp = false;

function isAutoBattleActive(): boolean {
  return autoBattleActive;
}
let autoBattleTimer: ReturnType<typeof setTimeout> | null = null;
let currentBoardRotation = 0;
/** Rotation that puts a faction at the bottom of the board. */
const HOME_ROTATION: Record<Faction, number> = {
  fire: 0,
  water: 120,
  nature: 240,
};

// ─── Initialization ─────────────────────────────────────────────────

function applySettings(settings: GameSettings): void {
  game.rpsEnabled = settings.rpsEnabled;
  const rpsToggle = document.getElementById("rps-toggle") as HTMLInputElement;
  if (rpsToggle) rpsToggle.checked = settings.rpsEnabled;

  sounds.toggle(settings.soundEnabled);
  const soundToggle = document.getElementById(
    "sound-toggle",
  ) as HTMLInputElement;
  if (soundToggle) soundToggle.checked = settings.soundEnabled;

  setAIDepth(settings.aiDepth);
  const depthSlider = document.getElementById(
    "depth-slider",
  ) as HTMLInputElement;
  const depthLabel = document.getElementById("depth-label") as HTMLElement;
  if (depthSlider) depthSlider.value = String(settings.aiDepth);
  if (depthLabel)
    depthLabel.textContent = `${t("aiDepthPrefix")}: ${depthName(settings.aiDepth)}`;

  currentBoardRotation = settings.boardRotation % 360;
  // Factions chosen before v1.18.0 never turned the board. Do it once, unless
  // the player has turned it themselves.
  const home = parseHumanFaction(settings.humanFaction);
  if (home && settings.homeTurned !== true) {
    if (currentBoardRotation === 0) currentBoardRotation = HOME_ROTATION[home];
    saveSettings({
      ...loadSettings(),
      boardRotation: currentBoardRotation,
      homeTurned: true,
    });
  }
  renderer.setRotation(currentBoardRotation);

  autoBattleActive = settings.autoBattle;
  const autoBattleBtn = document.getElementById(
    "auto-battle-btn",
  ) as HTMLButtonElement;
  if (autoBattleBtn) {
    if (autoBattleActive) {
      autoBattleBtn.textContent = autoBattleButtonText();
      autoBattleBtn.classList.add("active");
    } else {
      autoBattleBtn.textContent = autoBattleButtonText();
      autoBattleBtn.classList.remove("active");
    }
  }
  // Persisted auto-battle must actually RESUME playing — setting the flag
  // and button state alone left a zombie "active" UI after reload (the
  // loop was only ever started by the toggle button or the shortcut).
  if (autoBattleActive && game.state !== "game_over") {
    triggerAutoMove();
  }

  setAIPersonality(settings.aiPersonality);
  broadcastPersonality();
  const personalitySelect = document.getElementById(
    "personality-select",
  ) as HTMLSelectElement;
  if (personalitySelect) personalitySelect.value = settings.aiPersonality;

  const animationsEnabled = settings.animationsEnabled !== false;
  document.documentElement.classList.toggle(
    "animations-disabled",
    !animationsEnabled,
  );
  const animationsToggle = document.getElementById(
    "animations-toggle",
  ) as HTMLInputElement | null;
  if (animationsToggle) animationsToggle.checked = animationsEnabled;

  const showCoords = settings.showCoords === true;
  document.documentElement.classList.toggle("show-coords", showCoords);
  const coordsToggle = document.getElementById(
    "coords-toggle",
  ) as HTMLInputElement | null;
  if (coordsToggle) coordsToggle.checked = showCoords;

  mateWarningEnabled = settings.mateWarning !== false;
  const mateToggle = document.getElementById(
    "mate-warning-toggle",
  ) as HTMLInputElement | null;
  if (mateToggle) mateToggle.checked = mateWarningEnabled;

  humanFaction = parseHumanFaction(settings.humanFaction);
  updatePlayAsButtons();

  updateUI();
}

function init(): void {
  renderer.render();
  game.init(renderer.cells, loadNextStarter(), GRACE_MOVES);
  game.clearUndoStack();

  // Render initial pieces synchronously (board must be ready immediately)
  for (const p of game.getAlivePieces()) renderer.renderPiece(p);
  updateUI();

  initAIWorker();
  const settings = loadSettings();
  applySettings(settings);

  if (game.boardCells) {
    for (const [key, cell] of renderer.hexElements) {
      const c = game.boardCells.get(key);
      if (c) cell.polygon.setAttribute("title", `Coord: ${c.hex.q},${c.hex.r}`);
    }
  }

  updateUI();

  // Spielername aus einem base3-Link (?spieler=…) übernehmen und lokal
  // speichern, bevor die Shortcuts laufen — die Berührung ist unabhängig
  // von den Einstellungen und entfernt nur ihren eigenen Parameter.
  receivePlayerNameFromUrl();

  // PWA-Shortcuts: erst nach dem Laden der Einstellungen, damit
  // ?autobattle=true nicht von applySettings wieder überschrieben wird.
  applyShortcutParams();
}

function updatePlayAsButtons(): void {
  document
    .querySelectorAll<HTMLButtonElement>("#play-as [data-play-as]")
    .forEach((btn) => {
      btn.setAttribute(
        "aria-pressed",
        String(btn.dataset.playAs === (humanFaction ?? "")),
      );
    });
}

function updateCoachStrip(flash = false): void {
  if (!coachStripEl) return;
  if (!isCoachLoaded()) {
    void loadCoachModule()
      .then(() => updateCoachStrip(flash))
      .catch(() => {});
    return;
  }
  const coachMsg = coachApi().getCoachMessage({
    state: game.state,
    currentFaction: game.currentFaction,
    rpsEnabled: game.rpsEnabled,
    selectedPiece: game.selectedPiece,
    validMoves: game.validMoves,
    validAttacks: game.validAttacks,
    isKingInCheck: (fac) => game.isKingInCheck(fac),
    getPieceAt: (h) => game.getPieceAt(h),
    graceLeft: game.graceLeft,
    isAIFaction: (fac) =>
      autoBattleActive ||
      (humanFaction != null && fac !== humanFaction && !soloGaveUp),
  });
  const msg =
    mateDangerShown && game.state === GAME_STATE.SELECT_TARGET
      ? { text: t("coachMateDanger"), tone: "warn" }
      : coachMsg;
  coachStripEl.className = `coach-strip coach-strip--${msg.tone}`;
  if (flash) {
    coachStripEl.classList.remove("coach-strip--flash");
    void coachStripEl.offsetWidth;
    coachStripEl.classList.add("coach-strip--flash");
  }
  if (statusEl && game.state !== GAME_STATE.GAME_OVER) {
    statusEl.textContent = msg.text;
  }
}

/** Native tooltips on attack hexes explaining RPS before the click. */
function applyRpsHexTitles(
  attacker: { faction: Faction } | null | undefined,
  rpsAttacks: RpsBuckets | null | undefined,
): void {
  // Reset every cell to its coord title first, then overwrite the RPS attack
  // cells. We must NOT drop the base "Coord: q,r" title (used by tooltips and
  // E2E locators) — only augment attack cells with the RPS outcome.
  for (const [, el] of renderer.hexElements) {
    const c = el.cell?.hex;
    el.polygon.setAttribute("title", `Coord: ${c?.q ?? "?"},${c?.r ?? "?"}`);
  }
  if (!attacker || !rpsAttacks || !game.rpsEnabled) return;
  // Coach chunk is lazy-loaded: a click before it arrives must not
  // throw here (the Coord titles above are already reset).
  if (!isCoachLoaded()) return;

  const apply = (hexes: Hex[], _kind: string) => {
    for (const h of hexes) {
      const def = game.getPieceAt(h);
      if (!def) continue;
      const el = renderer.hexElements.get(h.key);
      if (!el) continue;
      el.polygon.setAttribute(
        "title",
        coachApi().rpsCaptureTitleFromPieces(
          attacker as import("./types.ts").Piece,
          def,
        ),
      );
    }
  };
  apply(rpsAttacks.advantage, "advantage");
  apply(rpsAttacks.disadvantage, "disadvantage");
}

function clearMateDanger(): void {
  mateDangerRun++;
  mateDangerShown = false;
  for (const [, el] of renderer.hexElements) {
    el.polygon.classList.remove("highlight-mate-danger");
  }
  updateCoachStrip();
}

/**
 * Marks the targets of the selected piece that allow a mate. One target per
 * task, so that the board stays responsive.
 */
function markMateDanger(): void {
  const run = ++mateDangerRun;
  mateDangerShown = false;
  const piece = game.selectedPiece;
  if (!mateWarningEnabled || !piece) return;
  const targets = [...game.validAttacks, ...game.validMoves];
  const next = (): void => {
    if (
      run !== mateDangerRun ||
      game.state !== GAME_STATE.SELECT_TARGET ||
      game.selectedPiece !== piece
    )
      return;
    const target = targets.shift();
    if (!target) return;
    if (mateThreatAfter(game as IGame, piece, target)) {
      renderer.highlightCells([target], "highlight-mate-danger");
      const polygon = renderer.hexElements.get(target.key)?.polygon;
      const title = polygon?.getAttribute("title") ?? "";
      polygon?.setAttribute("title", `${title} · ${t("mateDangerTitle")}`);
      if (!mateDangerShown) {
        mateDangerShown = true;
        updateCoachStrip();
      }
    }
    setTimeout(next, 0);
  };
  setTimeout(next, 0);
}

/** Result already announced to the human, so that it is shown only once. */
let soloResultShown = false;

function hideSoloResult(): void {
  const overlay = document.getElementById("solo-result-overlay");
  overlay?.classList.remove("visible");
  overlay?.setAttribute("aria-hidden", "true");
}

/** Tells the human that they are out or that the game is over. */
function maybeShowSoloResult(): void {
  const overlay = document.getElementById("solo-result-overlay");
  if (!overlay) return;
  const out = humanFaction != null && game.eliminatedFactions.has(humanFaction);
  const over = soloGameOver();
  if (!out && !over) {
    soloResultShown = false;
    return;
  }
  if (!humanFaction || soloResultShown || autoBattleActive || soloUiBlocked())
    return;
  soloResultShown = true;

  const winner = [FACTION.FIRE, FACTION.WATER, FACTION.NATURE].find(
    (f) => !game.eliminatedFactions.has(f),
  );
  const drawn = over && game.state !== GAME_STATE.GAME_OVER;
  const title = out ? "soloOutTitle" : drawn ? "soloDrawTitle" : "soloWonTitle";
  const body =
    out && !over
      ? t("soloOutBody")
      : drawn
        ? t("gameDrawn")
        : t("winner", { faction: t(`faction-${winner ?? humanFaction}`) });
  overlay.innerHTML = `
    <div class="tutorial-box" role="dialog" aria-modal="true" aria-labelledby="solo-result-title">
      <h2 class="tutorial-title" id="solo-result-title">${escapeHtml(t(title))}</h2>
      <p class="tutorial-body">${escapeHtml(body)}</p>
      <div class="tutorial-actions">
        <button type="button" class="tutorial-btn primary" id="solo-result-new">${t("soloNewGame")}</button>
        ${out ? `<button type="button" class="tutorial-btn" id="solo-result-undo">${t("soloTakeBack")}</button>` : ""}
        <button type="button" class="tutorial-btn ghost" id="solo-result-close">${t(over ? "soloShowBoard" : "soloWatch")}</button>
      </div>
    </div>`;
  const on = (id: string, action: () => void) =>
    document.getElementById(id)?.addEventListener("click", () => {
      hideSoloResult();
      action();
    });
  on("solo-result-new", restartGame);
  on("solo-result-undo", undoLastMove);
  on("solo-result-close", updateUI);
  overlay.classList.add("visible");
  overlay.setAttribute("aria-hidden", "false");
}

/**
 * Takes back the last move; against the engine everything since the human's
 * last move, because the engine would only repeat its own.
 */
function undoLastMove(): void {
  const before = game.moveHistory.length;
  const own = (f: Faction | undefined) => !humanFaction || f === humanFaction;
  if (!game.moveHistory.some((m) => own(m.piece?.faction))) return;
  // Selecting another piece also leaves a snapshot, so go on until a move is gone.
  do {
    if (!game.undo()) break;
  } while (
    game.moveHistory.length === before ||
    !own(game.currentFaction as Faction)
  );
  document
    .querySelectorAll<HTMLElement>("#move-log .move-entry")
    .forEach((el) => {
      if (Number(el.dataset.moveIndex) > game.moveHistory.length) el.remove();
    });
  // Captured and eliminated pieces are off the board: put them back.
  for (const p of game.pieces) if (p.alive) renderer.renderPiece(p);
  renderer.clearHighlights();
  renderer.clearSelection();
  // Undo invalidates in-flight async continuations (engine search,
  // combat overlay timer): bump the generation like restartGame does
  // so their stale guards drop results computed for the pre-undo
  // position instead of applying them to the reverted one. Then
  // restart the auto-battle chain — the dropped search would
  // otherwise leave it silently dead while the button claims active.
  cancelSoloSearch();
  document.getElementById("combat-overlay")?.classList.remove("visible");
  updateUI();
  if (autoBattleActive) triggerAutoMove();
}

/** Final line of a finished game: the winner, or a draw. */
function showResultText(): void {
  const winner = [FACTION.FIRE, FACTION.WATER, FACTION.NATURE].find(
    (f) => !game.eliminatedFactions.has(f),
  );
  if (coachStripEl) {
    coachStripEl.className = "coach-strip coach-strip--info game-ended";
  }
  if (!statusEl) return;
  statusEl.textContent =
    game.state === GAME_STATE.GAME_OVER && winner
      ? t("winner", { faction: t(`faction-${winner}`) })
      : t("gameDrawn");
}

/**
 * A move without a capture can mate, too. There is no combat box then, so take
 * the eliminated army off the board and announce it here.
 */
function announceQuietMove(result: GameResult): void {
  const { elimination } = result;
  if (elimination) {
    for (const p of game.pieces) if (!p.alive) renderer.removePiece(p.id);
    showHintToast(
      t(result.stalemate ? "stalemated" : "checkmated", {
        faction: t(`faction-${elimination}`),
      }),
    );
    if (result.stalemate) sounds.playStalemate();
    else sounds.playElimination();
  }
  if (result.gameOver) sounds.playWin();
  if (soloGameOver() && autoBattleActive) stopAutoPlay();
}

function updateUI(): void {
  const f = game.currentFaction;
  const fc = FACTION_COLORS[f];
  const turnEl = document.getElementById("turn-indicator") as HTMLElement;
  if (turnEl) {
    turnEl.textContent = t(`faction-${f}`);
    turnEl.style.color = fc.primary;
  }

  if (soloGameOver()) showResultText();
  else updateCoachStrip();

  clearCheckHighlight();
  if (game.isKingInCheck(f)) {
    const king = game.pieces.find(
      (p) => p.faction === f && p.type === "king" && p.alive,
    );
    if (king) {
      const el = renderer.hexElements.get(king.pos.key);
      if (el) el.polygon.classList.add("highlight-check");
    }
  }

  // Last-move marker (from/to of the most recent played move)
  const lastResult = [...game.moveHistory]
    .reverse()
    .find(
      (r) =>
        (r.action === "move" || r.action === "combat") &&
        (r.from != null || r.to != null),
    );
  renderer.highlightLastMove(lastResult?.from, lastResult?.to);

  for (const fac of [FACTION.FIRE, FACTION.WATER, FACTION.NATURE]) {
    const el = document.getElementById(`panel-${fac}`);
    if (!el) continue;
    el.classList.toggle("eliminated", game.eliminatedFactions.has(fac));
    el.classList.toggle("solo-human", humanFaction === fac);
  }

  maybeShowSoloResult();
  maybePlaySoloMove();

  const rpsInfoEl = document.getElementById("rps-info") as HTMLElement | null;
  if (game.rpsEnabled) {
    if (rpsInfoEl) rpsInfoEl.classList.remove("rps-inactive");
    document
      .querySelectorAll(".rps-hint")
      .forEach((el) => el.classList.remove("hidden"));
  } else {
    if (rpsInfoEl) rpsInfoEl.classList.add("rps-inactive");
    document
      .querySelectorAll(".rps-hint")
      .forEach((el) => el.classList.add("hidden"));
  }

  for (const fac of [FACTION.FIRE, FACTION.WATER, FACTION.NATURE]) {
    const capEl = document.getElementById(`captures-${fac}`);
    if (capEl) {
      capEl.innerHTML = game.capturedPieces[fac]
        .map(
          (p) =>
            `<span class="captured-piece captured-${p.faction}">${escapeHtml(p.symbol)}</span>`,
        )
        .join("");
    }
  }

  updateEvalBar();
}

/** Splits the bar by strength: thirds when equal, about 1:5 after a lost queen. */
function updateEvalBar(): void {
  const factions = [FACTION.FIRE, FACTION.NATURE, FACTION.WATER];
  const scores = factions.map((f) =>
    game.eliminatedFactions.has(f) ? -Infinity : evaluateBoard(game, f),
  );
  const best = Math.max(...scores);
  const weights = scores.map((s) => Math.exp((s - best) / 250));
  const total = weights.reduce((sum, w) => sum + w, 0);
  factions.forEach((f, i) => {
    const segment = document.getElementById(`eval-${f}`);
    if (segment) segment.style.width = `${(weights[i]! / total) * 100}%`;
  });
}

function clearCheckHighlight(): void {
  document
    .querySelectorAll(".highlight-check")
    .forEach((el) => el.classList.remove("highlight-check"));
}

/** Assigned by initEventListeners; lets move-log entries jump into replay. */
let jumpToMoveImpl: ((moveIndex: number) => Promise<void>) | null = null;

function addToLog(result: GameResult): void {
  if (!result.piece) return;
  // Puzzle moves are logged too, but leave this game's history empty.
  if (game.moveHistory.length > 0) saveNextStarter(game.startingFaction);
  const moveLogEl = document.getElementById("move-log") as HTMLElement | null;
  if (!moveLogEl) return; // DOM may be gone if called from a deferred timer
  const index = game.moveHistory.length; // this result is about to be/appended
  // Echter Button statt div+Click: Tastatur (Enter/Space) und Screenreader
  // kommen sonst nicht an den Replay-Sprung heran.
  const entry = document.createElement("button");
  entry.type = "button";
  entry.className = `move-entry ${result.piece.faction}`;
  entry.dataset.moveIndex = String(index);
  entry.title = t("moveJumpTitle");
  entry.setAttribute(
    "aria-label",
    result.notation
      ? t("moveJumpLabelSan", { n: String(index + 1), san: result.notation })
      : t("moveJumpLabel", { n: String(index + 1) }),
  );
  const pieceSpan = document.createElement("span");
  pieceSpan.className = "move-piece";
  pieceSpan.textContent = result.piece.symbol;
  const coordsSpan = document.createElement("span");
  coordsSpan.className = "move-coords";
  coordsSpan.textContent = result.notation ?? "";
  entry.append(pieceSpan, coordsSpan);
  entry.addEventListener("click", () => {
    // Set by initEventListeners once the replay scope is initialized.
    jumpToMoveImpl?.(index).catch((err) =>
      console.error("jumpToMove failed:", err),
    );
  });
  moveLogEl.appendChild(entry);
  moveLogEl.scrollTop = moveLogEl.scrollHeight;
}

// ─── Cell Click Handler ──────────────────────────────────────────────

// Hover preview: while no piece is selected, hovering one of your own pieces
// shows its legal targets subtly (desktop only — pointer devices).
renderer.onCellHover = (hex: { q: number; r: number } | null) => {
  if (hex == null || game.state !== GAME_STATE.SELECT_PIECE) {
    renderer.showMovePreview(undefined, undefined);
    return;
  }
  if (humanFaction && game.currentFaction !== humanFaction) {
    renderer.clearMovePreview();
    return;
  }
  const piece = game.getPieceAt(new Hex(hex.q, hex.r));
  if (!piece || piece.faction !== game.currentFaction || !piece.alive) {
    renderer.clearMovePreview();
    return;
  }
  const { moves, attacks } = game.getLegalMoves(piece);
  renderer.showMovePreview(moves, attacks);
};

renderer.onCellClick = (hex: { q: number; r: number }) => {
  if (aiMoveInFlight) return;
  if (humanFaction && game.currentFaction !== humanFaction) {
    soloGaveUp = false;
    maybePlaySoloMove();
    return;
  }
  const hexObj = new Hex(hex.q, hex.r);

  // Confirm suicidal RPS captures before the engine applies them
  if (
    game.state === GAME_STATE.SELECT_TARGET &&
    game.rpsEnabled &&
    game.selectedPiece &&
    isCoachLoaded() &&
    coachApi().isDisadvantageHex(hexObj, lastRpsAttacks)
  ) {
    const def = game.getPieceAt(hexObj);
    const title =
      def && isCoachLoaded()
        ? coachApi().rpsCaptureTitleFromPieces(game.selectedPiece, def)
        : "RPS-Nachteil";
    const ok = window.confirm(`${title}\n\n${t("confirmDisadvantage")}`);
    if (!ok) {
      updateCoachStrip(true);
      return;
    }
  }

  // Soft feedback when clicking an illegal target while a piece is selected
  if (game.state === GAME_STATE.SELECT_TARGET && game.selectedPiece) {
    const isMove = game.validMoves.some((m) => m.equals(hexObj));
    const isAttack = game.validAttacks.some((a) => a.equals(hexObj));
    const isOwn = game.getPieceAt(hexObj)?.faction === game.currentFaction;
    if (!isMove && !isAttack && !isOwn) {
      // Reachable, but refused: tell why instead of silently deselecting.
      const reach = getValidMoves(
        game.selectedPiece,
        game.boardCells!,
        game._occupiedMap!,
      );
      if (
        game.graceLeft &&
        [...reach.moves, ...reach.attacks].some((h) => h.equals(hexObj)) &&
        givesCheck(game, game.selectedPiece, hexObj)
      ) {
        showHintToast(t("graceBlocked"));
      }
      if (statusEl) statusEl.textContent = t("invalidField");
      if (coachStripEl) {
        coachStripEl.className =
          "coach-strip coach-strip--warn coach-strip--flash";
      }
      // still fall through to deselect via game logic
    }
  }

  const result = game.handleCellClick(hexObj);
  if (!result) return;

  renderer.clearHighlights();
  renderer.clearSelection();

  if (result.action === "select") {
    sounds.playSelect();
    renderer.selectCell(hexObj);
    renderer.highlightCells(result.moves ?? [], "highlight-move");
    lastRpsAttacks = (result.rpsAttacks as RpsBuckets) || null;
    if (game.rpsEnabled && result.rpsAttacks) {
      renderer.highlightCells(
        result.rpsAttacks.advantage ?? [],
        "highlight-attack-advantage",
      );
      renderer.highlightCells(
        result.rpsAttacks.disadvantage ?? [],
        "highlight-attack-disadvantage",
      );
      applyRpsHexTitles(result.piece ?? game.selectedPiece, lastRpsAttacks);
    } else {
      lastRpsAttacks = null;
      applyRpsHexTitles(null, null);
      renderer.highlightCells(result.attacks ?? [], "highlight-attack");
    }
  } else if (result.action === "deselect") {
    lastRpsAttacks = null;
    applyRpsHexTitles(null, null);
  } else if (result.action === "move") {
    lastRpsAttacks = null;
    applyRpsHexTitles(null, null);
    sounds.playMove();
    addToLog(result);
    if (result.piece) renderer.renderPiece(result.piece);

    if (result.promotion && game.pendingPromotion) {
      showPromotion(game.pendingPromotion);
    } else {
      announceQuietMove(result);
      updateUI();
    }
  } else if (result.action === "combat") {
    lastRpsAttacks = null;
    applyRpsHexTitles(null, null);
    addToLog(result);
    showCombat(result);
  }

  if (
    result.inCheck &&
    result.action !== "select" &&
    result.action !== "deselect"
  ) {
    sounds.playCheck();
  }

  if (result.action === "select" || result.action === "deselect") updateUI();
  if (result.action === "select") markMateDanger();
};

// ─── Context Menu ────────────────────────────────────────────────────

renderer.onPieceLongPress = (
  piece: Piece,
  position: { clientX: number; clientY: number },
) => {
  if (game.state === GAME_STATE.GAME_OVER) return;
  if (piece.faction !== game.currentFaction) return;

  showContextMenu(piece, position);
};

function showContextMenu(
  piece: Piece,
  position: { clientX: number; clientY: number },
): void {
  const existing = document.getElementById("piece-context-menu");
  if (existing) existing.remove();

  const { moves, attacks } = game.getLegalMoves(piece);
  const hasMoves = moves.length > 0 || attacks.length > 0;

  const menu = document.createElement("div");
  menu.id = "piece-context-menu";
  menu.className = "piece-context-menu";
  menu.style.left = `${position.clientX}px`;
  menu.style.top = `${position.clientY}px`;

  const header = document.createElement("div");
  header.className = "context-menu-header";
  header.textContent = `${piece.symbol} ${pieceName(piece.type)} (${factionName(piece.faction)})`;
  menu.appendChild(header);

  const divider = document.createElement("div");
  divider.className = "context-menu-divider";
  menu.appendChild(divider);

  const addItem = (action: string, icon: string, label: string): void => {
    const btn = document.createElement("button");
    btn.className = "context-menu-item";
    btn.dataset.action = action;
    const iconSpan = document.createElement("span");
    iconSpan.className = "context-menu-icon";
    iconSpan.textContent = icon;
    const labelSpan = document.createElement("span");
    labelSpan.textContent = label;
    btn.append(iconSpan, labelSpan);
    menu.appendChild(btn);
  };

  if (hasMoves) {
    addItem("show-moves", "🎯", t("ctxShowMoves"));
  }

  addItem("undo", "↩️", t("ctxUndo"));
  addItem("save", "💾", t("ctxSave"));
  addItem("copy", "📋", t("ctxCopy"));

  const divider2 = document.createElement("div");
  divider2.className = "context-menu-divider";
  menu.appendChild(divider2);

  const dangerBtn = document.createElement("button");
  dangerBtn.className = "context-menu-item context-menu-danger";
  dangerBtn.dataset.action = "deselect";
  const dangerIcon = document.createElement("span");
  dangerIcon.className = "context-menu-icon";
  dangerIcon.textContent = "✕";
  const dangerLabel = document.createElement("span");
  dangerLabel.textContent = t("cancel");
  dangerBtn.append(dangerIcon, dangerLabel);
  menu.appendChild(dangerBtn);

  document.body.appendChild(menu);
  requestAnimationFrame(() => {
    const rect = menu.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    if (rect.right > viewportWidth - 10) {
      menu.style.left = `${viewportWidth - rect.width - 10}px`;
    }
    if (rect.bottom > viewportHeight - 10) {
      menu.style.top = `${viewportHeight - rect.height - 10}px`;
    }
  });

  menu.querySelectorAll(".context-menu-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      void handleContextMenuAction((btn as HTMLElement).dataset.action, piece);
      hideContextMenu();
    });
  });

  const closeOnClick = (e: MouseEvent) => {
    if (!menu.contains(e.target as Node)) {
      hideContextMenu();
      document.removeEventListener("click", closeOnClick);
    }
  };
  setTimeout(() => document.addEventListener("click", closeOnClick), 0);
}

async function handleContextMenuAction(
  action: string | undefined,
  piece: {
    id: string;
    type: string;
    faction: string;
    pos: Hex;
    symbol: string;
  },
): Promise<void> {
  if (!action) return;

  switch (action) {
    case "show-moves": {
      const selectResult = game.handleCellClick(piece.pos);
      if (selectResult && selectResult.action === "select") {
        renderer.clearHighlights();
        renderer.selectCell(piece.pos);
        renderer.highlightCells(selectResult.moves ?? [], "highlight-move");
        lastRpsAttacks = (selectResult.rpsAttacks as RpsBuckets) || null;
        if (game.rpsEnabled && selectResult.rpsAttacks) {
          renderer.highlightCells(
            selectResult.rpsAttacks.advantage ?? [],
            "highlight-attack-advantage",
          );
          renderer.highlightCells(
            selectResult.rpsAttacks.disadvantage ?? [],
            "highlight-attack-disadvantage",
          );
          applyRpsHexTitles(
            selectResult.piece ?? game.selectedPiece,
            lastRpsAttacks,
          );
        } else {
          lastRpsAttacks = null;
          applyRpsHexTitles(null, null);
          renderer.highlightCells(
            selectResult.attacks ?? [],
            "highlight-attack",
          );
        }
        updateUI();
        markMateDanger();
      }
      break;
    }
    case "undo": {
      const snap = game.undo();
      if (snap) updateUI();
      break;
    }
    case "save": {
      const { downloadGame } = await loadReplayModule();
      downloadGame(
        game,
        `trischach-${new Date().toISOString().slice(0, 10)}.tspn`,
      );
      break;
    }
    case "copy": {
      navigator.clipboard
        .writeText(window.replayController?.exportTSPN() || "")
        .then(() => {
          console.log("TSPN copied to clipboard");
        });
      break;
    }
  }
}

function hideContextMenu(): void {
  const existing = document.getElementById("piece-context-menu");
  if (existing) existing.remove();
}

// ─── Auto-Battle ────────────────────────────────────────────────────

/** Pause after an engine move, so that the slide (0.6 s) can be followed. */
const MOVE_PAUSE_MS = 1000;
/** The combat box appears after the attacker's slide (delay in style.css). */
const COMBAT_REVEAL_MS = 700;

function triggerAutoMove(delay = 400): void {
  if (autoBattleTimer) clearTimeout(autoBattleTimer);
  autoBattleTimer = setTimeout(async () => {
    if (!autoBattleActive || game.state === "game_over") return;

    if (game.state === "select_target" && game.selectedPiece) {
      game.handleCellClick(game.selectedPiece.pos);
    }

    if (game.eliminatedFactions.has(game.currentFaction)) {
      game._nextTurn();
      triggerAutoMove();
      return;
    }

    // Capture the search context BEFORE any await: a restart (or stop)
    // during the search bumps soloGeneration / clears autoBattleActive,
    // and the stale result must never be applied to the fresh game.
    // (playSoloMove already guards this way; auto-battle did not.)
    const gen = soloGeneration;
    const factionAtStart = game.currentFaction;

    const action = await calculateBestMoveWorker(game, game.currentFaction, 2);

    // Stale result? (restart/stop during the search, or the turn moved
    // on) — drop it instead of applying it to whatever game is live now.
    if (
      gen !== soloGeneration ||
      !autoBattleActive ||
      game.currentFaction !== factionAtStart
    ) {
      return;
    }

    if (action) {
      const piece = game.pieces.find((p) => p.id === action.pieceId);
      if (!piece) {
        triggerAutoMove();
        return;
      }

      game.handleCellClick(piece.pos);
      const target = new Hex(action.targetQ, action.targetR);
      const result = game.handleCellClick(target);

      renderer.clearHighlights();
      renderer.clearSelection();

      if (result && result.action === "move") {
        sounds.playMove();
        addToLog(result);
        autoPromote(result);
        if (result.piece) renderer.renderPiece(result.piece);
        announceQuietMove(result);
        updateUI();
        triggerAutoMove(MOVE_PAUSE_MS);
      } else if (result && result.action === "combat") {
        addToLog(result);
        // A combat can also trigger a pawn promotion: complete it so the
        // game leaves the promotion state and Auto-Battle can continue.
        autoPromote(result);
        showCombat(result);
      } else {
        autoBattleActive = false;
        const autoBattleBtn = document.getElementById(
          "auto-battle-btn",
        ) as HTMLButtonElement;
        if (autoBattleBtn) {
          autoBattleBtn.textContent = autoBattleButtonText();
          autoBattleBtn.classList.remove("active");
        }
        updateUI();
      }
    } else {
      const aliveFactions = [
        FACTION.FIRE,
        FACTION.WATER,
        FACTION.NATURE,
      ].filter((f) => !game.eliminatedFactions.has(f));
      if (aliveFactions.length <= 1) {
        game.state = "game_over";
        updateUI();
      } else {
        game._nextTurn();
        triggerAutoMove();
      }
    }
  }, delay);
}

// ─── Combat Overlay ─────────────────────────────────────────────────

function showCombat(result: GameResult): void {
  const gen = soloGeneration;
  const piece = result.piece;
  const defender = result.defender;
  if (!piece || !defender) return;
  const combatOverlay = document.getElementById(
    "combat-overlay",
  ) as HTMLElement | null;
  const attColor = FACTION_COLORS[piece.faction];
  const defColor = FACTION_COLORS[defender.faction];
  const rps = result.rpsResult;

  sounds.playCombat();
  if (result.to instanceof Hex) {
    renderer.slideAttacker(piece.id, result.to);
    renderer.highlightLastMove(result.from, result.to);
  }

  if (!combatOverlay) return; // Overlay missing (e.g. headless) — nothing to render
  combatOverlay.innerHTML = `
    <div class="combat-box">
      <div class="combat-fighters">
        <div class="fighter" style="color:${attColor.primary}">
          <span class="fighter-symbol">${piece.symbol}</span>
          <span class="fighter-name">${t(`faction-${piece.faction}`)}</span>
        </div>
        <div class="combat-vs">${rps === "advantage" ? ">" : "<"}</div>
        <div class="fighter" style="color:${defColor.primary}">
          <span class="fighter-symbol">${defender.symbol}</span>
          <span class="fighter-name">${t(`faction-${defender.faction}`)}</span>
        </div>
      </div>
      <div class="combat-result ${rps}">
        ${
          rps === "advantage"
            ? t("combatWon", {
                attacker: t(`faction-${piece.faction}`),
                defender: t(`faction-${defender.faction}`),
              })
            : t("combatDefended", {
                attacker: t(`faction-${piece.faction}`),
                defender: t(`faction-${defender.faction}`),
              })
        }
      </div>
      ${result.elimination && !result.checkmate && !result.stalemate ? `<div class="combat-elimination">${t("eliminated", { faction: t(`faction-${result.elimination}`) })}</div>` : ""}
      ${result.checkmate ? `<div class="combat-checkmate">${t("checkmated", { faction: t(`faction-${result.checkmate}`) })}</div>` : ""}
      ${result.stalemate ? `<div class="combat-stalemate">${t("stalemated", { faction: t(`faction-${result.stalemate}`) })}</div>` : ""}
      ${result.inCheck && !result.checkmate ? `<div class="combat-check">${t("check")}</div>` : ""}
      ${result.gameOver ? `<div class="combat-winner">${t("combatWinner", { faction: t(`faction-${result.winner_faction!}`) })}</div>` : ""}
      ${autoBattleActive && !result.gameOver ? `<button id="stop-auto-combat" class="combat-stop-btn">${t("autoBattleStop")}</button>` : ""}
    </div>
  `;
  // Auto-battle captures a lot: keep the board in view, except for the result.
  combatOverlay.classList.toggle(
    "compact",
    autoBattleActive && !result.gameOver,
  );
  combatOverlay.classList.add("visible");

  const stopBtn = document.getElementById("stop-auto-combat");
  if (stopBtn) {
    stopBtn.onclick = () => {
      autoBattleActive = false;
      const autoBattleBtn = document.getElementById(
        "auto-battle-btn",
      ) as HTMLButtonElement;
      if (autoBattleBtn) {
        autoBattleBtn.textContent = autoBattleButtonText();
        autoBattleBtn.classList.remove("active");
      }
      clearTimeout(autoBattleTimer!);
      // Persist the stop like every other stop path (toggle button,
      // restart, play-as change) — otherwise a reload resurrects it.
      saveSettings({ ...loadSettings(), autoBattle: false });
      updateCoachStrip();
      stopBtn.remove();
    };
  }

  setTimeout(() => {
    const combatOverlay = document.getElementById(
      "combat-overlay",
    ) as HTMLElement | null;
    const boardGroup = document.getElementById("board-group");
    if (combatOverlay) combatOverlay.classList.remove("visible");
    // Restarted during the combat display? The captured result belongs
    // to the old game — don't re-render, play sounds, overwrite the
    // fresh status, learn from it, or resume auto-battle on top of it.
    if (gen !== soloGeneration) return;
    if (boardGroup) {
      boardGroup.querySelectorAll(".piece").forEach((el) => el.remove());
    }
    renderer.pieceElements.clear();
    for (const p of game.getAlivePieces()) renderer.renderPiece(p);
    // A pawn that captured its way to the end: now the player chooses.
    if (game.pendingPromotion) {
      showPromotion(game.pendingPromotion);
      return;
    }
    updateUI();
    if (result.elimination) sounds.playElimination();
    if (result.stalemate) sounds.playStalemate();

    if (result.gameOver) {
      sounds.playWin();
      autoBattleActive = false;
      const autoBattleBtn = document.getElementById(
        "auto-battle-btn",
      ) as HTMLButtonElement;
      if (autoBattleBtn) {
        autoBattleBtn.textContent = autoBattleButtonText();
        autoBattleBtn.classList.remove("active");
      }
    } else if (autoBattleActive) {
      triggerAutoMove();
    }
  }, COMBAT_REVEAL_MS + 2200);
}

// ─── Promotion Overlay ──────────────────────────────────────────────

function showPromotion(piece: Piece): void {
  const color = FACTION_COLORS[piece.faction];
  const names = {
    queen: pieceName("queen"),
    rook: pieceName("rook"),
    bishop: pieceName("bishop"),
    knight: pieceName("knight"),
  };
  const symbols = { queen: "♛", rook: "♜", bishop: "♝", knight: "♞" };
  const keyHints = { queen: "Q", rook: "R", bishop: "B", knight: "N" };

  const settings = loadSettings();
  const autoQueen = settings.autoQueen === true;

  const promotionOverlay = document.getElementById(
    "promotion-overlay",
  ) as HTMLElement;
  promotionOverlay.innerHTML = `
    <div class="promotion-box">
      <div class="promotion-title" style="color:${color.primary}">
        ${t("promotionTitle")}
      </div>
      <div class="promotion-preview" id="promotion-preview" style="color:${color.primary}; min-height: 80px; display: flex; align-items: center; justify-content: center; margin: 10px 0;">
        <span class="preview-symbol" style="font-size: 64px; opacity: 0.3; transition: all 0.15s ease;">${symbols.queen}</span>
        <span class="preview-name" style="font-size: 18px; margin-left: 12px; font-weight: bold; opacity: 0; transition: opacity 0.15s ease;"></span>
      </div>
      <div class="promotion-choices">
        ${(
          PROMOTION_CHOICES as readonly (
            "queen" | "rook" | "bishop" | "knight"
          )[]
        )
          .map(
            (type: "queen" | "rook" | "bishop" | "knight") => `
          <button class="promotion-choice" data-type="${type}" data-key="${keyHints[type]}" style="border-color:${color.primary}" title="${t("promotionKey", { piece: names[type], key: keyHints[type] })}" aria-label="${t("promotionKey", { piece: names[type], key: keyHints[type] })}">
            <span class="choice-symbol">${symbols[type]}</span>
            <span class="choice-name">${names[type]}</span>
            <span class="choice-key">${keyHints[type]}</span>
          </button>
        `,
          )
          .join("")}
      </div>
      <div class="promotion-options">
        <label class="auto-queen-label">
          <input type="checkbox" id="auto-queen-checkbox" ${autoQueen ? "checked" : ""}>
          <span>${t("promotionAutoQueen")}</span>
        </label>
      </div>
    </div>
  `;
  promotionOverlay.classList.add("visible");

  // Preview hover handlers
  const previewEl = document.getElementById("promotion-preview");
  const previewSymbol = previewEl?.querySelector(
    ".preview-symbol",
  ) as HTMLElement;
  const previewName = previewEl?.querySelector(".preview-name") as HTMLElement;

  if (previewEl && previewSymbol && previewName) {
    promotionOverlay.querySelectorAll(".promotion-choice").forEach((btn) => {
      btn.addEventListener("mouseenter", () => {
        const type = (btn as HTMLElement).dataset.type as
          "queen" | "rook" | "bishop" | "knight" | undefined;
        if (!type) return;
        previewSymbol.textContent = symbols[type];
        previewName.textContent = names[type];
        previewSymbol.style.opacity = "1";
        previewSymbol.style.transform = "scale(1.2)";
        previewName.style.opacity = "1";
      });
      btn.addEventListener("mouseleave", () => {
        previewSymbol.style.opacity = "0.3";
        previewSymbol.style.transform = "scale(1)";
        previewName.style.opacity = "0";
      });
    });
  }

  const autoQueenCheckbox = document.getElementById(
    "auto-queen-checkbox",
  ) as HTMLInputElement;
  if (autoQueenCheckbox) {
    autoQueenCheckbox.addEventListener("change", (e: Event) => {
      const settings = loadSettings();
      settings.autoQueen = (e.target as HTMLInputElement).checked;
      saveSettings(settings);
    });
  }

  if (autoQueen) {
    setTimeout(() => {
      const promotionOverlay = document.getElementById(
        "promotion-overlay",
      ) as HTMLElement;
      promotionOverlay.classList.remove("visible");
      const result = game.completePromotion("queen");
      if (result) {
        handlePromotionResult(result, piece);
      }
    }, 100);
    return;
  }

  promotionOverlay.querySelectorAll(".promotion-choice").forEach((btn) => {
    btn.addEventListener("click", () => {
      const newType = (btn as HTMLElement).dataset.type;
      if (!newType) return;
      promotionOverlay.classList.remove("visible");
      const result = game.completePromotion(
        newType as "queen" | "rook" | "bishop" | "knight",
      );
      if (result) {
        handlePromotionResult(result, piece);
      }
    });
  });

  const keyHandler = (e: KeyboardEvent) => {
    if (!promotionOverlay.classList.contains("visible")) return;

    const key = e.key.toLowerCase();
    const keyMap: Record<string, "queen" | "rook" | "bishop" | "knight"> = {
      q: "queen",
      r: "rook",
      b: "bishop",
      n: "knight",
    };

    if (keyMap[key]) {
      e.preventDefault();
      promotionOverlay.classList.remove("visible");
      const result = game.completePromotion(keyMap[key]);
      if (result) {
        handlePromotionResult(result, piece);
      }
      document.removeEventListener("keydown", keyHandler);
    }
  };

  document.addEventListener("keydown", keyHandler);

  const cleanup = () => {
    document.removeEventListener("keydown", keyHandler);
    promotionOverlay.removeEventListener("transitionend", cleanup);
  };
  promotionOverlay.addEventListener("transitionend", cleanup);
}

function handlePromotionResult(result: GameResult | null, piece: Piece): void {
  if (!result) return;
  addToLog(result);
  renderer.removePiece(piece.id);
  renderer.renderPiece(piece);
  sounds.playPromotion();
  announceQuietMove(result);
  updateUI();
}

/**
 * Finish an engine move that reached the end of the board with a queen. What
 * the new queen causes (mate, end of the game) belongs to the same move.
 */
function autoPromote(result: GameResult): void {
  if (!result.promotion || !game.pendingPromotion) return;
  const promo = game.completePromotion("queen");
  if (!promo) return;
  addToLog(promo);
  const { elimination, checkmate, stalemate, gameOver, winner_faction } = promo;
  Object.assign(result, {
    elimination,
    checkmate,
    stalemate,
    gameOver,
    winner_faction,
    inCheck: promo.inCheck,
  });
}

// ─── PWA-Shortcuts ──────────────────────────────────────────────────

/**
 * Das Manifest verspricht zwei Shortcuts: einen für eine neue Partie
 * (`?new=true`) und einen für den Automatik-Modus (`?autobattle=true`).
 * Ohne diese Zeilen landete der Besucher in der App, ohne dass sich etwas
 * tat — die Shortcuts hätten gelogen.
 */
function restartGame(): void {
  cancelSoloSearch();
  hideSoloResult();
  const combatOverlay = document.getElementById(
    "combat-overlay",
  ) as HTMLElement;
  const promotionOverlay = document.getElementById(
    "promotion-overlay",
  ) as HTMLElement;
  combatOverlay.classList.remove("visible");
  promotionOverlay.classList.remove("visible");
  const boardGroup = document.getElementById("board-group");
  boardGroup?.querySelectorAll(".piece").forEach((el) => el.remove());
  renderer.pieceElements.clear();
  game.init(renderer.cells, loadNextStarter(), GRACE_MOVES);
  game.clearUndoStack();
  const moveLogEl = document.getElementById("move-log") as HTMLElement;
  moveLogEl.innerHTML = "";
  // Veraltete Positionsanalyse der alten Partie nicht stehen lassen — das
  // Panel steht jetzt außerhalb der Replay-Controls und wäre sonst sichtbar.
  const analysisPanel = document.getElementById(
    "replay-analysis",
  ) as HTMLElement | null;
  const analysisText = document.getElementById(
    "replay-analysis-text",
  ) as HTMLElement | null;
  if (analysisPanel) analysisPanel.hidden = true;
  if (analysisText) analysisText.textContent = "–";
  // Replay-Modus beenden: Die Replay-Leiste gehört zur geladenen Partie,
  // nicht zur frischen. Bliebe sie sichtbar (display:flex), blockierte
  // soloUiBlocked() die Solo-KI für den Rest der Sitzung, und der alte
  // ReplayController würde weiter in die frische Partie steppen. Den
  // Controller löschen lässt auch den Playback-Timer stoppen (sein
  // Guard wirft bei fehlendem Controller aus).
  const replayControls = document.getElementById(
    "replay-controls",
  ) as HTMLElement | null;
  if (replayControls) replayControls.style.display = "none";
  window.replayController = undefined;
  for (const p of game.getAlivePieces()) renderer.renderPiece(p);
  for (const fac of [FACTION.FIRE, FACTION.WATER, FACTION.NATURE]) {
    const el = document.getElementById(`panel-${fac}`);
    if (el) el.classList.remove("eliminated");
  }

  autoBattleActive = false;
  const autoBattleBtn = document.getElementById(
    "auto-battle-btn",
  ) as HTMLButtonElement;
  if (autoBattleBtn) {
    autoBattleBtn.textContent = autoBattleButtonText();
    autoBattleBtn.classList.remove("active");
  }
  clearTimeout(autoBattleTimer!);
  saveSettings({ ...loadSettings(), autoBattle: false });
  updateUI();
}

function startAutoBattleFromShortcut(): void {
  if (game.state === "game_over") return;
  cancelSoloSearch();
  autoBattleActive = true;
  const autoBattleBtn = document.getElementById(
    "auto-battle-btn",
  ) as HTMLButtonElement;
  if (autoBattleBtn) {
    autoBattleBtn.textContent = autoBattleButtonText();
    autoBattleBtn.classList.add("active");
  }
  saveSettings({ ...loadSettings(), autoBattle: true });
  triggerAutoMove();
}

/**
 * Einmal nach dem Init. Nur aktiv, wenn einer der beiden Parameter gesetzt
 * ist — sonst bleibt der Start identisch zu vorher.
 */
function applyShortcutParams(): void {
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(location.search);
  } catch {
    return;
  }
  if (params.get("new") === "true") restartGame();
  if (params.get("autobattle") === "true") startAutoBattleFromShortcut();
}

// ─── Auto-Battle Button ────────────────────────────────────────────

/** Beendet Solo-Suche und Auto-Battle, bevor eine Partie geladen wird. */
function stopAutoPlay(): void {
  cancelSoloSearch();
  autoBattleActive = false;
  const autoBattleBtn = document.getElementById(
    "auto-battle-btn",
  ) as HTMLButtonElement;
  if (autoBattleBtn) {
    autoBattleBtn.textContent = autoBattleButtonText();
    autoBattleBtn.classList.remove("active");
  }
  clearTimeout(autoBattleTimer!);
}

function initEventListeners(): void {
  const { showStatsDashboard, showFeedbackForm } = createStatsFeedback({
    puzzleOverlay,
    getContext: currentFeedbackContext,
  });
  const { showPuzzleMenu } = createPuzzleMode({ puzzleOverlay, addToLog });

  // Fokus-Fallen für alle modalen Overlays: Settings, Puzzle-/Stats-/
  // Feedback-Dialoge (ein Element, viele Öffnungsstellen), Promotion und
  // Tutorial. Der Watcher hängt an der `.visible`-Klasse — egal, welche
  // Stelle öffnet/schließt, Fokus kommt rein und geht beim Schließen zurück.
  if (settingsOverlay) {
    watchDialogOverlay(settingsOverlay, {
      // Escape muss auch aus einem Input/Select heraus schließen — der globale
      // Shortcut-Handler ignoriert Tasten aus Formularfeldern komplett.
      closeOnEscapeSelector: "#settings-close",
    });
  }
  if (puzzleOverlay) {
    watchDialogOverlay(puzzleOverlay, {
      closeOnEscapeSelector: ".puzzle-close-btn, #puzzle-error-close",
    });
  }
  if (promotionOverlay) watchDialogOverlay(promotionOverlay);
  if (tutorialOverlay) watchDialogOverlay(tutorialOverlay);
  const soloResultOverlay = document.getElementById("solo-result-overlay");
  if (soloResultOverlay) {
    watchDialogOverlay(soloResultOverlay, {
      closeOnEscapeSelector: "#solo-result-close",
    });
  }

  const autoBattleBtn = document.getElementById(
    "auto-battle-btn",
  ) as HTMLButtonElement;
  autoBattleBtn?.addEventListener("click", () => {
    if (game.state === "game_over") return;
    cancelSoloSearch();
    autoBattleActive = !autoBattleActive;
    if (autoBattleActive) {
      autoBattleBtn.textContent = autoBattleButtonText();
      autoBattleBtn.classList.add("active");
      triggerAutoMove();
    } else {
      autoBattleBtn.textContent = autoBattleButtonText();
      autoBattleBtn.classList.remove("active");
      clearTimeout(autoBattleTimer!);
    }
    saveSettings({ ...loadSettings(), autoBattle: autoBattleActive });
    updateCoachStrip();
  });

  const undoBtn = document.getElementById("undo-btn") as HTMLButtonElement;
  undoBtn?.addEventListener("click", undoLastMove);

  const rpsToggle = document.getElementById("rps-toggle") as HTMLInputElement;
  rpsToggle?.addEventListener("change", (e: Event) => {
    game.rpsEnabled = (e.target as HTMLInputElement).checked;
    updateUI();
    saveSettings({
      ...loadSettings(),
      rpsEnabled: (e.target as HTMLInputElement).checked,
    });
  });

  const soundToggle = document.getElementById(
    "sound-toggle",
  ) as HTMLInputElement;
  soundToggle?.addEventListener("change", (e: Event) => {
    sounds.toggle((e.target as HTMLInputElement).checked);
    saveSettings({
      ...loadSettings(),
      soundEnabled: (e.target as HTMLInputElement).checked,
    });
  });

  const animationsToggle = document.getElementById(
    "animations-toggle",
  ) as HTMLInputElement | null;
  animationsToggle?.addEventListener("change", (e: Event) => {
    const enabled = (e.target as HTMLInputElement).checked;
    document.documentElement.classList.toggle("animations-disabled", !enabled);
    saveSettings({ ...loadSettings(), animationsEnabled: enabled });
  });

  document.getElementById("coords-toggle")?.addEventListener("change", (e) => {
    const showCoords = (e.target as HTMLInputElement).checked;
    document.documentElement.classList.toggle("show-coords", showCoords);
    saveSettings({ ...loadSettings(), showCoords });
  });

  document
    .getElementById("mate-warning-toggle")
    ?.addEventListener("change", (e) => {
      mateWarningEnabled = (e.target as HTMLInputElement).checked;
      saveSettings({ ...loadSettings(), mateWarning: mateWarningEnabled });
      if (mateWarningEnabled) markMateDanger();
      else clearMateDanger();
    });

  const depthSlider = document.getElementById(
    "depth-slider",
  ) as HTMLInputElement;
  const depthLabel = document.getElementById("depth-label") as HTMLElement;
  depthSlider?.addEventListener("input", (e: Event) => {
    const depth = parseInt((e.target as HTMLInputElement).value) as
      1 | 2 | 3 | 4;
    setAIDepth(depth);
    depthLabel.textContent = `${t("aiDepthPrefix")}: ${depthName(depth)}`;
    saveSettings({ ...loadSettings(), aiDepth: depth });
  });

  const rotateBtn = document.getElementById("rotate-btn") as HTMLButtonElement;
  // NOTE: no local currentBoardRotation here — the handler must advance
  // the module-level variable that applySettings initialized from the
  // persisted settings. A local shadow starting at 0 made the first
  // click after reload jump back to 120deg and save that.
  rotateBtn?.addEventListener("click", () => {
    currentBoardRotation += 120;
    renderer.setRotation(currentBoardRotation);
    saveSettings({ ...loadSettings(), boardRotation: currentBoardRotation });
  });

  const restartBtn = document.getElementById(
    "restart-btn",
  ) as HTMLButtonElement;
  restartBtn?.addEventListener("click", restartGame);

  const playAs = document.getElementById("play-as");
  playAs?.addEventListener("click", (event) => {
    const btn = (event.target as Element).closest<HTMLButtonElement>(
      "[data-play-as]",
    );
    if (!btn) return;
    cancelSoloSearch();
    humanFaction = parseHumanFaction(btn.dataset.playAs);
    updatePlayAsButtons();
    if (humanFaction) {
      currentBoardRotation = HOME_ROTATION[humanFaction];
      renderer.setRotation(currentBoardRotation);
    }
    if (humanFaction && autoBattleActive) {
      autoBattleActive = false;
      clearTimeout(autoBattleTimer!);
      const autoBtn = document.getElementById(
        "auto-battle-btn",
      ) as HTMLButtonElement | null;
      if (autoBtn) {
        autoBtn.textContent = autoBattleButtonText();
        autoBtn.classList.remove("active");
      }
    }
    saveSettings({
      ...loadSettings(),
      humanFaction,
      autoBattle: autoBattleActive,
      boardRotation: currentBoardRotation,
      homeTurned: true,
    });
    updateUI();
  });

  // Overlay close buttons hide themselves and do not call updateUI. A click
  // that bubbles here resumes an engine turn once the overlay is gone.
  document.addEventListener("click", () => {
    maybePlaySoloMove();
  });

  const saveBtn = document.getElementById("save-btn") as HTMLButtonElement;
  saveBtn?.addEventListener("click", async () => {
    const { downloadGame } = await loadReplayModule();
    downloadGame(
      game,
      `trischach-${new Date().toISOString().slice(0, 10)}.tspn`,
    );
  });

  const copyBtn = document.getElementById("copy-btn") as HTMLButtonElement;
  copyBtn?.addEventListener("click", async () => {
    try {
      const { copyGameToClipboard } = await loadReplayModule();
      await copyGameToClipboard(game);
      copyBtn.textContent = t("copied");
      setTimeout(() => {
        copyBtn.textContent = STATIC_UI_TEXTS["copy-btn"]![getUiLanguage()];
      }, 1500);
    } catch (e) {
      console.error("Copy failed:", e);
      copyBtn.textContent = t("copyFailed");
      setTimeout(() => {
        copyBtn.textContent = STATIC_UI_TEXTS["copy-btn"]![getUiLanguage()];
      }, 1500);
    }
  });

  const puzzleBtn = document.getElementById("puzzle-btn") as HTMLButtonElement;
  puzzleBtn?.addEventListener("click", () => {
    showPuzzleMenu();
  });

  const statsBtn = document.getElementById("stats-btn") as HTMLButtonElement;
  statsBtn?.addEventListener("click", () => {
    showStatsDashboard();
  });

  const reportBtn = document.getElementById("report-btn") as HTMLButtonElement;
  reportBtn?.addEventListener("click", () => {
    logFeedbackClick("game-bar");
    showFeedbackForm("close");
  });

  jumpToMoveImpl = initReplayControls({
    game,
    renderer,
    updateUI,
    stopAutoPlay,
  }).jumpToMove;

  // Personality Selector
  const personalitySelect = document.getElementById(
    "personality-select",
  ) as HTMLSelectElement;
  personalitySelect?.addEventListener("change", (e: Event) => {
    const personality = (e.target as HTMLSelectElement).value as
      "balanced" | "aggressive" | "defensive" | "tactical";
    setAIPersonality(personality);
    broadcastPersonality();
    saveSettings({ ...loadSettings(), aiPersonality: personality });
  });

  // Settings Modal
  settingsBtn?.addEventListener("click", () => {
    settingsOverlay?.classList.add("visible");
    // Load current settings into UI
    const settings = loadSettings();
    const autoQueenCheckbox = document.getElementById(
      "auto-queen",
    ) as HTMLInputElement;
    if (autoQueenCheckbox)
      autoQueenCheckbox.checked = settings.autoQueen ?? false;
  });

  settingsCloseBtn?.addEventListener("click", () => {
    settingsOverlay?.classList.remove("visible");
  });

  settingsOverlay?.addEventListener("click", (e: Event) => {
    if (e.target === settingsOverlay) {
      settingsOverlay.classList.remove("visible");
    }
  });

  // Auto-Queen checkbox
  const autoQueenCheckbox = document.getElementById(
    "auto-queen",
  ) as HTMLInputElement;
  autoQueenCheckbox?.addEventListener("change", (e: Event) => {
    saveSettings({
      ...loadSettings(),
      autoQueen: (e.target as HTMLInputElement).checked,
    });
  });

  // Global keyboard shortcuts (when not in input/select)
  document.addEventListener("keydown", (e: KeyboardEvent) => {
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLSelectElement ||
      e.target instanceof HTMLTextAreaElement
    ) {
      return;
    }
    switch (e.key.toLowerCase()) {
      case "d":
        toggleDarkMode();
        break;
      case "escape":
        settingsOverlay?.classList.remove("visible");
        // Dismissing the tutorial with Escape is a skip — persist it like
        // the "Überspringen" button, otherwise it reappears on every load.
        // (Only when actually open: a stray Escape elsewhere must not
        // silently mark an unseen tutorial as done.)
        if (tutorialOverlay?.classList.contains("visible")) {
          finishTutorial();
        } else {
          hideTutorial();
        }
        break;
      case "?":
        showHintToast(t("keyboardHelp"));
        break;
    }
  });

  // Dark Mode Toggle — storage access is guarded like everywhere else in
  // main.ts: blocked storage (sandboxed iframe, private mode) must not
  // abort the rest of initEventListeners (skin/tutorial wiring follows).
  function loadDarkModePreference(): void {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem("trischach-dark-mode");
    } catch {
      saved = null;
    }
    if (saved === "light") {
      document.documentElement.setAttribute("data-theme", "light");
      darkModeBtn?.classList.add("active");
    } else {
      document.documentElement.removeAttribute("data-theme");
      darkModeBtn?.classList.remove("active");
    }
  }

  function persistDarkMode(value: string): void {
    try {
      localStorage.setItem("trischach-dark-mode", value);
    } catch (e) {
      console.warn("Failed to save dark mode:", e);
    }
  }

  function toggleDarkMode(): void {
    const isLight =
      document.documentElement.getAttribute("data-theme") === "light";
    if (isLight) {
      document.documentElement.removeAttribute("data-theme");
      darkModeBtn?.classList.remove("active");
      persistDarkMode("dark");
    } else {
      document.documentElement.setAttribute("data-theme", "light");
      darkModeBtn?.classList.add("active");
      persistDarkMode("light");
    }
  }

  darkModeBtn?.addEventListener("click", () => {
    toggleDarkMode();
  });

  // Load dark mode preference on startup
  loadDarkModePreference();

  // ─── Skin (faction colours) ──────────────────────────────────────
  const skinSelect = document.getElementById(
    "skin-select",
  ) as HTMLSelectElement | null;

  function refreshPieceColours(): void {
    // Re-render every piece so inline colour styles (from FACTION_COLORS)
    // pick up the new skin. Redraw both the main board and, if active, the
    // puzzle board.
    for (const p of game.getAlivePieces()) renderer.renderPiece(p);
    updateUI();
  }

  function applyAndRenderSkin(id: string): void {
    applySkin(id);
    refreshPieceColours();
  }

  if (skinSelect) {
    skinSelect.addEventListener("change", () => {
      const id = SKINS[skinSelect.value] ? skinSelect.value : "default";
      saveSkinId(id);
      applyAndRenderSkin(id);
    });
  }

  // Apply persisted skin on startup and sync the selector.
  const initialSkin = loadSkinId();
  if (skinSelect) skinSelect.value = initialSkin;
  applyAndRenderSkin(initialSkin);

  // UI-Sprache (Stufe 1: nur statische Texte) beim Start anwenden.
  const languageSelect = document.getElementById(
    "language-select",
  ) as HTMLSelectElement | null;
  const initialLanguage = loadUiLanguage();
  setUiLanguage(initialLanguage);
  applyStaticLanguage(initialLanguage);
  refreshDynamicLanguageTexts();
  if (languageSelect) {
    languageSelect.value = initialLanguage;
    languageSelect.addEventListener("change", () => {
      const lang = parseUiLanguage(languageSelect.value);
      saveUiLanguage(lang);
      setUiLanguage(lang);
      applyStaticLanguage(lang);
      refreshDynamicLanguageTexts();
      renderer.refreshCellLabels();
    });
  }

  // ─── Tutorial ─────────────────────────────────────────────────────
  let tutorialStepIndex = 0;

  function hideTutorial(): void {
    if (!tutorialOverlay) return;
    tutorialOverlay.classList.remove("visible");
    tutorialOverlay.setAttribute("aria-hidden", "true");
    tutorialOverlay.innerHTML = "";
  }

  function finishTutorial(): void {
    markTutorialDone();
    hideTutorial();
  }

  function renderTutorialStep(index: number): void {
    if (!tutorialOverlay) return;
    const steps = getTutorialSteps();
    const step = steps[index];
    if (!step) {
      finishTutorial();
      return;
    }
    tutorialStepIndex = index;
    const isLast = index >= steps.length - 1;
    tutorialOverlay.innerHTML = `
      <div class="tutorial-box" role="dialog" aria-modal="true" aria-labelledby="tutorial-title">
        <div class="tutorial-icon">${step.icon}</div>
        <h2 class="tutorial-title" id="tutorial-title">${escapeHtml(step.title)}</h2>
        <p class="tutorial-body">${escapeHtml(step.body)}</p>
        <ul class="tutorial-bullets">
          ${step.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}
        </ul>
        <div class="tutorial-progress" aria-hidden="true">
          ${steps
            .map(
              (_, i) =>
                `<span class="tutorial-dot${i === index ? " active" : ""}"></span>`,
            )
            .join("")}
        </div>
        <div class="tutorial-actions">
          <button type="button" class="tutorial-btn ghost" id="tutorial-skip">${t("tutorialSkip")}</button>
          ${
            index > 0
              ? `<button type="button" class="tutorial-btn" id="tutorial-back">${t("back")}</button>`
              : ""
          }
          <button type="button" class="tutorial-btn primary" id="tutorial-next">
            ${isLast ? t("tutorialStart") : t("tutorialNext")}
          </button>
        </div>
      </div>
    `;
    tutorialOverlay.classList.add("visible");
    tutorialOverlay.setAttribute("aria-hidden", "false");

    document
      .getElementById("tutorial-skip")
      ?.addEventListener("click", () => finishTutorial());
    document
      .getElementById("tutorial-back")
      ?.addEventListener("click", () => renderTutorialStep(index - 1));
    document.getElementById("tutorial-next")?.addEventListener("click", () => {
      if (isLast) finishTutorial();
      else renderTutorialStep(index + 1);
    });
    // Inhalt wurde getauscht — Fokus auf den Weiter-Button des neuen Schritts
    // (das Rückgabe-Ziel bleibt der ursprüngliche Opener).
    activateDialogFocus(
      tutorialOverlay,
      document.getElementById("tutorial-next") as HTMLElement | null,
    );
  }

  function showTutorial(fromStart = true): void {
    if (fromStart) tutorialStepIndex = 0;
    renderTutorialStep(tutorialStepIndex);
  }

  document
    .getElementById("tutorial-btn")
    ?.addEventListener("click", () => showTutorial(true));
  document
    .getElementById("tutorial-replay-btn")
    ?.addEventListener("click", () => {
      resetTutorial();
      // Close settings so the tutorial is visible above the board.
      settingsOverlay?.classList.remove("visible");
      showTutorial(true);
    });

  if (shouldShowTutorialOnStartup()) {
    // Slight delay so the board paints first.
    setTimeout(() => showTutorial(true), 400);
  }
}

// ─── Start ──────────────────────────────────────────────────────────

function initApp(): void {
  initEventListeners();
  init();
  prefetchLazyModes();
}

/**
 * Lädt die Modul-Chunks der Modi (Puzzle, Replay) im Hintergrund nach.
 *
 * Sie liegen bewusst außerhalb von main.js: das hält den kritischen Pfad klein
 * (Bundle-Gate, schnellerer First Paint). Ein Fetch erst beim Klick trifft den
 * Dev-Server unter Last und scheitert dort sporadisch ("Failed to fetch
 * dynamically imported module") — dann bleibt z. B. das Puzzle-Menü leer.
 * Deshalb wird direkt nach dem Start vorgeladen; der Fehler wird geschluckt,
 * der Klick lädt notfalls selbst nach (siehe retryImport).
 *
 * analysis.ts bleibt absichtlich ungeladen — der Analyse-Modus ist eine
 * seltene Aktion aus dem Replay-Panel heraus.
 */
function prefetchLazyModes(): void {
  const ignore = () => {
    /* bewusst still: der Aufruf lädt bei Bedarf erneut */
  };
  void loadPuzzleModule().catch(ignore);
  void loadReplayModule().catch(ignore);
  void loadCoachModule().catch(ignore);
  void loadRpsPuzzleModule().catch(ignore);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initApp);
} else {
  initApp();
}

export { game, renderer, triggerAutoMove, isAutoBattleActive };

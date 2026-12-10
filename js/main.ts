/**
 * TriSchach Main Entry Point - TypeScript
 * Main application logic, UI handling, AI worker management, replay system
 */

import {
  BoardRenderer,
  FACTION_COLORS,
  FACTION,
  generateBoard,
} from "./board.ts";
import type { Faction, IGame, GameState } from "./types.ts";
import { retryImport } from "./lazy-retry.ts";
import { activateDialogFocus, watchDialogOverlay } from "./dialog-focus.ts";
import type { CoachModule, RpsBuckets } from "./coach-loader";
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
  difficultyName,
  uiLocale,
  STATIC_UI_TEXTS,
  getUiLanguage,
} from "./i18n.ts";
import pkg from "../package.json";

/** App version for feedback drafts, read from package.json at build time. */
const APP_VERSION: string = pkg.version;
import { GAME_STATE, PROMOTION_CHOICES } from "./game-constants.ts";
import type { Game, GameResult } from "./game.ts";
import { loadGame, createGame } from "./game-loader.ts";
import {
  calculateBestMove,
  calculateBestMoveParallel,
  evaluateBoard,
  setAIDepth,
  getAIDepth,
  getAllActions,
  setAIPersonality,
  getPersonality,
  getAIPersonalities,
  buildOpeningBook,
} from "./ai.ts";
import {
  learnFromGame,
  loadLearnedDataFromStorage,
  saveLearnedDataToStorage,
  loadOpeningBook,
  loadLearnedDataFromFile,
} from "./opening-book.ts";
import { sounds } from "./sounds.ts";
import type { ReplayController, ReplayStateSnapshot } from "./replay.ts";
import { loadReplayModule } from "./replay-loader.ts";
import {
  loadGameStats,
  recordGameResult,
  resetGameStats,
  type GameMode,
} from "./game-stats.ts";
import type { Puzzle, PuzzleMove, PuzzleState } from "./puzzle.ts";
import { loadPuzzleModule, puzzleApi } from "./puzzle-loader.ts";
import {
  getTutorialSteps,
  markTutorialDone,
  shouldShowTutorialOnStartup,
  resetTutorial,
} from "./tutorial.ts";
import { loadAnalysisModule } from "./analysis-loader.ts";
import { Hex } from "./hex.ts";
import { isSoloAiTurn, parseHumanFaction } from "./solo.ts";
import { Piece, PIECE_TYPE } from "./pieces.ts";
import {
  logFeedbackClick,
  logFeedbackSubmit,
  generateFeedbackDraft,
  feedbackIssueTitle,
  githubFeedbackUrl,
  summarizeFeedback,
  resetFeedback,
  type FeedbackContext,
} from "./game-feedback.ts";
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

// ─── Security: HTML escaping for dynamic values rendered via innerHTML ──
// All externally-sourced data (puzzle SAN strings, captured-piece symbols
// from loaded game files) must be escaped before being interpolated into an
// innerHTML template, otherwise a crafted .tspn/.json file is a stored-XSS
// vector. Internal enums (FACTION_COLORS, PIECE_TYPE names) are safe.

function escapeHtml(value: unknown): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ─── Settings Persistence (localStorage) ────────────────────────────────

// ─── Lazy-Module-Chunks (nicht in main.js) ─────────────────────────────
let rpsPuzzleModule: typeof import("./rps-puzzle.ts") | null = null;
let coachModule: typeof import("./coach.ts") | null = null;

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
  /** Faction the human plays. Null is hotseat (everyone is human). */
  humanFaction?: Faction | null;
  // Auto-Battle Learning settings
  abGames?: number;
  abDepth?: number;
  abMaxMoves?: number;
  abPersonalities?: string[];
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
  abGames: 100,
  abDepth: 4,
  abMaxMoves: 300,
  abPersonalities: ["balanced", "aggressive", "defensive", "tactical"],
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

  for (const key of ["abGames", "abDepth", "abMaxMoves"] as const) {
    const n = Number(merged[key]);
    merged[key] = Number.isFinite(n) && n > 0 ? n : DEFAULT_SETTINGS[key];
  }
  if (Array.isArray(merged.abPersonalities)) {
    const valid = merged.abPersonalities.filter((p) =>
      (PERSONALITY_KEYS as string[]).includes(p),
    );
    merged.abPersonalities =
      valid.length > 0 ? valid : [...DEFAULT_SETTINGS.abPersonalities!];
  } else {
    merged.abPersonalities = [...DEFAULT_SETTINGS.abPersonalities!];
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
const turnEl = document.getElementById("turn-indicator") as HTMLElement;
const coachStripEl = document.getElementById(
  "coach-strip",
) as HTMLElement | null;

/** Last select's RPS buckets — used for disadvantage confirm + hex titles */
let lastRpsAttacks: RpsBuckets | null = null;
const rpsInfoEl = document.getElementById("rps-info") as HTMLElement;
const promotionOverlay = document.getElementById(
  "promotion-overlay",
) as HTMLElement;
const puzzleOverlay = document.getElementById("puzzle-overlay") as HTMLElement;

/** Show the statistics dashboard (reuses the puzzle overlay styling). */
async function showStatsDashboard(): Promise<void> {
  // Statistik braucht die Puzzle-Statistiken — Modul hier nachladen.
  await loadPuzzleModule();
  const gs = loadGameStats();
  const ps = puzzleApi().getPuzzleSessionStats();
  const streak = puzzleApi().getPuzzleStreak();
  const pct = (a: number, b: number) =>
    b > 0 ? `${Math.round((a / b) * 100)}%` : "–";
  const factionLine = (name: string, wins: number) =>
    `<div class="puzzle-info-item"><strong>${name}:</strong> ${wins}</div>`;

  puzzleOverlay.innerHTML = `
      <div class="puzzle-box">
        <div class="puzzle-header">
          <h2 class="puzzle-title">${t("statsTitle")}</h2>
          <button class="puzzle-close-btn" id="stats-close-btn" title="${t("close")}" aria-label="${t("close")}">✕</button>
        </div>

        <div class="puzzle-info" id="stats-games">
          <div class="puzzle-info-item"><strong>${t("statsGames")}</strong> ${gs.totalGames}</div>
          <span>${t("autoGamesLabel")} <strong>${gs.autoGames}</strong></span>
          <span>${t("statsManual")} <strong>${gs.manualGames}</strong></span>
        </div>
        <div class="puzzle-streak">
          <span>${t("statsFire")} <strong>${gs.winsFire}</strong></span>
          <span>${t("statsWater")} <strong>${gs.winsWater}</strong></span>
          <span>${t("statsNature")} <strong>${gs.winsNature}</strong></span>
          <span>${t("statsDraws")} <strong>${gs.draws}</strong></span>
        </div>
        ${
          gs.manualGames > 0
            ? `<div class="puzzle-info"><div class="puzzle-info-item"><strong>${t("statsManualWins")}</strong></div>
               ${factionLine("🔥", gs.manualWins.fire ?? 0)}
               ${factionLine("💧", gs.manualWins.water ?? 0)}
               ${factionLine("🌿", gs.manualWins.nature ?? 0)}</div>`
            : ""
        }

        <div class="puzzle-info" id="stats-puzzles">
          <div class="puzzle-info-item"><strong>${t("statsPuzzles")}</strong></div>
          <span>${t("statsSolved")} <strong>${ps.solved}</strong>/${ps.attempts} (${pct(ps.solved, ps.attempts)})</span>
          <span>${t("statsHints")} <strong>${ps.hintsUsed}</strong></span>
          <span>${t("statsDailyStreak")} <strong>${streak.current}</strong> (${t("statsBest")} <strong>${streak.best}</strong>)</span>
        </div>

        <div class="puzzle-info" id="stats-feedback-section">
          <!-- Feedback-Zähler wird per JS befüllt -->
        </div>

        <div class="puzzle-actions">
          <button class="puzzle-btn secondary" id="stats-reset-btn">${t("statsReset")}</button>
          <button class="puzzle-btn secondary" id="stats-feedback-reset-btn">${t("statsFeedbackReset")}</button>
          <button class="puzzle-btn secondary" id="stats-feedback-btn">${t("statsFeedback")}</button>
        </div>
      </div>
    `;
  puzzleOverlay.classList.add("visible");

  const fb = summarizeFeedback();
  const fbSec = document.getElementById("stats-feedback-section");
  if (fbSec) {
    fbSec.innerHTML = `
      <div class="puzzle-info-item"><strong>Feedback:</strong> ${t("statsFeedbackLine", { clicks: String(fb.buttonClicks), submits: String(fb.submits) })}${fb.ratingCount > 0 ? ` (Ø ${Math.round(fb.ratingSum / fb.ratingCount)}/${fb.ratingCount})` : ""}</div>
    `;
  }

  document.getElementById("stats-close-btn")?.addEventListener("click", () => {
    puzzleOverlay.classList.remove("visible");
  });
  document.getElementById("stats-reset-btn")?.addEventListener("click", () => {
    resetGameStats();
    resetFeedback();
    showStatsDashboard();
  });
  document
    .getElementById("stats-feedback-reset-btn")
    ?.addEventListener("click", () => {
      resetFeedback();
      showStatsDashboard();
    });
  document
    .getElementById("stats-feedback-btn")
    ?.addEventListener("click", () => {
      logFeedbackClick("stats-dashboard");
      showFeedbackForm();
    });
}

// ─── Feedback Formular ────────────────────────────────────────────────

type FeedbackReturn = "stats" | "close";

function leaveFeedback(returnTo: FeedbackReturn): void {
  if (returnTo === "stats") {
    showStatsDashboard();
    return;
  }
  puzzleOverlay.classList.remove("visible");
}

function showFeedbackForm(returnTo: FeedbackReturn = "stats"): void {
  puzzleOverlay.innerHTML = `
    <div class="puzzle-box">
      <div class="puzzle-header">
        <h2 class="puzzle-title">💬 Feedback</h2>
        <button class="puzzle-close-btn" id="feedback-close-btn" title="${t("close")}" aria-label="${t("close")}">✕</button>
      </div>

      <div class="puzzle-info">
        <p class="feedback-intro">${t("feedbackIntro")}</p>
      </div>

      <div class="feedback-form">
        <label for="feedback-rating">${t("feedbackRatingLabel")}</label>
        <div class="feedback-stars" id="feedback-stars">
          <button data-rating="1" class="feedback-star" aria-label="${t("feedbackStar1")}">★</button>
          <button data-rating="2" class="feedback-star" aria-label="${t("feedbackStars", { n: "2" })}">★</button>
          <button data-rating="3" class="feedback-star" aria-label="${t("feedbackStars", { n: "3" })}">★</button>
          <button data-rating="4" class="feedback-star" aria-label="${t("feedbackStars", { n: "4" })}">★</button>
          <button data-rating="5" class="feedback-star" aria-label="${t("feedbackStars", { n: "5" })}">★</button>
        </div>
        <div class="feedback-rating-label" id="feedback-rating-label">${t("feedbackNoRating")}</div>
      </div>

      <div class="feedback-form">
        <label for="feedback-text">${t("feedbackTextLabel")}</label>
        <textarea
          id="feedback-text"
          class="feedback-textarea"
          rows="5"
          placeholder="${t("feedbackPlaceholder")}"
        ></textarea>
      </div>

      <div class="puzzle-actions">
        <button class="puzzle-btn secondary" id="feedback-show-draft-btn">${t("feedbackPreview")}</button>
        <button class="puzzle-btn secondary" id="feedback-back-btn">${returnTo === "stats" ? t("feedbackBackToStats") : t("close")}</button>
      </div>
    </div>
  `;
  puzzleOverlay.classList.add("visible");

  let selectedRating = 0;

  const stars = document.querySelectorAll<HTMLButtonElement>(".feedback-star");
  const ratingLabel = document.getElementById("feedback-rating-label")!;
  const textArea = document.getElementById(
    "feedback-text",
  ) as HTMLTextAreaElement | null;
  const closeBtn = document.getElementById("feedback-close-btn")!;
  const showDraftBtn = document.getElementById("feedback-show-draft-btn")!;
  const backBtn = document.getElementById("feedback-back-btn")!;

  const updateStars = (): void => {
    stars.forEach((star) => {
      const r = Number(star.dataset.rating);
      if (r <= selectedRating) {
        star.classList.add("feedback-star--active");
      } else {
        star.classList.remove("feedback-star--active");
      }
    });
    ratingLabel.textContent =
      selectedRating > 0
        ? t("feedbackRatingOf", { n: String(selectedRating) })
        : t("feedbackNoRating");
  };

  stars.forEach((star) => {
    star.addEventListener("click", () => {
      selectedRating = Number(star.dataset.rating);
      updateStars();
    });
  });

  closeBtn.addEventListener("click", () => {
    puzzleOverlay.classList.remove("visible");
  });

  backBtn.addEventListener("click", () => {
    leaveFeedback(returnTo);
  });

  showDraftBtn.addEventListener("click", () => {
    const text = textArea?.value.trim() ?? "";
    if (selectedRating === 0 && text === "") return;
    const rating = selectedRating || 3;
    const draft = generateFeedbackDraft(rating, text, currentFeedbackContext());
    logFeedbackSubmit(rating, text, draft);
    showFeedbackThankYou(draft, rating, text, returnTo);
  });
}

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

function showFeedbackThankYou(
  draft: string,
  rating: number,
  text: string,
  returnTo: FeedbackReturn = "stats",
): void {
  puzzleOverlay.innerHTML = `
    <div class="puzzle-box">
      <div class="puzzle-header">
        <h2 class="puzzle-title">${t("feedbackThanks")}</h2>
        <button class="puzzle-close-btn" id="feedback-thankyou-close-btn" title="${t("close")}" aria-label="${t("close")}">✕</button>
      </div>

      <div class="feedback-thankyou">
        <p>${t("feedbackThanksText")}</p>
      </div>

      <div class="feedback-draft-box">
        <pre id="feedback-draft-text" class="feedback-draft-text">${escapeHtml(draft)}</pre>
      </div>

      <div class="puzzle-actions">
        <button class="puzzle-btn primary" id="feedback-github-btn" type="button">${t("feedbackOpenGithub")}</button>
        <button class="puzzle-btn secondary" id="feedback-copy-btn" type="button">${t("feedbackCopy")}</button>
        <button class="puzzle-btn secondary" id="feedback-edit-btn" type="button">${t("feedbackEdit")}</button>
        <button class="puzzle-btn secondary" id="feedback-done-btn" type="button">${t("feedbackDone")}</button>
      </div>
    </div>
  `;
  puzzleOverlay.classList.add("visible");

  const closeBtn = document.getElementById("feedback-thankyou-close-btn")!;
  const githubBtn = document.getElementById("feedback-github-btn")!;
  const copyBtn = document.getElementById("feedback-copy-btn")!;
  const editBtn = document.getElementById("feedback-edit-btn")!;
  const doneBtn = document.getElementById("feedback-done-btn")!;

  closeBtn.addEventListener("click", () => {
    puzzleOverlay.classList.remove("visible");
  });

  githubBtn.addEventListener("click", async () => {
    const url = githubFeedbackUrl(feedbackIssueTitle(rating, text), draft);
    const popup = window.open(url, "_blank", "noopener,noreferrer");
    if (popup) return;
    try {
      await navigator.clipboard.writeText(draft);
      githubBtn.textContent = t("feedbackPopupCopied");
    } catch {
      githubBtn.textContent = t("feedbackPopupBlocked");
    }
  });

  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(draft);
      copyBtn.textContent = t("feedbackCopiedShort");
      setTimeout(() => {
        copyBtn.textContent = t("feedbackCopy");
      }, 1500);
    } catch {
      const pre = document.getElementById("feedback-draft-text")!;
      const range = document.createRange();
      range.selectNodeContents(pre);
      const selection = window.getSelection();
      if (selection) selection.removeAllRanges();
      selection?.addRange(range);
    }
  });

  editBtn.addEventListener("click", () => {
    // Zurück zum Formular — Zustand geht verloren, aber das ist okay für einen
    // ersten Entwurf. Nutzer kann neu eingeben.
    showFeedbackForm(returnTo);
  });

  doneBtn.addEventListener("click", () => {
    leaveFeedback(returnTo);
  });
}

const tutorialOverlay = document.getElementById(
  "tutorial-overlay",
) as HTMLElement | null;

const restartBtn = document.getElementById("restart-btn") as HTMLButtonElement;
const autoBattleBtn = document.getElementById(
  "auto-battle-btn",
) as HTMLButtonElement;
const rpsToggle = document.getElementById("rps-toggle") as HTMLInputElement;
const soundToggle = document.getElementById("sound-toggle") as HTMLInputElement;
const rotateBtn = document.getElementById("rotate-btn") as HTMLButtonElement;
const moveLogEl = document.getElementById("move-log") as HTMLElement;

const saveBtn = document.getElementById("save-btn") as HTMLButtonElement;
const loadBtn = document.getElementById("load-btn") as HTMLButtonElement;
const copyBtn = document.getElementById("copy-btn") as HTMLButtonElement;
const puzzleBtn = document.getElementById("puzzle-btn") as HTMLButtonElement;
const settingsBtn = document.getElementById(
  "settings-btn",
) as HTMLButtonElement;
const settingsOverlay = document.getElementById(
  "settings-overlay",
) as HTMLElement;
const settingsCloseBtn = document.getElementById(
  "settings-close",
) as HTMLButtonElement;
const settingsTabs = document.querySelectorAll(".settings-tab");
const settingsPanels = document.querySelectorAll(".settings-panel");
const darkModeBtn = document.getElementById(
  "darkmode-btn",
) as HTMLButtonElement;

const personalitySelect = document.getElementById(
  "personality-select",
) as HTMLSelectElement;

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

interface GameStateForWorker {
  pieces: Array<{
    id: string;
    type: string;
    faction: string;
    pos: { q: number; r: number };
    symbol: string;
    alive: boolean;
    hasMoved: boolean;
  }>;
  currentFactionIdx: number;
  currentFaction: string;
  state: string;
  eliminatedFactions: string[];
  rpsEnabled: boolean;
  capturedPieces: Record<string, string[]>;
  _halfmoveClock: number;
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
let cbmwCallCounter = 0;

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
    w.postMessage({ type: "initBook" });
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
      } else if (type === "bookReady" || type === "ready") {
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
    worker.postMessage({ type: "initBook" });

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
        if (kind === "ready" || kind === "bookReady") {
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
  const callId = ++cbmwCallCounter;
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

function serializeGameForWorker(game: Game): GameStateForWorker {
  return {
    pieces: game.getAlivePieces().map((p) => ({
      id: p.id,
      type: p.type,
      faction: p.faction,
      pos: { q: p.pos.q, r: p.pos.r },
      symbol: p.symbol,
      alive: p.alive,
      hasMoved: p.hasMoved,
    })),
    currentFactionIdx: game.currentFactionIdx,
    currentFaction: game.currentFaction,
    state: game.state,
    eliminatedFactions: Array.from(game.eliminatedFactions),
    rpsEnabled: game.rpsEnabled,
    capturedPieces: {
      fire: game.capturedPieces[FACTION.FIRE].map((p) => p.id),
      water: game.capturedPieces[FACTION.WATER].map((p) => p.id),
      nature: game.capturedPieces[FACTION.NATURE].map((p) => p.id),
    },
    _halfmoveClock: game._halfmoveClock || 0,
  };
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
    const played = result.piece;
    if (result.action === "combat") {
      addToLog(result);
      if (result.promotion && game.pendingPromotion) {
        const promo = game.completePromotion("queen");
        if (promo) addToLog(promo);
      }
      showCombat(result);
      return;
    }
    if (result.action === "move") {
      sounds.playMove();
      addToLog(result);
      if (result.promotion && game.pendingPromotion) {
        const promo = game.completePromotion("queen");
        if (promo) addToLog(promo);
      }
      renderer.renderPiece(played);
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
/** Stops a failed engine search from immediately scheduling itself again. */
let soloGaveUp = false;

function isAutoBattleActive(): boolean {
  return autoBattleActive;
}
let autoBattleTimer: ReturnType<typeof setTimeout> | null = null;
let currentBoardRotation = 0;

// Track opening book moves for learning
interface BookMoveRecord {
  hash: string;
  faction: Faction;
  move: { pieceId: string; targetQ: number; targetR: number };
}
let autoBattleBookMoves: BookMoveRecord[] = [];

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

  humanFaction = parseHumanFaction(settings.humanFaction);
  const playAs = document.getElementById("play-as") as HTMLSelectElement | null;
  if (playAs) playAs.value = humanFaction ?? "";

  updateUI();
}

function init(): void {
  renderer.render();
  game.init(renderer.cells);
  game.clearUndoStack();
  autoBattleBookMoves = []; // Clear learning tracking

  // Render initial pieces synchronously (board must be ready immediately)
  for (const p of game.getAlivePieces()) renderer.renderPiece(p);
  updateUI();

  // Load production opening book + learned data
  (async () => {
    try {
      await loadOpeningBook(); // Load compiled book from JSON
      await loadLearnedDataFromFile(); // Load auto-battle learned data from file
    } catch (e) {
      console.warn("Failed to load opening book or learned data:", e);
    }
    loadLearnedDataFromStorage(); // Merge localStorage learned data (non-fatal)
    initAIWorker();
    const settings = loadSettings();
    applySettings(settings);

    if (game.boardCells) {
      for (const [key, cell] of renderer.hexElements) {
        const c = game.boardCells.get(key);
        if (c)
          cell.polygon.setAttribute("title", `Coord: ${c.hex.q},${c.hex.r}`);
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
  })();
}

function updateCoachStrip(flash = false): void {
  if (aiMoveInFlight && humanFaction) {
    if (coachStripEl) {
      coachStripEl.textContent = t("thinking");
      coachStripEl.className = "coach-strip coach-strip--info";
    }
    if (statusEl && game.state !== GAME_STATE.GAME_OVER) {
      statusEl.textContent = t("thinking");
      statusEl.style.color = "";
    }
    return;
  }
  if (!coachStripEl) return;
  if (!coachModule) {
    void loadCoachModule()
      .then(() => updateCoachStrip(flash))
      .catch(() => {});
    return;
  }
  const msg = coachApi().getCoachMessage({
    state: game.state,
    currentFaction: game.currentFaction,
    rpsEnabled: game.rpsEnabled,
    selectedPiece: game.selectedPiece,
    validMoves: game.validMoves,
    validAttacks: game.validAttacks,
    isKingInCheck: (fac) => game.isKingInCheck(fac),
    getPieceAt: (h) => game.getPieceAt(h),
  });
  coachStripEl.textContent = msg.text;
  coachStripEl.className = `coach-strip coach-strip--${msg.tone}`;
  if (flash) {
    coachStripEl.classList.remove("coach-strip--flash");
    void coachStripEl.offsetWidth;
    coachStripEl.classList.add("coach-strip--flash");
  }
  // Keep compact status in sync for accessibility
  if (statusEl && game.state !== GAME_STATE.GAME_OVER) {
    statusEl.textContent = msg.text;
    statusEl.style.color =
      msg.tone === "check" || msg.tone === "rps-bad" ? "#ff8888" : "";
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
  if (!coachModule) return;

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

function updateUI(): void {
  const f = game.currentFaction;
  const fc = FACTION_COLORS[f];
  const turnEl = document.getElementById("turn-indicator") as HTMLElement;
  const statusEl = document.getElementById("status") as HTMLElement;
  if (turnEl) {
    turnEl.textContent = t(`faction-${f}`);
    turnEl.style.color = fc.primary;
  }

  if (game.state === GAME_STATE.GAME_OVER) {
    // keep existing game over text
  } else {
    updateCoachStrip();
  }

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
          (p) => `<span class="captured-piece">${escapeHtml(p.symbol)}</span>`,
        )
        .join("");
    }
  }

  updateEvalBar();
}

function updateEvalBar(): void {
  const fireEval = evaluateBoard(game, FACTION.FIRE);
  const natureEval = evaluateBoard(game, FACTION.NATURE);
  const waterEval = evaluateBoard(game, FACTION.WATER);

  const minEval = Math.min(fireEval, natureEval, waterEval);
  const shifted: [number, number, number] = [
    fireEval - minEval,
    natureEval - minEval,
    waterEval - minEval,
  ];
  const maxShifted = Math.max(...shifted, 1);

  const firePct = (shifted[0] / maxShifted) * 100;
  const naturePct = (shifted[1] / maxShifted) * 100;
  const waterPct = (shifted[2] / maxShifted) * 100;

  const evalFire = document.getElementById("eval-fire") as HTMLElement;
  const evalNature = document.getElementById("eval-nature") as HTMLElement;
  const evalWater = document.getElementById("eval-water") as HTMLElement;
  if (evalFire) evalFire.style.width = firePct + "%";
  if (evalNature) evalNature.style.width = naturePct + "%";
  if (evalWater) evalWater.style.width = waterPct + "%";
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
    coachModule &&
    coachApi().isDisadvantageHex(hexObj, lastRpsAttacks)
  ) {
    const def = game.getPieceAt(hexObj);
    const title =
      def && coachModule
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
      if (coachStripEl) {
        coachStripEl.textContent = t("invalidField");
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
};

// ─── Context Menu ────────────────────────────────────────────────────

let contextMenuPiece: Piece | null = null;

renderer.onPieceLongPress = (
  piece: Piece,
  position: { clientX: number; clientY: number },
) => {
  if (game.state === GAME_STATE.GAME_OVER) return;
  if (piece.faction !== game.currentFaction) return;

  contextMenuPiece = piece;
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

function triggerAutoMove(): void {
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

    // Check if current position is in opening book before making move
    // Check if current position is in opening book before making move
    const {
      inBook: inBookDyn,
      pickBookMove: pickBookMoveDyn,
      boardHash: boardHashDyn,
    } = await import("./opening-book.ts");
    const wasInBook = inBookDyn(game);
    const bookMove = wasInBook ? pickBookMoveDyn(game) : null;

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

      // Record book move for learning if it was a book move
      if (wasInBook && bookMove && bookMove.piece.id === piece.id) {
        const { boardHash: boardHashDyn2 } = await import("./opening-book.ts");
        const hash = boardHashDyn2(game);
        autoBattleBookMoves.push({
          hash,
          faction: game.currentFaction,
          move: {
            pieceId: piece.id,
            targetQ: action.targetQ,
            targetR: action.targetR,
          },
        });
      }

      game.handleCellClick(piece.pos);
      const target = new Hex(action.targetQ, action.targetR);
      const result = game.handleCellClick(target);

      renderer.clearHighlights();
      renderer.clearSelection();

      if (result && result.action === "move") {
        sounds.playMove();
        addToLog(result);
        const movedPiece = result.piece;
        if (movedPiece) renderer.renderPiece(movedPiece);
        if (result.promotion) {
          const promoResult = game.completePromotion("queen");
          if (promoResult && movedPiece) {
            renderer.removePiece(movedPiece.id);
            renderer.renderPiece(movedPiece);
            addToLog(promoResult);
          }
          updateUI();

          triggerAutoMove();
        } else {
          updateUI();

          triggerAutoMove();
        }
      } else if (result && result.action === "combat") {
        addToLog(result);
        // A combat can also trigger a pawn promotion: complete it so the
        // game leaves the promotion state and Auto-Battle can continue.
        if (result.promotion) {
          const promoResult = game.completePromotion("queen");
          if (promoResult) addToLog(promoResult);
          updateUI();
        }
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
  }, 400);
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
      ${result.elimination ? `<div class="combat-elimination">${t("eliminated", { faction: t(`faction-${result.elimination}`) })}</div>` : ""}
      ${result.checkmate ? `<div class="combat-checkmate">${t("checkmated", { faction: t(`faction-${result.checkmate}`) })}</div>` : ""}
      ${result.stalemate ? `<div class="combat-stalemate">${t("stalemated", { faction: t(`faction-${result.stalemate}`) })}</div>` : ""}
      ${result.inCheck && !result.checkmate ? `<div class="combat-check">${t("check")}</div>` : ""}
      ${result.gameOver ? `<div class="combat-winner">${t("combatWinner", { faction: t(`faction-${result.winner_faction!}`) })}</div>` : ""}
      ${autoBattleActive && !result.gameOver ? `<button id="stop-auto-combat" class="combat-stop-btn">${t("autoBattleStop")}</button>` : ""}
    </div>
  `;
  if (combatOverlay) combatOverlay.classList.add("visible");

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
    updateUI();
    if (result.elimination) sounds.playElimination();
    if (result.stalemate) sounds.playStalemate();

    if (result.gameOver) {
      sounds.playWin();
      const statusEl = document.getElementById("status") as HTMLElement;
      if (statusEl) {
        statusEl.textContent = t("winner", {
          faction: t(`faction-${result.winner_faction!}`),
        });
      }
      autoBattleActive = false;
      const autoBattleBtn = document.getElementById(
        "auto-battle-btn",
      ) as HTMLButtonElement;
      if (autoBattleBtn) {
        autoBattleBtn.textContent = autoBattleButtonText();
        autoBattleBtn.classList.remove("active");
      }

      // Learn from this game if there were book moves
      if (autoBattleBookMoves.length > 0) {
        const winnerFaction = result.winner_faction;
        learnFromGame(autoBattleBookMoves, winnerFaction ?? null);
        saveLearnedDataToStorage();
        console.log(
          `Opening book: Learned from auto-battle game (${autoBattleBookMoves.length} book moves, winner: ${winnerFaction || "draw"})`,
        );
        autoBattleBookMoves = [];
      }
    } else if (autoBattleActive) {
      triggerAutoMove();
    }
  }, 2200);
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
  updateUI();
  sounds.playPromotion();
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
  game.init(renderer.cells);
  game.clearUndoStack();
  autoBattleBookMoves = []; // Clear learning tracking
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

function initEventListeners(): void {
  // Fokus-Fallen für alle modalen Overlays: Settings, Puzzle-/Stats-/
  // Feedback-Dialoge (ein Element, viele Öffnungsstellen), Promotion und
  // Tutorial. Der Watcher hängt an der `.visible`-Klasse — egal, welche
  // Stelle öffnet/schließt, Fokus kommt rein und geht beim Schließen zurück.
  if (settingsOverlay) {
    watchDialogOverlay(settingsOverlay, {
      resolveInitialFocus: (c) =>
        c.querySelector<HTMLElement>(".settings-tab.active") ??
        c.querySelector<HTMLElement>(".settings-tab"),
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
  });

  const undoBtn = document.getElementById("undo-btn") as HTMLButtonElement;
  undoBtn?.addEventListener("click", () => {
    const snap = game.undo();
    if (!snap) return;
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
  });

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

  const playAs = document.getElementById("play-as") as HTMLSelectElement | null;
  playAs?.addEventListener("change", () => {
    cancelSoloSearch();
    humanFaction = parseHumanFaction(playAs.value);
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
    if (game.state === "game_over") return;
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

  const loadBtn = document.getElementById("load-btn") as HTMLButtonElement;
  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = ".tspn,text/plain";
  fileInput.style.display = "none";
  document.body.appendChild(fileInput);

  loadBtn?.addEventListener("click", () => {
    fileInput.click();
  });

  fileInput.addEventListener("change", async (e: Event) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;

    try {
      const { loadGameFromFile, reconstructGameFromTSPN } =
        await loadReplayModule();
      const parsed = await loadGameFromFile(file);
      console.log("Loaded game:", parsed.headers);

      const GameCtor = await loadGame();
      const { game: replayGame, controller: replayController } =
        reconstructGameFromTSPN(parsed, GameCtor, renderer.cells);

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

      Object.assign(game, replayGame);
      game.clearUndoStack();

      window.replayController = replayController;

      const boardGroup = document.getElementById("board-group");
      boardGroup?.querySelectorAll(".piece").forEach((el) => el.remove());
      renderer.pieceElements.clear();
      for (const p of game.getAlivePieces()) renderer.renderPiece(p);

      const moveLogEl = document.getElementById("move-log") as HTMLElement;
      moveLogEl.innerHTML = "";
      for (const [i, move] of parsed.moves.entries()) {
        const entry = document.createElement("button");
        entry.type = "button";
        entry.className = `move-entry ${move.faction}`;
        entry.dataset.moveIndex = String(i);
        entry.title = t("moveJumpTitle");
        entry.setAttribute(
          "aria-label",
          t("moveJumpLabelSan", { n: String(i + 1), san: move.san ?? "" }),
        );
        entry.textContent = `${move.faction} ${move.san}`;
        entry.addEventListener("click", () => {
          jumpToMoveImpl?.(i).catch((err) =>
            console.error("jumpToMove failed:", err),
          );
        });
        moveLogEl.appendChild(entry);
      }

      showReplayControls();
      updateReplayUI();
      updateUI();
    } catch (err) {
      console.error("Load failed:", err);
      alert(t("loadFailed", { message: (err as Error).message }));
    }

    fileInput.value = "";
  });

  // Replay controls
  let replayPlayTimer: ReturnType<typeof setInterval> | null = null;

  /**
   * Jump into an in-game replay at the given move index (-1 = start position).
   * Serializes the current game to TSPN, rebuilds it through the replay system
   * and steps to the chosen position — same path as loading a .tspn file.
   */
  async function jumpToMove(moveIndex: number): Promise<void> {
    if (game.moveHistory.length === 0) return;
    try {
      const { serializeGame, parseTSPN, reconstructGameFromTSPN } =
        await loadReplayModule();
      const tspn = serializeGame(game);
      const parsed = parseTSPN(tspn);
      if (parsed.moves.length === 0) return;

      const GameCtor = await loadGame();
      const { game: replayGame, controller: replayController } =
        reconstructGameFromTSPN(parsed, GameCtor, renderer.cells);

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

      const clamped = Math.min(
        Math.max(moveIndex, -1),
        parsed.moves.length - 1,
      );
      Object.assign(game, replayGame);
      game.clearUndoStack();
      window.replayController = replayController;
      replayController.goTo(clamped);
      const state = replayController.getCurrentState();
      if (state) applyGameState(state);
      else updateUI();

      showReplayControls();
      updateReplayUI();
    } catch (err) {
      console.error("Jump to move failed:", err);
    }
  }
  jumpToMoveImpl = jumpToMove;

  function showReplayControls(): void {
    const replayControls = document.getElementById("replay-controls");
    if (replayControls) replayControls.style.display = "flex";
  }

  function clearReplayAnalysis(): void {
    const panel = document.getElementById("replay-analysis");
    const text = document.getElementById("replay-analysis-text");
    if (panel) panel.hidden = true;
    if (text) text.textContent = "–";
  }

  function renderReplayAnalysis(): void {
    const panel = document.getElementById("replay-analysis");
    const text = document.getElementById("replay-analysis-text");
    if (!panel || !text) return;

    text.textContent = t("analyzing");
    panel.hidden = false;

    // Defer so the "Analysiere…" paint can show before a blocking search.
    requestAnimationFrame(async () => {
      try {
        const { analyzePosition, renderAnalysisToHTML } =
          await loadAnalysisModule();
        const depth = Math.min(3, getAIDepth());
        const result = analyzePosition(game, depth);
        text.innerHTML = renderAnalysisToHTML(result);
      } catch (err) {
        console.error("Analysis failed:", err);
        text.textContent = t("analysisFailed");
      }
    });
  }

  function updateReplayUI(): void {
    const controller = window.replayController;
    if (!controller) return;

    const moveInfo = document.getElementById("replay-move-info") as HTMLElement;
    if (moveInfo) {
      const moveNum = controller.getCurrentMoveNumber();
      const total = controller.getTotalMoves();
      moveInfo.textContent = t("replayMove", {
        n: String(moveNum),
        total: String(total),
      });
    }

    const isAtEnd = !controller.canGoForward();
    const isAtStart = !controller.canGoBack();

    const replayFirst = document.getElementById(
      "replay-first",
    ) as HTMLButtonElement;
    const replayPrev = document.getElementById(
      "replay-prev",
    ) as HTMLButtonElement;
    const replayNext = document.getElementById(
      "replay-next",
    ) as HTMLButtonElement;
    const replayLast = document.getElementById(
      "replay-last",
    ) as HTMLButtonElement;
    const replayPlay = document.getElementById(
      "replay-play",
    ) as HTMLButtonElement;
    const replayPause = document.getElementById(
      "replay-pause",
    ) as HTMLButtonElement;

    if (replayFirst) replayFirst.disabled = isAtStart;
    if (replayPrev) replayPrev.disabled = isAtStart;
    if (replayNext) replayNext.disabled = isAtEnd;
    if (replayLast) replayLast.disabled = isAtEnd;
    if (replayPlay)
      replayPlay.style.display = isAtEnd ? "none" : "inline-block";
    if (replayPause) replayPause.style.display = "none";

    const moveEntries = document.querySelectorAll(".move-entry");
    moveEntries.forEach((entry, index) => {
      entry.classList.toggle(
        "current-move",
        index === controller.getCurrentMoveNumber() - 1,
      );
    });

    // Clear stale analysis when the position changes (user re-runs manually).
    clearReplayAnalysis();
  }

  function replayPlay(): void {
    stopReplayPlay();
    const controller = window.replayController;
    if (!controller || !controller.canGoForward()) return;

    const replayPlay = document.getElementById(
      "replay-play",
    ) as HTMLButtonElement;
    const replayPause = document.getElementById(
      "replay-pause",
    ) as HTMLButtonElement;
    if (replayPlay) replayPlay.style.display = "none";
    if (replayPause) replayPause.style.display = "inline-block";

    const speed = parseFloat(
      (document.getElementById("replay-speed") as HTMLInputElement)?.value ||
        "1",
    );
    const delay = 1000 / speed;

    replayPlayTimer = setInterval(() => {
      const c = window.replayController;
      if (!c || !c.canGoForward()) {
        stopReplayPlay();
        return;
      }
      c.next();
      const state = c.getCurrentState();
      if (state) applyGameState(state);
      updateReplayUI();
    }, delay);
  }

  function stopReplayPlay(): void {
    if (replayPlayTimer) {
      clearInterval(replayPlayTimer);
      replayPlayTimer = null;
    }
    const replayPlay = document.getElementById(
      "replay-play",
    ) as HTMLButtonElement;
    const replayPause = document.getElementById(
      "replay-pause",
    ) as HTMLButtonElement;
    if (replayPlay) replayPlay.style.display = "inline-block";
    if (replayPause) replayPause.style.display = "none";
  }

  function applyGameState(state: ReplayStateSnapshot): void {
    const boardGroup = document.getElementById("board-group");
    if (boardGroup) {
      boardGroup.querySelectorAll(".piece").forEach((el) => el.remove());
    }
    renderer.pieceElements.clear();

    for (const p of state.pieces) {
      if (p.alive) {
        const piece = game.pieces.find((pc: Piece) => pc.id === p.id);
        if (piece) {
          // state.pieces carries plain {q,r} snapshots — restore a real Hex
          // so piece.pos.add()/key keep working after Object.assign.
          const pos = p.pos instanceof Hex ? p.pos : new Hex(p.pos.q, p.pos.r);
          Object.assign(piece, p, { pos });
          renderer.renderPiece(piece);
        }
      }
    }

    game.currentFaction = state.currentFaction as Faction;
    game.currentFactionIdx = state.currentFactionIdx;
    game.state = state.state as GameState;
    game.eliminatedFactions = new Set(state.eliminatedFactions as Faction[]);
    game.capturedPieces = {
      fire: (state.capturedPieces.fire || [])
        .map((id: string) => game.pieces.find((p: Piece) => p.id === id))
        .filter(Boolean),
      water: (state.capturedPieces.water || [])
        .map((id: string) => game.pieces.find((p: Piece) => p.id === id))
        .filter(Boolean),
      nature: (state.capturedPieces.nature || [])
        .map((id: string) => game.pieces.find((p: Piece) => p.id === id))
        .filter(Boolean),
    } as Record<Faction, Piece[]>;

    for (const fac of [FACTION.FIRE, FACTION.WATER, FACTION.NATURE]) {
      const el = document.getElementById(`panel-${fac}`);
      if (el && state.eliminatedFactions?.includes(fac)) {
        el.classList.add("eliminated");
      } else if (el) {
        el.classList.remove("eliminated");
      }
    }

    updateUI();
  }

  // Replay Controls Event Listeners
  const replayFirst = document.getElementById(
    "replay-first",
  ) as HTMLButtonElement;
  const replayPrev = document.getElementById(
    "replay-prev",
  ) as HTMLButtonElement;
  const replayPlayBtn = document.getElementById(
    "replay-play",
  ) as HTMLButtonElement;
  const replayPauseBtn = document.getElementById(
    "replay-pause",
  ) as HTMLButtonElement;
  const replayNext = document.getElementById(
    "replay-next",
  ) as HTMLButtonElement;
  const replayLast = document.getElementById(
    "replay-last",
  ) as HTMLButtonElement;
  const replaySpeed = document.getElementById(
    "replay-speed",
  ) as HTMLInputElement;

  replayFirst?.addEventListener("click", () => {
    const controller = window.replayController;
    if (!controller) return;
    controller.goToStart();
    applyGameState(controller.getCurrentState());
    updateReplayUI();
  });

  replayPrev?.addEventListener("click", () => {
    const controller = window.replayController;
    if (!controller) return;
    controller.previous();
    applyGameState(controller.getCurrentState());
    updateReplayUI();
  });

  replayPlayBtn?.addEventListener("click", () => {
    replayPlay();
  });

  replayPauseBtn?.addEventListener("click", () => {
    stopReplayPlay();
  });

  replayNext?.addEventListener("click", () => {
    const controller = window.replayController;
    if (!controller) return;
    controller.next();
    applyGameState(controller.getCurrentState());
    updateReplayUI();
  });

  replayLast?.addEventListener("click", () => {
    const controller = window.replayController;
    if (!controller) return;
    controller.goToEnd();
    applyGameState(controller.getCurrentState());
    updateReplayUI();
  });

  const replayExport = document.getElementById(
    "replay-export",
  ) as HTMLButtonElement;
  replayExport?.addEventListener("click", () => {
    const controller = window.replayController;
    if (!controller) return;

    try {
      const tspn = controller.exportTSPN();
      const blob = new Blob([tspn], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const moveNum = controller.getCurrentMoveNumber();
      const total = controller.getTotalMoves();
      a.download = `trischach-pos-${moveNum}-of-${total}-${new Date().toISOString().slice(0, 10)}.tspn`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export failed:", err);
      alert(t("exportFailedAlert", { message: (err as Error).message }));
    }
  });

  const replayExportFull = document.getElementById(
    "replay-export-full",
  ) as HTMLButtonElement;
  replayExportFull?.addEventListener("click", () => {
    const controller = window.replayController;
    if (!controller) return;

    try {
      // Export the full game from initial position to end
      const tspn = controller.exportTSPNFull();
      const blob = new Blob([tspn], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const total = controller.getTotalMoves();
      a.download = `trischach-full-${total}moves-${new Date().toISOString().slice(0, 10)}.tspn`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Full export failed:", err);
      alert(t("exportFailedAlert", { message: (err as Error).message }));
    }
  });

  replaySpeed?.addEventListener("input", () => {
    if (replayPlayTimer) {
      replayPlay();
    }
  });

  const replayAnalyze = document.getElementById(
    "replay-analyze",
  ) as HTMLButtonElement | null;
  replayAnalyze?.addEventListener("click", () => {
    // Die Analyse bewertet die aktuelle Stellung (`game`), nicht den
    // Replay-Controller — kein Controller nötig. Sichtbar ist der Button
    // im Replay nur mit geladener Partie; für die laufende Partie gibt es
    // denselben Aufruf über #analyze-btn in der Spiele-Leiste.
    renderReplayAnalysis();
  });

  const analyzeBtn = document.getElementById(
    "analyze-btn",
  ) as HTMLButtonElement | null;
  analyzeBtn?.addEventListener("click", () => {
    renderReplayAnalysis();
  });

  // ─── Puzzle Mode ────────────────────────────────────────────────────

  let puzzleGame: Game | null = null;
  let puzzleRenderer: BoardRenderer | null = null;
  let puzzleBoardGroup: SVGGElement | null = null;
  let puzzleTimerInterval: ReturnType<typeof setInterval> | null = null;
  let puzzleStartTime: number = 0;

  function puzzleStatsHtml(): string {
    const s = puzzleApi().getPuzzleSessionStats();
    if (s.attempts === 0) return "";
    const rate = Math.round((s.solved / s.attempts) * 100);
    const avg = s.solved > 0 ? Math.round(s.totalSeconds / s.solved) : null;
    const fmt = (sec: number | null) =>
      sec === null
        ? "–"
        : `${Math.floor(sec / 60)}:${(sec % 60).toString().padStart(2, "0")}`;
    return `
        <div class="puzzle-streak" id="puzzle-session-stats">
          <span>${t("statsSolved")} <strong>${s.solved}</strong>/${s.attempts} (${rate}%)</span>
          <span>⏱ Ø: <strong>${fmt(avg)}</strong></span>
          <span>${t("puzzleBestTime")} <strong>${fmt(s.bestTimeSeconds)}</strong></span>
        </div>`;
  }

  /** CSS class for the current day's daily-puzzle difficulty tier. */
  function dailyDifficultyClass(): string {
    return puzzleApi().preferredDifficulty(puzzleApi().todayISO());
  }

  function difficultyLabel(tier: string): string {
    return difficultyName(tier);
  }

  function factionLabel(faction: Faction): string {
    return factionName(faction);
  }

  /** Human-readable label for the current day's daily-puzzle difficulty. */
  function dailyDifficultyLabel(): string {
    return difficultyLabel(
      puzzleApi().preferredDifficulty(puzzleApi().todayISO()),
    );
  }

  async function showPuzzleMenu(): Promise<void> {
    // Puzzle-Statistiken & -Logik kommen aus dem Lazy-Chunk.
    await loadPuzzleModule();
    const streak = puzzleApi().getPuzzleStreak();
    const dailyDone = puzzleApi().isDailySolvedToday();
    puzzleOverlay.innerHTML = `
      <div class="puzzle-box">
        <div class="puzzle-header">
          <h2 class="puzzle-title">♟ Puzzle</h2>
          <button class="puzzle-close-btn" id="puzzle-close-btn" title="${t("close")}" aria-label="${t("close")}">✕</button>
        </div>
        <div class="puzzle-info" id="puzzle-menu-info">
          <div class="puzzle-info-item"><strong>${t("puzzleDaily")}</strong></div>
          <span class="puzzle-difficulty ${dailyDone ? "medium" : dailyDifficultyClass()}" id="puzzle-daily-difficulty">${dailyDone ? t("puzzleSolvedTag") : dailyDifficultyLabel()}</span>
        </div>
        <div class="puzzle-streak">
          <span>${t("puzzleStreak")} <strong>${streak.current}</strong></span>
          <span class="streak-best">${t("statsBest")} <strong>${streak.best}</strong></span>
          <span>${t("puzzleTotal")} <strong>${streak.totalDailySolved}</strong></span>
        </div>
        ${puzzleStatsHtml()}
        <div class="puzzle-actions">
          <button class="puzzle-btn primary" id="puzzle-daily-btn">${dailyDone ? t("puzzleDailyAgainBtn") : t("puzzleDailyBtn")}</button>
          <button class="puzzle-btn secondary" id="puzzle-generate-btn">${t("puzzleGenerate")}</button>
          <button class="puzzle-btn secondary" id="puzzle-rps-btn">${t("puzzleRpsBtn")}</button>
          <button class="puzzle-btn secondary" id="puzzle-continue-btn" style="display: none">${t("puzzleContinue")}</button>
        </div>
      </div>
    `;
    puzzleOverlay.classList.add("visible");

    document
      .getElementById("puzzle-close-btn")
      ?.addEventListener("click", () => {
        puzzleOverlay.classList.remove("visible");
      });

    document
      .getElementById("puzzle-daily-btn")
      ?.addEventListener("click", async () => {
        await loadAndShowDailyPuzzle();
      });

    document
      .getElementById("puzzle-generate-btn")
      ?.addEventListener("click", async () => {
        await generateAndShowPuzzles();
      });

    document.getElementById("puzzle-rps-btn")?.addEventListener("click", () => {
      showRpsTacticPuzzle();
    });

    document
      .getElementById("puzzle-continue-btn")
      ?.addEventListener("click", async () => {
        const state = puzzleApi().getPuzzleState();
        if (state.currentPuzzle) {
          await showPuzzleBoard(state.currentPuzzle, { resume: true });
        }
      });

    // Check for saved progress. After a reload the in-memory state is
    // empty — restore it from storage first so "Fortsetzen" survives a
    // page reload, not just closing the overlay.
    if (!puzzleApi().getPuzzleState().currentPuzzle) {
      puzzleApi().restorePuzzleProgress();
    }
    const state = puzzleApi().getPuzzleState();
    if (state.currentPuzzle) {
      (
        document.getElementById("puzzle-continue-btn") as HTMLButtonElement
      ).style.display = "inline-block";
    }
  }

  async function loadAndShowDailyPuzzle(): Promise<void> {
    showLoading(t("puzzleLoadingDaily"));
    const daily = await puzzleApi().getDailyPuzzle();
    hideLoading();
    if (daily) {
      await showPuzzleBoard(daily);
    } else {
      showError(t("puzzleDailyFailed"));
    }
  }

  async function generateAndShowPuzzles(): Promise<void> {
    showLoading(t("puzzleLoading"));
    const puzzles = await puzzleApi().loadShippedPuzzles();
    hideLoading();
    // Show a random sample of up to 10 from the shipped pool.
    const sample = [...puzzles].sort(() => Math.random() - 0.5).slice(0, 10);
    if (sample.length > 0) {
      showPuzzleSelection(sample);
    } else {
      showError(t("puzzleNoneFound"));
    }
  }

  function showPuzzleSelection(puzzles: Puzzle[]): void {
    puzzleOverlay.innerHTML = `
      <div class="puzzle-box">
        <div class="puzzle-header">
          <h2 class="puzzle-title">${t("puzzleChoose")}</h2>
          <button class="puzzle-close-btn" id="puzzle-back-btn" title="${t("back")}" aria-label="${t("back")}">✕</button>
        </div>
        <div class="puzzle-solution-list" style="max-height: 400px;">
          ${puzzles
            .map(
              (p, i) => `
            <div class="puzzle-move" data-index="${i}">
              <span class="puzzle-move-number">${i + 1}.</span>
              <span class="puzzle-move-san">${t("puzzleMateIn", { n: String(p.mateIn) })} (${escapeHtml(difficultyLabel(p.difficulty))})</span>
              <span class="puzzle-move-status pending">${escapeHtml(factionLabel(p.faction))}</span>
            </div>
          `,
            )
            .join("")}
        </div>
      </div>
    `;

    document
      .getElementById("puzzle-back-btn")
      ?.addEventListener("click", () => {
        showPuzzleMenu();
      });

    puzzleOverlay.querySelectorAll(".puzzle-move[data-index]").forEach((el) => {
      el.addEventListener("click", async () => {
        const index = parseInt(el.getAttribute("data-index")!);
        const puzzle = puzzles[index];
        if (puzzle) await showPuzzleBoard(puzzle!);
      });
    });
  }

  async function showRpsTacticPuzzle(): Promise<void> {
    const { generateRpsPuzzles, deserializeRpsPosition, evaluateRpsMove } =
      rpsPuzzleApi();
    const puzzles = generateRpsPuzzles(1);
    const puzzle = puzzles[0];
    if (!puzzle) {
      showError(t("puzzleNoRps"));
      return;
    }
    const game = deserializeRpsPosition(puzzle.fen);
    if (!game) {
      showError(t("puzzleInvalidPosition"));
      return;
    }

    puzzleOverlay.innerHTML = `
      <div class="puzzle-box">
        <div class="puzzle-header">
          <h2 class="puzzle-title">${t("puzzleRpsTitle")}</h2>
          <button class="puzzle-close-btn" id="rps-close-btn" title="${t("cancel")}" aria-label="${t("cancel")}">✕</button>
        </div>
        <div class="puzzle-info">
          <span class="puzzle-difficulty ${escapeHtml(puzzle.difficulty)}">${escapeHtml(difficultyLabel(puzzle.difficulty))}</span>
          <span class="puzzle-info-item">${t("puzzleToMove")} <strong>${t(`faction-${puzzle.sideToMove}`)}</strong></span>
        </div>
        <div id="rps-board-wrapper" class="puzzle-board-container"></div>
        <div class="puzzle-info" id="rps-feedback">${t("puzzleRpsPrompt")}</div>
        <div class="puzzle-actions">
          <button class="puzzle-btn secondary" id="rps-new-btn">${t("puzzleRpsNew")}</button>
          <button class="puzzle-btn secondary" id="rps-menu-btn">${t("menu")}</button>
        </div>
      </div>
    `;
    puzzleOverlay.classList.add("visible");

    const boardWrapper = document.getElementById("rps-board-wrapper")!;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.id = "rps-board-svg";
    boardWrapper.appendChild(svg);

    const rpsRenderer = new BoardRenderer(svg);
    rpsRenderer.render();
    for (const p of game.getAlivePieces()) rpsRenderer.renderPiece(p);

    let selectedPieceKey: string | null = null;

    rpsRenderer.onCellClick = (hex: { q: number; r: number }) => {
      const cell = rpsRenderer.cells.get(`${hex.q},${hex.r}`);
      if (!cell) return;
      const piece = game.getPieceAt(cell.hex);
      if (piece && piece.faction === puzzle.sideToMove) {
        selectedPieceKey = piece.pos.key;
        rpsRenderer.clearSelection();
        rpsRenderer.selectCell(piece.pos);
        rpsRenderer.clearHighlights();
        rpsRenderer.highlightCells(
          game
            .getAlivePieces()
            .filter((t) => t.alive && t.faction !== puzzle.sideToMove)
            .map((t) => t.pos),
          "highlight-attack",
        );
        return;
      }
      if (selectedPieceKey && piece && piece.faction !== puzzle.sideToMove) {
        const result = evaluateRpsMove(puzzle, selectedPieceKey, piece.pos.key);
        const fb = document.getElementById("rps-feedback")!;
        if (result.correct) {
          fb.innerHTML = `✅ <strong>${t("puzzleRpsCorrect")}</strong> ${escapeHtml(result.rationale)}`;
          rpsRenderer.clearHighlights();
        } else {
          fb.innerHTML = `❌ <strong>${t("puzzleRpsWrong")}</strong> ${escapeHtml(result.rationale)}`;
        }
        selectedPieceKey = null;
      }
    };

    document.getElementById("rps-close-btn")?.addEventListener("click", () => {
      puzzleOverlay.classList.remove("visible");
    });
    document.getElementById("rps-new-btn")?.addEventListener("click", () => {
      showRpsTacticPuzzle();
    });
    document.getElementById("rps-menu-btn")?.addEventListener("click", () => {
      showPuzzleMenu();
    });
  }

  async function showPuzzleBoard(
    puzzle: Puzzle,
    options: { resume?: boolean } = {},
  ): Promise<void> {
    // Create a new game from the puzzle position
    const testGame = await createGame();
    const cells = generateBoard();
    testGame.init(cells);

    // Deserialize the puzzle position
    const gameFromFen = await deserializePuzzleFEN(puzzle.fen);
    if (!gameFromFen) {
      showError(t("puzzleInvalidPosition"));
      return;
    }

    // Copy state to testGame
    Object.assign(testGame, gameFromFen);
    testGame.clearUndoStack(); // No undo in puzzle mode

    // Fresh open resets progress; "Fortsetzen" keeps puzzle state and
    // replays the already-played solution moves onto the board so the
    // position matches the saved move index.
    if (!options.resume) {
      puzzleApi().loadPuzzle(puzzle);
    } else {
      const resumeState = puzzleApi().getPuzzleState();
      if (resumeState.currentPuzzle && resumeState.currentMoveIndex > 0) {
        const upto = Math.min(
          resumeState.currentMoveIndex,
          puzzle.solution.length,
        );
        let resumedOk = true;
        for (let i = 0; i < upto; i++) {
          if (!applyPuzzleSolutionMove(testGame, puzzle.solution[i]!)) {
            resumedOk = false;
            break;
          }
        }
        if (!resumedOk) {
          // Saved index does not match this position (stale progress):
          // restart from the initial position instead of a half-applied
          // board whose state disagrees with puzzleState.
          const fresh = await deserializePuzzleFEN(puzzle.fen);
          if (fresh) {
            Object.assign(testGame, fresh);
            testGame.clearUndoStack();
          }
          puzzleApi().loadPuzzle(puzzle);
        }
      }
    }
    puzzleGame = testGame;
    const state = puzzleApi().getPuzzleState();
    puzzleStartTime = state.startTime || Date.now();

    // Create a temporary renderer for the puzzle board
    const puzzleBoardContainer = document.createElement("div");
    puzzleBoardContainer.className = "puzzle-board-container";

    puzzleOverlay.innerHTML = `
      <div class="puzzle-box">
        <div class="puzzle-header">
          <h2 class="puzzle-title">♟ ${t("puzzleMateIn", { n: String(puzzle.mateIn) })}</h2>
          <button class="puzzle-close-btn" id="puzzle-close-btn" title="${t("cancel")}" aria-label="${t("cancel")}">✕</button>
        </div>
        <div class="puzzle-info">
          <span class="puzzle-difficulty ${escapeHtml(puzzle.difficulty)}">${escapeHtml(difficultyLabel(puzzle.difficulty))}</span>
          <span class="puzzle-info-item">${t("puzzleToMove")} <strong>${t(`faction-${puzzle.faction}`)}</strong></span>
        </div>
        <div id="puzzle-board-wrapper" class="puzzle-board-container"></div>
        <div class="puzzle-progress">
          <div class="puzzle-progress-bar" id="puzzle-progress-bar" style="width: 0%"></div>
        </div>
        <div class="puzzle-timer" id="puzzle-timer">00:00</div>
        <div class="puzzle-solution-title">${t("puzzleSolution")}</div>
        <div class="puzzle-solution-list" id="puzzle-solution-list"></div>
        <div class="puzzle-actions">
          <button class="puzzle-btn secondary" id="puzzle-hint-btn">${t("puzzleHint")}</button>
          <button class="puzzle-btn danger" id="puzzle-giveup-btn">${t("puzzleGiveUp")}</button>
          <button class="puzzle-btn primary" id="puzzle-reset-btn" style="display: none">${t("puzzleRestart")}</button>
        </div>
      </div>
    `;
    puzzleOverlay.classList.add("visible");

    // Render the board in the wrapper
    const boardWrapper = document.getElementById("puzzle-board-wrapper")!;
    const puzzleSvg = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "svg",
    );
    puzzleSvg.id = "puzzle-board-svg";
    puzzleSvg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    boardWrapper.appendChild(puzzleSvg);

    puzzleRenderer = new BoardRenderer(puzzleSvg);
    puzzleRenderer.onCellClick = (hex) => {
      activatePuzzleHex(testGame, hex);
    };
    puzzleRenderer.render();
    puzzleBoardGroup = puzzleRenderer.pieceElements.size
      ? puzzleSvg.querySelector("#board-group")
      : null;

    // Render pieces
    for (const p of puzzleGame.getAlivePieces()) {
      puzzleRenderer.renderPiece(p);
    }

    // Render solution list
    renderSolutionList(puzzle);

    // Start timer
    puzzleTimerInterval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - puzzleStartTime) / 1000);
      const mins = Math.floor(elapsed / 60)
        .toString()
        .padStart(2, "0");
      const secs = (elapsed % 60).toString().padStart(2, "0");
      (document.getElementById("puzzle-timer") as HTMLElement).textContent =
        `${mins}:${secs}`;
    }, 1000);

    // Event listeners
    document
      .getElementById("puzzle-close-btn")
      ?.addEventListener("click", () => {
        puzzleApi().abandonPuzzle();
        cleanupPuzzle();
        showPuzzleMenu();
      });

    document
      .getElementById("puzzle-hint-btn")
      ?.addEventListener("click", () => {
        const hint = puzzleApi().requestHint();
        if (hint) {
          showHintToast(t("hintMove", { san: hint.san }));
        }
      });

    document
      .getElementById("puzzle-giveup-btn")
      ?.addEventListener("click", () => {
        showPuzzleResult(false, puzzle);
      });

    document
      .getElementById("puzzle-reset-btn")
      ?.addEventListener("click", async () => {
        puzzleApi().resetPuzzle();
        await showPuzzleBoard(puzzle);
      });
  }

  function renderSolutionList(puzzle: Puzzle): void {
    const listEl = document.getElementById("puzzle-solution-list")!;
    const state = puzzleApi().getPuzzleState();

    listEl.innerHTML = puzzle.solution
      .map((move, i) => {
        let statusClass = "pending";
        let statusText = "⏳";
        if (i < state.currentMoveIndex) {
          statusClass = "correct";
          statusText = "✅";
        } else if (i === state.currentMoveIndex) {
          statusClass = "current";
          statusText = "▶️";
        }
        return `
        <div class="puzzle-move ${statusClass}">
          <span class="puzzle-move-number">${i + 1}.</span>
          <span class="puzzle-move-san">${escapeHtml(move.san)}</span>
          <span class="puzzle-move-status ${statusClass}">${statusText}</span>
        </div>
      `;
      })
      .join("");

    // Update progress bar
    const progress = (state.currentMoveIndex / puzzle.solution.length) * 100;
    (
      document.getElementById("puzzle-progress-bar") as HTMLElement
    ).style.width = `${progress}%`;
  }

  /** Applies one solution move to the puzzle game via the real move path. */
  function applyPuzzleSolutionMove(pg: Game, move: PuzzleMove): boolean {
    const piece = pg.getAlivePieces().find((p) => p.id === move.pieceId);
    if (!piece) return false;
    pg.handleCellClick(piece.pos);
    const result = pg.handleCellClick(new Hex(move.to.q, move.to.r));
    if (!result || !result.piece) return false;
    // PuzzleMove carries no promotion choice (pre-existing data model);
    // queen matches the fallback used by auto-battle/solo moves.
    if (pg.pendingPromotion) {
      pg.completePromotion("queen");
    }
    return true;
  }

  function attemptPuzzleMove(pg: Game, targetHex: Hex): void {
    const state = puzzleApi().getPuzzleState();
    if (!state.currentPuzzle) return;
    const expectedMove = state.currentPuzzle.solution[state.currentMoveIndex];
    if (!expectedMove) return;
    const result = puzzleApi().makePuzzleMove(
      pg,
      expectedMove.pieceId,
      targetHex,
    );

    if (result.correct) {
      // Move was correct — also apply it to the board: makePuzzleMove
      // only advances puzzleState, the pieces never moved without this.
      sounds.playMove();
      applyPuzzleSolutionMove(pg, expectedMove);
      const move = pg.moveHistory[pg.moveHistory.length - 1]!;
      if (move) addToLog(move);
      puzzleGame
        ?.getAlivePieces()
        .forEach((p) => puzzleRenderer?.renderPiece(p));
      renderSolutionList(puzzleApi().getPuzzleState().currentPuzzle!);

      if (result.gameOver) {
        setTimeout(
          () =>
            showPuzzleResult(true, puzzleApi().getPuzzleState().currentPuzzle!),
          500,
        );
      }
    } else {
      // Wrong move
      sounds.playError();
      showPuzzleResult(false, puzzleApi().getPuzzleState().currentPuzzle!);
    }
  }

  /**
   * Single activation path for the puzzle board: mouse pointerdown and
   * keyboard Enter/Space both arrive via BoardRenderer.onCellClick.
   * Pieces render with pointer-events:none, so real clicks land on the
   * cell beneath the glyph and the hex alone decides: the expected
   * piece selects, a piece standing on the target hex is the capture
   * click, an empty hex is a move attempt.
   */
  function activatePuzzleHex(pg: Game, hex: Hex): void {
    if (!pg || puzzleApi().getPuzzleState().isComplete) return;
    const state = puzzleApi().getPuzzleState();
    if (!state.currentPuzzle) return;
    if (state.currentMoveIndex >= state.currentPuzzle.solution.length) return;
    const expectedMove = state.currentPuzzle.solution[state.currentMoveIndex]!;
    const piece = pg.getPieceAt(hex);
    if (piece && piece.id === expectedMove.pieceId) {
      // Correct piece selected, now wait for the target activation
      pg.handleCellClick(piece.pos); // Select the piece
      showSelectionHighlights(piece);
    } else if (
      !piece ||
      (piece.pos.q === expectedMove.to.q && piece.pos.r === expectedMove.to.r)
    ) {
      attemptPuzzleMove(pg, hex);
    }
    pg._rebuildOccupiedMap();
  }

  function showSelectionHighlights(piece: Piece): void {
    if (!puzzleGame || !puzzleRenderer) return;
    puzzleRenderer.clearHighlights();
    puzzleRenderer.clearSelection();
    puzzleRenderer.selectCell(piece.pos);
    const { moves, attacks } = puzzleGame.getLegalMoves(piece);
    puzzleRenderer.highlightCells(moves, "highlight-move");
    if (puzzleGame.rpsEnabled) {
      // We don't have rpsAttacks here, just use attacks
      puzzleRenderer.highlightCells(attacks, "highlight-attack");
    } else {
      puzzleRenderer.highlightCells(attacks, "highlight-attack");
    }
  }

  function showPuzzleResult(success: boolean, puzzle: Puzzle): void {
    if (puzzleTimerInterval) {
      clearInterval(puzzleTimerInterval);
      puzzleTimerInterval = null;
    }

    const state = puzzleApi().getPuzzleState();
    const elapsed = Math.floor((Date.now() - puzzleStartTime) / 1000);
    const mins = Math.floor(elapsed / 60)
      .toString()
      .padStart(2, "0");
    const secs = (elapsed % 60).toString().padStart(2, "0");

    let streakHtml = "";
    if (success && puzzleApi().isTodaysDailyPuzzle(puzzle)) {
      const streak = puzzleApi().recordDailyPuzzleSolved();
      streakHtml = `<span>${t("puzzleStreak")} <strong>${streak.current}</strong> (${t("statsBest")} ${streak.best})</span>`;
    }

    puzzleOverlay.innerHTML = `
      <div class="puzzle-box">
        <div class="puzzle-header">
          <h2 class="puzzle-title">${success ? t("puzzleSolvedTitle") : t("puzzleFailedTitle")}</h2>
          <button class="puzzle-close-btn" id="puzzle-result-close" title="${t("close")}" aria-label="${t("close")}">✕</button>
        </div>
        <div class="puzzle-result ${success ? "success" : "failed"}">
          <div class="puzzle-result-title">${success ? t("puzzleMated") : t("puzzleWrongMove")}</div>
          <div class="puzzle-result-stats">
            <span>${t("puzzleTime")} <strong>${mins}:${secs}</strong></span>
            <span>${t("puzzleMoves")} <strong>${state.currentMoveIndex}/${puzzle.solution.length}</strong></span>
            ${success && state.hintUsed ? `<span style="color: var(--water)">${t("puzzleHintUsed")}</span>` : ""}
            ${!success && state.expectedMove ? `<span>${t("puzzleCorrectWas")} <strong>${escapeHtml(state.expectedMove.san)}</strong></span>` : ""}
            ${streakHtml}
          </div>
        </div>
        <div class="puzzle-actions">
          <button class="puzzle-btn primary" id="puzzle-again-btn">${t("puzzleAgain")}</button>
          <button class="puzzle-btn secondary" id="puzzle-menu-btn">${t("menu")}</button>
        </div>
      </div>
    `;

    document
      .getElementById("puzzle-result-close")
      ?.addEventListener("click", () => {
        cleanupPuzzle();
        showPuzzleMenu();
      });

    document
      .getElementById("puzzle-again-btn")
      ?.addEventListener("click", async () => {
        puzzleApi().resetPuzzle();
        await showPuzzleBoard(puzzle);
      });

    document
      .getElementById("puzzle-menu-btn")
      ?.addEventListener("click", () => {
        cleanupPuzzle();
        showPuzzleMenu();
      });
  }

  function cleanupPuzzle(): void {
    if (puzzleTimerInterval) {
      clearInterval(puzzleTimerInterval);
      puzzleTimerInterval = null;
    }
    puzzleGame = null;
    puzzleRenderer = null;
    puzzleBoardGroup = null;
  }

  async function deserializePuzzleFEN(fen: string): Promise<Game | null> {
    try {
      // Shipped/daily FENs use the rich hash format with explicit piece
      // ids ("Frfire_rook_0:-7,7|...#1"). puzzle.ts parses both that and
      // the simple format; a local parser here reconstructed an EMPTY
      // board for every shipped puzzle (coords parsed as NaN).
      const { reconstructGameFromHash } = await loadPuzzleModule();
      return reconstructGameFromHash(fen);
    } catch {
      return null;
    }
  }

  function showLoading(message: string): void {
    puzzleOverlay.innerHTML = `
      <div class="puzzle-box">
        <div class="puzzle-title">${message}</div>
        <div style="margin-top: 1rem; color: var(--water);">⏳</div>
      </div>
    `;
    puzzleOverlay.classList.add("visible");
  }

  function hideLoading(): void {
    // Will be replaced by next screen
  }

  function showError(message: string): void {
    puzzleOverlay.innerHTML = `
      <div class="puzzle-box">
        <div class="puzzle-header">
          <h2 class="puzzle-title" style="color: var(--fire)">${t("errorTitle")}</h2>
          <button class="puzzle-close-btn" id="puzzle-error-close" aria-label="${t("close")}">✕</button>
        </div>
        <p style="color: var(--text-dim); margin: 1rem 0;">${message}</p>
        <button class="puzzle-btn primary" id="puzzle-error-retry">OK</button>
      </div>
    `;
    document
      .getElementById("puzzle-error-close")
      ?.addEventListener("click", () => showPuzzleMenu());
    document
      .getElementById("puzzle-error-retry")
      ?.addEventListener("click", () => showPuzzleMenu());
  }

  function showHintToast(message: string): void {
    const existing = document.getElementById("puzzle-hint-toast");
    if (existing) existing.remove();

    const toast = document.createElement("div");
    toast.id = "puzzle-hint-toast";
    toast.className = "puzzle-hint-toast";
    toast.textContent = message;
    document.body.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add("visible"));

    setTimeout(() => {
      toast.classList.remove("visible");
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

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
    const abGames = document.getElementById("ab-games") as HTMLInputElement;
    const abGamesValue = document.getElementById(
      "ab-games-value",
    ) as HTMLElement;
    if (abGames) {
      abGames.value = String(settings.abGames ?? 100);
      if (abGamesValue)
        abGamesValue.textContent = String(settings.abGames ?? 100);
    }
    const abDepth = document.getElementById("ab-depth") as HTMLInputElement;
    const abDepthValue = document.getElementById(
      "ab-depth-value",
    ) as HTMLElement;
    if (abDepth) {
      abDepth.value = String(settings.abDepth ?? 4);
      if (abDepthValue)
        abDepthValue.textContent = String(settings.abDepth ?? 4);
    }
    const abMaxMoves = document.getElementById(
      "ab-max-moves",
    ) as HTMLInputElement;
    const abMaxMovesValue = document.getElementById(
      "ab-max-moves-value",
    ) as HTMLElement;
    if (abMaxMoves) {
      abMaxMoves.value = String(settings.abMaxMoves ?? 300);
      if (abMaxMovesValue)
        abMaxMovesValue.textContent = String(settings.abMaxMoves ?? 300);
    }
    // Personality checkboxes
    const personalities = settings.abPersonalities ?? [
      "balanced",
      "aggressive",
      "defensive",
      "tactical",
    ];
    document
      .querySelectorAll(".personality-checkboxes input[type=checkbox]")
      .forEach((cb) => {
        const checkbox = cb as HTMLInputElement;
        checkbox.checked = personalities.includes(checkbox.value);
      });
  });

  settingsCloseBtn?.addEventListener("click", () => {
    settingsOverlay?.classList.remove("visible");
  });

  settingsOverlay?.addEventListener("click", (e: Event) => {
    if (e.target === settingsOverlay) {
      settingsOverlay.classList.remove("visible");
    }
  });

  // Tab switching
  settingsTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const targetTab = tab.getAttribute("data-tab");
      if (!targetTab) return;
      settingsTabs.forEach((t) => t.classList.remove("active"));
      settingsPanels.forEach((p) => p.classList.remove("active"));
      tab.classList.add("active");
      const targetPanel = document.getElementById(`panel-${targetTab}`);
      targetPanel?.classList.add("active");
    });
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

  // Slider value displays
  const abGames = document.getElementById("ab-games") as HTMLInputElement;
  const abGamesValue = document.getElementById("ab-games-value") as HTMLElement;
  abGames?.addEventListener("input", (e: Event) => {
    const val = (e.target as HTMLInputElement).value;
    if (abGamesValue) abGamesValue.textContent = val;
    saveSettings({ ...loadSettings(), abGames: parseInt(val) });
  });

  const abDepth = document.getElementById("ab-depth") as HTMLInputElement;
  const abDepthValue = document.getElementById("ab-depth-value") as HTMLElement;
  abDepth?.addEventListener("input", (e: Event) => {
    const val = (e.target as HTMLInputElement).value;
    if (abDepthValue) abDepthValue.textContent = val;
    saveSettings({ ...loadSettings(), abDepth: parseInt(val) });
  });

  const abMaxMoves = document.getElementById(
    "ab-max-moves",
  ) as HTMLInputElement;
  const abMaxMovesValue = document.getElementById(
    "ab-max-moves-value",
  ) as HTMLElement;
  abMaxMoves?.addEventListener("input", (e: Event) => {
    const val = (e.target as HTMLInputElement).value;
    if (abMaxMovesValue) abMaxMovesValue.textContent = val;
    saveSettings({ ...loadSettings(), abMaxMoves: parseInt(val) });
  });

  // Personality checkboxes
  document
    .querySelectorAll(".personality-checkboxes input[type=checkbox]")
    .forEach((cb) => {
      cb.addEventListener("change", () => {
        const selected = Array.from(
          document.querySelectorAll(
            ".personality-checkboxes input[type=checkbox]:checked",
          ),
        ).map((c) => (c as HTMLInputElement).value);
        saveSettings({ ...loadSettings(), abPersonalities: selected });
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

  // Run Auto-Battle Learning button
  const runAbBtn = document.getElementById(
    "run-auto-battle-learning",
  ) as HTMLButtonElement;
  const resumeAbBtn = document.getElementById(
    "resume-auto-battle-learning",
  ) as HTMLButtonElement;
  const abProgress = document.getElementById("ab-progress") as HTMLElement;
  const abProgressFill = document.getElementById(
    "ab-progress-fill",
  ) as HTMLElement;
  const abProgressText = document.getElementById(
    "ab-progress-text",
  ) as HTMLElement;
  const abResult = document.getElementById("ab-result") as HTMLElement;

  // Auto-Battle Learning Resume State
  const LEARN_STATE_KEY = "trischach-auto-battle-learn-state";
  interface LearnState {
    games: number;
    depth: number;
    maxMoves: number;
    personalities: string[];
    completedGames: number;
    stats: { fire: number; water: number; nature: number; draws: number };
    currentGameIdx: number;
    personalitiesOrder: string[];
    isRunning: boolean;
  }

  function saveLearnState(state: LearnState): void {
    try {
      localStorage.setItem(LEARN_STATE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn("Failed to save learn state:", e);
    }
  }

  function loadLearnState(): LearnState | null {
    try {
      const stored = localStorage.getItem(LEARN_STATE_KEY);
      if (!stored) return null;
      // Validate field by field: a truncated/hand-edited state must not
      // wedge the resume loop (stats null crashes inside playGame's
      // setTimeout chain and the promise never resolves).
      const raw = JSON.parse(stored) as Partial<LearnState>;
      const games = Number(raw.games);
      if (!Number.isFinite(games) || games <= 0) return null;
      const num = (v: unknown, dflt: number): number => {
        const n = Number(v);
        return Number.isFinite(n) && n >= 0 ? n : dflt;
      };
      const strArr = (v: unknown): string[] =>
        Array.isArray(v)
          ? v.filter((x): x is string => typeof x === "string")
          : [];
      const statsRaw = (raw.stats ?? {}) as Partial<LearnState["stats"]>;
      const completed = Math.floor(num(raw.completedGames, 0));
      return {
        games: Math.floor(games),
        depth: num(raw.depth, 4),
        maxMoves: num(raw.maxMoves, 300),
        personalities: strArr(raw.personalities),
        completedGames: Math.min(Math.max(0, completed), Math.floor(games)),
        stats: {
          fire: num(statsRaw.fire, 0),
          water: num(statsRaw.water, 0),
          nature: num(statsRaw.nature, 0),
          draws: num(statsRaw.draws, 0),
        },
        currentGameIdx: num(raw.currentGameIdx, 0),
        personalitiesOrder: strArr(raw.personalitiesOrder),
        isRunning: raw.isRunning === true,
      };
    } catch (e) {
      console.warn("Failed to load learn state:", e);
    }
    return null;
  }

  function clearLearnState(): void {
    try {
      localStorage.removeItem(LEARN_STATE_KEY);
    } catch (e) {
      console.warn("Failed to clear learn state:", e);
    }
  }

  // Check for existing learn state on startup
  const savedState = loadLearnState();
  if (
    savedState &&
    savedState.isRunning &&
    savedState.completedGames < savedState.games
  ) {
    if (resumeAbBtn) resumeAbBtn.style.display = "inline-block";
    if (runAbBtn) runAbBtn.style.display = "none";
  }

  runAbBtn?.addEventListener("click", async () => {
    const settings = loadSettings();
    const games = settings.abGames ?? 100;
    const depth = settings.abDepth ?? 4;
    const maxMoves = settings.abMaxMoves ?? 300;
    const personalities = (settings.abPersonalities ?? [
      "balanced",
      "aggressive",
      "defensive",
      "tactical",
    ]) as string[];

    if (personalities.length === 0) {
      showHintToast(t("learnPickPersonality"));
      return;
    }

    // Clear any existing state at start
    clearLearnState();

    // Create consistent personality order for this run
    const personalitiesOrder = [] as string[];
    for (let i = 0; i < games; i++) {
      const personality = personalities[i % personalities.length]!;
      personalitiesOrder.push(personality);
    }

    // Show progress
    if (runAbBtn) runAbBtn.disabled = true;
    if (abProgress) abProgress.style.display = "block";
    if (abProgressFill) abProgressFill.style.width = "0%";
    if (abProgressText) abProgressText.textContent = t("learnInitializing");
    if (abResult) {
      abResult.style.display = "none";
      abResult.textContent = "";
    }

    // The run reconfigures the shared main-thread engine (its own depth
    // and per-game personalities) — restore the user's configuration in
    // finally below, or solo moves afterwards silently play with
    // learning config (same save/restore pattern as analyzePosition).
    const prevDepth = getAIDepth();
    const prevPersonality = getPersonality();
    try {
      const { calculateBestMove, setAIDepth, setAIPersonality } =
        await import("./ai-core.ts");
      const { Game } = await import("./game.ts");
      const { generateBoard } = await import("./board.ts");
      const { learnFromGame, learningWinnerFaction, getLearnedData } =
        await import("./opening-book.ts");

      setAIDepth(depth);

      const stats = { fire: 0, water: 0, nature: 0, draws: 0 };
      let totalGames = 0;

      // Helper to play one game
      function playGame(gameIdx: number): Promise<void> {
        return new Promise((resolve) => {
          const game = new Game();
          const cells = generateBoard();
          game.init(cells);
          game.rpsEnabled = true;

          const personality = (personalitiesOrder[
            gameIdx % personalitiesOrder.length
          ] ?? "balanced") as
            "balanced" | "aggressive" | "defensive" | "tactical";
          setAIPersonality(personality);

          const gameHistory: Array<{
            hash: string;
            faction: Faction;
            move: { pieceId: string; targetQ: number; targetR: number };
          }> = [];
          let moveCount = 0;

          function makeMove() {
            const finished =
              game.state === "game_over" ||
              game.state === "draw_repetition" ||
              game.state === "draw_50move";

            function finishGame() {
              // Winner from ELIMINATED factions (exactly one alive), not
              // from piece count — the winner usually has many pieces left.
              const winnerFaction =
                game.state === "game_over"
                  ? learningWinnerFaction(game.eliminatedFactions)
                  : null;
              if (winnerFaction) stats[winnerFaction]++;
              else stats.draws++;

              if (gameHistory.length > 0) {
                learnFromGame(gameHistory, winnerFaction);
              }

              totalGames++;
              const pct = Math.round((totalGames / games) * 100);
              if (abProgressFill) abProgressFill.style.width = `${pct}%`;
              if (abProgressText)
                abProgressText.textContent = t("learnProgress", {
                  n: String(totalGames),
                  total: String(games),
                  pct: String(pct),
                });

              // Save state after each game for resume capability
              const state: LearnState = {
                games,
                depth,
                maxMoves,
                personalities,
                completedGames: totalGames,
                stats,
                currentGameIdx: gameIdx,
                personalitiesOrder,
                isRunning: true,
              };
              saveLearnState(state);

              resolve();
            }

            if (finished || moveCount >= maxMoves) {
              finishGame();
              return;
            }

            const action = calculateBestMove(game, game.currentFaction);
            if (!action) {
              finishGame();
              return;
            }

            if (moveCount < 30) {
              const hash = boardHash(game);
              gameHistory.push({
                hash,
                faction: game.currentFaction,
                move: {
                  pieceId: action.piece.id,
                  targetQ: action.target.q,
                  targetR: action.target.r,
                },
              });
            }

            const selResult = game.handleCellClick(action.piece.pos);
            if (selResult?.action === "select") {
              const result = game.handleCellClick(action.target);
              if (result?.promotion && game.pendingPromotion) {
                game.completePromotion("queen");
              }
            }

            moveCount++;
            setTimeout(makeMove, 0);
          }

          makeMove();
        });
      }

      function boardHash(g: IGame): string {
        const pieces = g.pieces
          .filter((p: Piece) => p.alive)
          .map((p: Piece) => `${p.faction[0]}${p.type[0]}${p.pos.q},${p.pos.r}`)
          .sort()
          .join("|");
        return `${pieces}#${g.currentFactionIdx}`;
      }

      // Run games sequentially with small batches for UI responsiveness
      for (let i = 0; i < games; i++) {
        await playGame(i);
      }

      // Save learned data (guarded storage write via opening-book — a
      // quota/blocked failure must not fail the finished run)
      const learnedData = getLearnedData();
      saveLearnedDataToStorage();

      clearLearnState();

      // Also try to update the compiled book (optional, requires reload)
      // For now, just show success
      if (abProgress) abProgress.style.display = "none";
      if (abResult) {
        abResult.style.display = "block";
        abResult.textContent =
          t("learnDone", { games: String(games) }) +
          "\n" +
          t("learnStatsLine", {
            fire: String(stats.fire),
            water: String(stats.water),
            nature: String(stats.nature),
            draws: String(stats.draws),
          }) +
          "\n" +
          t("learnPositions", { n: String(Object.keys(learnedData).length) }) +
          "\n" +
          t("learnSaved");
      }
      showHintToast(t("learnToastDone", { games: String(games) }));
    } catch (err) {
      console.error("Auto-Battle Learning failed:", err);
      if (abProgress) abProgress.style.display = "none";
      if (abResult) {
        abResult.style.display = "block";
        abResult.textContent = t("errorWithMessage", {
          message: err instanceof Error ? err.message : String(err),
        });
      }
      showHintToast(t("learnFailed"));
      clearLearnState();
    } finally {
      setAIDepth(prevDepth);
      setAIPersonality(prevPersonality);
      if (runAbBtn) runAbBtn.disabled = false;
    }
  });

  // Resume Auto-Battle Learning button
  resumeAbBtn?.addEventListener("click", async () => {
    const savedState = loadLearnState();
    if (
      !savedState ||
      !savedState.isRunning ||
      savedState.completedGames >= savedState.games
    ) {
      showHintToast(t("learnNothingToResume"));
      return;
    }

    const settings = loadSettings();
    const games = savedState.games;
    const depth = savedState.depth;
    const maxMoves = savedState.maxMoves;
    const personalities = savedState.personalities;
    const personalitiesOrder = savedState.personalitiesOrder;
    const stats = savedState.stats;
    let totalGames = savedState.completedGames;

    if (personalities.length === 0) {
      showHintToast(t("learnNoPersonalities"));
      return;
    }

    // Show progress
    if (resumeAbBtn) resumeAbBtn.disabled = true;
    if (runAbBtn) runAbBtn.style.display = "none";
    if (resumeAbBtn) resumeAbBtn.style.display = "none";
    if (abProgress) abProgress.style.display = "block";
    if (abProgressFill)
      abProgressFill.style.width = `${Math.round((totalGames / games) * 100)}%`;
    if (abProgressText)
      abProgressText.textContent = t("learnProgress", {
        n: String(totalGames),
        total: String(games),
        pct: String(Math.round((totalGames / games) * 100)),
      });
    if (abResult) {
      abResult.style.display = "none";
      abResult.textContent = "";
    }

    // Restore the user's engine configuration afterwards (see run handler).
    const prevDepth = getAIDepth();
    const prevPersonality = getPersonality();
    try {
      const { calculateBestMove, setAIDepth, setAIPersonality } =
        await import("./ai-core.ts");
      const { Game } = await import("./game.ts");
      const { generateBoard } = await import("./board.ts");
      const { learnFromGame, learningWinnerFaction, getLearnedData } =
        await import("./opening-book.ts");

      setAIDepth(depth);

      // Helper to play one game
      function playGame(gameIdx: number): Promise<void> {
        return new Promise((resolve) => {
          const game = new Game();
          const cells = generateBoard();
          game.init(cells);
          game.rpsEnabled = true;

          const personality = (personalitiesOrder[
            gameIdx % personalitiesOrder.length
          ] ?? "balanced") as
            "balanced" | "aggressive" | "defensive" | "tactical";
          setAIPersonality(personality);

          const gameHistory: Array<{
            hash: string;
            faction: Faction;
            move: { pieceId: string; targetQ: number; targetR: number };
          }> = [];
          let moveCount = 0;

          function makeMove() {
            const finished =
              game.state === "game_over" ||
              game.state === "draw_repetition" ||
              game.state === "draw_50move";

            function finishGame() {
              // Winner from ELIMINATED factions (exactly one alive), not
              // from piece count — the winner usually has many pieces left.
              const winnerFaction =
                game.state === "game_over"
                  ? learningWinnerFaction(game.eliminatedFactions)
                  : null;
              if (winnerFaction) stats[winnerFaction]++;
              else stats.draws++;

              if (gameHistory.length > 0) {
                learnFromGame(gameHistory, winnerFaction);
              }

              totalGames++;
              const pct = Math.round((totalGames / games) * 100);
              if (abProgressFill) abProgressFill.style.width = `${pct}%`;
              if (abProgressText)
                abProgressText.textContent = t("learnProgress", {
                  n: String(totalGames),
                  total: String(games),
                  pct: String(pct),
                });

              // Save state after each game
              const state: LearnState = {
                games,
                depth,
                maxMoves,
                personalities,
                completedGames: totalGames,
                stats,
                currentGameIdx: gameIdx,
                personalitiesOrder,
                isRunning: true,
              };
              saveLearnState(state);

              resolve();
            }

            if (finished || moveCount >= maxMoves) {
              finishGame();
              return;
            }

            const action = calculateBestMove(game, game.currentFaction);
            if (!action) {
              finishGame();
              return;
            }

            if (moveCount < 30) {
              const hash = boardHash(game);
              gameHistory.push({
                hash,
                faction: game.currentFaction,
                move: {
                  pieceId: action.piece.id,
                  targetQ: action.target.q,
                  targetR: action.target.r,
                },
              });
            }

            const selResult = game.handleCellClick(action.piece.pos);
            if (selResult?.action === "select") {
              const result = game.handleCellClick(action.target);
              if (result?.promotion && game.pendingPromotion) {
                game.completePromotion("queen");
              }
            }

            moveCount++;
            setTimeout(makeMove, 0);
          }

          makeMove();
        });
      }

      function boardHash(g: IGame): string {
        const pieces = g.pieces
          .filter((p: Piece) => p.alive)
          .map((p: Piece) => `${p.faction[0]}${p.type[0]}${p.pos.q},${p.pos.r}`)
          .sort()
          .join("|");
        return `${pieces}#${g.currentFactionIdx}`;
      }

      // Run remaining games
      for (let i = totalGames; i < games; i++) {
        await playGame(i);
      }

      // Save learned data (guarded storage write via opening-book — a
      // quota/blocked failure must not fail the finished run)
      const learnedData = getLearnedData();
      saveLearnedDataToStorage();

      clearLearnState();

      if (abProgress) abProgress.style.display = "none";
      if (abResult) {
        abResult.style.display = "block";
        abResult.textContent =
          t("learnResumedDone", { games: String(games) }) +
          "\n" +
          t("learnStatsLine", {
            fire: String(stats.fire),
            water: String(stats.water),
            nature: String(stats.nature),
            draws: String(stats.draws),
          }) +
          "\n" +
          t("learnPositions", { n: String(Object.keys(learnedData).length) }) +
          "\n" +
          t("learnSaved");
      }
      showHintToast(t("learnToastResumed", { games: String(games) }));

      if (resumeAbBtn) resumeAbBtn.style.display = "none";
      if (runAbBtn) runAbBtn.style.display = "inline-block";
    } catch (err) {
      console.error("Auto-Battle Learning resume failed:", err);
      if (abProgress) abProgress.style.display = "none";
      if (abResult) {
        abResult.style.display = "block";
        abResult.textContent = t("errorWithMessage", {
          message: err instanceof Error ? err.message : String(err),
        });
      }
      showHintToast(t("learnResumeFailed"));
    } finally {
      setAIDepth(prevDepth);
      setAIPersonality(prevPersonality);
      if (resumeAbBtn) resumeAbBtn.disabled = false;
    }
  });

  // Opening Book Tab Logic
  const obRefresh = document.getElementById("ob-refresh") as HTMLButtonElement;
  const obExportLearned = document.getElementById(
    "ob-export-learned",
  ) as HTMLButtonElement;
  const obResetLearned = document.getElementById(
    "ob-reset-learned",
  ) as HTMLButtonElement;
  const obPositions = document.getElementById("ob-positions") as HTMLElement;
  const obVariations = document.getElementById("ob-variations") as HTMLElement;
  const obMaxDepth = document.getElementById("ob-max-depth") as HTMLElement;
  const obLearned = document.getElementById("ob-learned") as HTMLElement;
  const obCompiled = document.getElementById("ob-compiled") as HTMLElement;
  const obUpdated = document.getElementById("ob-updated") as HTMLElement;
  // Load opening book stats
  async function loadOpeningBookStats() {
    try {
      // Load compiled book info
      const module = await import("../opening-book.compiled.json");
      const data = module.default;

      if (data && data.metadata && data.book) {
        if (obPositions)
          obPositions.textContent = String(
            data.metadata.stats?.totalPositions ||
              Object.keys(data.book).length,
          );
        if (obVariations)
          obVariations.textContent = String(
            data.metadata.stats?.totalVariations || "\u2013",
          );
        if (obMaxDepth)
          obMaxDepth.textContent = String(
            data.metadata.stats?.maxDepth || "\u2013",
          );
        if (obCompiled)
          obCompiled.textContent = data.metadata.compiled
            ? new Date(data.metadata.compiled).toLocaleString("de-DE")
            : "\u2013";
      }

      // Load learned data from localStorage (guarded: blocked storage
      // must not blank the compiled stats rendered above)
      let learnedStored: string | null = null;
      try {
        learnedStored = localStorage.getItem("trischach-opening-book-learned");
      } catch {
        learnedStored = null;
      }
      if (learnedStored) {
        try {
          const learnedData = JSON.parse(learnedStored);
          if (learnedData && learnedData.positions) {
            if (obLearned)
              obLearned.textContent = String(
                Object.keys(learnedData.positions).length,
              );
            if (obUpdated)
              obUpdated.textContent = learnedData.updated
                ? new Date(learnedData.updated).toLocaleString(uiLocale())
                : "\u2013";
          }
        } catch {
          if (obLearned) obLearned.textContent = "0";
        }
      } else {
        if (obLearned) obLearned.textContent = "0";
        if (obUpdated) obUpdated.textContent = "\u2013";
      }
    } catch (err) {
      console.error("Failed to load opening book stats:", err);
      if (obPositions) obPositions.textContent = t("error");
      if (obVariations) obVariations.textContent = t("error");
      if (obMaxDepth) obMaxDepth.textContent = t("error");
      if (obLearned) obLearned.textContent = t("error");
      if (obCompiled) obCompiled.textContent = t("error");
      if (obUpdated) obUpdated.textContent = t("error");
    }
  }

  // Refresh button
  obRefresh?.addEventListener("click", async () => {
    showHintToast(t("bookLoading"));
    await loadOpeningBookStats();
    showHintToast(t("bookRefreshed"));
  });

  // Export learned data
  obExportLearned?.addEventListener("click", () => {
    let learnedStored: string | null = null;
    try {
      learnedStored = localStorage.getItem("trischach-opening-book-learned");
    } catch {
      learnedStored = null;
    }
    if (!learnedStored) {
      showHintToast(t("bookNoLearned"));
      return;
    }
    try {
      const blob = new Blob([learnedStored], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `trischach-learned-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showHintToast(t("bookExported"));
    } catch (err) {
      console.error("Export failed:", err);
      showHintToast(t("bookExportFailed"));
    }
  });

  // Reset learned data
  obResetLearned?.addEventListener("click", () => {
    if (!confirm(t("bookResetConfirm"))) {
      return;
    }
    try {
      localStorage.removeItem("trischach-opening-book-learned");
    } catch (e) {
      console.warn("Failed to clear learned data:", e);
      showHintToast(t("bookResetBlocked"));
      return;
    }
    if (obLearned) obLearned.textContent = "0";
    if (obUpdated) obUpdated.textContent = "–";
    showHintToast(t("bookResetDone"));
  });

  // Initial load when Opening Book tab is opened
  // We'll use a mutation observer or just load on tab click
  const obTab = document.querySelector(
    '.settings-tab[data-tab="opening-book"]',
  ) as HTMLButtonElement;
  obTab?.addEventListener("click", () => {
    loadOpeningBookStats();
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

  // We can also just load once when initEventListeners runs
  loadOpeningBookStats();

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

// ─── Lazy-Module-Chunks (nicht in main.js) ─────────────────────────────
export async function loadRpsPuzzleModule(): Promise<
  typeof import("./rps-puzzle.ts")
> {
  rpsPuzzleModule ??= await retryImport(() => import("./rps-puzzle.ts"));
  return rpsPuzzleModule;
}

/** Synchroner Zugriff auf das bereits geladene RPS-Puzzle-Modul. */
export function rpsPuzzleApi(): typeof import("./rps-puzzle.ts") {
  if (!rpsPuzzleModule) {
    throw new Error(
      "RPS-Puzzle-Modul noch nicht geladen – zuerst loadRpsPuzzleModule() aufrufen.",
    );
  }
  return rpsPuzzleModule;
}

export async function loadCoachModule(): Promise<typeof import("./coach.ts")> {
  coachModule ??= await retryImport(() => import("./coach.ts"));
  return coachModule;
}

/** Synchroner Zugriff auf das bereits geladene Coach-Modul. */
export function coachApi(): typeof import("./coach.ts") {
  if (!coachModule) {
    throw new Error(
      "Coach-Modul noch nicht geladen – zuerst loadCoachModule() aufrufen.",
    );
  }
  return coachModule;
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

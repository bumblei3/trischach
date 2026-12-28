/**
 * TriSchach Main Entry Point - TypeScript
 * Main application logic, UI handling, AI worker management, replay system
 */

import { BoardRenderer, FACTION_COLORS, FACTION } from "./board.ts";
import type { Faction, IGame } from "./types.ts";
import { watchDialogOverlay } from "./dialog-focus.ts";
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

import {
  GAME_STATE,
  GRACE_MOVES,
  PROMOTION_CHOICES,
} from "./game-constants.ts";
import { givesCheck } from "./game-check.ts";
import { duelThreats } from "./duel-threats.ts";
import { mateThreatAfter } from "./mate-danger.ts";
import type { Game, GameResult } from "./game.ts";
import { createGame } from "./game-loader.ts";
import {
  evaluateBoard,
  setAIDepth,
  getAIDepth,
  setAIPersonality,
} from "./ai.ts";
import { sounds } from "./sounds.ts";
import {
  askToResume,
  clearSavedGame,
  loadSavedGame,
  saveRunningGame,
  unpackGame,
  type SavedGame,
} from "./saved-game.ts";
import { loadNextStarter, saveNextStarter } from "./starting-faction.ts";
import type { ReplayController } from "./replay.ts";
import { loadReplayModule } from "./replay-loader.ts";
import { recordGameResult, type GameMode } from "./game-stats.ts";
import { loadPuzzleModule } from "./puzzle-loader.ts";
import { shouldShowTutorialOnStartup, resetTutorial } from "./tutorial.ts";
import { loadRpsPuzzleModule } from "./rps-puzzle-loader.ts";
import { createPuzzleMode } from "./puzzle-mode.ts";
import { showContextMenu } from "./context-menu.ts";
import { loadDarkModePreference, toggleDarkMode } from "./dark-mode.ts";
import {
  broadcastPersonality,
  calculateBestMoveWorker,
  initAIWorker,
  requestEngineMove,
  searchLastChance,
} from "./engine-client.ts";
import { loadSettings, saveSettings, type GameSettings } from "./settings.ts";
import { createTutorialDialog } from "./tutorial-dialog.ts";
import { initReplayControls } from "./replay-controls.ts";
import { createStatsFeedback } from "./stats-feedback.ts";
import { escapeHtml } from "./escape-html.ts";
import { showHintToast } from "./hint-toast.ts";
import { Hex } from "./hex.ts";
import { parseHumanFaction } from "./solo.ts";
import { ownMoves, sparingChance } from "./easy-start.ts";
import { createSoloGame, MOVE_PAUSE_MS } from "./solo-game.ts";
import { Piece, PIECE_TYPE, getValidMoves } from "./pieces.ts";
import { logFeedbackClick, type FeedbackContext } from "./game-feedback.ts";
import {
  getStoredPlayerName,
  receivePlayerNameFromUrl,
} from "./playerProfile.ts";

/** App version for feedback drafts, read from package.json at build time. */
const APP_VERSION: string = pkg.version;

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

function depthName(depth: number): string {
  return t(`depth${depth}`);
}

function autoBattleButtonText(): string {
  return autoBattleActive ? t("autoBattleStop") : t("autoBattleStart");
}

function updateAutoBattleButton(): void {
  const btn = document.getElementById("auto-battle-btn");
  if (!btn) return;
  btn.textContent = autoBattleButtonText();
  btn.classList.toggle("active", autoBattleActive);
}

function refreshDynamicLanguageTexts(): void {
  updateAutoBattleButton();
  const depthLabel = document.getElementById(
    "depth-label",
  ) as HTMLElement | null;
  if (depthLabel) {
    depthLabel.textContent = `${t("aiDepthPrefix")}: ${depthName(getAIDepth())}`;
  }
  updateUI();
}

// ─── DOM Elements ───────────────────────────────────────────────────

const svg = document.getElementById("board-svg") as unknown as SVGSVGElement;
const statusEl = document.getElementById("status") as HTMLElement;
const coachStripEl = document.getElementById("turn-bar") as HTMLElement | null;

let mateWarningEnabled = true;
let easyStartEnabled = false;
/** The turn bar shows the mate warning until the selection changes. */
let mateDangerShown = false;
let mateDangerRun = 0;
/** Marked pieces of the human to move that the rival of a duel can capture. */
let duelThreatCount = 0;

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
    mode: solo.human
      ? t("feedbackModeSolo", { faction: factionName(solo.human) })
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
const recordFinishedGame = (winner: Faction | null) => {
  recordGameResult({
    winner,
    mode: (isAutoBattleActive() ? "auto" : "manual") as GameMode,
    moves: game.moveHistory.length,
  });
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

// ─── Global State ───────────────────────────────────────────────────

let autoBattleActive = false;
const solo = createSoloGame({
  game,
  renderer,
  isAutoBattleActive,
  requestMove: (faction) => {
    const human = solo.human;
    const spare =
      easyStartEnabled &&
      human &&
      Math.random() < sparingChance(ownMoves(game.moveHistory, human));
    return requestEngineMove(game, faction, spare ? human : null);
  },
  updateUI,
  addToLog,
  autoPromote,
  showCombat,
  announceQuietMove,
  restartGame,
  resumeAutoBattle: triggerAutoMove,
  searchLastChance: (faction, onFound) =>
    searchLastChance(game, faction, onFound),
});

function isAutoBattleActive(): boolean {
  return autoBattleActive;
}
let autoBattleTimer: ReturnType<typeof setTimeout> | null = null;
/** Counts the calls, so that a search from an older one is dropped. */
let autoBattleRun = 0;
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
  updateAutoBattleButton();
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
  easyStartEnabled = settings.easyStart === true;
  updateEasyStartButton();
  const mateToggle = document.getElementById(
    "mate-warning-toggle",
  ) as HTMLInputElement | null;
  if (mateToggle) mateToggle.checked = mateWarningEnabled;

  solo.human = parseHumanFaction(settings.humanFaction);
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
  // Before applySettings, which lets the engine move first.
  offerSavedGame(settings);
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

/** Asks on start whether to go on with the game of the last visit. */
function offerSavedGame(settings: GameSettings): void {
  if (settings.autoBattle || hasShortcutParams()) return;
  const saved = loadSavedGame();
  if (saved) askToResume(saved, () => resumeGame(saved), restartGame);
}

function resumeGame(saved: SavedGame): void {
  leaveReplay();
  game.init(renderer.cells, saved.starter, GRACE_MOVES);
  game.clearUndoStack();
  if (!unpackGame(saved, game, addToLog)) {
    restartGame();
    showHintToast(t("resumeFailed"));
    return;
  }
  for (const p of game.pieces) {
    if (p.alive) renderer.renderPiece(p);
    else renderer.removePiece(p.id);
  }
  updateUI();
}

function updateEasyStartButton(): void {
  document
    .getElementById("easy-start-btn")
    ?.setAttribute("aria-pressed", String(easyStartEnabled));
}

function updatePlayAsButtons(): void {
  document
    .querySelectorAll<HTMLButtonElement>("#play-as [data-play-as]")
    .forEach((btn) => {
      btn.setAttribute(
        "aria-pressed",
        String(btn.dataset.playAs === (solo.human ?? "")),
      );
    });
}

function isPlayedByAI(fac: Faction): boolean {
  return (
    autoBattleActive ||
    (solo.human != null && fac !== solo.human && !solo.gaveUp)
  );
}

function updateDuelThreats(): void {
  const show =
    !solo.isOver() &&
    !window.replayController &&
    !isPlayedByAI(game.currentFaction);
  const cells = show ? duelThreats(game as IGame, game.currentFaction) : [];
  duelThreatCount = cells.length;
  renderer.setBadges("threat", cells);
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
    eliminatedFactions: game.eliminatedFactions,
    legacyDuel: game.legacyDuel,
    graceLeft: game.graceLeft,
    duelThreats: duelThreatCount,
    isAIFaction: isPlayedByAI,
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
          game,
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
  if (solo.isOver() && autoBattleActive) stopAutoPlay();
}

function updateUI(): void {
  const f = game.currentFaction;
  const fc = FACTION_COLORS[f];
  const turnEl = document.getElementById("turn-indicator") as HTMLElement;
  if (turnEl) {
    turnEl.textContent = t(`faction-${f}`);
    turnEl.style.color = fc.primary;
  }

  updateDuelThreats();
  if (solo.isOver()) showResultText();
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
  // The entry may be gone (undo, new game) without a pointerleave.
  renderer.highlightLogMove();

  for (const fac of [FACTION.FIRE, FACTION.WATER, FACTION.NATURE]) {
    const el = document.getElementById(`panel-${fac}`);
    if (!el) continue;
    el.classList.toggle("eliminated", game.eliminatedFactions.has(fac));
    el.classList.toggle("solo-human", solo.human === fac);
  }

  // Not while looking at a loaded game or an earlier position.
  if (!autoBattleActive && !window.replayController) saveRunningGame(game);

  solo.maybeShowResult();
  solo.maybePlayMove();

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
  saveNextStarter(game.startingFaction);
  const moveLogEl = document.getElementById("move-log") as HTMLElement | null;
  if (!moveLogEl) return; // DOM may be gone if called from a deferred timer
  const index = game.moveHistory.length - 1; // the result is already in there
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
  const mark = () => renderer.highlightLogMove(result.from, result.to);
  const unmark = () => renderer.highlightLogMove();
  entry.addEventListener("pointerenter", mark);
  entry.addEventListener("pointerleave", unmark);
  entry.addEventListener("focus", mark);
  entry.addEventListener("blur", unmark);
  moveLogEl.appendChild(entry);
  moveLogEl.scrollTop = moveLogEl.scrollHeight;
}

/** Marks the picked-up piece and its targets, with rps split by outcome. */
function showSelection(result: GameResult, hex: Hex): void {
  renderer.selectCell(hex);
  renderer.highlightCells(result.moves ?? [], "highlight-move");
  if (game.rpsEnabled && result.rpsAttacks) {
    lastRpsAttacks = result.rpsAttacks as RpsBuckets;
    renderer.highlightCells(
      result.rpsAttacks.advantage ?? [],
      "highlight-attack-advantage",
    );
    renderer.highlightCells(
      result.rpsAttacks.disadvantage ?? [],
      "highlight-attack-disadvantage",
    );
    renderer.setBadges("loses", result.rpsAttacks.disadvantage ?? []);
    applyRpsHexTitles(result.piece ?? game.selectedPiece, lastRpsAttacks);
  } else {
    lastRpsAttacks = null;
    applyRpsHexTitles(null, null);
    renderer.highlightCells(result.attacks ?? [], "highlight-attack");
  }
}

// ─── Cell Click Handler ──────────────────────────────────────────────

// Hover preview: while no piece is selected, hovering one of your own pieces
// shows its legal targets subtly (desktop only — pointer devices).
renderer.onCellHover = (hex: { q: number; r: number } | null) => {
  if (hex == null || game.state !== GAME_STATE.SELECT_PIECE) {
    renderer.showMovePreview(undefined, undefined);
    return;
  }
  if (solo.human && game.currentFaction !== solo.human) {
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
  if (refuseInReplay()) return;
  if (solo.moveInFlight) return;
  if (solo.human && game.currentFaction !== solo.human) {
    solo.retryMove();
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
        ? coachApi().rpsCaptureTitleFromPieces(game.selectedPiece, def, game)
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
  // The position has changed; updateUI marks the new one.
  if (result.action === "move" || result.action === "combat") {
    renderer.setBadges("threat", []);
  }

  if (result.action === "select") {
    sounds.playSelect();
    showSelection(result, hexObj);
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
  if (refuseInReplay()) return;
  if (piece.faction !== game.currentFaction) return;

  const { moves, attacks } = game.getLegalMoves(piece);
  showContextMenu(
    piece,
    position,
    moves.length > 0 || attacks.length > 0,
    (action) => void handleContextMenuAction(action, piece),
  );
};

async function saveGame(): Promise<void> {
  const { downloadGame } = await loadReplayModule();
  downloadGame(game, `trischach-${new Date().toISOString().slice(0, 10)}.tspn`);
}

/** Copies the game and says so on the copy button. */
async function copyGame(): Promise<void> {
  const copyBtn = document.getElementById("copy-btn");
  let text = t("copied");
  try {
    const { copyGameToClipboard } = await loadReplayModule();
    await copyGameToClipboard(game);
  } catch (e) {
    console.error("Copy failed:", e);
    text = t("copyFailed");
  }
  if (!copyBtn) return;
  copyBtn.textContent = text;
  setTimeout(() => {
    copyBtn.textContent = STATIC_UI_TEXTS["copy-btn"]![getUiLanguage()];
  }, 1500);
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
        showSelection(selectResult, piece.pos);
        updateUI();
        markMateDanger();
      }
      break;
    }
    case "undo":
      solo.undoLastMove();
      break;
    case "save":
      await saveGame();
      break;
    case "copy":
      await copyGame();
      break;
  }
}

// ─── Auto-Battle ────────────────────────────────────────────────────

/** Pause after an engine move, so that the slide (0.6 s) can be followed. */
/** The combat box appears after the attacker's slide (delay in style.css). */
const COMBAT_REVEAL_MS = 700;

function triggerAutoMove(delay = 400): void {
  if (autoBattleTimer) clearTimeout(autoBattleTimer);
  const run = ++autoBattleRun;
  autoBattleTimer = setTimeout(async () => {
    if (!autoBattleActive || solo.isOver()) return;
    // The player is choosing the piece for a pawn: wait for it.
    if (game.state === "promotion") {
      triggerAutoMove();
      return;
    }

    if (game.state === "select_target" && game.selectedPiece) {
      game.handleCellClick(game.selectedPiece.pos);
    }

    if (game.eliminatedFactions.has(game.currentFaction)) {
      game._nextTurn();
      triggerAutoMove();
      return;
    }

    // Capture the search context BEFORE any await: a restart (or stop)
    // during the search bumps solo.generation / clears autoBattleActive,
    // and the stale result must never be applied to the fresh game.
    // (solo-game.ts already guards this way; auto-battle did not.)
    const gen = solo.generation;
    const factionAtStart = game.currentFaction;

    const action = await calculateBestMoveWorker(game, game.currentFaction, 2);

    // Stale result? (restart/stop during the search, or the turn moved
    // on) — drop it instead of applying it to whatever game is live now.
    if (!autoBattleActive || run !== autoBattleRun) return;
    if (gen !== solo.generation || game.currentFaction !== factionAtStart) {
      // The player moved meanwhile. Go on from there, or it would stop
      // while the button still says that it is running.
      triggerAutoMove();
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
        updateAutoBattleButton();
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
  const gen = solo.generation;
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
      ${autoBattleActive ? "" : `<div class="combat-continue">${t("combatContinue")}</div>`}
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
      updateAutoBattleButton();
      clearTimeout(autoBattleTimer!);
      // Persist the stop like every other stop path (toggle button,
      // restart, play-as change) — otherwise a reload resurrects it.
      saveSettings({ ...loadSettings(), autoBattle: false });
      updateCoachStrip();
      stopBtn.remove();
    };
  }

  // A tap or key closes the box early, but only once it can be seen.
  const shownAt = Date.now();
  const closeEarly = (e: Event) => {
    if (autoBattleActive || Date.now() - shownAt < COMBAT_REVEAL_MS) return;
    if (
      e instanceof KeyboardEvent &&
      !["Enter", " ", "Escape"].includes(e.key)
    ) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    finish();
  };
  const finish = () => {
    clearTimeout(timer);
    combatOverlay.removeEventListener("click", closeEarly);
    document.removeEventListener("keydown", closeEarly, true);
    const boardGroup = document.getElementById("board-group");
    combatOverlay.classList.remove("visible");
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
    // Restarted, taken back or switched to another mode meanwhile? The board
    // above shows the game as it is now, but this result is out of date.
    if (gen !== solo.generation) return;
    if (result.elimination) sounds.playElimination();
    if (result.stalemate) sounds.playStalemate();

    if (result.gameOver) {
      sounds.playWin();
      autoBattleActive = false;
      updateAutoBattleButton();
    } else if (autoBattleActive) {
      triggerAutoMove();
    }
  };
  const timer = setTimeout(finish, COMBAT_REVEAL_MS + 2200);
  combatOverlay.addEventListener("click", closeEarly);
  document.addEventListener("keydown", closeEarly, true);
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
    // The fade-in ends with this event, too: keep the keys while it is open.
    if (promotionOverlay.classList.contains("visible")) return;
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

/** The position of a replay is only shown; a move would mix it up. */
function refuseInReplay(): boolean {
  if (!window.replayController) return false;
  showHintToast(t("replayNoMoves"));
  return true;
}

/** Ends the replay, before another game is set up. */
function leaveReplay(): void {
  const moveLogEl = document.getElementById("move-log");
  if (moveLogEl) moveLogEl.innerHTML = "";
  renderer.clearHighlights();
  renderer.clearSelection();
  // A loaded file brings its own setting.
  game.rpsEnabled = loadSettings().rpsEnabled;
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
}

// ─── PWA-Shortcuts ──────────────────────────────────────────────────

/**
 * Das Manifest verspricht zwei Shortcuts: einen für eine neue Partie
 * (`?new=true`) und einen für den Automatik-Modus (`?autobattle=true`).
 * Ohne diese Zeilen landete der Besucher in der App, ohne dass sich etwas
 * tat — die Shortcuts hätten gelogen.
 */
function restartGame(): void {
  clearSavedGame();
  solo.cancelSearch();
  solo.hideResult();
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
  leaveReplay();
  for (const p of game.getAlivePieces()) renderer.renderPiece(p);
  for (const fac of [FACTION.FIRE, FACTION.WATER, FACTION.NATURE]) {
    const el = document.getElementById(`panel-${fac}`);
    if (el) el.classList.remove("eliminated");
  }

  autoBattleActive = false;
  updateAutoBattleButton();
  clearTimeout(autoBattleTimer!);
  saveSettings({ ...loadSettings(), autoBattle: false });
  updateUI();
}

function startAutoBattleFromShortcut(): void {
  if (game.state === "game_over") return;
  solo.cancelSearch();
  autoBattleActive = true;
  updateAutoBattleButton();
  saveSettings({ ...loadSettings(), autoBattle: true });
  triggerAutoMove();
}

function hasShortcutParams(): boolean {
  const params = new URLSearchParams(location.search);
  return params.get("new") === "true" || params.get("autobattle") === "true";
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
  solo.cancelSearch();
  autoBattleActive = false;
  updateAutoBattleButton();
  clearTimeout(autoBattleTimer!);
  saveSettings({ ...loadSettings(), autoBattle: false });
}

function initEventListeners(): void {
  const { showTutorial, hideTutorial, finishTutorial } =
    createTutorialDialog(tutorialOverlay);
  const { showStatsDashboard, showFeedbackForm } = createStatsFeedback({
    puzzleOverlay,
    getContext: currentFeedbackContext,
  });
  const { showPuzzleMenu } = createPuzzleMode({ puzzleOverlay });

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
    if (game.state === "game_over" || refuseInReplay()) return;
    solo.cancelSearch();
    autoBattleActive = !autoBattleActive;
    updateAutoBattleButton();
    if (autoBattleActive) triggerAutoMove();
    else clearTimeout(autoBattleTimer!);
    saveSettings({ ...loadSettings(), autoBattle: autoBattleActive });
    updateCoachStrip();
  });

  const undoBtn = document.getElementById("undo-btn") as HTMLButtonElement;
  undoBtn?.addEventListener("click", solo.undoLastMove);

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

  document.getElementById("easy-start-btn")?.addEventListener("click", () => {
    easyStartEnabled = !easyStartEnabled;
    updateEasyStartButton();
    saveSettings({ ...loadSettings(), easyStart: easyStartEnabled });
  });

  const playAs = document.getElementById("play-as");
  playAs?.addEventListener("click", (event) => {
    const btn = (event.target as Element).closest<HTMLButtonElement>(
      "[data-play-as]",
    );
    if (!btn) return;
    solo.cancelSearch();
    solo.human = parseHumanFaction(btn.dataset.playAs);
    updatePlayAsButtons();
    if (solo.human) {
      currentBoardRotation = HOME_ROTATION[solo.human];
      renderer.setRotation(currentBoardRotation);
    }
    if (solo.human && autoBattleActive) {
      autoBattleActive = false;
      clearTimeout(autoBattleTimer!);
      updateAutoBattleButton();
    }
    saveSettings({
      ...loadSettings(),
      humanFaction: solo.human,
      autoBattle: autoBattleActive,
      boardRotation: currentBoardRotation,
      homeTurned: true,
    });
    updateUI();
  });

  // Overlay close buttons hide themselves and do not call updateUI. A click
  // that bubbles here resumes an engine turn once the overlay is gone.
  document.addEventListener("click", () => {
    solo.maybePlayMove();
  });

  const saveBtn = document.getElementById("save-btn") as HTMLButtonElement;
  saveBtn?.addEventListener("click", () => void saveGame());

  document
    .getElementById("copy-btn")
    ?.addEventListener("click", () => void copyGame());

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
    resumeGame,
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

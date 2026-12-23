/**
 * Replay: Partie laden, in den Zügen blättern, abspielen, exportieren und
 * die aktuelle Stellung analysieren.
 */

import { getAIDepth } from "./ai.ts";
import { loadAnalysisModule } from "./analysis-loader.ts";
import { FACTION, type BoardRenderer } from "./board.ts";
import { loadGame } from "./game-loader.ts";
import type { Game } from "./game.ts";
import { Hex } from "./hex.ts";
import { t } from "./i18n.ts";
import type { Piece } from "./pieces.ts";
import { loadReplayModule } from "./replay-loader.ts";
import { packGame, packMoves, type SavedGame } from "./saved-game.ts";
import type { ReplayStateSnapshot } from "./replay.ts";
import type { Faction, GameState } from "./types.ts";

interface ReplayControlsDeps {
  game: Game;
  renderer: BoardRenderer;
  updateUI: () => void;
  /** Beendet Solo-Suche und Auto-Battle, bevor eine Partie geladen wird. */
  stopAutoPlay: () => void;
  /** Leaves the replay and puts this game back on the board. */
  resumeGame: (saved: SavedGame) => void;
}

export function initReplayControls({
  game,
  renderer,
  updateUI,
  stopAutoPlay,
  resumeGame,
}: ReplayControlsDeps): { jumpToMove: (moveIndex: number) => Promise<void> } {
  /** The game that was on the board before the replay, to go back to. */
  let ownGame: SavedGame | null = null;
  const backBtn = document.getElementById("replay-back");
  const playBtn = document.getElementById("replay-continue");

  function keepOwnGame(): void {
    // From one replay to the next, the board no longer shows the own game.
    if (!window.replayController) {
      ownGame = game.moveHistory.length > 0 ? packGame(game) : null;
    }
    if (backBtn) backBtn.hidden = !ownGame;
  }

  /** Puts the replayed game on the board; the listeners of the UI stay. */
  function takeOver(replayGame: object): void {
    const { onUpdate, onElimination, onGameOver, onPromotion, onDraw } = game;
    Object.assign(game, replayGame, {
      onUpdate,
      onElimination,
      onGameOver,
      onPromotion,
      onDraw,
    });
    // Marks of a piece that was selected before.
    renderer.clearHighlights();
    renderer.clearSelection();
    renderer.setBadges("threat", []);
  }

  /** The moves up to the position shown; null if the file has older rules. */
  function movesSoFar(): SavedGame | null {
    const controller = window.replayController;
    if (!controller) return null;
    return packMoves(
      game,
      controller.moveHistory.slice(0, controller.getCurrentMoveNumber()),
    );
  }

  playBtn?.addEventListener("click", () => {
    const saved = movesSoFar();
    if (!saved) return;
    stopReplayPlay();
    clearReplayAnalysis();
    resumeGame(saved);
  });

  backBtn?.addEventListener("click", () => {
    if (!ownGame) return;
    stopReplayPlay();
    clearReplayAnalysis();
    resumeGame(ownGame);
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

      keepOwnGame();
      stopAutoPlay();

      takeOver(replayGame);
      game.clearUndoStack();

      window.replayController = replayController;
      // The board shows the end of the game, so the counter must, too.
      replayController.goToEnd();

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
          jumpToMove(i).catch((err) =>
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

      keepOwnGame();
      stopAutoPlay();

      const clamped = Math.min(
        Math.max(moveIndex, -1),
        parsed.moves.length - 1,
      );
      takeOver(replayGame);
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
        // Closed while loading (new game, other move): drop the result.
        if (panel.hidden) return;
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

    if (playBtn) playBtn.hidden = !movesSoFar();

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
      const piece = game.pieces.find((pc: Piece) => pc.id === p.id);
      if (!piece) continue;
      // state.pieces carries plain {q,r} snapshots — restore a real Hex
      // so piece.pos.add()/key keep working after Object.assign.
      const pos = p.pos instanceof Hex ? p.pos : new Hex(p.pos.q, p.pos.r);
      // Captured pieces, too: `game` comes from the end of the game or from
      // the position shown before, and the analysis counts what is alive.
      Object.assign(piece, p, { pos });
      if (piece.alive) renderer.renderPiece(piece);
    }
    game._rebuildOccupiedMap();

    game.currentFaction = state.currentFaction as Faction;
    game.currentFactionIdx = state.currentFactionIdx;
    game.state = state.state as GameState;
    game.graceLeft = state.graceLeft ?? 0;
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

  return { jumpToMove };
}

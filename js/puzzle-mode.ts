/**
 * Puzzle-Modus: Menü, Matt-Puzzles, RPS-Taktik und Ergebnisanzeige.
 *
 * Reine Oberfläche; Puzzle-Logik und Statistik liegen in puzzle.ts und
 * rps-puzzle.ts und werden erst bei Bedarf geladen.
 */

import { BoardRenderer, generateBoard } from "./board.ts";
import { escapeHtml } from "./escape-html.ts";
import { createGame } from "./game-loader.ts";
import type { Game } from "./game.ts";
import { Hex } from "./hex.ts";
import { showHintToast } from "./hint-toast.ts";
import { difficultyName, factionName, t } from "./i18n.ts";
import type { Piece } from "./pieces.ts";
import { loadPuzzleModule, puzzleApi } from "./puzzle-loader.ts";
import type { Puzzle, PuzzleMove } from "./puzzle.ts";
import { rpsPuzzleApi } from "./rps-puzzle-loader.ts";
import { sounds } from "./sounds.ts";
import type { Faction } from "./types.ts";

interface PuzzleModeDeps {
  puzzleOverlay: HTMLElement;
  /** Schreibt einen Zug ins Zugprotokoll der Hauptansicht. */
  addToLog: (move: Game["moveHistory"][number]) => void;
}

export function createPuzzleMode({ puzzleOverlay, addToLog }: PuzzleModeDeps): {
  showPuzzleMenu: () => Promise<void>;
} {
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

  return { showPuzzleMenu };
}

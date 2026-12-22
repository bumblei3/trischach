/**
 * Auto-Battle-Lernen: spielt KI-Partien am Stück und gewichtet damit das
 * Eröffnungsbuch. Der Stand wird nach jeder Partie gesichert, damit ein
 * unterbrochener Lauf fortgesetzt werden kann.
 */

import {
  getAIDepth,
  getPersonality,
  setAIDepth,
  setAIPersonality,
} from "./ai.ts";
import { showHintToast } from "./hint-toast.ts";
import { t } from "./i18n.ts";
import { saveLearnedDataToStorage } from "./opening-book.ts";
import type { Faction } from "./types.ts";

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

interface LearnSettings {
  abGames?: number;
  abDepth?: number;
  abMaxMoves?: number;
  abPersonalities?: string[];
}

/** Ein Lauf: frisch gestartet oder aus dem gesicherten Stand fortgesetzt. */
type LearnRun = Omit<LearnState, "currentGameIdx" | "isRunning"> & {
  resumed: boolean;
};

export function initAutoBattleLearning(
  loadSettings: () => LearnSettings,
): void {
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

  function showProgress(done: number, total: number): void {
    const pct = Math.round((done / total) * 100);
    if (abProgressFill) abProgressFill.style.width = `${pct}%`;
    if (abProgressText)
      abProgressText.textContent = t("learnProgress", {
        n: String(done),
        total: String(total),
        pct: String(pct),
      });
  }

  function showResult(text: string): void {
    if (abProgress) abProgress.style.display = "none";
    if (abResult) {
      abResult.style.display = "block";
      abResult.textContent = text;
    }
  }

  async function runLearning(run: LearnRun): Promise<void> {
    const { games, depth, maxMoves, personalities, personalitiesOrder } = run;
    const { stats, resumed } = run;
    let totalGames = run.completedGames;

    if (abProgress) abProgress.style.display = "block";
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
      const {
        boardHash,
        learnFromGame,
        learningWinnerFaction,
        getLearnedData,
      } = await import("./opening-book.ts");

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
              showProgress(totalGames, games);

              // Save after each game so an interrupted run can resume.
              // Learned data first: a resumed run counts the finished
              // games, so what they taught must not be lost.
              saveLearnedDataToStorage();
              saveLearnState({
                games,
                depth,
                maxMoves,
                personalities,
                completedGames: totalGames,
                stats,
                currentGameIdx: gameIdx,
                personalitiesOrder,
                isRunning: true,
              });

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

      // One game after the other; playGame yields between moves.
      for (let i = totalGames; i < games; i++) {
        await playGame(i);
      }

      const learnedData = getLearnedData();

      clearLearnState();

      const count = { games: String(games) };
      showResult(
        [
          resumed ? t("learnResumedDone", count) : t("learnDone", count),
          t("learnStatsLine", {
            fire: String(stats.fire),
            water: String(stats.water),
            nature: String(stats.nature),
            draws: String(stats.draws),
          }),
          t("learnPositions", { n: String(Object.keys(learnedData).length) }),
          t("learnSaved"),
        ].join("\n"),
      );
      showHintToast(
        resumed ? t("learnToastResumed", count) : t("learnToastDone", count),
      );

      if (resumed) {
        if (resumeAbBtn) resumeAbBtn.style.display = "none";
        if (runAbBtn) runAbBtn.style.display = "inline-block";
      }
    } catch (err) {
      console.error(
        resumed
          ? "Auto-Battle Learning resume failed:"
          : "Auto-Battle Learning failed:",
        err,
      );
      showResult(
        t("errorWithMessage", {
          message: err instanceof Error ? err.message : String(err),
        }),
      );
      showHintToast(resumed ? t("learnResumeFailed") : t("learnFailed"));
      // A failed resume keeps its saved state and its button for a retry.
      if (!resumed) clearLearnState();
      else if (resumeAbBtn) resumeAbBtn.style.display = "inline-block";
    } finally {
      setAIDepth(prevDepth);
      setAIPersonality(prevPersonality);
    }
  }

  runAbBtn?.addEventListener("click", async () => {
    const settings = loadSettings();
    const games = settings.abGames ?? 100;
    const personalities = settings.abPersonalities ?? [
      "balanced",
      "aggressive",
      "defensive",
      "tactical",
    ];

    if (personalities.length === 0) {
      showHintToast(t("learnPickPersonality"));
      return;
    }

    // Clear any existing state at start
    clearLearnState();

    runAbBtn.disabled = true;
    if (abProgressFill) abProgressFill.style.width = "0%";
    if (abProgressText) abProgressText.textContent = t("learnInitializing");

    await runLearning({
      games,
      depth: settings.abDepth ?? 4,
      maxMoves: settings.abMaxMoves ?? 300,
      personalities,
      // Create consistent personality order for this run
      personalitiesOrder: Array.from(
        { length: games },
        (_, i) => personalities[i % personalities.length]!,
      ),
      stats: { fire: 0, water: 0, nature: 0, draws: 0 },
      completedGames: 0,
      resumed: false,
    });
    runAbBtn.disabled = false;
  });

  resumeAbBtn?.addEventListener("click", async () => {
    const state = loadLearnState();
    if (!state || !state.isRunning || state.completedGames >= state.games) {
      showHintToast(t("learnNothingToResume"));
      return;
    }

    if (state.personalities.length === 0) {
      showHintToast(t("learnNoPersonalities"));
      return;
    }

    resumeAbBtn.disabled = true;
    if (runAbBtn) runAbBtn.style.display = "none";
    resumeAbBtn.style.display = "none";
    showProgress(state.completedGames, state.games);

    await runLearning({ ...state, resumed: true });
    resumeAbBtn.disabled = false;
  });
}

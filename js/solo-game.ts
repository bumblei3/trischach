/**
 * Partie gegen die KI: ihre Züge, Rückgängig und die Meldung am Ende.
 *
 * Alles, was auch ohne KI gebraucht wird, kommt als Funktion aus main.ts.
 */

import { FACTION, type BoardRenderer } from "./board.ts";
import { escapeHtml } from "./escape-html.ts";
import { GAME_STATE } from "./game-constants.ts";
import type { Game, GameResult } from "./game.ts";
import { Hex } from "./hex.ts";
import { t } from "./i18n.ts";
import type { LastChance } from "./last-chance.ts";
import { isSoloAiTurn } from "./solo.ts";
import { sounds } from "./sounds.ts";
import type { Faction } from "./types.ts";

/** Pause between two engine moves, so that they can be followed. */
export const MOVE_PAUSE_MS = 1000;

interface EngineMove {
  pieceId: string;
  targetQ: number;
  targetR: number;
}

interface SoloGameDeps {
  game: Game;
  renderer: BoardRenderer;
  isAutoBattleActive: () => boolean;
  requestMove: (faction: Faction) => Promise<EngineMove | null>;
  updateUI: () => void;
  addToLog: (result: GameResult) => void;
  autoPromote: (result: GameResult) => void;
  showCombat: (result: GameResult) => void;
  announceQuietMove: (result: GameResult) => void;
  restartGame: () => void;
  resumeAutoBattle: () => void;
  /** Looks for the move that could have saved the human; returns a stop. */
  searchLastChance: (
    faction: Faction,
    onFound: (result: LastChance | null) => void,
  ) => () => void;
}

export interface SoloGame {
  /** Faction the human plays. Null keeps the hotseat (all three are human). */
  human: Faction | null;
  /** Changes whenever a running search or animation is out of date. */
  readonly generation: number;
  readonly moveInFlight: boolean;
  /** The engine found no move; it waits for retryMove(). */
  readonly gaveUp: boolean;
  isOver: () => boolean;
  cancelSearch: () => void;
  maybePlayMove: () => void;
  retryMove: () => void;
  maybeShowResult: () => void;
  hideResult: () => void;
  undoLastMove: () => void;
}

export function createSoloGame({
  game,
  renderer,
  isAutoBattleActive,
  requestMove,
  updateUI,
  addToLog,
  autoPromote,
  showCombat,
  announceQuietMove,
  restartGame,
  resumeAutoBattle,
  searchLastChance,
}: SoloGameDeps): SoloGame {
  let humanFaction: Faction | null = null;
  let generation = 0;
  let moveInFlight = false;
  /** When the engine last moved, to space out two of its moves. */
  let lastMoveAt = 0;
  /** Stops a failed search from immediately scheduling itself again. */
  let gaveUp = false;
  /** Result already announced to the human, so that it is shown only once. */
  let resultShown = false;
  let stopSearch = () => {};

  function cancelSearch(): void {
    generation += 1;
    moveInFlight = false;
    gaveUp = false;
  }

  function isOver(): boolean {
    return (
      game.state === GAME_STATE.GAME_OVER ||
      game.state === GAME_STATE.DRAW_REPETITION ||
      game.state === GAME_STATE.DRAW_50MOVE
    );
  }

  function isBlocked(): boolean {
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

  function maybePlayMove(): void {
    if (gaveUp) return;
    if (
      !isSoloAiTurn({
        humanFaction,
        currentFaction: game.currentFaction,
        autoBattle: isAutoBattleActive(),
        gameOver: isOver(),
        blocked: isBlocked(),
        inFlight: moveInFlight,
      })
    ) {
      return;
    }
    void playMove();
  }

  async function playMove(): Promise<void> {
    if (moveInFlight) return;
    const gen = generation;
    moveInFlight = true;
    updateUI();
    try {
      const faction = game.currentFaction;
      const historyBefore = game.moveHistory.length;
      const move = await requestMove(faction);
      // Two engine moves in a row would overlap: let the last slide finish.
      const wait = lastMoveAt + MOVE_PAUSE_MS - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      if (gen !== generation) return;
      if (
        isAutoBattleActive() ||
        game.currentFaction !== faction ||
        isOver() ||
        isBlocked()
      ) {
        return;
      }
      if (!move) {
        gaveUp = true;
        return;
      }
      const piece = game.pieces.find((p) => p.id === move.pieceId);
      if (!piece) {
        gaveUp = true;
        return;
      }
      game.handleCellClick(piece.pos);
      const target = new Hex(move.targetQ, move.targetR);
      const result = game.handleCellClick(target);
      renderer.clearHighlights();
      renderer.clearSelection();
      if (
        !result ||
        !result.piece ||
        game.moveHistory.length === historyBefore
      ) {
        gaveUp = true;
        return;
      }
      gaveUp = false;
      lastMoveAt = Date.now();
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
      if (gen === generation) {
        moveInFlight = false;
        updateUI();
      }
    }
  }

  function hideResult(): void {
    stopSearch();
    const overlay = document.getElementById("solo-result-overlay");
    overlay?.classList.remove("visible");
    overlay?.setAttribute("aria-hidden", "true");
  }

  /** Tells the human that they are out or that the game is over. */
  function maybeShowResult(): void {
    const overlay = document.getElementById("solo-result-overlay");
    if (!overlay) return;
    const out =
      humanFaction != null && game.eliminatedFactions.has(humanFaction);
    const over = isOver();
    if (!out && !over) {
      resultShown = false;
      return;
    }
    if (!humanFaction || resultShown || isAutoBattleActive() || isBlocked())
      return;
    resultShown = true;

    const winner = [FACTION.FIRE, FACTION.WATER, FACTION.NATURE].find(
      (f) => !game.eliminatedFactions.has(f),
    );
    const drawn = over && game.state !== GAME_STATE.GAME_OVER;
    const title = out
      ? "soloOutTitle"
      : drawn
        ? "soloDrawTitle"
        : "soloWonTitle";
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
      ${out ? `<p class="tutorial-body" id="solo-result-lesson" aria-live="polite">${t("soloSearching")}</p>` : ""}
      <div class="tutorial-actions">
        <button type="button" class="tutorial-btn primary" id="solo-result-new">${t("soloNewGame")}</button>
        ${out ? `<button type="button" class="tutorial-btn" id="solo-result-undo">${t("soloTakeBack")}</button>` : ""}
        <button type="button" class="tutorial-btn ghost" id="solo-result-close">${t(over ? "soloShowBoard" : "soloWatch")}</button>
      </div>
    </div>`;
    const on = (id: string, action: () => void) =>
      document.getElementById(id)?.addEventListener("click", () => {
        hideResult();
        action();
      });
    on("solo-result-new", restartGame);
    let chance: LastChance | null = null;
    on("solo-result-undo", () => {
      if (chance) returnTo(chance);
      else undoLastMove();
    });
    on("solo-result-close", updateUI);
    overlay.classList.add("visible");
    overlay.setAttribute("aria-hidden", "false");
    if (!out) return;
    stopSearch = searchLastChance(humanFaction, (found) => {
      chance = found;
      const lesson = document.getElementById("solo-result-lesson");
      const button = document.getElementById("solo-result-undo");
      if (!lesson || !button) return;
      if (!found) {
        lesson.remove();
        return;
      }
      lesson.textContent =
        found.back === 1
          ? t("soloChanceLast")
          : t("soloChanceEarlier", { n: String(found.back) });
      button.textContent = t("soloChanceBack");
    });
  }

  /** Back to the move that decided the game, with a better one marked. */
  function returnTo({ back, move }: LastChance): void {
    takeBack(back);
    const piece = game.pieces.find((p) => p.alive && p.id === move.pieceId);
    if (!piece) return;
    renderer.highlightLogMove(piece.pos, new Hex(move.q, move.r));
    // Not a toast: it would cover the marked piece at the bottom.
    const status = document.getElementById("status");
    if (status) status.textContent = t("soloChanceHint");
  }

  /**
   * Takes back the last move; against the engine everything since the human's
   * last move, because the engine would only repeat its own.
   */
  function undoLastMove(): void {
    takeBack(1);
  }

  /** Takes back the human's last `times` moves and all that followed. */
  function takeBack(times: number): void {
    const own = (f: Faction | undefined) => !humanFaction || f === humanFaction;
    if (!game.moveHistory.some((m) => own(m.piece?.faction))) return;
    // Selecting another piece also leaves a snapshot, so go on until a move is gone.
    for (let i = 0; i < times; i++) {
      const before = game.moveHistory.length;
      do {
        if (!game.undo()) break;
      } while (
        game.moveHistory.length === before ||
        !own(game.currentFaction as Faction)
      );
    }
    document
      .querySelectorAll<HTMLElement>("#move-log .move-entry")
      .forEach((el) => {
        if (Number(el.dataset.moveIndex) >= game.moveHistory.length)
          el.remove();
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
    cancelSearch();
    document.getElementById("combat-overlay")?.classList.remove("visible");
    updateUI();
    if (isAutoBattleActive()) resumeAutoBattle();
  }

  return {
    get human() {
      return humanFaction;
    },
    set human(faction) {
      humanFaction = faction;
    },
    get generation() {
      return generation;
    },
    get moveInFlight() {
      return moveInFlight;
    },
    get gaveUp() {
      return gaveUp;
    },
    isOver,
    cancelSearch,
    maybePlayMove,
    retryMove() {
      gaveUp = false;
      maybePlayMove();
    },
    maybeShowResult,
    hideResult,
    undoLastMove,
  };
}

/**
 * The running game survives a reload: it is stored after every move and
 * offered again on the next start.
 *
 * Only the moves are stored. Playing them again on a fresh board restores
 * everything else too: history, undo, captures and the draw counters.
 */

import { isDuelCapture } from "./duel.ts";
import { escapeHtml } from "./escape-html.ts";
import { GAME_STATE, GRACE_MOVES } from "./game-constants.ts";
import type { Game, GameResult } from "./game.ts";
import { Hex } from "./hex.ts";
import { t } from "./i18n.ts";
import type { Faction, PieceType } from "./types.ts";

export const SAVED_GAME_KEY = "trischach-saved-game";
/** Shorter games are not worth a question at the start. */
const MIN_MOVES = 3;
const FACTIONS: readonly unknown[] = ["fire", "water", "nature"];

/** From q, r and to q, r; then the new piece, and 1 if RPS was off. */
type SavedMove = [number, number, number, number, (PieceType | null)?, 1?];

export interface SavedGame {
  starter: Faction;
  moves: SavedMove[];
  /** Missing if played up to v1.23.0, before the weaker side could capture. */
  duel?: 1;
}

interface PlayedMove {
  action?: string;
  from?: unknown;
  to?: unknown;
  target?: unknown;
  promotion?: boolean;
  promotionType?: string | null;
  rpsOff?: boolean;
}

const isField = (h: unknown): h is { q: number; r: number } =>
  typeof h === "object" && h !== null && "q" in h && "r" in h;

/** Null if the game is not a normal one that can be played again. */
export function packGame(game: Game): SavedGame | null {
  return packMoves(game, game.moveHistory);
}

/** The same for only some of the moves, also when they come from a file. */
export function packMoves(
  game: Game,
  history: readonly PlayedMove[],
): SavedGame | null {
  if (game.graceMoves !== GRACE_MOVES) return null;
  if (game.legacyRules || game.legacyMate || game.cornerPromotion) return null;
  const moves: SavedMove[] = [];
  for (const m of history) {
    const from = m.from;
    const to = m.target ?? m.to;
    if (m.action === "promotion" || (m.promotion && !to)) {
      const last = moves.at(-1);
      if (!last || !m.promotionType) return null;
      last[4] = m.promotionType as PieceType;
      continue;
    }
    if (!isField(from) || !isField(to)) return null;
    const move: SavedMove = [from.q, from.r, to.q, to.r];
    if (m.rpsOff) move.push(null, 1);
    moves.push(move);
  }
  const saved: SavedGame = { starter: game.startingFaction, moves };
  return game.legacyDuel ? saved : { ...saved, duel: 1 };
}

/**
 * Plays the stored moves on `game`, which must be in its start position.
 * False if one of them is not possible, e.g. because the rules have changed.
 */
export function unpackGame(
  saved: SavedGame,
  game: Game,
  onMove: (result: GameResult) => void = () => {},
): boolean {
  const { rpsEnabled, onGameOver, onDraw } = game;
  // The end of a game was already reported when it was played.
  game.onGameOver = null;
  game.onDraw = null;
  try {
    for (const [q, r, toQ, toR, promotion, rpsOff] of saved.moves) {
      game.rpsEnabled = !rpsOff;
      const before = game.moveHistory.length;
      const attacker = game.getPieceAt(new Hex(q, r));
      const target = game.getPieceAt(new Hex(toQ, toR));
      // This attack failed when it was played.
      if (
        !saved.duel &&
        attacker &&
        target &&
        isDuelCapture(game, attacker, target)
      ) {
        return false;
      }
      game.handleCellClick(new Hex(q, r));
      const result = game.handleCellClick(new Hex(toQ, toR));
      if (!result || game.moveHistory.length !== before + 1) return false;
      onMove(result);
      if (!game.pendingPromotion) continue;
      const promoted = promotion && game.completePromotion(promotion);
      if (!promoted) return false;
      onMove(promoted);
    }
    return true;
  } finally {
    Object.assign(game, { rpsEnabled, onGameOver, onDraw });
  }
}

export function loadSavedGame(): SavedGame | null {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_GAME_KEY) ?? "null");
    if (!FACTIONS.includes(raw?.starter) || !Array.isArray(raw.moves)) {
      return null;
    }
    const valid = raw.moves.every(
      (m: unknown) =>
        Array.isArray(m) && m.slice(0, 4).filter(Number.isInteger).length === 4,
    );
    return valid && raw.moves.length >= MIN_MOVES ? raw : null;
  } catch {
    return null;
  }
}

export function clearSavedGame(): void {
  try {
    localStorage.removeItem(SAVED_GAME_KEY);
  } catch {
    /* storage blocked */
  }
}

/** Games that were stored since the page was loaded. */
const stored = new WeakSet<Game>();

/** Call whenever the board has changed. A finished game is forgotten. */
export function saveRunningGame(game: Game): void {
  if (game.moveHistory.length === 0) {
    // Either everything was taken back, or this is a fresh start and there
    // may still be an older game to go on with.
    if (stored.has(game)) clearSavedGame();
    return;
  }
  if (game.state === GAME_STATE.PROMOTION) return;
  if (
    game.state !== GAME_STATE.SELECT_PIECE &&
    game.state !== GAME_STATE.SELECT_TARGET
  ) {
    clearSavedGame();
    return;
  }
  const saved = packGame(game);
  if (!saved) return;
  stored.add(game);
  try {
    localStorage.setItem(SAVED_GAME_KEY, JSON.stringify(saved));
  } catch {
    /* storage full or blocked: the game just is not kept */
  }
}

/**
 * Asks whether to go on. Shares the overlay with the result dialog, so the
 * engine waits meanwhile. Escape goes on, too: that loses nothing.
 */
export function askToResume(
  saved: SavedGame,
  onResume: () => void,
  onNew: () => void,
): void {
  const overlay = document.getElementById("solo-result-overlay");
  if (!overlay) return;
  overlay.innerHTML = `
    <div class="tutorial-box" role="dialog" aria-modal="true" aria-labelledby="resume-title">
      <h2 class="tutorial-title" id="resume-title">${escapeHtml(t("resumeTitle"))}</h2>
      <p class="tutorial-body">${escapeHtml(t("resumeBody", { n: String(saved.moves.length) }))}</p>
      <div class="tutorial-actions">
        <button type="button" class="tutorial-btn primary" id="solo-result-close">${escapeHtml(t("resumeGo"))}</button>
        <button type="button" class="tutorial-btn" id="solo-result-new">${escapeHtml(t("soloNewGame"))}</button>
      </div>
    </div>`;
  const on = (id: string, action: () => void) =>
    document.getElementById(id)?.addEventListener("click", () => {
      overlay.classList.remove("visible");
      overlay.setAttribute("aria-hidden", "true");
      action();
    });
  on("solo-result-close", onResume);
  on("solo-result-new", onNew);
  overlay.classList.add("visible");
  overlay.setAttribute("aria-hidden", "false");
}

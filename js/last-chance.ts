/**
 * Looks back from a lost game: the last own move at which another choice
 * would have kept the human in the game, and that choice.
 *
 * Usually the mate can no longer be stopped on the very last move, so taking
 * back only that one leads nowhere.
 */
import {
  applyPostMoveEliminations,
  calculateBestMove,
  getAllActions,
  greedyBestMove,
  rebuildOccupiedMap,
  simulateMove,
  TURN_ORDER,
} from "./ai-core.ts";
import { Hex } from "./hex.ts";
import { deserializeGame, type SerializedGameState } from "./ai.ts";
import type { Game } from "./game.ts";
import { mateThreatAfter } from "./mate-danger.ts";
import type { AIAction, Faction, IGame } from "./types.ts";

export interface MoveRef {
  pieceId: string;
  q: number;
  r: number;
}

export interface LastChance {
  /** How many own moves to take back; 1 is the last one. */
  back: number;
  /** A move that would have held. */
  move: MoveRef;
}

/** An own turn of the past: the board before the move, and the move. */
export interface PastTurn {
  before: SerializedGameState;
  played: MoveRef;
}

/** The last own turns of `faction` that can still be taken back to. */
export function pastTurns(game: Game, faction: Faction, limit = 8): PastTurn[] {
  const turns: PastTurn[] = [];
  const seen = new Set<number>();
  for (const snap of [...game.undoSnapshots].reverse()) {
    if (turns.length === limit) break;
    const move = game.moveHistory[snap.moveHistoryLength];
    // Selecting a piece leaves a snapshot, too: one per move is enough.
    if (
      seen.has(snap.moveHistoryLength) ||
      TURN_ORDER[snap.currentFactionIdx] !== faction ||
      move?.piece?.faction !== faction ||
      !(move.to instanceof Hex)
    ) {
      continue;
    }
    seen.add(snap.moveHistoryLength);
    turns.push({
      before: {
        pieces: snap.pieces
          .filter((p) => p.alive)
          .map((p) => ({ ...p, symbol: "" })),
        currentFactionIdx: snap.currentFactionIdx,
        currentFaction: faction,
        state: "select_piece",
        eliminatedFactions: [...snap.eliminatedFactions],
        rpsEnabled: game.rpsEnabled,
        legacyDuel: game.legacyDuel,
        capturedPieces: { ...snap.capturedPieces },
        graceLeft: snap.graceLeft ?? 0,
      },
      played: { pieceId: move.piece.id, q: move.to.q, r: move.to.r },
    });
  }
  return turns;
}

/**
 * Rounds a good way out has to hold. Of the simulated players, 50 % were
 * still in after five more moves; with one round it was 35 %.
 */
export const LASTING_ROUNDS = 3;

/** Other moves tried per position, the most promising first. */
const TRIES = 6;

function play(game: IGame, action: Pick<AIAction, "piece" | "target">): void {
  simulateMove(game, action.piece, action.target);
  rebuildOccupiedMap(game);
  applyPostMoveEliminations(game);
}

/** Moves after which no opponent mates at once, the best first. */
function* safeMoves(game: IGame, faction: Faction): Generator<AIAction> {
  let rest = getAllActions(game, faction);
  while (rest.length > 0) {
    const best = greedyBestMove(game, faction, rest);
    if (!best) return;
    rest = rest.filter((a) => a !== best);
    if (!mateThreatAfter(game, best.piece, best.target)) yield best;
  }
}

/**
 * Both opponents answer, `rounds` times; is the human still in and has a safe
 * move? In between the human plays the most promising safe move.
 */
function holds(game: IGame, faction: Faction, rounds: number): boolean {
  for (let round = 1; ; round++) {
    for (let i = 0; i < 2 && game.currentFaction !== faction; i++) {
      const reply = calculateBestMove(game, game.currentFaction as Faction);
      if (!reply) return false;
      play(game, reply);
      if (game.eliminatedFactions.has(faction)) return false;
    }
    if (game.eliminatedFactions.size === 2) return true; // won
    const [next] = safeMoves(game, faction);
    if (!next) return false;
    if (round >= rounds) return true;
    play(game, next);
  }
}

/**
 * @param turns own turns of `faction`, the last one first
 * @param rounds how long the other move has to hold
 */
export function findLastChance(
  turns: PastTurn[],
  faction: Faction,
  budgetMs = 8000,
  rounds = 1,
): LastChance | null {
  const end = Date.now() + budgetMs;
  for (let n = 0; n < turns.length; n++) {
    const before = deserializeGame(turns[n]!.before);
    const was = turns[n]!.played;
    let tries = 0;
    for (const { piece, target } of safeMoves(before, faction)) {
      if (Date.now() > end) return null;
      if (
        piece.id === was.pieceId &&
        target.q === was.q &&
        target.r === was.r
      ) {
        continue;
      }
      if (++tries > TRIES) break;
      const board = deserializeGame(turns[n]!.before);
      const same = board.pieces.find((p) => p.id === piece.id)!;
      play(board, { piece: same, target: new Hex(target.q, target.r) });
      if (holds(board, faction, rounds)) {
        return {
          back: n + 1,
          move: { pieceId: piece.id, q: target.q, r: target.r },
        };
      }
    }
  }
  return null;
}

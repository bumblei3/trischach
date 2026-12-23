/** Legal moves, playing and taking back a move, and repetition checks. */

import { getValidMoves, PIECE_TYPE, isPromotionCell } from "./pieces.ts";
import { getRPSResult, FACTION } from "./board.ts";
import { Hex } from "./hex.ts";
import { isKingdomCheck, breaksGrace } from "./game-check.ts";
import { computeZobristHash, updateZobristHash } from "./ai-transposition.ts";
import { quickSee } from "./ai-values.ts";
import type { IGame, Faction, Piece, AIAction, AISnapshot } from "./types.ts";

// ─── Movement Generation ────────────────────────────────────────

export function getAllActions(game: IGame, faction: Faction): AIAction[] {
  const pieces = game.pieces.filter((p) => p.faction === faction && p.alive);
  const actions: AIAction[] = [];

  for (const piece of pieces) {
    const { moves, attacks } = getLegalMoves(game, piece);
    for (const target of attacks) {
      const defender = game.pieces.find((p) => p.alive && p.pos.equals(target));
      if (!defender) continue;
      const rps = game.rpsEnabled
        ? getRPSResult(faction, defender.faction)
        : "advantage";
      actions.push({ piece, target, type: "attack", rps });
    }
    for (const target of moves) {
      actions.push({ piece, target, type: "move" });
    }
  }

  actions.sort((a, b) => {
    // PRIMARY: Check escape moves (highest priority when in check)
    const aCheckEscape = getCheckEscapeType(game, faction, a);
    const bCheckEscape = getCheckEscapeType(game, faction, b);
    if (aCheckEscape !== bCheckEscape) return bCheckEscape - aCheckEscape;

    // Use quickSee for capture ordering (MVV-LVA + RPS aware)
    const aSee = a.type === "attack" ? quickSee(game, a) : 0;
    const bSee = b.type === "attack" ? quickSee(game, b) : 0;
    if (aSee !== bSee) return bSee - aSee;
    return 0;
  });

  return actions;
}

export function getLegalMoves(
  game: IGame,
  piece: Piece,
): { moves: Hex[]; attacks: Hex[] } {
  const { moves, attacks } = getValidMoves(
    piece,
    game.boardCells! as Map<
      string,
      { hex: Hex; zone: string; faction: Faction | null }
    >,
    game._occupiedMap! as Map<string, Piece>,
  );
  const legalMoves: Hex[] = [];
  const legalAttacks: Hex[] = [];
  for (const target of moves) {
    if (legalMoveCheck(game, piece, target, piece.faction))
      legalMoves.push(target);
  }
  for (const target of attacks) {
    if (legalMoveCheck(game, piece, target, piece.faction))
      legalAttacks.push(target);
  }
  return { moves: legalMoves, attacks: legalAttacks };
}

export function legalMoveCheck(
  game: IGame,
  piece: Piece,
  target: Hex,
  faction: Faction,
): boolean {
  const savedIdx = game.currentFactionIdx;
  const grace = (game.graceLeft ?? 0) > 0;
  const promotes = grace && isPromotionCell(piece, target);
  const undo = simulateMove(game, piece, target);
  game.currentFactionIdx = undo.prevFactionIdx;
  rebuildOccupiedMap(game);
  // Same rules as game-check.ts: the king may not die by attacking, and
  // nobody may give check during the grace period.
  const kingDied = undo.attackerDied && piece.type === PIECE_TYPE.KING;
  const illegal =
    kingDied ||
    isKingdomCheck(game, faction) ||
    (grace && breaksGrace(game, piece, promotes));
  game.currentFactionIdx = savedIdx;
  rebuildOccupiedMap(game);
  undoMove(game, undo);
  return !illegal;
}

// ─── Move ordering: ways out of check ────────────────────────────

/**
 * Normalizes a hex vector to a unit step direction.
 * Returns a Hex representing one of the 6 axial directions.
 */
function normalizeDirection(hex: Hex): Hex | null {
  if (hex.q === 0 && hex.r === 0) return null;

  const steps = [
    new Hex(1, 0), // +q
    new Hex(0, 1), // +r
    new Hex(-1, 1), // -q+r
    new Hex(-1, 0), // -q
    new Hex(0, -1), // -r
    new Hex(1, -1), // +q-r
  ];

  // Check if the vector is aligned with any of the 6 directions
  // by checking if all steps are multiples of the same unit step
  for (const step of steps) {
    // Check if hex is a positive multiple of this step
    const kq = step.q !== 0 ? hex.q / step.q : null;
    const kr = step.r !== 0 ? hex.r / step.r : null;

    // Both non-null and equal (and positive integer)
    if (
      kq !== null &&
      kr !== null &&
      kq === kr &&
      Number.isInteger(kq) &&
      kq > 0
    ) {
      return step;
    }
    // Handle cases where one component is zero
    if (
      kq !== null &&
      kr === null &&
      step.r === 0 &&
      hex.r === 0 &&
      Number.isInteger(kq) &&
      kq > 0
    ) {
      return step;
    }
    if (
      kr !== null &&
      kq === null &&
      step.q === 0 &&
      hex.q === 0 &&
      Number.isInteger(kr) &&
      kr > 0
    ) {
      return step;
    }
  }

  return null;
}

/**
 * Classifies a move's check-escape type for move ordering priority.
 * Returns: 3 = captures checking piece, 2 = king moves, 1 = blocks, 0 = not check escape
 */
export function getCheckEscapeType(
  game: IGame,
  faction: Faction,
  action: AIAction,
): number {
  if (!isKingdomCheck(game, faction)) return 0;

  // Find the checking piece(s) - enemy pieces attacking our king
  const king = game.pieces.find(
    (p) => p.faction === faction && p.type === "king" && p.alive,
  )!;

  const checkers = game.pieces.filter((p) => {
    if (p.faction === faction || !p.alive) return false;
    const { attacks } = getValidMoves(
      p,
      game.boardCells as Map<
        string,
        { hex: Hex; zone: string; faction: Faction | null }
      >,
      game._occupiedMap as Map<string, Piece>,
    );
    return attacks.some((a) => a.equals(king.pos));
  });

  // If capturing a checking piece
  if (action.type === "attack") {
    const defender = game.pieces.find(
      (p) => p.alive && p.pos.equals(action.target),
    );
    if (defender && checkers.some((c) => c.id === defender.id)) {
      return 3; // Capturing the checking piece - highest priority
    }
  }

  // If king moves
  if (action.piece.type === "king") {
    return 2; // King move - high priority
  }

  // Check if blocking a sliding attack (bishop, rook, queen)
  // The block must be on the line between king and checker, closer than checker
  for (const checker of checkers) {
    if (
      checker.type === "bishop" ||
      checker.type === "rook" ||
      checker.type === "queen"
    ) {
      const kingToChecker = checker.pos.subtract(king.pos);
      const kingToTarget = action.target.subtract(king.pos);

      // Check if they're in the same direction (king, target, checker aligned)
      const dir = normalizeDirection(kingToChecker);
      const targetDir = normalizeDirection(kingToTarget);

      if (dir && targetDir && dir.equals(targetDir)) {
        // Target must be between king and checker (closer than checker)
        const checkerDist = king.pos.distance(checker.pos);
        const targetDist = king.pos.distance(action.target);
        if (targetDist < checkerDist && targetDist > 0) {
          return 1; // Blocking move
        }
      }
    }
  }

  return 0;
}

// ─── Game Simulation ───────────────────────────────────────────

export function rebuildOccupiedMap(game: IGame): void {
  game._occupiedMap = new Map();
  for (const p of game.pieces) {
    if (p.alive) game._occupiedMap.set(p.pos.key, p);
  }
}

// ─── Progress / anti-pendulum (search-level) ─────────────────────
//
// Measured failure mode vs random (2026-07-20): once a faction is eliminated
// the engine toggles one piece between two adjacent squares for 30+ plies
// (queen (0,-1)↔(0,-2)) while the opponent strips material. There was no
// repetition / no-progress term in greedy or minimax, so near-symmetric
// positional scores left the engine looping.
//
// Fix: penalise *move reversals* (A→B then B→A with the same piece) at
// search time — NOT a leaf ±1M survival bonus (those all regressed).
// Scale: material is ~getMaterialValue*10 (queen ≈ 90); PST/mobility are
// small. REVERSAL_PENALTY must beat pure positional noise but lose to a
// real capture or promotion.

/** Penalty applied to a pure A→B / B→A toggle (exported for tests). */
export const REVERSAL_PENALTY = 400;
/** Extra penalty per prior visit of the resulting position (threefold path). */
export const SEEN_POSITION_PENALTY = 200;
/**
 * 2v1 RPS-Nachteil (wir haben den Puffer eliminiert, der den gefährlichen
 * Gegner schlägt). evaluateBoard credits ~100k per missing enemy king
 * (`getMaterialValue(king)*10` = 100*100*10). The loss must exceed that
 * or greedy still mates Nature on ply 1 for the "free king".
 */
export const KINGMAKER_RPS_LOSS = 150000;
/** 2v1 RPS-Vorteil: tie-break; material already pays for the right king. */
export const KINGMAKER_RPS_WIN = 5000;
/** Nur wir leben noch. Larger than two enemy kings. */
export const GAME_WIN_SCORE = 500000;

/** Coerce a GameResult from/to field to a cube key, or null. */
export function resultHexKey(
  h: Hex | string | { q: number; r: number; key?: string } | undefined,
): string | null {
  if (h == null) return null;
  if (typeof h === "string") {
    // Move results use "q,r" in notation only; from/to for promotions can be symbols.
    if (/^-?\d+,-?\d+$/.test(h)) return h;
    return null;
  }
  if (typeof h === "object") {
    if ("key" in h && typeof h.key === "string") return h.key;
    if ("q" in h && "r" in h) return `${h.q},${h.r}`;
  }
  return null;
}

/**
 * True if `action` undoes the most recent committed move of the same piece
 * (the pendulum pattern). Only considers move/combat entries in moveHistory.
 */
export function isActionReversal(game: IGame, action: AIAction): boolean {
  const hist = game.moveHistory;
  if (!hist || hist.length === 0) return false;
  for (let i = hist.length - 1; i >= 0; i--) {
    const m = hist[i];
    if (!m || !m.piece) continue;
    if (m.action !== "move" && m.action !== "combat") continue;
    if (m.piece.id !== action.piece.id) continue;
    const lastFrom = resultHexKey(m.from as Hex | string | undefined);
    const lastTo = resultHexKey(m.to as Hex | string | undefined);
    if (!lastFrom || !lastTo) continue;
    // Piece currently sits on lastTo; action.target is lastFrom → pure reverse.
    return action.piece.pos.key === lastTo && action.target.key === lastFrom;
  }
  return false;
}

/**
 * Compact position key (pieces + side to move) matching Game._positionHash
 * so we can consult game._positionHistory during search simulation.
 */
export function searchPositionKey(game: IGame): string {
  const pieces = game.pieces
    .filter((p) => p.alive)
    .map((p) => `${p.faction[0]}${p.type[0]}${p.pos.q},${p.pos.r}`)
    .sort()
    .join("|");
  return `${pieces}#${game.currentFactionIdx}`;
}

/** In-search move stack: detects A→B / B→A toggles inside the minimax tree. */
export const searchMoveStack: Array<{
  pieceId: string;
  from: string;
  to: string;
}> = [];

/** True if this action reverses any move already on the in-search path. */
export function isPathReversal(action: AIAction): boolean {
  const from = action.piece.pos.key;
  const to = action.target.key;
  for (let i = searchMoveStack.length - 1; i >= 0; i--) {
    const m = searchMoveStack[i]!;
    if (m.pieceId === action.piece.id && m.from === to && m.to === from) {
      return true;
    }
  }
  return false;
}

export function clearSearchMoveStack(): void {
  searchMoveStack.length = 0;
}

export function simulateMove(
  game: IGame,
  piece: Piece,
  target: Hex,
): AISnapshot {
  const undo: AISnapshot = {
    piece,
    from: new Hex(piece.pos.q, piece.pos.r),
    pieceHasMoved: piece.hasMoved,
    wasAttack: false,
    defender: undefined,
    defenderWasKilled: false,
    attackerDied: false,
    eliminatedFaction: undefined,
    prevFactionIdx: game.currentFactionIdx,
    prevGraceLeft: game.graceLeft,
    prevZobristHash:
      game._zobristHash !== undefined
        ? game._zobristHash
        : computeZobristHash(game),
  };

  if (game.graceLeft) game.graceLeft--;

  const defender = game._occupiedMap!.get(target.key);

  if (defender) {
    undo.wasAttack = true;
    undo.defender = defender;

    const rps = game.rpsEnabled
      ? getRPSResult(piece.faction, defender.faction)
      : "advantage";

    if (rps === "advantage" || rps === "neutral") {
      defender.alive = false;
      undo.defenderWasKilled = true;
      piece.pos = target;
      piece.hasMoved = true;

      if (defender.type === "king") {
        undo.eliminatedFaction = defender.faction;
        game.eliminatedFactions.add(defender.faction);
        // Record exactly the pieces THIS simulation kills, so undoMove
        // revives only them — not pieces that were already dead before
        // (resurrecting those corrupts board state and the Zobrist hash).
        undo.killedByElimination = [];
        for (const p of game.pieces) {
          if (p.faction === defender.faction && p.alive) {
            p.alive = false;
            undo.killedByElimination.push(p);
          }
        }
      }
    } else {
      piece.alive = false;
      undo.attackerDied = true;
    }
  } else {
    piece.pos = target;
    piece.hasMoved = true;
  }

  // A pawn that dies attacking a stronger piece never gets there.
  const isPromotion = !undo.attackerDied && isPromotionCell(piece, target);
  if (isPromotion) {
    undo.promotion = piece.type;
    undo.promotionSymbol = piece.symbol;
    piece.type = "queen";
    piece.symbol = "Q";
  }

  const oldSideIdx = game.currentFactionIdx;
  const factions: Faction[] = [FACTION.FIRE, FACTION.WATER, FACTION.NATURE];
  let nextIdx = (game.currentFactionIdx + 1) % 3;
  let nextFaction = factions[nextIdx]!;
  while (game.eliminatedFactions.has(nextFaction)) {
    nextIdx = (nextIdx + 1) % 3;
    nextFaction = factions[nextIdx]!;
  }
  game.currentFactionIdx = nextIdx;
  game.currentFaction = nextFaction;

  const prevHash =
    undo.prevZobristHash ?? game._zobristHash ?? computeZobristHash(game);
  const eliminatedFaction = undo.eliminatedFaction ?? null;

  // Incremental Zobrist hash update
  game._zobristHash = updateZobristHash(
    prevHash,
    piece,
    undo.from.key,
    target.key,
    (defender ?? null) as Piece | null,
    eliminatedFaction,
    isPromotion,
    oldSideIdx,
    game.currentFactionIdx,
    undo.attackerDied,
  );

  // Keep the occupied map consistent with the simulated position. Without
  // this, the next getPieceAt/getValidMoves/legality check in the search
  // reads the PRE-move map: attacks on the vacated/occupied target are
  // mis-detected (wrong defender -> wrong hash update and illegal moves).
  rebuildOccupiedMap(game);

  return undo;
}

export function undoMove(game: IGame, undo: AISnapshot): void {
  const {
    piece,
    from,
    pieceHasMoved,
    wasAttack,
    defender,
    defenderWasKilled,
    attackerDied,
    eliminatedFaction,
    prevFactionIdx,
    prevZobristHash,
  } = undo;

  piece.pos = from;
  piece.hasMoved = pieceHasMoved;
  game.graceLeft = undo.prevGraceLeft;

  if (wasAttack) {
    if (defenderWasKilled) {
      defender!.alive = true;
      if (eliminatedFaction) {
        game.eliminatedFactions.delete(eliminatedFaction);
        // Revive ONLY the pieces this simulation killed — reviving pieces
        // that were already dead before the simulation resurrects ghosts
        // (wrong alive flags -> wrong evals and Zobrist divergence).
        const killed = new Set(undo.killedByElimination ?? []);
        for (const p of game.pieces) {
          if (p.faction === eliminatedFaction && killed.has(p)) {
            p.alive = true;
          }
        }
      }
    } else if (attackerDied) {
      piece.alive = true;
    }
  }

  if (undo.promotion) {
    piece.type = undo.promotion;
    piece.symbol = undo.promotionSymbol ?? "♟";
  }

  game.currentFactionIdx = prevFactionIdx;
  game.currentFaction = [FACTION.FIRE, FACTION.WATER, FACTION.NATURE][
    prevFactionIdx
  ]!;
  rebuildOccupiedMap(game);

  // Restore Zobrist hash (incremental reverse)
  if (prevZobristHash !== undefined) {
    game._zobristHash = prevZobristHash;
  }
}

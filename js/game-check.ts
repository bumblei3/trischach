import { PIECE_TYPE, getValidMoves, isPromotionCell } from "./pieces.ts";
import type { IGame, Faction, Piece, Hex, AIAction } from "./types.ts";

/**
 * Get legal moves for a piece (moves + attacks that don't leave king in check).
 */
export function getLegalMoves(
  game: IGame,
  piece: Piece,
): { moves: Hex[]; attacks: Hex[] } {
  const { moves, attacks } = getValidMoves(
    piece,
    game.boardCells!,
    game._occupiedMap!,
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

/**
 * Check if the king of `faction` is currently in check.
 */
export function isKingdomCheck(game: IGame, faction: Faction): boolean {
  const king = game.pieces.find(
    (p: Piece) =>
      p.faction === faction && p.type === PIECE_TYPE.KING && p.alive,
  );
  if (!king) return false;

  const enemies = game.pieces.filter(
    (p: Piece) => p.faction !== faction && p.alive,
  );
  for (const enemy of enemies) {
    const { attacks } = getValidMoves(
      enemy,
      game.boardCells!,
      game._occupiedMap!,
    );
    if (attacks.some((a: Hex) => a.equals(king.pos))) return true;
  }
  return false;
}

/** True if any living faction other than `mover` stands in check. */
export function anyRivalInCheck(game: IGame, mover: Faction): boolean {
  return (["fire", "water", "nature"] as Faction[]).some(
    (f) =>
      f !== mover && !game.eliminatedFactions.has(f) && isKingdomCheck(game, f),
  );
}

/**
 * True if `piece`, already moved, gives check. A promoting pawn may become any
 * piece, so queen (covers rook and bishop) and knight are both tried.
 */
export function breaksGrace(
  game: IGame,
  piece: Piece,
  promotes: boolean,
): boolean {
  if (!promotes || !piece.alive) return anyRivalInCheck(game, piece.faction);
  const type = piece.type;
  const check = ([PIECE_TYPE.QUEEN, PIECE_TYPE.KNIGHT] as const).some((t) => {
    piece.type = t;
    return anyRivalInCheck(game, piece.faction);
  });
  piece.type = type;
  return check;
}

/** True if the move would put a rival king in check. */
export function givesCheck(game: IGame, piece: Piece, target: Hex): boolean {
  const promotes = isPromotionCell(piece, target);
  const undo = game.simulateMove(piece, target);
  const check = breaksGrace(game, piece, promotes);
  game.undoMove(undo);
  return check;
}

/**
 * Check if a move is legal for `faction`: it must not leave its king in check,
 * and the king must not die by attacking a stronger piece (RPS counter). With
 * the king gone there is no check left to find, so that case is tested first.
 * During the grace period at the start (`graceLeft`) it may not give check.
 */
export function legalMoveCheck(
  game: IGame,
  piece: Piece,
  target: Hex,
  faction: Faction,
): boolean {
  const savedIdx = game.currentFactionIdx;
  const grace = (game.graceLeft ?? 0) > 0;
  const promotes = grace && isPromotionCell(piece, target);
  const undo = game.simulateMove(piece, target);
  game.currentFactionIdx = undo.prevFactionIdx ?? savedIdx;
  game._rebuildOccupiedMap();
  const kingDied = undo.attackerDied && piece.type === PIECE_TYPE.KING;
  const illegal =
    kingDied ||
    isKingdomCheck(game, faction) ||
    (grace && breaksGrace(game, piece, promotes));
  game.currentFactionIdx = savedIdx;
  game._rebuildOccupiedMap();
  game.undoMove(undo);
  game.currentFactionIdx = savedIdx;
  game._rebuildOccupiedMap();
  return !illegal;
}

/**
 * Check if `faction` has any legal moves at all.
 */
function hasLegalMoves(game: IGame, faction: Faction): boolean {
  const myPieces = game.pieces.filter(
    (p: Piece) => p.faction === faction && p.alive,
  );
  for (const piece of myPieces) {
    const { moves, attacks } = game.getLegalMoves(piece);
    if (moves.length > 0 || attacks.length > 0) return true;
  }
  return false;
}

/**
 * Check if `faction` is in checkmate.
 */
export function isCheckmateInternal(game: IGame, faction: Faction): boolean {
  const hasKing = game.pieces.some(
    (p: Piece) =>
      p.faction === faction && p.type === PIECE_TYPE.KING && p.alive,
  );
  // No living king -> faction already eliminated, not in checkmate.
  if (!hasKing) return false;
  if (!isKingdomCheck(game, faction)) return false;
  return !hasLegalMoves(game, faction);
}

/**
 * Check if `faction` is in stalemate.
 */
export function isStalemateInternal(game: IGame, faction: Faction): boolean {
  const hasKing = game.pieces.some(
    (p: Piece) =>
      p.faction === faction && p.type === PIECE_TYPE.KING && p.alive,
  );
  // No living king -> faction already eliminated, not in stalemate.
  if (!hasKing) return false;
  if (isKingdomCheck(game, faction)) return false;
  return !hasLegalMoves(game, faction);
}

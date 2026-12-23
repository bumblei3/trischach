/** Position hashes and the table of positions already searched. */

import { Hex } from "./hex.ts";
import type {
  IGame,
  Faction,
  Piece,
  PieceType,
  AIAction,
  RPSResult,
} from "./types.ts";

// ─── Zobrist Transposition Table ────────────────────────────────

// Zobrist Keys: [PIECE_TYPE][FACTION][SQUARE_INDEX] -> 64-bit random number
// We use BigInt for 64-bit arithmetic in JavaScript
const ZOBRIST_PIECE_TYPES: PieceType[] = [
  "king",
  "queen",
  "rook",
  "bishop",
  "knight",
  "pawn",
];
const ZOBRIST_FACTIONS: Faction[] = ["fire", "water", "nature"];

// Board squares: axial coordinates on triangular board
// q: -7 to 2, r: -2 to 7 (with constraints forming triangle)
// Total valid squares = 91 (for standard TriSchach board)
function generateValidSquares(): string[] {
  const squares: string[] = [];
  for (let q = -7; q <= 2; q++) {
    for (let r = -2; r <= 7; r++) {
      const s = -q - r;
      // Valid triangle constraint
      if (q >= -7 && q <= 2 && r >= -2 && r <= 7 && s >= -5 && s <= 5) {
        squares.push(`${q},${r}`);
      }
    }
  }
  return squares;
}

const VALID_SQUARES = generateValidSquares();
const SQUARE_TO_INDEX = new Map(VALID_SQUARES.map((sq, i) => [sq, i]));
const NUM_SQUARES = VALID_SQUARES.length; // 91

// Mersenne Twister for deterministic random 64-bit keys (seeded for reproducibility)
class ZobristRNG {
  constructor(seed = 0x9e3779b97f4a7c15n) {
    this.state = seed;
  }
  next(): bigint {
    // SplitMix64
    this.state = (this.state + 0x9e3779b97f4a7c15n) & 0xffffffffffffffffn;
    let z = this.state;
    z = (z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n;
    z = (z ^ (z >> 27n)) * 0x94d049bb133111ebn;
    z = z ^ (z >> 31n);
    return z & 0xffffffffffffffffn;
  }
  private state: bigint;
}

const zobristRng = new ZobristRNG();

// Zobrist Keys: piece_key[pieceTypeIndex][factionIndex][squareIndex]
export const ZOBRIST_PIECE_KEYS = new Array(ZOBRIST_PIECE_TYPES.length)
  .fill(null)
  .map(() =>
    new Array(ZOBRIST_FACTIONS.length)
      .fill(null)
      .map(() =>
        new Array(NUM_SQUARES).fill(null).map(() => zobristRng.next()),
      ),
  );

// Side-to-move keys (3 factions)
export const ZOBRIST_SIDE_KEYS = ZOBRIST_FACTIONS.map(() => zobristRng.next());

// Castling/En-passant not applicable in TriSchach, but we have:
// - Eliminated factions (3 bits)
export const ZOBRIST_ELIMINATED_KEYS = ZOBRIST_FACTIONS.map(() =>
  zobristRng.next(),
);

// RPS enabled flag
export const ZOBRIST_RPS_KEY = zobristRng.next();

// ─── Zobrist Key Access Helpers ──────────────────────────────────
// TypeScript doesn't track array bounds, so we use this helper for safe access

// Get piece key for updateZobristHash (from destination index)
function getZobristPieceKeyAt(
  ptIdx: number,
  facIdx: number,
  sqIdx: number,
): bigint {
  const pieceKeys = ZOBRIST_PIECE_KEYS[ptIdx]! as bigint[][];
  const factionKeys = pieceKeys[facIdx]! as bigint[];
  return factionKeys[sqIdx] as bigint;
}

// ─── Helper: Reconstruct full AIAction from TT storage ─────────────

export function reconstructAction(
  game: IGame,
  storedMove: {
    pieceId: string;
    targetKey: string;
    type: "move" | "attack";
    rps?: RPSResult;
  } | null,
): AIAction | null {
  if (!storedMove) return null;
  const piece = game.pieces.find((p) => p.id === storedMove.pieceId && p.alive);
  if (!piece) return null;
  // Parse targetKey (format "q,r")
  const parts = storedMove.targetKey.split(",");
  const q = parseInt(parts[0]!, 10);
  const r = parseInt(parts[1]!, 10);
  if (isNaN(q) || isNaN(r)) return null;
  const target = new Hex(q, r);
  return { piece, target, type: storedMove.type, rps: storedMove.rps };
}

// Transposition Table Entry
export class TTEntry {
  key: bigint = 0n;
  depth: number = 0;
  score: number = 0;
  flag: "none" | "exact" | "lower" | "upper" = "none";
  bestMove: {
    pieceId: string;
    targetKey: string;
    type: "move" | "attack";
    rps?: RPSResult;
  } | null = null;
  age: number = 0;
}

// Transposition Table with fixed-size array (power of 2 for fast modulo)
const TT_SIZE = 1 << 18; // 262,144 entries (~2MB)
export const tt: TTEntry[] = new Array(TT_SIZE);
for (let i = 0; i < TT_SIZE; i++) tt[i] = new TTEntry();

let ttAge = 0;
export let ttHits = 0;
export let ttStores = 0;
export let ttCollisions = 0;

// Compute full Zobrist hash from game state
export function computeZobristHash(game: IGame): bigint {
  let hash = 0n;
  const pieces = game.getAlivePieces
    ? game.getAlivePieces()
    : game.pieces.filter((p) => p.alive);

  for (const piece of pieces) {
    const ptIdx = ZOBRIST_PIECE_TYPES.indexOf(piece.type);
    const facIdx = ZOBRIST_FACTIONS.indexOf(piece.faction);
    const sqIdx = SQUARE_TO_INDEX.get(piece.pos.key);
    if (ptIdx >= 0 && facIdx >= 0 && sqIdx !== undefined) {
      const pieceKeys = ZOBRIST_PIECE_KEYS[ptIdx] as bigint[][];
      const factionKeys = pieceKeys[facIdx] as bigint[];
      // sqIdx is validated non-undefined by the if condition above
      hash ^= factionKeys[sqIdx] as bigint;
    }
  }

  // Side to move
  const sideIdx =
    game.currentFactionIdx !== undefined
      ? game.currentFactionIdx
      : game.currentFaction
        ? ZOBRIST_FACTIONS.indexOf(game.currentFaction)
        : 0;
  if (sideIdx >= 0) {
    hash ^= ZOBRIST_SIDE_KEYS[sideIdx]!;
  }

  // Eliminated factions
  for (const fac of ZOBRIST_FACTIONS) {
    if (game.eliminatedFactions.has(fac)) {
      hash ^= ZOBRIST_ELIMINATED_KEYS[ZOBRIST_FACTIONS.indexOf(fac)]!;
    }
  }

  // RPS enabled
  if (game.rpsEnabled) hash ^= ZOBRIST_RPS_KEY;

  return hash;
}

// Incremental hash update (for make/unmake move)
export function updateZobristHash(
  hash: bigint,
  piece: Piece,
  fromKey: string,
  toKey: string,
  capturedPiece: Piece | null,
  eliminatedFaction: Faction | null,
  isPromotion: boolean,
  oldSideIdx: number,
  newSideIdx: number,
  attackerDied = false,
): bigint {
  // simulateMove has already turned a promoting pawn into a queen.
  const ptIdx = ZOBRIST_PIECE_TYPES.indexOf(isPromotion ? "pawn" : piece.type);
  const facIdx = ZOBRIST_FACTIONS.indexOf(piece.faction);

  // Remove piece from source square
  const fromIdx = SQUARE_TO_INDEX.get(fromKey);
  if (fromIdx !== undefined) {
    hash ^= getZobristPieceKeyAt(ptIdx, facIdx, fromIdx);
  }

  // RPS-losing attack: the attacker dies on its source square and never
  // reaches the target; the defender survives. Only remove the attacker —
  // do NOT place it on the target or remove the defender.
  if (attackerDied) {
    if (oldSideIdx >= 0) hash ^= ZOBRIST_SIDE_KEYS[oldSideIdx]!;
    if (newSideIdx >= 0) hash ^= ZOBRIST_SIDE_KEYS[newSideIdx]!;
    return hash;
  }

  // Add piece to destination square (handle promotion)
  const finalType = isPromotion ? "queen" : piece.type;
  const finalPtIdx = ZOBRIST_PIECE_TYPES.indexOf(finalType);
  const toIdx = SQUARE_TO_INDEX.get(toKey);
  if (toIdx !== undefined) {
    hash ^= getZobristPieceKeyAt(finalPtIdx, facIdx, toIdx);
  }

  // Remove captured piece
  if (capturedPiece) {
    const capPtIdx = ZOBRIST_PIECE_TYPES.indexOf(capturedPiece.type);
    const capFacIdx = ZOBRIST_FACTIONS.indexOf(capturedPiece.faction);
    if (capPtIdx >= 0 && capFacIdx >= 0 && toIdx !== undefined) {
      hash ^= getZobristPieceKeyAt(capPtIdx, capFacIdx, toIdx);
    }
    // If king captured -> faction eliminated
    if (capturedPiece.type === "king" && eliminatedFaction) {
      hash ^=
        ZOBRIST_ELIMINATED_KEYS[ZOBRIST_FACTIONS.indexOf(eliminatedFaction)]!;
    }
  }

  // Side to move changes
  if (oldSideIdx >= 0) hash ^= ZOBRIST_SIDE_KEYS[oldSideIdx]!;
  if (newSideIdx >= 0) hash ^= ZOBRIST_SIDE_KEYS[newSideIdx]!;

  return hash;
}

// TT Probe result types
interface TTProbeHit {
  score: number;
  action: {
    pieceId: string;
    targetKey: string;
    type: "move" | "attack";
    rps?: RPSResult;
  } | null;
  flag: "exact" | "lower" | "upper";
}

interface TTProbeBounds {
  alpha: number;
  beta: number;
  bestMove: {
    pieceId: string;
    targetKey: string;
    type: "move" | "attack";
    rps?: RPSResult;
  } | null;
}

type TTProbeResult = TTProbeHit | TTProbeBounds | null;

export function isTTProbeHit(result: TTProbeResult): result is TTProbeHit {
  return result !== null && "flag" in result;
}

export function isTTProbeBounds(
  result: TTProbeResult,
): result is TTProbeBounds {
  return result !== null && "alpha" in result;
}

// TT Probe
export function ttProbe(
  hash: bigint,
  depth: number,
  alpha: number,
  beta: number,
): TTProbeResult {
  const idx = Number(hash & BigInt(TT_SIZE - 1));
  const entry = tt[idx]!;
  // entry is always initialized (TTEntry constructor called for all slots)

  if (entry.key !== hash) return null;

  ttHits++;

  if (entry.depth >= depth) {
    if (entry.flag === "exact")
      return { score: entry.score, action: entry.bestMove, flag: "exact" };
    if (entry.flag === "lower") alpha = Math.max(alpha, entry.score);
    if (entry.flag === "upper") beta = Math.min(beta, entry.score);
    if (alpha >= beta)
      return {
        score: entry.score,
        action: entry.bestMove,
        flag: entry.flag as "lower" | "upper",
      };
  }

  return { alpha, beta, bestMove: entry.bestMove }; // Return bestMove for move ordering
}

// TT Store
export function ttStore(
  hash: bigint,
  depth: number,
  score: number,
  flag: "exact" | "lower" | "upper" | "none",
  bestMove: {
    pieceId: string;
    targetKey: string;
    type: "move" | "attack";
    rps?: RPSResult;
  } | null = null,
): void {
  const idx = Number(hash & BigInt(TT_SIZE - 1));
  const entry = tt[idx]!;

  // Always replace if empty or same position (key match)
  // Otherwise: depth-preferred replacement
  const shouldReplace =
    entry.key === 0n ||
    entry.key === hash ||
    entry.depth <= depth ||
    entry.age < ttAge - 4; // Age-based replacement

  if (shouldReplace) {
    if (entry.key !== 0n && entry.key !== hash) ttCollisions++;
    entry.key = hash;
    entry.depth = depth;
    entry.score = score;
    entry.flag = flag;
    entry.bestMove = bestMove;
    entry.age = ttAge;
    ttStores++;
  }
}

// New search iteration - increment age
export function ttNewSearch(): void {
  ttAge++;
  // Optional: clear old entries every N searches to prevent stale data
  if (ttAge % 32 === 0) {
    for (let i = 0; i < TT_SIZE; i++) {
      if (tt[i]!.age < ttAge - 8) {
        tt[i]!.key = 0n;
      }
    }
  }
}

// Clear entire TT
export function ttClear(): void {
  for (let i = 0; i < TT_SIZE; i++) {
    tt[i]!.key = 0n;
  }
  ttAge = 0;
  ttHits = 0;
  ttStores = 0;
  ttCollisions = 0;
}

// Get TT stats for debugging
export function ttStats(): {
  size: number;
  used: number;
  loadFactor: string;
  hits: number;
  stores: number;
  collisions: number;
  hitRate: string;
} {
  let used = 0;
  for (let i = 0; i < TT_SIZE; i++) if (tt[i]!.key !== 0n) used++;
  return {
    size: TT_SIZE,
    used,
    loadFactor: ((used / TT_SIZE) * 100).toFixed(1) + "%",
    hits: ttHits,
    stores: ttStores,
    collisions: ttCollisions,
    hitRate: ttStores > 0 ? ((ttHits / ttStores) * 100).toFixed(1) + "%" : "0%",
  };
}

// Backward compatibility alias
export const boardHash = computeZobristHash;

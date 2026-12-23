/**
 * TriSchach Core Type Definitions
 * Central type definitions for the entire codebase
 */

// ─── Hex Coordinates ────────────────────────────────────────────────

import { Hex as HexClass } from "./hex.ts";

export interface Hex {
  readonly q: number;
  readonly r: number;
  readonly s: number;
  readonly key: string;
  equals(other: Hex): boolean;
  add(other: Hex): Hex;
  subtract(other: Hex): Hex;
  scale(factor: number): Hex;
  distance(other: Hex): number;
  rotateCW(): Hex;
  rotateCCW(): Hex;
  toString(): string;
}

export const Hex = HexClass;

// ─── Factions & RPS ────────────────────────────────────────────────

export type Faction = "fire" | "water" | "nature";

export type RPSResult = "advantage" | "neutral" | "disadvantage";

// ─── Piece Types ──────────────────────────────────────────────────

export type PieceType =
  "king" | "queen" | "rook" | "bishop" | "knight" | "pawn";

// PIECE_STRENGTH is defined in pieces.ts with game-specific values
// Type alias provided for other modules
export type PIECE_STRENGTH = Record<PieceType, number>;

export interface Piece {
  id: string;
  type: PieceType;
  faction: Faction;
  pos: Hex;
  symbol: string;
  alive: boolean;
  hasMoved: boolean;
}

export interface ValidMoves {
  moves: Hex[];
  attacks: Hex[];
  rpsAttacks?: {
    advantage: Hex[];
    disadvantage: Hex[];
  };
}

export type PAWN_FORWARD_MAP = Record<Faction, readonly Hex[]>;

export type PAWN_ATTACK_MAP = Record<Faction, readonly Hex[]>;

// ─── Game State ───────────────────────────────────────────────────

export type GameState =
  | "select_piece"
  | "select_target"
  | "game_over"
  | "combat"
  | "promotion"
  | "draw_repetition"
  | "draw_50move";

export interface Cell {
  hex: Hex;
  zone: "triangle" | "start_fire" | "start_water" | "start_nature";
  faction: Faction | null;
}

export interface Zone {
  TRIANGLE: "triangle";
  START_FIRE: "start_fire";
  START_WATER: "start_water";
  START_NATURE: "start_nature";
}

export interface GameResult {
  action: "move" | "combat" | "promotion" | "select" | "deselect";
  piece?: Piece;
  from?: Hex | string;
  to?: Hex | string;
  type?: PieceType;
  notation?: string;
  defender?: Piece;
  rpsResult?: RPSResult;
  /** Rock-paper-scissors was switched off for this move. */
  rpsOff?: boolean;
  winner?: Piece;
  loser?: Piece;
  promotion?: boolean;
  promotionType?: PieceType;
  eliminated?: boolean;
  elimination?: Faction;
  eliminatedFaction?: Faction;
  gameOver?: boolean;
  winner_faction?: Faction | null;
  inCheck?: boolean;
  stalemate?: Faction;
  checkmate?: Faction;
  draw?: boolean;
  moves?: Hex[];
  attacks?: Hex[];
  rpsAttacks?: {
    advantage: Hex[];
    disadvantage: Hex[];
  } | null;
}

// ─── Snapshot for Undo ──────────────────────────────────────────────

export interface Snapshot {
  pieces: Array<{
    id: string;
    faction: Faction;
    type: PieceType;
    pos: { q: number; r: number };
    alive: boolean;
    hasMoved: boolean;
  }>;
  currentFactionIdx: number;
  eliminatedFactions: Set<Faction>;
  capturedPieces: {
    fire: string[];
    water: string[];
    nature: string[];
  };
  moveHistoryLength: number;
  /** For the draw rules; a move taken back must not count. */
  positionHistory?: Map<string, number>;
  halfmoveClock?: number;
  /** Taken while the player chose the new piece for a pawn. */
  midPromotion?: boolean;
  graceLeft?: number;
  // AI simulation extras (used by game-check.ts and game.ts simulateMove)
  prevFactionIdx?: number;
  wasAttack?: boolean;
  defender?: Piece;
  defenderWasKilled?: boolean;
  attackerDied?: boolean;
  eliminatedFaction?: Faction;
  promotion?: PieceType;
  promoted?: boolean;
  piece?: Piece;
  from?: Hex;
  pieceHasMoved?: boolean;
}

// Minimal snapshot for AI simulation (used in minimax search)
export interface AISnapshot {
  piece: Piece;
  from: Hex;
  pieceHasMoved: boolean;
  wasAttack: boolean;
  defender?: Piece;
  defenderWasKilled: boolean;
  attackerDied: boolean;
  eliminatedFaction?: Faction;
  // Only the pieces actually killed by THIS simulated elimination. Used by
  // undoMove so it resurrects exactly those — not every piece of the faction
  // (which would wrongly revive pieces that were already captured earlier in
  // the real game).
  killedByElimination?: Piece[];
  promotion?: PieceType;
  promotionSymbol?: string;
  promoted?: boolean;
  prevFactionIdx: number;
  prevGraceLeft?: number;
  prevZobristHash?: bigint;
}

export interface IGame {
  pieces: Piece[];
  currentFactionIdx: number;
  state: GameState;
  selectedPiece: Piece | null;
  validMoves: Hex[];
  validAttacks: Hex[];
  /** Replay from up to v1.23.0, see duel.ts. */
  legacyDuel?: boolean;
  eliminatedFactions: Set<Faction>;
  moveHistory: GameResult[];
  onUpdate: (() => void) | null;
  onCombat: ((result: GameResult) => void) | null;
  onGameOver: ((winner: Faction | null) => void) | null;
  onElimination: ((faction: Faction) => void) | null;
  onDraw: ((type: "repetition" | "50move") => void) | null;
  onPromotion: ((piece: Piece) => void) | null;
  boardCells: Map<string, Cell> | null;
  rpsEnabled: boolean;
  capturedPieces: Record<Faction, Piece[]>;
  pendingPromotion: Piece | null;
  currentFaction: Faction;
  currentFactionName: string;
  /** Half-moves left in which nobody may give check. */
  graceLeft?: number;
  _positionHistory: Map<string, number>;
  _halfmoveClock: number;
  _occupiedMap: Map<string, Piece> | null;
  _zobristHash?: bigint;
  init(boardCells: Map<string, Cell>): void;
  getAlivePieces(): Piece[];
  getPieceAt(hex: Hex): Piece | null;
  _rebuildOccupiedMap(): void;
  isKingInCheck(faction: Faction): boolean;
  getLegalMoves(piece: Piece): { moves: Hex[]; attacks: Hex[] };
  isCheckmate(faction: Faction): boolean;
  isStalemate(faction: Faction): boolean;
  isPromotion(piece: Piece, target: Hex): boolean;
  completePromotion(newType: PieceType): GameResult | null;
  handleCellClick(hex: Hex): GameResult | null;
  _selectPiece(hex: Hex): GameResult;
  _selectTarget(hex: Hex): GameResult;
  _nextTurn(): void;
  simulateMove(piece: Piece, target: Hex): AISnapshot;
  undoMove(undo: AISnapshot): void;
  snapshot(): Snapshot;
  restore(snap: Snapshot): void;
  undo(): Snapshot | null;
  _positionHash(): string;
  _updateDrawState(wasCapture: boolean, wasPawnMove: boolean): boolean;
}

// Export as Game for backward compatibility
export type Game = IGame;

// ─── AI Types ─────────────────────────────────────────────────────

export type AIPersonality =
  "balanced" | "aggressive" | "defensive" | "tactical";

export interface PersonalityWeights {
  material: number;
  positional: number;
  kingSafety: number;
  kingThreats: number;
  pawnStructure: number;
  endgame: number;
  mobility: number;
  oppAware: number;
}

export interface PersonalityConfig {
  name: string;
  description: string;
  weights: PersonalityWeights;
  aggression: number;
}

export interface AIAction {
  piece: Piece;
  target: Hex;
  type: "move" | "attack";
  rps?: RPSResult;
}

export interface SearchResult {
  score: number;
  action?: AIAction | null;
  timeout?: boolean;
}

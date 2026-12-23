/** Static evaluation of a position, without looking ahead. */

import { getValidMoves, PIECE_STRENGTH } from "./pieces.ts";
import { getRPSResult, FACTION } from "./board.ts";
import { Hex } from "./hex.ts";
import {
  getPersonalityWeights,
  getPersonalityAggression,
} from "./ai-personality.ts";
import { getMaterialValue } from "./ai-values.ts";
import type { IGame, Faction, Piece, PieceType } from "./types.ts";

// ─── Piece-Square Tables ────────────────────────────────────────

// The board is a triangle with three identical sides. Its center lies between
// cells, at q = -5/3, r = 10/3, and is equally far from all three factions.
export function hexDistFromCenter(hex: Hex): number {
  return (
    Math.abs(hex.q + 5 / 3) +
    Math.abs(hex.r - 10 / 3) +
    Math.abs(hex.q + hex.r - 5 / 3)
  );
}

/** Steps a pawn has advanced from its starting row (0..8), for any faction. */
export function pawnAdvance(piece: Pick<Piece, "faction" | "pos">): number {
  const { q, r } = piece.pos;
  switch (piece.faction) {
    case FACTION.FIRE:
      return 6 - r;
    case FACTION.WATER:
      return 1 - q;
    default:
      return q + r + 1;
  }
}

/** How far a pawn has come: 0 after the first step, 1 on the far corner. */
const promotionDepth = (pawn: Piece): number => (pawnAdvance(pawn) - 1) / 7;

/** The file a pawn stands on: 7 different ones per starting row. */
export function pawnFile(piece: Pick<Piece, "faction" | "pos">): number {
  const { q, r } = piece.pos;
  switch (piece.faction) {
    case FACTION.FIRE:
      return q;
    case FACTION.WATER:
      return -q - r;
    default:
      return r;
  }
}

export function buildPST(
  calcFn: (dist: number) => number,
): Map<string, number> {
  const table = new Map<string, number>();
  for (let q = -7; q <= 2; q++) {
    for (let r = -2; r <= 7; r++) {
      const hex = new Hex(q, r);
      table.set(`${q},${r}`, calcFn(hexDistFromCenter(hex)));
    }
  }
  return table;
}

const KING_PST = buildPST((d) => d * 3);
const QUEEN_PST = buildPST((d) => (6 - d) * 5);
const ROOK_PST = buildPST((d) => (5 - d) * 4);
const BISHOP_PST = buildPST((d) => (5 - d) * 4);
const KNIGHT_PST = buildPST((d) => (6 - d) * 8);
const CENTER_PST = buildPST((d) => Math.max(0, 3 - d / 2) * 3);

export function getPSTValue(piece: Piece): number {
  if (piece.type === "pawn") {
    // Counts from the second step on, as it always did for Fire.
    return (
      Math.max(0, pawnAdvance(piece) - 1) * 6 +
      (CENTER_PST.get(piece.pos.key) ?? 0)
    );
  }
  const table: Record<Exclude<PieceType, "pawn">, Map<string, number>> = {
    king: KING_PST,
    queen: QUEEN_PST,
    rook: ROOK_PST,
    bishop: BISHOP_PST,
    knight: KNIGHT_PST,
  };
  return table[piece.type]?.get(piece.pos.key) ?? 0;
}

// ─── Pawn Structure Evaluation ────────────────────────────────

export function evaluatePawnStructure(
  pieces: Piece[],
  faction: Faction,
): number {
  const pawns = pieces.filter((p) => p.type === "pawn");
  const myPawns = pawns.filter((p) => p.faction === faction);
  const enemyPawns = pawns.filter((p) => p.faction !== faction);
  let score = 0;

  for (const p of myPawns) {
    const depth = promotionDepth(p);
    if (depth >= 0.85)
      score += 15; // on/near last rank
    else if (depth >= 0.5) score += 5;
    else if (depth >= 0.25) score += 2;
  }
  for (const p of enemyPawns) {
    const depth = promotionDepth(p);
    if (depth >= 0.85) score -= 15;
    else if (depth >= 0.5) score -= 5;
    else if (depth >= 0.25) score -= 2;
  }

  const myColumnCounts: Record<number, number> = {};
  const enemyColumnCounts: Record<string, number> = {};
  for (const p of myPawns)
    myColumnCounts[pawnFile(p)] = (myColumnCounts[pawnFile(p)] ?? 0) + 1;
  for (const p of enemyPawns)
    enemyColumnCounts[`${p.faction}${pawnFile(p)}`] =
      (enemyColumnCounts[`${p.faction}${pawnFile(p)}`] ?? 0) + 1;
  for (const q in myColumnCounts) {
    const count = myColumnCounts[q] as number;
    if (count > 1) score -= (count - 1) * 10;
  }
  for (const q in enemyColumnCounts) {
    const count = enemyColumnCounts[q] as number;
    if (count > 1) score += (count - 1) * 10;
  }

  for (const p of myPawns) {
    const hasNeighbor = myPawns.some(
      (other) =>
        other !== p &&
        other.faction === p.faction &&
        Math.abs(pawnFile(other) - pawnFile(p)) <= 1,
    );
    if (!hasNeighbor) score -= 8;
  }
  for (const p of enemyPawns) {
    const hasNeighbor = enemyPawns.some(
      (other) =>
        other !== p &&
        other.faction === p.faction &&
        Math.abs(pawnFile(other) - pawnFile(p)) <= 1,
    );
    if (!hasNeighbor) score += 8;
  }

  for (const p of myPawns) {
    const hasConnected = myPawns.some(
      (other) =>
        other !== p &&
        other.faction === p.faction &&
        other.pos.distance(p.pos) <= 1,
    );
    if (hasConnected) score += 5;
  }
  for (const p of enemyPawns) {
    const hasConnected = enemyPawns.some(
      (other) =>
        other !== p &&
        other.faction === p.faction &&
        other.pos.distance(p.pos) <= 1,
    );
    if (hasConnected) score -= 5;
  }

  return score;
}

// ─── Endgame Evaluation ──────────────────────────────────────

export function evaluateEndgame(
  game: IGame,
  pieces: Piece[],
  faction: Faction,
): number {
  const totalPieces = pieces.length;
  const aliveFactions = [FACTION.FIRE, FACTION.WATER, FACTION.NATURE].filter(
    (f) => !game.eliminatedFactions.has(f),
  );
  const isEndgame = totalPieces <= 20;
  const isLateEndgame = totalPieces <= 10;

  if (!isEndgame && aliveFactions.length === 3) return 0;

  let score = 0;
  const myPieces = pieces.filter((p) => p.faction === faction);
  const myKing = myPieces.find((p) => p.type === "king");
  const myPawns = myPieces.filter((p) => p.type === "pawn");

  const enemyFactions = aliveFactions.filter((f) => f !== faction);

  // 1. KING ACTIVITY
  if (myKing) {
    const kingDistFromCenter = hexDistFromCenter(myKing.pos) / 2;

    if (isLateEndgame) {
      score -= kingDistFromCenter * 8;
    } else if (isEndgame) {
      score -= kingDistFromCenter * 3;
    } else if (aliveFactions.length === 2) {
      score -= kingDistFromCenter * 5;
    }

    const myMaterial = myPieces.reduce(
      (sum, p) => sum + (PIECE_STRENGTH[p.type] ?? 0),
      0,
    );
    const enemyPieces = pieces.filter((p) => p.faction !== faction);
    const enemyMaterial = enemyPieces.reduce(
      (sum, p) => sum + (PIECE_STRENGTH[p.type] ?? 0),
      0,
    );

    if (myMaterial > enemyMaterial * 1.5) {
      // Winning: king safety less important
    }
  }

  // 2. PAWN PROMOTION PRESSURE (faction-aware, normalized depth)
  for (const pawn of myPawns) {
    const depth = promotionDepth(pawn); // 0..1
    if (depth >= 0.85) score += isLateEndgame ? 200 : 100;
    else if (depth >= 0.6) score += isLateEndgame ? 80 : 40;
    else if (depth >= 0.4) score += isLateEndgame ? 40 : 20;
    else if (depth >= 0.15) score += 10;

    const blockingPawns = pieces.filter((p) => {
      if (p.type !== "pawn" || p.faction === faction) return false;
      const seen = { faction, pos: p.pos }; // from this pawn's point of view
      return (
        pawnAdvance(seen) > pawnAdvance(pawn) &&
        Math.abs(pawnFile(seen) - pawnFile(pawn)) <= 1
      );
    });
    if (blockingPawns.length === 0) score += isLateEndgame ? 60 : 30;
  }

  // 3. 2-vs-1 DYNAMICS
  if (aliveFactions.length === 2) {
    const otherFaction = enemyFactions[0]!;

    const rps = getRPSResult(faction, otherFaction);
    if (rps === "advantage") score += 150;
    else if (rps === "disadvantage") score -= 200;

    if (rps === "advantage") {
      const myKing = myPieces.find((p) => p.type === "king");
      if (myKing) {
        const enemyKing = pieces.find(
          (p) => p.faction === otherFaction && p.type === "king",
        );
        if (enemyKing) {
          const kingDist = myKing.pos.distance(enemyKing.pos);
          if (kingDist <= 3) score += 30;
        }
      }
    }
  }

  // 4. PIECE COORDINATION
  if (pieces.length <= 20) {
    for (const piece of pieces.filter((p) => p.faction === faction)) {
      if (piece.type === "rook" || piece.type === "queen") {
        const supportingPawns = pieces.filter(
          (p) =>
            p.faction === faction &&
            p.type === "pawn" &&
            (p.pos.q === piece.pos.q ||
              p.pos.r === piece.pos.r ||
              (Math.abs(p.pos.q - piece.pos.q) <= 1 &&
                Math.abs(p.pos.r - piece.pos.r) <= 1)),
        );
        score += supportingPawns.length * 15;
      }

      if (piece.type === "knight") {
        const myKing = pieces.find(
          (p) => p.faction === faction && p.type === "king",
        );
        if (myKing && piece.pos.distance(myKing.pos) <= 2) score += 20;
      }
    }
  }

  // 5. ELIMINATION PROXIMITY
  for (const ef of enemyFactions) {
    const enemyPieces = pieces.filter((p) => p.faction === ef);
    const enemyKing = enemyPieces.find((p) => p.type === "king");

    if (enemyPieces.length <= 3) {
      score += (4 - enemyPieces.length) * 100;

      if (enemyKing) {
        for (const attacker of pieces.filter((p) => p.faction === faction)) {
          const { attacks } = getValidMoves(
            attacker,
            game.boardCells as Map<
              string,
              { hex: Hex; zone: string; faction: Faction | null }
            >,
            game._occupiedMap!,
          );
          if (attacks.some((a) => a.equals(enemyKing.pos))) score += 500;
        }
      }
    }
  }

  // 6. ZUGZWANG / OPPOSITION
  if (aliveFactions.length === 2 && pieces.length <= 6) {
    const myKing = pieces.find(
      (p) => p.faction === faction && p.type === "king",
    );
    const otherFaction = aliveFactions.find((f) => f !== faction);
    const enemyKing = pieces.find(
      (p) => p.faction === otherFaction && p.type === "king",
    );

    if (myKing && enemyKing) {
      const dist = myKing.pos.distance(enemyKing.pos);
      if (dist % 2 === 1) score += 25;
      else score -= 15;
    }
  }

  return score;
}

// ─── Heuristic Evaluation ──────────────────────────────────────

export function evaluateBoard(game: IGame, faction: Faction): number {
  const W = getPersonalityWeights();
  const aggression = getPersonalityAggression();

  const pieces = game.getAlivePieces
    ? game.getAlivePieces()
    : game.pieces.filter((p) => p.alive);
  let score = 0;

  // 1. Material balance (RPS-aware)
  for (const p of pieces) {
    const val = getMaterialValue(p, faction) * 10;
    score += (p.faction === faction ? val : -val) * W.material;
  }

  // 2. Positional bonus: PST + mobility
  const myPieces = pieces.filter((p) => p.faction === faction);
  for (const p of myPieces) {
    score += getPSTValue(p) * W.positional;
    const { moves, attacks } = getValidMoves(
      p,
      game.boardCells as Map<
        string,
        { hex: Hex; zone: string; faction: Faction | null }
      >,
      game._occupiedMap as Map<string, Piece>,
    );
    const mobility = moves.length + attacks.length;
    const mobBonus: Record<PieceType, number> = {
      queen: 0.3,
      rook: 0.2,
      bishop: 0.2,
      knight: 0.3,
      pawn: 0.1,
      king: 0,
    };
    score += mobility * (mobBonus[p.type] ?? 0.1) * W.mobility;
  }

  // Enemy pieces PST penalty
  for (const p of pieces) {
    if (p.faction === faction) continue;
    score -= getPSTValue(p) * 0.8 * W.positional;
  }

  // 3. King safety
  const myKing = myPieces.find((p) => p.type === "king");
  if (myKing) {
    let kingThreats = 0;
    for (const enemy of pieces) {
      if (enemy.faction === faction || !enemy.alive) continue;
      const { attacks } = getValidMoves(
        enemy,
        game.boardCells as Map<
          string,
          { hex: Hex; zone: string; faction: Faction | null }
        >,
        game._occupiedMap as Map<string, Piece>,
      );
      if (attacks.some((a) => a.equals(myKing.pos))) kingThreats++;
    }
    score -= kingThreats * 15 * W.kingSafety;
    // Back row or corner
    if (hexDistFromCenter(myKing.pos) >= 7) score += 8 * W.kingSafety;
  }

  // 4. King threats
  const enemyFactions = [FACTION.FIRE, FACTION.WATER, FACTION.NATURE].filter(
    (f) => f !== faction,
  );
  for (const ef of enemyFactions) {
    if (game.eliminatedFactions.has(ef)) {
      score += 200 * W.kingThreats;
      continue;
    }
    const eKing = pieces.find((p) => p.faction === ef && p.type === "king");
    if (eKing) {
      for (const attacker of pieces.filter((p) => p.faction === faction)) {
        const { attacks } = getValidMoves(
          attacker,
          game.boardCells as Map<
            string,
            { hex: Hex; zone: string; faction: Faction | null }
          >,
          game._occupiedMap as Map<string, Piece>,
        );
        if (attacks.some((a) => a.equals(eKing.pos)))
          score += 10 * W.kingThreats * (1 + aggression);
      }
    }
  }

  // 5. RPS advantage in endgame
  const aliveEnemies = [FACTION.FIRE, FACTION.WATER, FACTION.NATURE].filter(
    (f) => !game.eliminatedFactions.has(f) && f !== faction,
  );
  if (aliveEnemies.length === 1) {
    const rps = getRPSResult(faction, aliveEnemies[0]!);
    if (rps === "advantage") score += 20 * W.endgame;
  }

  // 8. Opponent awareness (3-player Kingmaker defence)
  // In 3-player chess you win by being the strongest SURVIVING faction, not by
  // maximising a 2-player material delta. The real threat is the STRONGEST
  // enemy, not the sum of both (sum double-counts the weak enemy). Reward
  // positions where our material dominates the strongest enemy — so we prefer
  // to weaken the DANGEROUS enemy even at the cost of material vs the weak one.
  // This is the Kingmaker insight classic 2p-alpha-beta (maximizingFaction)
  // structurally cannot see.
  const matByFaction: Record<string, number> = {};
  for (const f of [FACTION.FIRE, FACTION.WATER, FACTION.NATURE]) {
    let m = 0;
    for (const p of pieces) {
      if (p.faction === f && p.alive) m += getMaterialValue(p, faction) * 10;
    }
    matByFaction[f] = m;
  }
  const myMat = matByFaction[faction] ?? 0;
  const enemyMats = [FACTION.FIRE, FACTION.WATER, FACTION.NATURE]
    .filter((f) => f !== faction && !game.eliminatedFactions.has(f))
    .map((f) => matByFaction[f] ?? 0);
  if (enemyMats.length > 0) {
    const strongestEnemy = Math.max(...enemyMats);
    score += (myMat - strongestEnemy) * W.oppAware;
  }

  // 6. Pawn structure
  score += evaluatePawnStructure(pieces, faction) * W.pawnStructure;

  // 7. Endgame evaluation
  score +=
    evaluateEndgame(
      game,
      pieces.filter((p) => p.alive),
      faction,
    ) * W.endgame;

  return score;
}

/** Whatever was played: undo must restore the whole game, move by move. */
import { expect, test } from "vitest";
import { getAllActions } from "../js/ai-core.ts";
import { generateBoard } from "../js/board.ts";
import { Game } from "../js/game.ts";
import type { Faction } from "../js/types.ts";

/** Everything the rules and the board depend on. */
const fingerprint = (game: Game) => ({
  pieces: game.pieces.map((p) =>
    [p.id, p.type, p.symbol, p.faction, p.pos.key, p.alive, p.hasMoved].join(),
  ),
  occupied: [...game._occupiedMap!].map(([key, p]) => `${key} ${p.id}`).sort(),
  turn: [game.currentFaction, game.currentFactionIdx, game.graceLeft],
  state: [game.state, game.pendingPromotion],
  eliminated: [...game.eliminatedFactions].sort(),
  captured: Object.values(game.capturedPieces).map((l) => l.map((p) => p.id)),
  history: game.moveHistory.map((m) => m.notation),
  positions: [...game._positionHistory].sort(),
  clock: game._halfmoveClock,
});

/** Small seeded generator (mulberry32), so that a failure can be repeated. */
function random(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test("undo restores every position of random games", () => {
  let promotions = 0;
  let eliminations = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const rng = random(seed);
    const pick = <T>(list: readonly T[]) =>
      list[Math.floor(rng() * list.length)]!;
    const game = new Game();
    game.init(generateBoard(), "fire", seed % 2 ? 6 : 0);
    const before: ReturnType<typeof fingerprint>[] = [];
    while (before.length < 120 && game.state === "select_piece") {
      const all = getAllActions(game, game.currentFaction as Faction);
      if (all.length === 0) break;
      // Many pawn moves, so that promotions happen.
      const pawns = all.filter((a) => a.piece.type === "pawn");
      const move = pick(rng() < 0.6 && pawns.length > 0 ? pawns : all);
      before.push(fingerprint(game));
      game.handleCellClick(move.piece.pos);
      game.handleCellClick(move.target);
      if (game.pendingPromotion) {
        promotions++;
        game.completePromotion(
          pick(["queen", "rook", "bishop", "knight"] as const),
        );
      }
    }
    eliminations += game.eliminatedFactions.size;
    while (before.length > 0) {
      expect(game.undo()).not.toBeNull();
      expect(fingerprint(game), `seed ${seed}`).toEqual(before.pop());
    }
  }
  expect(promotions).toBeGreaterThan(5);
  expect(eliminations).toBeGreaterThan(2);
}, 30000);

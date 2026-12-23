/** A saved game must come back move by move, also from the replay export. */
import { expect, test } from "vitest";
import { getAllActions } from "../js/ai-core.ts";
import { generateBoard } from "../js/board.ts";
import { Game } from "../js/game.ts";
import {
  cloneGameState,
  parseTSPN,
  reconstructGameFromTSPN,
  serializeGame,
} from "../js/replay.ts";
import type { Faction } from "../js/types.ts";

type State = ReturnType<typeof cloneGameState>;

const comparable = ({ moveHistory: _, ...state }: State) => ({
  ...state,
  capturedPieces: Object.values(state.capturedPieces).map((l) => [...l].sort()),
});

const load = (tspn: string) =>
  reconstructGameFromTSPN(
    parseTSPN(tspn),
    Game as unknown as Parameters<typeof reconstructGameFromTSPN>[1],
    generateBoard(),
  ).controller;

/** Small seeded generator (mulberry32), so that a failure can be repeated. */
function random(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function play(rps: string, seed: number): { game: Game; states: State[] } {
  const rng = random(seed);
  const pick = <T>(list: readonly T[]) =>
    list[Math.floor(rng() * list.length)]!;
  const game = new Game();
  game.init(generateBoard(), (["water", "nature"] as const)[seed % 2], 6);
  game.rpsEnabled = rps !== "off";
  const states: State[] = [];
  const note = () => states.push(cloneGameState(game));
  while (states.length < 90 && game.state === "select_piece") {
    if (rps === "switched" && rng() < 0.08) game.rpsEnabled = !game.rpsEnabled;
    const all = getAllActions(game, game.currentFaction as Faction);
    if (all.length === 0) break;
    const pawns = all.filter((a) => a.piece.type === "pawn");
    const move = pick(rng() < 0.6 && pawns.length > 0 ? pawns : all);
    game.handleCellClick(move.piece.pos);
    game.handleCellClick(move.target);
    note();
    if (!game.pendingPromotion) continue;
    game.completePromotion(pick(["queen", "rook", "bishop"] as const));
    note();
  }
  return { game, states };
}

test.each(["on", "off", "switched"])(
  "files keep every position, rock-paper-scissors %s",
  (rps) => {
    for (const seed of [1, 2]) {
      const { game, states } = play(rps, seed);
      const file = load(serializeGame(game));
      const exported = load(file.exportTSPNFull());
      file.goTo(29);
      const part = load(file.exportTSPN());
      expect(part.getTotalMoves()).toBe(30);
      for (const [replay, count] of [
        [file, states.length],
        [exported, states.length],
        [part, 30],
      ] as const) {
        expect(replay.getTotalMoves()).toBe(count);
        for (let i = 0; i < count; i++) {
          expect(
            comparable(replay.goTo(i)!),
            `seed ${seed}, move ${i + 1}`,
          ).toEqual(comparable(states[i]!));
        }
      }
    }
  },
  30000,
);

test("a loaded game keeps start faction, grace period and rules on export", () => {
  const { game } = play("on", 1);
  const before = parseTSPN(serializeGame(game)).headers;
  const after = parseTSPN(load(serializeGame(game)).exportTSPNFull()).headers;
  for (const key of ["Start", "Grace", "Version", "RPS"]) {
    expect(after[key], key).toBe(before[key]);
  }
});

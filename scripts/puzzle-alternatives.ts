/**
 * Finds every other first move that also forces the mate in two and stores it
 * with the puzzle ("alternatives" in puzzles.json), together with the reply the
 * engine picks. Without them the game would call correct moves wrong.
 * Puzzles with a single right first move are marked as hard.
 *
 *   npx tsx scripts/puzzle-alternatives.ts            (all cores but a few)
 *   npx tsx scripts/puzzle-alternatives.ts --check    (only reports)
 */
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { calculateBestMove } from "../js/ai-core.ts";
import type { Game } from "../js/game.ts";
import { Hex } from "../js/hex.ts";
import {
  findAllImmediateMatingMoves,
  reconstructGameFromHash,
  type Puzzle,
  type PuzzleAlternative,
  type PuzzleStep,
} from "../js/puzzle.ts";
import type { IGame } from "../js/types.ts";

const data = JSON.parse(readFileSync("puzzles.json", "utf-8")) as {
  puzzles: Puzzle[];
};

function legalSteps(game: Game): PuzzleStep[] {
  return game
    .getAlivePieces()
    .filter((p) => p.faction === game.currentFaction)
    .flatMap((p) => {
      const { moves, attacks } = game.getLegalMoves(p);
      return [...moves, ...attacks].map((h) => ({
        pieceId: p.id,
        to: { q: h.q, r: h.r },
      }));
    });
}

function after(puzzle: Puzzle, steps: PuzzleStep[]): Game {
  const game = reconstructGameFromHash(puzzle.fen)!;
  for (const step of steps) {
    const piece = game.pieces.find((p) => p.id === step.pieceId)!;
    game.handleCellClick(piece.pos);
    game.handleCellClick(new Hex(step.to.q, step.to.r));
    if (game.pendingPromotion) game.completePromotion("queen");
  }
  return game;
}

/** The replies that keep the game going, or null if one of them escapes. */
function forcedReplies(puzzle: Puzzle, first: PuzzleStep): PuzzleStep[] | null {
  const game = after(puzzle, [first]);
  if (game.eliminatedFactions.has(puzzle.faction)) return null;
  const open: PuzzleStep[] = [];
  for (const reply of legalSteps(game)) {
    const next = after(puzzle, [first, reply]);
    if (next.eliminatedFactions.has(puzzle.faction)) return null;
    // The defender's king ran into its own end: that is a win, too.
    if ((next.state as string) === "game_over") continue;
    if (findAllImmediateMatingMoves(next).length === 0) return null;
    open.push(reply);
  }
  return open;
}

const same = (a: PuzzleStep, b: PuzzleStep) =>
  a.pieceId === b.pieceId && a.to.q === b.to.q && a.to.r === b.to.r;

function analyse(puzzle: Puzzle): {
  forced: boolean;
  alternatives: PuzzleAlternative[];
} {
  const main = puzzle.solution[0]!;
  const alternatives: PuzzleAlternative[] = [];
  for (const first of legalSteps(after(puzzle, []))) {
    if (same(first, main)) continue;
    const replies = forcedReplies(puzzle, first);
    if (!replies || replies.length === 0) continue;
    const game = after(puzzle, [first]);
    const best = calculateBestMove(game as IGame, game.currentFaction);
    const choice = best && {
      pieceId: best.piece.id,
      to: { q: best.target.q, r: best.target.r },
    };
    const reply = replies.find((r) => choice && same(r, choice)) ?? replies[0]!;
    alternatives.push({ ...first, reply });
  }
  const replies = forcedReplies(puzzle, main);
  return { forced: !!replies && replies.length > 0, alternatives };
}

const twoMovers = data.puzzles.filter((p) => p.mateIn === 2);
const shard = process.argv.find((a) => a.startsWith("--shard="));
if (shard) {
  const [k, n] = shard.slice(8).split("/").map(Number);
  twoMovers.forEach((p, i) => {
    if (i % n! === k) console.log(JSON.stringify({ id: p.id, ...analyse(p) }));
  });
} else {
  const n = Math.min(twoMovers.length, Math.max(1, availableParallelism() - 4));
  const parts = await Promise.all(
    Array.from(
      { length: n },
      (_, k) =>
        new Promise<string>((resolve, reject) => {
          const child = spawn(
            process.execPath,
            [...process.execArgv, process.argv[1]!, `--shard=${k}/${n}`],
            { stdio: ["ignore", "pipe", "ignore"] },
          );
          let out = "";
          child.stdout.on("data", (d) => (out += d));
          child.on("close", (code) =>
            code === 0
              ? resolve(out)
              : reject(new Error(`shard ${k}: ${code}`)),
          );
        }),
    ),
  );
  const found = new Map(
    parts
      .join("")
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const r = JSON.parse(line) as { id: string } & ReturnType<
          typeof analyse
        >;
        return [r.id, r] as const;
      }),
  );
  for (const p of twoMovers) {
    const r = found.get(p.id)!;
    if (!r.forced) console.log(`${p.id}: the main line is not forced`);
    delete p.alternatives;
    if (r.alternatives.length > 0) p.alternatives = r.alternatives;
    // Only one right first move: that is what makes a puzzle hard.
    p.difficulty = p.alternatives ? "medium" : "hard";
  }
  const withOthers = twoMovers.filter((p) => p.alternatives).length;
  console.log(`${withOthers} of ${twoMovers.length} have other first moves`);
  if (!process.argv.includes("--check")) {
    writeFileSync("puzzles.json", JSON.stringify(data, null, 2) + "\n");
  }
}

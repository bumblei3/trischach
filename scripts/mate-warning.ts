/**
 * Does the mate warning help? One simulated human (random moves mixed into the
 * engine's) against two engines. With --warn=1 the human takes a warned move
 * back and picks again among the moves without a warning. --easy=1 switches on
 * "Leichter Einstieg" for the engines.
 *
 *   npx tsx scripts/mate-warning.ts --games=60 --warn=1 --seed=1
 */
import { Game } from "../js/game.ts";
import { generateBoard } from "../js/board.ts";
import {
  calculateBestMove,
  getAllActions,
  greedyBestMove,
  TURN_ORDER,
} from "../js/ai-core.ts";
import { mateThreatAfter } from "../js/mate-danger.ts";
import { calculateSparingMove, sparingChance } from "../js/easy-start.ts";
import type { AIAction, IGame } from "../js/types.ts";

function flag(name: string, fallback: number): number {
  const arg = process.argv.find((a) => a.startsWith(`--${name}=`));
  return arg ? Number(arg.split("=")[1]) : fallback;
}
const games = flag("games", 60);
const warn = flag("warn", 0) === 1;
const easy = flag("easy", 0) === 1;
const humanRandom = flag("human-random", 0.25);
const aiRandom = flag("ai-random", 0);
const seconds = flag("seconds", 1e9);
let seed = flag("seed", 1) * 7919;

function rng(): number {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (a: AIAction[]): AIAction | null =>
  a[Math.floor(rng() * a.length)] ?? null;

const out = {
  games: 0,
  wins: 0,
  draws: 0,
  outEarly: 0,
  outFirst: 0,
  humanMoves: 0,
  warned: 0,
  unavoidable: 0,
  matedAfterWarning: 0,
  outNoWarning: 0,
  byNext: 0,
  slowestMs: 0,
};
const started = Date.now();
for (let i = 0; i < games && Date.now() - started < seconds * 1000; i++) {
  const human = TURN_ORDER[i % 3]!;
  const game = new Game();
  game.init(generateBoard(), TURN_ORDER[Math.floor(i / 3) % 3]!, 6);
  let own = 0;
  let last: "" | "warned" | "clean" = "";
  let humanOutFirst = false;
  for (let ply = 0; ply < 400 && game.state !== "game_over"; ply++) {
    const f = game.currentFaction;
    const g = game as unknown as IGame;
    let move: AIAction | null;
    if (f === human) {
      const all = getAllActions(g, f);
      const random = rng() < humanRandom;
      move = random ? pick(all) : calculateBestMove(g, f);
      if (!move) break;
      const t0 = performance.now();
      const threat = mateThreatAfter(g, move.piece, move.target);
      out.slowestMs = Math.max(out.slowestMs, performance.now() - t0);
      last = threat ? "warned" : "clean";
      if (threat) {
        // Take the move back until one is safe, in the human's own style.
        const left = all.filter((a) => a !== move);
        let safe: AIAction | null = null;
        while (left.length > 0) {
          const next = random ? pick(left) : greedyBestMove(g, f, left);
          if (!next) break;
          if (!mateThreatAfter(g, next.piece, next.target)) {
            safe = next;
            break;
          }
          left.splice(left.indexOf(next), 1);
        }
        if (!safe) out.unavoidable++;
        else {
          out.warned++;
          if (threat === TURN_ORDER[(TURN_ORDER.indexOf(f) + 1) % 3])
            out.byNext++;
          if (warn) {
            move = safe;
            last = "clean";
          }
        }
      }
      own++;
      out.humanMoves++;
    } else {
      move =
        rng() < aiRandom
          ? pick(getAllActions(g, f))
          : easy && rng() < sparingChance(own)
            ? calculateSparingMove(g, f, human)
            : calculateBestMove(g, f);
    }
    if (!move) break;
    game.handleCellClick(move.piece.pos);
    game.handleCellClick(move.target);
    if (game.pendingPromotion) game.completePromotion("queen");
    if (game.eliminatedFactions.has(human)) {
      humanOutFirst = game.eliminatedFactions.size === 1;
      if (f !== human) {
        if (last === "warned") out.matedAfterWarning++;
        else out.outNoWarning++;
      }
      break;
    }
  }
  out.games++;
  const alive = TURN_ORDER.filter((f) => !game.eliminatedFactions.has(f));
  if (game.eliminatedFactions.has(human)) {
    if (own <= 5) out.outEarly++;
    if (humanOutFirst) out.outFirst++;
  } else if (alive.length === 1) out.wins++;
  else out.draws++;
}
console.log(JSON.stringify(out));

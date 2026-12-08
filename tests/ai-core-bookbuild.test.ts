/**
 * ai-core-bookbuild.test.ts — lazy opening-book build via calculateBestMove.
 *
 * This file is intentionally separate (vitest isolates the module
 * registry per file): ai-core's `_bookBuilt` guard only fires the
 * hardcoded dev-line build on the FIRST calculateBestMove call made
 * with a real Game instance (constructor has init()). In every other
 * test file an earlier mock-game call flips the flag through the
 * false branch first, which is why the true branch stayed uncovered.
 */
import { describe, test, expect, vi } from "vitest";
import { Game } from "../js/game.ts";
import { generateBoard, FACTION } from "../js/board.ts";
import { calculateBestMove, getAllActions } from "../js/ai-core.ts";
import { OPENING_BOOK } from "../js/opening-book.ts";

describe("ai-core: lazy opening-book build", () => {
  test("first calculateBestMove with a real Game builds the dev book", () => {
    const g = new Game();
    g.init(generateBoard());
    expect(OPENING_BOOK.size).toBe(0);

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    let mv;
    try {
      mv = calculateBestMove(g, FACTION.FIRE);
    } finally {
      warnSpy.mockRestore();
      logSpy.mockRestore();
    }

    expect(mv).not.toBeNull();
    expect(
      getAllActions(g, FACTION.FIRE).some(
        (a) => a.piece.id === mv!.piece.id && a.target.equals(mv!.target),
      ),
    ).toBe(true);
    // The dev lines augment the (otherwise empty) book on first use.
    expect(OPENING_BOOK.size).toBeGreaterThan(0);
  });
});

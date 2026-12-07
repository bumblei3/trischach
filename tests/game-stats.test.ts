import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  GAME_STATS_KEY,
  loadGameStats,
  recordGameResult,
  resetGameStats,
} from "../js/game-stats";

/** In-memory Storage double. Stubbing via vi.stubGlobal is deterministic —
 * assigning methods onto happy-dom's real localStorage proxy is not (a
 * prototype stub stops applying after the first real setItem call, and
 * instance assignments get swallowed by the proxy in full-suite context). */
function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => map.clear(),
    key: (i: number) => [...map.keys()][i] ?? null,
    get length() {
      return map.size;
    },
    _map: map,
  };
}

beforeEach(() => {
  // Other test files (e.g. main.test.ts) may leave records behind in the
  // shared happy-dom localStorage.
  localStorage.removeItem(GAME_STATS_KEY);
});

describe("game stats", () => {
  it("starts empty", () => {
    const s = loadGameStats();
    expect(s.totalGames).toBe(0);
    expect(s.recent).toEqual([]);
  });

  it("records a win and updates faction counters", () => {
    recordGameResult({
      winner: "fire",
      mode: "manual",
      moves: 40,
      now: new Date("2026-08-24T12:00:00Z"),
    });
    const s = loadGameStats();
    expect(s.totalGames).toBe(1);
    expect(s.winsFire).toBe(1);
    expect(s.manualGames).toBe(1);
    expect(s.manualWins.fire).toBe(1);
    expect(s.recent[0]).toMatchObject({
      winner: "fire",
      mode: "manual",
      moves: 40,
      date: "2026-08-24",
    });
  });

  it("records draws without a manual-wins increment", () => {
    recordGameResult({ winner: null, mode: "auto", moves: 120 });
    const s = loadGameStats();
    expect(s.draws).toBe(1);
    expect(s.autoGames).toBe(1);
    expect(Object.values(s.manualWins).every((v) => v === 0)).toBe(true);
  });

  it("caps the recent list at 500 entries (newest first)", () => {
    for (let i = 0; i < 505; i++) {
      recordGameResult({ winner: "water", mode: "auto", moves: i });
    }
    const s = loadGameStats();
    expect(s.totalGames).toBe(505);
    expect(s.recent.length).toBe(500);
    // newest first
    expect(s.recent[0]?.moves).toBe(504);
  });

  it("survives corrupted storage", () => {
    localStorage.setItem(GAME_STATS_KEY, "{invalid json");
    const s = loadGameStats();
    expect(s.totalGames).toBe(0);
  });

  it("reset clears everything", () => {
    recordGameResult({ winner: "nature", mode: "manual", moves: 10 });
    resetGameStats();
    const s = loadGameStats();
    expect(s.totalGames).toBe(0);
    expect(s.recent.length).toBe(0);
  });

  it("save failures are non-fatal (quota exceeded / private mode)", () => {
    // Replace the whole localStorage global with a throwing fake. (This
    // test previously stubbed Storage.prototype and passed vacuously in
    // the full suite: after the first real setItem call the prototype
    // stub no longer applied, persistence actually worked, and neither
    // catch branch ever ran — see fakeStorage above.)
    const fake = fakeStorage();
    fake.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    vi.stubGlobal("localStorage", fake);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const returned = recordGameResult({
        winner: "fire",
        mode: "auto",
        moves: 5,
      });
      // The RETURNED stats object reflects the recorded game even though
      // persistence failed, and the save catch actually ran.
      expect(returned.totalGames).toBe(1);
      expect(warn).toHaveBeenCalled();
      expect(fake._map.has(GAME_STATS_KEY)).toBe(false);
    } finally {
      vi.unstubAllGlobals();
      warn.mockRestore();
    }
    // Nothing was persisted into the real storage either.
    expect(loadGameStats().totalGames).toBe(0);
  });

  it("reset failures are non-fatal", () => {
    const fake = fakeStorage();
    vi.stubGlobal("localStorage", fake);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      recordGameResult({ winner: "fire", mode: "auto", moves: 1 });
      expect(loadGameStats().totalGames).toBe(1);

      fake.removeItem = () => {
        throw new Error("QuotaExceededError");
      };
      expect(() => resetGameStats()).not.toThrow();
      expect(warn).toHaveBeenCalled();
      // The removal really failed, so the entry is still there.
      expect(loadGameStats().totalGames).toBe(1);
    } finally {
      vi.unstubAllGlobals();
      warn.mockRestore();
    }
  });

  it("drops malformed recent entries on load instead of crashing", () => {
    // Simulate a hand-edited/corrupted entry sneaking into the recent list.
    localStorage.setItem(
      GAME_STATS_KEY,
      JSON.stringify({
        totalGames: 1,
        recent: [
          { date: "2026-08-24", mode: "auto", winner: "fire", moves: 12 },
          { garbage: true },
          null,
          { date: 42, mode: "auto", moves: 3 }, // wrong date type
          { date: "2026-08-23", mode: "bogus-mode", moves: 3 }, // invalid mode
        ],
      }),
    );
    const s = loadGameStats();
    expect(s.recent.length).toBe(1);
    expect(s.recent[0]).toMatchObject({ date: "2026-08-24", moves: 12 });
  });
});

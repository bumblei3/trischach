import {
  expect,
  test,
  describe,
  beforeEach,
  vi,
  afterEach,
  beforeAll,
} from "vitest";
import fs from "fs";
import path from "path";
import type { Hex } from "../js/hex.ts";
type HexType = Hex;

// Read index.html to inject into the test DOM. happy-dom provides DOMParser,
// so we parse + extract the body and strip <script> tags via the DOM API
// (no regex-based HTML filtering, which CodeQL flags as unsafe).
// eslint-disable-next-line no-undef
const htmlPath = path.resolve(__dirname, "../index.html");
const htmlContent = fs.readFileSync(htmlPath, "utf-8");
const doc = new DOMParser().parseFromString(htmlContent, "text/html");
doc.querySelectorAll("script, link").forEach((s) => s.remove());
const bodyHTML = doc.body.innerHTML;

// Mock fetch globally BEFORE any module loads (happy-dom SyncFetch uses this)
const fetchMock = vi.hoisted(() => {
  const originalFetch = globalThis.fetch;
  return {
    originalFetch,
    mockFn: async (
      url: string | URL | Request,
      opts?: RequestInit,
    ): Promise<Response> => {
      if (typeof url === "string" && url.startsWith("http://localhost:3000/")) {
        const filePath = url.replace("http://localhost:3000/", "");
        let content = "";
        try {
          content = fs.readFileSync(`./${filePath}`, "utf8");
        } catch (e) {
          content = "";
        }
        const mime = filePath.endsWith(".css")
          ? "text/css"
          : filePath.endsWith(".js")
            ? "application/javascript"
            : "text/plain";
        return new Response(content, { headers: { "Content-Type": mime } });
      }
      // Any other localhost:3000 URL (e.g. opening-book.learned.json,
      // stray css) — answer with empty content instead of falling
      // through to the real fetch, which would 404 and surface as
      // an uncaught DOMException in the suite.
      return new Response("", { headers: { "Content-Type": "text/plain" } });
    },
  };
});

beforeAll(() => {
  vi.stubGlobal("fetch", fetchMock.mockFn);
});

// Typed helper to read DOM elements (getElementById returns T | null).
function byId(id: string): HTMLElement {
  return document.getElementById(id) as HTMLElement;
}

const LEARN_STATE_KEY = "trischach-auto-battle-learn-state";

/** Interrupted learning run: three short games, fire won the finished ones. */
function learnState({ completedGames }: { completedGames: number }): string {
  return JSON.stringify({
    isRunning: true,
    games: 3,
    completedGames,
    depth: 1,
    maxMoves: 5,
    personalities: ["balanced"],
    personalitiesOrder: ["balanced", "balanced", "balanced"],
    stats: { fire: completedGames, water: 0, nature: 0, draws: 0 },
  });
}

// Async-init deterministisch abwarten: Die Init-Kette (Settings +
// Opening-Book-Fetch) braucht reale Event-Loop-Turns; unter CI-Last
// (parallele Runs desselben SHA) reichten 200 Fake-Timer-Schritte
// einmal nicht — der Rotate-Test wurde rot, obwohl der Code korrekt
// war. Die Schleife läuft immer nur bis zur Bedingung; das hohe Cap
// ist nur die Notbremse gegen Hänger, kein fester Flush.
async function waitForInitCondition(cond: () => boolean): Promise<void> {
  for (let i = 0; i < 5000 && !cond(); i++) {
    await vi.advanceTimersByTimeAsync(10);
  }
}

describe("Main UI & Events", () => {
  beforeEach(() => {
    document.body.innerHTML = bodyHTML;
    vi.resetModules(); // Ensure main.ts runs cleanly each time

    // Control ALL timers (main.ts registers real setTimeout/setInterval for
    // auto-battle, combat resolution, replay, puzzle, toasts). With fake
    // timers no callback can leak across tests or fire after the suite ends
    // (which previously crashed the run with a null.classList error).
    // Date and performance stay real: the engine's search deadline reads
    // them, and with a frozen clock a search never times out (621 s in CI).
    vi.useFakeTimers({
      toFake: [
        "setTimeout",
        "clearTimeout",
        "setInterval",
        "clearInterval",
        "setImmediate",
        "clearImmediate",
        "requestAnimationFrame",
        "cancelAnimationFrame",
      ],
    });

    // Mock AudioContext
    const mockOsc = {
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
      frequency: {
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
      type: "sine" as OscillatorType,
    };
    const mockGain = {
      connect: vi.fn(),
      gain: {
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
        linearRampToValueAtTime: vi.fn(),
      },
    };

    globalThis.AudioContext = vi.fn().mockImplementation(function (this: any) {
      return {
        createOscillator: () => mockOsc,
        createGain: () => mockGain,
        destination: {},
        currentTime: 100,
      } as unknown as AudioContext;
    });
    (globalThis.AudioContext as unknown as { prototype?: object }).prototype = {
      state: "running",
      resume: vi.fn(),
    } as any;
  });

  afterEach(() => {
    // Clear any pending timers and restore the real timer implementation so
    // later tests (and the harness) are not left in a fake-timer context.
    // We do NOT blank document.body here: main.ts registers timers that may
    // fire during teardown, and removing the DOM would make them throw. The
    // next beforeEach rebuilds the body from bodyHTML anyway.
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  test("UI initializes correctly on load", async () => {
    await import("../js/main.ts");

    const svg = byId("board-svg");
    expect(svg.querySelectorAll(".hex-polygon").length).toBeGreaterThan(0);

    const turnEl = byId("turn-indicator");
    expect(turnEl.textContent).toContain("Feuer");
  });

  test("Board rotate button applies rotation", async () => {
    await import("../js/main.ts");
    const rotateBtn = byId("rotate-btn");
    const svg = byId("board-svg");

    rotateBtn.click();
    expect(svg.style.transform).toBe("rotate(120deg)");
    rotateBtn.click();
    expect(svg.style.transform).toBe("rotate(240deg)");
  });

  test("corrupt persisted settings are sanitized instead of poisoning the UI", async () => {
    // A hand-edited or truncated settings blob must not permanently break
    // rotation (NaN + 120 stays NaN), the depth label, or the personality
    // select. loadSettings merges over defaults but never validated types.
    localStorage.setItem(
      "trischach-settings",
      JSON.stringify({
        boardRotation: "abc",
        aiDepth: 2,
        aiPersonality: "tactical",
        rpsEnabled: "yes",
      }),
    );
    await import("../js/main.ts");
    const svg = byId("board-svg");
    // Wait until applySettings provably ran: the depth label only flips to
    // "KI: Mittel" (seeded depth 2) once the async init chain loaded the
    // settings. The HTML default label is already "KI: Schwer", so a fixed
    // microtask flush races the chain and can pass vacuously.
    const label = byId("depth-label");
    await waitForInitCondition(() => label.textContent === "KI: Mittel");
    expect(label.textContent).toBe("KI: Mittel");
    // Valid seeded values survive sanitization untouched.
    const personality = byId("personality-select") as HTMLSelectElement;
    expect(personality.value).toBe("tactical");

    // Rotation recovered from the sanitized 0: one click advances to 120.
    // (With the poisoned NaN this stayed "" — NaN + 120 is NaN forever.)
    byId("rotate-btn").click();
    expect(svg.style.transform).toBe("rotate(120deg)");
  });

  test("rotate continues from the persisted rotation after reload", async () => {
    localStorage.setItem(
      "trischach-settings",
      JSON.stringify({ boardRotation: 240 }),
    );
    await import("../js/main.ts");
    // Flush the async init chain (opening-book fetch -> applySettings)
    // until the persisted rotation is actually visible.
    const svg0 = byId("board-svg");
    await waitForInitCondition(() => svg0.style.transform === "rotate(240deg)");

    const svg = byId("board-svg");
    expect(svg.style.transform).toBe("rotate(240deg)");

    byId("rotate-btn").click();
    // 240 + 120 = 360 — NOT a restart from a shadow variable's 0 (the
    // handler used to declare its own currentBoardRotation, so the
    // first click after reload jumped 240 -> 120 and saved that).
    expect(svg.style.transform).toBe("rotate(360deg)");
    const saved = JSON.parse(
      localStorage.getItem("trischach-settings") ?? "{}",
    ) as { boardRotation?: number };
    expect(saved.boardRotation).toBe(360);
  });

  test("Auto Battle toggle button", async () => {
    await import("../js/main.ts");
    const autoBattleBtn = byId("auto-battle-btn");

    autoBattleBtn.click();
    expect(autoBattleBtn.classList.contains("active")).toBe(true);

    vi.advanceTimersByTime(500);

    autoBattleBtn.click();
    expect(autoBattleBtn.classList.contains("active")).toBe(false);
  });

  test("auto-battle result arriving after restart is not applied to the fresh game", async () => {
    await import("../js/main.ts");
    byId("auto-battle-btn").click();
    // Fire the 400ms auto-move timer. The callback suspends at its first
    // await (dynamic opening-book import) — the search is "in flight".
    vi.advanceTimersByTime(400);
    // Restart while the search is in flight.
    byId("restart-btn").click();
    // Let the pending search settle (worker fallback timer included).
    await vi.advanceTimersByTimeAsync(20000);

    // The stale result must not be applied to the fresh game: no moves
    // logged, fresh-game status, auto-battle stays off.
    expect(byId("move-log").querySelectorAll("button").length).toBe(0);
    expect(byId("status").textContent).toContain("Wähle eine Figur");
    expect(byId("auto-battle-btn").classList.contains("active")).toBe(false);
  });

  test("auto-battle learning run finishes and reports the max-moves draw", async () => {
    localStorage.setItem(
      "trischach-settings",
      JSON.stringify({
        abGames: 1,
        abDepth: 1,
        abMaxMoves: 5,
        abPersonalities: ["balanced"],
        aiDepth: 2,
        aiPersonality: "defensive",
      }),
    );
    await import("../js/main.ts");
    // Wait until applySettings provably ran (depth label flips to the
    // seeded "KI: Mittel") — otherwise the init chain and the learning
    // handler race over the shared engine config and the init side wins.
    const label = byId("depth-label");
    await waitForInitCondition(() => label.textContent === "KI: Mittel");
    expect(label.textContent).toBe("KI: Mittel");
    byId("run-auto-battle-learning").click();
    await vi.advanceTimersByTimeAsync(60000);

    const result = byId("ab-result");
    expect(result.textContent).toContain("Fertig! 1 Spiele gespielt");
    expect(result.textContent).toContain("Unentschieden: 1");

    // The learning run reconfigures the shared main-thread engine
    // (its own depth/personality) — the user's settings must be intact
    // afterwards, or solo moves silently play with learning config.
    const ai = await import("../js/ai.ts");
    expect(ai.getAIDepth()).toBe(2);
    expect(ai.getPersonality()).toBe("defensive");
  });

  test("corrupt learn state is repaired on resume instead of wedging", async () => {
    // stats:null used to crash inside playGame's setTimeout chain
    // (stats.draws++ on null) and the run's promise never resolved.
    localStorage.setItem(
      "trischach-auto-battle-learn-state",
      JSON.stringify({
        isRunning: true,
        games: 1,
        completedGames: 0,
        depth: 1,
        maxMoves: 5,
        personalities: ["balanced"],
        personalitiesOrder: ["balanced"],
        stats: null,
      }),
    );
    await import("../js/main.ts");

    const resumeBtn = byId("resume-auto-battle-learning") as HTMLButtonElement;
    expect(resumeBtn.style.display).toBe("inline-block");
    resumeBtn.click();
    await vi.advanceTimersByTimeAsync(60000);

    expect(byId("ab-result").textContent).toContain(
      "Fortgesetzt & abgeschlossen",
    );
    expect(byId("ab-result").textContent).toContain("Unentschieden: 1");
  });

  test("learned data is stored after every game, not only at the end", async () => {
    const LEARNED_KEY = "trischach-opening-book-learned";
    localStorage.removeItem(LEARNED_KEY);
    localStorage.setItem(
      "trischach-settings",
      JSON.stringify({
        abGames: 50,
        abDepth: 1,
        abMaxMoves: 5,
        abPersonalities: ["balanced"],
        aiDepth: 2,
      }),
    );
    try {
      await import("../js/main.ts");
      const label = byId("depth-label");
      await waitForInitCondition(() => label.textContent === "KI: Mittel");
      byId("run-auto-battle-learning").click();
      await waitForInitCondition(
        () => localStorage.getItem(LEARN_STATE_KEY) !== null,
      );

      // Mid-run, as if the page were reloaded now.
      const state = JSON.parse(localStorage.getItem(LEARN_STATE_KEY)!);
      expect(state.completedGames).toBeLessThan(50);
      const learned = JSON.parse(localStorage.getItem(LEARNED_KEY) ?? "{}");
      const visits = Object.values(
        (learned.positions ?? {}) as Record<string, { visits: number }[]>,
      )
        .flat()
        .reduce((sum, v) => sum + v.visits, 0);
      expect(visits).toBeGreaterThan(0);
    } finally {
      vi.clearAllTimers();
      localStorage.removeItem(LEARN_STATE_KEY);
      localStorage.removeItem(LEARNED_KEY);
    }
  });

  test("resumed learning run keeps earlier results and plays only the rest", async () => {
    localStorage.setItem(LEARN_STATE_KEY, learnState({ completedGames: 2 }));
    await import("../js/main.ts");
    byId("resume-auto-battle-learning").click();
    await vi.advanceTimersByTimeAsync(60000);

    const text = byId("ab-result").textContent;
    expect(text).toContain("3 Spiele insgesamt");
    // Two stored fire wins plus the one max-moves draw played now.
    expect(text).toContain("Feuer: 2");
    expect(text).toContain("Unentschieden: 1");
    expect(byId("ab-progress-text").textContent).toContain("3");
    expect(localStorage.getItem(LEARN_STATE_KEY)).toBeNull();
    expect(byId("run-auto-battle-learning").style.display).toBe("inline-block");
    expect(byId("resume-auto-battle-learning").style.display).toBe("none");
  });

  test.each([
    { button: "run-auto-battle-learning", keepsState: false },
    { button: "resume-auto-battle-learning", keepsState: true },
  ])(
    "engine failure during $button is reported, saved state kept: $keepsState",
    async ({ button, keepsState }) => {
      vi.doMock("../js/ai-core.ts", async (importOriginal) => ({
        ...(await importOriginal<typeof import("../js/ai-core.ts")>()),
        calculateBestMove: () => {
          throw new Error("engine kaputt");
        },
      }));
      const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        localStorage.setItem(
          LEARN_STATE_KEY,
          learnState({ completedGames: 2 }),
        );
        await import("../js/main.ts");
        const btn = byId(button) as HTMLButtonElement;
        btn.click();
        await vi.advanceTimersByTimeAsync(1000);

        expect(byId("ab-result").textContent).toContain("engine kaputt");
        expect(byId("ab-progress").style.display).toBe("none");
        expect(btn.disabled).toBe(false);
        // The retry needs a visible button (both used to stay hidden).
        if (keepsState) expect(btn.style.display).toBe("inline-block");
        // A failed resume can be retried; a failed fresh run starts over.
        expect(localStorage.getItem(LEARN_STATE_KEY) !== null).toBe(keepsState);
      } finally {
        errorLog.mockRestore();
        vi.doUnmock("../js/ai-core.ts");
        localStorage.removeItem(LEARN_STATE_KEY);
      }
    },
  );

  test("persisted auto-battle resumes after reload instead of zombifying", async () => {
    localStorage.setItem(
      "trischach-settings",
      JSON.stringify({ autoBattle: true }),
    );
    await import("../js/main.ts");
    const btn = byId("auto-battle-btn");
    // Wait until applySettings ran (button shows the active state).
    await waitForInitCondition(() => btn.classList.contains("active"));
    expect(btn.classList.contains("active")).toBe(true);

    // The persisted active state must actually PLAY, not just claim to:
    // before the fix no auto-move timer was ever scheduled after reload.
    // (Advance in 450ms steps until the first move lands — a fixed long
    // advance would play dozens of full searches in real CPU time.)
    const log = byId("move-log");
    for (
      let i = 0;
      i < 200 && log.querySelectorAll("button").length === 0;
      i++
    ) {
      await vi.advanceTimersByTimeAsync(450);
    }
    expect(log.querySelectorAll("button").length).toBeGreaterThan(0);
    // Don't leak the seeded active state into later tests in this file.
    localStorage.removeItem("trischach-settings");
  });

  test("undo during an in-flight auto-battle search does not kill the loop", async () => {
    await import("../js/main.ts");
    byId("auto-battle-btn").click();
    const log = byId("move-log");
    // Wait for the first auto move to land.
    for (
      let i = 0;
      i < 200 && log.querySelectorAll("button").length === 0;
      i++
    ) {
      await vi.advanceTimersByTimeAsync(450);
    }
    expect(log.querySelectorAll("button").length).toBeGreaterThan(0);

    // Fire the next 400ms tick so the following search is in flight
    // (callback suspended at its first await), then undo.
    vi.advanceTimersByTime(400);
    byId("undo-btn").click();
    const afterUndo = log.querySelectorAll("button").length;

    // The auto-battle loop must resume and log another move — before the
    // fix the dropped stale result silently ended the chain while the
    // button still claimed to be running.
    for (
      let i = 0;
      i < 200 && log.querySelectorAll("button").length <= afterUndo;
      i++
    ) {
      await vi.advanceTimersByTimeAsync(450);
    }
    expect(log.querySelectorAll("button").length).toBeGreaterThan(afterUndo);
  });

  test("Escape closes the tutorial permanently, but only when it is open", async () => {
    localStorage.removeItem("trischach-tutorial-done");
    await import("../js/main.ts");
    const overlay = byId("tutorial-overlay");

    // Escape without an open tutorial must NOT mark it done.
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    expect(localStorage.getItem("trischach-tutorial-done")).toBeNull();

    // Open the tutorial and dismiss it with Escape: that is a skip and
    // must persist, otherwise it reappears on every load.
    byId("tutorial-btn").click();
    expect(overlay.classList.contains("visible")).toBe(true);
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    expect(overlay.classList.contains("visible")).toBe(false);
    expect(localStorage.getItem("trischach-tutorial-done")).toBe("1");
  });

  test("blocked localStorage does not break init or the dark-mode toggle", async () => {
    const throwingStorage = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("SecurityError");
      },
      removeItem: () => {},
      clear: () => {},
      key: () => null,
      length: 0,
    };
    vi.stubGlobal("localStorage", throwingStorage);
    try {
      // Import + initEventListeners must survive storage access throwing:
      // every other storage consumer in main.ts is guarded, dark mode
      // was the outlier (its load runs mid-wiring and would abort the
      // skin/tutorial setup that follows it).
      await import("../js/main.ts");
      expect(document.documentElement.getAttribute("data-theme")).toBeNull();

      // Toggling still flips the theme even though persisting fails.
      byId("darkmode-btn").click();
      expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test("opening-book stats survive blocked storage (compiled stats still shown)", async () => {
    const throwingStorage = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("SecurityError");
      },
      removeItem: () => {
        throw new Error("SecurityError");
      },
      clear: () => {},
      key: () => null,
      length: 0,
    };
    vi.stubGlobal("localStorage", throwingStorage);
    vi.stubGlobal("confirm", () => true);
    try {
      await import("../js/main.ts");
      const obPositions = byId("ob-positions");
      await waitForInitCondition(() =>
        /^\d+$/.test(obPositions.textContent?.trim() ?? ""),
      );
      // Compiled stats rendered despite blocked storage...
      expect(obPositions.textContent).toMatch(/^\d+$/);
      // ...and the learned count falls back to 0 instead of "Fehler".
      expect(byId("ob-learned").textContent).toBe("0");

      // Export under blocked storage reports "no data" instead of throwing.
      byId("ob-export-learned").click();
      expect(byId("puzzle-hint-toast").textContent).toContain(
        "Keine gelernten Daten",
      );

      // Reset under blocked storage: guarded removeItem, honest toast.
      byId("ob-reset-learned").click();
      expect(byId("puzzle-hint-toast").textContent).toContain("fehlgeschlagen");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test("exactly one file input exists after init", async () => {
    await import("../js/main.ts");
    // A dead module-level duplicate used to shadow the functional
    // input created in initEventListeners (the load handler listens
    // on the latter; the former was never wired to anything).
    expect(document.querySelectorAll('input[type="file"]')).toHaveLength(1);
  });

  test("Neustart beendet den Replay-Modus (Controls weg, Controller gelöscht)", async () => {
    await import("../js/main.ts");
    // Vorgeladene Replay-Partie simulieren: Leiste sichtbar + Controller
    // gesetzt (Zustand nach showReplayControls + TSPN-Load).
    const controls = byId("replay-controls");
    controls.style.display = "flex";
    const next = vi.fn();
    const win = window as unknown as { replayController?: unknown };
    win.replayController = { next };

    byId("restart-btn").click();

    // Der frische Spielstand darf nicht im Replay-Modus stecken: eine
    // sichtbare Leiste blockierte über soloUiBlocked() die Solo-KI
    // dauerhaft, ein alter Controller würde weiter in die frische
    // Partie steppen.
    expect(controls.style.display).toBe("none");
    expect(win.replayController).toBeUndefined();

    // Ein (programmatischer) Klick auf die versteckten Replay-Buttons
    // darf weder werfen noch den alten Controller anstoßen.
    byId("replay-next").click();
    expect(next).not.toHaveBeenCalled();
  });

  test("Restart button resets the game", async () => {
    await import("../js/main.ts");
    const restartBtn = byId("restart-btn");
    const moveLogEl = byId("move-log");

    moveLogEl.innerHTML = "<div>Fake Move</div>";
    restartBtn.click();

    expect(moveLogEl.innerHTML).toBe("");
    const statusEl = byId("status");
    expect(statusEl.textContent).toContain("Wähle eine Figur");
  });

  test("Toggles for RPS and Sound", async () => {
    await import("../js/main.ts");
    const rpsToggle = byId("rps-toggle") as HTMLInputElement;
    const soundToggle = byId("sound-toggle") as HTMLInputElement;
    const rpsInfoEl = byId("rps-info");

    rpsToggle.checked = false;
    rpsToggle.dispatchEvent(new Event("change"));
    expect(rpsInfoEl.classList.contains("rps-inactive")).toBe(true);

    soundToggle.checked = false;
    soundToggle.dispatchEvent(new Event("change"));
  });

  test("Simulate gameplay clicks (move and combat)", async () => {
    await import("../js/main.ts");
    const pieces = document.querySelectorAll(".piece");
    expect(pieces.length).toBeGreaterThan(0);

    // Auto Battle triggers a move and potentially combat
    const autoBattleBtn = byId("auto-battle-btn");
    autoBattleBtn.click();

    // Fast forward to trigger AI move
    vi.advanceTimersByTime(500);

    // If it was a combat, the overlay should be visible
    const combatOverlay = byId("combat-overlay");
    if (combatOverlay.classList.contains("visible")) {
      const stopBtn = document.getElementById("stop-auto-combat");
      if (stopBtn) stopBtn.click(); // Stop auto battle during combat

      // Fast forward past combat animation
      vi.advanceTimersByTime(2500);
      expect(combatOverlay.classList.contains("visible")).toBe(false);
    }
  });

  test("Auto Battle can be stopped during combat animation", async () => {
    await import("../js/main.ts");

    // Force auto battle on
    const autoBattleBtn = byId("auto-battle-btn");
    autoBattleBtn.click();

    // We can't easily trigger showCombat because it's private, but enabling
    // auto-battle and advancing timers must not throw.
    vi.advanceTimersByTime(500);

    autoBattleBtn.click();
    expect(autoBattleBtn.classList.contains("active")).toBe(false);
  });

  test("Combat resolution callback cleans up DOM without throwing", async () => {
    // Regression guard for the null.classList crash in main.ts: the delayed
    // combat-resolution callback must tolerate a missing #combat-overlay and
    // still update the board when the element is present.
    await import("../js/main.ts");
    const { game, renderer } = await import("../js/main.ts");
    const { PIECE_TYPE, Piece } = await import("../js/pieces.ts");
    const { FACTION } = await import("../js/board.ts");
    const { Hex } = await import("../js/hex.ts");

    // Case 1: overlay present — combat resolution runs and clears it.
    const firePawn = new Piece(PIECE_TYPE.PAWN, FACTION.FIRE, new Hex(0, 0));
    const waterPawn = new Piece(PIECE_TYPE.PAWN, FACTION.WATER, new Hex(0, 1));
    const waterKing = new Piece(PIECE_TYPE.KING, FACTION.WATER, new Hex(0, 2));
    game.pieces = [firePawn, waterPawn, waterKing];
    game._rebuildOccupiedMap();
    game.state = "select_piece";
    game.currentFactionIdx = 0; // Fire

    const autoBattleBtn = byId("auto-battle-btn");
    if (!autoBattleBtn.classList.contains("active")) autoBattleBtn.click();

    const click = (h: HexType) => renderer.onCellClick!(h, undefined as never);
    click(firePawn.pos);
    click(waterPawn.pos);

    // showCombat timeout is 2200ms — must resolve without throwing even though
    // the combat-overlay element exists in the injected DOM.
    expect(() => vi.advanceTimersByTime(2500)).not.toThrow();

    autoBattleBtn.click(); // stop auto battle
  });

  test("combat overlay renders in English when English is persisted", async () => {
    localStorage.setItem("trischach-language", "en");
    const w = window as unknown as { confirm?: unknown };
    const origConfirm = w.confirm;
    const confirmArgs: string[] = [];
    w.confirm = (msg: string) => {
      confirmArgs.push(msg);
      return true;
    };
    try {
      await import("../js/main.ts");
      const { game, renderer } = await import("../js/main.ts");
      const { PIECE_TYPE, Piece } = await import("../js/pieces.ts");
      const { FACTION } = await import("../js/board.ts");
      const { Hex } = await import("../js/hex.ts");

      const fireQueen = new Piece(
        PIECE_TYPE.QUEEN,
        FACTION.FIRE,
        new Hex(0, 0),
      );
      const waterPawn = new Piece(
        PIECE_TYPE.PAWN,
        FACTION.WATER,
        new Hex(0, 1),
      );
      const waterKing = new Piece(
        PIECE_TYPE.KING,
        FACTION.WATER,
        new Hex(0, 2),
      );
      game.pieces = [fireQueen, waterPawn, waterKing];
      game._rebuildOccupiedMap();
      game.state = "select_piece";
      game.currentFactionIdx = 0; // Fire

      const click = (h: HexType) =>
        renderer.onCellClick!(h, undefined as never);
      click(fireQueen.pos);
      click(waterPawn.pos);

      // Fire vs Water is an RPS disadvantage: the defender wins.
      expect(byId("combat-overlay").textContent).toContain("fends it off");
      expect(confirmArgs[0]).toContain("Attack anyway?");
    } finally {
      if (origConfirm === undefined) delete w.confirm;
      else w.confirm = origConfirm;
      localStorage.removeItem("trischach-language");
    }
  });

  test("UI responds to game over state", async () => {
    await import("../js/main.ts");
    const statusEl = byId("status");
    const { game, renderer } = await import("../js/main.ts");
    const { FACTION } = await import("../js/board.ts");

    // Simulate game over state
    game.state = "game_over";

    // Trigger game over UI via a mock combat result
    // We can directly call the exported renderer/game or just mock the state
    // To trigger showCombat with result.gameOver:
    const { Hex } = await import("../js/hex.ts");
    const { PIECE_TYPE, Piece } = await import("../js/pieces.ts");

    game.pieces = []; // Clear board
    const fireQueen = new Piece(PIECE_TYPE.QUEEN, FACTION.FIRE, new Hex(0, 0));
    const waterKing = new Piece(PIECE_TYPE.KING, FACTION.WATER, new Hex(0, 1));
    game.pieces = [fireQueen, waterKing];
    game._rebuildOccupiedMap();
    game.eliminatedFactions.add(FACTION.NATURE);

    // Execute attack
    game.state = "select_piece";
    game.rpsEnabled = false;
    game.currentFactionIdx = 0; // Fire

    const click = (h: HexType) => renderer.onCellClick!(h, undefined as never);
    click(fireQueen.pos);
    click(waterKing.pos);

    // Fast-forward showCombat timeout (2200ms)
    vi.advanceTimersByTime(2500);

    expect(statusEl.textContent).toContain("gewonnen!");

    // Test AI returning no valid moves (Line 138-141)
    // We can clear all pieces, so AI has no moves
    game.pieces = [];
    game._rebuildOccupiedMap();
    const autoBattleBtn = byId("auto-battle-btn");
    autoBattleBtn.click(); // Turn on auto battle
    vi.advanceTimersByTime(500); // trigger AutoMove

    expect(game.state).toBe("game_over");

    autoBattleBtn.click(); // stop auto battle
  });

  test("Auto Battle triggers a normal move", async () => {
    await import("../js/main.ts");
    const { game } = await import("../js/main.ts");
    const { PIECE_TYPE, Piece } = await import("../js/pieces.ts");
    const { FACTION } = await import("../js/board.ts");
    const { Hex } = await import("../js/hex.ts");

    // Give AI a piece that can move but NOT attack
    const pawn = new Piece(PIECE_TYPE.PAWN, FACTION.FIRE, new Hex(0, 5));
    game.pieces = [pawn];
    game._rebuildOccupiedMap();
    game.state = "select_piece";
    game.currentFactionIdx = 0; // Fire

    const movesBefore = game.moveHistory.length;
    const posBefore = pawn.pos.key;

    const autoBattleBtn = byId("auto-battle-btn");
    if (!autoBattleBtn.classList.contains("active")) {
      autoBattleBtn.click();
    }

    // Advance past the auto-move timer (500ms in main.ts).
    // Use the async variant: triggerAutoMove awaits import()/worker
    // promises, which only flush under fake timers via the *Async API.
    await vi.advanceTimersByTimeAsync(500);

    // Auto Battle must have actually moved the pawn (new history entry +
    // position changed), not just toggled the button.
    expect(game.moveHistory.length).toBeGreaterThan(movesBefore);
    expect(pawn.pos.key).not.toBe(posBefore);

    autoBattleBtn.click(); // stop auto battle
  });

  test("Auto Battle continues after non-game-over combat", async () => {
    await import("../js/main.ts");
    const { game, renderer } = await import("../js/main.ts");
    const { PIECE_TYPE, Piece } = await import("../js/pieces.ts");
    const { FACTION } = await import("../js/board.ts");
    const { Hex } = await import("../js/hex.ts");

    // Set up a combat that does NOT end the game
    const firePawn = new Piece(PIECE_TYPE.PAWN, FACTION.FIRE, new Hex(0, 0));
    const waterPawn = new Piece(PIECE_TYPE.PAWN, FACTION.WATER, new Hex(0, 1));
    const waterKing = new Piece(PIECE_TYPE.KING, FACTION.WATER, new Hex(0, 2)); // King stays alive
    game.pieces = [firePawn, waterPawn, waterKing];
    game._rebuildOccupiedMap();
    game.state = "select_piece";
    game.currentFactionIdx = 0; // Fire

    // Turn on auto battle
    const autoBattleBtn = byId("auto-battle-btn");
    if (!autoBattleBtn.classList.contains("active")) {
      autoBattleBtn.click();
    }

    // Trigger combat manually via renderer to force showCombat
    const click = (h: HexType) => renderer.onCellClick!(h, undefined as never);
    click(firePawn.pos);
    click(waterPawn.pos);

    // showCombat timeout is 2200ms
    vi.advanceTimersByTime(2500);

    autoBattleBtn.click(); // stop auto battle
  });

  test("renderer.onCellClick executes normal move", async () => {
    await import("../js/main.ts");
    const { game, renderer } = await import("../js/main.ts");
    const { Hex } = await import("../js/hex.ts");
    const { PIECE_TYPE, Piece } = await import("../js/pieces.ts");
    const { FACTION } = await import("../js/board.ts");

    const pawn = new Piece(PIECE_TYPE.PAWN, FACTION.FIRE, new Hex(0, 5));
    game.pieces = [pawn];
    game._rebuildOccupiedMap();
    game.currentFactionIdx = 0;
    game.state = "select_piece";

    const click = (h: HexType) => renderer.onCellClick!(h, undefined as never);
    click(pawn.pos);
    click(new Hex(0, 4));

    expect(pawn.pos.equals(new Hex(0, 4))).toBe(true);
  });

  test("triggerAutoMove delays if game state is not SELECT_PIECE", async () => {
    // Isolate from persisted settings: happy-dom keeps localStorage across
    // tests in this file, and an earlier test saves autoBattle:true by clicking
    // the Auto-Battle button. With it the deferred callback would really search.
    localStorage.clear();
    await import("../js/main.ts");
    const { game, triggerAutoMove, isAutoBattleActive } =
      await import("../js/main.ts");

    // The guard's first condition (`!autoBattleActive`) must hold, otherwise
    // the assertion below tests a different code path than the one intended.
    expect(isAutoBattleActive()).toBe(false);

    game.state = "select_target";
    game.moveHistory = [];
    triggerAutoMove(); // Should hit the setTimeout, NOT move synchronously

    // The whole point of the guard is that the move is deferred to a timer, so
    // no game state may change synchronously — but a timer must be pending.
    expect(game.moveHistory.length).toBe(0);
    expect(vi.getTimerCount()).toBeGreaterThan(0);

    // Deliberately NO timer flush here. Advancing fake time also fires timers
    // that *stale* main.ts instances from earlier tests schedule into this
    // clock: `vi.resetModules()` gives every test a fresh module, but the old
    // instances' async init chains stay alive, and their `setTimeout` resolves
    // through the global at call time — i.e. onto this test's clock. Such a
    // callback (autoBattleActive still true on that instance) runs a
    // *synchronous* engine search inside this test. It is bounded now that
    // the clock is real (see beforeEach), but still wasted time. Asserting
    // the pending timer keeps the deferral covered without it.
    vi.clearAllTimers();
  }, 15000);

  test("replay analysis renders PV line and RPS explanation", async () => {
    const { analyzePosition, renderAnalysisToHTML } =
      await import("../js/analysis.ts");
    const { Game } = await import("../js/game.ts");
    const { generateBoard, FACTION } = await import("../js/board.ts");

    const game = new Game();
    game.init(generateBoard());

    const result = analyzePosition(game, 2);
    expect(result.pv.length).toBeGreaterThanOrEqual(1);
    expect(result.rpsExplanation!.length).toBeGreaterThan(0);

    // The exact renderer main.ts uses for the replay panel.
    const html = renderAnalysisToHTML(result);
    expect(html).toContain("analysis-pv");
    expect(html).toContain("analysis-rps");
    expect(html).toContain("→"); // PV separator
  });
});

/**
 * Tests for the PWA bootstrap module (js/pwa.ts).
 *
 * The module runs top-level side effects (service-worker registration,
 * install-prompt listeners) on import, so each test re-imports it fresh via
 * vi.resetModules() + dynamic import against a mocked navigator/window.
 */
import { describe, test, expect, vi, beforeEach, afterEach } from "vitest";

describe("pwa bootstrap", () => {
  const winListeners = new Map<string, EventListener[]>();

  function fire(type: string): void {
    for (const fn of winListeners.get(type) ?? []) {
      fn.call(window, new Event(type));
    }
  }

  beforeEach(() => {
    vi.resetModules();
    winListeners.clear();
    vi.useFakeTimers();

    // Minimal DOM: install button present (index.html ships it).
    document.body.innerHTML = '<button id="install-btn"></button>';

    vi.stubGlobal(
      "window",
      Object.assign(Object.create(window), {
        addEventListener: (type: string, fn: EventListener) => {
          const arr = winListeners.get(type) ?? [];
          arr.push(fn);
          winListeners.set(type, arr);
        },
        __fire: fire,
      }),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function mockNavigator(sw: boolean, register?: () => Promise<any>): void {
    vi.stubGlobal(
      "navigator",
      sw
        ? {
            serviceWorker: {
              register:
                register ??
                vi.fn().mockResolvedValue({ scope: "/", update: vi.fn() }),
            },
          }
        : {},
    );
  }

  test("registers the service worker when supported", async () => {
    const register = vi.fn().mockResolvedValue({ scope: "/", update: vi.fn() });
    mockNavigator(true, register);

    await import("../js/pwa.ts"); // side-effect script (no exports)
    fire("load");
    await Promise.resolve();
    await Promise.resolve();

    expect(register).toHaveBeenCalledWith("sw.js");
  });

  test("registers immediately when the document is already complete (load missed)", async () => {
    // Regression: Das Modul kann erst nach window-load laufen (Modulordnung
    // hinter main.ts' Top-Level-Await); mit readyState "complete" muss die
    // Registrierung ohne load-Event passieren.
    const register = vi.fn().mockResolvedValue({ scope: "/", update: vi.fn() });
    mockNavigator(true, register);
    Object.defineProperty(document, "readyState", {
      value: "complete",
      configurable: true,
    });
    try {
      await import("../js/pwa.ts");
      await Promise.resolve();
      expect(register).toHaveBeenCalledWith("sw.js");
    } finally {
      Object.defineProperty(document, "readyState", {
        value: "interactive",
        configurable: true,
      });
    }
  });

  test("schedules hourly update checks after registration", async () => {
    const update = vi.fn();
    mockNavigator(true, vi.fn().mockResolvedValue({ scope: "/", update }));

    await import("../js/pwa.ts"); // side-effect script (no exports)
    fire("load");
    await Promise.resolve();
    await Promise.resolve();

    expect(update).not.toHaveBeenCalled();
    vi.advanceTimersByTime(60 * 60 * 1000);
    expect(update).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(60 * 60 * 1000);
    expect(update).toHaveBeenCalledTimes(2);
  });

  test("registration failure is non-fatal (warn only)", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    mockNavigator(true, vi.fn().mockRejectedValue(new Error("no sw")));

    await import("../js/pwa.ts"); // side-effect script (no exports)
    expect(() => fire("load")).not.toThrow();
    await Promise.resolve();
    await Promise.resolve();

    expect(warn).toHaveBeenCalled();
  });

  test("does nothing when serviceWorker is unsupported", async () => {
    mockNavigator(false);
    await import("../js/pwa.ts"); // side-effect script (no exports)
    expect(() => fire("load")).not.toThrow();
  });

  test("beforeinstallprompt reveals the install button", async () => {
    mockNavigator(false);
    await import("../js/pwa.ts"); // side-effect script (no exports)

    const btn = document.getElementById("install-btn") as HTMLButtonElement;
    expect(btn.style.display).toBe("");

    fire("beforeinstallprompt");
    expect(btn.style.display).toBe("inline-block");
  });

  test("appinstalled hides the install button again", async () => {
    mockNavigator(false);
    await import("../js/pwa.ts");

    const btn = document.getElementById("install-btn") as HTMLButtonElement;
    btn.style.display = "inline-block";

    fire("appinstalled");
    expect(btn.style.display).toBe("none");
  });

  test("install click without a deferred prompt is a no-op", async () => {
    mockNavigator(false);
    await import("../js/pwa.ts");

    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const btn = document.getElementById("install-btn") as HTMLButtonElement;
    btn.click(); // no beforeinstallprompt fired first -> no deferredPrompt

    expect(log).toHaveBeenCalledWith("[PWA] No deferred prompt available");
  });

  test("accepted install prompt hides the install button", async () => {
    mockNavigator(false);
    // jsdom/happy-dom cannot construct BeforeInstallPromptEvent; a plain
    // Event carries the prompt()/userChoice contract via Object.assign.
    const promptFn = vi.fn();
    const evt = Object.assign(new Event("beforeinstallprompt"), {
      preventDefault: () => {},
      prompt: promptFn,
      userChoice: Promise.resolve({ outcome: "accepted" }),
    });

    await import("../js/pwa.ts");

    const btn = document.getElementById("install-btn") as HTMLButtonElement;
    btn.style.display = "inline-block";
    fire("beforeinstallprompt");
    // Re-fire with the enriched event object.
    for (const fn of winListeners.get("beforeinstallprompt") ?? []) {
      (fn as any).call(window, evt);
    }
    btn.click();

    await Promise.resolve();
    await Promise.resolve();

    expect(promptFn).toHaveBeenCalled();
    expect(btn.style.display).toBe("none");
  });

  test("dismissed install prompt hides the button and consumes the prompt", async () => {
    mockNavigator(false);
    const promptFn = vi.fn();
    const evt = Object.assign(new Event("beforeinstallprompt"), {
      preventDefault: () => {},
      prompt: promptFn,
      userChoice: Promise.resolve({ outcome: "dismissed" }),
    });
    await import("../js/pwa.ts");

    const btn = document.getElementById("install-btn") as HTMLButtonElement;
    btn.style.display = "inline-block";
    fire("beforeinstallprompt");
    for (const fn of winListeners.get("beforeinstallprompt") ?? []) {
      (fn as any).call(window, evt);
    }
    btn.click();

    await Promise.resolve();
    await Promise.resolve();

    expect(promptFn).toHaveBeenCalledTimes(1);
    // The prompt event is single-use (a second prompt() call throws
    // InvalidStateError in Chrome): after dismissal the button must go
    // away instead of staying visible-but-dead. A later
    // beforeinstallprompt event re-arms and re-shows it.
    expect(btn.style.display).toBe("none");
    btn.click();
    await Promise.resolve();
    expect(promptFn).toHaveBeenCalledTimes(1);
  });

  test("a rejecting prompt() is caught, warned, and consumed", async () => {
    mockNavigator(false);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const failure = new Error("InvalidStateError");
    const promptFn = vi.fn().mockRejectedValue(failure);
    const evt = Object.assign(new Event("beforeinstallprompt"), {
      preventDefault: () => {},
      prompt: promptFn,
      userChoice: Promise.resolve({ outcome: "dismissed" }),
    });
    await import("../js/pwa.ts");
    for (const fn of winListeners.get("beforeinstallprompt") ?? []) {
      (fn as any).call(window, evt);
    }
    const btn = document.getElementById("install-btn") as HTMLButtonElement;
    btn.click();
    for (let i = 0; i < 5; i++) await Promise.resolve();

    expect(warn).toHaveBeenCalledWith("[PWA] Install prompt failed:", failure);
    expect(btn.style.display).toBe("none");
    // Consumed even on failure: a second click must not re-call prompt().
    btn.click();
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(promptFn).toHaveBeenCalledTimes(1);
  });

  test("a rejecting userChoice is caught and warned", async () => {
    mockNavigator(false);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const failure = new Error("choice failed");
    let rejectChoice!: (err: Error) => void;
    const userChoice = new Promise<{ outcome: "accepted" | "dismissed" }>(
      (_resolve, reject) => {
        rejectChoice = reject;
      },
    );
    const promptFn = vi.fn().mockResolvedValue(undefined);
    const evt = Object.assign(new Event("beforeinstallprompt"), {
      preventDefault: () => {},
      prompt: promptFn,
      userChoice,
    });
    await import("../js/pwa.ts");
    for (const fn of winListeners.get("beforeinstallprompt") ?? []) {
      (fn as any).call(window, evt);
    }
    const btn = document.getElementById("install-btn") as HTMLButtonElement;
    btn.click();
    // Let prompt() resolve so the handler is awaiting userChoice, then reject.
    await Promise.resolve();
    await Promise.resolve();
    rejectChoice(failure);
    for (let i = 0; i < 5; i++) await Promise.resolve();

    expect(warn).toHaveBeenCalledWith("[PWA] Install prompt failed:", failure);
    expect(btn.style.display).toBe("none");
  });

  test("appinstalled clears the deferred prompt (no stale re-prompt)", async () => {
    mockNavigator(false);
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await import("../js/pwa.ts");

    // Arm a deferred prompt, then report the app as installed.
    fire("beforeinstallprompt");
    fire("appinstalled");

    // Clicking afterwards must hit the no-deferredPrompt guard, NOT a stale
    // prompt from before the install. The guard logs; no outcome line appears.
    const btn = document.getElementById("install-btn") as HTMLButtonElement;
    btn.click();
    expect(log).toHaveBeenCalledWith("[PWA] No deferred prompt available");
    expect(log).not.toHaveBeenCalledWith(
      "[PWA] Install prompt outcome:",
      expect.anything(),
    );
  });
});

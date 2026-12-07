/**
 * playerProfile.test.ts — Spielername aus dem base3-Link (?spieler=…)
 *
 * Geprüft wird die reine Logik (Bereinigung, Parameter gewinnt gegen
 * Speicher, Speicherfehler sind kein Showstopper) plus die happy-dom-
 * Verdrahtung: Übernehmen, Speichern, Parameter aus der URL entfernen
 * (andere Parameter bleiben stehen).
 */
import { describe, test, expect, beforeEach, vi } from "vitest";
import {
  PLAYER_NAME_STORAGE_KEY,
  getStoredPlayerName,
  playerNameFromSearch,
  receivePlayerNameFromUrl,
  resolvePlayerName,
  sanitizePlayerName,
} from "../js/playerProfile.ts";

class FakeStorage {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

describe("sanitizePlayerName", () => {
  test("null/undefined/leer/nur Leerzeichen → null", () => {
    expect(sanitizePlayerName(null)).toBeNull();
    expect(sanitizePlayerName(undefined)).toBeNull();
    expect(sanitizePlayerName("")).toBeNull();
    expect(sanitizePlayerName("   ")).toBeNull();
  });

  test("trimmt und fasst Leerzeichen-Läufe zusammen", () => {
    expect(sanitizePlayerName("  Ada   Lovelace ")).toBe("Ada Lovelace");
  });

  test("entfernt Steuerzeichen", () => {
    expect(sanitizePlayerName("Ad\u0007a")).toBe("Ada");
  });

  test("kappt auf 40 Zeichen", () => {
    const long = "A".repeat(45);
    expect(sanitizePlayerName(long)).toHaveLength(40);
  });
});

describe("playerNameFromSearch", () => {
  test("liest und dekodiert den spieler-Parameter", () => {
    expect(playerNameFromSearch("?spieler=Ada%20Lovelace")).toBe(
      "Ada Lovelace",
    );
    expect(playerNameFromSearch("?spieler=Gr%C3%A4tchen")).toBe("Grätchen");
  });

  test("fehlend/leer → null", () => {
    expect(playerNameFromSearch("")).toBeNull();
    expect(playerNameFromSearch("?other=1")).toBeNull();
    expect(playerNameFromSearch("?spieler=")).toBeNull();
    expect(playerNameFromSearch("?spieler=%20%20")).toBeNull();
  });

  test("Nicht-String-Eingabe (Symbol) → null statt Throw", () => {
    // URLSearchParams wirft auf Symbolen — der catch in playerNameFromSearch
    // muss das abfangen (Defense-in-Depth gegen kaputte Aufrufer).
    expect(
      playerNameFromSearch(Symbol("spieler") as unknown as string),
    ).toBeNull();
  });
});

describe("resolvePlayerName", () => {
  test("Parameter gewinnt gegen Speicher und wird gespeichert", () => {
    const storage = new FakeStorage();
    storage.setItem(PLAYER_NAME_STORAGE_KEY, "Alt");
    const res = resolvePlayerName("?spieler=Neu%20Name", storage);
    expect(res).toEqual({ name: "Neu Name", fromUrl: true });
    expect(storage.getItem(PLAYER_NAME_STORAGE_KEY)).toBe("Neu Name");
  });

  test("ohne Parameter gilt der gespeicherte (bereinigte) Wert", () => {
    const storage = new FakeStorage();
    storage.setItem(PLAYER_NAME_STORAGE_KEY, "  Ada  ");
    expect(resolvePlayerName("", storage)).toEqual({
      name: "Ada",
      fromUrl: false,
    });
  });

  test("kein Parameter, kein Speicher → null", () => {
    expect(resolvePlayerName("", new FakeStorage())).toEqual({
      name: null,
      fromUrl: false,
    });
  });

  test("Speicherfehler beim Schreiben ist kein Showstopper", () => {
    const throwing = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(resolvePlayerName("?spieler=Ada", throwing)).toEqual({
      name: "Ada",
      fromUrl: true,
    });
  });

  test("getStoredPlayerName liest bereinigt und überlebt Speicherfehler", () => {
    const storage = new FakeStorage();
    storage.setItem(PLAYER_NAME_STORAGE_KEY, "  Ada  Lovelace ");
    expect(getStoredPlayerName(storage)).toBe("Ada Lovelace");
    const throwing = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {},
    };
    expect(getStoredPlayerName(throwing)).toBeNull();
  });

  test("getItem-Fehler beim Lesen über resolvePlayerName → kein Name, kein Throw", () => {
    const throwing = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {},
    };
    expect(resolvePlayerName("", throwing)).toEqual({
      name: null,
      fromUrl: false,
    });
  });

  test("blockierter localStorage-Zugriff (Getter wirft) ist kein Showstopper", () => {
    localStorage.setItem(PLAYER_NAME_STORAGE_KEY, "Ada");
    const desc = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new Error("SecurityError");
      },
    });
    try {
      // Ohne den catch in defaultStorage() würde hier geworfen.
      expect(getStoredPlayerName()).toBeNull();
      expect(resolvePlayerName("")).toEqual({ name: null, fromUrl: false });
    } finally {
      if (desc) Object.defineProperty(globalThis, "localStorage", desc);
      else
        delete (globalThis as unknown as Record<string, unknown>).localStorage;
    }
    expect(getStoredPlayerName()).toBe("Ada");
  });
});

describe("receivePlayerNameFromUrl (happy-dom)", () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  test("übernimmt den Namen, speichert ihn und entfernt nur den Parameter", () => {
    window.history.replaceState(null, "", "/?spieler=Ada%20Lovelace&new=true");
    expect(receivePlayerNameFromUrl()).toBe("Ada Lovelace");
    expect(localStorage.getItem(PLAYER_NAME_STORAGE_KEY)).toBe("Ada Lovelace");
    // Der spieler-Parameter ist weg, der Shortcut-Parameter bleibt.
    expect(window.location.search).toBe("?new=true");
  });

  test("ohne Parameter bleibt der gespeicherte Name wirksam", () => {
    localStorage.setItem(PLAYER_NAME_STORAGE_KEY, "Ada");
    expect(receivePlayerNameFromUrl()).toBe("Ada");
    expect(window.location.search).toBe("");
  });

  test("ohne window (SSR/Node) → null statt Throw", () => {
    vi.stubGlobal("window", undefined);
    try {
      expect(receivePlayerNameFromUrl()).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

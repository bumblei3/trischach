/**
 * playerProfile.ts — Spielername aus dem base3-Herkunftslink übernehmen.
 *
 * base3 (die Landing Page der beiden Spiele) kann einen Namen lokal
 * speichern und per ?spieler=… an die Spiele übergeben. Cross-Origin
 * gibt es kein gemeinsames Konto und kein gemeinsames localStorage —
 * was hier passiert: Parameter lesen, bereinigen, in der eigenen
 * Herkunft speichern und aus der URL entfernen. Der Name wirkt im
 * Feedback-Kontext (Issue-Entwurf) und bleibt für spätere Besuche
 * gespeichert. Kein Konto, keine Übertragung.
 */

export const PLAYER_NAME_STORAGE_KEY = "trischach-player-name";

/** Reinem Text: Steuerzeichen raus, Leerzeichen-Läufe falten, max. 40 Zeichen. */
export function sanitizePlayerName(
  raw: string | null | undefined,
): string | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40)
    .trim();
  return cleaned || null;
}

/** Den ?spieler=-Parameter aus einem Search-String holen (bereinigt). */
export function playerNameFromSearch(search: string): string | null {
  if (!search) return null;
  try {
    return sanitizePlayerName(new URLSearchParams(search).get("spieler"));
  } catch {
    return null;
  }
}

type NameStorage = Pick<Storage, "getItem" | "setItem">;

function defaultStorage(): NameStorage | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

/**
 * Wirksamer Spielername: URL-Parameter gewinnt und wird gespeichert,
 * sonst der gespeicherte Wert (ebenfalls bereinigt gelesen).
 * Speicherfehler (blockiert/Quota) ändern nichts am Ergebnis.
 */
export function resolvePlayerName(
  search: string,
  storage: NameStorage | null = defaultStorage(),
): { name: string | null; fromUrl: boolean } {
  const fromUrl = playerNameFromSearch(search);
  if (fromUrl) {
    try {
      storage?.setItem(PLAYER_NAME_STORAGE_KEY, fromUrl);
    } catch {
      /* Speichern ist Bonus, der Name selbst zählt */
    }
    return { name: fromUrl, fromUrl: true };
  }
  let stored: string | null = null;
  try {
    stored = storage?.getItem(PLAYER_NAME_STORAGE_KEY) ?? null;
  } catch {
    stored = null;
  }
  return { name: sanitizePlayerName(stored), fromUrl: false };
}

/** Gespeicherter Spielername (bereinigt) oder null — für den Feedback-Kontext. */
export function getStoredPlayerName(
  storage: NameStorage | null = defaultStorage(),
): string | null {
  try {
    return sanitizePlayerName(
      storage?.getItem(PLAYER_NAME_STORAGE_KEY) ?? null,
    );
  } catch {
    return null;
  }
}

/**
 * Browser-Verdrahtung beim Start: Namen aus der URL übernehmen, lokal
 * speichern und den Parameter entfernen (andere Parameter wie die
 * PWA-Shortcuts bleiben stehen). Gibt den wirksamen Namen zurück.
 */
export function receivePlayerNameFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  const { name, fromUrl } = resolvePlayerName(window.location.search);
  if (fromUrl) {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("spieler");
      window.history.replaceState(null, "", url.toString());
    } catch {
      /* URL bleibt, wie sie ist */
    }
  }
  return name;
}

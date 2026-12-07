import { beforeEach, describe, expect, it } from "vitest";
import {
  loadFeedback,
  saveFeedback,
  logFeedbackClick,
  logFeedbackSubmit,
  generateFeedbackDraft,
  feedbackIssueTitle,
  githubFeedbackUrl,
  resetFeedback,
  summarizeFeedback,
  FEEDBACK_KEY,
  FeedbackEntry,
} from "../js/game-feedback";
import { GAME_STATS_KEY } from "../js/game-stats";

beforeEach(() => {
  // clean shared happy-dom localStorage
  localStorage.removeItem(FEEDBACK_KEY);
  localStorage.removeItem(GAME_STATS_KEY);
});

describe("game-feedback", () => {
  it("loadFeedback — leerer Storage gibt leeres Array zurück", () => {
    expect(loadFeedback()).toEqual([]);
  });

  it("loadFeedback — gültige Daten werden korrekt geladen", () => {
    const entries: FeedbackEntry[] = [
      {
        timestamp: "2024-01-01T00:00:00.000Z",
        kind: "button",
        context: "stats-dashboard",
      },
      {
        timestamp: "2024-01-01T00:01:00.000Z",
        kind: "submit",
        rating: 5,
        text: "gut",
        draft: "draft",
      },
    ];
    saveFeedback(entries);
    expect(loadFeedback()).toEqual(entries);
  });

  it("loadFeedback — kaputte JSON gibt leeres Array zurück", () => {
    localStorage.setItem(FEEDBACK_KEY, "nope");
    expect(loadFeedback()).toEqual([]);
  });

  it("loadFeedback — kein Array (z.B. Number) gibt leeres Array zurück", () => {
    localStorage.setItem(FEEDBACK_KEY, JSON.stringify(42));
    expect(loadFeedback()).toEqual([]);
  });

  it("logFeedbackClick — ohne context erzeugt button-Eintrag", () => {
    const entries = logFeedbackClick();
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      kind: "button",
    });
    expect((entries[0] as FeedbackEntry).context).toBeUndefined();
  });

  it("logFeedbackClick — mit context erzeugt button-Eintrag mit context", () => {
    const entries = logFeedbackClick("stats-dashboard");
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      kind: "button",
      context: "stats-dashboard",
    });
  });

  it("logFeedbackClick — persistiert im Storage", () => {
    logFeedbackClick();
    expect(JSON.parse(localStorage.getItem(FEEDBACK_KEY)!).length).toBe(1);
  });

  it("logFeedbackClick — kappt auf 200 Einträge", () => {
    const batch: FeedbackEntry[] = [];
    for (let i = 0; i < 200; i++) {
      batch.push({ timestamp: `t${i}`, kind: "button" });
    }
    saveFeedback(batch);
    logFeedbackClick();
    expect(loadFeedback()).toHaveLength(200);
    expect(loadFeedback()[0].kind).toBe("button");
  });

  it("logFeedbackSubmit — erzeugt submit-Eintrag mit rating, text, draft", () => {
    const draft = generateFeedbackDraft(4, "alles gut");
    const entries = logFeedbackSubmit(4, "alles gut", draft);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      kind: "submit",
      rating: 4,
      text: "alles gut",
      draft,
    });
  });

  it("generateFeedbackDraft — enthält alle Sections", () => {
    const draft = generateFeedbackDraft(3, "geht so\nnoch besser wär es");
    expect(draft).toContain("## Feedback");
    expect(draft).toContain("**Bewertung:** 3 von 5");
    expect(draft).toContain("> geht so");
    expect(draft).toContain("> noch besser wär es");
    expect(draft).toContain(
      "*Dieses Feedback wurde von trischach vorbereitet.",
    );
  });

  it("generateFeedbackDraft — hängt die Partie an, ohne den Speicher", () => {
    const draft = generateFeedbackDraft(4, "der Solo-Start ist unklar", {
      version: "1.8.0",
      mode: "Solo Feuer",
      auto: true,
      moves: 12,
    });
    expect(draft).toContain("- Version: 1.8.0");
    expect(draft).toContain("- Modus: Solo Feuer");
    expect(draft).toContain("- Automatisch: ja");
    expect(draft).toContain("- Züge: 12");
    expect(draft).not.toContain("localStorage");
  });

  it("generateFeedbackDraft — Spieler nur wenn im Kontext vorhanden", () => {
    const base = {
      version: "1.8.0",
      mode: "Runde zu dritt",
      auto: false,
      moves: 3,
    };
    expect(generateFeedbackDraft(4, "okay", base)).not.toContain("- Spieler:");
    const withPlayer = generateFeedbackDraft(4, "okay", {
      ...base,
      player: "Ada Lovelace",
    });
    expect(withPlayer).toContain("- Spieler: Ada Lovelace");
    expect(withPlayer).toContain("- Modus: Runde zu dritt");
    expect(withPlayer).toContain("- Züge: 3");
  });

  it("githubFeedbackUrl — öffnet das trischach-Issue und bleibt kurz", () => {
    const title = feedbackIssueTitle(4, "der Solo-Start ist unklar");
    expect(title).toBe("Feedback: 4 von 5 — der Solo-Start ist unklar");
    const url = githubFeedbackUrl(title, "x".repeat(20000));
    expect(
      url.startsWith("https://github.com/bumblei3/trischach/issues/new?"),
    ).toBe(true);
    expect(url).toContain("labels=feedback");
    expect(url.length).toBeLessThanOrEqual(7000);
    expect(decodeURIComponent(url)).toContain("[gekürzt]");
  });

  it("generateFeedbackDraft — Rating-Wörter", () => {
    expect(generateFeedbackDraft(1, "")).toContain("(sehr schlecht)");
    expect(generateFeedbackDraft(3, "")).toContain("(okay)");
    expect(generateFeedbackDraft(5, "")).toContain("(sehr gut)");
    expect(generateFeedbackDraft(9000, "")).toContain("(unbekannt)");
  });

  it("resetFeedback — leert den Storage-Key", () => {
    logFeedbackClick();
    expect(loadFeedback()).toHaveLength(1);
    resetFeedback();
    expect(loadFeedback()).toEqual([]);
    expect(localStorage.getItem(FEEDBACK_KEY)).toBeNull();
  });

  it("summarizeFeedback — aggregiert button + submit", () => {
    logFeedbackClick();
    logFeedbackClick("puzzle");
    const draft = generateFeedbackDraft(4, "gut");
    logFeedbackSubmit(4, "gut", draft);
    logFeedbackSubmit(2, "schlecht", draft);

    const s = summarizeFeedback();
    expect(s.buttonClicks).toBe(2);
    expect(s.submits).toBe(2);
    expect(s.ratingSum).toBe(6);
    expect(s.ratingCount).toBe(2);
    expect(s.latestDraft).toBe(draft);
  });

  it("summarizeFeedback — empty state", () => {
    const s = summarizeFeedback();
    expect(s.buttonClicks).toBe(0);
    expect(s.submits).toBe(0);
    expect(s.ratingSum).toBe(0);
    expect(s.ratingCount).toBe(0);
    expect(s.latestDraft).toBeNull();
  });

  it("FEEDBACK_KEY und GAME_STATS_KEY sind verschiedene Keys", () => {
    expect(FEEDBACK_KEY).not.toBe(GAME_STATS_KEY);
    expect(FEEDBACK_KEY.startsWith("trischach-")).toBe(true);
  });

  it("summarizeFeedback — submit ohne rating/draft wird ignoriert (Branch)", () => {
    saveFeedback([{ timestamp: "t", kind: "submit", text: "x" }]);
    const s = summarizeFeedback();
    expect(s.submits).toBe(1);
    expect(s.ratingCount).toBe(0);
    expect(s.latestDraft).toBeNull();
  });

  it("loadFeedback — Storage-Fehler liefert []", () => {
    const orig = localStorage.getItem.bind(localStorage);
    localStorage.getItem = () => {
      throw new Error("boom");
    };
    expect(loadFeedback()).toEqual([]);
    localStorage.getItem = orig;
  });

  it("resetFeedback — Storage-Fehler wirft nicht", () => {
    const orig = localStorage.removeItem.bind(localStorage);
    localStorage.removeItem = () => {
      throw new Error("boom");
    };
    expect(() => resetFeedback()).not.toThrow();
    localStorage.removeItem = orig;
  });

  it("saveFeedback — wirft bei kaputter Storage nicht", () => {
    const original = localStorage.setItem.bind(localStorage);
    localStorage.setItem = () => {
      throw new DOMException("QuotaExceededError", "QuotaExceededError");
    };
    expect(() =>
      saveFeedback([{ timestamp: "t", kind: "button" }]),
    ).not.toThrow();
    localStorage.setItem = original;
  });

  it("generateFeedbackDraft — unbekanntes Rating nutzt 'unbekannt'", () => {
    expect(generateFeedbackDraft(99, "x")).toContain("unbekannt");
  });

  it("summarizeFeedback — submit ohne rating/draft zählt nicht mit", () => {
    const entries: FeedbackEntry[] = [
      { timestamp: "t", kind: "submit", text: "ohne rating" },
    ];
    saveFeedback(entries);
    const s = summarizeFeedback();
    expect(s.submits).toBe(1);
    expect(s.ratingCount).toBe(0);
    expect(s.ratingSum).toBe(0);
    expect(s.latestDraft).toBeNull();
  });

  it("logFeedbackSubmit — kappt auf 200 Einträge", () => {
    const batch: FeedbackEntry[] = [];
    for (let i = 0; i < 200; i++) {
      batch.push({
        timestamp: `t${i}`,
        kind: "button",
      });
    }
    saveFeedback(batch);
    logFeedbackSubmit(5, "x", "d");
    expect(loadFeedback()).toHaveLength(200);
  });

  it("summarizeFeedback — unbekannter kind wird ignoriert", () => {
    saveFeedback([{ timestamp: "t", kind: "button" }]);
    // erzwinge einen Eintrag mit unbekanntem kind über Storage
    const raw = JSON.parse(localStorage.getItem("trischach-feedback")!);
    raw.unshift({ timestamp: "t2", kind: "other" });
    localStorage.setItem("trischach-feedback", JSON.stringify(raw));
    const s = summarizeFeedback();
    expect(s.buttonClicks).toBe(1);
    expect(s.submits).toBe(0);
  });
});

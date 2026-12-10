/**
 * Feedback-Kanal — localStorage-basiert, kein Netzwerk, keine Accounts.
 *
 * Zwei Dinge:
 *  1. Logger: trackt Klicks auf den Feedback-Button und Formular-Absenden
 *     (Ghostboard — ob das Feature lebt).
 *  2. Formular: Ranking (1–5) + Freitext → generiert einen GitHub-Issue-Draft-Text.
 *
 * Nach dem Absenden: Danke-Dialog mit dem fertigen Draft-Text zum Kopieren.
 * Kein "wir haben es erhalten"-Fake — wir haben es nicht erhalten.
 */
import { GAME_STATS_KEY } from "./game-stats";
import { t } from "./i18n.ts";

export const FEEDBACK_KEY = "trischach-feedback";

export interface FeedbackEntry {
  /** ISO-Timestamp des Events */
  timestamp: string;
  /** "button" = Klick auf den Button; "submit" = Formular abgesendet */
  kind: "button" | "submit";
  /** Optional: Kontext, in dem der Button geklickt wurde (z.B. "stats-dashboard") */
  context?: string;
  /** Nur bei kind=submit: Ranking 1–5 */
  rating?: number;
  /** Nur bei kind=submit: Freitext */
  text?: string;
  /** Nur bei kind=submit: fertig generierter Issue-Draft */
  draft?: string;
}

/** Lade alle Feedback-Einträge. */
export function loadFeedback(): FeedbackEntry[] {
  try {
    const raw = localStorage.getItem(FEEDBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

/** Speichere Feedback-Einträge. */
export function saveFeedback(entries: FeedbackEntry[]): void {
  try {
    localStorage.setItem(FEEDBACK_KEY, JSON.stringify(entries));
  } catch {
    // Storage voll oder disabled — nicht crash-en
  }
}

/** Logge einen Feedback-Button-Klick. */
export function logFeedbackClick(context?: string): FeedbackEntry[] {
  const entries = loadFeedback();
  entries.unshift({
    timestamp: new Date().toISOString(),
    kind: "button",
    context,
  });
  // Kappen auf 200 Einträge — reicht für Nutzungsanalyse
  if (entries.length > 200) entries.length = 200;
  saveFeedback(entries);
  return entries;
}

/** Logge ein abgesendetes Feedback-Formular. */
export function logFeedbackSubmit(
  rating: number,
  text: string,
  draft: string,
): FeedbackEntry[] {
  const entries = loadFeedback();
  entries.unshift({
    timestamp: new Date().toISOString(),
    kind: "submit",
    rating,
    text,
    draft,
  });
  if (entries.length > 200) entries.length = 200;
  saveFeedback(entries);
  return entries;
}

export interface FeedbackContext {
  version: string;
  /** Vom Spieler gewählter Name (base3-Handoff), wenn vorhanden. */
  player?: string;
  /** "Runde zu dritt" oder "Solo Feuer" / "Solo Wasser" / "Solo Natur". */
  mode: string;
  auto: boolean;
  moves: number;
}

const ISSUE_NEW_URL = "https://github.com/bumblei3/trischach/issues/new";
/** Browsers and GitHub drop very long new-issue URLs. Stay under this. */
const MAX_ISSUE_URL_LENGTH = 7000;

/** Generiere einen GitHub-Issue-Draft-Text aus Rating + Freitext. */
export function generateFeedbackDraft(
  rating: number,
  text: string,
  context?: FeedbackContext,
): string {
  const ratingWord =
    rating >= 1 && rating <= 5 && Number.isInteger(rating)
      ? t(`draftRating${rating}`)
      : t("draftRatingUnknown");
  const lines = [
    "## Feedback",
    "",
    t("draftRatingLine", { rating: String(rating), word: ratingWord }),
    "",
    "> " + text.replace(/\n/g, "\n> "),
    "",
  ];
  if (context) {
    const contextLines = [
      t("draftGameHeading"),
      "",
      `- Version: ${context.version}`,
    ];
    if (context.player)
      contextLines.push(t("draftPlayer", { player: context.player }));
    contextLines.push(
      t("draftMode", { mode: context.mode }),
      t("draftAuto", { value: context.auto ? t("draftYes") : t("draftNo") }),
      t("draftMoves", { moves: String(context.moves) }),
      "",
    );
    lines.push(...contextLines);
  }
  lines.push("---", "", t("draftFooter"));
  return lines.join("\n");
}

export function feedbackIssueTitle(rating: number, text: string): string {
  const clip = text.replace(/\s+/g, " ").trim().slice(0, 60);
  const base = t("draftTitle", { rating: String(rating) });
  return clip ? `${base} — ${clip}` : base;
}

/**
 * Prefilled new-issue URL. Shrinks the body until the URL fits.
 * The tester still has to submit the issue in their own browser.
 */
export function githubFeedbackUrl(title: string, body: string): string {
  let report = body;
  let url = issueUrl(title, report);
  while (url.length > MAX_ISSUE_URL_LENGTH && report.length > 200) {
    report =
      report.slice(0, Math.floor(report.length * 0.75)).trimEnd() +
      `\n\n${t("draftTruncated")}`;
    url = issueUrl(title, report);
  }
  return url;
}

function issueUrl(title: string, body: string): string {
  const params = new URLSearchParams({
    labels: "feedback",
    title,
    body,
  });
  return `${ISSUE_NEW_URL}?${params.toString()}`;
}

/** Löscht alle Feedback-Einträge (Nutzungsreset). */
export function resetFeedback(): void {
  try {
    localStorage.removeItem(FEEDBACK_KEY);
  } catch {
    // ignored
  }
}

/** Rückgabewert: { buttonClicks, submits, ratingSum, ratingCount, latestDraft } */
export function summarizeFeedback(): {
  buttonClicks: number;
  submits: number;
  ratingSum: number;
  ratingCount: number;
  latestDraft: string | null;
} {
  const entries = loadFeedback();
  let buttonClicks = 0;
  let submits = 0;
  let ratingSum = 0;
  let ratingCount = 0;
  let latestDraft: string | null = null;
  for (const e of entries) {
    if (e.kind === "button") buttonClicks++;
    else if (e.kind === "submit") {
      submits++;
      if (e.rating) {
        ratingSum += e.rating;
        ratingCount++;
      }
      if (e.draft) latestDraft = e.draft;
    }
  }
  return { buttonClicks, submits, ratingSum, ratingCount, latestDraft };
}

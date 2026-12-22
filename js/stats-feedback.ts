/** Statistik-Übersicht und Feedback-Formular im gemeinsamen Puzzle-Overlay. */

import { escapeHtml } from "./escape-html.ts";
import {
  feedbackIssueTitle,
  generateFeedbackDraft,
  githubFeedbackUrl,
  logFeedbackClick,
  logFeedbackSubmit,
  resetFeedback,
  summarizeFeedback,
  type FeedbackContext,
} from "./game-feedback.ts";
import { loadGameStats, resetGameStats } from "./game-stats.ts";
import { t } from "./i18n.ts";
import { loadPuzzleModule, puzzleApi } from "./puzzle-loader.ts";

/** Wohin „Zurück“ und „Fertig“ aus dem Feedback führen. */
type FeedbackReturn = "stats" | "close";

interface StatsFeedbackDeps {
  puzzleOverlay: HTMLElement;
  /** Spielzustand für den Feedback-Entwurf. */
  getContext: () => FeedbackContext;
}

export function createStatsFeedback({
  puzzleOverlay,
  getContext,
}: StatsFeedbackDeps): {
  showStatsDashboard: () => Promise<void>;
  showFeedbackForm: (returnTo?: FeedbackReturn) => void;
} {
  /** Show the statistics dashboard (reuses the puzzle overlay styling). */
  async function showStatsDashboard(): Promise<void> {
    // Statistik braucht die Puzzle-Statistiken — Modul hier nachladen.
    await loadPuzzleModule();
    const gs = loadGameStats();
    const ps = puzzleApi().getPuzzleSessionStats();
    const streak = puzzleApi().getPuzzleStreak();
    const pct = (a: number, b: number) =>
      b > 0 ? `${Math.round((a / b) * 100)}%` : "–";
    const factionLine = (name: string, wins: number) =>
      `<div class="puzzle-info-item"><strong>${name}:</strong> ${wins}</div>`;

    puzzleOverlay.innerHTML = `
      <div class="puzzle-box">
        <div class="puzzle-header">
          <h2 class="puzzle-title">${t("statsTitle")}</h2>
          <button class="puzzle-close-btn" id="stats-close-btn" title="${t("close")}" aria-label="${t("close")}">✕</button>
        </div>

        <div class="puzzle-info" id="stats-games">
          <div class="puzzle-info-item"><strong>${t("statsGames")}</strong> ${gs.totalGames}</div>
          <span>${t("autoGamesLabel")} <strong>${gs.autoGames}</strong></span>
          <span>${t("statsManual")} <strong>${gs.manualGames}</strong></span>
        </div>
        <div class="puzzle-streak">
          <span>${t("statsFire")} <strong>${gs.winsFire}</strong></span>
          <span>${t("statsWater")} <strong>${gs.winsWater}</strong></span>
          <span>${t("statsNature")} <strong>${gs.winsNature}</strong></span>
          <span>${t("statsDraws")} <strong>${gs.draws}</strong></span>
        </div>
        ${
          gs.manualGames > 0
            ? `<div class="puzzle-info"><div class="puzzle-info-item"><strong>${t("statsManualWins")}</strong></div>
               ${factionLine("🔥", gs.manualWins.fire ?? 0)}
               ${factionLine("💧", gs.manualWins.water ?? 0)}
               ${factionLine("🌿", gs.manualWins.nature ?? 0)}</div>`
            : ""
        }

        <div class="puzzle-info" id="stats-puzzles">
          <div class="puzzle-info-item"><strong>${t("statsPuzzles")}</strong></div>
          <span>${t("statsSolved")} <strong>${ps.solved}</strong>/${ps.attempts} (${pct(ps.solved, ps.attempts)})</span>
          <span>${t("statsHints")} <strong>${ps.hintsUsed}</strong></span>
          <span>${t("statsDailyStreak")} <strong>${streak.current}</strong> (${t("statsBest")} <strong>${streak.best}</strong>)</span>
        </div>

        <div class="puzzle-info" id="stats-feedback-section">
          <!-- Feedback-Zähler wird per JS befüllt -->
        </div>

        <div class="puzzle-actions">
          <button class="puzzle-btn secondary" id="stats-reset-btn">${t("statsReset")}</button>
          <button class="puzzle-btn secondary" id="stats-feedback-reset-btn">${t("statsFeedbackReset")}</button>
          <button class="puzzle-btn secondary" id="stats-feedback-btn">${t("statsFeedback")}</button>
        </div>
      </div>
    `;
    puzzleOverlay.classList.add("visible");

    const fb = summarizeFeedback();
    const fbSec = document.getElementById("stats-feedback-section");
    if (fbSec) {
      fbSec.innerHTML = `
      <div class="puzzle-info-item"><strong>Feedback:</strong> ${t("statsFeedbackLine", { clicks: String(fb.buttonClicks), submits: String(fb.submits) })}${fb.ratingCount > 0 ? ` (Ø ${Math.round(fb.ratingSum / fb.ratingCount)}/${fb.ratingCount})` : ""}</div>
    `;
    }

    document
      .getElementById("stats-close-btn")
      ?.addEventListener("click", () => {
        puzzleOverlay.classList.remove("visible");
      });
    document
      .getElementById("stats-reset-btn")
      ?.addEventListener("click", () => {
        resetGameStats();
        resetFeedback();
        showStatsDashboard();
      });
    document
      .getElementById("stats-feedback-reset-btn")
      ?.addEventListener("click", () => {
        resetFeedback();
        showStatsDashboard();
      });
    document
      .getElementById("stats-feedback-btn")
      ?.addEventListener("click", () => {
        logFeedbackClick("stats-dashboard");
        showFeedbackForm();
      });
  }

  // ─── Feedback Formular ────────────────────────────────────────────────

  function leaveFeedback(returnTo: FeedbackReturn): void {
    if (returnTo === "stats") {
      showStatsDashboard();
      return;
    }
    puzzleOverlay.classList.remove("visible");
  }

  function showFeedbackForm(returnTo: FeedbackReturn = "stats"): void {
    puzzleOverlay.innerHTML = `
    <div class="puzzle-box">
      <div class="puzzle-header">
        <h2 class="puzzle-title">💬 Feedback</h2>
        <button class="puzzle-close-btn" id="feedback-close-btn" title="${t("close")}" aria-label="${t("close")}">✕</button>
      </div>

      <div class="puzzle-info">
        <p class="feedback-intro">${t("feedbackIntro")}</p>
      </div>

      <div class="feedback-form">
        <label for="feedback-rating">${t("feedbackRatingLabel")}</label>
        <div class="feedback-stars" id="feedback-stars">
          <button data-rating="1" class="feedback-star" aria-label="${t("feedbackStar1")}">★</button>
          <button data-rating="2" class="feedback-star" aria-label="${t("feedbackStars", { n: "2" })}">★</button>
          <button data-rating="3" class="feedback-star" aria-label="${t("feedbackStars", { n: "3" })}">★</button>
          <button data-rating="4" class="feedback-star" aria-label="${t("feedbackStars", { n: "4" })}">★</button>
          <button data-rating="5" class="feedback-star" aria-label="${t("feedbackStars", { n: "5" })}">★</button>
        </div>
        <div class="feedback-rating-label" id="feedback-rating-label">${t("feedbackNoRating")}</div>
      </div>

      <div class="feedback-form">
        <label for="feedback-text">${t("feedbackTextLabel")}</label>
        <textarea
          id="feedback-text"
          class="feedback-textarea"
          rows="5"
          placeholder="${t("feedbackPlaceholder")}"
        ></textarea>
      </div>

      <div class="puzzle-actions">
        <button class="puzzle-btn secondary" id="feedback-show-draft-btn">${t("feedbackPreview")}</button>
        <button class="puzzle-btn secondary" id="feedback-back-btn">${returnTo === "stats" ? t("feedbackBackToStats") : t("close")}</button>
      </div>
    </div>
  `;
    puzzleOverlay.classList.add("visible");

    let selectedRating = 0;

    const stars =
      document.querySelectorAll<HTMLButtonElement>(".feedback-star");
    const ratingLabel = document.getElementById("feedback-rating-label")!;
    const textArea = document.getElementById(
      "feedback-text",
    ) as HTMLTextAreaElement | null;
    const closeBtn = document.getElementById("feedback-close-btn")!;
    const showDraftBtn = document.getElementById("feedback-show-draft-btn")!;
    const backBtn = document.getElementById("feedback-back-btn")!;

    const updateStars = (): void => {
      stars.forEach((star) => {
        const r = Number(star.dataset.rating);
        if (r <= selectedRating) {
          star.classList.add("feedback-star--active");
        } else {
          star.classList.remove("feedback-star--active");
        }
      });
      ratingLabel.textContent =
        selectedRating > 0
          ? t("feedbackRatingOf", { n: String(selectedRating) })
          : t("feedbackNoRating");
    };

    stars.forEach((star) => {
      star.addEventListener("click", () => {
        selectedRating = Number(star.dataset.rating);
        updateStars();
      });
    });

    closeBtn.addEventListener("click", () => {
      puzzleOverlay.classList.remove("visible");
    });

    backBtn.addEventListener("click", () => {
      leaveFeedback(returnTo);
    });

    showDraftBtn.addEventListener("click", () => {
      const text = textArea?.value.trim() ?? "";
      if (selectedRating === 0 && text === "") return;
      const rating = selectedRating || 3;
      const draft = generateFeedbackDraft(rating, text, getContext());
      logFeedbackSubmit(rating, text, draft);
      showFeedbackThankYou(draft, rating, text, returnTo);
    });
  }

  function showFeedbackThankYou(
    draft: string,
    rating: number,
    text: string,
    returnTo: FeedbackReturn = "stats",
  ): void {
    puzzleOverlay.innerHTML = `
    <div class="puzzle-box">
      <div class="puzzle-header">
        <h2 class="puzzle-title">${t("feedbackThanks")}</h2>
        <button class="puzzle-close-btn" id="feedback-thankyou-close-btn" title="${t("close")}" aria-label="${t("close")}">✕</button>
      </div>

      <div class="feedback-thankyou">
        <p>${t("feedbackThanksText")}</p>
      </div>

      <div class="feedback-draft-box">
        <pre id="feedback-draft-text" class="feedback-draft-text">${escapeHtml(draft)}</pre>
      </div>

      <div class="puzzle-actions">
        <button class="puzzle-btn primary" id="feedback-github-btn" type="button">${t("feedbackOpenGithub")}</button>
        <button class="puzzle-btn secondary" id="feedback-copy-btn" type="button">${t("feedbackCopy")}</button>
        <button class="puzzle-btn secondary" id="feedback-edit-btn" type="button">${t("feedbackEdit")}</button>
        <button class="puzzle-btn secondary" id="feedback-done-btn" type="button">${t("feedbackDone")}</button>
      </div>
    </div>
  `;
    puzzleOverlay.classList.add("visible");

    const closeBtn = document.getElementById("feedback-thankyou-close-btn")!;
    const githubBtn = document.getElementById("feedback-github-btn")!;
    const copyBtn = document.getElementById("feedback-copy-btn")!;
    const editBtn = document.getElementById("feedback-edit-btn")!;
    const doneBtn = document.getElementById("feedback-done-btn")!;

    closeBtn.addEventListener("click", () => {
      puzzleOverlay.classList.remove("visible");
    });

    githubBtn.addEventListener("click", async () => {
      const url = githubFeedbackUrl(feedbackIssueTitle(rating, text), draft);
      const popup = window.open(url, "_blank", "noopener,noreferrer");
      if (popup) return;
      try {
        await navigator.clipboard.writeText(draft);
        githubBtn.textContent = t("feedbackPopupCopied");
      } catch {
        githubBtn.textContent = t("feedbackPopupBlocked");
      }
    });

    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(draft);
        copyBtn.textContent = t("feedbackCopiedShort");
        setTimeout(() => {
          copyBtn.textContent = t("feedbackCopy");
        }, 1500);
      } catch {
        const pre = document.getElementById("feedback-draft-text")!;
        const range = document.createRange();
        range.selectNodeContents(pre);
        const selection = window.getSelection();
        if (selection) selection.removeAllRanges();
        selection?.addRange(range);
      }
    });

    editBtn.addEventListener("click", () => {
      // Zurück zum Formular — Zustand geht verloren, aber das ist okay für einen
      // ersten Entwurf. Nutzer kann neu eingeben.
      showFeedbackForm(returnTo);
    });

    doneBtn.addEventListener("click", () => {
      leaveFeedback(returnTo);
    });
  }

  return { showStatsDashboard, showFeedbackForm };
}

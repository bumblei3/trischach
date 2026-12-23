/** The tutorial window: draws the steps and handles its buttons. */

import { activateDialogFocus } from "./dialog-focus.ts";
import { escapeHtml } from "./escape-html.ts";
import { t } from "./i18n.ts";
import { getTutorialSteps, markTutorialDone } from "./tutorial.ts";

export function createTutorialDialog(overlay: HTMLElement | null) {
  let tutorialStepIndex = 0;

  function hideTutorial(): void {
    if (!overlay) return;
    overlay.classList.remove("visible");
    overlay.setAttribute("aria-hidden", "true");
    overlay.innerHTML = "";
  }

  function finishTutorial(): void {
    markTutorialDone();
    hideTutorial();
  }

  function renderTutorialStep(index: number): void {
    if (!overlay) return;
    const steps = getTutorialSteps();
    const step = steps[index];
    if (!step) {
      finishTutorial();
      return;
    }
    tutorialStepIndex = index;
    const isLast = index >= steps.length - 1;
    overlay.innerHTML = `
      <div class="tutorial-box" role="dialog" aria-modal="true" aria-labelledby="tutorial-title">
        <div class="tutorial-icon">${step.icon}</div>
        <h2 class="tutorial-title" id="tutorial-title">${escapeHtml(step.title)}</h2>
        <p class="tutorial-body">${escapeHtml(step.body)}</p>
        <ul class="tutorial-bullets">
          ${step.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}
        </ul>
        <div class="tutorial-progress" aria-hidden="true">
          ${steps
            .map(
              (_, i) =>
                `<span class="tutorial-dot${i === index ? " active" : ""}"></span>`,
            )
            .join("")}
        </div>
        <div class="tutorial-actions">
          <button type="button" class="tutorial-btn ghost" id="tutorial-skip">${t("tutorialSkip")}</button>
          ${
            index > 0
              ? `<button type="button" class="tutorial-btn" id="tutorial-back">${t("back")}</button>`
              : ""
          }
          <button type="button" class="tutorial-btn primary" id="tutorial-next">
            ${isLast ? t("tutorialStart") : t("tutorialNext")}
          </button>
        </div>
      </div>
    `;
    overlay.classList.add("visible");
    overlay.setAttribute("aria-hidden", "false");

    document
      .getElementById("tutorial-skip")
      ?.addEventListener("click", () => finishTutorial());
    document
      .getElementById("tutorial-back")
      ?.addEventListener("click", () => renderTutorialStep(index - 1));
    document.getElementById("tutorial-next")?.addEventListener("click", () => {
      if (isLast) finishTutorial();
      else renderTutorialStep(index + 1);
    });
    // Inhalt wurde getauscht — Fokus auf den Weiter-Button des neuen Schritts
    // (das Rückgabe-Ziel bleibt der ursprüngliche Opener).
    activateDialogFocus(
      overlay,
      document.getElementById("tutorial-next") as HTMLElement | null,
    );
  }

  function showTutorial(fromStart = true): void {
    if (fromStart) tutorialStepIndex = 0;
    renderTutorialStep(tutorialStepIndex);
  }

  return { showTutorial, hideTutorial, finishTutorial };
}

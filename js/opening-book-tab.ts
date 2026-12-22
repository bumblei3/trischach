/** Einstellungs-Tab „Eröffnungsbuch“: Kennzahlen, Export und Zurücksetzen. */

import { showHintToast } from "./hint-toast.ts";
import { t, uiLocale } from "./i18n.ts";

export function initOpeningBookTab(): {
  loadOpeningBookStats: () => Promise<void>;
} {
  const obRefresh = document.getElementById("ob-refresh") as HTMLButtonElement;
  const obExportLearned = document.getElementById(
    "ob-export-learned",
  ) as HTMLButtonElement;
  const obResetLearned = document.getElementById(
    "ob-reset-learned",
  ) as HTMLButtonElement;
  const obPositions = document.getElementById("ob-positions") as HTMLElement;
  const obVariations = document.getElementById("ob-variations") as HTMLElement;
  const obMaxDepth = document.getElementById("ob-max-depth") as HTMLElement;
  const obLearned = document.getElementById("ob-learned") as HTMLElement;
  const obCompiled = document.getElementById("ob-compiled") as HTMLElement;
  const obUpdated = document.getElementById("ob-updated") as HTMLElement;
  // Load opening book stats
  async function loadOpeningBookStats() {
    try {
      // Load compiled book info
      const module = await import("../opening-book.compiled.json");
      const data = module.default;

      if (data && data.metadata && data.book) {
        if (obPositions)
          obPositions.textContent = String(
            data.metadata.stats?.totalPositions ||
              Object.keys(data.book).length,
          );
        if (obVariations)
          obVariations.textContent = String(
            data.metadata.stats?.totalVariations || "\u2013",
          );
        if (obMaxDepth)
          obMaxDepth.textContent = String(
            data.metadata.stats?.maxDepth || "\u2013",
          );
        if (obCompiled)
          obCompiled.textContent = data.metadata.compiled
            ? new Date(data.metadata.compiled).toLocaleString(uiLocale())
            : "\u2013";
      }

      // Load learned data from localStorage (guarded: blocked storage
      // must not blank the compiled stats rendered above)
      let learnedStored: string | null = null;
      try {
        learnedStored = localStorage.getItem("trischach-opening-book-learned");
      } catch {
        learnedStored = null;
      }
      if (learnedStored) {
        try {
          const learnedData = JSON.parse(learnedStored);
          if (learnedData && learnedData.positions) {
            if (obLearned)
              obLearned.textContent = String(
                Object.keys(learnedData.positions).length,
              );
            if (obUpdated)
              obUpdated.textContent = learnedData.updated
                ? new Date(learnedData.updated).toLocaleString(uiLocale())
                : "\u2013";
          }
        } catch {
          if (obLearned) obLearned.textContent = "0";
        }
      } else {
        if (obLearned) obLearned.textContent = "0";
        if (obUpdated) obUpdated.textContent = "\u2013";
      }
    } catch (err) {
      console.error("Failed to load opening book stats:", err);
      if (obPositions) obPositions.textContent = t("error");
      if (obVariations) obVariations.textContent = t("error");
      if (obMaxDepth) obMaxDepth.textContent = t("error");
      if (obLearned) obLearned.textContent = t("error");
      if (obCompiled) obCompiled.textContent = t("error");
      if (obUpdated) obUpdated.textContent = t("error");
    }
  }

  // Refresh button
  obRefresh?.addEventListener("click", async () => {
    showHintToast(t("bookLoading"));
    await loadOpeningBookStats();
    showHintToast(t("bookRefreshed"));
  });

  // Export learned data
  obExportLearned?.addEventListener("click", () => {
    let learnedStored: string | null = null;
    try {
      learnedStored = localStorage.getItem("trischach-opening-book-learned");
    } catch {
      learnedStored = null;
    }
    if (!learnedStored) {
      showHintToast(t("bookNoLearned"));
      return;
    }
    try {
      const blob = new Blob([learnedStored], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `trischach-learned-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showHintToast(t("bookExported"));
    } catch (err) {
      console.error("Export failed:", err);
      showHintToast(t("bookExportFailed"));
    }
  });

  // Reset learned data
  obResetLearned?.addEventListener("click", () => {
    if (!confirm(t("bookResetConfirm"))) {
      return;
    }
    try {
      localStorage.removeItem("trischach-opening-book-learned");
    } catch (e) {
      console.warn("Failed to clear learned data:", e);
      showHintToast(t("bookResetBlocked"));
      return;
    }
    if (obLearned) obLearned.textContent = "0";
    if (obUpdated) obUpdated.textContent = "–";
    showHintToast(t("bookResetDone"));
  });

  // Initial load when Opening Book tab is opened
  // We'll use a mutation observer or just load on tab click
  const obTab = document.querySelector(
    '.settings-tab[data-tab="opening-book"]',
  ) as HTMLButtonElement;
  obTab?.addEventListener("click", () => {
    loadOpeningBookStats();
  });

  return { loadOpeningBookStats };
}
